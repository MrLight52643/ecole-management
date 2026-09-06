/**
 * Service Worker - Handler pour les notifications push
 * Ce fichier sera importé par le Service Worker principal
 */

// Écouter l'événement push
self.addEventListener('push', (event) => {
  console.log('[SW Push] Notification reçue:', event);

  if (!event.data) {
    console.warn('[SW Push] Notification vide, ignorée');
    return;
  }

  try {
    const payload = event.data.json();
    console.log('[SW Push] Payload:', payload);

    const { title, body, icon, badge, data } = payload;

    // Options de notification
    const options = {
      body: body || '',
      icon: icon || '/icon-192x192.png',
      badge: badge || '/icon-192x192.png',
      vibrate: [200, 100, 200],
      tag: data?.type || 'default',
      data: data || {},
      requireInteraction: false,
      actions: [
        {
          action: 'open',
          title: 'Voir',
        },
        {
          action: 'close',
          title: 'Fermer',
        },
      ],
    };

    // Afficher la notification
    event.waitUntil(
      self.registration.showNotification(title || 'Mosquée Omar', options)
    );
  } catch (error) {
    console.error('[SW Push] Erreur parsing payload:', error);

    // Afficher une notification par défaut
    event.waitUntil(
      self.registration.showNotification('Mosquée Omar', {
        body: 'Vous avez une nouvelle notification',
        icon: '/icon-192x192.png',
        badge: '/icon-192x192.png',
      })
    );
  }
});

// Écouter les clics sur les notifications
self.addEventListener('notificationclick', (event) => {
  console.log('[SW Push] Notification cliquée:', event);

  event.notification.close();

  const { action, notification } = event;
  const data = notification.data || {};

  // Action "close" = ne rien faire
  if (action === 'close') {
    return;
  }

  // Signaler le clic au serveur pour stopper les relances
  if (data.notificationId) {
    event.waitUntil(
      fetch('/api/notifications/clic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: data.notificationId }),
      }).catch((err) => console.error('[SW Push] Erreur signalement clic:', err))
    );
  }

  // Déterminer l'URL de destination
  let targetUrl = '/';

  if (data.url) {
    targetUrl = data.url;
  } else if (data.type === 'absence' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'recitation' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'deduction' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'devoir') {
    targetUrl = '/parent/devoirs';
  } else if (data.type === 'inscription') {
    targetUrl = '/admin/inscriptions';
  }

  // Ouvrir ou focus la fenêtre
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Chercher une fenêtre existante avec l'URL cible
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }

      // Chercher n'importe quelle fenêtre ouverte
      if (clientList.length > 0) {
        const client = clientList[0];
        if ('focus' in client && 'navigate' in client) {
          client.focus();
          return client.navigate(targetUrl);
        }
      }

      // Ouvrir une nouvelle fenêtre
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

// Écouter l'événement pushsubscriptionchange (subscription expirée)
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[SW Push] Subscription changée ou expirée:', event);

  event.waitUntil(
    self.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: event.oldSubscription
        ? event.oldSubscription.options.applicationServerKey
        : null,
    }).then((newSubscription) => {
      console.log('[SW Push] Nouvelle subscription créée:', newSubscription);

      // Envoyer la nouvelle subscription au serveur
      return fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: newSubscription.toJSON(),
          deviceInfo: {
            userAgent: navigator.userAgent,
            resubscribed: true,
          },
        }),
      });
    }).catch((error) => {
      console.error('[SW Push] Erreur resubscription:', error);
    })
  );
});

console.log('[SW Push Handler] Chargé et prêt');
