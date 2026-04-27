'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createAdmin,
  updateAdmin,
  deleteAdmin,
  resetAdminPassword,
} from '@/lib/actions/operateur';
import { Plus, Trash2, KeyRound, Power, X, LogIn } from 'lucide-react';
import { startImpersonation } from '@/lib/auth/actions';

type Admin = {
  account_id: string;
  user_id: string;
  email: string;
  role: string;
  roles: string[] | null;
  actif: boolean;
  professeur_id: string | null;
  prof_nom: string | null;
  prof_prenom: string | null;
  created_at: string;
};

export function AdminsManager({
  admins,
  token,
}: {
  admins: Admin[];
  token: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showCreate, setShowCreate] = useState(false);
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [createForm, setCreateForm] = useState({
    email: '',
    password: '',
    nom: '',
    prenom: '',
  });

  const handleCreate = () => {
    startTransition(async () => {
      await createAdmin(createForm);
      setShowCreate(false);
      setCreateForm({ email: '', password: '', nom: '', prenom: '' });
      router.refresh();
    });
  };

  const handleToggleActif = (accountId: string, currentActif: boolean) => {
    startTransition(async () => {
      await updateAdmin(accountId, { actif: !currentActif });
      router.refresh();
    });
  };

  const handleDelete = (accountId: string, email: string) => {
    if (!confirm(`Supprimer definitivement le compte ${email} ?`)) return;
    startTransition(async () => {
      await deleteAdmin(accountId);
      router.refresh();
    });
  };

  const handleResetPassword = (accountId: string) => {
    if (!newPassword) return;
    startTransition(async () => {
      await resetAdminPassword(accountId, newPassword);
      setResetId(null);
      setNewPassword('');
    });
  };

  return (
    <div className="space-y-4">
      <Button
        onClick={() => setShowCreate(!showCreate)}
        className="bg-emerald-600 hover:bg-emerald-700 text-white"
      >
        <Plus className="h-4 w-4 mr-2" />
        Creer un admin
      </Button>

      {showCreate && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-gray-800 font-medium">Nouveau compte admin</h3>
            <button onClick={() => setShowCreate(false)} className="text-gray-500">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-gray-600 text-xs">Prenom</Label>
              <Input
                value={createForm.prenom}
                onChange={(e) => setCreateForm({ ...createForm, prenom: e.target.value })}
                className="bg-gray-100 border-gray-300 text-gray-900"
              />
            </div>
            <div>
              <Label className="text-gray-600 text-xs">Nom</Label>
              <Input
                value={createForm.nom}
                onChange={(e) => setCreateForm({ ...createForm, nom: e.target.value })}
                className="bg-gray-100 border-gray-300 text-gray-900"
              />
            </div>
            <div>
              <Label className="text-gray-600 text-xs">Email</Label>
              <Input
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                className="bg-gray-100 border-gray-300 text-gray-900"
              />
            </div>
            <div>
              <Label className="text-gray-600 text-xs">Mot de passe</Label>
              <Input
                type="password"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="bg-gray-100 border-gray-300 text-gray-900"
              />
            </div>
          </div>
          <Button
            onClick={handleCreate}
            disabled={isPending || !createForm.email || !createForm.password || !createForm.nom || !createForm.prenom}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {isPending ? 'Creation...' : 'Creer'}
          </Button>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="px-4 py-3 text-xs font-medium text-gray-500 uppercase">Nom</th>
              <th className="px-4 py-3 text-xs font-medium text-gray-500 uppercase">Email</th>
              <th className="px-4 py-3 text-xs font-medium text-gray-500 uppercase">Role</th>
              <th className="px-4 py-3 text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-4 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {admins.map((admin) => (
              <tr key={admin.account_id} className="border-b border-gray-200 last:border-0">
                <td className="px-4 py-3 text-sm text-gray-800">
                  {admin.prof_prenom} {admin.prof_nom}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">{admin.email}</td>
                <td className="px-4 py-3">
                  <span className="text-xs px-2 py-1 rounded bg-emerald-50 text-emerald-700">
                    {admin.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      admin.actif
                        ? 'bg-green-50 text-green-600'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {admin.actif ? 'Actif' : 'Inactif'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startTransition(async () => { await startImpersonation(admin.account_id) })}
                      disabled={isPending}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-emerald-600"
                      title="Accéder au compte admin"
                    >
                      <LogIn className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleToggleActif(admin.account_id, admin.actif)}
                      disabled={isPending}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-yellow-600"
                      title={admin.actif ? 'Desactiver' : 'Activer'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setResetId(resetId === admin.account_id ? null : admin.account_id)}
                      disabled={isPending}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-600"
                      title="Reset mot de passe"
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(admin.account_id, admin.email)}
                      disabled={isPending}
                      className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-red-600"
                      title="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {resetId === admin.account_id && (
                    <div className="flex items-center gap-2 mt-2">
                      <Input
                        type="password"
                        placeholder="Nouveau mot de passe"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="bg-gray-100 border-gray-300 text-gray-900 h-8 text-xs"
                      />
                      <Button
                        onClick={() => handleResetPassword(admin.account_id)}
                        disabled={isPending || !newPassword}
                        className="bg-blue-600 hover:bg-blue-700 h-8 text-xs"
                      >
                        OK
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {admins.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500 text-sm">
                  Aucun admin
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
