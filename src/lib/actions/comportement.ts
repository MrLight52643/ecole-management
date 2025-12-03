'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// Types
export type BaremeComportement = {
  id: string;
  motif: string;
  points_deduits: number;
  categorie: string | null;
  description: string | null;
  actif: boolean;
};

export type DeductionPoints = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  bareme_id: string | null;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  date_deduction: string;
  created_at: string;
};

export type DeductionAvecDetails = DeductionPoints & {
  eleve: { prenom: string; nom: string } | null;
  professeur: { nom: string; prenom: string } | null;
};

export type SoldePoints = {
  eleve_id: string;
  points_actuels: number;
  total_deduit: number;
  derniere_deduction_date: string | null;
  derniere_reinitialisation_date: string | null;
};

export type SoldeAvecEleve = SoldePoints & {
  eleve: { prenom: string; nom: string } | null;
};

export type Punition = {
  id: string;
  eleve_id: string;
  deduction_id: string | null;
  type_punition: string;
  seuil_atteint: number;
  description: string;
  statut: 'en_attente' | 'effectuee' | 'annulee';
  date_punition: string;
  date_execution: string | null;
  note_execution: string | null;
};

export type PunitionAvecDetails = Punition & {
  eleve: { prenom: string; nom: string } | null;
};

// =====================================================
// BARÈME COMPORTEMENT
// =====================================================

/**
 * Récupérer le barème complet (pour dropdown)
 */
export async function getBaremeComportement(): Promise<ActionResult<BaremeComportement[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('bareme_comportement')
      .select('*')
      .eq('actif', true)
      .order('points_deduits', { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: data as BaremeComportement[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// DÉDUCTIONS POINTS
// =====================================================

/**
 * Créer une déduction de points (Professeur)
 */
export async function creerDeduction(data: {
  eleveId: string;
  classeId: string;
  baremeId?: string;
  motif: string;
  pointsDeduits: number;
  remarque?: string;
}): Promise<ActionResult<DeductionPoints>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier affectation à la classe (si professeur)
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', data.classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    // Validation
    if (data.pointsDeduits < 1 || data.pointsDeduits > 100) {
      return { success: false, error: 'Points invalides (1-100)' };
    }

    // Créer déduction (le trigger va auto-calculer solde + générer punitions)
    const { data: deduction, error } = await supabase
      .from('deductions_points')
      .insert({
        eleve_id: data.eleveId,
        professeur_id: account.professeur_id!,
        classe_id: data.classeId,
        bareme_id: data.baremeId || null,
        motif: data.motif,
        points_deduits: data.pointsDeduits,
        remarque: data.remarque || null,
      })
      .select()
      .single();

    if (error) {
      console.error('Erreur Supabase INSERT deductions_points:', error);
      throw new Error(`Erreur DB: ${error.message} (code: ${error.code}, details: ${error.details || 'N/A'})`);
    }

    revalidatePath('/prof/comportement');
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: deduction as DeductionPoints,
    };
  } catch (error) {
    console.error('Erreur creerDeduction:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

/**
 * Récupérer historique déductions d'un élève
 */
export async function getDeductionsEleve(
  eleveId: string,
  options?: { limit?: number }
): Promise<ActionResult<DeductionAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (!role) {
      return { success: false, error: 'Rôle non défini' };
    }

    const supabase = await createClient();

    // Vérifier accès selon rôle
    if (role === 'parent') {
      const { data: liaison } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', account.id)
        .eq('eleve_id', eleveId)
        .eq('actif', true)
        .maybeSingle();

      if (!liaison) {
        return { success: false, error: 'Accès refusé' };
      }
    } else if (role === 'professeur') {
      const { data: eleve } = await supabase
        .from('eleves')
        .select('classe_id')
        .eq('id', eleveId)
        .single();

      if (!eleve?.classe_id) {
        return { success: false, error: 'Élève sans classe' };
      }

      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', eleve.classe_id)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    let query = supabase
      .from('deductions_points')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom)
      `)
      .eq('eleve_id', eleveId)
      .order('date_deduction', { ascending: false });

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data as DeductionAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer déductions d'une classe (Professeur)
 */
export async function getDeductionsClasse(
  classeId: string,
  options?: { limit?: number }
): Promise<ActionResult<DeductionAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier affectation (si professeur)
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    let query = supabase
      .from('deductions_points')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom)
      `)
      .eq('classe_id', classeId)
      .order('date_deduction', { ascending: false });

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data as DeductionAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// SOLDE POINTS
// =====================================================

/**
 * Récupérer solde d'un élève
 */
export async function getSoldeEleve(eleveId: string): Promise<ActionResult<SoldePoints | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (!role) {
      return { success: false, error: 'Rôle non défini' };
    }

    const supabase = await createClient();

    // Vérifier accès
    if (role === 'parent') {
      const { data: liaison } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', account.id)
        .eq('eleve_id', eleveId)
        .eq('actif', true)
        .maybeSingle();

      if (!liaison) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const { data, error } = await supabase
      .from('solde_points_eleves')
      .select('*')
      .eq('eleve_id', eleveId)
      .maybeSingle();

    if (error) throw error;

    // Si pas de solde, retourner 100 points par défaut
    if (!data) {
      return {
        success: true,
        data: {
          eleve_id: eleveId,
          points_actuels: 100,
          total_deduit: 0,
          derniere_deduction_date: null,
          derniere_reinitialisation_date: null,
        } as SoldePoints,
      };
    }

    return {
      success: true,
      data: data as SoldePoints,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer soldes de tous les élèves d'une classe (Professeur)
 */
export async function getSoldesClasse(classeId: string): Promise<ActionResult<SoldeAvecEleve[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier affectation
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    // Récupérer tous les élèves de la classe
    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select('id, prenom, nom')
      .eq('classe_id', classeId)
      .eq('actif', true)
      .order('prenom');

    if (elevesError) throw elevesError;

    if (!eleves || eleves.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = eleves.map(e => e.id);

    // Récupérer soldes
    const { data: soldes, error: soldesError } = await supabase
      .from('solde_points_eleves')
      .select('*')
      .in('eleve_id', eleveIds);

    if (soldesError) throw soldesError;

    // Créer map pour lookup rapide
    const soldesMap = new Map(soldes?.map(s => [s.eleve_id, s]) || []);

    // Combiner élèves + soldes (100 pts par défaut si pas de solde)
    const result: SoldeAvecEleve[] = eleves.map(eleve => {
      const solde = soldesMap.get(eleve.id);
      return {
        eleve_id: eleve.id,
        points_actuels: solde?.points_actuels ?? 100,
        total_deduit: solde?.total_deduit ?? 0,
        derniere_deduction_date: solde?.derniere_deduction_date ?? null,
        derniere_reinitialisation_date: solde?.derniere_reinitialisation_date ?? null,
        eleve: { prenom: eleve.prenom, nom: eleve.nom },
      };
    });

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// PUNITIONS
// =====================================================

/**
 * Récupérer punitions d'un élève
 */
export async function getPunitionsEleve(
  eleveId: string,
  options?: { statut?: string; limit?: number }
): Promise<ActionResult<PunitionAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (!role) {
      return { success: false, error: 'Rôle non défini' };
    }

    const supabase = await createClient();

    // Vérifier accès
    if (role === 'parent') {
      const { data: liaison } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', account.id)
        .eq('eleve_id', eleveId)
        .eq('actif', true)
        .maybeSingle();

      if (!liaison) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    let query = supabase
      .from('punitions')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom)
      `)
      .eq('eleve_id', eleveId)
      .order('date_punition', { ascending: false });

    if (options?.statut) {
      query = query.eq('statut', options.statut);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data as PunitionAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Marquer une punition comme effectuée (Professeur)
 */
export async function marquerPunitionEffectuee(
  punitionId: string,
  noteExecution?: string
): Promise<ActionResult<Punition>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('punitions')
      .update({
        statut: 'effectuee',
        date_execution: new Date().toISOString().split('T')[0],
        note_execution: noteExecution || null,
      })
      .eq('id', punitionId)
      .select()
      .single();

    if (error) throw error;

    revalidatePath('/prof/comportement');

    return {
      success: true,
      data: data as Punition,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}
