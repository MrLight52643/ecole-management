import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { queryOne, execute, transaction } from '@/lib/db'
import { logger } from '@/lib/utils/logger'

export async function POST(request: NextRequest) {
  try {
    // Verifier que l'utilisateur est admin via NextAuth
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ success: false, error: 'Non authentifie' }, { status: 401 })
    }

    const currentAccount = await queryOne<{ role: string }>(
      'SELECT role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    if (currentAccount?.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Acces reserve aux admin' },
        { status: 403 }
      )
    }

    // Recuperer les donnees du body
    const body = await request.json()
    const { userId } = body

    // Empecher la suppression de son propre compte
    if (userId === session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Impossible de supprimer votre propre compte' },
        { status: 400 }
      )
    }

    // ========================================
    // SUPPRESSION COMPLETE DU COMPTE
    // ========================================

    logger.log('[delete-user] Debut suppression complete pour user_id:', userId)

    // Utiliser une transaction pour tout supprimer
    await transaction(async (client) => {
      // 1. Recuperer les infos du compte (professeur_id et account_id)
      const accountResult = await client.query(
        'SELECT id, professeur_id FROM professeur_accounts WHERE user_id = $1',
        [userId]
      )
      const accountToDelete = accountResult.rows[0]

      // 2. Supprimer les affectations professeur-classe (si professeur_id existe)
      if (accountToDelete?.professeur_id) {
        await client.query(
          'DELETE FROM affectations_profs_classes WHERE professeur_id = $1',
          [accountToDelete.professeur_id]
        )

        // 3. Supprimer le profil professeur
        await client.query(
          'DELETE FROM professeurs WHERE id = $1',
          [accountToDelete.professeur_id]
        )
      }

      // 4. Supprimer les liens parent-eleve (si account_id existe)
      if (accountToDelete?.id) {
        await client.query(
          'DELETE FROM parent_eleves WHERE parent_account_id = $1',
          [accountToDelete.id]
        )
      }

      // 5. Supprimer le compte professeur_accounts
      await client.query(
        'DELETE FROM professeur_accounts WHERE user_id = $1',
        [userId]
      )

      // 6. Supprimer l'utilisateur de la table users (NextAuth)
      await client.query(
        'DELETE FROM users WHERE id = $1',
        [userId]
      )
    })

    logger.log('[delete-user] Suppression complete reussie pour user_id:', userId)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    logger.error('[delete-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
