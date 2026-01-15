'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, Mail, User, Shield, Calendar, Key } from 'lucide-react';
import { toast } from 'sonner';
import type { AccountWithDetails } from '@/lib/actions/admin-system';

interface AccountDetailsDialogProps {
  open: boolean;
  onClose: () => void;
  account: AccountWithDetails | null;
}

export default function AccountDetailsDialog({ open, onClose, account }: AccountDetailsDialogProps) {
  const [resettingPassword, setResettingPassword] = useState(false);

  if (!account) return null;

  const roles = (account as any).roles || [account.role];

  const handleResetPassword = async () => {
    if (!confirm('Voulez-vous vraiment réinitialiser le mot de passe de cet utilisateur ?')) {
      return;
    }

    setResettingPassword(true);

    try {
      const response = await fetch('/api/admin-system/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: account.user_id }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Mot de passe réinitialisé : ${result.newPassword}`, {
          duration: 10000,
          description: 'Copiez ce mot de passe et envoyez-le à l\'utilisateur',
        });
      } else {
        toast.error(result.error || 'Erreur lors de la réinitialisation');
      }
    } catch (error) {
      toast.error('Erreur lors de la réinitialisation');
    } finally {
      setResettingPassword(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Détails du Compte
          </DialogTitle>
          <DialogDescription>
            Informations complètes et actions administratives
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Informations personnelles */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <User className="h-4 w-4" />
              Informations Personnelles
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <Label className="text-xs text-gray-500">Nom</Label>
                <p className="font-medium">
                  {account.professeur ? `${account.professeur.prenom} ${account.professeur.nom}` : 'Non défini'}
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Email</Label>
                <p className="font-medium flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {account.professeur?.email || 'Non défini'}
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Téléphone</Label>
                <p className="font-medium">{account.professeur?.telephone || 'Non renseigné'}</p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">ID Compte</Label>
                <p className="font-mono text-xs text-gray-600">{account.id.slice(0, 8)}...</p>
              </div>
            </div>
          </div>

          {/* Rôles */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Rôles et Permissions
            </h4>
            <div className="flex flex-wrap gap-2">
              {roles.map((role: string) => (
                <Badge key={role} variant="outline" className="text-sm">
                  {role === 'admin' && '👑 Admin'}
                  {role === 'professeur' && '👨‍🏫 Professeur'}
                  {role === 'parent' && '👨‍👩‍👧 Parent'}
                </Badge>
              ))}
            </div>
            <div className="text-sm">
              <Label className="text-xs text-gray-500">Rôle actif</Label>
              <p className="font-medium capitalize">{(account as any).active_role || account.role}</p>
            </div>
          </div>

          {/* Dates */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Historique
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <Label className="text-xs text-gray-500">Créé le</Label>
                <p className="text-xs">
                  {account.created_at ? new Date(account.created_at).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }) : '-'}
                </p>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Modifié le</Label>
                <p className="text-xs">
                  {account.updated_at ? new Date(account.updated_at).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }) : '-'}
                </p>
              </div>
            </div>
          </div>

          {/* Statut */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900">Statut</h4>
            <Badge variant={account.actif ? 'default' : 'secondary'}>
              {account.actif ? '✅ Actif' : '🔒 Inactif'}
            </Badge>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleResetPassword}
            disabled={resettingPassword}
            className="w-full sm:w-auto"
          >
            {resettingPassword ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Réinitialisation...
              </>
            ) : (
              <>
                <Key className="mr-2 h-4 w-4" />
                Réinitialiser le mot de passe
              </>
            )}
          </Button>
          <Button type="button" onClick={onClose} className="w-full sm:w-auto">
            Fermer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
