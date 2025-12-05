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
    const { userId } = body

    // Empêcher la suppression de son propre compte
    if (userId === user.id) {
      return NextResponse.json(
        { success: false, error: 'Impossible de supprimer votre propre compte' },
        { status: 400 }
      )
    }

    // Supprimer le compte professeur_accounts (cascade vers parent_eleves grâce aux FK)
    const { error: accountError } = await supabase
      .from('professeur_accounts')
      .delete()
      .eq('user_id', userId)

    if (accountError) {
      console.error('[delete-user] Erreur suppression account:', accountError)
      return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
    }

    // Supprimer l'utilisateur auth avec le service role
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (authError) {
      console.error('[delete-user] Erreur suppression auth:', authError)
      return NextResponse.json({ success: false, error: authError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[delete-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
