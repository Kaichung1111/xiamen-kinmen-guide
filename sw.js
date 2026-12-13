const CACHE_NAME = 'xiamen-family-pwa-v4';
const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css?v=4',
  './data.js?v=4',
  './app.js?v=4',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/hero.jpg',
  './assets/weather-coast.jpg',
  './assets/day1.jpg',
  './assets/day2.jpg',
  './assets/day3.jpg',
  './assets/day4.jpg',
  './assets/day5.jpg',
  './assets/day6.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    // Images: Cache-First for fast offline loading
    if (url.pathname.includes('/assets/')) {
      event.respondWith(
        caches.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          });
        })
      );
      return;
    }

    // HTML / JS / CSS: Network-First so updates appear immediately, fallback to cache offline
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // External CDN (Leaflet CSS/JS): Stale-While-Revalidate
  if (url.hostname.includes('unpkg.com')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetched = fetch(request)
          .then((resp) => {
            if (resp && resp.ok) {
              const copy = resp.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return resp;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
  }
});
