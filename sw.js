// Service worker : l'application fonctionne hors connexion.
// Stratégie « réseau d'abord » pour la page (les mises à jour arrivent dès qu'on est en ligne),
// avec repli sur le cache hors connexion ; « cache d'abord » pour les icônes et le manifeste.
const CACHE = 'stepstime-v4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});

// Rappel envoyé par le serveur (application fermée). Si StepsTime est affiché à l'écran, le rappel
// apparaît déjà dans l'application : pas de notification en double (sauf rappel de test).
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: 'StepsTime', body: e.data ? e.data.text() : '' };
  }
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const visible = list.some((c) => c.visibilityState === 'visible');
      if (visible && !String(d.tag || '').startsWith('test:')) return undefined;
      return self.registration.showNotification(d.title || 'StepsTime', {
        body: d.body || '',
        tag: d.tag || undefined,
        icon: './icon-192.png',
        badge: './icon-192.png',
        data: { url: d.url || './#/planner' },
      });
    })
  );
});

// Clic sur un rappel : ramène l'application au premier plan, sur le planning.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const client = list.find((c) => c.url.startsWith(self.registration.scope));
      if (client) return client.focus().then((c) => c.navigate?.(url) ?? c);
      return self.clients.openWindow(url);
    })
  );
});
