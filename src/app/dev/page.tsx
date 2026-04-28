import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { query } from '@/lib/db'
import { devLogin } from './actions'

export default async function DevPage() {
  // Protection : localhost uniquement (double vérification côté page)
  const headersList = await headers()
  const host = headersList.get('host') || ''
  if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
    notFound()
  }

  if (!process.env.DEV_LOGIN_SECRET) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white">
        <p className="text-red-400 font-mono">DEV_LOGIN_SECRET manquant dans .env.local</p>
      </div>
    )
  }

  const accounts = await query<{
    account_id: string
    email: string
    role: string
    active_role: string | null
    actif: boolean
  }>(
    `SELECT pa.id as account_id, u.email, pa.role, pa.active_role, pa.actif
     FROM professeur_accounts pa
     JOIN users u ON u.id = pa.user_id
     ORDER BY pa.role, u.email`
  )

  const roleLabel: Record<string, string> = {
    admin: 'Admin',
    admin_system: 'Admin Système',
    professeur: 'Professeur',
    parent: 'Parent',
  }

  const roleColor: Record<string, string> = {
    admin: 'bg-violet-900 text-violet-200',
    admin_system: 'bg-red-900 text-red-200',
    professeur: 'bg-blue-900 text-blue-200',
    parent: 'bg-green-900 text-green-200',
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white font-mono">Dev Login</h1>
          <p className="text-gray-400 text-sm mt-1">Accès local uniquement — cliquer sur un compte pour se connecter</p>
        </div>

        <div className="space-y-2">
          {accounts.map((account) => {
            const effectiveRole = account.active_role || account.role
            const color = roleColor[effectiveRole] || 'bg-gray-800 text-gray-300'
            return (
              <form key={account.account_id} action={devLogin.bind(null, account.email)}>
                <button
                  type="submit"
                  disabled={!account.actif}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-gray-900 border border-gray-800 hover:border-gray-600 hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-left"
                >
                  <span className="font-mono text-sm text-gray-200">{account.email}</span>
                  <div className="flex items-center gap-2">
                    {!account.actif && (
                      <span className="text-xs text-gray-500">inactif</span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${color}`}>
                      {roleLabel[effectiveRole] || effectiveRole}
                    </span>
                  </div>
                </button>
              </form>
            )
          })}

          {accounts.length === 0 && (
            <p className="text-gray-500 text-sm font-mono">Aucun compte trouvé</p>
          )}
        </div>
      </div>
    </div>
  )
}
