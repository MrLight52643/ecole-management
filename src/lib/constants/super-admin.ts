/**
 * Super-admin : compte admin unique affranchi du cloisonnement par organisation.
 *
 * Il ne voit pas les deux filieres simultanement : il bascule d'une organisation
 * a l'autre via le selecteur (cookie ORG_ACTIVE_COOKIE), toutes les requetes
 * restant cloisonnees sur l'organisation active.
 */
export const SUPER_ADMIN_EMAIL = 'oka26989@gmail.com'

export const ORG_ACTIVE_COOKIE = 'org-active'

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type OrganisationOption = { id: string; nom: string }
