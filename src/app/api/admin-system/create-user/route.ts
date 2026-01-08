import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { sendProfesseurCredentials } from '@/lib/email/send-credentials'
import { logger } from '@/lib/utils/logger';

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
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', user.id)
      .single()

    const currentAccount = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null;

    const isAdminSystem =
      currentAccount?.role === 'admin' ||
      currentAccount?.roles?.includes('admin') ||
      currentAccount?.active_role === 'admin'

    if (!isAdminSystem) {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      )
    }

    // Récupérer l'organisation du SuperAdmin connecté
    const organisationId = currentAccount?.organisation_id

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
      logger.error('[create-user] Erreur création auth:', authError)
      return NextResponse.json({ success: false, error: authError?.message }, { status: 400 })
    }

    // Créer un professeur si le rôle est professeur
    let professeurId: string | null = null
    if (role === 'professeur' && prenom && nom) {
      const { data: professeur, error: profError } = await supabaseAdmin
        .from('professeurs')
        .insert({
          nom,
          prenom,
          email,
          telephone: telephone || null,
          actif: true,
          organisation_id: organisationId, // Assigner l'organisation du SuperAdmin
        } as any)
        .select()
        .single()

      if (profError) {
        logger.error('[create-user] Erreur création professeur:', profError)
        // Supprimer l'utilisateur créé
        await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
        return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
      }

      professeurId = (professeur as { id: string })?.id || null
    }

    // Créer le compte professeur_accounts
    const { data: account, error: accountError } = await supabaseAdmin
      .from('professeur_accounts')
      .insert({
        user_id: newUser.user.id,
        role,
        professeur_id: professeurId,
        actif: true,
        organisation_id: organisationId, // Assigner l'organisation du SuperAdmin
      } as any)
      .select()
      .single()

    if (accountError) {
      logger.error('[create-user] Erreur création account:', accountError)
      // Rollback: supprimer l'utilisateur et le professeur
      await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
      if (professeurId) {
        await supabase.from('professeurs').delete().eq('id', professeurId)
      }
      return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
    }

    // Envoyer l'email avec les identifiants si c'est un professeur
    if (role === 'professeur' && prenom && nom) {
      const professeurName = `${prenom} ${nom}`
      const emailResult = await sendProfesseurCredentials(email, password, professeurName)

      if (!emailResult.success) {
        logger.error('[create-user] Erreur envoi email:', emailResult.error)
        // On ne bloque pas la création si l'email échoue, on log juste l'erreur
      } else {
        logger.log('[create-user] Email envoyé avec succès au professeur')
      }
    }

    return NextResponse.json({ success: true, accountId: (account as { id: string })?.id })
  } catch (error: any) {
    logger.error('[create-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
