import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient } from '@supabase/supabase-js';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'userId requis' },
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

    // Utiliser service_role pour accéder aux données auth
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return NextResponse.json(
        { success: false, error: 'SERVICE_ROLE_KEY manquante' },
        { status: 500 }
      );
    }

    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Récupérer l'utilisateur depuis auth.users
    const { data, error } = await adminClient.auth.admin.getUserById(userId);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, email: data.user.email });
  } catch (error: any) {
    logger.error('[get-auth-email] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
