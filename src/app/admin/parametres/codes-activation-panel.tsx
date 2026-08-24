'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Check, Prohibit, Trash, Plus } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  genererCodeActivation,
  desactiverCodeActivation,
  supprimerCodeActivation,
} from '@/lib/actions/codes-activation';
import type { CodeActivation } from '@/lib/helpers/code-activation';

interface CodesActivationPanelProps {
  codes: CodeActivation[];
}

type Statut = { label: string; className: string };

function getStatut(code: CodeActivation): Statut {
  if (code.utilise) return { label: 'Utilisé', className: 'bg-gray-100 text-gray-600' };
  if (!code.actif) return { label: 'Désactivé', className: 'bg-red-50 text-red-600' };
  if (code.expire_le && new Date(code.expire_le) <= new Date()) {
    return { label: 'Expiré', className: 'bg-orange-50 text-orange-600' };
  }
  return { label: 'Disponible', className: 'bg-green-50 text-green-600' };
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function CodesActivationPanel({ codes }: CodesActivationPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [libelle, setLibelle] = useState('');
  const [expireLe, setExpireLe] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [dernierCode, setDernierCode] = useState<string | null>(null);
  const [copie, setCopie] = useState<string | null>(null);

  const handleGenerer = async () => {
    setErreur(null);

    const result = await genererCodeActivation(
      libelle || null,
      expireLe ? new Date(`${expireLe}T23:59:59`).toISOString() : null
    );

    if (!result.success || !result.data) {
      setErreur(result.error || 'Erreur lors de la génération');
      return;
    }

    setDernierCode(result.data.code);
    setLibelle('');
    setExpireLe('');
    startTransition(() => router.refresh());
  };

  const handleCopier = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopie(code);
    setTimeout(() => setCopie(null), 2000);
  };

  const handleDesactiver = async (id: string) => {
    const result = await desactiverCodeActivation(id);
    if (!result.success) {
      setErreur(result.error || 'Erreur lors de la désactivation');
      return;
    }
    startTransition(() => router.refresh());
  };

  const handleSupprimer = async (id: string) => {
    if (!confirm('Supprimer définitivement ce code ?')) return;

    const result = await supprimerCodeActivation(id);
    if (!result.success) {
      setErreur(result.error || 'Erreur lors de la suppression');
      return;
    }
    startTransition(() => router.refresh());
  };

  return (
    <div className="space-y-5">
      {/* Génération */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">Générer un code d&apos;activation</h2>
        <p className="text-sm text-gray-500 mb-5">
          Chaque code est à usage unique : il est consommé dès qu&apos;une inscription (enfant ou adulte)
          est soumise avec ce code.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 max-w-[620px]">
          <div>
            <Label htmlFor="libelle" className="text-sm">Libellé (optionnel)</Label>
            <Input
              id="libelle"
              value={libelle}
              onChange={(e) => setLibelle(e.target.value)}
              placeholder="Ex : Famille Diallo"
              maxLength={150}
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="expire" className="text-sm">Expiration (optionnel)</Label>
            <Input
              id="expire"
              type="date"
              value={expireLe}
              onChange={(e) => setExpireLe(e.target.value)}
              className="mt-1.5"
            />
          </div>
        </div>

        <Button onClick={handleGenerer} disabled={isPending} className="mt-4">
          <Plus size={14} className="mr-1.5" />
          Générer le code
        </Button>

        {erreur && <p className="text-sm text-red-600 mt-3">{erreur}</p>}

        {dernierCode && (
          <div className="mt-4 rounded-lg bg-[#f0fdf4] border border-green-200 px-4 py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-green-700">Nouveau code généré</p>
              <p className="text-xl font-bold tracking-widest text-green-700 mt-0.5">{dernierCode}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleCopier(dernierCode)}>
              {copie === dernierCode ? <Check size={14} className="mr-1.5" /> : <Copy size={14} className="mr-1.5" />}
              {copie === dernierCode ? 'Copié' : 'Copier'}
            </Button>
          </div>
        )}
      </div>

      {/* Liste */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Codes générés</h2>

        {codes.length === 0 ? (
          <p className="text-sm text-gray-500 bg-gray-50 rounded-lg px-4 py-3">
            Aucun code généré pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-200">
                  <th className="py-2.5 pr-4 font-medium">Code</th>
                  <th className="py-2.5 pr-4 font-medium">Libellé</th>
                  <th className="py-2.5 pr-4 font-medium">Statut</th>
                  <th className="py-2.5 pr-4 font-medium">Expiration</th>
                  <th className="py-2.5 pr-4 font-medium">Créé le</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((code) => {
                  const statut = getStatut(code);
                  return (
                    <tr key={code.id} className="border-b border-gray-100 last:border-0">
                      <td className="py-3 pr-4 font-semibold tracking-wider text-gray-900">{code.code}</td>
                      <td className="py-3 pr-4 text-gray-600">{code.libelle || '—'}</td>
                      <td className="py-3 pr-4">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statut.className}`}>
                          {statut.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{formatDate(code.expire_le)}</td>
                      <td className="py-3 pr-4 text-gray-600">{formatDate(code.created_at)}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleCopier(code.code)}
                          title="Copier"
                          className="p-1.5 text-gray-500 hover:text-gray-900 transition-colors"
                        >
                          {copie === code.code ? <Check size={16} /> : <Copy size={16} />}
                        </button>
                        {code.actif && !code.utilise && (
                          <button
                            onClick={() => handleDesactiver(code.id)}
                            title="Désactiver"
                            className="p-1.5 text-gray-500 hover:text-orange-600 transition-colors"
                          >
                            <Prohibit size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => handleSupprimer(code.id)}
                          title="Supprimer"
                          className="p-1.5 text-gray-500 hover:text-red-600 transition-colors"
                        >
                          <Trash size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
