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
  const UI = { filter: "all", view: "hifz", chooser: false, openJuz: null, openRest: false, openSurah: null, lastModel: null, signature: null };   /* openJuz: null means "the current juz, whatever it is"; the section opens on the memorisation view */
  const VIEWS = ["reading", "hifz", "revision"];
  const setView = v => { if (VIEWS.includes(v)) { UI.view = v; UI.openSurah = null; } return UI.view; };
  const setChooser = on => { UI.chooser = on === undefined ? !UI.chooser : !!on; return UI.chooser; };

  const FILTERS = ["all", "memorised", "progress", "revision"];
  const setFilter = f => { if (FILTERS.includes(f)) { UI.filter = f; UI.openSurah = null; } return UI.filter; };
  /* toggling works from the default state too: the first tap builds the set the default implies, then flips that one */
  function toggleJuz(j, currentJuz) {
    if (!UI.openJuz) UI.openJuz = new Set([currentJuz || 1]);
    if (UI.openJuz.has(j)) UI.openJuz.delete(j); else UI.openJuz.add(j);
    return [...UI.openJuz];
  }
  const toggleRest = () => { UI.openRest = !UI.openRest; return UI.openRest; };
  /* the chooser picks a juz: that one opens and the others close. Picking the one already open closes it, and the
     current juz takes over, so the map never ends up with every group closed. */
  function selectJuz(j, currentJuz) {
    const open = UI.openJuz ? new Set(UI.openJuz) : new Set([currentJuz || 1]);
    if (open.has(j)) { open.delete(j); if (!open.size) open.add(currentJuz || 1); }
    else { open.clear(); open.add(j); }
    UI.openJuz = open;
    /* a juz with nothing recorded lives inside the folded row, so picking it has to open that row too, or the choice
       would land on a group that is not on the page */
    const m = UI.lastModel;
    if (m && Array.isArray(m.juz)) {
      const row = m.juz.find(x => x.j === j);
      const live = !!row && (row.mem > 0 || j === (currentJuz || 1));
      if (!live) UI.openRest = true;
    }
    return [...open];
  }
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

  /* the three summary numbers the approved design puts under the hero card: ayahs, complete surahs, complete pages.
     A number the boundary metadata cannot support says so instead of showing a zero. */
  function summary(m, ctx) {
    const t = (label, value, note) => `<div class="metric atlas-metric"><strong class="big num atlas-metric-v">${value}</strong><span class="atlas-metric-l">${label}</span>${note ? `<span class="atlas-metric-n">${note}</span>` : ""}</div>`;
    const memAyahs = m && m.totals ? m.totals.ayahs : 0;
    const total = m && m.totals && m.totals.totalAyahs !== null ? m.totals.totalAyahs : null;
    const done = m && m.totals && m.totals.completeSurahs !== null ? m.totals.completeSurahs : null;
    return `<div class="summary atlas-summary">
      ${t(ctx.L("آيات محفوظة", "Ayahs memorised"), ctx.nf(memAyahs), total === null ? ctx.L("من إجمالي غير متاح", "total unavailable") : ctx.L(`من ${ctx.nf(total)}`, `of ${ctx.nf(total)}`))}
      ${t(ctx.L("سور كاملة", "Surahs complete"), done === null ? num(null, ctx) : ctx.nf(done), done === null ? ctx.L("يحتاج عدد آيات السور", "needs the surah lengths") : ctx.L("من 114", "of 114"))}
      ${t(ctx.L("صفحة كاملة", "Pages complete"), m && m.pages ? ctx.nf(m.pages.full) : num(null, ctx), m && m.pages ? ctx.L("من 604", "of 604") : ctx.L("غير متاح", "unavailable"))}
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
      /* all 114 surahs whole: there is no next surah to pick, only revision */
      if (done.completeSurahs === 114) return `<section class="atlas-hero is-done" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L(`السور الـ114 كلها متسجلة محفوظة: ${ctx.nf(done.ayahs || 0)} آية. اللي باقي هو المراجعة.`, `All 114 surahs are recorded as memorised: ${ctx.nf(done.ayahs || 0)} ayahs. What remains is revision.`)}</p>
        <div class="atlas-hero-actions"><button class="btn sm" data-act="atlas-revision">${ctx.L("افتح المراجعة", "Open revision")}</button></div>
      </section>`;
      return `<section class="atlas-hero is-done" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L(`خلصت كل السور اللي بدأتها: ${ctx.nf(done.completeSurahs || 0)} سورة كاملة، ${ctx.nf(done.ayahs || 0)} آية. اختار سورة جديدة من الخريطة.`, `Every surah you started is finished: ${ctx.nf(done.completeSurahs || 0)} complete surahs, ${ctx.nf(done.ayahs || 0)} ayahs. Pick the next one from the map.`)}</p>
        <div class="atlas-hero-actions"><button class="btn sm" data-act="atlas-filter" data-f="all">${ctx.L("افتح الخريطة", "Open the map")}</button></div>
      </section>`;
    }
    const s = m.surahs[c.surah - 1];
    const name = ctx.L(ctx.SURAH_AR[c.surah - 1], ctx.SURAH_TR[c.surah - 1]);
    const memTxt = s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} / ${ctx.nf(s.total)} آية`, `${ctx.nf(s.mem)} / ${ctx.nf(s.total)} ayahs`);
    /* the segment ribbon: one mark per slot across the whole surah, each filled by how much of that slot is recorded.
       It is a picture of the count above it, never a separate number, and it is hidden from assistive tech. */
    const slots = Math.min(46, Math.max(1, s.total || 1));
    const marks = Array.from({ length: slots }, (_, i) => {
      const share = Math.max(0, Math.min(1, (s.mem / (s.total || 1)) * slots - i));
      return `<span class="atlas-mark"><i style="--value:${share.toFixed(3)}"></i></span>`;
    }).join("");
    const next = c.ayah;
    return `<section class="atlas-hero" aria-label="${ctx.L("موضع الحفظ الحالي", "Current memorisation position")}">
      <div class="atlas-hero-top">
        <div class="atlas-hero-id">
          <span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span>
          <h3 class="atlas-hero-name">${ctx.esc(name)}</h3>
          <p class="atlas-hero-count">${memTxt}</p>
        </div>
        ${c.juz === null ? "" : `<span class="atlas-hero-juz">${ctx.L(`الجزء ${ctx.nf(c.juz)}`, `Juz ${ctx.nf(c.juz)}`)}</span>`}
      </div>
      <div class="atlas-marks" aria-hidden="true">${marks}</div>
      <p class="atlas-hero-next">${ctx.L(`التالي: الآية ${ctx.nf(next)}`, `Next: ayah ${ctx.nf(next)}`)}</p>
      <div class="atlas-hero-actions">
        <button class="btn sm primary" data-act="surah-open" data-n="${c.surah}" aria-label="${ctx.L(`كمّل الحفظ في ${name} من الآية ${ctx.nf(next)}`, `Continue memorising ${name} from ayah ${ctx.nf(next)}`)}">${ctx.L(`كمّل من الآية ${ctx.nf(next)}`, `Continue from ayah ${ctx.nf(next)}`)}</button>
        <button class="btn sm" data-act="atlas-mushaf" data-n="${c.surah}" data-a="${next}" aria-label="${ctx.L("افتح السورة في المصحف", "Open the surah in the Musshaf")}">${ctx.L("فتح المصحف", "Open Musshaf")}</button>
      </div>
    </section>`;
  }

  /* «مراجعة النهاردة»: one row under the numbers. The daily flag is one fact for the whole day; the units are what the
     existing plan assigns, never a claim that any surah was reviewed. */
  function revision(m, ctx) {
    const t = ctx.today, done = !!ctx.revisionDoneToday;
    const units = t && t.units ? t.units : [];
    const line = !units.length
      ? ctx.L("مفيش مراجعة مخصصة النهاردة.", "No revision is scheduled today.")
      : ctx.L(`${ctx.nf(units.length)} وحدة · ${units.slice(0, 3).map(u => ctx.unitLabel(u)).join("، ")}${units.length > 3 ? "…" : ""}`, `${ctx.nf(units.length)} units · ${units.slice(0, 3).map(u => ctx.unitLabel(u)).join(", ")}${units.length > 3 ? "…" : ""}`);
    return `<section class="atlas-rev-mini" aria-label="${ctx.L("مراجعة النهاردة", "Today's revision")}">
      <span class="atlas-rev-icon" aria-hidden="true">↻</span>
      <div class="atlas-rev-copy">
        <p class="atlas-rev-title">${ctx.L("مراجعة النهاردة", "Today's revision")} <span class="atlas-rev-flag ${done ? "is-done" : ""}">${done ? ctx.L("✓ اتسجلت", "✓ recorded") : ctx.L("لسه ما اتسجلتش", "not recorded yet")}</span></p>
        <p class="atlas-rev-line">${line}</p>
      </div>
      <button class="btn sm" data-act="atlas-view" data-v="revision">${ctx.L("افتح", "Open")}</button>
    </section>`;
  }

  /* the revision view: the units in full and the one daily flag, with no per-surah claim anywhere */
  function revisionView(m, ctx) {
    const t = ctx.today, done = !!ctx.revisionDoneToday;
    const units = t && t.units ? t.units : [];
    /* what a unit is due for, from the scheduler's own parts: the ranges held, or the whole surah */
    const dueOf = u => {
      if (!u) return "";
      if (u.full) return ctx.L("السورة كاملة", "the whole surah");
      if (!u.parts && typeof u.m !== "number") return "";
      const parts = u.parts && u.parts.length ? u.parts : [[1, u.m]];
      return ctx.L(`الآيات ${parts.map(([a, b]) => a === b ? `${a}` : `${a}–${b}`).join("، ")}`, `ayahs ${parts.map(([a, b]) => a === b ? `${a}` : `${a}-${b}`).join(", ")}`);
    };
    const first = units[0];
    const firstAyah = first ? (first.parts && first.parts.length ? first.parts[0][0] : 1) : 1;
    const rows = units.map(u => {
      const name = ctx.L(ctx.SURAH_AR[u.n - 1], ctx.SURAH_TR[u.n - 1]);
      const a = u.parts && u.parts.length ? u.parts[0][0] : 1;
      return `<li class="atlas-due">
        <span class="atlas-due-main"><span class="atlas-due-name">${ctx.esc(name)}</span><span class="atlas-due-what">${ctx.esc(dueOf(u))}</span></span>
        <span class="atlas-due-state">${ctx.L("مجدولة", "scheduled")}</span>
        <button class="btn sm ghost" data-act="atlas-mushaf" data-n="${u.n}" data-a="${a}" aria-label="${ctx.esc(ctx.L(`افتح ${name} في المصحف عند الآية ${a}`, `Open ${name} in the Musshaf at ayah ${a}`))}">${ctx.L("افتح", "Open")}</button>
      </li>`;
    }).join("");
    const body = units.length
      ? `<button class="btn sm primary atlas-start-rev" data-act="atlas-mushaf" data-n="${first.n}" data-a="${firstAyah}">${ctx.L("ابدأ المراجعة", "Start revision")}</button>
         <ul class="atlas-due-list" aria-label="${ctx.L("سور مراجعة النهاردة", "Surahs due today")}">${rows}</ul>
         ${ctx.scheduleCard || ""}`
      : `<div class="atlas-rev-empty-box">
           <p class="atlas-rev-empty">${ctx.L("مفيش حاجة مسجلة، فمفيش جدول مراجعة لسه. أول ما تسجل حفظك، هنا هيبان اللي جاي في مراجعة النهاردة.", "Nothing is recorded yet, so there is no revision schedule. Once you log memorisation, today's revision appears here.")}</p>
           <button class="btn sm" data-act="atlas-view" data-v="hifz">${ctx.L("افتح خريطة المحفوظ", "Open the map")}</button>
         </div>`;
    return `<section class="atlas-view-card" aria-label="${ctx.L("المراجعة", "Revision")}">
      <div class="atlas-rev-head"><span class="atlas-kicker">${ctx.L("مراجعة اليوم", "Today's revision")}</span>
        <span class="atlas-rev-flag ${done ? "is-done" : ""}">${done ? ctx.L("✓ اتسجلت النهاردة", "✓ recorded today") : ctx.L("لسه ما اتسجلتش", "not recorded yet")}</span></div>
      ${body}
      <p class="atlas-rev-note">${ctx.L("التسجيل يومي: علامة واحدة لليوم كله، مش لكل سورة. السور فوق هي اللي خطة المراجعة عيّنتها النهاردة.", "Completion is daily: one mark for the whole day, not per surah. The surahs above are the ones today's plan assigned.")}</p>
      ${units.length ? `<div class="atlas-hero-actions"><button class="btn sm ${done ? "primary" : ""}" data-act="hifz-rev" data-k="${ctx.todayKey || ""}">${done ? ctx.L("راجعته ✓", "Revised ✓") : ctx.L("راجعته", "Mark revised")}</button></div>` : ""}
    </section>`;
  }

  /* the three views at the top of the section; الحفظ is the one the section opens on */
  function tabs(ctx) {
    const opts = [["reading", ctx.L("القراءة", "Reading")], ["hifz", ctx.L("الحفظ", "Memorise")], ["revision", ctx.L("المراجعة", "Revision")]];
    return `<nav class="atlas-tabs" aria-label="${ctx.L("أقسام القرآن", "Quran sections")}">${opts.map(([v, l]) =>
      `<button class="atlas-tab" data-act="atlas-view" data-v="${v}" aria-pressed="${UI.view === v}">${l}</button>`).join("")}</nav>`;
  }

  /* the 30-juz overview: one ribbon cell per juz, then a chooser that opens the grid of 30 */
  function overview(m, ctx) {
    if (!m || !m.juz) return "";
    const currentJuz = m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : 1;
    const ribbon = m.juz.map(j => {
      const share = j.total ? Math.max(0, Math.min(1, j.mem / j.total)) : 0;
      return `<span class="atlas-ribbon-cell${j.j === currentJuz ? " is-current" : ""}"><i style="--value:${share.toFixed(3)}"></i></span>`;
    }).join("");
    const grid = UI.chooser ? `<div class="atlas-juz-grid">${m.juz.map(j => `<button class="atlas-juz-pick" data-act="atlas-juz-go" data-j="${j.j}" aria-pressed="${j.j === currentJuz}" aria-label="${ctx.esc(ctx.L(`الجزء ${ctx.nf(j.j)}: ${ctx.nf(j.mem)} من ${ctx.nf(j.total)} آية`, `Juz ${ctx.nf(j.j)}: ${ctx.nf(j.mem)} of ${ctx.nf(j.total)} ayahs`))}"><span class="num">${ctx.nf(j.j)}</span><span class="atlas-juz-pick-bar" aria-hidden="true"><i style="width:${j.total ? Math.round(j.mem / j.total * 100) : 0}%"></i></span></button>`).join("")}</div>` : "";
    return `<section class="atlas-overview" aria-label="${ctx.L("الأجزاء الثلاثون", "The thirty ajza")}">
      <div class="atlas-overview-head">
        <div><span class="atlas-kicker">${ctx.L("الأجزاء الثلاثون", "The thirty ajza")}</span><p class="atlas-overview-note">${ctx.L("لمحة عن المحفوظ", "Your recorded memorisation at a glance")}</p></div>
        <button class="btn sm" data-act="atlas-chooser" aria-expanded="${UI.chooser}">${ctx.L("اختر جزءًا", "Choose juz")}</button>
      </div>
      <div class="atlas-ribbon" aria-hidden="true">${ribbon}</div>
      <div class="atlas-ribbon-label" aria-hidden="true"><span>1</span><span>10</span><span>20</span><span>30</span></div>
      ${grid}
    </section>`;
  }

  /* search and the juz chooser sit above the filters, as in the approved design */
  function mapTools(ctx) {
    return `<div class="atlas-map-tools">
      <input type="search" id="hifz-search" data-input="hifz-search" value="${ctx.esc(ctx.query || "")}" placeholder="${ctx.L("ابحث عن سورة أو رقم", "Search surah or number")}" aria-label="${ctx.L("بحث السور", "Search surahs")}">
    </div>`;
  }

  function legend(ctx) {
    return `<div class="atlas-legend" aria-hidden="true">
      <span>✓ ${ctx.L("مكتمل", "Complete")}</span><span>◐ ${ctx.L("جزئي", "Partial")}</span><span>○ ${ctx.L("لم يبدأ", "Not started")}</span><span>↻ ${ctx.L("مجدول للمراجعة", "Scheduled")}</span>
    </div>`;
  }

  /* the reading view: the bookmark the app already keeps, untouched by memorisation */
  function readingView(m, ctx) {
    const page = ctx.readingPage, juz = ctx.juzOf ? ctx.juzOf(page) : null;
    return `<section class="atlas-view-card" aria-label="${ctx.L("القراءة", "Reading")}">
      <span class="atlas-kicker">${ctx.L("القراءة مستقلة عن الحفظ", "Reading is independent of memorisation")}</span>
      <h3 class="atlas-read-title">${ctx.L("علامة المصحف", "Reading bookmark")}</h3>
      <p class="atlas-read-line">${ctx.L(`صفحة ${ctx.nf(page)} من 604`, `Page ${ctx.nf(page)} of 604`)}${juz === null ? "" : ctx.L(` · الجزء ${ctx.nf(juz)}`, ` · Juz ${ctx.nf(juz)}`)}</p>
      <div class="atlas-read-actions">
        <button class="btn sm" data-act="atlas-read" data-d="-1" aria-label="${ctx.L("الصفحة السابقة", "Previous page")}">−</button>
        <button class="btn sm" data-act="atlas-read" data-d="1" aria-label="${ctx.L("الصفحة التالية", "Next page")}">+</button>
        <button class="btn sm primary" data-act="atlas-page" data-p="${page}">${ctx.L("افتح المصحف", "Open the Musshaf")}</button>
      </div>
      <p class="atlas-read-note">${ctx.L("الختمة والصفحات المقروءة في تبويب «اليوم».", "The Khatma and the pages you read are in the Today tab.")}</p>
      ${ctx.readingCard || ""}
    </section>`;
  }

  /* the spoken label of a cell: the render and the live patch both call this, so a patched cell cannot lose a phrase
     the full render puts there (the revision suffix, for one) */
  /* a juz's own segment numbers: never the whole surah's, because a surah that crosses a juz has not been memorised
     inside that juz just because its earlier ayahs have */
  function juzStatsFor(m, g) {
    const surahs = g.surahs.map(n => m.surahs[n - 1]).filter(Boolean);
    let done = 0, started = 0;
    surahs.forEach(x => { const seg = x.segments.find(y => y.juz === g.j); if (!seg) return;
      if (seg.mem >= seg.total) done++; else if (seg.mem > 0) started++; });
    const row = (m.juz || []).find(x => x.j === g.j) || { mem: 0, total: 0 };
    return { surahs, done, started, mem: row.mem, total: row.total };
  }

  /* a juz row's own numbers, in words: the visible line and the spoken label come from here, so a patched row cannot
     keep a stale aria-label while its text updates */
  function juzTexts(g, st, ctx) {
    const quiet = !(st.mem > 0);
    const sum = quiet
      ? ctx.L(`مفيش حفظ في الجزء ده لسه · ${ctx.nf(st.total)} آية`, `nothing memorised here yet · ${ctx.nf(st.total)} ayahs`)
      : ctx.L(`${st.done} مكتملة · ${st.started} قيد الحفظ · ${ctx.nf(st.mem)}/${ctx.nf(st.total)} آية`, `${st.done} complete · ${st.started} in progress · ${ctx.nf(st.mem)}/${ctx.nf(st.total)} ayahs`);
    return { quiet, sum, aria: ctx.L(`الجزء ${g.j}: ${sum}`, `Juz ${g.j}: ${sum}`) };
  }

  function cellAria(s, ctx, revSet) {
    const word = (STATE_WORD[s.state] || STATE_WORD.none);
    const base = s.total === null
      ? ctx.L(`${ctx.SURAH_AR[s.n - 1]}: ${word[2]}، ${ctx.nf(s.mem)} آية`, `${ctx.SURAH_TR[s.n - 1]}: ${word[1]}, ${ctx.nf(s.mem)} ayahs`)
      : ctx.L(`${ctx.SURAH_AR[s.n - 1]}: ${word[2]}، ${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية`, `${ctx.SURAH_TR[s.n - 1]}: ${word[1]}, ${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs`);
    return base + (revSet && revSet.has(s.n) ? ctx.L("، مجدولة للمراجعة اليوم", ", scheduled for revision today") : "");
  }

  /* Everything a cell shows, in one place: the full render writes it and the live patch copies it onto the existing node,
     so the two cannot drift. Inside a juz group a surah that crosses ajza shows that juz's own segment (its fill, count
     and state) and says so, while its spoken label also gives the whole surah: one cell never mixes the two numbers. */
  const fillOf = (mem, total) => total ? Math.max(mem > 0 ? 3 : 0, Math.round(mem / total * 100)) : (mem > 0 ? 3 : 0);
  function cellView(s, j, ctx, revSet) {
    const seg = j && s.segments && s.segments.length > 1 ? s.segments.find(x => x.juz === j) : null;
    const st = seg ? (seg.mem === 0 ? "none" : seg.mem >= seg.total ? "full" : "partial") : s.state;
    const count = seg ? `${ctx.nf(seg.mem)}/${ctx.nf(seg.total)} <span class="atlas-cell-part">${ctx.L(`في الجزء ${ctx.nf(j)}`, `in juz ${ctx.nf(j)}`)}</span>`
      : s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : `${ctx.nf(s.mem)}/${ctx.nf(s.total)}`;
    const aria = (seg ? ctx.L(`${ctx.SURAH_AR[s.n - 1]}، الجزء ${ctx.nf(j)}: ${ctx.nf(seg.mem)} من ${ctx.nf(seg.total)} آية في الجزء؛ السورة كلها `, `${ctx.SURAH_TR[s.n - 1]}, juz ${ctx.nf(j)}: ${ctx.nf(seg.mem)} of ${ctx.nf(seg.total)} ayahs in this juz; whole surah `) : "") + cellAria(s, ctx, revSet);
    return { cls: `atlas-cell st-${st}`, aria, fill: seg ? fillOf(seg.mem, seg.total) : fillOf(s.mem, s.total),
      top: `<span class="atlas-cell-glyph" aria-hidden="true">${glyph(st)}</span><span class="atlas-cell-name">${ctx.esc(ctx.L(ctx.SURAH_AR[s.n - 1], ctx.SURAH_TR[s.n - 1]))}</span>${s.current ? `<span class="atlas-cell-cur" aria-hidden="true">•</span>` : ""}`,
      meta: count + (revSet.has(s.n) ? ` <span class="atlas-cell-rev">${ctx.L("مراجعة", "rev")}</span>` : "") };
  }
  function cell(s, ctx, revSet, j) {
    const v = cellView(s, j, ctx, revSet);
    return `<button class="${v.cls}" data-act="surah-open" data-n="${s.n}"${j ? ` data-j="${j}"` : ""} aria-expanded="${ctx.openSurah === s.n}" aria-label="${ctx.esc(v.aria)}">
      <span class="atlas-cell-top">${v.top}</span>
      <span class="atlas-cell-fill"><i style="width:${v.fill}%"></i></span>
      <span class="atlas-cell-meta">${v.meta}</span>
    </button>`;
  }

  function detail(s, ctx, revSet) {
    const name = ctx.L(ctx.SURAH_AR[s.n - 1], ctx.SURAH_TR[s.n - 1]);
    const segs = s.segments && s.segments.length
      ? `<div class="atlas-d-segs">${s.segments.map(g => `<span class="atlas-d-seg">${ctx.L(`الجزء ${ctx.nf(g.juz)}`, `Juz ${ctx.nf(g.juz)}`)} · ${ctx.nf(g.mem)}/${ctx.nf(g.total)}</span>`).join("")}</div>`
      : `<div class="atlas-d-segs"><span class="atlas-d-seg is-off">${ctx.L("حدود الأجزاء غير متاحة", "juz boundaries unavailable")}</span></div>`;
    const remain = s.total === null ? null : s.total - s.mem;
    return `<div class="atlas-detail" data-n="${s.n}" role="region" aria-label="${ctx.esc(ctx.L(`تفاصيل ${name}`, `${name} details`))}">
      <div class="atlas-d-row"><span>${ctx.L("محفوظ", "Memorised")}</span><b>${s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)}`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)}`)}</b></div>
      <div class="atlas-d-row"><span>${ctx.L("الباقي", "Remaining")}</span><b>${remain === null ? num(null, ctx) : ctx.L(`${ctx.nf(remain)} آية`, `${ctx.nf(remain)} ayahs`)}</b></div>
      <div class="atlas-d-row"><span>${ctx.L("الحالة", "Status")}</span><b>${ctx.L((STATE_WORD[s.state] || STATE_WORD.none)[2], (STATE_WORD[s.state] || STATE_WORD.none)[1])}</b></div>
      ${segs}
      <div class="atlas-d-row"><span>${ctx.L("مراجعة اليوم", "Today's revision")}</span><b>${revSet.has(s.n) ? ctx.L("مجدولة", "scheduled") : ctx.L("مش مجدولة", "not scheduled")}</b></div>
      <div class="atlas-d-actions">${ctx.details(s.n)}</div>
    </div>`;
  }

  function atlas(m, ctx) {
    if (!m || !m.juz) {
      /* no boundaries: still list every surah with its memorisation, because those counts do not need them */
      const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
      const cells = m && m.surahs ? m.surahs.filter(s => matches(UI.filter, s, revSet) && hitsQuery(s, ctx)).map(s => cell(s, ctx, revSet) + (ctx.openSurah === s.n ? detail(s, ctx, revSet) : "")).join("") : "";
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
    const juzStats = g => juzStatsFor(m, g);
    const rows = groups(m).map(g => ({ g, st: juzStats(g) }));
    /* a juz that holds no memorisation and is not where the reader is gets one row for all of them, not 27 empty boxes */
    const live = rows.filter(r => r.st.mem > 0 || r.g.j === currentJuz);
    const rest = rows.filter(r => !(r.st.mem > 0 || r.g.j === currentJuz));
    let panelShown = false;
    const rowHtml = ({ g, st }) => {
      const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
      const shown = st.surahs.filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx));
      if (filtering && !shown.length) return "";
      const open = filtering ? true : UI.openJuz ? UI.openJuz.has(g.j) : g.j === currentJuz;
      const jt = juzTexts(g, st, ctx);
      const head = `<button class="atlas-juz-head${jt.quiet ? " is-quiet" : ""}" data-act="atlas-juz" data-j="${g.j}" aria-expanded="${open}" aria-controls="atlas-juz-${g.j}" aria-label="${ctx.esc(jt.aria)}">
        <span class="atlas-juz-name">${ctx.L(`الجزء ${ctx.nf(g.j)}`, `Juz ${ctx.nf(g.j)}`)}</span>
        <span class="atlas-juz-sum">${jt.sum}</span>
        <span class="atlas-juz-chev" aria-hidden="true">${open ? "▾" : "▸"}</span>
      </button>`;
      const body = open ? `<div class="atlas-cells" id="atlas-juz-${g.j}">${shown.map(x => cell(x, ctx, revSet, g.j) + (ctx.openSurah === x.n && !panelShown ? (panelShown = true, detail(x, ctx, revSet)) : "")).join("")}</div>` : `<div class="atlas-cells" id="atlas-juz-${g.j}" hidden></div>`;
      return `<div class="atlas-juz${open ? " is-open" : ""}">${head}${body}</div>`;
    };
    const restRow = () => rest.length === 0 ? "" : `<div class="atlas-juz atlas-rest${UI.openRest ? " is-open" : ""}">
      <button class="atlas-juz-head is-rest" data-act="atlas-rest" aria-expanded="${UI.openRest}" aria-controls="atlas-rest-list" aria-label="${ctx.esc(ctx.L(`${rest.length} جزء لسه ما اتفتحوش`, `${rest.length} ajza with nothing memorised yet`))}">
        <span class="atlas-juz-name">${ctx.L(`${ctx.nf(rest.length)} جزء لسه ما اتفتحوش`, `${ctx.nf(rest.length)} ajza with nothing yet`)}</span>
        <span class="atlas-juz-sum">${ctx.L(`الجزء ${ctx.nf(rest[0].g.j)} إلى ${ctx.nf(rest[rest.length - 1].g.j)}`, `juz ${ctx.nf(rest[0].g.j)} to ${ctx.nf(rest[rest.length - 1].g.j)}`)}</span>
        <span class="atlas-juz-chev" aria-hidden="true">${UI.openRest ? "▾" : "▸"}</span>
      </button>
      ${UI.openRest ? `<div class="atlas-groups" id="atlas-rest-list">${rest.map(rowHtml).join("")}</div>` : `<div class="atlas-groups" id="atlas-rest-list" hidden></div>`}
    </div>`;
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    /* while searching or filtering every juz is looked at, the untouched ones too, so a match is never folded away */
    const liveHtml = (filtering ? rows : live).map(rowHtml).join("");
    /* a filter that matches nothing anywhere says so, rather than showing the folded rows as if they were results */
    const groupsHtml = filtering ? liveHtml || emptyFilter(ctx) : liveHtml + restRow();
    return `<section class="atlas-map" aria-label="${ctx.L("خريطة المحفوظ", "Memorisation map")}">
      <div class="atlas-map-head"><span class="atlas-kicker">${ctx.L("خريطة المحفوظ", "Memorisation map")}</span><span class="atlas-map-note">${ctx.L("السور مرتبة على الأجزاء", "Surahs grouped by juz")}</span></div>
      ${mapTools(ctx)}
      ${filters(m, ctx)}
      ${legend(ctx)}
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
  function cellUpdates(prev, next, ctx, revSet) {
    const out = [];
    if (!prev || !next || !Array.isArray(prev.surahs) || !Array.isArray(next.surahs)) return out;
    for (let i = 0; i < next.surahs.length; i++) {
      const a = prev.surahs[i], b = next.surahs[i];
      if (!a || !b) continue;
      if (a.mem === b.mem && a.total === b.total && a.state === b.state && a.current === b.current) continue;
      const fill = b.total ? Math.max(b.mem > 0 ? 3 : 0, Math.round(b.mem / b.total * 100)) : (b.mem > 0 ? 3 : 0);
      out.push({ n: b.n, mem: b.mem, total: b.total, state: b.state, current: b.current, fill,
        label: b.total === null ? ctx.L(`${ctx.nf(b.mem)} آية`, `${ctx.nf(b.mem)} ayahs`) : `${ctx.nf(b.mem)}/${ctx.nf(b.total)}`,
        aria: cellAria(b, ctx, revSet) });
    }
    return out;
  }

  /* What the map's DOM currently holds. A patch is only honest while this is identical: a juz lighting up out of the
     folded row, the folded row's own count moving, a different filter, a different open group or a different expanded
     surah all change the shape, and then the caller does a full render instead. */
  function shapeOf(m, ctx) {
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const currentJuz = m && m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : 1;
    const rows = m && m.juz ? groups(m).map(g => ({ g, st: juzStatsFor(m, g) })) : [];
    const live = rows.filter(r => r.st.mem > 0 || r.g.j === currentJuz).map(r => r.g.j);
    const rest = rows.filter(r => !(r.st.mem > 0 || r.g.j === currentJuz)).map(r => r.g.j);
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    const shown = filtering && m && m.surahs ? m.surahs.filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx)).map(x => x.n) : null;
    return JSON.stringify({ state: m && m.dataState, view: UI.view, chooser: UI.chooser, filter: UI.filter, shown, q: String(ctx.query || ""), openJuz: UI.openJuz ? [...UI.openJuz] : null,
      openRest: UI.openRest, openSurah: ctx.openSurah, live, rest, filtering, rev: [...revSet].sort((a, b) => a - b) });
  }

  /* Apply a live update in place. Returns false when the map's shape changed (a juz lighting up out of the folded row,
     the folded row's own count moving, the boundaries arriving, a different filter or open group, a different expanded
     surah), because then the honest answer is a full re-render, which the caller does instead. When it returns true the
     map's own nodes are untouched, so the fills transition, the page does not jump and the focused control keeps focus. */
  let PATCH_CALLS = 0;
  function patch(root, next, ctx) {
    if (!root || !next) return false;
    if (root.dataset.state !== next.dataState) return false;
    if (UI.signature === null || shapeOf(next, ctx) !== UI.signature) return false;
    const before = UI.lastModel;
    if (!before) return false;
    PATCH_CALLS++;
    if (typeof window !== "undefined") window.__atlasPatchCalls = PATCH_CALLS;

    const focused = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
    const focusAct = focused ? (focused.dataset.act || "") : null;
    const idOf = e => [e.dataset.n, e.dataset.j, e.dataset.f, e.dataset.d, e.dataset.v, e.dataset.c, e.dataset.id].map(x => x == null ? "" : x).join("|");
    const nearOf = e => [e.dataset.n, e.dataset.j, e.dataset.f].map(x => x == null ? "" : x).join("|");
    const focusKey = focused ? idOf(focused) : null, focusNear = focused ? nearOf(focused) : null;

    const put = (sel, html) => { const el = root.querySelector(sel); if (!el) return false; el.outerHTML = html.trim(); return true; };
    if (!put(".atlas-summary", summary(next, ctx))) return false;
    if (!put(".atlas-hero", hero(next, ctx))) return false;
    if (!put(".atlas-rev-mini", revision(next, ctx))) return false;
    /* the 30-juz ribbon is a picture of the same numbers, so it moves with them */
    if (root.querySelector(".atlas-overview") && !put(".atlas-overview", overview(next, ctx))) return false;

    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const cells = [...root.querySelectorAll(".atlas-cell")];
    if (!cells.length) return false;
    const moved = new Set(cellUpdates(before, next, ctx, revSet).map(u => u.n));
    /* the same writer as the full render (cellView), on the existing node: the fill element stays, so it transitions */
    cells.filter(c => moved.has(+c.dataset.n)).forEach(c => {
      const s = next.surahs[+c.dataset.n - 1], v = cellView(s, c.dataset.j ? +c.dataset.j : null, ctx, revSet);
      c.className = v.cls; c.setAttribute("aria-label", v.aria);
      const top = c.querySelector(".atlas-cell-top"), fillEl = c.querySelector(".atlas-cell-fill i"), meta = c.querySelector(".atlas-cell-meta");
      if (top) top.innerHTML = v.top;
      if (fillEl) fillEl.style.width = v.fill + "%";
      if (meta) meta.innerHTML = v.meta;
    });

    root.querySelectorAll(".atlas-juz-head[data-j]").forEach(h => {
      const j = +h.dataset.j, g = { j, surahs: (next.juz.find(x => x.j === j) || { surahs: [] }).surahs };
      const st = juzStatsFor(next, g), jt = juzTexts(g, st, ctx);
      const sum = h.querySelector(".atlas-juz-sum"); if (sum) sum.textContent = jt.sum;
      h.setAttribute("aria-label", jt.aria);
      h.classList.toggle("is-quiet", jt.quiet);
    });

    /* the open surah's own panel shows the same numbers, from the same function the full render uses, so a patched panel
       cannot disagree with the cell above it */
    if (ctx.openSurah) {
      const s = next.surahs[ctx.openSurah - 1];
      root.querySelectorAll(`.atlas-detail[data-n="${ctx.openSurah}"]`).forEach(panel => { if (s) panel.outerHTML = detail(s, ctx, revSet); });
    }

    UI.lastModel = next;
    UI.signature = shapeOf(next, ctx);
    /* focus goes back to the very control that was held, matched on its whole identity (act plus the surah, step, value
       and group it carries), then to the same control for the same surah, then to the surah's own cell. "تصفير" and
       "السورة كاملة" are the same act on the same surah and differ only in data-v, so matching on act alone would put
       focus on the other button; and when the control really is gone, the cell is a real target, not the page body. */
    if (focusAct) {
      const all = [...root.querySelectorAll("[data-act]")], same = e => (e.dataset.act || "") === focusAct;
      const again = all.find(e => same(e) && idOf(e) === focusKey) || all.find(e => same(e) && nearOf(e) === focusNear)
        || root.querySelector('.atlas-cell[aria-expanded="true"]') || all.find(same);
      if (again && again !== document.activeElement) { try { again.focus({ preventScroll: true }); } catch (e) {} }
    }
    return true;
  }

  /* the Quran section: three views at the top, الحفظ by default. The memorisation view is the approved Manuscript
     Atlas: the hero card, the three numbers, today's revision row and the map with its ribbon, chooser, search and
     filters. Reading and revision are views of the same section, never separate screens. */
  function render(m, ctx) {
    const c = Object.assign({ openSurah: UI.openSurah }, ctx || {});
    const body = UI.view === "reading" ? readingView(m, c)
      : UI.view === "revision" ? revisionView(m, c)
      : `${hero(m, c)}${summary(m, c)}${revision(m, c)}${overview(m, c)}${atlas(m, c)}`;
    UI.lastModel = m;
    UI.signature = shapeOf(m, c);
    return `<div class="atlas" data-state="${(m && m.dataState) || "none"}" data-view="${UI.view}">${tabs(c)}${body}</div>`;
  }

  return { render, tabs, summary, hero, revision, revisionView, readingView, atlas, overview, groups, matches, revisionSet, cellUpdates, patch, shapeOf, setFilter, setView, setChooser, selectJuz, toggleJuz, toggleRest, reset, UI, FILTERS, VIEWS };
});
