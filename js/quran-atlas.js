/* The Quran memorisation atlas (Phase 3): the summary, the continue card, today's revision and the 114-surah map
   grouped by the 30 ajza. Pure rendering: it reads the view model (js/hifz-model.js) plus a small context the app
   passes in, and returns HTML. It never reads storage, never fetches and never writes.
 *
 * Rules it holds to:
 *   - counts are counts, never percentages; a value the metadata cannot support is shown as unavailable, never as 0
 *   - memorisation state and revision state are drawn separately and never merged
 *   - three views of the same Quran: reading (where the khatma stands), memorisation (the default) and revision
 *   - the 30 ajza are one page ledger, a mark per page; one juz is open below it, the current one each time the
 *     Quran page is entered, and fixed while you log so finishing a surah never moves it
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
  const UI = { view: "hifz", filter: "all", openJuz: null, lastModel: null, lastRev: null, signature: null };   /* openJuz: null means "the current juz, whatever it is" */

  const VIEWS = ["read", "hifz", "rev"];
  const FILTERS = ["all", "memorised", "progress", "revision"];
  const setView = v => { if (VIEWS.includes(v)) UI.view = v; return UI.view; };
  const setFilter = f => { if (FILTERS.includes(f)) { UI.filter = f; UI.openSurah = null; } return UI.filter; };
  /* the ledger and the step buttons pick the one juz shown; the pick clears a filter, which would otherwise hide that juz */
  const showJuz = j => { if (Number.isInteger(j) && j >= 1 && j <= 30) { UI.openJuz = j; UI.filter = "all"; } return UI.openJuz; };
  const reset = () => { UI.view = "hifz"; UI.filter = "all"; UI.openJuz = null; };
  const currentJuzOf = m => m && m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : 1;
  const openJuzOf = m => UI.openJuz || currentJuzOf(m);
  /* before a memorisation change the shown juz is fixed where it is, so finishing a surah never moves the reader away */
  const pin = m => { if (UI.openJuz === null) UI.openJuz = currentJuzOf(m); return UI.openJuz; };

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
    const memTxt = s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs`);
    /* a known total gives the real share; without one the bar shows a sliver, because some ayahs are recorded */
    const fill = s.total ? Math.max(2, Math.round(s.mem / s.total * 100)) : 3;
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
      <div class="atlas-hero-next">${ctx.L(`الجاية: الآية ${ctx.nf(c.ayah)}`, `Next: ayah ${ctx.nf(c.ayah)}`)}</div>
      <div class="atlas-hero-actions">
        <button class="btn sm primary" data-act="surah-open" data-n="${c.surah}"${c.juz === null ? "" : ` data-juz="${c.juz}"`} aria-label="${ctx.L(`كمّل الحفظ في ${name}`, `Continue memorising ${name}`)}">${ctx.L("كمّل الحفظ", "Continue")}</button>
        <button class="btn sm" data-act="atlas-mushaf" data-n="${c.surah}" data-a="${c.ayah}" aria-label="${ctx.L("افتح السورة في المصحف", "Open the surah in the Musshaf")}">${ctx.L("فتح المصحف", "Open Musshaf")}</button>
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
      <div class="atlas-hero-actions"><button class="btn sm ${done ? "primary" : ""}" data-act="hifz-rev" data-k="${ctx.esc(ctx.revKey || "")}" aria-pressed="${done}">${done ? ctx.L("راجعته ✓", "Revised ✓") : ctx.L("راجعته", "Mark revised")}</button></div>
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
      top: `<span class="atlas-cell-no" aria-hidden="true">${ctx.nf(s.n)}</span><span class="atlas-cell-glyph" aria-hidden="true">${glyph(st)}</span><span class="atlas-cell-name">${ctx.esc(ctx.L(ctx.SURAH_AR[s.n - 1], ctx.SURAH_TR[s.n - 1]))}</span>${s.current ? `<span class="atlas-cell-cur" aria-hidden="true">•</span>` : ""}`,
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
        ${search(ctx)}${filters(m, ctx)}
        <div class="atlas-cells">${cells || emptyFilter(ctx)}</div>
      </section>`;
    }
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    let panelShown = false;
    /* one juz: its title and own numbers, its named surahs and the open surah's panel. Only the juz picked from the ledger
       has the previous and next buttons, the 44px way to walk the ajza without the small ledger rows */
    const block = (g, shown, steps) => {
      const jt = juzTexts(g, juzStatsFor(m, g), ctx);
      const step = (d, label) => { const to = g.j + d, off = to < 1 || to > 30;
        return `<button class="atlas-step" data-act="atlas-juz" data-j="${to}" data-d="${d}"${off ? " disabled" : ""} aria-label="${ctx.esc(off ? label : `${label}: ${ctx.L(`الجزء ${ctx.nf(to)}`, `juz ${ctx.nf(to)}`)}`)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d < 0 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}"/></svg></button>`; };
      const cells = shown.map(x => cell(x, ctx, revSet, g.j) + (ctx.openSurah === x.n && !panelShown ? (panelShown = true, detail(x, ctx, revSet)) : "")).join("");
      return `<div class="atlas-juz is-open"${steps ? ` id="atlas-juz-open"` : ""}>
        <div class="atlas-juz-head${jt.quiet ? " is-quiet" : ""}" data-j="${g.j}">
          ${steps ? step(-1, ctx.L("الجزء اللي قبله", "Previous juz")) : ""}
          <div class="atlas-juz-title"><h3 class="atlas-juz-name" tabindex="-1">${ctx.L(`الجزء ${ctx.nf(g.j)}`, `Juz ${ctx.nf(g.j)}`)}</h3><span class="atlas-juz-sum">${jt.sum}</span></div>
          ${steps ? step(1, ctx.L("الجزء اللي بعده", "Next juz")) : ""}
        </div>
        <div class="atlas-cells" id="atlas-juz-${g.j}">${cells}</div>
      </div>`;
    };
    const surahsOf = g => g.surahs.map(n => m.surahs[n - 1]).filter(Boolean);
    const rows = groups(m);
    let body;
    if (filtering) {
      /* while searching or filtering every juz is looked at, so a match is never folded away; nothing found says so */
      body = rows.map(g => { const shown = surahsOf(g).filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx)); return shown.length ? block(g, shown, false) : ""; }).join("") || emptyFilter(ctx);
    } else {
      const g = rows.find(x => x.j === openJuzOf(m)) || rows[0];
      body = g ? block(g, surahsOf(g), true) : emptyFilter(ctx);
    }
    return `<section class="atlas-map" aria-label="${ctx.L("خريطة المحفوظ", "Memorisation map")}">
      <div class="atlas-map-head"><span class="atlas-kicker">${ctx.L("المصحف كله، صفحة صفحة", "The whole Mushaf, page by page")}</span><span class="atlas-map-note">${ctx.L("كل علامة صفحة: الطويلة محفوظة كلها، والقصيرة بدأت فيها. اختار جزء تشوف سوره.", "Each mark is a page: a tall one is memorised whole, a short one begun. Pick a juz to see its surahs.")}</span></div>
      ${ledger(m, ctx)}
      ${search(ctx)}${filters(m, ctx)}
      <div class="atlas-groups">${body}</div>
    </section>`;
  }

  /* the search box: the same field, id and input handler the page always had, now beside the map it narrows */
  function search(ctx) {
    return `<div class="atlas-search"><input type="search" id="hifz-search" data-input="hifz-search" placeholder="${ctx.L("ابحث: الملك أو 67", "Search Al-Mulk, الملك or 67")}" value="${ctx.esc(String(ctx.query || ""))}" aria-label="${ctx.L("ابحث عن سورة", "Search surahs")}"></div>`;
  }

  /* one mark per page: full height for a page memorised to its last ayah, a part for a page begun, none for the rest */
  const pageView = pg => { const f = pg && pg.total ? pg.mem / pg.total : 0;
    return { cls: f >= 1 ? "pf-full" : f > 0 ? "pf-part" : "pf-none", h: f >= 1 ? 100 : f > 0 ? Math.max(25, Math.round(f * 100)) : 0 }; };
  function ledgerAria(m, g, ctx, here) {
    if (UI.view !== "read") return juzTexts(g, juzStatsFor(m, g), ctx).aria;
    const a = g.pages[0].p, b = g.pages[g.pages.length - 1].p;
    return ctx.L(`الجزء ${ctx.nf(g.j)}، الصفحات ${ctx.nf(a)} إلى ${ctx.nf(b)}${here ? "، وفيه موضع قراءتك" : ""}: افتحه في المصحف`,
      `Juz ${ctx.nf(g.j)}, pages ${ctx.nf(a)} to ${ctx.nf(b)}${here ? ", where your reading is" : ""}: open it in the Mushaf`);
  }
  /* the whole Mushaf, one row per juz. In the memorisation view a row opens that juz below; in the reading view it opens
     the Mushaf at the juz's first page and the reading page is marked */
  function ledger(m, ctx) {
    if (!m || !m.juz) return "";
    /* while searching or filtering no single juz is picked, so no row says it is */
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    const read = UI.view === "read", open = filtering ? null : openJuzOf(m), cur = currentJuzOf(m), page = read && ctx.reading ? ctx.reading.page : null;
    const rows = m.juz.filter(g => g.pages && g.pages.length).map(g => {
      const here = page !== null && g.pages.some(pg => pg.p === page);
      const marks = g.pages.map(pg => { const v = pageView(pg); return `<i class="atlas-led-p ${v.cls}${pg.p === page ? " is-here" : ""}" data-p="${pg.p}"><b style="height:${v.h}%"></b></i>`; }).join("");
      const act = read ? `data-act="atlas-page" data-p="${g.pages[0].p}"` : `data-act="atlas-juz" data-j="${g.j}" aria-pressed="${g.j === open}"`;
      return `<button class="atlas-led-row${!read && g.j === open ? " is-open" : ""}${!read && g.j === cur && m.continueAt && m.continueAt.juz ? " is-cur" : ""}${here ? " is-here" : ""}" ${act} aria-label="${ctx.esc(ledgerAria(m, g, ctx, here))}"><span class="atlas-led-j" aria-hidden="true">${ctx.nf(g.j)}</span><span class="atlas-led-pages" aria-hidden="true">${marks}</span></button>`;
    }).join("");
    return `<div class="atlas-ledger" role="group" aria-label="${ctx.L("المصحف كله، جزء جزء", "The whole Mushaf, juz by juz")}">${rows}</div>`;
  }

  /* the reading view: where the khatma stands, from the saved reading page, and the same ledger to open any juz */
  function reading(m, ctx) {
    const r = ctx.reading;
    const card = r ? `<section class="atlas-read" aria-label="${ctx.L("موضع القراءة", "Reading position")}">
      <span class="atlas-kicker">${ctx.L("موضع القراءة في الختمة", "Where your khatma stands")}</span>
      <span class="atlas-read-line">${ctx.L(`الصفحة ${ctx.nf(r.page)} من ${ctx.nf(604)}`, `Page ${ctx.nf(r.page)} of ${ctx.nf(604)}`)}</span>
      ${r.juz ? `<span class="atlas-read-sub">${ctx.L(`الجزء ${ctx.nf(r.juz)}`, `Juz ${ctx.nf(r.juz)}`)}</span>` : ""}
      <div class="atlas-hero-actions"><button class="btn sm primary" data-act="open-mushaf">${ctx.L("كمّل القراءة", "Continue reading")}</button></div>
    </section>` : "";
    const map = m && m.juz ? `<section class="atlas-map" aria-label="${ctx.L("المصحف كله", "The whole Mushaf")}">
      <div class="atlas-map-head"><span class="atlas-kicker">${ctx.L("المصحف كله، صفحة صفحة", "The whole Mushaf, page by page")}</span><span class="atlas-map-note">${ctx.L("علامة صفحتك ملوّنة. اختار جزء يفتح في المصحف.", "Your page is marked. Pick a juz to open it in the Mushaf.")}</span></div>
      ${ledger(m, ctx)}
    </section>` : "";
    return card + map;
  }

  /* the three views, as one row of toggle buttons: each shows a different part of the same Quran, never a copy of it */
  function views(ctx) {
    const opts = [["read", ctx.L("القراءة", "Reading")], ["hifz", ctx.L("الحفظ", "Memorisation")], ["rev", ctx.L("المراجعة", "Revision")]];
    return `<div class="atlas-views" role="group" aria-label="${ctx.L("عرض الأطلس", "Atlas view")}">${opts.map(([v, l]) =>
      `<button class="atlas-view" data-act="atlas-view" data-v="${v}" aria-pressed="${UI.view === v}">${l}</button>`).join("")}</div>`;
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

  /* What the map's DOM currently holds. A patch is only honest while this is identical: another view, a different open
     juz (the current juz moving, until a change pins it), the boundaries arriving, a different filter or match list, or a different
     expanded surah all change the shape, and then the caller does a full render instead. */
  function shapeOf(m, ctx) {
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    const shown = filtering && m && m.surahs ? m.surahs.filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx)).map(x => x.n) : null;
    return JSON.stringify({ state: m && m.dataState, view: UI.view, filter: UI.filter, shown, q: String(ctx.query || ""), open: openJuzOf(m),
      openSurah: ctx.openSurah, filtering });
  }

  /* Apply a live update in place. Returns false when the map's shape changed (another view, the open juz moving, the
     boundaries arriving, a different filter or match list, a different expanded surah), because then the honest answer
     is a full re-render, which the caller does instead. When it returns true the
     map's own nodes are untouched, so the fills transition, the page does not jump and the focused control keeps focus. */
  let PATCH_CALLS = 0;
  function patch(root, next, ctx) {
    if (!root || !next) return false;
    /* only the memorisation view changes when ayahs are logged; the others simply render again */
    if (UI.view !== "hifz" || root.dataset.view !== "hifz") return false;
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

    /* what the reader is looking at stays where it is on screen, even when the summary or the position card above it
       changes height (finishing a surah swaps the position card for a shorter one) */
    const anchor = root.querySelector('.atlas-cell[aria-expanded="true"]') || (focused && focused.closest(".atlas-cell")) || focused, anchorTop = anchor ? anchor.getBoundingClientRect().top : null;
    const put = (sel, html) => { const el = root.querySelector(sel); if (!el) return false; el.outerHTML = html.trim(); return true; };
    if (!put(".atlas-summary", summary(next, ctx))) return false;
    if (!put(".atlas-hero", hero(next, ctx))) return false;

    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const cells = [...root.querySelectorAll(".atlas-cell")];
    if (!cells.length) return false;
    const moved = new Set(cellUpdates(before, next, ctx, revSet).map(u => u.n));
    /* finishing a surah can add it, or another, to today's revision: those cells change their mark without moving */
    const prevRev = UI.lastRev || new Set();
    next.surahs.forEach(s => { if (prevRev.has(s.n) !== revSet.has(s.n)) moved.add(s.n); });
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
      h.classList.toggle("is-quiet", jt.quiet);
    });

    /* the ledger: the same writers as the full render, on the existing marks, so a page fills in place */
    if (next.juz) {
      const pages = new Map();
      next.juz.forEach(g => (g.pages || []).forEach(pg => pages.set(pg.p, pg)));
      root.querySelectorAll(".atlas-led-p").forEach(e => { const v = pageView(pages.get(+e.dataset.p)); e.classList.remove("pf-none", "pf-part", "pf-full"); e.classList.add(v.cls);
        const b = e.firstElementChild; if (b) b.style.height = v.h + "%"; });
      const cur = next.continueAt && next.continueAt.juz ? next.continueAt.juz : null;
      root.querySelectorAll(".atlas-led-row[data-j]").forEach(r => { const g = next.juz.find(x => x.j === +r.dataset.j); if (!g) return;
        r.setAttribute("aria-label", ledgerAria(next, g, ctx, false)); r.classList.toggle("is-cur", g.j === cur); });
    }

    /* the open surah's own panel shows the same numbers, from the same function the full render uses, so a patched panel
       cannot disagree with the cell above it */
    if (ctx.openSurah) {
      const s = next.surahs[ctx.openSurah - 1];
      root.querySelectorAll(`.atlas-detail[data-n="${ctx.openSurah}"]`).forEach(panel => { if (s) panel.outerHTML = detail(s, ctx, revSet); });
    }

    if (anchor && anchor.isConnected && typeof window !== "undefined") { const dy = anchor.getBoundingClientRect().top - anchorTop; if (Math.abs(dy) >= 0.5) window.scrollBy({ top: dy, behavior: "instant" }); }
    UI.lastModel = next; UI.lastRev = revSet;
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

  /* everything the Quran screen shows above the existing cards */
  function render(m, ctx) {
    const c = Object.assign({ openSurah: null }, ctx || {});
    UI.lastModel = m; UI.lastRev = c.today ? revisionSet(c.today) : new Set();
    UI.signature = shapeOf(m, c);
    const body = UI.view === "read" ? reading(m, c) : UI.view === "rev" ? revision(m, c) : summary(m, c) + hero(m, c) + atlas(m, c);
    return `<div class="atlas" data-state="${(m && m.dataState) || "none"}" data-view="${UI.view}">${views(c)}${body}</div>`;
  }

  return { render, summary, hero, revision, atlas, reading, ledger, groups, matches, revisionSet, cellUpdates, patch, shapeOf, setView, setFilter, showJuz, pin, reset, UI, VIEWS, FILTERS };
});
