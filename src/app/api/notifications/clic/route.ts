import { NextResponse } from 'next/server';
import { execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

/**
 * Signale qu'une notification a ete cliquee (appele par le service worker)
 * POST /api/notifications/clic
 *
 * Pas d'authentification : le service worker n'a pas toujours la session,
 * et l'id est un UUID non devinable qui ne donne acces a aucune donnee.
 */
export async function POST(request: Request) {
  try {
    const { id } = await request.json();

    if (typeof id !== 'string') {
      return NextResponse.json({ error: 'Id manquant' }, { status: 400 });
    }

    await execute(
      `UPDATE notifications_envoyees SET clique_at = now()
       WHERE id = $1 AND clique_at IS NULL`,
      [id]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('❌ [Notif clic] Exception:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
