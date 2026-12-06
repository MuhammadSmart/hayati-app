/* Content store (3.1). Loads the Explore library from content/ without tying it to the app shell.
   - content/manifest.json lists every package with a hash of its exact bytes (tools/content/build.mjs writes it).
   - Each package is fetched as "<file>?v=<hash>", so a new package version is a new URL and an unchanged one stays cached.
   - Every package is checked before it is used: the hash must match, the schema version must be one this app reads, and
     each item must pass HayatiExplore.isContentPublishable. A package that fails is replaced by the copy listed in the
     last-known-good manifest (localStorage "hayati-content-lkg"), which the service worker still holds in its
     "hayati-content" cache. If that is missing too, the rest of the library still loads and the failure is reported.
   - A manifest becomes last-known-good only when every package in it loaded and verified.
   - Today never loads the library: it reads content/featured.json (every short published item, no articles or videos), see needFeatured().
   No user data is ever stored here; the library state (saves, history) lives in state.library as before. */

const CONTENT_SCHEMA = 2;              // the newest content schema this build can read
const CONTENT_LKG_KEY = "hayati-content-lkg";
const CONTENT = {items: [], byId: {}, paths: [], status: "idle", version: null, failed: [], fallback: [], source: null, tries: 0};
const FEATURED = {items: [], byId: {}, paths: [], status: "idle"};
const contentFileOk = f => typeof f === "string" && /^content\/[\w\/-]+\.json$/.test(f);

async function contentHash(buf){
  if (!(self.crypto && crypto.subtle)) return null;   // insecure context: cannot verify, the caller decides
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return Array.from(d.slice(0, 8), b => b.toString(16).padStart(2, "0")).join("");
}
function contentManifestOk(m){
  return !!(m && m.format === "hayati-content" && Number.isInteger(m.schemaVersion) && m.schemaVersion <= CONTENT_SCHEMA && Array.isArray(m.packages));
}
function contentLkg(){ try { const m = JSON.parse(localStorage.getItem(CONTENT_LKG_KEY) || "null"); return contentManifestOk(m) ? m : null; } catch (e){ return null; } }
/* fetch one listed file and check its bytes against the manifest hash */
async function contentFetch(entry){
  if (!entry || !contentFileOk(entry.file)) throw new Error("bad entry");
  const r = await fetch(entry.file + (entry.sha256 ? "?v=" + entry.sha256 : ""));
  if (!r.ok) throw new Error(entry.file + " " + r.status);
  const buf = await r.arrayBuffer(), h = await contentHash(buf);
  if (entry.sha256 && h && h !== entry.sha256){
    /* never keep bytes that don't match their hash: drop the cached copy so the next try goes to the network */
    try { if (self.caches) (await caches.open("hayati-content")).delete(new URL(entry.file + "?v=" + entry.sha256, location.href).href); } catch (e){}
    throw new Error(entry.file + " hash mismatch");
  }
  return JSON.parse(new TextDecoder().decode(buf));
}
const contentPkgOk = (p, id) => p && typeof p === "object" && !Array.isArray(p) && p.id === id && Array.isArray(p.items) && (!p.schemaVersion || p.schemaVersion <= CONTENT_SCHEMA);

async function loadContentFrom(m){
  const lkg = contentLkg(), out = {items: [], byId: {}, paths: [], failed: [], fallback: []};
  const take = it => {
    if (!HayatiExplore.isContentPublishable(it, {mode: "direct"}) || out.byId[it.id]) return;
    out.byId[it.id] = it;
    if (HayatiExplore.isContentPublishable(it, {mode: "discover"})) out.items.push(it);
  };
  await Promise.all(m.packages.map(async entry => {
    try { const p = await contentFetch(entry); if (!contentPkgOk(p, entry.id)) throw new Error("bad package"); p.items.forEach(take); return; }
    catch (e){ /* fall through to the last good copy of this package */ }
    const old = lkg && lkg !== m && lkg.packages.find(x => x.id === entry.id && x.sha256 !== entry.sha256);
    if (old){ try { const p = await contentFetch(old); if (contentPkgOk(p, old.id)){ p.items.forEach(take); out.fallback.push(entry.id); return; } } catch (e){} }
    out.failed.push(entry.id);
  }));
  await Promise.all((m.paths || []).map(async entry => {
    try { const ps = await contentFetch(entry); if (!Array.isArray(ps)) throw new Error("bad paths");
      out.paths.push(...ps.filter(p => p && typeof p.id === "string" && Array.isArray(p.items))); }
    catch (e){ out.failed.push(entry.file); }
  }));
  return out;
}

function needContent(){
  if (CONTENT.status !== "idle") return;
  CONTENT.status = "loading"; CONTENT.tries++;
  (async () => {
    let m = null, source = "network";
    try { const r = await fetch("content/manifest.json", {cache: "no-cache"}); if (r.ok) m = await r.json(); } catch (e){}
    if (!contentManifestOk(m)){ m = contentLkg(); source = "last-good"; }
    if (!m) throw new Error("no manifest");
    const got = await loadContentFrom(m);
    Object.assign(CONTENT, got, {version: m.contentVersion || m.version || null, source});
    CONTENT.status = got.items.length ? (got.failed.length ? "partial" : "ready") : "error";
    if (source === "network" && !got.failed.length && !got.fallback.length){ try { localStorage.setItem(CONTENT_LKG_KEY, JSON.stringify(m)); } catch (e){} }
  })().catch(() => { CONTENT.status = "error"; }).finally(() => scheduleRender());
}
/* ready or partial both mean "usable": partial shows what loaded plus a retry note */
const contentUsable = () => CONTENT.status === "ready" || CONTENT.status === "partial";
function contentRetry(){
  if (CONTENT.status === "loading") return;
  Object.assign(CONTENT, {items: [], byId: {}, paths: [], failed: [], fallback: [], status: "idle"});
  needContent();
}

/* Today's index: featured.json, listed in the manifest with its own hash */
function needFeatured(){
  if (FEATURED.status !== "idle") return;
  if (contentUsable()){ FEATURED.status = "ready"; return; }   // the full library is already here
  FEATURED.status = "loading";
  (async () => {
    let m = null;
    try { const r = await fetch("content/manifest.json", {cache: "no-cache"}); if (r.ok) m = await r.json(); } catch (e){}
    if (!contentManifestOk(m)) m = contentLkg();
    if (!m || !m.featured) throw new Error("no featured");
    const f = await contentFetch(m.featured);
    if (!f || f.format !== "hayati-featured" || !Array.isArray(f.items)) throw new Error("bad featured");
    FEATURED.items = f.items.filter(it => HayatiExplore.isContentPublishable(it, {mode: "discover"}));
    FEATURED.byId = Object.fromEntries(FEATURED.items.map(it => [it.id, it]));
    FEATURED.paths = (f.paths || []).filter(p => p && typeof p.id === "string" && Array.isArray(p.items));
    FEATURED.videos = Math.max(0, +f.videos || 0);   // approved clips in the library: only decides whether Today offers the viewer
    FEATURED.status = "ready";
  })().catch(() => { FEATURED.status = "error"; }).finally(() => scheduleRender());
}
/* what Today can show: the library if it is loaded anyway, otherwise the featured index */
const todayPool = () => contentUsable() ? {items: CONTENT.items, byId: CONTENT.byId, paths: CONTENT.paths} : FEATURED;

/* back online: retry anything that failed, without the person having to ask */
window.addEventListener("online", () => {
  if (CONTENT.status === "error" || CONTENT.status === "partial") contentRetry();
  if (FEATURED.status === "error"){ FEATURED.status = "idle"; needFeatured(); }
});
