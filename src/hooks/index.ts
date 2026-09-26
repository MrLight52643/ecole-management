/**
 * Hooks personnalisés pour l'application
 *
 * ⚠️ IMPORTANT : Ces hooks ne fonctionnent QUE dans les Client Components
 *
 * Architecture recommandée :
 * - Server Components / Server Actions → Utiliser directement les fonctions avec cache()
 * - Client Components → Utiliser ces hooks
 */

export { useAuthClient, useIsAuthenticated } from './use-auth-client'
export {
  useOrganisationClient,
  useIsAdminClient,
} from './use-organisation-client'
export { useUrlFilter, useFiltersReset } from './use-url-filter'
export { useDevoirsAutoVus } from './use-devoirs-auto-vus'
export { usePersistedState } from './use-persisted-state'
