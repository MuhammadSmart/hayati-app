/* Hayati offline service worker.
   The page itself is network-first: with internet you always get the newest version, without it the saved copy.
   Quran, adhkar, hadith and tafsir data are saved at install and refreshed in the background.
   Mushaf pages and fonts are cached the first time they load, then served from the device. */
const SHELL_CACHE = "hayati-shell-v5";
const MUSHAF_CACHE = "hayati-mushaf";
const FONT_CACHE = "hayati-fonts";
const SHELL = ["./", "index.html", "manifest.webmanifest", "quran.json", "adhkar.json", "hadith.json", "tafsir.json", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  // cache: "reload" skips the browser's HTTP cache, so an old copy is never saved as the new one
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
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
  const net = fetch(req, cacheName === FONT_CACHE ? undefined : {cache: "no-cache"}).then(res => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}
async function pageNetworkFirst(){
  const cache = await caches.open(SHELL_CACHE), url = new URL("index.html", self.registration.scope).href;
  const net = fetch(url, {cache: "no-cache"}).then(res => { if (res.ok) cache.put(url, res.clone()); return res.ok ? res : null; }).catch(() => null);
  const timeout = new Promise(r => setTimeout(() => r(null), 3500));
  const res = await Promise.race([net, timeout]);
  if (res) return res;
  return (await cache.match(url)) || (await net) || Response.error();
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com"){ e.respondWith(staleWhileRevalidate(FONT_CACHE, req)); return; }
  if (url.origin !== self.location.origin) return;
  if (/\/mushaf\/page\d{3}\.png$/.test(url.pathname)){ e.respondWith(cacheFirst(MUSHAF_CACHE, new Request(url.origin + url.pathname), {ignoreSearch:true})); return; }
  if (req.mode === "navigate" || /\/(index\.html)?$/.test(url.pathname) && url.pathname.startsWith(new URL(self.registration.scope).pathname)){ e.respondWith(pageNetworkFirst()); return; }
  e.respondWith(staleWhileRevalidate(SHELL_CACHE, req, {ignoreSearch:true}));
});
