// Tanteo · service-worker.js
// Guarda el juego para que funcione sin conexión.
// Al cambiar cualquier archivo del juego, sube VERSION para que se renueve la caché.

const VERSION = 'tanteo-v1';
const FUENTES = 'tanteo-fuentes-v1';

const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/azar.js',
  './js/generadores.js',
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

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(ARCHIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION && k !== FUENTES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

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

  // Páginas: primero la red (para recoger cambios) y, sin conexión, la copia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (r.ok) {
            const copia = r.clone();
            caches.open(VERSION).then((c) => c.put('./index.html', copia));
          }
          return r;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // Resto de archivos del juego: primero la caché.
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
