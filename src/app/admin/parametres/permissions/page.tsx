import { getAllAccounts } from '@/lib/actions/admin-system'
import PermissionsManager from './permissions-manager'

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
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Gestion des Permissions</h1>
        <p className="text-gray-600 mt-2">Modifier les rôles et permissions des utilisateurs</p>
      </div>

      <PermissionsManager accounts={accounts || []} />
    </div>
  )
}
