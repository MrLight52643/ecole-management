'use client';

import { useCallback, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

// Saisie conservee 5 min en sessionStorage : survit au rafraichissement et a la mise a jour
// PWA, disparait a la fermeture de l'onglet ou de l'application.
const PREFIXE = 'persist:';
const DUREE_MS = 5 * 60 * 1000;

function remplacer(_cle: string, valeur: unknown) {
  if (valeur instanceof Set) return { __set: [...valeur] };
  if (valeur instanceof Map) return { __map: [...valeur] };
  return valeur;
}

function reconstruire(_cle: string, valeur: unknown) {
  if (valeur && typeof valeur === 'object') {
    if ('__set' in valeur) return new Set((valeur as { __set: unknown[] }).__set);
    if ('__map' in valeur) return new Map((valeur as { __map: [unknown, unknown][] }).__map);
  }
  return valeur;
}

export function lirePersistance<T>(cle: string): T | undefined {
  try {
    const brut = window.sessionStorage.getItem(PREFIXE + cle);
    if (!brut) return undefined;
    const { v, t } = JSON.parse(brut, reconstruire) as { v: T; t: number };
    if (Date.now() - t > DUREE_MS) {
      window.sessionStorage.removeItem(PREFIXE + cle);
      return undefined;
    }
    return v;
  } catch {
    return undefined;
  }
}

export function ecrirePersistance(cle: string, valeur: unknown) {
  try {
    window.sessionStorage.setItem(PREFIXE + cle, JSON.stringify({ v: valeur, t: Date.now() }, remplacer));
  } catch {
    // Storage plein ou bloque (navigation privee) : la saisie reste simplement non persistee
  }
}

export function effacerPersistance(cle: string) {
  try {
    window.sessionStorage.removeItem(PREFIXE + cle);
  } catch {
    // Storage bloque : rien a effacer
  }
}

export function usePersistedState<T>(cle: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [valeur, setValeur] = useState(initial);
  // Valeur initiale figee au montage : revenir a elle efface l'entree au lieu de la stocker
  const initialRef = useRef(JSON.stringify(initial, remplacer));

  // Lecture apres montage : le rendu serveur et le premier rendu client restent identiques
  useLayoutEffect(() => {
    const stockee = lirePersistance<T>(cle);
    if (stockee !== undefined) setValeur(stockee);
  }, [cle]);

  const setPersiste = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      setValeur((precedent) => {
        const suivant = typeof action === 'function' ? (action as (p: T) => T)(precedent) : action;
        if (JSON.stringify(suivant, remplacer) === initialRef.current) effacerPersistance(cle);
        else ecrirePersistance(cle, suivant);
        return suivant;
      });
    },
    [cle],
  );

  return [valeur, setPersiste];
}
