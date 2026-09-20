import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { queryOne, execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Vérifier l'authentification via NextAuth
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const userId = session.user.id;

    // Récupérer les données de subscription
    const body = await request.json();
    const { subscription, deviceInfo } = body;

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: 'Données de subscription invalides' }, { status: 400 });
    }

    // Extraire les clés de chiffrement
    const { endpoint, keys } = subscription;
    if (!keys || !keys.p256dh || !keys.auth) {
      return NextResponse.json({ error: 'Clés de chiffrement manquantes' }, { status: 400 });
    }

    // Un appareil ne doit recevoir que les notifications du dernier compte connecté :
    // désactiver cet endpoint pour tous les autres utilisateurs
    await execute(
      `UPDATE notification_subscriptions
       SET actif = false, updated_at = NOW()
       WHERE endpoint = $1 AND user_id != $2 AND actif = true`,
      [endpoint, userId]
    );

    // Vérifier si une subscription existe déjà pour cet endpoint
    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM notification_subscriptions WHERE user_id = $1 AND endpoint = $2',
      [userId, endpoint]
    );

    if (existing) {
      // Mettre à jour la subscription existante (réactiver + MAJ clés)
      await execute(
        `UPDATE notification_subscriptions
         SET p256dh = $1, auth = $2, device_info = $3, actif = true, updated_at = NOW()
         WHERE id = $4`,
        [keys.p256dh, keys.auth, deviceInfo || null, existing.id]
      );

      logger.log(`✅ [API Subscribe] Subscription mise à jour pour user: ${userId}`);
      return NextResponse.json({ success: true, action: 'updated' });
    }

    // Désactiver les anciennes subscriptions du même service push pour cet utilisateur
    // (ex: si l'endpoint FCM/APNs a changé suite à un renouvellement)
    const endpointDomain = new URL(endpoint).hostname;
    await execute(
      `UPDATE notification_subscriptions
       SET actif = false, updated_at = NOW()
       WHERE user_id = $1 AND endpoint LIKE $2 AND endpoint != $3 AND actif = true`,
      [userId, `%${endpointDomain}%`, endpoint]
    );

    // Créer nouvelle subscription
    await execute(
      `INSERT INTO notification_subscriptions (user_id, endpoint, p256dh, auth, device_info, actif)
       VALUES ($1, $2, $3, $4, $5, true)`,
      [userId, endpoint, keys.p256dh, keys.auth, deviceInfo || null]
    );

    logger.log(`✅ [API Subscribe] Nouvelle subscription créée pour user: ${userId}`);
    return NextResponse.json({ success: true, action: 'created' });
  } catch (error) {
    logger.error('❌ [API Subscribe] Exception:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
