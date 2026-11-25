/* MESIRVE · service worker
 *
 * Estrategia:
 * - Navegaciones públicas: red primero, caché como respaldo y página offline.
 * - `/_next/static`, iconos y manifest: caché primero.
 * - Imágenes y assets: stale-while-revalidate.
 * - Backoffice, API, checkout y seguimiento de pedidos: nunca se cachean.
 */

// Subir VERSION al cambiar la estrategia de caché o los recursos precargados.
const VERSION = "v1";
const STATIC_CACHE = `mesirve-${VERSION}-static`;
const PAGES_CACHE = `mesirve-${VERSION}-pages`;
const ASSETS_CACHE = `mesirve-${VERSION}-assets`;
const IMAGES_CACHE = `mesirve-${VERSION}-images`;

const CACHE_NAMES = [
  STATIC_CACHE,
  PAGES_CACHE,
  ASSETS_CACHE,
  IMAGES_CACHE,
];

const MAX_ENTRIES = {
  [STATIC_CACHE]: 120,
  [PAGES_CACHE]: 40,
  [ASSETS_CACHE]: 80,
  [IMAGES_CACHE]: 80,
};

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/favicon-32.png",
];

const EXCLUDED_PATH =
  /^\/(?:(?:en|es)\/)?(?:admin|api|pedido|pedidos|finalizar|carrito|cuenta)(?:\/|$)/;

const OFFLINE_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sin conexión · MESIRVE</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #FBF7F2;
      color: #14110F;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    main { max-width: 420px; text-align: center; }
    .mark {
      width: 64px; height: 64px; margin: 0 auto 24px;
      display: grid; place-items: center;
      border-radius: 18px;
      background: #E04E22;
      color: #FBF7F2;
      font: 700 22px/1 Georgia, serif;
      letter-spacing: .04em;
    }
    h1 { margin: 0 0 12px; font: 600 30px/1.15 Georgia, serif; }
    p { margin: 0 0 20px; color: #6E655C; line-height: 1.6; }
    button {
      border: 0; border-radius: 999px; cursor: pointer;
      padding: 13px 24px;
      background: #14110F; color: #FBF7F2;
      font: 600 15px/1 inherit;
    }
    .en { margin-top: 18px; font-size: 13px; color: #6E655C; }
  </style>
</head>
<body>
  <main>
    <div class="mark">MS</div>
    <h1>Sin conexión</h1>
    <p>No pudimos cargar esta página. Revisa tu conexión e inténtalo de nuevo.</p>
    <button onclick="location.reload()">Reintentar</button>
    <p class="en">You are offline. Check your connection and try again.</p>
  </main>
</body>
</html>`;

function isHtml(response) {
  const type = response.headers.get("content-type") || "";
  return type.includes("text/html");
}

function isCacheable(response) {
  return response.ok || response.type === "opaque";
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;

  await Promise.all(
    keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)),
  );
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheable(response)) {
    try {
      await cache.put(request, response.clone());
      await trimCache(cacheName, MAX_ENTRIES[cacheName]);
    } catch {
      // Si el navegador no puede guardar la respuesta, igual la entregamos.
    }
  }
  return response;
}

function staleWhileRevalidate(request, cacheName, event) {
  const cachePromise = caches.open(cacheName);
  const networkPromise = fetch(request)
    .then(async (response) => {
      if (isCacheable(response)) {
        try {
          const cache = await cachePromise;
          await cache.put(request, response.clone());
          await trimCache(cacheName, MAX_ENTRIES[cacheName]);
        } catch {
          // Ignoramos fallos de caché; la respuesta de red sigue siendo válida.
        }
      }
      return response;
    })
    .catch(() => null);

  event.waitUntil(networkPromise.then(() => undefined).catch(() => undefined));

  return (async () => {
    const cache = await cachePromise;
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await networkPromise;
    return (
      response ||
      new Response("", { status: 504, statusText: "Offline" })
    );
  })();
}

async function offlineNavigationResponse(cache, request) {
  const cached = await cache.match(request);
  if (cached) return cached;

  return new Response(OFFLINE_HTML, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(PAGES_CACHE);

  try {
    const response = await fetch(request);

    // Un 5xx (incluido el 502 de un proxy caído) se trata como falta de red:
    // es mejor mostrar la última página buena que una pantalla de error.
    if (response.status >= 500) {
      return offlineNavigationResponse(cache, request);
    }

    if (response.ok && isHtml(response)) {
      try {
        await cache.put(request, response.clone());
        await trimCache(PAGES_CACHE, MAX_ENTRIES[PAGES_CACHE]);
      } catch {
        // La página se entrega aunque no se haya podido guardar.
      }
    }
    return response;
  } catch {
    return offlineNavigationResponse(cache, request);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);

      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const response = await fetch(url, { cache: "reload" });
          if (response.ok) await cache.put(url, response);
        }),
      );

      // Guardamos la portada si está disponible; si falla, se cacheará en la
      // primera navegación online.
      try {
        const shell = await fetch("/", { cache: "reload" });
        if (shell.ok && isHtml(shell)) {
          const pages = await caches.open(PAGES_CACHE);
          await pages.put("/", shell);
        }
      } catch {
        // Sin red durante la instalación: seguimos sin portada precargada.
      }

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !CACHE_NAMES.includes(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith("http")) return;

  // Las peticiones RSC/prefetch de Next no son documentos: no las cacheamos.
  if (
    request.headers.get("RSC") === "1" ||
    request.headers.get("Next-Router-Prefetch") === "1"
  ) {
    return;
  }

  if (url.origin !== self.location.origin) {
    if (request.destination === "image") {
      event.respondWith(
        staleWhileRevalidate(request, IMAGES_CACHE, event),
      );
    }
    return;
  }

  if (EXCLUDED_PATH.test(url.pathname) || url.pathname.startsWith("/_next/data/")) {
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (url.pathname === "/manifest.webmanifest") {
    // El manifest se actualiza en segundo plano para no quedar clavado en una
    // versión antigua del service worker.
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE, event));
    return;
  }

  if (url.pathname.startsWith("/icons/") || url.pathname === "/favicon.ico") {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (
    request.destination === "image" ||
    request.destination === "font" ||
    request.destination === "style" ||
    request.destination === "script"
  ) {
    event.respondWith(staleWhileRevalidate(request, ASSETS_CACHE, event));
  }
});
