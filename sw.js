/* Hayati offline service worker.
   Install only needs the small app shell (page, manifest, icons, scripts). The large data files (Quran, adhkar, hadith, tafsir)
   are saved afterwards on a best-effort basis (see "warm" below): if one fails to download, nothing else is affected and the file
   is fetched and cached the next time it is requested. The page is network-first (newest version when online, saved copy offline).
   Mushaf pages and fonts are cached the first time they load, then served from the device.
   User data is never stored in these caches, so deleting or replacing a cache never touches user records. */
const SHELL_CACHE = "hayati-shell-v227";
/* the mushaf pages are a book, not a shell asset: they change when the artwork changes, and a device that has
   already opened the reader holds the old pages in this cache. The name carries the edition, and activate() deletes any
   other hayati-mushaf cache, so a new edition reaches an existing install instead of sitting behind a cache-first hit. */
const MUSHAF_CACHE = "hayati-mushaf-1441";
const FONT_CACHE = "hayati-fonts";
/* Explore content (3.1) has its own cache, kept across app updates: publishing content never needs a new SHELL_CACHE.
   Files are requested as "<file>?v=<hash>" (js/content-store.js), so each version is its own cache entry. The manifest is
   network-first. When a new manifest arrives, entries listed by neither it nor the one before it are pruned, so the
   previous version stays available as the page's last-known-good fallback. */
const CONTENT_CACHE = "hayati-content";
/* #85: the ayah panel's i'rab, tadabbur and asbab (63 MB) are fetched per juz when the panel opens, never on first run.
   They live in their own cache so a release does not drop what the reader already opened. */
const PANEL_CACHE = "hayati-quran-panel";
const isPanel = p => /\/quran\/((irab|tadabbur)\/\d\d|asbab)\.json$/.test(p);
const contentEntries = m => [].concat(m && m.packages || [], m && m.paths || [], m && m.featured ? [m.featured] : []).filter(p => p && /^content\/[\w\/-]+\.json$/.test(p.file));
const contentUrl = p => new URL(p.file + (p.sha256 ? "?v=" + p.sha256 : ""), self.registration.scope).href;
const CRITICAL = ["./", "index.html", "manifest.webmanifest", "css/fonts.css", "css/app.css", "css/today.css", "css/explore.css", "css/widgets.css", "css/games.css", "css/interaction.css", "css/life.css", "css/reflect.css", "css/insights.css", "css/quran-atlas.css", "css/looks.css", "js/context-engine.js", "js/explore-engine.js", "js/quran-core.js", "js/quran-plan.js", "js/hifz-model.js", "js/quran-atlas.js", "js/app.js", "js/pause.js", "js/shell.js", "js/record.js", "js/today.js", "js/content-store.js", "js/explore.js", "js/games-nonogram.js", "js/games-hanoi.js", "js/games-kenken.js", "js/games-mastermind.js", "js/games-tutorial.js", "js/games.js", "js/widgets.js", "js/interaction.js", "js/life.js", "js/looks.js", "js/boot.js", "js/projections.js", "js/insights-engine.js", "js/charts.js", "js/insights.js", "js/reflect.js", "reflection.json", "icons/quran-journey-hero.webp", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/icon-maskable-512.png", "icons/favicon.svg", "icons/favicon-32.png", "icons/favicon-16.png"];
const OPTIONAL = ["icons/look-pics-2.svg", "icons/look-verbs-2.svg", "icons/look-sitting-day.svg", "icons/look-sitting-night.svg", "icons/look-balcony-dawn.svg", "icons/look-balcony-day.svg", "icons/look-balcony-sunset.svg", "icons/look-balcony-night.svg", "icons/look-balcony-home-dawn.svg", "icons/look-balcony-home-noon.svg", "icons/look-balcony-home-sunset.svg", "icons/look-balcony-home-night.svg", "content/games/arabic-words.json", "content/games/logic-pack.json", "quran.json", "quran-bounds.json", "adhkar.json", "hadith.json", "tafsir.json", "fonts/Amiri-400-arabic.woff2", "fonts/Amiri-400-latin-ext.woff2", "fonts/Amiri-400-latin.woff2", "fonts/Amiri-700-arabic.woff2", "fonts/Amiri-700-latin-ext.woff2", "fonts/Amiri-700-latin.woff2", "fonts/AmiriQuran-400-arabic.woff2", "fonts/AmiriQuran-400-latin.woff2", "fonts/IBMPlexSansArabic-400-arabic.woff2", "fonts/IBMPlexSansArabic-400-latin-ext.woff2", "fonts/IBMPlexSansArabic-400-latin.woff2", "fonts/IBMPlexSansArabic-500-arabic.woff2", "fonts/IBMPlexSansArabic-500-latin-ext.woff2", "fonts/IBMPlexSansArabic-500-latin.woff2", "fonts/IBMPlexSansArabic-600-arabic.woff2", "fonts/IBMPlexSansArabic-600-latin-ext.woff2", "fonts/IBMPlexSansArabic-600-latin.woff2", "fonts/IBMPlexSansArabic-700-arabic.woff2", "fonts/IBMPlexSansArabic-700-latin-ext.woff2", "fonts/IBMPlexSansArabic-700-latin.woff2", "fonts/ReadexPro-arabic.woff2", "fonts/ReadexPro-latin-ext.woff2", "fonts/ReadexPro-latin.woff2", "fonts/MarkaziText-600-arabic.woff2", "fonts/MarkaziText-600-latin-ext.woff2", "fonts/MarkaziText-600-latin.woff2", "fonts/PlaypenSansArabic-700-arabic.woff2", "fonts/Rubik-500-900-arabic.woff2", "fonts/Rubik-500-900-latin.woff2", "fonts/Almarai-400-arabic.woff2", "fonts/Almarai-400-latin.woff2", "fonts/Almarai-700-arabic.woff2", "fonts/Almarai-700-latin.woff2", "fonts/BalooBhaijaan2-800-arabic.woff2", "fonts/BalooBhaijaan2-800-latin.woff2"];

/* Install is the critical path (3.2): only the app shell is awaited, so a slow or failing download of the big data files can never delay
   or break activation. The optional files (Quran, hadith, adhkar, tafsir, fonts, games) and the Explore content are warmed afterwards,
   in the background, on a message from the page (js/shell.js sends it on every start; files already saved are skipped, so it is cheap).
   When a new version installs, optional files already saved by the previous shell cache are copied across first (no network), so the app
   is as offline-capable right after an update as it was before it. */
self.addEventListener("install", e => {
  // cache: "reload" skips the browser's HTTP cache, so an old copy is never saved as the new one
  e.waitUntil((async () => {
    const c = await caches.open(SHELL_CACHE);
    await c.addAll(CRITICAL.map(u => new Request(u, {cache: "reload"})));
    try { for (const name of (await caches.keys()).filter(k => k.startsWith("hayati-shell-") && k !== SHELL_CACHE)){
      const old = await caches.open(name);
      for (const u of OPTIONAL){ if (await c.match(u)) continue; const hit = await old.match(u); if (hit) await c.put(u, hit); }
      const pc = await caches.open(PANEL_CACHE);   // an install from before #85 kept the panel files in its shell cache
      for (const r of await old.keys()) if (isPanel(new URL(r.url).pathname) && !(await pc.match(r))) await pc.put(r, await old.match(r)); } } catch (x){}
    await self.skipWaiting();
  })());
});
let warming = null;
async function warm(){
  const c = await caches.open(SHELL_CACHE), failed = [];
  const res = await Promise.allSettled(OPTIONAL.map(async u => { if (await c.match(u)) return u; const r = await fetch(new Request(u, {cache: "reload"})); if (!r.ok) throw new Error(u + " " + r.status); await c.put(u, r); return u; }));
  OPTIONAL.forEach((u, i) => { if (res[i].status === "rejected") failed.push(u); });
  // Explore content into its own cache: one failed file never blocks the rest
  try { const cc = await caches.open(CONTENT_CACHE), mr = await fetch(new Request("content/manifest.json", {cache: "reload"}));
    if (mr.ok){ const m = await mr.clone().json(); await cc.put(new URL("content/manifest.json", self.registration.scope).href, mr);
      const list = contentEntries(m), cr = await Promise.allSettled(list.map(async p => { const u = contentUrl(p); if (await cc.match(u)) return; const r = await fetch(new Request(u, {cache: "reload"})); if (!r.ok) throw new Error(u); await cc.put(u, r); }));
      list.forEach((p, k) => { if (cr[k].status === "rejected") failed.push(p.file); }); } else failed.push("content/manifest.json"); } catch (x){ failed.push("content/manifest.json"); }
  const all = await self.clients.matchAll({includeUncontrolled: true});
  all.forEach(cl => cl.postMessage({type: "hayati-data-cache", failed}));
}
self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "hayati-warm") return;
  if (!warming) warming = warm().catch(() => {}).finally(() => { warming = null; });
  e.waitUntil(warming);
});
self.addEventListener("activate", e => {
  // old shell caches go, and so does every mushaf cache that is not this edition: a page image is cache-first, so a
  // stale one would never be replaced. Font and content caches and all user data are kept.
  const stale = k => (k.startsWith("hayati-shell-") && k !== SHELL_CACHE) || (k.startsWith("hayati-mushaf") && k !== MUSHAF_CACHE);
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(stale).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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

async function assetNetworkFirst(req){
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req, {cache: "no-cache"});
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, {ignoreSearch: true});
    if (hit) return hit;
    throw e;
  }
}

async function contentManifest(req){
  const cache = await caches.open(CONTENT_CACHE), key = new URL("content/manifest.json", self.registration.scope).href;
  try {
    const res = await fetch(req, {cache: "no-cache"});
    if (res && res.ok){
      const old = await cache.match(key).then(r => r ? r.json() : null).catch(() => null), m = await res.clone().json().catch(() => null);
      if (m && Array.isArray(m.packages)){
        await cache.put(key, res.clone());
        const keep = new Set([key].concat(contentEntries(m).map(contentUrl), contentEntries(old).map(contentUrl)));
        (await cache.keys()).forEach(k => { if (!keep.has(k.url)) cache.delete(k); });
      }
    }
    return res;
  } catch (e){ const hit = await cache.match(key); if (hit) return hit; throw e; }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/mushaf\/page\d{3}\.png$/.test(url.pathname)){ e.respondWith(cacheFirst(MUSHAF_CACHE, new Request(url.origin + url.pathname), {ignoreSearch:true})); return; }
  if (isPanel(url.pathname)){ e.respondWith(staleWhileRevalidate(PANEL_CACHE, req, {ignoreSearch:true})); return; }
  if (/\/content\/manifest\.json$/.test(url.pathname)){ e.respondWith(contentManifest(req)); return; }
  if (/\/content\/[\w\/-]+\.json$/.test(url.pathname) && url.searchParams.has("v")){ e.respondWith(cacheFirst(CONTENT_CACHE, req)); return; }
  if (req.mode === "navigate" || /\/(index\.html)?$/.test(url.pathname) && url.pathname.startsWith(new URL(self.registration.scope).pathname)){ e.respondWith(pageNetworkFirst()); return; }
  /* code and styles come from the network first: after an update the page HTML and the scripts it loads must never
     come from different builds (a stale script beside a fresh index.html is a broken app, not a slow one) */
  if (/\.(js|css)$/.test(url.pathname)){ e.respondWith(assetNetworkFirst(req)); return; }
  e.respondWith(staleWhileRevalidate(SHELL_CACHE, req, {ignoreSearch:true}));
});
