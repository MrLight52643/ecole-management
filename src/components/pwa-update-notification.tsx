'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';

export function PWAUpdateNotification() {
  useEffect(() => {
    // Vérifier si le navigateur supporte les Service Workers
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // Enregistrer le Service Worker et écouter les mises à jour
    navigator.serviceWorker.register('/sw.js').then((registration) => {
      // Écouter les nouvelles versions du Service Worker
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;

        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          // Si nouvelle version installée ET il existe déjà un SW actif
          if (
            newWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            // MISE À JOUR INSTANTANÉE AUTOMATIQUE
            logger.log('[PWA] Nouvelle version détectée - Rechargement automatique...');

            // Notification flash (2 secondes)
            toast.info('Mise à jour en cours...', {
              description: 'Application en cours de mise à jour',
              duration: 2000,
            });

            // Recharger automatiquement après 2 secondes
            setTimeout(() => {
              window.location.reload();
            }, 2000);
          }
        });
      });

      // Vérifier périodiquement les mises à jour (toutes les 5 minutes)
      setInterval(() => {
        registration.update();
      }, 5 * 60 * 1000); // 5 minutes

      // Vérification immédiate au chargement
      registration.update();
    }).catch((error) => {
      logger.error('Erreur lors de l\'enregistrement du Service Worker:', error);
    });

    // Écouter les messages du Service Worker (pour skipWaiting)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Le nouveau SW a pris le contrôle → recharger
      logger.log('[PWA] Nouveau Service Worker activé - Rechargement...');
      window.location.reload();
    });
  }, []);

  return null; // Composant invisible
}
