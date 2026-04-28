'use client';

import { useState } from 'react';
import Link from 'next/link';
import { User, Key } from '@phosphor-icons/react';
import ProfileForm from './profile-form';
import PasswordForm from './password-form';

interface ProfParametresTabsProps {
  professeur: {
    nom: string;
    prenom: string;
    telephone: string | null;
  };
}

export function ProfParametresTabs({ professeur }: ProfParametresTabsProps) {
  const [tab, setTab] = useState<'profil' | 'securite'>('profil');
  const userInitial = (professeur.prenom.charAt(0) + professeur.nom.charAt(0)).toUpperCase();

  const tabs = [
    { id: 'profil', label: 'Profil', icon: User },
    { id: 'securite', label: 'Sécurité', icon: Key },
  ] as const;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm mb-6">
        <Link href="/prof/dashboard" className="text-gray-700 hover:text-[#2dc5b2] transition-colors">
          Accueil
        </Link>
        <span className="text-gray-400">•</span>
        <span className="text-[#2dc5b2]">Profil</span>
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
            </button>
          );
        })}
      </div>

      {tab === 'profil' && (
        <div className="bg-white rounded-xl border border-gray-200 p-7">
          <div className="flex gap-8 items-start">
            <div className="flex-shrink-0">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center relative overflow-hidden group cursor-pointer">
                <span className="text-white font-bold text-2xl leading-none">{userInitial}</span>
                <div className="absolute inset-0 bg-black/30 flex items-end justify-center pb-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-white text-[11px] font-medium">Modifier</span>
                </div>
              </div>
            </div>
            <div className="flex-1">
              <ProfileForm professeur={professeur} />
            </div>
          </div>
        </div>
      )}

      {tab === 'securite' && (
        <div className="bg-white rounded-xl border border-gray-200 p-7 max-w-[560px]">
          <PasswordForm />
        </div>
      )}
    </div>
  );
}
