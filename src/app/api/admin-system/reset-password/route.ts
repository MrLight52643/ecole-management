import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateSecurePassword } from '@/lib/utils/password'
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
      .select('role, roles, active_role')
      .eq('user_id', session.user.id)
      .maybeSingle()

    const currentAccount = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null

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

    const { error } = await supabase
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', userId)

    if (error) {
      logger.error('[reset-password] Erreur:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    // Envoyer l'email si demande
    if (sendEmail) {
      logger.log('[reset-password] sendEmail=true, recuperation infos compte...')

      // Recuperer les infos du compte pour l'email
      const { data: accountData, error: accountError } = await supabase
        .from('professeur_accounts')
        .select('role, professeur_id, professeurs(nom, prenom, email)')
        .eq('user_id', userId)
        .maybeSingle()

      logger.log('[reset-password] accountData:', JSON.stringify(accountData, null, 2))
      logger.log('[reset-password] accountError:', accountError)

      if (accountData?.professeurs) {
        const professeur = accountData.professeurs as { nom: string; prenom: string; email: string }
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
      } else {
        logger.log('[reset-password] Pas de donnees professeur trouvees')
      }
    } else {
      logger.log('[reset-password] sendEmail=false, pas d\'envoi email')
    }

    return NextResponse.json({ success: true, newPassword, emailSent: false })
  } catch (error: any) {
    logger.error('[reset-password] Erreur:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
