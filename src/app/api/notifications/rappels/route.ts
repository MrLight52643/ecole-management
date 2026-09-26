import { NextResponse } from 'next/server';
import { query, queryOne, execute } from '@/lib/db';
import { getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscription } from '@/lib/notifications/sendWebPush';
import { sendEmail } from '@/lib/email/send-email';
import { rappelNotificationTemplate } from '@/lib/email/templates';
import { logger } from '@/lib/utils/logger';

/**
 * Relance les parents qui n'ont pas ouvert leur notification
 * GET /api/notifications/rappels
 *
 * Rappels a J+1, J+3, J+5 et J+7 apres l'envoi initial, puis plus rien.
 * Appelee une fois par jour par le service cron (docker-compose).
 */
const JOURS_RAPPELS = [1, 3, 5, 7];

/**
 * Un seul email par notification non lue, pour ne pas transformer la relance en spam :
 * - parent sans appareil actif : des le premier rappel, sinon il ne recoit jamais rien
 * - parent equipe : au deuxieme rappel, quand le push a manifestement ete ignore
 */
function doitEnvoyerEmail(rappelsEnvoyes: number, pushRecu: boolean): boolean {
  return rappelsEnvoyes === (pushRecu ? 1 : 0);
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
    }

    // Notifications parents non ouvertes dont le prochain rappel est du
    const notifications = await query<{
      id: string;
      user_id: string;
      type: string;
      titre: string;
      corps: string;
      url: string;
      eleve_id: string | null;
      rappels_envoyes: number;
    }>(
      `SELECT id, user_id, type, titre, corps, url, eleve_id, rappels_envoyes
       FROM notifications_envoyees
       WHERE clique_at IS NULL
         AND campagne_id IS NULL
         AND statut <> 'sans_appareil'
         AND rappels_envoyes < $1
         AND url LIKE '/parent%'
         AND created_at <= now() - (($2::int[])[rappels_envoyes + 1] * INTERVAL '1 day')
       ORDER BY created_at ASC
       LIMIT 500`,
      [JOURS_RAPPELS.length, JOURS_RAPPELS]
    );

    logger.log(`🔔 [Rappels] ${notifications.length} notification(s) à relancer`);

    let sent = 0;
    let emailsEnvoyes = 0;

    for (const notif of notifications) {
      const subscriptions = await getUserSubscriptions(notif.user_id);
      let pushRecu = false;

      for (const subscription of subscriptions) {
        const envoye = await sendPushToSubscription(subscription, {
          title: notif.titre,
          body: `Rappel : ${notif.corps}`,
          icon: '/icon-192x192.png',
          data: {
            type: notif.type as 'absence' | 'recitation' | 'deduction' | 'inscription' | 'devoir',
            eleveId: notif.eleve_id || undefined,
            url: notif.url,
            notificationId: notif.id,
          },
        });

        if (envoye) {
          sent++;
          pushRecu = true;
        }
      }

      // Repli email : le push seul laisse sans nouvelle les parents non equipes
      if (doitEnvoyerEmail(notif.rappels_envoyes, pushRecu)) {
        const destinataire = await queryOne<{ email: string }>(
          'SELECT email FROM users WHERE id = $1',
          [notif.user_id]
        );

        if (destinataire?.email) {
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || '';
          const resultatEmail = await sendEmail({
            to: destinataire.email,
            subject: `Rappel : ${notif.titre}`,
            html: rappelNotificationTemplate({
              titre: notif.titre,
              corps: notif.corps,
              url: `${baseUrl}${notif.url}`,
            }),
          });

          if (resultatEmail.success) emailsEnvoyes++;
        }
      }

      // Compter le rappel meme sans appareil actif : evite de reessayer sans fin
      await execute(
        `UPDATE notifications_envoyees
         SET rappels_envoyes = rappels_envoyes + 1, dernier_rappel_at = now()
         WHERE id = $1`,
        [notif.id]
      );
    }

    return NextResponse.json({
      success: true,
      notifications: notifications.length,
      pushEnvoyes: sent,
      emailsEnvoyes,
    });
  } catch (error) {
    logger.error('❌ [Rappels] Exception:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
