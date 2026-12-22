// Service worker mínimo: permite instalar la web como app y que abra sin conexión.
// La página, las letras y las imágenes salen de la copia guardada al momento y se actualizan por detrás: con mala cobertura no se espera
// a la red. Si hay una versión nueva, la página lo pregunta (mensaje «comprobar») y se recarga o avisa. Los datos van por red primero.
const CACHE = 'ev-manager-v11';
const SHELL = ['./', './index.html', './manifest.json', './icons/logos.js', './icons/icon-192.png', './icons/icon-512.png', './images/atto3-evo-front.png', './images/atto3-evo-34.png', './images/bg-atto3.jpg', './fonts/fonts.css', './fonts/exo2-latin-32270d.woff2', './fonts/exo2-latin-ext-5a1f43.woff2', './fonts/plusjakartasans-latin-fdb05b.woff2', './fonts/plusjakartasans-latin-ext-9f6257.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // solo las copias de esta web: otras páginas en la misma dirección github.io tienen las suyas
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ev-manager-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const INDEX = './index.html';
const versionOf = async res => { const m = res && /const APP_VERSION = '(\d+)'/.exec(await res.text()); return m ? m[1] : null; };
// Descarga la página y, solo si es de verdad la aplicación (no el portal de una wifi ni un error), renueva la copia.
let checking = null;
function refreshIndex() {
  if (!checking) checking = (async () => {
    const res = await fetch(INDEX, { cache: 'no-cache' });
    const version = res.ok && !res.redirected ? await versionOf(res.clone()) : null;
    if (version) await (await caches.open(CACHE)).put(INDEX, res);
    return version;
  })().catch(() => null).finally(() => { checking = null; });
  return checking;
}
async function refresh(req) {
  const res = await fetch(req, { cache: 'no-cache' });
  if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(req, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/descargas\/(?!thumbs\/)/.test(url.pathname)) return;   // archivos grandes: siempre de la red, sin copia
  const root = new URL('./', self.location).pathname;
  if (req.mode === 'navigate') {
    if (url.pathname !== root && url.pathname !== root + 'index.html') return;
    e.respondWith(caches.match(INDEX).then(hit => {
      if (!hit) return fetch(req);
      e.waitUntil(refreshIndex());
      return hit;
    }));
    return;
  }
  if (url.pathname.startsWith(root + 'data/')) {
    e.respondWith(refresh(req).catch(() => caches.match(req).then(r => r || Response.error())));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    if (hit && url.pathname.startsWith(root + 'vendor/')) return hit;   // carpeta con versión: no cambia
    const net = refresh(req);
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return hit;
  }));
});
// La página pregunta qué versión hay publicada; sin red responde null.
self.addEventListener('message', e => {
  if (e.data !== 'comprobar' || !e.ports[0]) return;
  e.waitUntil(refreshIndex().then(v => e.ports[0].postMessage(v)));
});
// Al tocar un aviso se abre la aplicación (o se trae al frente si ya estaba abierta).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./index.html')));
});
