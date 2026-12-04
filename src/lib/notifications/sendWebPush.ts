'use server';

import webpush from 'web-push';
import { vapidConfig, validateVapidConfig } from './vapid';
import type { NotificationSubscription } from './getSubscriptions';
import { logger } from '@/lib/utils/logger';

export type PushNotificationPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  // La notification reste affichee jusqu'a ce que l'utilisateur la touche
  requireInteraction?: boolean;
  data?: {
    type: 'absence' | 'recitation' | 'deduction' | 'inscription' | 'devoir' | 'reunion' | 'message' | 'poeme';
    eleveId?: string;
    url?: string;
    // Objet concerne (comportement, devoir, recitation...) : sert a l'accuse de lecture
    refId?: string;
    [key: string]: any;
  };
};

/**
 * Envoie une notification push à une subscription
 */
export async function sendPushToSubscription(
  subscription: NotificationSubscription,
  payload: PushNotificationPayload
): Promise<boolean> {
  const { ok } = await envoyerPush(subscription, payload);
  return ok;
}

/**
 * Meme envoi, mais avec le motif de l'echec : le suivi des campagnes
 * doit pouvoir afficher pourquoi un parent n'a pas recu sa notification.
 */
async function envoyerPush(
  subscription: NotificationSubscription,
  payload: PushNotificationPayload
): Promise<{ ok: boolean; erreur?: string }> {
  try {
    // Valider config VAPID
    if (!validateVapidConfig()) {
      logger.error('❌ [sendPush] VAPID non configuré - vérifier les variables d\'environnement');
      return { ok: false, erreur: 'VAPID non configuré' };
    }

    // Configurer VAPID
    webpush.setVapidDetails(
      vapidConfig.subject,
      vapidConfig.publicKey,
      vapidConfig.privateKey
    );

    // Préparer la subscription au format web-push
    const pushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
    };

    // Payload avec icône par défaut
    const finalPayload: PushNotificationPayload = {
      ...payload,
      icon: payload.icon || '/icon-192x192.png',
      badge: payload.badge || '/badge-96x96.png',
    };

    // Envoyer la notification
    await webpush.sendNotification(pushSubscription, JSON.stringify(finalPayload));

    logger.log(`✅ [sendPush] Notification envoyée: ${subscription.endpoint.substring(0, 50)}...`);
    return { ok: true };
  } catch (error: any) {
    // Gérer les erreurs spécifiques - désactiver les subscriptions irrécupérables
    const code = error.statusCode;
    if (code === 410 || code === 404 || code === 403 || code === 400) {
      logger.warn(`⚠️ [sendPush] Subscription invalide (${code}), désactivation: ${subscription.endpoint.substring(0, 50)}...`);
      await markSubscriptionInactive(subscription.id);
      return { ok: false, erreur: `Abonnement invalide (${code})` };
    }

    logger.error(`❌ [sendPush] Erreur envoi (${code}):`, error.message || error);
    return { ok: false, erreur: error.message || `Erreur ${code}` };
  }
}

/**
 * URL ouverte au clic sur la notification.
 * Reproduit la logique de src/worker/index.js
 */
function resolveNotificationUrl(data: PushNotificationPayload['data']): string {
  if (!data) return '/';
  if (data.url) return data.url;

  if (data.eleveId && ['absence', 'recitation', 'deduction'].includes(data.type)) {
    return `/parent/enfants/${data.eleveId}`;
  }
  if (data.type === 'devoir') return '/parent/devoirs';
  if (data.type === 'inscription') return '/admin/inscriptions';

  return '/';
}

/**
 * Enregistre la notification pour permettre les relances
 */
async function enregistrerNotification(
  userId: string,
  payload: PushNotificationPayload,
  campagneId?: string
): Promise<string | null> {
  if (!payload.data) return null;

  try {
    const { queryOne } = await import('@/lib/db');

    // statut 'echec' a l'insertion : bascule sur 'envoye' une fois un appareil servi
    const row = await queryOne<{ id: string }>(
      `INSERT INTO notifications_envoyees (user_id, type, titre, corps, url, eleve_id, campagne_id, statut, ref_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'echec', $8)
       RETURNING id`,
      [
        userId,
        payload.data.type,
        payload.title,
        payload.body,
        resolveNotificationUrl(payload.data),
        payload.data.eleveId || null,
        campagneId || null,
        payload.data.refId || null,
      ]
    );

    return row?.id || null;
  } catch (error) {
    logger.error('❌ [enregistrerNotification] Exception:', error);
    return null;
  }
}

/**
 * Fige le resultat de l'envoi sur la ligne d'historique
 */
async function marquerResultat(
  notificationId: string,
  reussi: boolean,
  erreur?: string
): Promise<void> {
  try {
    const { execute } = await import('@/lib/db');

    await execute(
      'UPDATE notifications_envoyees SET statut = $2, erreur = $3 WHERE id = $1',
      [notificationId, reussi ? 'envoye' : 'echec', reussi ? null : erreur || null]
    );
  } catch (error) {
    logger.error('❌ [marquerResultat] Exception:', error);
  }
}

/**
 * Trace les parents ciblés qui n'ont aucun appareil abonné.
 * Sans cette ligne ils disparaitraient du suivi alors qu'ils n'ont rien recu.
 */
export async function enregistrerDestinatairesInjoignables(
  campagneId: string,
  payload: PushNotificationPayload,
  userIds: string[]
): Promise<void> {
  if (userIds.length === 0) return;

  try {
    const { execute } = await import('@/lib/db');

    await execute(
      `INSERT INTO notifications_envoyees (user_id, type, titre, corps, url, campagne_id, statut, erreur)
       SELECT user_id, $2, $3, $4, $5, $6, 'sans_appareil', 'Aucun appareil abonné'
       FROM unnest($1::uuid[]) AS user_id`,
      [
        userIds,
        payload.data?.type || 'message',
        payload.title,
        payload.body,
        resolveNotificationUrl(payload.data),
        campagneId,
      ]
    );
  } catch (error) {
    logger.error('❌ [enregistrerInjoignables] Exception:', error);
  }
}

/**
 * Accuse de lecture : les parents de l'eleve sans appareil abonne ont aussi leur ligne,
 * sinon le "vu" ne pourrait jamais etre constate quand ils consultent l'application.
 */
async function enregistrerParentsSansAppareil(
  payload: PushNotificationPayload,
  userIdsAvecAppareil: string[]
): Promise<void> {
  if (!payload.data?.refId || !payload.data.eleveId) return;

  try {
    const { execute } = await import('@/lib/db');

    await execute(
      `INSERT INTO notifications_envoyees (user_id, type, titre, corps, url, eleve_id, statut, erreur, ref_id)
       SELECT DISTINCT pa.user_id, $2, $3, $4, $5, $1::uuid, 'sans_appareil', 'Aucun appareil abonné', $6::uuid
       FROM parent_eleves pe
       JOIN professeur_accounts pa ON pa.id = pe.parent_account_id
       WHERE pe.eleve_id = $1 AND pe.actif = true AND pa.user_id IS NOT NULL
         AND NOT (pa.user_id = ANY($7::uuid[]))`,
      [
        payload.data.eleveId,
        payload.data.type,
        payload.title,
        payload.body,
        resolveNotificationUrl(payload.data),
        payload.data.refId,
        userIdsAvecAppareil,
      ]
    );
  } catch (error) {
    logger.error('❌ [enregistrerParentsSansAppareil] Exception:', error);
  }
}

/**
 * Envoie une notification à plusieurs subscriptions
 *
 * L'envoi est historisé par destinataire (sauf `tracer: false`) afin que
 * /api/notifications/rappels puisse relancer les parents qui n'ont pas cliqué.
 */
export async function sendPushToSubscriptions(
  subscriptions: NotificationSubscription[],
  payload: PushNotificationPayload,
  options?: { tracer?: boolean; campagneId?: string }
): Promise<{ sent: number; failed: number }> {
  if (options?.tracer !== false && !options?.campagneId) {
    await enregistrerParentsSansAppareil(payload, subscriptions.map((sub) => sub.user_id));
  }

  if (subscriptions.length === 0) {
    logger.log('ℹ️ [sendPushToMultiple] Aucune subscription à notifier');
    return { sent: 0, failed: 0 };
  }

  // Une ligne d'historique par destinataire, partagée par ses appareils
  const parUser = new Map<string, NotificationSubscription[]>();
  for (const sub of subscriptions) {
    const subs = parUser.get(sub.user_id) || [];
    subs.push(sub);
    parUser.set(sub.user_id, subs);
  }

  const parDestinataire = await Promise.all(
    Array.from(parUser, async ([userId, subs]) => {
      const notificationId =
        options?.tracer === false
          ? null
          : await enregistrerNotification(userId, payload, options?.campagneId);

      const payloadUser = notificationId
        ? { ...payload, data: { ...payload.data!, notificationId } }
        : payload;

      const envois = await Promise.all(subs.map((sub) => envoyerPush(sub, payloadUser)));

      if (notificationId) {
        const reussi = envois.some((e) => e.ok);
        await marquerResultat(notificationId, reussi, envois.find((e) => e.erreur)?.erreur);
      }

      return envois;
    })
  );

  const results = parDestinataire.flat();

  const sent = results.filter((r) => r.ok).length;
  const failed = results.length - sent;

  logger.log(`📊 [sendPushToMultiple] Résultat: ${sent} envoyées, ${failed} échouées`);
  return { sent, failed };
}

/**
 * Marque une subscription comme inactive (après erreur 410/404)
 */
async function markSubscriptionInactive(subscriptionId: string): Promise<void> {
  try {
    const { execute } = await import('@/lib/db');

    await execute(
      'UPDATE notification_subscriptions SET actif = false WHERE id = $1',
      [subscriptionId]
    );

    logger.log(`✅ [markInactive] Subscription ${subscriptionId} désactivée`);
  } catch (error) {
    logger.error('❌ [markInactive] Exception:', error);
  }
}

/**
 * Push technique de mise à jour : réveille le service worker de chaque appareil,
 * même application fermée, pour qu'il installe la nouvelle version en arrière-plan.
 *
 * iOS révoque les abonnements qui ne déclenchent jamais de notification visible,
 * donc les endpoints Apple reçoivent un payload affichable, les autres un silencieux.
 */
export async function envoyerMajPwa(
  subscriptions: NotificationSubscription[]
): Promise<{ sent: number; failed: number }> {
  if (subscriptions.length === 0) {
    logger.log('ℹ️ [majPwa] Aucun appareil abonné');
    return { sent: 0, failed: 0 };
  }

  if (!validateVapidConfig()) {
    logger.error('❌ [majPwa] VAPID non configuré');
    return { sent: 0, failed: subscriptions.length };
  }

  webpush.setVapidDetails(
    vapidConfig.subject,
    vapidConfig.publicKey,
    vapidConfig.privateKey
  );

  const resultats = await Promise.all(
    subscriptions.map(async (sub) => {
      const estApple = sub.endpoint.includes('push.apple.com');
      const payload = estApple
        ? {
            type: 'MAJ_APP',
            title: 'Mise à jour installée',
            body: "L'application a été mise à jour.",
          }
        : { type: 'MAJ_APP' };

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
          { TTL: 3600, urgency: 'high' }
        );
        return true;
      } catch (error: any) {
        const code = error.statusCode;
        if (code === 410 || code === 404 || code === 403 || code === 400) {
          await markSubscriptionInactive(sub.id);
        }
        logger.error(`❌ [majPwa] Erreur envoi (${code}):`, error.message || error);
        return false;
      }
    })
  );

  const sent = resultats.filter(Boolean).length;
  logger.log(`📊 [majPwa] Résultat: ${sent} envoyées, ${resultats.length - sent} échouées`);
  return { sent, failed: resultats.length - sent };
}
