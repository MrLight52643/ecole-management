import { getAllAccounts } from '@/lib/actions/admin-system'
import PermissionsManager from './permissions-manager'
import CreateAccountDialog from './create-account-dialog'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default async function PermissionsPage() {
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
      <div className="flex items-center gap-4">
        <Link href="/admin/parametres">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
        <div className="flex-1 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestion des Permissions</h1>
            <p className="text-gray-600 mt-2">Modifier les rôles et permissions des utilisateurs</p>
          </div>
          <CreateAccountDialog />
        </div>
      </div>

      <PermissionsManager accounts={accounts || []} />
    </div>
  )
}
