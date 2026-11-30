// Niventa Mart Web Push Service Worker Handler
// Imported automatically by VitePWA Workbox SW

self.addEventListener('push', function (event) {
  let payload = {
    title: 'New Order — Niventa Mart',
    body: 'A new customer order just arrived.',
    url: '/admin?tab=orders',
    orderId: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  // Deduplicate by orderId tag so duplicate pushes for the same order replace instead of stacking
  const tag = payload.orderId ? `niventa-order-${payload.orderId}` : 'niventa-admin-alert';

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/favicon-32x32.png',
      tag: tag,
      renotify: false,
      vibrate: [150, 75, 150],
      data: {
        url: payload.url || '/admin?tab=orders',
        orderId: payload.orderId,
      },
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes('/admin') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
