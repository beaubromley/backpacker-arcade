// Offline support: serve from the cache straight away and refresh it in the background.
const CACHE = 'backpacker-v71';
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'css/style.css', 'js/main.js'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = fetch(e.request).then(async res => { if (res.ok) (await caches.open(CACHE)).put(e.request, res.clone()); return res; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(e.request).then(hit => hit || fresh));
});
