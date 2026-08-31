/*
 * Haltere — offline service worker.
 *
 * Deliberately hand-written and small. The app is a static export with all data
 * stored locally (SQLite WASM / localStorage), so "works offline" means "can
 * load its own code". That does not need a generated precache manifest — which
 * would have to be regenerated on every deploy and is the usual source of a
 * stale or broken install.
 *
 * Cache-first throughout, deliberately. The app is offline-first: a load must
 * never wait on a network round trip it does not need, and everything served
 * here is either content-hashed build output or a document precached at install.
 *
 * That means a deploy does not reach anyone by itself, which is the point.
 * Updates are explicit: the running app compares its own build id against
 * /version.json and offers the user the choice. Silently swapping code under
 * someone mid-session is how you get a half-old, half-new app and a bug report
 * nobody can reproduce.
 *
 * /version.json is the one thing never cached — it is the question being asked,
 * and answering it from cache would guarantee the answer is always "no update".
 */

/**
 * Namespaced per build.
 *
 * The registering page appends ?v=<build id>, which arrives here as the worker's
 * own search string. A new deploy installs into a new cache, and the activate
 * handler deletes every older one, so nobody runs a mix of old HTML + new chunks.
 */
const BUILD = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `haltere-${BUILD}`;

/**
 * Every route's HTML, fetched at install time.
 *
 * With output:'export' + trailingSlash:true, client-side navigation never
 * fetches a route's HTML — Next requests a static JS bundle instead. But a
 * cold start (direct URL, PWA launch) does fetch HTML. Precaching all routes
 * makes every deep link work offline, not just routes the user has visited.
 */
const SHELL = [
  '/',
  '/logs/',
  '/routines/',
  '/routines/create/',
  '/session/',
  '/body/',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Individually, so one 404 cannot fail the whole install.
      await Promise.all(
        SHELL.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

/** Let the page tell a waiting worker to take over immediately after update. */
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

/**
 * Content-hashed or long-lived assets that are safe to serve from cache forever.
 * SQLite WASM files are included — they ship with a versioned path.
 */
const isStaticAsset = (url) =>
  url.pathname.startsWith('/_next/static/') ||
  url.pathname.startsWith('/sqlite/') ||
  /\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|woff2?|ttf|otf|wasm)$/i.test(url.pathname);

/** Serve from cache; populate cache on miss. Best for content-hashed assets. */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

/**
 * Serve the precached document, falling back to network, falling back to the
 * root shell. Makes deep links and the installed PWA icon work offline.
 */
async function cacheFirstNavigation(request) {
  const cache = await caches.open(CACHE);
  const exact = await cache.match(request);
  if (exact) return exact;

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    // Never visited, and we're offline. Return the root shell — the client
    // router will render the right page once JS boots.
    return (
      (await cache.match('/')) ??
      new Response(
        `<!doctype html><meta charset=utf-8><title>Offline — Haltere</title>
<body style="font:16px system-ui,sans-serif;padding:2rem;max-width:480px;margin:auto">
<h1 style="font-size:1.4rem;margin-bottom:.5rem">You're offline</h1>
<p style="color:#666">Open Haltere once while connected to cache all screens for offline use.</p>`,
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      )
    );
  }
}

/**
 * Return cached immediately; refresh the cache in the background.
 * For everything else — manifest, icons that weren't precached, API shapes.
 */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);

  return cached ?? (await network) ?? Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only GET, and only our own origin.
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept the worker itself, the version probe, or byte-range media
  // requests. /version.json is the "is there an update?" question — serving it
  // from cache would guarantee the answer is always "no".
  if (url.pathname === '/sw.js' || url.pathname === '/version.json') return;
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(cacheFirstNavigation(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
