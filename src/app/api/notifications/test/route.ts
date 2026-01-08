import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/actions';
import { getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscription } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * Route de test pour vérifier les notifications push
 * GET /api/notifications/test
 */
export async function GET() {
  try {
    // 1. Vérifier l'authentification
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    logger.log('🔍 [Test Notif] User ID:', user.id);

    // 2. Récupérer les subscriptions de cet utilisateur
    const subscriptions = await getUserSubscriptions(user.id);

    logger.log(`🔍 [Test Notif] ${subscriptions.length} subscription(s) trouvée(s)`);

    if (subscriptions.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'Aucune subscription trouvée',
        help: 'Clique sur le bouton Bell dans la navbar pour activer les notifications',
        user_id: user.id,
        subscriptions_count: 0,
      });
    }

    // 3. Envoyer une notification de test à toutes les subscriptions
    const results = await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          const sent = await sendPushToSubscription(sub, {
            title: '🔔 Test Notification',
            body: 'Si tu vois cette notification, le système fonctionne parfaitement !',
            icon: '/icon-192x192.png',
            data: {
              type: 'deduction',
              url: '/',
            },
          });

          return {
            endpoint: sub.endpoint.substring(0, 50) + '...',
            sent,
            device: sub.device_info?.userAgent?.substring(0, 50) || 'Inconnu',
          };
        } catch (error) {
          return {
            endpoint: sub.endpoint.substring(0, 50) + '...',
            sent: false,
            error: error instanceof Error ? error.message : 'Erreur inconnue',
          };
        }
      })
    );

    const successCount = results.filter((r) => r.sent).length;
    const failedCount = results.length - successCount;

    logger.log(`✅ [Test Notif] ${successCount} envoyées, ${failedCount} échouées`);

    return NextResponse.json({
      success: true,
      message: `${successCount} notification(s) envoyée(s) sur ${results.length}`,
      user_id: user.id,
      subscriptions_count: subscriptions.length,
      results,
    });
  } catch (error) {
    logger.error('❌ [Test Notif] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
