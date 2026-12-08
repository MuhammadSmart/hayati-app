/* Phase 3B: the Insights mode of «عباداتي» (Worship, #prayers), «رياضتي» (Fitness, #gym), «مالي» (Money, #money) and «تعلّمي»
   (Learning, both course pages). Loaded on demand with
   js/projections.js, js/insights-engine.js, js/charts.js and css/insights.css (needInsights() in js/app.js).
   Numbers come only from HayatiInsights (the records the app already keeps); this file lays them out, wires the period
   control, the chosen points and the remembered preferences, and animates changes. It writes nothing but preferences.
   Words follow the engine's states: "recorded as prayed" (mosque, on time, late) is never mixed with "recorded" (a status
   was stored, a recorded "missed" included) or with "not recorded" (unknown). What is a snapshot of today (the place in
   the mushaf, the current daily portion, this year's goals, the weekly workout goal, budgets, savings goals, a course's progress)
   is labelled so, never as a period figure. Money arrives in piastres (EGP × 100) and is shown with the Money page's format. */
const IX = {area: {}, details: {}, shown: {}, sig: {}, enter: false};
const ixReduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e){ return false; } };
function ixState(area){
  if (!IX.area[area]){ const p = insPref(area);
    /* money and lessons read best by the month (budgets are monthly); worship and training by the week */
    IX.area[area] = {kind: ["week", "month", "year"].includes(p.kind) ? p.kind : area === "finance" || area === "learning" ? "month" : "week", anchor: null, ex: p.ex || null, metric: p.metric || null, dist: p.dist === "min" ? "min" : "count", sel: {}}; }
  const st = IX.area[area]; if (!st.anchor) st.anchor = todayKey(); return st;
}
const ixSnap = () => ({days: state.days, ygoals: state.ygoals, settings: S(), money: state.money, courses: state.courses});
const ixT = x => (x ? L(x.ar, x.en) : "");
const ixCap = t => (LANG === "en" && t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
/* a count word to sit after a big number: Arabic 3–10 take the plural, everything else the singular */
const IXW = {prayer: ["صلاة", "صلوات", "prayer", "prayers"], page: ["صفحة", "صفحات", "page", "pages"], day: ["يوم", "أيام", "day", "days"], workout: ["تمرين", "تمارين", "workout", "workouts"],
  minute: ["دقيقة", "دقايق", "minute", "minutes"], rest: ["يوم راحة", "أيام راحة", "rest day", "rest days"], ayah: ["آية", "آيات", "ayah", "ayahs"], week: ["أسبوع", "أسابيع", "week", "weeks"],
  session: ["حصة", "حصص", "session", "sessions"], set: ["مجموعة", "مجموعات", "set", "sets"], rep: ["عدة", "عدات", "rep", "reps"], kg: ["كجم", "كجم", "kg", "kg"],
  tx: ["معاملة", "معاملات", "transaction", "transactions"], lesson: ["درس", "دروس", "lesson", "lessons"], course: ["دورة", "دورات", "course", "courses"]};
const ixU = (n, w) => { const f = IXW[w]; return LANG === "en" ? (n === 1 ? f[2] : f[3]) : (n >= 3 && n <= 10 ? f[1] : f[0]); };
const ixN = (n, w) => (LANG === "en" ? HayatiInsights.enN(n, w) : HayatiInsights.arN(n, w));
const ixKg = v => `${nf(v)} ${L("كجم", "kg")}`;
const AR_WD = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], EN_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ixWd = k => (LANG === "en" ? EN_WD : AR_WD)[dow(k)];
const ixLong = k => fmtDay(k, {weekday: "long", day: "numeric", month: "long"});
const ixShort = k => fmtDay(k, {day: "numeric", month: "short"});
const ixRow = k => fmtDay(k, {weekday: "short", day: "numeric", month: "short"});
const ixSpan = (a, b) => (a === b ? ixShort(a) : a.slice(0, 7) === b.slice(0, 7) ? `${fmtDay(a, {day: "numeric"})}–${ixShort(b)}` : `${ixShort(a)} – ${ixShort(b)}`);
const EN_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ixMon = key => (LANG === "en" ? EN_MON[+key.slice(5, 7) - 1] : String(+key.slice(5, 7)));
const ixMonLong = key => fmtDay(key + "-01", {month: "long", year: "numeric"});
const ixPerf = c => HayatiInsights.PERFORMED.includes(c);
const IX_DASH = "—";

/* ---------- small pictures (decoration only, hidden from screen readers) ---------- */
const IXI = {
  dome: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v2M7 13a5 5 0 0110 0"/><path d="M5 21v-8h14v8M9 21v-4a3 3 0 016 0v4"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5z"/><path d="M12 6v14.5"/></svg>',
  beads: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/><circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="6.7" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><path d="M12 19.5v2.5"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19c3-4 6-6.5 9-8"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>',
  trend: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  pie: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3a9 9 0 109 9h-9z"/><path d="M15 3.5A9 9 0 0120.5 9H15z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
  inc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7L7 17M7 9.5V17h7.5"/></svg>',
  out: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9.5 7H17v7.5"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8V7a2.5 2.5 0 012.5-2.5H16V8"/><rect x="3.5" y="8" width="17" height="11.5" rx="2.5"/><path d="M20.5 11.5H16a2 2 0 000 4h4.5"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/></svg>',
  scale: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M8 20h8M5 7.5h14"/><path d="M5 7.5L2.8 13a2.4 2.4 0 004.4 0zM19 7.5L16.8 13a2.4 2.4 0 004.4 0z"/></svg>',
  gauge: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17a8 8 0 1116 0"/><path d="M12 17l4-5"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/></svg>',
  layers: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"/></svg>',
  laptop: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="5.5" width="15" height="10" rx="1.6"/><path d="M2.5 18.5h19"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  grid: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>',
  spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/></svg>'
};
/* the heroes' pictures: a prayer niche at night with a lantern and a mushaf on its stand; a kettlebell, a dumbbell, water
   and a leaf for training and rest. Soft shapes, one brass detail, a slow sway only when motion is welcome. */
const IXART = {
  worship: `<svg viewBox="0 0 160 150" width="150" height="140"><circle class="a-soft" cx="88" cy="70" r="62"/>
    <path class="a-star" d="M26 34l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z"/><path class="a-star" d="M146 58l1.3 2.9 2.9 1.3-2.9 1.3-1.3 2.9-1.3-2.9-2.9-1.3 2.9-1.3z"/><path class="a-star a-thin" d="M40 70l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z"/>
    <path class="a-moon" d="M134 16a14 14 0 1 0 9 25 12 12 0 1 1-9-25z"/>
    <path class="a-panel" d="M48 146V80c0-24 17.5-42 40-42s40 18 40 42v66z"/><path class="a-line" d="M48 146V80c0-24 17.5-42 40-42s40 18 40 42v66"/><path class="a-line a-thin" d="M60 146V84c0-17 12.5-30 28-30s28 13 28 30v62"/>
    <g class="a-sway"><path class="a-brass" d="M88 38v14"/><path class="a-halo" d="M88 52a14 14 0 1 0 .1 0z" transform="translate(0 14)"/><path class="a-brassf" d="M81 53h14l-2.5 4h-9z"/><path class="a-lamp" d="M80.5 58h15l-2.5 16h-10z"/><circle class="a-glow" cx="88" cy="66" r="3.2"/><path class="a-brass" d="M84 76h8"/></g>
    <path class="a-line a-thin" d="M74 126l28 18M102 126l-28 18"/><path class="a-book" d="M66 123c7-4.5 15-4.5 22 0 7-4.5 15-4.5 22 0v4c-7-4.5-15-4.5-22 0-7-4.5-15-4.5-22 0z"/>
    <path class="a-line a-thin" d="M30 146h116"/><path class="a-leaf" d="M30 145c-2-15 6-25 19-28 1 14-6 24-19 28z"/><path class="a-line a-thin" d="M30 145c4-8 9-14 16-18"/></svg>`,
  fitness: `<svg viewBox="0 0 160 150" width="150" height="140"><circle class="a-soft" cx="92" cy="66" r="60"/>
    <path class="a-ray" d="M92 14v-8M128 30l6-6M56 30l-6-6M144 66h8"/>
    <g class="a-sway"><path class="a-leaf" d="M124 104c-3-16 5-28 20-32 2 15-5 27-20 32z"/><path class="a-line a-thin" d="M124 104c4-9 10-16 17-21"/></g>
    <path class="a-kbh" d="M64 86c0-17 9-27 21-27s21 10 21 27"/><circle class="a-kb" cx="85" cy="110" r="27"/><path class="a-line a-thin" d="M73 104a14 14 0 0 1 10-9"/>
    <rect class="a-bottle" x="26" y="94" width="20" height="50" rx="6"/><rect class="a-brassf" x="30.5" y="86" width="11" height="9" rx="2.5"/><path class="a-water" d="M28 116h16v22a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z"/>
    <rect class="a-plate" x="106" y="124" width="9" height="22" rx="2.5"/><rect class="a-plate" x="141" y="124" width="9" height="22" rx="2.5"/><path class="a-line" d="M115 135h26"/>
    <path class="a-line a-thin" d="M18 146h136"/></svg>`,
  /* a wallet with a card and a stack of coins, a leaf beside it: clarity and order, one warm brass detail */
  finance: `<svg viewBox="0 0 160 150" width="150" height="140"><circle class="a-soft" cx="92" cy="66" r="60"/>
    <path class="a-ray" d="M120 18l3-7M136 30l6-4M104 14v-7"/>
    <g class="a-sway"><path class="a-leaf" d="M26 140c-7-19 1-36 18-43 5 18-2 34-18 43z"/><path class="a-line a-thin" d="M26 140c5-12 10-22 17-31"/></g>
    <rect class="a-card" x="60" y="38" width="62" height="36" rx="5" transform="rotate(-9 91 56)"/><path class="a-line a-thin" d="M66 52l52-8" transform="rotate(-9 91 56)"/>
    <path class="a-wallet" d="M50 62h72a9 9 0 019 9v52a9 9 0 01-9 9H50a9 9 0 01-9-9V71a9 9 0 019-9z"/><path class="a-line" d="M50 62h72a9 9 0 019 9v52a9 9 0 01-9 9H50a9 9 0 01-9-9V71a9 9 0 019-9z"/>
    <path class="a-line a-thin" d="M48 75h60"/><path class="a-clasp" d="M110 86h25v24h-25a12 12 0 010-24z"/><circle class="a-brassf" cx="119" cy="98" r="3.6"/>
    <ellipse class="a-coin" cx="140" cy="142" rx="14" ry="4.6"/><ellipse class="a-coin" cx="140" cy="136" rx="14" ry="4.6"/><ellipse class="a-coin" cx="140" cy="130" rx="14" ry="4.6"/><ellipse class="a-coin" cx="140" cy="124" rx="14" ry="4.6"/>
    <path class="a-line a-thin" d="M14 147h116"/></svg>`,
  /* an open book on two closed ones, a notebook and a pen, and a sprout growing from the pages: knowledge that adds up */
  learning: `<svg viewBox="0 0 160 150" width="150" height="140"><circle class="a-soft" cx="88" cy="64" r="60"/>
    <rect class="a-bk2" x="22" y="114" width="64" height="13" rx="3"/><rect class="a-bk1" x="16" y="127" width="72" height="14" rx="3"/><path class="a-line a-thin" d="M30 120.5h46M24 134h56"/>
    <g class="a-sway"><path class="a-line a-thin" d="M88 72c-1-12 0-20 3-28"/><path class="a-leaf" d="M90 47c-11-1-18-8-19-19 11 0 18 7 19 19z"/><path class="a-leaf" d="M91 53c8-7 17-8 24-3-7 7-16 8-24 3z"/></g>
    <path class="a-page" d="M88 78c-13-8-28-10-44-6v44c16-4 31-2 44 6 13-8 28-10 44-6V72c-16-4-31-2-44 6z"/><path class="a-line" d="M88 78c-13-8-28-10-44-6v44c16-4 31-2 44 6 13-8 28-10 44-6V72c-16-4-31-2-44 6z"/><path class="a-line" d="M88 78v44"/>
    <path class="a-line a-thin" d="M53 84c9-1.6 18-1 26 2.4M53 93c9-1.6 18-1 26 2.4M53 102c9-1.6 18-1 26 2.4M97 86.4c8-3.4 17-4 26-2.4M97 95.4c8-3.4 17-4 26-2.4M97 104.4c8-3.4 17-4 26-2.4"/>
    <rect class="a-note" x="98" y="124" width="50" height="20" rx="3" transform="rotate(-5 123 134)"/><path class="a-line a-thin" d="M104 128v14M110 127.5v14M116 127v14" transform="rotate(-5 123 134)"/>
    <path class="a-brass" d="M96 148l46-12"/><path class="a-line a-thin" d="M10 147h80"/></svg>`,
  rest: `<svg viewBox="0 0 120 120" width="96" height="96"><circle class="a-soft" cx="60" cy="60" r="44"/><path class="a-leaf" d="M40 84c-2-22 12-38 38-44 2 24-12 40-38 44z"/><path class="a-line a-thin" d="M40 84c8-12 18-21 30-27"/></svg>`
};

/* ---------- shared pieces ---------- */
function ixRange(p){
  if (p.kind === "year") return {label: p.start.slice(0, 4), sub: p.status === "incomplete" ? L("لحد النهارده", "so far") : ""};
  if (p.kind === "month") return {label: fmtDay(p.start, {month: "long", year: "numeric"}), sub: p.status === "incomplete" ? L("لحد النهارده", "so far") : ""};
  const same = p.start.slice(0, 7) === p.end.slice(0, 7), yr = p.end.slice(0, 4) !== todayKey().slice(0, 4) ? {year: "numeric"} : {};
  const a = fmtDay(p.start, same ? {day: "numeric"} : {day: "numeric", month: "short"}), b = fmtDay(p.end, Object.assign({day: "numeric", month: "short"}, yr));
  return {label: `${a} – ${b}`, sub: p.status === "incomplete" ? L("الأسبوع ده", "this week") : ""};
}
function ixHead(area, m){
  const st = ixState(area), p = m.period, K = HayatiInsights, t = todayKey(), r = ixRange(p);
  const title = insTitle(area);
  const sub = {worship: L("صلاتك وقرآنك وأذكارك، من تسجيلاتك", "Your prayers, Quran and adhkar, from your records"), fitness: L("تمارينك وراحتك، من تسجيلاتك", "Your workouts and rest, from your records"),
    finance: L("دخلك ومصروفك وأهدافك، من تسجيلاتك", "Your income, spending and goals, from your records"), learning: L("دروسك ودوراتك الدينية ودورات مجالك، من تسجيلاتك", "Your religious lessons and field courses, from your records")}[area];
  const bar = HayatiCharts.periodBar({area, kind: st.kind, kinds: [{k: "week", label: L("أسبوع", "Week")}, {k: "month", label: L("شهر", "Month")}, {k: "year", label: L("سنة", "Year")}],
    label: r.label, sub: r.sub, canPrev: K.canStep(st.kind, p.start, -1, t, m.since), canNext: K.canStep(st.kind, p.start, 1, t, m.since), prev: prevArrow(), next: nextArrow(),
    prevLabel: L("الفترة اللي قبلها", "Previous period"), nextLabel: L("الفترة اللي بعدها", "Next period"), groupLabel: L("الفترة", "Period")});
  if (!m.since) return `<div class="daybar ix-head"><div><h1>${title}</h1><div class="sub">${sub}</div></div></div>${insSwitch(area)}`;
  const back = p.status === "complete" ? `<div class="ix-now-w"><button type="button" class="linkbtn ix-now" data-act="ins-now" data-id="${area}">${L("ارجع للفترة الحالية", "Back to the current period")}</button></div>` : "";
  return `<div class="daybar ix-head"><div><h1>${title}</h1><div class="sub">${sub}</div></div></div>${insSwitch(area)}${bar}${back}`;
}
const ixCardHead = (icon, title, sub, extra) => `<div class="ix-ch"><span class="ix-ci" aria-hidden="true">${icon}</span><div class="ix-ct"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${extra || ""}</div>`;
/* a colour key; an item may carry its count, so the key and the numbers are one thing to read */
const ixLegend = items => `<ul class="ix-key" aria-label="${L("دليل الألوان", "Colour key")}">${items.map(([cls, l, n]) => `<li><i class="${cls}" aria-hidden="true"></i><span>${esc(l)}</span>${n != null ? `<b class="num">${esc(nf(n))}</b>` : ""}</li>`).join("")}</ul>`;
/* a key for bar charts: only the states that are on screen, drawn exactly as the bars draw them */
const IX_BK = {rec: "b-rec", zero: "b-zero", rest: "b-rest", none: "b-none", future: "b-future", before: "b-before"};
function ixBarKey(states, recLabel, more, extra){
  const t = Object.assign({rec: recLabel, zero: L("صفر مسجّل", "Recorded as zero"), rest: L("راحة بس", "Rest only"), none: L("مفيش تسجيل", "Nothing recorded"), future: L("لسه", "Still to come"), before: L("قبل ما تبدأ التسجيل", "Before you started recording")}, more || {});
  const l = ["rec", "zero", "rest", "none", "future", "before"].filter(x => states.includes(x)).map(x => [IX_BK[x], t[x]]).concat(extra || []);
  return l.length ? ixLegend(l) : "";
}
const IX_TABLE = () => L("اعرضها كجدول", "Show as a table");
/* the chosen point: the one kept from before when it is still there, otherwise a sensible default */
function ixSel(area, id, keys, def){ const st = ixState(area), k = st.sel[id]; return keys.includes(k) ? k : def; }
const IX_KICK = () => L("الأبرز في تسجيلاتك", "Standing out in your records");
/* shown: the ids of facts whose number is already on the hero (the spotlight or a chip); those facts are not repeated */
function ixHero(area, spot, chips, ins, shown, extra){
  const t = {worship: L("شوف أثر خطواتك", "Your steps, added up"), fitness: L("شوف أثر تمرينك", "Your training, added up"), finance: L("شوف صورة أوضح لفلوسك", "A clearer picture of your money"), learning: L("كل درس بيضيف لحكايتك", "Every lesson adds to your story")}[area];
  const s = {finance: L("من تسجيلاتك، من غير حكم على الأرقام", "From your records, with no judgment of the numbers"), learning: L("من تسجيلاتك: المعرفة بتتراكم خطوة بخطوة", "From your records: knowledge adds up, step by step")}[area] || L("من تسجيلاتك، من غير تقييم ولا مقارنة", "From your records: no scores, no comparisons");
  return `<section class="card ix-hero ix-hero-${area}"><div class="ix-hero-top"><div class="ix-hero-tx"><h2 class="ix-hero-t">${t}</h2>
      <p class="ix-hero-s">${s}</p></div><div class="ix-hero-art" aria-hidden="true">${IXART[area]}</div></div>
    <div class="ix-hero-grid${spot ? "" : " no-spot"}">${spot}<div class="ix-chips">${chips}</div></div>${extra || ""}
    ${HayatiCharts.insight({facts: ins.hero.filter(h => !(shown || []).includes(h.id)).map(ixT), encourage: ixT(ins.encourage), icon: IXI.spark})}</section>`;
}
/* enc: the category's own words for an empty period (Finance and Learning), else the shared line */
function ixEmptyPeriod(area, m, enc){
  const st = ixState(area), canPrev = HayatiInsights.canStep(st.kind, m.period.start, -1, todayKey(), m.since);
  const now = `<div class="row">${canPrev ? `<button type="button" class="btn" data-act="ins-step" data-id="${area}" data-d="-1">${L("شوف الفترة اللي قبلها", "See the period before")}</button>` : ""}${m.period.status === "complete" ? `<button type="button" class="btn" data-act="ins-now" data-id="${area}">${L("ارجع للفترة الحالية", "Back to the current period")}</button>` : ""}</div>`;
  return `<section class="card ix-card">${HayatiCharts.empty({art: IXART.rest, title: L("مفيش تسجيلات في الفترة دي", "Nothing recorded in this period"),
    body: enc ? ixT(enc) : L("الأيام الفاضية معناها إن مفيش تسجيل، مش أكتر. لما تسجّل، هتظهر هنا.", "An empty day only means nothing was recorded. When you record, it shows here."), action: now})}</section>`;
}
function ixFirstUse(area){
  if (area === "finance") return `<section class="card ix-first">${HayatiCharts.empty({art: IXART.finance, title: L("لسه مفيش معاملات مسجّلة", "No transactions recorded yet"),
    body: L("سجّل مصروف أو دخل، وهتلاقي هنا صورة واضحة لفلوسك: جت منين وراحت فين، من غير حكم على الأرقام.", "Record an expense or some income, and a clear picture of your money appears here: where it came from and where it went, with no judgment of the numbers."),
    action: `<div class="row"><button type="button" class="btn primary" data-act="ins-record" data-d="expense">${L("سجّل مصروف", "Record an expense")}</button><button type="button" class="btn" data-act="ins-mode" data-id="finance" data-d="track">${L("افتح صفحة الفلوس", "Open the Money page")}</button></div>`})}</section>`;
  if (area === "learning") return `<section class="card ix-first">${HayatiCharts.empty({art: IXART.learning, title: L("لسه مفيش دروس مسجّلة", "No lessons recorded yet"),
    body: L("بعد كل درس دوس «خلصت درس ✓» في صفحة دوراتك، وهتبدأ رحلة تعلّمك تظهر هنا.", "After each lesson, press “Lesson done ✓” on a course page, and your learning journey will start to show here."),
    action: `<div class="row"><a class="btn primary" href="#deen-courses/track">${L("الدروس الدينية", "Religious lessons")}</a><a class="btn" href="#work-courses/track">${L("دورات المجال", "Courses in my field")}</a></div>`})}</section>`;
  const w = area === "worship";
  const act = w ? `<div class="row"><button type="button" class="btn primary" data-act="ins-record" data-d="prayer">${L("سجّل صلاة", "Record a prayer")}</button><button type="button" class="btn" data-act="ins-record" data-d="quran">${L("سجّل قراءة", "Record reading")}</button></div>`
    : `<div class="row"><button type="button" class="btn primary" data-act="ins-record" data-d="workout">${L("سجّل تمرين", "Record a workout")}</button><button type="button" class="btn" data-act="ins-mode" data-id="fitness" data-d="track">${L("سجّل يوم راحة", "Mark a rest day")}</button></div>`;
  return `<section class="card ix-first">${HayatiCharts.empty({art: IXART[area], title: w ? L("لسه مفيش تسجيلات عبادة هنا", "No worship records here yet") : L("لسه مفيش تمارين مسجّلة", "No workouts recorded yet"),
    body: w ? L("أول ما تسجّل صلاة أو قراءة قرآن أو أذكار، هتلاقي هنا صورة هادية لخطواتك. مفيش أرقام بتحكم عليك، بس اللي سجّلته.", "Once you record a prayer, some Quran reading or your adhkar, a calm picture of your steps appears here. No numbers that judge you, only what you recorded.")
      : L("سجّل أول تمرين أو يوم راحة، وهتبدأ تشوف أيامك وتطور أوزانك هنا.", "Record a first workout or rest day, and your days and the progress of your weights will start to show here."), action: act})}</section>`;
}
const IX_STILL = () => L("لسه ما جاش", "Still to come");

/* ---------- Worship ---------- */
const IX_PST = s => ({mosque: psL("mosque"), ontime: psL("ontime"), late: psL("late"), missed: L("سجّلتها: فاتتني", "Recorded: missed"), none: L("مش مسجّلة", "Not recorded"),
  future: L("لسه وقتها ما جاش", "Not due yet"), before: L("قبل ما تبدأ التسجيل", "Before you started recording")}[s] || "");
const IX_PRAYED = () => L("صلوات سجّلت إنك صليتها", "Prayers recorded as prayed");
function ixWorship(){
  const st = ixState("worship"), today = todayKey(), times = prayerTimes(today), now = new Date();
  const m = HayatiInsights.worship(ixSnap(), {kind: st.kind, anchor: st.anchor, today, passedToday: PRAYERS.filter(x => times[x.k] <= now).map(x => x.k), ayahs: AYAHS});
  IX.details = {};
  if (!m.since) return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixFirstUse("worship")}</div></div>`;
  if (m.empty) return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixEmptyPeriod("worship", m)}<div class="ix-lanes">${ixNowCard(m)}</div></div></div>`;
  const ins = HayatiInsights.insights(m), q = m.quran, pr = m.prayers, C = HayatiCharts, sp = ins.spotlight, spId = sp ? sp.id : "";
  const chips = [spId !== "prayed" ? C.metric({value: nf(pr.performed), label: IX_PRAYED(), icon: IXI.dome}) : "",
    spId !== "pages" ? C.metric({value: nf(q.total), label: L("صفحات قرأتها", "Quran pages read"), icon: IXI.book}) : "",
    spId !== "adhkar" ? C.metric({value: m.adhkar.anyDays, label: L("أيام فيها أذكار", "Days with adhkar"), icon: IXI.beads}) : ""].join("");
  const body = ixPrayers(m, ins) + ixQuran(m, ins) + ixNowCard(m) + ixAdhkar(m, ins) + ixWorshipMore(m) + ixYearGoals(m);
  return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixHero("worship", ixWorshipSpot(m, sp), chips, ins, ["prayers", "quran-total", "adhkar"])}<div class="ix-lanes">${body}</div></div></div>`;
}
/* the hero's focus: the number, its words, and a small picture of the same records */
function ixWorshipSpot(m, sp){
  if (!sp) return "";
  const p = m.period, pr = m.prayers, q = m.quran, C = HayatiCharts, year = p.kind === "year", wh = ixCap(ixT(HayatiInsights.when(p)));
  const monState = (x, n) => (x.state === "future" ? "future" : x.state === "before" ? "before" : n ? "rec" : x.recorded ? "zero" : "none");
  let viz = "", sub = wh, unit = ixU(sp.value, sp.unit);
  if (sp.id === "all-five"){
    viz = year ? C.minibars({items: pr.months.map(x => { const n = pr.days.filter(d => d.date >= x.start && d.date <= x.end && d.cells.every(ixPerf)).length; return {v: n, state: monState(x, n)}; })})
      : C.dots({big: p.kind === "week", items: pr.days.map(d => (d.cells.every(ixPerf) ? "on" : d.cells.some(ixPerf) ? "part" : d.cells.some(c => c === "missed") ? "rec" : d.cells.every(c => c === "future") ? "future" : d.cells.every(c => c === "before") ? "before" : "none"))});
  } else if (sp.id === "prayed"){
    sub = `${L(`كل تسجيلات الصلاة: ${pr.recorded}`, `All prayer records: ${pr.recorded}`)} · ${wh}`;
    viz = C.stack({parts: ["mosque", "ontime", "late", "missed"].map(k => ({cls: "is-" + k, value: pr[k]}))});
  } else if (sp.id === "pages"){
    viz = C.minibars({items: year ? q.months.map(x => ({v: x.pages, state: x.state === "rec" ? (x.pages > 0 ? "rec" : "zero") : x.state})) : q.days.map(d => ({v: d.pages, state: d.state}))});
  } else {
    viz = year ? C.minibars({items: m.adhkar.months.map(x => ({v: x.any, state: x.state === "past" ? (x.any ? "rec" : "none") : x.state}))}) : C.dots({big: p.kind === "week", items: m.adhkar.days.map(d => (d.state === "rec" ? "on" : d.state))});
  }
  return C.spotlight({kicker: IX_KICK(), value: nf(sp.value), unit, label: ixT(sp.label), sub, viz});
}
function ixPrayers(m, ins){
  const p = m.period, pr = m.prayers, C = HayatiCharts, id = "w-pr", today = todayKey();
  let chart = "", sel, rows = [], head;
  const prayedSay = x => L(`${pName(x)}: سجّلت إنك صليتها ${ixN(pr.by[x.k].performed, "day")}`, `${pName(x)}: recorded as prayed on ${ixN(pr.by[x.k].performed, "day")}`);
  if (p.kind === "week"){
    const keys = []; pr.days.forEach(d => PRAYERS.forEach(x => keys.push(d.date + "|" + x.k)));
    const lastRec = [...pr.days].reverse().flatMap(d => [...PRAYERS].reverse().map((x, i) => ({k: d.date + "|" + x.k, s: d.cells[4 - i]}))).find(c => !["future", "before", "none"].includes(c.s));
    sel = ixSel("worship", id, keys, lastRec ? lastRec.k : keys[keys.length - 1]);
    chart = C.heat({id, label: L("الصلوات الخمس في الأسبوع", "The five prayers this week"), sel, endHead: L("صليت", "Prayed"),
      cols: p.days.map(k => ({key: k, label: ixWd(k), sub: String(parseKey(k).d), now: k === today})),
      rows: PRAYERS.map((x, i) => ({key: x.k, label: pName(x), end: String(pr.by[x.k].performed), endSay: prayedSay(x), cells: pr.days.map(d => ({key: d.date + "|" + x.k, state: d.cells[i], aria: `${pName(x)}، ${ixLong(d.date)}: ${IX_PST(d.cells[i])}`}))}))});
    IX.details[id] = key => { const [k, x] = key.split("|"), d = pr.days.find(y => y.date === k), i = PRAYERS.findIndex(y => y.k === x);
      return `<span class="ix-dt">${esc(ixLong(k))}</span><span class="ix-dv"><i class="ix-sw is-${d.cells[i]}" aria-hidden="true"></i><b>${esc(pName(PRAYERS[i]))}</b> · ${esc(IX_PST(d.cells[i]))}</span>`; };
    head = [L("اليوم", "Day"), ...PRAYERS.map(pName)]; rows = pr.days.map(d => [ixRow(d.date), ...d.cells.map(IX_PST)]);
  } else if (p.kind === "month"){
    const pad = (dow(p.start) + 1) % 7, keys = p.days;
    const lastRec = [...pr.days].reverse().find(d => d.cells.some(c => !["future", "before", "none"].includes(c)));
    sel = ixSel("worship", id, keys, p.days.includes(today) ? today : lastRec ? lastRec.date : keys[keys.length - 1]);
    const dayAria = d => { if (d.cells.every(c => c === "future")) return `${ixLong(d.date)}: ${L("لسه ما جاش", "still to come")}`; if (d.cells.every(c => c === "before")) return `${ixLong(d.date)}: ${IX_PST("before")}`;
      const n = d.cells.filter(ixPerf).length, mi = d.cells.filter(c => c === "missed").length, fut = d.cells.filter(c => c === "future").length, none = d.cells.filter(c => c === "none").length;
      return `${ixLong(d.date)}: ${[L(`${n} متسجّلة إنك صليتها`, `${n} recorded as prayed`), mi ? L(`${mi} متسجّلة فاتتني`, `${mi} recorded as missed`) : "", none ? L(`${none} مش مسجّلة`, `${none} not recorded`) : "", fut ? L(`${fut} لسه وقتها ما جاش`, `${fut} not due yet`) : ""].filter(Boolean).join(L("، ", ", "))}`; };
    chart = C.calendar({id, label: L("الصلوات في الشهر", "Prayers this month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]),
      cells: Array(pad).fill(null).concat(pr.days.map(d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.cells.every(c => c === "future") ? "future" : d.cells.every(c => c === "before") ? "before" : "past",
        aria: dayAria(d), marks: d.cells.map(c => "m-" + c)})))});
    IX.details[id] = k => { const d = pr.days.find(y => y.date === k);
      return `<span class="ix-dt">${esc(ixLong(k))}</span><ul class="ix-dl">${PRAYERS.map((x, i) => `<li><i class="ix-sw is-${d.cells[i]}" aria-hidden="true"></i><b>${esc(pName(x))}</b><span>${esc(IX_PST(d.cells[i]))}</span></li>`).join("")}</ul>`; };
    head = [L("اليوم", "Day"), ...PRAYERS.map(pName)]; rows = pr.days.map(d => [fmtDay(d.date, {weekday: "short", day: "numeric"}), ...d.cells.map(IX_PST)]);
  } else {
    /* a month with records but none of them "prayed" (only "missed" recorded) is a recorded zero, not a month without records */
    const st = x => (x.state !== "past" ? x.state : x.performed ? "rec" : x.recorded ? "zero" : "none");
    const say = x => (x.state === "future" ? L("لسه ما جاش", "still to come") : x.state === "before" ? IX_PST("before") : !x.recorded ? L("مفيش تسجيل", "nothing recorded")
      : [L(`${x.performed} متسجّلة إنك صليتها`, `${x.performed} recorded as prayed`), x.missed ? L(`${x.missed} متسجّلة فاتتني`, `${x.missed} recorded as missed`) : ""].filter(Boolean).join(L("، ", ", ")));
    const keys = pr.months.map(x => x.key), cur = today.slice(0, 7), lastRec = [...pr.months].reverse().find(x => x.recorded);
    sel = ixSel("worship", id, keys, keys.includes(cur) ? cur : lastRec ? lastRec.key : keys[11]);
    chart = C.bars({id, label: L("الصلوات اللي سجّلت إنك صليتها، كل شهر", "Prayers recorded as prayed, each month"), sel,
      items: pr.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.performed : null, state: st(x), text: st(x) === "rec" ? String(x.performed) : st(x) === "zero" ? "0" : "", aria: `${ixMonLong(x.key)}: ${say(x)}`}))});
    IX.details[id] = key => { const x = pr.months.find(y => y.key === key);
      return `<span class="ix-dt">${esc(ixMonLong(key))}</span><span class="ix-dv"><b>${esc(ixCap(say(x)))}</b></span>${x.state === "past" && x.recorded ? `<ul class="ix-dl">${PRAYERS.map((y, i) => `<li><b>${esc(pName(y))}</b><span class="num">${esc(ixN(x.by[i], "day"))}</span></li>`).join("")}</ul>` : ""}`; };
    head = [L("الشهر", "Month"), L("سجّلت إنك صليتها", "Recorded as prayed"), L("سجّلتها فاتتني", "Recorded missed"), L("مش مسجّلة", "Not recorded"), ...PRAYERS.map(pName)];
    rows = pr.months.map(x => x.state === "future" ? [ixMonLong(x.key), IX_STILL(), IX_DASH, IX_DASH, ...PRAYERS.map(() => IX_DASH)]
      : x.state === "before" ? [ixMonLong(x.key), IX_PST("before"), IX_DASH, IX_DASH, ...PRAYERS.map(() => IX_DASH)]
      : !x.recorded ? [ixMonLong(x.key), L("مفيش تسجيل", "Nothing recorded"), IX_DASH, String(x.none), ...PRAYERS.map(() => IX_DASH)]
      : [ixMonLong(x.key), String(x.performed), String(x.missed), String(x.none), ...x.by.map(String)]);
  }
  /* every status of the period with its count, as one bar and one key; prayers before the first record are not a status (the chart shows them) */
  const STS = [["mosque", psL("mosque"), pr.mosque], ["ontime", psL("ontime"), pr.ontime], ["late", psL("late"), pr.late], ["missed", L("سجّلتها: فاتتني", "Recorded: missed"), pr.missed],
    ["none", L("مش مسجّلة", "Not recorded"), pr.none], ["future", L("لسه", "Still to come"), pr.future]].filter(x => x[2] > 0);
  const status = `<div class="ix-pstat">${C.stack({parts: STS.map(([k, , n]) => ({cls: "is-" + k, value: n}))})}${ixLegend(STS.map(([k, l, n]) => ["is-" + k, l, n]))}</div>`;
  const counts = p.kind === "week" ? "" : `<p class="ix-sub-h">${L("كل صلاة: سجّلت إنك صليتها", "Each prayer, recorded as prayed")}</p><ul class="ix-pcount" aria-label="${L("كل صلاة: عدد الأيام اللي سجّلت إنك صليتها فيها", "Each prayer: days recorded as prayed")}">${PRAYERS.map(x => `<li><span>${esc(pName(x))}</span><b class="num">${pr.by[x.k].performed}</b></li>`).join("")}</ul>`;
  const legend = p.kind === "year" ? ixBarKey(pr.months.map(x => (x.state !== "past" ? x.state : x.performed ? "rec" : x.recorded ? "zero" : "none")), L("سجّلت إنك صليتها", "Recorded as prayed"), {zero: L("مسجّل فاتتني بس", "Only “missed” recorded")}) : "";
  const table = C.table({summary: IX_TABLE(), caption: L("سجل الصلوات", "Prayer records"), head, rows});
  return `<section class="card ix-card ix-prayers">${ixCardHead(IXI.dome, L("الصلوات الخمس", "The five prayers"), "")}${status}
    ${chart}${legend}${C.detail(id, IX.details[id](sel))}${counts}
    ${C.insight({facts: [ixT(ins.sections.prayers)], compact: true})}
    <p class="ix-note">${L("الصلاة اللي مش مسجّلة مش معناها إنها فاتت.", "A prayer that isn't recorded isn't a missed prayer.")}</p>${table}</section>`;
}
function ixQuran(m, ins){
  const p = m.period, q = m.quran, C = HayatiCharts, id = "w-qr", today = todayKey(), year = p.kind === "year";
  /* the goal of each day is the one that applied that day (quranGoalHistory); one line when it never changed, else a tick per day */
  const varied = !year && q.goalSteps.length > 1, single = !year && q.goal ? q.goal : null;
  const src = year ? q.months.map(x => ({key: x.key, x: ixMon(x.key), pages: x.state === "rec" ? x.pages : null, state: x.state === "rec" ? (x.pages > 0 ? "rec" : "zero") : x.state, m: x}))
    : q.days.map(d => ({key: d.date, x: p.kind === "week" ? ixWd(d.date) : String(parseKey(d.date).d), pages: d.pages, state: d.state, goal: d.goal, met: d.met, past: d.date <= today}));
  const keys = src.map(x => x.key), lastRec = [...src].reverse().find(x => x.pages !== null), nowKey = year ? today.slice(0, 7) : today;
  const sel = ixSel("worship", id, keys, keys.includes(nowKey) && src.find(x => x.key === nowKey).pages !== null ? nowKey : lastRec ? lastRec.key : keys[keys.length - 1]);
  const lbl = x => (year ? ixMonLong(x.key) : ixLong(x.key));
  const say = x => (x.state === "rec" ? ixN(x.pages, "page") : x.state === "zero" ? L("صفر صفحات (اتسجل صفر)", "0 pages (recorded as zero)") : x.state === "future" ? IX_STILL() : x.state === "before" ? IX_PST("before") : L("مفيش تسجيل قراءة", "No reading recorded"));
  const chart = C.bars({id, label: L("الصفحات المقروءة", "Pages read"), sel, every: p.kind === "month" ? 5 : 1, goal: single ? {value: single, label: L(`وردك ${single}`, `portion ${single}`)} : null, goalTicks: varied,
    items: src.map(x => ({key: x.key, x: x.x, value: x.pages, state: x.state, text: x.pages !== null ? nf(x.pages) : "", goal: varied && x.past ? x.goal : undefined, aria: `${lbl(x)}: ${say(x)}${!year && x.pages !== null ? L(`، ورد اليوم ده ${ixN(x.goal, "page")}`, `, that day's portion ${ixN(x.goal, "page")}`) : ""}`}))});
  IX.details[id] = key => { const x = src.find(y => y.key === key);
    if (year) return `<span class="ix-dt">${esc(lbl(x))}</span><span class="ix-dv"><b>${esc(say(x))}</b></span>${x.m.recordedDays ? `<ul class="ix-dl"><li><b>${L("أيام فيها قراءة مسجّلة", "Days with a reading record")}</b><span class="num">${x.m.recordedDays}</span></li><li><b>${L("أيام وصلت فيها لورد اليوم", "Days the day's portion was reached")}</b><span class="num">${x.m.goalDays}</span></li></ul>` : ""}`;
    return `<span class="ix-dt">${esc(lbl(x))}</span><span class="ix-dv"><b>${esc(say(x))}</b></span>${x.pages !== null ? `<span class="ix-dm">${esc(L(`ورد اليوم ده ${ixN(x.goal, "page")}`, `that day's portion: ${ixN(x.goal, "page")}`))}${x.met ? ` · ${L("وصلت له", "reached")}` : ""}</span>` : ""}`; };
  const cmp = q.compare.valid && q.compare.dir === "up" ? `<span class="ix-chip up">${IXI.trend}<span>${esc(L(`+${nf(q.compare.diff)} عن ${q.window.partial ? "نفس الأيام من الفترة اللي فاتت" : "الفترة اللي قبلها"}`, `+${nf(q.compare.diff)} vs ${q.window.partial ? "the same days of the last period" : "the period before"}`))}</span></span>` : "";
  const stats = [[L("أيام قرأت فيها", "Days with reading"), q.activeDays], [single ? L(`أيام وصلت فيها لوردك (${single})`, `Days you reached your portion (${single})`) : L("أيام وصلت فيها لورد اليوم", "Days you reached that day's portion"), q.goalDays],
    q.memorised ? [L("آيات حفظتها", "Ayahs memorised"), nf(q.memorised)] : null, q.revision ? [L("صفحات مراجعة", "Revision pages"), nf(q.revision)] : null].filter(Boolean);
  /* the goal changed inside the period: say how, day ranges and pages, newest last */
  const steps = q.goalSteps.length > 1 ? q.goalSteps.slice(-4) : [];
  const change = steps.length ? `<p class="ix-note ix-goalchg">${esc(L("وردك اتغيّر في الفترة دي: ", "Your portion changed in this period: ") + steps.map(s => `${ixN(s.goal, "page")} (${ixSpan(s.from, s.to)})`).join(L("، ", ", ")) + L(". كل يوم بيتحسب على ورده.", ". Each day counts against its own."))}</p>` : "";
  const keyExtra = single ? [["b-goal", L("وردك اليومي", "Daily portion")]] : varied ? [["b-tick", L("ورد اليوم ده", "That day's portion")]] : [];
  const yn = x => (x.met ? L("وصلت", "Reached") : IX_DASH);
  const rows = year ? src.map(x => [ixMonLong(x.key), x.state === "future" || x.state === "before" || x.state === "none" ? say(x) : x.state === "zero" ? "0" : nf(x.pages),
      x.state === "future" || x.state === "before" ? IX_DASH : String(x.m.recordedDays), x.state === "future" || x.state === "before" ? IX_DASH : String(x.m.goalDays)])
    : src.map(x => [ixRow(x.key), x.state === "zero" ? "0" : x.state === "rec" ? nf(x.pages) : say(x), x.state === "future" || x.state === "before" ? IX_DASH : ixN(x.goal, "page"), x.pages !== null ? yn(x) : IX_DASH]);
  const head = year ? [L("الشهر", "Month"), L("الصفحات", "Pages"), L("أيام فيها قراءة مسجّلة", "Days with a reading record"), L("أيام وصلت فيها لورد اليوم", "Days the day's portion was reached")]
    : [L("اليوم", "Day"), L("الصفحات", "Pages"), L("ورد اليوم ده", "That day's portion"), L("وصلت له؟", "Reached?")];
  return `<section class="card ix-card ix-quran">${ixCardHead(IXI.book, L("قراءة القرآن", "Quran reading"), `${L("الصفحات اللي قرأتها", "Pages read")} · ${ixT(HayatiInsights.when(p))}`, `<b class="ix-ch-n num">${nf(q.total)}</b>`)}
    ${chart}${ixBarKey(src.map(x => x.state), L("صفحات مقروءة", "Pages read"), null, keyExtra)}${cmp ? `<p class="ix-cmp">${cmp}</p>` : ""}${C.detail(id, IX.details[id](sel))}${change}
    <dl class="ix-stats">${stats.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd class="num">${esc(b)}</dd></div>`).join("")}</dl>
    ${C.insight({facts: [ixT(ins.sections.quran)], encourage: ixT(ins.sections.quranEnc), compact: true})}
    ${C.table({summary: IX_TABLE(), caption: L("الصفحات المقروءة", "Pages read"), head, rows})}</section>`;
}
/* Where you are now: a snapshot of today, apart from the period's statistics — the place in the mushaf, khatmas, today's
   daily portion and this year's goals up to today. Viewing a past period never turns them into that period's figures. */
function ixNowCard(m){
  const C = HayatiCharts, k = m.khatma, t = todayKey(), curYear = String(m.goalsYear) === t.slice(0, 4), past = m.period.status === "complete";
  const goals = curYear ? m.goals.filter(g => g.target > 0 && g.value !== null) : [];
  const ring = C.ring({value: k.page - 1, max: 604, text: String(k.page), sub: L("من 604", "of 604"), label: L(`علامتك في المصحف: صفحة ${k.page} من 604`, `Your place in the mushaf: page ${k.page} of 604`)});
  /* the ring above already prints the page and "of 604", and the daily portion is the Quran card's own setting: this list
     keeps only what the rest of the screen does not say */
  const list = [k.khatmas ? [L("ختمات مكتملة", "Khatmas completed"), String(k.khatmas)] : null].filter(Boolean);
  return `<section class="card ix-card ix-nowcard">${ixCardHead(IXI.bookmark, L("مكانك دلوقتي", "Where you are now"), "", `<span class="ix-asof">${L("النهارده", "Today")} · ${esc(ixShort(t))}</span>`)}
    <div class="ix-now-row">${ring}<dl class="ix-nowl">${list.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl></div>
    ${goals.length ? `<div class="ix-nowg"><h3>${L(`أهداف ${m.goalsYear}، لحد النهارده`, `${m.goalsYear} goals, up to today`)}</h3>${goals.map(g => C.progress({label: g.title || L("هدف السنة", "Year goal"), value: g.value, max: g.target, text: `${nf(g.value)} / ${nf(g.target)}`})).join("")}</div>` : ""}
    ${past ? `<p class="ix-note">${L("ده وضعك النهارده، مش جزء من أرقام الفترة اللي بتشوفها.", "This is where you are today, not part of the period you're viewing.")}</p>` : ""}</section>`;
}
/* a past year: that year's goals as they ended (a figure of that year, from its records). A hifz goal has no year-end
   figure, since the app keeps only the current total: it says so, with no bar and no number of today. */
function ixYearGoals(m){
  if (String(m.goalsYear) === todayKey().slice(0, 4)) return "";
  const goals = m.goals.filter(g => g.target > 0 && (g.value !== null || g.unavailable)); if (!goals.length) return "";
  const title = g => g.title || L("هدف السنة", "Year goal");
  const na = g => `<div class="ix-prog ix-prog-na"><div class="ix-prog-h"><span>${esc(title(g))}</span><span>${L("مش متاح", "Not available")}</span></div>
    <p class="ix-note">${esc(L(`الهدف ${nf(g.target)}. التطبيق بيحفظ حفظك الحالي بس، فمش معروف كان وصل لفين في آخر ${m.goalsYear}.`, `Target ${nf(g.target)}. The app keeps only your current hifz total, so where it stood at the end of ${m.goalsYear} isn't known.`))}</p></div>`;
  return `<section class="card ix-card ix-ygoals">${ixCardHead(IXI.target, L(`أهداف ${m.goalsYear}`, `${m.goalsYear} goals`), L("السنة كلها", "The whole year"))}
    <div class="ix-nowg is-flat">${goals.map(g => (g.unavailable ? na(g) : HayatiCharts.progress({label: title(g), value: g.value, max: g.target, text: `${nf(g.value)} / ${nf(g.target)}`}))).join("")}</div></section>`;
}
function ixAdhkar(m, ins){
  const p = m.period, a = m.adhkar, C = HayatiCharts, id = "w-ad", today = todayKey();
  const sAm = L("أذكار الصباح", "Morning adhkar"), sPm = L("أذكار المساء", "Evening adhkar");
  const dsay = d => (d.state === "future" ? IX_STILL() : d.state === "before" ? IX_PST("before") : d.state === "none" ? L("مفيش تسجيل", "Nothing recorded")
    : [d.morning ? sAm : null, d.evening ? sPm : null, d.sleep ? L("أذكار النوم", "Sleep adhkar") : null].filter(Boolean).join(L(" و", " and ")));
  let chart, sel, rows, head;
  if (p.kind === "year"){
    const keys = a.months.map(x => x.key); sel = ixSel("worship", id, keys, keys.includes(today.slice(0, 7)) ? today.slice(0, 7) : keys[11]);
    const msay = x => (x.state === "past" ? (x.any ? ixN(x.any, "day") : L("مفيش تسجيل", "nothing recorded")) : x.state === "future" ? L("لسه ما جاش", "still to come") : IX_PST("before"));
    chart = C.bars({id, label: L("أيام فيها أذكار في كل شهر", "Days with adhkar each month"), sel,
      items: a.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.any : null, state: x.state === "past" ? (x.any ? "rec" : "none") : x.state, text: x.state === "past" && x.any ? String(x.any) : "", aria: `${ixMonLong(x.key)}: ${msay(x)}`}))});
    IX.details[id] = key => { const x = a.months.find(y => y.key === key); return `<span class="ix-dt">${esc(ixMonLong(key))}</span>${x.state === "past" && x.any ? `<ul class="ix-dl"><li><b>${esc(sAm)}</b><span class="num">${esc(ixN(x.morning, "day"))}</span></li><li><b>${esc(sPm)}</b><span class="num">${esc(ixN(x.evening, "day"))}</span></li></ul>` : `<span class="ix-dv">${esc(ixCap(msay(x)))}</span>`}`; };
    head = [L("الشهر", "Month"), sAm, sPm];
    rows = a.months.map(x => x.state === "past" ? (x.any ? [ixMonLong(x.key), String(x.morning), String(x.evening)] : [ixMonLong(x.key), L("مفيش تسجيل", "Nothing recorded"), IX_DASH]) : [ixMonLong(x.key), x.state === "future" ? IX_STILL() : IX_PST("before"), IX_DASH]);
  } else {
    const keys = a.days.map(d => d.date), lastRec = [...a.days].reverse().find(d => d.state === "rec");
    sel = ixSel("worship", id, keys, keys.includes(today) ? today : lastRec ? lastRec.date : keys[keys.length - 1]);
    const cell = d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.state === "rec" ? "rec" : d.state, aria: `${ixLong(d.date)}: ${dsay(d)}`,
      marks: d.state === "future" || d.state === "before" ? [] : [d.morning ? "am-rec" : "am-none", d.evening ? "pm-rec" : "pm-none"]});
    if (p.kind === "week") chart = `<div class="ix-strip">${C.calendar({id, label: L("الأذكار في الأسبوع", "Adhkar this week"), sel, weekdays: a.days.map(d => ixWd(d.date)), cells: a.days.map(cell)})}</div>`;
    else { const pad = (dow(p.start) + 1) % 7;
      chart = C.calendar({id, label: L("الأذكار في الشهر", "Adhkar this month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]), cells: Array(pad).fill(null).concat(a.days.map(cell))}); }
    IX.details[id] = key => { const d = a.days.find(y => y.date === key); return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv">${esc(dsay(d))}</span>`; };
    head = [L("اليوم", "Day"), sAm, sPm];
    rows = a.days.map(d => (d.state === "future" || d.state === "before" ? [ixRow(d.date), dsay(d), IX_DASH] : [ixRow(d.date), d.morning ? L("مسجّلة", "Recorded") : IX_DASH, d.evening ? L("مسجّلة", "Recorded") : IX_DASH]));
  }
  return `<section class="card ix-card ix-adhkar">${ixCardHead(IXI.beads, L("الأذكار", "Adhkar"), L("اللي علّمت عليه إنه اتقال", "What you marked as said"))}
    ${p.kind === "year" ? `<div class="ix-duo"><div><span class="ix-sun" aria-hidden="true"></span><span class="ix-duo-l">${L("أيام أذكار الصباح", "Days with morning adhkar")}</span><b class="num">${a.morningDays}</b></div>
      <div><span class="ix-moon" aria-hidden="true"></span><span class="ix-duo-l">${L("أيام أذكار المساء", "Days with evening adhkar")}</span><b class="num">${a.eveningDays}</b></div></div>` : ""}
    ${chart}${p.kind === "year" ? ixBarKey(a.months.map(x => (x.state === "past" ? (x.any ? "rec" : "none") : x.state)), L("أيام فيها أذكار", "Days with adhkar"))
      : ixLegend([["am-rec", L("أيام أذكار الصباح", "Days with morning adhkar"), a.morningDays], ["pm-rec", L("أيام أذكار المساء", "Days with evening adhkar"), a.eveningDays], ["am-none", L("مش مسجّلة", "Not recorded")]].concat(a.days.some(d => d.state === "before") ? [["d-before", IX_PST("before")]] : []))}${C.detail(id, IX.details[id](sel))}
    ${C.insight({facts: [ixT(ins.sections.adhkar)], compact: true})}
    ${C.table({summary: IX_TABLE(), caption: L("الأذكار المسجّلة", "Recorded adhkar"), head, rows})}</section>`;
}
function ixWorshipMore(m){
  const items = [[L("صلوات في المسجد", "Prayers in the mosque"), m.prayers.mosque], [L("سنن مسجّلة", "Sunnah prayers recorded"), m.extra.sunnah], [L("أيام صيام", "Fasting days"), m.extra.fasts],
    [L("آيات حفظتها", "Ayahs memorised"), m.quran.memorised || 0], [L("صفحات مراجعة", "Revision pages"), m.quran.revision || 0]].filter(x => x[1] > 0);
  if (!items.length) return "";
  return `<section class="card ix-card ix-more">${ixCardHead(IXI.list, L("عبادات تانية سجّلتها", "Other worship you recorded"), "")}
    <ul class="ix-pills">${items.map(([l, n]) => `<li><b class="num">${nf(n)}</b><span>${esc(l)}</span></li>`).join("")}</ul></section>`;
}

/* ---------- Fitness ---------- */
const ixType = k => (k ? wkLabel(k) : L("تمرين", "Workout"));
function ixFitness(){
  const st = ixState("fitness"), today = todayKey();
  const m = HayatiInsights.fitness(ixSnap(), {kind: st.kind, anchor: st.anchor, today, gymGoal: S().gymGoal, ex: st.ex, metric: st.metric});
  IX.details = {};
  if (!m.since) return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixFirstUse("fitness")}</div></div>`;
  if (m.empty) return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixEmptyPeriod("fitness", m)}</div></div>`;
  const ins = HayatiInsights.insights(m, {typeLabel: k => ({ar: k ? (WORKOUTS[k] || k) : "تمرين", en: k || "Workout"})}), C = HayatiCharts, sp = ins.spotlight, spId = sp ? sp.id : "";
  const min = m.minutes, g = m.goal, curWeek = m.period.kind === "week" && m.period.status === "incomplete";
  /* the weekly goal has no history: it is today's setting, so a past week is measured against "your current goal" */
  const ring = g && g.done !== null && spId !== "goal" ? C.ring({value: g.done, max: g.perWeek, text: `${g.done}/${g.perWeek}`, sub: curWeek ? L("هدف الأسبوع", "weekly goal") : L("هدفك الحالي", "current goal"),
    label: curWeek ? L(`${g.done} من هدفك الأسبوعي ${g.perWeek} تمارين`, `${g.done} of your weekly goal of ${g.perWeek} workouts`) : L(`${g.done} تمارين في الأسبوع ده، وهدفك الأسبوعي الحالي ${g.perWeek}`, `${g.done} workouts that week; your current weekly goal is ${g.perWeek}`)}) : "";
  const chips = [spId !== "workouts" ? C.metric({value: m.workouts, label: L("تمارين مسجّلة", "Workouts recorded"), icon: IXI.dumbbell}) : "",
    C.metric({value: min.known ? nf(min.total) : IX_DASH, label: L("دقايق مسجّلة", "Minutes recorded"), icon: IXI.clock,
      sub: !m.workouts ? "" : min.known === min.of ? L("لكل التمارين", "for every workout") : min.known ? L(`في ${min.known} من ${min.of}`, `for ${min.known} of ${min.of}`) : L("المدة مش مسجّلة", "duration not recorded")}),
    spId !== "rest" ? C.metric({value: m.rest, label: L("أيام راحة", "Rest days recorded"), icon: IXI.leaf}) : "",
    g && g.weeksReached && spId !== "weeks" ? C.metric({value: g.weeksReached, label: L("أسابيع وصلت فيها لهدفك الحالي", "Weeks at your current goal"), icon: IXI.target}) : "", ring].join("");
  const body = ixCalendarCard(m, ins) + ixBests(m, sp) + ixProgression(m, ins) + ixDistribution(m, ins) + ixTimeline(m);
  return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixHero("fitness", ixFitnessSpot(m, sp), chips, ins, ["workouts", "rest", g && g.done !== null ? "goal" : "", spId === "pb" ? "pb-new" : ""])}<div class="ix-lanes">${body}</div></div></div>`;
}
function ixFitnessSpot(m, sp){
  if (!sp) return "";
  const p = m.period, C = HayatiCharts, wh = ixCap(ixT(HayatiInsights.when(p))), g = m.goal;
  const days = () => (p.kind === "year" ? C.minibars({items: m.months.map(x => ({v: x.workouts, state: x.state !== "past" ? x.state : x.workouts ? "rec" : x.rest ? "rest" : "none"}))})
    : C.dots({big: p.kind === "week", items: m.days.map(d => (d.state === "workout" ? "on" : d.state))}));
  if (sp.id === "pb"){ const b = m.pbs[0], top = b.metric === "top";
    return C.spotlight({kicker: IX_KICK(), value: nf(b.value), unit: top ? L("كجم", "kg") : ixU(b.value, "rep"), label: L(`${exLabel(b.name)}: أعلى من أي حصة قبلها`, `${exLabel(b.name)}: higher than any session before`),
      sub: `${ixLong(b.date)} · ${L("أعلى قبلها", "best before")} ${top ? ixKg(b.prev) : ixN(b.prev, "rep")}`, viz: C.spark({values: b.trail})}); }
  if (sp.id === "goal") return C.spotlight({kicker: IX_KICK(), value: String(g.done), unit: `/ ${g.perWeek}`, label: ixT(sp.label), sub: wh, viz: days()});
  if (sp.id === "weeks") return C.spotlight({kicker: IX_KICK(), value: String(g.weeksReached), unit: ixU(g.weeksReached, "week"), label: L(`أسابيع فيها ${ixN(g.perWeek, "workout")} أو أكتر`, `Weeks with ${ixN(g.perWeek, "workout")} or more`),
    sub: `${wh} · ${L("حسب هدفك الأسبوعي الحالي", "by your current weekly goal")}`, viz: days()});
  return C.spotlight({kicker: IX_KICK(), value: String(sp.value), unit: ixU(sp.value, sp.unit === "rest" ? "rest" : "workout"), label: ixT(sp.label), sub: wh, viz: days()});
}
function ixDaySay(d){
  if (d.state === "workout"){ const ex = ((((state.days[d.date] || {}).workout || {}).ex) || []).map(e => exLabel(e.n)).filter(Boolean);
    return [ixType(d.name), d.minutes !== null ? ixN(d.minutes, "minute") : L("المدة مش مسجّلة", "duration not recorded"), ex.length ? ex.slice(0, 4).join(L("، ", ", ")) : null].filter(Boolean).join(" · ") + (d.alsoRest ? L(" · واتسجل كمان يوم راحة", " · also marked as a rest day") : ""); }
  return d.state === "rest" ? L("يوم راحة مسجّل", "Rest day recorded") : d.state === "future" ? IX_STILL() : d.state === "before" ? IX_PST("before") : L("مفيش تسجيل في اليوم ده", "Nothing recorded on this day");
}
function ixCalendarCard(m, ins){
  const p = m.period, C = HayatiCharts, id = "f-cal", today = todayKey();
  let chart, sel, rows, head;
  if (p.kind === "year"){
    /* a month with rest days but no workout is recorded rest, not a month without records */
    const st = x => (x.state !== "past" ? x.state : x.workouts ? "rec" : x.rest ? "rest" : "none");
    const say = x => (x.state === "future" ? L("لسه ما جاش", "still to come") : x.state === "before" ? IX_PST("before") : !x.workouts && !x.rest ? L("مفيش تسجيل", "nothing recorded") : [ixN(x.workouts, "workout"), ixN(x.rest, "rest")].join(L("، ", ", ")));
    const keys = m.months.map(x => x.key); sel = ixSel("fitness", id, keys, keys.includes(today.slice(0, 7)) ? today.slice(0, 7) : keys[11]);
    chart = C.bars({id, label: L("التمارين في كل شهر", "Workouts each month"), sel,
      items: m.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.workouts : null, state: st(x), text: st(x) === "rec" ? String(x.workouts) : "", aria: `${ixMonLong(x.key)}: ${say(x)}`}))});
    IX.details[id] = key => { const x = m.months.find(y => y.key === key); return `<span class="ix-dt">${esc(ixMonLong(key))}</span>${x.state === "past" && (x.workouts || x.rest) ? `<ul class="ix-dl"><li><b>${L("تمارين", "Workouts")}</b><span class="num">${x.workouts}</span></li><li><b>${L("أيام راحة", "Rest days")}</b><span class="num">${x.rest}</span></li><li><b>${L("وقت مسجّل", "Time recorded")}</b><span class="num">${x.known ? esc(ixN(x.minutes, "minute")) : IX_DASH}</span></li></ul>` : `<span class="ix-dv">${esc(ixCap(say(x)))}</span>`}`; };
    head = [L("الشهر", "Month"), L("تمارين", "Workouts"), L("أيام راحة", "Rest days"), L("وقت مسجّل", "Time recorded")];
    rows = m.months.map(x => x.state === "past" ? (x.workouts || x.rest ? [ixMonLong(x.key), String(x.workouts), String(x.rest), x.known ? ixN(x.minutes, "minute") : IX_DASH] : [ixMonLong(x.key), L("مفيش تسجيل", "Nothing recorded"), IX_DASH, IX_DASH])
      : [ixMonLong(x.key), x.state === "future" ? IX_STILL() : IX_PST("before"), IX_DASH, IX_DASH]);
  } else {
    const keys = m.days.map(d => d.date), lastRec = [...m.days].reverse().find(d => d.state === "workout" || d.state === "rest");
    sel = ixSel("fitness", id, keys, keys.includes(today) && m.days.find(d => d.date === today).state !== "none" ? today : lastRec ? lastRec.date : keys.includes(today) ? today : keys[keys.length - 1]);
    const cell = d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.state, aria: `${ixLong(d.date)}: ${ixDaySay(d)}`, marks: d.state === "workout" ? ["wk"] : d.state === "rest" ? ["rs"] : []});
    if (p.kind === "week") chart = `<div class="ix-strip is-fit">${C.calendar({id, label: L("أيام الأسبوع", "Days of the week"), sel, weekdays: m.days.map(d => ixWd(d.date)), cells: m.days.map(cell)})}</div>`;
    else chart = C.calendar({id, label: L("أيام الشهر", "Days of the month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]), cells: Array((dow(p.start) + 1) % 7).fill(null).concat(m.days.map(cell))});
    IX.details[id] = key => { const d = m.days.find(y => y.date === key); return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv">${esc(ixDaySay(d))}</span>`; };
    head = [L("اليوم", "Day"), L("المسجّل", "Recorded")]; rows = m.days.map(d => [ixRow(d.date), ixDaySay(d)]);
  }
  const legend = p.kind === "year" ? ixBarKey(m.months.map(x => (x.state !== "past" ? x.state : x.workouts ? "rec" : x.rest ? "rest" : "none")), L("تمارين مسجّلة", "Workouts recorded"))
    : ixLegend([["f-wk", L("تمرين", "Workout")], ["f-rs", L("راحة مسجّلة", "Rest recorded")], ["d-none", L("مفيش تسجيل", "Nothing recorded")], ["d-future", L("لسه", "Still to come")], ["d-before", IX_PST("before")]]
      .filter(([k]) => (k !== "d-before" || m.days.some(d => d.state === "before")) && (k !== "d-future" || m.days.some(d => d.state === "future"))));
  return `<section class="card ix-card ix-fcal">${ixCardHead(IXI.cal, L("التمرين والراحة", "Training and rest"), L("الراحة جزء طبيعي من أي جدول", "Rest is a normal part of any plan"))}
    ${chart}${legend}${C.detail(id, IX.details[id](sel))}
    ${C.insight({facts: [ixT(ins.sections.calendar)], encourage: ixT(ins.sections.restEnc), compact: true})}
    ${C.table({summary: IX_TABLE(), caption: L("التمرين والراحة", "Training and rest"), head, rows})}</section>`;
}
/* new bests of the period: each higher than every earlier session of that exercise, as it was on that day. One line per
   exercise, its newest (so its highest) best; how many times it moved up is said beside it. */
function ixBests(m, sp){
  if (!m.pbs.length) return "";
  const v = b => (b.metric === "top" ? ixKg(b.value) : ixN(b.value, "rep")), pv = b => (b.metric === "top" ? ixKg(b.prev) : ixN(b.prev, "rep"));
  const by = new Map(); m.pbs.forEach(b => { if (!by.has(b.name)) by.set(b.name, {b, n: 0}); by.get(b.name).n++; });
  const list = [...by.values()];
  if (list.length === 1 && list[0].n === 1 && sp && sp.id === "pb") return ""; // the spotlight already says it
  return `<section class="card ix-card ix-bests">${ixCardHead(IXI.trend, L("أرقام جديدة في الفترة دي", "New bests in this period"), L("كل رقم أعلى من كل الحصص اللي قبله", "Each one higher than every session before it"))}
    <ol class="ix-best-l">${list.slice(0, 3).map(({b, n}) => `<li><span class="ix-best-n">${esc(exLabel(b.name))}</span><b class="num">${esc(v(b))}</b><span class="ix-best-d">${esc(ixShort(b.date))} · ${esc(L("قبلها", "before"))} ${esc(pv(b))}${n > 1 ? esc(L(` · اتحسّن ${n === 2 ? "مرتين" : n <= 10 ? `${n} مرات` : `${n} مرة`}`, ` · up ${n === 2 ? "twice" : `${n} times`}`)) : ""}</span></li>`).join("")}</ol>
    ${list.length > 3 ? `<p class="ix-note">${L(`وفيه ${list.length - 3} تمارين تانية فيها أرقام جديدة.`, `${list.length - 3} more exercises have new bests too.`)}</p>` : ""}</section>`;
}
const IX_METRIC = {top: ["أعلى وزن", "Top weight"], volume: ["الحجم", "Volume"], reps: ["العدات", "Reps"], sets: ["المجموعات", "Sets"]};
const ixMVal = (metric, v) => (metric === "top" || metric === "volume" ? ixKg(v) : metric === "reps" ? ixN(v, "rep") : ixN(v, "set"));
function ixProgression(m, ins){
  const p = m.period, pg = m.progression, C = HayatiCharts, id = "f-prog";
  const head = ixCardHead(IXI.trend, L("تطور تمارينك", "Exercise progress"), L("كل نقطة حصة مسجّلة", "Each point is a recorded session"));
  if (!pg) return `<section class="card ix-card ix-progc">${head}${C.empty({title: L("لسه مفيش أوزان أو عدات مسجّلة", "No weights or reps recorded yet"),
    body: L("سجّل المجموعات (الوزن والعدات) في صفحة التسجيل، وهتشوف تطور كل تمرين هنا.", "Log sets (weight and reps) on the tracking page and each exercise's progress shows here."),
    action: `<button type="button" class="btn sm" data-act="ins-mode" data-id="fitness" data-d="track">${L("افتح التسجيل", "Open tracking")}</button>`})}</section>`;
  const pick = `<label class="ix-pick"><span>${L("التمرين", "Exercise")}</span><select id="ix-ex" data-change="ins-ex">${m.exercises.map(e => `<option value="${esc(e.name)}" ${e.name === pg.name ? "selected" : ""}>${esc(exLabel(e.name))} (${e.inPeriod ? esc(ixN(e.inPeriod, "session")) : L("مفيش في الفترة", "none in period")})</option>`).join("")}</select></label>`;
  const mets = `<div class="ix-kinds is-small" role="group" aria-label="${L("المقياس", "Measure")}">${pg.metrics.map(k => `<button type="button" data-act="ins-metric" data-d="${k}" aria-pressed="${k === pg.metric}">${L(IX_METRIC[k][0], IX_METRIC[k][1])}</button>`).join("")}</div>`;
  /* the axis runs over the period, starting at the first record when the period starts before it, and ending today in a year
     view, so a few months of sessions are not squeezed into one corner of a whole year; the end labels say the dates */
  const ax0 = m.since && m.since > p.start ? m.since : p.start, ax1 = p.kind === "year" && p.status === "incomplete" ? todayKey() : p.end;
  const len = Math.max(1, HayatiInsights.diffDays(ax0, ax1)), pts = pg.points.filter(x => pg.metric === "sets" || x[pg.metric] !== null), pb = pg.pb[pg.metric === "reps" ? "reps" : pg.metric];
  let chart = "", sel = null;
  if (!pts.length){
    const last = m.exercises.find(e => e.name === pg.name);
    chart = C.empty({title: L("مفيش حصص للتمرين ده في الفترة دي", "No sessions of this exercise in this period"), body: last ? L(`آخر حصة كانت ${ixLong(last.last)}.`, `The last session was on ${ixLong(last.last)}.`) : "",
      action: p.kind !== "year" ? `<button type="button" class="btn sm" data-act="ins-kind" data-id="fitness" data-d="year">${L("شوف السنة كلها", "See the whole year")}</button>` : ""});
  } else {
    const keys = pts.map(x => x.date); sel = ixSel("fitness", id, keys, keys[keys.length - 1]);
    const val = x => (pg.metric === "sets" ? x.sets : x[pg.metric]), isPb = x => !!(pb && pg.metric !== "sets" && pb.date === x.date);
    chart = C.line({id, label: L(`${exLabel(pg.name)}: ${IX_METRIC[pg.metric][0]}`, `${exLabel(pg.name)}: ${IX_METRIC[pg.metric][1]}`), sel,
      points: pts.map(x => ({key: x.date, t: Math.max(0, Math.min(1, HayatiInsights.diffDays(ax0, x.date) / len)), y: val(x), mark: isPb(x) ? "pb" : "", text: nf(val(x)), markLabel: isPb(x) ? L("الأعلى", "Best") : "",
        aria: `${ixLong(x.date)}: ${ixMVal(pg.metric, val(x))}${isPb(x) ? L("، أعلى رقم مسجّل", ", your highest recorded") : ""}`})),
      ticks: [{t: 0, text: fmtDay(ax0, {day: "numeric", month: "short"})}, {t: 1, text: fmtDay(ax1, {day: "numeric", month: "short"})}],
      /* one session: the detail under the chart already gives its value and date, so the single-point design adds only what it means */
      single: {note: pg.all === 1 ? L("أول حصة مسجّلة للتمرين ده. الحصة الجاية هتظهر جنبها، ومنها يبان التطور.", "The first recorded session of this exercise. The next one will appear beside it, and progress shows from there.")
          : L("الحصة الوحيدة في الفترة دي. شهر أو سنة بيورّوا الحصص اللي قبلها.", "The only session in this period. A month or a year shows the sessions before it.")}});
    IX.details[id] = key => { const x = pts.find(y => y.date === key);
      return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv"><b>${esc(ixMVal(pg.metric, val(x)))}</b>${isPb(x) ? ` · <span class="ix-tag">${L("أعلى رقم مسجّل", "Your highest recorded")}</span>` : ""}</span><span class="ix-dsets num" dir="ltr">${x.raw.map(s => esc(s.kg > 0 ? `${nf(s.kg)}×${s.reps || IX_DASH}` : `${s.reps}`)).join(" · ")}</span>
        <span class="ix-dm">${esc([x.top !== null ? L(`أعلى وزن ${nf(x.top)} كجم`, `top ${nf(x.top)} kg`) : null, ixN(x.sets, "set"), x.reps ? ixN(x.reps, "rep") : null, x.volume !== null ? L(`الحجم ${nf(x.volume)} كجم`, `volume ${nf(x.volume)} kg`) : null].filter(Boolean).join(" · "))}</span>`; };
  }
  /* the best numbers up to the end of the period (as they stood then), marked when they were set inside it */
  const inP = d => d >= p.start && d <= p.end;
  const tiles = [pg.pb.top ? [L("أعلى وزن", "Top weight"), ixKg(pg.pb.top.value), pg.pb.top.date, ""] : null, pg.pb.volume ? [L("أكبر حجم", "Top volume"), ixKg(pg.pb.volume.value), pg.pb.volume.date, ""] : null,
    pg.pb.reps ? [L("أكتر عدات", "Most reps"), ixN(pg.pb.reps.value, "rep"), pg.pb.reps.date, pg.pb.reps.kg > 0 ? `× ${ixKg(pg.pb.reps.kg)}` : ""] : null].filter(Boolean);
  const unit = pg.metric === "volume" ? `<p class="ix-note">${L("الحجم = مجموع (الوزن × العدات) للمجموعات اللي فيها الاتنين.", "Volume = the sum of (weight × reps) over the sets that have both.")}</p>` : "";
  const rows = pg.points.map(x => [ixRow(x.date), x.top !== null ? ixKg(x.top) : IX_DASH, String(x.sets), String(x.reps), x.volume !== null ? ixKg(x.volume) : IX_DASH]);
  return `<section class="card ix-card ix-progc">${head}<div class="ix-tools">${pick}${mets}</div>${chart}${sel ? C.detail(id, IX.details[id](sel)) : ""}${unit}
    ${C.insight({facts: [ixT(ins.sections.progression)], encourage: ixT(ins.sections.progressEnc), compact: true})}
    ${tiles.length ? `<div class="ix-pbs"><h3>${L("أفضل أرقامك المسجّلة", "Your best recorded numbers")}${p.status === "complete" ? `<span>${L(" (لحد آخر الفترة)", " (up to the end of the period)")}</span>` : ""}</h3><ul>${tiles.map(([l, v, d, x]) => `<li class="${inP(d) ? "is-new" : ""}"><span class="ix-pbl">${esc(l)}${inP(d) ? `<em>${L("جديد", "New")}<span class="sr">${L(" في الفترة دي", " in this period")}</span></em>` : ""}</span><b class="num">${esc(v)}</b><small>${esc([x, fmtDay(d, {day: "numeric", month: "short", year: "numeric"})].filter(Boolean).join(" · "))}</small></li>`).join("")}</ul></div>` : ""}
    ${rows.length ? C.table({summary: IX_TABLE(), caption: exLabel(pg.name), head: [L("اليوم", "Day"), L("أعلى وزن", "Top weight"), L("مجموعات", "Sets"), L("عدات", "Reps"), L("الحجم", "Volume")], rows}) : ""}</section>`;
}
function ixDistribution(m, ins){
  const C = HayatiCharts, id = "f-dist", st = ixState("fitness"), byMin = st.dist === "min" && m.minutes.known > 0;
  const head = ixCardHead(IXI.pie, L("تفصيل النشاط", "Activity breakdown"), byMin ? L("حسب الوقت المسجّل", "By recorded time") : L("حسب عدد التمارين", "By number of workouts"));
  if (!m.types.length) return "";
  const parts = m.types.map(t => ({key: t.key || "-", label: ixType(t.key), value: byMin ? t.minutes : t.count,
    text: byMin ? (t.known ? ixN(t.minutes, "minute") : L("مش مسجّل", "not recorded")) : `${t.count} · ${Math.round(t.count / m.workouts * 100)}%`}));
  const shown = parts.filter(x => x.value > 0), keys = shown.map(x => x.key), sel = ixSel("fitness", id, keys, keys[0]);
  const total = byMin ? m.minutes.total : m.workouts;
  const toggle = `<div class="ix-kinds is-small" role="group" aria-label="${L("حسب", "By")}"><button type="button" data-act="ins-dist" data-d="count" aria-pressed="${!byMin}">${L("العدد", "Count")}</button><button type="button" data-act="ins-dist" data-d="min" aria-pressed="${byMin}" ${m.minutes.known ? "" : "disabled"}>${L("الوقت", "Time")}</button></div>`;
  const chart = C.donut({id, label: L("أنواع التمارين", "Workout types"), sel, parts: shown, center: {value: nf(total), label: byMin ? L("الدقايق", "minutes") : L("التمارين", "workouts")}});
  IX.details[id] = key => { const t = m.types.find(x => (x.key || "-") === key);
    return `<span class="ix-dt">${esc(ixType(t.key))}</span><span class="ix-dv">${esc([ixN(t.count, "workout"), t.known ? ixN(t.minutes, "minute") + (t.known < t.count ? L(` (مسجّل في ${t.known})`, ` (recorded for ${t.known})`) : "") : L("الوقت مش مسجّل", "time not recorded")].join(" · "))}</span>`; };
  const note = byMin && m.minutes.known < m.minutes.of ? `<p class="ix-note">${L(`الوقت مسجّل في ${ixN(m.minutes.known, "workout")} من ${m.minutes.of}، والباقي مش داخل في الحساب.`, `Time is recorded for ${m.minutes.known} of ${m.minutes.of} workouts; the rest are left out.`)}</p>`
    : !m.minutes.known ? `<p class="ix-note">${L("التقسيم حسب الوقت بيظهر لما تسجّل مدة التمرين.", "A breakdown by time appears once you record workout durations.")}</p>` : "";
  return `<section class="card ix-card ix-dist">${head}<div class="ix-tools">${toggle}</div>${chart}${C.detail(id, IX.details[id](sel))}${note}
    ${C.insight({facts: [ixT(ins.sections.distribution)], compact: true})}
    ${C.table({summary: IX_TABLE(), caption: L("أنواع التمارين", "Workout types"), head: [L("النوع", "Type"), L("تمارين", "Workouts"), L("وقت مسجّل", "Time recorded")], rows: m.types.map(t => [ixType(t.key), String(t.count), t.known ? ixN(t.minutes, "minute") : IX_DASH])})}</section>`;
}
function ixTimeline(m){
  if (!m.timeline.length) return "";
  const items = m.timeline.slice(0, 3).map(d => ({date: ixRow(d.date), title: ixType(d.name), icon: IXI.dumbbell,
    meta: [d.minutes !== null ? ixN(d.minutes, "minute") : L("المدة مش مسجّلة", "duration not recorded"), L(`تمارين: ${d.exercises}`, `${d.exercises} exercise${d.exercises === 1 ? "" : "s"}`)].join(" · ")}));
  return `<section class="card ix-card ix-tlc">${ixCardHead(IXI.list, L("آخر التمارين في الفترة", "Latest workouts in the period"), m.timeline.length > 3 ? L(`آخر 3 من ${m.timeline.length}`, `latest 3 of ${m.timeline.length}`) : "")}${HayatiCharts.timeline({items})}</section>`;
}

/* ---------- Finance ---------- */
/* Only what was recorded: income and expenses are kept apart everywhere, a day or a month without a record is "nothing
   recorded" (never zero spent), the net is income − expenses of the records and is never called savings or a balance, and
   a negative net is written as a number, without colour or comment. Budgets and savings goals are today's figures. */
const ixEgp = pi => fmtMoney(pi / 100);
const ixEgpS = pi => (pi < 0 ? "−" : "") + fmtMoney(Math.abs(pi) / 100);
const ixPct = (pct, amount) => (!pct && amount > 0 ? "<1%" : `${pct}%`);
const ixCatT = k => ({ar: Object.prototype.hasOwnProperty.call(CAT_AR, k) ? CAT_AR[k] : k, en: k});
/* a card's fact only when the hero doesn't already say the same words (IX.heroT: the hero's facts on screen) */
const ixFresh = t => (t && !(IX.heroT && IX.heroT.has(t)) ? t : "");
const ixHeroFacts = (ins, shown) => { IX.heroT = new Set(ins.hero.filter(h => !shown.includes(h.id)).map(ixT)); return shown; };
/* a milestone crossed in the period (the 10th, 25th, 50th … record in the log), as a badge of its own instead of a line of text */
function ixMilestone(m, unit){
  const ms = m.milestone; if (!ms) return "";
  const what = unit === "tx" ? L(`المعاملة رقم ${ms.n} في سجلك`, `Transaction no. ${ms.n} in your log`) : L(`الدرس رقم ${ms.n} في سجلك`, `Lesson no. ${ms.n} in your log`);
  const when = unit === "tx" ? L(`اتسجّلت ${ixLong(ms.date)}`, `recorded on ${ixLong(ms.date)}`) : L(`اتسجّل ${ixLong(ms.date)}`, `recorded on ${ixLong(ms.date)}`);
  return `<div class="ix-msb"><span class="ix-msb-i" aria-hidden="true">${IXI.flag}</span><span class="ix-msb-t"><b>${esc(what)}</b><span>${esc(when)}</span></span><b class="ix-msb-n num" aria-hidden="true">${ms.n}</b></div>`;
}
const IX_NOREC = () => L("مفيش تسجيل", "Nothing recorded");
const IX_CUR = () => L("ج.م", "EGP");
/* an axis top, short: 12,500 → 12.5 ألف / 12.5k */
const ixCompact = pi => { const v = pi / 100; return v >= 1000 ? L(`${nf(Math.round(v / 100) / 10)} ألف`, `${nf(Math.round(v / 100) / 10)}k`) : nf(v); };
const ixAsOf = () => `<span class="ix-asof">${L("النهارده", "Today")} · ${esc(ixShort(todayKey()))}</span>`;
/* a transaction's own note, from the Money page's record (escaped; shortened) */
function ixTxNote(t){ const [mk, tid] = String(t.ref || "").slice(6).split("#"), tx = ((state.money[mk] || {}).tx || []).find(x => String(x.id) === tid);
  return tx && typeof tx.note === "string" && tx.note.trim() ? ` · ${esc(tx.note.trim().slice(0, 40))}` : ""; }
function ixFinance(){
  const st = ixState("finance"), today = todayKey();
  const m = HayatiInsights.finance(ixSnap(), {kind: st.kind, anchor: st.anchor, today});
  IX.details = {}; IX.heroT = null;
  const page = body => `<div class="ix-page" data-area="finance">${ixHead("finance", m)}<div class="ix-body">${body}</div></div>`;
  /* nothing recorded yet: the budgets and savings goals that are set still show, each saying that no transaction is recorded */
  const snaps = (m.budgets.rows.length ? ixBudget(m) : "") + (m.savings.length ? ixSavings(m, null) : "");
  if (!m.since) return page(ixFirstUse("finance") + (snaps ? `<div class="ix-lanes">${snaps}</div>` : ""));
  if (m.empty) return page(ixEmptyPeriod("finance", m, HayatiInsights.insights(m).encourage) + `<div class="ix-lanes">${ixBudget(m)}${ixSavings(m, null)}</div>`);
  const ins = HayatiInsights.insights(m, {catLabel: ixCatT}), C = HayatiCharts, sp = ins.spotlight, spId = sp ? sp.id : "", two = m.incCount > 0 && m.expCount > 0;
  /* a side with no record is a dash, never "0". Each side's chip already counts its transactions, so with the net in the
     spotlight there is no separate transactions chip; the savings goals have their own card (today's amounts). */
  const chips = [C.metric({value: m.incCount ? nf(m.income / 100) : IX_DASH, unit: m.incCount ? IX_CUR() : "", label: L("الدخل المسجّل", "Recorded income"), icon: IXI.inc, tone: "inc", sub: m.incCount ? ixN(m.incCount, "tx") : IX_NOREC()}),
    C.metric({value: m.expCount ? nf(m.expense / 100) : IX_DASH, unit: m.expCount ? IX_CUR() : "", label: L("المصروف المسجّل", "Recorded expenses"), icon: IXI.out, tone: "exp", sub: m.expCount ? ixN(m.expCount, "tx") : IX_NOREC()}),
    /* the net needs both sides: with one of them unrecorded it would only repeat the other with a sign */
    spId !== "net" ? C.metric({value: two ? (m.net < 0 ? "−" : "") + nf(Math.abs(m.net) / 100) : IX_DASH, unit: two ? IX_CUR() : "", label: L("صافي المسجّل", "Net recorded"), icon: IXI.scale,
      sub: two ? L("الدخل − المصروف", "income − expenses") : L("محتاج دخل ومصروف مسجّلين", "needs both income and expenses")}) : ""].join("");
  const shown = ixHeroFacts(ins, ["tx", "net", m.milestone ? "milestone" : ""]);
  const body = ixFlow(m, ins) + ixSpend(m, ins) + ixBudget(m) + ixSavings(m, ins);
  return page(`${ixHero("finance", ixFinanceSpot(m, sp), chips, ins, shown, ixMilestone(m, "tx"))}<div class="ix-lanes">${body}</div>`);
}
function ixFinanceSpot(m, sp){
  if (!sp) return "";
  const C = HayatiCharts, p = m.period, wh = ixCap(ixT(HayatiInsights.when(p)));
  if (sp.id === "net"){ const mx = Math.max(m.income, m.expense) || 1, w = v => Math.max(2, Math.round(v / mx * 1000) / 10);
    const viz = `<div class="ix-flow" aria-hidden="true"><div><span>${L("دخل", "In")}</span><i class="is-inc" style="--v:${w(m.income)}%"></i></div><div><span>${L("مصروف", "Out")}</span><i class="is-exp" style="--v:${w(m.expense)}%"></i></div></div>`;
    return C.spotlight({kicker: IX_KICK(), value: nf(m.net / 100), unit: IX_CUR(), label: ixT(sp.label), sub: `${wh} · ${L("فرق اللي سجّلته، مش رصيد ولا ادخار", "the difference of what you recorded, not a balance or savings")}`, viz}); }
  const viz = p.kind === "year" ? C.minibars({items: m.buckets.map(b => ({v: b.n, state: b.state}))}) : C.dots({big: p.kind === "week", items: m.buckets.map(b => (b.state === "rec" ? "on" : b.state))});
  return C.spotlight({kicker: IX_KICK(), value: String(m.txCount), unit: ixU(m.txCount, "tx"), label: ixT(sp.label), sub: `${wh} · ${L(`في ${ixN(m.recordedDays, "day")}`, `on ${ixN(m.recordedDays, "day")}`)}`, viz});
}
/* income and expenses side by side: the days of a week or a month, the months of a year */
function ixFlow(m, ins){
  const p = m.period, C = HayatiCharts, id = "m-flow", today = todayKey(), year = p.kind === "year";
  const lbl = b => (year ? ixMonLong(b.key) : ixLong(b.key));
  const one = (v, n) => (v === null ? L("مش مسجّل", "not recorded") : `${ixEgp(v)} · ${ixN(n, "tx")}`);
  const say = b => (b.state === "future" ? IX_STILL() : b.state === "before" ? IX_PST("before") : b.state === "none" ? IX_NOREC()
    : `${L("دخل", "income")} ${b.inc === null ? L("مش مسجّل", "not recorded") : ixEgp(b.inc)}${L("، مصروف", ", expenses")} ${b.exp === null ? L("مش مسجّل", "not recorded") : ixEgp(b.exp)}`);
  const keys = m.buckets.map(b => b.key), nowKey = year ? today.slice(0, 7) : today, lastRec = [...m.buckets].reverse().find(b => b.state === "rec");
  const sel = ixSel("finance", id, keys, keys.includes(nowKey) && m.buckets.find(b => b.key === nowKey).state === "rec" ? nowKey : lastRec ? lastRec.key : keys[keys.length - 1]);
  /* Both / Income / Expenses: one series on its own scale (from zero, so still truthful) when one large amount flattens the rest */
  const st = ixState("finance"), two = m.incCount > 0 && m.expCount > 0, show = two && (st.flow === "inc" || st.flow === "exp") ? st.flow : "";
  const toggle = two ? `<div class="ix-tools"><div class="ix-kinds is-small" role="group" aria-label="${L("اعرض في الرسم", "Show in the chart")}">${[["", L("الاتنين", "Both")], ["inc", L("الدخل", "Income")], ["exp", L("المصروف", "Expenses")]]
    .map(([k, t]) => `<button type="button" data-act="ins-flow" data-d="${k}" aria-pressed="${show === k}">${t}</button>`).join("")}</div></div>` : "";
  /* one side mostly flattened: its typical (median) recorded amount is under a twelfth of the other side's largest */
  const vals = k => m.buckets.map(b => b[k]).filter(v => v !== null).sort((a, b) => a - b), mid = v => (v.length ? v[Math.floor((v.length - 1) / 2)] : 0);
  const hiI = Math.max(0, ...vals("inc")), hiE = Math.max(0, ...vals("exp"));
  const dwarf = !two || show ? "" : mid(vals("exp")) * 12 <= hiI ? "exp" : mid(vals("inc")) * 12 <= hiE ? "inc" : "";
  const chart = C.pairs({id, label: L("الدخل والمصروف المسجّلين", "Recorded income and expenses"), sel, every: p.kind === "month" ? 5 : 1, scale: ixCompact, show: show === "inc" ? "a" : show === "exp" ? "b" : "",
    items: m.buckets.map(b => ({key: b.key, x: year ? ixMon(b.key) : p.kind === "week" ? ixWd(b.key) : String(parseKey(b.key).d), a: b.inc, b: b.exp, state: b.state, aria: `${lbl(b)}: ${say(b)}`}))});
  IX.details[id] = key => { const b = m.buckets.find(x => x.key === key);
    if (b.state !== "rec") return `<span class="ix-dt">${esc(lbl(b))}</span><span class="ix-dv">${esc(ixCap(say(b)))}</span>`;
    return `<span class="ix-dt">${esc(lbl(b))}</span><ul class="ix-dl ix-money"><li><i class="ix-sw is-inc" aria-hidden="true"></i><b>${L("الدخل", "Income")}</b><span>${esc(one(b.inc, b.nInc))}</span></li>
      <li><i class="ix-sw is-exp" aria-hidden="true"></i><b>${L("المصروف", "Expenses")}</b><span>${esc(one(b.exp, b.nExp))}</span></li>
      ${b.inc !== null && b.exp !== null ? `<li><b>${L("صافي المسجّل", "Net recorded")}</b><span>${esc(ixEgpS(b.inc - b.exp))}</span></li>` : ""}</ul>`; };
  const states = [...new Set(m.buckets.map(b => b.state))].filter(s => s !== "rec");
  const legend = ixLegend([["is-inc", L("الدخل", "Income")], ["is-exp", L("المصروف", "Expenses")]].filter(([k]) => !show || k === "is-" + show).concat(states.map(s => [IX_BK[s], {none: IX_NOREC(), future: IX_STILL(), before: IX_PST("before")}[s]])));
  const dwarfNote = dwarf ? `<p class="ix-note">${dwarf === "exp" ? L("الرسم من الصفر وبمقياس واحد، فأغلب المصروف جنب الدخل الكبير بيبان صغير. اختار «المصروف» عشان تشوفه بمقياسه.", "The chart starts at zero on one scale, so most expenses look small beside the large income. Choose Expenses to see them on their own scale.")
    : L("الرسم من الصفر وبمقياس واحد، فأغلب الدخل جنب المصروف الكبير بيبان صغير. اختار «الدخل» عشان تشوفه بمقياسه.", "The chart starts at zero on one scale, so most income looks small beside the large expenses. Choose Income to see it on its own scale.")}</p>` : "";
  /* with the net as the spotlight, the flow card doesn't say the same sum again */
  const flowFact = ins.spotlight && ins.spotlight.id === "net" && ins.sections.flow && ins.sections.flow.id === "net-flow" ? "" : ixFresh(ixT(ins.sections.flow));
  const src = m.sources.length ? `<details class="ix-more-d"><summary>${L("الدخل حسب المصدر", "Income by source")}</summary><ul class="ix-dl ix-dl-1">${m.sources.map(c => `<li><b>${esc(catLabel(c.key))}</b><span>${esc(ixEgp(c.amount))} · ${esc(ixN(c.count, "tx"))}</span></li>`).join("")}</ul></details>` : "";
  const cell = (v, b) => (b.state !== "rec" ? IX_DASH : v === null ? L("مش مسجّل", "Not recorded") : ixEgp(v));
  const rows = m.buckets.map(b => [lbl(b), b.state === "rec" ? cell(b.inc, b) : ixCap(say(b)), cell(b.exp, b), b.state === "rec" && b.inc !== null && b.exp !== null ? ixEgpS(b.inc - b.exp) : IX_DASH]);
  return `<section class="card ix-card ix-flowc">${ixCardHead(IXI.wallet, L("الدخل والمصروف", "Income and expenses"), `${L("المسجّل", "Recorded")} · ${ixT(HayatiInsights.when(p))}`)}
    ${toggle}${chart}${legend}${dwarfNote}${C.detail(id, IX.details[id](sel))}
    ${C.insight({facts: [flowFact], compact: true})}
    <p class="ix-note">${L("اليوم اللي مفيهوش تسجيل مش معناه إنك ما صرفتش أو ما كسبتش.", "A day without records doesn't mean nothing was spent or earned.")}</p>${src}
    ${C.table({summary: IX_TABLE(), caption: L("الدخل والمصروف المسجّلين", "Recorded income and expenses"), head: [year ? L("الشهر", "Month") : L("اليوم", "Day"), L("الدخل", "Income"), L("المصروف", "Expenses"), L("صافي المسجّل", "Net recorded")], rows})}</section>`;
}
/* where the recorded expenses went, by the categories as they are stored; income is never mixed in */
function ixSpend(m, ins){
  const C = HayatiCharts, id = "m-cat", cats = m.cats;
  const head = ixCardHead(IXI.pie, L("توزيع المصروف", "Where spending went"), `${L("المصروف المسجّل حسب الفئة", "Recorded expenses by category")} · ${ixT(HayatiInsights.when(m.period))}`);
  if (!cats.length) return `<section class="card ix-card ix-spend">${head}${C.empty({title: L("مفيش مصروف مسجّل في الفترة دي", "No expenses recorded in this period"),
    body: m.incCount ? L("الدخل المسجّل ظاهر في كارت الدخل والمصروف، ومش بيتحسب هنا.", "Recorded income shows in the income and expenses card; it isn't counted here.") : ""})}</section>`;
  /* six colours at most: the five largest categories, then the others together (each still listed in its detail and the table).
     Category names are free text (typed or imported), so chart keys are namespaced: "c:" + the name for a category, "g:more" for
     the group. No category name can take the group's key. */
  const MORE = "g:more", ck = k => "c:" + k, many = cats.length > 6, top = many ? cats.slice(0, 5) : cats, rest = many ? cats.slice(5) : [];
  const restAmt = rest.reduce((a, c) => a + c.amount, 0), restPct = m.expense ? Math.round(restAmt * 100 / m.expense) : 0;
  const parts = top.map(c => ({key: ck(c.key), label: catLabel(c.key), value: c.amount, text: `${nf(c.amount / 100)} · ${ixPct(c.pct, c.amount)}`}))
    .concat(rest.length ? [{key: MORE, label: L(`فئات تانية (${rest.length})`, `${rest.length} more categories`), value: restAmt, text: `${nf(restAmt / 100)} · ${ixPct(restPct, restAmt)}`}] : []);
  const keys = parts.map(x => x.key), sel = ixSel("finance", id, keys, keys[0]);
  const cv = nf(m.expense / 100), chart = C.donut({id, label: L("المصروف حسب الفئة", "Expenses by category"), sel, parts, center: {value: cv, label: L("ج.م مصروف", "EGP spent"), cls: cv.length > 8 ? "is-xs" : cv.length > 5 ? "is-s" : ""}});
  IX.details[id] = key => {
    if (key === MORE) return `<span class="ix-dt">${esc(L("فئات تانية", "More categories"))}</span><ul class="ix-dl ix-dl-1">${rest.map(c => `<li><b>${esc(catLabel(c.key))}</b><span>${esc(ixEgp(c.amount))} · ${esc(ixPct(c.pct, c.amount))} · ${esc(ixN(c.count, "tx"))}</span></li>`).join("")}</ul>`;
    const c = cats.find(x => ck(x.key) === key);
    return `<span class="ix-dt">${esc(catLabel(c.key))}</span><span class="ix-dv"><b class="num">${esc(ixEgp(c.amount))}</b><span>${esc(L(`${ixPct(c.pct, c.amount)} من المصروف · ${ixN(c.count, "tx")}`, `${ixPct(c.pct, c.amount)} of expenses · ${ixN(c.count, "tx")}`))}</span></span>
      <details class="ix-txs"><summary>${esc(c.count > 5 ? L(`آخر 5 معاملات من ${c.count}`, `Latest 5 of ${c.count} transactions`) : L("المعاملات", "The transactions"))}</summary><ul class="ix-dl ix-dl-1">${c.tx.slice(0, 5).map(t => `<li><b>${esc(ixShort(t.date))}</b><span>${esc(ixEgp(t.amount))}${ixTxNote(t)}</span></li>`).join("")}</ul></details>`; };
  return `<section class="card ix-card ix-spend">${head}${chart}${C.detail(id, IX.details[id](sel))}
    ${C.insight({facts: [ixFresh(ixT(ins.sections.dist))], compact: true})}
    ${C.table({summary: IX_TABLE(), caption: L("المصروف حسب الفئة", "Expenses by category"), head: [L("الفئة", "Category"), L("المبلغ", "Amount"), L("من المصروف", "Of expenses"), L("معاملات", "Transactions")],
      rows: cats.map(c => [catLabel(c.key), ixEgp(c.amount), ixPct(c.pct, c.amount), String(c.count)])})}</section>`;
}
/* budgets: today's monthly amounts against one month's recorded spending (never scaled to a week or a year). A category with
   no expense record in the month says so: it has no "spent 0" and no full budget left. What is left is worked out from the
   recorded transactions only, and the card says it isn't money the person actually has. */
function ixBudget(m){
  const b = m.budgets, C = HayatiCharts, mon = fmtDay(b.from, {month: "long", year: "numeric"});
  const sub = b.current ? L(`${mon} · لحد النهارده`, `${mon} · up to today`) : L(`${mon} · مقارنة بميزانيتك الحالية`, `${mon} · against your current budgets`);
  const head = ixCardHead(IXI.gauge, L("الميزانية الشهرية", "Monthly budgets"), sub, b.current ? ixAsOf() : "");
  const open = `<button type="button" class="btn sm" data-act="ins-mode" data-id="finance" data-d="track">${L("افتح صفحة الفلوس", "Open the Money page")}</button>`;
  if (!b.rows.length) return `<section class="card ix-card ix-budget">${head}${C.empty({title: L("مفيش ميزانية محددة", "No budgets set"),
    body: L("لو حابب، حدد ميزانية شهرية لأي فئة من صفحة الفلوس، وهتشوف المصروف جنبها هنا.", "If you like, set a monthly budget for any category on the Money page, and its spending shows beside it here."), action: open})}</section>`;
  const row = r => r.spent === null
    ? `<div class="ix-bud is-nil"><div class="ix-prog ix-prog-nil"><div class="ix-prog-h"><span>${esc(catLabel(r.cat))}</span><span>${esc(L(`الميزانية ${nf(r.budget / 100)}`, `Budget ${nf(r.budget / 100)}`))}</span></div><div class="ix-pbar is-nil" aria-hidden="true"></div></div>
      ${b.expCount ? `<p class="ix-bud-s">${esc(L("مفيش مصروف مسجّل في الفئة دي", "No expenses recorded in this category"))}</p>` : ""}</div>` /* with no expense in the month, the total line says it once */
    : `<div class="ix-bud${r.over ? " is-over" : ""}">${C.progress({label: catLabel(r.cat), value: r.spent, max: r.budget, text: `${nf(r.spent / 100)} / ${nf(r.budget / 100)}`})}
      <p class="ix-bud-s">${esc(r.over ? L(`${ixEgp(r.over)} فوق الميزانية، حسب المسجّل`, `${ixEgp(r.over)} above the budget, by your records`) : L(`فاضل ${ixEgp(r.remaining)} حسب المسجّل`, `${ixEgp(r.remaining)} left, by your records`))}</p></div>`;
  const tot = b.recorded ? L(`المسجّل في الفئات اللي ليها ميزانية: ${ixEgp(b.spent)} من ${ixEgp(b.total)}`, `Recorded in budgeted categories: ${ixEgp(b.spent)} of ${ixEgp(b.total)}`)
    : !b.expCount && b.incCount ? L(`مفيش مصروف مسجّل في ${mon}؛ المسجّل دخل بس.`, `No expenses recorded in ${mon}; only income was recorded.`)
    : !b.expCount ? L(`مفيش معاملات مسجّلة في ${mon}.`, `No transactions recorded in ${mon}.`)
    : L(`مفيش مصروف مسجّل في الفئات اللي ليها ميزانية في ${mon}.`, `No expenses recorded in budgeted categories in ${mon}.`);
  const unset = b.unset.length ? `<details class="ix-more-d"><summary>${esc(L(`مصروف في فئات من غير ميزانية: ${ixEgp(b.unsetSpent)}`, `Spending in categories without a budget: ${ixEgp(b.unsetSpent)}`))}</summary><ul class="ix-dl ix-dl-1">${b.unset.map(u => `<li><b>${esc(catLabel(u.cat))}</b><span>${esc(ixEgp(u.spent))}</span></li>`).join("")}</ul></details>` : "";
  const notes = [b.recorded ? L("المتبقي محسوب من المعاملات اللي سجّلتها بس، مش فلوس متاحة فعلًا.", "What's left is worked out from your recorded transactions only; it isn't money you actually have.") : "",
    m.period.kind !== "month" ? L("الميزانية شهرية، فهنا الشهر الحالي لحد النهارده، مش الفترة اللي بتشوفها.", "Budgets are monthly, so this is the current month up to today, not the period on screen.")
    : !b.current ? L("الميزانيات مش محفوظ لها تاريخ، فالشهر ده بيتقارن بالمبالغ المحددة النهارده.", "Budgets keep no history, so this month is compared with the amounts set today.") : ""].filter(Boolean);
  return `<section class="card ix-card ix-budget${b.current ? "" : " is-then"}">${head}
    <p class="ix-bud-tot">${esc(tot)}</p>
    <div class="ix-nowg is-flat">${b.rows.map(row).join("")}</div>${unset}${notes.map(n => `<p class="ix-note">${n}</p>`).join("")}</section>`;
}
/* savings goals: the amounts saved now (no dated history), set apart from the period; a ring per goal */
function ixSavings(m, ins){
  const sv = m.savings, C = HayatiCharts;
  const head = ixCardHead(IXI.target, L("أهداف الادخار", "Savings goals"), L("وضعها النهارده، مش جزء من الفترة", "Where they stand today, not part of the period"), ixAsOf());
  if (!sv.length) return `<section class="card ix-card ix-savings">${head}${C.empty({title: L("مفيش أهداف ادخار", "No savings goals"),
    body: L("هدف زي عمرة أو صندوق طوارئ ممكن تضيفه من صفحة الفلوس، لو حابب.", "A goal such as Umrah or an emergency fund can be added on the Money page, if you like."),
    action: `<button type="button" class="btn sm" data-act="ins-mode" data-id="finance" data-d="track">${L("افتح صفحة الفلوس", "Open the Money page")}</button>`})}</section>`;
  const tile = g => { const name = g.name || L("هدف", "Goal");
    return `<li class="ix-sv${g.reached ? " is-done" : ""}">${C.ring({value: g.saved, max: g.target, text: `${g.pct}%`, label: L(`${name}: ${ixEgp(g.saved)} من ${ixEgp(g.target)}، ${g.pct}%`, `${name}: ${ixEgp(g.saved)} of ${ixEgp(g.target)}, ${g.pct}%`)})}
      <div class="ix-sv-t"><b>${esc(name)}</b><span class="ix-sv-a"><span class="num">${esc(`${nf(g.saved / 100)} / ${nf(g.target / 100)}`)}</span> ${esc(IX_CUR())}</span>
      <span class="ix-sv-s">${g.reached ? `<i aria-hidden="true">${IXI.check}</i>${esc(L("وصلت للمبلغ اللي حددته", "Reached the amount you set"))}` : esc(L(`فاضل ${ixEgp(g.remaining)}`, `${ixEgp(g.remaining)} to go`))}</span></div></li>`; };
  /* each tile already says where the goal stands, so only the encouragement follows */
  return `<section class="card ix-card ix-savings">${head}<ul class="ix-sv-l">${sv.map(tile).join("")}</ul>
    ${ins ? C.insight({facts: [], encourage: ixT(ins.sections.savingsEnc), compact: true}) : ""}
    <p class="ix-note">${L("دي المبالغ اللي سجّلتها في كل هدف. الفرق بين الدخل والمصروف مش بيتحسب ادخار.", "These are the amounts you put in each goal. The difference between income and expenses isn't counted as savings.")}</p></section>`;
}

/* ---------- Learning ---------- */
/* Lessons come from the course logs (each "Lesson done ✓"), several on one day stay several; a course's done / total, its
   status and its weekly goal are today's, shown as "now" beside the period's lessons and never as a past result. Explore's
   reading and watching keep their own history in Explore. */
const IX_CST = s => ({active: L("شغال فيها", "In progress"), plan: L("ناوي أبدأ", "Planned"), done: L("خلصتها", "Finished")}[s] || "");
const IX_LCAT = k => ({deen: L("دروس دينية", "Religious lessons"), work: L("دورات المجال", "Courses in my field"), other: L("من غير تصنيف", "No category")}[k] || "");
const IX_LICON = k => (k === "deen" ? IXI.dome : k === "work" ? IXI.laptop : IXI.book);
function ixLearning(){
  const st = ixState("learning"), today = todayKey();
  const m = HayatiInsights.learning(ixSnap(), {kind: st.kind, anchor: st.anchor, today});
  IX.details = {}; IX.heroT = null; IX.lc = new Map(m.courses.map(c => [c.id, c])); /* course ids are stored keys: a Map, never a plain object */
  const page = body => `<div class="ix-page" data-area="learning">${ixHead("learning", m)}<div class="ix-body">${body}</div></div>`;
  /* nothing recorded yet: the courses and the goals that are set still show, each saying that no lesson is recorded yet */
  const hasGoals = !!m.goal || m.goals.some(x => x.target > 0 && x.value !== null);
  if (!m.since) return page(ixFirstUse("learning") + (m.courses.length || hasGoals ? `<div class="ix-lanes">${m.courses.length ? ixCourses(m, null) : ""}${hasGoals ? ixLGoals(m, null) : ""}${m.courses.length ? ixAreas(m) : ""}</div>` : ""));
  if (m.empty) return page(ixEmptyPeriod("learning", m, HayatiInsights.insights(m).encourage) + `<div class="ix-lanes">${ixCourses(m, null)}${ixLGoals(m, null)}${ixAreas(m)}</div>`);
  const ins = HayatiInsights.insights(m), C = HayatiCharts, sp = ins.spotlight, spId = sp ? sp.id : "", g = m.goal, curWeek = m.period.kind === "week" && m.period.status === "incomplete";
  /* the lessons are the spotlight and the goals have their own card, so the chips add what neither says */
  const chips = [C.metric({value: String(m.recordedDays), label: L("أيام فيها دروس", "Days with lessons"), icon: IXI.cal}),
    C.metric({value: String(m.courseCount), label: L("دورات سجّلت فيها دروس", "Courses with lessons"), icon: IXI.layers}),
    g && g.done !== null && spId !== "goal" ? C.ring({value: g.done, max: g.perWeek, text: `${g.done}/${g.perWeek}`, sub: curWeek ? L("هدف الأسبوع", "weekly goal") : L("هدفك الحالي", "current goal"),
      label: curWeek ? L(`${g.done} من هدفك الأسبوعي ${g.perWeek} دروس (كل الدروس)`, `${g.done} of your weekly goal of ${g.perWeek} lessons (all lessons)`) : L(`${g.done} دروس في الأسبوع ده، وهدفك الأسبوعي الحالي ${g.perWeek}`, `${g.done} lessons that week; your current weekly goal is ${g.perWeek}`)}) : ""].join("");
  const shown = ixHeroFacts(ins, ["lessons", "days", m.milestone ? "milestone" : ""]);
  const body = ixLActivity(m, ins) + ixCourses(m, ins) + ixLGoals(m, ins) + ixAreas(m);
  return page(`${ixHero("learning", ixLearningSpot(m, sp), chips, ins, shown, ixMilestone(m, "lesson"))}<div class="ix-lanes">${body}</div>`);
}
function ixLearningSpot(m, sp){
  if (!sp) return "";
  const C = HayatiCharts, p = m.period, wh = ixCap(ixT(HayatiInsights.when(p)));
  const viz = p.kind === "year" ? C.minibars({items: m.buckets.map(b => ({v: b.n, state: b.state}))}) : C.dots({big: p.kind === "week", items: m.buckets.map(b => (b.state === "rec" ? "on" : b.state))});
  if (sp.id === "goal") return C.spotlight({kicker: IX_KICK(), value: String(m.goal.done), unit: `/ ${m.goal.perWeek}`, label: ixT(sp.label), sub: wh, viz});
  return C.spotlight({kicker: IX_KICK(), value: String(m.lessons), unit: ixU(m.lessons, "lesson"), label: ixT(sp.label), sub: wh, viz});
}
/* lessons over time: bars by day (a week) or by month (a year); a month is a calendar, with the chosen day's courses */
function ixLActivity(m, ins){
  const p = m.period, C = HayatiCharts, id = "l-act", today = todayKey(), year = p.kind === "year";
  const lbl = b => (year ? ixMonLong(b.key) : ixLong(b.key));
  const say = b => (b.state === "future" ? IX_STILL() : b.state === "before" ? IX_PST("before") : b.state === "none" ? L("مفيش دروس مسجّلة", "No lessons recorded")
    : ixN(b.n, "lesson") + (year ? L(` في ${ixN(b.days, "day")}`, ` on ${ixN(b.days, "day")}`) : ""));
  const title = x => { const c = IX.lc.get(x.id); return c && c.title ? c.title : L("دورة", "A course"); };
  const list = b => b.courses.map(x => { const c = IX.lc.get(x.id); return `<li><i class="ix-sw is-${c ? c.cat : "other"}" aria-hidden="true"></i><b>${esc(title(x))}</b><span>${esc(ixN(x.n, "lesson"))}</span></li>`; }).join("");
  const keys = m.buckets.map(b => b.key), nowKey = year ? today.slice(0, 7) : today, lastRec = [...m.buckets].reverse().find(b => b.state === "rec");
  const sel = ixSel("learning", id, keys, keys.includes(nowKey) && m.buckets.find(b => b.key === nowKey).state === "rec" ? nowKey : lastRec ? lastRec.key : keys.includes(nowKey) ? nowKey : keys[keys.length - 1]);
  let chart, legend;
  if (p.kind === "month"){
    chart = C.calendar({id, label: L("أيام التعلّم في الشهر", "Learning days this month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]),
      cells: Array((dow(p.start) + 1) % 7).fill(null).concat(m.buckets.map(b => ({key: b.key, day: parseKey(b.key).d, now: b.key === today, state: b.state, aria: `${lbl(b)}: ${say(b)}`,
        marks: b.state === "rec" ? Array.from({length: Math.min(4, b.n)}, (_, i) => (i === 3 && b.n > 4 ? "l-more" : "l-on")) : []})))});
    legend = ixLegend([["l-on", L("درس مسجّل", "A recorded lesson")], ["d-none", L("مفيش تسجيل", "Nothing recorded")], ["d-future", IX_STILL()], ["d-before", IX_PST("before")]]
      .filter(([k]) => (k !== "d-before" || m.buckets.some(b => b.state === "before")) && (k !== "d-future" || m.buckets.some(b => b.state === "future"))));
  } else {
    chart = C.bars({id, label: year ? L("الدروس في كل شهر", "Lessons each month") : L("الدروس في كل يوم", "Lessons each day"), sel,
      items: m.buckets.map(b => ({key: b.key, x: year ? ixMon(b.key) : ixWd(b.key), value: b.state === "rec" ? b.n : null, state: b.state, text: b.state === "rec" ? String(b.n) : "", aria: `${lbl(b)}: ${say(b)}`}))});
    legend = ixBarKey(m.buckets.map(b => b.state), L("دروس مسجّلة", "Lessons recorded"));
  }
  IX.details[id] = key => { const b = m.buckets.find(x => x.key === key);
    return `<span class="ix-dt">${esc(lbl(b))}</span><span class="ix-dv"><b>${esc(ixCap(say(b)))}</b></span>${b.state === "rec" ? `<ul class="ix-dl ix-dl-1">${list(b)}</ul>` : ""}`; };
  const rows = m.buckets.map(b => [lbl(b), b.state === "rec" ? String(b.n) : ixCap(say(b)), b.state === "rec" ? b.courses.map(x => `${title(x)} (${x.n})`).join(L("، ", ", ")) : IX_DASH]);
  return `<section class="card ix-card ix-lact">${ixCardHead(IXI.trend, L("نشاط التعلّم", "Learning activity"), `${L("الدروس المسجّلة", "Recorded lessons")} · ${ixT(HayatiInsights.when(p))}`)}
    ${chart}${legend}${C.detail(id, IX.details[id](sel))}
    ${C.insight({facts: [ixFresh(ixT(ins.sections.activity))], compact: true})}
    <p class="ix-note">${L("اليوم اللي مفيهوش درس مسجّل مش معناه إنك ما اتعلمتش.", "A day without a recorded lesson doesn't mean you didn't learn.")}</p>
    ${C.table({summary: IX_TABLE(), caption: L("الدروس المسجّلة", "Recorded lessons"), head: [year ? L("الشهر", "Month") : L("اليوم", "Day"), L("دروس", "Lessons"), L("الدورات", "Courses")], rows})}</section>`;
}
/* each course as it stands now, with its lessons in the period beside it; the existing Continue and Lesson done actions */
function ixCourses(m, ins){
  const C = HayatiCharts, past = m.period.status === "complete", list = m.courses.filter(c => c.inPeriod > 0 || c.status === "active");
  const head = ixCardHead(IXI.layers, L("رحلة دوراتك", "Your course journey"), L("التقدم دلوقتي، وجنبه دروس الفترة", "Progress now, with the period's lessons beside it"), ixAsOf());
  const links = `<div class="row"><a class="btn sm" href="#deen-courses/track">${L("الدروس الدينية", "Religious lessons")}</a><a class="btn sm" href="#work-courses/track">${L("دورات المجال", "Courses in my field")}</a></div>`;
  if (!list.length) return `<section class="card ix-card ix-courses">${head}${C.empty({title: L("مفيش دورات شغال فيها دلوقتي", "No courses in progress now"),
    body: L("أضف دورة أو سلسلة دروس من صفحة الدورات، وهتظهر هنا.", "Add a course or a lesson series on a course page, and it shows here."), action: links})}</section>`;
  /* milestones of a course's current progress: a quarter, half, three quarters, all lessons (ticks on the bar, the last one reached in words) */
  const QS = [[100, L("خلصت كل دروسها", "All its lessons done")], [75, L("عدّيت تلات أرباعها", "Past three quarters")], [50, L("عدّيت نصها", "Past halfway")], [25, L("عدّيت ربعها", "Past a quarter")]];
  const item = c => { const raw = Object.prototype.hasOwnProperty.call(state.courses, c.id) ? state.courses[c.id] || {} : {}, url = safeUrl(raw.url), q = c.total ? QS.find(([x]) => Math.min(c.done, c.total) * 100 >= c.total * x) : null; /* exact counts, never the rounded pct */
    const prog = c.total ? C.progress({label: c.title, value: Math.min(c.done, c.total), max: c.total, text: `${c.done} / ${c.total} · ${c.pct}%`, ticks: [25, 50, 75]})
      : `<div class="ix-prog ix-prog-na"><div class="ix-prog-h"><span>${esc(c.title)}</span><span>${esc(ixN(c.done, "lesson"))}</span></div><p class="ix-note">${L("عدد دروسها الكلي مش متسجّل، فمفيش نسبة.", "Its total number of lessons isn't set, so there's no percentage.")}</p></div>`;
    const meta = [c.inPeriod ? L(`في الفترة دي: ${ixN(c.inPeriod, "lesson")}`, `This period: ${ixN(c.inPeriod, "lesson")}`) : L("مفيش دروس في الفترة دي", "No lessons in this period"),
      c.last ? L(`آخرها ${ixShort(c.last)}`, `last ${ixShort(c.last)}`) : null, c.next ? L(`الجاي رقم ${c.next}`, `next: no. ${c.next}`) : null].filter(Boolean).join(" · ");
    /* the card says "progress now" and the status chip says "now", so the milestone shows short; screen readers still hear "now" */
    const ms = q ? `<span class="ix-cms"><i aria-hidden="true">${IXI.flag}</i><span class="sr">${L("دلوقتي: ", "Now: ")}</span>${esc(q[1])}</span>` : "";
    const acts = c.status !== "done" ? `<span class="row ix-course-a">${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${L("كمّل ↗", "Continue ↗")}</a>` : ""}<button type="button" class="btn sm" data-act="course-lesson" data-id="${esc(c.id)}">${L("خلصت درس ✓", "Lesson done ✓")}</button></span>` : "";
    return `<li class="ix-course"><div class="ix-course-h"><span class="ix-cico is-${c.cat}" aria-hidden="true">${IX_LICON(c.cat)}</span><span class="ix-course-c">${esc(IX_LCAT(c.cat))}${c.by ? ` · ${esc(c.by)}` : ""}</span><span class="ix-cst is-${c.status}">${esc(L(`دلوقتي: ${IX_CST(c.status)}`, `Now: ${IX_CST(c.status)}`))}</span></div>
      ${prog}<p class="ix-course-m">${esc(meta)}</p>${ms || acts ? `<div class="ix-course-f">${ms}${acts}</div>` : ""}</li>`; };
  const shown = list.slice(0, 3), more = list.slice(3);
  return `<section class="card ix-card ix-courses">${head}<ul class="ix-course-l">${shown.map(item).join("")}</ul>
    ${more.length ? `<details class="ix-more-d"><summary>${esc(L(`${ixN(more.length, "course")} كمان`, `${more.length} more ${ixU(more.length, "course")}`))}</summary><ul class="ix-course-l">${more.map(item).join("")}</ul></details>` : ""}
    ${ins ? C.insight({facts: [ixFresh(ixT(ins.sections.courses))], encourage: ixT(ins.sections.coursesEnc), compact: true}) : ""}
    ${past ? `<p class="ix-note">${L("التقدم والحالة زي ما هم النهارده؛ دروس الفترة بس هي اللي من الفترة دي.", "Progress and status are as they stand today; only the period's lessons are from this period.")}</p>` : ""}</section>`;
}
/* The weekly goal is one target for every lesson recorded: the weekly goals of the courses in progress now, added up (as the
   course pages add them). It keeps no history, so a past week is measured against "your current weekly goal". A goal with
   nothing recorded against it says so instead of drawing an empty bar: missing history is not progress. */
function ixLGoals(m, ins){
  const C = HayatiCharts, g = m.goal, p = m.period, curYear = String(m.goalsYear) === todayKey().slice(0, 4), curWeek = p.kind === "week" && p.status === "incomplete", none = !m.since;
  const yg = m.goals.filter(x => x.target > 0 && x.value !== null), parts = [];
  const head = ixCardHead(IXI.target, L("أهدافك", "Your goals"), curYear ? L("زي ما هي النهارده", "As they stand today") : L(`أهداف ${m.goalsYear}: السنة كلها`, `${m.goalsYear} goals: the whole year`));
  if (!g && !yg.length) return `<section class="card ix-card ix-lgoals">${head}<p class="ix-note ix-note-first">${L("مفيش أهداف دروس دلوقتي. لو حابب، حط هدف أسبوعي لدورة من صفحتها، أو هدف سنوي للدروس في «أهداف السنة».", "No lesson goals right now. If you like, set a weekly goal on a course page, or a yearly lessons goal in Year goals.")}</p></section>`;
  if (g){
    const nowLine = extra => `<p class="ix-goalnow">${esc(L(`هدفك الأسبوعي الحالي: ${ixN(g.perWeek, "lesson")}`, `Your current weekly goal: ${ixN(g.perWeek, "lesson")}`))}${extra ? `<span>${esc(extra)}</span>` : ""}</p>`;
    if (none) parts.push(nowLine(L("لسه مفيش دروس مسجّلة، فمفيش تقدم يتحسب.", "No lessons recorded yet, so there is no progress to count.")));
    else if (p.kind === "week" && g.done > 0) parts.push(C.progress({label: curWeek ? L("هدف الدروس الأسبوعي", "Weekly lessons goal") : L("الأسبوع ده، بهدفك الأسبوعي الحالي", "That week, by your current weekly goal"), value: g.done, max: g.perWeek, text: `${g.done} / ${g.perWeek}`}));
    else if (p.kind === "week") parts.push(nowLine(curWeek ? L("لسه مفيش دروس مسجّلة الأسبوع ده.", "No lessons recorded this week yet.") : L("مفيش دروس مسجّلة في الأسبوع ده.", "No lessons recorded that week.")));
    else if (g.weeksReached > 0) parts.push(`<div class="ix-goalweeks"><b class="num">${g.weeksReached}</b><span>${esc(L(`أسابيع فيها ${ixN(g.perWeek, "lesson")} أو أكتر${g.weeksWhole ? ` (من ${ixN(g.weeksWhole, "week")})` : ""}، بهدفك الأسبوعي الحالي`, `weeks with ${ixN(g.perWeek, "lesson")} or more${g.weeksWhole ? ` (of ${ixN(g.weeksWhole, "week")})` : ""}, by your current weekly goal`))}</span></div>`);
    /* no week at the goal yet: the goal itself, calmly, instead of a big zero */
    else parts.push(nowLine(""));
  }
  /* a year goal with no lesson recorded in its year: the target and that fact, no empty bar */
  const yrow = x => (x.value > 0 ? C.progress({label: x.title || L("هدف السنة", "Year goal"), value: x.value, max: x.target, text: `${nf(x.value)} / ${nf(x.target)}`})
    : `<div class="ix-prog ix-prog-na"><div class="ix-prog-h"><span>${esc(x.title || L("هدف السنة", "Year goal"))}</span><span>${esc(L(`الهدف ${nf(x.target)}`, `Target ${nf(x.target)}`))}</span></div><p class="ix-note">${esc(curYear ? L("لسه مفيش دروس مسجّلة السنة دي.", "No lessons recorded this year yet.") : L(`مفيش دروس مسجّلة في ${m.goalsYear}.`, `No lessons recorded in ${m.goalsYear}.`))}</p></div>`);
  const yh = yg.length ? `<h3>${esc(curYear ? L(`أهداف ${m.goalsYear}، لحد النهارده`, `${m.goalsYear} goals, up to today`) : L(`أهداف ${m.goalsYear}، من تسجيلاتها`, `${m.goalsYear} goals, from that year's records`))}</h3>${yg.map(yrow).join("")}` : "";
  /* what the weekly goal is made of, and what counts toward it */
  const from = g ? g.from.map(c => `${c.title || L("دورة", "A course")} ${c.weekly}`).join(" + ") : "";
  const scope = g ? L(`هدفك الأسبوعي مجموع أهداف دوراتك الحالية (${from}). كل درس بتسجله بيتحسب، حتى في دورة خلصتها أو مالهاش هدف. ومالوش تاريخ محفوظ.`,
    `Your weekly goal adds up your current courses' goals (${from}). Every lesson you record counts, even in a finished course or one without a goal. It keeps no history.`) : "";
  const other = g && p.kind === "week" && g.other > 0 ? L(`منهم ${ixN(g.other, "lesson")} في دورات مش داخلة في الهدف دلوقتي.`, `Of these, ${ixN(g.other, "lesson")} ${g.other === 1 ? "is" : "are"} in courses that aren't part of the goal now.`) : "";
  return `<section class="card ix-card ix-lgoals">${head}<div class="ix-nowg is-flat">${parts.join("")}${yh}</div>
    ${scope ? `<p class="ix-note">${esc(scope)}${other ? ` ${esc(other)}` : ""}</p>` : ""}</section>`;
}
/* religious lessons and courses in the field, each opening its own page */
function ixAreas(m){
  const wh = ixT(HayatiInsights.when(m.period));
  const tile = a => { const inner = `<span class="ix-cico is-${a.key}" aria-hidden="true">${IX_LICON(a.key)}</span><span class="ix-area-t"><b>${esc(IX_LCAT(a.key))}</b>
      <span class="ix-area-n"><b class="num">${a.lessons}</b> ${esc(ixU(a.lessons, "lesson"))} · ${esc(wh)}</span>
      ${a.active || a.finished ? `<span class="ix-area-s">${esc(L("دلوقتي: ", "Now: ") + [a.active ? L(`${a.active} شغال فيها`, `${a.active} in progress`) : "", a.finished ? L(`${a.finished} خلصتها`, `${a.finished} finished`) : ""].filter(Boolean).join(" · "))}</span>` : ""}</span>`;
    return a.key === "other" ? `<li><div class="ix-area">${inner}</div></li>` : `<li><a class="ix-area" href="#${a.key}-courses/track">${inner}<span class="ix-area-go" aria-hidden="true">${nextArrow()}</span></a></li>`; };
  return `<section class="card ix-card ix-areas">${ixCardHead(IXI.grid, L("مجالات التعلّم", "Areas of learning"), L("افتح أي مجال عشان تسجّل أو تعدّل", "Open an area to record or edit"))}
    <ul class="ix-area-l">${m.areas.map(tile).join("")}</ul>
    <p class="ix-note">${L("القراية والفرجة في «استكشف» ليها سجلها هناك، ومش بتتحسب دروس هنا.", "Reading and watching in Explore have their own history there and aren't counted as lessons here.")} <a href="#explore">${L("افتح استكشف", "Open Explore")}</a></p></section>`;
}

/* ---------- entry, actions, motion ---------- */
const IX_VIEWS = {worship: () => ixWorship(), fitness: () => ixFitness(), finance: () => ixFinance(), learning: () => ixLearning()};
function insightsView(area){ try { return (IX_VIEWS[area] || IX_VIEWS.worship)(); }
  catch (e){ return `<div class="daybar"><div><h1>${insTitle(area)}</h1></div></div>${insSwitch(area)}<section class="card"><p style="margin:0">${L("حصلت مشكلة في عرض الإحصائيات. بياناتك محفوظة زي ما هي.", "Something went wrong drawing the insights. Your data is safe.")}</p></section>`; } }
const ixSay = t => { const live = document.getElementById("live"); if (live) live.textContent = t; };
Object.assign(ACT, {
  "ins-kind": el => { const area = el.dataset.id, st = ixState(area), k = el.dataset.d; if (st.kind === k) return; st.kind = k; st.sel = {}; setInsPref(area, {kind: k}); IX.enter = true; render();
    const p = HayatiInsights.period(k, st.anchor, todayKey()); ixSay(ixRange(p).label); },
  "ins-step": el => { const area = el.dataset.id, st = ixState(area), t = todayKey(), K = HayatiInsights, p = K.period(st.kind, st.anchor, t);
    let a = K.shift(st.kind, p.start, +el.dataset.d); if (K.period(st.kind, a, t).status === "incomplete") a = t; st.anchor = a; st.sel = {}; IX.enter = true; render(); ixSay(ixRange(K.period(st.kind, a, t)).label); },
  "ins-now": el => { const st = ixState(el.dataset.id); st.anchor = todayKey(); st.sel = {}; IX.enter = true; render(); ixSay(ixRange(HayatiInsights.period(st.kind, st.anchor, todayKey())).label);
    const b = document.querySelector('[data-act="ins-kind"][aria-pressed="true"]'); if (b) b.focus(); },
  "ins-sel": el => { const id = el.dataset.id, key = el.dataset.d, g = el.closest("[data-chart]"), page = el.closest(".ix-page"); if (!g || !page) return;
    g.querySelectorAll('[data-act="ins-sel"]').forEach(b => { const on = b === el; b.setAttribute("aria-pressed", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
    const card = el.closest(".ix-card"); if (card) card.querySelectorAll(".ix-seg[data-k]").forEach(c => c.classList.toggle("is-sel", c.dataset.k === key));
    ixState(page.dataset.area).sel[id] = key; const d = document.getElementById("ixd-" + id), f = IX.details[id]; if (d && f){ d.innerHTML = f(key); d.classList.remove("ix-flash"); void d.offsetWidth; d.classList.add("ix-flash"); } },
  "ins-metric": el => { const st = ixState("fitness"); st.metric = el.dataset.d; delete st.sel["f-prog"]; setInsPref("fitness", {metric: st.metric}); render(); },
  /* Finance chart: both series, or one on its own scale; kept for this visit only */
  "ins-flow": el => { const st = ixState("finance"), v = el.dataset.d === "inc" || el.dataset.d === "exp" ? el.dataset.d : ""; if ((st.flow || "") === v) return; st.flow = v; render();
    const b = document.querySelector(`[data-act="ins-flow"][data-d="${v}"]`); if (b) b.focus(); ixSay(b ? b.textContent : ""); },
  "ins-dist": el => { const st = ixState("fitness"); st.dist = el.dataset.d === "min" ? "min" : "count"; delete st.sel["f-dist"]; setInsPref("fitness", {dist: st.dist}); render(); },
  "ins-record": el => openRecord(el.dataset.d)
});
CHANGE["ins-ex"] = el => { const st = ixState("fitness"); st.ex = el.value; delete st.sel["f-prog"]; setInsPref("fitness", {ex: el.value}); render(); };
/* arrow keys move the choice inside one chart (rows and columns on a grid), Home and End jump to its ends */
document.addEventListener("keydown", e => {
  const b = e.target && e.target.closest ? e.target.closest('[data-act="ins-sel"]') : null; if (!b) return;
  const g = b.closest("[data-chart]"); if (!g) return;
  const list = [...g.querySelectorAll('[data-act="ins-sel"]')], i = list.indexOf(b), cols = +g.dataset.cols || 0, rtl = getComputedStyle(g).direction === "rtl";
  const j = {ArrowRight: i + (rtl ? -1 : 1), ArrowLeft: i + (rtl ? 1 : -1), ArrowDown: cols ? i + cols : i + 1, ArrowUp: cols ? i - cols : i - 1, Home: 0, End: list.length - 1}[e.key];
  if (j === undefined) return; e.preventDefault();
  if (j >= 0 && j < list.length && j !== i){ list[j].focus(); list[j].click(); }
});
/* touch and pen: a finger dragged along a bar chart or a line moves the choice from point to point (a month's bars are thin
   to hit one by one on a phone). The charts keep touch-action: pan-y, so a vertical drag still scrolls the page. */
let ixScrub = null;
document.addEventListener("pointerdown", e => { const g = e.target && e.target.closest ? e.target.closest(".ix-bars, .ix-pts") : null; ixScrub = g && e.pointerType !== "mouse" ? g : null; });
document.addEventListener("pointermove", e => {
  if (!ixScrub || !ixScrub.isConnected) return; const r = ixScrub.getBoundingClientRect();
  let b = null;
  if (ixScrub.classList.contains("ix-bars")){ const el = document.elementFromPoint(e.clientX, Math.min(r.bottom - 2, Math.max(r.top + 2, e.clientY))); b = el && el.closest ? el.closest(".ix-bar") : null; }
  else { /* a line: the point nearest to the finger along the time axis */
    let best = Infinity; ixScrub.querySelectorAll(".ix-pt").forEach(p => { const q = p.getBoundingClientRect(), d = Math.abs(q.left + q.width / 2 - e.clientX); if (d < best){ best = d; b = p; } }); }
  if (b && ixScrub.contains(b) && b.getAttribute("aria-pressed") !== "true") ACT["ins-sel"](b);
});
["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => { ixScrub = null; }));
/* after each render: bars, rings and progress bars grow from what was on screen before (from zero on arrival), and a line
   draws itself when its data changed. Nothing moves with prefers-reduced-motion, and choosing a point never re-renders. */
AFTER_RENDER.push(main => {
  const page = main.querySelector(".ix-page"); if (!page){ IX.shown = {}; IX.sig = {}; return; }
  const area = page.dataset.area, reduce = ixReduced(), next = {}, groups = new Map();
  if (IX.enter && !reduce) page.classList.add("ix-enter"); IX.enter = false;
  page.querySelectorAll(".ix-bar:not(.ix-pair), .ix-pair .ix-bf, .ix-pbar > i, .ix-arc").forEach(el => {
    const ch = el.closest("[data-chart]"), pr = el.closest(".ix-prog"), g = ch ? ch.dataset.chart : pr ? pr.querySelector(".ix-prog-h span").textContent : "ring";
    const n = groups.get(g) || 0; groups.set(g, n + 1); const key = `${area}:${g}:${n}`;
    const to = el.style.getPropertyValue(el.classList.contains("ix-arc") ? "--off" : "--v"), from = IX.shown[key] ?? (el.classList.contains("ix-arc") ? el.style.getPropertyValue("--c") : "0%");
    next[key] = to; if (reduce || from === to) return;
    el.style.setProperty("--v0", from); el.classList.add("ix-from"); void el.getBoundingClientRect(); el.classList.remove("ix-from");
  });
  IX.shown = next;
  page.querySelectorAll(".ix-linechart").forEach(c => { const pts = c.querySelector("[data-chart]"), sig = pts ? [...pts.children].map(b => b.style.cssText).join() : "";
    const k = area + ":" + (pts ? pts.dataset.chart : ""); if (!reduce && IX.sig[k] !== sig) c.classList.add("ix-draw"); IX.sig[k] = sig; });
});
