import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { isAdmin, requireOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type CampagneResume = {
  id: string;
  titre: string;
  corps: string;
  created_at: string;
  total: number;
  envoyes: number;
  echecs: number;
  sans_appareil: number;
  cliques: number;
};

/**
 * Historique des campagnes de notifications
 * GET /api/notifications/campagnes
 */
export async function GET() {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Accès réservé aux admins' }, { status: 403 });
    }

    const organisationId = await requireOrganisationId();

    const campagnes = await query<CampagneResume>(
      `SELECT c.id, c.titre, c.corps, c.created_at,
              COUNT(n.id)::int AS total,
              COUNT(n.id) FILTER (WHERE n.statut = 'envoye')::int AS envoyes,
              COUNT(n.id) FILTER (WHERE n.statut = 'echec')::int AS echecs,
              COUNT(n.id) FILTER (WHERE n.statut = 'sans_appareil')::int AS sans_appareil,
              COUNT(n.id) FILTER (WHERE n.clique_at IS NOT NULL)::int AS cliques
       FROM notifications_campagnes c
       LEFT JOIN notifications_envoyees n ON n.campagne_id = c.id
       WHERE c.organisation_id = $1
       GROUP BY c.id
       ORDER BY c.created_at DESC
       LIMIT 50`,
      [organisationId]
    );

    return NextResponse.json({ success: true, campagnes });
  } catch (error) {
    logger.error('❌ [Campagnes] Erreur:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
