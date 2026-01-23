import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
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

    // Recuperer l'email depuis la table users
    const { data: user, error } = await supabase
      .from('users')
      .select('email')
      .eq('id', userId)
      .single()

    if (error || !user) {
      return NextResponse.json(
        { success: false, error: error?.message || 'Utilisateur non trouve' },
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
