import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * Relance les profs (filière Coran) qui ont des justifications à valider
 * GET /api/notifications/justifications-a-valider
 *
 * Rappels à J+1, J+3 et J+5 après la soumission, tant que la justification est en attente.
 * Appelée une fois par jour par le service cron (docker-compose).
 */
const JOURS_RAPPELS = [1, 3, 5];

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
    }

    // Une ligne par couple (prof affecté à la classe, justification à relancer aujourd'hui)
    const lignes = await query<{ user_id: string; eleve_nom: string }>(
      `SELECT DISTINCT pa.user_id, j.id, e.prenom || ' ' || e.nom AS eleve_nom
       FROM justifications j
       JOIN presences p ON p.id = j.presence_id
       JOIN organisations o ON o.id = p.organisation_id
       JOIN eleves e ON e.id = p.eleve_id
       JOIN affectations_profs_classes a ON a.classe_id = p.classe_id AND a.actif = true AND a.date_fin IS NULL
       JOIN professeur_accounts pa ON pa.professeur_id = a.professeur_id AND pa.actif = true
       WHERE j.statut = 'en_attente'
         AND (o.nom ILIKE '%coran%' OR o.nom ILIKE '%qoran%')
         AND (CURRENT_DATE - j.created_at::date) = ANY($1::int[])`,
      [JOURS_RAPPELS]
    );

    const elevesParProf = new Map<string, string[]>();
    for (const ligne of lignes) {
      const eleves = elevesParProf.get(ligne.user_id) || [];
      eleves.push(ligne.eleve_nom);
      elevesParProf.set(ligne.user_id, eleves);
    }

    logger.log(`🔔 [Justifications à valider] ${elevesParProf.size} prof(s) à relancer`);

    let sent = 0;

    for (const [userId, eleves] of elevesParProf) {
      const subscriptions = await getUserSubscriptions(userId);
      if (subscriptions.length === 0) continue;

      const count = eleves.length;
      const moreText = count > 3 ? ` et ${count - 3} autre(s)` : '';

      const result = await sendPushToSubscriptions(subscriptions, {
        title: `⏰ ${count} justification(s) à valider`,
        body: `Rappel : ${eleves.slice(0, 3).join(', ')}${moreText}`,
        icon: '/icon-192x192.png',
        data: {
          type: 'absence',
          url: '/prof/justifications',
        },
      }).catch((err) => {
        logger.error(`❌ [Justifications à valider] Erreur envoi pour ${userId}:`, err);
        return { sent: 0, failed: subscriptions.length };
      });

      sent += result.sent;
    }

    return NextResponse.json({
      success: true,
      profs: elevesParProf.size,
      justifications: lignes.length,
      notifications_sent: sent,
    });
  } catch (error) {
    logger.error('❌ [Justifications à valider] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
