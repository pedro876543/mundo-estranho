// Keeps the whole game on the device so it opens without internet.
// Online, the page always comes from the network, so new versions still arrive.
// If a file in FILES other than index.html changes, bump the number in CACHE.
const PREFIX = 'pedra-serena-';
const CACHE = PREFIX + 'v1';
const PAGE = '/';
const FILES = [
  PAGE,
  '/manifest.json',
  '/apple-touch-icon.png',
  '/icon-512.png',
  '/fonts/fonts.css',
  '/fonts/pixelify-sans-latin.woff2',
  '/fonts/pixelify-sans-latin-ext.woff2',
  '/fonts/pixelify-sans-cyrillic.woff2',
];
const SLOW_MS = 4000; // on a very weak signal, open the saved copy after this long

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  if (e.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const fresh = fetch(PAGE, { cache: 'no-cache' }).then(async (r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const copy = r.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(PAGE, copy)).catch(() => {}));
      return r;
    });
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith((async () => {
      const saved = await caches.match(PAGE);
      if (!saved) return fresh;
      const slow = new Promise((ok) => setTimeout(ok, SLOW_MS, saved));
      return Promise.race([fresh.catch(() => saved), slow]);
    })());
    return;
  }

  if (FILES.includes(url.pathname)) {
    e.respondWith(caches.match(url.pathname).then((r) => r || fetch(e.request)));
  }
});
