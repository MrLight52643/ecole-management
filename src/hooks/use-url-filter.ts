'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { effacerPersistance, ecrirePersistance, lirePersistance } from './use-persisted-state';

// Timers de synchronisation URL en attente, partages par tous les filtres de la page
// pour que useFiltersReset puisse les annuler avant de vider les parametres.
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
// Filtres montes, prevenus par useFiltersReset pour abandonner leur saisie en cours
const resetListeners = new Set<(keys: string[]) => void>();
// Filtres persistes a remettre dans l'URL, regroupes en une seule navigation au montage
const restaurations = new Map<string, string>();

const clePersistance = (pathname: string, key: string) => `url:${pathname}:${key}`;

export function useUrlFilter<T extends string = string>(
  key: string,
  defaultValue: string,
  debounceMs = 300,
  persister = false,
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
  // Vrai tant que la derniere saisie n'est pas encore arrivee dans l'URL
  const enCoursRef = useRef(false);

  // Resynchroniser si l'URL change hors de ce hook (reset des filtres, navigation arriere).
  // Pendant une saisie, l'URL passe par nos propres valeurs intermediaires (une navigation
  // RSC lente rend ?q=abc alors qu'on a deja tape abcd) : les ignorer, sinon l'input recule.
  useEffect(() => {
    if (urlValue === syncedRef.current) {
      enCoursRef.current = false;
      return;
    }
    if (enCoursRef.current) return;
    syncedRef.current = urlValue;
    setValue(urlValue);
  }, [urlValue]);

  // Filtre absent de l'URL mais choisi il y a moins de 5 min (refresh, retour sur la page) : le reprendre
  useEffect(() => {
    if (!persister || searchParams.has(key)) return;
    const stockee = lirePersistance<string>(clePersistance(pathname, key));
    if (stockee === undefined || stockee === defaultValue) return;
    syncedRef.current = stockee;
    enCoursRef.current = true;
    setValue(stockee);
    restaurations.set(key, stockee);
    if (restaurations.size > 1) return;
    queueMicrotask(() => {
      const params = new URLSearchParams(window.location.search);
      restaurations.forEach((v, k) => params.set(k, v));
      restaurations.clear();
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onReset = (keys: string[]) => {
      if (!keys.includes(key)) return;
      if (persister) effacerPersistance(clePersistance(pathname, key));
      enCoursRef.current = false;
      syncedRef.current = defaultValue;
      setValue(defaultValue);
    };
    resetListeners.add(onReset);
    return () => {
      resetListeners.delete(onReset);
    };
  }, [key, defaultValue, persister, pathname]);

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
      enCoursRef.current = true;
      if (persister) {
        if (newValue === defaultValue) effacerPersistance(clePersistance(pathname, key));
        else ecrirePersistance(clePersistance(pathname, key), newValue);
      }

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
        // URL deja a jour : aucune navigation ne viendra cloturer la saisie
        if ((params.get(key) ?? defaultValue) === (new URLSearchParams(window.location.search).get(key) ?? defaultValue)) {
          enCoursRef.current = false;
          return;
        }
        router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
      }, debounceMs);

      timerRef.current = timer;
      pendingTimers.add(timer);
    },
    [router, pathname, key, defaultValue, debounceMs, persister],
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
    resetListeners.forEach((listener) => listener(keysRef.current));

    const params = new URLSearchParams(searchParams.toString());
    keysRef.current.forEach((k) => params.delete(k));
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [router, pathname, searchParams]);
}
