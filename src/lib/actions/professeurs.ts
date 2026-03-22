'use server';

import { query } from '@/lib/db';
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
    const professeurId = await getCurrentProfesseurId();
    const orgId = await getCurrentUserOrganisationId();

    if (!professeurId) {
      return { success: false, error: 'Professeur non trouvé', data: [] };
    }

    // Récupérer les classes du professeur
    let sql = `
      SELECT apc.classe_id, c.id, c.nom
      FROM affectations_profs_classes apc
      JOIN classes c ON c.id = apc.classe_id
      WHERE apc.professeur_id = $1 AND apc.actif = true
    `;
    const params: unknown[] = [professeurId];

    if (orgId) {
      params.push(orgId);
      sql += ` AND apc.organisation_id = $${params.length}`;
    }

    const affectations = await query<{ classe_id: string; id: string; nom: string }>(sql, params);

    if (!affectations || affectations.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque classe, récupérer les élèves
    const classesAvecEleves = await Promise.all(
      affectations.map(async (affectation) => {
        let elevesQuery = `
          SELECT id, nom, prenom
          FROM eleves
          WHERE classe_id = $1 AND actif = true
        `;
        const elevesParams: unknown[] = [affectation.id];

        if (orgId) {
          elevesParams.push(orgId);
          elevesQuery += ` AND organisation_id = $${elevesParams.length}`;
        }

        elevesQuery += ` ORDER BY LOWER(nom) ASC`;

        const eleves = await query<{ id: string; nom: string; prenom: string }>(elevesQuery, elevesParams);

        return {
          id: affectation.id,
          nom: affectation.nom,
          eleves: eleves || [],
        };
      })
    );

    return { success: true, data: classesAvecEleves };
  } catch (error) {
    logger.error('Erreur getClassesProfesseurAvecEleves:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
      data: [],
    };
  }
}
