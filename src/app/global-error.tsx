'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log l'erreur pour le debug (optionnel)
    console.error('Global error:', error);
    fetch('/api/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        boundary: 'global',
        message: error.message,
        digest: error.digest,
        stack: error.stack,
        url: window.location.pathname + window.location.search,
      }),
    }).catch(() => {});
  }, [error]);

  // Détecter si c'est une erreur de connexion
  const isNetworkError =
    error.message?.toLowerCase().includes('network') ||
    error.message?.toLowerCase().includes('fetch') ||
    error.message?.toLowerCase().includes('failed to fetch') ||
    error.message?.toLowerCase().includes('load failed') ||
    error.message?.toLowerCase().includes('connexion') ||
    error.message?.toLowerCase().includes('timeout') ||
    error.message?.toLowerCase().includes('offline') ||
    !navigator.onLine;

  if (isNetworkError) {
    return (
      <html lang="fr">
        <body>
          <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 p-4">
            <div className="text-center max-w-md">
              {/* Icône */}
              <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-orange-100 flex items-center justify-center">
                <WifiOff className="w-10 h-10 text-orange-500" />
              </div>

              {/* Titre */}
              <h1 className="text-2xl font-bold text-gray-900 mb-3">
                Problème de connexion
              </h1>

              {/* Message convivial */}
              <p className="text-gray-600 mb-6 leading-relaxed">
                Impossible de se connecter au serveur.
                Vérifiez votre connexion internet et réessayez.
              </p>

              {/* Bouton réessayer */}
              <button
                onClick={() => reset()}
                className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-lg"
              >
                <RefreshCw className="w-5 h-5" />
                Réessayer
              </button>
            </div>
          </div>
        </body>
      </html>
    );
  }

  // Erreur générique
  return (
    <html lang="fr">
      <body>
        <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 p-4">
          <div className="text-center max-w-md">
            {/* Icône */}
            <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>

            {/* Titre */}
            <h1 className="text-2xl font-bold text-gray-900 mb-3">
              Une erreur est survenue
            </h1>

            {/* Message convivial */}
            <p className="text-gray-600 mb-6 leading-relaxed">
              Désolé, quelque chose s&apos;est mal passé.
              Veuillez réessayer ou revenir plus tard.
            </p>

            {/* Boutons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => reset()}
                className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-lg"
              >
                <RefreshCw className="w-5 h-5" />
                Réessayer
              </button>
              <button
                onClick={() => (window.location.href = '/')}
                className="inline-flex items-center justify-center gap-2 bg-gray-200 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-300 transition-colors font-medium"
              >
                Retour à l&apos;accueil
              </button>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
