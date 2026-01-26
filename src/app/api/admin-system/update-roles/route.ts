import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { queryOne, execute } from '@/lib/db';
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

    // Vérifier que l'utilisateur actuel est admin via NextAuth
    const session = await auth();
    if (!session?.user) {
      logger.error('❌ [UPDATE-ROLES] No user authenticated');
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    logger.log('🔧 [UPDATE-ROLES] Current user ID:', session.user.id);

    const account = await queryOne<{
      role: string;
      roles: string[] | null;
      active_role: string | null;
      organisation_id: string | null;
    }>(
      'SELECT role, roles, active_role, organisation_id FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    );

    logger.log('🔧 [UPDATE-ROLES] Account data:', account);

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
    const targetAccount = await queryOne<{
      active_role: string | null;
      organisation_id: string | null;
      user_id: string | null;
      roles: string[] | null;
    }>(
      'SELECT active_role, organisation_id, user_id, roles FROM professeur_accounts WHERE id = $1',
      [accountId]
    );

    logger.log('🔧 [UPDATE-ROLES] Target account:', targetAccount);

    // Sauvegarder les anciens rôles AVANT mise à jour
    const oldRoles = (targetAccount?.roles || []) as UserRole[];
    logger.log('🔧 [UPDATE-ROLES] Old roles before update:', oldRoles);

    // Déterminer le active_role:
    // - Si l'active_role actuel est dans les nouveaux rôles, le garder
    // - Sinon, utiliser le premier rôle de la liste
    let newActiveRole: UserRole = roles[0];
    if (targetAccount?.active_role && roles.includes(targetAccount.active_role)) {
      newActiveRole = targetAccount.active_role as UserRole;
    }

    // Mettre à jour le compte
    logger.log('🔧 [UPDATE-ROLES] Updating account with:', { roles, role: roles[0], active_role: newActiveRole });
    const data = await queryOne<{ id: string; roles: string[]; role: string; active_role: string }>(
      `UPDATE professeur_accounts
       SET roles = $1, role = $2, active_role = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id, roles, role, active_role`,
      [roles, roles[0], newActiveRole, accountId]
    );

    // Synchroniser les entités liées (professeurs, parent_eleves)
    logger.log('🔧 [UPDATE-ROLES] Syncing role entities with old roles:', oldRoles, 'new roles:', roles);
    const syncResult = await syncRoleEntities(accountId, roles, targetAccount?.organisation_id || account!.organisation_id!, oldRoles);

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
