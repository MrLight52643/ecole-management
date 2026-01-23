'use client'

import { useSession } from 'next-auth/react'

/**
 * Hook pour recuperer l'utilisateur connecte cote CLIENT
 *
 * Utilise NextAuth useSession() en interne
 *
 * @example
 * ```tsx
 * 'use client'
 *
 * function MyComponent() {
 *   const { user, loading, isAuthenticated } = useAuthClient()
 *
 *   if (loading) return <div>Chargement...</div>
 *   if (!isAuthenticated) return <div>Non connecte</div>
 *
 *   return <div>Bonjour {user?.email}</div>
 * }
 * ```
 */
export function useAuthClient() {
  const { data: session, status } = useSession()

  return {
    user: session?.user || null,
    loading: status === 'loading',
    isAuthenticated: status === 'authenticated',
    error: null,
  }
}

/**
 * Hook simple pour verifier l'authentification
 *
 * @example
 * ```tsx
 * 'use client'
 *
 * function ProtectedComponent() {
 *   const { isAuthenticated, loading } = useIsAuthenticated()
 *
 *   if (loading) return <div>Chargement...</div>
 *   if (!isAuthenticated) return <Redirect to="/login" />
 *
 *   return <div>Contenu protege</div>
 * }
 * ```
 */
export function useIsAuthenticated() {
  const { status } = useSession()

  return {
    isAuthenticated: status === 'authenticated',
    loading: status === 'loading',
  }
}
