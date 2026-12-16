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
  const UI = { filter: "all", reading: false, schedule: false, chooser: false, openJuz: null, openRest: false, logUndo: null, bulkUndo: null, lastModel: null, signature: null };
  const toggleSection = section => { if (section === "reading" || section === "schedule") UI[section] = !UI[section]; };
  /* which journey cards are open: a small display pref under its own hayati-* key, never inside hayati-v1 */
  const FOLD_KEY = "hayati-atlas-fold";
  UI.fold = { revision: true, hifz: true, mem: false };
  try { Object.assign(UI.fold, JSON.parse(localStorage.getItem(FOLD_KEY) || "{}")); } catch (e) {}
  const toggleFold = k => {
    if (!(k in UI.fold)) return false;
    UI.fold[k] = !UI.fold[k];
    UI.justOpened = UI.fold[k] ? k : null;
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(UI.fold)); } catch (e) {}
    return UI.fold[k];
  };
  /* one card head: the title and a one-line summary stay visible while the card is closed */
  const ICON = {
    revision: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    hifz: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    mem: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'
  };
  const foldHead = (k, titleId, title, line) => `<h2 class="atlas-fold-h" id="${titleId}"><button type="button" class="atlas-fold-head" data-act="atlas-fold" data-v="${k}" aria-expanded="${UI.fold[k]}" aria-controls="atlas-${k}-body">
      <span class="atlas-fold-ic is-${k}" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg></span>
      <span class="atlas-fold-t"><span class="atlas-fold-title">${title}</span>${line ? `<span class="atlas-fold-line">${line}</span>` : ""}</span>
      <span class="atlas-fold-chev" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>
    </button></h2>`;
  /* only the card just opened gets the opening motion, so a later redraw doesn't replay it */
  const foldBody = (k, html) => {
    const opening = UI.justOpened === k; if (opening) UI.justOpened = null;
    return `<div class="atlas-fold-body${opening ? " is-opening" : ""}" id="atlas-${k}-body"${UI.fold[k] ? "" : " hidden"}>${html}</div>`;
  };

  /* a different encouraging line each time a surah is marked revised; the turn is a small hayati-* pref like hayati-motive */
  const CHEERS = [
    ["تمام! السورة دي ثبتت معاك أكتر النهارده.", "Well done! That surah sits firmer with you today."],
    ["مراجعة حلوة. كل مرة بترجع لها بتبقى أسهل.", "Nice revision. Every return makes it easier."],
    ["برافو عليك، المحفوظ اللي بيتراجع ما بيضيعش.", "Well done. What gets revised doesn't fade."],
    ["خطوة ثابتة. كمّل على نفس النَفَس.", "A steady step. Keep the same pace."],
    ["ما شاء الله، سورة كمان في الأمان.", "Another surah kept safe."],
    ["شغل جميل. الاستمرار ده هو السر.", "Lovely work. Keeping at it is the secret."],
    ["راجعتها؟ يبقى النهارده يوم مكسب.", "Revised it? Today counts as a win."],
    ["كده محفوظك بيقوى يوم بعد يوم.", "This is how your memorisation grows stronger day by day."],
    ["الله يبارك فيك، كمّل.", "May Allah bless you. Keep going."],
    ["كل مراجعة بتقرّبك من الإتقان.", "Every revision brings you closer to mastery."],
    ["ثبّتها النهارده، وهتلاقيها معاك بكرة.", "Fix it today and it will be with you tomorrow."],
    ["حلو أوي! إنت ماشي صح.", "Great! You're on the right track."]
  ];
  function cheer(L) {
    let n = 0;
    try { n = (+localStorage.getItem("hayati-rev-cheer") || 0) % CHEERS.length; localStorage.setItem("hayati-rev-cheer", (n + 1) % CHEERS.length); } catch (e) { n = Math.floor(Math.random() * CHEERS.length); }
    return L(CHEERS[n][0], CHEERS[n][1]);
  }
  const setChooser = on => { UI.chooser = on === undefined ? !UI.chooser : !!on; return UI.chooser; };
  const visibleJuz = (j, mem, current) => j <= 4 || j === current || mem > 0;

  const FILTERS = ["all", "memorised", "progress", "revision"];
  const setFilter = f => { if (FILTERS.includes(f)) UI.filter = f; return UI.filter; };
  /* toggling works from the default state too: the first tap builds the set the default implies, then flips that one */
  function toggleJuz(j, currentJuz) {
    if (!UI.openJuz) UI.openJuz = new Set([currentJuz || 1]);
    if (UI.openJuz.has(j)) UI.openJuz.delete(j); else UI.openJuz.add(j);
    return [...UI.openJuz];
  }
  const toggleRest = () => { UI.openRest = !UI.openRest; return UI.openRest; };
  /* A jump from filtered results reveals the chosen juz. In the full map a repeated choice can collapse it. */
  function selectJuz(j, currentJuz, hasQuery = false) {
    const current = currentJuz || 1;
    const filtering = hasQuery || UI.filter !== "all";
    UI.filter = "all";
    const open = UI.openJuz ? new Set(UI.openJuz) : new Set([current]);
    if (!filtering && open.has(j)) { open.delete(j); if (!open.size) open.add(current); }
    else { open.clear(); open.add(j); }
    UI.openJuz = open;
    /* a juz with nothing recorded lives inside the folded row, so picking it has to open that row too, or the choice
       would land on a group that is not on the page */
    const m = UI.lastModel;
    if (m && Array.isArray(m.juz)) {
      const row = m.juz.find(x => x.j === j);
      const live = !!row && visibleJuz(j, row.mem, current);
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
        <div class="atlas-hero-actions"><button class="btn sm primary" data-act="atlas-view" data-v="hifz">${ctx.L("ابدأ من الخريطة", "Start from the map")}</button><button class="btn sm" data-act="open-mushaf">${ctx.L("فتح المصحف", "Open Mushaf")}</button></div>
      </section>`;
    }
    /* every surah the user started is finished: there is no next ayah to offer, so the card offers the next choice */
    if (c.kind === "complete" || !m.surahs[c.surah - 1]) {
      const done = m.totals || {};
      /* all 114 surahs whole: there is no next surah to pick, only revision */
      if (done.completeSurahs === 114) return `<section class="atlas-hero is-done" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L(`السور الـ114 كلها متسجلة محفوظة: ${ctx.nf(done.ayahs || 0)} آية. اللي باقي هو المراجعة.`, `All 114 surahs are recorded as memorised: ${ctx.nf(done.ayahs || 0)} ayahs. What remains is revision.`)}</p>
        <div class="atlas-hero-actions"><button class="btn sm primary" data-act="atlas-view" data-v="revision">${ctx.L("افتح المراجعة", "Open revision")}</button><button class="btn sm" data-act="open-mushaf">${ctx.L("فتح المصحف", "Open Mushaf")}</button></div>
      </section>`;
      return `<section class="atlas-hero is-done" aria-label="${ctx.L("موضع الحفظ", "Memorisation position")}">
        <div class="atlas-hero-head"><span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}</span></div>
        <p class="atlas-hero-line">${ctx.L(`خلصت كل السور اللي بدأتها: ${ctx.nf(done.completeSurahs || 0)} سورة كاملة، ${ctx.nf(done.ayahs || 0)} آية. اختار سورة جديدة من الخريطة.`, `Every surah you started is finished: ${ctx.nf(done.completeSurahs || 0)} complete surahs, ${ctx.nf(done.ayahs || 0)} ayahs. Pick the next one from the map.`)}</p>
        <div class="atlas-hero-actions"><button class="btn sm primary" data-act="atlas-view" data-v="hifz">${ctx.L("افتح الخريطة", "Open the map")}</button><button class="btn sm" data-act="open-mushaf">${ctx.L("فتح المصحف", "Open Mushaf")}</button></div>
      </section>`;
    }
    const s = m.surahs[c.surah - 1];
    const name = ctx.L(ctx.SURAH_AR[c.surah - 1], ctx.SURAH_TR[c.surah - 1]);
    const memTxt = s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)} آية`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)} ayahs`);
    const next = ctx.nextAyah?.(c.surah) ?? c.ayah;
    const juz = s.segments.find(segment => next >= segment.from && next <= segment.to)?.juz ?? c.juz;
    return `<section class="atlas-hero" aria-label="${ctx.L("موضع الحفظ الحالي", "Current memorisation position")}">
      <div class="atlas-hero-top">
        <div class="atlas-hero-id">
          <span class="atlas-kicker">${ctx.L("موضع الحفظ الحالي", "Current memorisation")}${juz === null ? "" : `<span class="atlas-hero-juz"> · ${ctx.L(`الجزء ${ctx.nf(juz)}`, `Juz ${ctx.nf(juz)}`)}</span>`}</span>
          <h2 class="atlas-hero-name">${ctx.esc(name)}</h2>
          <p class="atlas-hero-count">${memTxt}</p>
        </div>
        ${s.total ? `<span class="atlas-hero-ring" aria-hidden="true"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="34"/><circle class="atlas-ring-on" cx="42" cy="42" r="34" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:${100 - fillOf(s.mem, s.total)}"/></svg><b>${ctx.nf(Math.round(s.mem / s.total * 100))}٪</b></span>` : ""}
      </div>
      <div class="atlas-hero-bar" aria-hidden="true"><i style="width:${fillOf(s.mem, s.total)}%"></i></div>
      <p class="atlas-hero-next">${ctx.L(`التالي: الآية ${ctx.nf(next)}`, `Next: ayah ${ctx.nf(next)}`)}</p>
      <div class="atlas-hero-actions">
        <button class="btn sm primary" data-act="surah-open" data-n="${c.surah}"${juz ? ` data-j="${juz}"` : ""} aria-label="${ctx.esc(ctx.L(`كمّل الحفظ في ${name} من الآية ${ctx.nf(next)}`, `Continue memorising ${name} from ayah ${ctx.nf(next)}`))}">${ctx.L("كمّل الحفظ", "Continue memorising")}</button>
        <button class="btn sm" data-act="atlas-mushaf" data-n="${c.surah}" data-a="${next}" aria-label="${ctx.L("افتح السورة في المصحف", "Open the surah in the Musshaf")}">${ctx.L("فتح المصحف", "Open Musshaf")}</button>
      </div>
    </section>`;
  }

  function journeyHeader(ctx) {
    return `<header class="atlas-journey-head">
      <div class="atlas-journey-title">
        <h1>${ctx.L("رحلتي مع القرآن", "My Quran journey")}</h1>
        <nav class="atlas-journey-links" aria-label="${ctx.L("انتقل إلى قسم في رحلة القرآن", "Jump to a Quran journey section")}">
          <button type="button" data-act="atlas-view" data-v="revision" aria-controls="atlas-revision">${ctx.L("المراجعة", "Review")}</button>
          <button type="button" data-act="atlas-view" data-v="hifz" aria-controls="atlas-hifz">${ctx.L("الحفظ", "Map")}</button>
          <button type="button" data-act="atlas-view" data-v="mem" aria-controls="atlas-mem">${ctx.L("المحفوظ", "Progress")}</button>
          <button type="button" data-act="atlas-view" data-v="reading" aria-controls="atlas-reading">${ctx.L("القراءة", "Read")}</button>
        </nav>
      </div>
    </header>`;
  }

  function revision(m, ctx) {
    const units = ctx.today?.units || [], doneSet = new Set(ctx.revisionDone || []);
    const total = units.length, x = units.filter(u => doneSet.has(u.n)).length, done = total > 0 && x === total;
    const firstAyah = u => u.parts?.[0]?.[0] || 1;
    const dueOf = u => {
      if (u.full) return ctx.L("السورة كاملة", "Whole surah");
      const parts = u.parts?.length ? u.parts : [[1, u.m]];
      const ranges = parts.map(([a, b]) => a === b ? ctx.nf(a) : `${ctx.nf(a)}–${ctx.nf(b)}`);
      return ctx.L(`الآيات ${ranges.join("، ")}`, `Ayahs ${ranges.join(", ")}`);
    };
    const list = assigned => `<ul class="atlas-due-list" aria-label="${ctx.L("سور مراجعة اليوم", "Surahs due today")}">
      ${assigned.map(u => {
        const name = ctx.L(ctx.SURAH_AR[u.n - 1], ctx.SURAH_TR[u.n - 1]), a = firstAyah(u), on = doneSet.has(u.n);
        return `<li class="atlas-due-item"><button class="atlas-due${on ? " is-done" : ""}" data-act="atlas-mushaf" data-review="true" data-n="${u.n}" data-a="${a}"
          aria-label="${ctx.esc(ctx.L(`افتح ${name} في المصحف عند الآية ${a}`, `Open ${name} in the Mushaf at ayah ${a}`))}">
          <span class="atlas-due-name">${ctx.esc(name)}</span>
          <span class="atlas-due-what">${ctx.esc(dueOf(u))}</span>
          <span class="atlas-due-state sr">${on ? ctx.L("تمت المراجعة", "revised") : ctx.L("مجدولة", "scheduled")}</span>
        </button><button type="button" class="atlas-due-tick${on ? " is-done" : ""}${on && UI.pop === u.n ? " is-pop" : ""}" data-act="hifz-rev-unit" data-k="${ctx.esc(ctx.revisionDate || "")}" data-n="${u.n}" aria-pressed="${on}"
          aria-label="${ctx.esc(ctx.L(`راجعت ${name}`, `Revised ${name}`))}"><span aria-hidden="true">✓</span></button></li>`;
      }).join("")}
    </ul>`;
    const first = units[0], few = total <= 6, rest = few ? [] : units.slice(3);
    const body = first ? `${list(few ? units : units.slice(0, 3))}
      ${rest.length ? `<details class="atlas-more-due"><summary>${ctx.L(`عرض ${ctx.nf(rest.length)} أخرى`, `Show ${ctx.nf(rest.length)} more`)}</summary>${list(rest)}</details>` : ""}
      <div class="atlas-rev-actions">
        <button class="btn sm atlas-start-rev" data-act="atlas-mushaf" data-review="true" data-n="${first.n}" data-a="${firstAyah(first)}">${ctx.L("ابدأ المراجعة", "Start revision")}</button>
        <button class="btn sm atlas-mark-revision" data-act="hifz-rev" data-k="${ctx.esc(ctx.revisionDate || "")}" aria-describedby="atlas-revision-flag">${done ? ctx.L("إلغاء التسجيل", "Undo mark") : ctx.L("علّم الكل", "Mark all")}</button>
        <button class="btn sm ghost" data-act="atlas-view" data-v="schedule">${ctx.L("الجدول", "Schedule")}</button>
      </div>`
      : `<p class="atlas-rev-empty">${ctx.L("مفيش حاجة مسجلة، فمفيش جدول مراجعة لسه.", "Nothing is recorded yet, so there is no revision schedule.")}</p>
         <button class="btn sm" data-act="atlas-view" data-v="hifz">${ctx.L("افتح خريطة المحفوظ", "Open the map")}</button>`;
    const progress = first ? `<div class="atlas-rev-progress">
        <span id="atlas-revision-flag" class="atlas-rev-flag${done ? " is-done" : ""}">${done ? ctx.L("✓ مراجعة اليوم مكتملة", "✓ today's revision complete") : ctx.L(`راجعت ${ctx.nf(x)} من ${ctx.nf(total)}`, `Revised ${ctx.nf(x)} of ${ctx.nf(total)}`)}</span>
        <span class="atlas-rev-bar" aria-hidden="true"><i style="width:${Math.round(x / total * 100)}%"></i></span>
        ${ctx.revisionPagesToday > 0 ? `<span class="atlas-rev-pages">${ctx.L(`راجعت ${ctx.nf(ctx.revisionPagesToday)} صفحة اليوم`, `${ctx.nf(ctx.revisionPagesToday)} revision pages today`)}</span>` : ""}
      </div>` : "";
    UI.pop = null;
    return `<section class="atlas-rev-mini atlas-fold" id="atlas-revision" tabindex="-1" aria-labelledby="atlas-revision-title">
      ${foldHead("revision", "atlas-revision-title", ctx.L("مراجعة اليوم", "Today's revision"), first ? ctx.L(`عدد السور المحددة للمراجعة اليوم: ${ctx.nf(total)}`, `${ctx.nf(total)} surahs due today`) : "")}
      ${progress}
      ${foldBody("revision", body)}
    </section>`;
  }

  function disclosure(section, label, body) {
    const id = `atlas-${section}`, expanded = UI[section];
    return `<section class="atlas-disclosure" id="${id}">
      <button class="atlas-disclosure-head" data-act="atlas-disclosure" data-v="${section}" aria-expanded="${expanded}" aria-controls="${id}-body"><span>${label}</span><span aria-hidden="true">${expanded ? "−" : "+"}</span></button>
      <div id="${id}-body"${expanded ? "" : " hidden"}>${expanded ? body : ""}</div>
    </section>`;
  }

  const readingSection = ctx => disclosure("reading", ctx.L("القراءة وعلامة المصحف", "Reading and bookmark"), readingView(ctx));
  const scheduleSection = ctx => disclosure("schedule", ctx.L("جدول مراجعة الحفظ", "Hifz revision schedule"),
    `<p class="atlas-rev-note">${ctx.L("التسجيل يومي: علامة واحدة لليوم كله، مش لكل سورة.", "Completion is daily: one mark for the whole day, not per surah.")}</p>${ctx.scheduleCard || ""}`);

  /* The overview is a read-only ribbon. The map owns the navigation controls. */
  function overview(m, ctx) {
    if (!m || !m.juz) return "";
    const currentJuz = m.continueAt?.juz ?? 1;
    const ribbon = m.juz.map(j => {
      const share = j.total ? Math.max(0, Math.min(1, j.mem / j.total)) : 0;
      return `<span class="atlas-ribbon-cell${j.j === currentJuz ? " is-current" : ""}"><i style="--value:${share.toFixed(3)}"></i></span>`;
    }).join("");
    return `<section class="atlas-overview" aria-label="${ctx.L("الأجزاء الثلاثون", "The thirty ajza")}">
      <span class="atlas-kicker">${ctx.L("الأجزاء الثلاثون", "The thirty ajza")}</span>
      <p class="atlas-overview-note">${ctx.L("لمحة عن المحفوظ", "Your recorded memorisation at a glance")}</p>
      <div class="atlas-ribbon" aria-hidden="true">${ribbon}</div>
      <div class="atlas-ribbon-label" aria-hidden="true"><span>1</span><span>10</span><span>20</span><span>30</span></div>
    </section>`;
  }

  function juzPicker(m, ctx) {
    if (!UI.chooser) return `<div id="atlas-juz-picker" hidden></div>`;
    const currentJuz = m.continueAt?.juz ?? 1;
    const picks = m.juz.map(j => {
      const label = ctx.L(`الجزء ${ctx.nf(j.j)}: ${ctx.nf(j.mem)} من ${ctx.nf(j.total)} آية`, `Juz ${ctx.nf(j.j)}: ${ctx.nf(j.mem)} of ${ctx.nf(j.total)} ayahs`);
      const fill = j.total ? Math.round(j.mem / j.total * 100) : 0;
      return `<button class="atlas-juz-pick" data-act="atlas-juz-go" data-j="${j.j}"${j.j === currentJuz ? ' aria-current="location"' : ""} aria-label="${ctx.esc(label)}">
        <span class="num">${ctx.nf(j.j)}</span><span class="atlas-juz-pick-bar" aria-hidden="true"><i style="width:${fill}%"></i></span>
      </button>`;
    }).join("");
    return `<div class="atlas-juz-grid" id="atlas-juz-picker" role="group" aria-labelledby="atlas-juz-trigger">${picks}</div>`;
  }

  function mapTools(ctx) {
    return `<div class="atlas-map-tools">
      <input type="search" id="hifz-search" data-input="hifz-search" value="${ctx.esc(ctx.query || "")}" placeholder="${ctx.L("بحث السور", "Search surahs")}" aria-label="${ctx.L("بحث السور بالاسم أو الرقم", "Search surahs by name or number")}">
    </div>`;
  }

  /* the reading view: the bookmark the app already keeps, untouched by memorisation */
  function readingView(ctx) {
    const page = ctx.readingPage, juz = ctx.juzOf ? ctx.juzOf(page) : null;
    return `<section class="atlas-view-card" aria-label="${ctx.L("القراءة", "Reading")}">
      <h3 class="atlas-read-title">${ctx.L("علامة المصحف", "Reading bookmark")}</h3>
      <p class="atlas-read-line">${ctx.L(`صفحة ${ctx.nf(page)} من 604`, `Page ${ctx.nf(page)} of 604`)}${juz === null ? "" : ctx.L(` · الجزء ${ctx.nf(juz)}`, ` · Juz ${ctx.nf(juz)}`)}</p>
      <div class="atlas-read-actions">
        <button class="btn sm" data-act="atlas-read" data-d="-1" aria-label="${ctx.L("الصفحة السابقة", "Previous page")}">−</button>
        <button class="btn sm" data-act="atlas-read" data-d="1" aria-label="${ctx.L("الصفحة التالية", "Next page")}">+</button>
        <button class="btn sm primary" data-act="open-mushaf">${ctx.L("افتح المصحف", "Open the Musshaf")}</button>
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
      meta: count + (revSet.has(s.n) ? ` <span class="atlas-cell-rev">${ctx.L("مراجعة", "rev")}</span>` : "")
        + ` <span class="atlas-cell-status">${ctx.L(STATE_WORD[st][2], STATE_WORD[st][1])}</span>` };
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
    const next = ctx.nextAyah?.(s.n) ?? s.nextAyah;
    const undo = ctx.logUndo?.n === s.n ? ctx.logUndo.a : null;
    const segs = s.segments && s.segments.length
      ? `<div class="atlas-d-segs">${s.segments.map(g => `<span class="atlas-d-seg">${ctx.L(`الجزء ${ctx.nf(g.juz)}`, `Juz ${ctx.nf(g.juz)}`)} · ${ctx.nf(g.mem)}/${ctx.nf(g.total)}</span>`).join("")}</div>`
      : `<div class="atlas-d-segs"><span class="atlas-d-seg is-off">${ctx.L("حدود الأجزاء غير متاحة", "juz boundaries unavailable")}</span></div>`;
    const remain = s.total === null ? null : s.total - s.mem;
    return `<div class="atlas-detail" data-n="${s.n}" role="region" tabindex="-1" aria-label="${ctx.esc(ctx.L(`تفاصيل ${name}`, `${name} details`))}">
      <div class="atlas-detail-head"><h3>${ctx.esc(name)}</h3><button class="btn sm ghost" data-act="surah-open" data-n="${s.n}" aria-label="${ctx.L("إغلاق تفاصيل السورة", "Close surah details")}">×</button></div>
      <div class="atlas-hero-bar" aria-hidden="true"><i style="width:${fillOf(s.mem, s.total)}%"></i></div>
      <div class="atlas-d-row atlas-d-memorised"><span>${ctx.L("محفوظ", "Memorised")}</span><b>${s.total === null ? ctx.L(`${ctx.nf(s.mem)} آية`, `${ctx.nf(s.mem)} ayahs`) : ctx.L(`${ctx.nf(s.mem)} من ${ctx.nf(s.total)}`, `${ctx.nf(s.mem)} of ${ctx.nf(s.total)}`)}</b></div>
      ${next ? `<div class="atlas-d-row atlas-d-next"><span>${ctx.L("الآية التالية للحفظ", "Next ayah to memorise")}</span><b>${ctx.nf(next)}</b></div>` : ""}
      <div class="atlas-d-actions atlas-d-quick">
        ${next ? `<button class="btn sm primary atlas-log-next" data-act="atlas-log-next" data-n="${s.n}" data-a="${next}">${ctx.L(`سجّل حفظ الآية ${ctx.nf(next)}`, `Mark ayah ${ctx.nf(next)} memorised`)}</button>` : ""}
        <button class="btn sm atlas-open-mushaf" data-act="atlas-mushaf" data-n="${s.n}" data-a="${next || 1}">${ctx.L("افتح في المصحف", "Open in the Mushaf")}</button>
      </div>
      ${undo ? `<button class="btn sm ghost atlas-log-undo" data-act="atlas-undo-log" data-n="${s.n}" data-a="${undo}">${ctx.L(`تراجع عن تسجيل الآية ${ctx.nf(undo)}`, `Undo ayah ${ctx.nf(undo)}`)}</button>` : ""}
      <div class="atlas-d-row"><span>${ctx.L("الباقي", "Remaining")}</span><b>${remain === null ? num(null, ctx) : ctx.L(`${ctx.nf(remain)} آية`, `${ctx.nf(remain)} ayahs`)}</b></div>
      <div class="atlas-d-row"><span>${ctx.L("الحالة", "Status")}</span><b>${ctx.L((STATE_WORD[s.state] || STATE_WORD.none)[2], (STATE_WORD[s.state] || STATE_WORD.none)[1])}</b></div>
      ${segs}
      <div class="atlas-d-row"><span>${ctx.L("مراجعة اليوم", "Today's revision")}</span><b>${revSet.has(s.n) ? ctx.L("مجدولة", "scheduled") : ctx.L("مش مجدولة", "not scheduled")}</b></div>
      <div class="atlas-d-actions atlas-d-adjust" role="group" aria-label="${ctx.L("تعديل الحفظ", "Adjust memorisation")}">${ctx.details(s.n)}</div>
    </div>`;
  }

  function atlas(m, ctx) {
    if (!m || !m.juz) {
      /* no boundaries: still list every surah with its memorisation, because those counts do not need them */
      const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
      const cells = m && m.surahs ? m.surahs.filter(s => matches(UI.filter, s, revSet) && hitsQuery(s, ctx)).map(s => cell(s, ctx, revSet) + (ctx.openSurah === s.n ? detail(s, ctx, revSet) : "")).join("") : "";
      return `<section class="atlas-map atlas-fold" id="atlas-hifz" tabindex="-1" aria-labelledby="atlas-map-title">
        ${mapHead(m, ctx)}
        ${foldBody("hifz", `<div class="atlas-map-head"><p class="atlas-map-note">${ctx.L("حدود الأجزاء غير متاحة، فالسور معروضة في قائمة واحدة", "juz boundaries unavailable, so the surahs are shown as one list")}</p>${mapTools(ctx)}</div>
        ${filters(m, ctx)}
        <div class="atlas-cells">${cells || emptyFilter(ctx)}</div>`)}
      </section>`;
    }
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const currentJuz = m.continueAt && m.continueAt.juz !== null && m.continueAt.juz !== undefined ? m.continueAt.juz : 1;
    /* every number a juz row shows is about that juz's own segment of a surah, never about the surah as a whole:
       al-Baqarah at 50 of 286 is entirely inside juz 1, so juz 2 and 3 hold none of it yet */
    const juzStats = g => juzStatsFor(m, g);
    const rows = groups(m).map(g => ({ g, st: juzStats(g) }));
    /* The first four ajza stay visible. Distant ajza with no progress share one collapsed row. */
    const live = rows.filter(r => visibleJuz(r.g.j, r.st.mem, currentJuz));
    const rest = rows.filter(r => !visibleJuz(r.g.j, r.st.mem, currentJuz));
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
      const complete = st.total > 0 && st.mem === st.total;
      const unitAction = `<div class="atlas-juz-actions"><button class="btn sm${complete ? " ghost" : ""}" data-act="atlas-juz-full" data-j="${g.j}" data-mode="${complete ? "remove" : "add"}">${complete ? ctx.L("إلغاء تسجيل الجزء كاملًا", "Remove this juz from memorisation") : ctx.L("سجّل الجزء كاملًا", "Mark whole juz memorised")}</button></div>`;
      const body = open ? `${!filtering ? unitAction : ""}<div class="atlas-cells" id="atlas-juz-${g.j}">${shown.map(x => cell(x, ctx, revSet, g.j) + (ctx.openSurah === x.n && !panelShown ? (panelShown = true, detail(x, ctx, revSet)) : "")).join("")}</div>` : `<div class="atlas-cells" id="atlas-juz-${g.j}" hidden></div>`;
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
    return `<section class="atlas-map atlas-fold" id="atlas-hifz" tabindex="-1" aria-labelledby="atlas-map-title">
      ${mapHead(m, ctx)}
      ${foldBody("hifz", `<div class="atlas-map-head">${mapTools(ctx)}</div>
      <div class="atlas-map-filter-row">
        ${filters(m, ctx)}
        <button class="btn sm atlas-juz-trigger" id="atlas-juz-trigger" data-act="atlas-chooser" aria-expanded="${UI.chooser}" aria-controls="atlas-juz-picker">${ctx.L("اختر جزءًا", "Choose juz")}</button>
      </div>
      ${juzPicker(m, ctx)}
      ${ctx.bulkUndo ? `<div class="atlas-map-undo"><button class="btn sm ghost" data-act="atlas-undo-bulk">${ctx.L(`تراجع عن تسجيل ${ctx.bulkUndo.kind === "juz" ? "الجزء" : "السورة"} ${ctx.nf(ctx.bulkUndo.n)}`, `Undo ${ctx.bulkUndo.kind === "juz" ? "juz" : "surah"} ${ctx.nf(ctx.bulkUndo.n)}`)}</button></div>` : ""}
      ${ctx.logUndo && (ctx.openSurah !== ctx.logUndo.n || !matches(UI.filter, m.surahs[ctx.logUndo.n - 1], revSet) || !hitsQuery(m.surahs[ctx.logUndo.n - 1], ctx)) ? `<div class="atlas-map-undo"><button class="btn sm ghost atlas-log-undo" data-act="atlas-undo-log" data-n="${ctx.logUndo.n}" data-a="${ctx.logUndo.a}">${ctx.L(`تراجع عن تسجيل الآية ${ctx.nf(ctx.logUndo.a)}`, `Undo ayah ${ctx.nf(ctx.logUndo.a)}`)}</button></div>` : ""}
      <div class="atlas-groups">${groupsHtml || emptyFilter(ctx)}</div>`)}
    </section>`;
  }

  function mapHead(m, ctx) {
    const revSet = ctx.today ? revisionSet(ctx.today) : new Set();
    const busy = m && m.surahs ? m.surahs.filter(s => matches("progress", s, revSet)).length : 0;
    return foldHead("hifz", "atlas-map-title", ctx.L("الحفظ", "Memorisation"),
      ctx.L("خريطة السور والأجزاء", "Surahs and ajza") + (busy ? ctx.L(` · ${ctx.nf(busy)} قيد الحفظ`, ` · ${ctx.nf(busy)} in progress`) : ""));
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
    const live = rows.filter(r => visibleJuz(r.g.j, r.st.mem, currentJuz)).map(r => r.g.j);
    const rest = rows.filter(r => !visibleJuz(r.g.j, r.st.mem, currentJuz)).map(r => r.g.j);
    const filtering = UI.filter !== "all" || !!String(ctx.query || "").trim();
    const shown = filtering && m && m.surahs ? m.surahs.filter(x => matches(UI.filter, x, revSet) && hitsQuery(x, ctx)).map(x => x.n) : null;
    return JSON.stringify({ state: m && m.dataState, chooser: UI.chooser, filter: UI.filter, shown, q: String(ctx.query || ""), openJuz: UI.openJuz ? [...UI.openJuz] : null,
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
    root.classList.remove("is-enter");
    if (typeof window !== "undefined") window.__atlasPatchCalls = PATCH_CALLS;

    const focused = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
    const focusAct = focused ? (focused.dataset.act || "") : null;
    const idOf = e => [e.dataset.n, e.dataset.j, e.dataset.f, e.dataset.d, e.dataset.v, e.dataset.c, e.dataset.id].map(x => x == null ? "" : x).join("|");
    const nearOf = e => [e.dataset.n, e.dataset.j, e.dataset.f].map(x => x == null ? "" : x).join("|");
    const focusKey = focused ? idOf(focused) : null, focusNear = focused ? nearOf(focused) : null;

    const put = (sel, html) => { const el = root.querySelector(sel); if (!el) return false; el.outerHTML = html.trim(); return true; };
    if (!put(".atlas-summary", summary(next, ctx))) return false;
    if (!put("#atlas-mem-title", memHead(next, ctx))) return false;
    if (root.querySelector("#atlas-map-title") && !put("#atlas-map-title", mapHead(next, ctx))) return false;
    if (!put(".atlas-hero", hero(next, ctx))) return false;
    const moreDueOpen = root.querySelector(".atlas-more-due")?.open;
    if (!put(".atlas-rev-mini", revision(next, ctx))) return false;
    const moreDue = root.querySelector(".atlas-more-due");
    if (moreDue && moreDueOpen) moreDue.open = true;
    if (UI.reading) put("#atlas-reading", readingSection(ctx));
    if (UI.schedule) put("#atlas-schedule", scheduleSection(ctx));
    /* the 30-juz ribbon is a picture of the same numbers, so it moves with them */
    if (root.querySelector(".atlas-overview") && !put(".atlas-overview", overview(next, ctx))) return false;
    if (next.juz && UI.chooser && !put("#atlas-juz-picker", juzPicker(next, ctx))) return false;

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

  function memHead(m, ctx) {
    const t = m && m.totals ? m.totals : {};
    const line = ctx.L(`${ctx.nf(t.ayahs || 0)} آية محفوظة`, `${ctx.nf(t.ayahs || 0)} ayahs memorised`)
      + (t.completeSurahs === null || t.completeSurahs === undefined ? "" : ctx.L(` · ${ctx.nf(t.completeSurahs)} سورة كاملة`, ` · ${ctx.nf(t.completeSurahs)} surahs complete`));
    return foldHead("mem", "atlas-mem-title", ctx.L("المحفوظ", "Memorised"), line);
  }
  const memorised = (m, ctx) => `<section class="atlas-mem atlas-fold" id="atlas-mem" tabindex="-1" aria-labelledby="atlas-mem-title">
      ${memHead(m, ctx)}
      ${foldBody("mem", summary(m, ctx) + overview(m, ctx))}
    </section>`;

  function render(m, ctx) {
    const c = Object.assign({ openSurah: null }, ctx || {});
    UI.lastModel = m;
    UI.signature = shapeOf(m, c);
    /* the cards rise once per visit to the page; a redraw within the same visit stays still */
    const enter = c.visit != null && c.visit !== UI.enterVisit;
    if (enter) UI.enterVisit = c.visit;
    return `<div class="atlas atlas-journey${enter ? " is-enter" : ""}" data-state="${(m && m.dataState) || "none"}">
      ${journeyHeader(c)}
      ${hero(m, c)}
      ${revision(m, c)}
      ${atlas(m, c)}
      ${memorised(m, c)}
      ${readingSection(c)}
      ${c.today?.units?.length ? scheduleSection(c) : ""}
    </div>`;
  }

  return { render, toggleFold, cheer, summary, hero, revision, atlas, overview, groups, matches, revisionSet, cellUpdates, patch, shapeOf, setFilter, toggleSection, setChooser, selectJuz, toggleJuz, toggleRest, reset, UI, FILTERS };
});
