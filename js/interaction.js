/* Hayati — shared interaction layer (Phase 1).
   One place for the behaviour every screen needs, so no module invents its own:
   dialog lifecycle with draft protection and Back integration, per-route scroll restore,
   one undo policy with visible feedback, Arabic plural/numeral helpers, fast-entry chips
   built from the person's own history, and 44 px touch targets (css/interaction.css).
   Loaded after the feature modules and before boot.js. It only wraps what already exists:
   it adds no new screens, no new records and no new data model. */
(function () {
  if (window.HUI) return;
  const HUI = window.HUI = { version: "1.0" };
  const AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  const isEn = () => (typeof LANG !== "undefined" && LANG === "en");

  /* ---------- 1. numerals, plurals and counts (H-14, H-15) ---------- */
  HUI.num = v => (isEn() ? String(v) : String(v).replace(/[0-9]/g, d => AR[+d]));
  /* Arabic counted noun: 0 → many, 1 → one, 2 → two, 3-10 → few, 11-99 → many, 100+ → one again */
  HUI.plural = function (n, f) {
    const abs = Math.abs(Number(n) || 0), rest = abs % 100, unit = rest % 10;
    if (abs === 1) return f.one;
    if (abs === 2) return f.two;
    if (rest >= 3 && rest <= 10) return f.few;
    if (rest >= 11) return f.many;
    return f.other || f.one;
  };
  HUI.count = function (n, f) { return HUI.num(n) + " " + (isEn() ? (n === 1 ? f.enOne : f.enMany || f.enOne) : HUI.plural(n, f)); };

  /* ---------- 2. one toast, with undo attached when there is something to undo ---------- */
  let undoAction = null;
  HUI.toastUndo = function (text, undo, ms) {
    const t = document.getElementById("toast"); if (!t) return;
    t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer);
    if (undo) {
      undoAction = undo;
      const b = document.createElement("button");
      b.type = "button"; b.className = "toast-undo"; b.dataset.act = "hui-undo";
      b.textContent = L("تراجع", "Undo");
      t.append(" ", b);
      toastTimer = setTimeout(() => { t.hidden = true; undoAction = null; }, ms || 5000);
    } else {
      undoAction = null;
      toastTimer = setTimeout(() => { t.hidden = true; }, ms || 3500);
    }
  };
  /* the pointer over an Undo toast or focus inside it holds it; leaving starts its full time again. Only Undo toasts:
     a plain message held under a resting pointer could sit over a button (the daily pause's Save) for good */
  const toastEl = document.getElementById("toast");
  if (toastEl) {
    const hasUndo = () => !!toastEl.querySelector(".toast-undo");
    /* a tap neither holds nor resumes: phones keep :hover on the last tapped element, so resume would never restart */
    const hold = e => { if (e.pointerType !== "touch" && hasUndo()) clearTimeout(toastTimer); };
    const resume = e => { if (e.pointerType !== "touch") setTimeout(() => {
      if (toastEl.hidden || !hasUndo() || toastEl.matches(":hover") || toastEl.contains(document.activeElement)) return;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.hidden = true; undoAction = null; }, 5000);
    }); };
    toastEl.addEventListener("pointerenter", hold); toastEl.addEventListener("focusin", hold);
    toastEl.addEventListener("pointerleave", resume); toastEl.addEventListener("focusout", resume);
  }
  HUI.undoLast = async function () {
    const fn = undoAction; undoAction = null; if (!fn) return;
    let ok = false; try { ok = await fn(); } catch (e) { ok = false; }
    HUI.toastUndo(ok === false ? L("ما اترجعش. التغيير لسه موجود.", "Couldn't undo. The change is still saved.") : L("اترجع.", "Undone."), null, 3500);
  };

  /* ---------- 3. dialog lifecycle: one history entry, drafts survive a close ---------- */
  const drafts = {};               /* type -> {name: value} for the record sheet */
  let sheetEntry = false, closingByUs = false;
  const bg = () => document.getElementById("sheet-bg");
  const sheetOpen = () => { const b = bg(); return !!b && b.classList.contains("open"); };
  const isRecordSheet = () => !!(bg() && bg().querySelector("form.rec-form"));

  function readDraft() {
    const b = bg(); if (!b) return null;
    const f = b.querySelector("form.rec-form"); if (!f) return null;
    const out = {}; let any = false;
    [...f.elements].forEach(el => {
      if (!el.name || el.type === "submit" || el.type === "button") return;
      if (el.type === "radio") { if (el.checked) { out[el.name] = el.value; any = true; } return; }
      if (el.value) { out[el.name] = el.value; any = true; }
    });
    return any ? { type: f.dataset.type, values: out } : null;
  }
  function stashDraft() {
    const d = readDraft(); if (!d) return;
    drafts[d.type] = d.values;
  }
  function applyDraft(type) {
    const vals = drafts[type]; if (!vals) return;
    const b = bg(); const f = b && b.querySelector("form.rec-form"); if (!f) return;
    Object.keys(vals).forEach(n => {
      const els = [...f.elements].filter(el => el.name === n); if (!els.length) return;
      const el = els[0];
      if (el.type === "radio") { els.forEach(r => { r.checked = r.value === vals[n]; }); }
      else { el.value = vals[n]; }
    });
    const note = f.querySelector(".hui-draft");
    if (note) note.hidden = false;
  }
  HUI.clearDraft = type => { delete drafts[type]; };

  const _closeSheet = closeSheet;
  closeSheet = function () {
    if (isRecordSheet()) stashDraft();
    const wasOpen = sheetOpen(), ghost = wasOpen && ghostOf();
    _closeSheet();
    if (ghost) ghost();
    if (wasOpen && sheetEntry) popSheetEntry();
  };
  const _openRecord = openRecord;
  openRecord = function (type) {
    _openRecord(type);
    if (type) applyDraft(type);
    pushSheetEntry();
  };
  const _openSheet = openSheet;
  openSheet = function (kind) {
    _openSheet(kind);
    if (kind !== "add") pushSheetEntry();
  };
  /* switching form type keeps what was already typed in the previous one */
  const _recPaint = recPaint;
  recPaint = function () {
    if (isRecordSheet()) stashDraft();
    _recPaint();
    if (recState && recState.type) applyDraft(recState.type);
  };
  function pushSheetEntry() {
    if (sheetEntry) return;
    try { history.pushState({ huiSheet: 1 }, "", location.href); sheetEntry = true; } catch (e) { sheetEntry = false; }
  }
  function popSheetEntry() {
    if (!sheetEntry) return;
    sheetEntry = false; closingByUs = true;
    try { history.back(); } catch (e) { closingByUs = false; }
  }
  window.addEventListener("popstate", () => {
    if (closingByUs) { closingByUs = false; return; }
    if (sheetOpen()) { sheetEntry = false; closeSheet(); }
  });

  /* ---------- 4. returning to a page puts you back where you were (H-08) ---------- */
  /* Each page's position is recorded as you scroll it, not when you leave: by the time this hashchange listener runs,
     route() has already drawn the next page from the top (shell.js), so window.scrollY no longer belongs to the page you
     left. A page you open for the first time starts at the top; one you come back to returns to where you were. */
  const scrollMem = {};
  let lastHash = location.hash || "#today", routing = 0, memRaf = 0;
  window.addEventListener("scroll", () => {
    if (routing || memRaf) return;
    memRaf = requestAnimationFrame(() => { memRaf = 0; if (!routing) scrollMem[lastHash] = window.scrollY; });
  }, { passive: true });
  window.addEventListener("hashchange", () => {
    lastHash = location.hash; routing++;
    const y = scrollMem[lastHash];
    requestAnimationFrame(() => requestAnimationFrame(() => { if (typeof y === "number" && y > 0) window.scrollTo(0, y); routing--; }));
  });

  /* ---------- 5. silent saves get a confirmation and an undo (H-13) ---------- */
  function daySnapshot(k) { return clone(getDay(k)); }
  async function restoreDay(k, day) {
    const ok = await persistChange(["days/" + k], () => put("days/" + k, day));
    render(); return ok;
  }
  function wrapDayAct(name, text) {
    const orig = ACT[name]; if (typeof orig !== "function") return;
    ACT[name] = function (el, ev) {
      const k = state.day, before = daySnapshot(k);
      orig(el, ev);
      const after = JSON.stringify(getDay(k));
      if (after === JSON.stringify(before)) return;      /* nothing changed, nothing to announce */
      const line = doneLine(name, before, getDay(k));
      HUI.toastUndo(line || text(el, k), () => restoreDay(k, before));
    };
  }
  const PRAYER_NAME = k => { const p = PRAYERS.find(x => x.k === k); return p ? L(p.ar, p.en) : k; };
  const STATUS_NAME = s => (PSTATUS[s] ? L(PSTATUS[s].ar, PSTATUS[s].en) : s);
  wrapDayAct("prayer-set", el => `${PRAYER_NAME(el.dataset.p)} · ${el.dataset.s ? STATUS_NAME(el.dataset.s) : L("مسح", "Cleared")}`);
  wrapDayAct("top3-done", el => (getDay(state.day).top3 || [])[+el.dataset.i] && (getDay(state.day).top3 || [])[+el.dataset.i].done ? L("اتعلّمت كـتمّت", "Marked done") : L("اترجع لليوم", "Back to today"));
  wrapDayAct("adhkar", el => ({ morning: L("أذكار الصباح", "Morning adhkar"), evening: L("أذكار المساء", "Evening adhkar"), sleep: L("أذكار النوم", "Adhkar before sleep") }[el.dataset.k] || L("الأذكار", "Adhkar")));
  wrapDayAct("sunnah", el => (SUNNAH.find(x => x.k === el.dataset.k) ? L(SUNNAH.find(x => x.k === el.dataset.k).ar, SUNNAH.find(x => x.k === el.dataset.k).en) : L("السنن", "Sunnah")));
  const _taskToggle = ACT["task-toggle"];
  if (typeof _taskToggle === "function") ACT["task-toggle"] = function (el, ev) {
    const id = el.dataset.id, before = clone(state.tasks[id]); if (!before) return _taskToggle(el, ev);
    _taskToggle(el, ev);
    HUI.toastUndo(before.status === "done" ? L("رجعت لسه", "Reopened") : L("خلصت", "Done"), async () => { put("tasks/" + id, before); render(); return true; });
  };

  /* ---------- 6. fast entry: the person's own last choices, one tap away (IDEA-017/018) ---------- */
  function recentWorkouts() {
    const days = Object.keys(state.days || {}).sort().slice(-30).reverse(), out = [];
    days.forEach(k => { const w = (state.days[k] || {}).workout; if (w && w.name && !out.includes(w.name)) out.push(w.name); });
    return out.slice(0, 3);
  }
  function recentTasks() {
    const t = Object.values(state.tasks || {}).filter(x => x && x.title).sort((a, b) => (b.created || 0) - (a.created || 0));
    const seen = []; t.forEach(x => { const s = x.title.trim(); if (s.length <= 40 && !seen.includes(s)) seen.push(s); });
    return seen.slice(0, 3);
  }
  function chipsFor(type) {
    if (type === "workout") {
      const w = recentWorkouts(); if (!w.length) return "";
      return `<div class="hui-chips" role="group" aria-label="${L("آخر التمارين", "Recent workouts")}">` +
        w.map(n => `<button type="button" class="chip" data-act="hui-chip" data-t="workout" data-f="name" data-v="${esc(n)}">${esc(wkLabel(n))}</button>`).join("") + `</div>`;
    }
    if (type === "task") {
      const t = recentTasks(); if (!t.length) return "";
      return `<div class="hui-chips" role="group" aria-label="${L("آخر المهام", "Recent tasks")}">` +
        t.map(s => `<button type="button" class="chip" data-act="hui-chip" data-t="task" data-f="title" data-v="${esc(s)}">${esc(s)}</button>`).join("") + `</div>`;
    }
    return "";
  }
  const _recForm = recForm;
  recForm = function (type) { return _recForm(type) + chipsFor(type); };

  /* ---------- 8. motion: the changed item pulses, its bars grow, a completing tap gets a calm line ----------
     render() rebuilds #main, so motion runs after it on the new elements (AFTER_RENDER) and only decorates: the record is
     saved and the DOM is final before any of it starts. Nothing here runs on the Mushaf view, and css/interaction.css
     keeps every animation inside prefers-reduced-motion: no-preference. */
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = v => CSS.escape(String(v));
  const step = d => `[data-act="${q(d.act)}"][data-d="${q(d.d)}"]` + (d.n != null ? `[data-n="${q(d.n)}"]` : "");
  const PULSE = {
    "prayer-set": d => `.ptile[data-p="${q(d.p)}"]`,     /* the options close on set, so the tile carries the pulse */
    "dhikr": d => `[data-act="dhikr"][data-k="${q(d.k)}"]`,
    "top3-done": d => `[data-act="top3-done"][data-i="${q(d.i)}"]`,
    "task-toggle": d => `[data-act="task-toggle"][data-id="${q(d.id)}"]`,
    "adhkar": d => `[data-act="adhkar"][data-k="${q(d.k)}"]`,
    "sunnah": d => `[data-act="sunnah"][data-k="${q(d.k)}"]`,
    "friday": d => `[data-act="friday"][data-k="${q(d.k)}"]`,
    "fast": d => `[data-act="fast"][data-f="${q(d.f)}"]`,
    "q-read": step, "q-rev": step, "q-new": step, "hifz": step
  };
  const barKey = (i, n) => (i.parentElement.getAttribute("aria-label") || "") + "|" + n;
  let pend = null, fresh = null;
  document.addEventListener("click", e => {
    const el = e.target.closest && e.target.closest("[data-act]"), f = el && !el.disabled && PULSE[el.dataset.act];
    if (!f || state.view === "mushaf") { pend = null; return; }
    const bars = {};
    if (!still()) document.querySelectorAll("#main .bar > i").forEach((i, n) => { bars[barKey(i, n)] = i.style.width; });
    pend = { sel: f(Object.assign({ act: el.dataset.act }, el.dataset)), bars, view: state.view, t: Date.now() };
  }, true);

  /* item 4: a check mark beside the heading of what is complete, worked out from the data on every render */
  const OK = ["mosque", "ontime", "late"];
  const prayersDone = d => PRAYERS.every(x => OK.includes((d.prayers || {})[x.k]));
  const top3Done = d => { const t = (d.top3 || []).filter(x => x && x.t); return t.length === 3 && t.every(x => x.done); };
  const chapter = () => (state.duaCat != null && DATA.adhkar && DATA.adhkar.cats[state.duaCat]) || null;
  const chapterDone = () => { const c = chapter(), n = dhikrCounts(); return !!c && c.i.every((it, j) => (n[state.duaCat + "-" + j] || 0) >= it.n); };
  function say(line) { const live = document.getElementById("live"); if (live) live.textContent = line; }
  function doneLine(name, before, after) {
    const kind = name === "prayer-set" ? "prayers" : name === "top3-done" ? "top3" : null;
    const was = kind === "prayers" ? prayersDone(before) : kind === "top3" ? top3Done(before) : true;
    const now = kind === "prayers" ? prayersDone(after) : kind === "top3" ? top3Done(after) : false;
    if (was || !now) return "";
    const line = kind === "prayers" ? L("الحمد لله، الصلوات الخمس متسجلة النهارده", "Alhamdulillah, all five prayers logged today")
      : L("خلّصت أهم ٣ حاجات النهارده", "Your top 3 for today are done");
    say(line); fresh = { k: kind, t: Date.now() };
    return line;
  }
  const CHECK = k => `<svg class="hui-check" data-k="${k}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  function marks(main) {
    const add = (h, k) => { if (h && !h.querySelector(".hui-check")) h.insertAdjacentHTML("beforeend", CHECK(k)); };
    const d = state.days[state.day] || {};
    if (state.view === "today" && prayersDone(d)) add(main.querySelector("#hero .hero-k"), "prayers");
    if (top3Done(d)) add(main.querySelector("#priorities > h2"), "top3");      /* the top 3 card lives on Work now */
    if (state.view === "adhkar" && chapterDone()) { const c = main.querySelector(".dhikr"); add(c && c.closest(".card").querySelector("h2"), "adhkar"); }
  }
  const draw = (main, k) => { const m = main.querySelector(`.hui-check[data-k="${k}"]`); if (m) m.classList.add("hui-draw"); };
  const _dhikr = ACT.dhikr;
  if (typeof _dhikr === "function") ACT.dhikr = function (el, ev) {
    const was = chapterDone(); _dhikr(el, ev);            /* render() is synchronous here, so the new check is on the page */
    if (was || !chapterDone()) return;
    const line = L(`خلّصت ${chapter().c}`, `${chapter().c} done`);
    HUI.toastUndo(line, null); say(line); draw(document.getElementById("main"), "adhkar");
  };

  AFTER_RENDER.push(main => {
    if (state.view === "mushaf") { pend = fresh = null; return; }
    marks(main);
    if (fresh && Date.now() - fresh.t < 1000) draw(main, fresh.k);
    fresh = null;
    const p = pend; pend = null;
    if (!p || Date.now() - p.t > 1000 || p.view !== state.view) return;
    const n = main.querySelector(p.sel), tgt = n && (n.closest(".stepper") || n);
    if (tgt) tgt.classList.add("hui-pulse");
    if (still()) return;
    main.querySelectorAll(".bar > i").forEach((i, k) => {
      const from = p.bars[barKey(i, k)], to = i.style.width;
      if (from == null || from === to) return;
      i.style.transition = "none"; i.style.width = from; void i.offsetWidth;    /* start from the old width */
      i.style.transition = "width var(--dur-slow) var(--ease)"; i.style.width = to;  /* end exactly on what render() drew */
      setTimeout(() => { i.style.transition = ""; }, 400);
    });
  });

  /* ---------- 9. motion round two: a closing sheet slides down, the next prayer's line fills ---------- */
  /* closeSheet() empties the sheet at once, so an empty look-alike slides down in its place after the real close. It has no
     text, id or data-act, so nothing that looks for the sheet can find it, and it is removed on a timer, never on animationend. */
  function ghostOf() {
    const b = bg(), s = b && b.querySelector(".sheet");
    if (!s || still() || state.view === "mushaf" || document.body.matches(".m-focus,.m-full") || b.querySelector(".msheet,.asheet,.wf") || s.matches(".asheet,.wf")) return null;
    const r = s.getBoundingClientRect(), c = getComputedStyle(s), back = getComputedStyle(b).backgroundColor;
    return () => {
      const g = document.createElement("div"), p = document.createElement("div");
      g.className = "hui-ghost"; g.setAttribute("aria-hidden", "true"); g.inert = true; g.style.backgroundColor = back;
      p.className = "hui-ghost-panel";
      Object.assign(p.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", backgroundColor: c.backgroundColor, borderRadius: c.borderRadius, boxShadow: c.boxShadow });
      g.append(p); document.body.append(g);
      setTimeout(() => g.remove(), parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur")) || 200);
    };
  }
  /* the share of the wait between the prayer before and the next one that has passed; PRAYERS has no sunrise, so after Fajr it runs to Dhuhr */
  function npPct() {
    const np = nextPrayer(), k = todayKey(), t = prayerTimes(k), i = PRAYERS.findIndex(x => x.k === np.p.k);
    const prev = np.day !== k ? t.isha : i ? t[PRAYERS[i - 1].k] : prayerTimes(addDays(k, -1)).isha;
    return (clamp((Date.now() - prev) / (np.at - prev), 0, 1) * 100).toFixed(2) + "%";
  }
  AFTER_RENDER.push(main => {
    const n = state.view === "today" && state.day === todayKey() && main.querySelector("#np-in");
    if (n && !(n.nextElementSibling && n.nextElementSibling.matches(".hui-np"))) n.insertAdjacentHTML("afterend", `<span class="hui-np" aria-hidden="true"><i style="width:${npPct()}"></i></span>`);
  });
  setInterval(() => { const i = document.querySelector("#np-in + .hui-np > i"); if (i) i.style.width = npPct(); }, 30000);

  /* ---------- 7. actions this layer adds ---------- */
  Object.assign(ACT, {
    "hui-undo": () => { HUI.undoLast(); },
    "hui-chip": el => {
      const b = bg(); const f = b && b.querySelector("form.rec-form"); if (!f) return;
      const field = el.dataset.f, v = el.dataset.v;
      const els = [...f.elements].filter(x => x.name === field); if (!els.length) return;
      if (els[0].type === "radio") els.forEach(r => { r.checked = r.value === v; });
      else els[0].value = v;
      els[0].focus();
      const live = document.getElementById("live"); if (live) live.textContent = L("اتحط في الخانة. راجعه وبعدين احفظ.", "Filled in. Check it, then save.");
    }
  });
})();
