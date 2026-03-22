import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { query, queryOne, execute, transaction } from '@/lib/db'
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

    const accountData = await queryOne<{
      role: string
      roles: string[] | null
      active_role: string | null
      organisation_id: string | null
    }>(
      'SELECT role, roles, active_role, organisation_id FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    const isAdminSystem =
      accountData?.role === 'admin' ||
      accountData?.roles?.includes('admin') ||
      accountData?.active_role === 'admin'

    if (!isAdminSystem) {
      return NextResponse.json(
        { success: false, error: 'Acces reserve aux admin' },
        { status: 403 }
      )
    }

    const organisationId = accountData?.organisation_id

    // Recuperer les donnees du body
    const body = await request.json()
    const { email, password, role, prenom, nom, telephone } = body

    // Verifier si un utilisateur avec cet email existe deja dans la table users
    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    )

    if (existingUser) {
      // L'utilisateur existe deja - ajouter le role au compte existant
      logger.log('[create-user] Utilisateur existant trouve, ajout du role:', email)

      // Recuperer le compte existant
      const existingAccount = await queryOne<{
        id: string
        roles: string[] | null
        professeur_id: string | null
        organisation_id: string | null
      }>(
        'SELECT id, roles, professeur_id, organisation_id FROM professeur_accounts WHERE user_id = $1',
        [existingUser.id]
      )

      if (!existingAccount) {
        // Pas de compte professeur_accounts - en creer un
        logger.log('[create-user] Pas de compte existant, creation...')

        // Creer un professeur si necessaire
        let professeurId: string | null = null
        if (role === 'professeur' && prenom && nom) {
          const professeur = await queryOne<{ id: string }>(
            `INSERT INTO professeurs (nom, prenom, email, telephone, actif, organisation_id)
             VALUES ($1, $2, $3, $4, true, $5)
             RETURNING id`,
            [nom, prenom, email.toLowerCase(), telephone || null, organisationId]
          )

          if (!professeur) {
            logger.error('[create-user] Erreur creation professeur')
            return NextResponse.json({ success: false, error: 'Erreur creation professeur' }, { status: 400 })
          }
          professeurId = professeur.id
        }

        // Creer le compte
        const newAccount = await queryOne<{ id: string }>(
          `INSERT INTO professeur_accounts (user_id, role, roles, active_role, professeur_id, actif, organisation_id)
           VALUES ($1, $2, $3, $4, $5, true, $6)
           RETURNING id`,
          [existingUser.id, role, [role], role, professeurId, organisationId]
        )

        if (!newAccount) {
          logger.error('[create-user] Erreur creation account')
          if (professeurId) {
            await execute('DELETE FROM professeurs WHERE id = $1', [professeurId])
          }
          return NextResponse.json({ success: false, error: 'Erreur creation compte' }, { status: 400 })
        }

        return NextResponse.json({
          success: true,
          accountId: newAccount.id,
          message: 'Compte cree pour utilisateur existant',
          emailSent: false,
        })
      }

      // Le compte existe - ajouter le role s'il n'est pas deja present
      const existingRoles = existingAccount.roles || []

      if (existingRoles.includes(role)) {
        return NextResponse.json({
          success: false,
          error: `L'utilisateur possede deja le role "${role}"`,
        }, { status: 400 })
      }

      // Creer un professeur si necessaire et le role est professeur
      let professeurId = existingAccount.professeur_id
      if (role === 'professeur' && !professeurId && prenom && nom) {
        const professeur = await queryOne<{ id: string }>(
          `INSERT INTO professeurs (nom, prenom, email, telephone, actif, organisation_id)
           VALUES ($1, $2, $3, $4, true, $5)
           RETURNING id`,
          [nom, prenom, email.toLowerCase(), telephone || null, organisationId || existingAccount.organisation_id]
        )

        if (!professeur) {
          logger.error('[create-user] Erreur creation professeur')
          return NextResponse.json({ success: false, error: 'Erreur creation professeur' }, { status: 400 })
        }
        professeurId = professeur.id
      }

      // Mettre a jour les roles
      const newRoles = [...existingRoles, role]
      await execute(
        `UPDATE professeur_accounts SET roles = $1, professeur_id = $2, updated_at = NOW() WHERE id = $3`,
        [newRoles, professeurId || existingAccount.professeur_id, existingAccount.id]
      )

      logger.log('[create-user] Role ajoute avec succes:', role)
      return NextResponse.json({
        success: true,
        accountId: existingAccount.id,
        message: `Role "${role}" ajoute au compte existant`,
        emailSent: false,
      })
    }

    // Utilisateur n'existe pas - creer dans la table users avec bcrypt
    const passwordHash = await bcrypt.hash(password, 12)

    // Utiliser une transaction pour creer user + professeur + account
    const result = await transaction(async (client) => {
      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, email_verified)
         VALUES ($1, $2, NOW())
         RETURNING id`,
        [email.toLowerCase(), passwordHash]
      )

      const newUser = userResult.rows[0]

      // Creer un professeur si le role est professeur
      let professeurId: string | null = null
      if (role === 'professeur' && prenom && nom) {
        const profResult = await client.query(
          `INSERT INTO professeurs (nom, prenom, email, telephone, actif, organisation_id)
           VALUES ($1, $2, $3, $4, true, $5)
           RETURNING id`,
          [nom, prenom, email.toLowerCase(), telephone || null, organisationId]
        )
        professeurId = profResult.rows[0]?.id || null
      }

      // Creer le compte professeur_accounts
      const accountResult = await client.query(
        `INSERT INTO professeur_accounts (user_id, role, roles, active_role, professeur_id, actif, organisation_id)
         VALUES ($1, $2, $3, $4, $5, true, $6)
         RETURNING id`,
        [newUser.id, role, [role], role, professeurId, organisationId]
      )

      return {
        userId: newUser.id,
        accountId: accountResult.rows[0]?.id,
        professeurId,
      }
    })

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
      accountId: result.accountId,
      emailSent,
      warning: emailError ? `Le compte a ete cree mais l'email n'a pas pu etre envoye: ${emailError}` : undefined
    })
  } catch (error: any) {
    logger.error('[create-user] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
