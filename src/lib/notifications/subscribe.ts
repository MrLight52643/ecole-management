'use client';

import { getPublicVapidKey } from './vapid';
import { logger } from '@/lib/utils/logger';

export type SubscribeResult = {
  success: boolean;
  error?: string;
};

/**
 * Convertit une clé VAPID base64 en Uint8Array
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Demande la permission pour les notifications
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    logger.error('❌ [Notifications] Non supportées par ce navigateur');
    return 'denied';
  }

  const permission = await Notification.requestPermission();
  logger.log(`🔔 [Notification] Permission: ${permission}`);
  return permission;
}

/**
 * S'abonne aux notifications push
 */
export async function subscribeToPushNotifications(): Promise<SubscribeResult> {
  try {
    // 1. Vérifier support
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return {
        success: false,
        error: 'Les notifications push ne sont pas supportées par votre navigateur',
      };
    }

    // 2. Demander permission
    const permission = await requestNotificationPermission();
    if (permission !== 'granted') {
      return {
        success: false,
        error: 'Permission refusée pour les notifications',
      };
    }

    // 3. Récupérer le service worker
    const registration = await navigator.serviceWorker.ready;

    // 4. S'abonner au push
    const publicKey = getPublicVapidKey();
    if (!publicKey) {
      return {
        success: false,
        error: 'Clé VAPID publique manquante',
      };
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });

    // 5. Envoyer la subscription au serveur
    const response = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          language: navigator.language,
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Erreur lors de l\'enregistrement');
    }

    logger.log('✅ [Subscribe] Abonnement réussi');
    return { success: true };
  } catch (error) {
    logger.error('❌ [Subscribe] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Se désabonne des notifications push
 */
export async function unsubscribeFromPushNotifications(): Promise<SubscribeResult> {
  try {
    if (!('serviceWorker' in navigator)) {
      return {
        success: false,
        error: 'Service Worker non supporté',
      };
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      // Désactiver toutes les subscriptions de cet utilisateur côté serveur
      await fetch('/api/notifications/unsubscribe-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      return { success: true }; // Déjà désabonné côté navigateur
    }

    // D'abord désactiver côté serveur (avant de détruire la subscription)
    const response = await fetch('/api/notifications/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
      }),
    });

    if (!response.ok) {
      logger.error('❌ [Unsubscribe] Erreur serveur:', await response.text());
    }

    // Puis désabonner côté navigateur
    await subscription.unsubscribe();

    logger.log('✅ [Unsubscribe] Désabonnement réussi');
    return { success: true };
  } catch (error) {
    logger.error('❌ [Unsubscribe] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Vérifie si l'utilisateur est actuellement abonné
 * Attend que le Service Worker soit prêt avant de vérifier
 */
export async function checkSubscriptionStatus(): Promise<boolean> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return false;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    return subscription !== null;
  } catch {
    return false;
  }
}
