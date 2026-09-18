'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute, transaction } from '@/lib/db';
import { auth } from '@/lib/auth/auth';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { getAnneeScolaireCourante } from '@/lib/utils/cycle-scolaire-helpers';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// =====================================================
// TYPES
// =====================================================

type EleveAvecClasse = {
  id: string;
  nom: string;
  prenom: string;
  formule_inscription: string;
  statut_eleve: 'actif' | 'ancien_eleve';
  reinscrit_annee_suivante: boolean;
  date_changement_statut: string | null;
  note_changement_statut: string | null;
  classe?: {
    nom: string;
    niveau: string | null;
  } | null;
};

type StatsCycleScolaire = {
  total_actifs: number;
  reinscrits: number;
  non_reinscrits: number;
  anciens_eleves: number;
  en_attente_reinscription: number;
  taux_reinscription: number;
};

// =====================================================
// ADMIN - GESTION CYCLE SCOLAIRE
// =====================================================

/**
 * Récupérer les statistiques du cycle scolaire
 */
export async function getStatsCycleScolaire(): Promise<ActionResult<StatsCycleScolaire>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();

    // Compter les élèves actifs
    const totalActifsResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM eleves WHERE statut_eleve = 'actif' AND actif = true AND organisation_id = $1`,
      [organisationId]
    );

    // Compter les réinscrits
    const reinscritsResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM eleves WHERE statut_eleve = 'actif' AND actif = true AND reinscrit_annee_suivante = true AND organisation_id = $1`,
      [organisationId]
    );

    // Compter les anciens élèves (hors élèves en attente de réinscription)
    const anciensResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM eleves WHERE statut_eleve = 'ancien_eleve' AND en_attente_reinscription = false AND organisation_id = $1`,
      [organisationId]
    );

    // Compter les élèves en attente de réinscription
    const enAttenteResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM eleves WHERE en_attente_reinscription = true AND organisation_id = $1`,
      [organisationId]
    );

    const total = parseInt(totalActifsResult?.count || '0', 10);
    const reinsc = parseInt(reinscritsResult?.count || '0', 10);
    const nonReinsc = total - reinsc;
    const anciens = parseInt(anciensResult?.count || '0', 10);
    const enAttente = parseInt(enAttenteResult?.count || '0', 10);
    const tauxReinsc = total > 0 ? Math.round((reinsc / total) * 100) : 0;

    return {
      success: true,
      data: {
        total_actifs: total,
        reinscrits: reinsc,
        non_reinscrits: nonReinsc,
        anciens_eleves: anciens,
        en_attente_reinscription: enAttente,
        taux_reinscription: tauxReinsc,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

/**
 * Marquer un élève comme réinscrit pour l'année suivante
 */
export async function marquerReinscription(
  eleveId: string,
  reinscrit: boolean
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await execute(
      `UPDATE eleves SET reinscrit_annee_suivante = $1 WHERE id = $2 AND statut_eleve = 'actif'`,
      [reinscrit, eleveId]
    );

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Archiver automatiquement les élèves non réinscrits (fin août)
 */
export async function archiverElevesNonReinscrits(): Promise<ActionResult<{
  nb_archivages: number;
  eleves_archives: unknown;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Appeler la fonction PostgreSQL
    const data = await query<{ nb_archivages: number; eleves_archives: unknown }>(
      'SELECT * FROM archiver_eleves_non_reinscrits()'
    );

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');

    // La fonction retourne un tableau, extraire le premier résultat
    const result = data?.[0] || { nb_archivages: 0, eleves_archives: null };

    return {
      success: true,
      data: { nb_archivages: result.nb_archivages, eleves_archives: result.eleves_archives },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'archivage',
    };
  }
}

/**
 * Réinitialiser les réinscriptions (début septembre)
 */
export async function reinitialiserReinscriptions(): Promise<ActionResult<number>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Appeler la fonction PostgreSQL
    const result = await queryOne<{ reinitialiser_reinscriptions: number }>(
      'SELECT reinitialiser_reinscriptions()'
    );

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');

    return {
      success: true,
      data: result?.reinitialiser_reinscriptions || 0,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réinitialisation',
    };
  }
}

/**
 * Réactiver un ancien élève
 */
export async function reactiverAncienEleve(
  eleveId: string,
  note?: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Appeler la fonction PostgreSQL
    const result = await queryOne<{ reactiver_ancien_eleve: boolean }>(
      'SELECT reactiver_ancien_eleve($1, $2)',
      [eleveId, note || null]
    );

    if (!result?.reactiver_ancien_eleve) {
      return { success: false, error: 'Élève non trouvé ou déjà actif' };
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réactivation',
    };
  }
}

/**
 * Récupérer tous les élèves actifs avec leur statut de réinscription
 */
export async function getElevesAReincrire(): Promise<ActionResult<EleveAvecClasse[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const eleves = await query<EleveAvecClasse>(
      `SELECT e.id, e.nom, e.prenom, e.formule_inscription, e.statut_eleve,
              e.reinscrit_annee_suivante, e.date_changement_statut, e.note_changement_statut,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('nom', c.nom, 'niveau', c.niveau)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.statut_eleve = 'actif' AND e.actif = true AND e.organisation_id = $1
       ORDER BY e.reinscrit_annee_suivante ASC, LOWER(e.nom) ASC`,
      [await requireOrganisationId()]
    );

    return {
      success: true,
      data: eleves,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer tous les anciens élèves
 */
export async function getAnciensEleves(): Promise<ActionResult<EleveAvecClasse[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const eleves = await query<EleveAvecClasse>(
      `SELECT e.id, e.nom, e.prenom, e.formule_inscription, e.statut_eleve,
              e.reinscrit_annee_suivante, e.date_changement_statut, e.note_changement_statut,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('nom', c.nom, 'niveau', c.niveau)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.statut_eleve = 'ancien_eleve' AND e.en_attente_reinscription = false AND e.organisation_id = $1
       ORDER BY e.date_changement_statut DESC NULLS LAST, LOWER(e.nom) ASC`,
      [await requireOrganisationId()]
    );

    return {
      success: true,
      data: eleves,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// Les fonctions utilitaires isPeriodeReinscription() et isFinCycle()
// ont été déplacées vers src/lib/utils/cycle-scolaire-helpers.ts
// pour éviter l'erreur "Server Actions must be async functions"

// =====================================================
// CONTRÔLE MANUEL - NOUVELLES FONCTIONS
// =====================================================

type ParametreSysteme = {
  id: string;
  cle: string;
  valeur: string;
  description?: string;
};

/**
 * Récupérer tous les paramètres système
 */
export async function getParametresSysteme(): Promise<ActionResult<ParametreSysteme[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const data = await query<ParametreSysteme>(
      'SELECT * FROM parametres_systeme ORDER BY cle'
    );

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Toggle la période d'inscription (activer/désactiver)
 */
export async function togglePeriodeInscription(): Promise<ActionResult<boolean>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Récupérer la valeur actuelle
    const currentParam = await queryOne<{ valeur: string }>(
      `SELECT valeur FROM parametres_systeme WHERE cle = 'periode_inscription_active'`
    );

    const currentValue = currentParam?.valeur === 'true';
    const newValue = !currentValue;

    // Mettre à jour les deux sources : parametres_systeme pilote l'affichage
    // admin, organisations.inscriptions_ouvertes pilote les pages publiques.
    await execute(
      `UPDATE parametres_systeme SET valeur = $1, updated_at = $2 WHERE cle = 'periode_inscription_active'`,
      [newValue ? 'true' : 'false', new Date().toISOString()]
    );

    await execute('UPDATE organisations SET inscriptions_ouvertes = $1', [newValue]);

    // Enregistrer dans l'historique
    const session = await auth();
    if (session?.user?.id) {
      await execute(
        `INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
         VALUES ($1, $2, $3, $4)`,
        [session.user.id, 'toggle_periode_inscription', 'periode_inscription_active', JSON.stringify({ nouvelle_valeur: newValue })]
      );
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');

    return { success: true, data: newValue };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du toggle',
    };
  }
}

/**
 * Marquer/démarquer manuellement la réinscription d'un élève
 */
export async function toggleReinscriptionEleve(
  eleveId: string,
  reinscrit: boolean,
  note?: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await execute(
      `UPDATE eleves SET reinscrit_annee_suivante = $1, updated_at = $2 WHERE id = $3`,
      [reinscrit, new Date().toISOString(), eleveId]
    );

    // Enregistrer dans l'historique
    const session = await auth();
    if (session?.user?.id) {
      await execute(
        `INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
         VALUES ($1, $2, $3, $4)`,
        [session.user.id, 'toggle_reinscription_manuel', eleveId, JSON.stringify({ reinscrit, note: note || null })]
      );
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Archiver manuellement un élève (passer en ancien_eleve)
 */
export async function archiverEleveManuel(
  eleveId: string,
  note?: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const now = new Date().toISOString();
    await execute(
      `UPDATE eleves
       SET statut_eleve = 'ancien_eleve', actif = false, date_changement_statut = $1,
           note_changement_statut = $2, updated_at = $3
       WHERE id = $4`,
      [now, note || 'Archivage manuel par admin', now, eleveId]
    );

    // Enregistrer dans l'historique
    const session = await auth();
    if (session?.user?.id) {
      await execute(
        `INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
         VALUES ($1, $2, $3, $4)`,
        [session.user.id, 'archiver_eleve_manuel', eleveId, JSON.stringify({ note: note || null })]
      );
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/parametres');
    revalidatePath('/admin/eleves');
    revalidatePath('/');
    revalidatePath('/inscription');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'archivage',
    };
  }
}

// =====================================================
// NOUVELLE ANNÉE - MISE EN ATTENTE DE RÉINSCRIPTION
// =====================================================

type EleveEnAttente = {
  id: string;
  nom: string;
  prenom: string;
  formule_inscription: string;
  date_changement_statut: string | null;
  classe?: {
    nom: string;
    niveau: string | null;
  } | null;
};

/**
 * Démarrer une nouvelle année scolaire :
 * tous les élèves actifs passent en attente de réinscription (archivés),
 * avec une demande de réinscription créée pour chacun.
 */
export async function demarrerNouvelleAnnee(): Promise<ActionResult<number>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();
    const anneeScolaire = getAnneeScolaireCourante();
    const session = await auth();

    const nbEleves = await transaction(async (client) => {
      // 1. Une demande de réinscription par élève actif (liée à l'élève existant)
      await client.query(
        `INSERT INTO inscriptions (
           nom, prenom, date_naissance, lieu_naissance, sexe, adresse, ville, code_postal,
           nom_tuteur, prenom_tuteur, email_tuteur, telephone_tuteur, telephone_maman,
           formule_inscription, classe_id, photo_url, assurance_url,
           whatsapp_pere, whatsapp_maman, statut, eleve_id, organisation_id
         )
         SELECT e.nom, e.prenom, e.date_naissance, e.lieu_naissance, e.sexe, e.adresse,
                e.ville, e.code_postal, e.nom_tuteur, e.prenom_tuteur, e.email_tuteur,
                e.telephone_tuteur, COALESCE(e.telephone_maman, ''), e.formule_inscription,
                e.classe_id, e.photo_url, e.assurance_url, e.whatsapp_pere, e.whatsapp_maman,
                'en_attente', e.id, e.organisation_id
         FROM eleves e
         WHERE e.actif = true AND e.organisation_id = $1
           AND NOT EXISTS (
             SELECT 1 FROM inscriptions i WHERE i.eleve_id = e.id AND i.statut = 'en_attente'
           )`,
        [organisationId]
      );

      // 2. Estampiller l'année écoulée sur les données pédagogiques non datées
      for (const table of ['presences', 'recitations_coran', 'deductions_points', 'punitions']) {
        await client.query(
          `UPDATE ${table} SET annee_scolaire = $1
           WHERE annee_scolaire IS NULL
             AND eleve_id IN (SELECT id FROM eleves WHERE actif = true AND organisation_id = $2)`,
          [anneeScolaire, organisationId]
        );
      }

      // 3. Basculer les élèves en attente de réinscription
      const result = await client.query(
        `UPDATE eleves
         SET actif = false,
             archived = true,
             en_attente_reinscription = true,
             reinscrit_annee_suivante = false,
             classe_id_precedente = classe_id,
             annee_scolaire = $1,
             date_changement_statut = now(),
             note_changement_statut = 'Nouvelle année - en attente de réinscription',
             updated_at = now()
         WHERE actif = true AND organisation_id = $2`,
        [anneeScolaire, organisationId]
      );

      if (session?.user?.id) {
        await client.query(
          `INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
           VALUES ($1, $2, $3, $4)`,
          [
            session.user.id,
            'demarrer_nouvelle_annee',
            organisationId,
            JSON.stringify({ annee_scolaire: anneeScolaire, nb_eleves: result.rowCount || 0 }),
          ]
        );
      }

      return result.rowCount || 0;
    });

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');
    revalidatePath('/admin/groupes');
    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/archives');
    revalidatePath('/admin/presences');
    revalidatePath('/');

    return { success: true, data: nbEleves };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du démarrage de la nouvelle année',
    };
  }
}

/**
 * Réinscrire un élève en attente : retour à son état initial (actif, dans son groupe)
 */
export async function reinscrireEleve(eleveId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();
    const session = await auth();

    const restaure = await transaction(async (client) => {
      const result = await client.query(
        `UPDATE eleves
         SET actif = true,
             archived = false,
             en_attente_reinscription = false,
             reinscrit_annee_suivante = true,
             classe_id = COALESCE(classe_id, classe_id_precedente),
             classe_id_precedente = NULL,
             annee_scolaire = NULL,
             date_changement_statut = now(),
             note_changement_statut = 'Réinscrit pour la nouvelle année',
             updated_at = now()
         WHERE id = $1 AND organisation_id = $2 AND en_attente_reinscription = true`,
        [eleveId, organisationId]
      );

      if (!result.rowCount) return false;

      // La demande de réinscription est honorée : elle ne doit plus rester en attente
      await client.query(
        `UPDATE inscriptions SET statut = 'valide', updated_at = now()
         WHERE eleve_id = $1 AND statut = 'en_attente'`,
        [eleveId]
      );

      if (session?.user?.id) {
        await client.query(
          `INSERT INTO historique_actions_admin (admin_user_id, action_type, action_cible, details)
           VALUES ($1, $2, $3, $4)`,
          [session.user.id, 'reinscrire_eleve', eleveId, JSON.stringify({})]
        );
      }

      return true;
    });

    if (!restaure) {
      return { success: false, error: 'Élève non trouvé ou déjà réinscrit' };
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');
    revalidatePath('/admin/groupes');
    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/archives');
    revalidatePath('/admin/presences');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réinscription',
    };
  }
}

/**
 * Récupérer les élèves en attente de réinscription
 */
export async function getElevesEnAttenteReinscription(): Promise<ActionResult<EleveEnAttente[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const eleves = await query<EleveEnAttente>(
      `SELECT e.id, e.nom, e.prenom, e.formule_inscription, e.date_changement_statut,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('nom', c.nom, 'niveau', c.niveau)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = COALESCE(e.classe_id, e.classe_id_precedente)
       WHERE e.en_attente_reinscription = true AND e.organisation_id = $1
       ORDER BY LOWER(e.nom) ASC, LOWER(e.prenom) ASC`,
      [await requireOrganisationId()]
    );

    return { success: true, data: eleves };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}
