import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne, execute } from '@/lib/db';
import { isAdmin, requireOrganisationId } from '@/lib/helpers/organisation';
import { getSubscriptionsForUsers } from '@/lib/notifications/getSubscriptions';
import type { NotificationSubscription } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscription } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * Relance les destinataires d'une campagne qui n'ont pas reçu le push
 * POST /api/notifications/campagnes/[id]/relancer
 *
 * Push uniquement : la campagne reste hors du cycle de rappels automatiques.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Accès réservé aux admins' }, { status: 403 });
    }

    const { id } = await params;
    const organisationId = await requireOrganisationId();

    const campagne = await queryOne<{ titre: string; corps: string; url: string }>(
      `SELECT titre, corps, url
       FROM notifications_campagnes
       WHERE id = $1 AND organisation_id = $2`,
      [id, organisationId]
    );

    if (!campagne) {
      return NextResponse.json({ error: 'Campagne introuvable' }, { status: 404 });
    }

    const enEchec = await query<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM notifications_envoyees
       WHERE campagne_id = $1 AND statut <> 'envoye'`,
      [id]
    );

    if (enEchec.length === 0) {
      return NextResponse.json({ success: true, relances: 0, reussies: 0 });
    }

    const subscriptions = await getSubscriptionsForUsers(enEchec.map((n) => n.user_id));
    const parUser = new Map<string, NotificationSubscription[]>();
    for (const sub of subscriptions) {
      const subs = parUser.get(sub.user_id) || [];
      subs.push(sub);
      parUser.set(sub.user_id, subs);
    }

    let reussies = 0;

    for (const notif of enEchec) {
      const subs = parUser.get(notif.user_id) || [];
      let recu = false;

      for (const sub of subs) {
        const envoye = await sendPushToSubscription(sub, {
          title: campagne.titre,
          body: campagne.corps,
          icon: '/icon-192x192.png',
          data: { type: 'message', url: campagne.url, notificationId: notif.id },
        });

        if (envoye) recu = true;
      }

      if (recu) reussies++;

      await execute(
        `UPDATE notifications_envoyees
         SET statut = $2, erreur = $3, relances_manuelles = relances_manuelles + 1
         WHERE id = $1`,
        [
          notif.id,
          recu ? 'envoye' : subs.length > 0 ? 'echec' : 'sans_appareil',
          recu ? null : subs.length > 0 ? 'Échec de la relance' : 'Aucun appareil abonné',
        ]
      );
    }

    logger.log(`🔁 [Relance campagne] ${reussies}/${enEchec.length} destinataire(s) joint(s)`);

    return NextResponse.json({ success: true, relances: enEchec.length, reussies });
  } catch (error) {
    logger.error('❌ [Relance campagne] Erreur:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
