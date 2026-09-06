'use server';

import { auth } from '@/lib/auth/auth';
import { execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

/**
 * Marquer comme lues les notifications qui pointent vers la page consultee.
 * Stoppe les relances quand le parent ouvre la page depuis l'application
 * plutot qu'en cliquant sur la notification.
 */
export async function marquerNotificationsConsultees(pathname: string): Promise<void> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return;
    }

    await execute(
      `UPDATE notifications_envoyees SET clique_at = now()
       WHERE user_id = $1 AND clique_at IS NULL AND url = $2`,
      [session.user.id, pathname]
    );
  } catch (error) {
    logger.error('❌ [marquerNotificationsConsultees] Exception:', error);
  }
}
