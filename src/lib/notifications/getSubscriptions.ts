'use server';

import { query } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export type NotificationSubscription = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_info: any;
  actif: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Récupère toutes les subscriptions actives d'un utilisateur
 */
export async function getUserSubscriptions(userId: string): Promise<NotificationSubscription[]> {
  try {
    const subscriptions = await query<NotificationSubscription>(
      `SELECT * FROM notification_subscriptions
       WHERE user_id = $1 AND actif = true`,
      [userId]
    );

    return subscriptions;
  } catch (error) {
    logger.error('❌ [getSubscriptions] Exception:', error);
    return [];
  }
}

/**
 * Récupère les subscriptions de tous les parents d'un élève
 */
export async function getParentSubscriptionsForEleve(eleveId: string): Promise<NotificationSubscription[]> {
  try {
    // 1. Récupérer les parent_account_id liés à cet élève
    const liaisons = await query<{ parent_account_id: string }>(
      `SELECT parent_account_id FROM parent_eleves
       WHERE eleve_id = $1 AND actif = true`,
      [eleveId]
    );

    if (!liaisons || liaisons.length === 0) {
      logger.log(`ℹ️ [getParentSubscriptions] Aucun parent trouvé pour élève: ${eleveId}`);
      return [];
    }

    const parentAccountIds = liaisons.map((l) => l.parent_account_id);

    // 2. Récupérer les user_id depuis professeur_accounts
    const placeholders = parentAccountIds.map((_, i) => `$${i + 1}`).join(', ');
    const accounts = await query<{ user_id: string }>(
      `SELECT user_id FROM professeur_accounts WHERE id IN (${placeholders})`,
      parentAccountIds
    );

    if (!accounts || accounts.length === 0) {
      logger.log(`ℹ️ [getParentSubscriptions] Aucun compte auth trouvé pour les parents`);
      return [];
    }

    const userIds = accounts.map((a) => a.user_id);

    // 3. Récupérer les subscriptions actives de ces users
    const userPlaceholders = userIds.map((_, i) => `$${i + 1}`).join(', ');
    const subscriptions = await query<NotificationSubscription>(
      `SELECT * FROM notification_subscriptions
       WHERE user_id IN (${userPlaceholders}) AND actif = true`,
      userIds
    );

    logger.log(`✅ [getParentSubscriptions] ${subscriptions?.length || 0} subscription(s) trouvée(s) pour élève ${eleveId}`);
    return subscriptions;
  } catch (error) {
    logger.error('❌ [getParentSubscriptions] Exception:', error);
    return [];
  }
}

/**
 * Récupère les subscriptions de tous les admins d'une organisation
 */
export async function getAdminSubscriptionsForOrganisation(organisationId: string): Promise<NotificationSubscription[]> {
  try {
    // 1. Récupérer les user_id des admins de cette organisation
    // Utiliser @> pour vérifier si le tableau roles contient 'admin'
    const adminAccounts = await query<{ user_id: string }>(
      `SELECT user_id FROM professeur_accounts
       WHERE organisation_id = $1
         AND roles @> ARRAY['admin']::text[]
         AND actif = true`,
      [organisationId]
    );

    if (!adminAccounts || adminAccounts.length === 0) {
      logger.log(`ℹ️ [getAdminSubscriptions] Aucun admin trouvé pour org: ${organisationId}`);
      return [];
    }

    const userIds = adminAccounts.map((a) => a.user_id);

    // 2. Récupérer les subscriptions actives de ces admins
    const placeholders = userIds.map((_, i) => `$${i + 1}`).join(', ');
    const subscriptions = await query<NotificationSubscription>(
      `SELECT * FROM notification_subscriptions
       WHERE user_id IN (${placeholders}) AND actif = true`,
      userIds
    );

    logger.log(`✅ [getAdminSubscriptions] ${subscriptions?.length || 0} subscription(s) admin trouvée(s) pour org ${organisationId}`);
    return subscriptions;
  } catch (error) {
    logger.error('❌ [getAdminSubscriptions] Exception:', error);
    return [];
  }
}
