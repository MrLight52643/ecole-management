'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';

const BUILD_ID_KEY = 'pwa-build-v';

async function checkBuildVersion() {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    const { v } = await res.json();
    const stored = localStorage.getItem(BUILD_ID_KEY);
    localStorage.setItem(BUILD_ID_KEY, v);
    if (stored && stored !== v) {
      logger.log('[PWA] Nouvelle version détectée au lancement - Rechargement...');
      window.location.reload();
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
              window.location.reload();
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
      window.location.reload();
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

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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
