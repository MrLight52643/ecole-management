'use server'

import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

/**
 * Récupère l'organisation_id de l'utilisateur connecté
 * Retourne NULL si l'utilisateur est un super-admin avec accès à toutes les organisations
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP au lieu de ~50
 */
export const getCurrentUserOrganisationId = cache(async (): Promise<string | null | undefined> => {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return undefined
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('organisation_id')
    .eq('user_id', user.id)
    .maybeSingle()

  return accountData?.organisation_id ?? undefined
})

/**
 * Vérifie si l'utilisateur est admin
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP
 */
export const isAdmin = cache(async (): Promise<boolean> => {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return false
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('role, roles, active_role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!accountData) {
    return false
  }

  return (
    accountData.role === 'admin' ||
    accountData.roles?.includes('admin') ||
    accountData.active_role === 'admin'
  )
})

/**
 * Récupère le type d'organisation de l'utilisateur connecté
 * Retourne 'coran' si l'organisation contient 'Coran', 'arabe' si contient 'Arabe', null sinon
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP
 */
export const getCurrentUserOrganisationType = cache(async (): Promise<'coran' | 'arabe' | null> => {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return null
  }

  const { data: accountData } = await supabase
    .from('professeur_accounts')
    .select('organisation_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!accountData?.organisation_id) {
    return null
  }

  const { data: orgData } = await supabase
    .from('organisations')
    .select('nom')
    .eq('id', accountData.organisation_id)
    .maybeSingle()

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
})
