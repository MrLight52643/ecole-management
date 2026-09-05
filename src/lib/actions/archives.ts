'use server';

import { query } from '@/lib/db';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';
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

    const data = await query<EleveArchive>(
      `SELECT e.*,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.actif = false AND e.organisation_id = $1
       ORDER BY LOWER(e.nom) ASC, LOWER(e.prenom) ASC`,
      [await requireOrganisationId()]
    );

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des archives',
    };
  }
}
