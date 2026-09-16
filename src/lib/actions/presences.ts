'use server';

import { query, queryOne, execute } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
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
 * Vérifie que l'utilisateur peut agir sur une présence
 * Un professeur ne peut agir que sur les classes qui lui sont affectées
 */
async function verifierAccesPresence(presenceId: string): Promise<{ erreur: string } | { classeId: string }> {
  const role = await getCurrentUserRole();

  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs et administrateurs' };
  }

  const presence = await queryOne<{ classe_id: string }>(
    'SELECT classe_id FROM presences WHERE id = $1',
    [presenceId]
  );

  if (!presence) {
    return { erreur: 'Présence introuvable' };
  }

  if (role === 'professeur') {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { erreur: 'Professeur non trouvé' };
    }

    const affectation = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
      [account.professeur_id, presence.classe_id]
    );

    if (!affectation) {
      return { erreur: 'Accès refusé' };
    }
  }

  return { classeId: presence.classe_id };
}

/**
 * Modifie le statut d'une présence déjà enregistrée (correction d'un appel passé)
 */
export async function modifierStatutPresence(
  presenceId: string,
  statut: 'present' | 'absent' | 'retard',
  dureeRetard?: number
): Promise<ActionResult> {
  try {
    const acces = await verifierAccesPresence(presenceId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    const resteAbsent = statut === 'absent';

    await execute(
      `UPDATE presences SET
        statut = $1,
        duree_retard = $2,
        justifie = CASE WHEN $3 THEN justifie ELSE false END,
        motif_justification = CASE WHEN $3 THEN motif_justification ELSE NULL END,
        date_justification = CASE WHEN $3 THEN date_justification ELSE NULL END,
        updated_at = NOW()
       WHERE id = $4`,
      [statut, statut === 'retard' ? dureeRetard || null : null, resteAbsent, presenceId]
    );

    revalidatePath('/prof/presences');
    revalidatePath('/admin/presences');

    return { success: true };
  } catch (error) {
    logger.error('Erreur modifierStatutPresence:', error);
    return { success: false, error: 'Impossible de modifier la présence' };
  }
}

/**
 * Supprime définitivement une présence (annulation d'une absence saisie par erreur)
 * La justification éventuellement liée est supprimée en cascade
 */
export async function supprimerPresence(presenceId: string): Promise<ActionResult> {
  try {
    const acces = await verifierAccesPresence(presenceId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await execute('DELETE FROM presences WHERE id = $1', [presenceId]);

    revalidatePath('/prof/presences');
    revalidatePath('/admin/presences');

    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerPresence:', error);
    return { success: false, error: 'Impossible de supprimer la présence' };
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

/**
 * Presences sur une periode, pour l'export de fin de trimestre.
 * Une seule requete jointe : la periode peut couvrir plusieurs milliers de lignes.
 */
export async function getPresencesPeriode(
  dateDebut: string,
  dateFin: string,
  classeId?: string
): Promise<ActionResult<Presence[]>> {
  try {
    const conditions = ['p.date BETWEEN $1 AND $2', 'p.organisation_id = $3'];
    const params: unknown[] = [dateDebut, dateFin, await requireOrganisationId()];

    if (classeId) {
      params.push(classeId);
      conditions.push(`p.classe_id = $${params.length}`);
    }

    const presences = await query<Presence>(
      `SELECT p.id, p.eleve_id, p.classe_id, p.professeur_id, p.date, p.statut,
              p.justifie, p.motif_justification, p.notes, p.created_at, p.updated_at,
              json_build_object(
                'id', e.id,
                'nom', e.nom,
                'prenom', e.prenom,
                'classe', CASE WHEN c.id IS NOT NULL THEN json_build_object('nom', c.nom) ELSE NULL END
              ) as eleve
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.date ASC, e.nom ASC, e.prenom ASC`,
      params
    );

    return { success: true, data: presences };
  } catch (error) {
    logger.error('Erreur getPresencesPeriode:', error);
    return { success: false, error: 'Impossible de récupérer les présences de la période' };
  }
}
