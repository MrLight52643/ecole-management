import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { logger } from '@/lib/utils/logger'

export async function POST(request: Request) {
  try {
    const { userId, oldEmail, newEmail } = await request.json()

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

    const supabase = createAdminClient()

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role')
      .eq('user_id', session.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null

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
    const { error: userError } = await supabase
      .from('users')
      .update({ email: newEmail.toLowerCase() })
      .eq('id', userId)

    if (userError) {
      logger.error('[update-email] Erreur update users:', userError)
      return NextResponse.json(
        { success: false, error: userError.message },
        { status: 400 }
      )
    }

    // Mettre a jour l'email dans professeurs si existe
    const { data: accountToUpdate } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', userId)
      .maybeSingle()

    if (accountToUpdate?.professeur_id) {
      const { error: profError } = await supabase
        .from('professeurs')
        .update({ email: newEmail.toLowerCase() })
        .eq('id', accountToUpdate.professeur_id)

      if (profError) {
        logger.warn('[update-email] Erreur update professeur email:', profError)
      }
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
