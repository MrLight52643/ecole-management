'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Eleve = Tables<'eleves'>;

export type EleveArchive = Eleve & {
  classe?: {
    id: string;
    nom: string;
    niveau: string | null;
  } | null;
};

/**
 * Récupérer tous les élèves archivés (ADMIN uniquement)
 */
export async function getElevesArchives(): Promise<ActionResult<EleveArchive[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', false)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    if (error) throw error;

    return { success: true, data: (data || []) as EleveArchive[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des archives',
    };
  }
}
