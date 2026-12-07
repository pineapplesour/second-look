// Offline support: cache the app's own files on first visit. This worker never contacts any other site.
const CACHE = "secondlook-v12";
const FILES = ["./", "index.html", "app.css", "app.js", "engine/analyze.js", "engine/links.js", "engine/domain.js", "data/brands.js", "data/psl.js", "data/confusables.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  // Text shared from another app (Android share sheet) arrives as /share?text=...: answer from the cache only,
  // so the shared message never goes over the network.
  if (url.pathname.endsWith("/share")) { e.respondWith(caches.match("./").then((r) => r || caches.match("index.html")).then((r) => r || new Response(
    "Open Second Look once while online, then share again. Nothing you shared was sent.", { headers: { "Content-Type": "text/plain; charset=utf-8" } }))); return; } // "./": the host may redirect index.html to /
  // network first (so updates arrive), cache when offline
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
