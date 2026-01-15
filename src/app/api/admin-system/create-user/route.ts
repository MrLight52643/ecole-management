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
      .maybeSingle()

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

    // Vérifier si un utilisateur avec cet email existe déjà
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
    const existingUser = existingUsers?.users?.find(u => u.email === email)

    if (existingUser) {
      // L'utilisateur existe déjà - ajouter le rôle au compte existant
      logger.log('[create-user] Utilisateur existant trouvé, ajout du rôle:', email)

      // Récupérer le compte existant
      const { data: existingAccount } = await supabaseAdmin
        .from('professeur_accounts')
        .select('id, roles, professeur_id, organisation_id')
        .eq('user_id', existingUser.id)
        .maybeSingle()

      if (!existingAccount) {
        // Pas de compte professeur_accounts - en créer un
        logger.log('[create-user] Pas de compte existant, création...')

        // Créer un professeur si nécessaire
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
              organisation_id: organisationId,
            } as any)
            .select()
            .maybeSingle()

          if (profError) {
            logger.error('[create-user] Erreur création professeur:', profError)
            return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
          }
          professeurId = (professeur as { id: string })?.id || null
        }

        // Créer le compte
        const { data: newAccount, error: accountError } = await supabaseAdmin
          .from('professeur_accounts')
          .insert({
            user_id: existingUser.id,
            role,
            roles: [role],
            active_role: role,
            professeur_id: professeurId,
            actif: true,
            organisation_id: organisationId,
          } as any)
          .select()
          .maybeSingle()

        if (accountError) {
          logger.error('[create-user] Erreur création account:', accountError)
          if (professeurId) {
            await supabaseAdmin.from('professeurs').delete().eq('id', professeurId)
          }
          return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
        }

        return NextResponse.json({
          success: true,
          accountId: (newAccount as { id: string })?.id,
          message: 'Compte créé pour utilisateur existant',
          emailSent: false,
        })
      }

      // Le compte existe - ajouter le rôle s'il n'est pas déjà présent
      const existingRoles = (existingAccount as any).roles || [(existingAccount as any).role] || []

      if (existingRoles.includes(role)) {
        return NextResponse.json({
          success: false,
          error: `L'utilisateur possède déjà le rôle "${role}"`,
        }, { status: 400 })
      }

      // Créer un professeur si nécessaire et le rôle est professeur
      let professeurId = (existingAccount as any).professeur_id
      if (role === 'professeur' && !professeurId && prenom && nom) {
        const { data: professeur, error: profError } = await supabaseAdmin
          .from('professeurs')
          .insert({
            nom,
            prenom,
            email,
            telephone: telephone || null,
            actif: true,
            organisation_id: organisationId || (existingAccount as any).organisation_id,
          } as any)
          .select()
          .maybeSingle()

        if (profError) {
          logger.error('[create-user] Erreur création professeur:', profError)
          return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
        }
        professeurId = (professeur as { id: string })?.id || null
      }

      // Mettre à jour les rôles
      const newRoles = [...existingRoles, role]
      const { error: updateError } = await supabaseAdmin
        .from('professeur_accounts')
        .update({
          roles: newRoles,
          professeur_id: professeurId || (existingAccount as any).professeur_id,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', (existingAccount as any).id)

      if (updateError) {
        logger.error('[create-user] Erreur mise à jour rôles:', updateError)
        return NextResponse.json({ success: false, error: updateError.message }, { status: 400 })
      }

      logger.log('[create-user] Rôle ajouté avec succès:', role)
      return NextResponse.json({
        success: true,
        accountId: (existingAccount as any).id,
        message: `Rôle "${role}" ajouté au compte existant`,
        emailSent: false,
      })
    }

    // Utilisateur n'existe pas - créer normalement
    const { data: newUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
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
          organisation_id: organisationId,
        } as any)
        .select()
        .maybeSingle()

      if (profError) {
        logger.error('[create-user] Erreur création professeur:', profError)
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
        roles: [role],
        active_role: role,
        professeur_id: professeurId,
        actif: true,
        organisation_id: organisationId,
      } as any)
      .select()
      .maybeSingle()

    if (accountError) {
      logger.error('[create-user] Erreur création account:', accountError)
      await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
      if (professeurId) {
        await supabaseAdmin.from('professeurs').delete().eq('id', professeurId)
      }
      return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
    }

    // Envoyer l'email avec les identifiants si c'est un professeur
    let emailSent = false
    let emailError: string | null = null

    if (role === 'professeur' && prenom && nom) {
      const professeurName = `${prenom} ${nom}`
      const emailResult = await sendProfesseurCredentials(email, password, professeurName)

      if (!emailResult.success) {
        logger.error('[create-user] Erreur envoi email:', emailResult.error)
        emailError = emailResult.error || 'Erreur inconnue lors de l\'envoi de l\'email'
      } else {
        logger.log('[create-user] Email envoyé avec succès au professeur')
        emailSent = true
      }
    }

    return NextResponse.json({
      success: true,
      accountId: (account as { id: string })?.id,
      emailSent,
      warning: emailError ? `Le compte a été créé mais l'email n'a pas pu être envoyé: ${emailError}` : undefined
    })
  } catch (error: any) {
    logger.error('[create-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
