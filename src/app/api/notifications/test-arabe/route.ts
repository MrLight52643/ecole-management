import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * Route de test pour simuler une notification d'évaluation arabe
 * GET /api/notifications/test-arabe?eleveId=xxx
 *
 * Simule l'envoi d'une notification comme si une évaluation arabe avait été créée
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eleveId = searchParams.get('eleveId');

    if (!eleveId) {
      // Lister quelques élèves de la filière arabe pour aider
      const eleves = await query<{
        id: string;
        prenom: string;
        nom: string;
        organisation_id: string | null;
      }>(
        `SELECT id, prenom, nom, organisation_id FROM eleves
         WHERE organisation_id = 'c04b820b-092e-4fcb-b770-63258b2b0f78' AND actif = true LIMIT 10`
      );

      return NextResponse.json({
        error: 'Paramètre eleveId requis',
        help: 'Utilisez ?eleveId=xxx',
        elevesArabeDisponibles: eleves?.map(e => ({
          id: e.id,
          nom: `${e.prenom} ${e.nom}`,
        })),
      });
    }

    // 1. Récupérer l'élève
    const eleve = await queryOne<{
      id: string;
      nom: string;
      prenom: string;
      organisation_id: string | null;
    }>(
      'SELECT id, nom, prenom, organisation_id FROM eleves WHERE id = $1',
      [eleveId]
    );

    if (!eleve) {
      return NextResponse.json({
        success: false,
        error: 'Élève non trouvé',
        eleveId,
      }, { status: 404 });
    }

    const eleveNom = `${eleve.prenom} ${eleve.nom}`;
    logger.log(`🧪 [Test Arabe] Test notification pour ${eleveNom}`);

    // 2. Récupérer les subscriptions des parents
    const subscriptions = await getParentSubscriptionsForEleve(eleveId);

    logger.log(`📊 [Test Arabe] ${subscriptions.length} subscription(s) trouvée(s)`);

    if (subscriptions.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'Aucune subscription trouvée pour les parents de cet élève',
        eleveId,
        eleveNom,
        diagnostic: [
          '1. Vérifiez que l\'élève a des parents liés (table parent_eleves)',
          '2. Vérifiez que les parents ont activé les notifications (cloche 🔔)',
          '3. Utilisez /api/notifications/debug?eleveId=xxx pour plus de détails',
        ],
      });
    }

    // 3. Envoyer la notification de test
    const testData = {
      appreciation: 'Très bien',
      commentaire: 'Ceci est un test de notification',
    };

    const notifBody = `Évaluation arabe: ${testData.appreciation} - ${testData.commentaire}`;

    logger.log(`📤 [Test Arabe] Envoi notification: "${notifBody}"`);

    const result = await sendPushToSubscriptions(subscriptions, {
      title: `🧪 TEST - Évaluation - ${eleveNom}`,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'recitation',
        eleveId: eleveId,
        url: `/parent/enfants/${eleveId}`,
      },
    });

    logger.log(`✅ [Test Arabe] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);

    return NextResponse.json({
      success: true,
      message: `Notification de test envoyée pour ${eleveNom}`,
      eleveId,
      eleveNom,
      organisation: eleve.organisation_id,
      subscriptionsCount: subscriptions.length,
      result: {
        sent: result.sent,
        failed: result.failed,
      },
      details: subscriptions.map(s => ({
        endpoint: s.endpoint.substring(0, 60) + '...',
        actif: s.actif,
        device: s.device_info?.platform || 'Inconnu',
      })),
    });

  } catch (error) {
    logger.error('❌ [Test Arabe] Erreur:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    }, { status: 500 });
  }
}
