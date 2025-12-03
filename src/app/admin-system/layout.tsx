import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { Home, Users, Settings, LogOut, Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default async function AdminSystemLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  // Vérifier l'authentification
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Vérifier le rôle admin_system
  const { data: account } = await supabase
    .from('professeur_accounts')
    .select('role')
    .eq('user_id', user.id)
    .single()

  if (account?.role !== 'admin_system') {
    redirect('/login')
  }

  const handleSignOut = async () => {
    'use server'
    const supabase = await createClient()
    await supabase.auth.signOut()
    redirect('/login')
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-gradient-to-b from-red-600 to-red-700 text-white shadow-lg">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-8">
            <Shield className="w-8 h-8" />
            <div>
              <h1 className="text-xl font-bold">Admin System</h1>
              <p className="text-xs text-red-200">Super Administrateur</p>
            </div>
          </div>

          <nav className="space-y-2">
            <Link href="/admin-system">
              <Button variant="ghost" className="w-full justify-start text-white hover:bg-red-800">
                <Home className="mr-2 h-4 w-4" />
                Dashboard
              </Button>
            </Link>
            <Link href="/admin-system/comptes">
              <Button variant="ghost" className="w-full justify-start text-white hover:bg-red-800">
                <Users className="mr-2 h-4 w-4" />
                Gestion Comptes
              </Button>
            </Link>
            <Link href="/admin-system/permissions">
              <Button variant="ghost" className="w-full justify-start text-white hover:bg-red-800">
                <Settings className="mr-2 h-4 w-4" />
                Permissions
              </Button>
            </Link>
          </nav>
        </div>

        <div className="absolute bottom-0 w-64 p-6 border-t border-red-500">
          <form action={handleSignOut}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start text-white hover:bg-red-800"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Déconnexion
            </Button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="p-8">{children}</div>
      </main>
    </div>
  )
}
