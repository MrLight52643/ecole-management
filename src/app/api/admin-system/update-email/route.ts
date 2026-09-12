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

    const emailNormalise = newEmail.toLowerCase().trim()

    // Refuser si l'email est deja pris par un autre compte
    const emailPris = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2',
      [emailNormalise, userId]
    )

    if (emailPris) {
      return NextResponse.json(
        { success: false, error: 'Cet email est deja utilise par un autre compte' },
        { status: 409 }
      )
    }

    const ancienEmail = await queryOne<{ email: string }>(
      'SELECT email FROM users WHERE id = $1',
      [userId]
    )

    // Mettre a jour l'email dans la table users
    await execute(
      'UPDATE users SET email = $1 WHERE id = $2',
      [emailNormalise, userId]
    )

    // Mettre a jour l'email dans professeurs si existe
    const accountToUpdate = await queryOne<{ id: string; professeur_id: string | null }>(
      'SELECT id, professeur_id FROM professeur_accounts WHERE user_id = $1',
      [userId]
    )

    if (accountToUpdate?.professeur_id) {
      await execute(
        'UPDATE professeurs SET email = $1 WHERE id = $2',
        [emailNormalise, accountToUpdate.professeur_id]
      )
    }

    // Synchroniser email_tuteur des enfants lies (sinon la desynchro casse les liens parent-eleve)
    if (accountToUpdate?.id && ancienEmail?.email) {
      await execute(
        `UPDATE eleves SET email_tuteur = $1
         WHERE id IN (
           SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $2 AND actif = true
         )
         AND LOWER(COALESCE(email_tuteur, '')) = LOWER($3)`,
        [emailNormalise, accountToUpdate.id, ancienEmail.email]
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
