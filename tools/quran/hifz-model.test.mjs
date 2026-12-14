#!/usr/bin/env node
/* Unit tests for the memorisation view model (js/hifz-model.js) and the generated boundary file (quran-bounds.json).
     node tools/quran/hifz-model.test.mjs     prints "hifz model OK" and exits 0, or names the first failure
   The boundary checks recompute the answer from quran.json itself, so the generated file is never its own witness. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const MODEL = require(path.join(ROOT, "js/hifz-model.js"));
const BOUNDS = JSON.parse(fs.readFileSync(path.join(ROOT, "quran-bounds.json"), "utf8"));
const QURAN = JSON.parse(fs.readFileSync(path.join(ROOT, "quran.json"), "utf8"));
const AYAHS = QURAN.s.map(s => s.a.length);
const TOTAL = AYAHS.reduce((a, b) => a + b, 0);

let pass = 0, fail = 0;
const eq = (a, b, msg) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (ok) pass++; else { fail++; console.log(`FAIL ${msg}\n  got      ${JSON.stringify(a)}\n  expected ${JSON.stringify(b)}`); } };
const ok = (v, msg) => { if (v) pass++; else { fail++; console.log(`FAIL ${msg}`); } };
const derive = (hifz, extra) => MODEL.derive({ hifz, hifzCurrent: null, ayahs: AYAHS, bounds: BOUNDS, ...(extra || {}) });

/* ---------- the generated file is quran.json, derived ---------- */
{
  ok(BOUNDS.ayahs === TOTAL && TOTAL === 6236, `quran-bounds.json says ${BOUNDS.ayahs} ayahs; quran.json has ${TOTAL}`);
  ok(BOUNDS.surahs.length === 114, "114 surahs");
  /* 662 is spans, not pages: a page shared by two surahs is stored once per surah. The Mushaf has 604 unique pages. */
  const assetSpans = BOUNDS.surahs.reduce((k, r) => k + r.pageSpans.length, 0);
  const assetPages = new Set(); BOUNDS.surahs.forEach(r => r.pageSpans.forEach(([p]) => assetPages.add(p)));
  eq(assetSpans, 662, "the file stores 662 per-surah page spans");
  eq(assetPages.size, 604, "those spans name 604 distinct pages, 1 to 604");
  eq([Math.min(...assetPages), Math.max(...assetPages)], [1, 604], "pages run 1 to 604 with no gaps at the ends");
  const qSpans = QURAN.s.reduce((k, s) => k + new Set(s.p).size, 0), qPages = new Set();
  QURAN.s.forEach(s => s.p.forEach(p => qPages.add(p)));
  eq([assetSpans, assetPages.size], [qSpans, qPages.size], "spans and unique pages match a recount from quran.json");
  /* every ayah's juz and page, recomputed from quran.json, must appear in exactly one span of its surah */
  let bad = 0, crossJuz = 0, crossPages = 0;
  QURAN.s.forEach((s, i) => {
    const n = i + 1;
    const juzs = [...new Set(s.j)], pages = [...new Set(s.p)];
    if (juzs.length > 1) crossJuz++;
    if (pages.length > 1) crossPages++;
    for (let a = 1; a <= s.a.length; a++){
      const j = BOUNDS.surahs[i].juz.find(([, from, to]) => a >= from && a <= to);
      const p = BOUNDS.surahs[i].pageSpans.find(([, from, to]) => a >= from && a <= to);
      if (!j || !p || j[0] !== s.j[a - 1] || p[0] !== s.p[a - 1]) bad++;
    }
  });
  eq(bad, 0, "every ayah's juz and page in quran-bounds.json matches quran.json");
  eq(crossJuz, 19, "the 19 surahs that cross a juz boundary are all present");
  ok(crossPages > 19, `${crossPages} surahs cross a page boundary`);
  eq(BOUNDS.juzAyahs.reduce((a, [, t]) => a + t, 0), TOTAL, "the per-juz ayah totals add up to 6236");
  /* the generator is deterministic and the file is not stale */
  const { execFileSync } = require("node:child_process");
  const out = execFileSync(process.execPath, [path.join(ROOT, "tools/quran/build-hifz-bounds.mjs"), "--check"], { encoding: "utf8" });
  ok(/matches quran\.json/.test(out), "the generator regenerates the file byte for byte");
}

/* ---------- empty, partial, scattered, complete ---------- */
{
  const e = derive({});
  eq([e.totals.ayahs, e.totals.completeSurahs, e.pages.touching, e.pages.full], [0, 0, 0, 0], "empty: every count is zero");
  eq(e.continueAt.kind, "empty", "empty: the continue state says nothing is recorded");
  eq(e.revision.scheduled, [], "empty: nothing scheduled");

  const p = derive({ 1: 7, 2: 60, 79: 46 });
  eq([p.totals.ayahs, p.totals.completeSurahs, p.totals.startedSurahs], [113, 2, 3], "partial: ayahs, complete surahs, started surahs");
  eq(p.surahs[1].state, MODEL.STATE.PARTIAL, "partial: البقرة is in progress");
  eq(p.surahs[0].state, MODEL.STATE.FULL, "partial: الفاتحة is complete");
  eq(p.surahs[2].state, MODEL.STATE.NONE, "partial: آل عمران has not started");

  const s = derive({ 114: AYAHS[113], 78: AYAHS[77], 112: AYAHS[111], 36: AYAHS[35] });
  eq(s.totals.completeSurahs, 4, "scattered: four complete surahs spread across the mushaf");
  ok(s.pages.full >= 2, `scattered: ${s.pages.full} pages are fully memorised, fewer than the 4 surahs because they share pages`);

  const full = {}; AYAHS.forEach((n, i) => { full[i + 1] = n; });
  const f = derive(full);
  eq([f.totals.ayahs, f.totals.completeSurahs], [6236, 114], "whole Quran: 6236 ayahs and 114 complete surahs");
  eq(f.pages.full, 604, "whole Quran: all 604 pages fully memorised");
  eq(f.continueAt.kind, "complete", "whole Quran: the continue state is complete, not empty");
  eq(f.juz.filter(j => j.complete).length, 30, "whole Quran: all 30 ajza complete");
}

/* ---------- cross-juz surahs are split, never double counted ---------- */
{
  const r = derive({ 2: 200 });
  const segs = r.surahs[1].segments;
  eq(segs.map(s => [s.juz, s.from, s.to, s.mem]), [[1, 1, 141, 141], [2, 142, 252, 59], [3, 253, 286, 0]], "البقرة splits into juz 1/2/3 with only its own ayahs in each");
  eq(segs.reduce((a, s) => a + s.mem, 0), 200, "the segments add back up to the memorised 200");
  eq(r.juz.find(j => j.j === 1).mem, 141 + 7 - 7 + 0, "juz 1 holds البقرة's 141 and الفاتحة's 0 (nothing recorded there)");
  eq(r.juz.reduce((a, j) => a + j.mem, 0), 200, "the juz totals add up to the memorised ayahs, with no double counting");
  eq(r.juz.reduce((a, j) => a + j.total, 0), TOTAL, "the juz totals add up to 6236");
}

/* ---------- pages: touching is not full ---------- */
{
  const r = derive({ 2: 5 });
  const p2 = r.surahs[1].pages;
  eq(p2.touching, 1, "five ayahs of البقرة touch one page");
  eq(p2.full, 1, "and that page is full, because those five ayahs are the whole page");
  const r2 = derive({ 2: 4 });
  eq([r2.surahs[1].pages.touching, r2.surahs[1].pages.full], [1, 0], "four ayahs touch the same page without filling it");
  const one = derive({ 1: 7 });
  eq([one.pages.touching, one.pages.full], [1, 1], "الفاتحة fills its page completely");
  /* the rule, checked against an independent count computed straight from quran.json: a page is full only when every
     ayah of every surah on it is inside that surah's prefix. */
  const reference = hifz => {
    const tot = new Map(), mem = new Map();
    QURAN.s.forEach((s, i) => { const n = i + 1, m = Math.max(0, Math.min(hifz[n] || 0, s.a.length));
      for (let a = 1; a <= s.a.length; a++){ const pg = s.p[a - 1]; tot.set(pg, (tot.get(pg) || 0) + 1); if (a <= m) mem.set(pg, (mem.get(pg) || 0) + 1); } });
    let touching = 0, full = 0;
    tot.forEach((t, pg) => { const g = mem.get(pg) || 0; if (g > 0) touching++; if (g === t) full++; });
    return { touching, full };
  };
  const byPage = new Map();
  QURAN.s.forEach((s, i) => { [...new Set(s.p)].forEach(pg => { const cur = byPage.get(pg) || new Set(); cur.add(i + 1); byPage.set(pg, cur); }); });
  const sharedPage = [...byPage.keys()].sort((x, y) => x - y).find(pg => byPage.get(pg).size === 2);
  ok(!!sharedPage, "there is at least one page shared by two surahs");
  const [a, b] = [...byPage.get(sharedPage)].sort((x, y) => x - y);
  for (const hifz of [{ [a]: AYAHS[a - 1] }, { [a]: AYAHS[a - 1], [b]: AYAHS[b - 1] }, { 2: 40, 3: 20, 114: 6 }]) {
    const got = derive(hifz).pages, want = reference(hifz);
    eq(got, want, `pages match the independent count for ${JSON.stringify(hifz)}`);
  }
  const onlyA = derive({ [a]: AYAHS[a - 1] }).pages.full;
  const bothAB = derive({ [a]: AYAHS[a - 1], [b]: AYAHS[b - 1] }).pages.full;
  ok(bothAB > onlyA, `page ${sharedPage} (surahs ${a} and ${b}) only becomes full when both are memorised (${onlyA} -> ${bothAB} full pages)`);
}

/* ---------- missing, invalid and unavailable metadata: nothing the app already knows may be erased ---------- */
{
  const nothing = MODEL.derive({});
  eq(nothing.dataState, "no-counts", "no arguments at all reads as no-counts instead of throwing");
  eq(nothing.totals, { ayahs: 0, totalAyahs: null, completeSurahs: null, startedSurahs: 0 }, "memorised ayahs are a real 0; totals that need lengths are null");
  eq([nothing.pages, nothing.juz], [null, null], "pages and juz are null, not zero");
  eq(nothing.continueAt.kind, "empty", "and nothing is recorded, so continue is empty");
  eq(nothing.surahs.every(r => r.mem === 0 && r.state === "none" && r.nextAyah === 1 && r.complete === null), true,
    "every surah reads as none with 0 memorised and an unknown completeness");

  const rec = MODEL.derive({ hifz: { 2: 50, 112: 4 }, hifzCurrent: 2, scheduled: [2, 3], recordedToday: true });
  eq(rec.dataState, "no-counts", "recorded ayahs without ayah counts: no-counts");
  eq([rec.surahs[1].mem, rec.surahs[1].total, rec.surahs[1].nextAyah], [50, null, 51], "surah 2 keeps its 50 ayahs; only its length is unknown");
  eq(rec.surahs[1].state, "recorded", "its state says recorded, not none and not complete");
  eq(rec.surahs[1].complete, null, "completeness is null, not false");
  eq([rec.surahs[111].mem, rec.surahs[111].state], [4, "recorded"], "and so does a second surah");
  eq(rec.totals, { ayahs: 54, totalAyahs: null, completeSurahs: null, startedSurahs: 2 }, "the totals keep the memorised count");
  eq(rec.continueAt, { kind: "continue", surah: 2, ayah: 51, juz: null }, "the current surah and next ayah survive; only juz is null");
  eq(rec.revision.scheduled, [{ n: 2, mem: 50, total: null }, { n: 3, mem: 0, total: null }], "today's scheduled revision keeps its memorised counts");
  eq([rec.revision.recordedToday, rec.revision.perSurahCompletionKnown], [true, false], "and the day's flag, with no per-surah completion claimed");
  eq(rec.surahs.filter(r => r.current).map(r => r.n), [2], "the current surah is marked");

  const noBounds = derive({ 2: 50 }, { bounds: undefined });
  eq(noBounds.dataState, "no-bounds", "ayah counts without the asset: no-bounds");
  eq([noBounds.pages, noBounds.juz], [null, null], "pages and juz are null, so no count can be shown as real");
  eq([noBounds.surahs[1].mem, noBounds.surahs[1].total, noBounds.surahs[1].complete], [50, 286, false], "the surah's own numbers are all still real");
  eq(noBounds.totals, { ayahs: 50, totalAyahs: 6236, completeSurahs: 0, startedSurahs: 1 }, "and so are the totals");
  eq(noBounds.continueAt, { kind: "continue", surah: 2, ayah: 51, juz: null }, "continue works, with a null juz rather than a guess");
  eq([noBounds.surahs[1].nextAyah, noBounds.surahs[0].nextAyah], [51, 1], "a partial surah's next ayah is mem + 1, and an unstarted one is ayah 1");
  const done = derive({ 1: AYAHS[0], 2: 50 });
  eq([done.surahs[0].nextAyah, done.surahs[1].nextAyah], [null, 51], "a finished surah has no next ayah while its neighbour still does");

  const truncated = JSON.parse(JSON.stringify(BOUNDS)); truncated.surahs = truncated.surahs.slice(0, 100);
  const noSpans = JSON.parse(JSON.stringify(BOUNDS)); delete noSpans.surahs[3].pageSpans;
  const badSpan = JSON.parse(JSON.stringify(BOUNDS)); badSpan.surahs[5].juz = [["x"]];
  const notArray = { surahs: "nope" };
  for (const [label, asset] of [["a truncated asset", truncated], ["a record with no page spans", noSpans], ["a malformed span", badSpan], ["a non-array surahs field", notArray]]) {
    const r = derive({ 2: 50 }, { bounds: asset });
    eq(r.dataState, "partial-bounds", label + ": partial-bounds");
    eq([r.pages, r.juz], [null, null], label + ": and pages and juz are null, not a count over the part it could read");
    eq([r.surahs[1].mem, r.totals.ayahs], [50, 50], label + ": while the memorisation counts are untouched");
  }
  eq(derive({ 2: 50 }, { bounds: null }).dataState, "no-bounds", "a null asset is no-bounds, not partial-bounds");

  const before = MODEL.derive({ hifz: { 2: 50 } });
  const after = MODEL.derive({ hifz: { 2: 50 }, bounds: BOUNDS });
  eq(before.dataState, "no-counts", "before: no-counts");
  eq(after.dataState, "ok", "after the asset arrives: ok");
  eq(after.pages.full, derive({ 2: 50 }).pages.full, "and the page numbers are exactly what a first-run derive gives");
  eq(after.totals.ayahs, before.totals.ayahs, "the memorised count did not move");
  eq(after.surahs[1].total, 286, "the length is known again");
  eq(after.continueAt, { kind: "continue", surah: 2, ayah: 51, juz: 1 }, "and the continue position gains its juz");
}

/* ---------- the whole Quran ---------- */
{
  const all = {}; for (let n = 1; n <= 114; n++) all[n] = AYAHS[n - 1];
  const r = derive(all);
  eq(r.pages.full, 604, "memorising every surah gives exactly 604 fully memorised pages, not 662");
  eq(r.pages.touching, 604, "and touches the same 604");
  eq(r.totals.ayahs, 6236, "all 6,236 ayahs");
  eq(r.totals.completeSurahs, 114, "all 114 surahs complete");
  eq(r.juz.every(j => j.complete), true, "all 30 ajza complete");
  eq(r.problems, [], "and nothing reported as invalid");
  /* a complete surah has no next ayah: null, not one past its last ayah */
  eq(r.surahs.every(x => x.nextAyah === null), true, "every surah in the full Quran has nextAyah null, not 8 or 287");
  eq([r.surahs[0].nextAyah, r.surahs[1].nextAyah], [null, null], "al-Fatiha (7 ayahs) and al-Baqara (286) both report null");
  eq(r.surahs.filter(x => x.state === "full").length, 114, "and all 114 read as full");
}

/* ---------- completed ajza ---------- */
{
  const j30 = BOUNDS.surahs.findIndex(r => r.juz.every(([j]) => j === 30));
  ok(j30 >= 0, "juz 30 exists");
  const full = {}; for (let n = j30 + 1; n <= 114; n++) full[n] = AYAHS[n - 1];
  const r = derive(full);
  eq(r.juz[29].complete, true, "juz 30 is complete when all its surahs are");
  eq(r.juz[0].complete, false, "and juz 1 is not");
}

/* ---------- the current position ---------- */
{
  const asked = derive({ 2: 60, 36: 20 }, { hifzCurrent: 36 });
  eq(asked.continueAt, { kind: "continue", surah: 36, ayah: 21, juz: 22 }, "hifzCurrent names the surah to continue");
  eq(asked.surahs[35].current, true, "and the surah is marked current");
  const fallback = derive({ 2: 60, 36: 20 }, { hifzCurrent: 99 });
  eq(fallback.continueAt.surah, 36, "an invalid hifzCurrent falls back to the last surah in progress");
  const stale = derive({ 2: 60, 1: 7 }, { hifzCurrent: 1 });
  eq(stale.continueAt.surah, 2, "a hifzCurrent pointing at a complete surah falls back to one in progress");
  eq(derive({}).continueAt.kind, "empty", "nothing recorded reads as empty, not as complete");
}

/* ---------- invalid data is clamped and reported ---------- */
{
  const r = derive({ 1: -5, 2: 9999, 3: "abc", 4: 12.7, 200: 3 });
  eq(r.surahs[0].mem, 0, "a negative count becomes 0");
  eq(r.surahs[1].mem, 286, "a count past the surah's length is clamped to its length");
  eq(r.surahs[2].mem, 0, "a non-numeric count becomes 0");
  eq(r.surahs[3].mem, 12, "a fractional count is floored");
  ok(r.problems.length >= 4, `every bad value is reported (${r.problems.length} problems)`);
  ok(r.problems.some(p => /negative/.test(p)) && r.problems.some(p => /more than/.test(p)) && r.problems.some(p => /not a number/.test(p)) && r.problems.some(p => /whole number/.test(p)), "each kind of problem is named");
  eq(r.totals.ayahs, 0 + 286 + 0 + 12, "the totals use the clamped values");
  const junk = derive(null);
  eq(junk.totals.ayahs, 0, "a null hifz map reads as empty rather than throwing");
}

/* ---------- revision: scheduled and recorded are different facts ---------- */
{
  const r = derive({ 1: 7, 2: 60 }, { scheduled: [1, 2, 999], recordedToday: false });
  eq(r.revision.scheduled.map(x => x.n), [1, 2], "scheduled surahs come through, junk is dropped");
  eq(r.revision.scheduled[1], { n: 2, mem: 60, total: 286 }, "each scheduled surah carries its own recorded count");
  eq(r.revision.recordedToday, false, "the day's revision is not recorded");
  eq(r.revision.perSurahCompletionKnown, false, "the model states that per-surah completion is not known");
  const done = derive({ 1: 7 }, { scheduled: [1], recordedToday: true });
  eq([done.revision.scheduled.length, done.revision.recordedToday], [1, true], "a recorded day does not remove the scheduled surahs");
}

/* ---------- the page ledger: every page once, under its juz, with its own counts ---------- */
{
  const none = derive({});
  const all = none.juz.flatMap(j => j.pages.map(p => p.p));
  eq([all.length, new Set(all).size, all[0], all[all.length - 1]], [604, 604, 1, 604], "the ledger holds pages 1 to 604 once each, in order");
  eq([none.juz[0].pages[0].p, none.juz[0].pages[none.juz[0].pages.length - 1].p, none.juz[1].pages[0].p, none.juz[29].pages[0].p], [1, 21, 22, 582], "juz 1 is pages 1 to 21, juz 2 starts at 22 and juz 30 at 582");
  eq(none.juz.reduce((a, j) => a + j.pages.reduce((b, p) => b + p.total, 0), 0), TOTAL, "the page totals add up to 6236");
  const b = derive({ 2: 141 });
  const j1 = b.juz[0].pages;
  eq([j1[0].mem, j1.slice(1).every(p => p.mem === p.total && p.mem > 0)], [0, true], "al-Baqarah to 141 fills pages 2 to 21 and leaves al-Fatihah's page empty");
  eq(b.juz[1].pages.every(p => p.mem === 0), true, "and juz 2 has no page begun");
  eq(b.juz.reduce((a, j) => a + j.pages.reduce((c, p) => c + p.mem, 0), 0), 141, "the page counts add up to the memorised ayahs, once each");
  const half = derive({ 2: 10 }).juz[0].pages;
  eq([half[1].mem, half[1].total, half[2].mem > 0, half[2].mem < half[2].total], [5, 5, true, true], "a page begun but not finished carries its own part");
  eq(derive({ 1: 7 }, { bounds: null }).juz, null, "without the boundaries there is no ledger, not an empty one");
}

console.log(fail ? `hifz model: ${pass} passed, ${fail} failed` : `hifz model OK — ${pass} checks passed`);
process.exit(fail ? 1 : 0);
