import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { isAdmin, requireOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type DestinataireCampagne = {
  id: string;
  nom: string | null;
  prenom: string | null;
  enfants: string | null;
  statut: 'envoye' | 'echec' | 'sans_appareil';
  erreur: string | null;
  clique_at: string | null;
  relances_manuelles: number;
};

/**
 * Détail d'une campagne : un destinataire par ligne
 * GET /api/notifications/campagnes/[id]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Accès réservé aux admins' }, { status: 403 });
    }

    const { id } = await params;
    const organisationId = await requireOrganisationId();

    const campagne = await queryOne<{ id: string; titre: string; corps: string; created_at: string }>(
      `SELECT id, titre, corps, created_at
       FROM notifications_campagnes
       WHERE id = $1 AND organisation_id = $2`,
      [id, organisationId]
    );

    if (!campagne) {
      return NextResponse.json({ error: 'Campagne introuvable' }, { status: 404 });
    }

    const destinataires = await query<DestinataireCampagne>(
      `SELECT n.id, pa.nom, pa.prenom,
              string_agg(DISTINCT e.prenom || ' ' || e.nom, ', ') AS enfants,
              n.statut, n.erreur, n.clique_at, n.relances_manuelles
       FROM notifications_envoyees n
       LEFT JOIN professeur_accounts pa ON pa.user_id = n.user_id
       LEFT JOIN parent_eleves pe ON pe.parent_account_id = pa.id AND pe.actif = true
       LEFT JOIN eleves e ON e.id = pe.eleve_id
       WHERE n.campagne_id = $1
       GROUP BY n.id, pa.nom, pa.prenom
       ORDER BY (n.statut = 'envoye'), pa.nom NULLS LAST, pa.prenom`,
      [id]
    );

    return NextResponse.json({ success: true, campagne, destinataires });
  } catch (error) {
    logger.error('❌ [Campagne détail] Erreur:', error);
    return NextResponse.json({ error: 'Erreur' }, { status: 500 });
  }
}
