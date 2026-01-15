import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const { accountId, actif } = await request.json();

    if (!accountId || typeof actif !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'accountId et actif requis' },
        { status: 400 }
      );
    }

    // Vérifier que l'utilisateur actuel est admin
    const supabase = await createClient();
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

    // Mettre à jour le statut
    const { data, error } = await (supabase
      .from('professeur_accounts') as any)
      .update({
        actif,
        updated_at: new Date().toISOString(),
      })
      .eq('id', accountId)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    logger.error('[toggle-status] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
