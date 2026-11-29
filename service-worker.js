const CACHE = "kidhr-shell-v10";
const APP_SHELL = ["/", "/index.html", "/styles.css", "/locales.js", "/app.js", "/amritsar-places.js", "/landmark-memory.js", "/manifest.webmanifest", "/icon.svg", "/favicon.svg?v=4", "/src/assets/logo.jpg"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_SHELL))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).then(response => {
    if (event.request.url.startsWith(self.location.origin)) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
    return response;
  }).catch(() => caches.match(event.request).then(response => response || caches.match("/index.html"))));
});
