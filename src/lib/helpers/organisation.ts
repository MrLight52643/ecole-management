'use server'

import { createClient } from '@/lib/supabase/server'

/**
 * Récupère l'organisation_id de l'utilisateur connecté
 * Retourne NULL si l'utilisateur est un super-admin avec accès à toutes les organisations
 */
export async function getCurrentUserOrganisationId(): Promise<string | null | undefined> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return undefined
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('organisation_id')
    .eq('user_id', user.id)
    .single()

  return accountData?.organisation_id ?? undefined
}

/**
 * Vérifie si l'utilisateur est admin
 */
export async function isAdmin(): Promise<boolean> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return false
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('role, roles, active_role')
    .eq('user_id', user.id)
    .single()

  if (!accountData) {
    return false
  }

  return (
    accountData.role === 'admin' ||
    accountData.roles?.includes('admin') ||
    accountData.active_role === 'admin'
  )
}

/**
 * Récupère le type d'organisation de l'utilisateur connecté
 * Retourne 'coran' si l'organisation contient 'Coran', 'arabe' si contient 'Arabe', null sinon
 */
export async function getCurrentUserOrganisationType(): Promise<'coran' | 'arabe' | null> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return null
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('organisation_id')
    .eq('user_id', user.id)
    .single()

  if (!accountData?.organisation_id) {
    return null
  }

  const { data: orgData } = await supabase
    .from('organisations')
    .select('nom')
    .eq('id', accountData.organisation_id)
    .single()

  if (!orgData?.nom) {
    return null
  }

  const nomLower = orgData.nom.toLowerCase()
  if (nomLower.includes('qoran') || nomLower.includes('coran')) {
    return 'coran'
  }
  if (nomLower.includes('arabe')) {
    return 'arabe'
  }

  return null
}
