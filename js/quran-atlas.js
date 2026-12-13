/* The Quran memorisation atlas (Phase 3): the summary, the continue card, today's revision and the 114-surah map
   grouped by the 30 ajza. Pure rendering: it reads the view model (js/hifz-model.js) plus a small context the app
   passes in, and returns HTML. It never reads storage, never fetches and never writes.
 *
 * Rules it holds to:
 *   - counts are counts, never percentages; a value the metadata cannot support is shown as unavailable, never as 0
 *   - memorisation state and revision state are drawn separately and never merged
 *   - the current juz is open on load; the other ajza are compact rows until opened
 *   - surah names are visible at rest, in Arabic or transliterated to match the language
 *   - status is never colour alone: every cell carries a glyph and its state word
 *   - a surah that crosses a juz appears in each juz it touches, but its ayahs are counted once, from the model
 *   - UI state (which juz is open, which surah is expanded, the active filter) lives here in memory, not in the
 *     user's saved data
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HayatiQuranAtlas = factory();
})(typeof self !== "undefined" ? self : this, function () {
  /* in-memory only: never persisted, so no new stored field is introduced */
  const UI = { filter: "all", openJuz: null, openRest: false };   /* openJuz: null means "the current juz, whatever it is" */

  const FILTERS = ["all", "memorised", "progress", "revision"];
  const setFilter = f => { if (FILTERS.includes(f)) { UI.filter = f; UI.openSurah = null; } return UI.filter; };
  /* toggling works from the default state too: the first tap builds the set the default implies, then flips that one */
  function toggleJuz(j, currentJuz) {
    if (!UI.openJuz) UI.openJuz = new Set([currentJuz || 1]);
    if (UI.openJuz.has(j)) UI.openJuz.delete(j); else UI.openJuz.add(j);
    return [...UI.openJuz];
  }
  const toggleRest = () => { UI.openRest = !UI.openRest; return UI.openRest; };
  const reset = () => { UI.filter = "all"; UI.openJuz = null; UI.openRest = false; };

  const STATE_WORD = {
    none: ["", "not started", "لم يبدأ"],
    recorded: ["◐", "recorded, length unknown", "مسجّل"],
    partial: ["◐", "in progress", "قيد الحفظ"],
    full: ["✓", "memorised", "محفوظة"]
  };
  const glyph = s => (STATE_WORD[s] || STATE_WORD.none)[0];

  /* the revision set for today, as surah numbers, from the units the app's own plan assigns */
  function revisionSet(today) {
    const units = today && today.units ? today.units : [];
    const set = new Set();
    units.forEach(u => { if (u && Number.isInteger(u.n)) set.add(u.n); });
    return set;
  }

  /* one group per juz, in order, each holding the surahs that touch it */
  function groups(m) {
    const out = [];
    if (!m || !Array.isArray(m.juz)) return out;
    m.juz.forEach(j => out.push({ j: j.j, mem: j.mem, total: j.total, complete: j.complete, surahs: j.surahs.slice() }));
    return out;
  }

  /* which surahs a filter keeps. "revision" is today's assigned units, which is a different fact from memorisation */
  function matches(filter, s, revSet) {
    if (!s) return false;
    if (filter === "memorised") return s.state === "full";
    if (filter === "progress") return s.state === "partial" || s.state === "recorded";
    if (filter === "revision") return revSet.has(s.n);
    return true;
  }

  /* the search box narrows by number or by either name, so an Arabic or an English query both work */
  function hitsQuery(s, ctx) {
    const q = String(ctx.query || "").trim().toLowerCase();
    if (!q) return true;
    if (String(s.n) === q) return true;
    if (String(ctx.SURAH_AR[s.n - 1] || "").includes(q)) return true;
    return String(ctx.SURAH_TR[s.n - 1] || "").toLowerCase().includes(q);
  }

  function num(v, ctx) { return v === null || v === undefined ? ctx.L("غير متاح", "unavailable") : ctx.nf(v); }

  /* the four summary tiles. A tile whose number needs the boundary metadata says so instead of showing a zero. */
  function summary(m, ctx) {
    const rev = ctx.today ? revisionSet(ctx.today) : new Set();
    const juzNow = m && m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : null;
    /* the app's own .metric markup, restyled: the element a reader and the existing tests already look for */
    const t = (label, value, note) => `<div class="metric atlas-tile"><span class="l atlas-tile-l">${label}</span><span class="big num atlas-tile-v">${value}</span><span class="small muted atlas-tile-n">${note || ""}</span></div>`;
    const memAyahs = m && m.totals ? m.totals.ayahs : 0;
    const total = m && m.totals && m.totals.totalAyahs !== null ? m.totals.totalAyahs : null;
    const done = m && m.totals && m.totals.completeSurahs !== null ? m.totals.completeSurahs : null;
    return `<div class="atlas-summary">
      ${t(ctx.L("آيات محفوظة", "Ayahs memorised"), ctx.nf(memAyahs), total === null ? ctx.L("من إجمالي غير متاح", "total unavailable") : ctx.L(`من ${ctx.nf(total)}`, `of ${ctx.nf(total)}`))}
      ${t(ctx.L("سور مكتملة", "Surahs complete"), done === null ? num(null, ctx) : ctx.nf(done), done === null ? ctx.L("يحتاج عدد آيات السور", "needs the surah lengths") : ctx.L("من 114", "of 114"))}
      ${t(ctx.L("صفحات محفوظة كاملة", "Fully memorised pages"), m && m.pages ? ctx.nf(m.pages.full) : num(null, ctx), m && m.pages ? ctx.L("من 604", "of 604") : ctx.L("غير متاح", "unavailable"))}
      ${t(ctx.L("الجزء الحالي", "Current juz"), juzNow === null ? (m && m.juz ? "—" : num(null, ctx)) : ctx.nf(juzNow), ctx.L("من 30", "of 30"))}
    </div>`;
  }

  /* the continue card: where the memorisation stands and the one next step */
  function hero(m, ctx) {
    if (!m || !m.continueAt) return "";
    const c = m.continueAt;
    if (c.kind === "empty") {
      return `<section class="atlas-hero is-empty" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L("لسه ما سجّلتش حفظ. ابدأ بأول سورة، وهنا هيبان موضعك وخطوتك الجاية.", "Nothing recorded yet. Start with a surah and your position and next step appear here.")}</p>
        <div class="atlas-hero-actions"><button class="btn sm primary" data-act="atlas-filter" data-f="all">${ctx.L("ابدأ من الخريطة", "Start from the map")}</button></div>
      </section>`;
    }
    /* every surah the user started is finished: there is no next ayah to offer, so the card offers the next choice */
    if (c.kind === "complete" || !m.surahs[c.surah - 1]) {
      const done = m.totals || {};
      return `<section class="atlas-hero is-done" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L(`خلصت كل السور اللي بدأتها: ${ctx.nf(done.completeSurahs || 0)} سورة كاملة، ${ctx.nf(done.ayahs || 0)} آية. اختار سورة جديدة من الخريطة.`, `Every surah you started is finished: ${ctx.nf(done.completeSurahs || 0)} complete surahs, ${ctx.nf(done.ayahs || 0)} ayahs. Pick the next one from the map.`)}</p>
        <div class="atlas-hero-actions"><button class="btn sm" data-act="atlas-filter" data-f="all">${ctx.L("افتح الخريطة", "Open the map")}</button></div>
      </section>`;
    }
    const s = m.surahs[c.surah - 1];
    const name = ctx.L(ctx.SURAH_AR[c.surah - 1], ctx.SURAH_TR[c.surah - 1]);
    const complete = false;
    const memTxt = s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs`);
    const fill = s.total ? Math.max(2, Math.round(s.mem / s.total * 100)) : 2;
    return `<section class="atlas-hero" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
      <div class="atlas-hero-head">
        <span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span>
        ${c.juz === null ? "" : `<span class="atlas-hero-juz">${ctx.L(`الجزء ${ctx.nf(c.juz)}`, `Juz ${ctx.nf(c.juz)}`)}</span>`}
      </div>
      <div class="atlas-hero-main">
        <span class="atlas-hero-name">${ctx.esc(name)}</span>
        <span class="atlas-hero-count">${memTxt}</span>
      </div>
      <div class="atlas-hero-bar" role="img" aria-label="${ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية محفوظة`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs memorised`)}"><i style="width:${fill}%"></i></div>
      <div class="atlas-hero-next">${complete
        ? ctx.L("خلصت السور اللي بدأتها. اختار سورة جديدة من الخريطة.", "Every surah you started is finished. Pick the next one from the map.")
        : ctx.L(`الجاية: الآية ${ctx.nf(c.ayah)}`, `Next: ayah ${ctx.nf(c.ayah)}`)}</div>
      <div class="atlas-hero-actions">
        <button class="btn sm primary" data-act="surah-open" data-n="${c.surah}" aria-label="${ctx.L(`كمّل الحفظ في ${name}`, `Continue memorising ${name}`)}">${ctx.L("كمّل الحفظ", "Continue")}</button>
        <button class="btn sm" data-act="atlas-mushaf" data-n="${c.surah}" aria-label="${ctx.L("افتح السورة في المصحف", "Open the surah in the Musshaf")}">${ctx.L("فتح المصحف", "Open Musshaf")}</button>
      </div>
    </section>`;
  }

  /* today's revision: the units the existing plan assigns, and the one daily flag the app stores */
  function revision(m, ctx) {
    const t = ctx.today;
    if (!t || !t.units || !t.units.length) {
      return `<section class="atlas-rev" aria-label="${ctx.L("مراجعة اليوم", "Today's revision")}">
        <div class="atlas-rev-head"><span class="atlas-kicker">${ctx.L("مراجعة اليوم", "Today's revision")}</span></div>
        <p class="atlas-rev-empty">${ctx.L("مفيش مراجعة مخصصة النهاردة.", "No revision is scheduled today.")}</p></section>`;
    }
    const units = t.units.map(u => `<li class="atlas-rev-unit"><span class="atlas-rev-name">${ctx.esc(ctx.unitLabel(u))}</span><span class="atlas-rev-state">${ctx.L("مجدولة", "scheduled")}</span></li>`).join("");
    const done = !!ctx.revisionDoneToday;
    return `<section class="atlas-rev" aria-label="${ctx.L("مراجعة اليوم", "Today's revision")}">
      <div class="atlas-rev-head">
        <span class="atlas-kicker">${ctx.L("مراجعة اليوم", "Today's revision")}</span>
        <span class="atlas-rev-flag ${done ? "is-done" : ""}">${done ? ctx.L("✓ اتسجلت النهاردة", "✓ recorded today") : ctx.L("لسه ما اتسجلتش", "not recorded yet")}</span>
      </div>
      <ul class="atlas-rev-list">${units}</ul>
      <p class="atlas-rev-note">${ctx.L("التسجيل يومي: علامة واحدة لليوم كله، مش لكل سورة.", "Completion is daily: one mark for the whole day, not per surah.")}</p>
      <div class="atlas-hero-actions"><button class="btn sm" data-act="atlas-revision">${ctx.L("افتح المراجعة", "Open revision")}</button></div>
    </section>`;
  }

  function cell(s, ctx, revSet, isCurrent) {
    const word = (STATE_WORD[s.state] || STATE_WORD.none);
    const label = s.total === null
      ? ctx.L(`${ctx.SURAH_AR[s.n - 1]}: ${word[2]}، ${ctx.nf(s.mem)} آية`, `${ctx.SURAH_TR[s.n - 1]}: ${word[1]}, ${ctx.nf(s.mem)} ayahs`)
      : ctx.L(`${ctx.SURAH_AR[s.n - 1]}: ${word[2]}، ${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية`, `${ctx.SURAH_TR[s.n - 1]}: ${word[1]}, ${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs`);
    const fill = s.total ? Math.max(s.mem > 0 ? 3 : 0, Math.round(s.mem / s.total * 100)) : (s.mem > 0 ? 3 : 0);
    return `<button class="atlas-cell st-${s.state}" data-act="surah-open" data-n="${s.n}" aria-expanded="${ctx.openSurah === s.n}" aria-label="${ctx.esc(label)}${revSet.has(s.n) ? ctx.L("، مجدولة للمراجعة اليوم", ", scheduled for revision today") : ""}">
      <span class="atlas-cell-top"><span class="atlas-cell-glyph" aria-hidden="true">${glyph(s.state)}</span><span class="atlas-cell-name">${ctx.esc(ctx.L(ctx.SURAH_AR[s.n - 1], ctx.SURAH_TR[s.n - 1]))}</span>${isCurrent ? `<span class="atlas-cell-cur" aria-hidden="true">•</span>` : ""}</span>
      <span class="atlas-cell-fill"><i style="width:${fill}%"></i></span>
      <span class="atlas-cell-meta">${s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : `${ctx.nf(s.mem)}/${ctx.nf(s.total)}`}${revSet.has(s.n) ? ` <span class="atlas-cell-rev">${ctx.L("مراجعة", "rev")}</span>` : ""}</span>
    </button>`;
  }

  function detail(s, ctx, revSet) {
    const name = ctx.L(ctx.SURAH_AR[s.n - 1], ctx.SURAH_TR[s.n - 1]);
    const segs = s.segments && s.segments.length
      ? `<div class="atlas-d-segs">${s.segments.map(g => `<span class="atlas-d-seg">${ctx.L(`الجزء ${ctx.nf(g.juz)}`, `Juz ${ctx.nf(g.juz)}`)} · ${ctx.nf(g.mem)}/${ctx.nf(g.total)}</span>`).join("")}</div>`
      : `<div class="atlas-d-segs"><span class="atlas-d-seg is-off">${ctx.L("حدود الأجزاء غير متاحة", "juz boundaries unavailable")}</span></div>`;
    const remain = s.total === null ? null : s.total - s.mem;
    return `<div class="atlas-detail" role="region" aria-label="${ctx.esc(ctx.L(`تفاصيل ${name}`, `${name} details`))}">
      <div class="atlas-d-row"><span>${ctx.L("محفوظ", "Memorised")}</span><b>${s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)}`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)}`)}</b></div>
      <div class="atlas-d-row"><span>${ctx.L("الباقي", "Remaining")}</span><b>${remain === null ? num(null, ctx) : ctx.L(`${ctx.nf(remain)} آية`, `${ctx.nf(remain)} ayahs`)}</b></div>
      <div class="atlas-d-row"><span>${ctx.L("الحالة", "Status")}</span><b>${(STATE_WORD[s.state] || STATE_WORD.none)[2]}</b></div>
      ${segs}
      <div class="atlas-d-row"><span>${ctx.L("مراجعة اليوم", "Today's revision")}</span><b>${revSet.has(s.n) ? ctx.L("مجدولة", "scheduled") : ctx.L("مش مجدولة", "not scheduled")}</b></div>
      <div class="atlas-d-actions">${ctx.details(s.n)}</div>
    </div>`;
  }

  function atlas(m, ctx) {
    if (!m || !m.juz) {
      /* no boundaries: still list every surah with its memorisation, because those counts do not need them */
      const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
      const cells = m && m.surahs ? m.surahs.filter(s => matches(UI.filter, s, revSet) && hitsQuery(s, ctx)).map(s => cell(s, ctx, revSet, s.current)).join("") : "";
      return `<section class="atlas-map" aria-label="${ctx.L("خريطة المحفوظ", "Memorisation map")}">
        <div class="atlas-map-head"><span class="atlas-kicker">${ctx.L("خريطة المحفوظ", "Memorisation map")}</span><span class="atlas-map-note">${ctx.L("حدود الأجزاء غير متاحة، فالسور معروضة في قائمة واحدة", "juz boundaries unavailable, so the surahs are shown as one list")}</span></div>
        ${filters(m, ctx)}
        <div class="atlas-cells">${cells || emptyFilter(ctx)}</div>
      </section>`;
    }
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const currentJuz = m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : 1;
    /* every number a juz row shows is about that juz's own segment of a surah, never about the surah as a whole:
       al-Baqarah at 50 of 286 is entirely inside juz 1, so juz 2 and 3 hold none of it yet */
    const juzStats = g => {
      const surahs = g.surahs.map(n => m.surahs[n - 1]).filter(Boolean);
      let done = 0, started = 0;
      surahs.forEach(x => { const seg = x.segments.find(y => y.juz === g.j); if (!seg) return;
        if (seg.mem >= seg.total) done++; else if (seg.mem > 0) started++; });
      const row = (m.juz || []).find(x => x.j === g.j) || { mem: 0, total: 0 };
      return { surahs, done, started, mem: row.mem, total: row.total };
    };
    const rows = groups(m).map(g => ({ g, st: juzStats(g) }));
    /* a juz that holds no memorisation and is not where the reader is gets one row for all of them, not 27 empty boxes */
    const live = rows.filter(r => r.st.mem > 0 || r.g.j === currentJuz);
    const rest = rows.filter(r => !(r.st.mem > 0 || r.g.j === currentJuz));
    const rowHtml = ({ g, st }) => {
      const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
      const shown = st.surahs.filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx));
      if (filtering && !shown.length) return "";
      const open = filtering ? true : UI.openJuz ? UI.openJuz.has(g.j) : g.j === currentJuz;
      const sum = st.mem > 0
        ? ctx.L(`${st.done} مكتملة · ${st.started} قيد الحفظ · ${ctx.nf(st.mem)}/${ctx.nf(st.total)} آية`, `${st.done} complete · ${st.started} in progress · ${ctx.nf(st.mem)}/${ctx.nf(st.total)} ayahs`)
        : ctx.L(`مفيش حفظ في الجزء ده لسه · ${ctx.nf(st.total)} آية`, `nothing memorised here yet · ${ctx.nf(st.total)} ayahs`);
      const head = `<button class="atlas-juz-head${st.mem ? "" : " is-quiet"}" data-act="atlas-juz" data-j="${g.j}" aria-expanded="${open}" aria-controls="atlas-juz-${g.j}" aria-label="${ctx.esc(ctx.L(`الجزء ${g.j}: ${sum}`, `Juz ${g.j}: ${sum}`))}">
        <span class="atlas-juz-name">${ctx.L(`الجزء ${ctx.nf(g.j)}`, `Juz ${ctx.nf(g.j)}`)}</span>
        <span class="atlas-juz-sum">${sum}</span>
        <span class="atlas-juz-chev" aria-hidden="true">${open ? "▾" : "▸"}</span>
      </button>`;
      const body = open ? `<div class="atlas-cells" id="atlas-juz-${g.j}">${shown.map(x => cell(x, ctx, revSet, x.current) + (ctx.openSurah === x.n ? detail(x, ctx, revSet) : "")).join("")}</div>` : `<div class="atlas-cells" id="atlas-juz-${g.j}" hidden></div>`;
      return `<div class="atlas-juz${open ? " is-open" : ""}">${head}${body}</div>`;
    };
    const restRow = rest.length === 0 ? "" : `<div class="atlas-juz atlas-rest${UI.openRest ? " is-open" : ""}">
      <button class="atlas-juz-head is-rest" data-act="atlas-rest" aria-expanded="${UI.openRest}" aria-controls="atlas-rest-list" aria-label="${ctx.esc(ctx.L(`${rest.length} جزء لسه ما اتفتحوش`, `${rest.length} ajza with nothing memorised yet`))}">
        <span class="atlas-juz-name">${ctx.L(`${ctx.nf(rest.length)} جزء لسه ما اتفتحوش`, `${ctx.nf(rest.length)} ajza with nothing yet`)}</span>
        <span class="atlas-juz-sum">${ctx.L(`الجزء ${ctx.nf(rest[0].g.j)} إلى ${ctx.nf(rest[rest.length - 1].g.j)}`, `juz ${ctx.nf(rest[0].g.j)} to ${ctx.nf(rest[rest.length - 1].g.j)}`)}</span>
        <span class="atlas-juz-chev" aria-hidden="true">${UI.openRest ? "▾" : "▸"}</span>
      </button>
      ${UI.openRest ? `<div class="atlas-groups" id="atlas-rest-list">${rest.map(rowHtml).join("")}</div>` : `<div class="atlas-groups" id="atlas-rest-list" hidden></div>`}
    </div>`;
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    const liveHtml = live.map(rowHtml).join("");
    /* a filter that matches nothing anywhere says so, rather than showing the folded rows as if they were results */
    const groupsHtml = filtering && !liveHtml ? emptyFilter(ctx) : liveHtml + restRow;
    return `<section class="atlas-map" aria-label="${ctx.L("خريطة المحفوظ", "Memorisation map")}">
      <div class="atlas-map-head"><span class="atlas-kicker">${ctx.L("خريطة المحفوظ", "Memorisation map")}</span><span class="atlas-map-note">${ctx.L("السور مرتبة على الأجزاء", "Surahs grouped by juz")}</span></div>
      ${filters(m, ctx)}
      <div class="atlas-groups">${groupsHtml || emptyFilter(ctx)}</div>
    </section>`;
  }

  function emptyFilter(ctx) {
    return `<div class="atlas-empty">${ctx.L("مفيش سورة مطابقة للفلتر ده.", "No surahs match this filter.")}</div>`;
  }

  function filters(m, ctx) {
    const opts = [["all", ctx.L("الكل", "All")], ["memorised", ctx.L("المحفوظ", "Memorised")], ["progress", ctx.L("قيد الحفظ", "In progress")], ["revision", ctx.L("مراجعة اليوم", "Today's revision")]];
    return `<div class="atlas-filters" role="group" aria-label="${ctx.L("فلترة السور", "Filter surahs")}">${opts.map(([f, l]) =>
      `<button class="atlas-filter" data-act="atlas-filter" data-f="${f}" aria-pressed="${UI.filter === f}">${l}</button>`).join("")}</div>`;
  }


  /* What a live update has to change, computed without touching the DOM. A cell whose memorisation moved gets a new fill
     and a new count; a cell that did not move is not mentioned, so nothing is rewritten for no reason. */
  function cellUpdates(prev, next, ctx) {
    const out = [];
    if (!prev || !next || !Array.isArray(prev.surahs) || !Array.isArray(next.surahs)) return out;
    for (let i = 0; i < next.surahs.length; i++) {
      const a = prev.surahs[i], b = next.surahs[i];
      if (!a || !b) continue;
      if (a.mem === b.mem && a.total === b.total && a.state === b.state) continue;
      const fill = b.total ? Math.max(b.mem > 0 ? 3 : 0, Math.round(b.mem / b.total * 100)) : (b.mem > 0 ? 3 : 0);
      out.push({ n: b.n, mem: b.mem, total: b.total, state: b.state, fill,
        label: b.total === null ? ctx.L(`${ctx.nf(b.mem)} آية`, `${ctx.nf(b.mem)} ayahs`) : `${ctx.nf(b.mem)}/${ctx.nf(b.total)}`,
        aria: b.total === null
          ? ctx.L(`${ctx.SURAH_AR[b.n - 1]}: ${(STATE_WORD[b.state] || STATE_WORD.none)[2]}، ${ctx.nf(b.mem)} آية`, `${ctx.SURAH_TR[b.n - 1]}: ${(STATE_WORD[b.state] || STATE_WORD.none)[1]}, ${ctx.nf(b.mem)} ayahs`)
          : ctx.L(`${ctx.SURAH_AR[b.n - 1]}: ${(STATE_WORD[b.state] || STATE_WORD.none)[2]}، ${ctx.nf(b.mem)} من ${ctx.nf(b.total)} آية`, `${ctx.SURAH_TR[b.n - 1]}: ${(STATE_WORD[b.state] || STATE_WORD.none)[1]}, ${ctx.nf(b.mem)} of ${ctx.nf(b.total)} ayahs`) });
    }
    return out;
  }

  /* Apply a live update in place. Returns false when the shape of the map changed (a juz lit up or went quiet, the
     boundaries arrived, the filter or an open group differs), because then the honest answer is a full re-render, which
     the caller does instead. When it returns true the map's own nodes are untouched, so the fills transition, the page
     does not jump and the focused control keeps its focus. */
  function patch(root, next, ctx) {
    if (!root || !next) return false;
    if (root.dataset.state !== next.dataState) return false;
    const before = UI.lastModel;
    if (!before) return false;
    const focused = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
    const focusAct = focused ? (focused.dataset.act || "") : null;
    const focusKey = focused ? (focused.dataset.n || focused.dataset.j || focused.dataset.f || "") : null;

    const put = (sel, html) => { const el = root.querySelector(sel); if (!el) return false; el.innerHTML = html; return true; };
    const inner = (html, tag) => html.replace(new RegExp("^<" + tag + "[^>]*>"), "").replace(new RegExp("</" + tag + ">$"), "");
    if (!put(".atlas-summary", inner(summary(next, ctx), "div"))) return false;
    if (!put(".atlas-hero", inner(hero(next, ctx), "section"))) return false;
    if (!put(".atlas-rev", inner(revision(next, ctx), "section"))) return false;

    const cells = root.querySelectorAll(".atlas-cell");
    const byN = new Map(); cells.forEach(c => byN.set(+c.dataset.n, c));
    if (!byN.size) return false;
    cellUpdates(before, next, ctx).forEach(u => {
      const c = byN.get(u.n); if (!c) return;
      const fillEl = c.querySelector(".atlas-cell-fill i");
      if (fillEl) fillEl.style.width = u.fill + "%";
      const meta = c.querySelector(".atlas-cell-meta");
      if (meta) { const rev = meta.querySelector(".atlas-cell-rev"); meta.textContent = u.label; if (rev) { meta.appendChild(document.createTextNode(" ")); meta.appendChild(rev); } }
      const gl = c.querySelector(".atlas-cell-glyph"); if (gl) gl.textContent = glyph(u.state);
      c.classList.remove("st-none", "st-partial", "st-recorded", "st-full"); c.classList.add("st-" + u.state);
      c.setAttribute("aria-label", u.aria);
    });

    const rows = root.querySelectorAll(".atlas-juz-head[data-j]");
    rows.forEach(h => {
      const j = +h.dataset.j, row = (next.juz || []).find(x => x.j === j); if (!row) return;
      const sum = h.querySelector(".atlas-juz-sum"); if (!sum) return;
      let done = 0, started = 0;
      (next.surahs || []).forEach(x => { const seg = x.segments.find(y => y.juz === j); if (!seg) return;
        if (seg.mem >= seg.total) done++; else if (seg.mem > 0) started++; });
      sum.textContent = row.mem > 0
        ? ctx.L(`${done} مكتملة · ${started} قيد الحفظ · ${ctx.nf(row.mem)}/${ctx.nf(row.total)} آية`, `${done} complete · ${started} in progress · ${ctx.nf(row.mem)}/${ctx.nf(row.total)} ayahs`)
        : ctx.L(`مفيش حفظ في الجزء ده لسه · ${ctx.nf(row.total)} آية`, `nothing memorised here yet · ${ctx.nf(row.total)} ayahs`);
      h.classList.toggle("is-quiet", !(row.mem > 0));
    });

    UI.lastModel = next;
    if (focusAct) {
      const again = [...root.querySelectorAll("[data-act]")].find(e => (e.dataset.act || "") === focusAct && (e.dataset.n || e.dataset.j || e.dataset.f || "") === focusKey);
      if (again && again !== document.activeElement) { try { again.focus({ preventScroll: true }); } catch (e) {} }
    }
    return true;
  }

  /* everything the Quran screen shows above the existing cards */
  function render(m, ctx) {
    const c = Object.assign({ openSurah: null }, ctx || {});
    UI.lastModel = m;
    return `<div class="atlas" data-state="${(m && m.dataState) || "none"}">${summary(m, c)}${hero(m, c)}${revision(m, c)}${atlas(m, c)}</div>`;
  }

  return { render, summary, hero, revision, atlas, groups, matches, revisionSet, cellUpdates, patch, setFilter, toggleJuz, toggleRest, reset, UI, FILTERS };
});
