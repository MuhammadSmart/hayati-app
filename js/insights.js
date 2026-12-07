/* Phase 3B: the Insights mode of «عباداتي» (Worship, #prayers) and «رياضتي» (Fitness, #gym). Loaded on demand with
   js/projections.js, js/insights-engine.js, js/charts.js and css/insights.css (needInsights() in js/app.js).
   Numbers come only from HayatiInsights (the records the app already keeps); this file lays them out, wires the period
   control, the chosen points and the remembered preferences, and animates changes. It writes nothing but preferences. */
const IX = {area: {}, details: {}, shown: {}, sig: {}, enter: false};
const ixReduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e){ return false; } };
function ixState(area){
  if (!IX.area[area]){ const p = insPref(area);
    IX.area[area] = {kind: ["week", "month", "year"].includes(p.kind) ? p.kind : "week", anchor: null, ex: p.ex || null, metric: p.metric || null, dist: p.dist === "min" ? "min" : "count", sel: {}}; }
  const st = IX.area[area]; if (!st.anchor) st.anchor = todayKey(); return st;
}
const ixSnap = () => ({days: state.days, ygoals: state.ygoals, settings: S()});
const ixT = x => (x ? L(x.ar, x.en) : "");
/* a count word to sit after a big number: Arabic 3–10 take the plural, everything else the singular */
const IXW = {prayer: ["صلاة", "صلوات", "prayer", "prayers"], page: ["صفحة", "صفحات", "page", "pages"], day: ["يوم", "أيام", "day", "days"], workout: ["تمرين", "تمارين", "workout", "workouts"],
  minute: ["دقيقة", "دقايق", "minute", "minutes"], rest: ["يوم راحة", "أيام راحة", "rest day", "rest days"], ayah: ["آية", "آيات", "ayah", "ayahs"], week: ["أسبوع", "أسابيع", "week", "weeks"],
  session: ["حصة", "حصص", "session", "sessions"], set: ["مجموعة", "مجموعات", "set", "sets"], rep: ["عدة", "عدات", "rep", "reps"]};
const ixU = (n, w) => { const f = IXW[w]; return LANG === "en" ? (n === 1 ? f[2] : f[3]) : (n >= 3 && n <= 10 ? f[1] : f[0]); };
const ixN = (n, w) => (LANG === "en" ? HayatiInsights.enN(n, w) : HayatiInsights.arN(n, w));
const ixKg = v => `${nf(v)} ${L("كجم", "kg")}`;
const AR_WD = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], EN_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ixWd = k => (LANG === "en" ? EN_WD : AR_WD)[dow(k)];
const ixLong = k => fmtDay(k, {weekday: "long", day: "numeric", month: "long"});
const EN_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ixMon = key => (LANG === "en" ? EN_MON[+key.slice(5, 7) - 1] : String(+key.slice(5, 7)));
const ixMonLong = key => fmtDay(key + "-01", {month: "long", year: "numeric"});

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
  spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/></svg>'
};
const IXART = {
  worship: `<svg viewBox="0 0 120 120" width="112" height="112"><path class="a-soft" d="M18 112V58c0-24 19-42 42-42s42 18 42 42v54z"/><path class="a-line" d="M26 112V60c0-20 15-35 34-35s34 15 34 35v52"/>
    <path class="a-line a-thin" d="M40 112V66c0-12 9-21 20-21s20 9 20 21v46"/><path class="a-brass" d="M60 25V10"/><path class="a-brass a-sway" d="M60 30v14m-6 2h12l-2 14h-8z M56 60h8"/><circle class="a-glow a-sway" cx="60" cy="53" r="3"/>
    <path class="a-leaf" d="M96 104c-1-11 6-19 16-21 0 11-6 19-16 21zM96 104c3-6 7-10 12-13"/></svg>`,
  fitness: `<svg viewBox="0 0 120 120" width="112" height="112"><circle class="a-soft" cx="60" cy="62" r="46"/><path class="a-line" d="M30 50v24M90 50v24M22 56v12M98 56v12M30 62h60"/>
    <path class="a-brass" d="M40 46v32M80 46v32"/><path class="a-leaf a-sway" d="M84 96c-2-10 4-18 14-21 1 10-4 18-14 21zM84 96c3-6 6-9 11-12"/><path class="a-line a-thin" d="M24 96h36"/></svg>`,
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
  const title = area === "worship" ? L("عباداتي", "My worship") : L("رياضتي", "My fitness");
  const sub = area === "worship" ? L("صلاتك وقرآنك وأذكارك، من تسجيلاتك", "Your prayers, Quran and adhkar, from your records") : L("تمارينك وراحتك، من تسجيلاتك", "Your workouts and rest, from your records");
  const bar = HayatiCharts.periodBar({area, kind: st.kind, kinds: [{k: "week", label: L("أسبوع", "Week")}, {k: "month", label: L("شهر", "Month")}, {k: "year", label: L("سنة", "Year")}],
    label: r.label, sub: r.sub, canPrev: K.canStep(st.kind, p.start, -1, t, m.since), canNext: K.canStep(st.kind, p.start, 1, t, m.since), prev: prevArrow(), next: nextArrow(),
    prevLabel: L("الفترة اللي قبلها", "Previous period"), nextLabel: L("الفترة اللي بعدها", "Next period"), groupLabel: L("الفترة", "Period")});
  if (!m.since) return `<div class="daybar ix-head"><div><h1>${title}</h1><div class="sub">${sub}</div></div></div>${insSwitch(area)}`;
  const back = p.status === "complete" ? `<div class="ix-now-w"><button type="button" class="linkbtn ix-now" data-act="ins-now" data-id="${area}">${L("ارجع للفترة الحالية", "Back to the current period")}</button></div>` : "";
  return `<div class="daybar ix-head"><div><h1>${title}</h1><div class="sub">${sub}</div></div></div>${insSwitch(area)}${bar}${back}`;
}
const ixCardHead = (icon, title, sub, extra) => `<div class="ix-ch"><span class="ix-ci" aria-hidden="true">${icon}</span><div class="ix-ct"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${extra || ""}</div>`;
const ixLegend = items => `<ul class="ix-key" aria-label="${L("دليل الألوان", "Colour key")}">${items.map(([cls, l]) => `<li><i class="${cls}" aria-hidden="true"></i>${esc(l)}</li>`).join("")}</ul>`;
/* a key for bar charts: only the states that are on screen, drawn exactly as the bars draw them */
const IX_BK = {rec: "b-rec", zero: "b-zero", none: "b-none", future: "b-future", before: "b-before"};
function ixBarKey(states, recLabel){
  const t = {rec: recLabel, zero: L("صفر مسجّل", "Recorded as zero"), none: L("مفيش تسجيل", "Nothing recorded"), future: L("لسه", "Still to come"), before: L("قبل ما تبدأ التسجيل", "Before you started recording")};
  const l = ["rec", "zero", "none", "future", "before"].filter(x => states.includes(x)); return l.length ? ixLegend(l.map(x => [IX_BK[x], t[x]])) : "";
}
/* the chosen point: the one kept from before when it is still there, otherwise a sensible default */
function ixSel(area, id, keys, def){ const st = ixState(area), k = st.sel[id]; return keys.includes(k) ? k : def; }
function ixHero(area, m, ins, metrics, side){
  return `<section class="card ix-hero ix-hero-${area}"><div class="ix-hero-art" aria-hidden="true">${IXART[area]}</div>
    <div class="ix-hero-main"><h2 class="ix-hero-t">${L("شوف أثر خطواتك", "See what your steps add up to")}</h2><p class="ix-hero-s">${L("من تسجيلاتك الفعلية، من غير تقييم ولا مقارنة بحد", "From what you actually recorded: no scores, no comparing with anyone")}</p>
      <div class="ix-hero-row"><div class="ix-metrics">${metrics}</div>${side || ""}</div>
      ${HayatiCharts.insight({facts: ins.hero.map(ixT), encourage: ixT(ins.encourage), icon: IXI.spark})}</div></section>`;
}
function ixEmptyPeriod(area, m){
  const st = ixState(area), canPrev = HayatiInsights.canStep(st.kind, m.period.start, -1, todayKey(), m.since);
  const now = `<div class="row">${canPrev ? `<button type="button" class="btn" data-act="ins-step" data-id="${area}" data-d="-1">${L("شوف الفترة اللي قبلها", "See the period before")}</button>` : ""}${m.period.status === "complete" ? `<button type="button" class="btn" data-act="ins-now" data-id="${area}">${L("ارجع للفترة الحالية", "Back to the current period")}</button>` : ""}</div>`;
  return `<section class="card ix-card">${HayatiCharts.empty({art: IXART.rest, title: L("مفيش تسجيلات في الفترة دي", "Nothing recorded in this period"),
    body: L("الأيام الفاضية معناها إن مفيش تسجيل، مش أكتر. لما تسجّل، هتظهر هنا.", "An empty day only means nothing was recorded. When you record, it shows here."), action: now})}</section>`;
}
function ixFirstUse(area){
  const w = area === "worship";
  const act = w ? `<div class="row"><button type="button" class="btn primary" data-act="ins-record" data-d="prayer">${L("سجّل صلاة", "Record a prayer")}</button><button type="button" class="btn" data-act="ins-record" data-d="quran">${L("سجّل قراءة", "Record reading")}</button></div>`
    : `<div class="row"><button type="button" class="btn primary" data-act="ins-record" data-d="workout">${L("سجّل تمرين", "Record a workout")}</button><button type="button" class="btn" data-act="ins-mode" data-id="fitness" data-d="track">${L("سجّل يوم راحة", "Mark a rest day")}</button></div>`;
  return `<section class="card ix-first">${HayatiCharts.empty({art: IXART[area], title: w ? L("لسه مفيش تسجيلات عبادة هنا", "No worship records here yet") : L("لسه مفيش تمارين مسجّلة", "No workouts recorded yet"),
    body: w ? L("أول ما تسجّل صلاة أو قراءة قرآن أو أذكار، هتلاقي هنا صورة هادية لخطواتك. مفيش أرقام بتحكم عليك، بس اللي سجّلته.", "Once you record a prayer, some Quran reading or your adhkar, a calm picture of your steps appears here. No numbers that judge you, only what you recorded.")
      : L("سجّل أول تمرين أو يوم راحة، وهتبدأ تشوف أيامك وتطور أوزانك هنا.", "Record a first workout or rest day, and your days and the progress of your weights will start to show here."), action: act})}</section>`;
}

/* ---------- Worship ---------- */
const IX_PST = s => ({mosque: psL("mosque"), ontime: psL("ontime"), late: psL("late"), missed: L("سجّلتها: فاتتني", "Recorded: missed"), none: L("مش مسجّلة", "Not recorded"),
  future: L("لسه وقتها ما جاش", "Not due yet"), before: L("قبل ما تبدأ التسجيل", "Before you started recording")}[s] || "");
function ixWorship(){
  const st = ixState("worship"), today = todayKey(), times = prayerTimes(today), now = new Date();
  const m = HayatiInsights.worship(ixSnap(), {kind: st.kind, anchor: st.anchor, today, passedToday: PRAYERS.filter(x => times[x.k] <= now).map(x => x.k), quranGoal: S().quranGoal, ayahs: AYAHS});
  IX.details = {};
  if (!m.since) return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixFirstUse("worship")}</div></div>`;
  const ins = HayatiInsights.insights(m), q = m.quran;
  const metrics = [HayatiCharts.metric({value: nf(m.prayers.performed), label: L("الصلوات المسجّلة", "Prayers recorded"), icon: IXI.dome}),
    HayatiCharts.metric({value: nf(q.total), label: L("صفحات القرآن", "Quran pages"), icon: IXI.book}),
    HayatiCharts.metric({value: m.adhkar.anyDays, label: L("أيام الأذكار", "Days with adhkar"), icon: IXI.beads})].join("");
  if (m.empty) return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixEmptyPeriod("worship", m)}</div></div>`;
  const body = ixPrayers(m, ins) + ixQuran(m, ins) + ixAdhkar(m, ins) + ixWorshipMore(m);
  return `<div class="ix-page" data-area="worship">${ixHead("worship", m)}<div class="ix-body">${ixHero("worship", m, ins, metrics)}<div class="ix-lanes">${body}</div></div></div>`;
}
function ixPrayers(m, ins){
  const p = m.period, pr = m.prayers, C = HayatiCharts, id = "w-pr", today = todayKey();
  let chart = "", sel, rows = [];
  if (p.kind === "week"){
    const keys = []; pr.days.forEach(d => PRAYERS.forEach(x => keys.push(d.date + "|" + x.k)));
    const lastRec = [...pr.days].reverse().flatMap(d => [...PRAYERS].reverse().map((x, i) => ({k: d.date + "|" + x.k, s: d.cells[4 - i]}))).find(c => !["future", "before", "none"].includes(c.s));
    sel = ixSel("worship", id, keys, lastRec ? lastRec.k : keys[keys.length - 1]);
    chart = C.heat({id, label: L("الصلوات الخمس في الأسبوع", "The five prayers this week"), sel,
      cols: p.days.map(k => ({key: k, label: ixWd(k), sub: String(parseKey(k).d), now: k === today})),
      rows: PRAYERS.map((x, i) => ({key: x.k, label: pName(x), cells: pr.days.map(d => ({key: d.date + "|" + x.k, state: d.cells[i], aria: `${pName(x)}، ${ixLong(d.date)}: ${IX_PST(d.cells[i])}`}))}))});
    IX.details[id] = key => { const [k, x] = key.split("|"), d = pr.days.find(y => y.date === k), i = PRAYERS.findIndex(y => y.k === x);
      return `<span class="ix-dt">${esc(ixLong(k))}</span><span class="ix-dv"><i class="ix-sw is-${d.cells[i]}" aria-hidden="true"></i><b>${esc(pName(PRAYERS[i]))}</b> · ${esc(IX_PST(d.cells[i]))}</span>`; };
    rows = pr.days.map(d => [fmtDay(d.date, {weekday: "short", day: "numeric", month: "short"}), ...d.cells.map(IX_PST)]);
  } else if (p.kind === "month"){
    const first = dow(p.start), pad = (first + 1) % 7, keys = p.days;
    const lastRec = [...pr.days].reverse().find(d => d.cells.some(c => !["future", "before", "none"].includes(c)));
    sel = ixSel("worship", id, keys, p.days.includes(today) ? today : lastRec ? lastRec.date : keys[keys.length - 1]);
    const dayAria = d => { const n = d.cells.filter(c => HayatiInsights.PERFORMED.includes(c)).length, fut = d.cells.filter(c => c === "future").length;
      return `${ixLong(d.date)}: ${d.cells.every(c => c === "future") ? L("لسه ما جاش", "still to come") : d.cells.every(c => c === "before") ? IX_PST("before") : L(`${n} من الصلوات مسجّلة`, `${n} prayers recorded`) + (fut ? L(`، ${fut} لسه وقتها ما جاش`, `, ${fut} not due yet`) : "")}`; };
    chart = C.calendar({id, label: L("الصلوات في الشهر", "Prayers this month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]),
      cells: Array(pad).fill(null).concat(pr.days.map(d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.cells.every(c => c === "future") ? "future" : d.cells.every(c => c === "before") ? "before" : "past",
        aria: dayAria(d), marks: d.cells.map(c => "m-" + c)})))});
    IX.details[id] = k => { const d = pr.days.find(y => y.date === k);
      return `<span class="ix-dt">${esc(ixLong(k))}</span><ul class="ix-dl">${PRAYERS.map((x, i) => `<li><i class="ix-sw is-${d.cells[i]}" aria-hidden="true"></i><b>${esc(pName(x))}</b><span>${esc(IX_PST(d.cells[i]))}</span></li>`).join("")}</ul>`; };
    rows = pr.days.filter(d => d.date <= today).map(d => [fmtDay(d.date, {weekday: "short", day: "numeric"}), ...d.cells.map(IX_PST)]);
  } else {
    const keys = pr.months.map(x => x.key), cur = today.slice(0, 7);
    sel = ixSel("worship", id, keys, keys.includes(cur) ? cur : [...pr.months].reverse().find(x => x.performed) ? [...pr.months].reverse().find(x => x.performed).key : keys[11]);
    chart = C.bars({id, label: L("الصلوات المسجّلة في كل شهر", "Prayers recorded each month"), sel,
      items: pr.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.performed : null, state: x.state === "past" ? (x.performed ? "rec" : "none") : x.state, text: x.state === "past" && x.performed ? String(x.performed) : "",
        aria: `${ixMonLong(x.key)}: ${x.state === "future" ? L("لسه ما جاش", "still to come") : x.state === "before" ? IX_PST("before") : ixN(x.performed, "prayer") + L(" مسجّلة", " recorded")}`}))});
    IX.details[id] = key => { const x = pr.months.find(y => y.key === key);
      return `<span class="ix-dt">${esc(ixMonLong(key))}</span>${x.state !== "past" ? `<span class="ix-dv">${esc(x.state === "future" ? L("لسه ما جاش", "Still to come") : IX_PST("before"))}</span>`
        : `<ul class="ix-dl">${PRAYERS.map((y, i) => `<li><b>${esc(pName(y))}</b><span class="num">${esc(ixN(x.by[i], "day"))}</span></li>`).join("")}</ul>`}`; };
    rows = pr.months.filter(x => x.state === "past").map(x => [ixMonLong(x.key), ...x.by.map(String)]);
  }
  const counts = `<ul class="ix-pcount" aria-label="${L("كل صلاة: عدد مرات تسجيلها", "Each prayer: times recorded")}">${PRAYERS.map(x => `<li><span>${esc(pName(x))}</span><b class="num">${pr.by[x.k].performed}</b></li>`).join("")}</ul>`;
  const pre = p.kind === "month" ? "m-" : "is-", seen = new Set(pr.days.flatMap(d => d.cells));
  const legend = p.kind === "year" ? ixBarKey(pr.months.map(x => (x.state === "past" ? (x.performed ? "rec" : "none") : x.state)), L("صلوات مسجّلة", "Prayers recorded"))
    : ixLegend([["mosque", psL("mosque")], ["ontime", psL("ontime")], ["late", psL("late")], ["missed", L("مسجّلة: فاتتني", "Recorded: missed")], ["none", L("مش مسجّلة", "Not recorded")], ["future", L("لسه", "Still to come")], ["before", IX_PST("before")]]
      .filter(([k]) => k !== "before" || seen.has("before")).map(([k, l]) => [k === "before" && pre === "m-" ? "d-before" : pre + k, l]));
  const table = C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: L("الصلوات المسجّلة", "Recorded prayers"), head: [p.kind === "year" ? L("الشهر", "Month") : L("اليوم", "Day"), ...PRAYERS.map(pName)], rows});
  return `<section class="card ix-card ix-prayers">${ixCardHead(IXI.dome, L("الصلوات الخمس", "The five prayers"), L("اللي سجّلته، من غير نسب ولا تقييم", "What you recorded, without percentages or scores"))}
    ${chart}${C.detail(id, IX.details[id](sel))}${legend}${counts}
    ${HayatiCharts.insight({facts: [ixT(ins.sections.prayers)], compact: true})}
    <p class="ix-note">${L("الصلاة اللي مش مسجّلة معناها إنها ما اتسجلتش، مش إنها فاتت.", "A prayer that isn't recorded only means it wasn't recorded, not that it was missed.")}</p>${table}</section>`;
}
function ixQuran(m, ins){
  const p = m.period, q = m.quran, C = HayatiCharts, id = "w-qr", today = todayKey(), year = p.kind === "year";
  const src = year ? q.months.map(x => ({key: x.key, x: ixMon(x.key), pages: x.state === "rec" ? x.pages : null, state: x.state === "rec" ? (x.pages > 0 ? "rec" : "zero") : x.state}))
    : q.days.map(d => ({key: d.date, x: p.kind === "week" ? ixWd(d.date) : String(parseKey(d.date).d), pages: d.pages, state: d.state}));
  const keys = src.map(x => x.key), lastRec = [...src].reverse().find(x => x.pages !== null);
  const sel = ixSel("worship", id, keys, keys.includes(year ? today.slice(0, 7) : today) && src.find(x => x.key === (year ? today.slice(0, 7) : today)).pages !== null ? (year ? today.slice(0, 7) : today) : lastRec ? lastRec.key : keys[keys.length - 1]);
  const lbl = x => (year ? ixMonLong(x.key) : ixLong(x.key));
  const say = x => (x.state === "rec" ? ixN(x.pages, "page") : x.state === "zero" ? L("صفر صفحات (اتسجل صفر)", "0 pages (recorded as zero)") : x.state === "future" ? L("لسه ما جاش", "Still to come") : x.state === "before" ? IX_PST("before") : L("مفيش تسجيل قراءة", "No reading recorded"));
  const chart = C.bars({id, label: L("الصفحات المقروءة", "Pages read"), sel, every: p.kind === "month" ? 5 : 1, goal: !year && q.goal ? {value: q.goal, label: L(`وردك ${q.goal}`, `goal ${q.goal}`)} : null,
    items: src.map(x => ({key: x.key, x: x.x, value: x.pages, state: x.state, text: x.pages !== null ? nf(x.pages) : "", aria: `${lbl(x)}: ${say(x)}`}))});
  IX.details[id] = key => { const x = src.find(y => y.key === key); return `<span class="ix-dt">${esc(lbl(x))}</span><span class="ix-dv"><b>${esc(say(x))}</b>${!year && q.goal && x.pages >= q.goal ? ` · ${L("وصلت لوردك", "daily portion reached")}` : ""}</span>`; };
  const cmp = q.compare.valid && q.compare.dir === "up" ? `<span class="ix-chip up">${IXI.trend}<span>${esc(L(`+${nf(q.compare.diff)} عن ${q.window.partial ? "نفس الأيام من الفترة اللي فاتت" : "الفترة اللي قبلها"}`, `+${nf(q.compare.diff)} vs ${q.window.partial ? "the same days of the last period" : "the period before"}`))}</span></span>` : "";
  const noCmp = !q.compare.valid && q.recordedDays && p.status !== "future" ? `<p class="ix-note">${L("المقارنة بالفترة اللي قبلها بتظهر لما يبقى فيها تسجيلات قراءة كفاية.", "A comparison with the period before appears once it has enough reading records.")}</p>` : "";
  const facts = [[L("أيام قرأت فيها", "Days with reading"), q.activeDays], q.goal && !year ? [L(`أيام وصلت فيها لوردك (${q.goal})`, `Days you reached your portion (${q.goal})`), q.goalDays] : null,
    q.memorised ? [L("آيات حفظتها", "Ayahs memorised"), nf(q.memorised)] : null, q.revision ? [L("صفحات مراجعة", "Revision pages"), nf(q.revision)] : null].filter(Boolean);
  const goals = m.goals.filter(g => g.target > 0 && g.value !== null).map(g => C.progress({label: g.title || L("هدف السنة", "Year goal"), value: g.value, max: g.target, text: `${nf(g.value)} / ${nf(g.target)}`})).join("");
  const kh = C.progress({label: L("علامتك في المصحف", "Your place in the mushaf"), value: m.khatma.page - 1, max: 604, text: L(`صفحة ${m.khatma.page} من 604`, `page ${m.khatma.page} of 604`)});
  const rows = src.filter(x => x.state !== "future").map(x => [year ? ixMonLong(x.key) : fmtDay(x.key, {weekday: "short", day: "numeric", month: "short"}), say(x)]);
  return `<section class="card ix-card ix-quran">${ixCardHead(IXI.book, L("قراءة القرآن", "Quran reading"), "")}
    <div class="ix-big"><span class="ix-big-l">${L("الصفحات اللي قرأتها", "Pages read")} · ${esc(ixT(HayatiInsights.when(p)))}</span><b class="num">${nf(q.total)}</b>${cmp}</div>
    ${chart}${ixBarKey(src.map(x => x.state), L("صفحات مقروءة", "Pages read"))}${C.detail(id, IX.details[id](sel))}
    <dl class="ix-facts">${facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd class="num">${esc(b)}</dd></div>`).join("")}</dl>
    ${HayatiCharts.insight({facts: [ixT(ins.sections.quran)], encourage: ixT(ins.sections.quranEnc), compact: true})}${noCmp}
    <div class="ix-goals">${kh}${m.khatma.khatmas ? `<p class="ix-kh">${L(`ختمات مكتملة: ${m.khatma.khatmas}`, `Khatmas completed: ${m.khatma.khatmas}`)}</p>` : ""}${goals}</div>
    ${C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: L("الصفحات المقروءة", "Pages read"), head: [year ? L("الشهر", "Month") : L("اليوم", "Day"), L("الصفحات", "Pages")], rows})}</section>`;
}
function ixAdhkar(m, ins){
  const p = m.period, a = m.adhkar, C = HayatiCharts, id = "w-ad", today = todayKey();
  const sAm = L("أذكار الصباح", "Morning adhkar"), sPm = L("أذكار المساء", "Evening adhkar");
  const dsay = d => (d.state === "future" ? L("لسه ما جاش", "Still to come") : d.state === "before" ? IX_PST("before") : d.state === "none" ? L("مفيش تسجيل", "Nothing recorded")
    : [d.morning ? sAm : null, d.evening ? sPm : null, d.sleep ? L("أذكار النوم", "Sleep adhkar") : null].filter(Boolean).join(L(" و", " and ")));
  let chart, sel, rows;
  if (p.kind === "year"){
    const keys = a.months.map(x => x.key); sel = ixSel("worship", id, keys, keys.includes(today.slice(0, 7)) ? today.slice(0, 7) : keys[11]);
    chart = C.bars({id, label: L("أيام فيها أذكار في كل شهر", "Days with adhkar each month"), sel,
      items: a.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.any : null, state: x.state === "past" ? (x.any ? "rec" : "none") : x.state, text: x.state === "past" && x.any ? String(x.any) : "",
        aria: `${ixMonLong(x.key)}: ${x.state === "past" ? ixN(x.any, "day") : x.state === "future" ? L("لسه ما جاش", "still to come") : IX_PST("before")}`}))});
    IX.details[id] = key => { const x = a.months.find(y => y.key === key); return `<span class="ix-dt">${esc(ixMonLong(key))}</span>${x.state === "past" ? `<ul class="ix-dl"><li><b>${esc(sAm)}</b><span class="num">${esc(ixN(x.morning, "day"))}</span></li><li><b>${esc(sPm)}</b><span class="num">${esc(ixN(x.evening, "day"))}</span></li></ul>` : `<span class="ix-dv">${esc(x.state === "future" ? L("لسه ما جاش", "Still to come") : IX_PST("before"))}</span>`}`; };
    rows = a.months.filter(x => x.state === "past").map(x => [ixMonLong(x.key), String(x.morning), String(x.evening)]);
  } else {
    const keys = a.days.map(d => d.date), lastRec = [...a.days].reverse().find(d => d.state === "rec");
    sel = ixSel("worship", id, keys, keys.includes(today) ? today : lastRec ? lastRec.date : keys[keys.length - 1]);
    const cell = d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.state === "rec" ? "rec" : d.state, aria: `${ixLong(d.date)}: ${dsay(d)}`,
      marks: d.state === "future" || d.state === "before" ? [] : [d.morning ? "am-rec" : "am-none", d.evening ? "pm-rec" : "pm-none"]});
    if (p.kind === "week") chart = `<div class="ix-strip">${C.calendar({id, label: L("الأذكار في الأسبوع", "Adhkar this week"), sel, weekdays: a.days.map(d => ixWd(d.date)), cells: a.days.map(cell)})}</div>`;
    else { const pad = (dow(p.start) + 1) % 7;
      chart = C.calendar({id, label: L("الأذكار في الشهر", "Adhkar this month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]), cells: Array(pad).fill(null).concat(a.days.map(cell))}); }
    IX.details[id] = key => { const d = a.days.find(y => y.date === key); return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv">${esc(dsay(d))}</span>`; };
    rows = a.days.filter(d => d.date <= today).map(d => [fmtDay(d.date, {weekday: "short", day: "numeric", month: "short"}), d.morning ? "✓" : "—", d.evening ? "✓" : "—"]);
  }
  return `<section class="card ix-card ix-adhkar">${ixCardHead(IXI.beads, L("الأذكار", "Adhkar"), L("اللي علّمت عليه إنه اتقال", "What you marked as said"))}
    <div class="ix-duo"><div><span class="ix-sun" aria-hidden="true"></span><span class="ix-duo-l">${L("أيام أذكار الصباح", "Days with morning adhkar")}</span><b class="num">${a.morningDays}</b></div>
      <div><span class="ix-moon" aria-hidden="true"></span><span class="ix-duo-l">${L("أيام أذكار المساء", "Days with evening adhkar")}</span><b class="num">${a.eveningDays}</b></div></div>
    ${chart}${p.kind === "year" ? ixBarKey(a.months.map(x => (x.state === "past" ? (x.any ? "rec" : "none") : x.state)), L("أيام فيها أذكار", "Days with adhkar"))
      : ixLegend([["am-rec", sAm], ["pm-rec", sPm], ["am-none", L("مش مسجّلة", "Not recorded")]].concat(a.days.some(d => d.state === "before") ? [["d-before", IX_PST("before")]] : []))}${C.detail(id, IX.details[id](sel))}
    ${HayatiCharts.insight({facts: [ixT(ins.sections.adhkar)], compact: true})}
    <p class="ix-note">${L("اليوم الفاضي معناه إن مفيش تسجيل، مش إنك ما ذكرتش ربنا.", "An empty day only means nothing was recorded.")}</p>
    ${C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: L("الأذكار المسجّلة", "Recorded adhkar"), head: [p.kind === "year" ? L("الشهر", "Month") : L("اليوم", "Day"), sAm, sPm], rows})}</section>`;
}
function ixWorshipMore(m){
  const items = [[L("صلوات في المسجد", "Prayers in the mosque"), m.prayers.mosque], [L("السنن المسجّلة", "Sunnah prayers recorded"), m.extra.sunnah], [L("أيام الصيام", "Fasting days"), m.extra.fasts],
    [L("الآيات اللي حفظتها", "Ayahs memorised"), m.quran.memorised || 0], [L("صفحات المراجعة", "Revision pages"), m.quran.revision || 0]].filter(x => x[1] > 0);
  if (!items.length) return "";
  return `<section class="card ix-card ix-more">${ixCardHead(IXI.list, L("تفاصيل أكتر", "More detail"), L("عبادات تانية سجّلتها في الفترة دي", "Other worship you recorded in this period"))}
    <dl class="ix-facts is-wide">${items.map(([l, n]) => `<div><dt>${esc(l)}</dt><dd class="num">${nf(n)}</dd></div>`).join("")}</dl></section>`;
}

/* ---------- Fitness ---------- */
const ixType = k => (k ? wkLabel(k) : L("تمرين", "Workout"));
function ixFitness(){
  const st = ixState("fitness"), today = todayKey();
  const m = HayatiInsights.fitness(ixSnap(), {kind: st.kind, anchor: st.anchor, today, gymGoal: S().gymGoal, ex: st.ex, metric: st.metric});
  IX.details = {};
  if (!m.since) return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixFirstUse("fitness")}</div></div>`;
  const ins = HayatiInsights.insights(m, {typeLabel: k => ({ar: k ? (WORKOUTS[k] || k) : "تمرين", en: k || "Workout"})});
  const min = m.minutes, metrics = [HayatiCharts.metric({value: m.workouts, label: L("التمارين المسجّلة", "Workouts recorded"), icon: IXI.dumbbell}),
    HayatiCharts.metric({value: min.known ? nf(min.total) : "—", label: L("دقايق التمرين", "Minutes recorded"), icon: IXI.clock,
      sub: !m.workouts ? "" : min.known === min.of ? L("لكل التمارين", "for every workout") : min.known ? L(`مسجّلة في ${min.known} من ${min.of}`, `recorded for ${min.known} of ${min.of}`) : L("المدة مش مسجّلة", "duration not recorded")}),
    HayatiCharts.metric({value: m.rest, label: L("أيام الراحة", "Rest days recorded"), icon: IXI.leaf})].join("");
  const g = m.goal, side = g && g.done !== null ? HayatiCharts.ring({value: g.done, max: g.perWeek, text: `${g.done}/${g.perWeek}`, sub: L("هدف الأسبوع", "weekly goal"), label: L(`${g.done} من هدفك ${g.perWeek} تمارين في الأسبوع`, `${g.done} of your goal of ${g.perWeek} workouts a week`)})
    : g && g.weeksReached ? `<div class="ix-weeks"><span>${L("أسابيع وصلت فيها لهدفك", "Weeks at your weekly goal")}</span><b class="num">${g.weeksReached}</b></div>` : "";
  if (m.empty) return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixEmptyPeriod("fitness", m)}</div></div>`;
  const body = ixCalendarCard(m, ins) + ixProgression(m, ins) + ixDistribution(m, ins) + ixTimeline(m);
  return `<div class="ix-page" data-area="fitness">${ixHead("fitness", m)}<div class="ix-body">${ixHero("fitness", m, ins, metrics, side)}<div class="ix-lanes">${body}</div></div></div>`;
}
function ixDaySay(d){
  if (d.state === "workout"){ const ex = ((((state.days[d.date] || {}).workout || {}).ex) || []).map(e => exLabel(e.n)).filter(Boolean);
    return [ixType(d.name), d.minutes !== null ? ixN(d.minutes, "minute") : L("المدة مش مسجّلة", "duration not recorded"), ex.length ? ex.slice(0, 4).join(L("، ", ", ")) : null].filter(Boolean).join(" · ") + (d.alsoRest ? L(" · واتسجل كمان يوم راحة", " · also marked as a rest day") : ""); }
  return d.state === "rest" ? L("يوم راحة مسجّل", "Rest day recorded") : d.state === "future" ? L("لسه ما جاش", "Still to come") : d.state === "before" ? IX_PST("before") : L("مفيش تسجيل في اليوم ده", "Nothing recorded on this day");
}
function ixCalendarCard(m, ins){
  const p = m.period, C = HayatiCharts, id = "f-cal", today = todayKey();
  let chart, sel, rows;
  if (p.kind === "year"){
    const keys = m.months.map(x => x.key); sel = ixSel("fitness", id, keys, keys.includes(today.slice(0, 7)) ? today.slice(0, 7) : keys[11]);
    chart = C.bars({id, label: L("التمارين في كل شهر", "Workouts each month"), sel,
      items: m.months.map(x => ({key: x.key, x: ixMon(x.key), value: x.state === "past" ? x.workouts : null, state: x.state === "past" ? (x.workouts ? "rec" : "none") : x.state, text: x.state === "past" && x.workouts ? String(x.workouts) : "",
        aria: `${ixMonLong(x.key)}: ${x.state === "past" ? ixN(x.workouts, "workout") + "، " + ixN(x.rest, "rest") : x.state === "future" ? L("لسه ما جاش", "still to come") : IX_PST("before")}`}))});
    IX.details[id] = key => { const x = m.months.find(y => y.key === key); return `<span class="ix-dt">${esc(ixMonLong(key))}</span>${x.state === "past" ? `<ul class="ix-dl"><li><b>${L("تمارين", "Workouts")}</b><span class="num">${x.workouts}</span></li><li><b>${L("أيام راحة", "Rest days")}</b><span class="num">${x.rest}</span></li><li><b>${L("وقت مسجّل", "Time recorded")}</b><span class="num">${x.known ? esc(ixN(x.minutes, "minute")) : "—"}</span></li></ul>` : `<span class="ix-dv">${esc(x.state === "future" ? L("لسه ما جاش", "Still to come") : IX_PST("before"))}</span>`}`; };
    rows = m.months.filter(x => x.state === "past").map(x => [ixMonLong(x.key), String(x.workouts), String(x.rest)]);
  } else {
    const keys = m.days.map(d => d.date), lastRec = [...m.days].reverse().find(d => d.state === "workout" || d.state === "rest");
    sel = ixSel("fitness", id, keys, keys.includes(today) && m.days.find(d => d.date === today).state !== "none" ? today : lastRec ? lastRec.date : keys.includes(today) ? today : keys[keys.length - 1]);
    const cell = d => ({key: d.date, day: parseKey(d.date).d, now: d.date === today, state: d.state, aria: `${ixLong(d.date)}: ${ixDaySay(d)}`, marks: d.state === "workout" ? ["wk"] : d.state === "rest" ? ["rs"] : []});
    if (p.kind === "week") chart = `<div class="ix-strip is-fit">${C.calendar({id, label: L("أيام الأسبوع", "Days of the week"), sel, weekdays: m.days.map(d => ixWd(d.date)), cells: m.days.map(cell)})}</div>`;
    else chart = C.calendar({id, label: L("أيام الشهر", "Days of the month"), sel, weekdays: [6, 0, 1, 2, 3, 4, 5].map(i => (LANG === "en" ? EN_WD : AR_WD)[i]), cells: Array((dow(p.start) + 1) % 7).fill(null).concat(m.days.map(cell))});
    IX.details[id] = key => { const d = m.days.find(y => y.date === key); return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv">${esc(ixDaySay(d))}</span>`; };
    rows = m.days.filter(d => d.date <= today).map(d => [fmtDay(d.date, {weekday: "short", day: "numeric", month: "short"}), ixDaySay(d)]);
  }
  const legend = p.kind === "year" ? ixBarKey(m.months.map(x => (x.state === "past" ? (x.workouts ? "rec" : "none") : x.state)), L("تمارين مسجّلة", "Workouts recorded"))
    : ixLegend([["f-wk", L("تمرين", "Workout")], ["f-rs", L("راحة مسجّلة", "Rest recorded")], ["d-none", L("مفيش تسجيل", "Nothing recorded")], ["d-future", L("لسه", "Still to come")], ["d-before", IX_PST("before")]]
      .filter(([k]) => (k !== "d-before" || m.days.some(d => d.state === "before")) && (k !== "d-future" || m.days.some(d => d.state === "future"))));
  return `<section class="card ix-card ix-fcal">${ixCardHead(IXI.cal, L("التمرين والراحة", "Training and rest"), L("الراحة جزء طبيعي من أي جدول", "Rest is a normal part of any plan"))}
    ${chart}${C.detail(id, IX.details[id](sel))}${legend}
    ${HayatiCharts.insight({facts: [ixT(ins.sections.calendar)], encourage: ixT(ins.sections.restEnc), compact: true})}
    <p class="ix-note">${L("اليوم من غير تسجيل معناه إن مفيش تسجيل، مش إنك ما اتحركتش.", "A day without a record only means nothing was recorded, not that you didn't move.")}</p>
    ${C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: L("التمرين والراحة", "Training and rest"), head: p.kind === "year" ? [L("الشهر", "Month"), L("تمارين", "Workouts"), L("أيام راحة", "Rest days")] : [L("اليوم", "Day"), L("المسجّل", "Recorded")], rows})}</section>`;
}
const IX_METRIC = {top: ["أعلى وزن", "Top weight"], volume: ["الحجم", "Volume"], reps: ["العدات", "Reps"], sets: ["المجموعات", "Sets"]};
const ixMVal = (metric, v) => (metric === "top" || metric === "volume" ? ixKg(v) : metric === "reps" ? ixN(v, "rep") : ixN(v, "set"));
function ixProgression(m, ins){
  const p = m.period, pg = m.progression, C = HayatiCharts, id = "f-prog", st = ixState("fitness");
  const head = ixCardHead(IXI.trend, L("تطور تمارينك", "Exercise progress"), L("كل تمرين لوحده، وكل نقطة حصة مسجّلة", "Each exercise on its own; each point is a recorded session"));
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
    const val = x => (pg.metric === "sets" ? x.sets : x[pg.metric]);
    chart = C.line({id, label: L(`${exLabel(pg.name)}: ${IX_METRIC[pg.metric][0]}`, `${exLabel(pg.name)}: ${IX_METRIC[pg.metric][1]}`), sel,
      points: pts.map(x => ({key: x.date, t: Math.max(0, Math.min(1, HayatiInsights.diffDays(ax0, x.date) / len)), y: val(x), mark: pb && pg.metric !== "sets" && pb.date === x.date ? "pb" : "", aria: `${ixLong(x.date)}: ${ixMVal(pg.metric, val(x))}${pb && pb.date === x.date && pg.metric !== "sets" ? L("، أعلى رقم مسجّل", ", your highest recorded") : ""}`})),
      ticks: [{t: 0, text: fmtDay(ax0, {day: "numeric", month: "short"})}, {t: 1, text: fmtDay(ax1, {day: "numeric", month: "short"})}]});
    IX.details[id] = key => { const x = pts.find(y => y.date === key);
      return `<span class="ix-dt">${esc(ixLong(key))}</span><span class="ix-dv"><b>${esc(ixMVal(pg.metric, val(x)))}</b></span><span class="ix-dsets num" dir="ltr">${x.raw.map(s => esc(s.kg > 0 ? `${nf(s.kg)}×${s.reps || "—"}` : `${s.reps}`)).join(" · ")}</span>
        <span class="ix-dm">${esc([x.top !== null ? L(`أعلى وزن ${nf(x.top)} كجم`, `top ${nf(x.top)} kg`) : null, ixN(x.sets, "set"), x.reps ? ixN(x.reps, "rep") : null, x.volume !== null ? L(`الحجم ${nf(x.volume)} كجم`, `volume ${nf(x.volume)} kg`) : null].filter(Boolean).join(" · "))}</span>`; };
  }
  const pbs = [pg.pb.top ? [L("أعلى وزن", "Top weight"), ixKg(pg.pb.top.value), pg.pb.top.date] : null, pg.pb.volume ? [L("أكبر حجم في حصة", "Biggest session volume"), ixKg(pg.pb.volume.value), pg.pb.volume.date] : null,
    pg.pb.reps ? [L("أكتر عدات في مجموعة", "Most reps in a set"), pg.pb.reps.kg > 0 ? `${ixN(pg.pb.reps.value, "rep")} × ${ixKg(pg.pb.reps.kg)}` : ixN(pg.pb.reps.value, "rep"), pg.pb.reps.date] : null].filter(Boolean);
  const one = pts.length !== 1 ? "" : pg.all === 1 ? `<p class="ix-note">${L("دي أول حصة مسجّلة للتمرين ده. التطور بيبان من حصتين وأكتر.", "This is the first recorded session of this exercise. Progress shows from two sessions on.")}</p>`
    : `<p class="ix-note">${L("حصة واحدة في الفترة دي. التطور بيبان من حصتين وأكتر؛ جرّب شهر أو سنة.", "One session in this period. Progress shows from two sessions on; try a month or a year.")}</p>`;
  const unit = pg.metric === "volume" ? `<p class="ix-note">${L("الحجم = مجموع (الوزن × العدات) لكل المجموعات اللي فيها وزن وعدات.", "Volume = the sum of (weight × reps) over the sets that have both.")}</p>` : "";
  const rows = pg.points.map(x => [fmtDay(x.date, {weekday: "short", day: "numeric", month: "short"}), x.top !== null ? ixKg(x.top) : "—", String(x.sets), String(x.reps), x.volume !== null ? ixKg(x.volume) : "—"]);
  return `<section class="card ix-card ix-progc">${head}<div class="ix-tools">${pick}${mets}</div>${chart}${sel ? C.detail(id, IX.details[id](sel)) : ""}${one}${unit}
    ${HayatiCharts.insight({facts: [ixT(ins.sections.progression)], compact: true})}
    ${pbs.length ? `<div class="ix-pbs"><h3>${L("أفضل أرقامك المسجّلة", "Your best recorded numbers")}</h3><ul>${pbs.map(([l, v, d]) => `<li><span class="ix-pb-i" aria-hidden="true">${IXI.spark}</span><span>${esc(l)}</span><b class="num">${esc(v)}</b><small>${esc(fmtDay(d, {day: "numeric", month: "short", year: "numeric"}))}</small></li>`).join("")}</ul></div>` : ""}
    ${rows.length ? C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: exLabel(pg.name), head: [L("اليوم", "Day"), L("أعلى وزن", "Top weight"), L("مجموعات", "Sets"), L("عدات", "Reps"), L("الحجم", "Volume")], rows}) : ""}</section>`;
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
    ${HayatiCharts.insight({facts: [ixT(ins.sections.distribution)], compact: true})}
    ${C.table({summary: L("اعرضها كجدول", "Show as a table"), caption: L("أنواع التمارين", "Workout types"), head: [L("النوع", "Type"), L("تمارين", "Workouts"), L("وقت مسجّل", "Time recorded")], rows: m.types.map(t => [ixType(t.key), String(t.count), t.known ? ixN(t.minutes, "minute") : "—"])})}</section>`;
}
function ixTimeline(m){
  if (!m.timeline.length) return "";
  const items = m.timeline.slice(0, 6).map(d => ({date: fmtDay(d.date, {weekday: "short", day: "numeric", month: "short"}), title: ixType(d.name), icon: IXI.dumbbell,
    meta: [d.minutes !== null ? ixN(d.minutes, "minute") : L("المدة مش مسجّلة", "duration not recorded"), L(`تمارين: ${d.exercises}`, `${d.exercises} exercise${d.exercises === 1 ? "" : "s"}`)].join(" · ")}));
  return `<section class="card ix-card ix-tlc">${ixCardHead(IXI.list, L("آخر التمارين في الفترة", "Latest workouts in the period"), m.timeline.length > 6 ? L(`آخر 6 من ${m.timeline.length}`, `latest 6 of ${m.timeline.length}`) : "")}${HayatiCharts.timeline({items})}</section>`;
}

/* ---------- entry, actions, motion ---------- */
function insightsView(area){ try { return area === "worship" ? ixWorship() : ixFitness(); }
  catch (e){ return `<div class="daybar"><div><h1>${area === "worship" ? L("عباداتي", "My worship") : L("رياضتي", "My fitness")}</h1></div></div>${insSwitch(area)}<section class="card"><p style="margin:0">${L("حصلت مشكلة في عرض الإحصائيات. بياناتك محفوظة زي ما هي.", "Something went wrong drawing the insights. Your data is safe.")}</p></section>`; } }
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
/* touch and pen: a finger dragged along a bar chart moves the choice from bar to bar (a month's bars are thin to hit one by
   one on a phone). The chart keeps touch-action: pan-y, so a vertical drag still scrolls the page. */
let ixScrub = null;
document.addEventListener("pointerdown", e => { const g = e.target && e.target.closest ? e.target.closest(".ix-bars") : null; ixScrub = g && e.pointerType !== "mouse" ? g : null; });
document.addEventListener("pointermove", e => {
  if (!ixScrub || !ixScrub.isConnected) return; const r = ixScrub.getBoundingClientRect();
  const el = document.elementFromPoint(e.clientX, Math.min(r.bottom - 2, Math.max(r.top + 2, e.clientY))), b = el && el.closest ? el.closest(".ix-bar") : null;
  if (b && ixScrub.contains(b) && b.getAttribute("aria-pressed") !== "true") ACT["ins-sel"](b);
});
["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => { ixScrub = null; }));
/* after each render: bars, rings and progress bars grow from what was on screen before (from zero on arrival), and a line
   draws itself when its data changed. Nothing moves with prefers-reduced-motion, and choosing a point never re-renders. */
AFTER_RENDER.push(main => {
  const page = main.querySelector(".ix-page"); if (!page){ IX.shown = {}; IX.sig = {}; return; }
  const area = page.dataset.area, reduce = ixReduced(), next = {}, groups = new Map();
  if (IX.enter && !reduce) page.classList.add("ix-enter"); IX.enter = false;
  page.querySelectorAll(".ix-bar, .ix-pbar > i, .ix-arc").forEach(el => {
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
