// Keeps the last good copy of the game so it opens without internet. Online, the newest version always wins.
const CACHE = 'typing-asteroid';
const FILES = ['./', 'css/style.css', 'fonts/dela.woff2', 'fonts/next.woff2', 'fonts/mono.woff2', 'js/content.js', 'js/art.js', 'js/fx.js', 'js/audio.js', 'js/game.js', 'icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    } catch (err) {
      const old = await cache.match(e.request, { ignoreSearch: true });
      if (old) return old;
      throw err;
    }
  })());
});
