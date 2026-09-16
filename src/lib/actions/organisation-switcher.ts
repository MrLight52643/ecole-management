'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { query, queryOne } from '@/lib/db'
import { isSuperAdmin, getCurrentUserOrganisationId } from '@/lib/helpers/organisation'
import { ORG_ACTIVE_COOKIE, UUID_REGEX, type OrganisationOption } from '@/lib/constants/super-admin'
import { logger } from '@/lib/utils/logger'

/**
 * Liste des filières disponibles pour le sélecteur du super-admin.
 * Retourne une liste vide pour tout autre compte : le sélecteur reste masqué.
 */
export async function getOrganisationsDisponibles(): Promise<{
  organisations: OrganisationOption[]
  organisationActive: string | null
}> {
  if (!(await isSuperAdmin())) {
    return { organisations: [], organisationActive: null }
  }

  const organisations = await query<OrganisationOption>(
    'SELECT id, nom FROM organisations ORDER BY nom ASC'
  )

  return {
    organisations,
    organisationActive: (await getCurrentUserOrganisationId()) ?? null,
  }
}

/**
 * Bascule la filière active du super-admin.
 * La garde est côté serveur : un cookie forgé par un autre compte n'a aucun effet.
 */
export async function switchOrganisation(
  organisationId: string
): Promise<{ success: boolean; error?: string }> {
  if (!(await isSuperAdmin())) {
    return { success: false, error: 'Non autorisé' }
  }

  if (!UUID_REGEX.test(organisationId)) {
    return { success: false, error: 'Organisation introuvable' }
  }

  const organisation = await queryOne<{ id: string; nom: string }>(
    'SELECT id, nom FROM organisations WHERE id = $1',
    [organisationId]
  )

  if (!organisation) {
    return { success: false, error: 'Organisation introuvable' }
  }

  const cookieStore = await cookies()
  cookieStore.set(ORG_ACTIVE_COOKIE, organisation.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60,
    path: '/',
  })

  logger.warn(`[SUPER_ADMIN] Bascule vers l'organisation ${organisation.nom}`)

  revalidatePath('/', 'layout')
  return { success: true }
}
