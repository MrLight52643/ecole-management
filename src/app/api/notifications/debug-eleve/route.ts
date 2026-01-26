import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

/**
 * Debug : vérifier pourquoi un élève ne reçoit pas de notifications
 * GET /api/notifications/debug-eleve?eleve_id=xxx
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eleveId = searchParams.get('eleve_id');

    if (!eleveId) {
      return NextResponse.json({ error: 'eleve_id requis' }, { status: 400 });
    }

    // 1. Vérifier que l'élève existe
    const eleve = await queryOne<{
      id: string;
      nom: string;
      prenom: string;
      classe_id: string | null;
    }>(
      'SELECT id, nom, prenom, classe_id FROM eleves WHERE id = $1',
      [eleveId]
    );

    if (!eleve) {
      return NextResponse.json({
        success: false,
        message: 'Élève non trouvé',
        eleve_id: eleveId,
      });
    }

    // 2. Vérifier les liaisons parent-élève
    const liaisons = await query<{
      parent_account_id: string;
      actif: boolean;
    }>(
      'SELECT parent_account_id, actif FROM parent_eleves WHERE eleve_id = $1',
      [eleveId]
    );

    const liaisonsActives = liaisons?.filter((l) => l.actif) || [];
    const parentAccountIds = liaisonsActives.map((l) => l.parent_account_id);

    // 3. Récupérer les comptes auth des parents
    let accounts: { id: string; user_id: string; roles: string[] | null; actif: boolean }[] = [];
    if (parentAccountIds.length > 0) {
      accounts = await query<{
        id: string;
        user_id: string;
        roles: string[] | null;
        actif: boolean;
      }>(
        'SELECT id, user_id, roles, actif FROM professeur_accounts WHERE id = ANY($1)',
        [parentAccountIds]
      );
    }

    const userIds = accounts?.map((a) => a.user_id) || [];

    // 4. Récupérer les subscriptions
    let subscriptions: { id: string; user_id: string; actif: boolean; device_info: any; created_at: string }[] = [];
    if (userIds.length > 0) {
      subscriptions = await query<{
        id: string;
        user_id: string;
        actif: boolean;
        device_info: any;
        created_at: string;
      }>(
        'SELECT id, user_id, actif, device_info, created_at FROM notification_subscriptions WHERE user_id = ANY($1)',
        [userIds]
      );
    }

    const subsActives = subscriptions?.filter((s) => s.actif) || [];

    // 5. Résumé
    return NextResponse.json({
      success: true,
      eleve: {
        id: eleve.id,
        nom: `${eleve.prenom} ${eleve.nom}`,
        classe_id: eleve.classe_id,
      },
      diagnostique: {
        liaisons_total: liaisons?.length || 0,
        liaisons_actives: liaisonsActives.length,
        parent_account_ids: parentAccountIds,
        comptes_auth: accounts?.length || 0,
        user_ids: userIds,
        subscriptions_total: subscriptions?.length || 0,
        subscriptions_actives: subsActives.length,
      },
      details: {
        liaisons: liaisons || [],
        accounts: accounts || [],
        subscriptions: subscriptions?.map((s) => ({
          id: s.id,
          user_id: s.user_id,
          actif: s.actif,
          device: (s.device_info as { userAgent?: string } | null)?.userAgent?.substring(0, 50) || 'Inconnu',
          created_at: s.created_at,
        })) || [],
      },
      conclusion:
        subsActives.length > 0
          ? `✅ ${subsActives.length} parent(s) devrai(en)t recevoir les notifications`
          : liaisonsActives.length === 0
          ? '❌ Aucun parent lié à cet élève'
          : accounts?.length === 0
          ? '❌ Aucun compte auth trouvé pour les parents'
          : '❌ Aucune subscription active. Les parents doivent cliquer sur Bell dans la navbar.',
    });
  } catch (error) {
    logger.error('❌ [Debug Eleve] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
