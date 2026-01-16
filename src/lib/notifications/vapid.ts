
import { logger } from '@/lib/utils/logger';
/**
 * Configuration VAPID pour Web Push
 */

export const vapidConfig = {
  publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '',
  privateKey: process.env.VAPID_PRIVATE_KEY || '',
  subject: process.env.VAPID_SUBJECT || 'mailto:admin@mosquee-omar.fr',
};

/**
 * Valide que les clés VAPID sont configurées
 */
export function validateVapidConfig(): boolean {
  if (!vapidConfig.publicKey) {
    // Utiliser logger.error pour que ça soit visible en production
    logger.error('❌ [VAPID] NEXT_PUBLIC_VAPID_PUBLIC_KEY non défini');
    logger.error('❌ [VAPID] Env NODE_ENV:', process.env.NODE_ENV);
    return false;
  }
  if (!vapidConfig.privateKey) {
    logger.error('❌ [VAPID] VAPID_PRIVATE_KEY non défini');
    logger.error('❌ [VAPID] Assurez-vous que la variable est définie dans Vercel');
    return false;
  }
  return true;
}

/**
 * Retourne la clé publique VAPID pour le client
 */
export function getPublicVapidKey(): string {
  return vapidConfig.publicKey;
}
