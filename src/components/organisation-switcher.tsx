'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { getOrganisationsDisponibles, switchOrganisation } from '@/lib/actions/organisation-switcher'
import type { OrganisationOption } from '@/lib/constants/super-admin'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Buildings, ArrowsClockwise } from '@phosphor-icons/react'
import { toast } from 'sonner'

export default function OrganisationSwitcher() {
  const router = useRouter()
  const [organisations, setOrganisations] = useState<OrganisationOption[]>([])
  const [organisationActive, setOrganisationActive] = useState<string | null>(null)
  const [switching, setSwitching] = useState(false)
  const [isRefreshing, startRefresh] = useTransition()

  const loading = switching || isRefreshing

  useEffect(() => {
    getOrganisationsDisponibles().then((result) => {
      setOrganisations(result.organisations)
      setOrganisationActive(result.organisationActive)
    })
  }, [])

  const handleSwitch = async (organisationId: string) => {
    if (organisationId === organisationActive) {
      return
    }

    const organisationPrecedente = organisationActive

    setSwitching(true)
    // Libellé mis à jour tout de suite : le rafraîchissement qui suit prend ~1 s
    setOrganisationActive(organisationId)

    const result = await switchOrganisation(organisationId)
    setSwitching(false)

    if (result.success) {
      // Rafraîchissement RSC plutôt que rechargement complet : le bundle n'est pas
      // re-parsé. Les pages admin qui chargent leurs données côté client sont
      // remontées via une key sur la filière active.
      startRefresh(() => router.refresh())
    } else {
      setOrganisationActive(organisationPrecedente)
      toast.error(result.error || 'Erreur lors du changement de filière')
    }
  }

  // Sélecteur réservé au super-admin : la liste est vide pour tout autre compte
  if (organisations.length <= 1) {
    return null
  }

  const nomActif = organisations.find((o) => o.id === organisationActive)?.nom

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-9 gap-2 px-2"
          disabled={loading}
          title={nomActif ? `Filière : ${nomActif}` : 'Changer de filière'}
        >
          {loading ? (
            <ArrowsClockwise className="h-4 w-4 animate-spin" />
          ) : (
            <Buildings className="h-4 w-4" weight="bold" />
          )}
          <span className="text-sm font-medium truncate max-w-[130px]">
            {nomActif ?? 'Changer de filière'}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Changer de filière</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {organisations.map((organisation) => (
          <DropdownMenuItem
            key={organisation.id}
            onClick={() => handleSwitch(organisation.id)}
            disabled={organisation.id === organisationActive || loading}
            className="cursor-pointer"
          >
            <span className="flex items-center gap-2 w-full">
              <span>{organisation.nom}</span>
              {organisation.id === organisationActive && (
                <span className="ml-auto text-xs text-green-600">● Actif</span>
              )}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
