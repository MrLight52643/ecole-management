import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { queryOne, execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, nom, prenom } = body;

    if (!userId || !nom) {
      return NextResponse.json(
        { success: false, error: 'userId et nom requis' },
        { status: 400 }
      );
    }

    // Vérifier que l'utilisateur actuel est admin via NextAuth
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    const account = await queryOne<{
      role: string;
      roles: string[] | null;
      active_role: string | null;
    }>(
      'SELECT role, roles, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    );

    const isAdmin =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux administrateurs' },
        { status: 403 }
      );
    }

    // Mettre à jour les métadonnées dans professeur_accounts
    // Note: user_metadata n'existe plus car nous n'utilisons plus Supabase Auth
    // On peut stocker nom/prenom dans professeurs si le compte a un professeur_id
    const targetAccount = await queryOne<{ professeur_id: string | null }>(
      'SELECT professeur_id FROM professeur_accounts WHERE user_id = $1',
      [userId]
    );

    if (targetAccount?.professeur_id) {
      await execute(
        'UPDATE professeurs SET nom = $1, prenom = $2, updated_at = NOW() WHERE id = $3',
        [nom, prenom || '', targetAccount.professeur_id]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('[update-metadata] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
