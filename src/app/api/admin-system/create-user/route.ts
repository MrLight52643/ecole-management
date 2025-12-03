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

    // Vérifier que l'utilisateur est admin_system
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

    if (accountData?.role !== 'admin_system') {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin_system' },
        { status: 403 }
      )
    }

    // Récupérer les données du body
    const body = await request.json()
    const { email, password, role, prenom, nom, telephone } = body

    // Créer l'utilisateur avec le service role
    const { data: newUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirmer l'email
    })

    if (authError || !newUser.user) {
      console.error('[create-user] Erreur création auth:', authError)
      return NextResponse.json({ success: false, error: authError?.message }, { status: 400 })
    }

    // Créer un professeur si le rôle est professeur
    let professeurId: string | null = null
    if (role === 'professeur' && prenom && nom) {
      const { data: professeur, error: profError } = await supabase
        .from('professeurs')
        .insert({
          nom,
          prenom,
          email,
          telephone: telephone || null,
          actif: true,
        })
        .select()
        .single()

      if (profError) {
        console.error('[create-user] Erreur création professeur:', profError)
        // Supprimer l'utilisateur créé
        await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
        return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
      }

      professeurId = professeur.id
    }

    // Créer le compte professeur_accounts
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: newUser.user.id,
        role,
        professeur_id: professeurId,
        actif: true,
      })
      .select()
      .single()

    if (accountError) {
      console.error('[create-user] Erreur création account:', accountError)
      // Rollback: supprimer l'utilisateur et le professeur
      await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
      if (professeurId) {
        await supabase.from('professeurs').delete().eq('id', professeurId)
      }
      return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, accountId: account.id })
  } catch (error: any) {
    console.error('[create-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
