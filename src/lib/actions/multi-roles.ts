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
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier que l'utilisateur possède ce rôle
    const { roles } = await getUserRoles()
    if (!roles || !roles.includes(newRole)) {
      return { success: false, error: 'Vous ne possédez pas ce rôle' }
    }

    // Appeler la fonction SQL set_active_role()
    // @ts-expect-error - Les types RPC générés automatiquement sont parfois incomplets
    const { data, error } = await supabase.rpc('set_active_role', {
      new_active_role: newRole,
    })

    if (error) {
      console.error('[switchActiveRole] Erreur RPC set_active_role:', error)
      return { success: false, error: error.message }
    }

    if (!data) {
      return { success: false, error: 'Impossible de changer le rôle actif' }
    }

    // Revalider toutes les pages pour forcer le rechargement
    revalidatePath('/', 'layout')

    return { success: true }
  } catch (error: any) {
    console.error('[switchActiveRole] Erreur:', error)
    return { success: false, error: error.message }
  }
}
