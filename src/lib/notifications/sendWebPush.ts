'use server';

import webpush from 'web-push';
import { vapidConfig, validateVapidConfig } from './vapid';
import type { NotificationSubscription } from './getSubscriptions';

export type PushNotificationPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: {
    type: 'absence' | 'recitation' | 'deduction' | 'inscription';
    eleveId?: string;
    url?: string;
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
  try {
    // Valider config VAPID
    if (!validateVapidConfig()) {
      return false;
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
      badge: payload.badge || '/icon-192x192.png',
    };

    // Envoyer la notification
    await webpush.sendNotification(pushSubscription, JSON.stringify(finalPayload));

    console.log(`✅ [sendPush] Notification envoyée: ${subscription.endpoint.substring(0, 50)}...`);
    return true;
  } catch (error: any) {
    // Gérer les erreurs spécifiques
    if (error.statusCode === 410 || error.statusCode === 404) {
      // Subscription expirée ou invalide
      console.warn(`⚠️ [sendPush] Subscription expirée (${error.statusCode}), désactivation...`);
      await markSubscriptionInactive(subscription.id);
      return false;
    }

    console.error('❌ [sendPush] Erreur envoi:', error);
    return false;
  }
}

/**
 * Envoie une notification à plusieurs subscriptions
 */
export async function sendPushToSubscriptions(
  subscriptions: NotificationSubscription[],
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number }> {
  if (subscriptions.length === 0) {
    console.log('ℹ️ [sendPushToMultiple] Aucune subscription à notifier');
    return { sent: 0, failed: 0 };
  }

  const results = await Promise.allSettled(
    subscriptions.map((sub) => sendPushToSubscription(sub, payload))
  );

  const sent = results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
  const failed = results.length - sent;

  console.log(`📊 [sendPushToMultiple] Résultat: ${sent} envoyées, ${failed} échouées`);
  return { sent, failed };
}

/**
 * Marque une subscription comme inactive (après erreur 410/404)
 */
async function markSubscriptionInactive(subscriptionId: string): Promise<void> {
  try {
    const { createClient } = await import('@/lib/supabase/server');
    const supabase = await createClient();

    const { error } = await supabase
      .from('notification_subscriptions')
      .update({ actif: false })
      .eq('id', subscriptionId);

    if (error) {
      console.error('❌ [markInactive] Erreur:', error);
    } else {
      console.log(`✅ [markInactive] Subscription ${subscriptionId} désactivée`);
    }
  } catch (error) {
    console.error('❌ [markInactive] Exception:', error);
  }
}
