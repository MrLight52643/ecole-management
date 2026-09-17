'use client';

import { useEffect, useRef } from 'react';
import { marquerDevoirsVus } from '@/lib/actions/devoirs';

interface PaireDevoirEleve {
  devoir_id: string;
  eleve_id: string;
}

/**
 * Marque comme vus les devoirs affiches a l'ecran des que le parent les voit.
 * Chaque paire n'est envoyee qu'une fois par montage : le refresh declenche par
 * l'action ne relance donc pas d'appel.
 */
export function useDevoirsAutoVus(paires: PaireDevoirEleve[]) {
  const dejaEnvoyees = useRef(new Set<string>());

  useEffect(() => {
    const nouvelles = paires.filter(
      (p) => !dejaEnvoyees.current.has(`${p.devoir_id}:${p.eleve_id}`)
    );

    if (nouvelles.length === 0) {
      return;
    }

    nouvelles.forEach((p) => dejaEnvoyees.current.add(`${p.devoir_id}:${p.eleve_id}`));
    marquerDevoirsVus(nouvelles);
  }, [paires]);
}
