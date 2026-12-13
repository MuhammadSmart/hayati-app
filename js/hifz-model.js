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
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HayatiHifzModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const STATE = { NONE: "none", PARTIAL: "partial", FULL: "full" };

  function toCount(v, total, n, problems) {
    if (v === undefined || v === null || v === "") return 0;
    const num = Number(v);
    if (!Number.isFinite(num)) { problems.push(`surah ${n}: memorised value is not a number (${String(v)})`); return 0; }
    const int = Math.floor(num);
    if (int !== num) problems.push(`surah ${n}: memorised value is not a whole number (${num})`);
    if (int < 0) { problems.push(`surah ${n}: memorised value is negative (${num})`); return 0; }
    if (int > total) { problems.push(`surah ${n}: memorised value ${num} is more than the surah's ${total} ayahs`); return total; }
    return int;
  }

  /* the memorised part of one [juz, from, to] span */
  const spanMem = (mem, from, to) => Math.max(0, Math.min(mem - from + 1, to - from + 1));

  function derive(opts) {
    const o = opts || {};
    const problems = [];
    const bounds = o.bounds;
    if (!bounds || !Array.isArray(bounds.surahs) || bounds.surahs.length !== 114) throw new Error("derive: bounds (quran-bounds.json) is required");
    const ayahs = Array.isArray(o.ayahs) ? o.ayahs : null;
    if (!ayahs || ayahs.length !== 114) throw new Error("derive: ayahs must be the 114 per-surah ayah counts");
    const stored = o.hifz && typeof o.hifz === "object" ? o.hifz : {};

    const pageTotal = new Map(), pageMem = new Map();
    const surahs = [];
    let memAyahs = 0, complete = 0, started = 0;
    const juzMem = new Map(), juzTotal = new Map();

    for (let n = 1; n <= 114; n++) {
      const total = ayahs[n - 1];
      const mem = toCount(stored[n], total, n, problems);
      if (mem > 0) started++;
      if (mem >= total) complete++;
      memAyahs += mem;

      const rec = bounds.surahs[n - 1] || {};
      const segments = (rec.juz || []).map(([juz, from, to]) => ({ juz, from, to, total: to - from + 1, mem: spanMem(mem, from, to) }));
      segments.forEach(s => {
        juzMem.set(s.juz, (juzMem.get(s.juz) || 0) + s.mem);
        juzTotal.set(s.juz, (juzTotal.get(s.juz) || 0) + s.total);
      });

      const pages = { touching: 0, full: 0 };
      (rec.pageSpans || []).forEach(([page, from, to]) => {
        const len = to - from + 1, got = spanMem(mem, from, to);
        pageTotal.set(page, (pageTotal.get(page) || 0) + len);
        pageMem.set(page, (pageMem.get(page) || 0) + got);
        if (got > 0) pages.touching++;
        if (got === len) pages.full++;
      });

      surahs.push({
        n, mem, total, segments, pages,
        state: mem === 0 ? STATE.NONE : mem >= total ? STATE.FULL : STATE.PARTIAL,
        current: false,
        /* the next ayah to memorise, or null when the surah is complete */
        nextAyah: mem >= total ? null : mem + 1
      });
    }

    /* a page counts as fully memorised only when every ayah of every surah on it is inside a prefix */
    let pagesTouching = 0, pagesFull = 0;
    pageTotal.forEach((tot, page) => {
      const got = pageMem.get(page) || 0;
      if (got > 0) pagesTouching++;
      if (got === tot) pagesFull++;
    });

    const juz = (bounds.juzAyahs || []).map(([j, total]) => {
      const mem = juzMem.get(j) || 0;
      return { j, total, mem, complete: mem >= total, surahs: [] };
    });
    surahs.forEach(s => s.segments.forEach(seg => { const row = juz.find(x => x.j === seg.juz); if (row && !row.surahs.includes(s.n)) row.surahs.push(s.n); }));

    /* the continue position: hifzCurrent when it names a surah still being memorised, otherwise the last such surah */
    const currentSura = (() => {
      const asked = Number(o.hifzCurrent);
      if (Number.isInteger(asked) && asked >= 1 && asked <= 114 && surahs[asked - 1].state === STATE.PARTIAL) return asked;
      let last = null;
      surahs.forEach(s => { if (s.state === STATE.PARTIAL) last = s.n; });
      return last;
    })();
    if (currentSura) surahs[currentSura - 1].current = true;
    const cs = currentSura ? surahs[currentSura - 1] : null;
    const continueAt = cs
      ? { surah: cs.n, ayah: cs.nextAyah, juz: (cs.segments.find(s => cs.nextAyah >= s.from && cs.nextAyah <= s.to) || cs.segments[0]).juz }
      : { surah: null, ayah: null, juz: null };

    const scheduled = Array.isArray(o.scheduled) ? o.scheduled.filter(n => Number.isInteger(n) && n >= 1 && n <= 114) : [];
    const recordedToday = !!o.recordedToday;

    return {
      totals: { ayahs: memAyahs, totalAyahs: bounds.ayahs, completeSurahs: complete, startedSurahs: started },
      pages: { touching: pagesTouching, full: pagesFull },
      juz, surahs, problems,
      /* "where to continue" and "nothing left to continue" are different from "nothing recorded at all" */
      continueAt: cs ? { kind: "continue", ...continueAt } : (memAyahs > 0 ? { kind: "complete", surah: null, ayah: null, juz: null } : { kind: "empty", surah: null, ayah: null, juz: null }),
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

  return { derive, STATE };
});
