'use client'

import { useEffect, useState } from 'react'
import { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

/**
 * Hook pour récupérer l'utilisateur connecté côté CLIENT
 *
 * ⚠️ IMPORTANT : Ce hook ne doit être utilisé QUE dans les Client Components
 * Pour les Server Components et Server Actions, utilisez createClient() + cache()
 *
 * @example
 * ```tsx
 * 'use client'
 *
 * function MyComponent() {
 *   const { user, loading, error } = useAuthClient()
 *
 *   if (loading) return <div>Chargement...</div>
 *   if (error) return <div>Erreur: {error}</div>
 *   if (!user) return <div>Non connecté</div>
 *
 *   return <div>Bonjour {user.email}</div>
 * }
 * ```
 */
export function useAuthClient() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()

    // Récupération initiale
    const getUser = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser()

        if (error) {
          setError(error.message)
          setUser(null)
        } else {
          setUser(user)
          setError(null)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur inconnue')
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    getUser()

    // Écoute des changements d'authentification
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  return { user, loading, error }
}

/**
 * Hook pour vérifier si l'utilisateur est connecté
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
 *   return <div>Contenu protégé</div>
 * }
 * ```
 */
export function useIsAuthenticated() {
  const { user, loading } = useAuthClient()

  return {
    isAuthenticated: !!user,
    loading,
    user,
  }
}
