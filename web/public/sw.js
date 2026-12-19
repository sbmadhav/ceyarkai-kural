const CACHE_NAME = 'kural-kids-kalvettu-v2';
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/data/manifest.json',
  '/design-system/kalvettu/v/1.0.0/tokens.css',
  '/design-system/kalvettu/v/1.0.0/components.css',
  '/design-system/kalvettu/motifs/kolam.svg',
  '/design-system/kalvettu/fonts/castoro-latin-400-normal.woff2',
  '/design-system/kalvettu/fonts/castoro-latin-ext-400-normal.woff2',
  '/design-system/kalvettu/fonts/tiro-tamil-tamil-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-latin-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-latin-600-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-latin-ext-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-latin-ext-600-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-tamil-tamil-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-tamil-tamil-600-normal.woff2',
  '/design-system/kalvettu/fonts/amiri-arabic-400-normal.woff2',
  '/design-system/kalvettu/fonts/amiri-arabic-700-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-arabic-arabic-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-arabic-arabic-600-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-vietnamese-400-normal.woff2',
  '/design-system/kalvettu/fonts/noto-sans-vietnamese-600-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res.ok && event.request.url.startsWith(self.location.origin)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      });
    })
  );
});
