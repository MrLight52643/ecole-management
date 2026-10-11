import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { queryOne, execute } from '@/lib/db'
import { generateSecurePassword } from '@/lib/utils/password'
import { sendProfesseurCredentials } from '@/lib/email/send-credentials'
import { sendCredentialsEmail } from '@/lib/email/credentials'
import { logger } from '@/lib/utils/logger'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
  try {
    // Verifier que l'utilisateur est admin via NextAuth
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ success: false, error: 'Non authentifie' }, { status: 401 })
    }

    const currentAccount = await queryOne<{
      role: string
      roles: string[] | null
      active_role: string | null
    }>(
      'SELECT role, roles, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    const isAdmin =
      currentAccount?.role === 'admin' ||
      currentAccount?.roles?.includes('admin') ||
      currentAccount?.active_role === 'admin'

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Acces reserve aux administrateurs' },
        { status: 403 }
      )
    }

    // Recuperer les donnees du body
    const body = await request.json()
    const { userId, customPassword, sendEmail } = body

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'userId requis' },
        { status: 400 }
      )
    }

    // Utiliser le mot de passe personnalise ou en generer un
    const newPassword = customPassword || generateSecurePassword()

    // Hasher et mettre a jour le mot de passe dans la table users
    const passwordHash = await bcrypt.hash(newPassword, 12)

    await execute(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [passwordHash, userId]
    )

    // Envoyer l'email si demande
    if (sendEmail) {
      logger.log('[reset-password] sendEmail=true, recuperation infos compte...')

      // Recuperer les infos du compte pour l'email
      const accountData = await queryOne<{
        role: string
        professeur_id: string | null
      }>(
        'SELECT role, professeur_id FROM professeur_accounts WHERE user_id = $1',
        [userId]
      )

      if (accountData?.professeur_id) {
        const professeur = await queryOne<{ nom: string; prenom: string; email: string }>(
          'SELECT nom, prenom, email FROM professeurs WHERE id = $1',
          [accountData.professeur_id]
        )

        if (professeur) {
          const professeurName = `${professeur.prenom} ${professeur.nom}`
          logger.log('[reset-password] Envoi email a:', professeur.email)

          const emailResult = await sendProfesseurCredentials(
            professeur.email,
            newPassword,
            professeurName
          )

          logger.log('[reset-password] Resultat email:', emailResult)

          if (!emailResult.success) {
            logger.error('[reset-password] Erreur envoi email:', emailResult.error)
            return NextResponse.json({
              success: true,
              newPassword,
              emailSent: false,
              emailError: emailResult.error
            })
          }

          return NextResponse.json({ success: true, newPassword, emailSent: true })
        }
      }
      const user = await queryOne<{ email: string | null }>(
        'SELECT email FROM users WHERE id = $1',
        [userId]
      )

      if (!user?.email) {
        return NextResponse.json({
          success: true,
          newPassword,
          emailSent: false,
          emailError: 'aucune adresse email pour ce compte'
        })
      }

      const role = accountData?.role === 'admin' || accountData?.role === 'professeur' ? accountData.role : 'parent'
      const emailResult = await sendCredentialsEmail({
        to: user.email,
        nom: '',
        prenom: '',
        email: user.email,
        password: newPassword,
        role,
      })

      if (!emailResult.success) {
        logger.error('[reset-password] Erreur envoi email:', emailResult.error)
        return NextResponse.json({
          success: true,
          newPassword,
          emailSent: false,
          emailError: emailResult.error
        })
      }

      return NextResponse.json({ success: true, newPassword, emailSent: true })
    } else {
      logger.log('[reset-password] sendEmail=false, pas d\'envoi email')
    }

    return NextResponse.json({ success: true, newPassword, emailSent: false })
  } catch (error: any) {
    logger.error('[reset-password] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
