'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

import type { UserRole } from '@/lib/utils/role-utils'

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
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: 'Non authentifié' }
    }

    // Appeler la fonction SQL get_user_roles()
    const { data: rolesData, error: rolesError } = await supabase.rpc('get_user_roles')

    if (rolesError) {
      console.error('[getUserRoles] Erreur RPC get_user_roles:', rolesError)
      return { success: false, error: rolesError.message }
    }

    // Appeler la fonction SQL get_active_role()
    const { data: activeRoleData, error: activeRoleError } = await supabase.rpc('get_active_role')

    if (activeRoleError) {
      console.error('[getUserRoles] Erreur RPC get_active_role:', activeRoleError)
      return { success: false, error: activeRoleError.message }
    }

    const roles = (rolesData as string[]) || []
    const activeRole = (activeRoleData as UserRole) || null

    return {
      success: true,
      roles: roles as UserRole[],
      activeRole,
    }
  } catch (error: any) {
    console.error('[getUserRoles] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Change le rôle actif de l'utilisateur
 */
export async function switchActiveRole(
  newRole: UserRole
): Promise<{ success: boolean; error?: string }> {
  console.log('[switchActiveRole] 🔄 DÉBUT - Changement vers:', newRole)
  const startTime = Date.now()

  try {
    console.log('[switchActiveRole] 1. Création client Supabase...')
    const supabase = await createClient()

    console.log('[switchActiveRole] 2. Récupération utilisateur...')
    const {
      data: { user },
    } = await supabase.auth.getUser()
    console.log('[switchActiveRole] User:', user?.email || 'Non connecté', 'ID:', user?.id)

    if (!user) {
      console.log('[switchActiveRole] ❌ Non authentifié')
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier que l'utilisateur possède ce rôle
    console.log('[switchActiveRole] 3. Vérification des rôles disponibles...')
    const { roles, activeRole } = await getUserRoles()
    console.log('[switchActiveRole] Rôles disponibles:', roles)
    console.log('[switchActiveRole] Rôle actif actuel:', activeRole)

    if (!roles || !roles.includes(newRole)) {
      console.log('[switchActiveRole] ❌ Rôle non possédé:', newRole)
      return { success: false, error: 'Vous ne possédez pas ce rôle' }
    }

    // Appeler la fonction SQL set_active_role()
    console.log('[switchActiveRole] 4. Appel RPC set_active_role avec:', newRole)
    const rpcStart = Date.now()
    const { data, error } = await supabase.rpc('set_active_role', {
      new_active_role: newRole,
    })
    console.log('[switchActiveRole] RPC terminé en', Date.now() - rpcStart, 'ms')
    console.log('[switchActiveRole] RPC data:', data, 'error:', error?.message)

    if (error) {
      console.error('[switchActiveRole] ❌ Erreur RPC set_active_role:', error)
      return { success: false, error: error.message }
    }

    if (!data) {
      console.log('[switchActiveRole] ❌ RPC retourné false')
      return { success: false, error: 'Impossible de changer le rôle actif' }
    }

    // Revalider toutes les pages pour forcer le rechargement
    console.log('[switchActiveRole] 5. Revalidation des pages...')
    revalidatePath('/', 'layout')

    const totalTime = Date.now() - startTime
    console.log('[switchActiveRole] ✅ SUCCÈS en', totalTime, 'ms')
    return { success: true }
  } catch (error: any) {
    console.error('[switchActiveRole] ❌ EXCEPTION:', error)
    return { success: false, error: error.message }
  }
}
