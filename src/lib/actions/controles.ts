'use server';

import { revalidatePath } from 'next/cache';
import { execute, query, queryOne, transaction } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType, requireOrganisationId } from '@/lib/helpers/organisation';
import {
  BAREME_MAX_CONTROLE,
  MATIERE_CORAN,
  QUESTIONS_CORAN_MAX,
  UNITE_CORAN,
  UNITES_RECITATION,
  configMatiere,
  libelleMatiere,
  type ConfigMatieres,
  type QuestionCoran,
  type TajwidCoran,
  type UniteRecitation,
} from '@/lib/constants/matieres-controle';
import { logger } from '@/lib/utils/logger';
import type { ActionResult } from '@/lib/actions/recitations';

export type Controle = {
  id: string;
  classe_id: string;
  classe_nom: string;
  titre: string | null;
  date_controle: string;
  matieres: string[];
  config_matieres: ConfigMatieres;
  visible: boolean;
  nb_eleves: number;
  nb_eleves_notes: number;
};

export type EleveControle = {
  id: string;
  prenom: string;
  nom: string;
  notes: Record<string, number>;
  recites: Record<string, number>;
  questions_coran: QuestionCoran[];
  // null : réglage par défaut du contrôle (tajwid activée, barème par défaut, pas de note)
  tajwid: TajwidCoran | null;
  vu_parent: boolean;
};

export type ControleSaisie = {
  controle: Controle;
  eleves: EleveControle[];
};

export type ResultatControle = {
  id: string;
  titre: string | null;
  date_controle: string;
  classe_nom: string;
  visible: boolean;
  valide_le: string | null;
  notes: {
    matiere: string;
    note: number;
    bareme: number;
    unite: UniteRecitation | null;
    nb_recites: number | null;
  }[];
  questions_coran: QuestionCoran[];
  tajwid: { note: number; bareme: number } | null;
};

type DonneesControle = {
  classe_id: string;
  titre: string;
  date_controle: string;
  matieres: string[];
  config_matieres: ConfigMatieres;
};

const SELECT_CONTROLE = `
  SELECT ct.id, ct.classe_id, c.nom AS classe_nom, ct.titre,
         to_char(ct.date_controle, 'YYYY-MM-DD') AS date_controle,
         ct.matieres, ct.config_matieres, ct.visible,
         (SELECT COUNT(*)::int FROM eleves e WHERE e.classe_id = ct.classe_id AND e.actif = true) AS nb_eleves,
         (SELECT COUNT(DISTINCT n.eleve_id)::int FROM notes_controle n WHERE n.controle_id = ct.id) AS nb_eleves_notes
  FROM controles ct
  JOIN classes c ON c.id = ct.classe_id`;

type Acces = { accountId: string; organisationId: string | null; role: 'admin' | 'professeur' };

async function verifierAccesClasse(classeId: string): Promise<Acces | { erreur: string }> {
  const account = await getCurrentAccount();
  if (!account) return { erreur: 'Non authentifié' };

  const role = await getCurrentUserRole();
  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs et aux administrateurs' };
  }

  if ((await getCurrentUserOrganisationType()) !== 'coran') {
    return { erreur: 'Les contrôles sont réservés à la filière Coran' };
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

async function verifierAccesControle(
  controleId: string
): Promise<(Acces & { controle: Controle }) | { erreur: string }> {
  const controle = await queryOne<Controle>(`${SELECT_CONTROLE} WHERE ct.id = $1`, [controleId]);
  if (!controle) return { erreur: 'Contrôle introuvable' };

  const acces = await verifierAccesClasse(controle.classe_id);
  if ('erreur' in acces) return acces;

  return { ...acces, controle };
}

// Matière hors liste = matière personnalisée, stockée par son libellé
function validerDonnees(data: DonneesControle): string | null {
  if (data.matieres.length === 0) return 'Sélectionnez au moins une matière';
  if (data.matieres.some((m) => m.trim() === '' || m !== m.trim() || m.length > 60)) {
    return 'Nom de matière invalide (60 caractères maximum)';
  }
  if (new Set(data.matieres.map((m) => m.toLowerCase())).size !== data.matieres.length) {
    return 'Une matière est en double';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date_controle)) return 'Date invalide';
  for (const matiere of data.matieres) {
    const { bareme, unite } = configMatiere(data.config_matieres, matiere);
    if (!Number.isInteger(bareme) || bareme < 1 || bareme > BAREME_MAX_CONTROLE) {
      return `${libelleMatiere(matiere)} : le barème doit être un entier entre 1 et ${BAREME_MAX_CONTROLE}`;
    }
    if (unite !== null && !UNITES_RECITATION.some((u) => u.value === unite)) {
      return `${libelleMatiere(matiere)} : unité invalide`;
    }
  }
  if (data.matieres.includes(MATIERE_CORAN)) {
    const { bareme_tajwid } = configMatiere(data.config_matieres, MATIERE_CORAN);
    if (!Number.isInteger(bareme_tajwid) || bareme_tajwid! < 1 || bareme_tajwid! > BAREME_MAX_CONTROLE) {
      return `Tajwid : le barème doit être un entier entre 1 et ${BAREME_MAX_CONTROLE}`;
    }
  }
  return null;
}

// Ne garde que les matières du contrôle
function configNettoyee(data: DonneesControle): ConfigMatieres {
  return Object.fromEntries(
    data.matieres.map((m) => {
      const { bareme, unite, bareme_tajwid } = configMatiere(data.config_matieres, m);
      return [m, m === MATIERE_CORAN ? { bareme, unite, bareme_tajwid } : { bareme, unite }];
    })
  );
}

function revaliderControles() {
  revalidatePath('/prof/controles', 'layout');
  revalidatePath('/admin/controles', 'layout');
  revalidatePath('/admin/eleves', 'layout');
  revalidatePath('/parent/enfants', 'layout');
  revalidatePath('/parent/resultats');
}

export async function getControles(classeId?: string): Promise<ActionResult<Controle[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    const role = await getCurrentUserRole();
    if ((await getCurrentUserOrganisationType()) !== 'coran') {
      return { success: false, error: 'Les contrôles sont réservés à la filière Coran' };
    }

    const params: unknown[] = [];
    let where: string;

    if (role === 'admin') {
      params.push(await requireOrganisationId());
      where = `WHERE c.organisation_id = $1`;
    } else if (role === 'professeur') {
      params.push(account.professeur_id);
      where = `WHERE ct.classe_id IN (
                 SELECT classe_id FROM affectations_profs_classes
                 WHERE professeur_id = $1 AND actif = true
               )`;
    } else {
      return { success: false, error: 'Accès réservé aux professeurs et aux administrateurs' };
    }

    if (classeId) {
      params.push(classeId);
      where += ` AND ct.classe_id = $${params.length}`;
    }

    const controles = await query<Controle>(
      `${SELECT_CONTROLE} ${where} ORDER BY ct.date_controle DESC, ct.created_at DESC LIMIT 200`,
      params
    );

    return { success: true, data: controles };
  } catch (error) {
    logger.error('Erreur chargement contrôles:', error);
    return { success: false, error: 'Impossible de charger les contrôles' };
  }
}

export async function creerControle(data: DonneesControle): Promise<ActionResult<{ id: string }>> {
  try {
    const erreur = validerDonnees(data);
    if (erreur) return { success: false, error: erreur };

    const acces = await verifierAccesClasse(data.classe_id);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const controle = await queryOne<{ id: string }>(
      `INSERT INTO controles (classe_id, titre, date_controle, matieres, config_matieres, cree_par, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        data.classe_id,
        data.titre.trim() || null,
        data.date_controle,
        data.matieres,
        JSON.stringify(configNettoyee(data)),
        acces.accountId,
        acces.organisationId,
      ]
    );

    revaliderControles();
    return { success: true, data: { id: controle!.id } };
  } catch (error) {
    logger.error('Erreur création contrôle:', error);
    return { success: false, error: 'Impossible de créer le contrôle' };
  }
}

// Retirer une matière supprime aussi ses notes ; retirer l'unité efface les nombres récités
export async function modifierControle(
  controleId: string,
  data: Omit<DonneesControle, 'classe_id'>
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesControle(controleId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const donnees = { ...data, classe_id: acces.controle.classe_id };
    const erreur = validerDonnees(donnees);
    if (erreur) return { success: false, error: erreur };
    const config = configNettoyee(donnees);

    const maxima = await query<{ matiere: string; max: number }>(
      `SELECT matiere, MAX(note)::float AS max FROM notes_controle
       WHERE controle_id = $1 GROUP BY matiere`,
      [controleId]
    );
    const depassee = maxima.find((m) => config[m.matiere] && m.max > config[m.matiere].bareme);
    if (depassee) {
      return {
        success: false,
        error: `${libelleMatiere(depassee.matiere)} : une note déjà saisie (${depassee.max}) dépasse ce barème`,
      };
    }

    // Les points max des questions Coran saisies doivent rester égaux au barème
    if (config[MATIERE_CORAN]) {
      const autreTotal = await queryOne<{ total: number }>(
        `SELECT SUM(points_max)::float AS total FROM questions_controle_coran
         WHERE controle_id = $1 GROUP BY eleve_id
         HAVING SUM(points_max) <> $2 LIMIT 1`,
        [controleId, config[MATIERE_CORAN].bareme]
      );
      if (autreTotal) {
        return {
          success: false,
          error: `${libelleMatiere(MATIERE_CORAN)} : des questions déjà saisies totalisent ${autreTotal.total} points, le barème ne peut pas changer`,
        };
      }
    }

    await transaction(async (client) => {
      await client.query(
        `UPDATE controles SET titre = $2, date_controle = $3, matieres = $4, config_matieres = $5, updated_at = now()
         WHERE id = $1`,
        [controleId, data.titre.trim() || null, data.date_controle, data.matieres, JSON.stringify(config)]
      );
      await client.query(
        `DELETE FROM notes_controle WHERE controle_id = $1 AND NOT (matiere = ANY($2::text[]))`,
        [controleId, data.matieres]
      );
      await client.query(
        `UPDATE notes_controle SET nb_recites = NULL
         WHERE controle_id = $1 AND nb_recites IS NOT NULL AND matiere = ANY($2::text[])`,
        [controleId, data.matieres.filter((m) => config[m].unite === null)]
      );
      if (!config[MATIERE_CORAN]) {
        await client.query('DELETE FROM questions_controle_coran WHERE controle_id = $1', [controleId]);
        await client.query('DELETE FROM tajwid_controle_coran WHERE controle_id = $1', [controleId]);
      }
    });

    revaliderControles();
    return { success: true };
  } catch (error) {
    logger.error('Erreur modification contrôle:', error);
    return { success: false, error: 'Impossible de modifier le contrôle' };
  }
}

export async function supprimerControle(controleId: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesControle(controleId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    await execute('DELETE FROM controles WHERE id = $1', [controleId]);

    revaliderControles();
    return { success: true };
  } catch (error) {
    logger.error('Erreur suppression contrôle:', error);
    return { success: false, error: 'Impossible de supprimer le contrôle' };
  }
}

export async function changerVisibiliteControle(
  controleId: string,
  visible: boolean
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesControle(controleId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    await execute('UPDATE controles SET visible = $2, updated_at = now() WHERE id = $1', [
      controleId,
      visible,
    ]);

    revaliderControles();
    return { success: true };
  } catch (error) {
    logger.error('Erreur visibilité contrôle:', error);
    return { success: false, error: 'Impossible de changer la visibilité' };
  }
}

export async function getControleSaisie(controleId: string): Promise<ActionResult<ControleSaisie>> {
  try {
    const acces = await verifierAccesControle(controleId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    // Les élèves notés puis sortis de la classe restent affichés pour ne pas perdre leurs notes
    const eleves = await query<EleveControle>(
      `SELECT e.id, e.prenom, e.nom,
              COALESCE(
                (SELECT json_object_agg(n.matiere, n.note::float)
                 FROM notes_controle n
                 WHERE n.controle_id = $1 AND n.eleve_id = e.id),
                '{}'::json
              ) AS notes,
              COALESCE(
                (SELECT json_object_agg(n.matiere, n.nb_recites)
                 FROM notes_controle n
                 WHERE n.controle_id = $1 AND n.eleve_id = e.id AND n.nb_recites IS NOT NULL),
                '{}'::json
              ) AS recites,
              COALESCE(
                (SELECT json_agg(json_build_object(
                          'points_max', q.points_max::float, 'note', q.note::float
                        ) ORDER BY q.ordre)
                 FROM questions_controle_coran q
                 WHERE q.controle_id = $1 AND q.eleve_id = e.id),
                '[]'::json
              ) AS questions_coran,
              (SELECT json_build_object('actif', t.actif, 'bareme', t.bareme, 'note', t.note::float)
               FROM tajwid_controle_coran t
               WHERE t.controle_id = $1 AND t.eleve_id = e.id) AS tajwid,
              EXISTS (SELECT 1 FROM validations_controle v
                      WHERE v.controle_id = $1 AND v.eleve_id = e.id) AS vu_parent
       FROM eleves e
       WHERE (e.classe_id = $2 AND e.actif = true)
          OR e.id IN (SELECT eleve_id FROM notes_controle WHERE controle_id = $1)
          OR e.id IN (SELECT eleve_id FROM tajwid_controle_coran WHERE controle_id = $1)
       ORDER BY e.prenom, e.nom`,
      [controleId, acces.controle.classe_id]
    );

    return { success: true, data: { controle: acces.controle, eleves } };
  } catch (error) {
    logger.error('Erreur chargement saisie contrôle:', error);
    return { success: false, error: 'Impossible de charger le contrôle' };
  }
}

function validerQuestionsCoran(questions: QuestionCoran[], bareme: number): string | null {
  const libelle = libelleMatiere(MATIERE_CORAN);
  if (questions.length > QUESTIONS_CORAN_MAX) {
    return `${libelle} : ${QUESTIONS_CORAN_MAX} questions maximum`;
  }
  for (const [i, q] of questions.entries()) {
    const question = `${libelle}, question ${i + 1}`;
    if (!Number.isFinite(q.points_max) || q.points_max <= 0) return `${question} : points invalides`;
    if (!Number.isFinite(q.note) || q.note < 0 || q.note > q.points_max) {
      return `${question} : la note doit être entre 0 et ${q.points_max}`;
    }
  }
  const totalCentiemes = questions.reduce((t, q) => t + Math.round(q.points_max * 100), 0);
  if (questions.length > 0 && totalCentiemes !== bareme * 100) {
    return `${libelle} : le total des points des questions (${totalCentiemes / 100}) doit être égal au barème (${bareme})`;
  }
  return null;
}

// note = null efface la note de la matière ; nb_recites n'est gardé que si la matière a une unité.
// Avec des questions Coran, la note Coran est la somme de leurs notes.
// tajwid = null laisse la tajwid de l'élève telle quelle.
export async function enregistrerNotesControle(
  controleId: string,
  eleveId: string,
  notesSaisies: { matiere: string; note: number | null; nb_recites: number | null }[],
  questionsCoran: QuestionCoran[] = [],
  tajwidSaisie: TajwidCoran | null = null
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesControle(controleId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const questions = questionsCoran.map((q) => ({
      ...q,
      points_max: Math.round(q.points_max * 100) / 100,
      note: Math.round(q.note * 100) / 100,
    }));
    if (questions.length > 0) {
      if (!acces.controle.matieres.includes(MATIERE_CORAN)) {
        return { success: false, error: 'Ce contrôle ne comporte pas de Coran' };
      }
      const erreurQuestions = validerQuestionsCoran(
        questions,
        configMatiere(acces.controle.config_matieres, MATIERE_CORAN).bareme
      );
      if (erreurQuestions) return { success: false, error: erreurQuestions };
    }
    const tajwid = tajwidSaisie && {
      ...tajwidSaisie,
      note: tajwidSaisie.note === null ? null : Math.round(tajwidSaisie.note * 100) / 100,
    };
    const baremeTajwidDefaut = configMatiere(acces.controle.config_matieres, MATIERE_CORAN).bareme_tajwid!;
    if (tajwid) {
      if (!acces.controle.matieres.includes(MATIERE_CORAN)) {
        return { success: false, error: 'Ce contrôle ne comporte pas de Coran' };
      }
      if (tajwid.actif) {
        if (!Number.isInteger(tajwid.bareme) || tajwid.bareme < 1 || tajwid.bareme > BAREME_MAX_CONTROLE) {
          return { success: false, error: `Tajwid : le barème doit être un entier entre 1 et ${BAREME_MAX_CONTROLE}` };
        }
        if (tajwid.note !== null && (!Number.isFinite(tajwid.note) || tajwid.note < 0 || tajwid.note > tajwid.bareme)) {
          return { success: false, error: `Tajwid : la note doit être entre 0 et ${tajwid.bareme}` };
        }
      }
    }
    const sommeQuestions = questions.reduce((t, q) => t + Math.round(q.note * 100), 0) / 100;
    const notes = notesSaisies.map((n) =>
      n.matiere === MATIERE_CORAN && questions.length > 0 ? { ...n, note: sommeQuestions } : n
    );

    for (const { matiere, note, nb_recites } of notes) {
      if (!acces.controle.matieres.includes(matiere)) {
        return { success: false, error: 'Matière absente de ce contrôle' };
      }
      const { bareme, unite } = configMatiere(acces.controle.config_matieres, matiere);
      if (note !== null && (!Number.isFinite(note) || note < 0 || note > bareme)) {
        return {
          success: false,
          error: `${libelleMatiere(matiere)} : la note doit être comprise entre 0 et ${bareme}`,
        };
      }
      if (nb_recites !== null) {
        if (unite === null) return { success: false, error: `${libelleMatiere(matiere)} : pas de récitation à compter` };
        if (note === null) return { success: false, error: `${libelleMatiere(matiere)} : saisissez la note` };
        if (!Number.isInteger(nb_recites) || nb_recites < 0 || nb_recites > 10000) {
          return { success: false, error: `${libelleMatiere(matiere)} : nombre récité invalide` };
        }
      }
    }

    const eleve = await queryOne<{ id: string }>(
      `SELECT id FROM eleves
       WHERE id = $1
         AND (classe_id = $2
              OR id IN (SELECT eleve_id FROM notes_controle WHERE controle_id = $3)
              OR id IN (SELECT eleve_id FROM tajwid_controle_coran WHERE controle_id = $3))`,
      [eleveId, acces.controle.classe_id, controleId]
    );
    if (!eleve) return { success: false, error: "Cet élève n'est pas dans la classe du contrôle" };

    const aEnregistrer = notes.filter((n) => n.note !== null);
    const aEffacer = notes.filter((n) => n.note === null).map((n) => n.matiere);

    await transaction(async (client) => {
      if (aEnregistrer.length > 0) {
        await client.query(
          `INSERT INTO notes_controle (controle_id, eleve_id, matiere, note, nb_recites, modifie_par)
           SELECT $1::uuid, $2::uuid, matiere, note, nb_recites, $6::uuid
           FROM unnest($3::text[], $4::numeric[], $5::int[]) AS t(matiere, note, nb_recites)
           ON CONFLICT (controle_id, eleve_id, matiere) DO UPDATE
           SET note = EXCLUDED.note, nb_recites = EXCLUDED.nb_recites,
               modifie_par = EXCLUDED.modifie_par, updated_at = now()`,
          [
            controleId,
            eleveId,
            aEnregistrer.map((n) => n.matiere),
            aEnregistrer.map((n) => Math.round(n.note! * 100) / 100),
            aEnregistrer.map((n) => n.nb_recites),
            acces.accountId,
          ]
        );
      }
      if (aEffacer.length > 0) {
        await client.query(
          `DELETE FROM notes_controle
           WHERE controle_id = $1 AND eleve_id = $2 AND matiere = ANY($3::text[])`,
          [controleId, eleveId, aEffacer]
        );
      }
      await client.query(
        'DELETE FROM questions_controle_coran WHERE controle_id = $1 AND eleve_id = $2',
        [controleId, eleveId]
      );
      if (questions.length > 0) {
        await client.query(
          `INSERT INTO questions_controle_coran (controle_id, eleve_id, ordre, points_max, note)
           SELECT $1::uuid, $2::uuid, ordre, points_max, note
           FROM unnest($3::numeric[], $4::numeric[]) WITH ORDINALITY AS t(points_max, note, ordre)`,
          [
            controleId,
            eleveId,
            questions.map((q) => q.points_max),
            questions.map((q) => q.note),
          ]
        );
      }
      // Tajwid activée, sans note et au barème par défaut : rien à stocker
      if (tajwid) {
        if (tajwid.actif && tajwid.note === null && tajwid.bareme === baremeTajwidDefaut) {
          await client.query(
            'DELETE FROM tajwid_controle_coran WHERE controle_id = $1 AND eleve_id = $2',
            [controleId, eleveId]
          );
        } else {
          await client.query(
            `INSERT INTO tajwid_controle_coran (controle_id, eleve_id, actif, bareme, note)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (controle_id, eleve_id) DO UPDATE
             SET actif = EXCLUDED.actif, bareme = EXCLUDED.bareme, note = EXCLUDED.note`,
            [
              controleId,
              eleveId,
              tajwid.actif,
              tajwid.actif ? tajwid.bareme : null,
              tajwid.actif ? tajwid.note : null,
            ]
          );
        }
      }
      // Notes modifiées : le parent doit revalider
      await client.query(
        'DELETE FROM validations_controle WHERE controle_id = $1 AND eleve_id = $2',
        [controleId, eleveId]
      );
    });

    revaliderControles();
    return { success: true };
  } catch (error) {
    logger.error('Erreur enregistrement notes contrôle:', error);
    return { success: false, error: "Impossible d'enregistrer les notes" };
  }
}

// Parent : uniquement les contrôles rendus visibles, pour ses enfants
export async function getResultatsControlesEleve(
  eleveId: string
): Promise<ActionResult<ResultatControle[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    const role = await getCurrentUserRole();
    let visiblesSeulement = true;

    if (role === 'parent') {
      const liaison = await queryOne<{ id: string }>(
        'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
        [account.id, eleveId]
      );
      if (!liaison) return { success: false, error: 'Enfant non trouvé ou accès refusé' };
    } else if (role === 'admin') {
      const eleve = await queryOne<{ organisation_id: string | null }>(
        'SELECT organisation_id FROM eleves WHERE id = $1',
        [eleveId]
      );
      if (!eleve || eleve.organisation_id !== (await requireOrganisationId())) {
        return { success: false, error: 'Accès refusé' };
      }
      visiblesSeulement = false;
    } else if (role === 'professeur') {
      const eleve = await queryOne<{ id: string }>(
        `SELECT e.id FROM eleves e
         JOIN affectations_profs_classes a ON a.classe_id = e.classe_id AND a.actif = true
         WHERE e.id = $1 AND a.professeur_id = $2`,
        [eleveId, account.professeur_id]
      );
      if (!eleve) return { success: false, error: 'Accès refusé' };
      visiblesSeulement = false;
    } else {
      return { success: false, error: 'Accès refusé' };
    }

    const resultats = await query<ResultatControle>(
      `SELECT ct.id, ct.titre, to_char(ct.date_controle, 'YYYY-MM-DD') AS date_controle,
              c.nom AS classe_nom, ct.visible,
              (SELECT to_char(v.valide_le, 'YYYY-MM-DD') FROM validations_controle v
               WHERE v.controle_id = ct.id AND v.eleve_id = $1) AS valide_le,
              json_agg(json_build_object(
                         'matiere', n.matiere,
                         'note', n.note::float,
                         'bareme', COALESCE((ct.config_matieres -> n.matiere ->> 'bareme')::int, 20),
                         'unite', CASE WHEN n.matiere = $3 THEN $4 ELSE ct.config_matieres -> n.matiere ->> 'unite' END,
                         'nb_recites', n.nb_recites
                       ) ORDER BY array_position(ct.matieres, n.matiere)) AS notes,
              COALESCE(
                (SELECT json_agg(json_build_object(
                          'points_max', q.points_max::float, 'note', q.note::float
                        ) ORDER BY q.ordre)
                 FROM questions_controle_coran q
                 WHERE q.controle_id = ct.id AND q.eleve_id = $1),
                '[]'::json
              ) AS questions_coran,
              (SELECT json_build_object('note', t.note::float, 'bareme', t.bareme)
               FROM tajwid_controle_coran t
               WHERE t.controle_id = ct.id AND t.eleve_id = $1 AND t.actif AND t.note IS NOT NULL) AS tajwid
       FROM notes_controle n
       JOIN controles ct ON ct.id = n.controle_id
       JOIN classes c ON c.id = ct.classe_id
       WHERE n.eleve_id = $1 AND ($2::boolean = false OR ct.visible = true)
       GROUP BY ct.id, c.nom
       ORDER BY ct.date_controle DESC, ct.created_at DESC`,
      [eleveId, visiblesSeulement, MATIERE_CORAN, UNITE_CORAN]
    );

    return { success: true, data: resultats };
  } catch (error) {
    logger.error('Erreur chargement résultats contrôles:', error);
    return { success: false, error: 'Impossible de charger les résultats' };
  }
}

// Parent : confirme avoir vu les notes d'un contrôle visible de son enfant
export async function validerResultatControle(
  controleId: string,
  eleveId: string
): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };
    if ((await getCurrentUserRole()) !== 'parent') return { success: false, error: 'Accès refusé' };

    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, eleveId]
    );
    if (!liaison) return { success: false, error: 'Enfant non trouvé ou accès refusé' };

    const controle = await queryOne<{ id: string }>(
      `SELECT ct.id FROM controles ct
       WHERE ct.id = $1 AND ct.visible = true
         AND EXISTS (SELECT 1 FROM notes_controle n WHERE n.controle_id = ct.id AND n.eleve_id = $2)`,
      [controleId, eleveId]
    );
    if (!controle) return { success: false, error: 'Contrôle introuvable' };

    await execute(
      `INSERT INTO validations_controle (controle_id, eleve_id, parent_account_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (controle_id, eleve_id) DO NOTHING`,
      [controleId, eleveId, account.id]
    );

    revaliderControles();
    return { success: true };
  } catch (error) {
    logger.error('Erreur validation résultat contrôle:', error);
    return { success: false, error: 'Impossible de valider' };
  }
}
