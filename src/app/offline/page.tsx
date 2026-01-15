'use client';

import { WifiOff, RefreshCw } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <div className="text-center max-w-md">
        {/* Icône */}
        <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
          <WifiOff className="w-10 h-10 text-orange-500" />
        </div>

        {/* Titre */}
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
          Pas de connexion internet
        </h1>

        {/* Message convivial */}
        <p className="text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
          Il semble que vous n&apos;êtes pas connecté à internet.
          Vérifiez votre Wi-Fi ou vos données mobiles, puis réessayez.
        </p>

        {/* Conseils */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 mb-6 text-left shadow-sm border border-gray-200 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
            Quelques vérifications :
          </p>
          <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
            <li>• Le mode avion est-il désactivé ?</li>
            <li>• Êtes-vous connecté au Wi-Fi ?</li>
            <li>• Avez-vous des données mobiles ?</li>
          </ul>
        </div>

        {/* Bouton réessayer */}
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-lg shadow-blue-500/25"
        >
          <RefreshCw className="w-5 h-5" />
          Réessayer
        </button>
      </div>
    </div>
  );
}
