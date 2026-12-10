#!/usr/bin/env node
/* Hayati content validator (no dependencies, no network). Exit 1 on any error.
   node tools/content/validate.mjs     every package, path, draft and review file, plus manifest.json and featured.json in sync
   Build after changes: node tools/content/build.mjs. Rules: tools/content/lib.mjs, docs/evolution-3.1/CONTENT_ARCHITECTURE.md. */
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAll, featuredFrom, sha, DIR, ROOT, VIDEO_POLICY, SERIES_POLICY, SERIES_TRACKS, SERIES_COMPLETENESS, SERIES_EXCLUDED, checkItem, ROLE_TAGS, engineRoleTags } from "./lib.mjs";
export { TYPES, CATEGORIES } from "./lib.mjs";

/* a warning is printed, never fatal: it flags something a person should look at */
const warn = m => console.log("WARN " + m);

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
  /* 3.2: one role vocabulary for the app, the packages and the video policy */
  if (JSON.stringify(engineRoleTags()) !== JSON.stringify(ROLE_TAGS)) err("js/explore-engine.js ROLE_TAGS differs from tools/content/lib.mjs ROLE_TAGS");
  if (!(VIDEO_POLICY.roleTags || []).every(t => ROLE_TAGS.includes(t))) err("content/video-policy.json roleTags must be a subset of ROLE_TAGS: " + ROLE_TAGS.join("|"));
  /* long-form series (issue #36, Phase B): the app and the build read the same policy. The engine mirrors the version, the
     playback rule, the tracks and the owner-approval checks, so a change in one place cannot quietly loosen the other. */
  try { const eng = readFileSync(join(ROOT, "js", "explore-engine.js"), "utf8"), arr = k => { const m = eng.match(new RegExp(k + ":\\s*(\\[[^\\]]*\\])")); return m ? JSON.parse(m[1]) : null; };
    const same = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...b].sort());
    const sv = eng.match(/const SERIES_POLICY = \{version:\s*(\d+)/);
    if (!sv || +sv[1] !== SERIES_POLICY.version) err(`js/explore-engine.js SERIES_POLICY.version (${sv ? sv[1] : "missing"}) differs from content/series-policy.json (${SERIES_POLICY.version})`);
    if (!same(arr("tracks"), SERIES_TRACKS)) err("js/explore-engine.js SERIES_POLICY.tracks differs from content/series-policy.json");
    if (!same(arr("courseChecks"), SERIES_POLICY.review.courseChecks.map(c => c.id))) err("js/explore-engine.js SERIES_POLICY.courseChecks differs from content/series-policy.json review.courseChecks");
    const pb = eng.match(/playback:\s*"([^"]+)"/);
    if (!pb || pb[1] !== SERIES_POLICY.playback) err(`js/explore-engine.js SERIES_POLICY.playback differs from content/series-policy.json (${SERIES_POLICY.playback})`);
    if (SERIES_POLICY.playback !== "external-link") err("series-policy.json playback must stay external-link until the owner approves a long-form playback policy");
    /* the owner's 1-to-10-minute rule: the app refuses a longer lesson, so the build and the app must agree on the ceiling */
    const mn = eng.match(/minLessonSeconds:\s*(\d+)/), mx = eng.match(/maxLessonSeconds:\s*(\d+)/);
    if (!mn || +mn[1] !== SERIES_POLICY.duration.minLessonSeconds || !mx || +mx[1] !== SERIES_POLICY.duration.maxLessonSeconds) err("js/explore-engine.js SERIES_POLICY lesson length differs from content/series-policy.json");
    if (SERIES_POLICY.status !== "proposed") warn("content/series-policy.json is no longer marked proposed: the owner approved it");
  } catch (x){ err("could not compare the app's series policy with content/series-policy.json: " + x.message); }
  /* every series candidate in the review queue is checked as an item, so a broken lesson list is caught before the owner
     is asked to review it; the queue never ships and nothing in it is published */
  try {
    const q = JSON.parse(readFileSync(join(DIR, "review", "series.json"), "utf8"));
    if (q.format !== "hayati-series-queue" || !Array.isArray(q.items)) err("content/review/series.json must be {format:\"hayati-series-queue\", items:[…]}");
    else { const ids = new Set();
      q.items.forEach(it => { if (it && it.id){ if (ids.has(it.id)) err(`content/review/series.json: ${it.id} is listed twice`); ids.add(it.id); }
        checkItem(it, "review/series.json", err, { shipped: false });
        if (it && it.publicationStatus === "published") err(`content/review/series.json: ${it.id} is published; an authorized series moves to content/packages/series.json`);
        if (it && it.type !== "series") err(`content/review/series.json: ${it.id} is not a series`);
        const hits = it && it.series ? SERIES_EXCLUDED.filter(t => [it.title, it.summary, it.series.playlistTitle].concat((it.series.lessons || []).map(l => l.title)).join(" | ").includes(t)) : [];
        if (hits.length && !(it.series.editorialException && it.series.editorialException.clearedBy === "owner")) err(`content/review/series.json: ${it.id} carries ${hits.join(", ")}, outside the owner's editorial boundary: do not offer it for review unless he cleared it in writing`);
      });
      const tracks = new Set(q.items.map(x => x.series && x.series.track));
      if (!q.items.length) warn("content/review/series.json is empty: no series candidate is waiting for the owner");
      else console.log(`series queue: ${q.items.length} candidate(s), ${q.items.reduce((n, x) => n + (x.series.lessons || []).length, 0)} lesson(s), tracks ${[...tracks].join(", ")}`);
    }
  } catch (x){ err("content/review/series.json: " + x.message); }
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
