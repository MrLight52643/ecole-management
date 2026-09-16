'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { auth } from '@/lib/auth/auth';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';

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

    // Compter les anciens élèves
    const anciensResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM eleves WHERE statut_eleve = 'ancien_eleve' AND organisation_id = $1`,
      [organisationId]
    );

    const total = parseInt(totalActifsResult?.count || '0', 10);
    const reinsc = parseInt(reinscritsResult?.count || '0', 10);
    const nonReinsc = total - reinsc;
    const anciens = parseInt(anciensResult?.count || '0', 10);
    const tauxReinsc = total > 0 ? Math.round((reinsc / total) * 100) : 0;

    return {
      success: true,
      data: {
        total_actifs: total,
        reinscrits: reinsc,
        non_reinscrits: nonReinsc,
        anciens_eleves: anciens,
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
       WHERE e.statut_eleve = 'ancien_eleve' AND e.organisation_id = $1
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
