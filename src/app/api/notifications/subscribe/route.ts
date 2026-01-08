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

    // Vérifier si une subscription existe déjà pour cet endpoint
    const { data: existing } = await supabase
      .from('notification_subscriptions')
      .select('id')
      .eq('user_id', user.id)
      .eq('endpoint', endpoint)
      .maybeSingle();

    if (existing) {
      // Mettre à jour la subscription existante (réactiver + MAJ clés)
      const { error: updateError } = await supabase
        .from('notification_subscriptions')
        .update({
          p256dh: keys.p256dh,
          auth: keys.auth,
          device_info: deviceInfo || null,
          actif: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (updateError) {
        logger.error('❌ [API Subscribe] Erreur update:', updateError);
        return NextResponse.json({ error: 'Erreur lors de la mise à jour' }, { status: 500 });
      }

      logger.log(`✅ [API Subscribe] Subscription mise à jour pour user: ${user.id}`);
      return NextResponse.json({ success: true, action: 'updated' });
    }

    // Créer nouvelle subscription
    const { error: insertError } = await supabase
      .from('notification_subscriptions')
      .insert({
        user_id: user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        device_info: deviceInfo || null,
        actif: true,
      });

    if (insertError) {
      logger.error('❌ [API Subscribe] Erreur insert:', insertError);
      return NextResponse.json({ error: 'Erreur lors de la création' }, { status: 500 });
    }

    logger.log(`✅ [API Subscribe] Nouvelle subscription créée pour user: ${user.id}`);
    return NextResponse.json({ success: true, action: 'created' });
  } catch (error) {
    logger.error('❌ [API Subscribe] Exception:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
