import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export async function POST(request: NextRequest) {
  try {
    // Vérifier l'authentification via NextAuth
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const userId = session.user.id;

    // Récupérer l'endpoint
    const body = await request.json();
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json({ error: 'Endpoint manquant' }, { status: 400 });
    }

    // Désactiver la subscription (soft delete)
    await execute(
      `UPDATE notification_subscriptions SET actif = false, updated_at = NOW()
       WHERE user_id = $1 AND endpoint = $2`,
      [userId, endpoint]
    );

    logger.log(`✅ [API Unsubscribe] Subscription désactivée pour user: ${userId}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('❌ [API Unsubscribe] Exception:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
