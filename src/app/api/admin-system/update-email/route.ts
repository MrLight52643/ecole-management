import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { queryOne, execute } from '@/lib/db'
import { logger } from '@/lib/utils/logger'

export async function POST(request: Request) {
  try {
    const { userId, newEmail } = await request.json()

    if (!userId || !newEmail) {
      return NextResponse.json(
        { success: false, error: 'userId et newEmail requis' },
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

    // Mettre a jour l'email dans la table users
    await execute(
      'UPDATE users SET email = $1 WHERE id = $2',
      [newEmail.toLowerCase(), userId]
    )

    // Mettre a jour l'email dans professeurs si existe
    const accountToUpdate = await queryOne<{ professeur_id: string | null }>(
      'SELECT professeur_id FROM professeur_accounts WHERE user_id = $1',
      [userId]
    )

    if (accountToUpdate?.professeur_id) {
      await execute(
        'UPDATE professeurs SET email = $1 WHERE id = $2',
        [newEmail.toLowerCase(), accountToUpdate.professeur_id]
      )
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    logger.error('[update-email] Erreur:', error)
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    )
  }
}
