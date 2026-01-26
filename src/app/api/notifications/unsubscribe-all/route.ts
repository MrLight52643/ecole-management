import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export async function POST() {
  try {
    // Vérifier l'authentification via NextAuth
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const userId = session.user.id;

    // Désactiver toutes les subscriptions de l'utilisateur
    await execute(
      'UPDATE notification_subscriptions SET actif = false, updated_at = NOW() WHERE user_id = $1',
      [userId]
    );

    logger.log(`✅ [API Unsubscribe-All] Toutes les subscriptions désactivées pour user: ${userId}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('❌ [API Unsubscribe-All] Exception:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
