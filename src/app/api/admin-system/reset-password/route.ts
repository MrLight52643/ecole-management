import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateSecurePassword } from '@/lib/utils/password'
import { sendProfesseurCredentials } from '@/lib/email/send-credentials'
import { logger } from '@/lib/utils/logger';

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
      .select('role, roles, active_role')
      .eq('user_id', user.id)
      .maybeSingle()

    const currentAccount = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null;

    const isAdmin =
      currentAccount?.role === 'admin' ||
      currentAccount?.roles?.includes('admin') ||
      currentAccount?.active_role === 'admin';

    if (!isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux administrateurs' },
        { status: 403 }
      )
    }

    // Récupérer les données du body
    const body = await request.json()
    const { userId, customPassword, sendEmail } = body

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'userId requis' },
        { status: 400 }
      )
    }

    // Utiliser le mot de passe personnalisé ou en générer un
    const newPassword = customPassword || generateSecurePassword()

    // Réinitialiser le mot de passe avec le client admin
    const supabaseAdmin = createAdminClient()
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (error) {
      logger.error('[reset-password] Erreur:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    // Envoyer l'email si demandé
    if (sendEmail) {
      logger.log('[reset-password] sendEmail=true, récupération infos compte...')

      // Récupérer les infos du compte pour l'email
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

        logger.log('[reset-password] Envoi email à:', professeur.email)

        const emailResult = await sendProfesseurCredentials(
          professeur.email,
          newPassword,
          professeurName
        )

        logger.log('[reset-password] Résultat email:', emailResult)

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
        logger.log('[reset-password] Pas de données professeur trouvées')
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
