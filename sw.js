/* Hayati offline service worker: the app shell and Quran data are cached at install;
   mushaf pages and fonts are cached the first time they load, then served from the device. */
const SHELL_CACHE = "hayati-shell-v2";
const MUSHAF_CACHE = "hayati-mushaf";
const FONT_CACHE = "hayati-fonts";
const SHELL = ["./", "index.html", "manifest.webmanifest", "quran.json", "adhkar.json", "hadith.json", "tafsir.json", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("hayati-shell-") && k !== SHELL_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function cacheFirst(cacheName, req, opts){
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, opts);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone());
  return res;
}
async function staleWhileRevalidate(cacheName, req, opts){
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, opts);
  const net = fetch(req).then(res => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com"){ e.respondWith(staleWhileRevalidate(FONT_CACHE, req)); return; }
  if (url.origin !== self.location.origin) return;
  if (/\/mushaf\/page\d{3}\.png$/.test(url.pathname)){ e.respondWith(cacheFirst(MUSHAF_CACHE, new Request(url.origin + url.pathname), {ignoreSearch:true})); return; }
  if (req.mode === "navigate"){
    e.respondWith(staleWhileRevalidate(SHELL_CACHE, new Request(new URL("index.html", self.registration.scope))));
    return;
  }
  e.respondWith(staleWhileRevalidate(SHELL_CACHE, req, {ignoreSearch:true}));
});
