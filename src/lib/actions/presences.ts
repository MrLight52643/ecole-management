'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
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
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('presences')
      .select(`
        *,
        eleve:eleves(
          id,
          nom,
          prenom,
          nom_tuteur,
          prenom_tuteur,
          telephone_tuteur,
          telephone_tuteur_2,
          telephone_maman,
          classe:classes(nom)
        )
      `)
      .eq('date', date)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: data as any,
    };
  } catch (error) {
    logger.error('Erreur getPresencesByDate:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les présences',
    };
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
    const supabase = await createClient();
    const datePresence = date || new Date().toISOString().split('T')[0];

    // Vérifier si une présence existe déjà
    const { data: existing } = await supabase
      .from('presences')
      .select('id')
      .eq('eleve_id', eleveId)
      .eq('date', datePresence)
      .maybeSingle();

    const existingData = existing as any;
    if (existingData) {
      // Mettre à jour
      const { error } = await (supabase
        .from('presences') as any)
        .update({ statut, updated_at: new Date().toISOString() })
        .eq('id', existingData.id);

      if (error) throw error;
    } else {
      // Créer
      const organisationId = await getCurrentUserOrganisationId();
      const { error } = await (supabase.from('presences') as any).insert({
        eleve_id: eleveId,
        classe_id: classeId,
        date: datePresence,
        statut,
        justifie: false,
        organisation_id: organisationId || undefined,
      });

      if (error) throw error;
    }

    // Envoyer notification push aux parents si absence
    if (statut === 'absent') {
      const organisationId = await getCurrentUserOrganisationId();

      try {
        const { data: eleve } = await supabase
          .from('eleves')
          .select('nom, prenom')
          .eq('id', eleveId)
          .maybeSingle();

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
          const { count: nombreAbsences } = await supabase
            .from('presences')
            .select('*', { count: 'exact', head: true })
            .eq('eleve_id', eleveId)
            .eq('statut', 'absent')
            .eq('justifie', false);

          if (nombreAbsences && nombreAbsences > 5 && organisationId) {
            logger.log(`🚨 [marquerPresence] Élève critique détecté: ${eleveNom} (${nombreAbsences} absences)`);

            const adminSubscriptions = await getAdminSubscriptionsForOrganisation(organisationId);

            if (adminSubscriptions.length > 0) {
              await sendPushToSubscriptions(adminSubscriptions, {
                title: '🚨 Élève critique',
                body: `${eleveNom} a ${nombreAbsences} absences non justifiées`,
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
        // Ne pas bloquer la création de la présence si la notification échoue
      }
    }

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');
    revalidatePath(`/parent/enfants/${eleveId}`);

    return {
      success: true,
    };
  } catch (error) {
    logger.error('Erreur marquerPresence:', error);
    return {
      success: false,
      error: 'Impossible de marquer la présence',
    };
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
    const supabase = await createClient();

    const { error } = await (supabase
      .from('presences') as any)
      .update({
        justifie: true,
        motif_justification: motif,
        date_justification: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', presenceId);

    if (error) throw error;

    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return {
      success: true,
    };
  } catch (error) {
    logger.error('Erreur justifierAbsence:', error);
    return {
      success: false,
      error: 'Impossible de justifier l\'absence',
    };
  }
}

/**
 * Récupère l'historique des présences d'un élève
 */
export async function getPresencesEleve(eleveId: string): Promise<ActionResult<Presence[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('presences')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date', { ascending: false })
      .limit(30);

    if (error) throw error;

    return {
      success: true,
      data: data as any,
    };
  } catch (error) {
    logger.error('Erreur getPresencesEleve:', error);
    return {
      success: false,
      error: 'Impossible de récupérer l\'historique',
    };
  }
}
