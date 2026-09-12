'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';

const BUILD_ID_KEY = 'pwa-build-v';
const VERSION_CHECK_INTERVAL = 5 * 60 * 1000;

// Sans purge, les caches Workbox continuent de servir les assets de l'ancienne
// version (CacheFirst : 30 jours sur next-static, 7 jours sur static-assets)
async function purgeCaches() {
  if (!('caches' in window)) return;
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  } catch {
    // Cache API indisponible, on ignore
  }
}

async function reloadWithFreshCache() {
  await purgeCaches();
  window.location.reload();
}

async function checkBuildVersion() {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    const { v } = await res.json();
    const stored = localStorage.getItem(BUILD_ID_KEY);
    localStorage.setItem(BUILD_ID_KEY, v);
    if (stored && stored !== v) {
      logger.log('[PWA] Nouvelle version détectée au lancement - Rechargement...');
      await reloadWithFreshCache();
    }
  } catch {
    // Réseau indisponible, on ignore
  }
}

export function PWAUpdateNotification() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const hadControllerRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // Vérification immédiate de version à l'ouverture de l'app
    checkBuildVersion();

    // Capturer si un SW contrôle déjà la page avant l'enregistrement
    hadControllerRef.current = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.register('/sw.js').then((registration) => {
      registrationRef.current = registration;

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (
            newWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            logger.log('[PWA] Nouvelle version détectée - Rechargement automatique...');
            toast.info('Mise à jour en cours...', {
              description: 'Application en cours de mise à jour',
              duration: 2000,
            });
            setTimeout(() => {
              reloadWithFreshCache();
            }, 2000);
          }
        });
      });

      registration.update();
    }).catch((error) => {
      logger.error('Erreur lors de l\'enregistrement du Service Worker:', error);
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Ignorer le premier contrôleur (installation initiale du SW)
      if (!hadControllerRef.current) {
        hadControllerRef.current = true;
        return;
      }
      // Éviter les rechargements multiples si l'événement se déclenche plusieurs fois
      if (isRefreshingRef.current) return;
      isRefreshingRef.current = true;
      logger.log('[PWA] Nouveau Service Worker activé - Rechargement...');
      reloadWithFreshCache();
    });

    // Vérifier la version et les mises à jour SW au retour au premier plan (PWA minimisée)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkBuildVersion();
        if (registrationRef.current) {
          registrationRef.current.update();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Retour arrière navigateur : la page est restaurée depuis le bfcache sans
    // remonter le composant, donc aucune vérification de version n'aurait lieu
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      checkBuildVersion();
      if (registrationRef.current) {
        registrationRef.current.update();
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    // Onglet laissé ouvert sur la même page : aucun autre déclencheur ne s'active
    const intervalId = setInterval(() => {
      checkBuildVersion();
      if (registrationRef.current) {
        registrationRef.current.update();
      }
    }, VERSION_CHECK_INTERVAL);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      clearInterval(intervalId);
    };
  }, []);

  // Vérifier les mises à jour à chaque changement de page
  useEffect(() => {
    if (registrationRef.current) {
      registrationRef.current.update();
    }
  }, [pathname]);

  return null;
}
