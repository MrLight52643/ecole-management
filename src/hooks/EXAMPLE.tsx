/**
 * EXEMPLES D'UTILISATION DES HOOKS
 *
 * Ces exemples montrent comment utiliser les hooks dans différents contextes.
 * Copiez-collez ces patterns dans vos composants client.
 */

'use client'

import { useAuthClient, useOrganisationClient, useIsAdminClient } from '@/hooks'
import { Button } from '@/components/ui/button'

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 1 : Menu utilisateur simple
// ═══════════════════════════════════════════════════════════════════════════

export function SimpleUserMenu() {
  const { user, loading, error } = useAuthClient()

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>
  }

  if (error) {
    return <div className="text-red-500">Erreur: {error}</div>
  }

  if (!user) {
    return (
      <Button asChild>
        <a href="/login">Se connecter</a>
      </Button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-700">{user.email}</span>
      <Button variant="outline" size="sm" asChild>
        <a href="/logout">Déconnexion</a>
      </Button>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 2 : Badge d'organisation
// ═══════════════════════════════════════════════════════════════════════════

export function OrganisationBadge() {
  const { orgType, loading } = useOrganisationClient()

  if (loading) return null

  if (!orgType) {
    return (
      <div className="text-xs text-gray-500">
        Aucune organisation
      </div>
    )
  }

  return (
    <div
      className={`
        inline-flex items-center px-2 py-1 rounded text-xs font-medium
        ${orgType === 'coran' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}
      `}
    >
      {orgType === 'coran' ? '📖 Filière Coran' : '🔤 Filière Arabe'}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 3 : Contenu conditionnel basé sur le rôle
// ═══════════════════════════════════════════════════════════════════════════

export function AdminOnlySection({ children }: { children: React.ReactNode }) {
  const { isUserAdmin, loading } = useIsAdminClient()

  if (loading) {
    return <div className="animate-pulse h-20 bg-gray-100 rounded" />
  }

  if (!isUserAdmin) {
    return (
      <div className="border border-yellow-300 bg-yellow-50 p-4 rounded">
        <p className="text-sm text-yellow-800">
          ⚠️ Cette section est réservée aux administrateurs
        </p>
      </div>
    )
  }

  return <>{children}</>
}

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 4 : Dashboard avec contexte complet
// ═══════════════════════════════════════════════════════════════════════════

export function DashboardHeader() {
  const { user, loading: authLoading } = useAuthClient()
  const { orgId, orgType, loading: orgLoading } = useOrganisationClient()
  const { isUserAdmin, loading: adminLoading } = useIsAdminClient()

  const isLoading = authLoading || orgLoading || adminLoading

  if (isLoading) {
    return (
      <div className="space-y-2">
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
        <div className="h-4 bg-gray-100 rounded animate-pulse w-2/3" />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">
        {isUserAdmin ? '👑 Dashboard Admin' : '📊 Dashboard'}
      </h1>
      <div className="flex items-center gap-4 text-sm text-gray-600">
        <span>Connecté: {user?.email}</span>
        {orgType && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            Organisation: {orgType}
          </span>
        )}
        {orgId && (
          <span className="text-xs text-gray-400">ID: {orgId.slice(0, 8)}...</span>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 5 : Protection de page complète
// ═══════════════════════════════════════════════════════════════════════════

export function ProtectedPageWrapper({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthClient()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-600">Vérification de l'authentification...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    // En production, utilisez un vrai redirect
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-4 max-w-md">
          <h2 className="text-2xl font-bold text-gray-900">Accès restreint</h2>
          <p className="text-gray-600">Vous devez être connecté pour accéder à cette page.</p>
          <Button asChild size="lg">
            <a href="/login">Se connecter</a>
          </Button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

// ═══════════════════════════════════════════════════════════════════════════
// EXEMPLE 6 : Composant hybride avec données en temps réel
// ═══════════════════════════════════════════════════════════════════════════

export function RealtimeUserStatus() {
  const { user, loading } = useAuthClient()
  const { orgType } = useOrganisationClient()

  // ✅ Le hook useAuthClient écoute les changements d'auth en temps réel
  // Donc ce composant se met à jour automatiquement lors du login/logout

  if (loading) {
    return <StatusIndicator status="loading" />
  }

  if (!user) {
    return <StatusIndicator status="offline" text="Déconnecté" />
  }

  return (
    <StatusIndicator
      status="online"
      text={`Connecté ${orgType ? `(${orgType})` : ''}`}
    />
  )
}

// Composant utilitaire
function StatusIndicator({
  status,
  text,
}: {
  status: 'online' | 'offline' | 'loading'
  text?: string
}) {
  const colors = {
    online: 'bg-green-500',
    offline: 'bg-gray-400',
    loading: 'bg-yellow-500',
  }

  return (
    <div className="flex items-center gap-2">
      <div className={`w-2 h-2 rounded-full ${colors[status]}`} />
      {text && <span className="text-xs text-gray-600">{text}</span>}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// ⚠️ ANTI-PATTERN : N'utilisez PAS les hooks dans les Server Actions
// ═══════════════════════════════════════════════════════════════════════════

/*
// ❌ CECI NE FONCTIONNE PAS
'use server'

import { useAuthClient } from '@/hooks'

export async function getEleves() {
  const { user } = useAuthClient()  // ❌ ERREUR : Hooks interdits !
  // ...
}

// ✅ À LA PLACE, FAITES CECI
'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation'

export async function getEleves() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const orgId = await getCurrentUserOrganisationId()  // ✅ Cache automatique !
  // ...
}
*/
