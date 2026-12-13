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

/* ---------- missing or partial metadata: defined behaviour, never a throw and never a fake zero ---------- */
{
  const nothing = MODEL.derive({});
  eq(nothing.dataState, "no-data", "no arguments at all reads as no-data instead of throwing");
  eq([nothing.pages, nothing.juz, nothing.totals], [null, null, null], "and pages, juz and totals are null, not zero");
  eq(nothing.surahs.length, 114, "the surah list still exists, so a caller can render without a map");
  eq(nothing.continueAt.kind, "unknown", "continue is unknown, not empty: nothing is recorded and nothing measures it");
  eq(nothing.surahs.every(r => r.state === "unknown" && r.mem === null && r.total === null && r.nextAyah === null), true,
    "every surah reads as unknown with null counts, never as 0 memorised");

  /* the case that matters: recorded ayahs but no ayah counts. It must not tell someone with 50 ayahs that nothing is recorded. */
  const rec = MODEL.derive({ hifz: { 2: 50 }, hifzCurrent: 2, scheduled: [2, 3], recordedToday: true });
  eq(rec.dataState, "no-data", "recorded ayahs without ayah counts: no-data");
  eq(rec.continueAt.kind, "unknown", "the continue position does not claim empty");
  eq([rec.continueAt.surah, rec.continueAt.ayah, rec.continueAt.juz], [null, null, null], "and carries no surah or ayah it cannot know");
  eq([rec.surahs[1].mem, rec.surahs[1].total, rec.surahs[1].nextAyah], [null, null, null], "surah 2's counts are null, not 0");
  eq(rec.surahs[1].state, "unknown", "its state is unknown, not none");
  eq(rec.surahs[1].stored, 50, "while the stored record still shows 50, so a caller can say something is recorded");
  eq([rec.totals, rec.pages, rec.juz], [null, null, null], "totals, pages and juz stay null");
  eq(rec.revision.scheduled, [{ n: 2, mem: null, total: null }, { n: 3, mem: null, total: null }], "scheduled revision carries null counts, not zeros");
  eq(rec.revision.recordedToday, true, "and the day's flag is still reported as the app stores it");
  eq(rec.revision.perSurahCompletionKnown, false, "with no per-surah completion claimed");

  const noBounds = derive({ 2: 50 }, { bounds: undefined });
  eq(noBounds.dataState, "no-bounds", "ayah counts without the asset: no-bounds");
  eq([noBounds.pages, noBounds.juz], [null, null], "pages and juz are null, so no count can be shown as real");
  eq(noBounds.totals.ayahs, 50, "memorised ayahs still count");
  eq(noBounds.surahs[1].state, "partial", "and the surah state is still right");
  eq(noBounds.continueAt, { kind: "continue", surah: 2, ayah: 51, juz: null }, "continue works, with a null juz rather than a guess");

  const truncated = JSON.parse(JSON.stringify(BOUNDS));
  truncated.surahs = truncated.surahs.slice(0, 100);
  const part = derive({ 2: 50 }, { bounds: truncated });
  eq(part.dataState, "partial-bounds", "a truncated asset: partial-bounds");
  eq([part.pages, part.juz], [null, null], "and null rather than a count over the part it could read");

  const broken = JSON.parse(JSON.stringify(BOUNDS));
  delete broken.surahs[3].pageSpans;
  eq(derive({ 4: 5 }, { bounds: broken }).dataState, "partial-bounds", "a record with no page spans: partial-bounds");
  eq(derive({ 4: 5 }, { bounds: broken }).pages, null, "and no page numbers from it");

  const onlyBounds = MODEL.derive({ hifz: { 2: 50 }, bounds: BOUNDS });
  eq(onlyBounds.dataState, "ok", "the asset's own ayah counts stand in when the caller passes none");
  eq(onlyBounds.totals.ayahs, 50, "and the totals are the same");
  eq(onlyBounds.pages.full, derive({ 2: 50 }).pages.full, "and so are the page numbers");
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

console.log(fail ? `hifz model: ${pass} passed, ${fail} failed` : `hifz model OK — ${pass} checks passed`);
process.exit(fail ? 1 : 0);
