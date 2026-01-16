import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

export async function POST() {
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

    // Désactiver toutes les subscriptions de l'utilisateur
    const { error } = await supabase
      .from('notification_subscriptions')
      .update({
        actif: false,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id);

    if (error) {
      logger.error('❌ [API Unsubscribe-All] Erreur:', error);
      return NextResponse.json({ error: 'Erreur lors de la désactivation' }, { status: 500 });
    }

    logger.log(`✅ [API Unsubscribe-All] Toutes les subscriptions désactivées pour user: ${user.id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('❌ [API Unsubscribe-All] Exception:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
