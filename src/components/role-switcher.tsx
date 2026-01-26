'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { getUserRoles, switchActiveRole } from '@/lib/actions/multi-roles'
import {
  type UserRole,
  getRoleDashboardUrl,
  getRoleLabel,
  getRoleIcon,
} from '@/lib/utils/role-utils'
import { logger } from '@/lib/utils/logger';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { ChevronDown, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

type RoleSwitcherProps = {
  compact?: boolean
}

export default function RoleSwitcher({ compact = false }: RoleSwitcherProps) {
  const router = useRouter()
  const { update } = useSession()
  const [roles, setRoles] = useState<UserRole[]>([])
  const [activeRole, setActiveRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadRoles()
  }, [])

  const loadRoles = async () => {
    const result = await getUserRoles()
    if (result.success && result.roles) {
      setRoles(result.roles)
      setActiveRole(result.activeRole || null)
    }
  }

  const handleRoleSwitch = async (newRole: UserRole) => {
    logger.log('[RoleSwitcher] 🔄 handleRoleSwitch DÉBUT - Rôle demandé:', newRole)
    logger.log('[RoleSwitcher] Rôle actif actuel:', activeRole)

    if (newRole === activeRole) {
      logger.log('[RoleSwitcher] ⚠️ Même rôle, abandon')
      return
    }

    logger.log('[RoleSwitcher] 1. setLoading(true)')
    setLoading(true)

    logger.log('[RoleSwitcher] 2. Appel switchActiveRole...')
    const startTime = Date.now()
    const result = await switchActiveRole(newRole)
    logger.log('[RoleSwitcher] switchActiveRole terminé en', Date.now() - startTime, 'ms')
    logger.log('[RoleSwitcher] Résultat:', result)

    if (result.success) {
      logger.log('[RoleSwitcher] ✅ Succès - Mise à jour session')

      // Mettre à jour la session NextAuth avec le nouveau rôle
      await update({ role: newRole })

      setActiveRole(newRole)
      toast.success(`Interface changée vers ${getRoleLabel(newRole)}`)

      // Rediriger vers le dashboard correspondant
      const dashboardUrl = getRoleDashboardUrl(newRole)
      logger.log('[RoleSwitcher] 3. Redirection vers:', dashboardUrl)
      window.location.href = dashboardUrl // Hard redirect pour forcer le rechargement
    } else {
      logger.log('[RoleSwitcher] ❌ Échec:', result.error)
      toast.error(result.error || 'Erreur lors du changement de rôle')
      logger.log('[RoleSwitcher] 4. setLoading(false)')
      setLoading(false)
    }
  }

  // Si l'utilisateur n'a qu'un seul rôle, ne pas afficher le switcher
  if (roles.length <= 1) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={compact ? "ghost" : "outline"}
          size={compact ? "sm" : "default"}
          className={compact
            ? "h-9 w-9 p-0"
            : "w-full justify-between bg-white/10 hover:bg-white/20 border-white/20 text-white"
          }
          disabled={loading}
          title={compact ? (activeRole ? getRoleLabel(activeRole) : 'Changer de rôle') : undefined}
        >
          {compact ? (
            loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <span className="text-lg">{getRoleIcon(activeRole || 'admin')}</span>
            )
          ) : (
            <>
              <span className="flex items-center gap-2">
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <span>{getRoleIcon(activeRole || 'admin')}</span>
                )}
                {activeRole ? getRoleLabel(activeRole) : 'Choisir un rôle'}
              </span>
              <ChevronDown className="h-4 w-4 ml-2" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Changer d'interface</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {roles.map((role) => (
          <DropdownMenuItem
            key={role}
            onClick={() => handleRoleSwitch(role)}
            disabled={role === activeRole || loading}
            className="cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span>{getRoleIcon(role)}</span>
              <span>{getRoleLabel(role)}</span>
              {role === activeRole && (
                <span className="ml-auto text-xs text-green-600">● Actif</span>
              )}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
