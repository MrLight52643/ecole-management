'use server'

import { cache } from 'react'
import { auth } from '@/lib/auth/auth'
import { queryOne } from '@/lib/db'

/**
 * Récupère l'organisation_id de l'utilisateur connecté
 * Retourne NULL si l'utilisateur est un super-admin avec accès à toutes les organisations
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP au lieu de ~50
 */
export const getCurrentUserOrganisationId = cache(async (): Promise<string | null | undefined> => {
  const session = await auth()

  if (!session?.user?.id) {
    return undefined
  }

  const accountData = await queryOne<{ organisation_id: string | null }>(
    'SELECT organisation_id FROM professeur_accounts WHERE user_id = $1',
    [session.user.id]
  )

  return accountData?.organisation_id ?? undefined
})

/**
 * Vérifie si l'utilisateur est admin
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP
 */
export const isAdmin = cache(async (): Promise<boolean> => {
  const session = await auth()

  if (!session?.user?.id) {
    return false
  }

  const accountData = await queryOne<{ role: string; roles: string[] | null; active_role: string | null }>(
    'SELECT role, roles, active_role FROM professeur_accounts WHERE user_id = $1',
    [session.user.id]
  )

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
  const session = await auth()

  if (!session?.user?.id) {
    return null
  }

  const accountData = await queryOne<{ organisation_id: string | null }>(
    'SELECT organisation_id FROM professeur_accounts WHERE user_id = $1',
    [session.user.id]
  )

  if (!accountData?.organisation_id) {
    return null
  }

  const orgData = await queryOne<{ nom: string }>(
    'SELECT nom FROM organisations WHERE id = $1',
    [accountData.organisation_id]
  )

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
