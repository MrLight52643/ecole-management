'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Justification = Tables<'justifications'>;
type Presence = Tables<'presences'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type JustificationAvecDetails = {
  id: string;
  presence_id: string;
  parent_account_id: string;
  eleve_id: string;
  motif: string;
  pieces_jointes: any;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  valideur_id: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  created_at: string;
  updated_at: string;
  presence: {
    id: string;
    date: string;
    statut: string;
    classe_id: string;
    classe: { nom: string } | null;
  } | null;
  eleve: {
    prenom: string;
    nom: string;
    classe_id: string | null;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
  } | null;
};

// =====================================================
// RÉCUPÉRATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Récupère toutes les justifications avec filtres
 * Accessible par admin et professeur uniquement
 */
export async function getToutesJustifications(
  filters?: {
    statut?: 'en_attente' | 'valide' | 'refuse' | 'tous';
    eleveId?: string;
  }
): Promise<ActionResult<JustificationAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();
    let query = supabase
      .from('justifications')
      .select(`
        id,
        presence_id,
        parent_account_id,
        eleve_id,
        motif,
        pieces_jointes,
        statut,
        date_demande,
        date_traitement,
        valideur_id,
        note_valideur,
        raison_refus,
        created_at,
        updated_at,
        presence:presences!presence_id (
          id,
          date,
          statut,
          classe_id,
          classe:classes!classe_id (nom)
        ),
        eleve:eleves!eleve_id (prenom, nom, classe_id, nom_tuteur, prenom_tuteur, telephone_tuteur)
      `)
      .order('date_demande', { ascending: false });

    // Appliquer filtres
    if (filters?.statut && filters.statut !== 'tous') {
      query = query.eq('statut', filters.statut);
    }

    if (filters?.eleveId) {
      query = query.eq('eleve_id', filters.eleveId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: (data || []) as JustificationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Récupère les statistiques des justifications
 */
export async function getStatsJustifications(): Promise<ActionResult<{
  en_attente: number;
  validees: number;
  refusees: number;
  total: number;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('justifications')
      .select('statut');

    if (error) throw error;

    const stats = {
      en_attente: data?.filter((j: any) => j.statut === 'en_attente').length || 0,
      validees: data?.filter((j: any) => j.statut === 'valide').length || 0,
      refusees: data?.filter((j: any) => j.statut === 'refuse').length || 0,
      total: data?.length || 0,
    };

    return {
      success: true,
      data: stats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

// =====================================================
// VALIDATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Valide une justification d'absence
 * Met à jour automatiquement presences.justifie = true
 */
export async function validerJustification(
  justificationId: string,
  noteValideur?: string
): Promise<ActionResult<Justification>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Récupérer la justification pour avoir le presence_id
    const { data: justification, error: fetchError } = await supabase
      .from('justifications')
      .select('presence_id, statut')
      .eq('id', justificationId)
      .single();

    if (fetchError) throw fetchError;

    const justifData = justification as any;

    if (justifData.statut !== 'en_attente') {
      return {
        success: false,
        error: 'Cette justification a déjà été traitée',
      };
    }

    // Update justification
    const { data: updatedJustification, error: updateError } = await supabase
      .from('justifications')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'valide',
        date_traitement: new Date().toISOString(),
        valideur_id: account.id,
        note_valideur: noteValideur || null,
        raison_refus: null,
      })
      .eq('id', justificationId)
      .select()
      .single();

    if (updateError) throw updateError;

    // Update presence.justifie = true
    const { error: presenceError } = await supabase
      .from('presences')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ justifie: true })
      .eq('id', justifData.presence_id);

    if (presenceError) throw presenceError;

    // Revalidate paths
    revalidatePath('/admin/justifications');
    revalidatePath('/parent/justifications');
    revalidatePath('/admin/presences');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la validation',
    };
  }
}

/**
 * Refuse une justification d'absence
 */
export async function refuserJustification(
  justificationId: string,
  raisonRefus: string
): Promise<ActionResult<Justification>> {
  try {
    if (!raisonRefus || raisonRefus.trim().length === 0) {
      return { success: false, error: 'La raison du refus est obligatoire' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Vérifier que la justification est en attente
    const { data: justification, error: fetchError } = await supabase
      .from('justifications')
      .select('statut')
      .eq('id', justificationId)
      .single();

    if (fetchError) throw fetchError;

    if ((justification as any).statut !== 'en_attente') {
      return {
        success: false,
        error: 'Cette justification a déjà été traitée',
      };
    }

    // Update justification
    const { data: updatedJustification, error: updateError } = await supabase
      .from('justifications')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'refuse',
        date_traitement: new Date().toISOString(),
        valideur_id: account.id,
        raison_refus: raisonRefus,
        note_valideur: null,
      })
      .eq('id', justificationId)
      .select()
      .single();

    if (updateError) throw updateError;

    // Revalidate paths
    revalidatePath('/admin/justifications');
    revalidatePath('/parent/justifications');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du refus',
    };
  }
}
