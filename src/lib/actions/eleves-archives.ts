'use server';

import { query, queryOne } from '@/lib/db';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type EleveArchive = {
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string | null;
  sexe: string | null;
  photo_url: string | null;
  annee_scolaire: string | null;
  actif: boolean;
  archived: boolean;
  classe?: {
    nom: string;
  } | null;
};

/**
 * Récupère tous les élèves archivés de l'organisation
 */
export async function getElevesArchives(): Promise<ActionResult<EleveArchive[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const data = await query<EleveArchive>(
      `SELECT e.id, e.nom, e.prenom, e.date_naissance, e.sexe, e.photo_url,
              e.annee_scolaire, e.actif, e.archived,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('nom', c.nom)
                   ELSE NULL
              END as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.organisation_id = $1 AND e.archived = true
       ORDER BY e.annee_scolaire DESC, LOWER(e.nom) ASC`,
      [orgId]
    );

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getElevesArchives:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Récupère les détails d'un élève archivé avec toutes ses données
 */
export async function getEleveArchiveDetails(eleveId: string) {
  try {
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer l'élève
    const eleve = await queryOne<{ id: string; annee_scolaire: string | null } & Record<string, unknown>>(
      `SELECT * FROM eleves WHERE id = $1 AND organisation_id = $2 AND archived = true`,
      [eleveId, orgId]
    );

    if (!eleve) {
      return { success: false, error: 'Élève archivé non trouvé' };
    }

    // Récupérer les présences archivées
    let presencesSql = 'SELECT * FROM presences WHERE eleve_id = $1';
    const presencesParams: unknown[] = [eleveId];
    if (eleve.annee_scolaire) {
      presencesSql += ' AND annee_scolaire = $2';
      presencesParams.push(eleve.annee_scolaire);
    }
    presencesSql += ' ORDER BY date DESC';
    const presences = await query<unknown>(presencesSql, presencesParams);

    // Récupérer les récitations archivées
    let recitationsSql = 'SELECT * FROM recitations_coran WHERE eleve_id = $1';
    const recitationsParams: unknown[] = [eleveId];
    if (eleve.annee_scolaire) {
      recitationsSql += ' AND annee_scolaire = $2';
      recitationsParams.push(eleve.annee_scolaire);
    }
    recitationsSql += ' ORDER BY date_recitation DESC';
    const recitations = await query<unknown>(recitationsSql, recitationsParams);

    // Récupérer les déductions de points archivées
    let deductionsSql = 'SELECT * FROM deductions_points WHERE eleve_id = $1';
    const deductionsParams: unknown[] = [eleveId];
    if (eleve.annee_scolaire) {
      deductionsSql += ' AND annee_scolaire = $2';
      deductionsParams.push(eleve.annee_scolaire);
    }
    deductionsSql += ' ORDER BY date DESC';
    const deductions = await query<unknown>(deductionsSql, deductionsParams);

    // Récupérer les punitions archivées
    let punitionsSql = 'SELECT * FROM punitions WHERE eleve_id = $1';
    const punitionsParams: unknown[] = [eleveId];
    if (eleve.annee_scolaire) {
      punitionsSql += ' AND annee_scolaire = $2';
      punitionsParams.push(eleve.annee_scolaire);
    }
    punitionsSql += ' ORDER BY date_creation DESC';
    const punitions = await query<unknown>(punitionsSql, punitionsParams);

    return {
      success: true,
      data: {
        eleve,
        presences: presences || [],
        recitations: recitations || [],
        deductions: deductions || [],
        punitions: punitions || [],
      },
    };
  } catch (error) {
    logger.error('Erreur getEleveArchiveDetails:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
