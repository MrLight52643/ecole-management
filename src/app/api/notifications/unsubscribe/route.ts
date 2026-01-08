import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Vérifier l'authentification
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    // Récupérer l'endpoint
    const body = await request.json();
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json({ error: 'Endpoint manquant' }, { status: 400 });
    }

    // Désactiver la subscription (soft delete)
    const { error } = await supabase
      .from('notification_subscriptions')
      .update({
        actif: false,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id)
      .eq('endpoint', endpoint);

    if (error) {
      logger.error('❌ [API Unsubscribe] Erreur:', error);
      return NextResponse.json({ error: 'Erreur lors de la désactivation' }, { status: 500 });
    }

    logger.log(`✅ [API Unsubscribe] Subscription désactivée pour user: ${user.id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('❌ [API Unsubscribe] Exception:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
