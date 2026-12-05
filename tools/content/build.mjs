#!/usr/bin/env node
/* Build content for publication: validate, bump the version of every package whose items changed, regenerate
   content/featured.json (Today's small index) and content/manifest.json. Refuses to write anything if validation fails.
   The app shell version (APP_VERSION / SHELL_CACHE) does NOT change for content: the app reads the manifest network-first
   and fetches packages by their hash, so new content reaches installed apps on their next online start. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadAll, featuredFrom, sha, DIR, SCHEMA_VERSION } from "./lib.mjs";

const r = loadAll();
if (r.errors.length){ r.errors.slice(0, 60).forEach(m => console.log("ERROR " + m)); console.log(`${r.errors.length} errors: nothing written`); process.exit(1); }
const mf = join(DIR, "manifest.json"); let old = null; try { old = JSON.parse(readFileSync(mf, "utf8")); } catch (x){}
const today = new Date().toISOString().slice(0, 10);
const next = v => v && v.startsWith(today) ? `${today}.${+v.split(".")[1] + 1}` : `${today}.1`;
let changed = false; const packages = [];
for (const p of r.packages){
  const prev = old && (old.packages || []).find(x => x.id === p.id);
  let raw = p.raw, version = p.version;
  if (!prev || prev.itemsHash !== p.itemsHash){
    changed = true; version = prev ? next(prev.version > p.version ? prev.version : p.version) : p.version;
    const data = JSON.parse(raw); data.version = version; raw = JSON.stringify(data, null, 2) + "\n"; writeFileSync(join(DIR, "packages", p.id + ".json"), raw);
  }
  const items = JSON.parse(raw).items, cats = {}; items.filter(it => it.publicationStatus === "published").forEach(it => { cats[it.category] = (cats[it.category] || 0) + 1; });
  packages.push({ id: p.id, file: p.file, version, sha256: sha(raw), itemsHash: p.itemsHash, count: items.length, published: items.filter(it => it.publicationStatus === "published").length, categories: cats });
}
const paths = r.pathFiles.map(p => ({ file: p.file, sha256: sha(p.raw), count: p.count }));
const feat = featuredFrom(r.items, r.paths), fp = join(DIR, "featured.json");
const prevFeat = existsSync(fp) ? readFileSync(fp, "utf8") : "";
const featRaw = JSON.stringify({ format: "hayati-featured", schemaVersion: SCHEMA_VERSION, ...feat }) + "\n";
if (featRaw !== prevFeat){ writeFileSync(fp, featRaw); changed = true; }
if (old && JSON.stringify(old.paths) !== JSON.stringify(paths)) changed = true;
const contentVersion = !old ? `${today}.1` : changed ? next(old.contentVersion) : old.contentVersion;
const out = { format: "hayati-content", schemaVersion: SCHEMA_VERSION, contentVersion, generatedAt: changed || !old ? new Date().toISOString().slice(0, 19) + "Z" : old.generatedAt,
  items: r.items.length, published: r.items.filter(it => it.publicationStatus === "published").length, packages, paths, featured: { file: "content/featured.json", sha256: sha(featRaw), count: feat.items.length } };
writeFileSync(mf, JSON.stringify(out, null, 2) + "\n");
console.log(`content ${contentVersion}${changed ? " (changed)" : " (no change)"} · ${out.published} published of ${out.items} · featured ${feat.items.length}`);
