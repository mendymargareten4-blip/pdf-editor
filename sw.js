// Offline helper for PDF Editor.
// The page itself: tries the internet first (so updates arrive), falls back to the saved copy when offline.
// Everything else (icons, the scanned-page reader files): saved copy first, saved the first time it is used.
const CACHE = "pdf-editor-v1";
const CORE = ["./", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("pdf-editor-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function pageFromNet(req) {
  const net = fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("./", copy)); }
    return res;
  });
  // slow or no connection: use the saved copy after 4 seconds
  const slow = new Promise(res => setTimeout(() => caches.match("./").then(m => m && res(m)), 4000));
  return Promise.race([net, slow]).catch(() => caches.match("./"));
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(pageFromNet(req).then(r => r || caches.match("./"))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
