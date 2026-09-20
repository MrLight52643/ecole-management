import { NextRequest, NextResponse } from 'next/server';
import { getAllActiveSubscriptions } from '@/lib/notifications/getSubscriptions';
import { envoyerMajPwa } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * POST /api/pwa/maj
 *
 * Appelée par deploy.sh après le redémarrage des conteneurs : diffuse un push
 * technique à tous les appareils abonnés pour qu'ils installent la nouvelle
 * version en arrière-plan, application fermée.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.PWA_UPDATE_SECRET;

  if (!secret || request.headers.get('x-maj-secret') !== secret) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  const subscriptions = await getAllActiveSubscriptions();
  const { sent, failed } = await envoyerMajPwa(subscriptions);

  logger.log(`📲 [majPwa] ${sent}/${subscriptions.length} appareils notifiés`);

  return NextResponse.json({ appareils: subscriptions.length, sent, failed });
}
