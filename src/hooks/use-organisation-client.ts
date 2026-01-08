'use client'

import { useEffect, useState } from 'react'
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType, isAdmin } from '@/lib/helpers/organisation'
import { useAuthClient } from './use-auth-client'

/**
 * Hook pour récupérer l'organisation de l'utilisateur côté CLIENT
 *
 * ⚠️ IMPORTANT : Ce hook ne doit être utilisé QUE dans les Client Components
 * Pour les Server Components et Server Actions, appelez directement getCurrentUserOrganisationId()
 *
 * ✅ Utilise automatiquement le cache React pour optimiser les requêtes
 *
 * @example
 * ```tsx
 * 'use client'
 *
 * function MyComponent() {
 *   const { orgId, orgType, loading } = useOrganisationClient()
 *
 *   if (loading) return <div>Chargement...</div>
 *   if (!orgId) return <div>Aucune organisation</div>
 *
 *   return <div>Organisation: {orgId} ({orgType})</div>
 * }
 * ```
 */
export function useOrganisationClient() {
  const { user, loading: userLoading } = useAuthClient()
  const [orgId, setOrgId] = useState<string | null | undefined>(undefined)
  const [orgType, setOrgType] = useState<'coran' | 'arabe' | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (userLoading) return

    if (!user) {
      setOrgId(undefined)
      setOrgType(null)
      setLoading(false)
      return
    }

    const fetchOrgData = async () => {
      try {
        // ✅ Ces fonctions utilisent déjà cache() - pas de requêtes dupliquées !
        const [id, type] = await Promise.all([
          getCurrentUserOrganisationId(),
          getCurrentUserOrganisationType(),
        ])

        setOrgId(id)
        setOrgType(type)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur inconnue')
        setOrgId(undefined)
        setOrgType(null)
      } finally {
        setLoading(false)
      }
    }

    fetchOrgData()
  }, [user, userLoading])

  return { orgId, orgType, loading, error }
}

/**
 * Hook pour vérifier si l'utilisateur est admin côté CLIENT
 *
 * @example
 * ```tsx
 * 'use client'
 *
 * function AdminPanel() {
 *   const { isUserAdmin, loading } = useIsAdminClient()
 *
 *   if (loading) return <div>Chargement...</div>
 *   if (!isUserAdmin) return <div>Accès refusé</div>
 *
 *   return <div>Panneau admin</div>
 * }
 * ```
 */
export function useIsAdminClient() {
  const { user, loading: userLoading } = useAuthClient()
  const [isUserAdmin, setIsUserAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (userLoading) return

    if (!user) {
      setIsUserAdmin(false)
      setLoading(false)
      return
    }

    const checkAdmin = async () => {
      try {
        // ✅ Cette fonction utilise déjà cache() - pas de requêtes dupliquées !
        const adminStatus = await isAdmin()
        setIsUserAdmin(adminStatus)
      } catch (err) {
        setIsUserAdmin(false)
      } finally {
        setLoading(false)
      }
    }

    checkAdmin()
  }, [user, userLoading])

  return { isUserAdmin, loading }
}
