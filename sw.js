// Lets the app open without a connection. Dropbox requests are never cached.
const CACHE = 'succulents-v1.2.11';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/store.js', 'js/ui.js', 'js/nav.js', 'js/images.js', 'js/sync.js', 'js/dropbox.js',
  'js/config.js', 'js/plants.js', 'js/sowings.js', 'js/gallery.js', 'js/collection.js', 'js/collection-map.js', 'js/geo.js', 'js/settings.js', 'js/import.js',
  'data/geo.json',
  'icons/icon-192.png', 'icons/qr-github.svg', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Use the network when it answers quickly, so updates arrive straight away.
// Fall back to the saved copy when offline or the network is slow.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.pathname.endsWith('/') ? new Request(url.origin + url.pathname) : e.request;
  e.respondWith(caches.open(CACHE).then(async c => {
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    net.catch(() => {});
    const slow = new Promise(res => setTimeout(res, 3000));
    try {
      const r = await Promise.race([net, slow]);
      if (r) return r;
    } catch { /* offline */ }
    const hit = await c.match(key, { ignoreSearch: true });
    return hit || net;
  }));
});
