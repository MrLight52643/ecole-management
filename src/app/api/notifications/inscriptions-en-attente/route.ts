import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSubscriptionsForOrganisation } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

/**
 * Route pour notifier les admins des inscriptions en attente depuis plus de 5 jours
 * GET /api/notifications/inscriptions-en-attente
 *
 * Cette route peut être appelée par un cron job (ex: Vercel Cron)
 * Configuration recommandée: une fois par jour
 */
export async function GET(request: Request) {
  try {
    // Vérifier le header d'autorisation pour les cron jobs
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    // Permettre l'accès si CRON_SECRET n'est pas défini (dev) ou si le header correspond
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
    }

    const supabase = createAdminClient();

    // Calculer la date il y a 5 jours
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - 5);
    const dateLimitStr = dateLimit.toISOString();

    logger.log(`🔍 [Inscriptions en attente] Recherche des inscriptions < ${dateLimitStr}`);

    // Récupérer les inscriptions en attente depuis plus de 5 jours
    const { data: inscriptions, error } = await supabase
      .from('inscriptions')
      .select('id, nom, prenom, formule_inscription, organisation_id, created_at')
      .eq('statut', 'en_attente')
      .lt('created_at', dateLimitStr);

    if (error) {
      logger.error('❌ [Inscriptions en attente] Erreur requête:', error);
      throw error;
    }

    if (!inscriptions || inscriptions.length === 0) {
      logger.log('✅ [Inscriptions en attente] Aucune inscription en attente > 5 jours');
      return NextResponse.json({
        success: true,
        message: 'Aucune inscription en attente depuis plus de 5 jours',
        count: 0,
      });
    }

    logger.log(`📋 [Inscriptions en attente] ${inscriptions.length} inscription(s) trouvée(s)`);

    // Grouper par organisation
    const inscriptionsByOrg: Record<string, typeof inscriptions> = {};
    for (const insc of inscriptions) {
      const orgId = insc.organisation_id || 'sans-org';
      if (!inscriptionsByOrg[orgId]) {
        inscriptionsByOrg[orgId] = [];
      }
      inscriptionsByOrg[orgId].push(insc);
    }

    // Envoyer notifications aux admins de chaque organisation
    const results: Array<{
      organisation_id: string;
      inscriptions_count: number;
      notifications_sent: number;
    }> = [];

    for (const [orgId, orgInscriptions] of Object.entries(inscriptionsByOrg)) {
      if (orgId === 'sans-org') continue;

      const adminSubscriptions = await getAdminSubscriptionsForOrganisation(orgId);

      if (adminSubscriptions.length > 0) {
        // Créer le message
        const count = orgInscriptions.length;
        const names = orgInscriptions
          .slice(0, 3)
          .map((i) => `${i.prenom} ${i.nom}`)
          .join(', ');
        const moreText = count > 3 ? ` et ${count - 3} autre(s)` : '';

        const result = await sendPushToSubscriptions(adminSubscriptions, {
          title: `⏰ ${count} inscription(s) en attente`,
          body: `Depuis +5 jours: ${names}${moreText}`,
          icon: '/icon-192x192.png',
          data: {
            type: 'inscription',
            url: '/admin/inscriptions',
          },
        }).catch((err) => {
          logger.error(`❌ [Inscriptions en attente] Erreur envoi pour org ${orgId}:`, err);
          return { sent: 0, failed: adminSubscriptions.length };
        });

        results.push({
          organisation_id: orgId,
          inscriptions_count: count,
          notifications_sent: result.sent,
        });

        logger.log(`✅ [Inscriptions en attente] Org ${orgId}: ${result.sent} notification(s) envoyée(s)`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `${inscriptions.length} inscription(s) en attente depuis +5 jours`,
      total_inscriptions: inscriptions.length,
      results,
    });
  } catch (error) {
    logger.error('❌ [Inscriptions en attente] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
