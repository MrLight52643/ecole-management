import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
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

    const debugInfo: any = {
      timestamp: new Date().toISOString(),
    };

    // Debug pour un élève spécifique
    if (eleveId) {
      debugInfo.eleveId = eleveId;

      // 1. Info élève
      const eleve = await queryOne<{
        id: string;
        nom: string;
        prenom: string;
        classe_id: string | null;
        organisation_id: string | null;
        actif: boolean;
      }>(
        'SELECT id, nom, prenom, classe_id, organisation_id, actif FROM eleves WHERE id = $1',
        [eleveId]
      );

      debugInfo.eleve = eleve || { error: 'Non trouvé' };

      // 2. Liaisons parent-élève
      const liaisons = await query<{
        id: string;
        parent_account_id: string;
        actif: boolean;
      }>(
        'SELECT id, parent_account_id, actif FROM parent_eleves WHERE eleve_id = $1',
        [eleveId]
      );

      // Récupérer les infos des comptes parents
      const parentAccountIds = liaisons.map(l => l.parent_account_id);
      let parents: any[] = [];
      if (parentAccountIds.length > 0) {
        parents = await query<{
          id: string;
          user_id: string;
          roles: string[] | null;
          actif: boolean;
          organisation_id: string | null;
        }>(
          'SELECT id, user_id, roles, actif, organisation_id FROM professeur_accounts WHERE id = ANY($1)',
          [parentAccountIds]
        );
      }

      debugInfo.liaisons = liaisons.map(l => ({
        ...l,
        parent: parents.find(p => p.id === l.parent_account_id) || null,
      }));
      debugInfo.liaisonsCount = liaisons?.length || 0;

      // 3. Comptes parents (user_ids)
      const parentUserIds = parents.map(p => p.user_id).filter(Boolean);
      debugInfo.parentUserIds = parentUserIds;

      // 4. Subscriptions des parents
      if (parentUserIds.length > 0) {
        const subscriptions = await query<{
          id: string;
          user_id: string;
          actif: boolean;
          device_info: any;
          created_at: string;
        }>(
          'SELECT id, user_id, actif, device_info, created_at FROM notification_subscriptions WHERE user_id = ANY($1)',
          [parentUserIds]
        );

        debugInfo.subscriptions = subscriptions;
        debugInfo.subscriptionsCount = subscriptions?.length || 0;
        debugInfo.activeSubscriptions = subscriptions?.filter((s) => s.actif).length || 0;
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
        const activeLiaisons = liaisons?.filter((l) => l.actif) || [];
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
      const organisation = await queryOne<{ id: string; nom: string }>(
        'SELECT id, nom FROM organisations WHERE id = $1',
        [organisationId]
      );

      debugInfo.organisation = organisation || 'Non trouvée';

      // 2. Comptes admin de cette organisation
      const adminAccounts = await query<{
        id: string;
        user_id: string;
        roles: string[] | null;
        actif: boolean;
      }>(
        `SELECT id, user_id, roles, actif FROM professeur_accounts
         WHERE organisation_id = $1 AND roles @> $2 AND actif = true`,
        [organisationId, ['admin']]
      );

      debugInfo.adminAccounts = adminAccounts || [];
      debugInfo.adminCount = adminAccounts?.length || 0;

      // 3. Subscriptions des admins
      const adminUserIds = adminAccounts?.map((a) => a.user_id).filter(Boolean) || [];
      debugInfo.adminUserIds = adminUserIds;

      if (adminUserIds.length > 0) {
        const subscriptions = await query<{
          id: string;
          user_id: string;
          actif: boolean;
          device_info: any;
        }>(
          'SELECT id, user_id, actif, device_info FROM notification_subscriptions WHERE user_id = ANY($1) AND actif = true',
          [adminUserIds]
        );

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
      const eleves = await query<{
        id: string;
        nom: string;
        prenom: string;
        organisation_id: string | null;
      }>(
        'SELECT id, nom, prenom, organisation_id FROM eleves WHERE actif = true LIMIT 20'
      );

      const organisations = await query<{ id: string; nom: string }>(
        'SELECT id, nom FROM organisations LIMIT 10'
      );

      debugInfo.help = 'Utilisez ?eleveId=xxx ou ?organisationId=xxx';
      debugInfo.sampleEleves = eleves?.map((e) => ({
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
