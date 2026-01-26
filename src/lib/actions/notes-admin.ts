'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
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

    const organisationId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève existe et appartient à l'organisation
    const eleve = await queryOne<{ id: string }>(
      `SELECT id FROM eleves WHERE id = $1 AND organisation_id = $2`,
      [data.eleveId, organisationId || '']
    );

    if (!eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    const note = await queryOne<NoteAdmin>(
      `INSERT INTO notes_admin_eleves (eleve_id, admin_account_id, organisation_id, contenu)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.eleveId, account.id, organisationId, data.contenu.trim()]
    );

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

    const organisationId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève appartient à l'organisation
    const eleve = await queryOne<{ id: string }>(
      `SELECT id FROM eleves WHERE id = $1 AND organisation_id = $2`,
      [eleveId, organisationId || '']
    );

    if (!eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    const notes = await query<NoteAdmin & { admin_nom: string | null; admin_prenom: string | null }>(
      `SELECT n.*,
              p.nom as admin_nom,
              p.prenom as admin_prenom
       FROM notes_admin_eleves n
       LEFT JOIN professeur_accounts pa ON pa.account_id = n.admin_account_id
       LEFT JOIN professeurs p ON p.id = pa.professeur_id
       WHERE n.eleve_id = $1
       ORDER BY n.created_at DESC`,
      [eleveId]
    );

    // Formater les notes avec les noms des admins
    const notesFormatees: NoteAdminAvecAuteur[] = notes.map((note) => ({
      id: note.id,
      eleve_id: note.eleve_id,
      admin_account_id: note.admin_account_id,
      organisation_id: note.organisation_id,
      contenu: note.contenu,
      created_at: note.created_at,
      updated_at: note.updated_at,
      admin: note.admin_nom
        ? { nom: note.admin_nom, prenom: note.admin_prenom || '' }
        : null,
    }));

    return {
      success: true,
      data: notesFormatees,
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

    // Récupérer l'eleve_id avant suppression pour revalidation
    const note = await queryOne<{ eleve_id: string }>(
      `SELECT eleve_id FROM notes_admin_eleves WHERE id = $1`,
      [noteId]
    );

    await execute(
      `DELETE FROM notes_admin_eleves WHERE id = $1`,
      [noteId]
    );

    if (note) {
      revalidatePath(`/admin/eleves/${note.eleve_id}`);
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}
