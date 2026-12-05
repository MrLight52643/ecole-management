'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { switchOrganisation } from '@/lib/actions/organisation-switcher'
import { UUID_REGEX, type OrganisationOption } from '@/lib/constants/super-admin'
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

type OrganisationSwitcherProps = {
  organisations: OrganisationOption[]
  organisationActive: string | null
}

export default function OrganisationSwitcher({
  organisations,
  organisationActive: organisationActiveInitiale,
}: OrganisationSwitcherProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [organisationActive, setOrganisationActive] = useState(organisationActiveInitiale)
  const [switching, setSwitching] = useState(false)
  const [isRefreshing, startRefresh] = useTransition()

  const loading = switching || isRefreshing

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
      // Une fiche (/admin/eleves/<id>…) appartient à l'ancienne filière : la recharger
      // donnerait un 404, on revient donc à la liste de la section.
      const segments = pathname.split('/')
      const indexFiche = segments.findIndex((s) => UUID_REGEX.test(s))
      if (indexFiche > 0) {
        startRefresh(() => router.push(segments.slice(0, indexFiche).join('/') || '/'))
      } else {
        startRefresh(() => router.refresh())
      }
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
