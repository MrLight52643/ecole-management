'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { logger } from '@/lib/utils/logger';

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
  type_donnee: string | null;
  modifiable_par_admin: boolean | null;
  created_at: string | null;
  updated_at: string | null;
};

/**
 * Récupérer un paramètre système par sa clé
 */
export async function getParametreSysteme(cle: string): Promise<ActionResult<ParametreSysteme>> {
  try {
    const data = await queryOne<ParametreSysteme>(
      'SELECT * FROM parametres_systeme WHERE cle = $1',
      [cle]
    );

    if (!data) {
      return { success: false, error: 'Paramètre non trouvé' };
    }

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
    const data = await query<{ inscriptions_ouvertes: boolean }>(
      'SELECT inscriptions_ouvertes FROM organisations WHERE inscriptions_ouvertes = true LIMIT 1'
    );

    return data && data.length > 0;
  } catch (error) {
    logger.error('Erreur vérification inscriptions actives:', error);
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

    await execute(
      `UPDATE parametres_systeme
       SET valeur = $1, updated_at = $2
       WHERE cle = 'periode_inscription_active'`,
      [actif ? 'true' : 'false', new Date().toISOString()]
    );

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

    const data = await query<ParametreSysteme>(
      'SELECT * FROM parametres_systeme ORDER BY cle'
    );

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
