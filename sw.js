// Service worker mínimo: permite instalar la web como app y que abra sin conexión.
// Estrategia "red primero": siempre intenta la versión nueva y usa la copia solo si no hay red.
const CACHE = 'ev-manager-v8';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './images/atto3-evo-front.png', './images/atto3-evo-34.png', './images/bg-atto3.jpg', './fonts/fonts.css', './fonts/exo2-latin-32270d.woff2', './fonts/exo2-latin-ext-5a1f43.woff2', './fonts/plusjakartasans-latin-fdb05b.woff2', './fonts/plusjakartasans-latin-ext-9f6257.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok && !/\/descargas\/(?!thumbs\/)/.test(req.url)) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
// Al tocar un aviso se abre la aplicación (o se trae al frente si ya estaba abierta).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./index.html')));
});
