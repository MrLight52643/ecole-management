'use client'

import { useState } from 'react'
import { useUrlFilter, useFiltersReset } from '@/hooks/use-url-filter'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Search, Eye, Users } from 'lucide-react'
import { toggleParentStatus } from '@/lib/actions/parents-admin'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Switch } from '@/components/ui/switch'

interface Parent {
  id: string
  email: string
  actif: boolean
  created_at: string
  nombre_enfants: number
  accepte_prise_en_charge: boolean | null
}

interface ParentsTableProps {
  parents: Parent[]
}

export function ParentsTable({ parents }: ParentsTableProps) {
  const router = useRouter()
  const [search, setSearch] = useUrlFilter('q', '')
  const [statusFilter, setStatusFilter] = useUrlFilter<'all' | 'actif' | 'inactif'>('statut', 'all')
  const resetFilters = useFiltersReset(['q', 'statut'])

  const filteredParents = parents.filter((parent) => {
    const matchSearch =
      parent.email.toLowerCase().includes(search.toLowerCase())

    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'actif' && parent.actif) ||
      (statusFilter === 'inactif' && !parent.actif)

    return matchSearch && matchStatus
  })

  const handleToggleStatus = async (parentId: string) => {
    const result = await toggleParentStatus(parentId)
    if (result.success) {
      toast.success(
        result.newStatus ? 'Parent activé avec succès' : 'Parent désactivé avec succès'
      )
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors du changement de statut')
    }
  }

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher par email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant={statusFilter === 'all' ? 'default' : 'outline'}
            onClick={() => setStatusFilter('all')}
            size="sm"
          >
            Tous
          </Button>
          <Button
            variant={statusFilter === 'actif' ? 'default' : 'outline'}
            onClick={() => setStatusFilter('actif')}
            size="sm"
          >
            Actifs
          </Button>
          <Button
            variant={statusFilter === 'inactif' ? 'default' : 'outline'}
            onClick={() => setStatusFilter('inactif')}
            size="sm"
          >
            Inactifs
          </Button>
        </div>

        {search || statusFilter !== 'all' ? (
          <Button
            variant="ghost"
            onClick={resetFilters}
            size="sm"
          >
            Réinitialiser
          </Button>
        ) : null}
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border p-4">
          <div className="text-2xl font-bold">{parents.length}</div>
          <div className="text-sm text-muted-foreground">Total parents</div>
        </div>
        <div className="rounded-lg border p-4">
          <div className="text-2xl font-bold text-green-600">
            {parents.filter((p) => p.actif).length}
          </div>
          <div className="text-sm text-muted-foreground">Comptes actifs</div>
        </div>
        <div className="rounded-lg border p-4">
          <div className="text-2xl font-bold text-orange-600">
            {parents.filter((p) => p.accepte_prise_en_charge).length}
          </div>
          <div className="text-sm text-muted-foreground">Acceptent prise en charge</div>
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Nombre d'enfants</TableHead>
              <TableHead>Prise en charge</TableHead>
              <TableHead>Date création</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredParents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Aucun parent trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredParents.map((parent) => (
                <TableRow key={parent.id}>
                  <TableCell className="font-medium">{parent.email}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={parent.actif}
                        onCheckedChange={() => handleToggleStatus(parent.id)}
                      />
                      <Badge variant={parent.actif ? 'default' : 'secondary'}>
                        {parent.actif ? 'Actif' : 'Inactif'}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>{parent.nombre_enfants}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {parent.accepte_prise_en_charge ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700">
                        Oui
                      </Badge>
                    ) : (
                      <Badge variant="outline">Non</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(parent.created_at).toLocaleDateString('fr-FR')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/admin/parents/${parent.id}`}>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-4 w-4 mr-1" />
                        Détails
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
