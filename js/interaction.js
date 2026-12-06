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
      toastTimer = setTimeout(() => { t.hidden = true; undoAction = null; }, ms || 7000);
    } else {
      undoAction = null;
      toastTimer = setTimeout(() => { t.hidden = true; }, ms || 3500);
    }
  };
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
    const wasOpen = sheetOpen();
    _closeSheet();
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
      HUI.toastUndo(text(el, k), () => restoreDay(k, before));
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
  function recentExpenseCats() {
    const txs = Object.values(state.money || {}).flatMap(m => (m && m.tx) || []).filter(t => t && t.t === "exp" && t.cat);
    const seen = []; txs.slice(-40).reverse().forEach(t => { if (!seen.includes(t.cat)) seen.push(t.cat); });
    return seen.slice(0, 4);
  }
  function recentAmounts() {
    const txs = Object.values(state.money || {}).flatMap(m => (m && m.tx) || []).filter(t => t && t.t === "exp" && t.amt > 0);
    const seen = []; txs.slice(-30).reverse().forEach(t => { const v = Math.round(t.amt); if (!seen.includes(v)) seen.push(v); });
    return seen.slice(0, 3);
  }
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
    if (type === "expense") {
      const cats = recentExpenseCats(), amts = recentAmounts();
      if (!cats.length && !amts.length) return "";
      return `<div class="hui-chips" role="group" aria-label="${L("اختيارات سريعة", "Quick choices")}">` +
        cats.map(c => `<button type="button" class="chip" data-act="hui-chip" data-t="expense" data-f="cat" data-v="${esc(c)}">${esc(catLabel(c))}</button>`).join("") +
        amts.map(v => `<button type="button" class="chip" data-act="hui-chip" data-t="expense" data-f="amt" data-v="${v}">${HUI.num(v)}</button>`).join("") + `</div>`;
    }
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
