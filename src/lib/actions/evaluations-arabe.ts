'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import type { TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import type { Appreciation } from '@/lib/constants/evaluations-arabe';
import { logger } from '@/lib/utils/logger';

export type EvaluationArabeInsert = TablesInsert<'evaluations_arabe'>;
export type EvaluationArabeUpdate = TablesUpdate<'evaluations_arabe'>;

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type EvaluationRow = {
  id: string;
  eleve_id: string;
  classe_id: string;
  professeur_id: string;
  organisation_id: string;
  date_evaluation: string;
  appreciation: string;
  commentaire: string | null;
  created_at: string;
  updated_at: string;
  eleve_nom?: string;
  eleve_prenom?: string;
  professeur_nom?: string;
  professeur_prenom?: string;
  classe_nom?: string;
};

/**
 * Crée une nouvelle évaluation Arabe
 */
export async function creerEvaluationArabe(
  data: {
    eleve_id: string;
    classe_id: string;
    professeur_id: string;
    date_evaluation: string;
    appreciation: Appreciation;
    commentaire: string;
  }
): Promise<ActionResult> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const evaluation = await queryOne(
      `INSERT INTO evaluations_arabe (eleve_id, classe_id, professeur_id, date_evaluation, appreciation, commentaire, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [data.eleve_id, data.classe_id, data.professeur_id, data.date_evaluation, data.appreciation, data.commentaire, orgId]
    );

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true, data: evaluation };
  } catch (error: any) {
    logger.error('Erreur creerEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la création de l'évaluation",
    };
  }
}

/**
 * Récupère les évaluations d'un élève
 */
export async function getEvaluationsEleve(
  eleveId: string
): Promise<ActionResult<any[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT e.*,
             p.nom as professeur_nom,
             p.prenom as professeur_prenom,
             c.nom as classe_nom
      FROM evaluations_arabe e
      LEFT JOIN professeurs p ON p.id = e.professeur_id
      LEFT JOIN classes c ON c.id = e.classe_id
      WHERE e.eleve_id = $1
    `;
    const params: any[] = [eleveId];

    if (orgId) {
      sql += ` AND e.organisation_id = $2`;
      params.push(orgId);
    }

    sql += ` ORDER BY e.date_evaluation DESC`;

    const rows = await query<EvaluationRow>(sql, params);

    // Formater les résultats pour reproduire la structure Supabase
    const data = rows.map((row) => ({
      ...row,
      professeur: row.professeur_nom ? { nom: row.professeur_nom, prenom: row.professeur_prenom } : null,
      classe: row.classe_nom ? { nom: row.classe_nom } : null,
    }));

    return { success: true, data };
  } catch (error: any) {
    logger.error('Erreur getEvaluationsEleve:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}

/**
 * Récupère les évaluations d'une classe
 */
export async function getEvaluationsClasse(
  classeId: string
): Promise<ActionResult<any[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT ev.*,
             el.nom as eleve_nom,
             el.prenom as eleve_prenom,
             p.nom as professeur_nom,
             p.prenom as professeur_prenom
      FROM evaluations_arabe ev
      LEFT JOIN eleves el ON el.id = ev.eleve_id
      LEFT JOIN professeurs p ON p.id = ev.professeur_id
      WHERE ev.classe_id = $1
    `;
    const params: any[] = [classeId];

    if (orgId) {
      sql += ` AND ev.organisation_id = $2`;
      params.push(orgId);
    }

    sql += ` ORDER BY ev.date_evaluation DESC`;

    const rows = await query<EvaluationRow>(sql, params);

    // Formater les résultats
    const data = rows.map((row) => ({
      ...row,
      eleve: row.eleve_nom ? { nom: row.eleve_nom, prenom: row.eleve_prenom } : null,
      professeur: row.professeur_nom ? { nom: row.professeur_nom, prenom: row.professeur_prenom } : null,
    }));

    return { success: true, data };
  } catch (error: any) {
    logger.error('Erreur getEvaluationsClasse:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}

/**
 * Modifie une évaluation existante
 */
export async function modifierEvaluationArabe(
  evaluationId: string,
  updates: {
    appreciation?: Appreciation;
    commentaire?: string;
    date_evaluation?: string;
  }
): Promise<ActionResult> {
  try {
    const setClauses: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (updates.appreciation !== undefined) {
      setClauses.push(`appreciation = $${paramIndex++}`);
      params.push(updates.appreciation);
    }
    if (updates.commentaire !== undefined) {
      setClauses.push(`commentaire = $${paramIndex++}`);
      params.push(updates.commentaire);
    }
    if (updates.date_evaluation !== undefined) {
      setClauses.push(`date_evaluation = $${paramIndex++}`);
      params.push(updates.date_evaluation);
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune modification fournie' };
    }

    setClauses.push(`updated_at = NOW()`);
    params.push(evaluationId);

    const data = await queryOne(
      `UPDATE evaluations_arabe
       SET ${setClauses.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING *`,
      params
    );

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true, data };
  } catch (error: any) {
    logger.error('Erreur modifierEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la modification de l'évaluation",
    };
  }
}

/**
 * Supprime une évaluation
 */
export async function supprimerEvaluationArabe(
  evaluationId: string
): Promise<ActionResult> {
  try {
    await execute(
      `DELETE FROM evaluations_arabe WHERE id = $1`,
      [evaluationId]
    );

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');
    revalidatePath('/parent');

    return { success: true };
  } catch (error: any) {
    logger.error('Erreur supprimerEvaluationArabe:', error);
    return {
      success: false,
      error: error.message || "Erreur lors de la suppression de l'évaluation",
    };
  }
}

/**
 * Récupère toutes les évaluations (admin)
 */
export async function getToutesLesEvaluations(): Promise<ActionResult<any[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT ev.*,
             el.nom as eleve_nom,
             el.prenom as eleve_prenom,
             p.nom as professeur_nom,
             p.prenom as professeur_prenom,
             c.nom as classe_nom
      FROM evaluations_arabe ev
      LEFT JOIN eleves el ON el.id = ev.eleve_id
      LEFT JOIN professeurs p ON p.id = ev.professeur_id
      LEFT JOIN classes c ON c.id = ev.classe_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (orgId) {
      sql += ` AND ev.organisation_id = $1`;
      params.push(orgId);
    }

    sql += ` ORDER BY ev.date_evaluation DESC`;

    const rows = await query<EvaluationRow>(sql, params);

    // Formater les résultats
    const data = rows.map((row) => ({
      ...row,
      eleve: row.eleve_nom ? { nom: row.eleve_nom, prenom: row.eleve_prenom } : null,
      professeur: row.professeur_nom ? { nom: row.professeur_nom, prenom: row.professeur_prenom } : null,
      classe: row.classe_nom ? { nom: row.classe_nom } : null,
    }));

    return { success: true, data };
  } catch (error: any) {
    logger.error('Erreur getToutesLesEvaluations:', error);
    return {
      success: false,
      error: error.message || 'Erreur lors de la récupération des évaluations',
      data: [],
    };
  }
}
