import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { updateAccountEmail } from '@/lib/helpers/account-management';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const { userId, oldEmail, newEmail } = await request.json();

    if (!userId || !newEmail) {
      return NextResponse.json(
        { success: false, error: 'userId et newEmail requis' },
        { status: 400 }
      );
    }

    // Vérifier que l'utilisateur actuel est admin
    const supabase = await createServerClient();
    const { data: currentUser } = await supabase.auth.getUser();

    if (!currentUser.user) {
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role')
      .eq('user_id', currentUser.user.id)
      .maybeSingle();

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null;

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    if (!isAdminSystem) {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      );
    }

    // Récupérer l'ancien email si pas fourni
    let emailToUpdate = oldEmail;
    if (!emailToUpdate) {
      const { data: userRoles } = await (supabase as any)
        .from('user_roles')
        .select('email')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      emailToUpdate = (userRoles as any)?.email;
    }

    if (!emailToUpdate) {
      return NextResponse.json(
        { success: false, error: 'Impossible de trouver l\'ancien email' },
        { status: 400 }
      );
    }

    // Utiliser la fonction centralisée pour mettre à jour l'email partout
    const result = await updateAccountEmail(userId, emailToUpdate, newEmail);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('[update-email] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
