'use client';

import { useEffect, useState } from 'react';
import { getReunionsEnDirect } from '@/lib/actions/reunions';
import { cn } from '@/lib/utils';

// Une seule interrogation partagée par tous les ronds affichés (sidebar, menu mobile, page)
let dernierResultat: string[] = [];
const abonnes = new Set<(ids: string[]) => void>();
let intervalle: ReturnType<typeof setInterval> | null = null;

function charger() {
  getReunionsEnDirect().then((ids) => {
    dernierResultat = ids;
    abonnes.forEach((abonne) => abonne(ids));
  });
}

/**
 * Identifiants des réunions dont l'appel est en cours, relus toutes les 30 secondes
 */
export function useReunionsEnDirect() {
  const [enDirect, setEnDirect] = useState<string[]>(dernierResultat);

  useEffect(() => {
    abonnes.add(setEnDirect);
    if (!intervalle) {
      charger();
      intervalle = setInterval(charger, 30000);
    }
    return () => {
      abonnes.delete(setEnDirect);
      if (abonnes.size === 0 && intervalle) {
        clearInterval(intervalle);
        intervalle = null;
      }
    };
  }, []);

  return enDirect;
}

/**
 * Rond rouge pulsant : un appel est en direct
 */
export function RondDirect({ className }: { className?: string }) {
  return (
    <span className={cn('relative inline-flex h-2.5 w-2.5 shrink-0', className)} aria-label="En direct">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
    </span>
  );
}

/**
 * Rond rouge affiché dans la navigation quand au moins une réunion est en direct
 */
export function PointDirect({ className }: { className?: string }) {
  const enDirect = useReunionsEnDirect();

  if (enDirect.length === 0) {
    return null;
  }

  return <RondDirect className={className} />;
}
