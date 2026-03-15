'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  checkSubscriptionStatus,
} from '@/lib/notifications/subscribe';
import { toast } from 'sonner';

type NotificationStatus = {
  summary?: {
    vapidConfigured: boolean;
    userAuthenticated: boolean;
    hasActiveSubscription: boolean;
    ready: boolean;
  };
  diagnostics?: Array<{
    level: 'error' | 'warning' | 'success';
    message: string;
    fix?: string;
  }>;
  checks?: {
    subscriptions?: {
      active: number;
      total: number;
    };
  };
};

export function PushNotificationSetup() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);

  useEffect(() => {
    // Vérifier le statut au chargement et resynchroniser la subscription
    const initNotifications = async () => {
      const subscribed = await checkSubscriptionStatus();
      setIsSubscribed(subscribed);

      if (subscribed) {
        // Resynchroniser la subscription côté serveur à chaque chargement
        // Cela corrige les cas où les clés VAPID ont changé
        try {
          const registration = await navigator.serviceWorker.ready;
          const existingSub = await registration.pushManager.getSubscription();

          if (existingSub) {
            // Vérifier que la clé VAPID correspond
            const currentKey = (await import('@/lib/notifications/vapid')).getPublicVapidKey();
            const subKey = existingSub.options?.applicationServerKey;

            if (currentKey && subKey) {
              // Comparer les clés - si différentes, recréer la subscription
              const keyArray = new Uint8Array(subKey);
              const padding = '='.repeat((4 - (currentKey.length % 4)) % 4);
              const base64 = (currentKey + padding).replace(/-/g, '+').replace(/_/g, '/');
              const rawData = window.atob(base64);
              const expectedArray = new Uint8Array(rawData.length);
              for (let i = 0; i < rawData.length; ++i) {
                expectedArray[i] = rawData.charCodeAt(i);
              }

              const keysMatch = keyArray.length === expectedArray.length &&
                keyArray.every((v, i) => v === expectedArray[i]);

              if (!keysMatch) {
                // Clé VAPID différente → désabonner et réabonner
                console.log('[PushNotification] Clé VAPID changée, renouvellement...');
                await existingSub.unsubscribe();
                const result = await subscribeToPushNotifications();
                if (result.success) {
                  console.log('[PushNotification] Subscription renouvelée');
                } else {
                  console.error('[PushNotification] Échec renouvellement:', result.error);
                  setIsSubscribed(false);
                }
                return;
              }
            }

            // Même clé VAPID → juste resynchroniser l'endpoint côté serveur
            await fetch('/api/notifications/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                subscription: existingSub.toJSON(),
                deviceInfo: {
                  userAgent: navigator.userAgent,
                  platform: navigator.platform,
                  language: navigator.language,
                },
              }),
            });
          }
        } catch (err) {
          console.error('[PushNotification] Erreur resync:', err);
        }
      } else if (!sessionStorage.getItem('push-prompt-dismissed')) {
        setTimeout(() => setShowPrompt(true), 3000);
      }
    };

    initNotifications();
  }, []);

  const fetchStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/notifications/status');
      const data = await res.json();
      setStatus(data);
    } catch (error) {
      console.error('Erreur fetch status:', error);
    }
    setStatusLoading(false);
  };

  const handleTest = async () => {
    setTestLoading(true);
    try {
      const res = await fetch('/api/notifications/test');
      const data = await res.json();
      if (data.success) {
        toast.success('Notification de test envoyée !', {
          description: data.message,
        });
      } else {
        toast.error('Échec du test', {
          description: data.message || data.error,
        });
      }
    } catch (error) {
      toast.error('Erreur', {
        description: 'Impossible d\'envoyer la notification de test',
      });
    }
    setTestLoading(false);
  };

  const handleSubscribe = async () => {
    setIsLoading(true);

    // Vérifier d'abord la permission du navigateur
    if (Notification.permission === 'denied') {
      toast.error('Notifications bloquées', {
        description: 'Vous devez autoriser les notifications dans les paramètres de votre navigateur',
        duration: 5000,
      });
      setIsLoading(false);
      return;
    }

    const result = await subscribeToPushNotifications();

    if (result.success) {
      setIsSubscribed(true);
      setShowPrompt(false);
      toast.success('Notifications activées !', {
        description: 'Vous recevrez désormais des notifications en temps réel',
      });
      // Rafraîchir le statut
      fetchStatus();
    } else {
      console.error('[PushNotification] Erreur subscribe:', result.error);
      toast.error('Erreur', {
        description: result.error || 'Impossible d\'activer les notifications',
        duration: 5000,
      });
    }

    setIsLoading(false);
  };

  const handleUnsubscribe = async () => {
    setIsLoading(true);

    const result = await unsubscribeFromPushNotifications();

    if (result.success) {
      setIsSubscribed(false);
      setDismissed(false); // Permettre de réafficher le prompt plus tard
      toast.success('Notifications désactivées', {
        description: 'Vous ne recevrez plus de notifications push',
      });
      // Rafraîchir le statut
      fetchStatus();
    } else {
      console.error('[PushNotification] Erreur unsubscribe:', result.error);
      toast.error('Erreur', {
        description: result.error || 'Impossible de désactiver les notifications',
      });
    }

    setIsLoading(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
    sessionStorage.setItem('push-prompt-dismissed', 'true');
  };

  // Ne rien afficher si les notifications ne sont pas supportées
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return null;
  }

  return (
    <>
      {/* Bouton dans la navbar/header avec Popover */}
      <Popover open={popoverOpen} onOpenChange={(open) => {
        setPopoverOpen(open);
        if (open) fetchStatus();
      }}>
        <PopoverTrigger asChild>
          <div className="relative">
            <Button
              variant="outline"
              size="icon"
              title={isSubscribed ? 'Notifications activées' : 'Notifications désactivées'}
              className={
                isSubscribed
                  ? 'border-green-500 bg-green-50 text-green-600 hover:bg-green-100 hover:text-green-700 dark:bg-green-950 dark:text-green-400 dark:hover:bg-green-900'
                  : 'border-gray-300 text-gray-500 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-800'
              }
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : isSubscribed ? (
                <Bell className="h-5 w-5" />
              ) : (
                <BellOff className="h-5 w-5" />
              )}
            </Button>

            {/* Indicateur d'état */}
            {isSubscribed ? (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500 border-2 border-white dark:border-gray-900"></span>
              </span>
            ) : !dismissed ? (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 border-white dark:border-gray-900"></span>
              </span>
            ) : null}
          </div>
        </PopoverTrigger>

        <PopoverContent className="w-80" align="end">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-sm">Notifications Push</h4>
              {isSubscribed ? (
                <span className="flex items-center gap-1 text-xs text-green-600">
                  <CheckCircle className="h-3 w-3" />
                  Activées
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-gray-500">
                  <AlertCircle className="h-3 w-3" />
                  Désactivées
                </span>
              )}
            </div>

            {/* Statut */}
            {statusLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
              </div>
            ) : status ? (
              <div className="space-y-3">
                {/* Diagnostics */}
                <div className="space-y-1">
                  {status.diagnostics?.map((diag, i) => (
                    <div
                      key={i}
                      className={`text-xs p-2 rounded ${
                        diag.level === 'error'
                          ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : diag.level === 'warning'
                            ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300'
                            : 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300'
                      }`}
                    >
                      <div className="font-medium">{diag.message}</div>
                      {diag.fix && (
                        <div className="text-xs opacity-75 mt-0.5">{diag.fix}</div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Info subscriptions */}
                {status.checks?.subscriptions && (
                  <div className="text-xs text-gray-500">
                    Appareils enregistrés : {status.checks.subscriptions.active} actif(s) / {status.checks.subscriptions.total} total
                  </div>
                )}
              </div>
            ) : null}

            {/* Actions */}
            <div className="flex flex-col gap-2 pt-2 border-t">
              {isSubscribed ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleTest}
                    disabled={testLoading}
                    className="w-full"
                  >
                    {testLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Bell className="h-4 w-4 mr-2" />
                    )}
                    Tester les notifications
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleUnsubscribe}
                    disabled={isLoading}
                    className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <BellOff className="h-4 w-4 mr-2" />
                    Désactiver
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={handleSubscribe}
                  disabled={isLoading}
                  className="w-full"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Bell className="h-4 w-4 mr-2" />
                  )}
                  Activer les notifications
                </Button>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Prompt flottant pour encourager l'activation */}
      {showPrompt && !isSubscribed && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-white dark:bg-gray-800 shadow-lg rounded-lg border border-gray-200 dark:border-gray-700 p-4 animate-in slide-in-from-bottom-5">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <Bell className="h-6 w-6 text-blue-600" />
            </div>

            <div className="flex-1">
              <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                Activer les notifications
              </h3>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                Recevez des notifications en temps réel pour les absences, récitations et déductions de points.
              </p>

              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  onClick={handleSubscribe}
                  disabled={isLoading}
                  className="text-xs"
                >
                  Activer
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleDismiss}
                  className="text-xs"
                >
                  Plus tard
                </Button>
              </div>
            </div>

            <button
              onClick={handleDismiss}
              className="flex-shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
