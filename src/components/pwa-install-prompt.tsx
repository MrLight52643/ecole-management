'use client';

import { useEffect, useState } from 'react';
import { X, Share, Plus } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Détecter iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Vérifier si on est déjà en mode standalone (PWA installée)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone
      || document.referrer.includes('android-app://');

    logger.log('🔍 PWA Install Prompt - Debug:', {
      isStandalone,
      isIOS: isIOSDevice,
      displayMode: window.matchMedia('(display-mode: standalone)').matches,
      navigatorStandalone: (window.navigator as any).standalone,
      referrer: document.referrer,
      userAgent: navigator.userAgent
    });

    // Vérifier si l'utilisateur a déjà refusé l'installation
    const hasDeclined = localStorage.getItem('pwa-install-declined');
    logger.log('🔍 PWA declined before?', hasDeclined);

    if (isStandalone) {
      logger.log('✅ App déjà en mode standalone - popup désactivé');
      return;
    }

    if (hasDeclined) {
      logger.log('⚠️ User a déjà refusé l\'installation - popup désactivé');
      return;
    }

    logger.log('✅ Prêt à écouter beforeinstallprompt...');

    // Si c'est iOS, afficher les instructions manuelles après 2 secondes
    if (isIOSDevice) {
      setTimeout(() => {
        logger.log('📱 Affichage des instructions iOS...');
        setShowPrompt(true);
      }, 2000);
      return;
    }

    // Pour Chrome/Android, capturer l'événement beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      logger.log('🎉 beforeinstallprompt event reçu !', e);
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      // Afficher le prompt après 2 secondes
      setTimeout(() => {
        logger.log('📱 Affichage du popup PWA...');
        setShowPrompt(true);
      }, 2000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Afficher le prompt natif d'installation
    await deferredPrompt.prompt();

    // Attendre le choix de l'utilisateur
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      logger.log('PWA installée avec succès');
    }

    // Cacher le prompt personnalisé
    setShowPrompt(false);
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    // Enregistrer que l'utilisateur a refusé
    localStorage.setItem('pwa-install-declined', 'true');
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  // Instructions pour iOS
  if (isIOS) {
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-sm z-50 animate-in slide-in-from-bottom-5">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">
                Installer l'application
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                Pour installer Mosquée Omar sur votre iPhone/iPad :
              </p>

              <ol className="text-sm text-gray-600 dark:text-gray-300 space-y-2 mb-4">
                <li className="flex items-center gap-2">
                  <span className="flex-shrink-0 w-5 h-5 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center text-xs font-semibold text-blue-600 dark:text-blue-300">1</span>
                  <span>Appuyez sur <Share className="inline w-4 h-4 mx-1" /> (Partager)</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="flex-shrink-0 w-5 h-5 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center text-xs font-semibold text-blue-600 dark:text-blue-300">2</span>
                  <span>Sélectionnez <Plus className="inline w-4 h-4 mx-1" /> "Sur l'écran d'accueil"</span>
                </li>
              </ol>

              <button
                onClick={handleDismiss}
                className="w-full bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-medium py-2 px-4 rounded-md transition-colors"
              >
                Compris
              </button>
            </div>

            <button
              onClick={handleDismiss}
              className="flex-shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Prompt pour Chrome/Android
  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-sm z-50 animate-in slide-in-from-bottom-5">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
              Installer l'application
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
              Installez Mosquée Omar sur votre appareil pour un accès rapide et une meilleure expérience.
            </p>

            <div className="flex gap-2">
              <button
                onClick={handleInstallClick}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors"
              >
                Installer
              </button>
              <button
                onClick={handleDismiss}
                className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-medium py-2 px-4 rounded-md transition-colors"
              >
                Plus tard
              </button>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="flex-shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
