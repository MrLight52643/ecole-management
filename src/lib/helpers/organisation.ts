'use server'

import { cache } from 'react'
import { cookies } from 'next/headers'
import { auth } from '@/lib/auth/auth'
import { queryOne } from '@/lib/db'
import { SUPER_ADMIN_EMAIL, ORG_ACTIVE_COOKIE, UUID_REGEX } from '@/lib/constants/super-admin'

/**
 * Vérifie si l'utilisateur connecté est le super-admin (compte unique).
 *
 * Le privilège est limité à l'interface admin : sur ses rôles prof / parent,
 * le compte reste cloisonné sur l'organisation à laquelle il est rattaché.
 */
export const isSuperAdmin = cache(async (): Promise<boolean> => {
  const session = await auth()
  const email = session?.user?.email

  return (
    !!email &&
    email.toLowerCase() === SUPER_ADMIN_EMAIL &&
    session?.user?.role === 'admin'
  )
})

/**
 * Organisation choisie par le super-admin via le sélecteur.
 * Retourne null si aucun choix valide : l'appelant retombe sur l'organisation du compte.
 */
const getOrganisationChoisie = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies()
  const orgId = cookieStore.get(ORG_ACTIVE_COOKIE)?.value

  if (!orgId || !UUID_REGEX.test(orgId)) {
    return null
  }

  const org = await queryOne<{ id: string }>(
    'SELECT id FROM organisations WHERE id = $1',
    [orgId]
  )

  return org?.id ?? null
})

/**
 * Récupère l'organisation_id de l'utilisateur connecté
 *
 * ⚡ Optimisé avec React cache() : 1 exécution par requête HTTP au lieu de ~50
 */
export const getCurrentUserOrganisationId = cache(async (): Promise<string | null | undefined> => {
  const session = await auth()

  if (!session?.user?.id) {
    return undefined
  }

  // Le super-admin n'est pas cloisonné sur son organisation : il choisit la filière active
  if (await isSuperAdmin()) {
    const organisationChoisie = await getOrganisationChoisie()
    if (organisationChoisie) {
      return organisationChoisie
    }
  }

  // En rôle prof, la filière est celle de la fiche prof : un même compte peut être
  // parent dans une filière et professeur dans l'autre
  const accountData = await queryOne<{ organisation_id: string | null }>(
    `SELECT COALESCE(CASE WHEN $2 = 'professeur' THEN p.organisation_id END, pa.organisation_id) AS organisation_id
     FROM professeur_accounts pa
     LEFT JOIN professeurs p ON p.id = pa.professeur_id
     WHERE pa.user_id = $1`,
    [session.user.id, session.user.role]
  )

  return accountData?.organisation_id ?? undefined
})

/**
 * Récupère l'organisation_id de l'utilisateur connecté, ou échoue.
 *
 * À utiliser dans toute requête qui doit être cloisonnée : sans organisation,
 * la requête doit échouer plutôt que renvoyer les données des deux filières.
 */
export const requireOrganisationId = cache(async (): Promise<string> => {
  const organisationId = await getCurrentUserOrganisationId()

  if (!organisationId) {
    throw new Error("Aucune organisation associée à ce compte")
  }

  return organisationId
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
  const orgId = await getCurrentUserOrganisationId()

  if (!orgId) {
    return null
  }

  const orgData = await queryOne<{ nom: string }>(
    'SELECT nom FROM organisations WHERE id = $1',
    [orgId]
  )

  return typeDepuisNom(orgData?.nom)
})

/**
 * Type de la filière d'un élève (et non de l'utilisateur connecté) :
 * un parent peut avoir des enfants dans une autre filière que celle de son compte.
 */
export const getEleveOrganisationType = cache(async (eleveId: string): Promise<'coran' | 'arabe' | null> => {
  const orgData = await queryOne<{ nom: string }>(
    `SELECT o.nom FROM eleves e JOIN organisations o ON o.id = e.organisation_id WHERE e.id = $1`,
    [eleveId]
  )

  return typeDepuisNom(orgData?.nom)
})

function typeDepuisNom(nom: string | undefined): 'coran' | 'arabe' | null {
  if (!nom) {
    return null
  }

  const nomLower = nom.toLowerCase()
  if (nomLower.includes('qoran') || nomLower.includes('coran')) {
    return 'coran'
  }
  if (nomLower.includes('arabe')) {
    return 'arabe'
  }

  return null
}
