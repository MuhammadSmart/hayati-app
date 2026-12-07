/* Hayati analytics (Phase 3B): the shared aggregation layer and the local insight engine behind the category dashboards.
   Pure and deterministic: no DOM, no storage writes, no network, no AI. It reads only the Phase 3A projections
   (HayatiData in js/projections.js), so every number comes from the records the app already keeps, and an edit or a
   deletion shows on the next call. Loaded on demand with the dashboards (js/insights.js) and loadable in node for tests.

   Five states are kept apart everywhere and never blended:
     recorded   a fact the person stored (a prayer status, pages read, a workout, a rest day)
     zero       a value stored as 0 on purpose ("0 pages") — shown as zero, never as missing
     none       a past day with no record — unknown, never a failure, never "didn't pray / didn't train"
     future     a day (or today's prayer time) that has not come yet
     before     a day before the first record of the area — no history yet, so no comparison
   Periods: week (Saturday to Friday, the app's week), calendar month, calendar year; all days are Cairo days.
   Comparisons use the same calendar window of the previous period (Sat–Mon against the previous Sat–Mon), and only
   when both windows have records of that measure; a decrease is never turned into a message. */
(function(root){
  const D = root.HayatiData || (typeof require === "function" ? require("./projections.js") : null);
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const KINDS = ["week", "month", "year"];
  const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const PERFORMED = ["mosque", "ontime", "late"];
  const WORSHIP_KINDS = ["prayer", "quran-read", "quran-revision", "quran-memorised", "adhkar", "sunnah", "fast"];
  const FIT_KINDS = ["workout", "rest-day"];

  /* ---------- calendar ---------- */
  const parse = k => k.split("-").map(Number);
  const iso = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  const lastDayOf = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const diffDays = (a, b) => { const [y1, m1, d1] = parse(a), [y2, m2, d2] = parse(b); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000); };
  const span = (from, to) => { const out = []; for (let k = from; k <= to && out.length < 400; k = D.addDays(k, 1)) out.push(k); return out; };
  function range(kind, anchor){ return kind === "year" ? D.yearRange(anchor) : kind === "month" ? D.monthRange(anchor) : D.weekRange(anchor); }
  /* the anchor of the period n steps away (n = -1 previous, 1 next) */
  function shift(kind, anchor, n){
    const [y, m] = parse(anchor);
    if (kind === "year") return `${String(y + n).padStart(4, "0")}-01-01`;
    if (kind === "month") return iso(y, m + n, 1);
    return D.addDays(D.weekStart(anchor), 7 * n);
  }
  /* A period: its days, its buckets (days for week and month, the 12 months for a year), its status and the last day that has
     already happened (null for a future period). */
  function period(kind, anchor, today){
    const k = KINDS.includes(kind) ? kind : "week", a = typeof anchor === "string" && DAY_RE.test(anchor) ? anchor : today;
    const r = range(k, a), days = r.days || span(r.start, r.end), status = D.rangeStatus(r, today);
    const buckets = k === "year"
      ? Array.from({length: 12}, (_, i) => { const y = +r.start.slice(0, 4), s = iso(y, i + 1, 1), e = iso(y, i + 1, lastDayOf(y, i + 1)); return {key: s.slice(0, 7), start: s, end: e, days: span(s, e)}; })
      : days.map(d => ({key: d, start: d, end: d, days: [d]}));
    return {kind: k, start: r.start, end: r.end, days, buckets, status, today, last: status === "future" ? null : (r.end < today ? r.end : today)};
  }
  /* Can the view move n periods? Never into the future, and never further back than the period of the first record. */
  function canStep(kind, anchor, n, today, since){
    const r = range(kind, shift(kind, anchor, n));
    if (n > 0) return r.start <= today;
    return !!since && r.end >= since;
  }
  /* The same calendar window one period earlier. A running period is compared up to today with the same days of the
     previous one (a week up to Monday with the previous Saturday to Monday; the 1st–7th of a month with the 1st–7th of the
     month before, shortened to its length; a year with the same date a year earlier). A finished period with the whole
     previous one. */
  function windows(p){
    if (p.status === "future") return null;
    const prevR = range(p.kind, shift(p.kind, p.start, -1)), curEnd = p.last;
    let prevEnd = prevR.end;
    if (p.status === "incomplete"){
      const [, m, d] = parse(curEnd), [py, pm] = parse(prevR.start);
      prevEnd = p.kind === "week" ? D.addDays(curEnd, -7) : p.kind === "month" ? iso(py, pm, Math.min(d, lastDayOf(py, pm))) : iso(py, m, Math.min(d, lastDayOf(py, m)));
    }
    return {partial: p.status === "incomplete", cur: {start: p.start, end: curEnd}, prev: {start: prevR.start, end: prevEnd}};
  }
  /* cur/prev: totals; ok: both windows have records of the measure and history covers the whole previous window */
  function compare(cur, prev, ok){
    if (!ok) return {valid: false};
    const diff = Math.round((cur - prev) * 100) / 100;
    return {valid: true, cur, prev, diff, dir: diff > 0 ? "up" : diff < 0 ? "down" : "same"};
  }
  const inWin = (e, w) => !!w && e.date >= w.start && e.date <= w.end;
  const firstDate = (all, kinds) => { const e = all.find(x => x.recorded && kinds.includes(x.kind)); return e ? e.date : null; };
  const recordDays = (all, kinds) => [...new Set(all.filter(x => x.recorded && kinds.includes(x.kind)).map(x => x.date))].sort();
  function dayState(k, p, since){ return k > p.today ? "future" : (!since || k < since) ? "before" : "none"; }
  /* back after a gap: the first record of the current period came at least 8 days after the one before it, within the last week */
  function returning(days, p){
    if (p.status !== "incomplete") return null;
    const first = days.find(k => k >= p.start && k <= p.today); if (!first) return null;
    const i = days.indexOf(first), prev = i > 0 ? days[i - 1] : null;
    if (!prev || diffDays(prev, first) < 8 || diffDays(first, p.today) > 6) return null;
    return {after: prev, on: first, gap: diffDays(prev, first) - 1};
  }

  /* ---------- worship ---------- */
  /* opt = {kind, anchor, today, passedToday: prayers whose time has started today (default all five), quranGoal, ayahs} */
  function worship(snap, opt){
    const o = isObj(opt) ? opt : {}, today = o.today, p = period(o.kind, o.anchor || today, today);
    const s = isObj(snap) ? snap : {}, set = isObj(s.settings) ? s.settings : {};
    const all = D.events(s, {to: today}).filter(e => e.area === "worship");
    const since = firstDate(all, WORSHIP_KINDS), days = recordDays(all, WORSHIP_KINDS);
    const inP = all.filter(e => e.date >= p.start && e.date <= p.end);
    const passed = new Set(Array.isArray(o.passedToday) ? o.passedToday : PRAYERS);
    /* prayers: one cell per day and prayer */
    const pm = {}; inP.forEach(e => { if (e.kind === "prayer") pm[e.date + "|" + e.meta.prayer] = e.value; });
    const cell = (k, x) => pm[k + "|" + x] || (k > today || (k === today && !passed.has(x)) ? "future" : dayState(k, p, since));
    const pdays = p.days.map(k => ({date: k, cells: PRAYERS.map(x => cell(k, x))}));
    const by = {}; PRAYERS.forEach((x, i) => { const c = pdays.map(d => d.cells[i]);
      by[x] = {performed: c.filter(v => PERFORMED.includes(v)).length, missed: c.filter(v => v === "missed").length, none: c.filter(v => v === "none").length}; });
    const cellsAll = pdays.flatMap(d => d.cells), count = f => cellsAll.filter(f).length;
    const prayers = {days: pdays, by, performed: count(v => PERFORMED.includes(v)), mosque: count(v => v === "mosque"), missed: count(v => v === "missed"), none: count(v => v === "none"),
      allFive: pdays.filter(d => d.cells.every(v => PERFORMED.includes(v))).length,
      months: p.kind === "year" ? p.buckets.map(b => { const ds = pdays.filter(d => d.date >= b.start && d.date <= b.end), c = ds.flatMap(d => d.cells);
        return {key: b.key, start: b.start, end: b.end, performed: c.filter(v => PERFORMED.includes(v)).length, missed: c.filter(v => v === "missed").length,
          by: PRAYERS.map((x, i) => ds.filter(d => PERFORMED.includes(d.cells[i])).length), state: b.start > today ? "future" : (!since || b.end < since) ? "before" : "past"}; }) : null};
    /* Quran pages read (days/<k>.quran.read): null = no Quran record that day, 0 = recorded as zero */
    const qd = {}; inP.forEach(e => { if (e.kind === "quran-read") qd[e.date] = e.value; });
    const qdays = p.days.map(k => ({date: k, pages: k in qd ? qd[k] : null, state: k in qd ? (qd[k] > 0 ? "rec" : "zero") : dayState(k, p, since)}));
    const goal = Number.isFinite(+o.quranGoal) && +o.quranGoal > 0 ? +o.quranGoal : (Number.isFinite(+set.quranGoal) && +set.quranGoal > 0 ? +set.quranGoal : null);
    const recQ = qdays.filter(d => d.pages !== null), best = recQ.reduce((b, d) => (d.pages > (b ? b.pages : 0) ? d : b), null);
    const w = windows(p), sum = (list, win) => list.filter(e => inWin(e, win)).reduce((a, e) => a + e.value, 0);
    const qAll = all.filter(e => e.kind === "quran-read"), qCur = qAll.filter(e => inWin(e, w && w.cur)), qPrev = qAll.filter(e => inWin(e, w && w.prev));
    const sumKind = kind => { const l = inP.filter(e => e.kind === kind); return l.length ? Math.round(l.reduce((a, e) => a + e.value, 0) * 100) / 100 : null; };
    const quran = {days: qdays, total: Math.round(recQ.reduce((a, d) => a + d.pages, 0) * 100) / 100, recordedDays: recQ.length, activeDays: recQ.filter(d => d.pages > 0).length,
      zeroDays: recQ.filter(d => d.pages === 0).length, goal, goalDays: goal ? recQ.filter(d => d.pages >= goal).length : 0, best: best && best.pages > 0 ? {date: best.date, pages: best.pages} : null,
      today: p.days.includes(today) && today in qd ? qd[today] : null, memorised: sumKind("quran-memorised"), revision: sumKind("quran-revision"),
      months: p.kind === "year" ? p.buckets.map(b => { const l = recQ.filter(d => d.date >= b.start && d.date <= b.end);
        return {key: b.key, start: b.start, end: b.end, pages: Math.round(l.reduce((a, d) => a + d.pages, 0) * 100) / 100, recordedDays: l.length, state: b.start > today ? "future" : l.length ? "rec" : (!since || b.end < since) ? "before" : "none"}; }) : null,
      compare: w ? compare(sum(qCur, w.cur), sum(qPrev, w.prev), qCur.length > 0 && qPrev.length > 0 && !!since && since <= w.prev.start) : {valid: false},
      window: w};
    /* adhkar sets ticked on the day (days/<k>.adhkar) */
    const am = {}; inP.forEach(e => { if (e.kind === "adhkar"){ (am[e.date] = am[e.date] || {})[e.meta.set] = true; } });
    const adays = p.days.map(k => { const a = am[k] || null; return {date: k, morning: !!(a && a.morning), evening: !!(a && a.evening), sleep: !!(a && a.sleep), state: a ? "rec" : dayState(k, p, since)}; });
    const adhkar = {days: adays, morningDays: adays.filter(d => d.morning).length, eveningDays: adays.filter(d => d.evening).length, sleepDays: adays.filter(d => d.sleep).length,
      bothDays: adays.filter(d => d.morning && d.evening).length, anyDays: adays.filter(d => d.state === "rec").length,
      months: p.kind === "year" ? p.buckets.map(b => { const l = adays.filter(d => d.date >= b.start && d.date <= b.end);
        return {key: b.key, start: b.start, end: b.end, morning: l.filter(d => d.morning).length, evening: l.filter(d => d.evening).length, any: l.filter(d => d.state === "rec").length, state: b.start > today ? "future" : (!since || b.end < since) ? "before" : "past"}; }) : null};
    const extra = {sunnah: inP.filter(e => e.kind === "sunnah").length, fasts: inP.filter(e => e.kind === "fast").length};
    const year = +(p.kind === "year" ? p.start : (p.last || p.start)).slice(0, 4);
    const goals = D.goalProgress(s, year, {ayahs: o.ayahs}).filter(g => ["pages", "khatma", "hifz"].includes(g.metric));
    const recDays = new Set(inP.filter(e => e.recorded).map(e => e.date));
    return {area: "worship", period: p, since, historyDays: days.length, recordedDays: recDays.size, empty: recDays.size === 0, prayers, quran, adhkar, extra, goals,
      khatma: {page: Number.isFinite(+set.readingPage) && +set.readingPage >= 1 ? Math.min(604, Math.round(+set.readingPage)) : 1, khatmas: Number.isFinite(+set.khatmas) && +set.khatmas > 0 ? Math.round(+set.khatmas) : 0},
      returning: returning(days, p), first: !!since && since >= p.start && since <= p.end && days.length <= 2};
  }

  /* ---------- fitness ---------- */
  const METRICS = ["top", "volume", "reps", "sets"];
  function sessionStats(x){
    const kgs = x.sets.map(s => s.kg).filter(v => v > 0), reps = x.sets.reduce((a, s) => a + s.reps, 0);
    const vol = x.sets.reduce((a, s) => a + (s.kg > 0 && s.reps > 0 ? s.kg * s.reps : 0), 0);
    return {date: x.date, sets: x.sets.length, reps, top: kgs.length ? Math.max(...kgs) : null, volume: vol > 0 ? Math.round(vol * 100) / 100 : null,
      bestSet: x.sets.reduce((b, s) => (s.reps > (b ? b.reps : 0) ? s : b), null), raw: x.sets};
  }
  /* opt = {kind, anchor, today, gymGoal, ex: exercise name, metric: top|volume|reps|sets} */
  function fitness(snap, opt){
    const o = isObj(opt) ? opt : {}, today = o.today, p = period(o.kind, o.anchor || today, today);
    const s = isObj(snap) ? snap : {}, set = isObj(s.settings) ? s.settings : {};
    const all = D.events(s, {to: today}).filter(e => e.area === "fitness");
    const since = firstDate(all, FIT_KINDS), hist = recordDays(all, FIT_KINDS);
    const inP = all.filter(e => e.date >= p.start && e.date <= p.end);
    const wk = {}, rest = {}; inP.forEach(e => { if (e.kind === "workout") wk[e.date] = e; else if (e.kind === "rest-day") rest[e.date] = true; });
    const fdays = p.days.map(k => { const w = wk[k];
      return {date: k, state: w ? "workout" : rest[k] ? "rest" : dayState(k, p, since), minutes: w ? w.value : null, name: w ? w.meta.name : "", exercises: w ? w.meta.exercises : 0, alsoRest: !!(w && rest[k])}; });
    const wl = fdays.filter(d => d.state === "workout"), known = wl.filter(d => d.minutes !== null);
    const goal = Number.isFinite(+o.gymGoal) && +o.gymGoal > 0 ? Math.round(+o.gymGoal) : (Number.isFinite(+set.gymGoal) && +set.gymGoal > 0 ? Math.round(+set.gymGoal) : null);
    /* whole Saturday–Friday weeks inside the period that reached the person's weekly goal (a running week counts once it has) */
    let weeksReached = 0, weeksWhole = 0;
    if (goal && since && p.kind !== "week"){ for (let ws = D.weekStart(p.start) < p.start ? D.addDays(D.weekStart(p.start), 7) : p.start; D.addDays(ws, 6) <= p.end && ws <= today; ws = D.addDays(ws, 7)){
      if (ws < D.weekStart(since)) continue;
      const n = span(ws, D.addDays(ws, 6)).filter(k => wk[k]).length; if (D.addDays(ws, 6) <= today || n >= goal){ weeksWhole++; if (n >= goal) weeksReached++; } } }
    const types = {}; wl.forEach(d => { const t = types[d.name] || (types[d.name] = {key: d.name, count: 0, minutes: 0, known: 0}); t.count++; if (d.minutes !== null){ t.minutes += d.minutes; t.known++; } });
    const w = windows(p), wAll = all.filter(e => e.kind === "workout"), wCur = wAll.filter(e => inWin(e, w && w.cur)), wPrev = wAll.filter(e => inWin(e, w && w.prev));
    /* exercises, like for like: one series per stored name */
    const sess = D.exerciseSessions(s, {to: today}), byEx = new Map();
    sess.forEach(x => { if (!byEx.has(x.name)) byEx.set(x.name, []); byEx.get(x.name).push(sessionStats(x)); });
    const exList = [...byEx.keys()].map(name => { const l = byEx.get(name); return {name, sessions: l.length, inPeriod: l.filter(x => x.date >= p.start && x.date <= p.end).length, last: l[l.length - 1].date}; })
      .sort((a, b) => (b.inPeriod - a.inPeriod) || (b.last < a.last ? -1 : b.last > a.last ? 1 : 0) || (b.sessions - a.sessions) || a.name.localeCompare(b.name));
    const exName = typeof o.ex === "string" && byEx.has(o.ex) ? o.ex : (exList[0] ? exList[0].name : null);
    let progression = null;
    if (exName){
      const l = byEx.get(exName), avail = METRICS.filter(m => m === "sets" || l.some(x => x[m] !== null && x[m] > 0));
      const metric = avail.includes(o.metric) ? o.metric : avail[0];
      const upTo = l.filter(x => x.date <= (p.last || p.end)), pts = l.filter(x => x.date >= p.start && x.date <= p.end);
      const pbOf = f => upTo.reduce((b, x) => (f(x) !== null && f(x) > (b ? b.value : 0) ? {value: f(x), date: x.date} : b), null);
      const last = pts[pts.length - 1], before = last ? l.filter(x => x.date < last.date).pop() : null;
      progression = {name: exName, metric, metrics: avail, points: pts, all: l.length,
        pb: {top: pbOf(x => x.top), volume: pbOf(x => x.volume), reps: upTo.reduce((b, x) => (x.bestSet && (x.bestSet.reps > (b ? b.value : 0) || (b && x.bestSet.reps === b.value && x.bestSet.kg > b.kg)) ? {value: x.bestSet.reps, kg: x.bestSet.kg, date: x.date} : b), null)},
        delta: last && before && last.top !== null && before.top !== null ? {from: before.top, to: last.top, diff: Math.round((last.top - before.top) * 100) / 100, fromDate: before.date, toDate: last.date} : null};
    }
    /* the largest gain in top weight between an exercise's latest session in the period and its session before (any exercise) */
    let gain = null;
    byEx.forEach((l, name) => { const pts = l.filter(x => x.date >= p.start && x.date <= p.end), last = pts[pts.length - 1]; if (!last || last.top === null) return;
      const before = l.filter(x => x.date < last.date && x.top !== null).pop(); if (!before) return;
      const diff = Math.round((last.top - before.top) * 100) / 100; if (diff > 0 && (!gain || diff > gain.diff)) gain = {name, diff, from: before.top, to: last.top, fromDate: before.date, toDate: last.date}; });
    const recDays = new Set(inP.map(e => e.date));
    return {area: "fitness", period: p, since, historyDays: hist.length, recordedDays: recDays.size, empty: recDays.size === 0, days: fdays,
      workouts: wl.length, rest: fdays.filter(d => d.state === "rest").length, minutes: {total: known.reduce((a, d) => a + d.minutes, 0), known: known.length, of: wl.length},
      goal: goal ? {perWeek: goal, done: p.kind === "week" ? wl.length : null, weeksReached, weeksWhole} : null,
      types: Object.values(types).sort((a, b) => b.count - a.count || b.minutes - a.minutes || a.key.localeCompare(b.key)),
      months: p.kind === "year" ? p.buckets.map(b => { const l = fdays.filter(d => d.date >= b.start && d.date <= b.end), kw = l.filter(d => d.state === "workout");
        return {key: b.key, start: b.start, end: b.end, workouts: kw.length, rest: l.filter(d => d.state === "rest").length, minutes: kw.reduce((a, d) => a + (d.minutes || 0), 0), known: kw.filter(d => d.minutes !== null).length,
          state: b.start > today ? "future" : (!since || b.end < since) ? "before" : "past"}; }) : null,
      compare: w ? compare(wCur.length, wPrev.length, wCur.length > 0 && wPrev.length > 0 && !!since && since <= w.prev.start) : {valid: false}, window: w,
      exercises: exList, progression, gain, timeline: wl.slice().reverse(),
      returning: returning(hist, p), first: !!since && since >= p.start && since <= p.end && hist.length <= 2};
  }

  /* ---------- wording ---------- */
  /* Arabic counts: 1 and 2 have their own words, 3–10 the plural, 11 and up the singular (Egyptian usage, Latin digits) */
  const W = {
    page: [["صفحة واحدة", "صفحتين", "صفحات", "صفحة"], ["page", "pages"]], day: [["يوم واحد", "يومين", "أيام", "يوم"], ["day", "days"]],
    prayer: [["صلاة واحدة", "صلاتين", "صلوات", "صلاة"], ["prayer", "prayers"]], workout: [["تمرين واحد", "تمرينين", "تمارين", "تمرين"], ["workout", "workouts"]],
    minute: [["دقيقة واحدة", "دقيقتين", "دقايق", "دقيقة"], ["minute", "minutes"]], ayah: [["آية واحدة", "آيتين", "آيات", "آية"], ["ayah", "ayahs"]],
    rest: [["يوم راحة واحد", "يومين راحة", "أيام راحة", "يوم راحة"], ["rest day", "rest days"]], week: [["أسبوع واحد", "أسبوعين", "أسابيع", "أسبوع"], ["week", "weeks"]],
    kg: [["كجم", "كجم", "كجم", "كجم"], ["kg", "kg"]], rep: [["عدة واحدة", "عدتين", "عدات", "عدة"], ["rep", "reps"]],
    session: [["حصة واحدة", "حصتين", "حصص", "حصة"], ["session", "sessions"]], set: [["مجموعة واحدة", "مجموعتين", "مجموعات", "مجموعة"], ["set", "sets"]]};
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString("en-US", {maximumFractionDigits: 2});
  function arN(n, w){ const f = W[w][0]; if (w === "kg") return `${fmt(n)} كجم`; if (n === 1) return f[0]; if (n === 2) return f[1]; return `${fmt(n)} ${n >= 3 && n <= 10 ? f[2] : f[3]}`; }
  function enN(n, w){ const f = W[w][1]; return `${fmt(n)} ${n === 1 ? f[0] : f[1]}`; }
  const both = (n, w) => ({ar: arN(n, w), en: enN(n, w)});
  const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], EN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const dowOf = k => { const [y, m, d] = parse(k); return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); };
  function dayName(k){ const [, m, d] = parse(k); return {ar: `${AR_DAYS[dowOf(k)]} ${d} ${AR_MONTHS[m - 1]}`, en: `${EN_DAYS[dowOf(k)]} ${d} ${EN_MONTHS[m - 1].slice(0, 3)}`}; }
  /* "this week", "last week", "in November", "in the week of 15 Nov" */
  function when(p){
    const cur = p.status === "incomplete", prevA = shift(p.kind, p.today, -1), isPrev = range(p.kind, prevA).start === p.start;
    const [y, m, d] = parse(p.start);
    if (p.kind === "week") return cur ? {ar: "الأسبوع ده", en: "this week"} : isPrev ? {ar: "الأسبوع اللي فات", en: "last week"} : {ar: `في أسبوع ${d} ${AR_MONTHS[m - 1]}`, en: `in the week of ${d} ${EN_MONTHS[m - 1].slice(0, 3)}`};
    if (p.kind === "month") return cur ? {ar: "الشهر ده", en: "this month"} : {ar: `في ${AR_MONTHS[m - 1]}${String(y) === p.today.slice(0, 4) ? "" : " " + y}`, en: `in ${EN_MONTHS[m - 1]}${String(y) === p.today.slice(0, 4) ? "" : " " + y}`};
    return cur ? {ar: "السنة دي", en: "this year"} : {ar: `في ${y}`, en: `in ${y}`};
  }
  function prevPhrase(p, partial){
    const k = p.kind;
    if (partial) return k === "week" ? {ar: "نفس الأيام من الأسبوع اللي فات", en: "the same days last week"} : k === "month" ? {ar: "نفس الأيام من الشهر اللي فات", en: "the same days last month"} : {ar: "نفس الفترة من السنة اللي فاتت", en: "the same part of last year"};
    return k === "week" ? {ar: "الأسبوع اللي قبله", en: "the week before"} : k === "month" ? {ar: "الشهر اللي قبله", en: "the month before"} : {ar: "السنة اللي قبلها", en: "the year before"};
  }
  /* stable choice: the same data context always gives the same wording; another week or another number may give another */
  function hash(str){ let h = 2166136261; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const pick = (list, seed) => list[hash(seed) % list.length];
  const PRAYER_NAMES = {fajr: ["الفجر", "Fajr"], dhuhr: ["الظهر", "Dhuhr"], asr: ["العصر", "Asr"], maghrib: ["المغرب", "Maghrib"], isha: ["العشاء", "Isha"]};

  /* Message libraries. Facts restate a number from the records; encouragement is general, never a claim about the person's
     feelings, intentions, faith or health, never a comparison with others, never guilt. Each has several wordings. */
  const LIB = {
    quranTotal: [f => ({ar: `قرأت ${f.pages.ar} ${f.when.ar}.`, en: `You read ${f.pages.en} ${f.when.en}.`}),
      f => ({ar: `${f.when.ar}: ${f.pages.ar} من القرآن.`, en: `${cap(f.when.en)}: ${f.pages.en} of Quran.`}),
      f => ({ar: `مجموع الصفحات اللي قرأتها ${f.when.ar}: ${f.num}.`, en: `Pages you read ${f.when.en}: ${f.num}.`})],
    quranSmall: [f => ({ar: `قرأت ${f.pages.ar} النهارده.`, en: `You read ${f.pages.en} today.`}),
      f => ({ar: `النهارده: ${f.pages.ar} من القرآن.`, en: `Today: ${f.pages.en} of Quran.`})],
    quranUp: [f => ({ar: `قرأت ${f.diff.ar} أكتر من ${f.prev.ar}.`, en: `You read ${f.diff.en} more than ${f.prev.en}.`}),
      f => ({ar: `${f.diff.ar} زيادة عن ${f.prev.ar}.`, en: `${cap(f.diff.en)} more than ${f.prev.en}.`})],
    quranGoal: [f => ({ar: `وصلت لوردك (${f.goal.ar}) في ${f.days.ar}.`, en: `You reached your daily portion (${f.goal.en}) on ${f.days.en}.`}),
      f => ({ar: `وردك اليومي ${f.goal.ar}، وكمّلته في ${f.days.ar}.`, en: `Your daily portion is ${f.goal.en}; you completed it on ${f.days.en}.`})],
    quranBest: [f => ({ar: `أكتر يوم قرأت فيه: ${f.day.ar}، ${f.pages.ar}.`, en: `Your fullest reading day: ${f.day.en}, ${f.pages.en}.`})],
    prayers: [f => ({ar: `سجّلت ${f.n.ar} ${f.when.ar}.`, en: `You recorded ${f.n.en} ${f.when.en}.`}),
      f => ({ar: `عدد الصلوات اللي سجّلتها ${f.when.ar}: ${f.num}.`, en: `Prayers you recorded ${f.when.en}: ${f.num}.`})],
    allFive: [f => ({ar: `سجّلت الصلوات الخمس كلها في ${f.days.ar}.`, en: `You recorded all five prayers on ${f.days.en}.`}),
      f => ({ar: `الصلوات الخمس مسجّلة كاملة في ${f.days.ar}.`, en: `All five prayers are recorded on ${f.days.en}.`})],
    onePrayer: [f => ({ar: `سجّلت صلاة ${f.prayer.ar} في ${f.days.ar}.`, en: `You recorded ${f.prayer.en} on ${f.days.en}.`})],
    adhkarBoth: [f => ({ar: `سجّلت أذكار الصباح والمساء مع بعض في ${f.days.ar}.`, en: `You recorded both morning and evening adhkar on ${f.days.en}.`}),
      f => ({ar: `أذكار الصباح والمساء مسجّلين مع بعض في ${f.days.ar}.`, en: `Morning and evening adhkar are both recorded on ${f.days.en}.`})],
    adhkarOne: [f => ({ar: `سجّلت ${f.set.ar} في ${f.days.ar}.`, en: `You recorded the ${f.set.en} on ${f.days.en}.`})],
    adhkarHero: [f => ({ar: `أذكارك مسجّلة في ${f.days.ar} ${f.when.ar}.`, en: `Adhkar recorded on ${f.days.en} ${f.when.en}.`})],
    workouts: [f => ({ar: `سجّلت تمارينك في ${f.days.ar} ${f.when.ar}.`, en: `You recorded workouts on ${f.days.en} ${f.when.en}.`}),
      f => ({ar: `عدد التمارين اللي سجّلتها ${f.when.ar}: ${f.num}.`, en: `Workouts you recorded ${f.when.en}: ${f.num}.`})],
    workoutsUp: [f => ({ar: `سجّلت ${f.diff.ar} أكتر من ${f.prev.ar}.`, en: `You recorded ${f.diff.en} more than ${f.prev.en}.`})],
    gain: [f => ({ar: `زاد الوزن المسجّل في تمرين ${f.ex} بمقدار ${f.diff.ar} مقارنة بآخر تسجيل.`, en: `The weight you recorded for ${f.ex} went up by ${f.diff.en} since the previous session.`}),
      f => ({ar: `${f.ex}: ${f.to.ar} بعد ${f.from.ar} في التسجيل اللي قبله.`, en: `${f.ex}: ${f.to.en}, up from ${f.from.en} in the session before.`})],
    goalMet: [f => ({ar: `وصلت لهدفك الأسبوعي: ${f.n.ar}.`, en: `You reached your weekly goal: ${f.n.en}.`})],
    weeksMet: [f => ({ar: `وصلت لهدفك الأسبوعي في ${f.n.ar}.`, en: `You reached your weekly goal in ${f.n.en}.`})],
    rest: [f => ({ar: f.n === 1 ? "سجّلت يوم راحة ضمن جدول تمارينك." : `سجّلت ${f.days.ar} ضمن جدول تمارينك.`, en: f.n === 1 ? "You recorded a rest day as part of your training." : `You recorded ${f.days.en} as part of your training.`})],
    minutes: [f => ({ar: `المدة المسجّلة: ${f.min.ar} في ${f.of.ar}.`, en: `Time recorded: ${f.min.en} across ${f.of.en}.`})],
    pbTop: [f => ({ar: `أعلى وزن سجّلته في ${f.ex}: ${f.v.ar} (${f.day.ar}).`, en: `Your highest recorded weight for ${f.ex}: ${f.v.en} (${f.day.en}).`})],
    typeTop: [f => ({ar: `أكتر نوع سجّلته ${f.when.ar}: ${f.type.ar} (${f.n.ar} من ${f.of.ar}).`, en: `Your most recorded type ${f.when.en}: ${f.type.en} (${f.n.en} of ${f.of.en}).`})],
    encWorship: [{ar: "خطوات صغيرة، وأثر يتراكم.", en: "Small steps, and their effect adds up."}, {ar: "لكل خطوة قيمة.", en: "Every step has its worth."},
      {ar: "اللي بيتكرر بهدوء بيكبر مع الوقت.", en: "What is repeated calmly grows with time."}, {ar: "قليل دائم، وخطوة بعد خطوة.", en: "A little, kept up, step after step."},
      {ar: "كل تسجيل هنا بيحكي جزء من يومك.", en: "Each record here tells a part of your day."}],
    encQuran: [{ar: "صفحات قليلة كل يوم تصنع أثر مع الوقت.", en: "A few pages a day make a difference over time."}, {ar: "كل صفحة بتقربك من ختمتك.", en: "Every page brings your khatma closer."},
      {ar: "القليل اللي بيتكرر بيعمل فرق.", en: "A little, repeated, makes a difference."}],
    encFitness: [{ar: "كل تمرين بيبني على اللي قبله.", en: "Every workout builds on the one before."}, {ar: "الاستمرار بهدوء أهم من السرعة.", en: "Keeping at it calmly matters more than speed."},
      {ar: "كل تمرين بتسجله جزء من المشوار.", en: "Every workout you record is part of the way."}, {ar: "تمرين بعد تمرين، والصورة بتوضح.", en: "Workout after workout, the picture gets clearer."}],
    encRest: [{ar: "الراحة جزء من التمرين، مش وقفة عنه.", en: "Rest is part of training, not a break from it."}, {ar: "أيام الراحة جزء طبيعي من أي جدول تمارين.", en: "Rest days are a normal part of any training plan."}],
    first: [{ar: "أول خطوة في رحلتك، ومنها يبدأ كل شيء.", en: "Your first step, and everything starts from here."}, {ar: "بداية حلوة. من هنا تبدأ الصورة.", en: "A good start. The picture begins here."}],
    back: [{ar: "جميل إنك رجعت للتسجيل من جديد.", en: "Good to see you recording again."}, {ar: "أهلًا بيك تاني. نكمّل من هنا.", en: "Welcome back. We carry on from here."}],
    limited: [{ar: "مع تسجيلاتك الجاية، هتبدأ تشوف صورة أوضح عن تقدمك.", en: "As you keep recording, a clearer picture of your progress will appear."},
      {ar: "كل تسجيل جديد بيكمّل الصورة شوية.", en: "Every new record fills in the picture a little more."}],
    emptyPeriod: [{ar: "مفيش تسجيلات في الفترة دي. الأيام الفاضية معناها إن مفيش تسجيل، مش أكتر.", en: "Nothing recorded in this period. An empty day only means nothing was recorded."}]
  };
  const msg = (id, type, t) => ({id, type, ar: t.ar, en: t.en});
  function cap(t){ return t.charAt(0).toUpperCase() + t.slice(1); }
  const SETS = {morning: ["أذكار الصباح", "morning adhkar"], evening: ["أذكار المساء", "evening adhkar"]};

  /* Insights for a model from worship() or fitness(): {hero: [facts…], encourage: message|null, sections: {name: message|null}}.
     Every fact is computed here from the model, so it can be checked against the records (tests do). */
  function insights(m, opt){
    if (!m || !m.period) return {hero: [], encourage: null, sections: {}};
    const typeLabel = isObj(opt) && typeof opt.typeLabel === "function" ? opt.typeLabel : k => ({ar: k || "تمرين", en: k || "Workout"});
    const p = m.period, wh = when(p), seed = id => `${m.area}|${p.kind}|${p.start}|${id}`, hero = [], sections = {};
    const enc = (lib, id) => msg(id, "encourage", pick(LIB[lib], seed(id)));
    const fact = (lib, id, f, key) => msg(id, "fact", pick(LIB[lib], seed(id + "|" + key))(f));
    let encourage = null;
    if (m.area === "worship"){
      const q = m.quran, pr = m.prayers, ad = m.adhkar;
      if (p.kind === "week" && q.today !== null && q.today > 0 && q.today <= 2 && p.status === "incomplete") hero.push(fact("quranSmall", "quran-small", {pages: both(q.today, "page")}, q.today));
      if (q.compare.valid && q.compare.dir === "up") hero.push(fact("quranUp", "quran-up", {diff: both(q.compare.diff, "page"), prev: prevPhrase(p, m.quran.window.partial)}, q.compare.diff));
      if (q.total > 0 && hero.length < 2 && !hero.some(h => h.id === "quran-small")) hero.push(fact("quranTotal", "quran-total", {pages: both(q.total, "page"), num: fmt(q.total), when: wh}, q.total));
      if (pr.performed > 0 && hero.length < 2) hero.push(fact("prayers", "prayers", {n: both(pr.performed, "prayer"), num: fmt(pr.performed), when: wh}, pr.performed));
      if (ad.anyDays > 0 && hero.length < 2) hero.push(fact("adhkarHero", "adhkar", {days: both(ad.anyDays, "day"), when: wh}, ad.anyDays));
      sections.prayers = pr.allFive > 0 ? fact("allFive", "prayers-five", {days: both(pr.allFive, "day")}, pr.allFive)
        : (() => { const best = PRAYERS.reduce((b, x) => (pr.by[x].performed > (b ? pr.by[b].performed : 0) ? x : b), null);
          return best ? fact("onePrayer", "prayers-one", {prayer: {ar: PRAYER_NAMES[best][0], en: PRAYER_NAMES[best][1]}, days: both(pr.by[best].performed, "day")}, best + pr.by[best].performed) : null; })();
      sections.quran = q.goal && q.goalDays > 0 ? fact("quranGoal", "quran-goal", {goal: both(q.goal, "page"), days: both(q.goalDays, "day")}, q.goalDays)
        : q.best ? fact("quranBest", "quran-best", {day: dayName(q.best.date), pages: both(q.best.pages, "page")}, q.best.date) : null;
      sections.quranEnc = q.total > 0 ? enc("encQuran", "quran-enc") : null;
      sections.adhkar = ad.bothDays > 0 ? fact("adhkarBoth", "adhkar-both", {days: both(ad.bothDays, "day")}, ad.bothDays)
        : ad.morningDays || ad.eveningDays ? (() => { const k = ad.morningDays >= ad.eveningDays ? "morning" : "evening", n = k === "morning" ? ad.morningDays : ad.eveningDays;
          return fact("adhkarOne", "adhkar-one", {set: {ar: SETS[k][0], en: SETS[k][1]}, days: both(n, "day")}, k + n); })() : null;
      encourage = m.first ? enc("first", "first") : m.returning ? enc("back", "back") : m.empty ? enc("emptyPeriod", "empty") : m.historyDays < 3 ? enc("limited", "limited") : enc("encWorship", "enc");
    } else {
      const pg = m.progression;
      if (m.gain) hero.push(fact("gain", "gain", {ex: m.gain.name, diff: both(m.gain.diff, "kg"), from: both(m.gain.from, "kg"), to: both(m.gain.to, "kg")}, m.gain.name + m.gain.diff));
      if (m.compare.valid && m.compare.dir === "up" && hero.length < 2) hero.push(fact("workoutsUp", "workouts-up", {diff: both(m.compare.diff, "workout"), prev: prevPhrase(p, m.window.partial)}, m.compare.diff));
      if (m.goal && m.goal.done !== null && m.goal.done >= m.goal.perWeek && hero.length < 2) hero.push(fact("goalMet", "goal", {n: both(m.goal.done, "workout")}, m.goal.done));
      if (m.workouts > 0 && hero.length < 2) hero.push(fact("workouts", "workouts", {days: both(m.workouts, "day"), n: both(m.workouts, "workout"), num: fmt(m.workouts), when: wh}, m.workouts));
      if (m.rest > 0 && hero.length < 2) hero.push(fact("rest", "rest", {n: m.rest, days: both(m.rest, "rest")}, m.rest));
      sections.calendar = m.rest > 0 ? fact("rest", "rest-cal", {n: m.rest, days: both(m.rest, "rest")}, m.rest)
        : m.goal && m.goal.weeksReached > 0 ? fact("weeksMet", "weeks", {n: both(m.goal.weeksReached, "week")}, m.goal.weeksReached)
        : m.minutes.known > 0 ? fact("minutes", "minutes", {min: both(m.minutes.total, "minute"), of: both(m.minutes.known, "workout")}, m.minutes.total) : null;
      sections.progression = !pg || !pg.points.length ? null : pg.delta && pg.delta.diff > 0 ? fact("gain", "gain-ex", {ex: pg.name, diff: both(pg.delta.diff, "kg"), from: both(pg.delta.from, "kg"), to: both(pg.delta.to, "kg")}, pg.name + pg.delta.diff)
        : pg.pb.top ? fact("pbTop", "pb", {ex: pg.name, v: both(pg.pb.top.value, "kg"), day: dayName(pg.pb.top.date)}, pg.name + pg.pb.top.value) : null;
      sections.distribution = m.types.length > 1 && m.types[0].count > m.types[1].count ? fact("typeTop", "type", {type: typeLabel(m.types[0].key), n: both(m.types[0].count, "workout"), of: both(m.workouts, "workout"), when: wh}, m.types[0].key + m.types[0].count) : null;
      sections.restEnc = m.rest > 0 ? enc("encRest", "rest-enc") : null;
      encourage = m.first ? enc("first", "first") : m.returning ? enc("back", "back") : m.empty ? enc("emptyPeriod", "empty") : m.historyDays < 3 ? enc("limited", "limited") : m.rest > 0 && !m.workouts ? enc("encRest", "rest-enc") : enc("encFitness", "enc");
    }
    return {hero: hero.slice(0, 2), encourage, sections};
  }

  const api = {version: 1, KINDS, PRAYERS, PERFORMED, METRICS, period, shift, canStep, windows, compare, worship, fitness, insights, when, dayName, arN, enN, hash, LIB, diffDays};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiInsights = api;
})(typeof window !== "undefined" ? window : globalThis);
