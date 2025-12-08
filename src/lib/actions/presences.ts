'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type Presence = {
  id: string;
  eleve_id: string;
  classe_id: string;
  professeur_id: string | null;
  date: string;
  statut: 'present' | 'absent' | 'retard';
  justifie: boolean;
  motif_justification: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  eleve?: {
    id: string;
    nom: string;
    prenom: string;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
    telephone_tuteur_2?: string;
    classe?: {
      nom: string;
    };
  };
};

/**
 * Récupère toutes les présences d'une date spécifique
 */
export async function getPresencesByDate(date: string): Promise<ActionResult<Presence[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('presences')
      .select(`
        *,
        eleve:eleves(
          id,
          nom,
          prenom,
          nom_tuteur,
          prenom_tuteur,
          telephone_tuteur,
          telephone_tuteur_2,
          classe:classes(nom)
        )
      `)
      .eq('date', date)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: data as any,
    };
  } catch (error) {
    console.error('Erreur getPresencesByDate:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les présences',
    };
  }
}

/**
 * Récupère toutes les présences du jour
 */
export async function getPresencesToday(): Promise<ActionResult<Presence[]>> {
  const today = new Date().toISOString().split('T')[0];
  return getPresencesByDate(today);
}

/**
 * Marquer la présence d'un élève
 */
export async function marquerPresence(
  eleveId: string,
  classeId: string,
  statut: 'present' | 'absent' | 'retard',
  date?: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const datePresence = date || new Date().toISOString().split('T')[0];

    // Vérifier si une présence existe déjà
    const { data: existing } = await supabase
      .from('presences')
      .select('id')
      .eq('eleve_id', eleveId)
      .eq('date', datePresence)
      .single();

    const existingData = existing as any;
    if (existingData) {
      // Mettre à jour
      const { error } = await (supabase
        .from('presences') as any)
        .update({ statut, updated_at: new Date().toISOString() })
        .eq('id', existingData.id);

      if (error) throw error;
    } else {
      // Créer
      const organisationId = await getCurrentUserOrganisationId();
      const { error } = await (supabase.from('presences') as any).insert({
        eleve_id: eleveId,
        classe_id: classeId,
        date: datePresence,
        statut,
        justifie: false,
        organisation_id: organisationId || undefined,
      });

      if (error) throw error;
    }

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return {
      success: true,
    };
  } catch (error) {
    console.error('Erreur marquerPresence:', error);
    return {
      success: false,
      error: 'Impossible de marquer la présence',
    };
  }
}

/**
 * Justifier une absence
 */
export async function justifierAbsence(
  presenceId: string,
  motif: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await (supabase
      .from('presences') as any)
      .update({
        justifie: true,
        motif_justification: motif,
        date_justification: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', presenceId);

    if (error) throw error;

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return {
      success: true,
    };
  } catch (error) {
    console.error('Erreur justifierAbsence:', error);
    return {
      success: false,
      error: 'Impossible de justifier l\'absence',
    };
  }
}

/**
 * Récupère l'historique des présences d'un élève
 */
export async function getPresencesEleve(eleveId: string): Promise<ActionResult<Presence[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('presences')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date', { ascending: false })
      .limit(30);

    if (error) throw error;

    return {
      success: true,
      data: data as any,
    };
  } catch (error) {
    console.error('Erreur getPresencesEleve:', error);
    return {
      success: false,
      error: 'Impossible de récupérer l\'historique',
    };
  }
}
