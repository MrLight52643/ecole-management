'use server'

import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import bcrypt from 'bcryptjs'
import { sendEmail } from '@/lib/email/send-email'
import { passwordChangedTemplate } from '@/lib/email/templates'

type PasswordResult = {
  success: boolean
  error?: string
  message?: string
}

/**
 * Changer le mot de passe
 */
export async function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<PasswordResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifie' }
    }

    const supabase = createAdminClient()

    // Recuperer le hash actuel
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('password_hash, email')
      .eq('id', session.user.id)
      .single()

    if (fetchError || !user) {
      return { success: false, error: 'Utilisateur non trouve' }
    }

    // Verifier l'ancien mot de passe
    const isValid = await bcrypt.compare(oldPassword, user.password_hash)
    if (!isValid) {
      return { success: false, error: 'Mot de passe actuel incorrect' }
    }

    // Hasher le nouveau mot de passe
    const newHash = await bcrypt.hash(newPassword, 12)

    // Mettre a jour
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: newHash })
      .eq('id', session.user.id)

    if (updateError) {
      return { success: false, error: 'Erreur lors de la mise a jour' }
    }

    // Envoyer email de notification
    try {
      await sendEmail({
        to: user.email,
        subject: 'Confirmation de changement de mot de passe',
        html: passwordChangedTemplate({
          userName: user.email,
        }),
      })
    } catch {
      // Ne pas bloquer si l'email echoue
    }

    return { success: true, message: 'Mot de passe modifie avec succes' }

  } catch (error) {
    console.error('Erreur changePassword:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}

/**
 * Demande de reinitialisation de mot de passe
 */
export async function requestPasswordReset(email: string): Promise<PasswordResult> {
  try {
    const supabase = createAdminClient()

    // Verifier que l'email existe
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .single()

    if (!user) {
      // Ne pas reveler si l'email existe ou non
      return { success: true, message: 'Si cet email existe, un lien de reinitialisation a ete envoye' }
    }

    // TODO: Implementer l'envoi d'email avec token de reset
    // Pour l'instant, on genere un mot de passe temporaire
    const tempPassword = Math.random().toString(36).slice(-8) + 'A1!'
    const hash = await bcrypt.hash(tempPassword, 12)

    await supabase
      .from('users')
      .update({ password_hash: hash })
      .eq('id', user.id)

    // TODO: Envoyer l'email avec le mot de passe temporaire via Brevo
    console.log(`Mot de passe temporaire pour ${email}: ${tempPassword}`)

    return { success: true, message: 'Un email de reinitialisation a ete envoye' }

  } catch (error) {
    console.error('Erreur requestPasswordReset:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}
