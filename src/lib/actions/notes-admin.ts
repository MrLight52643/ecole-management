'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// Types pour les notes admin
export type NoteAdmin = {
  id: string;
  eleve_id: string;
  admin_account_id: string;
  organisation_id: string | null;
  contenu: string;
  created_at: string;
  updated_at: string;
};

export type NoteAdminAvecAuteur = NoteAdmin & {
  admin: { nom: string; prenom: string } | null;
};

// =====================================================
// CRÉATION NOTE
// =====================================================

/**
 * Créer une nouvelle note admin pour un élève
 */
export async function creerNoteAdmin(data: {
  eleveId: string;
  contenu: string;
}): Promise<ActionResult<NoteAdmin>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève existe et appartient à l'organisation
    const { data: eleve } = await supabase
      .from('eleves')
      .select('id')
      .eq('id', data.eleveId)
      .eq('organisation_id', organisationId || '')
      .maybeSingle();

    if (!eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    const insertData = {
      eleve_id: data.eleveId,
      admin_account_id: account.id,
      organisation_id: organisationId,
      contenu: data.contenu.trim(),
    };

    const { data: note, error } = await supabase
      .from('notes_admin_eleves')
      .insert(insertData)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath(`/admin/eleves/${data.eleveId}`);

    return {
      success: true,
      data: note as NoteAdmin,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

// =====================================================
// LECTURE NOTES
// =====================================================

/**
 * Récupérer toutes les notes d'un élève (Admin seulement)
 */
export async function getNotesEleve(
  eleveId: string
): Promise<ActionResult<NoteAdminAvecAuteur[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève appartient à l'organisation
    const { data: eleve } = await supabase
      .from('eleves')
      .select('id')
      .eq('id', eleveId)
      .eq('organisation_id', organisationId || '')
      .maybeSingle();

    if (!eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    const { data: notes, error } = await supabase
      .from('notes_admin_eleves')
      .select(`
        *,
        professeur_accounts!admin_account_id!inner (
          professeurs!professeur_id (
            nom,
            prenom
          )
        )
      `)
      .eq('eleve_id', eleveId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Formater les notes avec les noms des admins
    const notesFormatees = (notes || []).map((note: any) => ({
      ...note,
      admin: note.professeur_accounts?.professeurs
        ? {
            nom: note.professeur_accounts.professeurs.nom || '',
            prenom: note.professeur_accounts.professeurs.prenom || '',
          }
        : null,
    }));

    return {
      success: true,
      data: notesFormatees as NoteAdminAvecAuteur[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// SUPPRESSION NOTE
// =====================================================

/**
 * Supprimer une note admin
 */
export async function supprimerNoteAdmin(noteId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer l'eleve_id avant suppression pour revalidation
    const { data: note } = await supabase
      .from('notes_admin_eleves')
      .select('eleve_id')
      .eq('id', noteId)
      .maybeSingle();

    const { error } = await supabase
      .from('notes_admin_eleves')
      .delete()
      .eq('id', noteId);

    if (error) throw error;

    if (note) {
      revalidatePath(`/admin/eleves/${(note as any).eleve_id}`);
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}
