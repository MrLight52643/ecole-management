'use client'

import { useState } from 'react'
import { AccountWithDetails } from '@/lib/actions/admin-system'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { changeUserRole } from '@/lib/actions/admin-system'
import { toast } from 'sonner'
import { Shield, User } from 'lucide-react'

interface PermissionsManagerProps {
  accounts: AccountWithDetails[]
}

export default function PermissionsManager({ accounts: initialAccounts }: PermissionsManagerProps) {
  const [accounts, setAccounts] = useState(initialAccounts)
  const [loading, setLoading] = useState<string | null>(null)

  const handleRoleChange = async (accountId: string, newRole: string) => {
    setLoading(accountId)
    const result = await changeUserRole(
      accountId,
      newRole as 'admin' | 'professeur' | 'parent' | 'admin_system'
    )

    if (result.success) {
      setAccounts(
        accounts.map((acc) => (acc.id === accountId ? { ...acc, role: newRole } : acc))
      )
      toast.success('Rôle modifié avec succès')
    } else {
      toast.error(result.error || 'Erreur lors de la modification du rôle')
    }
    setLoading(null)
  }

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-blue-100 text-blue-700',
      professeur: 'bg-green-100 text-green-700',
      parent: 'bg-orange-100 text-orange-700',
      admin_system: 'bg-purple-100 text-purple-700',
    }

    const labels: Record<string, string> = {
      admin: 'Admin',
      professeur: 'Professeur',
      parent: 'Parent',
      admin_system: 'Super Admin',
    }

    return (
      <Badge className={colors[role] || 'bg-gray-100 text-gray-700'}>{labels[role] || role}</Badge>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      {accounts.map((account) => (
        <Card key={account.id}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                  {account.role === 'admin_system' ? (
                    <Shield className="w-5 h-5 text-purple-600" />
                  ) : (
                    <User className="w-5 h-5 text-gray-600" />
                  )}
                </div>
                <div>
                  {account.professeur ? (
                    <>
                      <CardTitle className="text-lg">
                        {account.professeur.prenom} {account.professeur.nom}
                      </CardTitle>
                      <p className="text-sm text-gray-500">{account.professeur.email}</p>
                    </>
                  ) : (
                    <>
                      <CardTitle className="text-lg">Utilisateur</CardTitle>
                      <p className="text-sm text-gray-500">ID: {account.id.slice(0, 8)}...</p>
                    </>
                  )}
                </div>
              </div>
              {getRoleBadge(account.role)}
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Label className="text-sm font-medium text-gray-700 mb-2 block">
                  Modifier le rôle
                </Label>
                <Select
                  value={account.role}
                  onValueChange={(value) => handleRoleChange(account.id, value)}
                  disabled={loading === account.id}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="parent">Parent</SelectItem>
                    <SelectItem value="professeur">Professeur</SelectItem>
                    <SelectItem value="admin">Administrateur</SelectItem>
                    <SelectItem value="admin_system">Super Administrateur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label className="text-sm font-medium text-gray-700 mb-2 block">Statut</Label>
                <Badge
                  className={
                    account.actif
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }
                >
                  {account.actif ? 'Actif' : 'Inactif'}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <label className={className}>{children}</label>
}
