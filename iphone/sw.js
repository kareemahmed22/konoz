// KONOZ iPhone PWA service worker — cache-first, works offline after first open.
var CACHE = "konoz-v2.8";
var PRECACHE = ["./", "index.html", "manifest.webmanifest", "pwa-register.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "style.css", "config.js", "data.js", "grammar.js", "audio-index.js", "core.js", "app.js", "logo-mark.jpg", "logo-full.jpg", "audio/achieve.mp3", "audio/ambitious.mp3", "audio/ancient.mp3", "audio/benefit.mp3", "audio/brave.mp3", "audio/challenge.mp3", "audio/confident.mp3", "audio/consequence.mp3", "audio/contribute.mp3", "audio/discover.mp3", "audio/environment.mp3", "audio/essential.mp3", "audio/generate.mp3", "audio/increase.mp3", "audio/inevitable.mp3", "audio/journey.mp3", "audio/opportunity.mp3", "audio/phenomenon.mp3", "audio/poverty.mp3", "audio/protect.mp3", "audio/recycle.mp3", "audio/significant.mp3", "audio/society.mp3", "audio/sustainable.mp3"];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(PRECACHE);
  }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // update.json دايمًا من الشبكة عشان فحص التحديث يشوف أحدث نسخة.
  if (url.pathname.endsWith("/update.json")) return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true })
    .then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        return response;
      }).catch(function () {
        if (event.request.mode === "navigate") return caches.match("index.html");
        return Response.error();
      });
    }));
});
