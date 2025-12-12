'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { createNewAccount, type CreateAccountData } from '@/lib/actions/create-account';
import { toast } from 'sonner';
import { Plus, Loader2 } from 'lucide-react';
import type { UserRole } from '@/lib/utils/role-utils';

const ALL_ROLES: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'professeur', label: 'Professeur' },
  { value: 'parent', label: 'Parent' },
];

export default function CreateAccountDialog({ onAccountCreated }: { onAccountCreated?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreateAccountData>({
    email: '',
    nom: '',
    prenom: '',
    roles: [],
  });

  const handleRoleToggle = (role: UserRole) => {
    setFormData((prev) => ({
      ...prev,
      roles: prev.roles.includes(role)
        ? prev.roles.filter((r) => r !== role)
        : [...prev.roles, role],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.email || !formData.nom || !formData.prenom) {
      toast.error('Tous les champs sont requis');
      return;
    }

    if (formData.roles.length === 0) {
      toast.error('Sélectionnez au moins un rôle');
      return;
    }

    setLoading(true);

    try {
      const result = await createNewAccount(formData);

      if (result.success) {
        // Construire le message de notification
        const actions = result.syncActions;
        let message = `✅ Compte créé avec succès pour ${formData.email}`;

        if (actions) {
          const messages = [message];

          if (actions.professeurCreated) {
            messages.push('👨‍🏫 Compte professeur créé');
          }
          if (actions.added && actions.added.length > 0) {
            messages.push(`Rôle(s): ${actions.added.join(', ')}`);
          }

          message = messages.join(' • ');
        }

        toast.success(message, { duration: 5000 });

        // Réinitialiser le formulaire
        setFormData({
          email: '',
          nom: '',
          prenom: '',
          roles: [],
        });

        setOpen(false);

        // Rafraîchir la page pour afficher le nouveau compte
        router.refresh();

        // Notifier le parent pour rafraîchir la liste
        if (onAccountCreated) {
          onAccountCreated();
        }
      } else {
        toast.error(result.error || 'Erreur lors de la création du compte');
      }
    } catch (error) {
      toast.error('Erreur lors de la création du compte');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Créer un Compte
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Créer un nouveau compte</DialogTitle>
            <DialogDescription>
              Les identifiants seront envoyés par email automatiquement.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Email */}
            <div className="grid gap-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="email@example.com"
                required
              />
            </div>

            {/* Nom */}
            <div className="grid gap-2">
              <Label htmlFor="nom">Nom *</Label>
              <Input
                id="nom"
                value={formData.nom}
                onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                placeholder="Nom"
                required
              />
            </div>

            {/* Prénom */}
            <div className="grid gap-2">
              <Label htmlFor="prenom">Prénom *</Label>
              <Input
                id="prenom"
                value={formData.prenom}
                onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                placeholder="Prénom"
                required
              />
            </div>

            {/* Rôles */}
            <div className="grid gap-2">
              <Label>Rôles * (au moins un)</Label>
              <div className="space-y-2">
                {ALL_ROLES.map((role) => (
                  <div key={role.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`role-${role.value}`}
                      checked={formData.roles.includes(role.value)}
                      onCheckedChange={() => handleRoleToggle(role.value)}
                    />
                    <Label
                      htmlFor={`role-${role.value}`}
                      className="cursor-pointer font-normal"
                    >
                      {role.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Créer le compte
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
