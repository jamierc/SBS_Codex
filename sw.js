const CACHE_NAME = 'strength-pwa-v10';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './engine.js',
  './data.js',
  './hypertrophy-data.js',
  './manifest.json',
  './assets/icon-120.png',
  './assets/icon-152.png',
  './assets/icon-167.png',
  './assets/icon-180.png',
  './assets/icon-512.png',
  './assets/splash-1179x2556.png',
  './assets/splash-1290x2796.png',
  './assets/splash-1242x2688.png',
  './assets/splash-1125x2436.png',
  './assets/splash-828x1792.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
