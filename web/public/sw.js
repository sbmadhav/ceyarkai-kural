const CACHE_NAME = 'kural-kids-kalvettu-v7';
const OFFLINE_CACHE = 'kural-kids-offline-v1';
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/data/manifest.json',
  '/data/chapter-titles-48l.json',
  '/fonts/fredoka-latin-500.woff2',
  '/fonts/fredoka-latin-600.woff2',
  '/fonts/nunito-latin-400.woff2',
  '/fonts/nunito-latin-600.woff2',
  '/fonts/baloo-thambi-2-tamil-400.woff2',
  '/fonts/baloo-thambi-2-tamil-600.woff2',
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
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== OFFLINE_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

function isImmutableMedia(pathname) {
  return (
    pathname.startsWith('/fonts/') ||
    pathname.startsWith('/design-system/kalvettu/fonts/') ||
    pathname.startsWith('/audio/') ||
    pathname.startsWith('/infographics/') ||
    pathname.startsWith('/r2/')
  );
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (isImmutableMedia(url.pathname)) {
    // Cache-first for immutable fonts, audio, and illustrations
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first for HTML, JS/CSS, and chapter JSON data so deploys take effect immediately;
  // falls back to caches.match across ALL caches (including kural-kids-offline-v1) when offline
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
