#!/usr/bin/env node
/* Hayati content validator (no dependencies, no network). Exit 1 on any error.
   node tools/content/validate.mjs     every package, path, draft and review file, plus manifest.json and featured.json in sync
   Build after changes: node tools/content/build.mjs. Rules: tools/content/lib.mjs, docs/evolution-3.1/CONTENT_ARCHITECTURE.md. */
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAll, featuredFrom, sha, DIR, ROOT, VIDEO_POLICY } from "./lib.mjs";
import { gateTree, gateErrors } from "./source-gate.mjs";
export { TYPES, CATEGORIES } from "./lib.mjs";

export function validate(){
  const r = loadAll(), err = m => r.errors.push(m);
  /* the app enforces the same video policy (js/explore-engine.js VIDEO_POLICY): its sources, channels and checks must match the policy file */
  try { const eng = readFileSync(join(ROOT, "js", "explore-engine.js"), "utf8"), arr = k => { const m = eng.match(new RegExp(k + ":\\s*(\\[[^\\]]*\\])")); return m ? JSON.parse(m[1]) : null; };
    const same = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...b].sort());
    if (!same(arr("speakers"), VIDEO_POLICY.sources.map(x => x.id))) err("js/explore-engine.js VIDEO_POLICY.speakers differs from content/video-policy.json");
    if (!same(arr("channels"), VIDEO_POLICY.sources.flatMap(x => x.channels.map(c => c.id)))) err("js/explore-engine.js VIDEO_POLICY.channels differs from content/video-policy.json");
    if (!same(arr("pairs"), VIDEO_POLICY.sources.flatMap(x => x.channels.map(c => x.id + ":" + c.id)))) err("js/explore-engine.js VIDEO_POLICY.pairs differs from content/video-policy.json");
    const ts = (VIDEO_POLICY.approval || {}).trustedSource || {};
    if (!same(arr("trustedSources"), ts.scope || [])) err("js/explore-engine.js VIDEO_POLICY.trustedSources differs from content/video-policy.json approval.trustedSource.scope");
    if (!same(arr("trustedChecks"), ts.automatedChecks || [])) err("js/explore-engine.js VIDEO_POLICY.trustedChecks differs from content/video-policy.json approval.trustedSource.automatedChecks");
    const engAt = eng.match(/trustedSourceAuthorizedAt:\s*"([^"]+)"/);
    if (!engAt || engAt[1] !== ts.authorizedAt) err("js/explore-engine.js VIDEO_POLICY.trustedSourceAuthorizedAt differs from the policy's authorization date");
    if (!(ts.scope || []).every(id => VIDEO_POLICY.sources.some(x => x.id === id))) err("content/video-policy.json approval.trustedSource.scope names a source that is not in the list");
    if (!same(arr("checks"), Object.keys(VIDEO_POLICY.requiredChecks))) err("js/explore-engine.js VIDEO_POLICY.checks differs from content/video-policy.json");
  } catch (x){ err("could not compare the app's video policy with content/video-policy.json: " + x.message); }
  /* a source is a decision the owner makes: it needs a verified channel with its evidence, and no channel may sit under two sources */
  const seenSrc = new Set(), seenCh = new Map();
  VIDEO_POLICY.sources.forEach(s => {
    if (seenSrc.has(s.id)) err(`content/video-policy.json: source ${s.id} is listed twice`); seenSrc.add(s.id);
    if (!s.speaker || !s.speaker.ar || !s.speaker.en) err(`content/video-policy.json: source ${s.id} has no speaker name in both languages`);
    if (!Array.isArray(s.channels) || !s.channels.length) err(`content/video-policy.json: source ${s.id} has no channel`);
    (s.channels || []).forEach(c => {
      if (!/^UC[\w-]{22}$/.test(c.id || "")) err(`content/video-policy.json: source ${s.id} has an invalid channel id "${c.id}"`);
      if (!c.evidence || String(c.evidence).trim().length < 40) err(`content/video-policy.json: channel ${c.id} (${s.id}) needs the evidence that it is the official channel`);
      if (seenCh.has(c.id)) err(`content/video-policy.json: channel ${c.id} is listed under both ${seenCh.get(c.id)} and ${s.id}`); else seenCh.set(c.id, s.id);
    });
  });
  try { const eng = readFileSync(join(ROOT, "js", "explore-engine.js"), "utf8"), v = eng.match(/VIDEO_POLICY = \{version:\s*(\d+)/);
    if (!v || +v[1] !== VIDEO_POLICY.version) err(`js/explore-engine.js VIDEO_POLICY.version (${v ? v[1] : "missing"}) differs from content/video-policy.json (${VIDEO_POLICY.version})`);
  } catch (x){}
  /* the clip catalog's own record (content/clip-catalog.json): its empty line is the app's empty line, word for word, and
     every source it says is held back is a source the policy actually has. A catalog that quietly drops a scholar, or an
     empty state that drifts from the file, both fail here. */
  try {
    const c = JSON.parse(readFileSync(join(DIR, "clip-catalog.json"), "utf8"));
    if (c.id !== "clip-catalog") err("content/clip-catalog.json: id must be clip-catalog");
    if (!Number.isInteger(c.version)) err("content/clip-catalog.json: version must be a number");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.updated || "")) err("content/clip-catalog.json: updated must be a date");
    if (!c.admission || String(c.admission).length < 60) err("content/clip-catalog.json: admission must state the rule a clip passes");
    if (!c.grouping || String(c.grouping).length < 30) err("content/clip-catalog.json: grouping must say how the catalog is grouped");
    const es = c.appEmptyState || {};
    if (!es.ar || !es.en) err("content/clip-catalog.json: appEmptyState needs both languages");
    const eng = readFileSync(join(ROOT, "js", "explore.js"), "utf8");
    if (es.ar && !eng.includes(es.ar)) err("js/explore.js CLIP_CATALOG_EMPTY does not carry the Arabic empty line from content/clip-catalog.json");
    if (es.en && !eng.includes(es.en)) err("js/explore.js CLIP_CATALOG_EMPTY does not carry the English empty line from content/clip-catalog.json");
    if (!c.emptyReason || !c.emptyReason.when || !c.emptyReason.today) err("content/clip-catalog.json: emptyReason needs when and today");
    (c.notIncluded || []).forEach(n => { if (!VIDEO_POLICY.sources.some(x => x.id === n.source)) err(`content/clip-catalog.json: notIncluded names ${n.source}, which is not a source in content/video-policy.json`);
      if (!n.reason || String(n.reason).length < 30) err(`content/clip-catalog.json: notIncluded ${n.source} needs a reason`); });
  } catch (x){ err("content/clip-catalog.json missing or invalid: " + x.message); }
  let man = null; try { man = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8")); } catch (x){ err("content/manifest.json missing or invalid: run node tools/content/build.mjs"); }
  if (man){
    const want = r.packages.map(p => ({ id: p.id, sha256: sha(p.raw) })), have = (man.packages || []).map(p => ({ id: p.id, sha256: p.sha256 }));
    if (JSON.stringify(want) !== JSON.stringify(have)) err("content/manifest.json packages are out of date: run node tools/content/build.mjs");
    if (JSON.stringify(r.pathFiles.map(p => sha(p.raw))) !== JSON.stringify((man.paths || []).map(p => p.sha256))) err("content/manifest.json paths are out of date: run node tools/content/build.mjs");
    const fp = join(DIR, "featured.json");
    if (!existsSync(fp)) err("content/featured.json missing: run node tools/content/build.mjs");
    else { const raw = readFileSync(fp, "utf8"); if (!man.featured || man.featured.sha256 !== sha(raw)) err("content/featured.json does not match the manifest: run node tools/content/build.mjs");
      else { const f = JSON.parse(raw), fresh = featuredFrom(r.items, r.paths); if (JSON.stringify({ videos: f.videos, items: f.items, paths: f.paths }) !== JSON.stringify(fresh)) err("content/featured.json is out of date: run node tools/content/build.mjs"); } }
  }
  /* the source gate (issue #36 quick facts, docs/content-source-class.md): a quick fact ships only when its source
     names a publisher in content/source-class.json. Wikipedia in any language is never a source. A rejection on an
     item that is still in content/review is not an error: that item is held back, which is what the gate is for. */
  try { gateErrors(gateTree()).forEach(m => err("source gate: " + m)); }
  catch (x){ err("source gate could not run: " + x.message); }
  const counts = {}; r.items.filter(it => it.publicationStatus === "published").forEach(it => { counts[it.category] = (counts[it.category] || 0) + 1; });
  return Object.assign(r, { counts, manifest: man });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const r = validate(), pub = r.items.filter(it => it.publicationStatus === "published").length;
  console.log(`items ${r.items.length} (published ${pub}) · packages ${r.packages.length} · paths ${r.paths.length} · drafts/review ${r.pending.length}`);
  console.log(Object.entries(r.counts).map(([k, v]) => k + " " + v).join(", "));
  if (r.manifest) console.log(`manifest ${r.manifest.contentVersion}`);
  r.warn.slice(0, 30).forEach(m => console.log("WARN (draft) " + m));
  r.errors.slice(0, 80).forEach(m => console.log("ERROR " + m));
  if (r.errors.length > 80) console.log(`… ${r.errors.length - 80} more`);
  console.log(r.errors.length ? `${r.errors.length} errors` : "content OK");
  process.exit(r.errors.length ? 1 : 0);
}
