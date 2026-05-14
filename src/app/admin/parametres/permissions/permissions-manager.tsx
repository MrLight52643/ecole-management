'use client'

import { useState } from 'react'
import { AccountWithDetails } from '@/lib/actions/admin-system'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Shield, User, Loader2, Eye, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { UserRole } from '@/lib/utils/role-utils'
import AccountDetailsDialog from './account-details-dialog'
import { logger } from '@/lib/utils/logger';

interface PermissionsManagerProps {
  accounts: AccountWithDetails[]
}

const ALL_ROLES: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'professeur', label: 'Professeur' },
  { value: 'parent', label: 'Parent' },
];

export default function PermissionsManager({ accounts: initialAccounts }: PermissionsManagerProps) {
  const [accounts, setAccounts] = useState(initialAccounts)
  const [editingAccount, setEditingAccount] = useState<string | null>(null)
  const [selectedRoles, setSelectedRoles] = useState<Record<string, UserRole[]>>({})
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<AccountWithDetails | null>(null)
  const [search, setSearch] = useState('')

  const getDisplayName = (account: AccountWithDetails) => {
    if (account.professeur?.prenom || account.professeur?.nom) {
      return `${account.professeur.prenom ?? ''} ${account.professeur.nom ?? ''}`.trim()
    }
    if (account.parent_metadata?.prenom || account.parent_metadata?.nom) {
      return `${account.parent_metadata.prenom ?? ''} ${account.parent_metadata.nom ?? ''}`.trim()
    }
    return account.auth_email ?? null
  }

  const filteredAccounts = search.trim()
    ? accounts.filter((acc) => {
        const name = getDisplayName(acc) ?? ''
        return name.toLowerCase().includes(search.toLowerCase())
      })
    : accounts

  const toggleRole = (accountId: string, role: UserRole) => {
    setSelectedRoles((prev) => {
      const currentRoles = prev[accountId] || [];
      if (currentRoles.includes(role)) {
        if (currentRoles.length === 1) {
          toast.error('Le compte doit avoir au moins un rôle');
          return prev;
        }
        return { ...prev, [accountId]: currentRoles.filter((r) => r !== role) };
      } else {
        return { ...prev, [accountId]: [...currentRoles, role] };
      }
    });
  };

  const handleSaveRoles = async (accountId: string) => {
    const roles = selectedRoles[accountId];
    if (!roles || roles.length === 0) {
      toast.error('Le compte doit avoir au moins un rôle');
      return;
    }

    logger.log('🔧 [PERMISSIONS] Saving roles for account:', accountId);
    logger.log('🔧 [PERMISSIONS] Roles to save:', roles);

    setEditingAccount(accountId);

    try {
      const payload = { accountId, roles };
      logger.log('🔧 [PERMISSIONS] Sending payload:', JSON.stringify(payload));

      const response = await fetch('/api/admin-system/update-roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      logger.log('🔧 [PERMISSIONS] Response status:', response.status);

      const result = await response.json();
      logger.log('🔧 [PERMISSIONS] Response data:', result);

      if (result.success) {
        // Construire le message de notification selon les actions
        const actions = result.syncActions;
        let message = 'Rôles modifiés avec succès';

        if (actions) {
          const messages = [];

          if (actions.accountDeleted) {
            message = '⚠️ Compte supprimé complètement (aucun rôle restant)';
          } else {
            if (actions.added && actions.added.length > 0) {
              messages.push(`✅ Rôle(s) ajouté(s): ${actions.added.join(', ')}`);
            }
            if (actions.removed && actions.removed.length > 0) {
              messages.push(`❌ Rôle(s) retiré(s): ${actions.removed.join(', ')}`);
            }
            if (actions.professeurCreated) {
              messages.push('👨‍🏫 Compte professeur créé');
            }
            if (actions.professeurDeactivated) {
              messages.push('👨‍🏫 Compte professeur désactivé');
            }
            if (actions.parentLinksDeactivated) {
              messages.push('👨‍👩‍👧 Liens parent-élèves désactivés');
            }

            if (messages.length > 0) {
              message = messages.join(' • ');
            }
          }
        }

        toast.success(message, { duration: 5000 });

        if (actions?.accountDeleted) {
          // Supprimer le compte de la liste
          setAccounts(accounts.filter((acc) => acc.id !== accountId));
        } else {
          // Mettre à jour le compte
          setAccounts(
            accounts.map((acc) =>
              acc.id === accountId
                ? { ...acc, role: roles[0], roles: roles as any }
                : acc
            )
          );
        }

        setSelectedRoles((prev) => {
          const newState = { ...prev };
          delete newState[accountId];
          return newState;
        });
      } else {
        toast.error(result.error || 'Erreur lors de la modification des rôles');
      }
    } catch (error) {
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setEditingAccount(null);
    }
  };

  const getAccountRoles = (account: AccountWithDetails): UserRole[] => {
    return (account as any).roles || [account.role];
  };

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
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher par nom ou prénom..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

    <div className="grid grid-cols-1 gap-6">
      {filteredAccounts.map((account) => {
        const accountRoles = getAccountRoles(account);
        const isEditing = selectedRoles[account.id] !== undefined;
        const currentRoles = isEditing ? selectedRoles[account.id] : accountRoles;

        return (
          <Card key={account.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                    {accountRoles.includes('admin') ? (
                      <Shield className="w-5 h-5 text-blue-600" />
                    ) : (
                      <User className="w-5 h-5 text-gray-600" />
                    )}
                  </div>
                  <div>
                    <CardTitle className="text-lg">
                      {getDisplayName(account) ?? 'Utilisateur'}
                    </CardTitle>
                    <p className="text-sm text-gray-500">
                      {account.auth_email ?? `ID: ${account.id.slice(0, 8)}...`}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {accountRoles.map((role) => (
                    <span key={role}>{getRoleBadge(role)}</span>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-sm font-medium text-gray-700">
                    Rôles du compte
                  </Label>
                  <div className="flex gap-2">
                    {!isEditing && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedAccount(account);
                            setDetailsDialogOpen(true);
                          }}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Voir détails
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedRoles({ ...selectedRoles, [account.id]: accountRoles })}
                        >
                          Modifier
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {!isEditing ? (
                  <div className="flex gap-2 flex-wrap">
                    {accountRoles.map((role) => (
                      <Badge key={role} variant="outline" className="text-sm">
                        {ALL_ROLES.find((r) => r.value === role)?.label || role}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {ALL_ROLES.map((role) => (
                      <div key={role.value} className="flex items-center space-x-3 p-3 border rounded-lg">
                        <Checkbox
                          id={`${account.id}-role-${role.value}`}
                          checked={currentRoles.includes(role.value)}
                          onCheckedChange={() => toggleRole(account.id, role.value)}
                          disabled={editingAccount === account.id}
                        />
                        <Label
                          htmlFor={`${account.id}-role-${role.value}`}
                          className="flex-1 cursor-pointer font-normal"
                        >
                          {role.label}
                        </Label>
                        {currentRoles.includes(role.value) && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            Actif
                          </Badge>
                        )}
                      </div>
                    ))}

                    <div className="flex gap-2 pt-2">
                      <Button
                        onClick={() => handleSaveRoles(account.id)}
                        disabled={editingAccount === account.id || currentRoles.length === 0}
                        size="sm"
                      >
                        {editingAccount === account.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Enregistrer
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedRoles((prev) => {
                            const newState = { ...prev };
                            delete newState[account.id];
                            return newState;
                          });
                        }}
                        disabled={editingAccount === account.id}
                      >
                        Annuler
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t">
                <Label className="text-sm font-medium text-gray-700 block mb-2">Statut</Label>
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
            </CardContent>
          </Card>
        );
      })}

      <AccountDetailsDialog
        open={detailsDialogOpen}
        onClose={() => {
          setDetailsDialogOpen(false);
          setSelectedAccount(null);
        }}
        account={selectedAccount}
      />
    </div>
    </div>
  )
}
