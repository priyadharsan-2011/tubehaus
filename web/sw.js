const CACHE = "anytube-shell-v1";
const SHELL = [
  "/",
  "/index.html",
  "/y/app.css",
  "/y/spatial.css",
  "/y/main.js",
  "/y/core.js",
  "/y/pages.js",
  "/y/watch.js",
  "/y/player.js",
  "/y/util.js",
  "/y/i18n.js",
  "/y/offline.js",
  "/y/locallib.js",
  "/y/avatars.js",
  "/y/cast.js",
  "/y/dash-capabilities.js",
  "/y/dearrow.js",
  "/y/glance.js",
  "/y/hero.js",
  "/y/music.js",
  "/y/party.js",
  "/y/search-filters.js",
  "/y/sha256.js",
  "/y/sound.js",
  "/y/soundui.js",
  "/y/titletr.js",
  "/y/tv.js",
  "/y/lang/en.js",
  "/y/icon.svg",
  "/y/icon-192.png",
  "/y/manifest.webmanifest",
  "/y/font/pretendard.css",
  "/y/lib/shaka-player.compiled.js",
];

const BYPASS_PREFIXES = [
  "/api/",
  "/companion/",
  "/videoplayback",
  "/vi/",
  "/vi_webp/",
  "/ggpht/",
  "/sb/",
  "/cap/",
  "/sub/",
  "/plog",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (BYPASS_PREFIXES.some((p) => url.pathname.startsWith(p)) || url.pathname.endsWith("/latest_version")) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).catch(() => caches.match("/index.html", { ignoreSearch: true }))
    );
    return;
  }

  if (url.pathname.startsWith("/y/") || url.pathname === "/") {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
