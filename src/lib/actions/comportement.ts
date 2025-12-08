'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Forcer la réinitialisation mensuelle du comportement (ADMIN uniquement)
 * Utile pour les tests ou si le trigger automatique a un problème
 */
export async function forcerResetComportementMensuel(): Promise<ActionResult<{ affectes: number }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    const { error } = await (supabase as any).rpc('reinitialiser_comportement_mensuel');

    if (error) throw error;

    // Compter les élèves affectés (réinitialisés à 100 points)
    const { count } = await supabase
      .from('solde_points_eleves')
      .select('*', { count: 'exact', head: true })
      .eq('points_actuels', 100);

    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: { affectes: count || 0 },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réinitialisation',
    };
  }
}

// =====================================================
// Types
// =====================================================

export type DeductionAvecDetails = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  date_deduction: string;
  created_at: string;
};

export type PunitionAvecDetails = {
  id: string;
  eleve_id: string;
  type_punition: string;
  seuil_atteint: number;
  description: string;
  statut: string;
  date_punition: string;
  date_execution: string | null;
  note_execution: string | null;
};

// =====================================================
// Récupération de données
// =====================================================

/**
 * Récupérer le solde de comportement d'un élève
 */
export async function getSoldeEleve(
  eleveId: string
): Promise<ActionResult<{ points_actuels: number; total_deduit: number }>> {
  try {
    const supabase = await createClient();

    // Récupérer le solde actuel depuis la table dédiée
    const { data: soldeDataRaw, error: soldeError } = await supabase
      .from('solde_points_eleves')
      .select('points_actuels, total_deduit')
      .eq('eleve_id', eleveId)
      .maybeSingle();

    if (soldeError) throw soldeError;

    const soldeData = soldeDataRaw as { points_actuels: number; total_deduit: number } | null;

    // Si pas de ligne pour cet élève, retourner les valeurs par défaut
    if (!soldeData) {
      return {
        success: true,
        data: {
          points_actuels: 100,
          total_deduit: 0,
        },
      };
    }

    return {
      success: true,
      data: {
        points_actuels: soldeData.points_actuels,
        total_deduit: soldeData.total_deduit,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du solde',
    };
  }
}

/**
 * Récupérer les déductions de points d'un élève
 */
export async function getDeductionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<DeductionAvecDetails[]>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from('deductions_points')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date_deduction', { ascending: false });

    if (options.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as DeductionAvecDetails[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des déductions',
    };
  }
}

/**
 * Récupérer les punitions d'un élève
 */
export async function getPunitionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<PunitionAvecDetails[]>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from('punitions')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date_punition', { ascending: false });

    if (options.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as PunitionAvecDetails[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des punitions',
    };
  }
}

// =====================================================
// Type pour barème comportement
// =====================================================

export type BaremeComportement = {
  id: string;
  motif: string;
  points_deduits: number;
  categorie: string | null;
  description: string | null;
  actif: boolean;
};

export type SoldeAvecEleve = {
  eleve_id: string;
  points_actuels: number;
  total_deduit: number;
  eleve: {
    nom: string;
    prenom: string;
  };
};

// =====================================================
// Bareme & Deductions
// =====================================================

/**
 * Récupérer le barème de comportement
 */
export async function getBaremeComportement(): Promise<ActionResult<BaremeComportement[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('bareme_comportement')
      .select('*')
      .eq('actif', true)
      .order('categorie', { ascending: true })
      .order('motif', { ascending: true });

    if (error) throw error;

    return { success: true, data: data as BaremeComportement[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du barème',
    };
  }
}

/**
 * Créer une déduction de points
 */
export async function creerDeduction(data: {
  eleveId: string;
  classeId: string;
  baremeId: string | null;
  motif: string;
  pointsDeduits: number;
  remarque?: string;
}): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et admins' };
    }

    const supabase = await createClient();
    const account = await supabase.auth.getUser();

    if (!account.data.user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer le professeur_id si c'est un prof
    const { data: profAccountData } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', account.data.user.id)
      .single();

    const profAccount = profAccountData as { professeur_id: string | null } | null

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la déduction
    const { error } = await (supabase.from('deductions_points') as any).insert({
      eleve_id: data.eleveId,
      professeur_id: profAccount?.professeur_id || null,
      classe_id: data.classeId,
      bareme_id: data.baremeId,
      motif: data.motif,
      points_deduits: data.pointsDeduits,
      remarque: data.remarque || null,
      date_deduction: new Date().toISOString().split('T')[0],
      organisation_id: organisationId || undefined,
    });

    if (error) throw error;

    revalidatePath('/prof/comportement');
    revalidatePath(`/admin/eleves/${data.eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de la déduction',
    };
  }
}

/**
 * Récupérer les soldes d'une classe
 */
export async function getSoldesClasse(classeId: string): Promise<ActionResult<SoldeAvecEleve[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('solde_points_eleves')
      .select(`
        eleve_id,
        points_actuels,
        total_deduit,
        eleve:eleves!eleve_id (
          nom,
          prenom
        )
      `)
      .eq('eleve.classe_id', classeId);

    if (error) throw error;

    return { success: true, data: data as any };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des soldes',
    };
  }
}
