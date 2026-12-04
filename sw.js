// Keeps the page itself for offline use. Data from GitHub is not cached here: app.js keeps the last copy of each stall.
const CACHE = "makerstall-b6";
const SHELL = ["./", "index.html", "styles.css?v=6", "app.js?v=6", "core.js?v=6", "card.js?v=6", "versions.json", "makers.json", "s/index.json", "badge.svg", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png", "icons/sample-card.png", "fonts/Caprasimo-1.woff2", "fonts/Karla-1.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});

// Same-origin GET only: the network first so a new build shows at once, the kept copy when there is no network.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(event.request, copy)); }
      return response;
    }).catch(() => caches.match(event.request, { ignoreSearch: url.pathname.endsWith("/") || url.pathname.endsWith("index.html") }).then((kept) => kept || caches.match("index.html")))
  );
});
