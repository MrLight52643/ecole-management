'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, Smartphone, Monitor, Apple, CheckCircle2, Share, PlusSquare } from 'lucide-react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export default function InstallerPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    // Détecter la plateforme
    const userAgent = navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);

    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);
    setIsDesktop(!isIOSDevice && !isAndroidDevice);

    // Vérifier si déjà installé
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    // Écouter l'événement beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Écouter l'installation
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-950 py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="h-24 w-24 bg-primary rounded-2xl flex items-center justify-center shadow-lg">
              <Download className="h-12 w-12 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Installer l'Application</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Installez notre application pour un accès rapide et une meilleure expérience
          </p>
        </div>

        {/* Statut installé */}
        {isInstalled && (
          <Card className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 text-green-700 dark:text-green-400">
                <CheckCircle2 className="h-8 w-8" />
                <div>
                  <p className="font-semibold text-lg">Application installée</p>
                  <p className="text-sm text-green-600 dark:text-green-500">Vous pouvez maintenant l'ouvrir depuis votre écran d'accueil</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Bouton d'installation (Chrome, Edge, etc.) */}
        {deferredPrompt && !isInstalled && (
          <Card className="border-primary/20 shadow-lg">
            <CardHeader className="text-center">
              <CardTitle>Installation rapide</CardTitle>
              <CardDescription>Cliquez sur le bouton ci-dessous pour installer</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center pb-8">
              <Button size="lg" onClick={handleInstall} className="gap-2 text-lg px-8 py-6">
                <Download className="h-6 w-6" />
                Installer l'application
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Instructions selon la plateforme */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-center text-gray-800 dark:text-gray-200">
            Instructions d'installation
          </h2>

          {/* iOS */}
          <Card className={isIOS ? 'ring-2 ring-primary' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Apple className="h-5 w-5" />
                iPhone / iPad (Safari)
                {isIOS && <span className="text-xs bg-primary text-white px-2 py-1 rounded-full ml-2">Votre appareil</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">1</div>
                <div className="flex-1">
                  <p>Appuyez sur le bouton <strong>Partager</strong></p>
                  <Share className="h-5 w-5 text-blue-500 mt-1" />
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">2</div>
                <div className="flex-1">
                  <p>Faites défiler et appuyez sur <strong>"Sur l'écran d'accueil"</strong></p>
                  <PlusSquare className="h-5 w-5 text-gray-600 dark:text-gray-400 mt-1" />
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">3</div>
                <p className="flex-1">Appuyez sur <strong>"Ajouter"</strong></p>
              </div>
            </CardContent>
          </Card>

          {/* Android */}
          <Card className={isAndroid && !deferredPrompt ? 'ring-2 ring-primary' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Android (Chrome)
                {isAndroid && <span className="text-xs bg-primary text-white px-2 py-1 rounded-full ml-2">Votre appareil</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {deferredPrompt ? (
                <p className="text-green-600 dark:text-green-400 font-medium">
                  Utilisez le bouton "Installer l'application" ci-dessus
                </p>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">1</div>
                    <p className="flex-1">Appuyez sur le menu <strong>(3 points)</strong> en haut à droite</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">2</div>
                    <p className="flex-1">Appuyez sur <strong>"Installer l'application"</strong> ou <strong>"Ajouter à l'écran d'accueil"</strong></p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">3</div>
                    <p className="flex-1">Confirmez en appuyant sur <strong>"Installer"</strong></p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Desktop */}
          <Card className={isDesktop && !deferredPrompt ? 'ring-2 ring-primary' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Monitor className="h-5 w-5" />
                Ordinateur (Chrome / Edge)
                {isDesktop && <span className="text-xs bg-primary text-white px-2 py-1 rounded-full ml-2">Votre appareil</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {deferredPrompt ? (
                <p className="text-green-600 dark:text-green-400 font-medium">
                  Utilisez le bouton "Installer l'application" ci-dessus
                </p>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">1</div>
                    <p className="flex-1">Cherchez l'icône d'installation dans la barre d'adresse (à droite)</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">2</div>
                    <p className="flex-1">Ou cliquez sur le menu <strong>(3 points)</strong> puis <strong>"Installer..."</strong></p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold dark:text-gray-200">3</div>
                    <p className="flex-1">Confirmez l'installation</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Avantages */}
        <Card className="bg-gray-50 dark:bg-gray-900">
          <CardHeader>
            <CardTitle className="text-center">Pourquoi installer l'application ?</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-gray-700 dark:text-gray-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-500" />
                <span>Accès rapide depuis l'écran d'accueil</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-500" />
                <span>Fonctionne hors connexion (mode limité)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-500" />
                <span>Notifications push</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-500" />
                <span>Expérience plein écran</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* Retour */}
        <div className="text-center">
          <a href="/" className="text-primary hover:underline">
            Retour à l'accueil
          </a>
        </div>
      </div>
    </div>
  );
}
