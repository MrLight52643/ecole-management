'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';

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
            // Afficher notification de mise à jour
            toast.info('Nouvelle version disponible', {
              description: 'Une mise à jour de l\'application est prête.',
              duration: Infinity, // Toast reste affiché
              action: {
                label: 'Mettre à jour',
                onClick: () => {
                  // Recharger la page pour activer la nouvelle version
                  window.location.reload();
                },
              },
              cancel: {
                label: 'Plus tard',
                onClick: () => {
                  toast.dismiss();
                },
              },
            });
          }
        });
      });

      // Vérifier périodiquement les mises à jour (toutes les heures)
      setInterval(() => {
        registration.update();
      }, 60 * 60 * 1000); // 1 heure
    }).catch((error) => {
      console.error('Erreur lors de l\'enregistrement du Service Worker:', error);
    });
  }, []);

  return null; // Composant invisible
}
