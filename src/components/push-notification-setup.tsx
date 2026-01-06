'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  checkSubscriptionStatus,
} from '@/lib/notifications/subscribe';
import { toast } from 'sonner';

export function PushNotificationSetup() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Vérifier le statut au chargement
    checkSubscriptionStatus().then((status) => {
      setIsSubscribed(status);

      // Afficher le prompt si pas abonné et pas déjà dismissed
      if (!status && !sessionStorage.getItem('push-prompt-dismissed')) {
        setTimeout(() => setShowPrompt(true), 3000); // 3s après le chargement
      }
    });
  }, []);

  const handleSubscribe = async () => {
    setIsLoading(true);

    const result = await subscribeToPushNotifications();

    if (result.success) {
      setIsSubscribed(true);
      setShowPrompt(false);
      toast.success('Notifications activées !', {
        description: 'Vous recevrez désormais des notifications en temps réel',
      });
    } else {
      toast.error('Erreur', {
        description: result.error || 'Impossible d\'activer les notifications',
      });
    }

    setIsLoading(false);
  };

  const handleUnsubscribe = async () => {
    setIsLoading(true);

    const result = await unsubscribeFromPushNotifications();

    if (result.success) {
      setIsSubscribed(false);
      toast.success('Notifications désactivées', {
        description: 'Vous ne recevrez plus de notifications push',
      });
    } else {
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
      {/* Bouton dans la navbar/header */}
      <div className="relative">
        <Button
          variant={isSubscribed ? 'default' : 'outline'}
          size="icon"
          onClick={isSubscribed ? handleUnsubscribe : handleSubscribe}
          disabled={isLoading}
          title={isSubscribed ? 'Désactiver les notifications' : 'Activer les notifications'}
        >
          {isSubscribed ? (
            <Bell className="h-5 w-5" />
          ) : (
            <BellOff className="h-5 w-5" />
          )}
        </Button>

        {!isSubscribed && !dismissed && (
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </span>
        )}
      </div>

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
