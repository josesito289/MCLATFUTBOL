// Service Worker — cachea la app completa para que funcione sin conexion.
// IMPORTANTE: subir CACHE_NAME cada vez que se agreguen/cambien archivos en una
// nueva fase/subfase, si no el navegador puede seguir sirviendo la version vieja
// desde cache y los cambios no se van a ver.
const CACHE_NAME = "futman-cache-fase1.3-v3";

const PRECACHE_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./src/css/base.css",
  "./src/css/controls.css",
  "./src/css/screens.css",
  "./src/js/main.js",
  "./src/js/screens.js",
  "./src/js/controls.js",
  "./src/js/storage.js",
  "./src/js/csv.js",
  "./src/js/dataLoader.js",
  "./src/js/colorUtils.js",
  "./src/js/playerUtils.js",
  "./src/js/miEquipo.js",
  "./src/js/noticias.js",
  "./src/js/oficina.js",
  "./src/js/fixture.js",
  "./src/js/motorPartidos.js",
  "./src/js/screenInicial.js",
  "./src/js/screenCarga.js",
  "./src/js/screenPrincipal.js",
  "./src/js/screenEstadisticas.js",
  "./src/js/screenAcademia.js",
  "./src/js/screenPlantilla.js",
  "./src/js/screenOficina.js",
  "./src/js/screenPartido.js",
  "./src/assets/icons/icon-192.png",
  "./src/assets/icons/icon-512.png",
  "./data/equipos.csv",
  "./data/jugadores.csv",
  "./data/resumen_sueldos.csv"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_FILES))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Estrategia: cache-first para todo lo del mismo origen (app 100% offline).
// Si algo no esta en cache (por ejemplo un archivo nuevo agregado sin bumpear
// CACHE_NAME), se intenta ir a red y, si responde bien, se guarda para la
// proxima vez.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
