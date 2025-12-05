import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'

// Service role client pour admin operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Vérifier que l'utilisateur est admin
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ success: false, error: 'Non authentifié' }, { status: 401 })
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', user.id)
      .single()

    const currentAccount = accountData as { role: string } | null;

    if (currentAccount?.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      )
    }

    // Récupérer les données du body
    const body = await request.json()
    const { userId, newPassword } = body

    // Réinitialiser le mot de passe avec le service role
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (error) {
      console.error('[reset-password] Erreur:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[reset-password] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
