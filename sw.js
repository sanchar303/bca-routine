const CACHE = 'bca-v2';
const FILES = ['/', '/style.css', '/app.js', '/thames.svg', '/bca.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const tag = r => r.headers.get('etag') || r.headers.get('last-modified') || r.headers.get('content-length');

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname === '/bca.png') {
    // Show the saved routine at once, then check for a newer one.
    const cached = caches.match('/bca.png');
    const fresh = cached.then(async old => {
      const res = await fetch('/bca.png', { cache: 'no-cache' });
      if (res.ok) {
        const changed = old && tag(old) !== tag(res);
        await (await caches.open(CACHE)).put('/bca.png', res.clone());
        if (changed) (await clients.matchAll()).forEach(c => c.postMessage('routine-updated'));
      }
      return res;
    });
    e.respondWith(cached.then(r => r ? r.clone() : fresh.then(f => f.clone())));
    e.waitUntil(fresh.catch(() => {}));
    return;
  }

  // Everything else: network first, saved copy when offline.
  e.respondWith(fetch(e.request)
    .then(res => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
      }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
