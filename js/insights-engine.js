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
  /* The daily Quran goal that applied on day k, exactly as quranGoalOn() in js/app.js: the last entry of
     settings.quranGoalHistory that starts on or before k, else the current setting, else 1. Changing the goal never
     rewrites past days, so a period can hold several goals. */
  function goalOnFn(set){
    const h = (Array.isArray(set.quranGoalHistory) ? set.quranGoalHistory : []).filter(e => e && typeof e.from === "string" && Number.isFinite(e.goal)).sort((a, b) => (a.from < b.from ? -1 : 1));
    const cur = Number.isFinite(+set.quranGoal) && +set.quranGoal ? +set.quranGoal : 0;
    return k => { let g = null; for (const e of h) if (e.from <= k) g = e.goal; return g || cur || 1; };
  }
  /* opt = {kind, anchor, today, passedToday: prayers whose time has started today (default all five), ayahs} */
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
    /* "performed" = recorded as prayed (mosque, on time, late); "recorded" = any status the person stored, a recorded
       "missed" included; "none" = no record (unknown). The three are never mixed up in labels. */
    const tally = c => ({recorded: c.filter(v => PERFORMED.includes(v) || v === "missed").length, performed: c.filter(v => PERFORMED.includes(v)).length,
      mosque: c.filter(v => v === "mosque").length, ontime: c.filter(v => v === "ontime").length, late: c.filter(v => v === "late").length,
      missed: c.filter(v => v === "missed").length, none: c.filter(v => v === "none").length, future: c.filter(v => v === "future").length});
    const by = {}; PRAYERS.forEach((x, i) => { by[x] = tally(pdays.map(d => d.cells[i])); });
    const prayers = Object.assign({days: pdays, by}, tally(pdays.flatMap(d => d.cells)), {
      allFive: pdays.filter(d => d.cells.every(v => PERFORMED.includes(v))).length,
      months: p.kind === "year" ? p.buckets.map(b => { const ds = pdays.filter(d => d.date >= b.start && d.date <= b.end);
        return Object.assign({key: b.key, start: b.start, end: b.end}, tally(ds.flatMap(d => d.cells)), {
          by: PRAYERS.map((x, i) => ds.filter(d => PERFORMED.includes(d.cells[i])).length), byMissed: PRAYERS.map((x, i) => ds.filter(d => d.cells[i] === "missed").length),
          state: b.start > today ? "future" : (!since || b.end < since) ? "before" : "past"}); }) : null});
    /* Quran pages read (days/<k>.quran.read): null = no Quran record that day, 0 = recorded as zero */
    const qd = {}; inP.forEach(e => { if (e.kind === "quran-read") qd[e.date] = e.value; });
    const goalOn = goalOnFn(set);
    const qdays = p.days.map(k => { const g = goalOn(k), pg = k in qd ? qd[k] : null; return {date: k, pages: pg, goal: g, met: pg !== null && pg >= g, state: k in qd ? (qd[k] > 0 ? "rec" : "zero") : dayState(k, p, since)}; });
    /* the goals that applied in the period so far: one number when it never changed, else the changes, day by day */
    const past = qdays.filter(d => d.date <= (p.last || p.start)), steps = [];
    (p.last ? past : qdays.slice(0, 1)).forEach(d => { if (!steps.length || steps[steps.length - 1].goal !== d.goal) steps.push({from: d.date, to: d.date, goal: d.goal}); else steps[steps.length - 1].to = d.date; });
    const goal = steps.length === 1 ? steps[0].goal : null;
    const recQ = qdays.filter(d => d.pages !== null), best = recQ.reduce((b, d) => (d.pages > (b ? b.pages : 0) ? d : b), null);
    const w = windows(p), sum = (list, win) => list.filter(e => inWin(e, win)).reduce((a, e) => a + e.value, 0);
    const qAll = all.filter(e => e.kind === "quran-read"), qCur = qAll.filter(e => inWin(e, w && w.cur)), qPrev = qAll.filter(e => inWin(e, w && w.prev));
    const sumKind = kind => { const l = inP.filter(e => e.kind === kind); return l.length ? Math.round(l.reduce((a, e) => a + e.value, 0) * 100) / 100 : null; };
    const quran = {days: qdays, total: Math.round(recQ.reduce((a, d) => a + d.pages, 0) * 100) / 100, recordedDays: recQ.length, activeDays: recQ.filter(d => d.pages > 0).length,
      zeroDays: recQ.filter(d => d.pages === 0).length, goal, goalSteps: steps, goalNow: goalOn(today), goalDays: recQ.filter(d => d.met).length, best: best && best.pages > 0 ? {date: best.date, pages: best.pages} : null,
      today: p.days.includes(today) && today in qd ? qd[today] : null, memorised: sumKind("quran-memorised"), revision: sumKind("quran-revision"),
      months: p.kind === "year" ? p.buckets.map(b => { const l = recQ.filter(d => d.date >= b.start && d.date <= b.end);
        return {key: b.key, start: b.start, end: b.end, pages: Math.round(l.reduce((a, d) => a + d.pages, 0) * 100) / 100, recordedDays: l.length, goalDays: l.filter(d => d.met).length,
          state: b.start > today ? "future" : l.length ? "rec" : (!since || b.end < since) ? "before" : "none"}; }) : null,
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
    /* Year goals count records up to today only, like every other figure here: a reading typed on a later date is not
       "up to today". settings.hifz is the current total and the app keeps no history of it, so a past year's hifz goal
       has no year-end figure: it is marked unavailable (value null), never shown with today's total. */
    const pastYear = String(year) < today.slice(0, 4);
    const goals = D.goalProgress(s, year, {ayahs: o.ayahs, to: today}).filter(g => ["pages", "khatma", "hifz"].includes(g.metric))
      .map(g => (pastYear && g.metric === "hifz" ? Object.assign({}, g, {value: null, unavailable: "no-history"}) : g));
    const recDays = new Set(inP.filter(e => e.recorded).map(e => e.date));
    /* goals and the place in the mushaf are a snapshot of now (goals: the goal year up to today), not statistics of the
       period, and are labelled so on screen */
    return {area: "worship", period: p, since, historyDays: days.length, recordedDays: recDays.size, pastDays: p.last ? span(p.start, p.last).length : 0, empty: recDays.size === 0, prayers, quran, adhkar, extra,
      goals, goalsYear: year, goalsAsOf: String(year) === today.slice(0, 4) ? today : `${year}-12-31`,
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
    /* new bests inside the period: a session whose top weight (or, without weights, whose best set's reps) is higher than
       every earlier session of the same exercise. A first-ever session is a first record, not a best. Newest first. */
    const pbs = [];
    byEx.forEach((l, name) => { l.forEach((x, i) => { if (x.date < p.start || x.date > p.end || !i) return; const prev = l.slice(0, i);
      const pt = prev.map(y => y.top).filter(v => v !== null), pr = prev.map(y => (y.bestSet ? y.bestSet.reps : 0));
      /* trail: the values of up to eight sessions ending with this one, for a small picture of how it was reached */
      const trail = f => l.slice(Math.max(0, i - 7), i + 1).map(f).filter(v => v !== null);
      if (x.top !== null && pt.length && x.top > Math.max(...pt)) pbs.push({name, metric: "top", value: x.top, prev: Math.max(...pt), date: x.date, trail: trail(y => y.top)});
      else if (x.top === null && !pt.length && x.bestSet && x.bestSet.reps > Math.max(0, ...pr) && pr.some(v => v > 0)) pbs.push({name, metric: "reps", value: x.bestSet.reps, prev: Math.max(...pr), date: x.date, trail: trail(y => (y.bestSet ? y.bestSet.reps : 0))}); }); });
    pbs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.value - a.value));
    const recDays = new Set(inP.map(e => e.date));
    return {area: "fitness", period: p, since, historyDays: hist.length, recordedDays: recDays.size, pastDays: p.last ? span(p.start, p.last).length : 0, empty: recDays.size === 0, days: fdays, pbs,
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
    /* ---- facts ---- */
    quranTotal: [f => ({ar: `قرأت ${f.pages.ar} ${f.when.ar}.`, en: `You read ${f.pages.en} ${f.when.en}.`}),
      f => ({ar: `${f.when.ar}: ${f.pages.ar} من القرآن.`, en: `${cap(f.when.en)}: ${f.pages.en} of Quran.`}),
      f => ({ar: `مجموع الصفحات اللي قرأتها ${f.when.ar}: ${f.num}.`, en: `Pages you read ${f.when.en}: ${f.num}.`})],
    quranSmall: [f => ({ar: `قرأت ${f.pages.ar} النهارده.`, en: `You read ${f.pages.en} today.`}),
      f => ({ar: `النهارده: ${f.pages.ar} من القرآن.`, en: `Today: ${f.pages.en} of Quran.`})],
    quranUp: [f => ({ar: `قرأت ${f.diff.ar} أكتر من ${f.prev.ar}.`, en: `You read ${f.diff.en} more than ${f.prev.en}.`}),
      f => ({ar: `${f.diff.ar} زيادة عن ${f.prev.ar}.`, en: `${cap(f.diff.en)} more than ${f.prev.en}.`})],
    /* one goal all through the period */
    quranGoal: [f => ({ar: `وصلت لوردك (${f.goal.ar}) في ${f.days.ar}.`, en: `You reached your daily portion (${f.goal.en}) on ${f.days.en}.`}),
      f => ({ar: `وردك اليومي ${f.goal.ar}، وكمّلته في ${f.days.ar}.`, en: `Your daily portion is ${f.goal.en}; you completed it on ${f.days.en}.`})],
    /* the goal changed inside the period: each day is measured against the goal of that day */
    quranGoalVaried: [f => ({ar: `كمّلت ورد اليوم، حسب الورد اللي كان محدد وقتها، في ${f.days.ar}.`, en: `You completed the day's portion, as it was set at the time, on ${f.days.en}.`}),
      f => ({ar: `وصلت للورد اللي كان محدد لكل يوم في ${f.days.ar}.`, en: `You reached the portion set for each day on ${f.days.en}.`})],
    quranBest: [f => ({ar: `أكتر يوم قرأت فيه: ${f.day.ar}، ${f.pages.ar}.`, en: `Your fullest reading day: ${f.day.en}, ${f.pages.en}.`})],
    /* prayers: only statuses recorded as prayed (mosque, on time, late) are "prayed"; a recorded "missed" is a record, not a prayer */
    prayers: [f => ({ar: `سجّلت إنك صليت ${f.n.ar} ${f.when.ar}.`, en: `You recorded ${f.n.en} as prayed ${f.when.en}.`}),
      f => ({ar: `الصلوات المسجّلة إنك صليتها ${f.when.ar}: ${f.num}.`, en: `Prayers recorded as prayed ${f.when.en}: ${f.num}.`})],
    allFive: [f => ({ar: `سجّلت إنك صليت الصلوات الخمس في ${f.days.ar}.`, en: `You recorded all five prayers as prayed on ${f.days.en}.`}),
      f => ({ar: `الصلوات الخمس متسجّلة إنك صليتها في ${f.days.ar}.`, en: `All five prayers are recorded as prayed on ${f.days.en}.`})],
    onePrayer: [f => ({ar: `صلاة ${f.prayer.ar} متسجّلة إنك صليتها في ${f.days.ar}.`, en: `${f.prayer.en} is recorded as prayed on ${f.days.en}.`})],
    adhkarBoth: [f => ({ar: `سجّلت أذكار الصباح والمساء مع بعض في ${f.days.ar}.`, en: `You recorded both morning and evening adhkar on ${f.days.en}.`}),
      f => ({ar: `أذكار الصباح والمساء مسجّلين مع بعض في ${f.days.ar}.`, en: `Morning and evening adhkar are both recorded on ${f.days.en}.`})],
    adhkarOne: [f => ({ar: `سجّلت ${f.set.ar} في ${f.days.ar}.`, en: `You recorded the ${f.set.en} on ${f.days.en}.`})],
    adhkarHero: [f => ({ar: `أذكارك مسجّلة في ${f.days.ar} ${f.when.ar}.`, en: `Adhkar recorded on ${f.days.en} ${f.when.en}.`})],
    workouts: [f => ({ar: `سجّلت تمارينك في ${f.days.ar} ${f.when.ar}.`, en: `You recorded workouts on ${f.days.en} ${f.when.en}.`}),
      f => ({ar: `عدد التمارين اللي سجّلتها ${f.when.ar}: ${f.num}.`, en: `Workouts you recorded ${f.when.en}: ${f.num}.`})],
    workoutsUp: [f => ({ar: `سجّلت ${f.diff.ar} أكتر من ${f.prev.ar}.`, en: `You recorded ${f.diff.en} more than ${f.prev.en}.`})],
    gain: [f => ({ar: `زاد الوزن المسجّل في تمرين ${f.ex} بمقدار ${f.diff.ar} مقارنة بآخر تسجيل.`, en: `The weight you recorded for ${f.ex} went up by ${f.diff.en} since the previous session.`}),
      f => ({ar: `${f.ex}: ${f.to.ar} بعد ${f.from.ar} في التسجيل اللي قبله.`, en: `${f.ex}: ${f.to.en}, up from ${f.from.en} in the session before.`})],
    /* a new best: higher than every earlier session of that exercise (true for past periods too) */
    pbNew: [f => ({ar: `${f.ex}: ${f.v.ar} يوم ${f.day.ar}، أعلى من أي حصة قبلها.`, en: `${f.ex}: ${f.v.en} on ${f.day.en}, higher than any session before it.`}),
      f => ({ar: `أعلى وزن مسجّل في ${f.ex} لحد وقتها: ${f.v.ar} (${f.day.ar}).`, en: `Highest weight recorded for ${f.ex} up to then: ${f.v.en} (${f.day.en}).`})],
    pbReps: [f => ({ar: `${f.ex}: ${f.v.ar} في مجموعة واحدة يوم ${f.day.ar}، أكتر من أي حصة قبلها.`, en: `${f.ex}: ${f.v.en} in one set on ${f.day.en}, more than any session before it.`})],
    /* the weekly goal has no history: it is today's setting, and is called that when the period is not the current week */
    goalMet: [f => ({ar: `وصلت لهدفك الأسبوعي (${f.goal.ar}): ${f.n.ar}.`, en: `You reached your weekly goal (${f.goal.en}): ${f.n.en}.`})],
    goalMetPast: [f => ({ar: `${f.n.ar} في الأسبوع ده، قد هدفك الأسبوعي الحالي (${f.goal.ar}) أو أكتر.`, en: `${cap(f.n.en)} that week, at or above your current weekly goal (${f.goal.en}).`})],
    weeksMet: [f => ({ar: `أسابيع فيها ${f.goal.ar} أو أكتر (هدفك الأسبوعي الحالي): ${f.n.ar}.`, en: `Weeks with ${f.goal.en} or more (your current weekly goal): ${f.n.en}.`})],
    rest: [f => ({ar: f.n === 1 ? "سجّلت يوم راحة ضمن جدول تمارينك." : `سجّلت ${f.days.ar} ضمن جدول تمارينك.`, en: f.n === 1 ? "You recorded a rest day as part of your training." : `You recorded ${f.days.en} as part of your training.`})],
    minutes: [f => ({ar: `المدة المسجّلة: ${f.min.ar} في ${f.of.ar}.`, en: `Time recorded: ${f.min.en} across ${f.of.en}.`})],
    pbTop: [f => ({ar: `أعلى وزن سجّلته في ${f.ex}: ${f.v.ar} (${f.day.ar}).`, en: `Your highest recorded weight for ${f.ex}: ${f.v.en} (${f.day.en}).`})],
    typeTop: [f => ({ar: `أكتر نوع سجّلته ${f.when.ar}: ${f.type.ar} (${f.n.ar} من ${f.of.ar}).`, en: `Your most recorded type ${f.when.en}: ${f.type.en} (${f.n.en} of ${f.of.en}).`})],

    /* ---- encouragement: general and calm, never a number, never a claim about feelings, intentions, faith or health,
       never a comparison with others, never guilt or pressure; several wordings per situation and category ---- */
    wFirst: [{ar: "أول تسجيل، وده كفاية كبداية.", en: "A first record, and that's enough to begin with."}, {ar: "بداية هادية. كل تسجيل جاي هيكمّل الصورة.", en: "A calm start. Each record from here fills in the picture."},
      {ar: "من هنا الصورة تبدأ تتكوّن.", en: "This is where the picture starts to take shape."}, {ar: "خطوة أولى مسجّلة، والباقي ييجي واحدة واحدة.", en: "A first step on record; the rest comes one at a time."},
      {ar: "أول خطوة في رحلتك، ومنها يبدأ كل شيء.", en: "Your first step, and everything starts from here."}],
    wBack: [{ar: "أهلًا بيك تاني. نكمّل من هنا.", en: "Welcome back. We carry on from here."}, {ar: "الرجوع للتسجيل هو الخطوة اللي بتفرق.", en: "Coming back to recording is the step that counts."},
      {ar: "حلو إنك رجعت تسجّل.", en: "Good to see you recording again."}, {ar: "نبدأ من النهارده، بهدوء.", en: "We start again from today, calmly."},
      {ar: "كل يوم فرصة جديدة للتسجيل، وأهو بدأت.", en: "Every day is a new chance to record, and here you are."}],
    wLimited: [{ar: "مع كل تسجيل جديد الصورة هتوضح أكتر.", en: "With every new record the picture gets clearer."}, {ar: "لسه بدري على الصورة الكاملة، وده طبيعي.", en: "It's early for the full picture, and that's normal."},
      {ar: "كام يوم كمان من التسجيل وهتبان شكل أسابيعك.", en: "A few more days of recording and the shape of your weeks will show."}, {ar: "التسجيلات الأولى دي بداية الصورة.", en: "These first records are the start of the picture."}],
    wSmall: [{ar: "القليل اللي بيتكرر بيعمل فرق.", en: "A little, repeated, makes a difference."}, {ar: "خطوة صغيرة، ومحسوبة.", en: "A small step, and it counts."},
      {ar: "كل خطوة مسجّلة ليها مكانها هنا.", en: "Every recorded step has its place here."}, {ar: "قليل دائم، وخطوة بعد خطوة.", en: "A little, kept up, step after step."},
      {ar: "البدايات الصغيرة بتكبر مع الوقت.", en: "Small beginnings grow with time."}],
    wGoal: [{ar: "الورد المكتمل خطوة هادية نحو عادة ثابتة.", en: "A completed portion is a calm step towards a steady habit."}, {ar: "حلو تشوف ورد مكتمل في تسجيلاتك.", en: "Nice to see a completed portion in your records."},
      {ar: "الورد اليومي أثره بيكبر مع الوقت.", en: "A daily portion's effect grows over time."}, {ar: "الورد المكتمل باين في الرسم.", en: "A completed portion shows in the chart."}],
    wSteady: [{ar: "التسجيل المنتظم ده بيرسم صورة واضحة لأيامك.", en: "Regular recording like this draws a clear picture of your days."}, {ar: "أيامك المسجّلة بتحكي عن نفسها.", en: "Your recorded days speak for themselves."},
      {ar: "استمرار هادي، خطوة ورا خطوة.", en: "Calm and steady, step after step."}, {ar: "الانتظام ده باين في الصورة.", en: "That regularity shows in the picture."},
      {ar: "اللي بيتكرر بهدوء بيكبر مع الوقت.", en: "What is repeated calmly grows with time."}],
    wGeneral: [{ar: "خطوات صغيرة، وأثر يتراكم.", en: "Small steps, and their effect adds up."}, {ar: "لكل خطوة قيمة.", en: "Every step has its worth."},
      {ar: "كل تسجيل هنا بيحكي جزء من يومك.", en: "Each record here tells a part of your day."}, {ar: "يوم بيوم، والصورة بتكمل.", en: "Day by day, the picture fills in."},
      {ar: "خد من الصورة دي اللي ينفعك، وكمّل بهدوء.", en: "Take what helps from this picture and carry on calmly."}],
    qSmall: [{ar: "كل قراية خطوة في طريق الختمة.", en: "Each reading is a step on the way to a khatma."}, {ar: "القليل اللي بيتكرر بيعمل فرق.", en: "A little, repeated, makes a difference."},
      {ar: "صفحات قليلة كل يوم تصنع أثر مع الوقت.", en: "A few pages a day make a difference over time."}],
    qGoal: [{ar: "كل ورد بيكتمل بيقرّبك من ختمتك.", en: "Every completed portion brings your khatma closer."}, {ar: "الورد اللي بيكتمل بهدوء بيبني عادة ثابتة.", en: "A portion completed calmly builds a steady habit."},
      {ar: "كل ورد بيكتمل بيتجمّع صفحة صفحة.", en: "Each completed portion adds up, page by page."}],
    qGeneral: [{ar: "اللي بتقرأه بيتجمّع يوم بعد يوم.", en: "What you read adds up day after day."}, {ar: "كل صفحة بتقربك من ختمتك.", en: "Every page brings your khatma closer."},
      {ar: "صفحات قليلة كل يوم تصنع أثر مع الوقت.", en: "A few pages a day make a difference over time."}, {ar: "القليل اللي بيتكرر بيعمل فرق.", en: "A little, repeated, makes a difference."}],
    fFirst: [{ar: "أول تمرين مسجّل. من هنا تبدأ الصورة.", en: "A first workout on record. The picture starts here."}, {ar: "بداية حلوة. كل تمرين جاي هيضيف للصورة.", en: "A good start. Every workout from here adds to it."},
      {ar: "أول خطوة في سجل تمارينك.", en: "The first step in your training log."}, {ar: "من أول تمرين، التقدم يبقى ليه مكان يبان فيه.", en: "From the first workout on, progress has somewhere to show."}],
    fBack: [{ar: "أهلًا بيك تاني في التمرين.", en: "Welcome back to training."}, {ar: "نكمّل من النهارده، خطوة بخطوة.", en: "We carry on from today, step by step."},
      {ar: "الرجوع نفسه خطوة حلوة.", en: "Coming back is a good step in itself."}, {ar: "حلو إنك رجعت تسجّل تمارينك.", en: "Good to see you logging workouts again."}],
    fLimited: [{ar: "كام تمرين كمان وهيبان تطور أرقامك.", en: "A few more workouts and the progress in your numbers will show."}, {ar: "لسه بدري على الصورة الكاملة، وده طبيعي.", en: "It's early for the full picture, and that's normal."},
      {ar: "كل تمرين بتسجله بيوضّح الصورة أكتر.", en: "Every workout you log makes the picture clearer."}],
    fSmall: [{ar: "تمرين واحد برضه بيتحسب.", en: "One workout still counts."}, {ar: "خطوة صغيرة، ومسجّلة.", en: "A small step, and it's on record."},
      {ar: "كل حصة بتضيف حاجة.", en: "Every session adds something."}, {ar: "الحركة القليلة جزء من الطريق.", en: "A little movement is part of the way."}],
    fGoal: [{ar: "الهدف اللي حطيته بيتحقق خطوة بخطوة.", en: "The goal you set comes together step by step."}, {ar: "حلو تشوف هدف الأسبوع متحقق.", en: "Nice to see the weekly goal met."},
      {ar: "الالتزام الهادي ده بيوصّل.", en: "Calm commitment like this gets there."}, {ar: "خطتك الأسبوعية بتكتمل خطوة خطوة.", en: "Your weekly plan is coming together."}],
    fPb: [{ar: "رقم جديد في سجلك، مبني على الحصص اللي قبله.", en: "A new number in your log, built on the sessions before it."}, {ar: "كل حصة قبل كده ليها نصيب في الرقم ده.", en: "Every session before this one went into that number."},
      {ar: "الصبر على الحصص باين في الرقم ده.", en: "Patience across sessions shows in this number."}, {ar: "تقدم واضح في أرقامك المسجّلة.", en: "Clear progress in your recorded numbers."}],
    fSteady: [{ar: "انتظام حلو في تمارينك.", en: "A nice regularity in your workouts."}, {ar: "الاستمرار ده هو اللي بيبني التقدم.", en: "Keeping at it like this is what builds progress."},
      {ar: "تمرين ورا تمرين، والصورة بتوضح.", en: "Workout after workout, the picture gets clearer."}, {ar: "الاستمرار بهدوء أهم من السرعة.", en: "Keeping at it calmly matters more than speed."}],
    fRest: [{ar: "الراحة جزء من التمرين، مش وقفة عنه.", en: "Rest is part of training, not a break from it."}, {ar: "أيام الراحة جزء طبيعي من أي جدول تمارين.", en: "Rest days are a normal part of any training plan."},
      {ar: "يوم الراحة جزء من الخطة، مش خروج عنها.", en: "A rest day is part of the plan, not a step away from it."}, {ar: "الراحة المسجّلة بتكمّل صورة تمرينك.", en: "Recorded rest completes the picture of your training."}],
    fGeneral: [{ar: "كل تمرين بيبني على اللي قبله.", en: "Every workout builds on the one before."}, {ar: "كل تمرين بتسجله جزء من المشوار.", en: "Every workout you record is part of the way."},
      {ar: "بهدوء وبانتظام، الصورة بتكمل.", en: "Calmly and regularly, the picture fills in."}, {ar: "كل حصة مسجّلة بتحكي جزء من مشوارك.", en: "Every logged session tells part of your story."}],
    emptyPeriod: [{ar: "مفيش تسجيلات في الفترة دي. الأيام الفاضية معناها إن مفيش تسجيل، مش أكتر.", en: "Nothing recorded in this period. An empty day only means nothing was recorded."}]
  };
  const msg = (id, type, t) => ({id, type, ar: t.ar, en: t.en});
  function cap(t){ return t.charAt(0).toUpperCase() + t.slice(1); }
  const SETS = {morning: ["أذكار الصباح", "morning adhkar"], evening: ["أذكار المساء", "evening adhkar"]};

  /* The situation that sets the tone of the encouragement, from the records only:
     first (the very first records), back (after a gap of 8+ days), empty, limited (under 3 recorded days in all), then
     per area: a best or a goal reached, a rest-only stretch, steady recording (records on 70%+ of the period's days so
     far, at least 3), a small effort, or the general pool. */
  function situation(m){
    if (m.first) return "first";
    if (m.returning) return "back";
    if (m.empty) return "empty";
    if (m.historyDays < 3) return "limited";
    const steady = m.pastDays >= 3 && m.recordedDays / m.pastDays >= 0.7;
    if (m.area === "worship"){
      if (m.quran.goalDays > 0 && m.period.kind === "week") return "goal";
      if (steady) return "steady";
      if (m.period.kind === "week" && m.prayers.performed + m.quran.recordedDays + m.adhkar.anyDays <= 3) return "small";
      return "general";
    }
    if (m.pbs && m.pbs.length) return "pb";
    if (m.goal && ((m.goal.done !== null && m.goal.done >= m.goal.perWeek) || m.goal.weeksReached > 0)) return "goal";
    if (m.rest > 0 && !m.workouts) return "rest";
    if (m.period.kind === "week" && m.workouts === 1) return "small";
    if (steady) return "steady";
    return "general";
  }
  const ENC = {worship: {first: "wFirst", back: "wBack", empty: "emptyPeriod", limited: "wLimited", goal: "wGoal", steady: "wSteady", small: "wSmall", general: "wGeneral"},
    fitness: {first: "fFirst", back: "fBack", empty: "emptyPeriod", limited: "fLimited", pb: "fPb", goal: "fGoal", rest: "fRest", steady: "fSteady", small: "fSmall", general: "fGeneral"}};

  /* Insights for a model from worship() or fitness():
     {spotlight, hero: [facts…], encourage, situation, sections: {name: message|null}}.
     spotlight = the most meaningful recorded accomplishment of the period, for the hero's focus: {id, value, unit, label, sub}.
     Every fact is computed here from the model, so it can be checked against the records (tests do). */
  function insights(m, opt){
    if (!m || !m.period) return {spotlight: null, hero: [], encourage: null, situation: null, sections: {}};
    const typeLabel = isObj(opt) && typeof opt.typeLabel === "function" ? opt.typeLabel : k => ({ar: k || "تمرين", en: k || "Workout"});
    const p = m.period, wh = when(p), seed = id => `${m.area}|${p.kind}|${p.start}|${id}`, hero = [], sections = {};
    const enc = (lib, id) => msg(id, "encourage", pick(LIB[lib], seed(id)));
    const fact = (lib, id, f, key) => msg(id, "fact", pick(LIB[lib], seed(id + "|" + key))(f));
    const sit = situation(m), encourage = enc(ENC[m.area][sit], sit === "empty" ? "empty" : "enc-" + sit);
    let spotlight = null;
    if (m.area === "worship"){
      const q = m.quran, pr = m.prayers, ad = m.adhkar;
      /* focus: days with all five recorded as prayed (from two), else prayers recorded as prayed, else pages, else adhkar days */
      spotlight = pr.allFive >= 2 ? {id: "all-five", value: pr.allFive, unit: "day", label: {ar: "أيام صليت فيها الخمس (حسب تسجيلك)", en: "Days with all five recorded as prayed"}}
        : pr.performed > 0 ? {id: "prayed", value: pr.performed, unit: "prayer", label: {ar: "صلوات سجّلت إنك صليتها", en: "Prayers recorded as prayed"}}
        : q.total > 0 ? {id: "pages", value: q.total, unit: "page", label: {ar: "صفحات قرأتها", en: "Quran pages read"}}
        : ad.anyDays > 0 ? {id: "adhkar", value: ad.anyDays, unit: "day", label: {ar: "أيام فيها أذكار", en: "Days with adhkar"}} : null;
      if (p.kind === "week" && q.today !== null && q.today > 0 && q.today <= 2 && p.status === "incomplete") hero.push(fact("quranSmall", "quran-small", {pages: both(q.today, "page")}, q.today));
      if (q.compare.valid && q.compare.dir === "up") hero.push(fact("quranUp", "quran-up", {diff: both(q.compare.diff, "page"), prev: prevPhrase(p, m.quran.window.partial)}, q.compare.diff));
      if (q.total > 0 && hero.length < 2 && !hero.some(h => h.id === "quran-small") && (!spotlight || spotlight.id !== "pages")) hero.push(fact("quranTotal", "quran-total", {pages: both(q.total, "page"), num: fmt(q.total), when: wh}, q.total));
      if (pr.performed > 0 && hero.length < 2 && spotlight && spotlight.id !== "prayed") hero.push(fact("prayers", "prayers", {n: both(pr.performed, "prayer"), num: fmt(pr.performed), when: wh}, pr.performed));
      if (ad.anyDays > 0 && hero.length < 2 && spotlight && spotlight.id !== "adhkar") hero.push(fact("adhkarHero", "adhkar", {days: both(ad.anyDays, "day"), when: wh}, ad.anyDays));
      sections.prayers = pr.allFive > 0 && (!spotlight || spotlight.id !== "all-five") ? fact("allFive", "prayers-five", {days: both(pr.allFive, "day")}, pr.allFive)
        : (() => { const best = PRAYERS.reduce((b, x) => (pr.by[x].performed > (b ? pr.by[b].performed : 0) ? x : b), null);
          return best ? fact("onePrayer", "prayers-one", {prayer: {ar: PRAYER_NAMES[best][0], en: PRAYER_NAMES[best][1]}, days: both(pr.by[best].performed, "day")}, best + pr.by[best].performed) : null; })();
      sections.quran = q.goalDays > 0 ? (q.goal ? fact("quranGoal", "quran-goal", {goal: both(q.goal, "page"), days: both(q.goalDays, "day")}, q.goalDays) : fact("quranGoalVaried", "quran-goal-varied", {days: both(q.goalDays, "day")}, q.goalDays))
        : q.best ? fact("quranBest", "quran-best", {day: dayName(q.best.date), pages: both(q.best.pages, "page")}, q.best.date) : null;
      sections.quranEnc = q.total > 0 ? enc(q.goalDays > 0 ? "qGoal" : p.kind === "week" && q.today !== null && q.today > 0 && q.today <= 2 && p.status === "incomplete" ? "qSmall" : "qGeneral", "quran-enc") : null;
      sections.adhkar = ad.bothDays > 0 ? fact("adhkarBoth", "adhkar-both", {days: both(ad.bothDays, "day")}, ad.bothDays)
        : ad.morningDays || ad.eveningDays ? (() => { const k = ad.morningDays >= ad.eveningDays ? "morning" : "evening", n = k === "morning" ? ad.morningDays : ad.eveningDays;
          return fact("adhkarOne", "adhkar-one", {set: {ar: SETS[k][0], en: SETS[k][1]}, days: both(n, "day")}, k + n); })() : null;
    } else {
      const pg = m.progression, g = m.goal, curWeek = p.kind === "week" && p.status === "incomplete", pb = m.pbs && m.pbs[0];
      /* focus: the newest best, else the weekly goal reached, else weeks at the goal, else workouts, else rest days */
      spotlight = pb ? {id: "pb", value: pb.value, unit: pb.metric === "top" ? "kg" : "rep", label: {ar: `أعلى من أي حصة قبلها · ${pb.name}`, en: `Higher than any session before · ${pb.name}`}, date: pb.date, ex: pb.name, metric: pb.metric}
        : g && g.done !== null && g.done >= g.perWeek ? {id: "goal", value: g.done, unit: "workout", of: g.perWeek, label: curWeek ? {ar: "هدف الأسبوع اتحقق", en: "Weekly goal reached"} : {ar: "قد هدفك الأسبوعي الحالي أو أكتر", en: "At or above your current weekly goal"}}
        : g && g.weeksReached > 0 ? {id: "weeks", value: g.weeksReached, unit: "week", label: {ar: `أسابيع فيها ${arN(g.perWeek, "workout")} أو أكتر`, en: `Weeks with ${enN(g.perWeek, "workout")} or more`}}
        : m.workouts > 0 ? {id: "workouts", value: m.workouts, unit: "workout", label: {ar: "تمارين مسجّلة", en: "Workouts recorded"}}
        : m.rest > 0 ? {id: "rest", value: m.rest, unit: "rest", label: {ar: "أيام راحة مسجّلة", en: "Rest days recorded"}} : null;
      if (pb) hero.push(pb.metric === "top" ? fact("pbNew", "pb-new", {ex: pb.name, v: both(pb.value, "kg"), day: dayName(pb.date)}, pb.name + pb.value) : fact("pbReps", "pb-new", {ex: pb.name, v: both(pb.value, "rep"), day: dayName(pb.date)}, pb.name + pb.value));
      else if (m.gain) hero.push(fact("gain", "gain", {ex: m.gain.name, diff: both(m.gain.diff, "kg"), from: both(m.gain.from, "kg"), to: both(m.gain.to, "kg")}, m.gain.name + m.gain.diff));
      if (m.compare.valid && m.compare.dir === "up" && hero.length < 2) hero.push(fact("workoutsUp", "workouts-up", {diff: both(m.compare.diff, "workout"), prev: prevPhrase(p, m.window.partial)}, m.compare.diff));
      if (g && g.done !== null && g.done >= g.perWeek && hero.length < 2 && spotlight.id !== "goal") hero.push(fact(curWeek ? "goalMet" : "goalMetPast", "goal", {n: both(g.done, "workout"), goal: both(g.perWeek, "workout")}, g.done));
      if (m.workouts > 0 && hero.length < 2 && spotlight.id !== "workouts") hero.push(fact("workouts", "workouts", {days: both(m.workouts, "day"), n: both(m.workouts, "workout"), num: fmt(m.workouts), when: wh}, m.workouts));
      if (m.rest > 0 && hero.length < 2 && spotlight.id !== "rest") hero.push(fact("rest", "rest", {n: m.rest, days: both(m.rest, "rest")}, m.rest));
      sections.calendar = m.rest > 0 ? fact("rest", "rest-cal", {n: m.rest, days: both(m.rest, "rest")}, m.rest)
        : g && g.weeksReached > 0 ? fact("weeksMet", "weeks", {n: both(g.weeksReached, "week"), goal: both(g.perWeek, "workout")}, g.weeksReached)
        : m.minutes.known > 0 ? fact("minutes", "minutes", {min: both(m.minutes.total, "minute"), of: both(m.minutes.known, "workout")}, m.minutes.total) : null;
      sections.progression = !pg || !pg.points.length ? null : pg.delta && pg.delta.diff > 0 ? fact("gain", "gain-ex", {ex: pg.name, diff: both(pg.delta.diff, "kg"), from: both(pg.delta.from, "kg"), to: both(pg.delta.to, "kg")}, pg.name + pg.delta.diff)
        : pg.pb.top ? fact("pbTop", "pb", {ex: pg.name, v: both(pg.pb.top.value, "kg"), day: dayName(pg.pb.top.date)}, pg.name + pg.pb.top.value) : null;
      sections.progressEnc = pg && m.pbs.some(x => x.name === pg.name) ? enc("fPb", "pb-enc") : null;
      sections.distribution = m.types.length > 1 && m.types[0].count > m.types[1].count ? fact("typeTop", "type", {type: typeLabel(m.types[0].key), n: both(m.types[0].count, "workout"), of: both(m.workouts, "workout"), when: wh}, m.types[0].key + m.types[0].count) : null;
      sections.restEnc = m.rest > 0 && sit !== "rest" ? enc("fRest", "rest-enc") : null;
    }
    return {spotlight, hero: hero.slice(0, 2), encourage, situation: sit, sections};
  }

  const api = {version: 2, KINDS, PRAYERS, PERFORMED, METRICS, period, shift, canStep, windows, compare, worship, fitness, insights, situation, when, dayName, arN, enN, hash, LIB, diffDays};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiInsights = api;
})(typeof window !== "undefined" ? window : globalThis);
