import { NextResponse } from 'next/server';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

/**
 * Test d'envoi de notification de déduction
 * GET /api/notifications/test-deduction?eleve_id=xxx
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eleveId = searchParams.get('eleve_id');

    if (!eleveId) {
      return NextResponse.json({ error: 'eleve_id requis' }, { status: 400 });
    }

    const supabase = await createClient();

    // 1. Récupérer l'élève
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', eleveId)
      .maybeSingle();

    if (eleveError || !eleve) {
      return NextResponse.json({
        success: false,
        error: 'Élève non trouvé',
        eleve_id: eleveId,
      });
    }

    const eleveNom = `${eleve.prenom} ${eleve.nom}`;

    logger.log(`🔍 [Test Déduction] Élève: ${eleveNom} (${eleveId})`);

    // 2. Récupérer les subscriptions des parents (comme dans le vrai code)
    logger.log('🔍 [Test Déduction] Récupération subscriptions...');
    const subscriptions = await getParentSubscriptionsForEleve(eleveId);

    logger.log(`🔍 [Test Déduction] ${subscriptions.length} subscription(s) trouvée(s)`);

    if (subscriptions.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'Aucune subscription trouvée pour cet élève',
        eleve: eleveNom,
        eleve_id: eleveId,
        help: 'Vérifie avec /api/notifications/debug-eleve?eleve_id=' + eleveId,
      });
    }

    // 3. Simuler l'envoi EXACT comme dans creerDeduction()
    const notifBody = `a perdu 5 point(s) - Test déduction (simulation)`;

    logger.log('📤 [Test Déduction] Envoi notification...');
    logger.log('📤 [Test Déduction] Title:', eleveNom);
    logger.log('📤 [Test Déduction] Body:', notifBody);

    const result = await sendPushToSubscriptions(subscriptions, {
      title: eleveNom,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'deduction',
        eleveId: eleveId,
        url: `/parent/enfants/${eleveId}`,
      },
    });

    logger.log(`✅ [Test Déduction] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);

    return NextResponse.json({
      success: true,
      message: `Notification de test envoyée à ${result.sent} parent(s)`,
      eleve: eleveNom,
      eleve_id: eleveId,
      subscriptions_count: subscriptions.length,
      sent: result.sent,
      failed: result.failed,
      details: subscriptions.map((s) => ({
        user_id: s.user_id,
        endpoint: s.endpoint.substring(0, 50) + '...',
        device: s.device_info?.userAgent?.substring(0, 50) || 'Inconnu',
      })),
    });
  } catch (error) {
    logger.error('❌ [Test Déduction] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
