import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, UserCheck, UserX, Shield } from 'lucide-react'

export default async function AdminSystemDashboard() {
  const supabase = await createClient()

  // Statistiques des comptes
  const { data: accounts } = await supabase.from('professeur_accounts').select('*')

  const stats = {
    total: accounts?.length || 0,
    actifs: accounts?.filter((a) => a.actif).length || 0,
    inactifs: accounts?.filter((a) => !a.actif).length || 0,
    byRole: {
      admin: accounts?.filter((a) => a.role === 'admin').length || 0,
      professeur: accounts?.filter((a) => a.role === 'professeur').length || 0,
      parent: accounts?.filter((a) => a.role === 'parent').length || 0,
      admin_system: accounts?.filter((a) => a.role === 'admin_system').length || 0,
    },
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Tableau de bord Admin System</h1>
        <p className="text-gray-600 mt-2">
          Bienvenue dans l'interface de super administration
        </p>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Comptes</CardTitle>
            <Users className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Comptes Actifs</CardTitle>
            <UserCheck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.actifs}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Comptes Inactifs</CardTitle>
            <UserX className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.inactifs}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Admin System</CardTitle>
            <Shield className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{stats.byRole.admin_system}</div>
          </CardContent>
        </Card>
      </div>

      {/* Répartition par rôle */}
      <Card>
        <CardHeader>
          <CardTitle>Répartition par Rôle</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">Administrateurs</span>
              <span className="text-lg font-bold text-blue-600">{stats.byRole.admin}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">Professeurs</span>
              <span className="text-lg font-bold text-green-600">{stats.byRole.professeur}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">Parents</span>
              <span className="text-lg font-bold text-orange-600">{stats.byRole.parent}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">Super Admins</span>
              <span className="text-lg font-bold text-purple-600">
                {stats.byRole.admin_system}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions rapides */}
      <Card>
        <CardHeader>
          <CardTitle>Actions Rapides</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <a
              href="/admin-system/comptes"
              className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
            >
              <h3 className="font-semibold text-gray-900">Gérer les Comptes</h3>
              <p className="text-sm text-gray-600 mt-1">
                Créer, modifier ou supprimer des comptes utilisateurs
              </p>
            </a>
            <a
              href="/admin-system/permissions"
              className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
            >
              <h3 className="font-semibold text-gray-900">Gérer les Permissions</h3>
              <p className="text-sm text-gray-600 mt-1">
                Modifier les rôles et les permissions des utilisateurs
              </p>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
