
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
  if (!vapidConfig.publicKey || !vapidConfig.privateKey) {
    logger.error('❌ [VAPID] Clés VAPID non configurées. Exécutez: node scripts/generate-vapid-keys.js');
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
