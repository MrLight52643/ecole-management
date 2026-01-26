'use server'

import { auth } from '@/lib/auth/auth'
import { query, queryOne, execute } from '@/lib/db'
import { revalidatePath } from 'next/cache'

import type { UserRole } from '@/lib/utils/role-utils'
import { logger } from '@/lib/utils/logger';

/**
 * Récupère tous les rôles de l'utilisateur connecté
 */
export async function getUserRoles(): Promise<{
  success: boolean
  roles?: UserRole[]
  activeRole?: UserRole | null
  error?: string
}> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer les rôles et le rôle actif depuis professeur_accounts
    const account = await queryOne<{
      roles: string[] | null
      role: string
      active_role: string | null
    }>(
      'SELECT roles, role, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    )

    if (!account) {
      return { success: false, error: 'Compte non trouvé' }
    }

    const roles = account.roles || [account.role]
    const activeRole = account.active_role || account.roles?.[0] || account.role

    return {
      success: true,
      roles: roles as UserRole[],
      activeRole: activeRole as UserRole,
    }
  } catch (error: unknown) {
    logger.error('[getUserRoles] Erreur:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}

/**
 * Change le rôle actif de l'utilisateur
 */
export async function switchActiveRole(
  newRole: UserRole
): Promise<{ success: boolean; error?: string }> {
  logger.log('[switchActiveRole] 🔄 DÉBUT - Changement vers:', newRole)
  const startTime = Date.now()

  try {
    const session = await auth()
    logger.log('[switchActiveRole] User:', session?.user?.email || 'Non connecté', 'ID:', session?.user?.id)

    if (!session?.user?.id) {
      logger.log('[switchActiveRole] ❌ Non authentifié')
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier que l'utilisateur possède ce rôle
    logger.log('[switchActiveRole] 3. Vérification des rôles disponibles...')
    const { roles, activeRole } = await getUserRoles()
    logger.log('[switchActiveRole] Rôles disponibles:', roles)
    logger.log('[switchActiveRole] Rôle actif actuel:', activeRole)

    if (!roles || !roles.includes(newRole)) {
      logger.log('[switchActiveRole] ❌ Rôle non possédé:', newRole)
      return { success: false, error: 'Vous ne possédez pas ce rôle' }
    }

    // Mettre à jour le rôle actif
    logger.log('[switchActiveRole] 4. Mise à jour active_role:', newRole)
    const updateStart = Date.now()
    const result = await execute(
      'UPDATE professeur_accounts SET active_role = $1 WHERE user_id = $2',
      [newRole, session.user.id]
    )
    logger.log('[switchActiveRole] Update terminé en', Date.now() - updateStart, 'ms')

    if (result.rowCount === 0) {
      logger.log('[switchActiveRole] ❌ Aucune ligne mise à jour')
      return { success: false, error: 'Impossible de changer le rôle actif' }
    }

    // Revalider toutes les pages pour forcer le rechargement
    logger.log('[switchActiveRole] 5. Revalidation des pages...')
    revalidatePath('/', 'layout')

    const totalTime = Date.now() - startTime
    logger.log('[switchActiveRole] ✅ SUCCÈS en', totalTime, 'ms')
    return { success: true }
  } catch (error: unknown) {
    logger.error('[switchActiveRole] ❌ EXCEPTION:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' }
  }
}
