'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import type { TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import type { Appreciation } from '@/lib/constants/evaluations-arabe';
import { logger } from '@/lib/utils/logger';

export type EvaluationArabeInsert = TablesInsert<'evaluations_arabe'>;
export type EvaluationArabeUpdate = TablesUpdate<'evaluations_arabe'>;

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Crée une nouvelle évaluation Arabe
 */
export async function creerEvaluationArabe(
  data: {
    eleve_id: string;
    classe_id: string;
    professeur_id: string;
    date_evaluation: string;
    appreciation: Appreciation;
    commentaire: string;
  }
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const evaluationData: EvaluationArabeInsert = {
      ...data,
      organisation_id: orgId,
    };

    const { data: evaluation, error } = await supabase
      .from('evaluations_arabe')
      .insert(evaluationData)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true, data: evaluation };
  } catch (error: any) {
    logger.error('Erreur creerEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la création de l'évaluation",
    };
  }
}

/**
 * Récupère les évaluations d'un élève
 */
export async function getEvaluationsEleve(
  eleveId: string
): Promise<ActionResult<any[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('evaluations_arabe')
      .select(`
        *,
        professeur:professeurs(nom, prenom),
        classe:classes(nom)
      `)
      .eq('eleve_id', eleveId)
      .order('date_evaluation', { ascending: false });

    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error: any) {
    logger.error('Erreur getEvaluationsEleve:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}

/**
 * Récupère les évaluations d'une classe
 */
export async function getEvaluationsClasse(
  classeId: string
): Promise<ActionResult<any[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('evaluations_arabe')
      .select(`
        *,
        eleve:eleves(nom, prenom),
        professeur:professeurs(nom, prenom)
      `)
      .eq('classe_id', classeId)
      .order('date_evaluation', { ascending: false });

    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error: any) {
    logger.error('Erreur getEvaluationsClasse:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}

/**
 * Modifie une évaluation existante
 */
export async function modifierEvaluationArabe(
  evaluationId: string,
  updates: {
    appreciation?: Appreciation;
    commentaire?: string;
    date_evaluation?: string;
  }
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('evaluations_arabe')
      .update(updates)
      .eq('id', evaluationId)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true, data };
  } catch (error: any) {
    logger.error('Erreur modifierEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la modification de l'évaluation",
    };
  }
}

/**
 * Supprime une évaluation
 */
export async function supprimerEvaluationArabe(
  evaluationId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from('evaluations_arabe')
      .delete()
      .eq('id', evaluationId);

    if (error) throw error;

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true };
  } catch (error: any) {
    logger.error('Erreur supprimerEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la suppression de l'évaluation",
    };
  }
}

/**
 * Récupère toutes les évaluations (admin)
 */
export async function getToutesLesEvaluations(): Promise<ActionResult<any[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('evaluations_arabe')
      .select(`
        *,
        eleve:eleves(nom, prenom),
        professeur:professeurs(nom, prenom),
        classe:classes(nom)
      `)
      .order('date_evaluation', { ascending: false });

    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error: any) {
    logger.error('Erreur getToutesLesEvaluations:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}
