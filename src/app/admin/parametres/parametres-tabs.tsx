'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Gear, Key, Users, Shield, Ticket, Warning } from '@phosphor-icons/react';
import { InscriptionsToggle } from './inscriptions-toggle';
import { CodesActivationPanel } from './codes-activation-panel';
import { ComptesOrphelinsPanel } from './comptes-orphelins-panel';
import type { ComptesOrphelinsPanelProps } from './comptes-orphelins-panel';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import NextLink from 'next/link';
import { Button } from '@/components/ui/button';
import type { CodeActivation } from '@/lib/helpers/code-activation';

interface AdminParametresTabsProps {
  inscriptionsActives: boolean;
  stats: { total: number; actifs: number; inactifs: number };
  codesActivation: CodeActivation[];
  elevesOrphelins: ComptesOrphelinsPanelProps['eleves'];
  comptes: ComptesOrphelinsPanelProps['comptes'];
}

export function AdminParametresTabs({
  inscriptionsActives,
  stats,
  codesActivation,
  elevesOrphelins,
  comptes,
}: AdminParametresTabsProps) {
  const [tab, setTab] = useState<'systeme' | 'orphelins' | 'codes' | 'securite'>('systeme');

  const tabs = [
    { id: 'systeme', label: 'Système', icon: Gear },
    { id: 'orphelins', label: 'Comptes orphelins', icon: Warning },
    { id: 'codes', label: "Codes d'activation", icon: Ticket },
    { id: 'securite', label: 'Sécurité', icon: Key },
  ] as const;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm mb-6">
        <Link href="/admin/dashboard" className="text-gray-700 hover:text-[#2dc5b2] transition-colors">
          Accueil
        </Link>
        <span className="text-gray-400">•</span>
        <span className="text-[#2dc5b2]">Paramètres</span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-7">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                tab === t.id
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon size={15} />
              {t.label}
              {t.id === 'orphelins' && elevesOrphelins.length > 0 && (
                <span className="ml-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                  {elevesOrphelins.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'systeme' && (
        <div className="space-y-5">
          {/* Inscriptions */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-semibold text-gray-900 mb-1">Période d'inscription</h2>
            <p className="text-sm text-gray-500 mb-5">
              Contrôlez l'ouverture et la fermeture des inscriptions. Lorsque activées, le bouton
              &ldquo;Nouvelle inscription&rdquo; apparaît sur la page d'accueil publique.
            </p>
            <InscriptionsToggle initialValue={inscriptionsActives} />
            <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3 flex items-center gap-2">
              <div className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${inscriptionsActives ? 'bg-green-500' : 'bg-red-400'}`} />
              <p className="text-sm text-gray-700">
                {inscriptionsActives ? 'Inscriptions ouvertes' : 'Inscriptions fermées'}
              </p>
            </div>
          </div>

          {/* Comptes */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Gestion des comptes</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Créez, modifiez et gérez les comptes utilisateurs
                </p>
              </div>
              <NextLink href="/admin/parametres/comptes">
                <Button size="sm">
                  <Users size={14} className="mr-1.5" />
                  Gérer
                </Button>
              </NextLink>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-gray-50 px-4 py-3">
                <p className="text-xs text-gray-500">Total</p>
                <p className="text-2xl font-bold text-gray-900 mt-0.5">{stats.total}</p>
              </div>
              <div className="rounded-lg bg-[#f0fdf4] px-4 py-3">
                <p className="text-xs text-green-700">Actifs</p>
                <p className="text-2xl font-bold text-green-600 mt-0.5">{stats.actifs}</p>
              </div>
              <div className="rounded-lg bg-red-50 px-4 py-3">
                <p className="text-xs text-red-700">Inactifs</p>
                <p className="text-2xl font-bold text-red-500 mt-0.5">{stats.inactifs}</p>
              </div>
            </div>
          </div>

          {/* Permissions */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Gestion des permissions</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Modifiez les rôles et les permissions des utilisateurs
                </p>
              </div>
              <NextLink href="/admin/parametres/permissions">
                <Button size="sm" variant="outline">
                  <Shield size={14} className="mr-1.5" />
                  Gérer
                </Button>
              </NextLink>
            </div>
            <p className="mt-4 text-sm text-gray-500 bg-gray-50 rounded-lg px-4 py-3">
              Vous pouvez assigner plusieurs rôles à un même compte. Le système multi-rôles permet
              une gestion flexible des permissions.
            </p>
          </div>
        </div>
      )}

      {tab === 'orphelins' && (
        <ComptesOrphelinsPanel eleves={elevesOrphelins} comptes={comptes} />
      )}

      {tab === 'codes' && <CodesActivationPanel codes={codesActivation} />}

      {tab === 'securite' && (
        <div className="bg-white rounded-xl border border-gray-200 p-7 max-w-[560px]">
          <ChangePasswordForm />
        </div>
      )}
    </div>
  );
}
