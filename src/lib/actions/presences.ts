'use server';

import { query, queryOne, execute } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type Presence = {
  id: string;
  eleve_id: string;
  classe_id: string;
  professeur_id: string | null;
  date: string;
  statut: 'present' | 'absent' | 'retard';
  justifie: boolean;
  motif_justification: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  eleve?: {
    id: string;
    nom: string;
    prenom: string;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
    telephone_tuteur_2?: string;
    telephone_maman?: string;
    classe?: {
      nom: string;
    };
  };
};

/**
 * Récupère toutes les présences d'une date spécifique
 */
export async function getPresencesByDate(date: string): Promise<ActionResult<Presence[]>> {
  try {
    const presences = await query<{
      id: string;
      eleve_id: string;
      classe_id: string;
      professeur_id: string | null;
      date: string;
      statut: string;
      justifie: boolean;
      motif_justification: string | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT * FROM presences WHERE date = $1 AND organisation_id = $2 ORDER BY created_at DESC`,
      [date, await requireOrganisationId()]
    );

    // Récupérer les élèves avec leurs classes
    const presencesAvecEleves = await Promise.all(
      presences.map(async (p) => {
        const eleve = await queryOne<{
          id: string;
          nom: string;
          prenom: string;
          nom_tuteur: string | null;
          prenom_tuteur: string | null;
          telephone_tuteur: string | null;
          telephone_tuteur_2: string | null;
          telephone_maman: string | null;
          classe_id: string | null;
        }>(
          `SELECT id, nom, prenom, nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_tuteur_2, telephone_maman, classe_id
           FROM eleves WHERE id = $1`,
          [p.eleve_id]
        );

        let classe = null;
        if (eleve?.classe_id) {
          classe = await queryOne<{ nom: string }>(
            'SELECT nom FROM classes WHERE id = $1',
            [eleve.classe_id]
          );
        }

        return {
          ...p,
          statut: p.statut as 'present' | 'absent' | 'retard',
          eleve: eleve ? {
            ...eleve,
            classe: classe || undefined,
          } : undefined,
        };
      })
    );

    return { success: true, data: presencesAvecEleves as unknown as Presence[] };
  } catch (error) {
    logger.error('Erreur getPresencesByDate:', error);
    return { success: false, error: 'Impossible de récupérer les présences' };
  }
}

/**
 * Récupère toutes les présences du jour
 */
export async function getPresencesToday(): Promise<ActionResult<Presence[]>> {
  const today = new Date().toISOString().split('T')[0];
  return getPresencesByDate(today);
}

/**
 * Marquer la présence d'un élève
 */
export async function marquerPresence(
  eleveId: string,
  classeId: string,
  statut: 'present' | 'absent' | 'retard',
  date?: string
): Promise<ActionResult> {
  try {
    const datePresence = date || new Date().toISOString().split('T')[0];

    // Vérifier si une présence existe déjà
    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM presences WHERE eleve_id = $1 AND date = $2',
      [eleveId, datePresence]
    );

    if (existing) {
      // Mettre à jour
      await execute(
        'UPDATE presences SET statut = $1, updated_at = NOW() WHERE id = $2',
        [statut, existing.id]
      );
    } else {
      // Créer
      const organisationId = await getCurrentUserOrganisationId();
      await execute(
        `INSERT INTO presences (eleve_id, classe_id, date, statut, justifie, organisation_id)
         VALUES ($1, $2, $3, $4, false, $5)`,
        [eleveId, classeId, datePresence, statut, organisationId || null]
      );
    }

    // Envoyer notification push aux parents si absence
    if (statut === 'absent') {
      const organisationId = await getCurrentUserOrganisationId();

      try {
        const eleve = await queryOne<{ nom: string; prenom: string }>(
          'SELECT nom, prenom FROM eleves WHERE id = $1',
          [eleveId]
        );

        if (eleve) {
          const eleveNom = `${eleve.prenom} ${eleve.nom}`;
          const subscriptions = await getParentSubscriptionsForEleve(eleveId);

          if (subscriptions.length > 0) {
            logger.log(`📤 [marquerPresence] Envoi notification absence pour ${eleveNom}`);

            await sendPushToSubscriptions(subscriptions, {
              title: `Absence - ${eleveNom}`,
              body: `${eleveNom} a été marqué(e) absent(e) le ${new Date(datePresence).toLocaleDateString('fr-FR')}`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: eleveId,
                url: `/parent/enfants/${eleveId}`,
              },
            }).catch((error) => {
              logger.error('[marquerPresence] Erreur envoi notification:', error);
            });
          } else {
            logger.log('⚠️ [marquerPresence] Aucune subscription, notification non envoyée');
          }

          // Vérifier si l'élève a plus de 5 absences (élève critique)
          const nombreAbsences = await queryOne<{ count: string }>(
            `SELECT COUNT(*)::text as count FROM presences
             WHERE eleve_id = $1 AND statut = 'absent' AND justifie = false`,
            [eleveId]
          );

          const count = parseInt(nombreAbsences?.count || '0');
          if (count > 5 && organisationId) {
            logger.log(`🚨 [marquerPresence] Élève critique détecté: ${eleveNom} (${count} absences)`);

            const adminSubscriptions = await getAdminSubscriptionsForOrganisation(organisationId);

            if (adminSubscriptions.length > 0) {
              await sendPushToSubscriptions(adminSubscriptions, {
                title: '🚨 Élève critique',
                body: `${eleveNom} a ${count} absences non justifiées`,
                icon: '/icon-192x192.png',
                data: {
                  type: 'absence',
                  eleveId: eleveId,
                  url: `/admin/eleves/${eleveId}`,
                },
              }).catch((error) => {
                logger.error('[marquerPresence] Erreur envoi notification admin élève critique:', error);
              });

              logger.log(`✅ [marquerPresence] Notification élève critique envoyée aux admins`);
            }
          }
        }
      } catch (error) {
        logger.error('❌ [marquerPresence] Erreur notification:', error);
      }
    }

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');
    revalidatePath(`/parent/enfants/${eleveId}`);

    return { success: true };
  } catch (error) {
    logger.error('Erreur marquerPresence:', error);
    return { success: false, error: 'Impossible de marquer la présence' };
  }
}

/**
 * Justifier une absence
 */
export async function justifierAbsence(
  presenceId: string,
  motif: string
): Promise<ActionResult> {
  try {
    await execute(
      `UPDATE presences SET justifie = true, motif_justification = $1, date_justification = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [motif, presenceId]
    );

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return { success: true };
  } catch (error) {
    logger.error('Erreur justifierAbsence:', error);
    return { success: false, error: 'Impossible de justifier l\'absence' };
  }
}

/**
 * Récupère l'historique des présences d'un élève
 */
export async function getPresencesEleve(eleveId: string): Promise<ActionResult<Presence[]>> {
  try {
    const presences = await query<Presence>(
      `SELECT * FROM presences WHERE eleve_id = $1 ORDER BY date DESC LIMIT 30`,
      [eleveId]
    );

    return { success: true, data: presences };
  } catch (error) {
    logger.error('Erreur getPresencesEleve:', error);
    return { success: false, error: 'Impossible de récupérer l\'historique' };
  }
}
