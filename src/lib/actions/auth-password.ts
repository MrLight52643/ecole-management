'use server'

import { auth } from '@/lib/auth/auth'
import { query, queryOne, execute } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { sendEmail } from '@/lib/email/send-email'
import { passwordChangedTemplate, resetPasswordTemplate } from '@/lib/email/templates'
import { logger } from '@/lib/utils/logger'
import { isRateLimited, getClientIpFromHeaders, RATE_LIMITS } from '@/lib/security/rate-limit'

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

    // Recuperer le hash actuel
    const user = await queryOne<{ password_hash: string; email: string }>(
      'SELECT password_hash, email FROM users WHERE id = $1',
      [session.user.id]
    )

    if (!user) {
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
    await execute(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [newHash, session.user.id]
    )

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
    const ip = await getClientIpFromHeaders()
    if (await isRateLimited(`pwreset:${ip}`, RATE_LIMITS.PASSWORD_RESET)) {
      return { success: false, error: 'Trop de demandes. Reessayez dans 1 heure.' }
    }

    // Verifier que l'email existe
    const user = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    )

    if (!user) {
      // Ne pas reveler si l'email existe ou non
      return { success: true, message: 'Si cet email existe, un lien de reinitialisation a ete envoye' }
    }

    // Generer un token de reset
    const crypto = await import('crypto')
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 3600000) // 1 heure

    // Stocker le token
    await execute(
      `UPDATE users SET
        reset_token = $1,
        reset_token_expires = $2
       WHERE id = $3`,
      [token, expiresAt.toISOString(), user.id]
    )

    // Envoyer l'email avec le lien de reset via Brevo
    const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`

    try {
      const emailResult = await sendEmail({
        to: email,
        subject: 'Réinitialisation de votre mot de passe',
        html: resetPasswordTemplate({
          userName: email,
          resetLink: resetUrl,
        }),
      })

      if (!emailResult.success) {
        logger.error('Erreur envoi email reset password:', emailResult.error)
      } else {
        logger.log('✅ Email de reset password envoyé à:', email)
      }
    } catch (emailError) {
      logger.error('Exception envoi email reset:', emailError)
      // Ne pas bloquer si l'email échoue
    }

    return { success: true, message: 'Un email de reinitialisation a ete envoye' }

  } catch (error) {
    console.error('Erreur requestPasswordReset:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}

/**
 * Verifier un token de reset password
 */
export async function verifyResetToken(token: string): Promise<PasswordResult & { userId?: string }> {
  try {
    const user = await queryOne<{ id: string; reset_token_expires: string }>(
      `SELECT id, reset_token_expires FROM users
       WHERE reset_token = $1`,
      [token]
    )

    if (!user) {
      return { success: false, error: 'Lien invalide ou expiré' }
    }

    // Verifier si le token n'est pas expiré
    const expiresAt = new Date(user.reset_token_expires)
    if (expiresAt < new Date()) {
      return { success: false, error: 'Lien expiré. Veuillez demander un nouveau lien.' }
    }

    return { success: true, userId: user.id }
  } catch (error) {
    console.error('Erreur verifyResetToken:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}

/**
 * Réinitialiser le mot de passe avec un token
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string
): Promise<PasswordResult> {
  try {
    // Verifier le token
    const verifyResult = await verifyResetToken(token)
    if (!verifyResult.success || !verifyResult.userId) {
      return { success: false, error: verifyResult.error || 'Token invalide' }
    }

    // Hasher le nouveau mot de passe
    const newHash = await bcrypt.hash(newPassword, 12)

    // Mettre a jour le mot de passe et supprimer le token
    await execute(
      `UPDATE users SET
        password_hash = $1,
        reset_token = NULL,
        reset_token_expires = NULL
       WHERE id = $2`,
      [newHash, verifyResult.userId]
    )

    return { success: true, message: 'Mot de passe réinitialisé avec succès' }

  } catch (error) {
    console.error('Erreur resetPasswordWithToken:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}
