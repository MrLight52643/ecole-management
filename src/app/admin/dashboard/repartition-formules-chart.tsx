'use client';

import { useState } from 'react';
import type { RepartitionFormules } from '@/lib/actions/dashboard';

interface RepartitionFormulesChartProps {
  data: RepartitionFormules[];
}

// Ordre fixe : la couleur suit la formule, jamais son rang. Un changement de
// classement ne doit pas repeindre les segments.
const ORDRE_FORMULES = [
  'Coran Enfant',
  'Coran Femme Semaine',
  'Coran Femme Weekend',
  'Coran Homme',
  'Arabe Enfant',
  'Arabe Adulte',
];

const NB_SLOTS = 6;
const GRIS_AUTRES = '#9ca3af';
// Valeur produite par getRepartitionFormules pour un eleve sans formule : ce
// n'est pas une categorie, elle ne consomme pas de teinte.
const SANS_FORMULE = 'Non défini';

type Segment = {
  formule: string;
  count: number;
  couleur: string;
};

function construireSegments(data: RepartitionFormules[]): Segment[] {
  const connues = ORDRE_FORMULES.filter((f) => data.some((d) => d.formule === f));
  const inconnues = data
    .map((d) => d.formule)
    .filter((f) => !ORDRE_FORMULES.includes(f) && f !== SANS_FORMULE)
    .sort();

  const ordonnees = [...connues, ...inconnues];
  const retenues = ordonnees.slice(0, NB_SLOTS);
  const surplus = ordonnees.slice(NB_SLOTS);

  const segments: Segment[] = retenues.map((formule, index) => ({
    formule,
    count: data.find((d) => d.formule === formule)?.count ?? 0,
    couleur: `var(--serie-${index + 1})`,
  }));

  // Au-dela de six, on replie la queue plutot que d'inventer une teinte
  if (surplus.length > 0) {
    segments.push({
      formule: 'Autres',
      count: surplus.reduce(
        (total, formule) => total + (data.find((d) => d.formule === formule)?.count ?? 0),
        0
      ),
      couleur: GRIS_AUTRES,
    });
  }

  const sansFormule = data.find((d) => d.formule === SANS_FORMULE);
  if (sansFormule) {
    segments.push({ formule: SANS_FORMULE, count: sansFormule.count, couleur: GRIS_AUTRES });
  }

  return segments.filter((segment) => segment.count > 0);
}

export function RepartitionFormulesChart({ data }: RepartitionFormulesChartProps) {
  const [survole, setSurvole] = useState<string | null>(null);

  const segments = construireSegments(data);
  const total = segments.reduce((somme, segment) => somme + segment.count, 0);

  if (total === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center text-gray-500 dark:text-gray-400">
        Aucune donnée disponible
      </div>
    );
  }

  const part = (count: number) => Math.round((count / total) * 100);

  return (
    <div className="space-y-5">
      <div>
        <div className="text-3xl font-bold text-gray-900 dark:text-white leading-none">{total}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">élèves répartis</div>
      </div>

      {/* Barre empilee : 2px de surface entre les segments */}
      <div className="flex gap-[2px] h-4 w-full">
        {segments.map((segment) => (
          <div
            key={segment.formule}
            role="presentation"
            onMouseEnter={() => setSurvole(segment.formule)}
            onMouseLeave={() => setSurvole(null)}
            title={`${segment.formule} — ${segment.count} élèves (${part(segment.count)}%)`}
            className="first:rounded-l-md last:rounded-r-md transition-opacity cursor-default"
            style={{
              width: `${(segment.count / total) * 100}%`,
              backgroundColor: segment.couleur,
              opacity: survole && survole !== segment.formule ? 0.35 : 1,
            }}
          />
        ))}
      </div>

      {/* Legende : chaque formule est nommee et chiffree, jamais la couleur seule */}
      <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {segments.map((segment) => (
          <div
            key={segment.formule}
            onMouseEnter={() => setSurvole(segment.formule)}
            onMouseLeave={() => setSurvole(null)}
            className="flex items-center gap-2.5 min-w-0 transition-opacity"
            style={{ opacity: survole && survole !== segment.formule ? 0.45 : 1 }}
          >
            <span
              className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
              style={{ backgroundColor: segment.couleur }}
            />
            <span className="text-sm text-gray-600 dark:text-gray-300 truncate flex-1">
              {segment.formule}
            </span>
            <span className="text-sm font-semibold text-gray-900 dark:text-white tabular-nums">
              {segment.count}
            </span>
            <span className="text-xs text-gray-400 dark:text-gray-500 tabular-nums w-9 text-right">
              {part(segment.count)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
