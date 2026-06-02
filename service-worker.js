const APP_CACHE = 'bg-gone-app-v2';
const MODEL_CACHE = 'bg-gone-models-v2';
const MODEL_FILES = [
  'u2netp.onnx',
  'u2net.onnx',
  'silueta.onnx',
  'isnet-general-use.onnx',
  'isnet-anime.onnx'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const appCache = await caches.open(APP_CACHE);
    try {
      const shellResp = await fetch('./');
      if (shellResp.ok) await appCache.put('./', shellResp);
    } catch {}
    try {
      const indexResp = await fetch('./index.html');
      if (indexResp.ok) await appCache.put('./index.html', indexResp);
    } catch {}
    try {
      const modelCache = await caches.open(MODEL_CACHE);
      await Promise.allSettled(
        MODEL_FILES.map(async (file) => {
          const resp = await fetch(file);
          if (resp.ok) await modelCache.put(file, resp);
        })
      );
    } catch {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key !== APP_CACHE && key !== MODEL_CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  const isModel = MODEL_FILES.some((file) => url.pathname.endsWith('/' + file) || url.pathname.endsWith(file));
  if (isModel) {
    event.respondWith((async () => {
      const cache = await caches.open(MODEL_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(APP_CACHE);
        if (fresh.ok) {
          cache.put('./index.html', fresh.clone());
          cache.put('./', fresh.clone());
        }
        return fresh;
      } catch {
        const cache = await caches.open(APP_CACHE);
        const cached = await cache.match('./index.html');
        return cached || new Response('Offline', { status: 503 });
      }
    })());
    return;
  }

  if (request.method === 'GET') {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && (
          url.pathname.startsWith('/assets/') ||
          url.pathname.endsWith('.css') ||
          url.pathname.endsWith('.js') ||
          url.pathname.endsWith('.png') ||
          url.pathname.endsWith('.ico')
        )) {
          const cache = await caches.open(APP_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      } catch {
        return cached || new Response('Not available', { status: 404 });
      }
    })());
  }
});
