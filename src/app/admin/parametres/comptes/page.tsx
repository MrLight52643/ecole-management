import { getAllAccounts } from '@/lib/actions/admin-system'
import ComptesTable from './comptes-table'
import { Button } from '@/components/ui/button'
import { Plus, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default async function ComptesPage() {
  const { data: accounts, error } = await getAllAccounts()

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          Erreur: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/admin/parametres">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
        <div className="flex-1 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Gestion des Comptes</h1>
            <p className="text-gray-600 mt-2">Créer et gérer tous les comptes utilisateurs</p>
          </div>
          <Link href="/admin/parametres/comptes/nouveau">
            <Button className="bg-red-600 hover:bg-red-700">
              <Plus className="mr-2 h-4 w-4" />
              Nouveau Compte
            </Button>
          </Link>
        </div>
      </div>

      <ComptesTable accounts={accounts || []} />
    </div>
  )
}
