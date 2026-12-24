'use server';

import { revalidatePath } from 'next/cache';
import { execute, query, queryOne, transaction } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType, getEleveOrganisationType, requireOrganisationId } from '@/lib/helpers/organisation';
import {
  APPRECIATIONS,
  BAREMES,
  GRILLE_BILAN_ARABE,
  NIVEAUX_COMPETENCE,
  bilanComplet,
  contenuBilanVide,
  type ContenuBilan,
  type GrilleBilan,
} from '@/lib/constants/grille-bilan-arabe';
import { dateLocale, formatDate } from '@/lib/utils/dates';
import { logger } from '@/lib/utils/logger';
import type { ActionResult } from '@/lib/actions/recitations';

export type StatutBilan = 'a_valider' | 'valide';

export type BilanPeriode = {
  id: string;
  classe_id: string;
  classe_nom: string;
  titre: string;
  ouvert: boolean;
  grille: GrilleBilan | null;
  created_at: string;
  nb_eleves: number;
  nb_remplis: number;
  nb_a_valider: number;
  nb_valides: number;
};

export type EleveBilanResume = {
  id: string;
  prenom: string;
  nom: string;
  bilan_id: string | null;
  statut: StatutBilan | null;
  complet: boolean;
  nb_versions: number;
};

export type VersionResume = {
  id: string;
  numero: number;
  valide_le: string;
  lu_le: string | null;
};

export type BilanEleve = {
  periode: BilanPeriode;
  eleve: { id: string; prenom: string; nom: string };
  bilan_id: string | null;
  statut: StatutBilan | null;
  contenu: ContenuBilan;
  versions: VersionResume[];
  role: 'admin' | 'professeur';
  // Admin uniquement (null pour le professeur)
  note_direction: string | null;
  points_comportement: number | null;
};

export type BilanImprimable = {
  titre_periode: string;
  classe_nom: string;
  eleve_nom: string;
  contenu: ContenuBilan;
  mention: string;
};

export type BilanVersionParent = {
  id: string;
  numero: number;
  valide_le: string;
  lu_le: string | null;
  titre_periode: string;
  classe_nom: string;
};

const SELECT_PERIODE = `
  SELECT bp.id, bp.classe_id, c.nom AS classe_nom, bp.titre, bp.ouvert, bp.grille, to_json(bp.created_at) #>> '{}' AS created_at,
         (SELECT COUNT(*)::int FROM eleves e WHERE e.classe_id = bp.classe_id AND e.actif = true) AS nb_eleves,
         (SELECT COUNT(*)::int FROM bilans b WHERE b.periode_id = bp.id) AS nb_remplis,
         (SELECT COUNT(*)::int FROM bilans b WHERE b.periode_id = bp.id AND b.statut = 'a_valider') AS nb_a_valider,
         (SELECT COUNT(*)::int FROM bilans b WHERE b.periode_id = bp.id AND b.statut = 'valide') AS nb_valides
  FROM bilan_periodes bp
  JOIN classes c ON c.id = bp.classe_id`;

type Acces = { accountId: string; organisationId: string | null; role: 'admin' | 'professeur' };

async function verifierAccesClasse(classeId: string): Promise<Acces | { erreur: string }> {
  const account = await getCurrentAccount();
  if (!account) return { erreur: 'Non authentifié' };

  const role = await getCurrentUserRole();
  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs et aux administrateurs' };
  }

  if ((await getCurrentUserOrganisationType()) !== 'arabe') {
    return { erreur: 'Les bilans sont réservés à la filière Arabe' };
  }

  const classe = await queryOne<{ organisation_id: string | null }>(
    'SELECT organisation_id FROM classes WHERE id = $1',
    [classeId]
  );
  if (!classe) return { erreur: 'Classe introuvable' };

  if (role === 'admin') {
    if (classe.organisation_id !== (await requireOrganisationId())) return { erreur: 'Accès refusé' };
  } else {
    const affectation = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
      [account.professeur_id, classeId]
    );
    if (!affectation) return { erreur: "Vous n'êtes pas affecté à cette classe" };
  }

  return { accountId: account.id, organisationId: classe.organisation_id, role };
}

async function verifierAccesPeriode(
  periodeId: string
): Promise<(Acces & { periode: BilanPeriode }) | { erreur: string }> {
  const periode = await queryOne<BilanPeriode>(`${SELECT_PERIODE} WHERE bp.id = $1`, [periodeId]);
  if (!periode) return { erreur: 'Bilan introuvable' };

  const acces = await verifierAccesClasse(periode.classe_id);
  if ('erreur' in acces) return acces;

  return { ...acces, periode };
}

// Élève de la classe, ou sorti de la classe après avoir eu un bilan sur cette période
async function eleveDeLaPeriode(periode: BilanPeriode, eleveId: string) {
  return queryOne<{ id: string; prenom: string; nom: string }>(
    `SELECT id, prenom, nom FROM eleves
     WHERE id = $1
       AND ((classe_id = $2 AND actif = true)
            OR id IN (SELECT eleve_id FROM bilans WHERE periode_id = $3))`,
    [eleveId, periode.classe_id, periode.id]
  );
}

function texte(valeur: unknown, max: number): string | null {
  if (typeof valeur !== 'string' || valeur.length > max) return null;
  return valeur;
}

// Reconstruit un contenu propre
function validerContenu(brut: ContenuBilan): ContenuBilan | string {
  const niveaux: (string | null)[] = [...NIVEAUX_COMPETENCE.map((n) => n.value), null];
  const appreciations: (string | null)[] = [...APPRECIATIONS.map((a) => a.value), null];

  if (!Array.isArray(brut?.domaines) || brut.domaines.length > 30) return 'Contenu invalide';
  const bareme = brut.bareme ?? 20;
  if (!BAREMES.includes(bareme)) return 'Barème invalide';

  const domaines: ContenuBilan['domaines'] = [];
  for (const d of brut.domaines) {
    const titre = texte(d?.titre, 100)?.trim();
    if (!titre) return 'Nom de matière invalide (100 caractères maximum)';
    if (!Array.isArray(d.competences) || d.competences.length > 60) return 'Contenu invalide';

    const competences: ContenuBilan['domaines'][number]['competences'] = [];
    for (const c of d.competences) {
      const libelle = texte(c?.libelle, 300)?.trim();
      if (!libelle) return 'Compétence invalide (300 caractères maximum)';
      if (!niveaux.includes(c.niveau ?? null)) return 'Niveau invalide';
      competences.push({ libelle, niveau: c.niveau ?? null });
    }
    if (competences.length === 0) return `Ajoutez au moins une compétence à « ${titre} »`;
    const note = d.note ?? null;
    if (
      note !== null &&
      (typeof note !== 'number' || note < 0 || note > bareme || !Number.isInteger(note * 2))
    ) {
      return `Note invalide pour « ${titre} » (entre 0 et ${bareme}, par demi-point)`;
    }
    domaines.push({ titre, competences, note });
  }

  const enseignant = texte(brut.enseignant, 120);
  const points_forts = texte(brut.points_forts, 2000);
  const a_retravailler = texte(brut.a_retravailler, 2000);
  const objectifs = texte(brut.objectifs, 2000);
  const comportement = texte(brut.comportement ?? '', 2000);
  if (
    enseignant === null || points_forts === null || a_retravailler === null || objectifs === null ||
    comportement === null
  ) {
    return 'Texte trop long (2000 caractères maximum)';
  }
  if (typeof brut.date_bilan !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(brut.date_bilan)) {
    return 'Date invalide';
  }
  if (!appreciations.includes(brut.appreciation ?? null)) return 'Appréciation invalide';

  return {
    domaines,
    bareme,
    enseignant: enseignant.trim(),
    date_bilan: brut.date_bilan,
    points_forts: points_forts.trim(),
    a_retravailler: a_retravailler.trim(),
    objectifs: objectifs.trim(),
    comportement: comportement.trim(),
    appreciation: brut.appreciation ?? null,
  };
}

function revaliderBilans() {
  revalidatePath('/prof/bilans', 'layout');
  revalidatePath('/admin/bilans', 'layout');
  revalidatePath('/parent/enfants', 'layout');
}

export async function getBilanPeriodes(): Promise<ActionResult<BilanPeriode[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    if ((await getCurrentUserOrganisationType()) !== 'arabe') {
      return { success: false, error: 'Les bilans sont réservés à la filière Arabe' };
    }

    const role = await getCurrentUserRole();
    let where: string;
    let param: unknown;

    if (role === 'admin') {
      param = await requireOrganisationId();
      where = 'WHERE c.organisation_id = $1';
    } else if (role === 'professeur') {
      param = account.professeur_id;
      where = `WHERE bp.classe_id IN (
                 SELECT classe_id FROM affectations_profs_classes
                 WHERE professeur_id = $1 AND actif = true
               )`;
    } else {
      return { success: false, error: 'Accès réservé aux professeurs et aux administrateurs' };
    }

    const periodes = await query<BilanPeriode>(
      `${SELECT_PERIODE} ${where} ORDER BY bp.created_at DESC, c.nom LIMIT 200`,
      [param]
    );

    return { success: true, data: periodes };
  } catch (error) {
    logger.error('Erreur chargement bilans:', error);
    return { success: false, error: 'Impossible de charger les bilans' };
  }
}

export async function ouvrirBilan(data: {
  titre: string;
  classe_ids: string[];
}): Promise<ActionResult<void>> {
  try {
    if ((await getCurrentUserRole()) !== 'admin') {
      return { success: false, error: "Seul l'administrateur ouvre un bilan" };
    }

    const titre = data.titre.trim();
    if (!titre || titre.length > 100) return { success: false, error: 'Titre requis (100 caractères maximum)' };
    if (data.classe_ids.length === 0) return { success: false, error: 'Choisissez au moins une classe' };

    const acces: Acces[] = [];
    for (const classeId of data.classe_ids) {
      const a = await verifierAccesClasse(classeId);
      if ('erreur' in a) return { success: false, error: a.erreur };
      acces.push(a);
    }

    await transaction(async (client) => {
      for (const [i, classeId] of data.classe_ids.entries()) {
        await client.query(
          `INSERT INTO bilan_periodes (classe_id, titre, cree_par, organisation_id)
           VALUES ($1, $2, $3, $4)`,
          [classeId, titre, acces[i].accountId, acces[i].organisationId]
        );
      }
    });

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur ouverture bilan:', error);
    return { success: false, error: "Impossible d'ouvrir le bilan" };
  }
}

export async function changerOuvertureBilan(
  periodeId: string,
  ouvert: boolean
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role !== 'admin') return { success: false, error: 'Accès refusé' };

    await execute('UPDATE bilan_periodes SET ouvert = $2 WHERE id = $1', [periodeId, ouvert]);

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur ouverture/fermeture bilan:', error);
    return { success: false, error: 'Impossible de modifier le bilan' };
  }
}

// Supprime aussi les bilans et les versions déjà visibles par les parents
export async function supprimerBilanPeriode(periodeId: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role !== 'admin') return { success: false, error: 'Accès refusé' };

    await execute('DELETE FROM bilan_periodes WHERE id = $1', [periodeId]);

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur suppression bilan:', error);
    return { success: false, error: 'Impossible de supprimer le bilan' };
  }
}

export async function getBilanPeriode(
  periodeId: string
): Promise<ActionResult<{ periode: BilanPeriode; eleves: EleveBilanResume[]; role: 'admin' | 'professeur' }>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const eleves = await query<EleveBilanResume & { contenu: ContenuBilan | null }>(
      `SELECT e.id, e.prenom, e.nom, b.id AS bilan_id, b.statut, b.contenu,
              (SELECT COUNT(*)::int FROM bilan_versions v WHERE v.bilan_id = b.id) AS nb_versions
       FROM eleves e
       LEFT JOIN bilans b ON b.eleve_id = e.id AND b.periode_id = $1
       WHERE (e.classe_id = $2 AND e.actif = true) OR b.id IS NOT NULL
       ORDER BY e.prenom, e.nom`,
      [periodeId, acces.periode.classe_id]
    );

    return {
      success: true,
      data: {
        periode: acces.periode,
        role: acces.role,
        eleves: eleves.map(({ contenu, ...e }) => ({
          ...e,
          complet: contenu !== null && bilanComplet(contenu),
        })),
      },
    };
  } catch (error) {
    logger.error('Erreur chargement bilan classe:', error);
    return { success: false, error: 'Impossible de charger le bilan' };
  }
}

export async function getBilanEleve(
  periodeId: string,
  eleveId: string
): Promise<ActionResult<BilanEleve>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const eleve = await eleveDeLaPeriode(acces.periode, eleveId);
    if (!eleve) return { success: false, error: "Cet élève n'est pas dans la classe du bilan" };

    const bilan = await queryOne<{ id: string; statut: StatutBilan; contenu: ContenuBilan; note_direction: string | null }>(
      'SELECT id, statut, contenu, note_direction FROM bilans WHERE periode_id = $1 AND eleve_id = $2',
      [periodeId, eleveId]
    );

    const estAdmin = acces.role === 'admin';
    const solde = estAdmin
      ? await queryOne<{ points_actuels: number }>(
          'SELECT points_actuels FROM solde_points_eleves WHERE eleve_id = $1',
          [eleveId]
        )
      : null;

    let contenu = bilan?.contenu;
    if (!contenu) {
      const profs = await queryOne<{ noms: string | null }>(
        `SELECT string_agg(p.prenom || ' ' || p.nom, ', ' ORDER BY p.prenom) AS noms
         FROM affectations_profs_classes a
         JOIN professeurs p ON p.id = a.professeur_id
         WHERE a.classe_id = $1 AND a.actif = true`,
        [acces.periode.classe_id]
      );
      contenu = contenuBilanVide(profs?.noms ?? '', dateLocale(), acces.periode.grille ?? GRILLE_BILAN_ARABE);
    }

    const versions = bilan
      ? await query<VersionResume>(
          `SELECT id, numero, to_json(valide_le) #>> '{}' AS valide_le, to_json(lu_le) #>> '{}' AS lu_le
           FROM bilan_versions WHERE bilan_id = $1 ORDER BY numero DESC`,
          [bilan.id]
        )
      : [];

    return {
      success: true,
      data: {
        periode: acces.periode,
        eleve,
        bilan_id: bilan?.id ?? null,
        statut: bilan?.statut ?? null,
        contenu,
        versions,
        role: acces.role,
        note_direction: estAdmin ? bilan?.note_direction ?? null : null,
        points_comportement: estAdmin ? solde?.points_actuels ?? 100 : null,
      },
    };
  } catch (error) {
    logger.error('Erreur chargement bilan élève:', error);
    return { success: false, error: 'Impossible de charger le bilan' };
  }
}

// Toute modification repasse le bilan en attente de validation ;
// la dernière version validée reste visible par les parents
export async function enregistrerBilan(
  periodeId: string,
  eleveId: string,
  brut: ContenuBilan
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role === 'professeur' && !acces.periode.ouvert) {
      return { success: false, error: 'Ce bilan est fermé par l’administration' };
    }

    const eleve = await eleveDeLaPeriode(acces.periode, eleveId);
    if (!eleve) return { success: false, error: "Cet élève n'est pas dans la classe du bilan" };

    const contenu = validerContenu(brut);
    if (typeof contenu === 'string') return { success: false, error: contenu };

    await execute(
      `INSERT INTO bilans (periode_id, eleve_id, contenu, statut, modifie_par)
       VALUES ($1, $2, $3, 'a_valider', $4)
       ON CONFLICT (periode_id, eleve_id) DO UPDATE
       SET contenu = EXCLUDED.contenu, statut = 'a_valider',
           modifie_par = EXCLUDED.modifie_par, updated_at = now()`,
      [periodeId, eleveId, JSON.stringify(contenu), acces.accountId]
    );

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur enregistrement bilan:', error);
    return { success: false, error: "Impossible d'enregistrer le bilan" };
  }
}

// La grille de la classe ne s'applique qu'aux fiches pas encore enregistrées
export async function enregistrerGrillePeriode(
  periodeId: string,
  brut: GrilleBilan
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPeriode(periodeId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role === 'professeur' && !acces.periode.ouvert) {
      return { success: false, error: 'Ce bilan est fermé par l’administration' };
    }

    if (!Array.isArray(brut) || brut.length === 0 || brut.length > 30) {
      return { success: false, error: 'La fiche doit contenir entre 1 et 30 matières' };
    }

    const grille: GrilleBilan = [];
    for (const d of brut) {
      const titre = texte(d?.titre, 100)?.trim();
      if (!titre) return { success: false, error: 'Nom de matière invalide (100 caractères maximum)' };
      if (grille.some((g) => g.titre.toLowerCase() === titre.toLowerCase())) {
        return { success: false, error: `La matière « ${titre} » est en double` };
      }
      if (!Array.isArray(d.competences) || d.competences.length > 60) {
        return { success: false, error: 'Contenu invalide' };
      }
      const competences: string[] = [];
      for (const c of d.competences) {
        const libelle = texte(c, 300)?.trim();
        if (!libelle) return { success: false, error: 'Compétence invalide (300 caractères maximum)' };
        competences.push(libelle);
      }
      if (competences.length === 0) {
        return { success: false, error: `Ajoutez au moins une compétence à « ${titre} »` };
      }
      grille.push({ titre, competences });
    }

    await execute('UPDATE bilan_periodes SET grille = $1 WHERE id = $2', [
      JSON.stringify(grille),
      periodeId,
    ]);

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur enregistrement grille bilan:', error);
    return { success: false, error: "Impossible d'enregistrer la fiche bilan" };
  }
}

export async function validerBilan(bilanId: string): Promise<ActionResult<void>> {
  try {
    const bilan = await queryOne<{ periode_id: string; statut: StatutBilan; contenu: ContenuBilan }>(
      'SELECT periode_id, statut, contenu FROM bilans WHERE id = $1',
      [bilanId]
    );
    if (!bilan) return { success: false, error: 'Bilan introuvable' };

    const acces = await verifierAccesPeriode(bilan.periode_id);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role !== 'admin') return { success: false, error: "Seul l'administrateur valide un bilan" };

    if (bilan.statut === 'valide') return { success: false, error: 'Ce bilan est déjà validé' };
    if (!bilanComplet(bilan.contenu)) {
      return { success: false, error: 'Toutes les compétences doivent être évaluées avant validation' };
    }

    await transaction(async (client) => {
      await client.query(
        `INSERT INTO bilan_versions (bilan_id, numero, contenu, valide_par)
         SELECT $1, COALESCE(MAX(numero), 0) + 1, $2, $3 FROM bilan_versions WHERE bilan_id = $1`,
        [bilanId, JSON.stringify(bilan.contenu), acces.accountId]
      );
      await client.query(`UPDATE bilans SET statut = 'valide' WHERE id = $1`, [bilanId]);
    });

    revaliderBilans();
    return { success: true };
  } catch (error) {
    logger.error('Erreur validation bilan:', error);
    return { success: false, error: 'Impossible de valider le bilan' };
  }
}

// Admin : note de la direction, sans effet sur la validation ni sur ce que lisent les parents
export async function enregistrerNoteDirection(
  bilanId: string,
  note: string
): Promise<ActionResult<void>> {
  try {
    const bilan = await queryOne<{ periode_id: string }>(
      'SELECT periode_id FROM bilans WHERE id = $1',
      [bilanId]
    );
    if (!bilan) return { success: false, error: 'Bilan introuvable' };

    const acces = await verifierAccesPeriode(bilan.periode_id);
    if ('erreur' in acces) return { success: false, error: acces.erreur };
    if (acces.role !== 'admin') return { success: false, error: 'Réservé à la direction' };

    const valeur = texte(note, 2000);
    if (valeur === null) return { success: false, error: 'Texte trop long (2000 caractères maximum)' };

    await execute('UPDATE bilans SET note_direction = $1 WHERE id = $2', [valeur.trim() || null, bilanId]);

    revalidatePath('/admin/bilans', 'layout');
    return { success: true };
  } catch (error) {
    logger.error('Erreur enregistrement note direction:', error);
    return { success: false, error: "Impossible d'enregistrer la note" };
  }
}

// Admin / prof : impression du bilan en cours de saisie
export async function getBilanImprimable(bilanId: string): Promise<ActionResult<BilanImprimable>> {
  try {
    const bilan = await queryOne<{
      periode_id: string;
      statut: StatutBilan;
      contenu: ContenuBilan;
      eleve_nom: string;
    }>(
      `SELECT b.periode_id, b.statut, b.contenu, e.prenom || ' ' || e.nom AS eleve_nom
       FROM bilans b JOIN eleves e ON e.id = b.eleve_id
       WHERE b.id = $1`,
      [bilanId]
    );
    if (!bilan) return { success: false, error: 'Bilan introuvable' };

    const acces = await verifierAccesPeriode(bilan.periode_id);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    return {
      success: true,
      data: {
        titre_periode: acces.periode.titre,
        classe_nom: acces.periode.classe_nom,
        eleve_nom: bilan.eleve_nom,
        contenu: bilan.contenu,
        mention: bilan.statut === 'valide' ? 'Validé' : 'Non validé – en attente de l’administration',
      },
    };
  } catch (error) {
    logger.error('Erreur impression bilan:', error);
    return { success: false, error: 'Impossible de charger le bilan' };
  }
}

async function peutVoirEleve(eleveId: string): Promise<boolean> {
  const account = await getCurrentAccount();
  if (!account) return false;

  const role = await getCurrentUserRole();
  // Un compte parent peut être rattaché à la filière Coran avec un enfant en filière arabe
  if (role === 'parent') {
    if ((await getEleveOrganisationType(eleveId)) !== 'arabe') return false;
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, eleveId]
    );
    return !!liaison;
  }
  if ((await getCurrentUserOrganisationType()) !== 'arabe') return false;
  if (role === 'admin') {
    const eleve = await queryOne<{ organisation_id: string | null }>(
      'SELECT organisation_id FROM eleves WHERE id = $1',
      [eleveId]
    );
    return !!eleve && eleve.organisation_id === (await requireOrganisationId());
  }
  if (role === 'professeur') {
    const eleve = await queryOne<{ id: string }>(
      `SELECT e.id FROM eleves e
       JOIN affectations_profs_classes a ON a.classe_id = e.classe_id AND a.actif = true
       WHERE e.id = $1 AND a.professeur_id = $2`,
      [eleveId, account.professeur_id]
    );
    return !!eleve;
  }
  return false;
}

// Parent : uniquement les versions validées par l'admin
export async function getVersionsBilanEleve(
  eleveId: string
): Promise<ActionResult<BilanVersionParent[]>> {
  try {
    if (!(await peutVoirEleve(eleveId))) return { success: false, error: 'Accès refusé' };

    const versions = await query<BilanVersionParent>(
      `SELECT v.id, v.numero, to_json(v.valide_le) #>> '{}' AS valide_le, to_json(v.lu_le) #>> '{}' AS lu_le,
              bp.titre AS titre_periode, c.nom AS classe_nom
       FROM bilan_versions v
       JOIN bilans b ON b.id = v.bilan_id
       JOIN bilan_periodes bp ON bp.id = b.periode_id
       JOIN classes c ON c.id = bp.classe_id
       WHERE b.eleve_id = $1
       ORDER BY bp.created_at DESC, v.numero DESC`,
      [eleveId]
    );

    return { success: true, data: versions };
  } catch (error) {
    logger.error('Erreur chargement versions bilan:', error);
    return { success: false, error: 'Impossible de charger les bilans' };
  }
}

// Parent : accusé de lecture d'un bilan validé (le premier parent qui confirme)
export async function accuserLectureBilan(versionId: string): Promise<ActionResult<void>> {
  try {
    if ((await getCurrentUserRole()) !== 'parent') return { success: false, error: 'Réservé aux parents' };

    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    const version = await queryOne<{ eleve_id: string }>(
      `SELECT b.eleve_id FROM bilan_versions v JOIN bilans b ON b.id = v.bilan_id WHERE v.id = $1`,
      [versionId]
    );
    if (!version || !(await peutVoirEleve(version.eleve_id))) {
      return { success: false, error: 'Bilan introuvable' };
    }

    await execute(
      'UPDATE bilan_versions SET lu_le = now(), lu_par = $1 WHERE id = $2 AND lu_le IS NULL',
      [account.id, versionId]
    );

    revaliderBilans();
    revalidatePath('/parent/resultats');
    return { success: true };
  } catch (error) {
    logger.error('Erreur accusé de lecture bilan:', error);
    return { success: false, error: "Impossible d'enregistrer la lecture" };
  }
}

export async function getVersionBilanImprimable(
  versionId: string
): Promise<ActionResult<BilanImprimable>> {
  try {
    const version = await queryOne<{
      eleve_id: string;
      numero: number;
      valide_le: string;
      contenu: ContenuBilan;
      eleve_nom: string;
      titre_periode: string;
      classe_nom: string;
    }>(
      `SELECT b.eleve_id, v.numero, to_json(v.valide_le) #>> '{}' AS valide_le, v.contenu,
              e.prenom || ' ' || e.nom AS eleve_nom, bp.titre AS titre_periode, c.nom AS classe_nom
       FROM bilan_versions v
       JOIN bilans b ON b.id = v.bilan_id
       JOIN eleves e ON e.id = b.eleve_id
       JOIN bilan_periodes bp ON bp.id = b.periode_id
       JOIN classes c ON c.id = bp.classe_id
       WHERE v.id = $1`,
      [versionId]
    );
    if (!version || !(await peutVoirEleve(version.eleve_id))) {
      return { success: false, error: 'Bilan introuvable' };
    }

    return {
      success: true,
      data: {
        titre_periode: version.titre_periode,
        classe_nom: version.classe_nom,
        eleve_nom: version.eleve_nom,
        contenu: version.contenu,
        mention: `Version ${version.numero} – validée le ${formatDate(version.valide_le)}`,
      },
    };
  } catch (error) {
    logger.error('Erreur impression version bilan:', error);
    return { success: false, error: 'Impossible de charger le bilan' };
  }
}
