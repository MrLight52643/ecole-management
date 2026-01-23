import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { logger } from '@/lib/utils/logger'

export async function POST(request: NextRequest) {
  try {
    // Verifier que l'utilisateur est admin via NextAuth
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ success: false, error: 'Non authentifie' }, { status: 401 })
    }

    const supabase = createAdminClient()

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', session.user.id)
      .maybeSingle()

    const currentAccount = accountData as { role: string } | null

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

    // 1. Recuperer les infos du compte (professeur_id et account_id)
    const { data: accountToDelete } = await supabase
      .from('professeur_accounts')
      .select('id, professeur_id')
      .eq('user_id', userId)
      .maybeSingle()

    // 2. Supprimer les affectations professeur-classe (si professeur_id existe)
    if (accountToDelete?.professeur_id) {
      const { error: affectationsError } = await supabase
        .from('affectations_profs_classes')
        .delete()
        .eq('professeur_id', accountToDelete.professeur_id)

      if (affectationsError) {
        logger.warn('[delete-user] Erreur suppression affectations:', affectationsError)
      }

      // 3. Supprimer le profil professeur
      const { error: professeurError } = await supabase
        .from('professeurs')
        .delete()
        .eq('id', accountToDelete.professeur_id)

      if (professeurError) {
        logger.warn('[delete-user] Erreur suppression professeur:', professeurError)
      }
    }

    // 4. Supprimer les liens parent-eleve (si account_id existe)
    if (accountToDelete?.id) {
      const { error: parentElevesError } = await supabase
        .from('parent_eleves')
        .delete()
        .eq('parent_account_id', accountToDelete.id)

      if (parentElevesError) {
        logger.warn('[delete-user] Erreur suppression liens parent-eleve:', parentElevesError)
      }
    }

    // 5. Supprimer le compte professeur_accounts
    const { error: professeurAccountError } = await supabase
      .from('professeur_accounts')
      .delete()
      .eq('user_id', userId)

    if (professeurAccountError) {
      logger.error('[delete-user] Erreur suppression professeur_account:', professeurAccountError)
      return NextResponse.json({ success: false, error: professeurAccountError.message }, { status: 400 })
    }

    // 6. Supprimer l'utilisateur de la table users (NextAuth)
    const { error: userError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)

    if (userError) {
      logger.error('[delete-user] Erreur suppression user:', userError)
      return NextResponse.json({ success: false, error: userError.message }, { status: 400 })
    }

    logger.log('[delete-user] Suppression complete reussie pour user_id:', userId)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    logger.error('[delete-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
