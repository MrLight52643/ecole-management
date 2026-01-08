'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentProfesseurId } from '@/lib/helpers/auth-professeur';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Récupère les classes du professeur connecté avec la liste de leurs élèves
 */
export async function getClassesProfesseurAvecEleves(): Promise<
  ActionResult<
    Array<{
      id: string;
      nom: string;
      eleves: Array<{
        id: string;
        nom: string;
        prenom: string;
      }>;
    }>
  >
> {
  try {
    const supabase = await createClient();
    const professeurId = await getCurrentProfesseurId();
    const orgId = await getCurrentUserOrganisationId();

    if (!professeurId) {
      return { success: false, error: 'Professeur non trouvé', data: [] };
    }

    // Récupérer les classes du professeur
    let classesQuery = supabase
      .from('affectations_profs_classes')
      .select(
        `
        classe_id,
        classes (
          id,
          nom
        )
      `
      )
      .eq('professeur_id', professeurId)
      .eq('actif', true);

    if (orgId) {
      classesQuery = classesQuery.eq('organisation_id', orgId);
    }

    const { data: affectations, error: classesError } = await classesQuery;

    if (classesError) throw classesError;

    if (!affectations || affectations.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque classe, récupérer les élèves
    const classesAvecEleves = await Promise.all(
      affectations.map(async (affectation: any) => {
        const classe = affectation.classes;

        let elevesQuery = supabase
          .from('eleves')
          .select('id, nom, prenom')
          .eq('classe_id', classe.id)
          .eq('actif', true)
          .order('nom');

        if (orgId) {
          elevesQuery = elevesQuery.eq('organisation_id', orgId);
        }

        const { data: eleves } = await elevesQuery;

        return {
          id: classe.id,
          nom: classe.nom,
          eleves: eleves || [],
        };
      })
    );

    return { success: true, data: classesAvecEleves };
  } catch (error: any) {
    logger.error('Erreur getClassesProfesseurAvecEleves:', error);
    return {
      success: false,
      error:
        error.message || 'Erreur lors de la récupération des classes',
      data: [],
    };
  }
}
