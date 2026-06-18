/* ============================================================
   RRJuegos – Service Worker
   Strategy: Cache-first for assets, Network-first for JSON
   ============================================================ */

const CACHE_NAME    = 'rrjuegos-v1.0.0';
const RUNTIME_CACHE = 'rrjuegos-runtime-v1';

// ── ASSETS TO PRECACHE ──
const PRECACHE_URLS = [
  './',
  './index.html',
  './game.html',
  './style.css',
  './script.js',
  './games.json',
  './manifest.json',
  './assets/images/logo.png',
  './assets/images/favicon.png',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/hero-banner.jpg',
  './assets/sounds/click.mp3',
  './assets/sounds/hover.mp3',
  './assets/sounds/pop.mp3',
  './assets/sounds/success.mp3',
];

// ── INSTALL: Precache static assets ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Precaching assets…');
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => self.skipWaiting())
      .catch(err => console.warn('[SW] Precache error:', err))
  );
});

// ── ACTIVATE: Clean old caches ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE)
          .map(k => {
            console.log('[SW] Deleting old cache:', k);
            return caches.delete(k);
          })
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH: Smart caching strategy ──
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests (game iframes, Google Fonts, etc.)
  if (url.origin !== location.origin) return;

  // Network-first for games.json (stays fresh)
  if (url.pathname.endsWith('games.json')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Cache-first for everything else (HTML, CSS, JS, images, sounds)
  event.respondWith(cacheFirst(request));
});

// ── STRATEGIES ──

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // Offline fallback
    if (request.destination === 'document') {
      return caches.match('./index.html');
    }
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    const cached = await caches.match(request);
    return cached || new Response('[]', {
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// ── MESSAGE: Force update from client ──
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});

console.log('[SW] RRJuegos Service Worker loaded ✓');
