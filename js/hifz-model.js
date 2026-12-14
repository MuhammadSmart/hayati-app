/* The memorisation map's view model: pure, derived, and the only place that turns the stored data into what the map
   shows. Nothing here writes, caches or persists; it reads what the app already stores plus the generated
   quran-bounds.json (ayah-level juz and page spans) and returns a plain object.
 *
 * Semantics it holds to (see docs/quran-hifz/AUDIT.md):
 *   - settings.hifz[n] is a contiguous prefix: the first n ayahs of that surah. It is a record of memorisation, not
 *     mastery, so nothing here is called "known" or "reviewed".
 *   - memorisation and the reading bookmark are independent; this model never reads readingPage.
 *   - revision has two separate facts and they are never merged: which surahs the plan schedules today, and whether the
 *     day's revision was recorded (one flag per day). No per-surah completion is ever claimed.
 *   - a surah that crosses a juz contributes only its own segment to each juz, so no ayah is counted twice.
 *   - invalid stored values are clamped and reported in `problems`, never silently trusted or thrown on.
 *   - missing metadata never erases what the app already knows. A stored prefix of n ayahs IS n memorised ayahs, so the
 *     per-surah counts, the totals over them, the current surah and today's scheduled revision survive without the
 *     boundary asset and without the ayah-count array. Only what genuinely needs that metadata goes null: the page
 *     counts, the juz placement, a surah's own length, and the completeness derived from it.
 *   - `dataState` says what was readable: "ok" (counts and all 114 boundary records), "no-bounds" (counts, no asset),
 *     "partial-bounds" (the asset is present but unusable), "no-counts" (no ayah counts anywhere, so lengths are
 *     unknown). `pages` and `juz` are null, never 0, whenever they cannot be computed.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HayatiHifzModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const STATE = { NONE: "none", RECORDED: "recorded", PARTIAL: "partial", FULL: "full" };
  const DATA = { OK: "ok", NO_BOUNDS: "no-bounds", PARTIAL_BOUNDS: "partial-bounds", NO_COUNTS: "no-counts" };

  /* a stored prefix value, without a surah length to clamp it against */
  function toStored(v, n, problems) {
    if (v === undefined || v === null || v === "") return 0;
    const num = Number(v);
    if (!Number.isFinite(num)) { problems.push(`surah ${n}: memorised value is not a number (${String(v)})`); return 0; }
    const int = Math.floor(num);
    if (int !== num) problems.push(`surah ${n}: memorised value is not a whole number (${num})`);
    if (int < 0) { problems.push(`surah ${n}: memorised value is negative (${num})`); return 0; }
    return int;
  }

  function toCount(v, total, n, problems) {
    const int = toStored(v, n, problems);
    if (int > total) { problems.push(`surah ${n}: memorised value ${int} is more than the surah's ${total} ayahs`); return total; }
    return int;
  }

  /* the memorised part of one [juz, from, to] span */
  const spanMem = (mem, from, to) => Math.max(0, Math.min(mem - from + 1, to - from + 1));

  /* the 114 ayah counts, from the caller or from the asset, or null when neither carries them */
  function readAyahs(o, bounds, problems) {
    if (Array.isArray(o.ayahs) && o.ayahs.length === 114) {
      const counts = o.ayahs.map(v => Number(v));
      if (counts.every(v => Number.isFinite(v) && v > 0)) return counts;
      problems.push("ayah counts hold a value that is not a positive number");
    } else if (o.ayahs !== undefined && o.ayahs !== null) {
      problems.push("ayah counts are not the 114 per-surah values");
    }
    if (bounds && bounds.surahs.length === 114 && bounds.surahs.every(r => r && Number.isFinite(Number(r.ayahs)) && Number(r.ayahs) > 0)) {
      return bounds.surahs.map(r => Number(r.ayahs));
    }
    return null;
  }

  /* all 114 boundary records, each with usable juz and pageSpans spans, or null */
  function readBounds(b) {
    if (!b || !Array.isArray(b.surahs)) return null;
    if (b.surahs.length !== 114) return null;
    for (const r of b.surahs) {
      if (!r || !Array.isArray(r.juz) || !Array.isArray(r.pageSpans)) return null;
      if (!r.juz.every(s => Array.isArray(s) && s.length === 3) || !r.pageSpans.every(s => Array.isArray(s) && s.length === 3)) return null;
    }
    return b;
  }

  function derive(opts) {
    const o = opts || {};
    const problems = [];
    const given = o.bounds;
    const bounds = readBounds(given);
    const ayahs = readAyahs(o, bounds, problems);
    const dataState = ayahs ? (bounds ? DATA.OK : (given ? DATA.PARTIAL_BOUNDS : DATA.NO_BOUNDS)) : DATA.NO_COUNTS;
    const known = dataState === DATA.OK;
    const stored = o.hifz && typeof o.hifz === "object" ? o.hifz : {};

    const pageTotal = new Map(), pageMem = new Map();
    const surahs = [];
    let memAyahs = 0, started = 0, complete = 0;
    const juzMem = new Map(), juzTotal = new Map();

    for (let n = 1; n <= 114; n++) {
      const total = ayahs ? ayahs[n - 1] : null;
      const mem = total === null ? toStored(stored[n], n, problems) : toCount(stored[n], total, n, problems);
      if (mem > 0) started++;
      if (total !== null && mem >= total) complete++;
      memAyahs += mem;

      const rec = known ? bounds.surahs[n - 1] : null;
      const segments = rec ? rec.juz.map(([juz, from, to]) => ({ juz, from, to, total: to - from + 1, mem: spanMem(mem, from, to) })) : [];
      segments.forEach(s => {
        juzMem.set(s.juz, (juzMem.get(s.juz) || 0) + s.mem);
        juzTotal.set(s.juz, (juzTotal.get(s.juz) || 0) + s.total);
      });

      let pages = null;
      if (rec) {
        pages = { touching: 0, full: 0 };
        rec.pageSpans.forEach(([page, from, to]) => {
          const len = to - from + 1, got = spanMem(mem, from, to);
          pageTotal.set(page, (pageTotal.get(page) || 0) + len);
          pageMem.set(page, (pageMem.get(page) || 0) + got);
          if (got > 0) pages.touching++;
          if (got === len) pages.full++;
        });
      }

      surahs.push({
        n, mem, total, segments, pages,
        /* "recorded" means ayahs are stored but the surah's length is unknown, so completeness cannot be claimed */
        state: mem === 0 ? STATE.NONE : total === null ? STATE.RECORDED : mem >= total ? STATE.FULL : STATE.PARTIAL,
        /* null, not false, when the length is unknown */
        complete: total === null ? null : mem >= total,
        current: false,
        /* the next ayah to memorise: null when the surah is complete (it has no next ayah), mem + 1 otherwise, and
           still mem + 1 when only the length is unknown, because the next ayah of the surah is mem + 1 either way */
        nextAyah: total !== null && mem >= total ? null : mem + 1
      });
    }

    /* a page counts as fully memorised only when every ayah of every surah on it is inside a prefix */
    let pagesTouching = 0, pagesFull = 0;
    pageTotal.forEach((tot, page) => {
      const got = pageMem.get(page) || 0;
      if (got > 0) pagesTouching++;
      if (got === tot) pagesFull++;
    });

    const juz = known ? (bounds.juzAyahs || []).map(([j, total]) => {
      const mem = juzMem.get(j) || 0;
      return { j, total, mem, complete: mem >= total, surahs: [], pages: [] };
    }) : null;
    if (juz) surahs.forEach(s => s.segments.forEach(seg => { const row = juz.find(x => x.j === seg.juz); if (row && !row.surahs.includes(s.n)) row.surahs.push(s.n); }));
    /* the page ledger: every page once, in order, with its own memorised and total ayahs, filed under the juz of its first ayah */
    if (juz) {
      const seen = new Set();
      bounds.surahs.forEach(rec => rec.pageSpans.forEach(([page, from]) => {
        if (seen.has(page)) return;
        seen.add(page);
        const seg = rec.juz.find(([, a, b]) => from >= a && from <= b), row = seg && juz.find(x => x.j === seg[0]);
        if (row) row.pages.push({ p: page, mem: pageMem.get(page) || 0, total: pageTotal.get(page) });
      }));
    }

    /* the continue position: hifzCurrent when it names a surah still being memorised, otherwise the last such surah */
    const openSura = s => s.mem > 0 && (s.total === null || s.mem < s.total);
    const currentSura = (() => {
      const asked = Number(o.hifzCurrent);
      if (Number.isInteger(asked) && asked >= 1 && asked <= 114 && openSura(surahs[asked - 1])) return asked;
      let last = null;
      surahs.forEach(s => { if (openSura(s)) last = s.n; });
      return last;
    })();
    if (currentSura) surahs[currentSura - 1].current = true;
    const cs = currentSura ? surahs[currentSura - 1] : null;
    const juzOfAyah = s => { const seg = s.segments.find(x => s.nextAyah >= x.from && s.nextAyah <= x.to) || s.segments[0]; return seg ? seg.juz : null; };

    const scheduled = Array.isArray(o.scheduled) ? o.scheduled.filter(n => Number.isInteger(n) && n >= 1 && n <= 114) : [];
    const recordedToday = !!o.recordedToday;
    const totalAyahs = ayahs ? ayahs.reduce((a, b) => a + b, 0)
      : bounds && Number.isFinite(Number(bounds.ayahs)) ? Number(bounds.ayahs) : null;

    return {
      dataState,
      /* every field here is derivable from the stored prefixes except totalAyahs and completeSurahs, which need lengths */
      totals: { ayahs: memAyahs, totalAyahs, completeSurahs: ayahs ? complete : null, startedSurahs: started },
      /* null, not 0, when the boundaries could not be read: a caller cannot show "0 pages" as if it were a fact */
      pages: known ? { touching: pagesTouching, full: pagesFull } : null,
      juz, surahs, problems,
      /* "where to continue" and "nothing left to continue" are different from "nothing recorded at all" */
      continueAt: cs ? { kind: "continue", surah: cs.n, ayah: cs.nextAyah, juz: juzOfAyah(cs) }
        : memAyahs > 0 ? { kind: "complete", surah: null, ayah: null, juz: null }
        : { kind: "empty", surah: null, ayah: null, juz: null },
      revision: {
        /* which surahs the plan assigns to today - and nothing about whether they were reviewed */
        scheduled: scheduled.map(n => ({ n, mem: surahs[n - 1].mem, total: surahs[n - 1].total })),
        /* the only completion fact the app stores: one flag for the whole day */
        recordedToday,
        /* stated so a caller cannot accidentally render per-surah completion */
        perSurahCompletionKnown: false
      }
    };
  }

  return { derive, STATE, DATA };
});
