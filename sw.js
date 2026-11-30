/* Look AI — service worker : met l'app en cache pour fonctionner hors connexion.
 * Incrémente VERSION à chaque mise à jour des fichiers. */
const VERSION = 'lookai-v13';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/defaults.js',
  'js/foods.js',
  'js/logic.js',
  'js/demo.js',
  'js/ui.js',
  'js/store.js',
  'js/charts.js',
  'js/timer.js',
  'js/photos.js',
  'js/mindtools.js',
  'js/views/today.js',
  'js/views/sheets.js',
  'js/views/progress.js',
  'js/views/program.js',
  'js/views/motivation.js',
  'js/views/settings.js',
  'js/views/welcome.js',
  'js/app.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache d'abord (rapide et hors ligne), mise à jour en arrière-plan.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true }) ||
        (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
      const network = fetch(req)
        .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => cached);
      return cached || network;
    })
  );
});
