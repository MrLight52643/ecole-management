'use server'

import { query, queryOne, execute, transaction } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { Tables } from '@/types/database.types'
import { logger } from '@/lib/utils/logger'
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions'
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation'
import { hashPassword } from '@/lib/utils/password'
import { randomUUID } from 'crypto'
import { sendEmail } from '@/lib/email/send-email'

type ProfesseurAccount = Tables<'professeur_accounts'>
type Professeur = Tables<'professeurs'>

// Type pour les résultats d'action
export type ActionResult<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

// Types pour la création de comptes
export type CreateAccountData = {
  email: string
  password: string
  role: 'admin' | 'professeur' | 'parent'
  prenom?: string
  nom?: string
  telephone?: string
}

// Types pour la réponse
export type AccountWithDetails = ProfesseurAccount & {
  professeur?: Professeur | null
  auth_email?: string | null
  parent_metadata?: {
    nom?: string
    prenom?: string
    telephone?: string
    telephone_2?: string
    email?: string
  } | null
  eleves?: {
    id: string
    nom: string
    prenom: string
  }[] | null
}

/**
 * Récupère tous les comptes utilisateurs (admin uniquement)
 */
export async function getAllAccounts(): Promise<{
  success: boolean
  data?: AccountWithDetails[]
  error?: string
}> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer tous les comptes avec jointures
    let sql = `
      SELECT pa.*,
             u.email as auth_email,
             json_build_object(
               'id', p.id,
               'nom', p.nom,
               'prenom', p.prenom,
               'telephone', p.telephone,
               'actif', p.actif
             ) as professeur,
             CASE
               WHEN pa.role = 'parent' THEN (
                 SELECT json_build_object(
                   'nom', e.nom_tuteur,
                   'prenom', e.prenom_tuteur,
                   'telephone', e.telephone_tuteur,
                   'telephone_2', e.telephone_tuteur_2,
                   'email', e.email_tuteur
                 )
                 FROM parent_eleves pe2
                 JOIN eleves e ON e.id = pe2.eleve_id
                 WHERE pe2.parent_account_id = pa.id
                   AND (e.nom_tuteur IS NOT NULL OR e.prenom_tuteur IS NOT NULL)
                 LIMIT 1
               )
               ELSE NULL
             END as parent_metadata,
             CASE
               WHEN pa.role = 'parent' THEN (
                 SELECT COALESCE(json_agg(json_build_object('id', e3.id, 'nom', e3.nom, 'prenom', e3.prenom)), '[]'::json)
                 FROM eleves e3
                 WHERE e3.organisation_id = $1
                   AND (
                     EXISTS (
                       SELECT 1 FROM parent_eleves pe3
                       WHERE pe3.parent_account_id = pa.id AND pe3.eleve_id = e3.id
                     )
                     OR (u.email IS NOT NULL AND e3.email_tuteur = u.email)
                   )
               )
               ELSE NULL
             END as eleves
      FROM professeur_accounts pa
      LEFT JOIN users u ON u.id = pa.user_id
      LEFT JOIN professeurs p ON p.id = pa.professeur_id
    `
    const params: any[] = []

    sql += ` WHERE (
      pa.organisation_id = $1
      OR EXISTS (
        SELECT 1 FROM parent_eleves pe
        JOIN eleves e ON e.id = pe.eleve_id
        WHERE pe.parent_account_id = pa.id AND e.organisation_id = $1
      )
      OR EXISTS (
        SELECT 1 FROM eleves e2
        JOIN users u2 ON u2.email = e2.email_tuteur
        WHERE u2.id = pa.user_id AND e2.organisation_id = $1
      )
    )`
    params.push(await requireOrganisationId())

    sql += ` ORDER BY pa.created_at DESC`

    const accounts = await query<any>(sql, params)

    // Enrichir les comptes
    const enrichedAccounts = accounts.map((account) => {
      return {
        ...account,
        professeur: account.professeur?.id ? account.professeur : null,
        parent_metadata: account.parent_metadata ?? null,
        eleves: account.eleves ?? null,
      }
    })

    return { success: true, data: enrichedAccounts as AccountWithDetails[] }
  } catch (error: any) {
    logger.error('[getAllAccounts] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Crée un nouveau compte utilisateur (admin uniquement)
 */
export async function createAccount(
  data: CreateAccountData
): Promise<{ success: boolean; error?: string; accountId?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    const currentOrgId = await getCurrentUserOrganisationId()

    // Vérifier si l'email existe déjà
    const existingUser = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE email = $1`,
      [data.email.toLowerCase()]
    )

    if (existingUser) {
      return { success: false, error: 'Cet email est déjà utilisé' }
    }

    // Créer le compte dans une transaction
    const result = await transaction(async (client) => {
      // 1. Créer l'utilisateur dans users
      const hashedPassword = await hashPassword(data.password)
      const userId = randomUUID()

      await client.query(
        `INSERT INTO users (id, email, password_hash, email_confirmed_at, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW(), NOW())`,
        [
          userId,
          data.email.toLowerCase(),
          hashedPassword,
        ]
      )

      // 2. Créer professeur_accounts
      const accountResult = await client.query(
        `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
         VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id`,
        [userId, [data.role], data.role, data.role, currentOrgId]
      )

      return { userId, accountId: accountResult.rows[0].id }
    })

    revalidatePath('/admin-system/comptes')
    return { success: true, accountId: result.accountId }
  } catch (error: any) {
    logger.error('[createAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Change le rôle d'un utilisateur (admin uniquement)
 */
export async function changeUserRole(
  accountId: string,
  newRole: 'admin' | 'professeur' | 'parent'
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer le compte actuel de l'admin
    const adminAccount = await queryOne<{ id: string; organisation_id: string | null }>(
      `SELECT id, organisation_id FROM professeur_accounts WHERE user_id = $1`,
      [currentAccount.id]
    )

    // Empêcher de modifier son propre compte
    if (accountId === adminAccount?.id) {
      return { success: false, error: 'Impossible de modifier votre propre rôle' }
    }

    // Vérifier que le compte à modifier est accessible par cette organisation
    if (adminAccount?.organisation_id) {
      const accessible = await queryOne<{ ok: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM professeur_accounts pa
          LEFT JOIN users u ON u.id = pa.user_id
          WHERE pa.id = $1 AND (
            pa.organisation_id = $2
            OR EXISTS (SELECT 1 FROM parent_eleves pe JOIN eleves e ON e.id = pe.eleve_id WHERE pe.parent_account_id = pa.id AND e.organisation_id = $2)
            OR EXISTS (SELECT 1 FROM eleves e2 JOIN users u2 ON u2.email = e2.email_tuteur WHERE u2.id = pa.user_id AND e2.organisation_id = $2)
          )
        ) as ok`,
        [accountId, adminAccount.organisation_id]
      )
      if (!accessible?.ok) {
        return { success: false, error: "Impossible de modifier un compte d'une autre organisation" }
      }
    }

    // Mettre à jour le rôle
    await execute(
      `UPDATE professeur_accounts SET role = $1, updated_at = NOW() WHERE id = $2`,
      [newRole, accountId]
    )

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[changeUserRole] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Réinitialise le mot de passe d'un utilisateur (admin uniquement)
 */
export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Hasher le nouveau mot de passe
    const hashedPassword = await hashPassword(newPassword)

    // Mettre à jour le mot de passe dans la table users
    await execute(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
      [hashedPassword, userId]
    )

    return { success: true }
  } catch (error: any) {
    logger.error('[resetUserPassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Désactive/réactive un compte utilisateur (admin uniquement)
 */
export async function toggleAccountStatus(
  accountId: string,
  actif: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer le compte actuel de l'admin
    const adminAccount = await queryOne<{ id: string; organisation_id: string | null }>(
      `SELECT id, organisation_id FROM professeur_accounts WHERE user_id = $1`,
      [currentAccount.id]
    )

    // Empêcher de désactiver son propre compte
    if (accountId === adminAccount?.id && !actif) {
      return { success: false, error: 'Impossible de désactiver votre propre compte' }
    }

    // Vérifier que le compte est accessible par cette organisation
    if (adminAccount?.organisation_id) {
      const accessible = await queryOne<{ ok: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM professeur_accounts pa
          LEFT JOIN users u ON u.id = pa.user_id
          WHERE pa.id = $1 AND (
            pa.organisation_id = $2
            OR EXISTS (SELECT 1 FROM parent_eleves pe JOIN eleves e ON e.id = pe.eleve_id WHERE pe.parent_account_id = pa.id AND e.organisation_id = $2)
            OR EXISTS (SELECT 1 FROM eleves e2 JOIN users u2 ON u2.email = e2.email_tuteur WHERE u2.id = pa.user_id AND e2.organisation_id = $2)
          )
        ) as ok`,
        [accountId, adminAccount.organisation_id]
      )
      if (!accessible?.ok) {
        return { success: false, error: "Impossible de modifier un compte d'une autre organisation" }
      }
    }

    // Mettre à jour le statut
    await execute(
      `UPDATE professeur_accounts SET actif = $1, updated_at = NOW() WHERE id = $2`,
      [actif, accountId]
    )

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[toggleAccountStatus] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Supprime définitivement un compte utilisateur (admin uniquement)
 */
export async function deleteAccount(
  accountId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer le compte actuel de l'admin
    const adminAccount = await queryOne<{ id: string; organisation_id: string | null }>(
      `SELECT id, organisation_id FROM professeur_accounts WHERE user_id = $1`,
      [currentAccount.id]
    )

    // Empêcher de supprimer son propre compte
    if (accountId === adminAccount?.id) {
      return { success: false, error: 'Impossible de supprimer votre propre compte' }
    }

    // Récupérer l'user_id du compte à supprimer
    const targetAccount = await queryOne<{ user_id: string; organisation_id: string | null }>(
      `SELECT user_id, organisation_id FROM professeur_accounts WHERE id = $1`,
      [accountId]
    )

    if (!targetAccount) {
      return { success: false, error: 'Compte introuvable' }
    }

    // Vérifier que le compte est accessible par cette organisation
    if (adminAccount?.organisation_id) {
      const accessible = await queryOne<{ ok: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM professeur_accounts pa
          LEFT JOIN users u ON u.id = pa.user_id
          WHERE pa.id = $1 AND (
            pa.organisation_id = $2
            OR EXISTS (SELECT 1 FROM parent_eleves pe JOIN eleves e ON e.id = pe.eleve_id WHERE pe.parent_account_id = pa.id AND e.organisation_id = $2)
            OR EXISTS (SELECT 1 FROM eleves e2 JOIN users u2 ON u2.email = e2.email_tuteur WHERE u2.id = pa.user_id AND e2.organisation_id = $2)
          )
        ) as ok`,
        [accountId, adminAccount.organisation_id]
      )
      if (!accessible?.ok) {
        return { success: false, error: "Impossible de supprimer un compte d'une autre organisation" }
      }
    }

    const userId = targetAccount.user_id
    logger.log('[deleteAccount] Début suppression complète pour user_id:', userId)

    // Suppression complète dans une transaction
    await transaction(async (client) => {
      // 1. Supprimer les affectations professeur-classe
      await client.query(
        `DELETE FROM affectations_profs_classes WHERE professeur_id = $1`,
        [userId]
      )

      // 2. Supprimer le profil professeur (si existe)
      await client.query(
        `DELETE FROM professeurs WHERE user_id = $1`,
        [userId]
      )

      // 3. Supprimer les liens parent-élève
      await client.query(
        `DELETE FROM parent_eleves WHERE parent_account_id = $1`,
        [accountId]
      )

      // 4. Supprimer le compte professeur_accounts
      await client.query(
        `DELETE FROM professeur_accounts WHERE user_id = $1`,
        [userId]
      )

      // 5. Supprimer l'utilisateur de la table users
      await client.query(
        `DELETE FROM users WHERE id = $1`,
        [userId]
      )
    })

    logger.log('[deleteAccount] ✅ Suppression complète réussie pour user_id:', userId)
    revalidatePath('/admin/parametres/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[deleteAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupérer un compte par son ID (admin uniquement)
 */
export async function getAccountById(accountId: string): Promise<{
  success: boolean
  data?: AccountWithDetails
  error?: string
}> {
  logger.log('[getAccountById] Called with accountId:', accountId)

  if (!accountId || accountId === 'undefined') {
    logger.error('[getAccountById] Invalid accountId received')
    return { success: false, error: 'ID de compte invalide' }
  }

  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer le compte avec jointures
    let sql = `
      SELECT pa.*,
             u.email as auth_email,
             json_build_object(
               'id', p.id,
               'nom', p.nom,
               'prenom', p.prenom,
               'telephone', p.telephone,
               'actif', p.actif
             ) as professeur
      FROM professeur_accounts pa
      LEFT JOIN users u ON u.id = pa.user_id
      LEFT JOIN professeurs p ON p.id = pa.professeur_id
      WHERE pa.id = $1
      AND (
        pa.organisation_id = $2
        OR EXISTS (
          SELECT 1 FROM parent_eleves pe
          JOIN eleves e ON e.id = pe.eleve_id
          WHERE pe.parent_account_id = pa.id AND e.organisation_id = $2
        )
        OR EXISTS (
          SELECT 1 FROM eleves e2
          JOIN users u2 ON u2.email = e2.email_tuteur
          WHERE u2.id = pa.user_id AND e2.organisation_id = $2
        )
      )
    `
    const params: any[] = [accountId, await requireOrganisationId()]

    const data = await queryOne<any>(sql, params)

    if (!data) {
      return { success: false, error: 'Compte non trouvé' }
    }

    return {
      success: true,
      data: {
        ...data,
        professeur: data.professeur?.id ? data.professeur : null,
      } as AccountWithDetails,
    }
  } catch (error: any) {
    logger.error('[getAccountById] Erreur:', error)
    return { success: false, error: error.message || 'Erreur lors de la récupération du compte' }
  }
}

/**
 * Modifier l'email de connexion d'un utilisateur (admin uniquement)
 */
export async function updateUserEmail(
  userId: string,
  newEmail: string
): Promise<ActionResult> {
  logger.log('[updateUserEmail] Called with userId:', userId, 'newEmail:', newEmail)

  try {
    // Vérifier que l'utilisateur est admin
    const currentAccount = await getCurrentAccount()
    if (!currentAccount) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Vérifier si l'email n'est pas déjà utilisé
    const existingUser = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE email = $1 AND id != $2`,
      [newEmail.toLowerCase(), userId]
    )

    if (existingUser) {
      return { success: false, error: 'Cet email est déjà utilisé' }
    }

    // Mettre à jour l'email dans la table users
    await execute(
      `UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2`,
      [newEmail.toLowerCase(), userId]
    )

    logger.log('[updateUserEmail] ✅ Email mis à jour avec succès')

    // Envoyer un email de notification à la nouvelle adresse
    const nameRow = await queryOne<{ prenom: string | null; nom: string | null }>(
      `SELECT p.prenom, p.nom
       FROM professeur_accounts pa
       LEFT JOIN professeurs p ON p.id = pa.professeur_id
       WHERE pa.user_id = $1
       LIMIT 1`,
      [userId]
    )
    const displayName = [nameRow?.prenom, nameRow?.nom].filter(Boolean).join(' ') || newEmail
    const emailResult = await sendEmail({
      to: newEmail,
      subject: 'Votre adresse email de connexion a été modifiée',
      html: `
        <p>Assalamou alaykoum ${displayName},</p>
        <p>Votre adresse email de connexion a été modifiée.</p>
        <p>Votre nouvelle adresse de connexion est : <strong>${newEmail}</strong></p>
        <p>Si vous n'êtes pas à l'origine de cette demande, contactez l'administration.</p>
      `,
    })
    if (!emailResult.success) {
      logger.error('[updateUserEmail] Email non envoyé:', emailResult.error)
    }

    revalidatePath('/admin/parametres/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[updateUserEmail] Erreur:', error)
    return { success: false, error: error.message }
  }
}
