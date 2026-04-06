'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';

export function PWAUpdateNotification() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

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
      logger.log('[PWA] Nouveau Service Worker activé - Rechargement...');
      window.location.reload();
    });
  }, []);

  // Vérifier les mises à jour à chaque changement de page
  useEffect(() => {
    if (registrationRef.current) {
      registrationRef.current.update();
    }
  }, [pathname]);

  return null;
}
