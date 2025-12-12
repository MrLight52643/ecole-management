'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type ParametreSysteme = {
  id: string;
  cle: string;
  valeur: string;
  description: string | null;
  type_donnee: string;
  modifiable_par_admin: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Récupérer un paramètre système par sa clé
 */
export async function getParametreSysteme(cle: string): Promise<ActionResult<ParametreSysteme>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('parametres_systeme')
      .select('*')
      .eq('cle', cle)
      .single();

    if (error) throw error;

    return {
      success: true,
      data,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du paramètre',
    };
  }
}

/**
 * Vérifier si les inscriptions sont actives (fonction publique)
 * Vérifie si au moins une organisation a les inscriptions ouvertes
 */
export async function isInscriptionsActives(): Promise<boolean> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('organisations')
      .select('inscriptions_ouvertes')
      .eq('inscriptions_ouvertes', true)
      .limit(1);

    if (error) {
      console.error('Erreur vérification inscriptions actives:', error);
      return false;
    }

    return data && data.length > 0;
  } catch (error) {
    console.error('Erreur vérification inscriptions actives:', error);
    return false;
  }
}

/**
 * Mettre à jour le statut des inscriptions (ADMIN uniquement)
 */
export async function toggleInscriptions(actif: boolean): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('parametres_systeme')
      // @ts-expect-error - Table parametres_systeme non définie dans database.types.ts
      .update({
        valeur: actif ? 'true' : 'false',
        updated_at: new Date().toISOString(),
      })
      .eq('cle', 'periode_inscription_active');

    if (error) throw error;

    // Revalider toutes les pages qui peuvent afficher le bouton d'inscription
    revalidatePath('/');
    revalidatePath('/inscription');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Récupérer tous les paramètres système (ADMIN uniquement)
 */
export async function getAllParametres(): Promise<ActionResult<ParametreSysteme[]>> {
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

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des paramètres',
    };
  }
}
