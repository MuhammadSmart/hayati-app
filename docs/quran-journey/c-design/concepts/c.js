/* Concept C: Personal Quran Workspace. A design prototype for Quran Journey C, not app code.
   Structural idea: a calm, practical workspace for someone running several independent plans. وردي is a prioritised agenda
   (a "now" strip that heads today's queue, the queue in the planner's order, one quiet "short on time" control, the reading lane
   apart). On wide screens it becomes three panes: agenda | session preview | plan inspector. محفوظي is a map with a selection
   inspector, خطتي a compact plan list and a builder with a live preview, المصحف a split reading view with a slim session panel,
   رحلتي a ledger.
   Every number comes from the model (proto/data.js) or a direct call to HayatiQuran / HayatiPlan. Scripture only via K.ayahs,
   hadith only via K.hadith. Prototype-only state (what the person "did" in this page load) lives in STORE, keyed by fixture. */
(function(root){
  "use strict";
  const Q = root.HayatiQuran, P = root.HayatiPlan, K = root.K, QJ = root.QJ, ZAD = root.ZAD;
  const L = (ar, en) => K.L(ar, en), esc = K.esc, N = K.n, ic = (n, l, s) => K.icon(n, l, s), pas = (set, c) => K.passage(set, c);
  const TODAY = QJ.TODAY, NOW = QJ.NOW;

  /* ---------- words ---------- */
  const U = {
    ayah: [["آية", "آيتين", "آيات"], ["ayah", "ayahs"]], page: [["صفحة", "صفحتين", "صفحات"], ["page", "pages"]], rub: [["ربع", "ربعين", "أرباع"], ["quarter-hizb", "quarter-hizbs"]],
    hizb: [["حزب", "حزبين", "أحزاب"], ["hizb", "hizbs"]], juz: [["جزء", "جزأين", "أجزاء"], ["juz", "juz"]], surah: [["سورة", "سورتين", "سور"], ["surah", "surahs"]],
    cut: [["حصة", "حصتين", "حصص"], ["weekly portion", "weekly portions"]], day: [["يوم", "يومين", "أيام"], ["day", "days"]], session: [["جلسة", "جلستين", "جلسات"], ["session", "sessions"]],
    min: [["دقيقة", "دقيقتين", "دقايق"], ["minute", "minutes"]], plan: [["خطة", "خطتين", "خطط"], ["plan", "plans"]], item: [["مقطع", "مقطعين", "مقاطع"], ["passage", "passages"]], note: [["ملاحظة", "ملاحظتين", "ملاحظات"], ["note", "notes"]],
    msg: [["رسالة", "رسالتين", "رسايل"], ["message", "messages"]], mark: [["علامة", "علامتين", "علامات"], ["mark", "marks"]]
  };
  /* a count with its noun: Latin digits in both languages, Arabic dual and plural */
  function cnt(v, u){ const w = U[u]; if (!w) return N(v);
    if (K.lang === "en") return `${N(v)} ${v === 1 ? w[1][0] : w[1][1]}`;
    if (v === 2) return w[0][1]; if (v >= 3 && v <= 10) return `${N(v)} ${w[0][2]}`; return `${N(v)} ${w[0][0]}`; }
  const DAYN = [["الأحد", "Sunday"], ["الاثنين", "Monday"], ["الثلاثاء", "Tuesday"], ["الأربعاء", "Wednesday"], ["الخميس", "Thursday"], ["الجمعة", "Friday"], ["السبت", "Saturday"]];
  const DAYS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"], DAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  function daysTxt(days){ if (days.length === 7) return L("كل يوم", "every day");
    const off = [0, 1, 2, 3, 4, 5, 6].filter(d => !days.includes(d));
    if (off.length <= 2) return L("كل يوم ما عدا ", "every day except ") + off.map(d => L(DAYN[d][0], DAYN[d][1])).join(L(" و", " and "));
    return days.map(d => L(DAYN[d][0], DAYN[d][1].slice(0, 3))).join(L("، ", ", ")); }
  const dS = d => K.day(d, {day: "numeric", month: "long"}), dW = d => K.day(d, {weekday: "long", day: "numeric", month: "long"}), dWs = d => K.day(d, {weekday: "short", day: "numeric", month: "short"});
  const est = v => `<span class="c-est">${L(`حوالي ${N(v)} د`, `about ${N(v)} min`)}</span>`;
  const estL = v => `<span class="c-est">${K.estimate(N(v))}</span>`;
  const relDay = d => { const k = P.between(d, TODAY); return k === 0 ? L("النهارده", "today") : k === 1 ? L("امبارح", "yesterday") : k > 1 ? L(`من ${cnt(k, "day")}`, `${cnt(k, "day")} ago`) : dS(d); };
  const TONE = {sabaq: "new", sabqi: "link", manzil: "rev", read: "read", teacher: "teach"};
  const MODES = [
    {id: "start", ar: "أبدأ الحفظ", en: "Start memorizing", d: {ar: "حفظ جديد، ومعاه ربط اختياري", en: "New memorization, with optional linking"}},
    {id: "memrev", ar: "أحفظ وأراجع", en: "Memorize and revise", d: {ar: "حفظ جديد وربط ومراجعة للمحفوظ", en: "New, linking and revision of what you know"}},
    {id: "firm", ar: "أثبّت محفوظي", en: "Consolidate what I know", d: {ar: "مراجعة محفوظك من غير حفظ جديد", en: "Revise what you know, no new memorization"}},
    {id: "whole", ar: "أراجع القرآن كاملًا", en: "Revise the whole Quran", d: {ar: "دورة مراجعة متكررة على المصحف كله", en: "A repeating revision cycle over the whole Quran"}},
    {id: "teacher", ar: "أتابع مع محفظ", en: "Follow a teacher", d: {ar: "تدخّل مهام المحفظ بنفسك، من غير جدول", en: "Enter your teacher's assignments yourself, no schedule"}}
  ];
  const UNIT_OPTS = ["ayah", "page", "rub", "hizb", "juz"];
  const unitName = (u, v) => cnt(v, u);
  const trackName = (t, f) => (t === "teacher" ? (f === "sh" ? L("المحفظ", "Teacher") : L("من المحفظ", "From your teacher")) : K.track(t, f));
  const kindTrack = k => ({new: "sabaq", consolidate: "sabqi", revise: "manzil", recite: "teacher", read: "read"})[k] || "teacher";
  const KINDN = {new: ["حفظ جديد", "New memorization"], consolidate: ["ربط", "Consolidation"], revise: ["مراجعة", "Revision"], recite: ["تسميع", "Recitation"], read: ["تلاوة", "Reading"]};
  const kindName = k => L((KINDN[k] || KINDN.recite)[0], (KINDN[k] || KINDN.recite)[1]);
  const pagesOf = set => { const s = Q.normalize(set); if (!s.length) return null; const a = Q.unitOf(s[0][0]).page, b = Q.unitOf(s[s.length - 1][1]).page; return [a, b]; };
  const pageTxt = set => { const pg = pagesOf(set); return pg ? (pg[0] === pg[1] ? L(`صفحة ${pg[0]}`, `page ${pg[0]}`) : L(`صفحات ${pg[0]}–${pg[1]}`, `pages ${pg[0]}–${pg[1]}`)) : ""; };
  const pgN = v => (K.lang === "en" ? `${N(v)} p` : `${N(v)} ص`);
  const gLabel = g => { const [s, a] = Q.sa(g); return `${K.surah(s)} ${a}`; };
  const bdi = t => `<bdi>${esc(t)}</bdi>`;

  /* ---------- prototype store (survives screen changes within one page load; a fresh load is the fixture) ---------- */
  const STORE = {};
  const S = m => STORE[m.key] || (STORE[m.key] = {ver: 0, done: {}, lite: null, small: null, extra: null, pausedNew: null, planOv: {}, inv: null, invUndo: [], saved: new Set(), hiddenZ: new Set(), zshift: 0,
    queued: new Set(), dismissed: new Set(), draft: null, marks: [], justDone: null, readToday: null, timer: {sec: 0, run: false}, guided: {}, revealed: {}});
  const bump = (m, patch) => { const s = S(m); Object.assign(s, patch || {}); s.ver++; };
  const putRec = (list, rec) => list.filter(x => x.id !== rec.id).concat([Q.cleanSession(rec, rec.id)]);
  const titleOf = (m, p) => (p && (m.titles[p.id] || (p.title ? {ar: p.title, en: p.title} : null))) || {ar: K.track(p.track), en: K.track(p.track)};
  const tt = o => (o ? L(o.ar, o.en) : "");

  /* The live day: the model, with whatever the person did in this prototype session applied through the engines.
     With nothing done, it is exactly m.today (the model's own entries and estimates). */
  function live(m){
    const s = S(m);
    if (s.cache && s.cache.ver === s.ver) return s.cache;
    let plans = m.plans.map(p => s.planOv[p.id] || p).concat(s.added || []), sessions = m.sessions, teacher = m.teacher.slice();
    const inv = s.inv || m.inv;
    if (s.pausedNew === true) plans = plans.map(p => p.track === "sabaq" && p.state === "active" ? Object.assign({}, p, {state: "paused"}) : p);
    if (s.pausedNew === false) plans = plans.map(p => p.track === "sabaq" && p.state === "paused" ? Object.assign({}, p, {state: "active"}) : p);
    const ctxOf = () => Object.assign({}, m.ctx, {sessions, inv});
    if (s.lite){ const p = plans.find(x => x.id === s.lite.plan); const rec = p && P.materialize(p, ctxOf(), TODAY, {amount: s.lite.n, now: NOW}); if (rec) sessions = putRec(sessions, rec); }
    if (s.extra){ const p = plans.find(x => x.id === s.extra); const rec = p && P.materialize(p, ctxOf(), TODAY, {extra: true, now: NOW}); if (rec) sessions = putRec(sessions, rec); }
    Object.keys(s.done).forEach(id => { const d = s.done[id];
      let rec = sessions.find(x => x.id === id);
      if (!rec){ const e = P.day(plans, ctxOf()).find(x => x.id === id), p = e && plans.find(x => x.id === e.plan); rec = p && P.materialize(p, ctxOf(), TODAY, {now: NOW}); }
      if (!rec) return;
      const done = d === "all" ? rec.ranges : Q.intersect(d, rec.ranges);
      sessions = putRec(sessions, Object.assign({}, rec, {done, min: 9}));
      teacher = teacher.map(t => t.id === id ? Q.cleanSession(Object.assign({}, t, {done}), t.id) : t); });
    const changed = s.ver > 0 && ((s.added && s.added.length) || s.lite || s.extra || s.pausedNew !== null || Object.keys(s.done).length || Object.keys(s.planOv).length || s.inv);
    const ctx = ctxOf();
    let today;
    if (!changed) today = m.today;
    else {
      const byId = Object.fromEntries(sessions.map(x => [x.id, x]));
      today = P.day(plans, ctx).map(e => { const rec = byId[e.id], p = plans.find(x => x.id === e.plan), base = m.today.find(x => x.id === e.id && Q.equals(x.ranges, e.ranges));
        const done = rec ? rec.done : [], open = rec ? Q.subtract(e.ranges, done) : e.ranges;
        const min = base ? base.min : Math.max(1, P.load([p], ctx, {days: 1})[0].min);
        return Object.assign({}, e, {p, rec, kind: P.KIND[e.track], title: m.titles[e.plan], done, status: rec ? rec.status : "planned", amt: rec && rec.amt || null,
          ayahs: Q.count(e.ranges), openAyahs: Q.count(open), pages: K.pages(e.ranges), min, resume: rec && rec.status === "partial" ? Q.sa(Q.subtract(e.ranges, done)[0][0]) : null}); });
    }
    const all = today.concat(teacher.map(t => ({id: t.id, track: "teacher", plan: null, p: null, rec: t, kind: t.kind, title: {ar: "مهمة من المحفظ", en: "Teacher's assignment"},
      ranges: t.ranges, done: t.done, status: t.status, ayahs: Q.count(t.ranges), openAyahs: Q.count(Q.subtract(t.ranges, t.done)), pages: K.pages(t.ranges), min: null, note: t.note, teacher: true,
      resume: t.status === "partial" ? Q.sa(Q.subtract(t.ranges, t.done)[0][0]) : null})));
    const open = all.filter(e => e.status !== "done");
    const flags = Object.assign({}, m.flags, {done: today.length > 0 && today.every(e => e.status === "done"), partial: today.some(e => e.status === "partial"), lighter: today.some(e => e.amt),
      paused: plans.some(p => p.track === "sabaq" && p.state === "paused"), rest: plans.length > 0 && !today.length});
    const out = {ver: s.ver, plans, sessions, ctx, inv, today, teacher, all, open, now: open.find(e => e.status === "partial") || open[0] || null, flags, changed};
    s.cache = out; return out;
  }
  const activeOthers = (plans, id) => plans.filter(p => p.state === "active" && p.id !== id);
  /* the day's estimate: the sessions' own minutes (model entries), summed; teacher assignments carry none */
  const dayMin = list => list.filter(e => e.min !== null && e.status !== "done").reduce((a, e) => a + e.min, 0);

  /* ---------- the Quran area: sub-navigation and the screen header ---------- */
  const TAB_EN = {wird: "Daily", hifz: "Memorized", plans: "Plans", mushaf: "Mushaf", journey: "Journey"};
  function tabs(screen){
    const dest = K.destOf(screen);
    return `<nav class="c-tabs" aria-label="${L("أقسام القرآن", "Quran sections")}"><ul class="c-tabs-in" role="list">` +
      K.DEST.map(d => `<li><a href="${d.route}" class="c-tab" data-go="${d.id}" data-k="${d.id}"${d.id === dest ? ' aria-current="page"' : ""}>${L(d.ar, TAB_EN[d.id] || d.en)}</a></li>`).join("") + `</ul></nav>`;
  }
  function area(screen, ui, o, body){
    const bare = !ui.chromeOn;
    const back = o.back ? `<a href="#" class="c-back" data-go="${o.back[0]}">${ic(K.lang === "en" ? "back" : "chev")}<span>${o.back[1]}</span></a>` : "";
    return `<div class="c-area c-s-${screen}${o.cls ? " " + o.cls : ""}${bare ? " c-bare" : ""}">` + (bare ? "" : tabs(screen)) +
      (o.noHead ? "" : `<header class="c-head">${back}<div class="c-head-row"><h1 class="c-h1">${o.title}</h1>${o.meta ? `<p class="c-meta">${o.meta}</p>` : ""}</div>${o.tools || ""}</header>`) +
      body + `</div>`;
  }
  const sec = (title, body, o) => `<section class="c-sec${o && o.cls ? " " + o.cls : ""}"${o && o.id ? ` id="${o.id}"` : ""} aria-labelledby="${(o && o.hid) || ""}">` +
    `<div class="c-sec-h"><h2 class="c-h2"${o && o.hid ? ` id="${o.hid}"` : ""}>${title}</h2>${o && o.aside ? `<span class="c-sec-aside">${o.aside}</span>` : ""}</div>${body}</section>`;
  let HID = 0; const hid = p => `c-${p}-${++HID}`;
  const btn = (act, label, o) => { const x = o || {}; return `<button type="button" class="c-btn${x.cls ? " " + x.cls : ""}" data-act="${act}"${x.k !== undefined ? ` data-k="${esc(x.k)}"` : ""}${x.pressed !== undefined ? ` aria-pressed="${x.pressed}"` : ""}${x.dis ? " disabled" : ""}${x.aria ? ` aria-label="${esc(x.aria)}"` : ""}${x.exp !== undefined ? ` aria-expanded="${x.exp}"` : ""}${x.ctl ? ` aria-controls="${x.ctl}"` : ""}>${x.icon ? ic(x.icon) : ""}<span>${label}</span></button>`; };
  const go = (screen, label, o) => { const x = o || {}; return `<a href="#" class="c-btn${x.cls ? " " + x.cls : ""}" data-go="${screen}"${x.k !== undefined ? ` data-k="${esc(x.k)}"` : ""}${x.local ? ` data-local='${esc(JSON.stringify(x.local))}'` : ""}>${x.icon ? ic(x.icon) : ""}<span>${label}</span></a>`; };
  const tmark = t => `<span class="c-tk c-t-${TONE[t] || "read"}"><i aria-hidden="true"></i>${trackName(t, "sh")}</span>`;

  /* ---------- Zād al-Hāfiz: one quiet line (placement 1), the completion line (placement 2) ---------- */
  function zadVars(m, lv){ const t = m.tomorrow[0]; return {next: t ? K.range(t.ranges) : L("أول جلسة في خطتك", "the first session of your plan"), surah: K.surah(18), juz: 30, material: L("آخر خمسة أجزاء", "the last five juz")}; }
  function zadLine(m, ui, lv){
    if (ui.state.m === "hidden" || S(m).justDone) return "";
    const sit = ZAD.situation(Object.assign({}, m, {flags: lv.flags, today: lv.today}));
    if (ui.state.m === "reduced" && !["first", "return"].includes(sit)) return "";
    const s = S(m), z = ZAD.pick(sit, TODAY, s.zshift); if (!z || s.hiddenZ.has(z.id)) return "";
    const open = ui.local.zmenu, saved = s.saved.has(z.id), mid = "c-zmenu";
    return `<div class="c-zad" role="note" aria-label="${L("زاد الحافظ", "Zad al-Hafiz")}">` +
      `<p class="c-zad-t"><span class="c-zad-k">${L("زاد", "Zād")}</span>${esc(ZAD.fill(L(z.ar, z.en), zadVars(m, lv)))}</p>` +
      `<button type="button" class="c-icon-btn" data-act="zmenu" aria-expanded="${!!open}" aria-controls="${mid}" aria-label="${L("خيارات الرسالة", "Message options")}">${ic("more")}</button>` +
      (open ? `<div class="c-zad-menu" id="${mid}">` + btn("zad-another", L("رسالة تانية", "Another message"), {icon: "shuffle", cls: "c-q"}) +
        btn("zad-save", saved ? L("محفوظة في زاد", "Saved to Zād") : L("احفظها", "Save"), {icon: saved ? "saved" : "save", cls: "c-q", pressed: saved}) +
        go("zad", L("المكتبة والمصدر", "Library and source"), {icon: "book", cls: "c-q"}) +
        btn("zad-reduce", L("قلّل الرسائل", "Fewer messages"), {icon: "minus", cls: "c-q"}) + btn("zad-hide", L("اخفي", "Hide"), {icon: "eyeoff", cls: "c-q"}) +
        `<p class="c-fine">${L("مسودة للتجربة، مش من الكتالوج المعتمد", "An illustrative draft, not the approved catalogue")}</p></div>` : "") + `</div>`;
  }
  function zadDone(m, ui){
    if (ui.state.m !== "full") return "";
    const z = ZAD.pick("done", TODAY, S(m).zshift); return z ? `<span class="c-zad-done">${esc(ZAD.fill(L(z.ar, z.en), zadVars(m)))}</span>` : "";
  }

  /* ---------- وردي: the "now" strip, the one dark surface on the screen ---------- */
  function sessionFacts(e, m, strip){
    const out = [];
    if (e.status === "partial" && strip) out.push(cnt(e.ayahs, "ayah"));
    else if (e.status === "partial") out.push(L(`اتأكد ${N(Q.count(e.done))} من ${N(e.ayahs)} آية`, `${N(Q.count(e.done))} of ${N(e.ayahs)} ayahs confirmed`));
    else out.push(cnt(e.ayahs, "ayah"));
    if (e.pages >= 1) out.push(pgN(Math.round(e.pages * 10) / 10));
    if (e.track === "manzil" && e.cyc) out.push(L(`الدورة ${e.cyc}`, `cycle ${e.cyc}`));
    if (e.track === "sabqi" && e.items) out.push(cnt(e.items.length, "item"));
    return out;
  }
  function startLabel(e){ return e.status === "partial" && e.resume ? L(`كمّل من الآية ${e.resume[1]}`, `Continue from ayah ${e.resume[1]}`) : L("ابدأ", "Start"); }
  const startScreen = e => (e.track === "sabaq" ? "guided" : e.teacher && e.kind === "recite" ? "recite" : "mushaf");
  function nowStrip(m, ui, lv){
    const e = lv.now, f = lv.flags;
    const shell = (cls, inner) => `<section class="c-now ${cls}"${cls === "dark" ? ` style="--c-star:${esc(K.STAR)}"` : ""} aria-labelledby="c-now-h">${inner}</section>`;
    if (f.first) return shell("dark", `<p class="c-now-k">${L("أول مرة هنا", "First time here")}</p><h2 class="c-now-p c-now-p-s" id="c-now-h">${L("هنا هتلاقي كل يوم: تحفظ إيه، تراجع إيه، ومن أنهي آية بالظبط.", "Each day you will find here what to memorize, what to revise, and the exact ayah to start from.")}</h2>` +
      `<p class="c-now-f">${L("ابدأ بتسجيل اللي حافظه، وبعدين اعمل خطة على مقاسك.", "Start by recording what you know, then make a plan that fits you.")}</p>` +
      `<div class="c-now-a">${go("hifz", L("سجّل محفوظك", "Record what you know"), {cls: "c-onDark"})}${go("builder", L("اعمل خطة", "Make a plan"), {cls: "c-onDark-q", local: {mode: "start"}})}</div>`);
    if (f.noPlan) return shell("dark", `<p class="c-now-k">${L("محفوظك", "What you know")}</p><h2 class="c-now-p" id="c-now-h">${L(`${cnt(m.totals.juzFull, "juz")} كاملة`, `${N(m.totals.juzFull)} complete juz`)} <span class="c-now-sub">${L(`${N(m.totals.ayahs)} آية`, `${N(m.totals.ayahs)} ayahs`)}</span></h2>` +
      `<p class="c-now-f">${L("مفيش خطة مراجعة لسه. خطة صغيرة بتخلّي المحفوظ يرجعلك بانتظام.", "No revision plan yet. A small plan brings what you know back to you regularly.")}</p>` +
      `<div class="c-now-a">${go("builder", L("اعمل خطة مراجعة", "Make a revision plan"), {cls: "c-onDark", local: {mode: "firm"}})}</div>`);
    if (!e){
      if (f.done || lv.today.length && lv.today.every(x => x.status === "done")){
        const t = m.tomorrow[0];
        return shell("paper", `<p class="c-now-k c-ok">${ic("check")}${L("خلّصت ورد النهارده", "Today's portion is done")}</p>` +
          `<h2 class="c-now-p c-now-p-s" id="c-now-h">${t ? L("بكرة تبدأ من ", "Tomorrow begins at ") + pas(t.ranges) : L("مفيش جلسات بكرة في خطتك", "No sessions tomorrow in your plan")}</h2>` +
          `<p class="c-now-f">${t ? `${trackName(t.track)} · ${tt(m.titles[t.plan])}` : ""}</p>` +
          `<div class="c-now-a">${btn("tight", L("جلسة زيادة", "An extra session"), {cls: "c-link", exp: !!ui.local.tight, ctl: "c-tight"})}</div>`);
      }
      return shell("paper", `<p class="c-now-k">${L("يوم راحة", "Rest day")}</p><h2 class="c-now-p c-now-p-s" id="c-now-h">${L("النهارده يوم راحة في خطتك", "Today is a rest day in your plan")}</h2>` +
        `<div class="c-now-a">${btn("tight", L("مراجعة خفيفة", "A light revision"), {cls: "c-link", exp: !!ui.local.tight, ctl: "c-tight"})}</div>`);
    }
    const pos = lv.all.indexOf(e) + 1, tn = e.teacher ? "teacher" : e.track;
    const ret = f.returning && !Object.keys(S(m).done).length;
    const k = ret ? L("نكمل من آخر موضع وقفت عنده", "We continue from where you stopped") : `${S(m).justDone ? L("اللي بعدها", "Next") : e.status === "partial" ? L("كمّل اللي بدأته", "Pick up where you left off") : L("الآن", "Now")} · ${trackName(tn)}`;
    const conf = e.status === "partial" ? `<p class="c-now-c">${L("اتأكد ", "Confirmed ")}${pas(e.done)}${L(" · فاضل ", " · open ")}${pas(Q.subtract(e.ranges, e.done))}</p>` : "";
    return shell("dark", `<div class="c-now-top"><p class="c-now-k">${k}</p><p class="c-now-pos">${L(`${pos} من ${lv.all.length}`, `${pos} of ${lv.all.length}`)}</p></div>` +
      `<h2 class="c-now-p" id="c-now-h">${pas(e.ranges)}</h2>${conf}` +
      `<p class="c-now-f">${sessionFacts(e, m, true).map(esc).join(" · ")}${e.min ? " · " + estL(e.min) : ""}${e.amt ? ` · <span class="c-now-lite">${L("يوم أخف", "lighter day")}</span>` : ""}</p>` +
      `<div class="c-now-a">${go(startScreen(e), startLabel(e), {cls: "c-onDark c-wide", icon: e.status === "partial" ? "resume" : "play", local: {sid: e.id}, k: "now"})}` +
      `<button type="button" class="c-btn c-onDark-q c-only-narrow" data-act="sel" data-k="${esc(e.id)}" aria-expanded="${ui.local.sel === e.id}">${L("التفاصيل", "Details")}</button></div>` +
      (ui.local.sel === e.id ? `<div class="c-now-more c-only-narrow">${rowMore(e, m, true)}</div>` : ""));
  }

  /* ---------- the queue ---------- */
  function statusGlyph(e, i){
    if (e.status === "done") return `<span class="c-st c-st-done">${ic("check", L("اتأكدت", "confirmed"), 16)}</span>`;
    if (e.status === "partial") return `<span class="c-st c-st-part" role="img" aria-label="${L("اتأكد جزء", "partly confirmed")}"><i></i></span>`;
    if (e.teacher) return `<span class="c-st c-st-teach">${ic("teacher", L("من المحفظ", "from your teacher"), 16)}</span>`;
    return `<span class="c-st" role="img" aria-label="${L(`رقم ${i} في الترتيب`, `number ${i} in order`)}">${i}</span>`;
  }
  function rowMore(e, m, dark){
    const st = e.p ? m.st[e.p.id] : null, bits = [];
    bits.push(`<li><span>${L("الحدود", "Boundaries")}</span><b>${L("من ", "from ")}${bdi(gLabel(Q.normalize(e.ranges)[0][0]))}${L(" لحد ", " to ")}${bdi(gLabel(Q.normalize(e.ranges).slice(-1)[0][1]))}</b></li>`);
    bits.push(`<li><span>${L("في المصحف", "In the Mushaf")}</span><b>${pageTxt(e.ranges)}</b></li>`);
    if (st && st.left !== undefined) bits.push(`<li><span>${L("الخطة", "Plan")}</span><b>${L(`فاضل ${cnt(st.left, "session")}`, `${cnt(st.left, "session")} left`)}${st.end ? L(` · تخلص ${dS(st.end)}`, ` · ends ${dS(st.end)}`) : ""}</b></li>`);
    if (e.items) bits.push(`<li><span>${L("المقاطع", "Passages")}</span><b>${e.items.map(i => `${pas(i.r)} <small>(${L(`مراجعة ${i.n} من ${i.need}`, `review ${i.n} of ${i.need}`)})</small>`).join("، ")}</b></li>`);
    if (e.note) bits.push(`<li><span>${L("ملاحظة", "Note")}</span><b>${esc(e.note)}</b></li>`);
    return `<ul class="c-kv${dark ? " c-kv-dark" : ""}" role="list">${bits.join("")}</ul>`;
  }
  function row(e, i, m, ui, lv){
    const sel = ui.local.sel === e.id, tn = e.teacher ? "teacher" : e.track;
    const facts = e.status === "done" ? [L("اتأكدت كلها", "all confirmed")] : sessionFacts(e, m);
    const lite = e.amt ? `<span class="c-flag">${L("يوم أخف", "lighter day")}</span>` : "";
    const action = e.status === "done" ? `<span class="c-done-t">${L("تم", "Done")}</span>` :
      go(startScreen(e), e.status === "partial" ? L("كمّل", "Continue") : L("ابدأ", "Start"), {cls: "c-q c-row-go", icon: e.status === "partial" ? "resume" : "play", local: {sid: e.id}, k: "go-" + e.id});
    return `<li class="c-row${sel ? " is-sel" : ""}${e.status === "done" ? " is-done" : ""}">` + statusGlyph(e, i) +
      `<button type="button" class="c-row-main" data-act="sel" data-k="${esc(e.id)}" aria-pressed="${sel}">` +
      `<span class="c-row-k">${tmark(tn)}<span class="c-row-pl">${esc(tt(e.title))}</span></span>` +
      `<span class="c-row-p">${pas(e.ranges)}</span>` +
      `<span class="c-row-f">${facts.map(esc).join(" · ")}${e.min && e.status !== "done" ? " · " + est(e.min) : ""}${e.note ? " · " + esc(e.note) : ""}</span>${lite}</button>` +
      action + (sel ? `<div class="c-row-more c-only-narrow">${rowMore(e, m)}</div>` : "") + `</li>`;
  }
  /* what is different about today (a lighter amount, new memorization paused), said once, next to the strip */
  function dayNote(m, ui, lv){
    const out = [];
    lv.today.filter(e => e.amt && e.p).forEach(e => out.push(`<li>${ic("minus")}<p>${L(`يوم أخف في «${tt(titleOf(m, e.p))}»: ${cnt(e.amt.n, e.amt.unit)} بدل ${cnt(e.p.amount, e.p.unit)}. بكرة يرجع لمقداره.`, `A lighter day in “${tt(titleOf(m, e.p))}”: ${cnt(e.amt.n, e.amt.unit)} instead of ${cnt(e.p.amount, e.p.unit)}. Tomorrow it returns to its amount.`)}</p></li>`));
    lv.plans.filter(p => p.track === "sabaq" && p.state === "paused").forEach(p => out.push(`<li>${ic("pause")}<p>${L(`«${tt(titleOf(m, p))}» متوقف مؤقتًا؛ الربط والمراجعة مكملين.`, `“${tt(titleOf(m, p))}” is paused; linking and revision go on.`)}</p>${btn("tight-apply", L("استأنف", "Resume"), {cls: "c-link", k: "resume|"})}</li>`));
    return out.length ? `<ul class="c-daynote" role="list">${out.join("")}</ul>` : "";
  }
  function justDoneLine(m, ui){
    const j = S(m).justDone; if (!j) return "";
    return `<div class="c-justdone" role="status">${ic("check")}<p><b>${pas(j.ranges)}</b> ${j.isNew && j.inv ? L("اتسجّلت واتضافت لمحفوظي.", "is recorded and added to your memorization.") : L("اتسجّلت.", "is recorded.")} ${zadDone(m, ui)}</p>${btn("undo-confirm", L("تراجع", "Undo"), {cls: "c-link", icon: "undo"})}</div>`;
  }
  function queue(m, ui, lv){
    if (!lv.all.length) return "";
    const rest = lv.open.filter(e => e !== lv.now), done = lv.all.filter(e => e.status === "done");
    const nDone = lv.all.filter(e => e.status === "done").length, total = dayMin(lv.all);
    const head = `<div class="c-q-h"><p class="c-q-prog">${L(`اتأكد ${N(nDone)} من ${cnt(lv.all.length, "session")} النهارده`, `${N(nDone)} of ${cnt(lv.all.length, "session")} confirmed today`)}</p>` +
      (total ? `<p class="c-q-tot">${nDone ? L(`فاضل حوالي ${N(total)} دقيقة`, `about ${N(total)} min left`) : L(`النهارده حوالي ${N(total)} دقيقة`, `about ${N(total)} min today`)} <small>${L("(تقديري)", "(estimate)")}</small></p>` : "") + `</div>`;
    const idx = e => lv.all.indexOf(e) + 1;
    return `<div class="c-queue">${head}${justDoneLine(m, ui)}${nowStrip(m, ui, lv)}${dayNote(m, ui, lv)}${recovery(m, ui, lv)}` +
      (rest.length ? `<h2 class="c-h3">${L("بعدها", "After that")}</h2><ol class="c-rows" role="list">${rest.map(e => row(e, idx(e), m, ui, lv)).join("")}</ol>` : "") +
      tight(m, ui, lv) +
      (done.length ? `<h2 class="c-h3">${L("اتأكد النهارده", "Confirmed today")}</h2><ol class="c-rows c-rows-done" role="list">${done.map(e => row(e, idx(e), m, ui, lv)).join("")}</ol>` : "") + `</div>`;
  }

  /* ---------- short on time: one quiet control, each choice previewed through the engine ---------- */
  function tightOptions(m, lv){
    const out = [], ctx = lv.ctx, s = S(m), act = lv.plans.filter(p => p.state === "active");
    const liteOf = x => { if (!x.p || x.status !== "planned" || x.p.amount < 2) return null; const n = Math.max(1, Math.ceil(x.p.amount / 2)), r = P.materialize(x.p, ctx, TODAY, {amount: n, now: NOW});
      return r && Q.count(r.ranges) < Q.count(x.ranges) ? {n, rec: r} : null; };
    /* once applied, the choice stays listed (with its undo); its "instead of" is the plan's full amount for today */
    const applied = s.lite && !s.small ? lv.today.find(x => x.p && x.p.id === s.lite.plan) : null;
    const e = applied || (lv.flags.done ? null : [lv.now].concat(lv.open).find(x => x && liteOf(x)));
    if (e){
      const p = e.p, lt = applied ? {n: s.lite.n, rec: e} : liteOf(e), full = applied ? m.today.find(x => x.plan === p.id) || e : e;
      out.push({id: "lite", title: L("يوم أخف", "A lighter day"),
        what: L(`${K.range(lt.rec.ranges)} بدل ${K.range(full.ranges)}، النهارده بس. بكرة ترجع ${cnt(p.amount, p.unit)}.`, `${K.range(lt.rec.ranges)} instead of ${K.range(full.ranges)}, today only. Tomorrow returns to ${cnt(p.amount, p.unit)}.`), arg: p.id + ":" + lt.n});
    }
    const sabaq = lv.plans.filter(p => p.track === "sabaq");
    if (sabaq.some(p => p.state === "active")){
      const plans2 = lv.plans.map(p => p.track === "sabaq" ? Object.assign({}, p, {state: "paused"}) : p);
      const a = P.load(act, ctx, {days: 1})[0], b = P.load(plans2.filter(p => p.state === "active"), ctx, {days: 1})[0];
      const newToday = lv.today.filter(x => x.track === "sabaq").map(x => K.range(x.ranges)).join(L("، ", ", "));
      out.push({id: "pause", title: L("إيقاف الحفظ الجديد", "Pause new memorization"),
        what: L(`${newToday ? newToday + " تستنى لحد ما ترجّعه" : "الحفظ الجديد يستنى"}؛ الربط والمراجعة مكملين. اليوم يبقى حوالي ${N(b.min)} د بدل ${N(a.min)} (تقديري).`,
          `${newToday ? newToday + " waits until you resume" : "New memorization waits"}; linking and revision go on. Today becomes about ${N(b.min)} min instead of ${N(a.min)} (estimate).`)});
    } else if (sabaq.some(p => p.state === "paused")){
      const plans2 = lv.plans.map(p => p.track === "sabaq" ? Object.assign({}, p, {state: "active"}) : p), back = P.day(plans2, ctx).filter(x => x.track === "sabaq");
      out.push({id: "resume", title: L("استأنف الحفظ الجديد", "Resume new memorization"), what: back.length ? L(`${K.range(back[0].ranges)} يرجع لطابور النهارده.`, `${K.range(back[0].ranges)} comes back to today's queue.`) : L("يرجع من بكرة.", "It comes back from tomorrow.")});
    }
    const man = act.find(p => p.track === "manzil"), me = man && lv.today.find(x => x.plan === man.id);
    if (man && me && me.status === "planned" && !lv.flags.done){
      const n = man.unit === "ayah" ? Math.max(1, Math.ceil(man.amount / 4)) : 1, rec = n < man.amount ? P.materialize(man, ctx, TODAY, {amount: n, now: NOW}) : null;
      if (rec) out.push({id: "small", title: L("مراجعة صغيرة بس", "Only a small revision"), what: L(`${K.range(rec.ranges)} بس. باقي الطابور يفضل زي ما هو، وتكمّل منه في يومه الجاي.`, `Only ${K.range(rec.ranges)}. The rest of the queue stays as it is, and continues on its next day.`), arg: man.id + ":" + n});
    }
    if (lv.flags.done || !lv.today.length && act.length){
      const p = act.find(x => x.track === "manzil") || act[0], rec = p && P.materialize(p, ctx, TODAY, {extra: true, force: true, now: NOW});
      if (rec) out.push({id: "extra", title: L("جلسة زيادة", "An extra session"), what: L(`${K.range(rec.ranges)} من «${tt(titleOf(m, p))}». مش بتغيّر خطة بكرة إلا بالمقدار اللي تأكده.`, `${K.range(rec.ranges)} from “${tt(titleOf(m, p))}”. It changes tomorrow only by what you confirm.`), arg: p.id});
    }
    return out;
  }
  function tight(m, ui, lv){
    const opts = tightOptions(m, lv); if (!opts.length) return "";
    const s = S(m), open = !!ui.local.tight, applied = s.small ? "small" : s.lite ? "lite" : s.pausedNew === true ? "pause" : s.extra ? "extra" : null;
    const label = lv.flags.done ? L("عايز تزوّد؟", "Want to add more?") : L("وقتي ضيق النهارده", "Short on time today");
    return `<div class="c-tight${open ? " is-open" : ""}"><button type="button" class="c-tight-b" data-act="tight" aria-expanded="${open}" aria-controls="c-tight">${ic("clock")}<span>${label}</span>` +
      (applied ? `<em class="c-applied-t">${L("اتطبّق: ", "Applied: ")}${({lite: L("يوم أخف", "a lighter day"), small: L("مراجعة صغيرة", "a small revision"), pause: L("الحفظ الجديد متوقف", "new memorization paused"), extra: L("جلسة زيادة", "an extra session")})[applied]}</em>` : `<em>${L("شوف كل اختيار هيغيّر إيه", "see what each choice changes")}</em>`) + `${ic("chev")}</button>` +
      (open ? `<ul class="c-tight-l" id="c-tight" role="list">` + opts.map(o => `<li><div><b>${o.title}</b><p>${esc(o.what)}</p></div>` +
        (applied === o.id ? btn("tight-undo", L("رجّعها", "Undo"), {cls: "c-q", k: o.id, icon: "undo"}) : btn("tight-apply", L("طبّق", "Apply"), {cls: "c-q", k: o.id + "|" + (o.arg || "")})) + `</li>`).join("") +
        `</ul>` : "") + `</div>`;
  }

  /* ---------- the reading lane: independent of memorization and revision ---------- */
  function readingLane(m, ui){
    const r = m.reading, s = S(m), today = s.readToday !== null ? s.readToday : r.readToday, juz = Q.unitOf(Q.PAGE_START[r.page - 1]).juz, id = "c-read-h";
    const facts = [L(`علامة الختمة: صفحة ${r.page}`, `Khatma bookmark: page ${r.page}`) + L(` · الجزء ${juz}`, ` · juz ${juz}`)];
    if (r.goal) facts.push(L(`الورد ${cnt(r.goal, "page")} · قريت ${N(today)} النهارده`, `goal ${cnt(r.goal, "page")} · read ${N(today)} today`));
    else facts.push(L("مفيش ورد يومي محدد", "No daily reading goal set"));
    if (r.target) facts.push(L(`هدف الختمة ${dS(r.target)}`, `khatma target ${dS(r.target)}`));
    if (r.khatmas) facts.push(L(`ختمات: ${r.khatmas}`, `khatmas: ${r.khatmas}`));
    return `<section class="c-read" aria-labelledby="${id}"><div class="c-sec-h"><h2 class="c-h2" id="${id}">${K.track("read")}</h2><span class="c-sec-aside">${L("مستقل عن الحفظ والمراجعة", "Separate from memorization and revision")}</span></div>` +
      `<p class="c-read-f">${facts.map(esc).join(" · ")}</p><div class="c-read-a">${go("mushaf", L(`افتح المصحف عند صفحة ${r.page}`, `Open the Mushaf at page ${r.page}`), {cls: "c-q", icon: "book", local: {read: 1}})}` +
      `<div class="c-step" role="group" aria-label="${L("صفحات قريتها النهارده", "Pages read today")}">${btn("read-minus", "", {cls: "c-icon-btn", icon: "minus", aria: L("صفحة أقل", "One page less"), dis: today <= 0})}<output>${N(today)} <small>${L("ص النهارده", "p today")}</small></output>${btn("read-plus", "", {cls: "c-icon-btn", icon: "plus", aria: L("صفحة كمان", "One page more")})}</div></div></section>`;
  }

  /* ---------- below the fold: the week, facts, suggestions ---------- */
  function weekList(m, lv){
    if (!m.week.length) return "";
    const max = Math.max(1, ...m.week.map(d => d.min)), heavy = P.METHOD.heavyPages;
    const rows = m.week.map((d, k) => `<li class="${k === 0 ? "is-today" : ""}"><span class="c-wk-d">${k === 0 ? L("النهارده", "Today") : esc(dWs(d.day))}</span>` +
      `<span class="c-wk-bar" aria-hidden="true"><i style="inline-size:${Math.round(d.min / max * 100)}%"></i></span>` +
      `<span class="c-wk-v">${d.min ? L(`حوالي ${N(d.min)} د`, `~${N(d.min)} min`) : L("مفيش", "nothing")}${d.plans.length ? ` · ${cnt(d.plans.length, "session")}` : ""}${d.pages > heavy ? ` · <b>${L("حمل كبير", "heavy")}</b>` : ""}</span></li>`).join("");
    return sec(L("الأسبوع ده", "This week"), `<ol class="c-week" role="list">${rows}</ol>`, {hid: hid("wk"), aside: L("الدقايق تقديرية، من خطتك", "minutes are estimates, from your plans"), cls: "c-sec-week"});
  }
  function factLines(m, lv){
    const out = [], titleId = id => tt(titleOf(m, lv.plans.find(p => p.id === id) || m.plans.find(p => p.id === id)));
    if (!lv.flags.returning) m.missed.forEach(p => out.push({icon: "calendar", t: L(`«${tt(titleOf(m, p))}»: ${cnt(m.st[p.id].missed, "day")} في آخر 30 يوم من غير جلسة متأكدة. بنكمّل من أول مقطع مفتوح.`,
      `“${tt(titleOf(m, p))}”: ${cnt(m.st[p.id].missed, "day")} in the last 30 without a confirmed session. We continue from the first open passage.`), go: ["plans", {plan: p.id}]}));
    m.overlaps.forEach(o => out.push({icon: "link", t: o.kind === "intended" ? L(`«${titleId(o.a)}» و«${titleId(o.b)}» فيهم نفس ${cnt(o.ayahs, "ayah")}: ربط ومراجعة لنفس المقطع، ده مقصود.`, `“${titleId(o.a)}” and “${titleId(o.b)}” share ${cnt(o.ayahs, "ayah")}: linking and revising the same passage is intended.`) :
      L(`«${titleId(o.a)}» و«${titleId(o.b)}» بيتداخلوا في ${cnt(o.ayahs, "ayah")}.`, `“${titleId(o.a)}” and “${titleId(o.b)}” overlap in ${cnt(o.ayahs, "ayah")}.`), go: ["plans"]}));
    checks(m).forEach(c => out.push(c));
    if (!out.length) return "";
    return sec(L("حقايق تهمّك", "Worth knowing"), `<ul class="c-facts" role="list">${out.map((f, i) => `<li>${ic(f.icon)}<p>${esc(f.t)}</p>` +
      (f.act ? btn(f.act[0], f.actL, {cls: "c-link", k: f.act[1]}) : f.go ? go(f.go[0], L("خطتي", "Plans"), {cls: "c-link c-fact-go", local: f.go[1], k: "f" + i}) : "") + `</li>`).join("")}</ul>`, {hid: hid("fx")});
  }
  function checks(m){
    if (m._checks) return m._checks;
    const act = m.plans.filter(p => p.state === "active"), out = [];
    act.forEach(p => { const c = P.check(p, m.ctx, activeOthers(m.plans, p.id));
      c.warnings.forEach(w => { if (w.code === "heavy-day") out.push({icon: "flag", t: L(`«${tt(titleOf(m, p))}»: ${cnt(w.n, "day")} في الأسبوعين الجايين حملهم كبير.`, `“${tt(titleOf(m, p))}”: ${cnt(w.n, "day")} in the next two weeks are heavy.`), go: ["plans"]});
        if (w.code === "end-not-met") out.push({icon: "flag", t: L(`«${tt(titleOf(m, p))}» هتخلص بعد التاريخ اللي حددته.`, `“${tt(titleOf(m, p))}” will finish after the date you set.`), go: ["plans"]}); }); });
    return (m._checks = out.filter((x, i, a) => a.findIndex(y => y.t === x.t) === i));
  }
  const REASON = {again: ["قلت: أحتاج مراجعته مرة أخرى", "You said: review it again"], "firm-up": ["قلت: يحتاج تثبيت", "You said: needs firming up"], forgot: ["علّمت: نسيان", "You marked: forgetting"], similar: ["علّمت: تشابه آيات", "You marked: similar verses"]};
  function suggestions(m, ui, lv){
    const s = S(m), list = m.suggestions.filter((x, i) => !s.dismissed.has(i) && !s.queued.has(i)); if (!list.length && !s.queued.size) return "";
    const more = ui.local.sugAll, shown = more ? list : list.slice(0, 2), sab = lv.plans.find(p => p.track === "sabqi" && p.state === "active");
    const items = shown.map(x => { const i = m.suggestions.indexOf(x);
      return `<li><div><p class="c-sug-p">${pas(x.r)}</p><p class="c-sug-r">${L(REASON[x.reason][0], REASON[x.reason][1])} · ${esc(relDay(x.day))}</p></div><div class="c-sug-a">` +
        (sab ? btn("sug-add", L("أضف للتثبيت", "Add to consolidation"), {cls: "c-q", k: i}) : go("builder", L("اعمل خطة تثبيت", "Make a consolidation plan"), {cls: "c-q", local: {mode: "memrev"}, k: "sb" + i})) +
        btn("sug-no", L("مش دلوقتي", "Not now"), {cls: "c-link c-sug-no", k: i, aria: L(`مش دلوقتي: شيل اقتراح ${K.range(x.r)}`, `Not now: dismiss the suggestion for ${K.range(x.r)}`)}) + `</div></li>`; }).join("");
    return sec(L("اقتراحات من ملاحظاتك", "Suggestions from your notes"), (s.queued.size ? `<p class="c-fine">${L(`اتضاف ${cnt(s.queued.size, "item")} لطابور التثبيت`, `${cnt(s.queued.size, "item")} added to the consolidation queue`)}</p>` : "") +
      `<ul class="c-sug" role="list">${items}</ul>` + (list.length > 2 ? btn("sug-all", more ? L("أقل", "Fewer") : L(`كمان ${list.length - 2}`, `${list.length - 2} more`), {cls: "c-link", exp: !!more}) : "") +
      `<p class="c-fine">${L("مجرد عرض، مش بيتطبّق لوحده.", "Only an offer; nothing is applied by itself.")}</p>`, {hid: hid("sg")});
  }

  /* ---------- missed days: a calm recovery list with a preview of each choice ---------- */
  function recovery(m, ui, lv){
    if (!lv.flags.returning || Object.keys(S(m).done).length) return "";
    const ids = m.missed.map(p => p.id), cur = ui.local.rp && ids.includes(ui.local.rp) ? ui.local.rp : ids[0], p = lv.plans.find(x => x.id === cur) || m.plans.find(x => x.id === cur); if (!p) return "";
    const ctx = lv.ctx, others = activeOthers(lv.plans, p.id), base = P.preview(p, p, ctx, others), chosen = S(m).planOv[p.id] ? S(m).recMode : null;
    const nextSat = (() => { let d = P.addDays(TODAY, 1); while (P.weekday(d) !== 6) d = P.addDays(d, 1); return d; })();
    const modes = [["continue", L("كمّل من آخر موضع", "Continue from where you stopped"), {}], ["redistribute", L("وزّع على الأيام الجاية", "Spread over the coming days"), {}],
      ["lighten", L("خفّف أسبوع", "Lighten for a week"), {days: 7}], ["reschedule", L("ابدأ من السبت", "Restart on Saturday"), {start: nextSat}], ["pause", L("أوقف مؤقتًا", "Pause for now"), {}]];
    const lines = modes.map(([mode, label, opt]) => {
      let what, dis = false;
      if (mode === "redistribute" && !p.end){ what = L("مش متاحة: الخطة مالهاش تاريخ نهاية تتوزّع عليه.", "Not available: the plan has no end date to spread over."); dis = true; }
      else if (mode === "pause") what = L("الخطة تقف لحد ما ترجّعها. اللي اتراجع محفوظ، ومفيش حاجة بتضيع.", "The plan waits until you resume it. Everything confirmed is kept; nothing is lost.");
      else { const q = P.recover(p, ctx, mode, opt), pv = P.preview(p, q, ctx, others), a = pv.after;
        const first = a && a.first ? K.range(a.first.ranges) : "";
        what = mode === "continue" ? L(`تبدأ النهارده من ${first}. آخر الدورة ${a.end ? dS(a.end) : "—"}.`, `Starts today at ${first}. The pass ends ${a.end ? dS(a.end) : "—"}.`) :
          mode === "lighten" ? L(`${cnt(q.lite.amount, p.unit)} بدل ${cnt(p.amount, p.unit)} لحد ${dS(q.lite.to)}. آخر الدورة يبقى ${a.end ? dS(a.end) : "—"}.`, `${cnt(q.lite.amount, p.unit)} instead of ${cnt(p.amount, p.unit)} until ${dS(q.lite.to)}. The pass then ends ${a.end ? dS(a.end) : "—"}.`) :
          L(`أول جلسة ${dW(q.start > TODAY ? q.start : TODAY)}: ${first}. آخر الدورة ${a.end ? dS(a.end) : "—"}.`, `First session ${dW(q.start > TODAY ? q.start : TODAY)}: ${first}. The pass ends ${a.end ? dS(a.end) : "—"}.`); }
      const on = (chosen || "continue") === mode;
      return `<li class="${on ? "is-on" : ""}"><div><b>${label}${mode === "continue" ? ` <small>${L("(الافتراضي)", "(default)")}</small>` : ""}</b><p>${esc(what)}</p></div>` +
        (dis ? "" : btn("rec-pick", on ? L("مختار", "Chosen") : L("اختار", "Choose"), {cls: on ? "c-q is-on" : "c-q", k: p.id + "|" + mode + "|" + JSON.stringify(opt), pressed: on})) + `</li>`; }).join("");
    const pick = ids.length > 1 ? `<div class="c-seg c-mtabs" role="group" aria-label="${L("الخطة", "Plan")}">${ids.map(id => btn("rec-plan", esc(tt(titleOf(m, m.plans.find(x => x.id === id)))), {k: id, pressed: id === cur})).join("")}</div>` : "";
    const opened = !!ui.local.recOpen, chosenL = modes.find(x => x[0] === (chosen || "continue"))[1];
    return `<section class="c-recover" aria-labelledby="c-rec-h"><h2 class="c-h3" id="c-rec-h">${L("مكانك محفوظ", "Your place is kept")}</h2>` +
      `<p class="c-fine">${L(`آخر جلسة متأكدة كانت ${dS(m.lastConfirmed)}. ${ids.length > 1 ? `في ${cnt(ids.length, "plan")}` : "في خطتك"} بنكمل من آخر موضع، إلا لو اخترت غير كده.`, `Your last confirmed session was on ${dS(m.lastConfirmed)}. ${ids.length > 1 ? `In ${ids.length} plans` : "In your plan"} we continue from where you stopped unless you choose otherwise.`)}` +
      (chosen && chosen !== "continue" ? ` <b>${L("اخترت: ", "Chosen: ")}${chosenL}</b>` : "") + `</p>` +
      `<button type="button" class="c-tight-b" data-act="rec-open" aria-expanded="${opened}" aria-controls="c-rec-b">${ic("resume")}<span>${L("طرق تانية للرجوع", "Other ways to come back")}</span><em>${L("كل اختيار بيوريك هيغيّر إيه", "each shows what it changes")}</em>${ic("chev")}</button>` +
      (opened ? `<div id="c-rec-b">${pick}<ul class="c-tight-l c-rec-l" role="list">${lines}</ul></div>` : "") + `</section>`;
  }

  /* ---------- desktop panes: the session preview and the plan inspector ---------- */
  const STEPS = {
    new: [["استمع للآية", "Listen to the ayah"], ["كرّرها", "Repeat it"], ["سمّعها من غير ما تبص", "Recite it without looking"], ["اربطها باللي قبلها", "Link it to the one before"]],
    revise: [["اقرأ المقطع من حفظك", "Recite the passage from memory"], ["افتح النص لما تحتاج", "Open the text when you need it"], ["علّم الآيات اللي وقفت فيها", "Mark the ayahs where you stopped"], ["سجّل اللي خلصته", "Record what you finished"]],
    consolidate: [["سمّع كل مقطع مرة", "Recite each passage once"], ["اربط آخره بأول اللي بعده", "Link each end to the next start"], ["علّم الصعب", "Mark what was hard"], ["سجّل اللي خلصته", "Record what you finished"]],
    recite: [["سمّع للمحفظ", "Recite to your teacher"], ["خد ملاحظته على آيات بعينها", "Take his notes on exact ayahs"], ["سجّل اللي خلصته", "Record what you finished"]]
  };
  function previewPane(m, ui, lv){
    const e = lv.all.find(x => x.id === ui.local.sel) || lv.now || lv.all[0];
    if (!e) return `<div class="c-pane-empty"><h2 class="c-h2">${L("إزاي بيشتغل وردي", "How your daily portion works")}</h2>` +
      `<ol class="c-howto" role="list">${[["الربط", "Linking", "المحفوظ الحديث، كام يوم ورا بعض", "recent passages, a few days in a row"], ["المراجعة", "Revision", "المحفوظ القديم في دورة بتتكرر", "older memorization in a repeating cycle"], ["الحفظ الجديد", "New", "مقدار صغير كل يوم، من آية بعينها", "a small amount a day, from an exact ayah"], ["التلاوة", "Reading", "الختمة زي ما هي، مستقلة", "your khatma as it is, separate"]].map(x => `<li><b>${L(x[0], x[1])}</b><span>${L(x[2], x[3])}</span></li>`).join("")}</ol></div>`;
    const tn = e.teacher ? "teacher" : e.track, first = Q.normalize(e.ranges)[0], [s1, a1] = Q.sa(first[0]), last = Math.min(first[1], first[0] + 1), a2 = Q.sa(last)[1];
    const steps = STEPS[e.kind] || STEPS.revise, reps = e.p && e.p.reps || 20;
    return `<div class="c-prev"><p class="c-prev-k">${tmark(tn)} <span>${esc(tt(e.title))}</span></p><h2 class="c-prev-p">${pas(e.ranges)}</h2>` +
      `<p class="c-prev-f">${[pageTxt(e.ranges), ...sessionFacts(e, m)].map(esc).join(" · ")}${e.min ? " · " + estL(e.min) : ""}</p>` +
      (e.status === "partial" ? `<p class="c-prev-c">${L("اتأكد ", "Confirmed ")}${pas(e.done)} · ${L("الجاية: الآية ", "next: ayah ")}${e.resume[1]}</p>` : "") +
      `<h3 class="c-h4">${L("أول المقطع", "Opening of the passage")}</h3><div class="c-prev-q" lang="ar" dir="rtl">${a1 === 1 && s1 !== 1 && s1 !== 9 ? K.basmala() : ""}<p class="qj-text c-qtext-s">${K.ayahs(s1, a1, a2, {})}</p></div>` +
      `<h3 class="c-h4">${L("خطوات الجلسة", "Steps")}</h3><ol class="c-steps" role="list">${steps.map((x, i) => `<li><span>${i + 1}</span>${L(x[0], x[1])}${e.kind === "new" && i === 1 ? ` <small>${L(`(${reps} مرة، تقدر تغيّرها)`, `(${reps} times, adjustable)`)}</small>` : ""}</li>`).join("")}</ol>` +
      (e.items ? `<h3 class="c-h4">${L("المقاطع في الربط", "Passages in this linking session")}</h3><ul class="c-mini" role="list">${e.items.map(i => `<li>${pas(i.r)} <span>${L(`مراجعة ${i.n} من ${i.need}`, `review ${i.n} of ${i.need}`)}</span></li>`).join("")}</ul>` : "") +
      `<p class="c-fine">${L("فتح الصفحة أو السماع أو الخطوات مش بيتسجّل. اللي بيتسجّل هو تأكيدك في الآخر.", "Opening the page, listening or stepping through records nothing. Only your confirmation at the end does.")}</p>` +
      `<div class="c-prev-a">${e.status === "done" ? `<p class="c-done-t">${ic("check")}${L("اتأكدت كلها", "All confirmed")}</p>` : go(startScreen(e), startLabel(e), {cls: "c-primary", icon: e.status === "partial" ? "resume" : "play", local: {sid: e.id}, k: "pv"})}` +
      go("mushaf", L("افتحها في المصحف", "Open in the Mushaf"), {cls: "c-q", icon: "book", local: {sid: e.id}, k: "pvm"}) + `</div></div>`;
  }
  function planFacts(m, p, lv){
    const st = P.status(p, lv ? lv.ctx : m.ctx), out = [];
    const mat = p.track === "sabqi" ? L("طابور المحفوظ الحديث", "the queue of recent passages") : p.inv ? L("محفوظك", "your memorization") : K.range(p.mem);
    const jz = p.track !== "sabqi" && !p.inv ? Q.coverage(p.mem, "juz").filter(c => c.state === "full").length : 0;
    out.push([L("المادة", "Material"), esc(mat) + (jz > 1 ? ` <small>(${cnt(jz, "juz")})</small>` : "")]);
    out.push([L("المقدار", "Amount"), `${cnt(p.amount, p.unit)} · ${esc(daysTxt(p.days))}`]);
    if (p.track === "sabqi") out.push([L("الطابور", "Queue"), L(`${cnt(st.items, "item")}، ${N(st.open)} مفتوح، ${N(st.overdue)} متأخر`, `${cnt(st.items, "item")}, ${N(st.open)} open, ${N(st.overdue)} overdue`)]);
    else {
      if (p.track === "manzil") out.push([L("الدورة", "Cycle"), L(`الدورة ${st.cycle}: اتراجع ${N(st.covered)} من ${N(st.eff)} آية`, `cycle ${st.cycle}: ${N(st.covered)} of ${N(st.eff)} ayahs revised`)]);
      if (p.track === "sabaq") out.push([L("التقدم", "Progress"), L(`اتحفظ ${N(st.covered)} من ${N(st.eff)} آية`, `${N(st.covered)} of ${N(st.eff)} ayahs memorized`) + (st.held ? ` <small>${L(`(${N(st.held)} محفوظة أصلًا ومش داخلة)`, `(${N(st.held)} already held, left out)`)}</small>` : "")]);
      out.push([L("فاضل", "Remaining"), L(`${N(st.remaining)} آية · ${cnt(st.left, "session")}`, `${N(st.remaining)} ayahs · ${cnt(st.left, "session")}`)]);
      if (st.end) out.push([p.track === "manzil" ? L("آخر الدورة", "Pass ends") : L("تخلص", "Ends"), esc(dW(st.end)) + (st.late ? ` <small>${L("(بعد التاريخ اللي حددته)", "(after the date you set)")}</small>` : "")]);
    }
    if (st.next && st.state === "active") out.push([st.next.day === TODAY ? L("النهارده", "Today") : L("الجاية", "Next"), pas(st.next.rec ? st.next.open : st.next.ranges) + (st.next.day !== TODAY ? ` <small>${esc(dS(st.next.day))}</small>` : "")]);
    if (st.missed) out.push([L("أيام من غير تأكيد", "Days without confirmation"), L(`${cnt(st.missed, "day")} في آخر 30 يوم (معلومة، مش حساب)`, `${cnt(st.missed, "day")} in the last 30 (a fact, not a penalty)`)]);
    if (p.state !== "active") out.push([L("الحالة", "State"), p.state === "paused" ? L("متوقفة", "Paused") : L("خلصت", "Ended")]);
    return out;
  }
  function inspector(m, ui, lv){
    const e = lv.all.find(x => x.id === ui.local.sel) || lv.now || lv.all[0];
    if (!e) return `<div class="c-insp-in"><h2 class="c-h2">${L("محفوظك", "Your memorization")}</h2>${hifzFacts(m, m.totals)}${go("hifz", L("افتح محفوظي", "Open My Memorization"), {cls: "c-q"})}</div>`;
    if (e.teacher) return `<div class="c-insp-in"><h2 class="c-h2">${L("مهمة من المحفظ", "Teacher's assignment")}</h2><dl class="c-dl"><div><dt>${L("النوع", "Kind")}</dt><dd>${kindName(e.kind)}</dd></div><div><dt>${L("المقطع", "Passage")}</dt><dd>${pas(e.ranges)}</dd></div>` +
      (e.note ? `<div><dt>${L("ملاحظة", "Note")}</dt><dd>${esc(e.note)}</dd></div>` : "") + `<div><dt>${L("خطة", "Plan")}</dt><dd>${L("من غير خطة؛ بتظهر يومها بس", "No plan; it shows on its day only")}</dd></div></dl>${go("plans", L("مهام المحفظ", "Teacher's assignments"), {cls: "c-q"})}</div>`;
    const p = e.p;
    return `<div class="c-insp-in"><p class="c-insp-k">${tmark(p.track)}</p><h2 class="c-h2">${esc(tt(titleOf(m, p)))}</h2><dl class="c-dl">${planFacts(m, p, lv).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` +
      `<div class="c-insp-a">${go("builder", L("عدّل", "Edit"), {cls: "c-q", icon: "edit", local: {edit: p.id}})}${go("plans", L("كل الخطط", "All plans"), {cls: "c-q", icon: "list"})}</div>` +
      `<p class="c-fine">${L("التعديل بيوريك المعاينة الأول، وعمره ما بيغيّر اللي اتأكد قبل كده.", "Editing shows a preview first and never changes what was already confirmed.")}</p></div>`;
  }
  function hifzFacts(m, t){
    return `<ul class="c-totals" role="list"><li><b>${N(t.juzFull)}</b><span>${L("جزء كامل", "complete juz")}</span></li><li><b>${N(t.juzPartial)}</b><span>${L("جزء جزئي", "partial juz")}</span></li>` +
      `<li><b>${N(t.surahFull)}</b><span>${L("سورة كاملة", "complete surahs")}</span></li><li><b>${N(t.ayahs)}</b><span>${L("آية من 6,236", "ayahs of 6,236")}</span></li></ul>`;
  }

  function screenWird(m, ui){
    const lv = live(m);
    const meta = `${esc(dW(TODAY))} · <span class="c-hijri">${esc(K.hijri(TODAY))}</span>`;
    const agenda = `<div class="c-agenda"><div class="c-ag-main">${zadLine(m, ui, lv)}${queue(m, ui, lv)}${lv.all.length ? "" : nowStrip(m, ui, lv) + recovery(m, ui, lv) + tight(m, ui, lv)}</div>` +
      `<div class="c-ag-side">${readingLane(m, ui)}${weekList(m, lv)}${factLines(m, lv)}${suggestions(m, ui, lv)}</div></div>`;
    const panes = `<section class="c-pane c-pane-prev" aria-label="${L("معاينة الجلسة", "Session preview")}">${previewPane(m, ui, lv)}</section>` +
      `<aside class="c-pane c-pane-insp" aria-label="${L("الخطة المختارة", "Selected plan")}">${inspector(m, ui, lv)}</aside>`;
    return area("wird", ui, {title: L("وردي", "My Daily Quran"), meta}, `<div class="c-wird">${agenda}${panes}</div>`);
  }

  /* ---------- محفوظي: the map and its selection inspector ---------- */
  const QUICK = [["last5", "آخر 5 أجزاء", "Last 5 juz", [26, 30]], ["last10", "آخر 10", "Last 10", [21, 30]], ["amma", "جزء عمّ", "Juz Amma", [30, 30]], ["tabarak", "جزء تبارك", "Juz Tabarak", [29, 29]], ["all", "الكل", "All 30", [1, 30]]];
  const juzItems = list => list.map(n => ({t: "juz", n}));
  function notesByJuz(m){
    if (m._nbj) return m._nbj; const out = {};
    for (let n = 1; n <= 30; n++){ const j = Q.juz(n); out[n] = {marks: m.marks.filter(x => Q.overlaps(x.r, j)).length, fb: m.sessions.filter(s => s.fb && s.fb !== "solid" && Q.overlaps(s.done, j)).length}; }
    return (m._nbj = out);
  }
  function totalsOf(m, inv){ if (inv === m.inv) return m.totals; const j = Q.coverage(inv, "juz"), s = Q.coverage(inv, "surah");
    return {juzFull: j.filter(c => c.state === "full").length, juzPartial: j.filter(c => c.state === "partial").length, surahFull: s.filter(c => c.state === "full").length, ayahs: Q.count(inv)}; }
  const STATE_L = {full: ["محفوظ", "Memorized"], partial: ["جزئي", "Partial"], none: ["غير مسجّل", "Not recorded"]};
  const STATE_S = {full: ["كامل", "whole"], partial: ["جزئي", "part"], none: ["", ""]};
  const stateIcon = st => st === "full" ? ic("check", null, 14) : st === "partial" ? `<i class="c-half" aria-hidden="true"></i>` : `<i class="c-empty" aria-hidden="true"></i>`;
  function juzMap(m, ui, inv, view){
    const cov = Q.coverage(inv, "juz"), sel = new Set(ui.local.selJ || []), nb = notesByJuz(m), focus = ui.local.jf || (sel.size ? [...sel][0] : 1);
    return `<div class="c-map" role="group" aria-label="${L("خريطة الأجزاء الثلاثين", "The 30-juz map")}" data-view="${view}">` + cov.map(c => {
      const on = sel.has(c.n), lab = L(STATE_L[c.state][0], STATE_L[c.state][1]);
      let sub = L(STATE_S[c.state][0], STATE_S[c.state][1]);
      if (view === "rev") sub = c.have ? (m.lastRev[c.n] ? esc(relDay(m.lastRev[c.n])) : L("مفيش", "none")) : "";
      if (view === "notes") sub = nb[c.n].marks || nb[c.n].fb ? L(`${N(nb[c.n].marks + nb[c.n].fb)} ملاحظة`, `${N(nb[c.n].marks + nb[c.n].fb)} notes`) : "";
      const aria = L(`الجزء ${c.n}: ${lab}${c.state === "partial" ? `، ${c.have} من ${c.total} آية` : ""}`, `Juz ${c.n}: ${lab}${c.state === "partial" ? `, ${c.have} of ${c.total} ayahs` : ""}`) +
        (view === "rev" && c.have ? L(`؛ آخر مراجعة: ${m.lastRev[c.n] ? dS(m.lastRev[c.n]) : "لم تُسجّل"}`, `; last revision: ${m.lastRev[c.n] ? dS(m.lastRev[c.n]) : "none recorded"}`) : "");
      return `<button type="button" class="c-juz is-${c.state}${on ? " is-on" : ""}" data-act="juz" data-k="${c.n}" aria-pressed="${on}" tabindex="${c.n === focus ? 0 : -1}">` +
        `<span class="sr">${esc(aria)}</span><span class="c-juz-n" aria-hidden="true">${c.n}</span><span class="c-juz-s" aria-hidden="true">${view === "declared" ? stateIcon(c.state) : ""}${sub ? `<span>${sub}</span>` : ""}</span>${on ? `<span class="c-juz-on" aria-hidden="true">${ic("check", null, 12)}</span>` : ""}</button>`; }).join("") + `</div>`;
  }
  function surahRows(m, n, inv){
    const js = Q.juz(n), out = [];
    for (let s = Q.sa(js[0][0])[0]; s <= Q.sa(js[0][1])[0]; s++){
      const part = Q.intersect(js, Q.surah(s)), have = Q.intersect(part, inv), parts = Q.surahParts(have, s), pr = Q.surahParts(part, s)[0], whole = Q.count(part) === Q.AYAHS[s - 1];
      const ranges = !parts.length ? "—" : Q.count(have) === Q.count(part) ? (whole ? L("كاملة", "whole") : L(`${pr[0]}–${pr[1]} (اللي في الجزء)`, `${pr[0]}–${pr[1]} (the part in this juz)`)) : parts.map(([a, b]) => a === b ? `${a}` : `${a}–${b}`).join(L("، ", ", "));
      out.push(`<li><span class="c-sr-n">${esc(K.surah(s))}${whole ? "" : ` <small>${pr[0]}–${pr[1]}</small>`}</span><span class="c-sr-r">${ranges}</span><span class="c-sr-c">${N(Q.count(have))}/${N(Q.count(part))}</span></li>`);
    }
    return `<ul class="c-sr" role="list">${out.join("")}</ul>`;
  }
  function hifzInspector(m, ui, inv, view){
    const s = S(m), sel = (ui.local.selJ || []).slice().sort((a, b) => a - b), ex = ui.local.exact;
    const set = ex ? Q.range(ex.s, ex.a1, ex.s, ex.a2) : Q.select(juzItems(sel));
    const add = Q.count(Q.subtract(set, inv)), have = Q.count(Q.intersect(set, inv));
    const applied = ui.local.applied ? `<p class="c-applied" role="status">${ic("check")}${esc(ui.local.applied)} ${btn("inv-undo", L("تراجع", "Undo"), {cls: "c-link", icon: "undo"})}</p>` : s.invUndo.length ? `<p class="c-applied">${btn("inv-undo", L("تراجع عن آخر تعديل", "Undo the last change"), {cls: "c-link", icon: "undo"})}</p>` : "";
    let head, body = "";
    if (!sel.length && !ex){
      head = `<h2 class="c-h2" id="c-hi-h">${L("اختار عشان تراجع", "Select to review")}</h2><p class="c-fine">${L("اختار جزء أو أكتر من الخريطة أو من الاختيارات السريعة، أو حدّد مقطع بالظبط. هتشوف إيه اللي هيتغيّر قبل ما يتحفظ.", "Pick one or more juz on the map or from the quick picks, or set an exact passage. You will see what changes before anything is saved.")}</p>`;
      if (m.recent.length) body += `<h3 class="c-h4">${L("اتحفظ مؤخرًا (من جلسات متأكدة)", "Recently memorized (confirmed sessions)")}</h3><ul class="c-mini" role="list">${m.recent.slice(0, 4).map(r => `<li>${pas(r.done)} <span>${esc(dS(r.day))}</span></li>`).join("")}</ul>`;
    } else {
      const label = ex ? pas(set) : sel.length === 1 ? L(`الجزء ${sel[0]}`, `Juz ${sel[0]}`) : L(`${cnt(sel.length, "juz")}: ${compactNums(sel)}`, `${sel.length} juz: ${compactNums(sel)}`);
      head = `<h2 class="c-h2" id="c-hi-h">${label}</h2>`;
      body += `<p class="c-review" role="status">${add ? L(`هتضيف <b>${N(add)}</b> آية جديدة`, `Adds <b>${N(add)}</b> new ayahs`) : L("مفيش آيات جديدة", "No new ayahs")}${L("؛ ", "; ")}${have ? L(`<b>${N(have)}</b> محفوظة أصلًا`, `<b>${N(have)}</b> already memorized`) : L("مفيش حاجة محفوظة منها", "none already memorized")}.</p>` +
        `<div class="c-insp-a">${btn("inv-add", L("أضف لمحفوظي", "Add to my memorization"), {cls: "c-primary", dis: !add})}${btn("inv-remove", L(`شيل ${N(have)} آية`, `Remove ${N(have)} ayahs`), {cls: "c-q", dis: !have})}${btn("sel-clear", L("امسح الاختيار", "Clear selection"), {cls: "c-link"})}</div>`;
      if (!ex){
        const show = sel.length <= 2 ? sel : sel.slice(0, 1);
        body += show.map(n => `<h3 class="c-h4">${L(`الجزء ${n}: السور والمقاطع المسجّلة`, `Juz ${n}: surahs and recorded ranges`)}</h3>${surahRows(m, n, inv)}` +
          `<p class="c-sep-facts"><span>${L("آخر مراجعة", "Last revision")}: <b>${m.lastRev[n] ? esc(dS(m.lastRev[n])) : L("لم تُسجّل", "none recorded")}</b></span><span>${L("ملاحظات وتقييمك", "Notes and your feedback")}: <b>${N(notesByJuz(m)[n].marks)} / ${N(notesByJuz(m)[n].fb)}</b></span></p>`).join("") +
          (sel.length > 2 ? `<p class="c-fine">${L(`بيظهر تفصيل أول جزء؛ اختار جزء واحد عشان تشوف تفاصيله.`, `Showing the first juz in detail; select one juz to inspect it.`)}</p>` : "");
      }
    }
    return `<div class="c-hinsp" aria-labelledby="c-hi-h">${head}${applied}${body}${exactForm(ui)}</div>`;
  }
  const compactNums = list => { const out = []; let a = list[0], b = list[0]; for (let i = 1; i <= list.length; i++){ if (list[i] === b + 1){ b = list[i]; continue; } out.push(a === b ? `${a}` : `${a}–${b}`); a = b = list[i]; } return out.join(L("، ", ", ")); };
  function surahSelect(name, cur, label){ return `<label class="c-field"><span>${label}</span><select data-chg="${name}" name="${name}">${QJ.NAMES[K.lang].map((x, i) => `<option value="${i + 1}"${i + 1 === cur ? " selected" : ""}>${i + 1}. ${esc(x)}</option>`).join("")}</select></label>`; }
  function exactForm(ui){
    const ex = ui.local.exactDraft || ui.local.exact || {s: 18, a1: 11, a2: 20}, open = ui.local.exOpen || ui.local.exact;
    return `<div class="c-exact"><button type="button" class="c-tight-b" data-act="ex-open" aria-expanded="${!!open}" aria-controls="c-exact">${ic("edit")}<span>${L("حدّد مقطع بالظبط", "Set an exact passage")}</span><em>${L("مش لازم يبدأ من أول السورة", "it need not start at ayah 1")}</em>${ic("chev")}</button>` +
      (open ? `<div class="c-exact-f" id="c-exact">${surahSelect("ex-s", ex.s, L("السورة", "Surah"))}<label class="c-field c-num"><span>${L("من آية", "From ayah")}</span><input type="number" inputmode="numeric" min="1" max="${Q.AYAHS[ex.s - 1]}" value="${ex.a1}" data-chg="ex-a1"></label>` +
        `<label class="c-field c-num"><span>${L("لحد آية", "To ayah")}</span><input type="number" inputmode="numeric" min="1" max="${Q.AYAHS[ex.s - 1]}" value="${ex.a2}" data-chg="ex-a2"></label>${btn("ex-review", L("راجع", "Review"), {cls: "c-q"})}</div>` : "") + `</div>`;
  }
  function screenHifz(m, ui){
    const s = S(m), inv = s.inv || m.inv, view = ui.local.view || "declared", t = totalsOf(m, inv);
    const views = [["declared", "المسجّل", "Declared"], ["rev", "آخر مراجعة", "Last revision"], ["notes", "ملاحظاتك", "Your notes"]];
    const sel = ui.local.selJ || [];
    const tools = `<div class="c-hifz-tools"><div class="c-seg" role="group" aria-label="${L("اللي بيتعرض على الخريطة", "What the map shows")}">${views.map(v => btn("view", L(v[1], v[2]), {k: v[0], pressed: view === v[0]})).join("")}</div>` +
      `<div class="c-picks" role="group" aria-label="${L("اختيارات سريعة", "Quick picks")}">${QUICK.map(q => btn("pick", L(q[1], q[2]), {k: q[0], pressed: q[3][1] - q[3][0] + 1 === sel.length && sel.every(n => n >= q[3][0] && n <= q[3][1])})).join("")}</div></div>`;
    const legend = view === "declared" ? `<ul class="c-legend" role="list"><li><span class="c-lg is-full">${stateIcon("full")}</span>${L("محفوظ كامل", "Fully declared")}</li><li><span class="c-lg is-partial">${stateIcon("partial")}</span>${L("محفوظ جزئي", "Partly declared")}</li><li><span class="c-lg is-none">${stateIcon("none")}</span>${L("غير مسجّل", "Not recorded")}</li></ul>` :
      view === "rev" ? `<p class="c-fine">${L("تاريخ آخر جلسة مراجعة أو ربط متأكدة غطّت الجزء. «لم تُسجّل» معناها إن مفيش جلسة اتسجّلت، مش إن الحفظ ضعيف.", "The day of the last confirmed revision or linking session that covered the juz. “None recorded” means no session was recorded, not that memorization is weak.")}</p>` :
      `<p class="c-fine">${L("عدد علاماتك على آيات (نسيان، تشابه، ربط، المحفظ) وتقييمك بعد الجلسات. مش درجة ولا نسبة.", "How many marks you left on ayahs and your post-session feedback. Not a grade, not a percentage.")}</p>`;
    const bySurah = ui.local.bySurah ? (() => { const list = Q.coverage(inv, "surah").filter(c => c.have);
      return `<ul class="c-sr c-sr-all" role="list">${list.length ? list.map(c => `<li><span class="c-sr-n">${c.n}. ${esc(K.surah(c.n))}</span><span class="c-sr-r">${c.state === "full" ? L("كاملة", "whole") : Q.surahParts(inv, c.n).map(([a, b]) => `${a}–${b}`).join(L("، ", ", "))}</span><span class="c-sr-c">${N(c.have)}/${N(c.total)}</span></li>`).join("") : `<li>${L("مفيش سور مسجّلة لسه", "No surahs recorded yet")}</li>`}</ul>`; })() : "";
    const selSet = sel.length ? Q.select(juzItems(sel.slice().sort((a, b) => a - b))) : null;
    const selbar = selSet ? `<div class="c-selbar c-only-phone"><p><b>${sel.length === 1 ? L(`الجزء ${sel[0]}`, `Juz ${sel[0]}`) : cnt(sel.length, "juz")}</b> · ${L(`${N(Q.count(Q.subtract(selSet, inv)))} جديدة · ${N(Q.count(Q.intersect(selSet, inv)))} محفوظة`, `${N(Q.count(Q.subtract(selSet, inv)))} new · ${N(Q.count(Q.intersect(selSet, inv)))} held`)}</p>` +
      `<a href="#c-hinsp" class="c-btn c-q" data-act="to-insp">${L("راجع وطبّق", "Review and apply")}</a></div>` : "";
    const body = `<div class="c-hifz">${hifzFacts(m, t)}${tools}<div class="c-hifz-grid"><div class="c-hifz-map">${juzMap(m, ui, inv, view)}${legend}` +
      `<button type="button" class="c-tight-b" data-act="by-surah" aria-expanded="${!!ui.local.bySurah}">${ic("list")}<span>${L("حسب السورة", "By surah")}</span><em>${L(`${N(Q.coverage(inv, "surah").filter(c => c.have).length)} سورة فيها محفوظ`, `${N(Q.coverage(inv, "surah").filter(c => c.have).length)} surahs with recorded ayahs`)}</em>${ic("chev")}</button>${bySurah}</div>` +
      `<aside class="c-hifz-insp" id="c-hinsp" tabindex="-1" aria-label="${L("الاختيار", "Selection")}">${hifzInspector(m, ui, inv, view)}</aside></div>${selbar}</div>`;
    return area("hifz", ui, {title: L("محفوظي", "My Memorization"), meta: L("المسجّل بس: مفيش درجات، ومفيش حاجة بتتحسب من المراجعة", "Declared only: no grades, and nothing is inferred from revision")}, body);
  }

  /* ---------- خطتي: the plan list ---------- */
  function planRow(m, ui, p, lv){
    const st = P.status(p, lv.ctx), open = ui.local.pmenu === p.id, sr = t => `<span class="sr">${t}: </span>`;
    const mat = p.track === "sabqi" ? L("طابور المحفوظ الحديث", "Recent passages queue") : p.inv ? L("محفوظك", "Your memorization") : K.range(p.mem);
    const next = st.next ? pas(st.next.rec ? st.next.open : st.next.ranges) + (st.next.day !== TODAY ? ` <small>${esc(dS(st.next.day))}</small>` : "") : `<span class="c-mut">${p.state === "paused" ? L("متوقفة", "paused") : "—"}</span>`;
    const left = p.track === "sabqi" ? L(`${N(st.open)} مفتوح`, `${N(st.open)} open`) : cnt(st.left, "session") + (p.track === "manzil" ? L(` · الدورة ${st.cycle}`, ` · cycle ${st.cycle}`) : "");
    const stateT = p.state === "active" ? (st.missed && p.track !== "sabqi" ? `<span class="c-pc-st">${L("شغالة · ", "active · ")}</span>` + L(`${cnt(st.missed, "day")} من غير تأكيد في آخر 30 يوم`, `${cnt(st.missed, "day")} unconfirmed in the last 30`) : L("شغالة", "active")) : p.state === "paused" ? L("متوقفة", "paused") : L("خلصت", "ended");
    const acts = `<div class="c-prow-acts" id="c-pm-${p.id}">${go("builder", L("عدّل", "Edit"), {cls: "c-q", icon: "edit", local: {edit: p.id}, k: "e" + p.id})}` +
      btn("plan-state", p.state === "active" ? L("وقّف مؤقتًا", "Pause") : L("استأنف", "Resume"), {cls: "c-q", icon: p.state === "active" ? "pause" : "play", k: p.id}) +
      (st.missed && p.state === "active" && p.track !== "sabqi" ? go("wird", L("كمّل بعد انقطاع", "Recover"), {cls: "c-q", icon: "resume", local: {rp: p.id}, k: "r" + p.id}) : "") +
      (ui.local.pdel === p.id ? `<p class="c-del">${L("الجلسات المتأكدة هتفضل في رحلتك. تمسح الخطة؟", "Confirmed sessions stay in your journey. Delete the plan?")} ${btn("plan-del-yes", L("امسح", "Delete"), {cls: "c-q c-danger", k: p.id})}${btn("plan-del-no", L("لا", "No"), {cls: "c-link", k: p.id})}</p>` : btn("plan-del", L("امسح", "Delete"), {cls: "c-link c-danger", k: p.id})) + `</div>`;
    return `<li class="c-prow c-ps-${p.state}">` +
      `<div class="c-pc c-pc-t">${tmark(p.track)}<b>${esc(tt(titleOf(m, p)))}</b></div>` +
      `<div class="c-pc c-pc-m">${sr(L("المادة", "Material"))}${esc(mat)}</div>` +
      `<div class="c-pc c-pc-a">${sr(L("المقدار", "Amount"))}${cnt(p.amount, p.unit)} · ${esc(daysTxt(p.days))}</div>` +
      `<div class="c-pc c-pc-n">${sr(L("الجاية", "Next"))}${next}</div>` +
      `<div class="c-pc c-pc-l">${sr(L("فاضل", "Left"))}${left}</div>` +
      `<div class="c-pc c-pc-e${st.end ? "" : " is-empty"}">${sr(L("تخلص", "Ends"))}${st.end ? esc(dS(st.end)) : "—"}${st.late ? ` <small>${L("(متأخرة عن هدفك)", "(after your target)")}</small>` : ""}</div>` +
      `<div class="c-pc c-pc-s${p.state === "active" && st.missed && p.track !== "sabqi" ? "" : " is-plain"}">${sr(L("الحالة", "State"))}${stateT}</div>` +
      `<div class="c-pc c-pc-x"><button type="button" class="c-icon-btn" data-act="pmenu" data-k="${p.id}" aria-expanded="${open}" aria-controls="c-pm-${p.id}" aria-label="${esc(L(`إجراءات «${tt(titleOf(m, p))}»`, `Actions for “${tt(titleOf(m, p))}”`))}">${ic("more")}</button></div>` +
      (open ? acts : "") + `</li>`;
  }
  function planTable(m, ui, list, lv, title){
    if (!list.length) return "";
    const h = hid("pl");
    return `<section class="c-sec" aria-labelledby="${h}"><div class="c-sec-h"><h2 class="c-h2" id="${h}">${title}</h2><span class="c-sec-aside">${cnt(list.length, "plan")}</span></div>` +
      `<div class="c-ptable"><div class="c-prow c-prow-h" aria-hidden="true"><div>${L("الخطة", "Plan")}</div><div>${L("المادة", "Material")}</div><div>${L("المقدار والأيام", "Amount and days")}</div><div>${L("الجاية", "Next")}</div><div>${L("فاضل", "Left")}</div><div>${L("تخلص", "Ends")}</div><div>${L("الحالة", "State")}</div><div></div></div>` +
      `<ul class="c-plist" role="list">${list.map(p => planRow(m, ui, p, lv)).join("")}</ul></div></section>`;
  }
  function modeList(m, compact){
    return `<ul class="c-modes${compact ? " is-compact" : ""}" role="list">${MODES.map((x, i) => `<li><a href="#" class="c-mode" data-go="builder" data-k="m${x.id}" data-local='${esc(JSON.stringify({mode: x.id}))}'><span class="c-mode-n">${i + 1}</span><span><b>${L(x.ar, x.en)}</b><small>${L(x.d.ar, x.d.en)}</small></span>${ic(K.lang === "en" ? "chev" : "back")}</a></li>`).join("")}</ul>`;
  }
  function screenPlans(m, ui){
    const lv = live(m), act = lv.plans.filter(p => p.state === "active"), paused = lv.plans.filter(p => p.state === "paused"), ended = lv.plans.filter(p => p.state === "ended");
    const ov = m.overlaps, titleId = id => tt(titleOf(m, lv.plans.find(p => p.id === id)));
    const draft = S(m).draft ? `<p class="c-banner">${ic("note")}<span>${L("عندك مسودة خطة لسه ما اتحفظتش.", "You have an unsaved plan draft.")}</span>${go("builder", L("كمّل المسودة", "Continue the draft"), {cls: "c-link", local: {resume: 1}})}</p>` : "";
    let body = draft;
    if (!lv.plans.length) body += `<div class="c-empty"><h2 class="c-h2">${L("مفيش خطط لسه", "No plans yet")}</h2><p>${m.totals.ayahs ? L(`محفوظك ${N(m.totals.ayahs)} آية. اختار طريقة تبدأ بيها؛ كل حاجة بتتعدّل قبل الحفظ.`, `You have ${N(m.totals.ayahs)} ayahs recorded. Pick a way to start; everything can be changed before saving.`) : L("اختار طريقة تبدأ بيها؛ كل حاجة بتتعدّل قبل الحفظ.", "Pick a way to start; everything can be changed before saving.")}</p>${modeList(m)}</div>`;
    else {
      body += planTable(m, ui, act, lv, L("شغالة", "Active")) + recovery(m, ui, lv) + planTable(m, ui, paused, lv, L("متوقفة", "Paused")) + planTable(m, ui, ended, lv, L("خلصت", "Completed"));
      body += sec(L("التداخل بين الخطط", "Overlap between plans"), ov.length ? `<ul class="c-facts" role="list">${ov.map(o => `<li>${ic("link")}<p>${esc(o.kind === "intended" ? L(`«${titleId(o.a)}» و«${titleId(o.b)}»: ربط ومراجعة لنفس المقطع (${cnt(o.ayahs, "ayah")})، ده مقصود.`, `“${titleId(o.a)}” and “${titleId(o.b)}”: linking and revising the same passage (${cnt(o.ayahs, "ayah")}), as intended.`) : L(`«${titleId(o.a)}» و«${titleId(o.b)}» بيتداخلوا في ${cnt(o.ayahs, "ayah")}.`, `“${titleId(o.a)}” and “${titleId(o.b)}” overlap in ${cnt(o.ayahs, "ayah")}.`))}</p></li>`).join("")}</ul>` :
        `<p class="c-fine">${L("مفيش تداخل بين خططك الشغالة: كل خطة ماشية على مادة مختلفة.", "No overlap between your active plans: each works through different material.")}</p>`, {hid: hid("ov")});
      body += sec(L("مهام المحفظ", "Teacher's assignments"), (m.teacher.length ? `<ul class="c-mini" role="list">${m.teacher.map(t => `<li>${ic("teacher")} ${pas(t.ranges)} <span>${kindName(t.kind)} · ${esc(dS(t.day))}${t.note ? " · " + esc(t.note) : ""}</span></li>`).join("")}</ul>` : `<p class="c-fine">${L("مفيش مهام. المهمة بتظهر في وردي يومها بس، من غير خطة.", "No assignments. An assignment shows on وردي on its day only, without a plan.")}</p>`) +
        go("builder", L("أضف مهمة من المحفظ", "Add a teacher's assignment"), {cls: "c-q", icon: "plus", local: {mode: "teacher"}}), {hid: hid("tc")});
    }
    return area("plans", ui, {title: L("خطتي", "My Plans"), meta: lv.plans.length ? L(`${cnt(act.length, "plan")} شغالة${paused.length ? ` · ${N(paused.length)} متوقفة` : ""}`, `${N(act.length)} active${paused.length ? ` · ${N(paused.length)} paused` : ""}`) : "",
      tools: lv.plans.length ? go("builder", L("خطة جديدة", "New plan"), {cls: "c-q c-head-act", icon: "plus"}) : ""}, `<div class="c-plans">${body}</div>`);
  }

  /* ---------- the builder: a form with a live preview (phones: a stepper with a sticky summary) ---------- */
  const NO_FRIDAY = [0, 1, 2, 3, 4, 6];
  function defaultDraft(m, mode){
    const base = {mode, method: "amount", days: [0, 1, 2, 3, 4, 5, 6], start: P.addDays(TODAY, 1), order: "forward", repeat: true, reps: 20, end: "2027-03-31", minutes: 15, items: [], inv: false, matTab: "juz"};
    const fx = m.key;
    if (!mode) mode = fx === "first" ? "start" : ["last5", "beginner"].includes(fx) ? "firm" : fx === "hafiz" ? "whole" : "start";
    base.mode = mode;
    if (mode === "start" || mode === "memrev"){
      if (fx === "first" || fx === "beginner" && mode === "start") Object.assign(base, {items: [{t: "juz", n: 30}], unit: "page", amount: 1, order: "reverse"});
      else Object.assign(base, {items: [{t: "surah", n: 36}], unit: "ayah", amount: 5, days: NO_FRIDAY.slice(), matTab: "surah"});
    }
    if (mode === "firm") Object.assign(base, {inv: true, unit: "page", amount: fx === "beginner" ? 1 : 4, matTab: "inv"});
    if (mode === "whole") Object.assign(base, {items: [{t: "all"}], unit: "cut", amount: 1, matTab: "all"});
    if (mode === "teacher") Object.assign(base, {as: {kind: "recite", s: 78, a1: 1, a2: 40, day: P.addDays(TODAY, 2), note: ""}});
    return base;
  }
  function draftFromPlan(m, p){
    const mode = p.track === "sabaq" ? "start" : p.track === "manzil" ? (p.inv ? "firm" : Q.count(p.mem) === Q.TOTAL ? "whole" : "firm") : "memrev";
    return {mode, edit: p.id, method: "amount", days: p.days.slice(), start: p.start, order: p.order, repeat: p.repeat !== false, reps: p.reps || 20, end: p.end || "2027-03-31", minutes: 15,
      items: p.inv ? [] : Q.normalize(p.mem).map(([a, b]) => { const [s1, a1] = Q.sa(a), [s2, a2] = Q.sa(b); return {t: "ayahs", s: s1, a: a1, s2, a2}; }), inv: !!p.inv, unit: p.unit, amount: p.amount, matTab: p.inv ? "inv" : "exact", cycle: p.cycle, title: p.title};
  }
  function draftOf(m, ui){
    const s = S(m);
    if (!s.draft || ui.local.mode && s.draft.mode !== ui.local.mode && !ui.local.keep || ui.local.edit && s.draft.edit !== ui.local.edit){
      s.draft = ui.local.edit ? draftFromPlan(m, m.plans.find(p => p.id === ui.local.edit) || live(m).plans.find(p => p.id === ui.local.edit)) : defaultDraft(m, ui.local.mode);
      if (ui.local.mode) ui.local.keep = 1;
    }
    return s.draft;
  }
  const trackOfMode = mode => ({start: "sabaq", memrev: "sabaq", firm: "manzil", whole: "manzil"})[mode] || null;
  /* the draft as a plan record, through the engine's own cleanPlan; the amount comes from byDuration or byTime when chosen */
  function draftPlan(m, d){
    const track = trackOfMode(d.mode); if (!track) return {plan: null};
    const lv = live(m), mem = d.inv ? Q.all() : Q.select(d.items), info = {};
    let unit = d.unit, amount = d.amount;
    const eff = P.material({track, mem, inv: d.inv, queue: []}, lv.inv);
    if (d.method === "end"){ const r = P.byDuration(eff, {unit, start: d.start, end: d.end, days: d.days, order: d.order, cuts: unit === "cut" ? P.weeklyCuts() : undefined}); info.dur = r; if (r.amount) amount = r.amount; }
    if (d.method === "time"){ const r = P.byTime(d.minutes, track, lv.ctx, eff); info.time = r; if (!r.error){ unit = r.unit; amount = r.amount; } }
    const raw = {v: 1, id: d.edit || "draft", track, mem, inv: d.inv, unit, amount, days: d.days, start: d.start, order: d.order, reps: d.reps, cycle: d.cycle || 1, repeat: d.repeat, state: "active", at: 1,
      cuts: unit === "cut" ? P.weeklyCuts() : undefined, end: d.method === "end" ? d.end : undefined, title: d.title};
    return {plan: P.cleanPlan(raw, d.edit || "draft"), info, eff, track};
  }
  const WARN = {
    "held-excluded": w => L(`${N(w.n)} آية من المادة محفوظة أصلًا، ومش هتدخل الحفظ الجديد.`, `${N(w.n)} ayahs of the material are already memorized and are left out of new memorization.`),
    "not-held": w => L(`${N(w.n)} آية من المادة مش مسجّلة في محفوظك. المراجعة هتشملها برضه.`, `${N(w.n)} ayahs of the material are not in your memorization. Revision will include them anyway.`),
    "sabaq-over-max": w => L(`فيه جلسة حفظ جديد أكبر من صفحتين (${N(Math.round(w.n * 10) / 10)} ص). المصدر بيقترح صفحتين بالكتير.`, `One new-memorization session is above two pages (${N(Math.round(w.n * 10) / 10)} p). The source suggests two at most.`),
    "manzil-over-max": () => L("فيه جلسة مراجعة أكبر من 5 أجزاء.", "One revision session is above 5 juz."),
    "end-not-met": () => L("بالمقدار ده الخطة هتخلص بعد التاريخ اللي حددته.", "At this amount the plan finishes after the date you set."),
    "very-long": () => L("بالمقدار ده الخطة هتاخد أكتر من 10 سنين.", "At this amount the plan takes more than ten years."),
    "heavy-day": w => L(`${cnt(w.n, "day")} في الأسبوعين الجايين مجموعهم أكتر من ${P.METHOD.heavyPages} صفحة مع خططك التانية.`, `${cnt(w.n, "day")} in the next two weeks exceed ${P.METHOD.heavyPages} pages with your other plans.`),
    "empty-queue": () => L("طابور التثبيت فاضي دلوقتي؛ هيتملا لما تأكد حفظ جديد.", "The consolidation queue is empty; it fills as you confirm new memorization.")
  };
  const ERR = {"all-held": L("كل المادة دي محفوظة أصلًا، فمفيش حفظ جديد فيها.", "All of this material is already memorized, so there is nothing new in it."), "none-held": L("مفيش حاجة من المادة دي في محفوظك.", "None of this material is in your memorization."),
    "end-passed": L("تاريخ النهاية عدّى.", "The end date has passed."), "no-planned-days": L("مفيش أيام مختارة في الفترة دي.", "No chosen days in this period."), invalid: L("الخطة ناقصة: اختار مادة ومقدار وأيام.", "The plan is incomplete: choose material, an amount and days.")};
  function overlapWords(m, w){
    const other = live(m).plans.find(p => p.id === w.with), name = other ? tt(titleOf(m, other)) : w.with;
    return w.code === "overlap-intended" ? L(`بتتداخل مع «${name}» في ${cnt(w.n, "ayah")}: ربط ومراجعة لنفس المقطع، ده مقصود ومش محتاج حاجة.`, `Overlaps “${name}” in ${cnt(w.n, "ayah")}: linking and revising the same passage is intended; nothing to do.`) :
      w.code === "overlap-same" ? L(`بتكرّر «${name}» في ${cnt(w.n, "ayah")} من نفس النوع. لو ده مقصود، أكّد قبل الحفظ.`, `Repeats “${name}” in ${cnt(w.n, "ayah")} of the same kind. If that is intended, confirm before saving.`) :
      L(`حفظ جديد لمقطع بيتراجع أو بيتثبّت في «${name}» (${cnt(w.n, "ayah")}). غالبًا ده مش مقصود.`, `New memorization of a passage that “${name}” already revises or consolidates (${cnt(w.n, "ayah")}). Most likely not intended.`);
  }
  function planPreview(m, ui, d, full){
    const lv = live(m), {plan, info, track} = draftPlan(m, d);
    if (d.mode === "teacher"){ const a = d.as, set = Q.range(a.s, a.a1, a.s, a.a2);
      return `<div class="c-pv"><h2 class="c-h2" id="c-pv-h">${L("المعاينة", "Preview")}</h2><p class="c-pv-big">${set.length ? pas(set) : "—"}</p><ul class="c-pv-facts" role="list"><li><span>${L("هتظهر في وردي", "Shows on وردي")}</span><b>${esc(dW(a.day))}</b></li><li><span>${L("النوع", "Kind")}</span><b>${kindName(a.kind)}</b></li><li><span>${L("المقدار", "Amount")}</span><b>${set.length ? cnt(Q.count(set), "ayah") + " · " + pageTxt(set) : "—"}</b></li></ul>` +
        `<p class="c-fine">${L("من غير جدول: بتتحفظ كجلسة لوحدها، وتظهر يومها بس. مش بتغيّر أي خطة.", "No schedule: it is saved as a session of its own and shows on its day only. It changes no plan.")}</p>${full ? `<div class="c-pv-a">${btn("plan-save", L("احفظ المهمة", "Save the assignment"), {cls: "c-primary"})}</div>` : ""}</div>`; }
    if (!plan) return `<div class="c-pv"><h2 class="c-h2" id="c-pv-h">${L("المعاينة", "Preview")}</h2><p class="c-err">${ERR.invalid}</p></div>`;
    const cur = d.edit ? lv.plans.find(p => p.id === d.edit) : null, others = activeOthers(lv.plans, plan.id);
    const pv = P.preview(cur, plan, lv.ctx, others), fcAll = pv.errors.length ? [] : P.forecast(plan, lv.ctx, {days: 3700, limit: 5000}).filter(s => !s.rec || s.open.length);
    const cyc = fcAll[0] && fcAll[0].cyc, pass = track === "manzil" ? fcAll.filter(s => s.cyc === cyc) : fcAll;
    const errs = pv.errors.map(e => `<li class="c-err">${ic("flag")}<span>${ERR[e.code] || e.code}</span></li>`).join("");
    const warns = pv.warnings.map(w => `<li>${ic(w.code.startsWith("overlap") ? "link" : "flag")}<span>${w.code.startsWith("overlap") ? overlapWords(m, w) : (WARN[w.code] ? WARN[w.code](w) : w.code)}</span></li>`).join("");
    const needAck = pv.warnings.some(w => w.code === "overlap-same" || w.code === "overlap-mixed");
    let out = `<div class="c-pv"><h2 class="c-h2" id="c-pv-h">${d.edit ? L("المعاينة: قبل وبعد", "Preview: before and after") : L("المعاينة", "Preview")}</h2>`;
    if (info.dur && info.dur.error === "does-not-fit") out += `<p class="c-err">${L(`مش هتلحق التاريخ ده. أقرب نهاية ${dS(info.dur.end)} بمقدار ${cnt(info.dur.amount, info.dur.unit)}.`, `That date cannot be met. The earliest end is ${dS(info.dur.end)} at ${cnt(info.dur.amount, info.dur.unit)}.`)}</p>`;
    if (errs) out += `<ul class="c-pv-w" role="list">${errs}</ul>`;
    if (!pv.errors.length && pass.length){
      const last = pass[pass.length - 1], prev = pass[pass.length - 2];
      const lastN = Q.count(last.rec ? last.open : last.ranges), prevN = prev ? Q.count(prev.ranges) : lastN;
      out += `<ul class="c-pv-facts" role="list"><li><span>${L("الجلسات", "Sessions")}</span><b>${N(pass.length)}</b></li><li><span>${L("أول جلسة", "First session")}</span><b>${esc(dS(pass[0].day))}</b></li>` +
        `<li><span>${track === "manzil" ? L("آخر الدورة", "End of the pass") : L("آخر جلسة", "Last session")}</span><b>${esc(dW(last.day))}</b></li><li><span>${L("المقدار", "Amount")}</span><b>${cnt(plan.amount, plan.unit)} · ${esc(daysTxt(plan.days))}</b></li></ul>`;
      if (info.time) out += `<p class="c-fine">${L(`تقديري: حوالي ${N(info.time.pages)} صفحة في ${N(d.minutes)} دقيقة، على أساس ${info.time.rate.basis === "personal" ? `متوسط آخر ${N(info.time.rate.n)} جلسة متوقتة` : `المعدل الافتراضي ${N(info.time.rate.min)} د للصفحة`}. الآيات مش كلها نفس المجهود.`, `Estimate: about ${N(info.time.pages)} pages in ${N(d.minutes)} minutes, based on ${info.time.rate.basis === "personal" ? `the median of your last ${N(info.time.rate.n)} timed sessions` : `the default rate of ${N(info.time.rate.min)} min a page`}. Not every ayah takes the same effort.`)}</p>`;
      if (pv.before) out += `<p class="c-pv-ba">${L(`قبل: ${cnt(pv.before.sessions, "session")}، آخرها ${pv.before.end ? dS(pv.before.end) : "—"} · بعد: ${cnt(pv.after.sessions, "session")}، آخرها ${pv.after.end ? dS(pv.after.end) : "—"}`, `Before: ${cnt(pv.before.sessions, "session")}, last ${pv.before.end ? dS(pv.before.end) : "—"} · After: ${cnt(pv.after.sessions, "session")}, last ${pv.after.end ? dS(pv.after.end) : "—"}`)}. ${L(`الجلسات المتأكدة (${N(pv.keep.length)}) فاضلة زي ما هي${pv.drop.length ? `، و${cnt(pv.drop.length, "session")} مقترحة هتتشال` : ""}${pv.outside ? `؛ ${N(pv.outside)} آية متأكدة برّه المادة الجديدة هتفضل في التاريخ` : ""}.`, `Confirmed sessions (${N(pv.keep.length)}) stay as they are${pv.drop.length ? `; ${cnt(pv.drop.length, "session")} proposed will be dropped` : ""}${pv.outside ? `; ${N(pv.outside)} confirmed ayahs outside the new material stay in history` : ""}.`)}</p>`;
      const rowS = (s, i) => `<li${i === pass.length - 1 && lastN < prevN ? ' class="is-last"' : ""}><span class="c-ses-i">${i + 1}</span><span class="c-ses-d">${esc(dWs(s.day))}</span><span class="c-ses-p">${pas(s.rec ? s.open : s.ranges)}</span><span class="c-ses-n">${N(Q.count(s.rec ? s.open : s.ranges))}</span></li>`;
      const showAll = ui.local.allSes, head = showAll ? pass : pass.slice(0, full ? 6 : 4);
      out += `<h3 class="c-h4">${L("الجلسات بالحدود", "Sessions, with exact boundaries")} <small>${L("(آيات)", "(ayahs)")}</small></h3><ol class="c-ses" role="list">${head.map(rowS).join("")}` +
        (!showAll && pass.length > head.length ? `<li class="c-ses-gap" aria-hidden="true">⋯</li>${rowS(last, pass.length - 1)}` : "") + `</ol>` +
        (pass.length > head.length + 1 || showAll ? btn("all-ses", showAll ? L("أقل", "Fewer") : L(`كل الجلسات (${N(pass.length)})`, `All sessions (${N(pass.length)})`), {cls: "c-link", exp: !!showAll}) : "") +
        (lastN < prevN ? `<p class="c-pv-last">${L(`الجلسة الأخيرة أقصر: ${K.range(last.rec ? last.open : last.ranges)} (${cnt(lastN, "ayah")}). مفيش حاجة بتتساب.`, `The last session is shorter: ${K.range(last.rec ? last.open : last.ranges)} (${cnt(lastN, "ayah")}). Nothing is dropped.`)}</p>` : "");
      const days = full ? 14 : 7, a = P.load(others, lv.ctx, {days}), b = P.load(others.concat([plan]), lv.ctx, {days}), max = Math.max(1, ...b.map(x => x.min)), heavy = P.METHOD.heavyPages;
      out += `<h3 class="c-h4">${L("الحمل اليومي مع خططك التانية", "Daily load with your other plans")} <small>${L("(دقايق تقديرية)", "(estimated minutes)")}</small></h3><ol class="c-week c-week-pv" role="list">` +
        b.map((x, k) => `<li class="${x.pages > heavy ? "is-heavy" : ""}"><span class="c-wk-d">${esc(dWs(x.day))}</span><span class="c-wk-bar" aria-hidden="true"><i class="c-wk-old" style="inline-size:${Math.round(a[k].min / max * 100)}%"></i><i class="c-wk-new" style="inline-size:${Math.round((x.min - a[k].min) / max * 100)}%"></i></span>` +
          `<span class="c-wk-v">${L(`حوالي ${N(x.min)} د`, `~${N(x.min)} min`)}${x.min - a[k].min ? ` <small>(+${N(x.min - a[k].min)})</small>` : ""}${x.pages > heavy ? ` · <b>${L("يوم تقيل", "heavy day")}</b>` : ""}</span></li>`).join("") + `</ol>`;
    }
    if (warns) out += `<h3 class="c-h4">${L("تنبيهات وتداخل", "Warnings and overlap")}</h3><ul class="c-pv-w" role="list">${warns}</ul>`;
    else if (!pv.errors.length) out += `<p class="c-fine">${L("مفيش تداخل مع خططك التانية، ومفيش أيام تقيلة.", "No overlap with your other plans, and no heavy days.")}</p>`;
    if (full) out += `<div class="c-pv-a">` + (needAck ? `<label class="c-check"><input type="checkbox" data-chg="ack"${ui.local.ack ? " checked" : ""}> <span>${L("أيوه، عارف إنها بتتداخل", "Yes, I know it overlaps")}</span></label>` : "") +
      btn("plan-save", d.edit ? L("احفظ التعديل", "Save the change") : L("احفظ الخطة", "Save the plan"), {cls: "c-primary", dis: !!pv.errors.length || needAck && !ui.local.ack}) + go("builder", L("ارجع عدّل", "Back to editing"), {cls: "c-q", local: {keep: 1, step: 3}}) +
      `<p class="c-fine">${L("مفيش حاجة بتتكتب قبل «احفظ».", "Nothing is written before you save.")}</p></div>`;
    return out + `</div>`;
  }
  function stepper(stepNo){
    const st = [["المادة", "Material"], ["المقدار", "Amount"], ["الجدول", "Schedule"], ["المعاينة", "Preview"]];
    return `<ol class="c-stepper" role="list" aria-label="${L("خطوات الخطة", "Plan steps")}">${st.map((x, i) => `<li${i + 1 === stepNo ? ' aria-current="step" class="is-cur"' : i + 1 < stepNo ? ' class="is-past"' : ""}><button type="button" data-act="bstep" data-k="${i + 1}"><span>${i + 1}</span><em class="c-st-l">${L(x[0], x[1])}</em></button></li>`).join("")}</ol>`;
  }
  /* a single <select> gets a real <label> (its name); groups of controls keep the div and name themselves */
  const field = (label, inner, cls) => { const tag = inner.startsWith("<select") ? "label" : "div";
    return `<${tag} class="c-field${cls ? " " + cls : ""}"><span class="c-field-l">${label}</span>${inner}</${tag}>`; };
  const stepperNum = (act, v, label, min, max, unitTxt) => `<div class="c-step" role="group" aria-label="${esc(label)}">${btn(act, "", {cls: "c-icon-btn", icon: "minus", k: "-1", aria: L("أقل", "Less"), dis: v <= min})}<output>${N(v)}${unitTxt ? ` <small>${unitTxt}</small>` : ""}</output>${btn(act, "", {cls: "c-icon-btn", icon: "plus", k: "1", aria: L("أكتر", "More"), dis: v >= max})}</div>`;
  function bStep1(m, ui, d){
    let mat = "";
    if (d.mode === "teacher"){ const a = d.as;
      mat = `<div class="c-fgrid">${field(L("النوع", "Kind"), `<select data-chg="as-kind">${["recite", "new", "revise"].map(k => `<option value="${k}"${a.kind === k ? " selected" : ""}>${kindName(k)}</option>`).join("")}</select>`)}${surahSelect("as-s", a.s, L("السورة", "Surah"))}` +
        `<label class="c-field c-num"><span>${L("من آية", "From ayah")}</span><input type="number" min="1" max="${Q.AYAHS[a.s - 1]}" value="${a.a1}" data-chg="as-a1"></label><label class="c-field c-num"><span>${L("لحد آية", "To ayah")}</span><input type="number" min="1" max="${Q.AYAHS[a.s - 1]}" value="${a.a2}" data-chg="as-a2"></label>` +
        `<label class="c-field"><span>${L("اليوم", "Day")}</span><input type="date" value="${a.day}" min="${TODAY}" data-chg="as-day"></label></div>`;
    } else {
      const tabsM = [["inv", "من محفوظي", "From my memorization"], ["juz", "أجزاء", "Juz"], ["surah", "سور", "Surahs"], ["exact", "مقطع بالظبط", "Exact passage"], ["all", "المصحف كله", "Whole Quran"]];
      const set = d.inv ? Q.intersect(Q.all(), live(m).inv) : Q.select(d.items), tab = d.matTab;
      let picker = "";
      if (tab === "inv") picker = `<p class="c-fine">${d.inv ? L(`المادة هي محفوظك: ${N(Q.count(live(m).inv))} آية. لو زودت محفوظك بعدين، المراجعة بتشمله.`, `The material is your memorization: ${N(Q.count(live(m).inv))} ayahs. If you add to it later, revision includes it.`) : ""}</p>${btn("mat-inv", d.inv ? L("المادة: محفوظي ✓", "Material: my memorization ✓") : L("استخدم محفوظي", "Use my memorization"), {cls: "c-q", pressed: d.inv})}`;
      if (tab === "juz"){ const on = new Set(d.items.filter(x => x.t === "juz").map(x => x.n));
        picker = `<div class="c-minimap" role="group" aria-label="${L("اختار أجزاء", "Choose juz")}">${Array.from({length: 30}, (_, i) => i + 1).map(n => `<button type="button" class="c-mj${on.has(n) ? " is-on" : ""}" data-act="mat-juz" data-k="${n}" aria-pressed="${on.has(n)}" aria-label="${L(`الجزء ${n}`, `Juz ${n}`)}">${n}</button>`).join("")}</div>`; }
      if (tab === "surah") picker = `<div class="c-fgrid">${surahSelect("mat-s", ui.local.ms || 36, L("السورة", "Surah"))}${btn("mat-add-s", L("أضف السورة", "Add the surah"), {cls: "c-q", icon: "plus"})}</div>`;
      if (tab === "exact"){ const e = ui.local.me || {s: 2, a1: 255, a2: 286};
        picker = `<div class="c-fgrid">${surahSelect("me-s", e.s, L("السورة", "Surah"))}<label class="c-field c-num"><span>${L("من آية", "From ayah")}</span><input type="number" min="1" value="${e.a1}" data-chg="me-a1"></label><label class="c-field c-num"><span>${L("لحد آية", "To ayah")}</span><input type="number" min="1" value="${e.a2}" data-chg="me-a2"></label>${btn("mat-add-e", L("أضف المقطع", "Add the passage"), {cls: "c-q", icon: "plus"})}</div>`; }
      if (tab === "all") picker = btn("mat-all", L("المصحف كله", "The whole Quran"), {cls: "c-q", pressed: d.items.some(x => x.t === "all")});
      const chosen = d.inv ? `<li><span>${L("محفوظي", "My memorization")}</span></li>` : d.items.map((x, i) => `<li><span>${esc(K.range(Q.select([x])))}</span>${btn("mat-rm", "", {cls: "c-icon-btn", icon: "close", k: i, aria: L(`شيل ${K.range(Q.select([x]))}`, `Remove ${K.range(Q.select([x]))}`)})}</li>`).join("");
      mat = `<div class="c-mtabs c-seg" role="group" aria-label="${L("اختار المادة من", "Choose material from")}">${tabsM.map(t => btn("mat-tab", L(t[1], t[2]), {k: t[0], pressed: tab === t[0]})).join("")}</div>${picker}` +
        `<h3 class="c-h4">${L("المادة المختارة", "Chosen material")}</h3>${chosen ? `<ul class="c-chosen" role="list">${chosen}</ul>` : `<p class="c-fine">${L("لسه ما اخترتش مادة.", "No material chosen yet.")}</p>`}` +
        (set.length ? `<p class="c-fine">${L(`${N(Q.count(set))} آية · حوالي ${N(Math.round(K.pages(set)))} صفحة. الأجزاء والسور بتتحوّل لآيات بالظبط ومفيش حاجة بتتعد مرتين.`, `${N(Q.count(set))} ayahs · about ${N(Math.round(K.pages(set)))} pages. Juz and surahs resolve to exact ayahs and nothing is counted twice.`)}</p>` : "");
    }
    return `<section class="c-bstep c-bstep-1" aria-labelledby="c-bs1"><h2 class="c-h2" id="c-bs1"><span class="c-bn">1</span>${L("نوع الخطة والمادة", "Kind of plan and material")}</h2>` +
      (() => { const cur = MODES.find(x => x.id === d.mode); return cur ? `<div class="c-mp-cur c-only-phone"><p><span>${L("نوع الخطة", "Kind of plan")}</span><b>${L(cur.ar, cur.en)}</b><small>${L(cur.d.ar, cur.d.en)}</small></p>${btn("mode-open", ui.local.mopen ? L("خلاص", "Done") : L("غيّر", "Change"), {cls: "c-q", exp: !!ui.local.mopen, ctl: "c-modepick"})}</div>` : ""; })() +
      `<div class="c-modepick${ui.local.mopen || !d.mode ? " is-open" : ""}" id="c-modepick" role="group" aria-label="${L("نوع الخطة", "Kind of plan")}">${MODES.map(x => `<button type="button" class="c-mp" data-act="mode" data-k="${x.id}" aria-pressed="${d.mode === x.id}"><b>${L(x.ar, x.en)}</b><small>${L(x.d.ar, x.d.en)}</small></button>`).join("")}</div>` +
      (d.mode === "memrev" ? `<p class="c-fine">${(() => { const q = P.qasimManzil(live(m).inv); return q ? L(`ومعاها اقتراح: مراجعة ${cnt(q.juz * 2, "hizb")} يوميًا من محفوظك (معدل الطريقة الميسرة للقاسم، حسب محفوظك). هتقدر تضيفها بعد الحفظ.`, `Suggested alongside: revising ${cnt(q.juz * 2, "hizb")} a day of what you know (al-Qasim's rate for your memorization). You can add it after saving.`) : L("الربط والمراجعة هيتقترحوا لما يبقى عندك محفوظ.", "Linking and revision are suggested once you have memorization."); })()}</p>` : "") + mat + `</section>`;
  }
  function bStep2(m, ui, d){
    if (d.mode === "teacher") return `<section class="c-bstep c-bstep-2" aria-labelledby="c-bs2"><h2 class="c-h2" id="c-bs2"><span class="c-bn">2</span>${L("ملاحظة للمهمة", "A note for the assignment")}</h2><label class="c-field"><span>${L("ملاحظة (اختياري)", "Note (optional)")}</span><input type="text" value="${esc(d.as.note)}" data-chg="as-note" maxlength="120"></label></section>`;
    const track = trackOfMode(d.mode), {info} = draftPlan(m, d), units = d.mode === "whole" ? UNIT_OPTS.concat(["cut"]) : UNIT_OPTS;
    let body = `<div class="c-seg" role="group" aria-label="${L("طريقة المقدار", "How to set the amount")}">${[["amount", "مقدار يومي", "Daily amount"], ["end", "تاريخ نهاية", "End date"], ["time", "وقت متاح", "Time available"]].map(x => btn("method", L(x[1], x[2]), {k: x[0], pressed: d.method === x[0]})).join("")}</div>`;
    if (d.method === "amount") body += `<div class="c-fgrid">${field(L("الوحدة", "Unit"), `<select data-chg="unit">${units.map(u => `<option value="${u}"${d.unit === u ? " selected" : ""}>${u === "cut" ? L("الحصص الأسبوعية السبعة", "The seven weekly portions") : unitName(u, 3).replace(/^\S+\s/, "")}</option>`).join("")}</select>`)}` +
      field(L("كل جلسة", "Each session"), stepperNum("amount", d.amount, L("المقدار", "Amount"), 1, 999, unitName(d.unit, d.amount).replace(/^[\d,]+\s/, ""))) + `</div>`;
    if (d.method === "end"){ const r = info.dur || {};
      body += `<div class="c-fgrid">${field(L("الوحدة", "Unit"), `<select data-chg="unit">${units.map(u => `<option value="${u}"${d.unit === u ? " selected" : ""}>${u === "cut" ? L("الحصص الأسبوعية", "Weekly portions") : unitName(u, 3).replace(/^\S+\s/, "")}</option>`).join("")}</select>`)}<label class="c-field"><span>${L("عايز تخلص يوم", "Finish by")}</span><input type="date" value="${d.end}" min="${TODAY}" data-chg="end"></label></div>` +
        `<p class="c-calc" role="status">${r.error === "does-not-fit" ? L(`مش هتلحق: أقرب نهاية ${dS(r.end)} بـ${cnt(r.amount, r.unit)} في الجلسة.`, `Not reachable: the earliest end is ${dS(r.end)} at ${cnt(r.amount, r.unit)} a session.`) : r.error ? (ERR[r.error] || r.error) : L(`يعني ${cnt(r.amount, r.unit)} في الجلسة، ${cnt(r.sessions, "session")}، آخرها ${dS(r.end)}.`, `That is ${cnt(r.amount, r.unit)} a session, ${cnt(r.sessions, "session")}, the last on ${dS(r.end)}.`)}</p>`; }
    if (d.method === "time"){ const r = info.time || {};
      body += field(L("دقايق في الجلسة", "Minutes a session"), stepperNum("minutes", d.minutes, L("الدقايق", "Minutes"), 5, 240, L("د", "min"))) +
        `<p class="c-calc" role="status">${r.error ? "" : L(`تقديري: ${cnt(r.amount, r.unit)} في الجلسة، على أساس ${r.rate.basis === "personal" ? `متوسط آخر ${N(r.rate.n)} جلسة متوقتة` : `المعدل الافتراضي (${N(r.rate.min)} د للصفحة)؛ التقدير الشخصي بيظهر بعد 5 جلسات متوقتة`}.`, `Estimate: ${cnt(r.amount, r.unit)} a session, based on ${r.rate.basis === "personal" ? `the median of your last ${N(r.rate.n)} timed sessions` : `the default rate (${N(r.rate.min)} min a page); a personal estimate appears after 5 timed sessions`}.`)}</p>`; }
    if (track === "sabaq") body += field(L("تكرار كل آية في الحفظ", "Repetitions per ayah"), stepperNum("reps", d.reps, L("التكرار", "Repetitions"), 1, 100, L("مرة", "times"))) +
      `<p class="c-fine">${L("اقتراح من «الطريقة الميسرة لحفظ القرآن» لعبد المحسن القاسم، مش شرط. بيتعد على الشاشة بس.", "A suggestion from al-Qasim's “The Easiest Way to Memorize the Qur'an”, not a rule. Counted on screen only.")}</p>`;
    return `<section class="c-bstep c-bstep-2" aria-labelledby="c-bs2"><h2 class="c-h2" id="c-bs2"><span class="c-bn">2</span>${L("المقدار", "Amount")}</h2>${body}</section>`;
  }
  function bStep3(m, ui, d){
    if (d.mode === "teacher") return "";
    const track = trackOfMode(d.mode);
    return `<section class="c-bstep c-bstep-3" aria-labelledby="c-bs3"><h2 class="c-h2" id="c-bs3"><span class="c-bn">3</span>${L("الجدول", "Schedule")}</h2>` +
      field(L("الأيام", "Days"), `<div class="c-days" role="group" aria-label="${L("أيام الخطة", "Plan days")}">${[6, 0, 1, 2, 3, 4, 5].map(i => `<button type="button" data-act="day" data-k="${i}" aria-pressed="${d.days.includes(i)}" aria-label="${L(DAYN[i][0], DAYN[i][1])}"><span aria-hidden="true">${K.lang === "en" ? DAYS_EN[i] : DAYS[i]}</span></button>`).join("")}</div><small class="c-fine">${esc(daysTxt(d.days))}</small>`) +
      `<div class="c-fgrid"><label class="c-field"><span>${L("تبدأ يوم", "Start on")}</span><input type="date" value="${d.start}" min="${TODAY}" data-chg="start"></label>` +
      (track === "sabaq" ? field(L("الترتيب", "Order"), `<select data-chg="order"><option value="reverse"${d.order === "reverse" ? " selected" : ""}>${L("من آخر المادة لأولها (زي من الناس)", "From the end backwards (like from An-Nas)")}</option><option value="forward"${d.order === "forward" ? " selected" : ""}>${L("بترتيب المصحف", "In Mushaf order")}</option></select>`) : "") +
      (track === "manzil" ? field(L("الدورة", "Cycle"), `<select data-chg="repeat"><option value="1"${d.repeat ? " selected" : ""}>${L("دورات بتتكرر", "Repeating cycles")}</option><option value="0"${d.repeat ? "" : " selected"}>${L("مرة واحدة", "A single pass")}</option></select>`) : "") + `</div></section>`;
  }
  function summaryBar(m, d){
    const {plan, track} = draftPlan(m, d);
    if (d.mode === "teacher"){ const a = d.as; return `<p>${pas(Q.range(a.s, a.a1, a.s, a.a2))} · ${esc(dS(a.day))}</p>`; }
    if (!plan) return `<p>${ERR.invalid}</p>`;
    const lv = live(m), pv = P.preview(null, plan, lv.ctx, activeOthers(lv.plans, plan.id));
    if (pv.errors.length) return `<p class="c-err">${ERR[pv.errors[0].code] || pv.errors[0].code}</p>`;
    const r = P.load([plan], lv.ctx, {days: 14}).find(x => x.min) || {min: 0};
    return `<p><b>${cnt(pv.after.sessions, "session")}</b> · ${track === "manzil" ? L("آخر الدورة", "pass ends") : L("آخر جلسة", "last")} <b>${esc(dS(pv.after.end))}</b> · ${est(r.min)} ${L("(تقديري)", "(estimate)")}${pv.warnings.length ? ` · ${cnt(pv.warnings.length, "note")}` : ""}</p>`;
  }
  function screenBuilder(m, ui){
    const d = draftOf(m, ui), stepNo = ui.local.step || 1;
    const body = `<div class="c-builder" data-step="${stepNo}">${stepper(stepNo)}<form class="c-bform" onsubmit="return false" aria-label="${L("الخطة", "The plan")}">${bStep1(m, ui, d)}${bStep2(m, ui, d)}${bStep3(m, ui, d)}` +
      `<section class="c-bstep c-bstep-4" aria-labelledby="c-pv-h">${planPreview(m, ui, d, true)}</section>` +
      `<div class="c-bnav">${stepNo > 1 ? btn("bstep", L("رجوع", "Back"), {cls: "c-q", k: stepNo - 1}) : ""}${stepNo < 4 ? btn("bstep", stepNo === 3 || d.mode === "teacher" && stepNo === 2 ? L("المعاينة", "Preview") : L("التالي", "Next"), {cls: "c-primary", k: d.mode === "teacher" && stepNo === 2 ? 4 : stepNo + 1}) : ""}</div></form>` +
      `<aside class="c-bprev" aria-label="${L("المعاينة المباشرة", "Live preview")}">${planPreview(m, ui, d, true)}</aside>` +
      `<div class="c-bsum" aria-live="polite">${summaryBar(m, d)}${stepNo < 4 ? btn("bstep", L("شوف المعاينة", "See the preview"), {cls: "c-link", k: 4}) : ""}</div></div>`;
    return area("builder", ui, {title: d.edit ? L("تعديل الخطة", "Edit the plan") : L("خطة جديدة", "New plan"), back: ["plans", L("خطتي", "My Plans")],
      meta: L("المسودة محفوظة لحد ما تحفظ أو تمسح", "The draft is kept until you save or discard it")}, body);
  }
  function screenPreview(m, ui){
    const d = draftOf(m, ui), {plan} = draftPlan(m, d);
    const name = d.mode === "teacher" ? L("مهمة من المحفظ", "Teacher's assignment") : plan ? `${trackName(plan.track)}: ${K.range(plan.inv ? live(m).inv : plan.mem)}` : "";
    return area("preview", ui, {title: L("معاينة الخطة", "Plan preview"), back: ["builder", L("الخطة", "The plan")], meta: esc(name)},
      `<div class="c-preview-s">${planPreview(m, ui, d, true)}</div>`);
  }

  /* ---------- المصحف: the reading surface dominates; a slim session panel (desktop) or a bottom sheet (phone) ---------- */
  function sessionOf(m, ui, prefer){
    const lv = live(m);
    if (ui.local.read) return null;
    if (ui.local.sid){ const e = lv.all.find(x => x.id === ui.local.sid); if (e) return e; }
    if (prefer){ const e = prefer(lv); if (e) return e; }
    return lv.all.find(x => x.status === "partial") || lv.open[0] || null;
  }
  const MODES_M = [["read", "تلاوة", "Reading", "mushaf"], ["new", "حفظ", "Memorize", "guided"], ["consolidate", "تثبيت", "Consolidate", "mushaf"], ["revise", "مراجعة", "Revise", "mushaf"], ["recite", "تسميع", "Self-recite", "recite"]];
  function modeSwitch(cur, e){
    return `<div class="c-seg c-modes-m" role="group" aria-label="${L("وضع الجلسة", "Session mode")}">${MODES_M.map(x => `<a href="#" class="c-btn" data-go="${x[3]}" data-k="md-${x[0]}" role="button" data-local='${esc(JSON.stringify(e ? {sid: e.id, mode: x[0]} : {read: 1, mode: x[0]}))}' aria-pressed="${cur === x[0]}">${L(x[1], x[2])}</a>`).join("")}</div>`;
  }
  /* the verified text of one Mushaf page, split into runs: outside the session, in it and still open, in it and confirmed */
  function pageText(pg, o){
    const r = Q.page(pg)[0], set = o.set || [], done = o.done || [], out = [];
    const cat = g => !Q.has(set, g) ? "out" : Q.has(done, g) ? "done" : "in";
    let cur = o.cur && o.cur >= r[0] && o.cur <= r[1] ? o.cur : (Q.intersect(set, [r]).length ? Q.intersect(set, [r])[0][0] : r[0]);
    for (let g = r[0]; g <= r[1];){
      const [s, a] = Q.sa(g), sEnd = Math.min(r[1], Q.SURAH_START[s - 1] + Q.AYAHS[s - 1] - 1);
      if (a === 1) out.push(`<div class="c-surah"><h3 class="c-surah-t" lang="ar">${K.surahTitle(s)}</h3></div>${s !== 1 && s !== 9 ? K.basmala() : ""}`);
      let html = "";
      for (let x = g; x <= sEnd;){ const c = cat(x); let y = x; while (y + 1 <= sEnd && cat(y + 1) === c) y++;
        const inner = K.ayahs(s, Q.sa(x)[1], Q.sa(y)[1], {hl: c !== "out" ? [x, y] : null, tabbable: true, cur, hide: o.hide && c !== "out", revealed: o.revealed, marks: o.marks});
        const starts = Q.normalize(set).some(q => q[0] === x), ends = Q.normalize(set).some(q => q[1] === y);
        html += (starts && c !== "out" ? `<span class="c-bound" role="img" aria-label="${L("بداية الجلسة", "Session starts")}"></span>` : "") + (c === "out" ? inner : `<span class="c-run c-run-${o.hide ? "hide" : c}">${inner}</span>`) +
          (ends && c !== "out" ? `<span class="c-bound" role="img" aria-label="${L("نهاية الجلسة", "Session ends")}"></span>` : ""); x = y + 1; }
      out.push(`<p class="qj-text c-qtext" lang="ar" dir="rtl">${html}</p>`); g = sEnd + 1;
    }
    return out.join("");
  }
  function sessionPages(set){ const pg = pagesOf(set); if (!pg) return []; const out = []; for (let p = pg[0]; p <= pg[1]; p++) if (Q.intersect(set, Q.page(p)).length) out.push(p); return out; }
  function timerTxt(sec){ const mm = Math.floor(sec / 60), ss = sec % 60; return `${mm < 10 ? "0" : ""}${mm}:${ss < 10 ? "0" : ""}${ss}`; }
  function sessionPanel(m, ui, e, ctx){
    const s = S(m), r = m.reading, tm = s.timer;
    if (!e) return `<div class="c-sp-in"><p class="c-sp-k">${tmark("read")}<span>${L("قراءة حرّة", "Free reading")}</span></p><h2 class="c-sp-p">${L(`صفحة ${ctx.page}`, `Page ${ctx.page}`)}</h2>` +
      `<p class="c-sp-f">${L(`علامة الختمة على صفحة ${r.page}`, `Khatma bookmark on page ${r.page}`)}${r.goal ? L(` · الورد ${cnt(r.goal, "page")}`, ` · goal ${cnt(r.goal, "page")}`) : ""}</p>` +
      `<div class="c-sp-nav">${btn("pg", L("الصفحة اللي فاتت", "Previous page"), {cls: "c-q", k: "-1", icon: K.lang === "en" ? "back" : "chev", dis: ctx.page <= 1})}${btn("pg", L("الصفحة الجاية", "Next page"), {cls: "c-q", k: "1", icon: K.lang === "en" ? "chev" : "back", dis: ctx.page >= 604})}</div>` +
      btn("read-page", L("قريت الصفحة دي", "I read this page"), {cls: "c-primary", icon: "check"}) + modeSwitch("read", null) +
      `<p class="c-fine">${L("القراءة بتتسجّل في الختمة بس، ومش بتتحسب حفظ أو مراجعة.", "Reading counts towards the khatma only, never as memorization or revision.")}</p></div>`;
    const tn = e.teacher ? "teacher" : e.track, open = Q.subtract(e.ranges, e.done), nextG = open.length ? open[0][0] : null;
    const curMode = ui.local.mode || ({new: "new", consolidate: "consolidate", revise: "revise", recite: "recite"})[e.kind] || "revise";
    const pages = ctx.pages, k = pages.indexOf(ctx.page), prevI = K.lang === "en" ? "back" : "chev", nextI = K.lang === "en" ? "chev" : "back";
    /* passages: a linking session is several passages; anything else is one passage walked page by page */
    const parts = passagesOf(e), at = ctx.cur || nextG || parts[0][0][0], pi = Math.max(0, parts.findIndex(r => Q.has(r, at)));
    const nav = parts.length > 1 ?
      `<div class="c-sp-nav" role="group" aria-label="${L("المقاطع في الجلسة", "Passages in the session")}">${btn("pass", "", {cls: "c-icon-btn c-q", icon: prevI, k: pi - 1, dis: pi <= 0, aria: L("المقطع اللي فات", "Previous passage")})}` +
        `<p class="c-sp-pos"><b>${L(`المقطع ${pi + 1} من ${parts.length}`, `Passage ${pi + 1} of ${parts.length}`)}</b><span>${pas(parts[pi])}</span></p>${btn("pass", "", {cls: "c-icon-btn c-q", icon: nextI, k: pi + 1, dis: pi >= parts.length - 1, aria: L("المقطع الجاي", "Next passage")})}</div>` :
      `<div class="c-sp-nav" role="group" aria-label="${L("صفحات الجلسة", "Pages of the session")}">${btn("pg", "", {cls: "c-icon-btn c-q", icon: prevI, k: "-1", dis: k <= 0, aria: L("الصفحة اللي فاتت في الجلسة", "Previous page of the session")})}` +
        `<p class="c-sp-pos"><b>${L(`صفحة ${k + 1} من ${pages.length}`, `Page ${k + 1} of ${pages.length}`)}</b><span>${L(`صفحة المصحف ${ctx.page}`, `Mushaf page ${ctx.page}`)}</span></p>${btn("pg", "", {cls: "c-icon-btn c-q", icon: nextI, k: "1", dis: k >= pages.length - 1, aria: L("الصفحة الجاية في الجلسة", "Next page of the session")})}</div>`;
    return `<div class="c-sp-in"><p class="c-sp-k">${tmark(tn)}<span>${esc(tt(e.title))}</span></p><h2 class="c-sp-p">${pas(e.ranges)}</h2>` +
      `<p class="c-sp-f">${e.done.length ? L("اتأكد ", "Confirmed ") + pas(e.done) + " · " : ""}${open.length ? L("فاضل ", "Open ") + pas(open) : L("اتأكدت كلها", "All confirmed")}</p>` +
      (nextG ? btn("jump-next", L(`روح للآية الجاية: ${Q.sa(nextG)[1]}`, `Go to the next unfinished ayah: ${Q.sa(nextG)[1]}`), {cls: "c-link", icon: "flag"}) : "") +
      go("confirm", L("سجّل اللي خلصته", "Record what you finished"), {cls: "c-primary c-wide", icon: "check", local: {sid: e.id, from: "mushaf"}}) +
      nav +
      `<div class="c-sp-timer">${ic("clock")}<span class="c-timer" data-timer>${timerTxt(tm.sec)}</span>${btn("timer", tm.run ? L("وقّف الوقت", "Pause timer") : L("ابدأ الوقت", "Start timer"), {cls: "c-link", pressed: tm.run})}<small>${L("اختياري، وبيقف لما الصفحة تستخبى", "optional; pauses when the page is hidden")}</small></div>` +
      `<p class="c-sp-lbl">${L("الوضع", "Mode")}</p>` + modeSwitch(curMode, e) +
      `<div class="c-sp-tools">${btn("focus", ui.chromeOn ? L("وضع التركيز", "Focus mode") : L("رجّع الأدوات", "Show app controls"), {cls: "c-q", icon: "focus", pressed: !ui.chromeOn})}` +
      btn("pmode", ctx.pm ? L("اعرض النص", "Show the text") : L("صفحة المصحف", "Mushaf page"), {cls: "c-q", icon: ctx.pm ? "list" : "book", pressed: !!ctx.pm}) +
      `<button type="button" class="c-btn c-q" data-act="listen" aria-describedby="c-aud">${ic("ear")}<span>${L("استمع", "Listen")}</span></button></div>` +
      `<p class="c-fine" id="c-aud">${L("الصوت للعرض بس في النموذج (في التطبيق من القراء الخمسة والكاش).", "Audio is shown only in the prototype (in the app: the five reciters and the offline cache).")}</p>` +
      `<p class="c-fine">${L(`علامة الختمة على صفحة ${r.page} منفصلة: الجلسة دي مش بتحرّكها.`, `The khatma bookmark (page ${r.page}) is separate: this session never moves it.`)}</p>` +
      go("wird", L("خروج من الجلسة", "Leave the session"), {cls: "c-link"}) + `</div>`;
  }
  const passagesOf = e => e.items && e.items.length > 1 ? e.items.map(i => Q.normalize(i.r)) : Q.normalize(e.ranges).length > 1 ? Q.normalize(e.ranges).map(r => [r]) : [Q.normalize(e.ranges)];
  function screenMushaf(m, ui){
    const e = sessionOf(m, ui), s = S(m);
    const set = e ? e.ranges : [], done = e ? e.done : [], open = e ? Q.subtract(set, done) : [];
    const pages = e ? sessionPages(set) : [];
    const nextG = open.length ? open[0][0] : set.length ? set[0][0] : null;
    let page = ui.local.page || (nextG ? Q.unitOf(nextG).page : (m.reading.page || 1));
    if (e && !pages.includes(page) && !ui.local.free) page = pages[0];
    const ctx = {page, pages, pm: ui.local.pm, cur: ui.local.cur};
    const jz = Q.unitOf(Q.page(page)[0][0]), sName = K.surah(jz.s);
    const reading = ctx.pm ? `<div class="c-pageimg" role="img" aria-label="${L(`صفحة ${page} من المصحف`, `Mushaf page ${page}`)}"><p class="c-pageimg-n">${L(`صفحة ${page}`, `Page ${page}`)}</p><p>${L("في التطبيق بتظهر هنا صورة الصفحة زي ما هي، من غير أي علامات أو تظليل عليها: الصور مالهاش إحداثيات للآيات.", "In the app the page image appears here exactly as it is, with no marks or shading on it: page images have no ayah coordinates.")}</p>` +
      (e ? `<p>${L("حدود الجلسة: ", "Session boundaries: ")}${pas(set)} · ${pageTxt(set)}</p>` : "") + btn("pmode", L("اعرض النص عشان تشوف الحدود", "Show the text to see the boundaries"), {cls: "c-q", icon: "list"}) + `</div>` :
      `<div class="c-page" data-page="${page}"><p class="c-page-h"><span>${esc(sName)}</span>${e && Q.intersect(done, Q.page(page)).length ? `<span class="c-key"><i class="c-key-done"></i>${L("اتأكد", "confirmed")}<i class="c-key-open"></i>${L("فاضل", "open")}</span>` : ""}<span>${L(`الجزء ${jz.juz}`, `Juz ${jz.juz}`)} · ${L(`صفحة ${page}`, `page ${page}`)}</span></p>${pageText(page, {set, done, cur: ui.local.cur || nextG})}</div>`;
    const sheetOpen = !!ui.local.sheet, tn = e ? (e.teacher ? "teacher" : e.track) : "read";
    const oneLine = e ? `<p class="c-sheet-1">${tmark(tn)}<b>${pas(e.ranges)}</b><span>${open.length ? L(`فاضل ${N(Q.count(open))}`, `${N(Q.count(open))} open`) : L("خلصت", "done")}</span></p>` : `<p class="c-sheet-1">${tmark("read")}<b>${L(`صفحة ${page}`, `Page ${page}`)}</b></p>`;
    const sheet = `<section class="c-sheet${sheetOpen ? " is-open" : ""}${ui.chromeOn ? "" : " is-focus"}" aria-label="${L("لوحة الجلسة", "Session panel")}"><div class="c-sheet-bar">${oneLine}` +
      (e ? go("confirm", L("سجّل", "Record"), {cls: "c-primary c-sheet-rec", local: {sid: e.id, from: "mushaf"}, k: "rec1"}) : "") +
      `<button type="button" class="c-icon-btn c-sheet-x" data-act="sheet" aria-expanded="${sheetOpen}" aria-controls="c-sp" aria-label="${sheetOpen ? L("صغّر لوحة الجلسة", "Collapse the session panel") : L("كبّر لوحة الجلسة", "Expand the session panel")}">${ic(sheetOpen ? "minus" : "plus")}</button></div>` +
      `<div class="c-sp" id="c-sp">${sessionPanel(m, ui, e, ctx)}</div></section>`;
    const title = e ? L("جلسة في المصحف", "Mushaf session") : L("المصحف", "Mushaf");
    return area("mushaf", ui, {title, meta: e ? `${trackName(tn)} · ${pas(e.ranges)}` : L("برواية حفص عن عاصم · الرسم العثماني", "Hafs from Asim · Uthmani script"), cls: ui.chromeOn ? "" : "c-focus", noHead: !ui.chromeOn},
      `<div class="c-mushaf"><div class="c-read-surface">${reading}</div>${sheet}</div>`);
  }

  /* ---------- guided memorization: استمع ← كرّر ← سمّع ← اربط (on screen only; nothing is recorded) ---------- */
  const GSTEPS = [["listen", "استمع", "Listen", "ear"], ["repeat", "كرّر", "Repeat", "repeat"], ["recite", "سمّع", "Recite", "eyeoff"], ["link", "اربط", "Link", "link"]];
  function guidedSession(m, ui){
    const e = sessionOf(m, ui, lv => lv.all.find(x => x.track === "sabaq" && x.status !== "done"));
    if (e) return {e, set: e.ranges};
    return {e: null, set: Q.range(114, 1, 114, 6)};
  }
  function screenGuided(m, ui){
    const {e, set} = guidedSession(m, ui), s = S(m), key = e ? e.id : "free";
    const st = s.guided[key] || (s.guided[key] = {g: (e && e.status === "partial" ? Q.subtract(e.ranges, e.done)[0][0] : Q.normalize(set)[0][0]), step: 0, n: 0, reps: e && e.p && e.p.reps || 20, linkN: 10, revealed: false, seen: {}});
    const g = st.g, [sur, ay] = Q.sa(g), list = []; Q.normalize(set).forEach(([a, b]) => { for (let x = a; x <= b; x++) list.push(x); });
    const k = list.indexOf(g), step = GSTEPS[st.step], marked = s.marks.some(x => Q.has(x.r, g));
    const rail = `<ol class="c-grail" role="list" aria-label="${L("خطوات الحفظ", "Memorization steps")}">${GSTEPS.map((x, i) => `<li${i === st.step ? ' aria-current="step" class="is-cur"' : i < st.step ? ' class="is-past"' : ""}><button type="button" data-act="g-step" data-k="${i}">${ic(x[3])}<span>${L(x[1], x[2])}</span></button></li>`).join(`<li class="c-grail-sep" aria-hidden="true">${K.lang === "en" ? "→" : "←"}</li>`)}</ol>`;
    let ctl = "";
    if (step[0] === "listen") ctl = `<p class="c-g-what">${L("اسمع الآية من القارئ اللي اخترته، مرة أو أكتر.", "Listen to the ayah from your chosen reciter, once or more.")}</p><div class="c-g-a">${btn("listen", L("استمع للآية", "Listen to the ayah"), {cls: "c-q", icon: "play"})}${btn("g-next", L("التالي: كرّر", "Next: repeat"), {cls: "c-primary"})}</div><p class="c-fine">${L("الصوت للعرض بس في النموذج. في التطبيق: من غير نت ومن غير ملف محفوظ، الخطوة دي بتتخطّى.", "Audio is shown only in the prototype. In the app, offline without a saved file, this step is skipped.")}</p>`;
    if (step[0] === "repeat") ctl = `<p class="c-g-what">${L("اقرأ الآية وكرّرها لحد ما تثبت. العدّاد على الشاشة بس.", "Read the ayah and repeat it until it settles. The counter lives on screen only.")}</p><div class="c-g-count"><output aria-live="polite"><b>${N(st.n)}</b> / ${N(st.reps)}</output>${btn("g-count", L("كرّرتها", "Repeated it"), {cls: "c-primary c-g-big", icon: "plus"})}${btn("g-count-minus", "", {cls: "c-icon-btn", icon: "minus", aria: L("واحدة أقل", "One less"), dis: !st.n})}</div>` +
      `<div class="c-g-a">${field(L("العدد", "Count"), stepperNum("g-reps", st.reps, L("عدد التكرار", "Repetitions"), 1, 100, ""))}${btn("g-next", L("التالي: سمّع", "Next: recite"), {cls: st.n >= st.reps ? "c-primary" : "c-q"})}</div>`;
    if (step[0] === "recite") ctl = `<p class="c-g-what">${L("النص مخفي. سمّع الآية من حفظك، واكشفها لما تحتاج.", "The text is hidden. Recite the ayah from memory, and reveal it when you need to.")}</p><div class="c-g-a">${btn("g-reveal", st.revealed ? L("اخفيها تاني", "Hide it again") : L("اكشف الآية", "Reveal the ayah"), {cls: "c-q", icon: st.revealed ? "eyeoff" : "eye", pressed: st.revealed})}${btn("g-next", L("التالي: اربط", "Next: link"), {cls: "c-primary"})}</div>`;
    if (step[0] === "link") ctl = `<p class="c-g-what">${k > 0 ? L("اقرأ الآية دي مع اللي قبلها، كأنهم آية واحدة.", "Recite this ayah together with the one before, as one.") : L("أول آية في المقطع: اربطها بآخر آية حفظتها قبل كده.", "First ayah of the passage: link it to the last ayah you memorized before.")}</p><div class="c-g-count"><output aria-live="polite"><b>${N(st.ln || 0)}</b> / ${N(st.linkN)}</output>${btn("g-link", L("ربطتهم", "Linked them"), {cls: "c-primary c-g-big", icon: "plus"})}</div>` +
      `<div class="c-g-a">${k < list.length - 1 ? btn("g-ayah", L("الآية الجاية", "Next ayah"), {cls: "c-primary", k: list[k + 1]}) : go("confirm", L("سجّل اللي خلصته", "Record what you finished"), {cls: "c-primary", local: {sid: e ? e.id : null, from: "guided"}})}</div>`;
    const prevAyah = step[0] === "link" && k > 0 ? `<p class="qj-text c-g-prev" lang="ar" dir="rtl">${K.ayahs(...Q.sa(list[k - 1]), Q.sa(list[k - 1])[1])}</p>` : "";
    const ayahs = `<div class="c-g-ayah">${prevAyah}<p class="qj-text c-g-text" lang="ar" dir="rtl">${K.ayahs(sur, ay, ay, {hide: step[0] === "recite" && !st.revealed, revealed: new Set(), marks: s.marks})}</p></div>`;
    const nav = `<ol class="c-g-nav" role="list" aria-label="${L("آيات المقطع", "Ayahs of the passage")}">${list.map(x => { const sa = Q.sa(x), seen = st.seen[x]; return `<li><button type="button" data-act="g-ayah" data-k="${x}" aria-current="${x === g ? "true" : "false"}" class="${seen ? "is-seen" : ""}${e && Q.has(e.done, x) ? " is-done" : ""}" aria-label="${L(`الآية ${sa[1]}`, `Ayah ${sa[1]}`)}${e && Q.has(e.done, x) ? L("، متأكدة", ", confirmed") : ""}">${sa[1]}</button></li>`; }).join("")}</ol>`;
    const side = `<div class="c-g-side"><h2 class="c-h3">${L("المقطع", "Passage")}</h2>${nav}<p class="c-fine">${L(`هتكمّل من الآية ${ay}، خطوة «${step[1]}» لو قفلت ورجعت.`, `If you close and come back, you continue at ayah ${ay}, step “${step[2]}”.`)}</p>` +
      `<div class="c-g-tools">${btn("g-mark", marked ? L("متعلّمة صعبة", "Marked as difficult") : L("علّمها صعبة", "Mark as difficult"), {cls: "c-q", icon: "flag", pressed: marked})}${btn("g-skip", L("تخطّى الخطوة", "Skip this step"), {cls: "c-q", icon: "chev"})}` +
      go("confirm", L("خلّصتها مع المحفظ", "Done with my teacher"), {cls: "c-q", icon: "teacher", local: {sid: e ? e.id : null, teacher: 1, from: "guided"}, k: "gt"}) + go("confirm", L("سجّل اللي خلصته", "Record what you finished"), {cls: "c-q", icon: "check", local: {sid: e ? e.id : null, from: "guided"}, k: "gc"}) + `</div>` +
      `<p class="c-fine">${L("الخطوات والعدّادات على الشاشة بس. فتح الصفحة أو السماع أو التكرار مش بيتسجّل حفظ؛ اللي بيتسجّل هو تأكيدك.", "Steps and counters live on screen only. Opening, listening or repeating records nothing; only your confirmation does.")}</p></div>`;
    const meta = e ? `${trackName("sabaq")} · ${pas(set)}` : L(`مفيش جلسة حفظ النهارده؛ جرّب الطريقة على ${K.range(set)}`, `No memorization session today; try the method on ${K.range(set)}`);
    return area("guided", ui, {title: L("الحفظ الموجّه", "Guided memorization"), meta, back: ["mushaf", L("المصحف", "Mushaf")]},
      `<div class="c-guided">${rail}<div class="c-g-grid"><div class="c-g-main"><p class="c-g-pos">${L(`الآية ${ay} · ${k + 1} من ${list.length}`, `Ayah ${ay} · ${k + 1} of ${list.length}`)}</p>${ayahs}<div class="c-g-ctl">${ctl}</div></div>${side}</div></div>`);
  }

  /* ---------- self-recitation: hide the verified text, reveal by ayah or by passage (text mode only) ---------- */
  function screenRecite(m, ui){
    const e = sessionOf(m, ui, lv => lv.all.find(x => x.teacher && x.status !== "done") || lv.all.find(x => (x.track === "manzil" || x.track === "sabqi") && x.status !== "done"));
    const set = e ? e.ranges : Q.range(1, 1, 1, 7), s = S(m), key = e ? e.id : "free", rv = s.revealed[key] || (s.revealed[key] = new Set());
    const pages = sessionPages(set), page = ui.local.page && pages.includes(ui.local.page) ? ui.local.page : pages[0];
    const onPage = Q.intersect(set, Q.page(page)), total = Q.count(set), shown = [...rv].filter(g => Q.has(set, g)).length;
    const nextHidden = (() => { for (const [a, b] of Q.normalize(set)) for (let g = a; g <= b; g++) if (!rv.has(g)) return g; return null; })();
    const sel = ui.local.rsel, selMarked = sel && s.marks.find(x => Q.has(x.r, sel));
    const tools = `<div class="c-rc-top"><p class="c-rc-st" role="status">${L(`مكشوف ${N(shown)} من ${N(total)} آية`, `${N(shown)} of ${N(total)} ayahs revealed`)} <small>${L("· للشاشة بس، مش تقييم", "· on screen only, not an evaluation")}</small></p>` +
      `<div class="c-rc-links" role="group" aria-label="${L("كشف وإخفاء", "Reveal and hide")}">${btn("rc-page", L("اكشف الصفحة", "Reveal the page"), {cls: "c-link"})}${btn("rc-all", L("اكشف المقطع كله", "Reveal the whole passage"), {cls: "c-link"})}${btn("rc-hide", L("اخفي الكل", "Hide all"), {cls: "c-link", dis: !shown})}</div></div>`;
    const markBar = sel ? `<div class="c-rc-mark" role="group" aria-label="${L("علّم الآية", "Mark the ayah")}"><p>${L(`الآية ${Q.sa(sel)[1]}`, `Ayah ${Q.sa(sel)[1]}`)}${selMarked ? ` · ${L(K.MARK[selMarked.tag].ar, K.MARK[selMarked.tag].en)}` : ""}</p>` +
      ["forgot", "similar"].map(t => btn("rc-mark", L(K.MARK[t].ar, K.MARK[t].en), {cls: "c-q", k: t, pressed: !!(selMarked && selMarked.tag === t)})).join("") + `</div>` : "";
    const bar = `<div class="c-rc-bar">${markBar}${btn("rc-next", nextHidden ? L(`اكشف الآية ${Q.sa(nextHidden)[1]}`, `Reveal ayah ${Q.sa(nextHidden)[1]}`) : L("كله مكشوف", "All revealed"), {cls: "c-primary c-wide", icon: "eye", dis: !nextHidden})}</div>`;
    const pi = pages.indexOf(page), prevI = K.lang === "en" ? "back" : "chev", nextI = K.lang === "en" ? "chev" : "back";
    const nav = pages.length > 1 ? `<div class="c-sp-nav" role="group" aria-label="${L("صفحات المقطع", "Pages of the passage")}">${btn("rc-pg", "", {cls: "c-icon-btn c-q", icon: prevI, k: "-1", dis: pi <= 0, aria: L("الصفحة اللي فاتت", "Previous page")})}<p class="c-sp-pos"><b>${L(`صفحة ${pi + 1} من ${pages.length}`, `Page ${pi + 1} of ${pages.length}`)}</b><span>${L(`صفحة المصحف ${page}`, `Mushaf page ${page}`)}</span></p>${btn("rc-pg", "", {cls: "c-icon-btn c-q", icon: nextI, k: "1", dis: pi >= pages.length - 1, aria: L("الصفحة الجاية", "Next page")})}</div>` : "";
    const meta = e ? `${trackName(e.teacher ? "teacher" : e.track)} · ${pas(set)}` : L(`مفيش جلسة مراجعة النهارده؛ جرّب على ${K.range(set)}`, `No revision session today; try it on ${K.range(set)}`);
    const text = `<div class="c-page c-rc-page"><p class="c-page-h"><span>${esc(K.surah(Q.sa(onPage[0][0])[0]))}</span><span>${L(`صفحة ${page}`, `page ${page}`)}</span></p>${pageText(page, {set, done: [], hide: true, revealed: rv, cur: sel || nextHidden, marks: s.marks})}</div>`;
    return area("recite", ui, {title: L("التسميع الذاتي", "Self-recitation"), meta, back: ["mushaf", L("المصحف", "Mushaf")]},
      `<div class="c-recite"><div class="c-rc-main">${tools}${text}${nav}${bar}</div><aside class="c-rc-side"><p class="c-fine">${L("اضغط على أي آية تكشفها أو تخفيها؛ اختار آية مكشوفة عشان تعلّمها نسيان أو تشابه.", "Tap any ayah to reveal or hide it; select a revealed ayah to mark it as forgetting or similar.")}</p>` +
      `${go("confirm", L("سجّل اللي خلصته", "Record what you finished"), {cls: "c-primary c-wide", icon: "check", local: {sid: e ? e.id : null, from: "recite"}})}` +
      `<p class="c-fine">${L("مفيش تقييم تلقائي ولا تعرّف على الصوت. الإخفاء في وضع النص بس، لأن صور الصفحات مالهاش إحداثيات.", "No automatic evaluation and no speech recognition. Hiding works in text mode only, because page images have no coordinates.")}</p></aside></div>`);
  }

  /* ---------- the confirm sheet: what was actually done (nothing is recorded before «سجّل») ---------- */
  function screenConfirm(m, ui){
    const lv = live(m), e = sessionOf(m, ui), s = S(m), from = ui.local.from || "wird";
    const behind = from === "mushaf" ? screenMushaf(m, Object.assign({}, ui, {local: {sid: e && e.id}})) : screenWird(m, Object.assign({}, ui, {local: {}}));
    let body;
    if (!e) body = `<h2 class="c-h2" id="c-cf-h" data-autofocus>${L("سجّل اللي خلصته", "Record what you finished")}</h2><p class="c-fine">${L("مفيش جلسة مفتوحة النهارده. التسجيل من هنا بيبقى جلسة زيادة على المقطع اللي اخترته.", "No open session today. Recording from here makes an extra session for the passage you chose.")}</p><div class="c-cf-a">${go("wird", L("رجوع", "Back"), {cls: "c-q"})}</div>`;
    else {
      const part = ui.local.part, open = Q.subtract(e.ranges, e.done), og = Q.normalize(open), first = og[0][0], lastG = og[og.length - 1][1];
      const upTo = ui.local.upTo || Math.min(lastG, first + Math.max(0, Math.floor((lastG - first) / 2)));
      const doneNow = part ? Q.intersect(open, [[first, upTo]]) : open, rest = Q.subtract(open, doneNow);
      const isNew = e.track === "sabaq" || e.kind === "new", fb = ui.local.fb, byT = ui.local.byT !== undefined ? ui.local.byT : !!ui.local.teacher, inv = ui.local.inv !== false, min = ui.local.min || (s.timer.sec ? Math.max(1, Math.round(s.timer.sec / 60)) : e.min || 10);
      const marks = s.marks.filter(x => Q.overlaps(x.r, e.ranges)).concat(m.marks.filter(x => x.day === TODAY && Q.overlaps(x.r, e.ranges)));
      body = `<p class="c-cf-k">${tmark(e.teacher ? "teacher" : e.track)}<span>${esc(tt(e.title))}</span></p><h2 class="c-h2 c-cf-h" id="c-cf-h" data-autofocus>${L("سجّل اللي خلصته", "Record what you finished")}</h2>` +
        `<p class="c-cf-p">${pas(open)}${e.done.length ? ` <small>${L("(اللي فاضل منها)", "(what is still open)")}</small>` : ""}</p>` +
        `<div class="c-seg c-cf-seg" role="group" aria-label="${L("خلّصت قد إيه", "How much did you finish")}">${btn("cf-all", L("خلّصت كله", "All of it"), {pressed: !part})}${btn("cf-part", L("خلّصت جزء", "Part of it"), {pressed: !!part})}</div>` +
        (part ? `<div class="c-cf-part">${field(L("وصلت لحد الآية", "I reached ayah"), stepperNum("cf-upto", Q.sa(upTo)[1], L("آخر آية وصلتلها", "Last ayah reached"), Q.sa(first)[1], Q.sa(lastG)[1], ""))}` +
          `<p class="c-calc" role="status">${L("هيتسجّل ", "Recorded: ")}${pas(doneNow)}${rest.length ? L(" · فاضل ", " · open: ") + pas(rest) + L(" (تكمّل منها بعدين)", " (you continue from there)") : ""}</p></div>` :
          `<p class="c-calc" role="status">${L("هيتسجّل ", "Recorded: ")}${pas(doneNow)} · ${cnt(Q.count(doneNow), "ayah")}</p>`) +
        (isNew ? `<button type="button" class="c-switch" role="switch" aria-checked="${inv}" data-act="cf-inv"><span class="c-switch-t"><b>${L("ضيفها لمحفوظي", "Add to my memorization")}</b><small>${L("تقدر تتراجع بعدها", "You can undo it afterwards")}</small></span><span class="c-switch-k" aria-hidden="true"></span></button>` : "") +
        `<details class="c-cf-opt"${ui.local.opt ? " open" : ""}><summary data-act="cf-opt">${L("اختياري: تقييمك، المحفظ، الوقت، ملاحظة", "Optional: your feedback, teacher, time, a note")}</summary>` +
        `<div class="c-cf-fb" role="group" aria-label="${L("إحساسك بالمقدار", "How did it go")}">${Object.keys(K.FB).map(k => btn("cf-fb", L(K.FB[k].ar, K.FB[k].en), {k, pressed: fb === k, cls: "c-q"})).join("")}</div>` +
        `<button type="button" class="c-switch" role="switch" aria-checked="${byT}" data-act="cf-byt"><span class="c-switch-t"><b>${L("مع المحفظ", "With my teacher")}</b></span><span class="c-switch-k" aria-hidden="true"></span></button>` +
        field(L("الوقت", "Time"), stepperNum("cf-min", min, L("الدقايق", "Minutes"), 1, 240, L("د", "min"))) +
        `<label class="c-field"><span>${L("ملاحظة على الجلسة", "A note on the session")}</span><textarea rows="2" maxlength="600" data-chg="cf-note">${esc(ui.local.note || "")}</textarea></label>` +
        `<h3 class="c-h4">${L("علامات على آيات", "Marks on ayahs")}</h3>` + (marks.length ? `<ul class="c-mini" role="list">${marks.map(x => `<li>${pas(x.r)} <span>${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}</span></li>`).join("")}</ul>` : "") +
        `<div class="c-fgrid c-cf-mk"><label class="c-field c-num"><span>${L("الآية", "Ayah")}</span><input type="number" min="${Q.sa(Q.normalize(e.ranges)[0][0])[1]}" max="${Q.sa(Q.normalize(e.ranges).slice(-1)[0][1])[1]}" value="${ui.local.mkA || Q.sa(first)[1]}" data-chg="cf-mka"></label>` +
        `<label class="c-field"><span>${L("النوع", "Kind")}</span><select data-chg="cf-mkt">${Object.keys(K.MARK).map(k => `<option value="${k}"${(ui.local.mkT || "forgot") === k ? " selected" : ""}>${L(K.MARK[k].ar, K.MARK[k].en)}</option>`).join("")}</select></label>${btn("cf-mark", L("علّم", "Mark"), {cls: "c-q", icon: "flag"})}</div></details>` +
        `<div class="c-cf-a">${btn("cf-save", L("سجّل", "Record"), {cls: "c-primary", icon: "check"})}${go(from, L("لسه", "Not yet"), {cls: "c-q", local: {sid: e.id}})}</div>` +
        `<p class="c-fine">${L("التصحيح بعدين من رحلتي، ومش بيغيّر محفوظك. مفيش تقييم تلقائي للتلاوة.", "Corrections later go through My Journey and never change your memorization. There is no automatic evaluation.")}</p>`;
    }
    return `<div class="c-cf-wrap"><div class="c-scrim" aria-hidden="true"></div><section class="c-cf" role="dialog" aria-modal="true" aria-labelledby="c-cf-h">${body}</section></div>` +
      `<div class="c-behind" inert aria-hidden="true">${behind}</div>`;
  }

  /* ---------- after confirming: the completion moment on وردي ---------- */
  function screenComplete(m, ui){
    const s = S(m), lv = live(m);
    if (!s.justDone){
      if (lv.now && lv.now.p){ s.done[lv.now.id] = "all"; s.justDone = {ranges: lv.now.ranges, id: lv.now.id, plan: lv.now.plan, track: lv.now.track}; bump(m); }
      else if (m.doneToday.length){ const last = m.doneToday[m.doneToday.length - 1]; s.justDone = {ranges: last.done, id: last.id, plan: last.plan, fixture: true}; }
    }
    return screenWird(m, ui);
  }

  /* ---------- the hero gallery (prototype-only page) ---------- */
  function screenHeroes(m, ui){
    const list = [["first", "أول استخدام", "First use"], ["last5", "محفوظ من غير خطة", "Memorization, no plan"], ["multi", "الجلسة الجاية", "Next session"], ["partial", "جلسة نصها خلص", "Half-done session"],
      ["lighter", "يوم أخف", "Lighter day"], ["returning", "رجوع بعد انقطاع", "Back after missed days"], ["paused", "مراجعة بس", "Revision only"], ["hafiz", "حافظ كامل", "Complete hafiz"],
      ["beginner", "مبتدئ", "Beginner"], ["scattered", "محفوظ متفرق", "Scattered memorization"], ["done", "اليوم خلص", "Day complete"], ["rest", "يوم راحة", "Rest day"]];
    const tiles = list.map(([f, ar, en], i) => {
      let mm, lv;
      if (f === "rest"){ mm = ui.models.multi || (ui.models.multi = QJ.model("multi")); lv = {now: null, all: [], open: [], today: [], flags: Object.assign({}, mm.flags, {rest: true, done: false}), plans: mm.plans, ctx: mm.ctx}; }
      else { mm = ui.models[f] || (ui.models[f] = QJ.model(f)); lv = live(mm); }
      const sit = f === "rest" ? "patience" : ZAD.situation(Object.assign({}, mm, {flags: lv.flags, today: lv.today})), z = ZAD.pick(sit, TODAY, 0);
      const fake = {local: {}, state: ui.state, chromeOn: true}, strip = nowStrip(mm, fake, lv).replace(/c-now-h/g, "c-now-h-" + i) + (f === "rest" ? "" : dayNote(mm, fake, lv));
      return `<li class="c-hero-tile"><p class="c-hero-l"><b>${L(ar, en)}</b> <span>${L("زاد:", "Zād:")} ${L(ZAD.CTX[sit].ar, ZAD.CTX[sit].en)}</span></p>` +
        (z && ui.state.m !== "hidden" ? `<p class="c-zad-t c-zad-static"><span class="c-zad-k">${L("زاد", "Zād")}</span>${esc(ZAD.fill(L(z.ar, z.en), zadVars(mm)))}</p>` : "") + `<div class="c-hero-s" inert>${strip}</div></li>`; }).join("");
    return area("heroes", ui, {title: L("معرض: شريط «الآن» في كل حالة", "Gallery: the “now” strip in each situation"), meta: L("صفحة للنموذج بس، مش جزء من التطبيق. كل حالة من بيانات تجريبية حقيقية للمحرّك.", "A prototype-only page, not part of the app. Each situation comes from a real engine fixture.")},
      `<ul class="c-heroes" role="list">${tiles}</ul>`);
  }

  /* ---------- رحلتي: the notebook of difficult passages ---------- */
  function allMarks(m){ return m.marks.concat(S(m).marks.map(x => Object.assign({day: TODAY, kind: "new", session: null, proto: true}, x))).sort((a, b) => a.r[0][0] - b.r[0][0]); }
  function screenNotebook(m, ui){
    const lv = live(m), tag = ui.local.tag || "all", list = allMarks(m).filter(x => tag === "all" || x.tag === tag), sab = lv.plans.find(p => p.track === "sabqi" && p.state === "active"), s = S(m);
    const counts = Object.keys(K.MARK).map(k => [k, allMarks(m).filter(x => x.tag === k).length]);
    const filt = `<div class="c-seg c-mtabs" role="group" aria-label="${L("فلتر حسب النوع", "Filter by kind")}">${btn("nb-tag", L(`الكل ${allMarks(m).length}`, `All ${allMarks(m).length}`), {k: "all", pressed: tag === "all"})}${counts.map(([k, c]) => btn("nb-tag", `${L(K.MARK[k].ar, K.MARK[k].en)} ${c}`, {k, pressed: tag === k})).join("")}</div>`;
    const items = list.map((x, i) => { const [s1, a1] = Q.sa(x.r[0][0]), pg = Q.unitOf(x.r[0][0]).page, key = x.r[0][0] + "-" + x.tag;
      return `<li class="c-nb"><div class="c-nb-h"><span class="c-nb-tag c-mk-${x.tag}">${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}</span><span class="c-nb-p">${pas(x.r)}</span><span class="c-nb-d">${esc(relDay(x.day))} · ${kindName(x.kind)}</span></div>` +
        (x.t ? `<p class="c-nb-t">${esc(x.t)}</p>` : "") + `<div class="c-nb-a">${go("mushaf", L("افتح في المصحف", "Open in the Mushaf"), {cls: "c-link", icon: "book", local: {read: 1, page: pg, cur: x.r[0][0], free: 1}, k: "o" + i})}` +
        (s.queued.has("nb" + key) ? `<span class="c-done-t">${ic("check")}${L("في طابور التثبيت", "In the consolidation queue")}</span>` : sab ? btn("nb-queue", L("راجعها في التثبيت", "Review it in consolidation"), {cls: "c-link", icon: "repeat", k: key}) : "") + `</div></li>`; }).join("");
    const body = `<div class="c-notebook">${filt}${list.length ? `<ul class="c-nbl" role="list">${items}</ul>` : `<div class="c-empty"><p>${tag === "all" ? L("مفيش مقاطع متعلّمة لسه. لما تعلّم آية في جلسة (نسيان، تشابه، ربط، ملاحظة من المحفظ) بتظهر هنا بالظبط.", "No marked passages yet. When you mark an ayah in a session (forgetting, similar verses, linking, a teacher's note) it shows here exactly.") : L("مفيش علامات من النوع ده.", "No marks of this kind.")}</p></div>`}` +
      `<p class="c-fine">${L("العلامات بتتحفظ على الجلسة نفسها. الملاحظات المستقلة (من غير جلسة) قرار مفتوح (D3).", "Marks are stored on the session itself. Standalone notes (without a session) are an open decision (D3).")}</p></div>`;
    return area("notebook", ui, {title: L("دفتر المقاطع الصعبة", "Difficult passages"), back: ["journey", L("رحلتي", "My Journey")], meta: L("علاماتك على آيات بعينها، بترتيب المصحف", "Your marks on exact ayahs, in Mushaf order")}, body);
  }

  /* ---------- رحلتي: the ledger ---------- */
  function calendar(m, ui){
    const view = ui.local.cv || "month", cal = m.cal, byDay = Object.fromEntries(cal.map(c => [c.d, c]));
    const glyph = st => ({done: ic("check", null, 12), partial: `<i class="c-half" aria-hidden="true"></i>`, planned: `<i class="c-ring" aria-hidden="true"></i>`, rest: `<i class="c-dash" aria-hidden="true"></i>`, none: "", future: ""})[st] || "";
    const cell = d => { const c = byDay[d]; if (!c) return `<li class="c-cal-x" aria-hidden="true"></li>`; const lab = L(K.CAL[c.state].ar, K.CAL[c.state].en);
      return `<li class="c-cal-d is-${c.state}${d === TODAY ? " is-today" : ""}" aria-label="${esc(dS(d) + ": " + lab + (c.n ? L(`، ${c.n} آية`, `, ${c.n} ayahs`) : ""))}"><span class="c-cal-n" aria-hidden="true">${+d.slice(8)}</span><span class="c-cal-g" aria-hidden="true">${glyph(c.state)}</span></li>`; };
    let grid = "";
    const head = `<li class="c-cal-wd" aria-hidden="true">${[6, 0, 1, 2, 3, 4, 5].map(i => K.lang === "en" ? DAYS_EN[i] : DAYS[i]).join(`</li><li class="c-cal-wd" aria-hidden="true">`)}</li>`;
    if (view === "week"){ const start = (() => { let d = TODAY; while (P.weekday(d) !== 6) d = P.addDays(d, -1); return d; })();
      grid = `<ul class="c-cal" role="list" aria-label="${L("الأسبوع ده", "This week")}">${head}${Array.from({length: 7}, (_, k) => cell(P.addDays(start, k))).join("")}</ul>`; }
    else { const months = view === "month2" ? ["2026-11", "2026-12"] : ["2026-12"];
      grid = months.map(mo => { const first = mo + "-01", lead = (P.weekday(first) + 1) % 7, len = new Date(Date.UTC(+mo.slice(0, 4), +mo.slice(5, 7), 0)).getUTCDate();
        return `<h3 class="c-h4">${esc(K.day(first, {month: "long", year: "numeric"}))}</h3><ul class="c-cal" role="list" aria-label="${esc(K.day(first, {month: "long", year: "numeric"}))}">${head}${Array.from({length: lead}, () => `<li class="c-cal-x" aria-hidden="true"></li>`).join("")}${Array.from({length: len}, (_, k) => cell(`${mo}-${String(k + 1).padStart(2, "0")}`)).join("")}</ul>`; }).join(""); }
    const legend = `<ul class="c-legend" role="list">${["done", "partial", "planned", "rest", "none", "future"].map(st => `<li><span class="c-cal-d c-lg-cal is-${st}" aria-hidden="true"><span class="c-cal-g">${glyph(st)}</span></span>${L(K.CAL[st].ar, K.CAL[st].en)}</li>`).join("")}</ul>`;
    const views = `<div class="c-seg" role="group" aria-label="${L("المدة", "Range")}">${[["week", "أسبوع", "Week"], ["month", "شهر", "Month"], ["month2", "شهرين", "Two months"]].map(v => btn("cal-view", L(v[1], v[2]), {k: v[0], pressed: view === v[0]})).join("")}</div>`;
    return sec(L("الأيام المسجّلة", "Recorded days"), views + grid + legend + `<p class="c-fine">${L("«لم يُسجّل» معناها إن مفيش جلسة اتأكدت، مش تقصير. السنة مش معروضة: البيانات أقل من شهرين.", "“Not recorded” means no session was confirmed, not a failure. No year view: there are under two months of records.")}</p>`, {hid: hid("cal")});
  }
  function screenJourney(m, ui){
    const lv = live(m), flt = ui.local.jt || "all", s = S(m);
    const sess = lv.sessions.filter(x => x.done.length && x.day <= TODAY).filter(x => flt === "all" || (flt === "teacher" ? x.by === "teacher" || !x.plan : kindTrack(x.kind) === flt)).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at);
    const show = ui.local.allLog ? sess : sess.slice(0, 10);
    const filt = `<div class="c-seg" role="group" aria-label="${L("فلتر السجل", "Filter the log")}">${[["all", "الكل", "All"], ["sabaq", "حفظ", "New"], ["sabqi", "ربط", "Linking"], ["manzil", "مراجعة", "Revision"], ["teacher", "مع المحفظ", "With teacher"]].map(f => btn("j-flt", L(f[1], f[2]), {k: f[0], pressed: flt === f[0]})).join("")}</div>`;
    let lastDay = null;
    const log = show.map(x => { const tn = !x.plan ? "teacher" : kindTrack(x.kind), dayH = x.day !== lastDay ? `<li class="c-log-day"><h3 class="c-h4">${esc(dW(x.day))}</h3></li>` : ""; lastDay = x.day;
      return dayH + `<li class="c-log">${tmark(tn)}<span class="c-log-p">${pas(x.done)}</span><span class="c-log-f">${x.status === "done" ? L("كامل", "complete") : L(`جزء: ${N(Q.count(x.done))} من ${N(Q.count(x.ranges))}`, `part: ${N(Q.count(x.done))} of ${N(Q.count(x.ranges))}`)}` +
        `${x.cyc ? L(` · الدورة ${x.cyc}`, ` · cycle ${x.cyc}`) : ""}${x.min ? L(` · ${N(x.min)} د متسجّلة`, ` · ${N(x.min)} min recorded`) : ""}${x.by === "teacher" ? ` · ${ic("teacher")} ${L("مع المحفظ", "with teacher")}` : ""}${x.fb ? ` · ${L(K.FB[x.fb].ar, K.FB[x.fb].en)}` : ""}${x.marks ? ` · ${cnt(x.marks.length, "note")}` : ""}</span></li>`; }).join("");
    const logSec = sec(L("سجل الجلسات", "Session log"), filt + (sess.length ? `<ol class="c-logl" role="list">${log}</ol>` + (sess.length > 10 ? btn("j-all", ui.local.allLog ? L("أقل", "Fewer") : L(`كل الجلسات (${N(sess.length)})`, `All sessions (${N(sess.length)})`), {cls: "c-link", exp: !!ui.local.allLog}) : "") : `<p class="c-fine">${L("مفيش جلسات متأكدة لسه.", "No confirmed sessions yet.")}</p>`), {hid: hid("log")});
    const cyc = lv.plans.filter(p => p.track === "manzil").map(p => { const st = P.status(p, lv.ctx), past = [];
      for (let c = 1; c < st.cycle; c++){ const d = lv.sessions.filter(x => x.plan === p.id && (x.cyc || 1) === c && x.done.length).map(x => x.day).sort().pop(); past.push(d ? L(`الدورة ${c}: خلصت ${dS(d)}`, `cycle ${c}: completed ${dS(d)}`) : L(`الدورة ${c}`, `cycle ${c}`)); }
      return `<li><p><b>${esc(tt(titleOf(m, p)))}</b></p><p class="c-fine">${L(`الدورة ${st.cycle} شغالة: ${N(st.covered)} من ${N(st.eff)} آية · آخرها ${st.end ? dS(st.end) : "—"}`, `Cycle ${st.cycle} in progress: ${N(st.covered)} of ${N(st.eff)} ayahs · ends ${st.end ? dS(st.end) : "—"}`)}</p>${past.length ? `<p class="c-fine">${past.slice(-3).map(esc).join(" · ")}${past.length > 3 ? L(` · و${N(past.length - 3)} قبلهم`, ` · and ${N(past.length - 3)} before`) : ""}</p>` : ""}</li>`; }).join("");
    const sab = lv.plans.find(p => p.track === "sabqi"), q = sab ? P.progress(sab, lv.ctx) : null;
    const queueSec = sab ? sec(L("طابور التثبيت", "Consolidation queue"), q.open.length ? `<ul class="c-mini" role="list">${q.open.map(i => `<li>${pas(i.r)} <span>${L(`مراجعة ${i.n + 1} من ${i.need}`, `review ${i.n + 1} of ${i.need}`)} · ${i.due ? (i.due <= TODAY ? L("مستحقة النهارده", "due today") : L(`مستحقة ${dS(i.due)}`, `due ${dS(i.due)}`)) : ""}</span></li>`).join("")}</ul>` +
      `<p class="c-fine">${L(`${N(q.items.length - q.open.length)} مقطع خلّصوا مراجعاتهم واتخرّجوا.`, `${N(q.items.length - q.open.length)} passages finished their reviews and graduated.`)}</p>` : `<p class="c-fine">${L("الطابور فاضي دلوقتي.", "The queue is empty right now.")}</p>`, {hid: hid("q")}) : "";
    const nbN = allMarks(m).length;
    const body = `<div class="c-journey"><div class="c-j-main">${calendar(m, ui)}${logSec}</div>` +
      `<div class="c-j-side">${sec(L("التغطية", "Coverage"), hifzFacts(m, totalsOf(m, lv.inv)) + go("hifz", L("الخريطة في محفوظي", "The map in My Memorization"), {cls: "c-link"}), {hid: hid("cv")})}` +
      (cyc ? sec(L("الدورات", "Cycles"), `<ul class="c-cyc" role="list">${cyc}</ul>`, {hid: hid("cy")}) : "") + queueSec +
      sec(L("المقاطع الصعبة", "Difficult passages"), `<p>${nbN ? L(`${cnt(nbN, "mark")} على آيات بعينها.`, `${cnt(nbN, "mark")} on exact ayahs.`) : L("مفيش علامات لسه.", "No marks yet.")}</p>${go("notebook", L("افتح الدفتر", "Open the notebook"), {cls: "c-q", icon: "note"})}`, {hid: hid("nb")}) +
      sec(K.track("read"), `<p class="c-fine">${L(`علامة الختمة صفحة ${m.reading.page} · ختمات ${N(m.reading.khatmas)}. القراءة ليها سجلها لوحدها ومش بتدخل في الحفظ أو المراجعة.`, `Khatma bookmark at page ${m.reading.page} · ${N(m.reading.khatmas)} khatmas. Reading keeps its own record and never counts as memorization or revision.`)}</p>`, {hid: hid("rd")}) +
      sec(L("زاد الحافظ", "Zād al-Hāfiz"), `<p class="c-fine">${L(`رسايل وآيات وأحاديث ونصايح محفوظة (${N(s.saved.size)}).`, `Saved messages, verses, hadith and advice (${N(s.saved.size)}).`)}</p>${go("zad", L("افتح المكتبة", "Open the library"), {cls: "c-q", icon: "book"})}`, {hid: hid("zd")}) + `</div></div>`;
    return area("journey", ui, {title: L("رحلتي", "My Journey"), meta: L("اللي اتسجّل بس، بتواريخه. مفيش درجات ولا نسب.", "Only what was recorded, with its dates. No scores, no percentages.")}, body);
  }

  /* ---------- the Zād library: four categories, visibly distinct ---------- */
  function zItem(m, z, ui){
    const s = S(m), saved = s.saved.has(z.id), ctx = z.ctx ? L(ZAD.CTX[z.ctx].ar, ZAD.CTX[z.ctx].en) : "";
    const acts = `<div class="c-z-a">${btn("zad-save", saved ? L("محفوظة", "Saved") : L("احفظ", "Save"), {cls: "c-link", icon: saved ? "saved" : "save", pressed: saved, k: z.id})}${z.kind === "original" ? btn("zad-hide1", s.hiddenZ.has(z.id) ? L("رجّعها", "Show again") : L("ما تعرضهاش", "Don't show"), {cls: "c-link", k: z.id, pressed: s.hiddenZ.has(z.id)}) : ""}</div>`;
    if (z.kind === "original") return `<li class="c-z c-z-orig"><p class="c-z-k">${L("من كلام حياتي", "Hayati's own words")} · <span>${L("مسودة للتجربة", "illustrative draft")}</span> · ${ctx}</p><p class="c-z-t">${esc(ZAD.fill(L(z.ar, z.en), zadVars(m)))}</p>${acts}</li>`;
    if (z.kind === "quran") return `<li class="c-z c-z-quran"><p class="c-z-k">${L("آية من المصحف", "A verse of the Quran")} · ${ctx}</p><p class="qj-text c-z-q" lang="ar" dir="rtl">${K.ayahs(z.s, z.a, z.a)}</p><p class="c-z-src">${L("سورة ", "Surah ")}${esc(K.surah(z.s))} · ${L("آية", "ayah")} ${z.a} · ${L("النص من quran.json", "text from quran.json")}</p>${acts}</li>`;
    if (z.kind === "hadith"){ const h = K.hadith(z.hid); if (!h) return "";
      return `<li class="c-z c-z-hadith"><p class="c-z-k">${L("حديث", "Hadith")} · <span class="c-z-rev">${L("في انتظار مراجعة D", "awaiting D's review")}</span> · ${ctx}</p><p class="c-z-h" lang="ar" dir="rtl">${esc(h.text)}</p><p class="c-z-src">${esc(h.grade)} · ${esc(h.book)} · ${esc(h.src)} · ${L("رقم", "no.")} ${h.id}</p>${acts}</li>`; }
    return `<li class="c-z c-z-adv"><p class="c-z-k">${L("نصيحة عملية بمصدر", "Sourced practical advice")} · ${ctx}</p><p class="c-z-t">${esc(L(z.ar, z.en))}</p><p class="c-z-src">${esc(L(z.src.ar, z.src.en))} · ${esc(L(z.check.ar, z.check.en))}</p>${acts}</li>`;
  }
  function screenZad(m, ui){
    const s = S(m), cat = ui.local.zc || "all", only = ui.local.zs;
    const all = ZAD.all.filter(z => (cat === "all" || z.kind === cat) && (!only || s.saved.has(z.id)));
    const cats = [["all", "الكل", "All"], ["original", "كلام حياتي", "Hayati's words"], ["quran", "آيات", "Verses"], ["hadith", "أحاديث", "Hadith"], ["advice", "نصايح", "Advice"]];
    const pref = `<div class="c-seg" role="group" aria-label="${L("رسايل زاد في وردي", "Zād messages on وردي")}">${[["full", "كاملة", "Full"], ["reduced", "أقل", "Fewer"], ["hidden", "مخفية", "Hidden"]].map(x => btn("zad-pref", L(x[1], x[2]), {k: x[0], pressed: ui.state.m === x[0]})).join("")}</div>`;
    const body = `<div class="c-zadlib"><div class="c-zl-tools">${field(L("رسايل زاد في وردي", "Zād messages on وردي"), pref)}<div class="c-seg" role="group" aria-label="${L("النوع", "Category")}">${cats.map(c => btn("zad-cat", L(c[1], c[2]), {k: c[0], pressed: cat === c[0]})).join("")}</div>` +
      btn("zad-only", L(`المحفوظ بس (${N(s.saved.size)})`, `Saved only (${N(s.saved.size)})`), {cls: "c-q", pressed: !!only, icon: only ? "saved" : "save"}) + `</div>` +
      `<p class="c-fine">${L("كلام حياتي مسودات للتجربة؛ الكتالوج المعتمد (أكتر من 300 رسالة) في الدفعة D. الآيات من quran.json والأحاديث من hadith.json بدرجتها ومصدرها، ومش بتتكتب باليد.", "Hayati's words here are illustrative drafts; the approved catalogue (300+ messages) is Batch D's. Verses come from quran.json and hadith from hadith.json with grading and source, never typed.")}</p>` +
      (all.length && cat === "all" ? ["quran", "hadith", "advice", "original"].map(kd => { const list = all.filter(z => z.kind === kd); if (!list.length) return ""; const c = cats.find(x => x[0] === kd), h = hid("zc");
        return `<section class="c-zg c-zg-${kd}" aria-labelledby="${h}"><div class="c-sec-h"><h2 class="c-h2" id="${h}">${L(c[1], c[2])}</h2><span class="c-sec-aside">${cnt(list.length, "msg")}</span></div><ul class="c-zl" role="list">${list.slice(0, 3).map(z => zItem(m, z, ui)).join("")}</ul>` +
          (list.length > 3 ? btn("zad-cat", L(`كل ${c[1]} (${N(list.length)})`, `All ${c[2].toLowerCase()} (${N(list.length)})`), {cls: "c-link", k: kd}) : "") + `</section>`; }).join("") :
       all.length ? `<ul class="c-zl" role="list">${all.map(z => zItem(m, z, ui)).join("")}</ul>` : `<div class="c-empty"><p>${L("مفيش حاجة هنا لسه. احفظ رسالة من وردي أو من المكتبة.", "Nothing here yet. Save a message from وردي or from the library.")}</p></div>`) + `</div>`;
    return area("zad", ui, {title: L("مكتبة زاد الحافظ", "Zād al-Hāfiz library"), back: ["journey", L("رحلتي", "My Journey")], meta: L("اختياري، ومن غير إشعارات", "Optional, and without notifications")}, body);
  }

  /* ---------- render, actions, keys ---------- */
  function render(screen, m, ui){
    HID = 0;
    switch (screen){
      case "wird": return screenWird(m, ui);
      case "complete": return screenComplete(m, ui);
      case "heroes": return screenHeroes(m, ui);
      case "confirm": return screenConfirm(m, ui);
      case "hifz": return screenHifz(m, ui);
      case "plans": return screenPlans(m, ui);
      case "builder": return screenBuilder(m, ui);
      case "preview": return screenPreview(m, ui);
      case "mushaf": return screenMushaf(m, ui);
      case "guided": return screenGuided(m, ui);
      case "recite": return screenRecite(m, ui);
      case "notebook": return screenNotebook(m, ui);
      case "journey": return screenJourney(m, ui);
      case "zad": return screenZad(m, ui);
      default: return screenWird(m, ui);
    }
  }
  const say = (ui, ar, en) => ui.announce(L(ar, en));
  function act(name, el, ev, ui){
    const m = ui.model(), s = S(m), k = el.getAttribute("data-k"), lv = live(m), lo = ui.local;
    const d = () => draftOf(m, ui), redraw = patch => { bump(m); ui.set(patch || {}); };
    switch (name){
      /* وردي */
      case "sel": return ui.set({sel: lo.sel === k ? null : k});
      case "tight": return ui.set({tight: !lo.tight});
      case "tight-apply": { const [id, arg] = k.split("|");
        if (id === "lite"){ const [p, n] = arg.split(":"); s.lite = {plan: p, n: +n}; s.small = null; say(ui, "اتطبّق يوم أخف، النهارده بس", "Lighter day applied, today only"); }
        if (id === "small"){ const [p, n] = arg.split(":"); s.lite = {plan: p, n: +n}; s.small = true; say(ui, "اتطبّقت مراجعة صغيرة", "Small revision applied"); }
        if (id === "pause"){ s.pausedNew = true; say(ui, "الحفظ الجديد متوقف؛ المراجعة والربط مكملين", "New memorization paused; revision and linking go on"); }
        if (id === "resume"){ s.pausedNew = false; say(ui, "الحفظ الجديد رجع", "New memorization resumed"); }
        if (id === "extra"){ s.extra = arg; say(ui, "اتضافت جلسة زيادة", "Extra session added"); }
        return redraw(); }
      case "tight-undo": { if (k === "lite" || k === "small"){ s.lite = null; s.small = null; } if (k === "pause") s.pausedNew = null; if (k === "extra") s.extra = null; say(ui, "رجعت زي ما كانت", "Back as it was"); return redraw(); }
      case "read-plus": case "read-minus": { const cur = s.readToday !== null ? s.readToday : m.reading.readToday; s.readToday = Math.max(0, cur + (name === "read-plus" ? 1 : -1)); say(ui, `قريت ${s.readToday} صفحات النهارده`, `${s.readToday} pages read today`); return redraw(); }
      case "zmenu": return ui.set({zmenu: !lo.zmenu});
      case "zad-another": s.zshift++; return redraw();
      case "zad-save": { const id = k || ZAD.pick(ZAD.situation(Object.assign({}, m, {flags: lv.flags, today: lv.today})), TODAY, s.zshift).id; s.saved.has(id) ? s.saved.delete(id) : s.saved.add(id); say(ui, s.saved.has(id) ? "اتحفظت في زاد" : "اتشالت من المحفوظ", s.saved.has(id) ? "Saved to Zād" : "Removed from saved"); return redraw(); }
      case "zad-hide": { const z = ZAD.pick(ZAD.situation(Object.assign({}, m, {flags: lv.flags, today: lv.today})), TODAY, s.zshift); if (z) s.hiddenZ.add(z.id); say(ui, "اتخفت الرسالة دي", "This message is hidden"); return redraw({zmenu: false}); }
      case "zad-hide1": s.hiddenZ.has(k) ? s.hiddenZ.delete(k) : s.hiddenZ.add(k); return redraw();
      case "zad-reduce": ui.state.m = "reduced"; say(ui, "الرسايل بقت أقل", "Fewer messages now"); return redraw({zmenu: false});
      case "zad-pref": ui.state.m = k; return redraw();
      case "zad-cat": return ui.set({zc: k});
      case "zad-only": return ui.set({zs: !lo.zs});
      case "sug-add": { const x = m.suggestions[+k], sab = lv.plans.find(p => p.track === "sabqi"); const r = P.enqueue(sab, [{r: x.r, since: x.day, g: x.g}], lv.ctx);
        s.queued.add(+k); say(ui, r.added ? "اتضاف لطابور التثبيت" : r.waiting ? "موجود في الطابور أصلًا" : "الطابور مليان؛ ما اتضافش", r.added ? "Added to the consolidation queue" : r.waiting ? "Already waiting in the queue" : "The queue is full; not added"); return redraw(); }
      case "sug-no": s.dismissed.add(+k); return redraw();
      case "sug-all": return ui.set({sugAll: !lo.sugAll});
      case "undo-confirm": { const j = s.justDone; if (j && !j.fixture) delete s.done[j.id]; s.justDone = null; say(ui, "اترجع التسجيل", "The record was undone"); return redraw(); }
      case "rec-open": return ui.set({recOpen: !lo.recOpen});
      case "rec-plan": return ui.set({rp: k, recOpen: true});
      case "rec-pick": { const [id, mode, opt] = k.split("|"), p = m.plans.find(x => x.id === id); if (mode === "continue"){ delete s.planOv[id]; s.recMode = null; } else { s.planOv[id] = P.recover(p, m.ctx, mode, JSON.parse(opt)); s.recMode = mode; }
        say(ui, "اتطبّق في النموذج", "Applied in the prototype"); return redraw(); }
      /* محفوظي */
      case "view": return ui.set({view: k});
      case "to-insp": { if (ev) ev.preventDefault(); const t = document.getElementById("c-hinsp"); if (t){ t.scrollIntoView({block: "start"}); t.focus({preventScroll: true}); } return; }
      case "pick": { const q = QUICK.find(x => x[0] === k); const list = []; for (let n = q[3][0]; n <= q[3][1]; n++) list.push(n); return ui.set({selJ: list, exact: null, applied: null, jf: list[0]}); }
      case "juz": { const n = +k, cur = new Set(lo.selJ || []); cur.has(n) ? cur.delete(n) : cur.add(n); return ui.set({selJ: [...cur].sort((a, b) => a - b), exact: null, applied: null, jf: n}); }
      case "sel-clear": return ui.set({selJ: [], exact: null});
      case "ex-open": return ui.set({exOpen: !lo.exOpen});
      case "ex-review": { const x = lo.exactDraft || {s: 18, a1: 11, a2: 20}; const a1 = Math.max(1, Math.min(x.a1, Q.AYAHS[x.s - 1])), a2 = Math.max(a1, Math.min(x.a2, Q.AYAHS[x.s - 1])); return ui.set({exact: {s: x.s, a1, a2}, exactDraft: {s: x.s, a1, a2}, selJ: [], applied: null}); }
      case "inv-add": case "inv-remove": { const inv = s.inv || m.inv, set = lo.exact ? Q.range(lo.exact.s, lo.exact.a1, lo.exact.s, lo.exact.a2) : Q.select(juzItems(lo.selJ || []));
        const n = name === "inv-add" ? Q.count(Q.subtract(set, inv)) : Q.count(Q.intersect(set, inv)); s.invUndo.push(inv); s.inv = name === "inv-add" ? Q.union(inv, set) : Q.subtract(inv, set);
        const msg = name === "inv-add" ? L(`اتضاف ${N(n)} آية لمحفوظك.`, `${N(n)} ayahs added to your memorization.`) : L(`اتشال ${N(n)} آية من محفوظك.`, `${N(n)} ayahs removed from your memorization.`);
        ui.announce(msg); bump(m); return ui.set({applied: msg}); }
      case "inv-undo": { if (s.invUndo.length){ s.inv = s.invUndo.pop(); if (s.inv === m.inv) s.inv = s.invUndo.length ? s.inv : null; } say(ui, "اترجع آخر تعديل", "The last change was undone"); bump(m); return ui.set({applied: null}); }
      case "by-surah": return ui.set({bySurah: !lo.bySurah});
      /* خطتي */
      case "pmenu": return ui.set({pmenu: lo.pmenu === k ? null : k, pdel: null});
      case "plan-state": { const p = lv.plans.find(x => x.id === k); s.planOv[k] = Object.assign({}, p, {state: p.state === "active" ? "paused" : "active"}); say(ui, p.state === "active" ? "الخطة اتوقفت؛ اللي اتأكد محفوظ" : "الخطة رجعت", p.state === "active" ? "Plan paused; everything confirmed is kept" : "Plan resumed"); return redraw(); }
      case "plan-del": return ui.set({pdel: k});
      case "plan-del-no": return ui.set({pdel: null});
      case "plan-del-yes": { const p = lv.plans.find(x => x.id === k); s.planOv[k] = Object.assign({}, p, {state: "ended"}); say(ui, "الخطة اتمسحت في النموذج؛ الجلسات المتأكدة فاضلة في رحلتك", "Plan deleted in the prototype; confirmed sessions stay in your journey"); return redraw({pdel: null, pmenu: null}); }
      /* the builder */
      case "bstep": return ui.set({step: +k, keep: 1});
      case "mode": { s.draft = defaultDraft(m, k); return ui.set({mode: k, keep: 1, mopen: false}); }
      case "mode-open": return ui.set({mopen: !lo.mopen});
      case "mat-tab": d().matTab = k; if (k === "inv") d().inv = true; else if (d().inv && k !== "inv") d().inv = false; return redraw({keep: 1});
      case "mat-inv": d().inv = !d().inv; if (d().inv) d().items = []; return redraw({keep: 1});
      case "mat-juz": { const dd = d(), n = +k, i = dd.items.findIndex(x => x.t === "juz" && x.n === n); if (i >= 0) dd.items.splice(i, 1); else dd.items.push({t: "juz", n}); dd.items = dd.items.filter(x => x.t !== "all"); dd.inv = false; return redraw({keep: 1}); }
      case "mat-add-s": { const dd = d(), n = lo.ms || 36; if (!dd.items.some(x => x.t === "surah" && x.n === n)) dd.items.push({t: "surah", n}); dd.items = dd.items.filter(x => x.t !== "all"); dd.inv = false; return redraw({keep: 1}); }
      case "mat-add-e": { const dd = d(), e = lo.me || {s: 2, a1: 255, a2: 286}; dd.items.push({t: "ayahs", s: e.s, a: Math.min(e.a1, e.a2), a2: Math.max(e.a1, e.a2)}); dd.items = dd.items.filter(x => x.t !== "all"); dd.inv = false; return redraw({keep: 1}); }
      case "mat-all": d().items = [{t: "all"}]; d().inv = false; return redraw({keep: 1});
      case "mat-rm": d().items.splice(+k, 1); return redraw({keep: 1});
      case "method": d().method = k; return redraw({keep: 1});
      case "amount": d().amount = Math.max(1, d().amount + +k); return redraw({keep: 1});
      case "minutes": d().minutes = Math.max(5, d().minutes + 5 * +k); return redraw({keep: 1});
      case "reps": d().reps = Math.max(1, Math.min(100, d().reps + +k)); return redraw({keep: 1});
      case "day": { const dd = d(), n = +k; dd.days = dd.days.includes(n) ? dd.days.filter(x => x !== n) : dd.days.concat([n]).sort(); return redraw({keep: 1}); }
      case "all-ses": return ui.set({allSes: !lo.allSes});
      case "plan-save": { const dd = d();
        if (dd.mode === "teacher"){ say(ui, "اتحفظت المهمة في النموذج؛ هتظهر في وردي يومها", "Assignment saved in the prototype; it shows on وردي on its day"); s.draft = null; bump(m); return ui.go("plans"); }
        const {plan} = draftPlan(m, dd); if (!plan) return;
        if (dd.edit) s.planOv[dd.edit] = plan; else { const id = "new" + ((s.added || []).length + 1); s.added = (s.added || []).concat([P.cleanPlan(Object.assign({}, plan, {id, title: K.range(plan.inv ? lv.inv : plan.mem)}), id)]); }
        s.draft = null; bump(m); say(ui, "اتحفظت الخطة في النموذج", "Plan saved in the prototype"); return ui.go("plans"); }
      /* المصحف */
      case "sheet": return ui.set({sheet: !lo.sheet});
      case "pg": { const e = sessionOf(m, ui), pages = e ? sessionPages(e.ranges) : null, cur = lo.page || (e ? (Q.unitOf((Q.subtract(e.ranges, e.done)[0] || e.ranges[0])[0]).page) : m.reading.page);
        let next; if (pages && !lo.free){ const i = Math.max(0, pages.indexOf(cur)) + +k; next = pages[Math.max(0, Math.min(pages.length - 1, i))]; } else next = Math.max(1, Math.min(604, cur + +k));
        say(ui, `صفحة ${next}`, `Page ${next}`); return ui.set({page: next, cur: null}); }
      case "pass": { const e = sessionOf(m, ui), parts = passagesOf(e), r = parts[Math.max(0, Math.min(parts.length - 1, +k))], g = r[0][0];
        say(ui, `المقطع ${+k + 1}`, `Passage ${+k + 1}`); return ui.set({page: Q.unitOf(g).page, cur: g}); }
      case "jump-next": { const e = sessionOf(m, ui), g = Q.subtract(e.ranges, e.done)[0][0]; return ui.set({page: Q.unitOf(g).page, cur: g}); }
      case "timer": s.timer.run = !s.timer.run; say(ui, s.timer.run ? "الوقت شغال" : "الوقت واقف", s.timer.run ? "Timer running" : "Timer paused"); return ui.set({});
      case "focus": { const on = ui.chromeOn; if (on) ui.local.sheet = false; say(ui, on ? "وضع التركيز: Esc يرجّع الأدوات" : "رجعت أدوات التطبيق", on ? "Focus mode: Esc brings the controls back" : "App controls are back"); return ui.chrome(!on); }
      case "pmode": return ui.set({pm: !lo.pm});
      case "listen": return say(ui, "الصوت مش بيشتغل في النموذج", "Audio does not play in the prototype");
      case "read-page": return say(ui, "اتسجّلت الصفحة في الختمة (في النموذج)", "Page recorded towards the khatma (prototype)");
      /* guided */
      case "g-step": case "g-next": case "g-skip": case "g-count": case "g-count-minus": case "g-reps": case "g-reveal": case "g-link": case "g-ayah": case "g-mark": {
        const {e, set} = guidedSession(m, ui), st = s.guided[e ? e.id : "free"];
        if (name === "g-step") Object.assign(st, {step: +k, n: 0, ln: 0, revealed: false});
        if (name === "g-next" || name === "g-skip"){ if (st.step < 3) Object.assign(st, {step: st.step + 1, revealed: false}); else { const list = []; Q.normalize(set).forEach(([a, b]) => { for (let x = a; x <= b; x++) list.push(x); }); const i = list.indexOf(st.g); if (i < list.length - 1){ st.seen[st.g] = 1; Object.assign(st, {g: list[i + 1], step: 0, n: 0, ln: 0}); } } }
        if (name === "g-count") st.n = Math.min(st.reps, st.n + 1);
        if (name === "g-count-minus") st.n = Math.max(0, st.n - 1);
        if (name === "g-reps") st.reps = Math.max(1, Math.min(100, st.reps + +k));
        if (name === "g-reveal") st.revealed = !st.revealed;
        if (name === "g-link") st.ln = Math.min(st.linkN, (st.ln || 0) + 1);
        if (name === "g-ayah"){ st.seen[st.g] = 1; Object.assign(st, {g: +k, step: 0, n: 0, ln: 0, revealed: false}); }
        if (name === "g-mark"){ const i = s.marks.findIndex(x => Q.has(x.r, st.g)); if (i >= 0) s.marks.splice(i, 1); else s.marks.push({r: [[st.g, st.g]], tag: "forgot"}); say(ui, i >= 0 ? "اتشالت العلامة" : "اتعلّمت؛ هتظهر في التأكيد وفي الدفتر", i >= 0 ? "Mark removed" : "Marked; it shows in the confirm sheet and the notebook"); }
        if (name === "g-count" && st.n === st.reps) say(ui, "وصلت للعدد", "Count reached");
        return redraw(); }
      /* self-recitation */
      case "rc-next": case "rc-page": case "rc-all": case "rc-hide": case "rc-pg": case "rc-mark": {
        const e = sessionOf(m, ui, x => x.all.find(y => y.teacher && y.status !== "done") || x.all.find(y => (y.track === "manzil" || y.track === "sabqi") && y.status !== "done"));
        const set = e ? e.ranges : Q.range(1, 1, 1, 7), rv = s.revealed[e ? e.id : "free"], pages = sessionPages(set), page = lo.page && pages.includes(lo.page) ? lo.page : pages[0];
        if (name === "rc-next"){ for (const [a, b] of Q.normalize(set)) for (let g = a; g <= b; g++) if (!rv.has(g)){ rv.add(g); if (Q.unitOf(g).page !== page) lo.page = Q.unitOf(g).page; say(ui, `الآية ${Q.sa(g)[1]} اتكشفت`, `Ayah ${Q.sa(g)[1]} revealed`); return redraw({rsel: g}); } }
        if (name === "rc-page") Q.intersect(set, Q.page(page)).forEach(([a, b]) => { for (let g = a; g <= b; g++) rv.add(g); });
        if (name === "rc-all") Q.normalize(set).forEach(([a, b]) => { for (let g = a; g <= b; g++) rv.add(g); });
        if (name === "rc-hide"){ rv.clear(); return redraw({rsel: null}); }
        if (name === "rc-pg"){ const i = pages.indexOf(page) + +k; return ui.set({page: pages[Math.max(0, Math.min(pages.length - 1, i))]}); }
        if (name === "rc-mark"){ const g = lo.rsel, i = s.marks.findIndex(x => Q.has(x.r, g)); if (i >= 0 && s.marks[i].tag === k) s.marks.splice(i, 1); else { if (i >= 0) s.marks.splice(i, 1); s.marks.push({r: [[g, g]], tag: k}); } say(ui, "اتسجّلت العلامة للتأكيد", "Mark kept for the confirm sheet"); }
        return redraw(); }
      /* confirm */
      case "cf-all": return ui.set({part: false});
      case "cf-part": return ui.set({part: true});
      case "cf-upto": { const e = sessionOf(m, ui), og = Q.normalize(Q.subtract(e.ranges, e.done)), first = og[0][0], last = og[og.length - 1][1], cur = lo.upTo || Math.min(last, first + Math.max(0, Math.floor((last - first) / 2))); return ui.set({upTo: Math.max(first, Math.min(last, cur + +k))}); }
      case "cf-inv": return ui.set({inv: lo.inv === false});
      case "cf-byt": return ui.set({byT: !(lo.byT !== undefined ? lo.byT : !!lo.teacher)});
      case "cf-fb": return ui.set({fb: lo.fb === k ? null : k});
      case "cf-opt": ev.preventDefault(); return ui.set({opt: !lo.opt});
      case "cf-min": { const e = sessionOf(m, ui), cur = lo.min || (s.timer.sec ? Math.max(1, Math.round(s.timer.sec / 60)) : e && e.min || 10); return ui.set({min: Math.max(1, cur + +k)}); }
      case "cf-mark": { const e = sessionOf(m, ui), a = +(lo.mkA || Q.sa(Q.subtract(e.ranges, e.done)[0][0])[1]), sur = Q.sa(Q.normalize(e.ranges)[0][0])[0], g = Q.gid(sur, a); if (g && Q.has(e.ranges, g)){ s.marks.push({r: [[g, g]], tag: lo.mkT || "forgot"}); say(ui, "اتضافت العلامة", "Mark added"); } return redraw(); }
      case "cf-save": { const e = sessionOf(m, ui); if (!e) return;
        const open = Q.subtract(e.ranges, e.done), og = Q.normalize(open), first = og[0][0], last = og[og.length - 1][1], upTo = lo.upTo || Math.min(last, first + Math.max(0, Math.floor((last - first) / 2)));
        const now = lo.part ? Q.intersect(open, [[first, upTo]]) : open, all = Q.union(e.done, now);
        s.done[e.id] = Q.equals(all, e.ranges) ? "all" : all; s.justDone = {ranges: now, id: e.id, plan: e.plan, track: e.track, part: !!lo.part, isNew: e.track === "sabaq", inv: lo.inv !== false};
        if (e.track === "sabaq" && lo.inv !== false){ s.invUndo.push(s.inv || m.inv); s.inv = Q.union(s.inv || m.inv, now); }
        s.timer = {sec: 0, run: false}; bump(m); say(ui, "اتسجّل", "Recorded"); return ui.go("wird"); }
      /* notebook and journey */
      case "nb-tag": return ui.set({tag: k});
      case "nb-queue": { const [g] = k.split("-"), x = allMarks(m).find(y => String(y.r[0][0]) === g), sab = lv.plans.find(p => p.track === "sabqi"); const r = P.enqueue(sab, [{r: x.r, since: x.day, g: P.METHOD.firmUpGaps.slice()}], lv.ctx); s.queued.add("nb" + k); say(ui, r.added ? "اتضاف لطابور التثبيت" : "موجود في الطابور أصلًا", r.added ? "Added to the consolidation queue" : "Already waiting in the queue"); return redraw(); }
      case "j-flt": return ui.set({jt: k});
      case "j-all": return ui.set({allLog: !lo.allLog});
      case "cal-view": return ui.set({cv: k});
    }
  }
  /* inputs and selects: kept in ui.local or the draft; a change re-renders */
  function onChange(e){
    if (!root.UI || root.UI.state.c !== "C") return;
    const t = e.target, name = t.getAttribute && t.getAttribute("data-chg"); if (!name) return;
    const ui = root.UI, m = ui.model(), s = S(m), v = t.type === "checkbox" ? t.checked : t.value, num = +v, lo = ui.local;
    const dd = () => draftOf(m, ui);
    const ex = Object.assign({s: 18, a1: 11, a2: 20}, lo.exactDraft || lo.exact || {});
    switch (name){
      case "ex-s": ex.s = num; ex.a1 = 1; ex.a2 = Math.min(10, Q.AYAHS[num - 1]); return ui.set({exactDraft: ex});
      case "ex-a1": ex.a1 = num; return ui.set({exactDraft: ex});
      case "ex-a2": ex.a2 = num; return ui.set({exactDraft: ex});
      case "unit": dd().unit = v; if (v === "cut") dd().amount = 1; break;
      case "end": dd().end = v; break;
      case "start": dd().start = v; break;
      case "order": dd().order = v; break;
      case "repeat": dd().repeat = v === "1"; break;
      case "mat-s": return ui.set({ms: num});
      case "me-s": return ui.set({me: Object.assign({s: 2, a1: 255, a2: 286}, lo.me, {s: num, a1: 1, a2: Math.min(10, Q.AYAHS[num - 1])})});
      case "me-a1": return ui.set({me: Object.assign({s: 2, a1: 255, a2: 286}, lo.me, {a1: num})});
      case "me-a2": return ui.set({me: Object.assign({s: 2, a1: 255, a2: 286}, lo.me, {a2: num})});
      case "as-kind": dd().as.kind = v; break;
      case "as-s": dd().as.s = num; dd().as.a1 = 1; dd().as.a2 = Math.min(10, Q.AYAHS[num - 1]); break;
      case "as-a1": dd().as.a1 = Math.max(1, Math.min(num, Q.AYAHS[dd().as.s - 1])); break;
      case "as-a2": dd().as.a2 = Math.max(1, Math.min(num, Q.AYAHS[dd().as.s - 1])); break;
      case "as-day": dd().as.day = v; break;
      case "as-note": dd().as.note = v; return;
      case "ack": return ui.set({ack: v});
      case "cf-note": lo.note = v; return;
      case "cf-mka": return ui.set({mkA: num});
      case "cf-mkt": return ui.set({mkT: v});
      default: return;
    }
    bump(m); ui.set({keep: 1});
  }
  /* ayahs in the reading surface: select (Mushaf), reveal or hide (self-recitation) */
  function onAyah(t, ui){
    const m = ui.model(), s = S(m), g = +t.getAttribute("data-g");
    if (ui.state.s === "recite"){
      const e = sessionOf(m, ui, x => x.all.find(y => y.teacher && y.status !== "done") || x.all.find(y => (y.track === "manzil" || y.track === "sabqi") && y.status !== "done"));
      const set = e ? e.ranges : Q.range(1, 1, 1, 7); if (!Q.has(set, g)) return;
      const rv = s.revealed[e ? e.id : "free"];
      if (!rv.has(g)){ rv.add(g); ui.announce(L(`الآية ${Q.sa(g)[1]} اتكشفت`, `Ayah ${Q.sa(g)[1]} revealed`)); bump(m); return ui.set({rsel: g}); }
      if (ui.local.rsel === g){ rv.delete(g); bump(m); return ui.set({rsel: null}); }
      return ui.set({rsel: g});
    }
    if (ui.state.s === "mushaf") return ui.set({cur: g});
  }
  let wired = false, tick = null;
  function wire(){
    if (wired) return; wired = true;
    document.addEventListener("change", onChange);
    document.addEventListener("click", e => { if (!root.UI || root.UI.state.c !== "C") return; const t = e.target.closest(".c-area .qj-aya[data-g]"); if (t && !e.target.closest("[data-act],[data-go]")) onAyah(t, root.UI); });
    document.addEventListener("visibilitychange", () => { if (!root.UI || root.UI.state.c !== "C") return; const s = S(root.UI.model()); if (document.hidden && s.timer.run){ s.timer.run = false; s.timer.paused = true; } });
  }
  function after(rootEl, m, ui){
    wire();
    const s = S(m);
    if (tick){ clearInterval(tick); tick = null; }
    if (s.timer.run && (ui.state.s === "mushaf")) tick = setInterval(() => { s.timer.sec++; const el = document.querySelector("[data-timer]"); if (el) el.textContent = timerTxt(s.timer.sec); }, 1000);
  }
  function key(ev, ui){
    if (ui.state.c !== "C") return;
    const t = ev.target;
    if (ui.state.s === "confirm"){
      if (ev.key === "Escape"){ ev.preventDefault(); return ui.go(ui.local.from || "wird", {sid: ui.local.sid}); }
      if (ev.key === "Tab"){ const box = document.querySelector(".c-cf"); if (!box) return; const f = [...box.querySelectorAll("button:not([disabled]),a[href],input,select,textarea,summary,[tabindex='0']")].filter(x => x.offsetParent !== null);
        if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))){ ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))){ ev.preventDefault(); first.focus(); } }
      return;
    }
    if (t.classList && t.classList.contains("c-juz")){
      const cells = [...document.querySelectorAll(".c-juz")], i = cells.indexOf(t), cols = getComputedStyle(t.parentNode).gridTemplateColumns.split(" ").length, rtl = document.documentElement.dir === "rtl";
      const mv = {ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: cols, ArrowUp: -cols, Home: -i, End: cells.length - 1 - i}[ev.key];
      if (mv === undefined) return; ev.preventDefault(); const j = Math.max(0, Math.min(cells.length - 1, i + mv)); cells.forEach(c => c.setAttribute("tabindex", "-1")); cells[j].setAttribute("tabindex", "0"); cells[j].focus(); ui.local.jf = j + 1; return;
    }
    if (t.classList && t.classList.contains("qj-aya")){
      if (ev.key === "Enter" || ev.key === " "){ ev.preventDefault(); return onAyah(t, ui); }
      const list = [...document.querySelectorAll(".c-area .qj-aya[tabindex]")], i = list.indexOf(t), rtl = true;
      const mv = {ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowUp: -1, Home: -i, End: list.length - 1 - i}[ev.key];
      if (mv === undefined) return; ev.preventDefault(); const j = Math.max(0, Math.min(list.length - 1, i + mv)); list.forEach(x => x.setAttribute("tabindex", "-1")); list[j].setAttribute("tabindex", "0"); list[j].focus();
    }
  }
  root.CONCEPTS.register("C", {name: {ar: "مساحة عمل شخصية", en: "Personal workspace"}, render, act, after, key});
})(window);
