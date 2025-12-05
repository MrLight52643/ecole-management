import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/utils/role-utils';

export async function POST(request: Request) {
  try {
    console.log('🔧 [UPDATE-ROLES] START');
    const body = await request.json();
    console.log('🔧 [UPDATE-ROLES] Body received:', JSON.stringify(body));

    const { accountId, roles } = body;

    if (!accountId || !Array.isArray(roles) || roles.length === 0) {
      console.error('❌ [UPDATE-ROLES] Validation failed:', { accountId, roles, isArray: Array.isArray(roles) });
      return NextResponse.json(
        { success: false, error: 'accountId et roles (array non-vide) requis' },
        { status: 400 }
      );
    }

    console.log('✅ [UPDATE-ROLES] Validation passed - accountId:', accountId, 'roles:', roles);

    // Vérifier que l'utilisateur actuel est admin
    const supabase = await createClient();
    const { data: currentUser } = await supabase.auth.getUser();

    if (!currentUser.user) {
      console.error('❌ [UPDATE-ROLES] No user authenticated');
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    console.log('🔧 [UPDATE-ROLES] Current user ID:', currentUser.user.id);

    const { data: accountData, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .single();

    console.log('🔧 [UPDATE-ROLES] Account data:', accountData);
    console.log('🔧 [UPDATE-ROLES] Account error:', accountError);

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null;

    const isAdmin =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    console.log('🔧 [UPDATE-ROLES] isAdmin check:', {
      role: account?.role,
      roles: account?.roles,
      active_role: account?.active_role,
      isAdmin
    });

    if (!isAdmin) {
      console.error('❌ [UPDATE-ROLES] User is not admin');
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux administrateurs' },
        { status: 403 }
      );
    }

    console.log('✅ [UPDATE-ROLES] User is admin');

    // Récupérer le compte cible pour vérifier l'active_role actuel
    const { data: targetAccount } = await supabase
      .from('professeur_accounts')
      .select('active_role')
      .eq('id', accountId)
      .single();

    const targetAccountData = targetAccount as { active_role?: string | null } | null;

    // Déterminer le active_role:
    // - Si l'active_role actuel est dans les nouveaux rôles, le garder
    // - Sinon, utiliser le premier rôle de la liste
    let newActiveRole: UserRole = roles[0];
    if (targetAccountData?.active_role && roles.includes(targetAccountData.active_role)) {
      newActiveRole = targetAccountData.active_role as UserRole;
    }

    // Mettre à jour le compte
    console.log('🔧 [UPDATE-ROLES] Updating account with:', { roles, role: roles[0], active_role: newActiveRole });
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
      .single();

    if (error) {
      console.error('❌ [UPDATE-ROLES] Database error:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    console.log('✅ [UPDATE-ROLES] SUCCESS');
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('[update-roles] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
