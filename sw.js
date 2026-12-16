// Keeps the page usable at the gym with weak signal: always tries the network first,
// and if it does not answer within 3 seconds (or there is no connection) uses the saved copy.
const CACHE = 'entreno-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !font) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    net.catch(() => {});
    let hit = await cache.match(req, {ignoreSearch: true});
    if (!hit && req.mode === 'navigate') hit = await cache.match('./index.html');
    if (!hit) return net;
    try {
      const res = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 3000))]);
      if (res) return res;
    } catch (err) { /* offline: fall through to the saved copy */ }
    return hit;
  })());
});
