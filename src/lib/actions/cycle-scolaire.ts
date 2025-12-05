'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';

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

    const supabase = await createClient();

    // Compter les élèves actifs
    const { count: totalActifs, error: errorActifs } = await supabase
      .from('eleves')
      .select('id', { count: 'exact', head: true })
      .eq('statut_eleve', 'actif')
      .eq('actif', true);

    if (errorActifs) throw errorActifs;

    // Compter les réinscrits
    const { count: reinscrits, error: errorReinscrits } = await supabase
      .from('eleves')
      .select('id', { count: 'exact', head: true })
      .eq('statut_eleve', 'actif')
      .eq('actif', true)
      .eq('reinscrit_annee_suivante', true);

    if (errorReinscrits) throw errorReinscrits;

    // Compter les anciens élèves
    const { count: anciensEleves, error: errorAnciens } = await supabase
      .from('eleves')
      .select('id', { count: 'exact', head: true })
      .eq('statut_eleve', 'ancien_eleve');

    if (errorAnciens) throw errorAnciens;

    const total = totalActifs || 0;
    const reinsc = reinscrits || 0;
    const nonReinsc = total - reinsc;
    const anciens = anciensEleves || 0;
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

    const supabase = await createClient();

    const { error } = await (supabase.from('eleves') as any)
      .update({ reinscrit_annee_suivante: reinscrit })
      .eq('id', eleveId)
      .eq('statut_eleve', 'actif');

    if (error) throw error;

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
  eleves_archives: any;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    const { data, error } = await supabase.rpc('archiver_eleves_non_reinscrits');

    if (error) throw error;

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: { nb_archivages: data || 0, eleves_archives: null },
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

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    const { data, error } = await supabase.rpc('reinitialiser_reinscriptions');

    if (error) throw error;

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: data || 0,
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

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    // @ts-expect-error - Les types RPC générés automatiquement sont parfois incomplets
    const { data, error } = await supabase.rpc('reactiver_ancien_eleve', {
      p_eleve_id: eleveId,
      p_note: note || undefined,
    });

    if (error) throw error;

    if (!data) {
      return { success: false, error: 'Élève non trouvé ou déjà actif' };
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');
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

    const supabase = await createClient();

    const { data: eleves, error } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom,
        formule_inscription,
        statut_eleve,
        reinscrit_annee_suivante,
        date_changement_statut,
        note_changement_statut,
        classe:classes!eleves_classe_id_fkey (nom, niveau)
      `)
      .eq('statut_eleve', 'actif')
      .eq('actif', true)
      .order('reinscrit_annee_suivante', { ascending: true })
      .order('nom');

    if (error) throw error;

    return {
      success: true,
      data: eleves as unknown as EleveAvecClasse[],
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

    const supabase = await createClient();

    const { data: eleves, error } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom,
        formule_inscription,
        statut_eleve,
        reinscrit_annee_suivante,
        date_changement_statut,
        note_changement_statut,
        classe:classes!eleves_classe_id_fkey (nom, niveau)
      `)
      .eq('statut_eleve', 'ancien_eleve')
      .order('date_changement_statut', { ascending: false, nullsFirst: false })
      .order('nom');

    if (error) throw error;

    return {
      success: true,
      data: eleves as unknown as EleveAvecClasse[],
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

/**
 * Récupérer tous les paramètres système
 */
export async function getParametresSysteme(): Promise<ActionResult<any[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('parametres_systeme')
      .select('*')
      .order('cle');

    if (error) throw error;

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

    const supabase = await createClient();

    // Récupérer la valeur actuelle
    const { data: currentParam } = await supabase
      .from('parametres_systeme')
      .select('valeur')
      .eq('cle', 'periode_inscription_active')
      .single();

    const currentValue = (currentParam as { valeur: string } | null)?.valeur === 'true';
    const newValue = !currentValue;

    // Mettre à jour
    const { error } = await supabase
      .from('parametres_systeme')
      // @ts-expect-error - Table parametres_systeme non définie dans database.types.ts
      .update({ valeur: newValue ? 'true' : 'false', updated_at: new Date().toISOString() })
      .eq('cle', 'periode_inscription_active');

    if (error) throw error;

    // Enregistrer dans l'historique
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('historique_actions_admin')
        // @ts-expect-error - Table historique_actions_admin non définie dans database.types.ts
        .insert({
          admin_user_id: user.id,
          action_type: 'toggle_periode_inscription',
          action_cible: 'periode_inscription_active',
          details: { nouvelle_valeur: newValue },
        });
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');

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

    const supabase = await createClient();

    const { error } = await supabase
      .from('eleves')
      // @ts-expect-error - Champ reinscrit_annee_suivante non défini dans database.types.ts
      .update({
        reinscrit_annee_suivante: reinscrit,
        updated_at: new Date().toISOString(),
      })
      .eq('id', eleveId);

    if (error) throw error;

    // Enregistrer dans l'historique
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('historique_actions_admin')
        // @ts-expect-error - Table historique_actions_admin non définie dans database.types.ts
        .insert({
          admin_user_id: user.id,
          action_type: 'toggle_reinscription_manuel',
          action_cible: eleveId,
          details: { reinscrit, note: note || null },
        });
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');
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

    const supabase = await createClient();

    const { error } = await supabase
      .from('eleves')
      // @ts-expect-error - Champs non définis dans database.types.ts
      .update({
        statut_eleve: 'ancien_eleve',
        actif: false,
        date_changement_statut: new Date().toISOString(),
        note_changement_statut: note || 'Archivage manuel par admin',
        updated_at: new Date().toISOString(),
      })
      .eq('id', eleveId);

    if (error) throw error;

    // Enregistrer dans l'historique
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('historique_actions_admin')
        // @ts-expect-error - Table historique_actions_admin non définie dans database.types.ts
        .insert({
          admin_user_id: user.id,
          action_type: 'archiver_eleve_manuel',
          action_cible: eleveId,
          details: { note: note || null },
        });
    }

    revalidatePath('/admin/cycle-scolaire');
    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'archivage',
    };
  }
}
