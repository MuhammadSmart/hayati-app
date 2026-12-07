/* Hayati data foundation (Phase 3A): read-only projections over the records the app already stores.
   Pure and deterministic: no DOM, no storage writes, no network. It never copies a record into a second store; every
   number is computed from the current snapshot each time, so an edit or a deletion shows up on the next call.
   Loaded on demand with the daily reflection (js/reflect.js) and loadable in node for tests.

   snapshot = the app's collections ({days, tasks, wins, goals, money, courses, library, roles, reviews, ygoals, qsessions, settings});
              any of them may be missing (old backups) and broken records are skipped.

   One event per recorded fact, with a stable id (the same record gives the same id on every call, so nothing is counted
   twice), the source collection and record (ref), the Cairo calendar day, a unit and a value:
     {id, kind, area, src, ref, date, value, unit, recorded|planned|feeling|exposure: true, meta}
   Four distinctions are explicit and never blended:
     missing vs zero        a day without a Quran record has no quran event; "0 pages" stored on purpose is value 0
     exposure vs consumption a preview seen on Today (library record e:1, or only "seen") is an exposure, never consumed
     planned vs recorded    open tasks, tomorrow's priorities and a chosen intention are plans, not things that happened
     feelings vs records    a mood chosen in a reflection is a feeling, never mixed into activity counts
   Weeks run Saturday to Friday (the app's weekStart). Week-start customisation is a future option, not implemented. */
(function(root){
  const TZ = "Africa/Cairo";
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const PSTATUS = ["mosque", "ontime", "late", "missed"];
  const ADHKAR = ["morning", "evening", "sleep"];

  /* ---------- Cairo calendar days ---------- */
  let keyFmt = null;
  /* a timestamp (ms) to the Cairo day it happened on; the app's day keys are Cairo days, whatever the device zone */
  function dayKeyOf(ms){
    if (!Number.isFinite(ms)) return null;
    try { keyFmt = keyFmt || new Intl.DateTimeFormat("en-CA", {timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit"}); return keyFmt.format(new Date(ms)); }
    catch (e){ return new Date(ms + 2 * 3600000).toISOString().slice(0, 10); }
  }
  const parse = k => k.split("-").map(Number);
  const addDays = (k, n) => { const [y, m, d] = parse(k); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const dow = k => { const [y, m, d] = parse(k); return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); }; // 0 Sunday … 6 Saturday
  const weekStart = k => addDays(k, -((dow(k) + 1) % 7));                                                  // Saturday
  const span = (from, to) => { const out = []; for (let k = from; k <= to && out.length < 400; k = addDays(k, 1)) out.push(k); return out; };
  function weekRange(k){ const start = weekStart(k), end = addDays(start, 6); return {kind: "week", start, end, days: span(start, end)}; }
  function monthRange(k){ const [y, m] = parse(k), start = `${k.slice(0, 7)}-01`, end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); return {kind: "month", start, end, days: span(start, end)}; }
  function yearRange(k){ const y = k.slice(0, 4); return {kind: "year", start: `${y}-01-01`, end: `${y}-12-31`}; }
  /* a range still running (or in the future) is incomplete: its missing days are unknown, not empty */
  function rangeStatus(r, today){ return r.start > today ? "future" : r.end >= today ? "incomplete" : "complete"; }

  /* ---------- events ---------- */
  const ev = (o) => Object.assign({value: null, unit: null, meta: null}, o);
  function dayEvents(k, d, out){
    if (!isObj(d)) return;
    const ref = "days/" + k;
    const p = isObj(d.prayers) ? d.prayers : {};
    PRAYERS.forEach(x => { if (PSTATUS.includes(p[x])) out.push(ev({id: `prayer:${k}:${x}`, kind: "prayer", area: "worship", src: "days", ref: `${ref}#prayers.${x}`, date: k, value: p[x], unit: "status", recorded: true, meta: {prayer: x}})); });
    const sn = isObj(d.sunnah) ? d.sunnah : {};
    Object.keys(sn).sort().forEach(s => { if (sn[s] === true) out.push(ev({id: `sunnah:${k}:${s}`, kind: "sunnah", area: "worship", src: "days", ref: `${ref}#sunnah.${s}`, date: k, value: 1, unit: "prayer", recorded: true, meta: {sunnah: s}})); });
    if (typeof d.fast === "string" && d.fast) out.push(ev({id: `fast:${k}`, kind: "fast", area: "worship", src: "days", ref: `${ref}#fast`, date: k, value: 1, unit: "day", recorded: true, meta: {type: d.fast}}));
    const ad = isObj(d.adhkar) ? d.adhkar : {};
    ADHKAR.forEach(a => { if (ad[a]) out.push(ev({id: `adhkar:${k}:${a}`, kind: "adhkar", area: "worship", src: "days", ref: `${ref}#adhkar.${a}`, date: k, value: 1, unit: "set", recorded: true, meta: {set: a}})); });
    if (isObj(d.quran)){
      const q = d.quran;
      [["read", "quran-read", "page"], ["rev", "quran-revision", "page"], ["newA", "quran-memorised", "ayah"]].forEach(([f, kind, unit]) => {
        const v = num(q[f]); if (v !== null && v >= 0) out.push(ev({id: `quran:${k}:${f}`, kind, area: "worship", src: "days", ref: `${ref}#quran.${f}`, date: k, value: v, unit, recorded: true}));
      });
    }
    const w = isObj(d.workout) ? d.workout : null;
    if (w && Array.isArray(w.ex) && w.ex.length){
      const min = num(w.min);
      out.push(ev({id: `workout:${k}`, kind: "workout", area: "fitness", src: "days", ref: `${ref}#workout`, date: k, value: min !== null && min > 0 ? min : null, unit: "minute", recorded: true, meta: {name: typeof w.name === "string" ? w.name.slice(0, 40) : "", exercises: w.ex.length}}));
    }
    if (d.rest === true) out.push(ev({id: `rest:${k}`, kind: "rest-day", area: "fitness", src: "days", ref: `${ref}#rest`, date: k, value: 1, unit: "day", recorded: true}));
    [["water", "water", "glass"], ["sleep", "sleep", "hour"], ["weight", "weight", "kg"]].forEach(([f, kind, unit]) => {
      const v = num(d[f]); if (v !== null && v > 0) out.push(ev({id: `body:${k}:${f}`, kind, area: "health", src: "days", ref: `${ref}#${f}`, date: k, value: v, unit, recorded: true}));
    });
    if (d.off === true) out.push(ev({id: `off:${k}`, kind: "day-off", area: "work", src: "days", ref: `${ref}#off`, date: k, value: 1, unit: "day", recorded: true}));
    (Array.isArray(d.top3) ? d.top3 : []).forEach((x, i) => {
      if (!isObj(x) || typeof x.t !== "string" || !x.t.trim()) return;
      out.push(ev({id: `priority:${k}:${i}`, kind: "priority", area: "work", src: "days", ref: `${ref}#top3.${i}`, date: k, value: x.done ? 1 : 0, unit: "item", [x.done ? "recorded" : "planned"]: true, meta: {title: x.t.slice(0, 150), done: !!x.done}}));
    });
    const r = isObj(d.reflect) ? d.reflect : null;
    if (r){
      const any = ["good", "improve", "grateful", "note"].some(f => typeof r[f] === "string" && r[f].trim()) || num(r.mood) || num(r.energy) || (Array.isArray(r.moments) && r.moments.length) || (typeof r.feel === "string" && r.feel) || (typeof r.next === "string" && r.next);
      if (any) out.push(ev({id: `reflection:${k}`, kind: "reflection", area: "reflection", src: "days", ref: `${ref}#reflect`, date: k, value: 1, unit: "entry", recorded: true, meta: {moments: Array.isArray(r.moments) ? r.moments.filter(m => typeof m === "string").slice(0, 10) : []}}));
      /* feelings are the person's own words about the day, kept apart from activity */
      if (typeof r.feel === "string" && r.feel) out.push(ev({id: `feeling:${k}`, kind: "feeling", area: "reflection", src: "days", ref: `${ref}#reflect.feel`, date: k, value: r.feel, unit: "feeling", feeling: true}));
      if (num(r.mood)) out.push(ev({id: `mood-scale:${k}`, kind: "mood-scale", area: "reflection", src: "days", ref: `${ref}#reflect.mood`, date: k, value: r.mood, unit: "scale-1-5", feeling: true}));
      if (typeof r.next === "string" && r.next) out.push(ev({id: `intention:${k}`, kind: "intention", area: "reflection", src: "days", ref: `${ref}#reflect.next`, date: addDays(k, 1), value: r.next, unit: "choice", planned: true, meta: {chosenOn: k}}));
    }
  }
  /* the Explore engine: a global in the app (loaded at boot, before this file), a module in node */
  function explore(){
    if (root.HayatiExplore) return root.HayatiExplore;
    try { return typeof require === "function" ? require("./explore-engine.js") : null; } catch (e){ return null; }
  }
  /* the Quran passage model (Quran Journey A): a global in the app (loaded before js/app.js), a module in node */
  function quran(){
    if (root.HayatiQuran) return root.HayatiQuran;
    try { return typeof require === "function" ? require("./quran-core.js") : null; } catch (e){ return null; }
  }
  function collect(snap, opt){
    const s = isObj(snap) ? snap : {}, o = isObj(opt) ? opt : {}, out = [];
    const days = isObj(s.days) ? s.days : {};
    Object.keys(days).filter(k => DAY_RE.test(k)).forEach(k => dayEvents(k, days[k], out));
    const tasks = isObj(s.tasks) ? s.tasks : {};
    Object.keys(tasks).forEach(id => { const t = tasks[id]; if (!isObj(t)) return;
      if (t.status === "done" && typeof t.doneAt === "string" && DAY_RE.test(t.doneAt)) out.push(ev({id: `task:${id}`, kind: "task-done", area: "work", src: "tasks", ref: "tasks/" + id, date: t.doneAt, value: 1, unit: "task", recorded: true, meta: {prio: t.prio === "normal" ? "normal" : "high"}}));
      else if (t.status !== "done" && typeof t.due === "string" && DAY_RE.test(t.due)) out.push(ev({id: `task:${id}`, kind: "task-planned", area: "work", src: "tasks", ref: "tasks/" + id, date: t.due, value: 1, unit: "task", planned: true}));
    });
    const wins = isObj(s.wins) ? s.wins : {};
    Object.keys(wins).forEach(id => { const w = wins[id]; if (isObj(w) && typeof w.date === "string" && DAY_RE.test(w.date)) out.push(ev({id: `win:${id}`, kind: "win", area: "work", src: "wins", ref: "wins/" + id, date: w.date, value: 1, unit: "win", recorded: true, meta: {tag: typeof w.tag === "string" ? w.tag : ""}})); });
    const money = isObj(s.money) ? s.money : {};
    Object.keys(money).forEach(m => { const doc = money[m]; if (!isObj(doc) || !Array.isArray(doc.tx)) return;
      const ids = new Set();
      doc.tx.forEach(t => { if (!isObj(t) || !(num(t.amt) > 0) || typeof t.date !== "string" || !DAY_RE.test(t.date)) return;
        const tid = String(t.id || ""); if (!tid || ids.has(tid)) return; ids.add(tid); /* the same transaction twice in a month doc is one transaction */
        out.push(ev({id: `tx:${tid}`, kind: t.t === "inc" ? "income" : "expense", area: "finance", src: "money", ref: `money/${m}#${tid}`, date: t.date, value: Math.round(t.amt * 100) / 100, unit: "EGP", recorded: true, meta: {cat: typeof t.cat === "string" ? t.cat : "Other"}})); });
    });
    /* goals with check-ins: family and friends, and the recurring commitments of roles (circle "self"). A role only LINKS
       to these records, so they are counted here once and never again through the role. */
    const goals = isObj(s.goals) ? s.goals : {};
    Object.keys(goals).forEach(id => { const g = goals[id]; if (!isObj(g) || !Array.isArray(g.checkins)) return;
      [...new Set(g.checkins.filter(c => typeof c === "string" && DAY_RE.test(c)))].forEach(c => out.push(ev({id: `checkin:${id}:${c}`, kind: g.circle === "self" ? "commitment" : "relationship", area: g.circle === "self" ? "roles" : "relationships", src: "goals", ref: "goals/" + id, date: c, value: 1, unit: "check-in", recorded: true, meta: {circle: g.circle || ""}}))); });
    /* course lessons: one event per log entry, so two lessons on one day are two events (…:1, …:2). meta.cat is the course's
       category ("deen" religious, "work" in the field, "" when unknown), added in Phase 3B for the Learning dashboard. */
    const courses = isObj(s.courses) ? s.courses : {};
    Object.keys(courses).forEach(id => { const c = courses[id]; if (!isObj(c) || !Array.isArray(c.log)) return;
      const per = {}, cat = c.cat === "deen" || c.cat === "work" ? c.cat : "";
      c.log.forEach(dk => { if (typeof dk !== "string" || !DAY_RE.test(dk)) return; per[dk] = (per[dk] || 0) + 1;
        out.push(ev({id: `lesson:${id}:${dk}:${per[dk]}`, kind: "lesson", area: "learning", src: "courses", ref: "courses/" + id, date: dk, value: 1, unit: "lesson", recorded: true, meta: {kind: c.kind || "", cat}})); });
    });
    /* Explore history, read by the one shared rule (HayatiExplore.libraryState in js/explore-engine.js, the rule Explore itself
       uses for what is known and what is in progress), with the item when the caller can look it up (o.items = id => item; the
       app passes Explore's own exLookup). Consumed: finished, answered, read to the end for long enough, watched to the end, or a
       card seen whole; started: opened or begun, not finished; exposure: seen, or seen only as a preview. One event per record. */
    const lib = isObj(s.library) ? s.library : {}, EX = explore(), look = typeof o.items === "function" ? o.items : () => null;
    Object.keys(lib).forEach(id => { const r = lib[id]; if (!isObj(r) || !EX) return;
      let it = null; try { it = look(id) || null; } catch (e){ it = null; }
      const st = EX.libraryState(r, it), base = {area: "learning", src: "library", ref: "library/" + id, value: 1, unit: "item"};
      if (st === "consumed"){
        const dk = dayKeyOf(num(r.c) || num(r.l) || num(r.f)); if (dk) out.push(ev(Object.assign({id: `explore:${id}`, kind: "explore-consumed", date: dk, recorded: true, meta: {st: r.st || "", type: it && it.type || null}}, base)));
      } else if (st === "started"){
        const dk = dayKeyOf(num(r.l) || num(r.f)); if (dk) out.push(ev(Object.assign({id: `explore:${id}`, kind: "explore-started", date: dk, recorded: true, meta: {st: r.st, type: it && it.type || null}}, base)));
      } else if (st === "exposure"){
        /* sn (.29): when an item that was saved first was actually seen; f is then the time of the save */
        const dk = dayKeyOf(num(r.sn) || num(r.f) || num(r.l)); if (dk) out.push(ev(Object.assign({id: `exposure:${id}`, kind: "explore-exposure", date: dk, exposure: true, meta: {preview: !!r.e}}, base)));
      }
    });
    const roles = isObj(s.roles) ? s.roles : {};
    Object.keys(roles).forEach(id => { const r = roles[id]; if (!isObj(r) || !Array.isArray(r.notes)) return;
      r.notes.forEach((n, i) => { if (isObj(n) && typeof n.d === "string" && DAY_RE.test(n.d) && typeof n.t === "string" && n.t.trim()) out.push(ev({id: `rolenote:${id}:${i}`, kind: "role-note", area: "roles", src: "roles", ref: `roles/${id}#notes.${i}`, date: n.d, value: 1, unit: "note", recorded: true})); });
    });
    const reviews = isObj(s.reviews) ? s.reviews : {};
    Object.keys(reviews).filter(k => DAY_RE.test(k)).forEach(ws => { const r = reviews[ws]; if (isObj(r) && Object.keys(r).length) out.push(ev({id: `review:${ws}`, kind: "weekly-review", area: "reflection", src: "reviews", ref: "reviews/" + ws, date: ws, value: 1, unit: "review", recorded: true})); });
    return out;
  }
  /* events in [from, to] (Cairo day keys), oldest first; ids are unique, a repeated id keeps the first.
     opt = {from, to, items: id => Explore item or null} */
  function events(snap, opt){
    const o = opt || {}, from = o.from || "0000-01-01", to = o.to || "9999-12-31", seen = new Set();
    return collect(snap, o).filter(e => { if (e.date < from || e.date > to || seen.has(e.id)) return false; seen.add(e.id); return true; })
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  /* totals per kind over recorded events only (plans, feelings and exposures are counted on their own lines) */
  function summarize(list){
    const out = {recorded: {}, planned: {}, feelings: {}, exposures: 0, days: new Set()};
    const seen = new Set();
    (list || []).forEach(e => { if (seen.has(e.id)) return; seen.add(e.id);
      if (e.exposure){ out.exposures++; return; }
      if (e.feeling){ out.feelings[e.value] = (out.feelings[e.value] || 0) + 1; return; }
      const bucket = e.planned ? out.planned : out.recorded;
      const b = bucket[e.kind] || (bucket[e.kind] = {count: 0, total: null, unit: e.unit});
      b.count++; if (typeof e.value === "number") b.total = Math.round(((b.total || 0) + e.value) * 100) / 100;
      if (e.recorded) out.days.add(e.date);
    });
    out.days = [...out.days].sort();
    return out;
  }
  /* What is known about one day, for factual sentences. null = nothing recorded (unknown), 0 = recorded as zero. */
  function dayFacts(snap, k, opt){
    const list = events(snap, Object.assign({}, opt || {}, {from: k, to: k})), by = kind => list.filter(e => e.kind === kind);
    const qr = by("quran-read")[0], pr = by("prayer");
    const cnt = kind => { const n = by(kind).length; return n ? n : null; };
    const w = by("workout")[0];
    return {date: k,
      quranPages: qr ? qr.value : null,
      prayers: pr.length ? {recorded: pr.length, missed: pr.filter(e => e.value === "missed").length} : null,
      sunnah: cnt("sunnah"), adhkar: by("adhkar").map(e => e.meta.set),
      tasksDone: cnt("task-done"), prioritiesDone: list.filter(e => e.kind === "priority" && e.recorded).length || null, wins: cnt("win"),
      workout: w ? {minutes: w.value, name: w.meta.name} : null, restDay: by("rest-day").length > 0,
      lessons: cnt("lesson"), exploreConsumed: cnt("explore-consumed"), exploreStarted: cnt("explore-started"), exploreExposures: cnt("explore-exposure"),
      checkins: cnt("relationship"), commitments: cnt("commitment"), expenses: cnt("expense"),
      feeling: (by("feeling")[0] || {}).value || null};
  }
  /* A year goal's progress, with exactly the numbers the Goals card shows (goalValue in js/app.js):
       pages    Quran pages read in the goal's year (days/<k>.quran.read)       khatma  those pages / 604, rounded down
       hifz     unique ayahs of declared memorisation: the canonical ranges settings.quran.mem when stored (Quran Journey A, counted
                exactly); otherwise the legacy settings.hifz {surah: ayahs}, each surah capped at its length, which needs the table of
                ayah counts (opt.ayahs or the app's AYAHS); without it the number is unknown (null), never a wrong total
       lessons  course lessons logged in the year (courses/<id>.log)             fasts   days of the year with a fast
       manual   the number the person keeps on the goal (val); also any metric this build does not know
     auto: true when the number is measured from the records rather than typed on the goal.
     opt = {ayahs, to}: to (a day key) leaves out records dated after it (days and course lessons), for a figure "up to
     today"; without it every record of the year counts, exactly like the Goals card. The memorisation inventory carries no dates: it is
     always the current total, whatever `to` says. */
  const AUTO = ["pages", "khatma", "hifz", "lessons", "fasts"];
  function goalValue(snap, g, ayahs, to){
    const y = String(g.year), inY = k => typeof k === "string" && k.slice(0, 4) === y && !(to && k > to);
    const days = isObj(snap.days) ? snap.days : {};
    if (g.metric === "hifz"){
      const st = isObj(snap.settings) ? snap.settings : {}, Q = quran();
      if (Q && isObj(st.quran) && st.quran.v === 1 && Array.isArray(st.quran.mem)) return Q.count(st.quran.mem);
      if (!Array.isArray(ayahs)) return null;
      const h = isObj(st.hifz) ? st.hifz : {};
      return Object.keys(h).reduce((a, n) => a + Math.max(0, Math.min(+h[n] || 0, ayahs[n - 1] || 0)), 0);
    }
    if (g.metric === "pages" || g.metric === "khatma"){
      const pages = Object.keys(days).filter(inY).reduce((a, k) => { const q = isObj(days[k]) && isObj(days[k].quran) ? num(days[k].quran.read) : null; return a + (q || 0); }, 0);
      return g.metric === "pages" ? pages : Math.floor(pages / 604);
    }
    if (g.metric === "lessons"){ const cs = isObj(snap.courses) ? snap.courses : {}; return Object.keys(cs).reduce((a, id) => a + (isObj(cs[id]) && Array.isArray(cs[id].log) ? cs[id].log.filter(inY).length : 0), 0); }
    if (g.metric === "fasts") return Object.keys(days).filter(k => inY(k) && isObj(days[k]) && days[k].fast).length;
    return +g.val || 0;
  }
  function goalProgress(snap, year, opt){
    const s = isObj(snap) ? snap : {}, yg = isObj(s.ygoals) ? s.ygoals : {}, o = isObj(opt) ? opt : {};
    const ayahs = Array.isArray(o.ayahs) ? o.ayahs : (typeof AYAHS !== "undefined" && Array.isArray(AYAHS) ? AYAHS : null); // eslint-disable-line no-undef
    const to = typeof o.to === "string" && DAY_RE.test(o.to) ? o.to : null;
    return Object.keys(yg).map(id => ({id, g: yg[id]})).filter(x => isObj(x.g) && +x.g.year === +year).map(({id, g}) => {
      const steps = Array.isArray(g.steps) ? g.steps.filter(isObj) : [];
      return {id, ref: "ygoals/" + id, title: typeof g.title === "string" ? g.title.slice(0, 150) : "", metric: g.metric || "manual", auto: AUTO.includes(g.metric),
        target: num(g.target), value: goalValue(s, g, ayahs, to), stepsDone: steps.filter(x => x.done).length, steps: steps.length};
    });
  }
  /* Exercise sets (Phase 3B), for like-for-like progression: one session per exercise name per day; two entries of the same
     exercise on one day are one session with all their sets. The name is matched exactly as it was stored, so two
     different exercises are never merged. A set is {kg, reps}: kg is the app's only weight unit (0 when no weight was
     typed, e.g. a bodyweight exercise), reps a whole count (0 when not typed); a set with neither is dropped, and an
     exercise without a set (a quick-logged workout stores only its type) gives no session. Sorted like events().
     opt = {from, to} */
  function exerciseSessions(snap, opt){
    const s = isObj(snap) ? snap : {}, o = isObj(opt) ? opt : {}, from = o.from || "0000-01-01", to = o.to || "9999-12-31", out = [];
    const days = isObj(s.days) ? s.days : {};
    Object.keys(days).filter(k => DAY_RE.test(k) && k >= from && k <= to).sort().forEach(k => {
      const w = isObj(days[k]) && isObj(days[k].workout) ? days[k].workout : null; if (!w || !Array.isArray(w.ex)) return;
      const per = new Map();
      w.ex.forEach(e => {
        if (!isObj(e) || typeof e.n !== "string" || !e.n.trim() || !Array.isArray(e.s)) return;
        const sets = e.s.filter(Array.isArray).map(x => { const kg = Number(x[0]), reps = Number(x[1]);
          return {kg: Number.isFinite(kg) && kg > 0 ? Math.round(kg * 100) / 100 : 0, reps: Number.isFinite(reps) && reps > 0 ? Math.round(reps) : 0}; })
          .filter(x => x.kg > 0 || x.reps > 0);
        if (!sets.length) return;
        const name = e.n.trim().slice(0, 60); per.set(name, (per.get(name) || []).concat(sets));
      });
      [...per.keys()].sort().forEach(name => out.push({id: `exercise:${k}:${name}`, kind: "exercise-session", area: "fitness", src: "days", ref: `days/${k}#workout`, date: k, name, unit: "kg", recorded: true, sets: per.get(name)}));
    });
    return out;
  }
  /* Quran Journey A, shared by every later consumer: declared memorisation (a canonical set of global ayah numbers, js/quran-core.js;
     a current snapshot without dates, never a figure of a past period) and the dated session records, validated and in day order.
     Sessions are deliberately not events yet: Worship Insights counts every worship event towards "recorded days", so adding them
     would change today's figures. Quran Journey D brings them into the events. opt = {from, to, kind}. */
  function memorized(snap){ const Q = quran(); return Q ? Q.inventory(isObj(snap) ? snap.settings : null) : null; }
  function quranSessions(snap, opt){
    const Q = quran(), o = isObj(opt) ? opt : {}, qs = isObj(snap) && isObj(snap.qsessions) ? snap.qsessions : {};
    if (!Q) return [];
    return Object.keys(qs).map(k => Q.cleanSession(qs[k], k)).filter(r => r && (!o.from || r.day >= o.from) && (!o.to || r.day <= o.to) && (!o.kind || r.kind === o.kind))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at || (a.id < b.id ? -1 : 1)));
  }
  const api = {version: 4, TZ, dayKeyOf, addDays, weekStart, weekRange, monthRange, yearRange, rangeStatus, events, summarize, dayFacts, goalProgress, exerciseSessions, memorized, quranSessions};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiData = api;
})(typeof window !== "undefined" ? window : globalThis);
