'use server';

import { query, queryOne } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type ClasseProfesseur = {
  id: string;
  nom: string;
  niveau: string | null;
};

export type EleveClasse = {
  id: string;
  prenom: string;
  nom: string;
};

/**
 * Récupérer les classes affectées au professeur connecté
 */
export async function getClassesProfesseur(): Promise<ActionResult<ClasseProfesseur[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Récupérer les classes du professeur
    const classes = await query<ClasseProfesseur>(
      `SELECT c.id, c.nom, c.niveau
       FROM affectations_profs_classes apc
       JOIN classes c ON c.id = apc.classe_id
       WHERE apc.professeur_id = $1 AND apc.actif = true`,
      [account.professeur_id]
    );

    return {
      success: true,
      data: classes || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer les élèves d'une classe
 */
export async function getElevesClasse(classeId: string): Promise<ActionResult<EleveClasse[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Vérifier que le professeur a accès à cette classe
    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id, classeId]
      );

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    // Récupérer les élèves de la classe
    const eleves = await query<EleveClasse>(
      'SELECT id, prenom, nom FROM eleves WHERE classe_id = $1 AND actif = true ORDER BY prenom',
      [classeId]
    );

    return {
      success: true,
      data: eleves || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}
