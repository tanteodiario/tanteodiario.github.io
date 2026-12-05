// Tanteo · service-worker.js
// Guarda el juego para que funcione sin conexión.
// Al cambiar cualquier archivo del juego, sube VERSION para que se renueve la caché.

const VERSION = 'tanteo-v12';
const FUENTES = 'tanteo-fuentes-v1';

const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/azar.js',
  './js/comun.js',
  './js/coherencia.js',
  './js/generadores.js',
  './js/mas-situaciones.js',
  './js/trucos.js',
  './js/datos.js',
  './js/juego.js',
  './manifest.webmanifest',
  './icons/favicon.ico',
  './icons/tanteo-logo.svg',
  './icons/png/apple-touch-icon.png',
  './icons/png/icon-192.png',
  './icons/png/icon-512.png',
  './icons/png/icon-maskable-192.png',
  './icons/png/icon-maskable-512.png',
];

// Lo que cambia entre versiones (página, código, estilos) se pide primero a la red,
// para que nunca se mezclen archivos de dos versiones. Los iconos, primero a la caché.
const CODIGO = /\.(html|js|css|webmanifest)$|\/$/;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      // cache: 'reload' salta la caché HTTP del navegador: se guarda la versión recién publicada.
      .then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

// Borra todas las cachés «tanteo-…» que no sean la de esta versión ni la de las fuentes.
function limpiar() {
  return caches.keys().then((claves) => Promise.all(claves.filter((k) => k.startsWith('tanteo-') && k !== VERSION && k !== FUENTES).map((k) => caches.delete(k))));
}

self.addEventListener('activate', (e) => {
  e.waitUntil(limpiar().then(() => self.clients.claim()));
});

// Por qué una caché vieja (tanteo-v8) podía sobrevivir al relevo: el service worker viejo
// seguía atendiendo peticiones que ya había empezado y, al llegar la respuesta de la red, hacía
// caches.open('tanteo-v8'), que vuelve a crear la caché que el nuevo acababa de borrar.
// Arreglo, por los dos lados:
// · este service worker solo guarda en su caché si todavía existe (si un sucesor la ha borrado,
//   no la resucita);
// · y, como los service workers viejos ya instalados no tienen este arreglo, se vuelve a limpiar
//   cada vez que se carga la página (es barato: solo mira los nombres de las cachés).
function guardarEnCache(clave, respuesta) {
  return caches.has(VERSION).then((sigue) => (sigue ? caches.open(VERSION).then((c) => c.put(clave, respuesta)) : undefined));
}

// Red con límite de tiempo: con mala cobertura, a los 4 s se usa lo guardado.
function primeroLaRed(req, clave) {
  const red = fetch(req).then((r) => {
    if (r.ok) guardarEnCache(clave, r.clone()).catch(() => {});
    return r;
  });
  const guardada = () => caches.match(clave, { ignoreSearch: true });
  const espera = new Promise((ok) => setTimeout(ok, 4000)).then(guardada);
  return Promise.race([red.catch(guardada), espera.then((r) => r || red)]).then((r) => r || red);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts: se sirve lo guardado y se actualiza por detrás.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FUENTES).then(async (c) => {
        const guardada = await c.match(req);
        const red = fetch(req)
          .then((r) => {
            if (r.ok || r.type === 'opaque') c.put(req, r.clone());
            return r;
          })
          .catch(() => guardada);
        return guardada || red;
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.waitUntil(limpiar().catch(() => {}));
    e.respondWith(primeroLaRed(new Request(url.origin + url.pathname, { cache: 'no-cache' }), './index.html'));
    return;
  }

  if (CODIGO.test(url.pathname)) {
    e.respondWith(primeroLaRed(new Request(req.url, { cache: 'no-cache' }), req));
    return;
  }

  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
