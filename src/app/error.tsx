'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw, WifiOff, Home } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Page error:', error);
    fetch('/api/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        boundary: 'page',
        message: error.message,
        digest: error.digest,
        stack: error.stack,
        url: window.location.pathname + window.location.search,
      }),
    }).catch(() => {});
  }, [error]);

  // Bundle périmé : après un redéploiement, un onglet resté ouvert rend un
  // composant introuvable (React #130) ou ne charge plus son chunk. Recharger
  // avec des caches vides répare, là où l'écran d'erreur laisse l'utilisateur bloqué.
  const isStaleBundleError =
    error.message?.includes('Minified React error #130') ||
    error.name === 'ChunkLoadError' ||
    error.message?.toLowerCase().includes('loading chunk') ||
    error.message?.toLowerCase().includes('dynamically imported module');

  useEffect(() => {
    if (!isStaleBundleError) return;

    // Un rechargement qui échoue ne doit pas boucler : une seule tentative par minute
    let lastAttempt = 0;
    try {
      lastAttempt = Number(sessionStorage.getItem('stale-bundle-reload')) || 0;
    } catch {
      // sessionStorage indisponible (navigation privée), on tente quand même
    }
    if (Date.now() - lastAttempt < 60_000) return;

    try {
      sessionStorage.setItem('stale-bundle-reload', String(Date.now()));
    } catch {
      // Sans garde-fou persistant, on tente le rechargement une seule fois de toute façon
    }

    (async () => {
      if ('caches' in window) {
        const keys = await caches.keys().catch(() => [] as string[]);
        await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
      }
      window.location.reload();
    })();
  }, [isStaleBundleError]);

  // Détecter si c'est une erreur de connexion
  const isNetworkError =
    error.message?.toLowerCase().includes('network') ||
    error.message?.toLowerCase().includes('fetch') ||
    error.message?.toLowerCase().includes('failed to fetch') ||
    error.message?.toLowerCase().includes('load failed') ||
    error.message?.toLowerCase().includes('connexion') ||
    error.message?.toLowerCase().includes('timeout') ||
    error.message?.toLowerCase().includes('offline') ||
    (typeof navigator !== 'undefined' && !navigator.onLine);

  if (isNetworkError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="mx-auto mb-6 w-16 h-16 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
            <WifiOff className="w-8 h-8 text-orange-500" />
          </div>

          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
            Problème de connexion
          </h2>

          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Impossible de charger cette page.
            Vérifiez votre connexion internet.
          </p>

          <button
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-4">
      <div className="text-center max-w-md">
        <div className="mx-auto mb-6 w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>

        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
          Oups ! Une erreur est survenue
        </h2>

        <p className="text-gray-600 dark:text-gray-300 mb-6">
          Désolé, nous n&apos;avons pas pu charger cette page.
          Veuillez réessayer.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Réessayer
          </button>
          <button
            onClick={() => (window.location.href = '/')}
            className="inline-flex items-center justify-center gap-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 px-5 py-2.5 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium"
          >
            <Home className="w-4 h-4" />
            Accueil
          </button>
        </div>
      </div>
    </div>
  );
}
