import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { queryOne } from '@/lib/db'
import { logger } from '@/lib/utils/logger'

export async function POST(request: Request) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'userId requis' },
        { status: 400 }
      )
    }

    // Verifier que l'utilisateur actuel est admin via NextAuth
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: 'Non authentifie' },
        { status: 401 }
      )
    }

    const account = await queryOne<{
      role: string
      roles: string[] | null
      active_role: string | null
    }>(
      'SELECT role, roles, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      return NextResponse.json(
        { success: false, error: 'Acces reserve aux admin' },
        { status: 403 }
      )
    }

    // Recuperer l'email depuis la table users
    const user = await queryOne<{ email: string }>(
      'SELECT email FROM users WHERE id = $1',
      [userId]
    )

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Utilisateur non trouve' },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, email: user.email })
  } catch (error: any) {
    logger.error('[get-auth-email] Erreur:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    )
  }
}
