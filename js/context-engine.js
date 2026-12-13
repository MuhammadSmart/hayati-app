/* Hayati context engine ("الآن / Now"). Pure and deterministic: no DOM, no storage, no network, no global state.
   Everything it needs arrives in one plain context object, so the same input always gives the same answer and tests can set the clock.

   ctx = {
     now: ms, live: bool (the day on screen is today), off: bool (rest day),
     hour: 0-23 local hour, sleepHour: hour the evening winds down (default 22),
     prayers: [{k, at: ms, status: string|null}] for today in order, next: {k, at: ms} | null,
     reflected: bool, quran: {read, goal}, openPriorities: [{t}], adhkar: {morning, evening, sleep}, workHours: [from, to],
     discover: {id, mins, ar, en, ctaAr, ctaEn} | undefined (one worthwhile item that fits the free time, chosen by the caller), allDone: bool
   }
   store = {dismissed: {recId: untilMs}, enabled: bool}
   A recommendation: {id, prio, ctx, ar:{title,why,cta}, en:{...}, action:{type,...}, explain:{ar,en}} */
(function(root){
  const MIN = 60000, HOUR = 3600000;
  const PRAYER_AR = {fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء"};
  const PRAYER_EN = {fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha"};
  const num = v => Number.isFinite(v) ? v : null;
  const prayerLeadMin = 30;

  /* Each rule returns a recommendation or null. Rules never read the clock: they use ctx.now only. */
  const RULES = [
    ctx => { // a prayer is close
      const n = ctx.next; if (!n || !num(n.at)) return null; const d = n.at - ctx.now;
      if (d < 0 || d > prayerLeadMin * MIN) return null; const m = Math.max(1, Math.round(d / MIN));
      return {id: "prayer-soon:" + n.k, prio: 100, ctx: "before-prayer",
        ar: {title: "اقترب موعد الصلاة", why: `${PRAYER_AR[n.k] || ""} بعد ${m} د`, cta: "الاستعداد للصلاة"},
        en: {title: "Prayer time is near", why: `${PRAYER_EN[n.k] || ""} in ${m} min`, cta: "Get ready for prayer"},
        action: {type: "scroll", target: "hero"}, explain: {ar: "الصلاة القادمة خلال نصف ساعة.", en: "The next prayer is within half an hour."}};
    },
    ctx => { // a prayer time has passed and nothing is logged for it yet. Neutral wording: unlogged is not missed.
      const past = (ctx.prayers || []).filter(p => num(p.at) && p.at <= ctx.now && ctx.now - p.at <= 3 * HOUR && !p.status);
      if (!past.length) return null; const p = past[past.length - 1];
      return {id: "prayer-log:" + p.k, prio: 80, ctx: "after-prayer",
        ar: {title: "تسجيل الصلاة", why: `${PRAYER_AR[p.k] || ""} دخل وقتها ولم تُسجَّل بعد`, cta: "سجّل الصلاة"},
        en: {title: "Log your prayer", why: `${PRAYER_EN[p.k] || ""} time came and it is not logged yet`, cta: "Log the prayer"},
        action: {type: "record", form: "prayer"}, explain: {ar: "دخل وقت صلاة منذ أقل من ثلاث ساعات ولا يوجد تسجيل لها.", en: "A prayer time began under three hours ago and has no entry."}};
    },
    ctx => { // morning adhkar between fajr and dhuhr
      const a = ctx.adhkar || {}, f = (ctx.prayers || []).find(p => p.k === "fajr"), d = (ctx.prayers || []).find(p => p.k === "dhuhr");
      if (a.morning || !f || !d || ctx.now < f.at || ctx.now >= d.at) return null;
      return {id: "adhkar-morning", prio: 70, ctx: "morning",
        ar: {title: "صباحك بداية جديدة", why: "أذكار الصباح لم تُسجَّل اليوم", cta: "قراءة الأذكار"},
        en: {title: "A fresh start to the morning", why: "Morning adhkar are not logged today", cta: "Read the adhkar"},
        action: {type: "adhkar"}, explain: {ar: "بين الفجر والظهر ولم تُسجَّل أذكار الصباح.", en: "Between Fajr and Dhuhr, and morning adhkar are not logged."}};
    },
    ctx => { // evening adhkar between asr and isha
      const a = ctx.adhkar || {}, s = (ctx.prayers || []).find(p => p.k === "asr"), e = (ctx.prayers || []).find(p => p.k === "isha");
      if (a.evening || !s || !e || ctx.now < s.at || ctx.now >= e.at) return null;
      return {id: "adhkar-evening", prio: 65, ctx: "evening",
        ar: {title: "مساؤك هادئ", why: "أذكار المساء لم تُسجَّل اليوم", cta: "قراءة الأذكار"},
        en: {title: "A calm evening", why: "Evening adhkar are not logged today", cta: "Read the adhkar"},
        action: {type: "adhkar"}, explain: {ar: "بين العصر والعشاء ولم تُسجَّل أذكار المساء.", en: "Between Asr and Isha, and evening adhkar are not logged."}};
    },
    ctx => { // Quran goal remaining, derived from real numbers
      const q = ctx.quran || {}, left = num(q.goal) !== null && num(q.read) !== null ? q.goal - q.read : 0;
      const f = (ctx.prayers || []).find(p => p.k === "fajr"); if (left <= 0 || (f && ctx.now < f.at) || ctx.hour >= (ctx.sleepHour || 22)) return null;
      return {id: "quran-left", prio: 60, ctx: "quran",
        ar: {title: `متبقي لك ${left} ${left === 1 ? "صفحة" : left === 2 ? "صفحتان" : left <= 10 ? "صفحات" : "صفحة"} من ورد اليوم`, why: `قرأت ${q.read} من ${q.goal}`, cta: "أكمل القراءة"},
        en: {title: `${left} page${left === 1 ? "" : "s"} left of today's goal`, why: `${q.read} of ${q.goal} read`, cta: "Continue reading"},
        /* «أكمل القراءة» means reading, so it opens the reader at the remembered page, not the record sheet: the sheet counts
           pages you already read, and it cannot open the page you were on. Recording keeps its own door on the Record tab and
           on the Quran card (js/today.js, «افتح المصحف عند صفحة N»). */
        action: {type: "mushaf"}, explain: {ar: "ورد اليوم لم يكتمل بعد، والعدد محسوب من تسجيلك.", en: "Today's goal is not finished; the number comes from your own log."}};
    },
    ctx => { // focus time: working hours, a real open priority, not a rest day
      const w = ctx.workHours || [9, 17], p = (ctx.openPriorities || [])[0];
      if (ctx.off || !p || ctx.hour < w[0] || ctx.hour >= w[1]) return null;
      return {id: "focus-task", prio: 55, ctx: "work",
        ar: {title: "وقت التركيز", why: p.t, cta: "ابدأ المهمة"}, en: {title: "Focus time", why: p.t, cta: "Start the task"},
        action: {type: "scroll", target: "priorities", view: "work"}, explain: {ar: "ساعات العمل ولديك أولوية مفتوحة.", en: "Working hours and you have an open priority."}};
    },
    /* #73: «وقفة قبل النوم» is the home's one evening-review entry. The engine used to propose «ختام اليوم» here,
       which led into the same review a second time on the same screen, so the rule is gone rather than reworded. */
  ];
  /* Hayati 3.0: free time is worth something too. Lowest priority of the real suggestions, so worship, logging and the day's
     commitments always come first; it never invents a responsibility, it offers one thing to read, solve or watch. */
  RULES.push(ctx => {
    const c = ctx.discover; if (!c || !c.id) return null;
    const n = ctx.next, m = num(c.mins), soon = n && m !== null && m > 0 && m <= 60;
    return {id: "discover:" + c.id, prio: 40, ctx: "free-time",
      ar: {title: ctx.allDone ? "يومك ماشي كويس. خد حاجة لنفسك" : soon ? `معاك ${m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : m <= 10 ? m + " دقايق" : m + " دقيقة"} قبل ${PRAYER_AR[n.k] || "الصلاة"}` : "معاك وقت؟ خلّيه مفيد", why: c.ar, cta: c.ctaAr || "افتحه"},
      en: {title: ctx.allDone ? "Your day is in good shape. Take something for yourself" : soon ? `${m} minutes before ${PRAYER_EN[n.k] || "prayer"}` : "Got time? Make it count", why: c.en, cta: c.ctaEn || "Open it"},
      action: {type: "explore", id: c.id}, explain: {ar: "مفيش حاجة ملحّة دلوقتي، فده اقتراح من اهتماماتك يناسب الوقت اللي معاك.", en: "Nothing pressing right now, so here is something from your interests that fits the time you have."}};
  });
  const REST = {id: "rest", prio: 0, ctx: "rest",
    ar: {title: "مساحة للراحة", why: "لا شيء يحتاج انتباهك الآن", cta: ""}, en: {title: "Room to rest", why: "Nothing needs your attention right now", cta: ""},
    action: null, explain: {ar: "لا توجد توصية مناسبة الآن.", en: "No suggestion fits right now."}};

  function dismissed(store, id, now){ const u = store && store.dismissed && store.dismissed[id]; return num(u) !== null && u > now; }
  /* eligible recommendations, best first. Ties break on id so the order never flips between runs. */
  function rank(ctx, store, skip){
    if (!ctx || !ctx.live || (store && store.enabled === false)) return [];
    const out = []; for (const r of RULES){ let x = null; try { x = r(ctx); } catch(e){ x = null; } if (x) out.push(x); }
    return out.filter(r => !dismissed(store, r.id, ctx.now) && !(skip || []).includes(r.id)).sort((a, b) => b.prio - a.prio || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  function pick(ctx, store, skip){ const l = rank(ctx, store, skip); return l.length ? l[0] : (ctx && ctx.live && !(store && store.enabled === false) ? REST : null); }
  /* "not now" hides a suggestion for two hours; "dismiss" for 18 hours, so it is gone for the rest of the day but back the next morning */
  const SNOOZE_MS = 2 * HOUR, DISMISS_MS = 18 * HOUR;
  function dismiss(store, id, now, kind){
    const d = Object.assign({}, store && store.dismissed); for (const k of Object.keys(d)) if (!(d[k] > now)) delete d[k];
    d[id] = now + (kind === "snooze" ? SNOOZE_MS : DISMISS_MS); return {dismissed: d, enabled: !(store && store.enabled === false)};
  }
  const api = {rank, pick, dismiss, RULES, REST, SNOOZE_MS, DISMISS_MS};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiContext = api;
})(typeof window !== "undefined" ? window : globalThis);
