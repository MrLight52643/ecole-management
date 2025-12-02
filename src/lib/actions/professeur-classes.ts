'use server';

import { createClient } from '@/lib/supabase/server';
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

    const supabase = await createClient();

    // Récupérer les classes du professeur
    const { data: affectations, error: affectationsError } = await supabase
      .from('affectations_profs_classes')
      .select(`
        classe_id,
        classes!inner (
          id,
          nom,
          niveau
        )
      `)
      .eq('professeur_id', account.professeur_id!)
      .eq('actif', true);

    if (affectationsError) throw affectationsError;

    if (!affectations || affectations.length === 0) {
      return { success: true, data: [] };
    }

    // Extraire les classes
    const classes = affectations.map(aff => {
      const classe = (aff as any).classes;
      return {
        id: classe.id,
        nom: classe.nom,
        niveau: classe.niveau,
      };
    });

    return {
      success: true,
      data: classes,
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

    const supabase = await createClient();

    // Vérifier que le professeur a accès à cette classe
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    // Récupérer les élèves de la classe
    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select('id, prenom, nom')
      .eq('classe_id', classeId)
      .eq('actif', true)
      .order('prenom');

    if (elevesError) throw elevesError;

    return {
      success: true,
      data: (eleves || []) as EleveClasse[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}
