'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne } from '@/lib/db';
import { getCurrentUser, getCurrentUserRole } from '@/lib/auth/actions';
import { logger } from '@/lib/utils/logger';
import { isRateLimited, getClientIpFromHeaders, RATE_LIMITS } from '@/lib/security/rate-limit';
import {
  type CodeActivation,
  genererCodeAleatoire,
  normaliserCode,
  validerCode,
  poserCodeCookie,
} from '@/lib/helpers/code-activation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Genere un nouveau code d'activation (ADMIN uniquement)
 */
export async function genererCodeActivation(
  libelle: string | null,
  expireLe: string | null
): Promise<ActionResult<CodeActivation>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const user = await getCurrentUser();
    const creePar = user?.email || user?.name || null;

    // Retente en cas de collision sur le code (unique)
    for (let tentative = 0; tentative < 5; tentative++) {
      const code = genererCodeAleatoire();

      const existant = await queryOne<{ id: string }>(
        'SELECT id FROM codes_activation WHERE code = $1',
        [code]
      );
      if (existant) continue;

      const data = await queryOne<CodeActivation>(
        `INSERT INTO codes_activation (code, libelle, expire_le, cree_par)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [code, libelle?.trim() || null, expireLe || null, creePar]
      );

      revalidatePath('/admin/parametres');

      return { success: true, data: data! };
    }

    return { success: false, error: 'Impossible de générer un code unique' };
  } catch (error) {
    logger.error('Erreur genererCodeActivation:', error);
    return { success: false, error: 'Erreur lors de la génération du code' };
  }
}

/**
 * Liste les codes d'activation (ADMIN uniquement)
 */
export async function getCodesActivation(): Promise<ActionResult<CodeActivation[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const data = await query<CodeActivation>(
      'SELECT * FROM codes_activation ORDER BY created_at DESC'
    );

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getCodesActivation:', error);
    return { success: false, error: 'Impossible de récupérer les codes' };
  }
}

/**
 * Desactive un code non encore utilise (ADMIN uniquement)
 */
export async function desactiverCodeActivation(id: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await query('UPDATE codes_activation SET actif = false WHERE id = $1', [id]);

    revalidatePath('/admin/parametres');

    return { success: true };
  } catch (error) {
    logger.error('Erreur desactiverCodeActivation:', error);
    return { success: false, error: 'Erreur lors de la désactivation' };
  }
}

/**
 * Supprime un code (ADMIN uniquement)
 */
export async function supprimerCodeActivation(id: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await query('DELETE FROM codes_activation WHERE id = $1', [id]);

    revalidatePath('/admin/parametres');

    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerCodeActivation:', error);
    return { success: false, error: 'Erreur lors de la suppression' };
  }
}

/**
 * Verifie un code saisi sur le formulaire public et ouvre l'acces a l'inscription
 */
export async function verifierCodeActivation(code: string): Promise<ActionResult<void>> {
  try {
    const saisie = normaliserCode(code || '');
    if (!saisie) {
      return { success: false, error: 'Veuillez saisir un code d\'activation' };
    }

    const ip = await getClientIpFromHeaders();
    if (await isRateLimited(`code-activation:${ip}`, RATE_LIMITS.CODE_ACTIVATION)) {
      return { success: false, error: 'Trop de tentatives. Réessayez dans 15 minutes.' };
    }

    const codeValide = await validerCode(saisie);
    if (!codeValide) {
      return { success: false, error: 'Code d\'activation invalide, expiré ou déjà utilisé' };
    }

    await poserCodeCookie(codeValide.code);

    return { success: true };
  } catch (error) {
    logger.error('Erreur verifierCodeActivation:', error);
    return { success: false, error: 'Erreur lors de la vérification du code' };
  }
}
