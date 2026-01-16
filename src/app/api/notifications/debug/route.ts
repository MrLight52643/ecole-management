import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation } from '@/lib/notifications/getSubscriptions';
import { logger } from '@/lib/utils/logger';

/**
 * Route de debug pour tester les notifications
 * GET /api/notifications/debug?eleveId=xxx
 * GET /api/notifications/debug?organisationId=xxx
 *
 * Retourne les informations de debug sur les subscriptions
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eleveId = searchParams.get('eleveId');
    const organisationId = searchParams.get('organisationId');

    const supabase = createAdminClient();
    const debugInfo: any = {
      timestamp: new Date().toISOString(),
    };

    // Debug pour un élève spécifique
    if (eleveId) {
      debugInfo.eleveId = eleveId;

      // 1. Info élève
      const { data: eleve, error: eleveError } = await supabase
        .from('eleves')
        .select('id, nom, prenom, classe_id, organisation_id, actif')
        .eq('id', eleveId)
        .maybeSingle();

      debugInfo.eleve = eleve || { error: eleveError?.message || 'Non trouvé' };

      // 2. Liaisons parent-élève
      const { data: liaisons, error: liaisonsError } = await supabase
        .from('parent_eleves')
        .select(`
          id,
          parent_account_id,
          actif,
          parent:professeur_accounts!parent_account_id (
            id,
            user_id,
            roles,
            actif,
            organisation_id
          )
        `)
        .eq('eleve_id', eleveId);

      debugInfo.liaisons = liaisons || { error: liaisonsError?.message };
      debugInfo.liaisonsCount = liaisons?.length || 0;

      // 3. Comptes parents (user_ids)
      const parentUserIds = liaisons
        ?.map((l: any) => l.parent?.user_id)
        .filter(Boolean) || [];

      debugInfo.parentUserIds = parentUserIds;

      // 4. Subscriptions des parents
      if (parentUserIds.length > 0) {
        const { data: subscriptions, error: subsError } = await supabase
          .from('notification_subscriptions')
          .select('id, user_id, actif, device_info, created_at')
          .in('user_id', parentUserIds);

        debugInfo.subscriptions = subscriptions || { error: subsError?.message };
        debugInfo.subscriptionsCount = subscriptions?.length || 0;
        debugInfo.activeSubscriptions = subscriptions?.filter((s: any) => s.actif).length || 0;
      } else {
        debugInfo.subscriptions = [];
        debugInfo.subscriptionsCount = 0;
        debugInfo.activeSubscriptions = 0;
      }

      // 5. Test via la fonction getParentSubscriptionsForEleve
      const testSubscriptions = await getParentSubscriptionsForEleve(eleveId);
      debugInfo.testFunctionResult = {
        count: testSubscriptions.length,
        endpoints: testSubscriptions.map((s) => ({
          endpoint: s.endpoint.substring(0, 50) + '...',
          actif: s.actif,
        })),
      };

      // 6. Diagnostic
      debugInfo.diagnostic = [];

      if (!eleve) {
        debugInfo.diagnostic.push('❌ Élève non trouvé');
      } else if (!eleve.actif) {
        debugInfo.diagnostic.push('⚠️ Élève inactif');
      }

      if (debugInfo.liaisonsCount === 0) {
        debugInfo.diagnostic.push('❌ Aucune liaison parent-élève trouvée');
      } else {
        const activeLiaisons = liaisons?.filter((l: any) => l.actif) || [];
        if (activeLiaisons.length === 0) {
          debugInfo.diagnostic.push('⚠️ Toutes les liaisons sont inactives');
        }
      }

      if (parentUserIds.length === 0) {
        debugInfo.diagnostic.push('❌ Aucun user_id de parent trouvé');
      }

      if (debugInfo.activeSubscriptions === 0) {
        debugInfo.diagnostic.push('❌ Aucune subscription active');
      }

      if (debugInfo.diagnostic.length === 0) {
        debugInfo.diagnostic.push('✅ Tout semble configuré correctement');
      }
    }

    // Debug pour une organisation
    if (organisationId) {
      debugInfo.organisationId = organisationId;

      // 1. Info organisation
      const { data: organisation } = await supabase
        .from('organisations')
        .select('id, nom')
        .eq('id', organisationId)
        .maybeSingle();

      debugInfo.organisation = organisation || 'Non trouvée';

      // 2. Comptes admin de cette organisation
      const { data: adminAccounts } = await supabase
        .from('professeur_accounts')
        .select('id, user_id, roles, actif')
        .eq('organisation_id', organisationId)
        .contains('roles', ['admin'])
        .eq('actif', true);

      debugInfo.adminAccounts = adminAccounts || [];
      debugInfo.adminCount = adminAccounts?.length || 0;

      // 3. Subscriptions des admins
      const adminUserIds = adminAccounts?.map((a: any) => a.user_id).filter(Boolean) || [];
      debugInfo.adminUserIds = adminUserIds;

      if (adminUserIds.length > 0) {
        const { data: subscriptions } = await supabase
          .from('notification_subscriptions')
          .select('id, user_id, actif, device_info')
          .in('user_id', adminUserIds)
          .eq('actif', true);

        debugInfo.adminSubscriptions = subscriptions || [];
        debugInfo.adminSubscriptionsCount = subscriptions?.length || 0;
      }

      // 4. Test via la fonction
      const testAdminSubs = await getAdminSubscriptionsForOrganisation(organisationId);
      debugInfo.testAdminFunctionResult = {
        count: testAdminSubs.length,
      };
    }

    // Si aucun paramètre, lister les élèves et organisations disponibles
    if (!eleveId && !organisationId) {
      const { data: eleves } = await supabase
        .from('eleves')
        .select('id, nom, prenom, organisation_id')
        .eq('actif', true)
        .limit(20);

      const { data: organisations } = await supabase
        .from('organisations')
        .select('id, nom')
        .limit(10);

      debugInfo.help = 'Utilisez ?eleveId=xxx ou ?organisationId=xxx';
      debugInfo.sampleEleves = eleves?.map((e: any) => ({
        id: e.id,
        nom: `${e.prenom} ${e.nom}`,
        orgId: e.organisation_id,
      }));
      debugInfo.organisations = organisations;
    }

    logger.log('🔍 [Debug Notif]', JSON.stringify(debugInfo, null, 2));

    return NextResponse.json(debugInfo);
  } catch (error) {
    logger.error('❌ [Debug Notif] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      },
      { status: 500 }
    );
  }
}
