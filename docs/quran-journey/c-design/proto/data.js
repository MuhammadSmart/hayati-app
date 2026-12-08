/* FIXTURE DATA ONLY. Synthetic records for the Batch C design prototypes (docs/quran-journey/c-design). No real user data.
   Every passage, amount, cycle and forecast shown in the prototypes comes from js/quran-core.js and js/quran-plan.js run over
   these records, exactly as the app will call them. The UI never computes a portion, a forecast or a total itself.
   The two name lists are copied from js/app.js (lines 41-42); they are surah names, not scripture. */
const SURAH_TR = "Al-Fatihah|Al-Baqarah|Aal-Imran|An-Nisa|Al-Ma'idah|Al-An'am|Al-A'raf|Al-Anfal|At-Tawbah|Yunus|Hud|Yusuf|Ar-Ra'd|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya|Al-Hajj|Al-Mu'minun|An-Nur|Al-Furqan|Ash-Shu'ara|An-Naml|Al-Qasas|Al-Ankabut|Ar-Rum|Luqman|As-Sajdah|Al-Ahzab|Saba|Fatir|Ya-Sin|As-Saffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiyah|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'ah|Al-Hadid|Al-Mujadilah|Al-Hashr|Al-Mumtahanah|As-Saff|Al-Jumu'ah|Al-Munafiqun|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqah|Al-Ma'arij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddaththir|Al-Qiyamah|Al-Insan|Al-Mursalat|An-Naba|An-Nazi'at|Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Ghashiyah|Al-Fajr|Al-Balad|Ash-Shams|Al-Layl|Ad-Duha|Ash-Sharh|At-Tin|Al-Alaq|Al-Qadr|Al-Bayyinah|Az-Zalzalah|Al-Adiyat|Al-Qari'ah|At-Takathur|Al-Asr|Al-Humazah|Al-Fil|Quraysh|Al-Ma'un|Al-Kawthar|Al-Kafirun|An-Nasr|Al-Masad|Al-Ikhlas|Al-Falaq|An-Nas".split("|");
const SURAH_AR = "الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس".split("|");
(function(root){
  "use strict";
  const Q = root.HayatiQuran, P = root.HayatiPlan;
  const NAMES = {ar: SURAH_AR, en: SURAH_TR};
  const TODAY = "2026-12-08"; /* a Tuesday; the fixture clock */
  const NOW = Date.parse("2026-12-08T07:30:00Z");
  const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6], NO_FRIDAY = [0, 1, 2, 3, 4, 6];
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const sel = items => Q.select(items);
  const juzSet = (a, b) => sel(Array.from({length: b - a + 1}, (_, k) => ({t: "juz", n: a + k})));

  /* ---------- plans (stored shape of qplans, cleaned by the engine) ---------- */
  const mk = o => P.cleanPlan(Object.assign({v: 1, state: "active", days: ALL_DAYS, at: 1}, o), o.id);
  const PLANS = {
    kahf: () => mk({id: "kahf", track: "sabaq", mem: sel([{t: "surah", n: 18}]), unit: "ayah", amount: 5, days: NO_FRIDAY, start: "2026-12-01", link: "sabqi", reps: 20, at: 3}),
    sabqi: () => mk({id: "sabqi", track: "sabqi", unit: "page", amount: 5, gaps: [1, 1, 1, 1, 1], queue: [], start: "2026-11-15", at: 2}),
    juz5: () => mk({id: "juz5", track: "manzil", mem: juzSet(26, 30), unit: "page", amount: 4, start: "2026-10-01", cycle: 1, at: 1}),
    baq: (start, amount) => mk({id: "baq", track: "manzil", mem: sel([{t: "surah", n: 2}]), unit: "ayah", amount: amount || 20, start: start || "2026-12-01", cycle: 1, at: 4}),
    khatm: () => mk({id: "khatm", track: "manzil", mem: Q.all(), unit: "juz", amount: 3, start: "2026-06-02", cycle: 1, at: 1}),
    amma: () => mk({id: "amma", track: "sabaq", mem: juzSet(30, 30), unit: "ayah", amount: 3, order: "reverse", start: "2026-11-25", at: 1}),
    invrev: () => mk({id: "invrev", track: "manzil", mem: Q.all(), inv: true, unit: "page", amount: 2, start: "2026-11-20", cycle: 1, at: 1})
  };
  const TITLES = {
    kahf: {ar: "حفظ سورة الكهف", en: "Memorizing al-Kahf"}, sabqi: {ar: "تثبيت المحفوظ الحديث", en: "Consolidating recent passages"},
    juz5: {ar: "مراجعة آخر خمسة أجزاء", en: "Revising the last five juz"}, baq: {ar: "مراجعة البقرة", en: "Revising al-Baqarah"},
    khatm: {ar: "ختمة المراجعة (3 أجزاء يوميًا)", en: "Revision khatma (3 juz a day)"}, amma: {ar: "حفظ جزء عمّ", en: "Memorizing Juz Amma"},
    invrev: {ar: "مراجعة محفوظي", en: "Revising my memorization"}
  };

  /* ---------- history: each past day is planned by the engine (materialize) and then confirmed, as the app would ---------- */
  function simulate(plans, inv, from, to, o){
    const opt = o || {}; let sessions = opt.sessions || [], mem = inv;
    for (let d = from; d <= to; d = P.addDays(d, 1)){
      for (let i = 0; i < plans.length; i++){
        const p = plans[i]; if (!p || p.state !== "active" || p.start > d || p.track === "sabqi" && !p.queue.length) continue;
        if (opt.skip && opt.skip(d, p)) continue;
        const ctx = {today: d, sessions, inv: mem, now: NOW, len: root.QLEN};
        const rec = P.materialize(p, ctx, d, {now: NOW});
        if (!rec || !rec.ranges.length) continue;
        const h = hash(d + p.id); let done = rec.ranges;
        if (opt.partial && opt.partial(d, p)) done = [[rec.ranges[0][0], rec.ranges[0][0] + Math.max(0, Math.floor((rec.ranges[0][1] - rec.ranges[0][0]) / 2))]];
        const s = Object.assign({}, rec, {done, min: Math.round((P.pages(done, root.QLEN) * ({sabaq: 50, sabqi: 4, manzil: 3})[p.track] + (h % 5)) * 10) / 10});
        if (p.track === "sabaq" && h % 4 === 0) s.fb = "firm-up";
        if (p.track === "manzil" && h % 9 === 0) s.fb = "again";
        if (h % 7 === 0) s.by = "teacher";
        const clean = Q.cleanSession(s, s.id); sessions = sessions.concat([clean]);
        if (p.track === "sabaq"){
          mem = Q.union(mem, clean.done);
          const k = plans.findIndex(x => x && x.id === p.link);
          if (k >= 0) plans[k] = P.enqueue(plans[k], [{r: clean.done, since: d}], {today: d, sessions, inv: mem}).plan;
        }
        if (p.track === "manzil"){ const n = P.afterConfirm(p, {today: d, sessions, inv: mem}, NOW); if (n) plans[i] = n; }
      }
    }
    return {sessions, inv: mem};
  }
  /* marks and notes on a few confirmed passages, the shape the confirm sheet writes (A-SPEC: marks [{r, tag, t}]) */
  function annotate(sessions, notes){
    return sessions.map(s => { const n = notes.find(x => Q.overlaps(s.done, x.r) && !x.used); if (!n) return s; n.used = true;
      const r = Q.intersect(s.done, n.r); return Q.cleanSession(Object.assign({}, s, {marks: (s.marks || []).concat([{r, tag: n.tag, t: n.t}])}), s.id); });
  }
  const NOTES = () => [
    {r: Q.range(18, 22, 18, 22), tag: "similar", t: "تشبه آية 25 في نفس السورة؛ ركّز على الفرق في آخرها"},
    {r: Q.range(18, 28, 18, 28), tag: "teacher", t: "المحفظ: انتبه للوقف بعد «وَٱصْبِرْ نَفْسَكَ»"},
    {r: Q.range(2, 102, 2, 102), tag: "forgot", t: "وقفت في نص الآية مرتين"},
    {r: Q.range(2, 124, 2, 129), tag: "link", t: "الربط بين قصة إبراهيم وبناء البيت"},
    {r: Q.range(46, 15, 46, 15), tag: "similar", t: ""},
    {r: Q.range(67, 16, 67, 17), tag: "forgot", t: ""}
  ];

  /* ---------- the scenarios ---------- */
  const READING = {page: 312, goal: 4, khatmas: 2, readToday: 2, target: "2027-02-20"};
  function populated(o){
    const opt = o || {}, plans = [PLANS.juz5(), PLANS.sabqi(), opt.baqStart === TODAY ? null : PLANS.baq(), PLANS.kahf()].filter(Boolean);
    let inv = Q.union(juzSet(26, 30), sel([{t: "surah", n: 2}]), Q.range(18, 1, 18, 10));
    const until = opt.stopAt || P.addDays(TODAY, -1);
    let sim = simulate(plans, inv, "2026-10-01", until, {skip: (d, p) => p.track === "manzil" && P.weekday(d) === 5 && hash(d) % 3 === 0});
    sim.sessions = annotate(sim.sessions, NOTES());
    if (opt.baqStart === TODAY) plans.splice(2, 0, PLANS.baq(TODAY));
    return {plans, inv: sim.inv, sessions: sim.sessions};
  }
  function startToday(m, id, opt){
    const k = m.plans.findIndex(p => p.id === id), p = m.plans[k];
    const rec = P.materialize(p, {today: TODAY, sessions: m.sessions, inv: m.inv, now: NOW, len: root.QLEN}, TODAY, Object.assign({now: NOW}, opt));
    if (rec) m.sessions = m.sessions.filter(s => s.id !== rec.id).concat([Q.cleanSession(rec, rec.id)]);
    return rec;
  }
  function confirmToday(m, id, part){
    const s = m.sessions.find(x => x.plan === id && x.day === TODAY); if (!s) return;
    const done = part ? [[s.ranges[0][0], s.ranges[0][0] + part - 1]] : s.ranges;
    m.sessions = m.sessions.map(x => x === s ? Q.cleanSession(Object.assign({}, x, {done, min: 9}), x.id) : x);
    if (!part){ const p = m.plans.find(x => x.id === id);
      if (p.track === "sabaq"){ m.inv = Q.union(m.inv, done); const k = m.plans.findIndex(x => x.id === p.link); if (k >= 0) m.plans[k] = P.enqueue(m.plans[k], [{r: done, since: TODAY}], {today: TODAY, sessions: m.sessions, inv: m.inv}).plan; }
      if (p.track === "manzil"){ const n = P.afterConfirm(p, {today: TODAY, sessions: m.sessions, inv: m.inv}, NOW); if (n) m.plans[m.plans.indexOf(p)] = n; } }
  }
  const TEACHER = () => Q.cleanSession({v: 1, id: "t-20261208", day: TODAY, kind: "recite", ranges: Q.range(78, 1, 78, 40), done: [], status: "planned", note: "تسميع للمحفظ في حلقة الخميس", at: NOW, l: NOW}, "t-20261208");

  const SCENARIOS = {
    first: {ar: "أول استخدام", en: "First use", build: () => ({plans: [], inv: [], sessions: [], reading: {page: 1, goal: 0, khatmas: 0, readToday: 0}})},
    multi: {ar: "خطط متعددة", en: "Several plans", build: () => { const m = populated(); m.sessions = m.sessions.concat([TEACHER()]); return m; }},
    partial: {ar: "جلسة نصها خلص", en: "Half-done session", build: () => { const m = populated(); startToday(m, "baq"); confirmToday(m, "baq", 10); return m; }},
    lighter: {ar: "يوم أخف (البقرة 1–10)", en: "Lighter day (al-Baqarah 1–10)", build: () => { const m = populated({baqStart: TODAY}); startToday(m, "baq", {amount: 10}); return m; }},
    returning: {ar: "رجوع بعد أسبوعين", en: "Back after two weeks", build: () => populated({stopAt: "2026-11-23"})},
    done: {ar: "اليوم خلص", en: "Day complete", build: () => { const m = populated(); ["juz5", "sabqi", "baq", "kahf"].forEach(id => { if (startToday(m, id)) confirmToday(m, id); }); m.reading = Object.assign({}, READING, {readToday: 4}); return m; }},
    paused: {ar: "مراجعة بس (الحفظ متوقف)", en: "Revision only (new paused)", build: () => { const m = populated(); m.plans = m.plans.map(p => p.id === "kahf" ? Object.assign({}, p, {state: "paused"}) : p); return m; }},
    hafiz: {ar: "حافظ كامل", en: "Complete hafiz", build: () => { const plans = [PLANS.khatm()]; const sim = simulate(plans, Q.all(), "2026-06-02", P.addDays(TODAY, -1), {}); return {plans, inv: Q.all(), sessions: annotate(sim.sessions, NOTES())}; }},
    beginner: {ar: "مبتدئ (سور قصيرة)", en: "Beginner (short surahs)", build: () => { const plans = [PLANS.amma()]; const inv0 = sel([{t: "surah", n: 1}, {t: "surah", n: 112}, {t: "surah", n: 113}, {t: "surah", n: 114}]);
      const sim = simulate(plans, inv0, "2026-11-25", P.addDays(TODAY, -1), {}); return {plans, inv: sim.inv, sessions: sim.sessions, reading: {page: 41, goal: 2, khatmas: 0, readToday: 0}}; }},
    last5: {ar: "آخر 5 أجزاء، من غير خطة", en: "Last five juz, no plan", build: () => ({plans: [], inv: juzSet(26, 30), sessions: []})},
    scattered: {ar: "محفوظ متفرق", en: "Scattered passages", build: () => { const inv = Q.union(Q.range(2, 255, 2, 286), Q.range(3, 190, 3, 200), Q.range(18, 1, 18, 10), Q.range(36, 1, 36, 27), sel([{t: "surah", n: 55}, {t: "surah", n: 56}, {t: "surah", n: 67}]), Q.range(78, 1, 93, 11), sel(Array.from({length: 21}, (_, k) => ({t: "surah", n: 94 + k}))));
      const plans = [PLANS.invrev()]; const sim = simulate(plans, inv, "2026-11-20", P.addDays(TODAY, -1), {}); return {plans, inv, sessions: annotate(sim.sessions, NOTES())}; }}
  };

  /* ---------- labels ---------- */
  function label(set, lang){
    const N = NAMES[lang] || NAMES.ar, out = [];
    for (const [a, b] of Q.normalize(set)){
      const [s1, a1] = Q.sa(a), [s2, a2] = Q.sa(b);
      if (s1 === s2) out.push(a1 === 1 && a2 === Q.AYAHS[s1 - 1] ? N[s1 - 1] : `${N[s1 - 1]} ${a1}–${a2}`);
      else { const w1 = a1 === 1, w2 = a2 === Q.AYAHS[s2 - 1];
        out.push(w1 && w2 ? `${N[s1 - 1]} – ${N[s2 - 1]}` : `${N[s1 - 1]} ${a1} – ${N[s2 - 1]} ${a2}`); }
    }
    return out.join(lang === "en" ? "; " : "؛ ");
  }
  const pageSpan = set => { const s = Q.normalize(set); if (!s.length) return null; const a = Q.unitOf(s[0][0]).page, b = Q.unitOf(s[s.length - 1][1]).page; return a === b ? [a] : [a, b]; };

  /* ---------- the model a screen receives ---------- */
  function model(key){
    const sc = SCENARIOS[key] || SCENARIOS.multi, raw = sc.build();
    const plans = raw.plans, inv = raw.inv, sessions = raw.sessions;
    const ctx = {today: TODAY, sessions, inv, now: NOW, len: root.QLEN};
    const byId = Object.fromEntries(sessions.map(s => [s.id, s]));
    const st = Object.fromEntries(plans.map(p => [p.id, P.status(p, ctx)]));
    const prog = Object.fromEntries(plans.map(p => [p.id, P.progress(p, ctx)]));
    const today = P.day(plans, ctx).map(e => { const rec = byId[e.id], set = e.rec ? e.open : e.ranges, p = plans.find(x => x.id === e.plan);
      const done = rec ? rec.done : [], rate = P.rate(e.track, ctx), pg = P.pages(e.ranges, root.QLEN);
      return Object.assign({}, e, {p, rec, kind: P.KIND[e.track], title: TITLES[e.plan], done, status: rec ? rec.status : "planned", amt: rec && rec.amt || null,
        ayahs: Q.count(e.ranges), openAyahs: Q.count(set), pages: pg, min: Math.max(1, Math.round(pg * rate.min)), rate,
        resume: rec && rec.status === "partial" ? Q.sa(Q.subtract(e.ranges, done)[0][0]) : null}); });
    const teacher = sessions.filter(s => !s.plan && s.day === TODAY);
    const tomorrow = P.day(plans, ctx, P.addDays(TODAY, 1));
    const week = plans.length ? P.load(plans, ctx, {days: 7}) : [];
    const doneToday = sessions.filter(s => s.day === TODAY && s.status === "done");
    const sabqi = plans.find(p => p.track === "sabqi");
    /* the calendar of recorded activity: a fact per day, never a score; "not recorded" is never "missed" */
    const cal = []; for (let k = -55; k <= 6; k++){ const d = P.addDays(TODAY, k), list = sessions.filter(s => s.day === d && s.plan);
      const planned = plans.some(p => p.state === "active" && p.start <= d && p.days.includes(P.weekday(d)) && !(p.off || []).includes(d));
      const any = list.some(s => s.done.length), all = list.length && list.every(s => s.status === "done");
      cal.push({d, state: k > 0 ? (planned ? "future" : "rest") : any ? (all ? "done" : "partial") : k === 0 && planned ? "planned" : planned ? "none" : "rest", n: list.reduce((a, s) => a + Q.count(s.done), 0)}); }
    const marks = []; sessions.forEach(s => (s.marks || []).forEach(m => marks.push(Object.assign({session: s.id, day: s.day, kind: s.kind}, m))));
    marks.sort((a, b) => a.r[0][0] - b.r[0][0]);
    const juz = Q.coverage(inv, "juz").map(c => Object.assign(c, {surahs: surahsOfJuz(c.n, inv)}));
    const surahs = Q.coverage(inv, "surah");
    const lastRev = {}; sessions.filter(s => (s.kind === "revise" || s.kind === "consolidate") && s.done.length).forEach(s => Q.coverage(s.done, "juz").forEach(c => { if (c.have && (!lastRev[c.n] || lastRev[c.n] < s.day)) lastRev[c.n] = s.day; }));
    const recent = sessions.filter(s => s.kind === "new" && s.done.length).slice(-6).reverse();
    const missed = plans.filter(p => p.state === "active" && st[p.id].missed > 0 && p.track !== "sabqi");
    const lastConfirmed = sessions.filter(s => s.done.length).map(s => s.day).sort().pop() || null;
    const gap = lastConfirmed ? P.between(lastConfirmed, TODAY) : null;
    const flags = {first: !plans.length && !Q.count(inv), noPlan: !plans.length, paused: plans.some(p => p.track === "sabaq" && p.state === "paused"),
      returning: gap !== null && gap >= 7, done: today.length > 0 && today.every(e => e.status === "done"), partial: today.some(e => e.status === "partial"),
      lighter: today.some(e => e.amt), rest: plans.length > 0 && !today.length};
    return {key, sc, TODAY, NOW, plans, inv, sessions, ctx, st, prog, today, teacher, tomorrow, week, doneToday, sabqi, cal, marks, juz, surahs, lastRev, recent,
      missed, gap, lastConfirmed, flags, reading: raw.reading || READING, titles: TITLES,
      totals: {juzFull: juz.filter(c => c.state === "full").length, juzPartial: juz.filter(c => c.state === "partial").length, surahFull: surahs.filter(c => c.state === "full").length, ayahs: Q.count(inv)},
      suggestions: P.suggest(ctx, sabqi), overlaps: P.overlaps(plans.filter(p => p.state === "active"), inv)};
  }
  function surahsOfJuz(n, inv){
    const js = Q.juz(n), out = [];
    for (let s = Q.sa(js[0][0])[0]; s <= Q.sa(js[0][1])[0]; s++){ const part = Q.intersect(js, Q.surah(s)), have = Q.intersect(part, inv);
      out.push({s, total: Q.count(part), have: Q.count(have), parts: Q.surahParts(have, s), whole: Q.count(part) === Q.AYAHS[s - 1]}); }
    return out;
  }
  /* the scripture accessors: text only from quran.json, never typed */
  const text = (s, a) => root.QDATA ? root.QDATA.s[s - 1].a[a - 1] : null;
  const surahName = s => root.QDATA ? root.QDATA.s[s - 1].n : NAMES.ar[s - 1];

  root.QJ = {TODAY, NOW, NAMES, SCENARIOS, model, label, pageSpan, text, surahName, sel, juzSet, hash, TITLES};
})(window);
