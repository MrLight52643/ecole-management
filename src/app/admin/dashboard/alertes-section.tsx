'use client';

import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import Link from 'next/link';
import type { Alerte } from '@/lib/actions/dashboard';

interface AlertesSectionProps {
  alertes: Alerte[];
}

export function AlertesSection({ alertes }: AlertesSectionProps) {
  if (alertes.length === 0) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5 text-green-600" />
          <p className="text-sm text-green-800 font-medium">Aucune alerte pour le moment</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {alertes.map((alerte) => {
        const bgColor =
          alerte.severite === 'haute'
            ? 'bg-red-50 border-red-200'
            : alerte.severite === 'moyenne'
            ? 'bg-orange-50 border-orange-200'
            : 'bg-yellow-50 border-yellow-200';

        const textColor =
          alerte.severite === 'haute'
            ? 'text-red-800'
            : alerte.severite === 'moyenne'
            ? 'text-orange-800'
            : 'text-yellow-800';

        const Icon =
          alerte.severite === 'haute'
            ? AlertCircle
            : alerte.severite === 'moyenne'
            ? AlertTriangle
            : Info;

        const iconColor =
          alerte.severite === 'haute'
            ? 'text-red-600'
            : alerte.severite === 'moyenne'
            ? 'text-orange-600'
            : 'text-yellow-600';

        return (
          <div key={alerte.id} className={`${bgColor} border rounded-lg p-4`}>
            <div className="flex items-start gap-3">
              <Icon className={`h-5 w-5 ${iconColor} mt-0.5 flex-shrink-0`} />
              <div className="flex-1">
                <h4 className={`text-sm font-semibold ${textColor}`}>{alerte.titre}</h4>
                <p className={`text-sm ${textColor} mt-1`}>{alerte.description}</p>
                {alerte.eleveId && (
                  <Link
                    href={`/admin/eleves/${alerte.eleveId}`}
                    className={`text-sm ${textColor} underline mt-2 inline-block hover:opacity-80`}
                  >
                    Voir la fiche élève →
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
