'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { deleteFile } from '@/lib/storage/local';
import { logger } from '@/lib/utils/logger';

type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type ResultatPoeme = 'recite' | 'a_refaire';

export type Poeme = {
  id: string;
  titre: string;
  nb_vers: number;
  // null : poeme ajoute par l'administration
  professeur_id: string | null;
  // Visible dans toutes les classes de la filiere ; sinon seulement dans `classes`
  toutes_classes: boolean;
  auteur: string | null;
  classes: { id: string; nom: string }[];
};

export type RecitationPoeme = {
  id: string;
  poeme_id: string;
  eleve_id: string;
  vers_debut: number;
  vers_fin: number;
  resultat: ResultatPoeme;
  // Côté arabe uniquement, facultative
  note_sur_20: number | null;
  remarque: string | null;
  date_recitation: string;
  created_at: string;
  professeur: string | null;
};

export type EleveSeancePoeme = {
  id: string;
  prenom: string;
  nom: string;
  presence_statut: 'present' | 'absent' | 'retard' | null;
  // Dernier vers recite (0 : pas encore commence)
  position: number;
  recitations_du_jour: RecitationPoeme[];
};

// Visibilite d'un poeme dans une classe : ouvert a toutes les classes, ou rattache a la classe
const VISIBLE_DANS_CLASSE = `(p.organisation_id = c.organisation_id
  AND (p.toutes_classes
       OR EXISTS (SELECT 1 FROM poemes_classes pc WHERE pc.poeme_id = p.id AND pc.classe_id = c.id)))`;

const COLONNES_POEME = `p.id, p.titre, p.nb_vers, p.professeur_id, p.toutes_classes,
  CASE WHEN pr.id IS NULL THEN NULL ELSE pr.prenom || ' ' || pr.nom END AS auteur,
  (SELECT COALESCE(json_agg(json_build_object('id', cl.id, 'nom', cl.nom) ORDER BY cl.nom), '[]'::json)
   FROM poemes_classes pc JOIN classes cl ON cl.id = pc.classe_id
   WHERE pc.poeme_id = p.id) AS classes`;

const COLONNES_RECITATION = `r.id, r.poeme_id, r.eleve_id, r.vers_debut, r.vers_fin, r.resultat, r.note_sur_20::float AS note_sur_20, r.remarque,
  to_char(r.date_recitation, 'YYYY-MM-DD') AS date_recitation, r.created_at,
  CASE WHEN pf.id IS NULL THEN NULL ELSE pf.prenom || ' ' || pf.nom END AS professeur`;

const POSITION_ELEVE = `COALESCE((SELECT rp.vers_fin FROM recitations_poemes rp
  WHERE rp.eleve_id = e.id AND rp.poeme_id = p.id AND rp.resultat = 'recite'
  ORDER BY rp.date_recitation DESC, rp.created_at DESC LIMIT 1), 0)`;

async function getContexte() {
  const account = await getCurrentAccount();
  if (!account) return null;
  const role = await getCurrentUserRole();
  if (!role) return null;
  const organisationId = (await getCurrentUserOrganisationId()) ?? null;
  return { account, role, organisationId, estAdmin: role === 'admin' || role === 'admin_system' };
}

async function profAffecte(professeurId: string, classeId: string): Promise<boolean> {
  const affectation = await queryOne<{ id: string }>(
    `SELECT id FROM affectations_profs_classes
     WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
    [professeurId, classeId]
  );
  return !!affectation;
}

/**
 * Droit de lecture d'un poeme (PDF compris) : admin de l'organisation, prof d'une classe
 * ou le poeme est visible (ou son auteur), parent d'un enfant d'une telle classe.
 */
export async function peutVoirPoeme(poemeId: string): Promise<boolean> {
  const ctx = await getContexte();
  if (!ctx) return false;
  const { account, role, organisationId, estAdmin } = ctx;

  if (estAdmin) {
    const poeme = await queryOne<{ id: string }>(
      'SELECT id FROM poemes WHERE id = $1 AND organisation_id = $2',
      [poemeId, organisationId]
    );
    return !!poeme;
  }

  if (role === 'professeur') {
    if (!account.professeur_id) return false;
    const poeme = await queryOne<{ id: string }>(
      `SELECT p.id FROM poemes p
       WHERE p.id = $1
         AND (p.professeur_id = $2
              OR EXISTS (SELECT 1 FROM affectations_profs_classes a
                         JOIN classes c ON c.id = a.classe_id
                         WHERE a.professeur_id = $2 AND a.actif = true AND ${VISIBLE_DANS_CLASSE}))`,
      [poemeId, account.professeur_id]
    );
    return !!poeme;
  }

  if (role === 'parent') {
    const poeme = await queryOne<{ id: string }>(
      `SELECT p.id FROM poemes p
       WHERE p.id = $1
         AND EXISTS (SELECT 1 FROM parent_eleves pe
                     JOIN eleves e ON e.id = pe.eleve_id
                     JOIN classes c ON c.id = e.classe_id
                     WHERE pe.parent_account_id = $2 AND pe.actif = true AND ${VISIBLE_DANS_CLASSE})`,
      [poemeId, account.id]
    );
    return !!poeme;
  }

  return false;
}

// =====================================================
// POEMES (prof et admin)
// =====================================================

/**
 * Prof : poemes visibles dans ses classes, et ceux qu'il a ajoutes.
 * Admin : tous les poemes de l'organisation.
 */
export async function getPoemes(): Promise<ActionResult<Poeme[]>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, role, organisationId, estAdmin } = ctx;

    if (estAdmin) {
      const poemes = await query<Poeme>(
        `SELECT ${COLONNES_POEME}
         FROM poemes p LEFT JOIN professeurs pr ON pr.id = p.professeur_id
         WHERE p.organisation_id = $1
         ORDER BY (NOT p.toutes_classes), p.titre`,
        [organisationId]
      );
      return { success: true, data: poemes };
    }

    if (role !== 'professeur' || !account.professeur_id) {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const poemes = await query<Poeme>(
      `SELECT ${COLONNES_POEME}
       FROM poemes p LEFT JOIN professeurs pr ON pr.id = p.professeur_id
       WHERE p.professeur_id = $1
          OR EXISTS (SELECT 1 FROM affectations_profs_classes a
                     JOIN classes c ON c.id = a.classe_id
                     WHERE a.professeur_id = $1 AND a.actif = true AND ${VISIBLE_DANS_CLASSE})
       ORDER BY (NOT p.toutes_classes), p.titre`,
      [account.professeur_id]
    );
    return { success: true, data: poemes };
  } catch (error) {
    logger.error('[getPoemes] Erreur:', error);
    return { success: false, error: 'Erreur lors du chargement des poèmes' };
  }
}

/**
 * Supprime un poeme, son PDF et son suivi. Admin : tout poeme de l'organisation.
 * Prof : seulement ceux qu'il a ajoutes.
 */
export async function supprimerPoeme(poemeId: string): Promise<ActionResult<void>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, organisationId, estAdmin } = ctx;

    const poeme = await queryOne<{ fichier_path: string; professeur_id: string | null; organisation_id: string }>(
      'SELECT fichier_path, professeur_id, organisation_id FROM poemes WHERE id = $1',
      [poemeId]
    );
    if (!poeme) return { success: false, error: 'Poème introuvable' };

    const autorise = estAdmin
      ? poeme.organisation_id === organisationId
      : !!account.professeur_id && poeme.professeur_id === account.professeur_id;
    if (!autorise) return { success: false, error: 'Vous ne pouvez pas supprimer ce poème' };

    await execute('DELETE FROM poemes WHERE id = $1', [poemeId]);
    await deleteFile(poeme.fichier_path);

    revalidatePath('/prof/poemes');
    revalidatePath('/admin/poemes');
    revalidatePath('/parent/poemes');
    return { success: true };
  } catch (error) {
    logger.error('[supprimerPoeme] Erreur:', error);
    return { success: false, error: 'Erreur lors de la suppression' };
  }
}

// =====================================================
// SUIVI D'UN POEME (prof et admin)
// =====================================================

export type SuiviPoeme = {
  poeme: Poeme;
  classes: {
    id: string;
    nom: string;
    eleves: { id: string; prenom: string; nom: string; position: number; derniere_date: string | null }[];
  }[];
};

/**
 * Avancement de chaque eleve sur un poeme, par classe ou le poeme est visible
 * (pour un prof : seulement ses classes).
 */
export async function getSuiviPoeme(poemeId: string): Promise<ActionResult<SuiviPoeme>> {
  try {
    if (!(await peutVoirPoeme(poemeId))) {
      return { success: false, error: 'Poème introuvable' };
    }
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, estAdmin } = ctx;

    const poeme = await queryOne<Poeme>(
      `SELECT ${COLONNES_POEME}
       FROM poemes p LEFT JOIN professeurs pr ON pr.id = p.professeur_id
       WHERE p.id = $1`,
      [poemeId]
    );
    if (!poeme) return { success: false, error: 'Poème introuvable' };

    const filtreClasses = estAdmin
      ? ''
      : `AND EXISTS (SELECT 1 FROM affectations_profs_classes a
                     WHERE a.classe_id = c.id AND a.professeur_id = $2 AND a.actif = true)`;

    const classes = await query<SuiviPoeme['classes'][number]>(
      `SELECT c.id, c.nom,
         (SELECT COALESCE(json_agg(json_build_object(
             'id', e.id, 'prenom', e.prenom, 'nom', e.nom,
             'position', ${POSITION_ELEVE},
             'derniere_date', (SELECT to_char(MAX(rp.date_recitation), 'YYYY-MM-DD') FROM recitations_poemes rp
                               WHERE rp.eleve_id = e.id AND rp.poeme_id = p.id)
           ) ORDER BY e.prenom), '[]'::json)
          FROM eleves e WHERE e.classe_id = c.id AND e.actif = true) AS eleves
       FROM classes c, poemes p
       WHERE p.id = $1 AND ${VISIBLE_DANS_CLASSE} ${filtreClasses}
       ORDER BY c.nom`,
      estAdmin ? [poemeId] : [poemeId, account.professeur_id]
    );

    return { success: true, data: { poeme, classes } };
  } catch (error) {
    logger.error('[getSuiviPoeme] Erreur:', error);
    return { success: false, error: 'Erreur lors du chargement du suivi' };
  }
}

/**
 * Historique d'un eleve sur un poeme (prof de sa classe, admin ou parent)
 */
export async function getHistoriquePoemeEleve(
  poemeId: string,
  eleveId: string
): Promise<ActionResult<RecitationPoeme[]>> {
  try {
    if (!(await peutVoirEleve(eleveId))) return { success: false, error: 'Accès refusé' };

    const recitations = await query<RecitationPoeme>(
      `SELECT ${COLONNES_RECITATION}
       FROM recitations_poemes r LEFT JOIN professeurs pf ON pf.id = r.professeur_id
       WHERE r.poeme_id = $1 AND r.eleve_id = $2
       ORDER BY r.date_recitation DESC, r.created_at DESC
       LIMIT 50`,
      [poemeId, eleveId]
    );
    return { success: true, data: recitations };
  } catch (error) {
    logger.error('[getHistoriquePoemeEleve] Erreur:', error);
    return { success: false, error: 'Erreur lors du chargement de l\'historique' };
  }
}

async function peutVoirEleve(eleveId: string): Promise<boolean> {
  const ctx = await getContexte();
  if (!ctx) return false;
  const { account, role, organisationId, estAdmin } = ctx;

  if (estAdmin) {
    const eleve = await queryOne<{ id: string }>(
      'SELECT id FROM eleves WHERE id = $1 AND organisation_id = $2',
      [eleveId, organisationId]
    );
    return !!eleve;
  }
  if (role === 'parent') {
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, eleveId]
    );
    return !!liaison;
  }
  if (role === 'professeur' && account.professeur_id) {
    const eleve = await queryOne<{ classe_id: string | null }>(
      'SELECT classe_id FROM eleves WHERE id = $1',
      [eleveId]
    );
    return !!eleve?.classe_id && (await profAffecte(account.professeur_id, eleve.classe_id));
  }
  return false;
}

// =====================================================
// SEANCE (prof)
// =====================================================

export type SeancePoeme = {
  classe: { id: string; nom: string };
  poemes: Poeme[];
  poeme: Poeme | null;
  eleves: EleveSeancePoeme[];
  // Côté arabe : note sur 20 en plus du résultat
  noteSur20: boolean;
};

/**
 * Seance de poeme d'une classe : les poemes disponibles et, si un poeme est choisi,
 * la position de chaque eleve et ses passages du jour.
 */
export async function getSeancePoeme(
  classeId: string,
  poemeId?: string
): Promise<ActionResult<SeancePoeme>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, role, estAdmin } = ctx;

    if (!estAdmin) {
      if (role !== 'professeur' || !account.professeur_id) {
        return { success: false, error: 'Accès réservé aux professeurs' };
      }
      if (!(await profAffecte(account.professeur_id, classeId))) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    const classe = await queryOne<{ id: string; nom: string }>(
      'SELECT id, nom FROM classes WHERE id = $1',
      [classeId]
    );
    if (!classe) return { success: false, error: 'Classe introuvable' };

    const poemes = await query<Poeme>(
      `SELECT ${COLONNES_POEME}
       FROM poemes p
       JOIN classes c ON c.id = $1
       LEFT JOIN professeurs pr ON pr.id = p.professeur_id
       WHERE ${VISIBLE_DANS_CLASSE}
       ORDER BY (NOT p.toutes_classes), p.titre`,
      [classeId]
    );

    const noteSur20 = (await getCurrentUserOrganisationType()) === 'arabe';

    const poeme = poemeId ? poemes.find((p) => p.id === poemeId) ?? null : null;
    if (!poeme) {
      return { success: true, data: { classe, poemes, poeme: null, eleves: [], noteSur20 } };
    }

    const eleves = await query<EleveSeancePoeme>(
      `SELECT e.id, e.prenom, e.nom,
              pres.statut AS presence_statut,
              ${POSITION_ELEVE} AS position,
              (SELECT COALESCE(json_agg(j ORDER BY j.created_at), '[]'::json) FROM (
                 SELECT ${COLONNES_RECITATION}
                 FROM recitations_poemes r LEFT JOIN professeurs pf ON pf.id = r.professeur_id
                 WHERE r.eleve_id = e.id AND r.poeme_id = p.id AND r.date_recitation = CURRENT_DATE
               ) j) AS recitations_du_jour
       FROM eleves e
       JOIN poemes p ON p.id = $2
       LEFT JOIN presences pres ON pres.eleve_id = e.id AND pres.date = CURRENT_DATE AND pres.classe_id = $1
       WHERE e.classe_id = $1 AND e.actif = true
       ORDER BY e.prenom`,
      [classeId, poeme.id]
    );

    return { success: true, data: { classe, poemes, poeme, eleves, noteSur20 } };
  } catch (error) {
    logger.error('[getSeancePoeme] Erreur:', error);
    return { success: false, error: 'Erreur lors du chargement de la séance' };
  }
}

/**
 * Poeme choisi pour les seances de recitation et de revision de la classe (poeme null si aucun).
 */
export async function getPoemeSeance(classeId: string): Promise<ActionResult<SeancePoeme>> {
  const classe = await queryOne<{ poeme_seance_id: string | null }>(
    'SELECT poeme_seance_id FROM classes WHERE id = $1',
    [classeId]
  );
  return getSeancePoeme(classeId, classe?.poeme_seance_id ?? undefined);
}

export async function choisirPoemeSeance(
  classeId: string,
  poemeId: string | null
): Promise<ActionResult<void>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, role, organisationId, estAdmin } = ctx;

    const classe = await queryOne<{ organisation_id: string | null }>(
      'SELECT organisation_id FROM classes WHERE id = $1',
      [classeId]
    );
    if (!classe) return { success: false, error: 'Classe introuvable' };

    if (estAdmin) {
      if (classe.organisation_id !== organisationId) return { success: false, error: 'Accès refusé' };
    } else if (role !== 'professeur' || !account.professeur_id
               || !(await profAffecte(account.professeur_id, classeId))) {
      return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
    }

    if (poemeId) {
      const poeme = await queryOne<{ id: string }>(
        `SELECT p.id FROM poemes p JOIN classes c ON c.id = $2
         WHERE p.id = $1 AND ${VISIBLE_DANS_CLASSE}`,
        [poemeId, classeId]
      );
      if (!poeme) return { success: false, error: 'Poème non disponible pour cette classe' };
    }

    await execute('UPDATE classes SET poeme_seance_id = $2 WHERE id = $1', [classeId, poemeId]);
    return { success: true };
  } catch (error) {
    logger.error('[choisirPoemeSeance] Erreur:', error);
    return { success: false, error: 'Erreur lors du changement de poème' };
  }
}

/**
 * Note un passage : vers X a Y, recite ou a refaire.
 */
export async function noterRecitationPoeme(data: {
  poemeId: string;
  eleveId: string;
  versDebut: number;
  versFin: number;
  resultat: ResultatPoeme;
  noteSur20?: number | null;
  remarque?: string;
}): Promise<ActionResult<RecitationPoeme>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, role, estAdmin } = ctx;

    if (!estAdmin && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const eleve = await queryOne<{ prenom: string; nom: string; classe_id: string | null; organisation_id: string | null }>(
      'SELECT prenom, nom, classe_id, organisation_id FROM eleves WHERE id = $1',
      [data.eleveId]
    );
    if (!eleve?.classe_id) return { success: false, error: 'Élève introuvable' };

    if (!estAdmin && !(account.professeur_id && (await profAffecte(account.professeur_id, eleve.classe_id)))) {
      return { success: false, error: 'Vous n\'êtes pas affecté à la classe de cet élève' };
    }

    const poeme = await queryOne<{ titre: string; nb_vers: number }>(
      `SELECT p.titre, p.nb_vers FROM poemes p JOIN classes c ON c.id = $2
       WHERE p.id = $1 AND ${VISIBLE_DANS_CLASSE}`,
      [data.poemeId, eleve.classe_id]
    );
    if (!poeme) return { success: false, error: 'Poème non disponible pour cette classe' };

    if (!Number.isInteger(data.versDebut) || !Number.isInteger(data.versFin)
        || data.versDebut < 1 || data.versFin < data.versDebut || data.versFin > poeme.nb_vers) {
      return { success: false, error: `Vers invalides (1 à ${poeme.nb_vers})` };
    }
    if (data.resultat !== 'recite' && data.resultat !== 'a_refaire') {
      return { success: false, error: 'Résultat invalide' };
    }
    if (data.noteSur20 != null && !(data.noteSur20 >= 0 && data.noteSur20 <= 20)) {
      return { success: false, error: 'La note doit être comprise entre 0 et 20' };
    }

    const inseree = await queryOne<{ id: string }>(
      `INSERT INTO recitations_poemes
         (poeme_id, eleve_id, professeur_id, classe_id, vers_debut, vers_fin, resultat, remarque, organisation_id, note_sur_20)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        data.poemeId,
        data.eleveId,
        account.professeur_id || null,
        eleve.classe_id,
        data.versDebut,
        data.versFin,
        data.resultat,
        data.remarque?.trim() || null,
        eleve.organisation_id,
        data.noteSur20 ?? null,
      ]
    );

    const recitation = await queryOne<RecitationPoeme>(
      `SELECT ${COLONNES_RECITATION}
       FROM recitations_poemes r LEFT JOIN professeurs pf ON pf.id = r.professeur_id
       WHERE r.id = $1`,
      [inseree!.id]
    );

    const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);
    await sendPushToSubscriptions(subscriptions, {
      title: `Poème - ${eleve.prenom} ${eleve.nom}`,
      body: `${poeme.titre} (v.${data.versDebut}-${data.versFin}) : ${data.resultat === 'recite' ? 'récité' : 'à refaire'}`,
      icon: '/icon-192x192.png',
      data: {
        type: 'poeme',
        eleveId: data.eleveId,
        url: '/parent/poemes',
        refId: inseree!.id,
      },
    }).catch((error) => {
      logger.error('[noterRecitationPoeme] Erreur envoi notification:', error);
    });

    revalidatePath('/prof/poemes');
    revalidatePath('/parent/poemes');

    return { success: true, data: recitation! };
  } catch (error) {
    logger.error('[noterRecitationPoeme] Erreur:', error);
    return { success: false, error: 'Erreur lors de l\'enregistrement' };
  }
}

/**
 * Annule un passage saisi par erreur (son auteur ou un admin)
 */
// Renvoie la nouvelle position de l'eleve sur le poeme, apres annulation du passage
export async function supprimerRecitationPoeme(recitationId: string): Promise<ActionResult<{ position: number }>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    const { account, organisationId, estAdmin } = ctx;

    const recitation = await queryOne<{
      professeur_id: string | null;
      organisation_id: string | null;
      eleve_id: string;
      poeme_id: string;
    }>(
      'SELECT professeur_id, organisation_id, eleve_id, poeme_id FROM recitations_poemes WHERE id = $1',
      [recitationId]
    );
    if (!recitation) return { success: false, error: 'Passage introuvable' };

    const autorise = estAdmin
      ? recitation.organisation_id === organisationId
      : !!account.professeur_id && recitation.professeur_id === account.professeur_id;
    if (!autorise) return { success: false, error: 'Vous ne pouvez pas supprimer ce passage' };

    await execute('DELETE FROM recitations_poemes WHERE id = $1', [recitationId]);

    const suivant = await queryOne<{ vers_fin: number }>(
      `SELECT vers_fin FROM recitations_poemes
       WHERE eleve_id = $1 AND poeme_id = $2 AND resultat = 'recite'
       ORDER BY date_recitation DESC, created_at DESC LIMIT 1`,
      [recitation.eleve_id, recitation.poeme_id]
    );

    revalidatePath('/prof/poemes');
    revalidatePath('/parent/poemes');
    return { success: true, data: { position: suivant?.vers_fin ?? 0 } };
  } catch (error) {
    logger.error('[supprimerRecitationPoeme] Erreur:', error);
    return { success: false, error: 'Erreur lors de la suppression' };
  }
}

// =====================================================
// PARENT
// =====================================================

export type PoemesEnfant = {
  id: string;
  prenom: string;
  nom: string;
  poemes: (Poeme & { position: number; historique: RecitationPoeme[] })[];
};

/**
 * Le parent a-t-il au moins un enfant en filiere Coran ? Sert a afficher l'onglet Poemes,
 * y compris pour un enfant inscrit dans les deux filieres.
 */
export async function parentAEnfantCoran(): Promise<boolean> {
  const ctx = await getContexte();
  if (!ctx || ctx.role !== 'parent') return false;

  const enfant = await queryOne<{ id: string }>(
    `SELECT e.id FROM parent_eleves pe
     JOIN eleves e ON e.id = pe.eleve_id
     JOIN organisations o ON o.id = e.organisation_id
     WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true
       AND (o.nom ILIKE '%coran%' OR o.nom ILIKE '%qoran%')
     LIMIT 1`,
    [ctx.account.id]
  );
  return !!enfant;
}

/**
 * Pour chaque enfant : les poemes de sa classe, son avancement et ses derniers passages
 */
export async function getPoemesForParent(): Promise<ActionResult<PoemesEnfant[]>> {
  try {
    const ctx = await getContexte();
    if (!ctx) return { success: false, error: 'Non authentifié' };
    if (ctx.role !== 'parent') return { success: false, error: 'Accès réservé aux parents' };

    const enfants = await query<PoemesEnfant>(
      `SELECT e.id, e.prenom, e.nom,
         (SELECT COALESCE(json_agg(json_build_object(
             'id', p.id, 'titre', p.titre, 'nb_vers', p.nb_vers, 'professeur_id', p.professeur_id, 'toutes_classes', p.toutes_classes,
             'auteur', NULL, 'classes', '[]'::json,
             'position', ${POSITION_ELEVE},
             'historique', (SELECT COALESCE(json_agg(h ORDER BY h.date_recitation DESC, h.created_at DESC), '[]'::json) FROM (
                SELECT ${COLONNES_RECITATION}
                FROM recitations_poemes r LEFT JOIN professeurs pf ON pf.id = r.professeur_id
                WHERE r.eleve_id = e.id AND r.poeme_id = p.id
                ORDER BY r.date_recitation DESC, r.created_at DESC LIMIT 20) h)
           ) ORDER BY (NOT p.toutes_classes), p.titre), '[]'::json)
          FROM poemes p WHERE ${VISIBLE_DANS_CLASSE}) AS poemes
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true
       ORDER BY e.prenom`,
      [ctx.account.id]
    );

    return { success: true, data: enfants };
  } catch (error) {
    logger.error('[getPoemesForParent] Erreur:', error);
    return { success: false, error: 'Erreur lors du chargement des poèmes' };
  }
}
