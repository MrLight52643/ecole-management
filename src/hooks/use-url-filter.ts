'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

// Timers de synchronisation URL en attente, partages par tous les filtres de la page
// pour que useFiltersReset puisse les annuler avant de vider les parametres.
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();

export function useUrlFilter<T extends string = string>(
  key: string,
  defaultValue: string,
  debounceMs = 300,
): [string, (value: T | string) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlValue = searchParams.get(key) ?? defaultValue;

  // Etat local : la saisie s'affiche immediatement, sans attendre la navigation RSC
  // declenchee par router.replace (sinon l'input reste fige a chaque frappe).
  const [value, setValue] = useState(urlValue);
  const syncedRef = useRef(urlValue);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resynchroniser si l'URL change hors de ce hook (reset des filtres, navigation arriere)
  useEffect(() => {
    if (urlValue !== syncedRef.current) {
      syncedRef.current = urlValue;
      setValue(urlValue);
    }
  }, [urlValue]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        pendingTimers.delete(timerRef.current);
      }
    };
  }, []);

  const updateValue = useCallback(
    (newValue: T | string) => {
      setValue(newValue);
      syncedRef.current = newValue;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
        pendingTimers.delete(timerRef.current);
      }

      const timer = setTimeout(() => {
        pendingTimers.delete(timer);
        // Relire l'URL au moment de l'ecriture : elle a pu changer depuis la frappe
        const params = new URLSearchParams(window.location.search);
        if (newValue === defaultValue) {
          params.delete(key);
        } else {
          params.set(key, newValue);
        }
        const qs = params.toString();
        router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
      }, debounceMs);

      timerRef.current = timer;
      pendingTimers.add(timer);
    },
    [router, pathname, key, defaultValue, debounceMs],
  );

  return [value, updateValue];
}

export function useFiltersReset(keys: string[]) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const keysRef = useRef(keys);

  return useCallback(() => {
    // Annuler les ecritures URL en attente, sinon elles reinjecteraient les filtres vides
    pendingTimers.forEach((timer) => clearTimeout(timer));
    pendingTimers.clear();

    const params = new URLSearchParams(searchParams.toString());
    keysRef.current.forEach((k) => params.delete(k));
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [router, pathname, searchParams]);
}
