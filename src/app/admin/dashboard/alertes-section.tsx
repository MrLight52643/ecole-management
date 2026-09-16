'use client';

import { useState } from 'react';
import { Warning, WarningCircle, Info, CaretDown } from '@phosphor-icons/react';
import Link from 'next/link';
import type { Alerte } from '@/lib/actions/dashboard';

interface AlertesSectionProps {
  alertes: Alerte[];
}

export function AlertesSection({ alertes }: AlertesSectionProps) {
  const [deplie, setDeplie] = useState(false);

  if (alertes.length === 0) {
    return (
      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5 text-green-600 dark:text-green-400" weight="duotone" />
          <p className="text-sm text-green-800 dark:text-green-300 font-medium">Aucune alerte pour le moment</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/10 p-4">
      <button
        type="button"
        onClick={() => setDeplie(!deplie)}
        aria-expanded={deplie}
        className="flex items-center gap-2 w-full text-left cursor-pointer"
      >
        <WarningCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0" weight="duotone" />
        <h3 className="text-sm font-semibold text-red-800 dark:text-red-300">
          Alertes ({alertes.length})
        </h3>
        <CaretDown
          className={`h-4 w-4 text-red-600 dark:text-red-400 ml-auto transition-transform ${deplie ? 'rotate-180' : ''}`}
          weight="bold"
        />
      </button>
      <div className={`space-y-2 mt-3 ${deplie ? '' : 'hidden'}`}>
        {alertes.map((alerte) => {
          const styles =
            alerte.severite === 'haute'
              ? {
                  bg: 'bg-red-100 dark:bg-red-900/30',
                  text: 'text-red-800 dark:text-red-200',
                  icon: 'text-red-600 dark:text-red-400',
                  link: 'text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-red-100',
                }
              : alerte.severite === 'moyenne'
              ? {
                  bg: 'bg-orange-100 dark:bg-orange-900/30',
                  text: 'text-orange-800 dark:text-orange-200',
                  icon: 'text-orange-600 dark:text-orange-400',
                  link: 'text-orange-700 dark:text-orange-300 hover:text-orange-900 dark:hover:text-orange-100',
                }
              : {
                  bg: 'bg-yellow-100 dark:bg-yellow-900/30',
                  text: 'text-yellow-800 dark:text-yellow-200',
                  icon: 'text-yellow-600 dark:text-yellow-400',
                  link: 'text-yellow-700 dark:text-yellow-300 hover:text-yellow-900 dark:hover:text-yellow-100',
                };

          const Icon = alerte.severite === 'haute' ? WarningCircle : Warning;

          return (
            <div key={alerte.id} className={`${styles.bg} rounded-lg p-3`}>
              <div className="flex items-start gap-3">
                <Icon className={`h-5 w-5 ${styles.icon} mt-0.5 flex-shrink-0`} weight="duotone" />
                <div className="flex-1 min-w-0">
                  <h4 className={`text-sm font-semibold ${styles.text}`}>{alerte.titre}</h4>
                  <p className={`text-sm ${styles.text} opacity-90 mt-0.5`}>{alerte.description}</p>
                  {alerte.eleveId && (
                    <Link
                      href={`/admin/eleves/${alerte.eleveId}`}
                      className={`text-sm font-medium ${styles.link} mt-2 inline-flex items-center gap-1 transition-colors`}
                    >
                      Voir la fiche élève
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
