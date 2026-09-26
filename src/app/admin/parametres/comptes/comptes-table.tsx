'use client'

import { useState } from 'react'
import { useUrlFilter } from '@/hooks/use-url-filter'
import { AccountWithDetails } from '@/lib/actions/admin-system'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { logger } from '@/lib/utils/logger';
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Edit, Trash2, UserX, UserCheck, Search } from 'lucide-react'
import Link from 'next/link'
import { toggleAccountStatus, deleteAccount } from '@/lib/actions/admin-system'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface ComptesTableProps {
  accounts: AccountWithDetails[]
}

export default function ComptesTable({ accounts: initialAccounts }: ComptesTableProps) {
  const [accounts, setAccounts] = useState<AccountWithDetails[]>(initialAccounts)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [accountToDelete, setAccountToDelete] = useState<string | null>(null)
  const [loading, setLoading] = useState<string | null>(null)
  const [search, setSearch] = useUrlFilter('q', '')

  const normalizePhone = (value: string) => value.replace(/[\s.\-()]/g, '')

  const filteredAccounts = search.trim()
    ? accounts.filter((acc) => {
        const q = search.toLowerCase().trim()
        const haystack = [
          acc.professeur ? `${acc.professeur.prenom ?? ''} ${acc.professeur.nom ?? ''}` : '',
          acc.professeur?.email ?? '',
          acc.professeur?.telephone ?? '',
          acc.parent_metadata
            ? `${acc.parent_metadata.prenom ?? ''} ${acc.parent_metadata.nom ?? ''}`
            : '',
          acc.parent_metadata?.email ?? '',
          acc.parent_metadata?.telephone ?? '',
          acc.parent_metadata?.telephone_2 ?? '',
          acc.auth_email ?? '',
          ...(acc.autres_parents_emails ?? []),
          ...(acc.eleves ?? []).map((e) => `${e.prenom ?? ''} ${e.nom ?? ''}`),
        ]
          .filter(Boolean)
          .map((value) => value.toLowerCase())

        if (haystack.some((value) => value.includes(q))) return true

        const phoneQuery = normalizePhone(q)
        if (phoneQuery.length < 3 || !/\d/.test(phoneQuery)) return false
        return haystack.some((value) => normalizePhone(value).includes(phoneQuery))
      })
    : accounts

  const handleToggleStatus = async (accountId: string, currentStatus: boolean) => {
    setLoading(accountId)
    const result = await toggleAccountStatus(accountId, !currentStatus)

    if (result.success) {
      setAccounts(
        accounts.map((acc) =>
          acc.id === accountId ? { ...acc, actif: !currentStatus } : acc
        )
      )
      toast.success(`Compte ${!currentStatus ? 'activé' : 'désactivé'} avec succès`)
    } else {
      toast.error(result.error || 'Erreur lors de la modification du statut')
    }
    setLoading(null)
  }

  const handleDelete = async () => {
    if (!accountToDelete) return

    setLoading(accountToDelete)
    const result = await deleteAccount(accountToDelete)

    if (result.success) {
      setAccounts(accounts.filter((acc) => acc.id !== accountToDelete))
      toast.success('Compte supprimé avec succès')
    } else {
      toast.error(result.error || 'Erreur lors de la suppression')
    }

    setDeleteDialogOpen(false)
    setAccountToDelete(null)
    setLoading(null)
  }

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-blue-100 text-blue-700',
      professeur: 'bg-green-100 text-green-700',
      parent: 'bg-orange-100 text-orange-700',
    }

    const labels: Record<string, string> = {
      admin: 'Admin',
      professeur: 'Professeur',
      parent: 'Parent',
    }

    return (
      <Badge className={colors[role] || 'bg-gray-100 text-gray-700'}>{labels[role] || role}</Badge>
    )
  }

  return (
    <>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher par nom, élève, email ou téléphone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="bg-card rounded-lg shadow overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="hidden md:table-cell">ID</TableHead>
              <TableHead className="hidden sm:table-cell">Rôle</TableHead>
              <TableHead className="px-3 sm:px-[18px]">Nom</TableHead>
              <TableHead className="hidden sm:table-cell">Statut</TableHead>
              <TableHead className="hidden md:table-cell">Date création</TableHead>
              <TableHead className="text-right px-2 sm:px-[18px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAccounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                  Aucun compte trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredAccounts.map((account) => {
                if (!account.id) {
                  logger.error('[ComptesTable] Compte sans ID:', account)
                  return null
                }
                logger.log('[ComptesTable] Account ID:', account.id)
                return (
                <TableRow key={account.id}>
                  <TableCell className="hidden md:table-cell font-mono text-xs">{account.id.slice(0, 8)}...</TableCell>
                  <TableCell className="hidden sm:table-cell">{getRoleBadge(account.role)}</TableCell>
                  <TableCell className="px-3 sm:px-[18px] [overflow-wrap:anywhere]">
                    <div className="sm:hidden mb-1">{getRoleBadge(account.role)}</div>
                    {account.professeur ? (
                      <div>
                        <div className="font-medium">
                          {account.professeur.prenom} {account.professeur.nom}
                        </div>
                        <div className="text-sm text-gray-500">{account.professeur.email}</div>
                      </div>
                    ) : account.parent_metadata?.nom || account.parent_metadata?.prenom ? (
                      <div>
                        <div className="font-medium">
                          {account.parent_metadata.prenom} {account.parent_metadata.nom}
                        </div>
                        {account.parent_metadata.telephone && (
                          <div className="text-sm text-gray-500">{account.parent_metadata.telephone}</div>
                        )}
                        {(account.auth_email || account.parent_metadata.email) && (
                          <div className="text-sm text-gray-500">
                            {account.auth_email || account.parent_metadata.email}
                          </div>
                        )}
                      </div>
                    ) : account.auth_email ? (
                      <span className="text-sm text-gray-500 italic">{account.auth_email}</span>
                    ) : (
                      <span className="text-gray-400 italic">Non renseigné</span>
                    )}
                    {account.autres_parents_emails && account.autres_parents_emails.length > 0 && (
                      <div className="text-sm text-gray-500 mt-1">
                        Autre parent : {account.autres_parents_emails.join(', ')}
                      </div>
                    )}
                    {account.eleves && account.eleves.length > 0 && (
                      <div className="text-sm text-gray-500 mt-1">
                        Élèves : {account.eleves.map((e) => `${e.prenom} ${e.nom}`).join(', ')}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {account.actif ? (
                      <Badge className="bg-green-100 text-green-700">Actif</Badge>
                    ) : (
                      <Badge className="bg-red-100 text-red-700">Inactif</Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-gray-500">
                    {new Date(account.created_at || '').toLocaleDateString('fr-FR')}
                  </TableCell>
                  <TableCell className="px-2 sm:px-[18px]">
                    <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:justify-end md:gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleStatus(account.id, account.actif || false)}
                        disabled={loading === account.id}
                        title={account.actif ? 'Désactiver' : 'Activer'}
                      >
                        {account.actif ? (
                          <UserX className="h-4 w-4 text-red-600" />
                        ) : (
                          <UserCheck className="h-4 w-4 text-green-600" />
                        )}
                      </Button>
                      <Link href={`/admin/parametres/comptes/${account.id}`}>
                        <Button variant="ghost" size="sm" title="Modifier">
                          <Edit className="h-4 w-4 text-blue-600" />
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setAccountToDelete(account.id)
                          setDeleteDialogOpen(true)
                        }}
                        disabled={loading === account.id}
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )})
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer ce compte ? Cette action est irréversible et
              supprimera toutes les données associées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
