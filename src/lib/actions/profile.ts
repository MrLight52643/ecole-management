'use server'

import { auth } from '@/lib/auth/auth'
import { query, queryOne, execute } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { logger } from '@/lib/utils/logger'
import { hashPassword } from '@/lib/utils/password'
import bcrypt from 'bcryptjs'

/**
 * Récupère les informations du profil utilisateur
 */
export async function getUserProfile(): Promise<{
  success: boolean
  data?: {
    email: string
    role: string
    professeur?: {
      nom: string
      prenom: string
      telephone: string | null
      email: string
    } | null
    parent?: {
      nom: string
      prenom: string
      telephone: string | null
    } | null
  }
  error?: string
}> {
  try {
    // Récupérer l'utilisateur connecté via NextAuth
    const session = await auth()
    logger.log('[getUserProfile] 1. Session:', session?.user?.email)

    if (!session?.user?.id) {
      logger.log('[getUserProfile] ❌ Non authentifié')
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer l'utilisateur et son compte
    const user = await queryOne<{
      id: string
      email: string
      raw_user_meta_data: Record<string, unknown> | null
    }>(
      'SELECT id, email, raw_user_meta_data FROM users WHERE id = $1',
      [session.user.id]
    )

    if (!user) {
      return { success: false, error: 'Utilisateur non trouvé' }
    }

    // Récupérer le compte professeur_accounts
    logger.log('[getUserProfile] 2. Récupération compte pour user_id:', user.id)
    const account = await queryOne<{
      role: string
      roles: string[] | null
      active_role: string | null
      professeur_id: string | null
    }>(
      'SELECT role, roles, active_role, professeur_id FROM professeur_accounts WHERE user_id = $1',
      [user.id]
    )

    logger.log('[getUserProfile] Account:', account)

    if (!account) {
      logger.log('[getUserProfile] ❌ Compte introuvable')
      return { success: false, error: 'Compte introuvable' }
    }

    // Déterminer le rôle actif
    const activeRole = account.active_role || account.roles?.[0] || account.role
    logger.log('[getUserProfile] 3. Rôle actif:', activeRole, 'professeur_id:', account.professeur_id)

    // Si professeur, récupérer ses données métier
    let professeurData = null
    if (activeRole === 'professeur' || account.roles?.includes('professeur')) {
      logger.log('[getUserProfile] 4. Utilisateur est professeur')

      if (account.professeur_id) {
        logger.log('[getUserProfile] 5a. Récupération fiche professeur:', account.professeur_id)
        const professeur = await queryOne<{
          nom: string
          prenom: string
          telephone: string | null
          email: string
        }>(
          'SELECT nom, prenom, telephone, email FROM professeurs WHERE id = $1',
          [account.professeur_id]
        )

        logger.log('[getUserProfile] Professeur trouvé:', professeur)
        professeurData = professeur
      } else {
        logger.log('[getUserProfile] 5b. Fallback user_metadata')
        const metadata = user.raw_user_meta_data || {}
        professeurData = {
          nom: (metadata.nom as string) || '',
          prenom: (metadata.prenom as string) || '',
          telephone: (metadata.telephone as string) || null,
          email: user.email,
        }
        logger.log('[getUserProfile] professeurData fallback:', professeurData)
      }
    }

    // Si parent, récupérer les données depuis user_metadata
    let parentData = null
    if (activeRole === 'parent' || account.roles?.includes('parent')) {
      const metadata = user.raw_user_meta_data || {}
      parentData = {
        nom: (metadata.nom as string) || '',
        prenom: (metadata.prenom as string) || '',
        telephone: (metadata.telephone as string) || null,
      }
    }

    const result = {
      success: true,
      data: {
        email: user.email,
        role: activeRole,
        professeur: professeurData,
        parent: parentData,
      },
    }

    logger.log('[getUserProfile] ✅ Résultat final:', {
      email: user.email,
      role: activeRole,
      hasProfesseur: !!professeurData,
      hasParent: !!parentData,
    })

    return result
  } catch (error: unknown) {
    logger.error('[getUserProfile] ❌ Exception:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}

/**
 * Modifie le mot de passe de l'utilisateur
 */
export async function updatePassword(data: {
  currentPassword: string
  newPassword: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    // Récupérer l'utilisateur connecté via NextAuth
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer le hash du mot de passe actuel
    const user = await queryOne<{ encrypted_password: string }>(
      'SELECT encrypted_password FROM users WHERE id = $1',
      [session.user.id]
    )

    if (!user) {
      return { success: false, error: 'Utilisateur non trouvé' }
    }

    // Vérifier le mot de passe actuel
    const isValid = await bcrypt.compare(data.currentPassword, user.encrypted_password)
    if (!isValid) {
      return { success: false, error: 'Mot de passe actuel incorrect' }
    }

    // Hasher et mettre à jour le nouveau mot de passe
    const hashedPassword = await hashPassword(data.newPassword)
    await execute(
      'UPDATE users SET encrypted_password = $1, updated_at = NOW() WHERE id = $2',
      [hashedPassword, session.user.id]
    )

    return { success: true }
  } catch (error: unknown) {
    logger.error('[updatePassword] Erreur:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}

/**
 * Modifie les informations du professeur (nom, prénom, téléphone)
 */
export async function updateProfesseurProfile(data: {
  nom: string
  prenom: string
  telephone: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    // Récupérer l'utilisateur connecté via NextAuth
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer le compte professeur_accounts
    const account = await queryOne<{ professeur_id: string | null }>(
      'SELECT professeur_id FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Compte professeur introuvable' }
    }

    // Mettre à jour les données du professeur
    await execute(
      `UPDATE professeurs
       SET nom = $1, prenom = $2, telephone = $3, updated_at = $4
       WHERE id = $5`,
      [data.nom, data.prenom, data.telephone || null, new Date().toISOString(), account.professeur_id]
    )

    // Revalider les pages concernées
    revalidatePath('/prof/parametres')
    revalidatePath('/prof/dashboard')

    return { success: true }
  } catch (error: unknown) {
    logger.error('[updateProfesseurProfile] Erreur:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}

/**
 * Modifie les informations du parent (nom, prénom, téléphone)
 */
export async function updateParentProfile(data: {
  nom: string
  prenom: string
  telephone: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    // Récupérer l'utilisateur connecté via NextAuth
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier que c'est bien un parent
    const account = await queryOne<{
      roles: string[] | null
      role: string
      active_role: string | null
    }>(
      'SELECT roles, role, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    const activeRole = account?.active_role || account?.roles?.[0] || account?.role

    if (activeRole !== 'parent' && !account?.roles?.includes('parent')) {
      return { success: false, error: 'Cette action est réservée aux parents' }
    }

    // Mettre à jour les raw_user_meta_data dans la table users
    const user = await queryOne<{ raw_user_meta_data: Record<string, unknown> | null }>(
      'SELECT raw_user_meta_data FROM users WHERE id = $1',
      [session.user.id]
    )

    const currentMetadata = user?.raw_user_meta_data || {}
    const newMetadata = {
      ...currentMetadata,
      nom: data.nom,
      prenom: data.prenom,
      telephone: data.telephone || null,
    }

    await execute(
      'UPDATE users SET raw_user_meta_data = $1, updated_at = NOW() WHERE id = $2',
      [JSON.stringify(newMetadata), session.user.id]
    )

    // Revalider les pages concernées
    revalidatePath('/parent/parametres')
    revalidatePath('/parent/dashboard')

    return { success: true }
  } catch (error: unknown) {
    logger.error('[updateParentProfile] Erreur:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}
