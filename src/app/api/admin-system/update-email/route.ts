import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const { userId, email } = await request.json();

    if (!userId || !email) {
      return NextResponse.json(
        { success: false, error: 'userId et email requis' },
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
      .single();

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

    // Utiliser service_role pour modifier l'email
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

    // Mettre à jour l'email dans auth.users
    const { data, error } = await adminClient.auth.admin.updateUserById(userId, {
      email,
    });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    // Mettre à jour l'email dans la table professeurs si existe
    const { data: profAccount } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', userId)
      .single();

    const profData = profAccount as { professeur_id: string | null } | null;

    if (profData?.professeur_id) {
      await (supabase
        .from('professeurs') as any)
        .update({ email, updated_at: new Date().toISOString() })
        .eq('id', profData.professeur_id);
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('[update-email] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
