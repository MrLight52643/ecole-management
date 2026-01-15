import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/utils/role-utils';
import { syncRoleEntities } from '@/lib/helpers/role-sync';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    logger.log('🔧 [UPDATE-ROLES] START');
    const body = await request.json();
    logger.log('🔧 [UPDATE-ROLES] Body received:', JSON.stringify(body));

    const { accountId, roles } = body;

    if (!accountId || !Array.isArray(roles)) {
      logger.error('❌ [UPDATE-ROLES] Validation failed:', { accountId, roles, isArray: Array.isArray(roles) });
      return NextResponse.json(
        { success: false, error: 'accountId et roles (array) requis' },
        { status: 400 }
      );
    }

    // Valider que tous les rôles sont valides
    const validRoles = ['admin', 'professeur', 'parent'];
    const invalidRoles = roles.filter((r: string) => !validRoles.includes(r));
    if (invalidRoles.length > 0) {
      logger.error('❌ [UPDATE-ROLES] Invalid roles:', invalidRoles);
      return NextResponse.json(
        { success: false, error: `Rôles invalides: ${invalidRoles.join(', ')}. Rôles autorisés: ${validRoles.join(', ')}` },
        { status: 400 }
      );
    }

    // PROTECTION CRITIQUE : ne jamais permettre un tableau vide (sauf suppression volontaire)
    if (roles.length === 0) {
      logger.error('⚠️ [UPDATE-ROLES] Tentative de suppression complète du compte détectée');
      return NextResponse.json(
        { success: false, error: 'Impossible de supprimer tous les rôles. Utilisez la fonction de suppression de compte.' },
        { status: 400 }
      );
    }

    logger.log('✅ [UPDATE-ROLES] Validation passed - accountId:', accountId, 'roles:', roles);

    // Vérifier que l'utilisateur actuel est admin
    const supabase = await createClient();
    const { data: currentUser } = await supabase.auth.getUser();

    if (!currentUser.user) {
      logger.error('❌ [UPDATE-ROLES] No user authenticated');
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    logger.log('🔧 [UPDATE-ROLES] Current user ID:', currentUser.user.id);

    const { data: accountData, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .maybeSingle();

    logger.log('🔧 [UPDATE-ROLES] Account data:', accountData);
    logger.log('🔧 [UPDATE-ROLES] Account error:', accountError);

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null;

    const isAdmin =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    logger.log('🔧 [UPDATE-ROLES] isAdmin check:', {
      role: account?.role,
      roles: account?.roles,
      active_role: account?.active_role,
      isAdmin
    });

    if (!isAdmin) {
      logger.error('❌ [UPDATE-ROLES] User is not admin');
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux administrateurs' },
        { status: 403 }
      );
    }

    logger.log('✅ [UPDATE-ROLES] User is admin');

    // Récupérer le compte cible pour vérifier l'active_role actuel, l'organisation ET les rôles actuels
    const { data: targetAccount, error: targetError } = await supabase
      .from('professeur_accounts')
      .select('active_role, organisation_id, user_id, roles')
      .eq('id', accountId)
      .maybeSingle();

    logger.log('🔧 [UPDATE-ROLES] Target account:', targetAccount, 'error:', targetError);

    const targetAccountData = targetAccount as { active_role?: string | null; organisation_id?: string | null; user_id?: string | null; roles?: string[] | null } | null;

    // Sauvegarder les anciens rôles AVANT mise à jour
    const oldRoles = (targetAccountData?.roles || []) as UserRole[];
    logger.log('🔧 [UPDATE-ROLES] Old roles before update:', oldRoles);

    // Déterminer le active_role:
    // - Si l'active_role actuel est dans les nouveaux rôles, le garder
    // - Sinon, utiliser le premier rôle de la liste
    let newActiveRole: UserRole = roles[0];
    if (targetAccountData?.active_role && roles.includes(targetAccountData.active_role)) {
      newActiveRole = targetAccountData.active_role as UserRole;
    }

    // Mettre à jour le compte
    logger.log('🔧 [UPDATE-ROLES] Updating account with:', { roles, role: roles[0], active_role: newActiveRole });
    const { data, error } = await (supabase
      .from('professeur_accounts') as any)
      .update({
        roles,
        role: roles[0], // Pour compatibilité avec l'ancien système
        active_role: newActiveRole,
        updated_at: new Date().toISOString(),
      })
      .eq('id', accountId)
      .select()
      .maybeSingle();

    if (error) {
      logger.error('❌ [UPDATE-ROLES] Database error:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    // Synchroniser les entités liées (professeurs, parent_eleves)
    logger.log('🔧 [UPDATE-ROLES] Syncing role entities with old roles:', oldRoles, 'new roles:', roles);
    const syncResult = await syncRoleEntities(accountId, roles, targetAccountData?.organisation_id || account!.organisation_id!, oldRoles);

    if (!syncResult.success) {
      logger.error('⚠️ [UPDATE-ROLES] Sync warning:', syncResult.error);
      // Ne pas bloquer - continuer même si la sync échoue
    } else {
      logger.log('✅ [UPDATE-ROLES] Entities synced successfully', syncResult.actions);
    }

    logger.log('✅ [UPDATE-ROLES] SUCCESS');
    return NextResponse.json({
      success: true,
      data,
      syncActions: syncResult.actions
    });
  } catch (error: any) {
    logger.error('[update-roles] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
