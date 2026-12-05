#!/usr/bin/env node
/* Move APPROVED items from a review file into a package as published. Nothing else is ever published.
   node tools/content/publish.mjs content/review/<file>.json <package-id> [--by "<reviewer>"]
   Rules: only items with publicationStatus "approved" move; religious text is refused by the validator; an item marked
   editorial-checked must carry review {by, date, evidence}. Items left behind stay in the review file. Then run build.mjs. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { checkItem, DIR, ROOT } from "./lib.mjs";
const [src, pkg] = process.argv.slice(2);
if (!src || !pkg){ console.log("usage: node tools/content/publish.mjs content/review/<file>.json <package-id>"); process.exit(2); }
const sp = join(ROOT, src), pp = join(DIR, "packages", pkg + ".json");
if (!existsSync(sp) || !existsSync(pp)){ console.log("missing file: " + (!existsSync(sp) ? src : pp)); process.exit(2); }
const list = JSON.parse(readFileSync(sp, "utf8")), pack = JSON.parse(readFileSync(pp, "utf8")), ids = new Set(pack.items.map(it => it.id));
const today = new Date().toISOString().slice(0, 10), moved = [], kept = [], errors = [];
for (const it of list){
  if (it.publicationStatus !== "approved"){ kept.push(it); continue; }
  if (it.type === "video"){ errors.push(`${it.id}: videos are published only through tools/content/apply-video-review.mjs (full human review)`); kept.push(it); continue; }
  if (ids.has(it.id)){ errors.push(`${it.id}: id already in ${pkg} (never reuse an id)`); kept.push(it); continue; }
  const out = Object.assign({}, it, { publicationStatus: "published", publishedAt: it.publishedAt || today, updatedAt: today });
  const e = []; checkItem(out, src, m => e.push(m)); if (e.length){ errors.push(...e); kept.push(it); continue; }
  moved.push(out);
}
if (errors.length){ errors.forEach(m => console.log("ERROR " + m)); console.log("nothing published"); process.exit(1); }
pack.items.push(...moved); writeFileSync(pp, JSON.stringify(pack, null, 2) + "\n"); writeFileSync(sp, JSON.stringify(kept, null, 2) + "\n");
console.log(`published ${moved.length} into ${pkg}; ${kept.length} left in ${src}. Next: node tools/content/build.mjs && node tools/content/validate.mjs`);
