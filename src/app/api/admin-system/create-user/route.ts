import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendProfesseurCredentials } from '@/lib/email/send-credentials'
import { logger } from '@/lib/utils/logger'
import bcrypt from 'bcryptjs'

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
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', session.user.id)
      .maybeSingle()

    const currentAccount = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null

    const isAdminSystem =
      currentAccount?.role === 'admin' ||
      currentAccount?.roles?.includes('admin') ||
      currentAccount?.active_role === 'admin'

    if (!isAdminSystem) {
      return NextResponse.json(
        { success: false, error: 'Acces reserve aux admin' },
        { status: 403 }
      )
    }

    const organisationId = currentAccount?.organisation_id

    // Recuperer les donnees du body
    const body = await request.json()
    const { email, password, role, prenom, nom, telephone } = body

    // Verifier si un utilisateur avec cet email existe deja dans la table users
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle()

    if (existingUser) {
      // L'utilisateur existe deja - ajouter le role au compte existant
      logger.log('[create-user] Utilisateur existant trouve, ajout du role:', email)

      // Recuperer le compte existant
      const { data: existingAccount } = await supabase
        .from('professeur_accounts')
        .select('id, roles, professeur_id, organisation_id')
        .eq('user_id', existingUser.id)
        .maybeSingle()

      if (!existingAccount) {
        // Pas de compte professeur_accounts - en creer un
        logger.log('[create-user] Pas de compte existant, creation...')

        // Creer un professeur si necessaire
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
              organisation_id: organisationId,
            } as any)
            .select()
            .maybeSingle()

          if (profError) {
            logger.error('[create-user] Erreur creation professeur:', profError)
            return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
          }
          professeurId = (professeur as { id: string })?.id || null
        }

        // Creer le compte
        const { data: newAccount, error: accountError } = await supabase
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
          logger.error('[create-user] Erreur creation account:', accountError)
          if (professeurId) {
            await supabase.from('professeurs').delete().eq('id', professeurId)
          }
          return NextResponse.json({ success: false, error: accountError.message }, { status: 400 })
        }

        return NextResponse.json({
          success: true,
          accountId: (newAccount as { id: string })?.id,
          message: 'Compte cree pour utilisateur existant',
          emailSent: false,
        })
      }

      // Le compte existe - ajouter le role s'il n'est pas deja present
      const existingRoles = (existingAccount as any).roles || [(existingAccount as any).role] || []

      if (existingRoles.includes(role)) {
        return NextResponse.json({
          success: false,
          error: `L'utilisateur possede deja le role "${role}"`,
        }, { status: 400 })
      }

      // Creer un professeur si necessaire et le role est professeur
      let professeurId = (existingAccount as any).professeur_id
      if (role === 'professeur' && !professeurId && prenom && nom) {
        const { data: professeur, error: profError } = await supabase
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
          logger.error('[create-user] Erreur creation professeur:', profError)
          return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
        }
        professeurId = (professeur as { id: string })?.id || null
      }

      // Mettre a jour les roles
      const newRoles = [...existingRoles, role]
      const { error: updateError } = await supabase
        .from('professeur_accounts')
        .update({
          roles: newRoles,
          professeur_id: professeurId || (existingAccount as any).professeur_id,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', (existingAccount as any).id)

      if (updateError) {
        logger.error('[create-user] Erreur mise a jour roles:', updateError)
        return NextResponse.json({ success: false, error: updateError.message }, { status: 400 })
      }

      logger.log('[create-user] Role ajoute avec succes:', role)
      return NextResponse.json({
        success: true,
        accountId: (existingAccount as any).id,
        message: `Role "${role}" ajoute au compte existant`,
        emailSent: false,
      })
    }

    // Utilisateur n'existe pas - creer dans la table users avec bcrypt
    const passwordHash = await bcrypt.hash(password, 12)

    const { data: newUser, error: userError } = await supabase
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
        email_verified: new Date().toISOString(),
      })
      .select('id')
      .single()

    if (userError || !newUser) {
      logger.error('[create-user] Erreur creation user:', userError)
      return NextResponse.json({ success: false, error: userError?.message }, { status: 400 })
    }

    // Creer un professeur si le role est professeur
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
          organisation_id: organisationId,
        } as any)
        .select()
        .maybeSingle()

      if (profError) {
        logger.error('[create-user] Erreur creation professeur:', profError)
        await supabase.from('users').delete().eq('id', newUser.id)
        return NextResponse.json({ success: false, error: profError.message }, { status: 400 })
      }

      professeurId = (professeur as { id: string })?.id || null
    }

    // Creer le compte professeur_accounts
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: newUser.id,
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
      logger.error('[create-user] Erreur creation account:', accountError)
      await supabase.from('users').delete().eq('id', newUser.id)
      if (professeurId) {
        await supabase.from('professeurs').delete().eq('id', professeurId)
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
        logger.log('[create-user] Email envoye avec succes au professeur')
        emailSent = true
      }
    }

    return NextResponse.json({
      success: true,
      accountId: (account as { id: string })?.id,
      emailSent,
      warning: emailError ? `Le compte a ete cree mais l'email n'a pas pu etre envoye: ${emailError}` : undefined
    })
  } catch (error: any) {
    logger.error('[create-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
