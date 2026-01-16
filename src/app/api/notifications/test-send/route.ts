import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/actions';
import { getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { vapidConfig, validateVapidConfig } from '@/lib/notifications/vapid';
import webpush from 'web-push';

/**
 * Route de test DÉTAILLÉE pour diagnostiquer les problèmes de notifications
 * GET /api/notifications/test-send
 */
export async function GET() {
  const diagnostic: any = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    steps: [],
  };

  try {
    // Step 1: Check auth
    const user = await getCurrentUser();
    diagnostic.steps.push({
      step: '1. Auth',
      success: !!user,
      userId: user?.id || null,
    });

    if (!user) {
      return NextResponse.json({ ...diagnostic, error: 'Non authentifié' }, { status: 401 });
    }

    // Step 2: Check VAPID config
    const vapidValid = validateVapidConfig();
    diagnostic.steps.push({
      step: '2. VAPID Config',
      success: vapidValid,
      publicKeySet: !!vapidConfig.publicKey,
      publicKeyLength: vapidConfig.publicKey?.length || 0,
      privateKeySet: !!vapidConfig.privateKey,
      privateKeyLength: vapidConfig.privateKey?.length || 0,
      subject: vapidConfig.subject,
    });

    if (!vapidValid) {
      return NextResponse.json({ ...diagnostic, error: 'VAPID non configuré' });
    }

    // Step 3: Get subscriptions
    const subscriptions = await getUserSubscriptions(user.id);
    diagnostic.steps.push({
      step: '3. Subscriptions',
      count: subscriptions.length,
      subscriptions: subscriptions.map((s) => ({
        id: s.id,
        endpointPreview: s.endpoint.substring(0, 60) + '...',
        endpointType: s.endpoint.includes('fcm.googleapis.com')
          ? 'FCM'
          : s.endpoint.includes('mozilla')
            ? 'Mozilla'
            : s.endpoint.includes('windows')
              ? 'WNS'
              : s.endpoint.includes('apple')
                ? 'APNs'
                : 'Autre',
        hasP256dh: !!s.p256dh,
        hasAuth: !!s.auth,
        actif: s.actif,
      })),
    });

    if (subscriptions.length === 0) {
      return NextResponse.json({ ...diagnostic, error: 'Aucune subscription' });
    }

    // Step 4: Try to send to each subscription
    webpush.setVapidDetails(
      vapidConfig.subject,
      vapidConfig.publicKey,
      vapidConfig.privateKey
    );

    const payload = JSON.stringify({
      title: '🧪 Test Diagnostic',
      body: `Test envoyé à ${new Date().toLocaleTimeString('fr-FR')}`,
      icon: '/icon-192x192.png',
      data: { type: 'deduction', url: '/' },
    });

    const sendResults = await Promise.all(
      subscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          const result = await webpush.sendNotification(pushSubscription, payload);
          return {
            id: sub.id,
            endpoint: sub.endpoint.substring(0, 50) + '...',
            success: true,
            statusCode: result.statusCode,
            headers: result.headers,
          };
        } catch (error: any) {
          return {
            id: sub.id,
            endpoint: sub.endpoint.substring(0, 50) + '...',
            success: false,
            statusCode: error.statusCode,
            errorMessage: error.message,
            errorBody: error.body,
          };
        }
      })
    );

    diagnostic.steps.push({
      step: '4. Send Results',
      results: sendResults,
      successCount: sendResults.filter((r) => r.success).length,
      failedCount: sendResults.filter((r) => !r.success).length,
    });

    // Summary
    const allSuccess = sendResults.every((r) => r.success);
    diagnostic.success = allSuccess;
    diagnostic.summary = allSuccess
      ? `✅ ${sendResults.length} notification(s) envoyée(s) avec succès`
      : `⚠️ ${sendResults.filter((r) => r.success).length}/${sendResults.length} envoyées`;

    return NextResponse.json(diagnostic);
  } catch (error) {
    diagnostic.error = error instanceof Error ? error.message : 'Erreur inconnue';
    diagnostic.stack = error instanceof Error ? error.stack : null;
    return NextResponse.json(diagnostic, { status: 500 });
  }
}
