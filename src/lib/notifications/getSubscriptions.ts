'use server';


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
    // Utiliser service role pour bypasser RLS
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('notification_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .eq('actif', true);

    if (error) {
      logger.error('❌ [getSubscriptions] Erreur:', error);
      return [];
    }

    return data as NotificationSubscription[];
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
    // Utiliser service role pour bypasser RLS
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const supabase = createAdminClient();

    // 1. Récupérer les parent_account_id liés à cet élève
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('parent_account_id')
      .eq('eleve_id', eleveId)
      .eq('actif', true);

    if (liaisonsError || !liaisons || liaisons.length === 0) {
      logger.log(`ℹ️ [getParentSubscriptions] Aucun parent trouvé pour élève: ${eleveId}`);
      return [];
    }

    const parentAccountIds = liaisons.map((l: any) => l.parent_account_id);

    // 2. Récupérer les user_id depuis professeur_accounts
    const { data: accounts, error: accountsError } = await supabase
      .from('professeur_accounts')
      .select('user_id')
      .in('id', parentAccountIds);

    if (accountsError || !accounts || accounts.length === 0) {
      logger.log(`ℹ️ [getParentSubscriptions] Aucun compte auth trouvé pour les parents`);
      return [];
    }

    const userIds = accounts.map((a: any) => a.user_id);

    // 3. Récupérer les subscriptions actives de ces users
    const { data: subscriptions, error: subsError } = await supabase
      .from('notification_subscriptions')
      .select('*')
      .in('user_id', userIds)
      .eq('actif', true);

    if (subsError) {
      logger.error('❌ [getParentSubscriptions] Erreur subscriptions:', subsError);
      return [];
    }

    logger.log(`✅ [getParentSubscriptions] ${subscriptions?.length || 0} subscription(s) trouvée(s) pour élève ${eleveId}`);
    return subscriptions as NotificationSubscription[];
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
    // Utiliser service role pour bypasser RLS
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const supabase = createAdminClient();

    // 1. Récupérer les user_id des admins de cette organisation
    const { data: adminAccounts, error: adminsError } = await supabase
      .from('professeur_accounts')
      .select('user_id')
      .eq('organisation_id', organisationId)
      .contains('roles', ['admin']) // Admins (roles array contient 'admin')
      .eq('actif', true);

    if (adminsError || !adminAccounts || adminAccounts.length === 0) {
      logger.log(`ℹ️ [getAdminSubscriptions] Aucun admin trouvé pour org: ${organisationId}`);
      return [];
    }

    const userIds = adminAccounts.map((a: any) => a.user_id);

    // 2. Récupérer les subscriptions actives de ces admins
    const { data: subscriptions, error: subsError } = await supabase
      .from('notification_subscriptions')
      .select('*')
      .in('user_id', userIds)
      .eq('actif', true);

    if (subsError) {
      logger.error('❌ [getAdminSubscriptions] Erreur subscriptions:', subsError);
      return [];
    }

    logger.log(`✅ [getAdminSubscriptions] ${subscriptions?.length || 0} subscription(s) admin trouvée(s) pour org ${organisationId}`);
    return subscriptions as NotificationSubscription[];
  } catch (error) {
    logger.error('❌ [getAdminSubscriptions] Exception:', error);
    return [];
  }
}
