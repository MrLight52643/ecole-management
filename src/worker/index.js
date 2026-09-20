// Service Worker - Push Notifications Handler

// Mise a jour poussee au deploiement : le service worker se reveille meme app fermee,
// telecharge la nouvelle version, et l'ouverture suivante n'a plus rien a recharger.
async function appliquerMajPwa(payload) {
  // Les photos et images servies en CacheFirst (7 jours) resteraient perimees.
  // Le cache next-static est conserve : ses URL sont hachees, donc jamais perimees.
  const keys = await caches.keys();
  await Promise.all(
    keys.filter((key) => key.startsWith('static-assets')).map((key) => caches.delete(key))
  );

  await self.registration.update();

  // iOS revoque les abonnements qui ne montrent jamais de notification : le serveur
  // joint un titre pour les endpoints Apple uniquement.
  if (payload.title) {
    await self.registration.showNotification(payload.title, {
      body: payload.body || '',
      icon: '/icon-192x192.png',
      badge: '/badge-96x96.png',
      tag: 'maj-app',
      silent: true,
    });
  }
}

self.addEventListener('push', (event) => {
  console.log('[SW] Push reçu:', event);

  if (!event.data) {
    console.warn('[SW] Push vide, ignoré');
    return;
  }

  try {
    const payload = event.data.json();
    console.log('[SW] Payload:', payload);

    if (payload.type === 'MAJ_APP') {
      console.log('[SW] Mise a jour PWA demandee');
      event.waitUntil(appliquerMajPwa(payload));
      return;
    }

    const { title, body, icon, badge, data, requireInteraction } = payload;

    const options = {
      body: body || '',
      icon: icon || '/icon-192x192.png',
      badge: badge || '/badge-96x96.png',
      vibrate: [200, 100, 200],
      tag: data?.tag || data?.notificationId || data?.type || 'default',
      renotify: true,
      data: data || {},
      requireInteraction: requireInteraction === true,
    };

    // Android masque sa banniere pour l'app au premier plan : on relaie le push
    // aux onglets ouverts pour qu'ils dessinent leur propre bandeau.
    event.waitUntil(
      Promise.all([
        self.registration.showNotification(title || 'Mosquée Omar', options),
        self.clients
          .matchAll({ type: 'window', includeUncontrolled: true })
          .then((clientList) => {
            for (const client of clientList) {
              client.postMessage({ type: 'PUSH_RECU', payload });
            }
          }),
      ])
    );
  } catch (error) {
    console.error('[SW] Erreur parsing:', error);
    event.waitUntil(
      self.registration.showNotification('Mosquée Omar', {
        body: 'Nouvelle notification',
        icon: '/icon-192x192.png',
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification cliquée');
  event.notification.close();

  const data = event.notification.data || {};

  // Sans ce signalement, les relances J+1/J+3/J+5/J+7 partent malgre la lecture
  if (data.notificationId) {
    event.waitUntil(
      fetch('/api/notifications/clic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: data.notificationId }),
      }).catch((error) => console.error('[SW] Erreur signalement clic:', error))
    );
  }

  let targetUrl = '/';

  if (data.url) {
    targetUrl = data.url;
  } else if (data.type === 'absence' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'recitation' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'deduction' && data.eleveId) {
    targetUrl = `/parent/enfants/${data.eleveId}`;
  } else if (data.type === 'inscription') {
    targetUrl = '/admin/inscriptions';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clientList.length > 0) {
        const client = clientList[0];
        if ('focus' in client && 'navigate' in client) {
          client.focus();
          return client.navigate(targetUrl);
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
