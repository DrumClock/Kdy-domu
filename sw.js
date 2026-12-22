// Jednoduchý offline cache pro appku "Kdy můžu domů?"
const CACHE = 'kdy-domu-v21';
const ASSETS = [
  'index.html',
  'sdilet.html',
  'napoveda.html',
  'zaloha.html',
  'stavy.html',
  'pdf-import.html',
  'qr.png',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable.png',
  'soukromi.html',
  'cloud.js',
  'cloud-config.js'
];

// při instalaci ulož soubory do cache
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

// smaž staré verze cache
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('kdy-domu-') && k !== CACHE).map(k => caches.delete(k)))   // jen naše staré verze, cache ostatních appek na stejné doméně nech být
    )
  );
  self.clients.claim();
});

// nejdřív zkus síť (bez HTTP cache = vždy nejnovější), při výpadku vezmi z cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;   // Google/Firebase nech být
  e.respondWith(
    fetch(e.request, { cache: 'no-store' })
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
