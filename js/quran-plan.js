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
  const PID_RE = /^[A-Za-z0-9_-]{1,40}$/, QUEUE_MAX = 500;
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
      const raw = Array.isArray(r.queue) ? r.queue : [];
      if (raw.length > QUEUE_MAX * 4) return null;
      out.queue = raw.filter(x => isObj(x) && okDay(x.since) && Q.normalize(x.r).length)
        .map(x => Object.assign({r: Q.normalize(x.r), since: x.since}, cleanGaps(x.g) ? {g: cleanGaps(x.g)} : {}));
      /* more valid items than a queue holds: the plan is refused (and counted on import), never cut short */
      if (out.queue.length > QUEUE_MAX) return null;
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
  /* the amount a session was made at on purpose (a lighter or heavier day): honoured while the plan keeps the same unit */
  const amtOf = (p, s) => (s && s.amt && s.amt.unit === p.unit ? s.amt.n : null);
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
  /* a consolidation item's scheduled reviews. Review n is due gaps[n] days after the previous completed review (the first one after
     `since`). It is complete when the passages confirmed on or after its due day cover the item, across one or several days.
     Confirmations before the due day, the item's own day and further sessions on the day a review completed included, are extra
     practice: counted in `extra`, never as a scheduled review, so the intervals always hold. */
  function itemState(p, it, list){
    const gaps = it.g || p.gaps; let n = 0, last = null, acc = [], extra = 0, due = addDays(it.since, gaps[0]);
    for (const s of list){
      if (n >= gaps.length) break;
      const got = Q.intersect(s.done, it.r); if (!got.length || s.day < it.since) continue;
      if (s.day < due){ extra++; continue; }
      acc = Q.union(acc, got);
      if (Q.contains(acc, it.r)){ n++; last = s.day; acc = []; due = n < gaps.length ? addDays(last, gaps[n]) : null; }
    }
    const done = n >= gaps.length;
    return {r: it.r, since: it.since, gaps, n, need: gaps.length, last, part: acc, open: Q.subtract(it.r, acc), done, due: done ? null : due, extra};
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
  /* One allocation rule, used by the forecast, by materialize and by stale: days are walked in order and each planned day takes
     the next portion of the earliest unconfirmed material. Only sessions with confirmed passages hold their day and their passages.
     An empty session is a proposal: it holds nothing, and it is shown in its day's place only while it still equals what the rule
     gives that day (otherwise it is stale, and the app replans it). The day's first empty session sets the day's amount when it was
     made at an amount chosen on purpose (amt): that day is allocated at that amount, whether or not the session still matches.
     An open extra session (an empty session on a day whose sessions with confirmed work are all done) is shown after them with
     the rule's next portion at its amount, as allocate gives it, and counted as completed for the days after it. Like the cleanup
     (tidy), it counts only while it holds that portion or was made at an amount chosen on purpose.
     opt: {from (default ctx.today), days (horizon, default 60, at most 3700), limit (sessions, default 2000), force (a day that is
     planned for this call), amt ({day, n}: another amount that day), free (a day whose finished sessions do not hold it, for an
     extra session), bare (never show an empty session in place of a proposal)} */
  function forecast(p, ctx, opt){
    const c = ctx || {}, o = opt || {}, from = o.from || c.today, days = Math.min(o.days || 60, 3700), limit = Math.min(o.limit || 2000, 5000);
    if (!okDay(from)) return [];
    const st = progress(p, c), out = [], byDay = new Map(), tent = new Map(), own = new Map();
    st.sessions.filter(s => s.day >= from).forEach(s => {
      if (!s.done.length){ tent.set(s.id, s); if (!own.has(s.day)) own.set(s.day, amtOf(p, s)); return; }
      if (o.free === s.day && s.status === "done") return;
      if (!byDay.has(s.day)) byDay.set(s.day, []); byDay.get(s.day).push(s);
    });
    /* the day's open extra session, by day */
    const more = new Map();
    if (p.state === "active") byDay.forEach((list, d) => { const e = list.every(s => s.status === "done") && st.sessions.find(s => s.day === d && s.status !== "done"); if (e) more.set(d, e); });
    const ok = d => eligible(p, d) || (d === o.force && p.state === "active");
    const amt = d => (o.amt && o.amt.day === d ? o.amt.n : own.get(d) || amountOn(p, d));
    const rec = (s, extra) => Object.assign({id: s.id, day: s.day, ranges: s.ranges, done: s.done, open: Q.subtract(s.ranges, s.done), rec: true}, s.cyc ? {cyc: s.cyc} : {}, extra || {});
    const emit = v => { const e = !o.bare && tent.get(v.id); out.push(e && same(e, v, p) ? rec(e, v.items ? {items: v.items} : null) : v); };
    if (p.track === "sabqi"){
      const items = st.items.map(i => Object.assign({}, i));
      /* the day's portion: the open part of each due item in turn, at most the day's amount in the plan's unit (a large item is
         split over days). {v, due} or null */
      const pick = (d, id) => {
        const due = items.filter(i => !i.done && i.due <= d).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.since < b.since ? -1 : a.since > b.since ? 1 : a.r[0][0] - b.r[0][0]));
        if (!due.length) return null;
        let seq = [], seen = [];
        for (const i of due){ const part = Q.subtract(i.open, seen); if (part.length){ seq = seq.concat(part); seen = Q.union(seen, part); } }
        const {portion} = take(seq, p.unit, amt(d), p);
        if (!portion.length) return null;
        const got = due.filter(i => Q.overlaps(i.r, portion)).map(i => ({r: i.r, n: i.n + 1, need: i.need, part: !Q.contains(Q.union(i.part, Q.intersect(portion, i.r)), i.r)}));
        return {v: {id, day: d, ranges: portion, items: got, rec: false}, due};
      };
      for (let k = 0, d = from; k < days && out.length < limit; k++, d = addDays(d, 1)){
        /* a session with confirmed work counts for exactly what it holds, as if completed; then the day's open extra session */
        if (byDay.has(d)){ const r = byDay.get(d).map(s => rec(s)); out.push(...r); credit(items.filter(i => !i.done && i.due <= d), Q.union(...r.map(s => s.ranges)), d);
          const e = more.get(d), g = e && pick(d, e.id);
          if (g && (same(e, g.v, p) || amtOf(p, e))){ emit(g.v); credit(g.due, g.v.ranges, d); }
          continue; }
        if (!ok(d)) continue;
        const g = pick(d, sid(p.id, d));
        if (!g) continue;
        emit(g.v); credit(g.due, g.v.ranges, d);
      }
      return out;
    }
    /* passages held by sessions with confirmed work, per cycle (a session of another cycle holds nothing in this one) */
    const resv = new Map(), cy = s => (p.track === "manzil" ? s.cyc || 1 : 1);
    byDay.forEach(list => list.forEach(s => resv.set(cy(s), Q.union(resv.get(cy(s)) || [], s.ranges))));
    let cyc = st.cycle, rem = Q.subtract(st.remaining, resv.get(cyc) || []);
    for (let k = 0, d = from; k < days && out.length < limit; k++, d = addDays(d, 1)){
      if (byDay.has(d)){ out.push(...byDay.get(d).map(s => rec(s)));
        /* the day's open extra session: the rule's next portion (and cycle) at its amount, then counted as completed */
        const e = more.get(d);
        if (e){ let c2 = cyc, r2 = rem;
          if (!r2.length && p.track === "manzil" && p.repeat !== false && st.eff.length){ c2++; r2 = Q.subtract(st.eff, resv.get(c2) || []); }
          if (r2.length){ const {portion} = take(sequence(r2, p.order), p.unit, amt(d), p), v = {id: e.id, day: d, ranges: portion, rec: false};
            if (p.track === "manzil") v.cyc = c2;
            if (same(e, v, p) || amtOf(p, e)){ emit(v); cyc = c2; rem = Q.subtract(r2, portion); } } }
        continue; }
      if (!ok(d)) continue;
      if (!rem.length){ if (p.track === "manzil" && p.repeat !== false && st.eff.length){ cyc++; rem = Q.subtract(st.eff, resv.get(cyc) || []); if (!rem.length) continue; } else break; }
      const {portion} = take(sequence(rem, p.order), p.unit, amt(d), p);
      const s = {id: sid(p.id, d), day: d, ranges: portion, rec: false}; if (p.track === "manzil") s.cyc = cyc;
      emit(s); rem = Q.subtract(rem, portion);
    }
    return out;
    /* passages done on day d count towards each due item's current review; a review completes only when the item is covered */
    function credit(list, set, d){
      list.forEach(i => { i.part = Q.union(i.part, Q.intersect(set, i.r)); i.open = Q.subtract(i.r, i.part);
        if (!i.open.length){ i.n++; i.last = d; i.part = []; i.open = i.r; i.done = i.n >= i.need; i.due = i.done ? null : addDays(d, i.gaps[i.n]); } });
    }
  }
  /* a session record holds what the rule gives (same passages, and for revision the same cycle) */
  const same = (s, v, p) => Q.equals(s.ranges, v.ranges) && (p.track !== "manzil" || (s.cyc || 1) === (v.cyc || 1));
  /* the portion a new session of the plan gets on day d, by the forecast's rule: {ranges, cyc?, ...} or null. A day before today is
     simulated from that day, a later day from today. o: {force, amount, extra} */
  function allocate(p, ctx, d, o){
    const c = ctx || {}, opt = o || {}, today = okDay(c.today) ? c.today : d, from = d < today ? d : today;
    const fc = forecast(p, c, {from, days: between(from, d) + 1, limit: 5000, bare: true, force: opt.force ? d : null,
      amt: intIn(opt.amount, 1, Q.TOTAL) ? {day: d, n: opt.amount} : null, free: opt.extra ? d : null});
    return fc.find(s => s.day === d && !s.rec && s.ranges.length) || null;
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
     (a day that is not a planned day), now (ms)}. An amount other than the day's planned one is recorded on the session
     (amt: {n, unit}) and kept by later calls without an amount; the planned amount chosen again clears it. */
  function materialize(p, ctx, d, opt){
    const c = ctx || {}, o = opt || {}; if (!okDay(d) || p.state !== "active") return null;
    const all = mine(p, c.sessions), list = all.filter(s => s.day === d), open = list.find(s => s.status !== "done");
    if (open && open.done.length) return open; /* work in progress is never replanned */
    if (!open && list.length && !o.extra) return null;
    if (!open && !eligible(p, d) && !o.force) return null;
    /* the day's finished sessions do not hold the day, so an extra session takes the next portion */
    const want = intIn(o.amount, 1, Q.TOTAL) ? o.amount : null, kept = open ? amtOf(p, open) : null;
    const a = allocate(p, Object.assign({}, c, {sessions: all.filter(s => s !== open)}), d,
      {force: !!(o.force || open), amount: want || kept, extra: list.some(s => s.status === "done")});
    if (!a) return null;
    const now = ms(o.now), fix = want ? (want !== amountOn(p, d) ? {n: want, unit: p.unit} : null) : kept ? open.amt : null;
    /* an empty session made earlier is a proposal: kept when it still holds the day's portion at its amount, otherwise replanned
       under its id */
    if (open){
      if (same(open, a, p) && JSON.stringify(fix) === JSON.stringify(open.amt || null)) return open;
      const r = Object.assign({}, open, {ranges: a.ranges, l: now || open.l}, p.track === "manzil" ? {cyc: a.cyc} : {});
      if (fix) r.amt = fix; else delete r.amt;
      return r;
    }
    const rec = {v: 1, id: sid(p.id, d, list.length + 1), day: d, kind: KIND[p.track], ranges: a.ranges, done: [], status: "planned", plan: p.id, at: now, l: now};
    if (p.track === "manzil") rec.cyc = a.cyc;
    if (fix) rec.amt = fix;
    return rec;
  }
  /* the plan's empty sessions from today on that no longer hold what the rule gives their day (a confirmation, a correction or a
     change moved the allocation), and second open sessions on a day. A session made at an amount chosen on purpose is compared at
     that amount. o.any: a session on a day that is not a planned day was made on purpose and is kept while its passages agree
     (otherwise only today's) */
  function stale(p, ctx, o){
    const c = ctx || {}, today = c.today, out = []; if (!okDay(today)) return out;
    const all = mine(p, c.sessions);
    all.forEach((e, k) => {
      if (e.done.length || e.day < today) return;
      if (p.state !== "active") return void out.push(e.id);
      const day = all.filter(s => s.day === e.day && s !== e);
      if (day.some(s => s.status !== "done" && all.indexOf(s) < k)) return void out.push(e.id);
      const a = allocate(p, Object.assign({}, c, {sessions: all.filter(s => s !== e)}), e.day, {force: !!(o && o.any) || e.day === today, extra: day.some(s => s.status === "done"), amount: amtOf(p, e)});
      if (!a || !same(e, a, p)) out.push(e.id);
    });
    return out;
  }
  /* what the app does with the stale sessions: {drop: ids to remove, put: records to save}. A proposal is removed. A session made at
     an amount chosen on purpose is an intentional workload, not a stale proposal: while the plan is active and it is its day's open
     session, it is replanned at that amount under its id; it is removed only when nothing is left to give it. o: as stale, plus now */
  function tidy(p, ctx, o){
    const c = ctx || {}, all = mine(p, c.sessions), out = {drop: [], put: []};
    stale(p, c, o).forEach(id => {
      const e = all.find(s => s.id === id), r = amtOf(p, e) ? materialize(p, c, e.day, {now: o && o.now}) : null;
      if (!r || r.id !== id) out.drop.push(id); else if (JSON.stringify(r) !== JSON.stringify(e)) out.put.push(r);
    });
    return out;
  }
  /* after a session of the plan was confirmed: the plan to store, or null when nothing changes. A manzil cycle advances only
     here, and only when the confirmed passages of the cycle cover the material; cycles already covered by their own sessions (after a
     reopened cycle completes again) are counted on. */
  function afterConfirm(p, ctx, now){
    if (p.track !== "manzil" || p.repeat === false) return null;
    let q = p;
    for (let k = 0; k < 1000 && q.cycle < 1e5 && progress(q, ctx).advance; k++) q = Object.assign({}, q, {cycle: q.cycle + 1});
    return q === p ? null : Object.assign(q, {l: ms(now) || p.l});
  }
  /* after a correction took confirmed passages back from a session of cycle `cyc` (the app's confirm with replace): a cycle that was
     counted as complete reopens when the passages taken back are no longer confirmed by any other session of that cycle. Only a
     correction does this. The inventory changing later never reopens a cycle, and no session is changed. ctx holds the corrected
     session. Returns the plan to store, or null. */
  function afterCorrect(p, ctx, cyc, removed, now){
    if (p.track !== "manzil" || !(isInt(cyc) && cyc < p.cycle)) return null;
    const back = Q.intersect(Q.normalize(removed), p.mem); if (!back.length) return null;
    const still = Q.union(...mine(p, (ctx || {}).sessions).filter(s => (s.cyc || 1) === cyc).map(s => s.done));
    return Q.contains(still, back) ? null : Object.assign({}, p, {cycle: cyc, l: ms(now) || p.l});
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
    const total = Math.max(1, units(s, unit, o.cuts)), least = (cap, most) => { let lo = 1, hi = most; while (lo < hi){ const mid = (lo + hi) >> 1; if (sessionsFor(s, unit, mid, o) <= cap) hi = mid; else lo = mid + 1; } return lo; };
    const nth = k => { let last = start, j = 0; for (let d = start, g = 0; j < k && g < 1e5; d = addDays(d, 1), g++) if (p.days.includes(weekday(d)) && !(p.off && p.off.includes(d))){ j++; last = d; } return last; };
    /* some plans need a least number of sessions whatever the amount (with brk, one per surah): when that is more than the planned
       days, the target cannot be met. Say so, with the earliest end and the amount that reaches it; never present it as a fit. */
    const fewest = sessionsFor(s, unit, total, o);
    if (fewest > n){ const amount = least(fewest, total); return {error: "does-not-fit", amount, unit, sessions: fewest, planned: n, end: nth(fewest)}; }
    const amount = least(n, total), sessions = sessionsFor(s, unit, amount, o);
    return {amount, unit, sessions, end: nth(sessions), planned: n};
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
      const fc = forecast(p, c, {days: 3700, limit: 5000}), big = Math.max(0, ...fc.filter(s => !s.rec).map(s => pages(s.ranges, c.len)));
      if (p.track === "sabaq" && big > METHOD.sabaq.maxPages) warnings.push({code: "sabaq-over-max", n: big});
      if (p.track === "manzil" && big > METHOD.manzil.maxPages) warnings.push({code: "manzil-over-max", n: big});
      /* the current pass: sessions with work left (shown sessions included), of the current cycle */
      const st = progress(p, c), pass = fc.filter(s => (!s.rec || s.open.length) && (p.track !== "manzil" || (s.cyc || 1) === st.cycle));
      if (p.end && pass.length && pass[pass.length - 1].day > p.end) warnings.push({code: "end-not-met", n: pass.length});
      /* not finished within the ten-year horizon of the forecast */
      if (p.track !== "sabqi" && Q.subtract(st.remaining, Q.union(...pass.map(s => (s.rec ? s.open : s.ranges)))).length) warnings.push({code: "very-long"});
    }
    (others || []).filter(o => o && o.id !== p.id).length && overlaps([p].concat(others.filter(o => o && o.id !== p.id)), c.inv).filter(x => x.a === p.id || x.b === p.id)
      .forEach(x => warnings.push({code: "overlap-" + x.kind, n: x.ayahs, with: x.a === p.id ? x.b : x.a}));
    const heavy = load([p].concat((others || []).filter(o => o && o.id !== p.id)), c, {days: 14}).filter(e => e.pages > METHOD.heavyPages);
    if (heavy.length) warnings.push({code: "heavy-day", n: heavy.length});
    return {errors, warnings};
  }

  /* ---------- replanning ---------- */
  /* what changes if `next` replaces `cur` (null for a new plan): history is never touched. keep: sessions with confirmed work or
     on an earlier day, and empty ones that still hold what the new plan gives their day; drop: today's and later sessions with
     nothing confirmed that do not (stale under the new plan; only today's may stay on a day that is no longer planned) */
  function preview(cur, next, ctx, others){
    const c = ctx || {}, chk = check(next, c, others);
    const list = cur ? mine(cur, c.sessions) : [], drop = new Set(cur && next ? stale(next, c) : []);
    const fcAfter = next && !chk.errors.length ? forecast(next, c, {days: 3700, limit: 5000}) : [];
    const out = {errors: chk.errors, warnings: chk.warnings, keep: [], drop: [], after: summary(fcAfter, next)};
    if (!cur) return out;
    out.before = summary(forecast(cur, c, {days: 3700, limit: 5000}), cur);
    list.forEach(s => (drop.has(s.id) ? out.drop : out.keep).push(s.id));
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
  /* add passages to a consolidation plan's queue (pure): {plan, added, waiting, full, pruned}. A passage already waiting with an
     unfinished schedule is not added twice (waiting). The queue holds at most QUEUE_MAX items: graduated items, the oldest first,
     make room (pruned; their sessions stay). Unfinished items are never removed. What still does not fit is not added and is
     returned in `full`, so the caller can tell the person. plan is the same object when nothing changed. */
  function enqueue(p, items, ctx){
    const res = {plan: p, added: 0, waiting: 0, full: [], pruned: 0};
    if (!p || p.track !== "sabqi") return res;
    const st = progress(p, ctx), open = st.items.filter(i => !i.done), add = [];
    (Array.isArray(items) ? items : []).forEach(x => { const r = Q.normalize(x && x.r), since = x && okDay(x.since) ? x.since : ctx && ctx.today; if (!r.length || !okDay(since)) return;
      const twin = i => Q.equals(i.r, r) && i.since === since;
      if (open.some(i => Q.contains(i.r, r)) || p.queue.some(twin) || add.some(twin)){ res.waiting++; return; }
      add.push(Object.assign({r, since}, cleanGaps(x.g) ? {g: cleanGaps(x.g)} : {})); });
    if (!add.length) return res;
    let q = p.queue;
    if (q.length + add.length > QUEUE_MAX){
      const gone = new Set(st.items.map((i, k) => (i.done ? k : -1)).filter(k => k >= 0).slice(0, q.length + add.length - QUEUE_MAX));
      q = q.filter((_, k) => !gone.has(k)); res.pruned = gone.size;
    }
    const fit = Math.max(0, QUEUE_MAX - q.length);
    res.full = add.slice(fit); res.added = Math.min(fit, add.length);
    if (res.added) res.plan = Object.assign({}, p, {queue: q.concat(add.slice(0, fit))}); else res.pruned = 0;
    return res;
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

  const api = {TRACKS, KIND, UNITS, STATES, METHOD, WEEKLY, QASIM_RATE, QUEUE_MAX,
    okDay, addDays, weekday, between, sid, sequence, take, units, pages, sessionsFor,
    cleanPlan, material, progress, forecast, allocate, status, materialize, stale, tidy, afterConfirm, afterCorrect, overlaps, load, day, rate,
    byDuration, byTime, qasimJuzPerDay, qasimManzil, weeklyCuts, gaps, check, preview, recover, enqueue, suggest};
  [TRACKS, UNITS, STATES, WEEKLY, QASIM_RATE, METHOD.firmUpGaps, METHOD.sabaq.days, METHOD.sabaq.src, METHOD.sabqi.gaps, METHOD.sabqi.src, METHOD.manzil.src].forEach(Object.freeze);
  QASIM_RATE.forEach(Object.freeze); Object.freeze(KIND); Object.freeze(api);
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiPlan = api;
})(typeof window !== "undefined" ? window : this);
