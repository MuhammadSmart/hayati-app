/* Quran Journey B: the planner (docs/quran-journey/B-SPEC.md, sources in docs/quran-journey/METHODOLOGY.md).
   Pure and deterministic, like js/quran-core.js: no DOM, no storage, no clock and no randomness. Every function receives the
   day ("YYYY-MM-DD") and the records it needs, and never changes its arguments. Loaded after js/quran-core.js and before
   js/app.js; in node for the tests.

   Three independent tracks:
   - sabaq (الحفظ الجديد), new memorization: the material minus what is already declared memorized, once.
   - sabqi (ربط المحفوظ الحديث), consolidation: a queue of recent passages, each reviewed on a schedule of gaps.
   - manzil (مراجعة المحفوظ القديم), revision of older memorization: the material in repeatable cycles.

   A plan is configuration plus the few facts only a person can decide (the cycle counter, the consolidation queue). Progress
   is never stored: it is the union of the passages confirmed in the plan's session records (qsessions, js/quran-core.js), so a
   missed day never moves anything, and work counts only once it is confirmed. */
(function(root){
  "use strict";
  const Q = root.HayatiQuran || (typeof require === "function" ? require("./quran-core.js") : null);

  const TRACKS = ["sabaq", "sabqi", "manzil"], KIND = {sabaq: "new", sabqi: "consolidate", manzil: "revise"};
  const UNITS = ["ayah", "page", "rub", "hizb", "juz", "surah", "cut"], STATES = ["active", "paused", "ended"];
  const PID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v), isInt = Number.isInteger;
  const okG = g => isInt(g) && g >= 1 && g <= Q.TOTAL;
  const ms = v => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
  const intIn = (v, a, b) => isInt(v) && v >= a && v <= b;

  /* The defaults. Each one says where it comes from: "qasim" is the published method of Sheikh Abdul Muhsin al-Qasim
     (METHODOLOGY.md, source 1, with page numbers); "product" is a decision of this app, open to the person and their teacher. */
  const METHOD = Object.freeze({
    sabaq: Object.freeze({unit: "page", amount: 1, maxPages: 2, order: "reverse", reps: 20, days: [0, 1, 2, 3, 4, 5, 6],
      src: {amount: "qasim p.38", maxPages: "qasim p.38", order: "qasim p.37", reps: "qasim pp.39-42", days: "qasim p.37"}}),
    sabqi: Object.freeze({unit: "page", amount: 5, gaps: [1, 1, 1, 1, 1], src: {gaps: "qasim p.43", amount: "product"}}),
    manzil: Object.freeze({maxPages: 100, src: {maxPages: "qasim p.49 (5 juz a day)", juzPerDay: "qasim pp.44-45", weekly: "qasim pp.50-51"}}),
    firmUpGaps: [1, 2, 4], /* product: a short extra round after "يحتاج تثبيت" */
    recoverFactor: 1.5,    /* product: redistribution never asks for more than 1.5 times the plan's amount */
    heavyPages: 102,       /* product: a day above 5 juz of revision plus 2 new pages is flagged (the source's own maxima) */
    rates: Object.freeze({sabaq: 60, sabqi: 4, manzil: 3}), /* product: rough minutes per page, labelled as estimates */
    timedSessions: 5       /* product: personal estimates only after this many timed sessions */
  });
  /* al-Qasim pp.44-45: daily revision while memorizing from an-Nas backwards, by how far memorization has reached (surah
     where the section ends) -> juz a day. The sections are contiguous in the source's table. */
  const QASIM_RATE = [[46, 0.5], [29, 1], [18, 1.5], [9, 2], [5, 2.5], [1, 3]];
  /* al-Qasim pp.50-51 (citing Mirqat al-Mafatih 4/1502): the seven weekly portions start at these surahs */
  const WEEKLY = [1, 5, 10, 17, 26, 37, 50];

  /* ---------- days ---------- */
  const okDay = d => Q.isDay(d) && +d.slice(0, 4) >= 1900 && +d.slice(0, 4) <= 2999;
  function utc(d){ const t = new Date(0); t.setUTCFullYear(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return t.getTime(); }
  const p2 = n => String(n).padStart(2, "0");
  function addDays(d, n){ const t = new Date(utc(d) + n * 864e5); return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`; }
  const weekday = d => new Date(utc(d)).getUTCDay(); /* 0 = Sunday */
  const between = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const sid = (pid, d, n) => `${pid}-${d.replace(/-/g, "")}${n > 1 ? "-" + n : ""}`;

  /* ---------- sets in reading order, and portions ---------- */
  const surOf = g => Q.sa(g)[0], surEnd = s => (s < 114 ? Q.SURAH_START[s] : Q.TOTAL + 1) - 1;
  /* the order a plan walks its material: "forward" in mushaf order; "reverse" surah by surah from the end (an-Nas first),
     each surah still from its first ayah to its last */
  function sequence(set, order){
    const s = Q.normalize(set); if (order !== "reverse") return s;
    const parts = []; for (const [a, b] of s){ let x = a; while (x <= b){ const e = Math.min(b, surEnd(surOf(x))); parts.push([x, e]); x = e + 1; } }
    return parts.sort((p, q) => surOf(q[0]) - surOf(p[0]) || p[0] - q[0]);
  }
  function at(list, g){ let lo = 0, hi = list.length - 1; while (lo < hi){ const mid = (lo + hi + 1) >> 1; if (list[mid] <= g) lo = mid; else hi = mid - 1; } return lo; }
  const lastOf = (list, i) => (i + 1 < list.length ? list[i + 1] : Q.TOTAL + 1) - 1;
  const cutList = cuts => [1].concat((cuts || []).filter(g => g > 1));
  function startList(unit, cuts){ return {page: Q.PAGE_START, rub: Q.RUB_START, hizb: Q.HIZB_START, juz: Q.JUZ_START, surah: Q.SURAH_START}[unit] || (unit === "cut" ? cutList(cuts) : null); }
  /* the first `amount` units of an ordered sequence: {portion, rest}. ayah: that many ayahs (with brk, never past the end of the
     surah the portion starts in); page / rub / hizb / juz / surah / cut: the ayahs of that many distinct units. */
  function take(sq, unit, amount, o){
    const list = startList(unit, o && o.cuts), brk = !!(o && o.brk), out = [], keys = new Set(); let used = 0, s0 = 0;
    for (let i = 0; i < sq.length; i++){
      let x = sq[i][0]; const b = sq[i][1];
      while (x <= b){
        let e = b;
        if (list){ const k = at(list, x); if (!keys.has(k)){ if (keys.size >= amount) return done(i, x); keys.add(k); } e = Math.min(b, lastOf(list, k)); }
        else {
          if (used >= amount) return done(i, x);
          if (brk){ const s = surOf(x); if (!s0) s0 = s; else if (s !== s0) return done(i, x); e = Math.min(e, surEnd(s)); }
          e = Math.min(e, x + amount - used - 1); used += e - x + 1;
        }
        out.push([x, e]); x = e + 1;
      }
    }
    return done(sq.length, 0);
    function done(i, x){ return {portion: Q.normalize(out), rest: x ? [[x, sq[i][1]]].concat(sq.slice(i + 1)) : []}; }
  }
  /* how many units a set holds (ayahs, or distinct pages, rub, ...) */
  function units(set, unit, cuts){
    if (unit === "ayah") return Q.count(set);
    const list = startList(unit, cuts), keys = new Set(); if (!list) return 0;
    for (const [a, b] of Q.normalize(set)){ let x = a; while (x <= b){ const k = at(list, x); keys.add(k); x = lastOf(list, k) + 1; } }
    return keys.size;
  }
  /* effort in pages: each page counts for the share of it in the set. With len (characters per ayah, index g - 1) the share is by
     length; without it, by ayahs (an approximation, labelled as such by the callers). */
  function pages(set, len){
    let total = 0; const L = Array.isArray(len) && len.length === Q.TOTAL ? len : null;
    for (const [a, b] of Q.normalize(set)){ let x = a;
      while (x <= b){ const k = at(Q.PAGE_START, x), p0 = Q.PAGE_START[k], p1 = lastOf(Q.PAGE_START, k), e = Math.min(b, p1);
        if (L){ let have = 0, all = 0; for (let g = p0; g <= p1; g++){ all += L[g - 1] || 0; if (g >= x && g <= e) have += L[g - 1] || 0; } total += all ? have / all : (e - x + 1) / (p1 - p0 + 1); }
        else total += (e - x + 1) / (p1 - p0 + 1);
        x = e + 1; } }
    return Math.round(total * 100) / 100;
  }
  /* how many sessions a set takes at `amount` units each */
  function sessionsFor(set, unit, amount, o){ let sq = sequence(set, o && o.order), n = 0; while (sq.length && n < 1e5){ sq = take(sq, unit, amount, o).rest; n++; } return n; }

  /* ---------- plan records (qplans/<id>) ---------- */
  function cleanGaps(g){ if (!Array.isArray(g)) return null; const out = g.slice(0, 60).filter(x => intIn(x, 1, 365)); return out.length ? out : null; }
  /* a stored or imported plan: a consistent record with only known fields, or null. id: the record's key (the key wins). */
  function cleanPlan(r, id){
    if (!isObj(r)) return null;
    const key = id === undefined ? r.id : id, track = r.track;
    if (typeof key !== "string" || !PID_RE.test(key) || !TRACKS.includes(track) || !okDay(r.start) || !UNITS.includes(r.unit) || !intIn(r.amount, 1, Q.TOTAL)) return null;
    const days = Array.isArray(r.days) ? [...new Set(r.days.filter(d => intIn(d, 0, 6)))].sort() : [];
    if (!days.length) return null;
    const out = {v: 1, id: key, track, unit: r.unit, amount: r.amount, days, start: r.start, state: STATES.includes(r.state) ? r.state : "active"};
    if (track === "sabqi"){
      out.mem = []; out.gaps = cleanGaps(r.gaps); if (!out.gaps) return null;
      out.queue = (Array.isArray(r.queue) ? r.queue.slice(0, 500) : []).filter(x => isObj(x) && okDay(x.since) && Q.normalize(x.r).length)
        .map(x => Object.assign({r: Q.normalize(x.r), since: x.since}, cleanGaps(x.g) ? {g: cleanGaps(x.g)} : {}));
    } else {
      out.mem = Q.normalize(r.mem); if (!out.mem.length) return null;
      if (track === "manzil"){ if (r.inv === true) out.inv = true; out.cycle = intIn(r.cycle, 1, 1e5) ? r.cycle : 1; if (r.repeat === false) out.repeat = false; }
      if (track === "sabaq"){ if (intIn(r.reps, 1, 100)) out.reps = r.reps; if (typeof r.link === "string" && PID_RE.test(r.link)) out.link = r.link; }
    }
    if (r.unit === "cut"){ const c = Array.isArray(r.cuts) ? [...new Set(r.cuts.slice(0, 700).filter(okG))].sort((a, b) => a - b) : []; if (!c.length) return null; out.cuts = c; }
    out.order = r.order === "reverse" ? "reverse" : "forward";
    if (r.brk === true) out.brk = true;
    if (Array.isArray(r.off)){ const off = [...new Set(r.off.filter(okDay))].sort().slice(-400); if (off.length) out.off = off; }
    if (okDay(r.end) && r.end >= r.start) out.end = r.end;
    if (isObj(r.lite) && okDay(r.lite.from) && okDay(r.lite.to) && r.lite.from <= r.lite.to && intIn(r.lite.amount, 1, Q.TOTAL)) out.lite = {from: r.lite.from, to: r.lite.to, amount: r.lite.amount};
    if (typeof r.min === "number" && Number.isFinite(r.min) && r.min >= 1 && r.min <= 600) out.min = Math.round(r.min);
    if (typeof r.title === "string" && r.title.trim()) out.title = r.title.trim().slice(0, 80).trim();
    out.rev = intIn(r.rev, 1, 1e6) ? r.rev : 1; out.at = ms(r.at); out.l = ms(r.l) || out.at;
    return out;
  }

  /* ---------- state derived from the records ---------- */
  const eligible = (p, d) => p.state === "active" && d >= p.start && p.days.includes(weekday(d)) && !(p.off && p.off.includes(d));
  const amountOn = (p, d) => (p.lite && d >= p.lite.from && d <= p.lite.to ? p.lite.amount : p.amount);
  /* the plan's own sessions, consistent and in order (day, creation, id) */
  function mine(p, sessions){
    const list = Array.isArray(sessions) ? sessions : isObj(sessions) ? Object.keys(sessions).map(k => Q.cleanSession(sessions[k], k)) : [];
    return list.filter(s => s && s.plan === p.id).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at || (a.id < b.id ? -1 : 1)));
  }
  /* what the plan works through now: sabaq skips what is already declared memorized; manzil with inv keeps only what is */
  function material(p, inv){
    if (p.track === "sabqi") return Q.union(...p.queue.map(x => x.r));
    return p.track === "sabaq" ? Q.subtract(p.mem, inv) : p.inv ? Q.intersect(p.mem, inv) : p.mem;
  }
  /* a consolidation item's reviews: a review is complete when the passages confirmed since the previous one cover the item */
  function itemState(p, it, list){
    const gaps = it.g || p.gaps; let n = 0, last = null, acc = [];
    for (const s of list){ if (s.day < it.since) continue; acc = Q.union(acc, Q.intersect(s.done, it.r)); if (Q.contains(acc, it.r)){ n++; last = s.day; acc = []; } }
    const done = n >= gaps.length;
    return {r: it.r, since: it.since, gaps, n, need: gaps.length, last, part: acc, open: Q.subtract(it.r, acc), done, due: done ? null : addDays(n ? last : it.since, gaps[n])};
  }
  /* progress from confirmed work only. ctx: {sessions, inv} */
  function progress(p, ctx){
    const c = ctx || {}, list = mine(p, c.sessions), eff = material(p, c.inv);
    if (p.track === "sabqi"){ const items = p.queue.map(it => itemState(p, it, list)); return {track: p.track, eff, items, open: items.filter(i => !i.done), sessions: list}; }
    const cyc = p.track === "manzil" ? p.cycle : 1;
    const inCycle = list.filter(s => p.track !== "manzil" || (s.cyc || 1) === cyc);
    const covered = Q.intersect(Q.union(...inCycle.map(s => s.done)), eff), remaining = Q.subtract(eff, covered);
    const full = eff.length > 0 && !remaining.length;
    const out = {track: p.track, eff, covered, remaining, cycle: cyc, complete: full, sessions: list};
    if (p.track === "manzil" && full && p.repeat !== false){ out.cycle = cyc + 1; out.remaining = eff; out.covered = []; out.complete = false; out.advance = true; }
    if (p.track === "sabaq") out.held = Q.intersect(p.mem, c.inv);
    return out;
  }

  /* ---------- the forecast: the sessions ahead, assuming each one is completed as planned ---------- */
  /* opt: {from (default ctx.today), days (horizon, default 60, at most 3700), limit (sessions, default 2000), slots (default true:
     a session record already made for a day takes that day's place and its passages are reserved)} */
  function forecast(p, ctx, opt){
    const c = ctx || {}, o = opt || {}, from = o.from || c.today, days = Math.min(o.days || 60, 3700), limit = Math.min(o.limit || 2000, 5000);
    if (!okDay(from)) return [];
    const st = progress(p, c), out = [], byDay = new Map();
    if (o.slots !== false) st.sessions.filter(s => s.day >= from).forEach(s => { if (!byDay.has(s.day)) byDay.set(s.day, []); byDay.get(s.day).push(s); });
    const recs = (d, extra) => byDay.get(d).map(s => Object.assign({id: s.id, day: d, ranges: s.ranges, done: s.done, open: Q.subtract(s.ranges, s.done), rec: true}, s.cyc ? {cyc: s.cyc} : {}, extra || {}));
    if (p.track === "sabqi"){
      const items = st.items.map(i => Object.assign({}, i));
      for (let k = 0, d = from; k < days && out.length < limit; k++, d = addDays(d, 1)){
        if (byDay.has(d)){ const r = recs(d); out.push(...r); const got = Q.union(...r.map(s => s.ranges)); items.forEach(i => { if (!i.done && i.due <= d && Q.overlaps(i.open, got)) review(i, d); }); continue; }
        if (!eligible(p, d)) continue;
        const due = items.filter(i => !i.done && i.due <= d).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.since < b.since ? -1 : a.since > b.since ? 1 : a.r[0][0] - b.r[0][0]));
        if (!due.length) continue;
        const cap = amountOn(p, d), pick = []; let set = [];
        for (const i of due){ const next = Q.union(set, i.open); if (pick.length && units(next, p.unit, p.cuts) > cap) break; pick.push(i); set = next; }
        out.push({id: sid(p.id, d), day: d, ranges: set, items: pick.map(i => ({r: i.r, n: i.n + 1, need: i.need})), over: units(set, p.unit, p.cuts) > cap, rec: false});
        pick.forEach(i => review(i, d));
      }
      return out;
    }
    let rem = st.remaining, cyc = st.cycle;
    byDay.forEach(list => list.forEach(s => { rem = Q.subtract(rem, s.ranges); }));
    for (let k = 0, d = from; k < days && out.length < limit; k++, d = addDays(d, 1)){
      if (byDay.has(d)){ out.push(...recs(d)); continue; }
      if (!eligible(p, d)) continue;
      if (!rem.length){ if (p.track === "manzil" && p.repeat !== false && st.eff.length){ cyc++; rem = st.eff; } else break; }
      const {portion} = take(sequence(rem, p.order), p.unit, amountOn(p, d), p);
      const s = {id: sid(p.id, d), day: d, ranges: portion, rec: false}; if (p.track === "manzil") s.cyc = cyc;
      out.push(s); rem = Q.subtract(rem, portion);
    }
    return out;
    function review(i, d){ i.n++; i.last = d; i.part = []; i.open = i.r; i.done = i.n >= i.need; i.due = i.done ? null : addDays(d, i.gaps[i.n]); }
  }

  /* a summary for one plan: what is confirmed, what is left, the next session and the projected end of the current pass */
  function status(p, ctx){
    const c = ctx || {}, st = progress(p, c), today = c.today;
    const fc = okDay(today) ? forecast(p, c, {days: 3700, limit: 5000}) : [];
    const pass = p.track === "manzil" ? fc.filter(s => (s.cyc || st.cycle) === st.cycle) : fc;
    const out = {id: p.id, track: p.track, state: p.state, next: fc.find(s => !s.rec || s.open.length) || null, eff: Q.count(st.eff)};
    if (p.track === "sabqi"){
      out.items = st.items.length; out.open = st.open.length; out.overdue = st.open.filter(i => i.due < today).length;
      return out;
    }
    Object.assign(out, {cycle: st.cycle, covered: Q.count(st.covered), remaining: Q.count(st.remaining), complete: st.complete,
      left: pass.filter(s => !s.rec || s.open.length).length, end: pass.length ? pass[pass.length - 1].day : null});
    if (p.end) out.late = !!out.end && out.end > p.end;
    /* eligible days in the last 30 before today with no confirmed passage: a fact for the person, never a penalty */
    if (okDay(today)){ let missed = 0; const conf = new Set(st.sessions.filter(s => s.done.length).map(s => s.day));
      for (let k = 1; k <= 30; k++){ const d = addDays(today, -k); if (eligible(p, d) && !conf.has(d)) missed++; } out.missed = missed; }
    if (p.track === "sabaq") out.held = Q.count(st.held);
    return out;
  }

  /* the session record for day d (to be saved through the app's session write): the plan's portion for that day, or the open
     session already there. opt: {amount (a lighter or heavier day), extra (another session once the day's is done), force
     (a day that is not a planned day), now (ms)} */
  function materialize(p, ctx, d, opt){
    const c = ctx || {}, o = opt || {}; if (!okDay(d) || p.state !== "active") return null;
    const list = mine(p, c.sessions).filter(s => s.day === d), open = list.find(s => s.status !== "done");
    if (open) return open;
    if (list.length && !o.extra) return null;
    if (!eligible(p, d) && !o.force) return null;
    const q = Object.assign({}, p, {days: [0, 1, 2, 3, 4, 5, 6], off: undefined, start: d < p.start ? d : p.start,
      lite: intIn(o.amount, 1, Q.TOTAL) ? {from: d, to: d, amount: o.amount} : p.lite});
    /* the day's finished sessions count as confirmed work, not as the day's place, so an extra session takes the next portion */
    const first = forecast(q, c, {from: d, days: 1, slots: false})[0];
    if (!first || !first.ranges.length) return null;
    const now = ms(o.now);
    const rec = {v: 1, id: sid(p.id, d, list.length + 1), day: d, kind: KIND[p.track], ranges: first.ranges, done: [], status: "planned", plan: p.id, at: now, l: now};
    if (p.track === "manzil") rec.cyc = first.cyc;
    return rec;
  }
  /* after a session of the plan was confirmed: the plan to store, or null when nothing changes. A manzil cycle advances only
     here, and only when the confirmed passages of the cycle cover the material. */
  function afterConfirm(p, ctx, now){
    if (p.track !== "manzil" || p.repeat === false) return null;
    const st = progress(p, ctx); if (!st.advance) return null;
    return Object.assign({}, p, {cycle: p.cycle + 1, l: ms(now) || p.l});
  }

  /* ---------- several plans ---------- */
  /* pairs of plans whose current material overlaps. same: the same track twice (redundant, created only when the person accepts
     it); intended: consolidation and long-term revision of the same passage (explained, allowed); mixed: new memorization of a
     passage that is also being revised or consolidated (most likely a mistake) */
  function overlaps(plans, inv){
    const act = plans.filter(p => p && p.state !== "ended"), out = [];
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++){
      const a = act[i], b = act[j], set = Q.intersect(material(a, inv), material(b, inv)); if (!set.length) continue;
      const t = [a.track, b.track].sort().join("+");
      out.push({a: a.id, b: b.id, set, ayahs: Q.count(set), kind: a.track === b.track ? "same" : t === "manzil+sabqi" ? "intended" : "mixed"});
    }
    return out;
  }
  /* the combined load per day: [{day, ayahs, pages, min, plans: [{id, track, ayahs, pages}]}]. min is an estimate (see rate) */
  function load(plans, ctx, opt){
    const c = ctx || {}, o = opt || {}, days = Math.min(o.days || 14, 400), map = new Map();
    for (let k = 0; k < days; k++) map.set(addDays(c.today, k), {day: addDays(c.today, k), ayahs: 0, pages: 0, min: 0, plans: []});
    plans.filter(p => p && p.state === "active").forEach(p => {
      const r = rate(p.track, c);
      forecast(p, c, {days}).forEach(s => { const e = map.get(s.day); if (!e) return; const set = s.rec ? s.open : s.ranges, n = Q.count(set), pg = pages(set, c.len);
        e.ayahs += n; e.pages = Math.round((e.pages + pg) * 100) / 100; e.min += Math.round(pg * r.min); e.plans.push({id: p.id, track: p.track, session: s.id, ayahs: n, pages: pg}); });
    });
    return [...map.values()];
  }
  /* today's work across plans, new memorization last and revision first when time is short (al-Qasim p.37) */
  function day(plans, ctx, d){
    const c = ctx || {}, k = d || c.today, out = [], from = okDay(c.today) && k > c.today ? c.today : k;
    /* a later day is simulated from today, so it gets the portion it will really have */
    plans.filter(p => p && p.state === "active").forEach(p => forecast(p, c, {from, days: between(from, k) + 1}).filter(s => s.day === k).forEach(s => out.push(Object.assign({plan: p.id, track: p.track}, s))));
    const order = {sabqi: 0, manzil: 1, sabaq: 2};
    return out.sort((a, b) => order[a.track] - order[b.track]);
  }

  /* ---------- planning helpers ---------- */
  /* minutes per page: the person's own median after enough timed sessions of that kind, otherwise the labelled default */
  function rate(track, ctx){
    const c = ctx || {}, kind = KIND[track], list = (Array.isArray(c.sessions) ? c.sessions : []).filter(s => s && s.kind === kind && s.done && s.done.length && typeof s.min === "number" && s.min > 0);
    const per = list.map(s => ({m: s.min, p: pages(s.done, c.len)})).filter(x => x.p >= 0.05).map(x => x.m / x.p).sort((a, b) => a - b);
    if (per.length >= METHOD.timedSessions){ const m = per.length % 2 ? per[(per.length - 1) / 2] : (per[per.length / 2 - 1] + per[per.length / 2]) / 2; return {min: Math.round(m * 10) / 10, basis: "personal", n: per.length, estimate: true}; }
    return {min: METHOD.rates[track], basis: "default", n: per.length, estimate: true};
  }
  /* the number of planned days from start to end (both included) */
  function planDays(p, start, end){ let n = 0; for (let d = start; d <= end && n < 1e5; d = addDays(d, 1)) if (p.days.includes(weekday(d)) && !(p.off && p.off.includes(d))) n++; return n; }
  /* the smallest daily amount that finishes `set` by `end`: {amount, sessions, end} or {error} */
  function byDuration(set, o){
    const unit = o.unit || "page", s = Q.normalize(set), start = o.start, end = o.end, days = o.days || [0, 1, 2, 3, 4, 5, 6];
    if (!s.length) return {error: "no-material"};
    if (!okDay(start) || !okDay(end)) return {error: "bad-dates"};
    if (end < start) return {error: "end-before-start"};
    const p = {days, off: o.off}, n = planDays(p, start, end);
    if (!n) return {error: "no-planned-days"};
    const total = units(s, unit, o.cuts); let lo = 1, hi = Math.max(1, total);
    while (lo < hi){ const mid = (lo + hi) >> 1; if (sessionsFor(s, unit, mid, o) <= n) hi = mid; else lo = mid + 1; }
    const sessions = sessionsFor(s, unit, lo, o); let last = start, k = 0;
    for (let d = start; k < sessions; d = addDays(d, 1)) if (p.days.includes(weekday(d)) && !(p.off && p.off.includes(d))){ k++; last = d; }
    return {amount: lo, unit, sessions, end: last, planned: n};
  }
  /* what fits in `minutes` a session: an estimate, always labelled with its basis */
  function byTime(minutes, track, ctx, set){
    const r = rate(track, ctx); if (!(minutes > 0)) return {error: "no-time"};
    const pg = Math.floor(minutes / r.min * 100) / 100, s = Q.normalize(set);
    if (pg >= 1) return {unit: "page", amount: Math.floor(pg), pages: pg, rate: r};
    const perPage = s.length ? Q.count(s) / Math.max(pages(s), 0.01) : Q.TOTAL / Q.PAGE_START.length;
    return {unit: "ayah", amount: Math.max(1, Math.floor(pg * perPage)), pages: pg, rate: r, small: pg * perPage < 1};
  }
  /* al-Qasim's daily revision while memorizing (pp.44-45), from how far memorization reaches backwards from an-Nas: the lowest
     surah number in the inventory that is part of an unbroken run ending at an-Nas. 0 when an-Nas is not held. */
  function qasimJuzPerDay(inv){
    const s = Q.normalize(inv), last = s[s.length - 1]; if (!last || last[1] !== Q.TOTAL) return 0;
    const reach = surOf(last[0]) + (Q.sa(last[0])[1] === 1 ? 0 : 1); if (reach > 114) return 0;
    for (const [upTo, j] of QASIM_RATE) if (reach >= upTo) return j;
    return 3;
  }
  /* the same as a manzil workload: half a juz is one hizb */
  function qasimManzil(inv){ const j = qasimJuzPerDay(inv); return j ? {unit: "hizb", amount: j * 2, juz: j} : null; }
  /* the seven weekly portions (al-Qasim pp.50-51): cut points for a manzil plan over the whole Quran */
  const weeklyCuts = () => WEEKLY.map(s => Q.SURAH_START[s - 1]);
  /* consolidation schedules: gaps({days: 5}) = review daily for 5 days; gaps({days: 30, every: 3}) = every 3rd day for 30 days */
  function gaps(o){ const d = o && intIn(o.days, 1, 365) ? o.days : 5, e = o && intIn(o.every, 1, 60) ? o.every : 1; return Array.from({length: Math.max(1, Math.floor(d / e))}, () => e); }

  /* checks before a plan is saved: {errors, warnings}, each an array of {code, n?}. others: the other plans */
  function check(p, ctx, others){
    const c = ctx || {}, errors = [], warnings = [];
    if (!p) return {errors: [{code: "invalid"}], warnings};
    const eff = material(p, c.inv);
    if (p.track === "sabqi"){ if (!p.queue.length) warnings.push({code: "empty-queue"}); }
    else if (!eff.length) errors.push({code: p.track === "sabaq" ? "all-held" : "none-held"});
    if (p.end && okDay(c.today) && p.end < c.today) errors.push({code: "end-passed"});
    else if (p.end && !planDays(p, okDay(c.today) && c.today > p.start ? c.today : p.start, p.end)) errors.push({code: "no-planned-days"});
    if (p.track === "sabaq" && Q.count(Q.intersect(p.mem, c.inv))) warnings.push({code: "held-excluded", n: Q.count(Q.intersect(p.mem, c.inv))});
    if (p.track === "manzil" && !p.inv){ const out = Q.count(Q.subtract(p.mem, c.inv)); if (out) warnings.push({code: "not-held", n: out}); }
    if (!errors.length && okDay(c.today)){
      const fc = forecast(p, c, {days: 3700, limit: 5000}).filter(s => !s.rec), big = Math.max(0, ...fc.map(s => pages(s.ranges, c.len)));
      if (p.track === "sabaq" && big > METHOD.sabaq.maxPages) warnings.push({code: "sabaq-over-max", n: big});
      if (p.track === "manzil" && big > METHOD.manzil.maxPages) warnings.push({code: "manzil-over-max", n: big});
      const pass = p.track === "manzil" ? fc.filter(s => s.cyc === (fc[0] && fc[0].cyc)) : fc;
      if (p.end && pass.length && pass[pass.length - 1].day > p.end) warnings.push({code: "end-not-met", n: pass.length});
      /* not finished within the ten-year horizon of the forecast */
      if (p.track !== "sabqi" && pass.length < sessionsFor(progress(p, c).remaining, p.unit, p.amount, p)) warnings.push({code: "very-long"});
    }
    (others || []).filter(o => o && o.id !== p.id).length && overlaps([p].concat(others.filter(o => o && o.id !== p.id)), c.inv).filter(x => x.a === p.id || x.b === p.id)
      .forEach(x => warnings.push({code: "overlap-" + x.kind, n: x.ayahs, with: x.a === p.id ? x.b : x.a}));
    const heavy = load([p].concat((others || []).filter(o => o && o.id !== p.id)), c, {days: 14}).filter(e => e.pages > METHOD.heavyPages);
    if (heavy.length) warnings.push({code: "heavy-day", n: heavy.length});
    return {errors, warnings};
  }

  /* ---------- replanning ---------- */
  /* what changes if `next` replaces `cur` (null for a new plan): history is never touched. keep: sessions with confirmed work or
     on an earlier day; drop: today's and later sessions with nothing confirmed whose passages no longer match */
  function preview(cur, next, ctx, others){
    const c = ctx || {}, chk = check(next, c, others), today = c.today;
    const list = cur ? mine(cur, c.sessions) : [], empty = new Set(list.filter(s => !s.done.length && s.day >= today).map(s => s.id));
    /* today's and later sessions with nothing confirmed are planned again under the new settings */
    const c2 = Object.assign({}, c, {sessions: (Array.isArray(c.sessions) ? c.sessions : []).filter(s => !(s && empty.has(s.id)))});
    const fcAfter = next && !chk.errors.length ? forecast(next, c2, {days: 3700, limit: 5000}) : [];
    const out = {errors: chk.errors, warnings: chk.warnings, keep: [], drop: [], after: summary(fcAfter, next)};
    if (!cur) return out;
    out.before = summary(forecast(cur, c, {days: 3700, limit: 5000}), cur);
    const virt = new Map(fcAfter.filter(s => !s.rec).map(s => [s.day, s]));
    list.forEach(s => { if (!empty.has(s.id)) return out.keep.push(s.id); const v = virt.get(s.day); (v && Q.equals(v.ranges, s.ranges) ? out.keep : out.drop).push(s.id); });
    if (next && next.track !== "sabqi"){ const conf = Q.union(...list.map(s => s.done)); out.outside = Q.count(Q.subtract(conf, material(next, c.inv))); }
    if (next && cur.track === "manzil"){ const a = progress(cur, c), b = progress(next, c); out.cycle = {from: a.cycle, to: b.cycle, completes: !!b.advance && !a.advance}; }
    return out;
    function summary(fc, p){ if (!p) return null; const left = fc.filter(s => !s.rec || s.open.length); const cyc = left[0] && left[0].cyc;
      const pass = p.track === "manzil" ? left.filter(s => s.cyc === cyc) : left; return {sessions: pass.length, end: pass.length ? pass[pass.length - 1].day : null, first: left[0] || null}; }
  }
  /* candidate plans after missed days; each goes through preview() before it is saved. mode: "continue" (the default: the first
     unfinished portion on the next planned day, the amount unchanged), "redistribute" (keep the end date, within
     METHOD.recoverFactor), "lighten" ({days, amount}), "reschedule" ({start}), "pause" */
  function recover(p, ctx, mode, opt){
    const c = ctx || {}, o = opt || {}, today = c.today, q = Object.assign({}, p);
    if (mode === "pause") return Object.assign(q, {state: "paused"});
    if (mode === "lighten"){ const n = intIn(o.days, 1, 60) ? o.days : 7; return Object.assign(q, {lite: {from: today, to: addDays(today, n - 1), amount: intIn(o.amount, 1, Q.TOTAL) ? o.amount : Math.max(1, Math.ceil(p.amount / 2))}}); }
    if (mode === "reschedule"){ const s = okDay(o.start) && o.start >= today ? o.start : today; if (p.end) q.end = addDays(p.end, Math.max(0, between(today, s))); q.start = s > p.start ? s : p.start; return q; }
    if (mode === "redistribute" && p.end && p.track !== "sabqi"){
      const st = progress(p, c), r = byDuration(st.remaining, {unit: p.unit, start: today, end: p.end, days: p.days, off: p.off, cuts: p.cuts, order: p.order, brk: p.brk});
      const cap = Math.max(p.amount, Math.floor(p.amount * METHOD.recoverFactor));
      if (!r.error) q.amount = Math.min(Math.max(r.amount, p.amount), cap);
      return q;
    }
    return q;
  }

  /* ---------- consolidation queue and feedback ---------- */
  /* add passages to a consolidation plan's queue (pure). A passage already waiting with an unfinished schedule is not added twice. */
  function enqueue(p, items, ctx){
    if (!p || p.track !== "sabqi") return p;
    const st = progress(p, ctx), q = p.queue.slice(), open = st.items.filter(i => !i.done);
    (Array.isArray(items) ? items : []).forEach(x => { const r = Q.normalize(x && x.r), since = x && okDay(x.since) ? x.since : ctx && ctx.today; if (!r.length || !okDay(since)) return;
      if (open.some(i => Q.contains(i.r, r)) || q.some(i => Q.equals(i.r, r) && i.since === since)) return;
      q.push(Object.assign({r, since}, cleanGaps(x.g) ? {g: cleanGaps(x.g)} : {})); });
    return q.length === p.queue.length ? p : Object.assign({}, p, {queue: q.slice(-500)});
  }
  /* suggestions from the person's own feedback in the last `days` days (default 14): never applied by themselves, never a score.
     "يحتاج تثبيت" -> a short extra round (METHOD.firmUpGaps); "أحتاج مراجعته مرة أخرى" -> the consolidation plan's full schedule;
     a mark "نسيان" or "تشابه آيات" -> that exact passage, short round. Passages already waiting in the queue are left out. */
  function suggest(ctx, sabqi, opt){
    const c = ctx || {}, o = opt || {}, since = addDays(c.today, -(intIn(o.days, 1, 365) ? o.days : 14)), out = [];
    const waiting = sabqi ? progress(sabqi, c).items.filter(i => !i.done).map(i => i.r) : [];
    const list = (Array.isArray(c.sessions) ? c.sessions : []).filter(s => s && s.day >= since && s.day <= c.today && s.done && s.done.length);
    for (const s of list){
      const add = (r, reason, g) => { r = Q.normalize(r); if (!r.length || waiting.some(w => Q.contains(w, r)) || out.some(x => Q.equals(x.r, r))) return; out.push({r, reason, session: s.id, day: s.day, g}); };
      if (s.fb === "again") add(s.done, "again", (sabqi ? sabqi.gaps : METHOD.sabqi.gaps).slice());
      else if (s.fb === "firm-up") add(s.done, "firm-up", METHOD.firmUpGaps.slice());
      (s.marks || []).filter(m => m.tag === "forgot" || m.tag === "similar").forEach(m => add(m.r, m.tag, METHOD.firmUpGaps.slice()));
    }
    return out;
  }

  const api = {TRACKS, KIND, UNITS, STATES, METHOD, WEEKLY, QASIM_RATE,
    okDay, addDays, weekday, between, sid, sequence, take, units, pages, sessionsFor,
    cleanPlan, material, progress, forecast, status, materialize, afterConfirm, overlaps, load, day, rate,
    byDuration, byTime, qasimJuzPerDay, qasimManzil, weeklyCuts, gaps, check, preview, recover, enqueue, suggest};
  [TRACKS, UNITS, STATES, WEEKLY, QASIM_RATE, METHOD.firmUpGaps, METHOD.sabaq.days, METHOD.sabaq.src, METHOD.sabqi.gaps, METHOD.sabqi.src, METHOD.manzil.src].forEach(Object.freeze);
  QASIM_RATE.forEach(Object.freeze); Object.freeze(KIND); Object.freeze(api);
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiPlan = api;
})(typeof window !== "undefined" ? window : this);
