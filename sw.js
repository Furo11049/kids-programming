const CACHE = "kids-programming-v10";
const CORE = [
  "./", "./index.html", "./legacy.css?v=10", "./game-screen.css?v=10",
  "./game.js?v=10", "./game-assets.js", "./game-catalog.js", "./record-code.js", "./save-file.js", "./monster-portraits.js",
  "./title-wordmark.webp", "./manifest.webmanifest", "./icon-192.svg", "./icon-512.svg"
];
const appUrls = new Set(CORE.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  const requests = [...appUrls].map(url => new Request(url, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("kids-programming-") && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const isNavigation = event.request.mode === "navigate";
  const url = new URL(event.request.url);
  if (isNavigation) url.search = "";
  if (event.request.method !== "GET" || !appUrls.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request, isNavigation ? { cache: "reload" } : undefined);
      if (response.ok) await cache.put(url.href, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      const fallback = await cache.match(url.href);
      if (fallback) return fallback;
      if (isNavigation) {
        const page = await cache.match("./index.html");
        if (page) return page;
      }
      throw error;
    }
  })());
});
