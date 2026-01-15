import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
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

    const supabase = await createClient();

    // 1. Vérifier que l'élève existe
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('id, nom, prenom, classe_id')
      .eq('id', eleveId)
      .maybeSingle();

    if (eleveError || !eleve) {
      return NextResponse.json({
        success: false,
        message: 'Élève non trouvé',
        eleve_id: eleveId,
      });
    }

    // 2. Vérifier les liaisons parent-élève
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('parent_account_id, actif')
      .eq('eleve_id', eleveId);

    if (liaisonsError) {
      logger.error('Erreur liaisons:', liaisonsError);
    }

    const liaisonsActives = liaisons?.filter((l: any) => l.actif) || [];
    const parentAccountIds = liaisonsActives.map((l: any) => l.parent_account_id);

    // 3. Récupérer les comptes auth des parents
    const { data: accounts, error: accountsError } = await supabase
      .from('professeur_accounts')
      .select('id, user_id, roles, actif')
      .in('id', parentAccountIds);

    if (accountsError) {
      logger.error('Erreur accounts:', accountsError);
    }

    const userIds = accounts?.map((a: any) => a.user_id) || [];

    // 4. Récupérer les subscriptions
    const { data: subscriptions, error: subsError } = await supabase
      .from('notification_subscriptions')
      .select('id, user_id, actif, device_info, created_at')
      .in('user_id', userIds);

    if (subsError) {
      logger.error('Erreur subscriptions:', subsError);
    }

    const subsActives = subscriptions?.filter((s: any) => s.actif) || [];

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
        subscriptions: subscriptions?.map((s: any) => ({
          id: s.id,
          user_id: s.user_id,
          actif: s.actif,
          device: s.device_info?.userAgent?.substring(0, 50) || 'Inconnu',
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
