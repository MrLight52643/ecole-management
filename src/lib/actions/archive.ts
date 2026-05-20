'use server';

import { query, queryOne, execute } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

/**
 * Génère l'année scolaire actuelle (ex: "2024-2025")
 */
function getCurrentAnneeScolaire(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 0-11 -> 1-12

  // Si on est entre septembre et décembre, année scolaire = année/année+1
  // Si on est entre janvier et août, année scolaire = année-1/année
  if (month >= 9) {
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
}

/**
 * Active/Désactive les inscriptions pour l'organisation
 * Si on active ET transfererEleves=true, archive tous les élèves actifs
 */
export async function toggleInscriptionsOuvertes(
  ouvert: boolean,
  transfererEleves: boolean = false
): Promise<ActionResult> {
  try {
    // 1. Mettre à jour TOUTES les organisations (état global partagé)
    await execute(
      'UPDATE organisations SET inscriptions_ouvertes = $1',
      [ouvert]
    );

    // 2. Synchroniser avec parametres_systeme (source de vérité du UI admin)
    await execute(
      `UPDATE parametres_systeme SET valeur = $1, updated_at = $2 WHERE cle = 'periode_inscription_active'`,
      [ouvert ? 'true' : 'false', new Date().toISOString()]
    );

    // 3. Si on OUVRE les inscriptions ET qu'on veut transférer les élèves
    if (ouvert && transfererEleves) {
      const orgId = await getCurrentUserOrganisationId();
      const anneeScolaire = getCurrentAnneeScolaire();

      // Récupérer tous les élèves actifs de cette organisation avec infos parent
      const elevesActifs = await query<{
        id: string;
        nom: string;
        prenom: string;
        date_naissance: string | null;
        lieu_naissance: string | null;
        sexe: string | null;
        adresse: string | null;
        ville: string | null;
        code_postal: string | null;
        formule_inscription: string | null;
        photo_url: string | null;
      }>(
        `SELECT e.* FROM eleves e WHERE e.organisation_id = $1 AND e.actif = true`,
        [orgId]
      );

      if (elevesActifs && elevesActifs.length > 0) {
        // Pour chaque élève actif
        for (const eleve of elevesActifs) {
          // a) Récupérer les infos parent
          const parentAccount = await queryOne<{
            nom: string;
            prenom: string;
            email: string;
            telephone: string;
          }>(
            `SELECT pa.nom, pa.prenom, pa.email, pa.telephone
             FROM parent_eleves pe
             JOIN parent_accounts pa ON pa.id = pe.parent_account_id
             WHERE pe.eleve_id = $1
             LIMIT 1`,
            [eleve.id]
          );

          // b) Créer une inscription en attente
          await execute(
            `INSERT INTO inscriptions (nom, prenom, date_naissance, lieu_naissance, sexe, adresse, ville, code_postal,
             nom_tuteur, prenom_tuteur, email_tuteur, telephone_tuteur, telephone_maman, formule_inscription,
             statut, organisation_id, photo_url)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, '', $13, 'en_attente', $14, $15)`,
            [
              eleve.nom, eleve.prenom, eleve.date_naissance, eleve.lieu_naissance || '',
              eleve.sexe || '', eleve.adresse, eleve.ville || '', eleve.code_postal || '',
              parentAccount?.nom || '', parentAccount?.prenom || '',
              parentAccount?.email || '', parentAccount?.telephone || '',
              eleve.formule_inscription || '', orgId, eleve.photo_url
            ]
          );

          // c) Mettre à jour l'année scolaire sur toutes les données liées
          await execute(
            'UPDATE presences SET annee_scolaire = $1 WHERE eleve_id = $2 AND annee_scolaire IS NULL',
            [anneeScolaire, eleve.id]
          );

          await execute(
            'UPDATE recitations_coran SET annee_scolaire = $1 WHERE eleve_id = $2 AND annee_scolaire IS NULL',
            [anneeScolaire, eleve.id]
          );

          await execute(
            'UPDATE deductions_points SET annee_scolaire = $1 WHERE eleve_id = $2 AND annee_scolaire IS NULL',
            [anneeScolaire, eleve.id]
          );

          await execute(
            'UPDATE punitions SET annee_scolaire = $1 WHERE eleve_id = $2 AND annee_scolaire IS NULL',
            [anneeScolaire, eleve.id]
          );

          // d) Archiver l'élève
          await execute(
            'UPDATE eleves SET actif = false, archived = true, annee_scolaire = $1 WHERE id = $2',
            [anneeScolaire, eleve.id]
          );
        }

        revalidatePath('/admin/eleves');
        revalidatePath('/admin/inscriptions');
        revalidatePath('/admin/archives');

        return {
          success: true,
          message: `Inscriptions ouvertes. ${elevesActifs.length} élève(s) archivé(s) et transféré(s) en inscription.`,
        };
      }
    }

    revalidatePath('/admin/parametres');
    revalidatePath('/inscription');

    return {
      success: true,
      message: ouvert
        ? 'Inscriptions ouvertes'
        : 'Inscriptions fermées',
    };
  } catch (error) {
    logger.error('Erreur toggleInscriptionsOuvertes:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Vérifie si les inscriptions sont ouvertes (au moins une organisation)
 */
export async function areInscriptionsOuvertes(): Promise<boolean> {
  try {
    const data = await query<{ inscriptions_ouvertes: boolean }>(
      'SELECT inscriptions_ouvertes FROM organisations WHERE inscriptions_ouvertes = true LIMIT 1'
    );

    return data && data.length > 0;
  } catch (error) {
    logger.error('Erreur areInscriptionsOuvertes:', error);
    return false;
  }
}
