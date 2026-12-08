/* Concept A: Editorial Quran Companion | رفيق القرآن: صفحة الكتاب
   The day reads like a well-set page of a book, not a dashboard. Typography, rhythm and hairline rules do the grouping; there
   are almost no boxes. Prototype code (docs/quran-journey/c-design), not production code.
   - Every passage, amount, forecast, cycle and total comes from the model (proto/data.js) or a direct engine call
     (HayatiPlan / HayatiQuran). Nothing here computes a portion or a forecast itself.
   - Quran text only through K.ayahs / K.basmala / K.surahTitle (quran.json). Hadith only through K.hadith (hadith.json).
   - Every string goes through K.L(ar, en). */
(function(){
  "use strict";
  const Q = window.HayatiQuran, P = window.HayatiPlan;
  const L = (ar, en) => K.L(ar, en), esc = K.esc, N = v => K.n(v);
  /* state that outlives a screen change (ui.local is reset on navigation) */
  const A = {shift: 0, saved: new Set(["zx-rev-1", "zq-54-17"]), size: 1, bound: false, timer: null, hidden: new Set(), queued: new Set(), sugg: new Set(), invUndo: []};

  /* ---------- words and numbers (facts, never scores) ---------- */
  const W = {
    ayah: ["آية واحدة", "آيتين", "آيات", "آية", "ayah", "ayahs"], page: ["صفحة واحدة", "صفحتين", "صفحات", "صفحة", "page", "pages"],
    rub: ["ربع واحد", "ربعين", "أرباع", "ربع", "quarter-hizb", "quarter-hizbs"], hizb: ["حزب واحد", "حزبين", "أحزاب", "حزب", "hizb", "hizbs"],
    juz: ["جزء واحد", "جزأين", "أجزاء", "جزء", "juz", "juz"], surah: ["سورة واحدة", "سورتين", "سور", "سورة", "surah", "surahs"],
    cut: ["منزل واحد", "منزلين", "منازل", "منزل", "weekly portion", "weekly portions"], session: ["جلسة واحدة", "جلستين", "جلسات", "جلسة", "session", "sessions"],
    day: ["يوم واحد", "يومين", "أيام", "يوم", "day", "days"], piece: ["مقطع واحد", "مقطعين", "مقاطع", "مقطع", "passage", "passages"],
    min: ["دقيقة", "دقيقتين", "دقايق", "دقيقة", "minute", "minutes"], plan: ["خطة واحدة", "خطتين", "خطط", "خطة", "plan", "plans"]
  };
  function cnt(v, u){
    const w = W[u] || W.ayah;
    if (K.lang === "en") return `${N(v)} ${v === 1 ? w[4] : w[5]}`;
    if (!Number.isInteger(v)) return `${N(v)} ${w[3]}`;
    if (v === 1) return w[0];
    if (v === 2) return w[1];
    if (v >= 3 && v <= 10) return `${v} ${w[2]}`;
    return `${N(v)} ${w[3]}`;
  }
  const WD = {ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    sar: ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], sen: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]};
  const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; /* the week starts on Saturday in Egypt */
  const wd = i => L(WD.ar[i], WD.en[i]);
  const T = () => QJ.TODAY;
  const day = d => K.day(d);
  const dayShort = d => K.day(d, {weekday: "long", day: "numeric", month: "short"});
  const rel = d => (d === T() ? L("النهارده", "today") : d === P.addDays(T(), 1) ? L("بكرة", "tomorrow") : day(d));
  const pass = set => K.passage(set);
  const tone = t => "a-t-" + (t || "read");
  const trackName = t => (t === "teacher" ? L("مع المحفظ", "With the teacher") : K.track(t));
  const planTitle = (m, id) => { const t = m.titles[id]; return t ? L(t.ar, t.en) : id; };
  function daysText(days){
    if (!days || days.length === 7) return L("كل يوم", "every day");
    if (days.length === 6){ const off = [0, 1, 2, 3, 4, 5, 6].find(d => !days.includes(d)); return L(`كل يوم ما عدا ${WD.ar[off]}`, `every day except ${WD.en[off]}`); }
    const list = WEEK_ORDER.filter(d => days.includes(d)).map(wd);
    return list.length > 1 ? list.slice(0, -1).join(L("، ", ", ")) + L(" و", " and ") + list[list.length - 1] : list[0] || "";
  }

  /* ---------- small builders ---------- */
  const attrs = o => Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => v === true ? ` ${k}` : ` ${k}="${esc(v)}"`).join("");
  function act(name, label, o){ o = o || {}; return `<button type="button" class="${o.cls || "a-link"}" data-act="${name}"${attrs(Object.assign({"data-k": o.k}, o.a))}>${label}</button>`; }
  function go(screen, label, o){ o = o || {}; return `<a href="#" class="${o.cls || "a-link"}" data-go="${screen}"${attrs(Object.assign({"data-k": o.k, "data-local": o.local ? JSON.stringify(o.local) : null}, o.a))}>${label}</a>`; }
  const sh = (text, o) => `<h2 class="a-sh${o && o.cls ? " " + o.cls : ""}"${o && o.id ? ` id="${o.id}"` : ""}><span>${text}</span>${o && o.aside ? `<span class="a-sh-a">${o.aside}</span>` : ""}</h2>`;
  /* the 8-point star: K.STAR (the app's own pattern tile) as a large fleuron where a portion is complete; the kit's star8 icon inline */
  const star = cls => (cls === "a-star-s" ? `<span class="a-star-s" aria-hidden="true">${K.icon("star8", null, 16)}</span>` : `<span class="a-star" aria-hidden="true"></span>`);
  const sep = `<span class="a-dot" aria-hidden="true"> · </span>`;
  const DEST_SHORT = {wird: ["وردي", "Today"], hifz: ["محفوظي", "Memorized"], plans: ["خطتي", "Plans"], mushaf: ["المصحف", "Mushaf"], journey: ["رحلتي", "Journey"]};

  function subnav(screen){
    const cur = K.destOf(screen);
    return `<nav class="a-nav" aria-label="${L("أقسام القرآن", "Quran sections")}"><ul>` + K.DEST.map(d => `<li><a href="#" data-go="${d.id}" data-k="nav-${d.id}"${d.id === cur ? ' aria-current="page"' : ""}>${L(DEST_SHORT[d.id][0], DEST_SHORT[d.id][1])}</a></li>`).join("") + `</ul></nav>`;
  }
  function mast(title, o){
    o = o || {};
    const top = o.date ? `<p class="a-date">${esc(day(T()))}${sep}<span class="a-hijri">${esc(K.hijri(T()))}</span></p>` : o.kicker ? `<p class="a-date">${o.kicker}</p>` : "";
    return `<header class="a-mast${o.cls ? " " + o.cls : ""}">${top}<h1 class="a-title">${title}</h1>${o.sub ? `<p class="a-sub">${o.sub}</p>` : ""}</header>`;
  }
  function frame(screen, ui, body, cls){
    return `<div class="a-root ${cls || ""}" style="--a-star:${esc(K.STAR)}">${ui.chromeOn ? subnav(screen) : ""}<div class="a-page">${body}</div></div>`;
  }
  const spread = (main, margin, label) => `<div class="a-spread"><div class="a-main">${main}</div>${margin ? `<aside class="a-margin" aria-label="${label || L("في الهامش", "In the margin")}">${margin}</aside>` : ""}</div>`;

  /* ---------- the day's sessions ---------- */
  const nextOf = m => m.today.find(e => e.status === "partial") || m.today.find(e => e.status !== "done") || null;
  function teacherEntries(m){
    return m.teacher.map(s => ({id: s.id, teacher: true, track: "teacher", kind: s.kind, ranges: s.ranges, done: s.done, status: s.status, ayahs: Q.count(s.ranges),
      openAyahs: Q.count(Q.subtract(s.ranges, s.done)), note: s.note, pages: K.pages(s.ranges), min: null, resume: null}));
  }
  /* the session a screen works on: the one asked for, else the next, else a teacher assignment, else a free passage (never recorded) */
  function sessionFor(m, ui, prefer){
    const id = ui.local.sid, all = m.today.concat(teacherEntries(m));
    let e = id && all.find(x => x.id === id);
    if (!e && prefer) e = m.today.find(x => x.track === prefer && x.status !== "done");
    if (!e) e = nextOf(m) || all.find(x => x.status !== "done") || null;
    return e;
  }
  function freePassage(m){
    /* no session today: practise on what is declared, or on an-Nas for a first use. Nothing is recorded from it. */
    const inv = Q.normalize(m.inv);
    const r = inv.length ? [[inv[0][0], Math.min(inv[0][1], inv[0][0] + 6)]] : Q.surah(114);
    return {id: "free", free: true, track: "read", ranges: r, done: [], status: "planned", ayahs: Q.count(r), openAyahs: Q.count(r), pages: K.pages(r), resume: null};
  }
  const ayahRef = g => { const [su, a] = Q.sa(g); return L(`${K.surah(su)} ${a}`, `${QJ.NAMES.en[su - 1]} ${a}`); };
  const startScreen = e => (e.teacher ? "recite" : e.track === "sabaq" ? "guided" : "mushaf");
  function amountText(e){
    if (e.teacher || e.free || !e.p) return cnt(e.ayahs, "ayah");
    const p = e.p, out = [];
    if (e.amt) out.push(L(`${cnt(e.amt.n, p.unit)} بدل ${cnt(p.amount, p.unit)}`, `${cnt(e.amt.n, p.unit)} instead of ${cnt(p.amount, p.unit)}`));
    else if (p.unit !== "ayah") out.push(cnt(P.units(e.ranges, p.unit, p.cuts), p.unit));
    out.push(cnt(e.ayahs, "ayah"));
    if (e.items && e.items.length > 1) out.push(cnt(e.items.length, "piece"));
    return out.join(" · ");
  }
  function statusWord(e, isNext){
    if (e.status === "done") return `<span class="a-st a-st-done">${K.icon("check")} ${L("تم", "Done")}</span>`;
    if (e.status === "partial") return `<span class="a-st a-st-part">${L(`بدأت، فاضل ${cnt(e.openAyahs, "ayah")}`, `started, ${cnt(e.openAyahs, "ayah")} left`)}</span>`;
    if (isNext) return `<span class="a-st a-st-next">${L("التالي", "Next")}</span>`;
    return `<span class="a-st">${L("مخطط", "Planned")}</span>`;
  }
  const startLabel = e => (e.status === "partial" && e.resume ? L(`كمّل من الآية ${e.resume[1]}`, `Continue from ayah ${e.resume[1]}`) : L("ابدأ", "Start"));

  /* ---------- Zād: the lede ---------- */
  function zadVars(m){
    const t = m.tomorrow[0];
    return {next: t ? K.range(t.ranges) : L("الجلسة الجاية", "the next session"), surah: "", juz: "", material: ""};
  }
  function lede(m, ui, ctx, vars){
    const mode = ui.state.m; if (mode === "hidden") return "";
    const msg = ZAD.pick(ctx, T(), A.shift); if (!msg || A.hidden.has(msg.id)) return "";
    const text = esc(ZAD.fill(L(msg.ar, msg.en), vars || zadVars(m))), saved = A.saved.has(msg.id), open = !!ui.local.zadmenu;
    const menuBtn = `<button type="button" class="a-ic" data-act="zadmenu" aria-expanded="${open}" aria-label="${L("خيارات رسالة زاد", "Zad message options")}">${K.icon("more")}</button>`;
    const menu = open ? `<div class="a-zmenu" role="group" aria-label="${L("خيارات الرسالة", "Message options")}">` +
      act("zadnext", L("رسالة تانية", "Another message")) + act("zadsave", saved ? L("محفوظة في زاد", "Saved to Zad") : L("احفظها", "Save it"), {a: {"aria-pressed": String(saved)}}) +
      act("zadsrc", L("المصدر", "Source"), {a: {"aria-expanded": String(!!ui.local.zadsrc)}}) + act("zadreduce", mode === "reduced" ? L("رجّعها كاملة", "Show in full") : L("قلّلها", "Reduce")) + act("zadhide", L("اخفِ الرسايل", "Hide messages")) +
      go("zad", L("مكتبة زاد", "Zad library")) + `</div>` : "";
    const src = ui.local.zadsrc ? `<p class="a-zsrc">${L("كلام حياتي، مش نص ديني. مسودة للتجربة؛ الكتالوج النهائي بيتكتب ويتراجع في المرحلة D.", "Hayati's own words, not a religious text. A draft for testing; the final catalogue is written and reviewed in Batch D.")}</p>` : "";
    if (mode === "reduced") return `<div class="a-lede a-lede-r"><p><span class="a-cat">${L("زاد", "Zad")}</span> ${text}</p>${menuBtn}</div>${menu}${src}`;
    return `<figure class="a-lede"><blockquote>${text}</blockquote><figcaption><span>${L("زاد الحافظ · من كلام حياتي · مسودة", "Zad al-Hafiz · Hayati's words · draft")}</span>${menuBtn}</figcaption>${menu}${src}</figure>`;
  }

  /* ---------- the hero: a typographic standfirst, never a box ---------- */
  function heroKind(m){
    const f = m.flags;
    if (f.first) return "first";
    if (f.noPlan) return "noplan";
    if (f.returning && nextOf(m)) return "returning";
    if (f.done) return "done";
    if (f.rest || !m.today.length) return "rest";
    if (nextOf(m) && nextOf(m).status === "partial") return "partial";
    if (f.paused) return "paused";
    return "next";
  }
  function shortChoices(m, ui, e){
    if (!e || !e.p) return "";
    const open = !!ui.local.short, items = [];
    /* a lighter day is offered only where half the amount really gives fewer ayahs (consolidation pieces, for one, do not split) */
    const liteOf = x => { if (!x.p || x.status !== "planned" || x.track === "sabaq") return null; const n = Math.max(1, Math.ceil(x.p.amount / 2)); if (n >= x.p.amount) return null;
      const r = P.materialize(x.p, m.ctx, T(), {amount: n, now: m.NOW}); return r && Q.count(r.ranges) < Q.count(x.ranges) ? {x, n, r} : null; };
    const lt = [e].concat(m.today.filter(x => x !== e)).map(liteOf).find(Boolean);
    if (lt){ const {x, n, r} = lt; items.push(["lite", x.plan, L("يوم أخف", "A lighter day"), L(`${planTitle(m, x.plan)}: ${K.range(r.ranges)} بدل ${K.range(x.ranges)}، النهارده بس. بكرة يرجع ${cnt(x.p.amount, x.p.unit)}.`, `${planTitle(m, x.plan)}: ${K.range(r.ranges)} instead of ${K.range(x.ranges)}, today only. Tomorrow it is back to ${cnt(x.p.amount, x.p.unit)}.`), n]); }
    const sabaq = m.plans.find(p => p.track === "sabaq" && p.state === "active");
    if (sabaq) items.push(["pause", sabaq.id, L("وقّف الحفظ الجديد", "Pause new memorization"), L(`${planTitle(m, sabaq.id)} يقف؛ الربط والمراجعة مكمّلين. ترجّعه بضغطة من هنا.`, `${planTitle(m, sabaq.id)} pauses; consolidation and revision go on. One tap here resumes it.`)]);
    const man = m.today.find(x => x.track === "manzil" && x.status === "planned");
    if (man){ const small = man.p.unit === "ayah" ? 5 : 1, r = small < man.p.amount ? P.materialize(man.p, m.ctx, T(), {amount: small, now: m.NOW}) : null;
      if (r) items.push(["small", man.plan, L("مراجعة صغيرة", "A small revision"), L(`${planTitle(m, man.plan)}: ${K.range(r.ranges)} بس (${cnt(small, man.p.unit)}).`, `${planTitle(m, man.plan)}: only ${K.range(r.ranges)} (${cnt(small, man.p.unit)}).`), small]); }
    if (!items.length) return "";
    const btn = act("short", `${K.icon("clock")} ${L("وقتي ضيق النهارده", "Short on time today")}`, {cls: "a-link a-quiet", a: {"aria-expanded": String(open), "aria-controls": "a-short"}});
    const list = open ? `<ol class="a-short" id="a-short">` + items.map(([k, plan, name, what, n]) =>
      `<li><p><b>${name}</b> ${esc(what)}</p>${act("shortpick", L("اختار ده", "Choose this"), {k: k, a: {"data-plan": plan, "data-n": n}})}</li>`).join("") + `</ol>` : "";
    return btn + list;
  }
  function chosenShort(m, ui){
    const c = ui.local.chosen; if (!c) return null;
    if (c.k === "pause") return {k: "pause", plan: c.plan};
    const p = m.plans.find(x => x.id === c.plan); if (!p) return null;
    const rec = P.materialize(p, m.ctx, T(), {amount: c.n, now: m.NOW});
    return rec ? {k: c.k, plan: c.plan, ranges: rec.ranges} : null;
  }
  function recovery(m, ui, e){
    const p = e.p; if (!p) return "";
    const others = m.plans.filter(x => x.id !== p.id), endOf = q => { const pv = P.preview(p, q, m.ctx, others); return pv.after && pv.after.end; };
    const start2 = P.addDays(T(), 2), rows = [];
    const cont = P.recover(p, m.ctx, "continue");
    rows.push(["continue", L("كمّل من آخر موضع", "Continue from where you stopped"), L(`تبدأ النهارده من ${K.range(e.ranges)}، وآخر جلسة ${day(endOf(cont))}.`, `Starts today at ${K.range(e.ranges)}; last session ${day(endOf(cont))}.`), true]);
    const lite = P.recover(p, m.ctx, "lighten");
    rows.push(["lighten", L("خفّف أسبوع", "Lighten for a week"), L(`${cnt(p.amount, p.unit)} تبقى ${cnt(lite.lite.amount, p.unit)} لحد ${day(lite.lite.to)}، وآخر جلسة ${day(endOf(lite))}.`, `${cnt(p.amount, p.unit)} becomes ${cnt(lite.lite.amount, p.unit)} until ${day(lite.lite.to)}; last session ${day(endOf(lite))}.`)]);
    const res = P.recover(p, m.ctx, "reschedule", {start: start2});
    rows.push(["reschedule", L("ابدأ يوم تاني", "Start another day"), L(`تبدأ ${day(res.start)}، وآخر جلسة ${day(endOf(res))}.`, `Starts ${day(res.start)}; last session ${day(endOf(res))}.`)]);
    rows.push(["redistribute", L("وزّع على الأيام الجاية", "Spread over the coming days"), p.end ? L("نفس تاريخ النهاية، والمقدار يزيد لحد مرة ونص بالكتير.", "Same end date; the amount grows to at most one and a half times.") : L("محتاجة تاريخ نهاية للخطة، والخطة دي ملهاش.", "Needs a plan end date, and this plan has none."), false, !p.end]);
    rows.push(["pause", L("وقّفها مؤقتًا", "Pause it"), L("الخطة تقف ومكانك محفوظ لحد ما ترجّعها.", "The plan stops and your place is kept until you resume it.")]);
    const open = !!ui.local.recov;
    return act("recov", L("طرق تانية للرجوع", "Other ways back"), {cls: "a-link a-quiet", a: {"aria-expanded": String(open), "aria-controls": "a-recov"}}) +
      (open ? `<div id="a-recov" class="a-recov"><p class="a-note">${L(`الاختيارات دي لخطة «${planTitle(m, p.id)}». كل خطة ليها اختيارها في خطتي، وكل اختيار بيتعاين قبل ما يتحفظ.`, `These apply to “${planTitle(m, p.id)}”. Each plan has its own choice in Plans, and each choice is previewed before it is saved.`)}</p><ol class="a-short">` +
        rows.map(([k, name, what, def, off]) => `<li${off ? ' class="a-off"' : ""}><p><b>${name}</b>${def ? ` <span class="a-def">${L("الافتراضي", "default")}</span>` : ""} ${esc(what)}</p>${off ? "" : act("recpick", L("عاين", "Preview"), {k: k})}</li>`).join("") + `</ol></div>` : "");
  }
  /* the hero block: lede + standfirst. Used by وردي and by the gallery. */
  function heroBlock(m, ui, kind){
    kind = kind || heroKind(m);
    const ctx = ZAD.situation(m), e = nextOf(m), ch = chosenShort(m, ui);
    let sf = "";
    if (kind === "first"){
      sf = `<div class="a-sf"><p class="a-kick">${L("أول مرة هنا", "First time here")}</p>` +
        `<p class="a-sf-big">${L("سجّل اللي حافظه، واعمل خطة تمشي عليها.", "Record what you know, then make a plan to follow.")}</p>` +
        `<p class="a-sf-m">${L("بعدها هنا كل يوم: تحفظ إيه، تراجع إيه، ومن أنهي آية بالظبط. ورد التلاوة شغّال من دلوقتي.", "Then each day this page says what to memorize, what to revise and the exact ayah to start from. Daily reading works already.")}</p>` +
        `<div class="a-cta">${go("hifz", L("سجّل محفوظك", "Record your memorization"), {cls: "a-btn"})}${go("builder", L("اعمل خطة", "Make a plan"), {cls: "a-link", local: {mode: 1}})}</div></div>`;
    } else if (kind === "noplan"){
      sf = `<div class="a-sf"><p class="a-kick">${L("محفوظك المسجّل", "Your recorded memorization")}</p>` +
        `<p class="a-sf-pass">${L(`${cnt(m.totals.juzFull, "juz")} كاملة`, `${cnt(m.totals.juzFull, "juz")} complete`)}${m.totals.juzPartial ? L(` و${cnt(m.totals.juzPartial, "juz")} فيها محفوظ`, ` and ${cnt(m.totals.juzPartial, "juz")} in part`) : ""}</p>` +
        `<p class="a-sf-m">${cnt(m.totals.ayahs, "ayah")}${sep}${L("مفيش خطة مراجعة لسه. نعمل واحدة تمشي على محفوظك؟", "No revision plan yet. Shall we make one over what you know?")}</p>` +
        `<div class="a-cta">${go("builder", L("اعمل خطة مراجعة", "Make a revision plan"), {cls: "a-btn", local: {mode: 3}})}${go("hifz", L("راجع محفوظك", "Check your memorization"))}</div></div>`;
    } else if (kind === "done"){
      const t = m.tomorrow[0];
      sf = `<div class="a-sf a-sf-done"><p class="a-kick">${L("اتسجّل كله", "All recorded")}</p><p class="a-sf-big">${L("خلّصت ورد النهارده.", "Today's portion is done.")}</p>` +
        (t ? `<p class="a-sf-m">${L("بكرة تبدأ من", "Tomorrow begins at")} ${pass(t.ranges)}${sep}<span class="${tone(t.track)}">${trackName(t.track)}</span></p>` : "") +
        `<div class="a-cta">${act("extra", L("جلسة زيادة", "An extra session"), {cls: "a-link"})}</div></div>`;
    } else if (kind === "rest"){
      const t = m.tomorrow[0];
      sf = `<div class="a-sf"><p class="a-kick">${L("النهارده", "Today")}</p><p class="a-sf-big">${L("النهارده يوم راحة في خطتك.", "Today is a rest day in your plan.")}</p>` +
        (t ? `<p class="a-sf-m">${L("بكرة:", "Tomorrow:")} ${pass(t.ranges)}${sep}<span class="${tone(t.track)}">${trackName(t.track)}</span></p>` : "") +
        `<div class="a-cta">${go("mushaf", L("مراجعة خفيفة", "A light revision"), {cls: "a-link", local: {free: 1}})}</div></div>`;
    } else if (e){
      const isRet = kind === "returning", part = e.status === "partial";
      const lite = ch && ch.plan === e.plan && ch.ranges ? ch.ranges : null, ranges = lite || e.ranges;
      const kick = isRet ? L("نكمل من آخر موضع وقفت عنده", "We pick up where you stopped") : part ? L("كمّل", "Continue") : L("التالي", "Next");
      sf = `<div class="a-sf"><p class="a-kick">${kick}${sep}<span class="${tone(e.track)}">${trackName(e.track)}</span>${e.cyc ? `${sep}${L("الدورة " + e.cyc, "cycle " + e.cyc)}` : ""}</p>` +
        `<p class="a-sf-pass">${pass(ranges)}</p>` +
        `<p class="a-sf-m">${esc(planTitle(m, e.plan))}${sep}${lite ? L(`${cnt(Q.count(lite), "ayah")}، يوم أخف`, `${cnt(Q.count(lite), "ayah")}, a lighter day`) : esc(amountText(e))}${sep}${esc(K.estimate(e.min))}</p>` +
        (part ? `<p class="a-sf-m a-sf-done-l">${K.icon("check")} ${L("اتسجّل", "Recorded")} ${pass(e.done)}${sep}${L(`فاضل ${cnt(e.openAyahs, "ayah")}`, `${cnt(e.openAyahs, "ayah")} left`)}</p>` : "") +
        (e.amt ? `<p class="a-sf-m">${L(`اخترت يوم أخف لـ«${planTitle(m, e.plan)}». بكرة يرجع ${cnt(e.p.amount, e.p.unit)}.`, `You chose a lighter day for “${planTitle(m, e.plan)}”. Tomorrow it is back to ${cnt(e.p.amount, e.p.unit)}.`)}</p>` : "") +
        (lite ? `<p class="a-sf-m">${L("يوم أخف النهارده بس.", "Lighter for today only.")} ${act("unshort", L("رجّع المقدار العادي", "Back to the usual amount"))}</p>` : "") +
        (kind === "paused" || (ch && ch.k === "pause") ? `<p class="a-sf-m">${L("الحفظ الجديد متوقف، والمراجعة مكمّلة.", "New memorization is paused; revision goes on.")} ${act(ch && ch.k === "pause" ? "unshort" : "resumeNew", L("رجّع الحفظ", "Resume memorizing"))}</p>` : "") +
        `<div class="a-cta">${go(startScreen(e), (isRet ? L("كمّل", "Continue") : startLabel(e)) + " " + K.icon("chev"), {cls: "a-btn", local: {sid: e.id}, k: "hero-start"})}` +
        (isRet ? recovery(m, ui, e) : shortChoices(m, ui, e)) + `</div></div>`;
    }
    const zctx = kind === "noplan" ? "patience" : ctx;
    return `<section class="a-hero" aria-label="${L("ورد النهارده", "Today's portion")}">${lede(m, ui, zctx)}${sf}</section>`;
  }

  /* ---------- وردي: the day's order as a typographic index ---------- */
  function dayIndex(m, ui){
    const e0 = nextOf(m), ch = chosenShort(m, ui), pausedNow = ch && ch.k === "pause";
    const list = m.today.filter(e => !(pausedNow && e.track === "sabaq"));
    const tch = teacherEntries(m), total = list.length + tch.length, doneN = list.concat(tch).filter(e => e.status === "done").length;
    if (!m.plans.length && !tch.length){
      const rows = [["sabaq", 1], ["sabqi", 2], ["manzil", 3]].map(([t, mode], i) => `<li class="a-ix-row a-ix-empty"><span class="a-ix-n">${i + 1}</span><div class="a-ix-b"><p class="a-ix-h"><span class="a-ix-track ${tone(t)}">${trackName(t)}</span></p><p class="a-ix-m">${L("مفيش خطة لسه.", "No plan yet.")}</p></div>${go("builder", L("اعمل خطة", "Make a plan"), {cls: "a-ix-go", local: {mode: mode === 2 ? 2 : mode === 3 ? (m.totals.ayahs ? 3 : 1) : 1}, k: "empty-" + t})}</li>`).join("");
      return `<section class="a-ix" aria-labelledby="a-ix-h">${sh(L("ترتيب اليوم", "The day's order"), {id: "a-ix-h"})}<ol class="a-ix-list">${rows}</ol></section>`;
    }
    const row = (e, i) => {
      const isNext = e0 && e.id === e0.id, lite = ch && ch.plan === e.plan && ch.ranges;
      const cls = ["a-ix-row", e.status === "done" ? "is-done" : "", e.status === "partial" ? "is-part" : "", isNext ? "is-next" : ""].filter(Boolean).join(" ");
      const meta = [lite ? L(`${cnt(Q.count(ch.ranges), "ayah")}، يوم أخف`, `${cnt(Q.count(ch.ranges), "ayah")}, lighter`) : amountText(e)];
      if (e.cyc && e.p){ const st = m.st[e.plan]; meta.push(L(`الدورة ${e.cyc}، فاضل ${cnt(st.left, "session")}`, `cycle ${e.cyc}, ${cnt(st.left, "session")} left`)); }
      if (e.teacher && e.note) meta.push(e.note);
      const action = e.status === "done" ? "" : isNext ? `<span class="a-ix-up">${L("فوق", "above")}</span>` : go(startScreen(e), e.status === "partial" ? L("كمّل", "Continue") : L("ابدأ", "Start"), {cls: "a-ix-go", local: {sid: e.id}, k: "row-" + e.id});
      return `<li class="${cls}"><span class="a-ix-n">${i}</span><div class="a-ix-b"><p class="a-ix-h"><span class="a-ix-track ${tone(e.track)}">${trackName(e.track)}</span>${statusWord(e, isNext)}</p>` +
        `<p class="a-ix-p">${pass(lite ? ch.ranges : e.ranges)}</p><p class="a-ix-m">${esc(meta.join(" · "))}</p></div>${action}</li>`;
    };
    /* a one-line order would only repeat the standfirst above it */
    const solo = total === 1 && e0 && list.concat(tch)[0].id === e0.id;
    let rows = solo ? "" : list.map((e, i) => row(e, i + 1)).join("") + tch.map((e, i) => row(e, list.length + i + 1)).join("");
    const quiet = [];
    const heroSaysPause = !!e0 && (pausedNow || heroKind(m) === "paused");
    if ((pausedNow || m.flags.paused) && !heroSaysPause) quiet.push(L("الحفظ الجديد متوقف بطلبك.", "New memorization is paused at your request.") + " " + act(pausedNow ? "unshort" : "resumeNew", L("رجّعه", "Resume it")));
    const tracksToday = new Set(list.map(e => e.track)), planned = new Set(m.plans.filter(p => p.state === "active").map(p => p.track));
    const missing = ["sabqi", "manzil", "sabaq"].filter(t => planned.has(t) && !tracksToday.has(t) && !(t === "sabaq" && (m.flags.paused || pausedNow)));
    if (missing.length && list.length) quiet.push(L("مفيش النهارده في: ", "Nothing today in: ") + missing.map(t => trackName(t)).join(L("، ", ", ")) + ". " + go("plans", L("خططك", "Your plans")));
    const aside = total ? L(`اتسجّل ${doneN} من ${total}`, `${doneN} of ${total} recorded`) : "";
    return `<section class="a-ix" aria-labelledby="a-ix-h">${sh(L("ترتيب اليوم", "The day's order"), {id: "a-ix-h", aside})}` +
      (rows ? `<ol class="a-ix-list">${rows}</ol>` : solo ? `<p class="a-note">${L("جلسة واحدة النهارده، وهي اللي فوق.", "One session today: the one above.")}</p>` : `<p class="a-note">${L("مفيش جلسات مخططة النهارده.", "No sessions planned today.")}</p>`) +
      (quiet.length ? `<p class="a-ix-quiet">${quiet.join(" ")}</p>` : "") + (m.flags.done ? `<p class="a-fleuron">${star()}</p>` : "") + `</section>`;
  }
  function readingColophon(m, ui){
    const r = m.reading, read = ui.local.read !== undefined ? ui.local.read : r.readToday;
    const goal = r.goal ? L(`قريت ${read} من ${r.goal} ${r.goal > 10 || r.goal < 3 ? "صفحة" : "صفحات"} النهارده`, `${read} of ${r.goal} pages read today`) : L("مفيش ورد يومي محدد", "No daily page goal set");
    return `<section class="a-colo" aria-labelledby="a-read-h">${sh(L("ورد التلاوة", "Daily reading"), {id: "a-read-h", aside: L("مستقل عن الحفظ والمراجعة", "independent of memorizing and revising")})}` +
      `<p class="a-colo-l">${K.icon("bookmark")} ${L("علامة الختمة عند صفحة", "Khatma bookmark at page")} <b class="a-num">${N(r.page)}</b>${sep}${goal}${r.target ? `${sep}${L("الختمة قبل", "khatma by")} ${esc(day(r.target))}` : ""}${r.khatmas ? `${sep}${L(`${r.khatmas === 2 ? "ختمتين" : r.khatmas + " ختمات"} قبل كده`, `${r.khatmas} earlier khatmas`)}` : ""}</p>` +
      `<div class="a-colo-a">${go("mushaf", L(`افتح المصحف عند صفحة ${r.page}`, `Open the Mushaf at page ${r.page}`), {cls: "a-link", local: {read: 1}})}` +
      `<span class="a-step" role="group" aria-label="${L("الصفحات المقروءة النهارده", "Pages read today")}">${act("read", K.icon("minus", L("صفحة أقل", "One page less")), {cls: "a-ic", k: "minus", a: {"data-d": -1}})}<output class="a-num" aria-live="polite">${read}</output>${act("read", K.icon("plus", L("صفحة زيادة", "One page more")), {cls: "a-ic", k: "plus", a: {"data-d": 1}})}</span></div>` +
      `<p class="a-note">${L("المراجعة والحفظ مش بيحرّكوا العلامة، والقراءة مش بتتحسب حفظ.", "Revision and memorization never move the bookmark, and reading never counts as memorization.")}</p></section>`;
  }
  function weekRun(m){
    if (!m.week.length) return "";
    const items = m.week.slice(1).map(d => `<li><span class="a-wk2-d">${esc(K.weekdayShort(d.day))}</span>${d.ayahs ? `<span class="a-wk2-a">${cnt(d.ayahs, "ayah")}</span><span class="a-wk2-m">${L(`حوالي ${d.min} دقيقة`, `about ${d.min} min`)}</span>` : `<span class="a-wk2-a a-wk2-r">${L("راحة", "rest")}</span>`}</li>`).join("");
    return `<section class="a-run" aria-labelledby="a-wk-h">${sh(L("الأسبوع الجاي", "The week ahead"), {id: "a-wk-h", aside: L("تقديري", "estimates")})}<ul class="a-wk2">${items}</ul>` +
      `<p class="a-note">${go("journey", L("الجلسات بالآية في رحلتي", "Sessions by ayah in Journey"))}</p></section>`;
  }
  const REASON = {again: ["قلت «أحتاج مراجعته مرة أخرى»", "you said “review it again”"], "firm-up": ["قلت «يحتاج تثبيت»", "you said “needs firming up”"], forgot: ["علّمتها «نسيان»", "you marked it “forgetting”"], similar: ["علّمتها «تشابه آيات»", "you marked it “similar verses”"]};
  function suggestions(m, ui, max){
    const list = m.suggestions.filter(s => !A.sugg.has(K.range(s.r))).slice(0, max || 3); if (!list.length) return "";
    return `<section class="a-run" aria-labelledby="a-sg-h">${sh(L("من ملاحظاتك", "From your own notes"), {id: "a-sg-h", aside: L("اقتراح، مش بيتطبّق لوحده", "offered, never applied by itself")})}<ul class="a-annot a-sg">` +
      list.map((s, i) => { const r = REASON[s.reason] || ["", ""], key = K.range(s.r), q = A.queued.has(key);
        return `<li><p>${pass(s.r)} <span class="a-note-i">${L(r[0], r[1])}، ${esc(dayShort(s.day))}.</span></p><p class="a-acts">${q ? `<span class="a-st a-st-done">${K.icon("check")} ${L("اتضافت للتثبيت", "Added to consolidation")}</span>` : act("sgadd", L("أضف للتثبيت", "Add to consolidation"), {k: "sg" + i, a: {"data-r": key}}) + act("sgno", L("لا", "No"), {k: "sgn" + i, a: {"data-r": key}})}</p></li>`; }).join("") + `</ul></section>`;
  }
  const TAGMARK = {forgot: "نس", similar: "تش", link: "رب", teacher: "مح"};
  function notesRun(m, max){
    if (!m.marks.length) return "";
    const list = m.marks.slice().sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, max || 3);
    return `<section class="a-run a-nt" aria-labelledby="a-nt-h">${sh(L("مقاطع علّمتها", "Passages you marked"), {id: "a-nt-h"})}<ul class="a-annot a-wide">` +
      list.map(x => `<li><p>${pass(x.r)} <span class="a-tag a-tag-${x.tag}">${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}</span></p>${x.t ? `<p class="a-note-i">${esc(x.t)}</p>` : ""}</li>`).join("") +
      `</ul><p class="a-note">${go("notebook", L(`دفتر المقاطع الصعبة (${m.marks.length})`, `Notebook of difficult passages (${m.marks.length})`))}</p></section>`;
  }
  function scrWird(m, ui, sheet){
    const head = mast(L("وردي", "My Daily Quran"), {date: true});
    const main = heroBlock(m, ui) + dayIndex(m, ui) + readingColophon(m, ui);
    const margin = weekRun(m) + suggestions(m, ui) + notesRun(m);
    return frame("wird", ui, head + spread(main, margin, L("ملاحظات وهامش اليوم", "Notes and the day's margin")) + (sheet || ""));
  }

  /* ---------- the confirm sheet ---------- */
  function confirmSheet(m, ui, e, from){
    const l = ui.local, cf = l.cf || {};
    const H = L("سجّل اللي خلصته", "Record what you finished");
    if (!e || e.free){
      return sheetWrap(`<h2 id="a-cf-h" class="a-sheet-h" tabindex="-1">${H}</h2><p class="a-sheet-p">${L("مفيش جلسة مفتوحة النهارده. ممكن تسجّل مراجعة عملتها من غير خطة: اختار المقطع، وهتتسجّل كجلسة لوحدها.", "There is no open session today. You can record a revision done without a plan: pick the passage and it is saved as a session of its own.")}</p>` +
        `<p class="a-sheet-p">${go("builder", L("سجّل تكليف أو جلسة", "Record an assignment or a session"), {cls: "a-link", local: {mode: 5}})}</p><div class="a-sheet-f">${act("cfclose", L("قفل", "Close"), {cls: "a-btn a-btn-q"})}</div>`, from);
    }
    if (e.status === "done"){
      return sheetWrap(`<h2 id="a-cf-h" class="a-sheet-h" tabindex="-1">${L("عدّل اللي اتسجّل", "Correct what was recorded")}</h2><p class="a-sheet-p"><span class="${tone(e.track)}">${trackName(e.track)}</span>${sep}${pass(e.done)}</p>` +
        `<p class="a-sheet-p">${L("التصحيح بيغيّر سجل الجلسة دي بس. محفوظك مش بيتغيّر من هنا؛ ليه زرار تراجع في محفوظي.", "A correction changes this session's record only. Your memorization never changes from here; it has its own undo in Memorized.")}</p>` +
        `<div class="a-sheet-f">${act("cfclose", L("قفل", "Close"), {cls: "a-btn a-btn-q"})}</div>`, from);
    }
    const g1 = Q.normalize(e.ranges)[0][0], g2 = Q.normalize(e.ranges).slice(-1)[0][1], open = Q.subtract(e.ranges, e.done);
    const howAll = cf.how !== "part";
    const opts = []; for (let g = Q.normalize(open)[0][0]; g <= g2; g++){ if (!Q.has(open, g)) continue; const [s, a] = Q.sa(g); opts.push(`<option value="${g}"${+cf.upto === g ? " selected" : ""}>${esc(K.surah(s))} ${a}</option>`); }
    const fbs = Object.keys(K.FB).map(k => `<label class="a-radio"><input type="radio" name="a-fb" value="${k}" data-a-change="cf-fb"${cf.fb === k ? " checked" : ""}> ${L(K.FB[k].ar, K.FB[k].en)}</label>`).join("");
    const markTags = Object.keys(K.MARK).map(k => `<option value="${k}"${cf.mtag === k ? " selected" : ""}>${L(K.MARK[k].ar, K.MARK[k].en)}</option>`).join("");
    const ayOpts = []; for (const [a0, b0] of Q.normalize(e.ranges)) for (let g = a0; g <= b0 && ayOpts.length < 400; g++){ const [s, a] = Q.sa(g); ayOpts.push(`<option value="${g}"${+cf.mg === g ? " selected" : ""}>${esc(K.surah(s))} ${a}</option>`); }
    const body = `<h2 id="a-cf-h" class="a-sheet-h" tabindex="-1">${H}</h2>` +
      `<p class="a-sheet-p"><span class="${tone(e.track)}">${trackName(e.track)}</span>${sep}${pass(e.ranges)}${sep}${cnt(e.ayahs, "ayah")}</p>` +
      (e.done.length ? `<p class="a-sheet-p a-note">${L("اتسجّل قبل كده:", "Already recorded:")} ${pass(e.done)}</p>` : "") +
      `<fieldset class="a-fs"><legend>${L("خلصت قد إيه؟", "How much did you finish?")}</legend>` +
      `<label class="a-radio"><input type="radio" name="a-how" value="all" data-a-change="cf-how"${howAll ? " checked" : ""}> ${L("خلّصت كله", "All of it")} <span class="a-note">${pass(open)}</span></label>` +
      `<label class="a-radio"><input type="radio" name="a-how" value="part" data-a-change="cf-how"${!howAll ? " checked" : ""}> ${L("خلّصت جزء", "Part of it")}</label>` +
      (!howAll ? `<label class="a-field">${L("وصلت لحد الآية", "I reached ayah")} <select id="a-cf-upto" data-a-change="cf-upto">${opts.join("")}</select></label>` : "") + `</fieldset>` +
      (e.track === "sabaq" ? `<div class="a-switch-row"><button type="button" role="switch" class="a-switch" data-act="cfinv" aria-checked="${cf.inv !== false}" aria-labelledby="a-inv-l"><span></span></button><span id="a-inv-l">${L("ضيفها لمحفوظي", "Add it to my memorization")}<span class="a-note"> ${L("تقدر تتراجع بعدها", "you can undo it afterwards")}</span></span></div>` : "") +
      `<fieldset class="a-fs a-fs-opt"><legend>${L("اختياري، ضغطة لكل واحدة", "Optional, one tap each")}</legend>` +
      `<div class="a-fbs" role="radiogroup" aria-label="${L("إحساسك بالمقدار", "How it felt")}">${fbs}</div>` +
      `<div class="a-switch-row"><button type="button" role="switch" class="a-switch" data-act="cfteacher" aria-checked="${!!cf.teacher}" aria-labelledby="a-tc-l"><span></span></button><span id="a-tc-l">${L("مع المحفظ", "With my teacher")}</span></div>` +
      `<label class="a-field a-field-inl">${L("الوقت", "Time")} <input id="a-cf-min" type="number" min="1" max="600" inputmode="numeric" value="${esc(cf.min || e.min || 10)}" data-a-change="cf-min"> ${L("دقيقة، من عدّاد الجلسة", "min, from the session timer")}</label>` +
      `<label class="a-field">${L("ملاحظة على الجلسة", "A note on the session")} <textarea id="a-cf-note" rows="2" data-a-change="cf-note">${esc(cf.note || "")}</textarea></label>` +
      `<div class="a-field"><span>${L("علّم آية", "Mark an ayah")}</span><span class="a-inl"><select id="a-cf-mg" aria-label="${L("الآية", "Ayah")}" data-a-change="cf-mg">${ayOpts.join("")}</select><select id="a-cf-mtag" aria-label="${L("نوع العلامة", "Kind of mark")}" data-a-change="cf-mtag">${markTags}</select></span></div>` +
      `</fieldset>` +
      `<div class="a-sheet-f">${act("cfsave", L("سجّل", "Record"), {cls: "a-btn"})}${act("cfclose", L("إلغاء", "Cancel"), {cls: "a-btn a-btn-q"})}</div>`;
    return sheetWrap(body, from);
  }
  const sheetWrap = (body, from) => `<div class="a-scrim" data-act="cfclose" aria-hidden="true"></div><div class="a-sheet" role="dialog" aria-modal="true" aria-labelledby="a-cf-h" data-from="${from || ""}">${body}</div>`;
  function scrConfirm(m, ui){
    const e = sessionFor(m, ui) || (m.today.length ? m.today[m.today.length - 1] : null);
    return scrWird(m, ui, confirmSheet(m, ui, e, "wird"));
  }

  /* ---------- the completion message ---------- */
  function scrComplete(m, ui){
    const l = ui.local, all = m.today.concat(teacherEntries(m));
    let e = l.sid && all.find(x => x.id === l.sid), simulated = false;
    if (!e){ e = m.today.filter(x => x.status === "done").pop(); }
    if (!e){ e = nextOf(m); simulated = !!e; }
    const head = mast(L("وردي", "My Daily Quran"), {date: true});
    if (!e) return frame("complete", ui, head + `<section class="a-done-page"><p class="a-fleuron">${star()}</p><p class="a-sf-big">${L("لسه مفيش جلسة اتسجّلت النهارده.", "No session has been recorded today yet.")}</p><p class="a-note">${L("معاينة: الرسالة دي بتظهر بعد ما تسجّل جلسة.", "Preview: this message appears after you record a session.")}</p><div class="a-cta">${go("wird", L("ارجع لوردي", "Back to today"), {cls: "a-btn"})}</div></section>`);
    const set = l.upto ? Q.intersect(e.ranges, [[Q.normalize(e.ranges)[0][0], +l.upto]]) : e.status === "done" ? e.done : Q.subtract(e.ranges, []);
    const partDone = l.upto && !Q.equals(Q.union(set, e.done), e.ranges);
    const after = m.today.filter(x => x.status !== "done" && x.id !== e.id);
    const allDone = !after.length && !partDone;
    const st = e.p ? m.st[e.plan] : null;
    let zctx = partDone ? "partial" : allDone ? "done" : {sabaq: "new", sabqi: "consolidate", manzil: "revise"}[e.track] || "start", vars = zadVars(m);
    const cycleEnds = e.track === "manzil" && st && st.left === 1 && !partDone;
    if (cycleEnds){ zctx = "cycle"; vars = Object.assign({}, vars, {material: Q.equals(e.p.mem, Q.all()) ? L("القرآن كامل", "the whole Quran") : K.range(e.p.mem)}); }
    const tomorrow = m.tomorrow.find(t => t.plan === e.plan);
    const zad = lede(m, ui, zctx, vars);
    const nextLine = partDone ? `<p class="a-sf-m">${L("لما ترجع هتكمّل من الآية اللي بعد", "When you return you continue after")} ${pass([[set[set.length - 1][1], set[set.length - 1][1]]])}.</p>`
      : tomorrow ? `<p class="a-sf-m">${L("بكرة في الخطة دي:", "Tomorrow in this plan:")} ${pass(tomorrow.ranges)}</p>` : "";
    const cyc = cycleEnds ? `<p class="a-sf-m">${L(`ده آخر مقطع في الدورة ${e.cyc}. الدورة ${e.cyc + 1} بتبدأ من الأول بكرة.`, `This was the last portion of cycle ${e.cyc}. Cycle ${e.cyc + 1} starts again from the beginning tomorrow.`)}</p>` : "";
    const sabaqLink = e.track === "sabaq" && e.p && e.p.link && m.sabqi;
    const key = "q-" + e.id;
    const offer = sabaqLink ? `<div class="a-offer"><p>${L("تحب تضيف المقطع ده لخطة التثبيت؟ هيتراجع على فترات قصيرة الأيام الجاية.", "Add this passage to consolidation? It will be reviewed at short intervals over the coming days.")}</p><p class="a-acts">${A.queued.has(key) ? `<span class="a-st a-st-done">${K.icon("check")} ${L("اتضاف للتثبيت", "Added to consolidation")}</span>` : act("queue", L("أضفها للتثبيت", "Add to consolidation"), {a: {"data-r": key}}) + act("noqueue", L("لا، شكرًا", "No, thanks"))}</p></div>` : "";
    const invLine = e.track === "sabaq" && !partDone ? `<p class="a-note">${K.icon("check")} ${L("اتضافت لمحفوظك.", "Added to your memorization.")} ${act("undoinv", L("تراجع", "Undo"))}</p>` : "";
    const nxt = after[0];
    const cta = nxt ? go(startScreen(nxt), `${L("الجلسة الجاية:", "Next session:")} ${esc(trackName(nxt.track))} ${K.icon("chev")}`, {cls: "a-btn", local: {sid: nxt.id}}) + go("wird", L("ارجع لوردي", "Back to today")) : go("wird", L("ارجع لوردي", "Back to today"), {cls: "a-btn"});
    const body = `<section class="a-done-page" aria-labelledby="a-dn-h">` + (simulated ? `<p class="a-proto">${L("معاينة: كده هتبان الرسالة بعد تسجيل الجلسة الجاية.", "Preview: how the message looks after recording the next session.")}</p>` : "") +
      `<p class="a-fleuron">${star()}</p><p class="a-kick">${L("اتسجّل", "Recorded")}${sep}<span class="${tone(e.track)}">${trackName(e.track)}</span></p>` +
      `<h2 id="a-dn-h" class="a-sf-pass">${pass(set)}</h2><p class="a-sf-m">${cnt(Q.count(set), "ayah")}${partDone ? `${sep}${L("جزء من الجلسة", "part of the session")}` : ""}${e.p ? `${sep}${esc(planTitle(m, e.plan))}` : ""}</p>` +
      zad + cyc + nextLine + invLine + offer +
      (allDone ? `<p class="a-sf-m">${L("كده ورد النهارده خلص.", "That completes today's portion.")}</p>` : "") + `<div class="a-cta">${cta}</div></section>`;
    return frame("complete", ui, head + body);
  }

  /* ---------- the hero gallery (prototype-only page) ---------- */
  function modelOf(f){ return UI.models[f] || (UI.models[f] = QJ.model(f)); }
  function scrHeroes(m, ui){
    const fake = mode => Object.assign({}, ui, {local: {}, state: Object.assign({}, ui.state, {m: mode || ui.state.m})});
    const rest = () => { const b = modelOf("multi"); return Object.assign({}, b, {today: [], teacher: [], flags: Object.assign({}, b.flags, {rest: true})}); };
    const SPECS = [
      ["first", L("أول استخدام", "First use"), L("مفيش خطة ولا محفوظ مسجّل", "no plan and nothing declared")],
      ["last5", L("محفوظ من غير خطة", "Memorization, no plan"), L("فيه محفوظ مسجّل ومفيش خطة", "passages declared, no active plan")],
      ["multi", L("الجلسة الجاية", "The next session"), L("فيه جلسة مخططة النهارده", "a session is planned today")],
      ["partial", L("جلسة نصها اتسجّل", "A half-recorded session"), L("جزء من الجلسة اتأكد", "part of a session is confirmed")],
      ["lighter", L("يوم أخف", "A lighter day"), L("اخترت مقدار أصغر النهارده", "a smaller amount was chosen for today")],
      ["returning", L("رجوع بعد انقطاع", "Back after a break"), L("مفيش تسجيل من 15 يوم", "no confirmed work for 15 days")],
      ["paused", L("مراجعة بس", "Revision only"), L("الحفظ الجديد متوقف", "new memorization paused")],
      ["done", L("اليوم خلص", "Day complete"), L("كل جلسات النهارده اتأكدت", "every session of today confirmed")],
      ["rest", L("يوم راحة", "Rest day"), L("محاكاة: نفس الخطط من غير جلسات النهارده", "simulated: the same plans with no session today")],
      ["hafiz", L("حافظ كامل", "Complete hafiz"), L("ختمة مراجعة، آخر جلسة في الدورة", "a revision khatma, the cycle's last session")],
      ["multi:reduced", L("الرسالة مخففة", "Message reduced"), L("الإعداد: قلّل التشجيع", "setting: reduce encouragement")],
      ["multi:hidden", L("الرسالة مخفية", "Message hidden"), L("الإعداد: اخفِ التشجيع", "setting: hide encouragement")]
    ];
    const plates = SPECS.map(([key, name, cond], i) => {
      const [f, mode] = key.split(":"), mm = f === "rest" ? rest() : modelOf(f);
      return `<figure class="a-plate"><figcaption><span class="a-plate-n">${i + 1}</span> <b>${name}</b>${sep}${cond}${sep}<span class="a-note">${L("سياق زاد:", "Zad context:")} ${esc(L(ZAD.CTX[ZAD.situation(mm)].ar, ZAD.CTX[ZAD.situation(mm)].en))}</span></figcaption>` +
        `<div class="a-plate-b" inert>${heroBlock(mm, fake(mode))}</div></figure>`;
    }).join("");
    const head = mast(L("أشكال الخبر الرئيسي", "The hero, in each situation"), {kicker: `<span class="a-proto">${L("صفحة نموذج فقط، مش في التطبيق", "Prototype-only page, not in the app")}</span>`,
      sub: L("الخبر الرئيسي في وردي سطر مكتوب، مش كارت. كل لوحة هنا مرسومة بنفس الكود من حالة حقيقية من البيانات التجريبية. رسايل زاد مسودات.", "The hero on the daily page is set type, not a card. Each plate is drawn by the same code from a real fixture state. Zad messages are drafts.")});
    return frame("heroes", ui, head + `<div class="a-plates">${plates}</div>`);
  }

  /* ---------- placeholders filled below ---------- */
  const SCR = {};
  SCR.wird = scrWird; SCR.confirm = scrConfirm; SCR.complete = scrComplete; SCR.heroes = scrHeroes;

  /* ================= محفوظي ================= */
  const JUZ_NAME = {30: ["جزء عمّ", "Juz Amma"], 29: ["جزء تبارك", "Juz Tabarak"]};
  function hifzState(m, ui){
    const inv = ui.local.inv || m.inv;
    const juz = ui.local.inv ? Q.coverage(inv, "juz") : m.juz, surahs = ui.local.inv ? Q.coverage(inv, "surah") : m.surahs;
    const totals = ui.local.inv ? {juzFull: juz.filter(c => c.state === "full").length, juzPartial: juz.filter(c => c.state === "partial").length, surahFull: surahs.filter(c => c.state === "full").length, ayahs: Q.count(inv)} : m.totals;
    return {inv, juz, surahs, totals};
  }
  const MARKS = {full: L => L("محفوظ", "Memorized"), partial: L => L("جزئي", "Partial"), none: L => L("غير مسجّل", "Not recorded")};
  function juzCell(c, sel, selecting, detail){
    const word = MARKS[c.state](L), count = c.state === "full" ? cnt(c.total, "ayah") : c.state === "partial" ? L(`${N(c.have)} من ${N(c.total)}`, `${N(c.have)} of ${N(c.total)}`) : "";
    const pressed = selecting ? ` aria-pressed="${sel}"` : ` aria-expanded="${detail}"`;
    return `<li><button type="button" class="a-jz a-jz-${c.state}${sel ? " is-sel" : ""}" data-act="juz" data-k="${c.n}" data-n="${c.n}"${pressed} tabindex="-1">` +
      `<span class="a-jz-n"><span class="sr">${L("الجزء", "Juz")} </span>${c.n}</span><span class="a-jz-lead" aria-hidden="true"></span><span class="a-jz-s"><i class="a-mk a-mk-${c.state}" aria-hidden="true"></i>${word}<span class="sr">${count ? L("،", ",") : ""}</span></span><span class="a-jz-c">${count}</span></button></li>`;
  }
  function juzDetail(m, hs, n){
    const c = hs.juz[n - 1], js = Q.juz(n), rows = [];
    for (let s = Q.sa(js[0][0])[0]; s <= Q.sa(js[0][1])[0]; s++){
      const inJ = Q.surahParts(js, s)[0], have = Q.surahParts(Q.intersect(hs.inv, js), s), whole = inJ[0] === 1 && inJ[1] === Q.AYAHS[s - 1];
      const state = !have.length ? "none" : (have.length === 1 && have[0][0] === inJ[0] && have[0][1] === inJ[1]) ? "full" : "partial";
      rows.push(`<li><span class="a-fn-s">${esc(K.surah(s))}</span> <span class="a-note">${whole ? L("كلها في الجزء ده", "all of it in this juz") : L(`في الجزء ده: ${inJ[0]}–${inJ[1]}`, `in this juz: ${inJ[0]}–${inJ[1]}`)}</span>${sep}<i class="a-mk a-mk-${state}" aria-hidden="true"></i> ${state === "none" ? MARKS.none(L) : state === "full" ? MARKS.full(L) : L("محفوظ: ", "memorized: ") + have.map(([a, b]) => a === b ? a : `${a}–${b}`).join(L("، ", ", "))}</li>`);
    }
    return `<aside class="a-fn" aria-labelledby="a-fn-h"><h3 id="a-fn-h"><span class="a-fn-mk" aria-hidden="true">*</span> ${L(`الجزء ${n}`, `Juz ${n}`)}${JUZ_NAME[n] ? ` (${L(JUZ_NAME[n][0], JUZ_NAME[n][1])})` : ""}${sep}<span class="a-note">${c.state === "full" ? MARKS.full(L) : c.state === "partial" ? L(`${N(c.have)} من ${N(c.total)} آية محفوظة`, `${N(c.have)} of ${N(c.total)} ayahs memorized`) : MARKS.none(L)}</span></h3><ul class="a-fn-l">${rows.join("")}</ul>` +
      `<p class="a-acts">${m.lastRev[n] ? `<span class="a-note">${L("آخر مراجعة مسجّلة:", "Last recorded revision:")} ${esc(day(m.lastRev[n]))}</span>` : `<span class="a-note">${L("لم تُسجّل مراجعة", "No revision recorded")}</span>`}${act("juzclose", L("قفل", "Close"))}</p></aside>`;
  }
  function selSet(sel){ return Q.select(sel.map(n => ({t: "juz", n}))); }
  function scrHifz(m, ui){
    const l = ui.local, hs = hifzState(m, ui), view = l.view || "juz", selecting = !!l.selecting, sel = l.sel || [];
    const t = hs.totals;
    const facts = !t.ayahs ? L("لسه مفيش محفوظ مسجّل. اختار الأجزاء أو السور اللي حافظها، وهتشوف قبل ما تتسجّل.", "Nothing is recorded yet. Pick the juz or surahs you know; you will see what changes before it is saved.")
      : L(`المسجّل عندك: ${cnt(t.juzFull, "juz")} كاملة، ${t.juzPartial ? cnt(t.juzPartial, "juz") + " فيها محفوظ، " : ""}${cnt(t.surahFull, "surah")} كاملة، ${N(t.ayahs)} آية من ${N(Q.TOTAL)}.`,
        `Recorded: ${cnt(t.juzFull, "juz")} complete, ${t.juzPartial ? cnt(t.juzPartial, "juz") + " in part, " : ""}${cnt(t.surahFull, "surah")} complete, ${N(t.ayahs)} of ${N(Q.TOTAL)} ayahs.`);
    const head = mast(L("محفوظي", "My Memorization"), {sub: facts, cls: "a-mast-s"});
    const views = [["juz", L("بالأجزاء", "By juz")], ["surah", L("بالسور", "By surah")], ["rev", L("آخر مراجعة", "Last revision")]];
    const tabs = `<p class="a-views" role="group" aria-label="${L("طريقة العرض", "View")}">` + views.map(([k, lab]) => act("hview", lab, {cls: "a-vw", k: k, a: {"aria-pressed": String(view === k)}})).join("") + `</p>`;
    let body = "";
    if (view === "juz"){
      const picks = [["last5", L("آخر 5", "Last 5")], ["last10", L("آخر 10", "Last 10")], ["amma", L("جزء عمّ", "Juz Amma")], ["tabarak", L("جزء تبارك", "Juz Tabarak")], ["all", L("الكل", "All 30")]];
      const pickRow = `<p class="a-picks"><span class="a-picks-l">${selecting ? L("اختار بسرعة:", "Quick picks:") : ""}</span>` + (selecting ? picks.map(([k, lab]) => act("pick", lab, {k: k})).join("") + act("pick", L("امسح", "Clear"), {k: "clear"}) + act("selmode", L("خلّصت اختيار", "Done selecting"), {cls: "a-link a-quiet"})
        : act("selmode", `${K.icon("edit")} ${L("اختار أجزاء تضيفها أو تشيلها", "Select juz to add or remove")}`)) + `</p>`;
      const cells = hs.juz.map(c => juzCell(c, sel.includes(c.n), selecting, +l.detail === c.n)).join("");
      const legend = `<p class="a-legend"><span><i class="a-mk a-mk-full" aria-hidden="true"></i> ${MARKS.full(L)}</span><span><i class="a-mk a-mk-partial" aria-hidden="true"></i> ${MARKS.partial(L)}</span><span><i class="a-mk a-mk-none" aria-hidden="true"></i> ${MARKS.none(L)}</span><span class="a-note">${L("المحفوظ المسجّل بس، مش تقييم.", "Declared memorization only, never a grade.")}</span></p>`;
      let review = "";
      if (selecting && !sel.length) review = `<div class="a-review a-review-s" role="status"><p class="a-review-hint">${L("اضغط على الأجزاء اللي عايز تضيفها أو تشيلها.", "Tap the juz you want to add or remove.")}</p><p class="a-acts">${act("selmode", L("خلّصت اختيار", "Done selecting"), {k: "rv-done"})}</p></div>`;
      if (selecting && sel.length){
        const s = selSet(sel), add = Q.subtract(s, hs.inv), had = Q.intersect(s, hs.inv), full = sel.slice().sort((a, b) => a - b);
        const juzW = full.length > 2 && full[full.length - 1] - full[0] === full.length - 1 ? `${full[0]}–${full[full.length - 1]}` : full.join(L("، ", ", "));
        review = `<div class="a-review a-review-s" role="status"><p>${L(`اخترت ${cnt(full.length, "juz")} (${juzW}). `, `You selected ${cnt(full.length, "juz")} (${juzW}). `)}` +
          (Q.count(add) ? L(`هتضيف ${N(Q.count(add))} آية جديدة`, `This adds ${N(Q.count(add))} new ayahs`) : L("مفيش آيات جديدة تتضاف", "Nothing new to add")) +
          (Q.count(had) ? L(`؛ ${N(Q.count(had))} آية محفوظة أصلًا ومش هتتحسب تاني.`, `; ${N(Q.count(had))} ayahs are already recorded and are not counted twice.`) : ".") + `</p>` +
          `<p class="a-acts">${Q.count(add) ? act("hadd", L("أضف لمحفوظي", "Add to my memorization"), {cls: "a-btn"}) : ""}${Q.count(had) ? act("hrem", L(`شيل ${N(Q.count(had))} آية من محفوظي`, `Remove ${N(Q.count(had))} ayahs`), {cls: "a-link a-warnl"}) : ""}</p></div>`;
      }
      body = pickRow + `<ol class="a-juz${selecting ? " is-selecting" : ""}" aria-label="${L("الأجزاء الثلاثين", "The thirty juz")}">${cells}</ol>` + legend + review + (l.detail && !selecting ? juzDetail(m, hs, +l.detail) : "");
    } else if (view === "surah"){
      const q = (l.q || "").trim(), filt = l.sf || "all";
      const list = hs.surahs.filter(c => (filt === "all" || (filt === "have" ? c.have : c.state === "partial")) && (!q || K.surah(c.n).includes(q) || QJ.NAMES.en[c.n - 1].toLowerCase().includes(q.toLowerCase()) || String(c.n) === q));
      const fl = [["all", L("كل السور", "All surahs")], ["have", L("فيها محفوظ", "With memorized ayahs")], ["partial", L("جزئية", "Partial")]];
      body = `<div class="a-srch"><label class="a-field a-field-inl"><span>${L("دوّر", "Find")}</span><input id="a-sq" type="search" value="${esc(q)}" placeholder="${L("اسم السورة أو رقمها", "Surah name or number")}" data-a-change="hq"></label>` +
        `<p class="a-views" role="group" aria-label="${L("تصفية", "Filter")}">${fl.map(([k, lab]) => act("hsf", lab, {cls: "a-vw", k: k, a: {"aria-pressed": String(filt === k)}})).join("")}</p></div>` +
        `<ol class="a-sl">` + list.map(c => {
          const parts = Q.surahParts(hs.inv, c.n), ed = +l.edit === c.n;
          return `<li class="a-sl-r${ed ? " is-ed" : ""}"><span class="a-sl-n">${c.n}</span><span class="a-sl-t">${esc(K.surah(c.n))}</span><span class="a-sl-c">${c.state === "full" ? `<i class="a-mk a-mk-full" aria-hidden="true"></i> ${MARKS.full(L)}` : c.have ? `<i class="a-mk a-mk-partial" aria-hidden="true"></i> ${parts.map(([a, b]) => `${a}–${b}`).join(L("، ", ", "))}` : `<span class="a-note">${N(c.total)} ${L("آية", "ayahs")}</span>`}</span>${act("hedit", ed ? L("قفل", "Close") : L("عدّل", "Edit"), {cls: "a-ix-go", k: "e" + c.n, a: {"data-n": c.n, "aria-expanded": String(ed)}})}` +
            (ed ? passageEditor(hs, c.n, l) : "") + `</li>`; }).join("") + `</ol>` + (list.length ? "" : `<p class="a-note">${L("مفيش سورة بالاسم ده.", "No surah by that name.")}</p>`);
    } else {
      const rows = hs.juz.filter(c => c.have).map(c => `<li><span class="a-sl-n">${c.n}</span><span class="a-sl-t">${L(`الجزء ${c.n}`, `Juz ${c.n}`)}</span><span class="a-sl-c">${m.lastRev[c.n] ? esc(day(m.lastRev[c.n])) : `<span class="a-note">${L("لم تُسجّل مراجعة", "No revision recorded")}</span>`}</span></li>`).join("");
      body = `<p class="a-note">${L("التواريخ دي من جلسات المراجعة والتثبيت المسجّلة بس. «لم تُسجّل» مش معناها ضعف، ومش بتأثر على محفوظك.", "These dates come from recorded revision and consolidation sessions only. “None recorded” never means weak, and never changes your memorization.")}</p>` +
        (rows ? `<ol class="a-sl a-sl-rev">${rows}</ol>` : `<p class="a-note">${L("لسه مفيش محفوظ مسجّل.", "Nothing recorded yet.")}</p>`);
    }
    const undo = A.invUndo.length && ui.local.inv ? `<p class="a-undo" role="status">${esc(ui.local.msg || "")} ${act("hundo", `${K.icon("undo")} ${L("تراجع", "Undo")}`)}</p>` : "";
    const margin = hifzMargin(m);
    return frame("hifz", ui, head + spread(tabs + undo + body, margin, L("المحفوظ حديثًا والمقاطع الصعبة", "Recently memorized and difficult passages")));
  }
  function passageEditor(hs, s, l){
    const a1 = +(l.ea1 || 1), a2 = +(l.ea2 || Q.AYAHS[s - 1]), set = Q.range(s, Math.min(a1, a2), s, Math.max(a1, a2));
    const add = Q.count(Q.subtract(set, hs.inv)), had = Q.count(Q.intersect(set, hs.inv));
    return `<div class="a-ped"><p class="a-inl"><label class="a-field a-field-inl">${L("من الآية", "From ayah")} <input id="a-ea1" type="number" min="1" max="${Q.AYAHS[s - 1]}" value="${a1}" data-a-change="ea1"></label>` +
      `<label class="a-field a-field-inl">${L("لحد الآية", "to ayah")} <input id="a-ea2" type="number" min="1" max="${Q.AYAHS[s - 1]}" value="${a2}" data-a-change="ea2"></label></p>` +
      `<p class="a-note">${L(`${K.surah(s)} ${Math.min(a1, a2)}–${Math.max(a1, a2)}: ${add} آية جديدة، ${had} محفوظة أصلًا. المقطع مش لازم يبدأ من أول السورة.`, `${K.surah(s)} ${Math.min(a1, a2)}–${Math.max(a1, a2)}: ${add} new, ${had} already recorded. A passage need not start at ayah 1.`)}</p>` +
      `<p class="a-acts">${add ? act("pedadd", L("ضيف المقطع", "Add the passage"), {cls: "a-btn", a: {"data-n": s}}) : ""}${had ? act("pedrem", L("شيل المقطع", "Remove the passage"), {cls: "a-link a-warnl", a: {"data-n": s}}) : ""}</p></div>`;
  }
  function hifzMargin(m){
    const rec = m.recent.length ? `<section class="a-run">${sh(L("اتحفظ مؤخرًا", "Recently memorized"))}<ul class="a-annot">${m.recent.slice(0, 5).map(s => `<li><p>${pass(s.done)} <span class="a-note-i">${esc(dayShort(s.day))}${s.fb ? "، " + L(K.FB[s.fb].ar, K.FB[s.fb].en) : ""}</span></p></li>`).join("")}</ul><p class="a-note">${L("ده من الجلسات المسجّلة، ومنفصل عن المحفوظ المعلن.", "From recorded sessions, kept apart from declared memorization.")}</p></section>` : "";
    return rec + notesRun(m, 3);
  }
  SCR.hifz = scrHifz;

  /* ================= خطتي ================= */
  function planLine(m, p){
    const st = m.st[p.id], parts = [];
    if (p.track === "sabqi") parts.push(L(`${cnt(st.open, "piece")} مفتوحة من ${st.items}`, `${cnt(st.open, "piece")} open of ${st.items}`), L(`كل مقطع ${p.gaps.length} مرات`, `each passage ${p.gaps.length} times`));
    else parts.push(p.inv ? L("محفوظي كله", "all I have memorized") : (Q.equals(p.mem, Q.all()) ? L("القرآن كامل", "the whole Quran") : K.range(p.mem)));
    parts.push(L(`${cnt(p.amount, p.unit)} في اليوم`, `${cnt(p.amount, p.unit)} a day`), daysText(p.days));
    return parts.join(" · ");
  }
  function scrPlans(m, ui){
    const l = ui.local, head = mast(L("خطتي", "My Plans"), {sub: m.plans.length ? L(`${cnt(m.plans.length, "plan")}. كل خطة بتمشي بالجلسات اللي بتتأكد بس؛ يوم من غير تسجيل مش بيحرّك حاجة.`, `${cnt(m.plans.length, "plan")}. Each plan moves only with confirmed sessions; a day without a record moves nothing.`) : L("لسه مفيش خطط. اختار طريقة تبدأ بيها تحت.", "No plans yet. Pick a way to start below."), cls: "a-mast-s"});
    const saved = l.saved ? `<p class="a-undo" role="status">${K.icon("check")} ${L("اتحفظت الخطة (نموذج: مفيش تخزين).", "Plan saved (prototype: nothing is stored).")}</p>` : "";
    const plans = m.plans.map(p => {
      const st = m.st[p.id], paused = p.state === "paused", nx = st.next, del = l.del === p.id;
      const facts = [];
      if (nx) facts.push([L("الجلسة الجاية", "Next session"), `${pass(nx.ranges)}${sep}${esc(rel(nx.day))}`]);
      if (p.track !== "sabqi" && !paused) facts.push([L("فاضل", "Left"), L(`${cnt(st.left, "session")}${p.track === "manzil" ? ` في الدورة ${st.cycle}` : ""}، آخرها ${day(st.end)} تقريبًا`, `${cnt(st.left, "session")}${p.track === "manzil" ? ` in cycle ${st.cycle}` : ""}, the last around ${day(st.end)}`)]);
      if (p.track === "manzil") facts.push([L("الدورة", "Cycle"), L(`${st.cycle}: اتراجع ${N(st.covered)} من ${N(st.eff)} آية`, `${st.cycle}: ${N(st.covered)} of ${N(st.eff)} ayahs revised`)]);
      if (p.track === "sabaq") facts.push([L("اتحفظ منها", "Memorized of it"), L(`${N(st.held)} آية، فاضل ${N(st.remaining)}`, `${N(st.held)} ayahs, ${N(st.remaining)} to go`)]);
      if (st.late) facts.push([L("تاريخ النهاية", "End date"), L("الخطة هتخلص بعد التاريخ اللي حددته.", "The plan will finish after the date you set.")]);
      const recov = !paused && st.missed >= 3 && p.track !== "sabqi" ? act("planrecov", L("رتّب الرجوع", "Arrange the way back"), {k: "r" + p.id}) : "";
      return `<article class="a-plan${paused ? " is-paused" : ""}" aria-labelledby="pl-${p.id}"><p class="a-kick"><span class="${tone(p.track)}">${trackName(p.track)}</span>${sep}${paused ? L("متوقفة", "Paused") : L("شغّالة", "Active")}</p>` +
        `<h2 class="a-plan-t" id="pl-${p.id}">${esc(planTitle(m, p.id))}</h2><p class="a-plan-s">${esc(planLine(m, p))}</p>` +
        `<dl class="a-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` +
        (del ? `<p class="a-confirm" role="alert">${L("تحذف الخطة؟ الجلسات اللي اتسجّلت هتفضل في سجلك.", "Delete the plan? Recorded sessions stay in your history.")} ${act("plandel2", L("أيوه، احذفها", "Yes, delete it"), {cls: "a-link a-warnl", k: "d2" + p.id})}${act("plandel0", L("لا", "No"), {k: "d0" + p.id})}</p>` :
          `<p class="a-acts">${go("builder", L("عدّل", "Edit"), {local: {edit: p.id}, k: "ed" + p.id})}${act("planpause", paused ? L("استأنف", "Resume") : L("وقّف مؤقتًا", "Pause"), {k: "pp" + p.id, a: {"data-id": p.id}})}${recov}${act("plandel", L("احذف", "Delete"), {k: "dl" + p.id, a: {"data-id": p.id}})}</p>`) + `</article>`;
    }).join("");
    const ov = m.overlaps.length ? `<section class="a-run">${sh(L("التداخل بين الخطط", "Overlaps between plans"))}<ul class="a-annot">${m.overlaps.map(o => `<li><p>${overlapWords(m, o.kind, o.ayahs, o.a, o.b)}</p></li>`).join("")}</ul></section>` : (m.plans.length > 1 ? `<p class="a-note">${L("مفيش تداخل بين خططك.", "Your plans do not overlap.")}</p>` : "");
    const MODES = modeList();
    const modes = `<section class="a-modes" aria-labelledby="a-md-h">${sh(L("خطة جديدة", "A new plan"), {id: "a-md-h"})}<ol class="a-modes-l">` + MODES.map(([k, name, what]) => `<li><span class="a-ix-n">${k}</span><div>${go("builder", name, {cls: "a-modes-a", local: {mode: k}, k: "mode" + k})}<p class="a-note">${what}</p></div></li>`).join("") + `</ol></section>`;
    const teach = `<section class="a-run" aria-labelledby="a-tc-h">${sh(L("تكليفات المحفظ", "Teacher's assignments"), {id: "a-tc-h"})}` + (m.teacher.length ? `<ul class="a-annot">${m.teacher.map(s => `<li><p>${pass(s.ranges)}${sep}${esc(rel(s.day))}</p>${s.note ? `<p class="a-note-i">${esc(s.note)}</p>` : ""}</li>`).join("")}</ul>` : `<p class="a-note">${L("مفيش تكليفات مسجّلة.", "No assignments recorded.")}</p>`) + `<p class="a-note">${go("builder", L("ضيف تكليف", "Add an assignment"), {local: {mode: 5}})}</p></section>`;
    const load = m.week.length ? `<section class="a-run" aria-labelledby="a-ld-h">${sh(L("الحِمل في الأسبوع الجاي", "The load this coming week"), {id: "a-ld-h", aside: L("الدقايق تقديرية", "minutes are estimates")})}<table class="a-tbl"><thead><tr><th scope="col">${L("اليوم", "Day")}</th><th scope="col">${L("آيات", "Ayahs")}</th><th scope="col">${L("صفحات", "Pages")}</th><th scope="col">${L("دقايق", "Min")}</th></tr></thead><tbody>` +
      m.week.map(d => `<tr${d.pages > P.METHOD.heavyPages ? ' class="is-heavy"' : ""}><th scope="row">${esc(K.weekdayShort(d.day))}</th><td>${N(d.ayahs)}</td><td>${N(d.pages)}</td><td>${N(d.min)}${d.pages > P.METHOD.heavyPages ? ` <span class="a-warn">${L("تقيل", "heavy")}</span>` : ""}</td></tr>`).join("") + `</tbody></table></section>` : "";
    const main = saved + (plans ? `<div class="a-plans">${plans}</div>` : "") + ov + (m.plans.length ? "" : modes);
    const margin = (m.plans.length ? modes : "") + teach + load;
    return frame("plans", ui, head + spread(main, margin, L("خطة جديدة والحِمل", "New plans and the load")));
  }
  function modeList(){
    return [[1, L("أبدأ الحفظ", "Start memorizing"), L("خطة حفظ جديد، صفحة في اليوم من الناس، ومعاها ربط اختياري.", "A new-memorization plan, a page a day from an-Nas, with optional consolidation.")],
      [2, L("أحفظ وأراجع", "Memorize and revise"), L("حفظ جديد وربط، ومراجعة لمحفوظك بمعدل مقترح.", "New memorization and consolidation, plus revision of what you know at a suggested rate.")],
      [3, L("أثبّت محفوظي", "Consolidate what I have"), L("مراجعة على محفوظك المسجّل، من غير حفظ جديد.", "Revision over your recorded memorization, no new memorization.")],
      [4, L("أراجع القرآن كاملًا", "Revise the whole Quran"), L("دورة متكررة على القرآن كله: المنازل السبعة أو 5 أجزاء في اليوم.", "A repeating cycle over the whole Quran: the seven weekly portions, or 5 juz a day.")],
      [5, L("أتابع مع محفظ", "Follow a teacher"), L("من غير جدول: تسجّل كل تكليف بمقطعه ويومه.", "No generated schedule: record each assignment with its passage and day.")]];
  }
  function overlapWords(m, kind, n, a, b){
    const other = id => esc(planTitle(m, id === "draft" ? b : id));
    if (kind === "intended") return L(`${N(n)} آية في «${other(b)}» و«${other(a)}» مع بعض. ده مقصود: التثبيت للجديد لفترة قصيرة، والمراجعة على المدى الطويل.`, `${N(n)} ayahs are in both “${other(a)}” and “${other(b)}”. That is intended: consolidation is short-term, revision long-term.`);
    if (kind === "same") return L(`${N(n)} آية بتتكرر في خطتين من نفس النوع («${other(a)}» و«${other(b)}»).`, `${N(n)} ayahs repeat in two plans of the same kind (“${other(a)}” and “${other(b)}”).`);
    return L(`${N(n)} آية بتتحفظ جديد وبتتراجع في نفس الوقت («${other(a)}» و«${other(b)}»). غالبًا ده مش مقصود.`, `${N(n)} ayahs are being memorized and revised at once (“${other(a)}” and “${other(b)}”). Probably not intended.`);
  }
  SCR.plans = scrPlans;

  /* ================= the builder: a sentence the person completes ================= */
  const VERB = {sabaq: ["أحفظ", "I memorize"], manzil: ["أراجع", "I revise"], sabqi: ["أثبّت", "I consolidate"], teacher: ["أسمّع للمحفظ", "I recite to my teacher"]};
  function defaultDraft(m, mode, edit){
    const NO_FRI = [0, 1, 2, 3, 4, 6], tmr = P.addDays(T(), 1);
    if (edit){ const p = m.plans.find(x => x.id === edit); if (p){
      const mat = p.track === "sabqi" ? {k: "queue"} : p.inv ? {k: "inv"} : Q.equals(p.mem, Q.all()) ? {k: "all"} : {k: "set", set: p.mem};
      return {mode: p.track === "sabaq" ? 1 : p.track === "sabqi" ? 2 : 3, track: p.track, mat, unit: p.unit, amount: p.amount, cuts: p.cuts, how: "amount", days: p.days.slice(), start: p.start, order: p.order, repeat: p.repeat !== false, reps: p.reps || 20, link: p.link, gaps: p.gaps, edit: p.id}; } }
    const f = m.key;
    mode = +mode || (f === "first" || f === "scattered" || f === "beginner" ? 1 : f === "hafiz" ? 4 : 3);
    const base = {mode, how: "amount", days: [0, 1, 2, 3, 4, 5, 6], start: T(), order: "forward", repeat: true, reps: 20, minutes: 20, end: P.addDays(T(), 30)};
    if (mode === 1 || mode === 2){
      if (f === "scattered") return Object.assign(base, {track: "sabaq", mat: {k: "surah", list: [18]}, unit: "ayah", amount: 5, days: NO_FRI});
      if (f === "first" || !Q.count(m.inv)) return Object.assign(base, {track: "sabaq", mat: {k: "juz", list: [30]}, unit: P.METHOD.sabaq.unit, amount: P.METHOD.sabaq.amount, order: P.METHOD.sabaq.order});
      return Object.assign(base, {track: "sabaq", mat: {k: "surah", list: [36]}, unit: "ayah", amount: 5, days: NO_FRI, start: tmr});
    }
    if (mode === 4) return Object.assign(base, {track: "manzil", mat: {k: "all"}, unit: "cut", cuts: P.weeklyCuts(), amount: 1, start: tmr});
    if (mode === 5) return Object.assign(base, {track: "teacher", mat: {k: "range", s: 78, a1: 1, a2: 40}, tday: P.addDays(T(), 2)});
    /* mode 3 */
    if (f === "last5" || f === "beginner"){ const q = P.qasimManzil(m.inv); return Object.assign(base, {track: "manzil", mat: {k: "inv"}, unit: q ? q.unit : "page", amount: q ? q.amount : 2, suggested: !!q}); }
    if (f === "first") return Object.assign(base, {track: "manzil", mat: {k: "surah", list: [1]}, unit: "ayah", amount: 7});
    return Object.assign(base, {track: "manzil", mat: {k: "range", s: 18, a1: 1, a2: 40}, unit: "ayah", amount: 15, days: NO_FRI, start: tmr});
  }
  const draftOf = (m, ui) => ui.local.draft || defaultDraft(m, ui.local.mode, ui.local.edit);
  function matSet(d, m){
    const x = d.mat || {};
    if (x.k === "surah") return Q.select((x.list || []).map(n => ({t: "surah", n})));
    if (x.k === "juz") return Q.select((x.list || []).map(n => ({t: "juz", n})));
    if (x.k === "range") return Q.range(x.s, Math.min(x.a1, x.a2), x.s, Math.max(x.a1, x.a2));
    if (x.k === "units"){ const a = Math.min(x.from, x.to), b = Math.max(x.from, x.to); return x.u === "page" ? Q.pages(a, b) : Q.select(Array.from({length: b - a + 1}, (_, i) => ({t: x.u, n: a + i}))); }
    if (x.k === "inv" || x.k === "all") return Q.all();
    if (x.k === "set") return x.set;
    return [];
  }
  function matWords(d, m){
    const x = d.mat || {};
    if (x.k === "inv") return L(`محفوظي كله (${N(m.totals.ayahs)} آية)`, `all I know (${N(m.totals.ayahs)} ayahs)`);
    if (x.k === "all") return L("القرآن كامل", "the whole Quran");
    if (x.k === "queue") return L("الجديد اللي بحفظه", "what I newly memorize");
    if (x.k === "juz"){ const l2 = (x.list || []).slice().sort((a, b) => a - b); if (l2.length === 1 && JUZ_NAME[l2[0]]) return L(JUZ_NAME[l2[0]][0], JUZ_NAME[l2[0]][1]);
      if (l2.length > 1 && l2[l2.length - 1] === 30 && l2[l2.length - 1] - l2[0] === l2.length - 1) return L(`آخر ${l2.length} أجزاء`, `the last ${l2.length} juz`); }
    const s = matSet(d, m); return s.length ? K.range(s) : L("اختار المادة", "choose the material");
  }
  function draftAmount(d, m){
    const set = matSet(d, m);
    if (d.track === "sabqi" || d.track === "teacher") return {unit: d.unit, amount: d.amount};
    if (d.how === "end"){ const r = P.byDuration(d.mat.k === "inv" ? m.inv : set, {unit: d.unit, start: d.start, end: d.end, days: d.days, order: d.order, cuts: d.cuts}); return {unit: d.unit, amount: r.error && r.error !== "does-not-fit" ? d.amount : r.amount, by: r}; }
    if (d.how === "time"){ const r = P.byTime(d.minutes, d.track, m.ctx, d.mat.k === "inv" ? m.inv : set); return r.error ? {unit: d.unit, amount: d.amount, by: r} : {unit: r.unit, amount: r.amount, by: r}; }
    return {unit: d.unit, amount: d.amount};
  }
  function draftPlan(d, m){
    if (d.track === "teacher") return null;
    const am = draftAmount(d, m);
    const rec = {v: 1, id: d.edit || "draft", track: d.track, mem: matSet(d, m), unit: am.unit, amount: am.amount, days: d.days, start: d.start, state: "active", order: d.order, cycle: 1, at: 1};
    if (d.mat && d.mat.k === "inv") rec.inv = true;
    if (d.cuts) rec.cuts = d.cuts;
    if (d.track === "manzil" && d.repeat === false) rec.repeat = false;
    if (d.track === "sabaq"){ rec.reps = d.reps; if (d.link) rec.link = d.link; }
    if (d.track === "sabqi"){ rec.gaps = d.gaps || P.gaps({days: 5}); rec.queue = []; }
    if (d.how === "end") rec.end = d.end;
    if (d.edit){ const cur = m.plans.find(p => p.id === d.edit); if (cur){ rec.cycle = cur.cycle; rec.queue = cur.queue; rec.at = cur.at; } }
    return P.cleanPlan(rec, rec.id);
  }
  function tok(step, label, cur){ return `<button type="button" class="a-tok${cur === step ? " is-cur" : ""}" data-act="tok" data-k="t${step}" data-step="${step}" aria-expanded="${cur === step}" aria-controls="a-step-p">${label}</button>`; }
  function sentence(d, m, stepNow){
    const am = draftAmount(d, m), v = VERB[d.track] || VERB.manzil;
    if (d.track === "teacher") return `${tok(0, L(v[0], v[1]), stepNow)} ${tok(1, esc(matWords(d, m)), stepNow)} ${L("يوم", "on")} ${tok(3, esc(day(d.tday)), stepNow)}`;
    const amountW = d.how === "end" ? L(`اللي يخلّصها قبل ${day(d.end)}`, `whatever finishes by ${day(d.end)}`) : d.how === "time" ? L(`اللي يكفي ${d.minutes} دقيقة`, `what fits ${d.minutes} minutes`) : cnt(am.amount, am.unit);
    return `${tok(0, L(v[0], v[1]), stepNow)} ${tok(1, esc(matWords(d, m)), stepNow)} ${L("بمعدل", "at")} ${tok(2, esc(amountW), stepNow)} ${tok(3, esc(daysText(d.days)), stepNow)} ${L("من", "from")} ${tok(4, esc(rel(d.start)), stepNow)}` +
      (d.track === "manzil" ? L("، ", ", ") + tok(5, d.repeat === false ? L("مرة واحدة", "once") : L("وأعيد من الأول لما أخلص", "and start again when I finish"), stepNow) : "") +
      (d.track === "sabaq" ? L("، ", ", ") + tok(5, d.order === "reverse" ? L("من الناس لفوق", "from an-Nas upwards") : L("بترتيب المصحف", "in mushaf order"), stepNow) : "") + L(".", ".");
  }
  const STEPS = () => [[1, L("المادة", "Material")], [2, L("المقدار", "Workload")], [3, L("المواعيد", "Schedule")], [4, L("المعاينة", "Preview")]];
  const stepOfTok = t => (t === 0 || t === 1 ? 1 : t === 2 ? 2 : 3);
  function stepPanel(d, m, step, tk){
    const sel = (id, ch, opts, label) => `<label class="a-field a-field-inl"><span>${label}</span><select id="${id}" data-a-change="${ch}">${opts}</select></label>`;
    const o = (v, cur, lab) => `<option value="${v}"${String(v) === String(cur) ? " selected" : ""}>${esc(lab)}</option>`;
    if (step === 1){
      const modes = modeList().map(([k, name]) => `<li>${act("bmode", name, {cls: "a-vw", k: "m" + k, a: {"data-mode": k, "aria-pressed": String(d.mode === k)}})}</li>`).join("");
      const x = d.mat || {}, kinds = d.track === "sabqi" ? [["queue", L("الجديد اللي بحفظه", "What I newly memorize")]] : d.track === "teacher" ? [["range", L("مقطع محدد", "An exact passage")]] :
        [["surah", L("سور", "Surahs")], ["juz", L("أجزاء", "Juz")], ["hizb", L("أحزاب", "Hizbs")], ["rub", L("أرباع", "Quarter-hizbs")], ["page", L("صفحات", "Pages")], ["range", L("مقطع محدد", "An exact passage")]].concat(d.track === "manzil" ? [["inv", L("محفوظي كله", "All I know")], ["all", L("القرآن كامل", "The whole Quran")]] : []);
      const kcur = x.k === "units" ? x.u : x.k === "set" ? "range" : x.k;
      let pick = "";
      if (kcur === "surah") pick = sel("a-b-s", "b-surah", Array.from({length: 114}, (_, i) => o(i + 1, (x.list || [])[0], `${i + 1}. ${K.surah(i + 1)}`)).join(""), L("السورة", "Surah")) + `<p class="a-note">${L("تقدر تضيف كذا سورة:", "You can add several:")} ${act("baddsurah", L("ضيف سورة تانية", "Add another surah"))} ${(x.list || []).length > 1 ? esc((x.list || []).map(K.surah).join(L("، ", ", "))) : ""}</p>`;
      else if (kcur === "juz") pick = `<p class="a-juzpick" role="group" aria-label="${L("الأجزاء", "Juz")}">` + Array.from({length: 30}, (_, i) => act("bjuz", String(i + 1), {cls: "a-jp", k: "j" + (i + 1), a: {"data-n": i + 1, "aria-pressed": String((x.list || []).includes(i + 1))}})).join("") + `</p>`;
      else if (["hizb", "rub", "page"].includes(kcur)){ const max = {hizb: 60, rub: 240, page: 604}[kcur]; pick = `<p class="a-inl"><label class="a-field a-field-inl">${L("من", "From")} <input id="a-b-uf" type="number" min="1" max="${max}" value="${x.from || 1}" data-a-change="b-uf"></label><label class="a-field a-field-inl">${L("لحد", "to")} <input id="a-b-ut" type="number" min="1" max="${max}" value="${x.to || 1}" data-a-change="b-ut"></label></p>`; }
      else if (kcur === "range"){ const s = x.s || 2; pick = sel("a-b-rs", "b-rs", Array.from({length: 114}, (_, i) => o(i + 1, s, `${i + 1}. ${K.surah(i + 1)}`)).join(""), L("السورة", "Surah")) + `<p class="a-inl"><label class="a-field a-field-inl">${L("من الآية", "From ayah")} <input id="a-b-a1" type="number" min="1" max="${Q.AYAHS[s - 1]}" value="${x.a1 || 1}" data-a-change="b-a1"></label><label class="a-field a-field-inl">${L("لحد الآية", "to ayah")} <input id="a-b-a2" type="number" min="1" max="${Q.AYAHS[s - 1]}" value="${x.a2 || Q.AYAHS[s - 1]}" data-a-change="b-a2"></label></p>`; }
      else if (kcur === "inv") pick = `<p class="a-note">${L(`الخطة هتمشي على المسجّل في محفوظي بس (${N(m.totals.ayahs)} آية)، ولو زاد محفوظك هيدخل الخطة.`, `The plan follows what is recorded in your memorization (${N(m.totals.ayahs)} ayahs), and grows as it grows.`)}</p>`;
      else if (kcur === "queue") pick = `<p class="a-note">${L("خطة الربط ملهاش مادة ثابتة: بتاخد المقاطع اللي بتأكد حفظها، وتراجعها على فترات.", "Consolidation has no fixed material: it takes the passages you confirm memorizing, and reviews them at intervals.")}</p>`;
      return `<h3 class="a-step-h sr" id="a-step-h" tabindex="-1">${L("الخطوة 1: المادة", "Step 1: Material")}</h3>${tk === 0 ? `<p class="a-note">${L("نوع الخطة:", "Kind of plan:")}</p><ul class="a-modes-pick">${modes}</ul>` : ""}` +
        (d.track === "teacher" ? "" : `<p class="a-views" role="group" aria-label="${L("نوع المادة", "Kind of material")}">${kinds.map(([k, lab]) => act("bkind", lab, {cls: "a-vw", k: "k" + k, a: {"data-kind": k, "aria-pressed": String(kcur === k)}})).join("")}</p>`) + pick;
    }
    if (step === 2){
      if (d.track === "teacher") return `<h3 class="a-step-h sr" id="a-step-h" tabindex="-1">${L("الخطوة 2: المقدار", "Step 2: Workload")}</h3><p class="a-note">${L("التكليف هو المقطع نفسه؛ مفيش مقدار يومي.", "The assignment is the passage itself; there is no daily amount.")}</p>`;
      const am = draftAmount(d, m), units = d.track === "sabqi" ? ["page", "ayah"] : ["ayah", "page", "rub", "hizb", "juz", "surah"].concat(d.unit === "cut" ? ["cut"] : []);
      const hows = d.track === "sabqi" ? [["amount", L("مقدار يومي", "A daily amount")]] : [["amount", L("مقدار يومي", "A daily amount")], ["end", L("تاريخ أخلّص فيه", "An end date")], ["time", L("وقت متاح", "Time available")]];
      let inner = "";
      if (d.how === "end"){
        const r = am.by || {};
        inner = `<label class="a-field a-field-inl">${L("أخلّص قبل", "Finish by")} <input id="a-b-end" type="date" value="${esc(d.end)}" min="${T()}" data-a-change="b-end"></label>` + sel("a-b-unit", "b-unit", units.map(u => o(u, d.unit, W[u][K.lang === "en" ? 5 : 3])).join(""), L("بوحدة", "In"));
        inner += r.error === "does-not-fit" ? `<p class="a-warn-p">${L(`مش هتلحق: محتاجة ${cnt(r.sessions, "session")} على الأقل وفيه ${cnt(r.planned, "day")} بس. أقرب نهاية ${day(r.end)} بمعدل ${cnt(r.amount, r.unit)}.`, `It will not fit: at least ${cnt(r.sessions, "session")} are needed and there are only ${cnt(r.planned, "day")}. The earliest end is ${day(r.end)} at ${cnt(r.amount, r.unit)}.`)}</p>`
          : r.error ? `<p class="a-warn-p">${esc(errWords(r.error))}</p>` : `<p class="a-note">${L(`يعني ${cnt(r.amount, r.unit)} في اليوم، ${cnt(r.sessions, "session")}، آخرها ${day(r.end)}.`, `That is ${cnt(r.amount, r.unit)} a day, ${cnt(r.sessions, "session")}, the last on ${day(r.end)}.`)}</p>`;
      } else if (d.how === "time"){
        const r = am.by || {};
        inner = `<label class="a-field a-field-inl">${L("عندي", "I have")} <input id="a-b-min" type="number" min="5" max="240" value="${d.minutes}" data-a-change="b-min"> ${L("دقيقة في الجلسة", "minutes a session")}</label>` +
          (r.rate ? `<p class="a-note">${L(`حوالي ${cnt(r.amount, r.unit)} (تقديري). الأساس: ${r.rate.basis === "personal" ? `متوسط وقتك في ${r.rate.n} جلسات متوقّتة` : `${r.rate.min} دقيقة للصفحة، تقدير افتراضي لحد ما يبقى عندك ${P.METHOD.timedSessions} جلسات متوقّتة`}. مش كل الآيات بتاخد نفس المجهود.`, `About ${cnt(r.amount, r.unit)} (estimate). Basis: ${r.rate.basis === "personal" ? `your median over ${r.rate.n} timed sessions` : `${r.rate.min} min a page, a default until you have ${P.METHOD.timedSessions} timed sessions`}. Not every ayah takes the same effort.`)}</p>` : "");
      } else {
        inner = `<p class="a-inl"><label class="a-field a-field-inl">${L("المقدار", "Amount")} <input id="a-b-amt" type="number" min="1" max="600" value="${d.amount}" data-a-change="b-amt"></label>` + sel("a-b-unit", "b-unit", units.map(u => o(u, d.unit, W[u][K.lang === "en" ? 5 : 3])).join(""), L("الوحدة", "Unit")) + `</p>`;
        if (d.track === "manzil"){ const q = P.qasimManzil(m.inv); if (q) inner += `<p class="a-note">${L(`اقتراح: ${cnt(q.amount, q.unit)} في اليوم لمحفوظك، من «الطريقة الميسرة لحفظ القرآن الكريم». اقتراح مش شرط.`, `Suggestion: ${cnt(q.amount, q.unit)} a day for what you know, from “The Easiest Way to Memorize the Noble Qur'an”. A suggestion, not a rule.`)} ${act("bsuggest", L("استخدمه", "Use it"))}</p>`; }
        if (d.track === "sabaq") inner += `<p class="a-note">${L(`الطريقة بتقترح صفحة في اليوم، وتكرار ${P.METHOD.sabaq.reps} مرة لكل آية.`, `The method suggests a page a day, and ${P.METHOD.sabaq.reps} repetitions per ayah.`)}</p><label class="a-field a-field-inl">${L("التكرار لكل آية", "Repetitions per ayah")} <input id="a-b-reps" type="number" min="1" max="100" value="${d.reps}" data-a-change="b-reps"></label>`;
      }
      return `<h3 class="a-step-h sr" id="a-step-h" tabindex="-1">${L("الخطوة 2: المقدار", "Step 2: Workload")}</h3><p class="a-views" role="group" aria-label="${L("طريقة تحديد المقدار", "How to set the amount")}">${hows.map(([k, lab]) => act("bhow", lab, {cls: "a-vw", k: "h" + k, a: {"data-how": k, "aria-pressed": String(d.how === k)}})).join("")}</p>${inner}`;
    }
    /* step 3: schedule */
    if (d.track === "teacher") return `<h3 class="a-step-h sr" id="a-step-h" tabindex="-1">${L("الخطوة 3: المواعيد", "Step 3: Schedule")}</h3><label class="a-field a-field-inl">${L("يوم التسميع", "Day of the recitation")} <input id="a-b-tday" type="date" value="${esc(d.tday)}" min="${T()}" data-a-change="b-tday"></label>`;
    const dayBtns = WEEK_ORDER.map(i => act("bday", L(WD.sar[i], WD.sen[i]), {cls: "a-jp a-jp-d", k: "d" + i, a: {"data-d": i, "aria-pressed": String(d.days.includes(i)), "aria-label": wd(i)}})).join("");
    const starts = [[T(), L("النهارده", "Today")], [P.addDays(T(), 1), L("بكرة", "Tomorrow")]];
    return `<h3 class="a-step-h sr" id="a-step-h" tabindex="-1">${L("الخطوة 3: المواعيد", "Step 3: Schedule")}</h3><div class="a-field"><span>${L("أيام الخطة، والباقي راحة", "Plan days; the rest are rest days")}</span><p class="a-juzpick a-days" role="group" aria-label="${L("أيام الأسبوع", "Weekdays")}">${dayBtns}</p></div>` +
      `<div class="a-field"><span>${L("البداية", "Start")}</span><p class="a-inl">${starts.map(([v, lab]) => act("bstart", lab, {cls: "a-vw", k: "s" + v, a: {"data-v": v, "aria-pressed": String(d.start === v)}})).join("")}<input id="a-b-start" type="date" aria-label="${L("تاريخ البداية", "Start date")}" value="${esc(d.start)}" min="${T()}" data-a-change="b-start"></p></div>` +
      (d.track === "manzil" ? `<div class="a-field"><span>${L("لما الدورة تخلص", "When a cycle ends")}</span><p class="a-inl">${act("brepeat", L("تبدأ من الأول", "Start again"), {cls: "a-vw", k: "rp1", a: {"data-v": 1, "aria-pressed": String(d.repeat !== false)}})}${act("brepeat", L("تقف", "Stop"), {cls: "a-vw", k: "rp0", a: {"data-v": 0, "aria-pressed": String(d.repeat === false)}})}</p></div>` : "") +
      (d.track === "sabaq" ? `<div class="a-field"><span>${L("الترتيب", "Order")}</span><p class="a-inl">${act("border", L("من الناس لفوق", "From an-Nas upwards"), {cls: "a-vw", k: "orr", a: {"data-v": "reverse", "aria-pressed": String(d.order === "reverse")}})}${act("border", L("بترتيب المصحف", "Mushaf order"), {cls: "a-vw", k: "orf", a: {"data-v": "forward", "aria-pressed": String(d.order !== "reverse")}})}</p></div>` : "");
  }
  function errWords(code){
    return ({"no-material": L("اختار المادة الأول.", "Choose the material first."), "bad-dates": L("التاريخ مش مظبوط.", "The date is not valid."), "end-before-start": L("النهاية قبل البداية.", "The end is before the start."), "no-planned-days": L("مفيش أيام مخططة في المدة دي.", "There are no plan days in that period."),
      "all-held": L("كل المادة دي محفوظة أصلًا؛ مفيش جديد يتحفظ.", "All of this is already memorized; nothing new to learn."), "none-held": L("مفيش حاجة من المادة دي في محفوظك.", "None of this material is in your memorization."), "end-passed": L("تاريخ النهاية عدّى.", "The end date has passed."), invalid: L("الخطة ناقصة: اختار مادة ومقدار وأيام.", "The plan is incomplete: choose material, an amount and days.")})[code] || code;
  }
  function scrBuilder(m, ui){
    const l = ui.local, d = draftOf(m, ui), step = l.step || 1, tk = l.tk === undefined ? (step === 1 ? 0 : -1) : l.tk;
    const p = draftPlan(d, m), others = m.plans.filter(x => x.state === "active" && x.id !== d.edit);
    const pv = p ? P.preview(d.edit ? m.plans.find(x => x.id === d.edit) : null, p, m.ctx, others) : null;
    const head = mast(d.edit ? L("تعديل خطة", "Edit a plan") : L("خطة جديدة", "A new plan"), {kicker: go("plans", `${K.icon("back")} ${L("خطتي", "My plans")}`, {cls: "a-link a-back"}), cls: "a-mast-s"});
    const steps = `<ol class="a-steps-l" aria-label="${L("خطوات الخطة", "Plan steps")}">` + STEPS().map(([k, lab]) => `<li>${k === 4 ? go("preview", `<span class="a-ix-n">${k}</span> ${lab}`, {cls: "a-stp", local: {draft: d}, k: "st4"}) : act("bstep", `<span class="a-ix-n">${k}</span> ${lab}`, {cls: "a-stp", k: "st" + k, a: {"data-step": k, "aria-current": step === k ? "step" : null}})}</li>`).join("") + `</ol>`;
    const proof = d.track === "teacher" ? `<p class="a-proofline">${L("هيظهر في وردي يوم", "It appears on the daily page on")} ${esc(day(d.tday))}. ${L("مفيش جدول بيتعمل.", "No schedule is generated.")}</p>` : !pv ? `<p class="a-proofline a-warn-p">${errWords("invalid")}</p>` :
      pv.errors.length ? `<p class="a-proofline a-warn-p">${pv.errors.map(e => esc(errWords(e.code))).join(" ")}</p>` :
      `<p class="a-proofline">${L("أول جلسة", "First session")} ${pv.after.first ? `${pass(pv.after.first.ranges)}${sep}${esc(rel(pv.after.first.day))}` : "—"}${sep}${cnt(pv.after.sessions, "session")}${pv.after.end ? `${sep}${L("آخرها", "the last on")} ${esc(day(pv.after.end))}` : ""}${pv.warnings.length ? `${sep}<span class="a-warn">${L(`${cnt(pv.warnings.length, "piece").replace(/مقطع|مقاطع|passage[s]?/, "")} ملاحظة في المعاينة`, `${pv.warnings.length} note(s) in the preview`)}</span>` : ""}</p>`;
    const nav = `<div class="a-cta">${step < 3 ? act("bstep", `${L("التالي", "Next")} ${K.icon("chev")}`, {cls: "a-btn", k: "next", a: {"data-step": step + 1}}) : go("preview", `${L("عاين الخطة", "Preview the plan")} ${K.icon("chev")}`, {cls: "a-btn", local: {draft: d}, k: "topreview"})}${step > 1 ? act("bstep", L("رجوع", "Back"), {k: "back", a: {"data-step": step - 1}}) : ""}</div>`;
    const body = `<p class="a-sentence" aria-label="${L("الخطة في جملة", "The plan in one sentence")}">${sentence(d, m, tk)}</p>${proof}${steps}<div class="a-step-p" id="a-step-p">${stepPanel(d, m, step, tk)}</div>${nav}`;
    return frame("builder", ui, head + `<div class="a-narrow">${body}</div>`);
  }
  SCR.builder = scrBuilder;

  /* ================= the preview: proofs of the schedule ================= */
  function warnWords(m, w){
    const other = w.with ? esc(planTitle(m, w.with)) : "";
    return ({"held-excluded": L(`${N(w.n)} آية من المادة محفوظة أصلًا، فمش هتدخل الحفظ الجديد.`, `${N(w.n)} ayahs of the material are already memorized, so they are left out of new memorization.`),
      "not-held": L(`${N(w.n)} آية من المادة مش مسجّلة في محفوظك. هتتراجع برضه؛ اتأكد إنها محفوظة.`, `${N(w.n)} ayahs of the material are not in your recorded memorization. They will be revised anyway; check they are known.`),
      "sabaq-over-max": L(`فيه جلسة حفظ أكبر من صفحتين (${N(w.n)} صفحة)، أكتر من اللي الطريقة بتقترحه.`, `A memorization session is over two pages (${N(w.n)} pages), more than the method suggests.`),
      "manzil-over-max": L(`فيه جلسة مراجعة أكبر من 5 أجزاء (${N(w.n)} صفحة).`, `A revision session is over 5 juz (${N(w.n)} pages).`),
      "end-not-met": L(`مش هتخلص في التاريخ اللي حددته: محتاجة ${cnt(w.n, "session")}.`, `It will not finish by the date you set: it needs ${cnt(w.n, "session")}.`),
      "very-long": L("بالمقدار ده الخطة مش هتخلص خلال عشر سنين.", "At this amount the plan does not finish within ten years."),
      "overlap-same": L(`${N(w.n)} آية بتتكرر مع «${other}» وهي من نفس النوع. لو قاصد ده، أكّد قبل الحفظ.`, `${N(w.n)} ayahs repeat with “${other}”, a plan of the same kind. Confirm before saving if you mean it.`),
      "overlap-intended": L(`${N(w.n)} آية موجودة كمان في «${other}». ده مقصود: التثبيت للجديد لفترة قصيرة، والمراجعة على المدى الطويل.`, `${N(w.n)} ayahs are also in “${other}”. That is intended: consolidation is short-term, revision long-term.`),
      "overlap-mixed": L(`${N(w.n)} آية بتتحفظ جديد وبتتراجع في نفس الوقت مع «${other}». غالبًا ده مش مقصود.`, `${N(w.n)} ayahs would be memorized and revised at once with “${other}”. Probably not intended.`),
      "heavy-day": L(`${cnt(w.n, "day")} في الأسبوعين الجايين الحِمل فيهم أكتر من ${P.METHOD.heavyPages} صفحة.`, `${cnt(w.n, "day")} in the next two weeks carry more than ${P.METHOD.heavyPages} pages.`),
      "empty-queue": L("طابور التثبيت فاضي لسه؛ هيتملا لما تأكد حفظ جديد.", "The consolidation queue is empty; it fills as you confirm new memorization.")})[w.code] || w.code;
  }
  function scrPreview(m, ui){
    const l = ui.local, d = draftOf(m, ui), head = mast(L("معاينة الخطة", "Plan preview"), {kicker: go("builder", `${K.icon("back")} ${L("ارجع للتعديل", "Back to editing")}`, {cls: "a-link a-back", local: {draft: d, step: 3}}), cls: "a-mast-s"});
    const lead = `<p class="a-sentence a-sentence-s">${sentence(d, m, -9).replace(/<button[^>]*>/g, "<b>").replace(/<\/button>/g, "</b>")}</p>`;
    if (d.track === "teacher"){
      const set = matSet(d, m);
      const body = lead + `<section class="a-proofs">${sh(L("الجلسة", "The session"))}<ol class="a-sched"><li><span class="a-sched-d">${esc(day(d.tday))}</span><span class="a-sched-p">${pass(set)}</span><span class="a-sched-n">${cnt(Q.count(set), "ayah")}</span></li></ol>` +
        `<p class="a-note">${L("هتتسجّل كجلسة من غير خطة، وتظهر في وردي يومها مع اسم المحفظ. مفيش جدول بيتعمل.", "It is saved as a session without a plan and appears on the daily page that day. No schedule is generated.")}</p></section><div class="a-cta">${act("psave", L("احفظ التكليف", "Save the assignment"), {cls: "a-btn"})}</div>`;
      return frame("preview", ui, head + `<div class="a-narrow">${body}</div>`);
    }
    const p = draftPlan(d, m), cur = d.edit ? m.plans.find(x => x.id === d.edit) : null, others = m.plans.filter(x => x.state === "active" && x.id !== d.edit);
    if (!p) return frame("preview", ui, head + `<div class="a-narrow">${lead}<p class="a-warn-p">${errWords("invalid")}</p></div>`);
    const pv = P.preview(cur, p, m.ctx, others);
    const errs = pv.errors.length ? `<div class="a-errs" role="alert">${sh(L("لازم تتصلّح قبل الحفظ", "To fix before saving"))}<ul class="a-annot">${pv.errors.map(e => `<li><p>${esc(errWords(e.code))}</p></li>`).join("")}</ul></div>` : "";
    let sched = "", lastShort = "";
    if (!pv.errors.length){
      const fc = P.forecast(p, m.ctx, {days: 3700, limit: 5000}), first = pv.after.first, cyc = first && first.cyc;
      const passList = fc.filter(s => (!s.rec || s.open.length) && (p.track !== "manzil" || s.cyc === cyc));
      const show = l.allS ? passList : passList.length > 8 ? passList.slice(0, 5).concat([null], passList.slice(-2)) : passList;
      const unitN = s => (p.unit === "ayah" ? Q.count(s.ranges) : P.units(s.ranges, p.unit, p.cuts));
      const last = passList[passList.length - 1], isShort = last && passList.length > 1 && unitN(last) < p.amount;
      sched = `<ol class="a-sched">` + show.map(s => s ? `<li${s === last && isShort ? ' class="is-last"' : ""}><span class="a-sched-i">${passList.indexOf(s) + 1}</span><span class="a-sched-d">${esc(dayShort(s.day))}</span><span class="a-sched-p">${pass(s.rec ? s.open : s.ranges)}</span><span class="a-sched-n">${p.unit === "ayah" ? cnt(Q.count(s.ranges), "ayah") : cnt(unitN(s), p.unit)}${s === last && isShort ? ' <span class="a-fn-mk" aria-hidden="true">*</span>' : ""}</span></li>`
        : `<li class="a-sched-gap"><span>${L(`… ${cnt(passList.length - 7, "session")} كمان بنفس المقدار …`, `… ${cnt(passList.length - 7, "session")} more at the same amount …`)}</span> ${act("allS", L("كل الجلسات", "Every session"))}</li>`).join("") + `</ol>`;
      if (isShort) lastShort = `<p class="a-note"><span class="a-fn-mk" aria-hidden="true">*</span> ${L(`آخر جلسة أقصر: ${K.range(last.ranges)} (${p.unit === "ayah" ? cnt(Q.count(last.ranges), "ayah") : cnt(unitN(last), p.unit)}). مفيش حاجة بتتساب.`, `The last session is shorter: ${K.range(last.ranges)} (${p.unit === "ayah" ? cnt(Q.count(last.ranges), "ayah") : cnt(unitN(last), p.unit)}). Nothing is dropped.`)}</p>`;
      if (p.track === "manzil" && p.repeat !== false) lastShort += `<p class="a-note">${L(`ده جدول الدورة ${cyc || 1}. بعدها الدورة بتبدأ من الأول.`, `This is the schedule of cycle ${cyc || 1}. Then the cycle starts again.`)}</p>`;
    }
    const facts = pv.errors.length ? "" : `<p class="a-facts-l">${L(`${cnt(pv.after.sessions, "session")}، آخرها ${pv.after.end ? day(pv.after.end) : "—"}.`, `${cnt(pv.after.sessions, "session")}, the last on ${pv.after.end ? day(pv.after.end) : "—"}.`)}` +
      (cur && pv.before ? ` <span class="a-note">${L(`قبل التعديل: ${cnt(pv.before.sessions, "session")}، آخرها ${pv.before.end ? day(pv.before.end) : "—"}.`, `Before the change: ${cnt(pv.before.sessions, "session")}, the last on ${pv.before.end ? day(pv.before.end) : "—"}.`)}</span>` : "") + `</p>` +
      (cur ? `<p class="a-note">${L(`اللي اتسجّل قبل كده مش هيتغيّر: ${cnt(pv.keep.length, "session")} فاضلة زي ما هي${pv.drop.length ? `، و${cnt(pv.drop.length, "session")} مقترحة هتتشال` : ""}${pv.outside ? `؛ ${N(pv.outside)} آية اتسجّلت برا المادة الجديدة وهتفضل في السجل` : ""}.`, `What was recorded stays: ${cnt(pv.keep.length, "session")} kept as they are${pv.drop.length ? `, ${cnt(pv.drop.length, "session")} proposals dropped` : ""}${pv.outside ? `; ${N(pv.outside)} recorded ayahs fall outside the new material and stay in history` : ""}.`)}</p>` : "");
    const warns = pv.warnings.length ? `<section class="a-run" aria-labelledby="a-wn-h">${sh(L("ملاحظات قبل الحفظ", "Notes before saving"), {id: "a-wn-h"})}<ul class="a-annot">${pv.warnings.map(w => `<li class="a-w-${w.code}"><p>${warnWords(m, w)}</p>${w.code === "overlap-same" ? `<p>${act("pack", l.ack ? L("أيوه، عارف", "Yes, I know") : L("أيوه، عارف", "Yes, I know"), {cls: "a-vw", a: {"aria-pressed": String(!!l.ack)}})}</p>` : ""}</li>`).join("")}</ul></section>` : `<p class="a-note">${L("مفيش تداخل مع خططك التانية، ومفيش تحذيرات.", "No overlap with your other plans, and no warnings.")}</p>`;
    let load = "";
    if (!pv.errors.length){
      const ld = P.load([p].concat(others), m.ctx, {days: 7});
      load = `<section class="a-run" aria-labelledby="a-pl-h">${sh(L("الحِمل مع خططك التانية", "Combined load with your other plans"), {id: "a-pl-h", aside: L("الدقايق تقديرية", "minutes are estimates")})}<table class="a-tbl"><thead><tr><th scope="col">${L("اليوم", "Day")}</th><th scope="col">${L("الخطة دي", "This plan")}</th><th scope="col">${L("كل الخطط", "All plans")}</th><th scope="col">${L("دقايق", "Min")}</th></tr></thead><tbody>` +
        ld.map(e => { const me = e.plans.find(x => x.id === p.id); return `<tr${e.pages > P.METHOD.heavyPages ? ' class="is-heavy"' : ""}><th scope="row">${esc(K.weekdayShort(e.day))}</th><td>${me ? L(`${N(me.pages)} ص`, `${N(me.pages)} p`) : "—"}</td><td>${L(`${N(e.pages)} ص`, `${N(e.pages)} p`)}</td><td>${N(e.min)}${e.pages > P.METHOD.heavyPages ? ` <span class="a-warn">${L("تقيل", "heavy")}</span>` : ""}</td></tr>`; }).join("") +
        `</tbody></table><p class="a-note">${L("ص = صفحة.", "p = pages.")}</p></section>`;
    }
    const needAck = pv.warnings.some(w => w.code === "overlap-same") && !l.ack, blocked = pv.errors.length || needAck;
    const save = `<div class="a-cta">${act("psave", d.edit ? L("احفظ التعديل", "Save the change") : L("احفظ الخطة", "Save the plan"), {cls: "a-btn", a: {"aria-disabled": blocked ? "true" : null}})}${go("builder", L("ارجع للتعديل", "Back to editing"), {local: {draft: d, step: 3}})}</div>` +
      (blocked ? `<p class="a-note">${pv.errors.length ? L("الحفظ متاح بعد تصليح اللي فوق.", "Saving is possible once the above is fixed.") : L("أكّد التكرار الأول.", "Confirm the repetition first.")}</p>` : `<p class="a-note">${L("مفيش حاجة بتتكتب قبل «احفظ».", "Nothing is written before you save.")}</p>`);
    const main = lead + errs + facts + (sched ? `<section class="a-proofs" aria-labelledby="a-pf-h">${sh(L("الجلسات، بالحدود الدقيقة", "The sessions, with exact boundaries"), {id: "a-pf-h"})}${sched}${lastShort}</section>` : "") + warns + save;
    return frame("preview", ui, head + spread(main, load, L("الحِمل مع خططك التانية", "The combined load")));
  }
  SCR.preview = scrPreview;

  /* ================= المصحف: a book page ================= */
  const RECITERS = [["الحصري (مجوّد)", "Al-Husary (Mujawwad)"], ["الحصري (مرتّل)", "Al-Husary (Murattal)"], ["المنشاوي (مجوّد)", "Al-Minshawi (Mujawwad)"], ["عبد الباسط (مجوّد)", "Abdul Basit (Mujawwad)"], ["مشاري العفاسي", "Mishary Alafasy"]];
  const surEnd = s => (s < 114 ? Q.SURAH_START[s] : Q.TOTAL + 1) - 1;
  function surahHead(s){ return `<div class="a-sura"><h2 class="a-sura-t">${K.surahTitle(s)}</h2>${s !== 1 && s !== 9 ? K.basmala() : ""}</div>`; }
  /* the verified text of a span of ayahs (global ids), split at surah starts */
  function spanText(g1, g2, o){
    let out = "", g = g1;
    while (g <= g2){ const [s, a] = Q.sa(g), e = Math.min(g2, surEnd(s)), a2 = a + (e - g);
      if (a === 1) out += surahHead(s);
      out += `<p class="qj-text a-mt">${K.ayahs(s, a, a2, o)}</p>`; g = e + 1; }
    return out;
  }
  /* passages inside a session: its consolidation items, else its pages */
  function passagesOf(e){
    const r = Q.normalize(e.ranges);
    if (e.items && e.items.length > 1) return e.items.map(i => Q.intersect(i.r, r)).filter(x => x.length);
    const out = []; let g = r[0][0];
    const pg1 = Q.unitOf(r[0][0]).page, pg2 = Q.unitOf(r[r.length - 1][1]).page;
    for (let p = pg1; p <= pg2; p++){ const x = Q.intersect(Q.page(p), r); if (x.length) out.push(x); }
    return out.length ? out : [r];
  }
  function runningHead(m, ui, g, label, screen){
    const u = Q.unitOf(g), tools = !!ui.local.tools;
    return `<header class="a-rh"><div class="a-rh-l"><h1 class="a-rh-t">${esc(K.surah(u.s))}</h1><span>${L(`الجزء ${u.juz}`, `Juz ${u.juz}`)}</span><span>${L(`صفحة ${u.page}`, `Page ${u.page}`)}</span>${label ? `<span class="a-rh-s">${label}</span>` : ""}</div>` +
      `<div class="a-rh-a">${act("tools", `${K.icon("list")}<span class="a-rh-bl">${L("أدوات", "Tools")}</span>`, {cls: "a-ic a-ic-t", a: {"aria-expanded": String(tools), "aria-controls": "a-tools", "aria-label": L("أدوات القراءة", "Reading tools")}})}` +
      act("focus", `${K.icon("focus")}<span class="a-rh-bl">${ui.chromeOn ? L("تركيز", "Focus") : L("اخرج", "Exit focus")}</span>`, {cls: "a-ic a-ic-t", a: {"aria-pressed": String(!ui.chromeOn), "aria-label": ui.chromeOn ? L("وضع التركيز: اخفِ أدوات التطبيق", "Focus mode: hide the app controls") : L("رجّع أدوات التطبيق", "Show the app controls")}}) + `</div></header>` +
      (tools ? toolsPanel(m, ui, u, screen) : "");
  }
  function toolsPanel(m, ui, u, screen){
    const mode = ui.local.mode || "text";
    const modes = [["mushaf", L("تلاوة ومراجعة", "Reading and revision")], ["guided", L("حفظ موجّه", "Guided memorization")], ["recite", L("تسميع ذاتي", "Self-recitation")]];
    const q = ui.local.q || "", hit = q ? searchRef(q) : null;
    return `<div class="a-tools" id="a-tools" role="region" aria-label="${L("أدوات القراءة", "Reading tools")}">` +
      `<div class="a-tl"><span class="a-tl-k">${L("العرض", "View")}</span>${act("mmode", L("النص", "Text"), {cls: "a-vw", k: "text", a: {"aria-pressed": String(mode === "text")}})}${act("mmode", L("صفحة المصحف", "Mushaf page"), {cls: "a-vw", k: "page", a: {"aria-pressed": String(mode === "page")}})}</div>` +
      `<div class="a-tl"><span class="a-tl-k">${L("طريقة الجلسة", "Session mode")}</span>${modes.map(([s, lab]) => go(s, lab, {cls: "a-vw", local: {sid: ui.local.sid}, a: {"aria-current": s === screen ? "true" : null}, k: "md-" + s})).join("")}</div>` +
      `<div class="a-tl"><label class="a-tl-k" for="a-rec">${L("القارئ", "Reciter")}</label><select id="a-rec" data-a-change="rec">${RECITERS.map((r, i) => `<option value="${i}"${+(ui.local.rec || 0) === i ? " selected" : ""}>${esc(L(r[0], r[1]))}</option>`).join("")}</select>${act("listen", `${K.icon("play")} ${L("استمع", "Listen")}`, {cls: "a-vw"})}</div>` +
      `<p class="a-note">${L("في النموذج الصوت زرار بس ومش بيشتغل، لأنه كان هيتصل بـ everyayah.com.", "In the prototype audio is a control only and never plays: it would call everyayah.com.")}</p>` +
      `<div class="a-tl"><span class="a-tl-k">${L("أوفلاين", "Offline")}</span>${act("dl", `${K.icon("save")} ${L(`حمّل صفحات الجزء ${u.juz}`, `Download juz ${u.juz} pages`)}`, {cls: "a-vw"})}</div>` +
      `<div class="a-tl"><span class="a-tl-k">${L("حجم الخط", "Text size")}</span>${act("size", L("أصغر", "Smaller"), {cls: "a-vw", k: "-1", a: {"data-d": -1, "aria-label": L("خط أصغر", "Smaller text")}})}<output class="a-num">${A.size + 1}</output>${act("size", L("أكبر", "Larger"), {cls: "a-vw", k: "1", a: {"data-d": 1, "aria-label": L("خط أكبر", "Larger text")}})}</div>` +
      `<div class="a-tl"><label class="a-tl-k" for="a-q">${L("روح لـ", "Go to")}</label><input id="a-q" type="search" value="${esc(q)}" placeholder="${L("سورة أو سورة:آية، مثلًا 2:255", "surah or surah:ayah, e.g. 2:255")}" data-a-change="msearch">${hit ? go(screen, `${L("افتح", "Open")} ${esc(ayahRef(hit))}`, {cls: "a-vw", local: Object.assign({}, ui.local, {at: hit, tools: 1, q: ""})}) : q ? `<span class="a-note">${L("مش لاقي", "Not found")}</span>` : ""}</div>` +
      `<div class="a-tl"><span class="a-tl-k">${L("المفضلة", "Favourites")}</span>${go("mushaf", esc(ayahRef(Q.gid(2, 255))), {cls: "a-vw", local: {at: Q.gid(2, 255), read: 1}})}</div></div>`;
  }
  function searchRef(q){
    const mm = q.trim().match(/^(\d{1,3})\s*[:：]\s*(\d{1,3})$/); if (mm) return Q.gid(+mm[1], +mm[2]) || null;
    const n = +q.trim(); if (n >= 1 && n <= 114) return Q.SURAH_START[n - 1];
    const i = QJ.NAMES.ar.findIndex(x => x === q.trim()) + 1 || QJ.NAMES.en.findIndex(x => x.toLowerCase() === q.trim().toLowerCase()) + 1;
    return i ? Q.SURAH_START[i - 1] : null;
  }
  function sessionFoot(m, ui, e, idx, list, screen, primary){
    const marks = (ui.local.marks || []).length;
    if (e.free || !e.p && !e.teacher){
      return `<footer class="a-rf" aria-label="${L("الجلسة", "Session")}"><p class="a-rf-l">${L("قراءة حرّة: مفيش حاجة بتتسجّل من فتح الصفحة أو السماع.", "Free reading: opening a page or listening records nothing.")}</p></footer>`;
    }
    const conf = e.done.length ? `${L("اتسجّل", "recorded")} ${pass(e.done)}` : L("لسه متسجّلش حاجة", "nothing recorded yet");
    const nextA = e.resume ? L(`كمّل من الآية ${e.resume[1]}`, `continue from ayah ${e.resume[1]}`) : "";
    const nav = list.length > 1 ? act("ppass", K.icon("chev", L("المقطع اللي فات", "Previous passage")), {cls: "a-ic a-ic-prev", a: {disabled: idx <= 0}}) +
      `<span class="a-rf-i"><span aria-hidden="true">${idx + 1} / ${list.length}</span><span class="sr">${L(`مقطع ${idx + 1} من ${list.length}`, `passage ${idx + 1} of ${list.length}`)}</span></span>` +
      act("npass", K.icon("chev", L("المقطع الجاي", "Next passage")), {cls: "a-ic a-ic-next", a: {disabled: idx >= list.length - 1}}) : "";
    return `<footer class="a-rf" aria-label="${L("الجلسة", "Session")}"><p class="a-rf-l">${pass(e.ranges)}${sep}${nextA || conf}${marks ? `${sep}${L(`${marks} علامة`, `${marks} mark(s)`)}` : ""}${nextA ? `<span class="sr">، ${conf}</span>` : ""}</p>` +
      `<div class="a-rf-a">${nav}<span class="a-timer a-num" aria-label="${L("عدّاد الجلسة", "Session timer")}">00:00</span>${primary || act("openconfirm", L("سجّل اللي خلصته", "Record what you finished"), {cls: "a-btn a-btn-s"})}</div></footer>`;
  }
  function scrMushaf(m, ui){
    const l = ui.local, reading = l.read || l.free || !sessionFor(m, ui);
    let e = reading ? null : sessionFor(m, ui), list, idx, g0, label = "";
    if (e){
      list = passagesOf(e);
      idx = l.pi !== undefined ? +l.pi : Math.max(0, list.findIndex(x => e.resume ? Q.has(x, Q.gid(e.resume[0], e.resume[1])) : true));
      g0 = Q.normalize(list[idx])[0][0];
      label = L(`جلسة ${{sabaq: "حفظ", sabqi: "ربط", manzil: "مراجعة", teacher: "تسميع"}[e.track] || ""}`, `${{sabaq: "memorizing", sabqi: "consolidation", manzil: "revision", teacher: "recitation"}[e.track] || ""} session`);
    } else {
      g0 = l.at || Q.PAGE_START[m.reading.page - 1];
    }
    const pg = Q.unitOf(g0).page + (+l.pdelta || 0), pset = Q.page(Math.max(1, Math.min(604, pg)))[0];
    const r = e ? Q.normalize(e.ranges) : null, todo = e && e.done.length ? Q.normalize(Q.subtract(e.ranges, e.done)) : r;
    const hl = todo && todo.length ? [todo[0][0], todo[todo.length - 1][1]] : null;
    const cur = e && e.resume ? Q.gid(e.resume[0], e.resume[1]) : hl ? Math.max(hl[0], pset[0]) : pset[0];
    const mode = l.mode || "text";
    const text = mode === "page" ? `<figure class="a-pageimg"><div class="a-pageimg-f" role="img" aria-label="${L(`صورة صفحة ${pg} من المصحف`, `Image of Mushaf page ${pg}`)}"><span>${L(`صفحة ${pg}`, `Page ${pg}`)}</span></div><figcaption>${L("في التطبيق بتظهر هنا صورة الصفحة المحفوظة على الجهاز (النموذج مش بيحمّلها). الصور ملهاش إحداثيات للآيات، فمفيش تحديد عليها:", "In the app the saved page image shows here (the prototype does not load it). Page images have no ayah coordinates, so nothing is drawn on them:")} ${e ? `${L("حدود الجلسة", "the session's boundaries")} ${pass(e.ranges)}.` : ""} ${act("mmode", L("اعرض النص للتحديد الدقيق", "Show the text for exact marking"), {k: "text"})}</figcaption></figure>`
      : `<div class="a-mpage a-sz${A.size}" style="--qj-tint:color-mix(in srgb,var(${e ? {sabaq: "--qj-new-soft", sabqi: "--qj-link-soft", manzil: "--qj-rev-soft"}[e.track] || "--accent-soft" : "--accent-soft"}) 60%,transparent)">${spanText(pset[0], pset[1], {hl, cur, tabbable: true, marks: m.marks})}</div>`;
    const pageNav = `<nav class="a-pnav" aria-label="${L("الصفحات", "Pages")}">${act("pturn", `${K.icon("chev")} ${L("الصفحة اللي فاتت", "Previous page")}`, {cls: "a-link a-pn-prev", k: "-1", a: {"data-d": -1, disabled: pg <= 1}})}<span class="a-note a-num">${pg} / 604</span>${act("pturn", `${L("الصفحة الجاية", "Next page")} ${K.icon("chev")}`, {cls: "a-link a-pn-next", k: "1", a: {"data-d": 1, disabled: pg >= 604}})}</nav>`;
    const bookmark = `<p class="a-note a-bm">${K.icon("bookmark")} ${e ? L(`علامة الختمة لسه عند صفحة ${m.reading.page}؛ الجلسة دي ليها مكانها لوحدها ومش بتحرّك العلامة.`, `The khatma bookmark stays at page ${m.reading.page}; this session keeps its own place and never moves it.`) : L(`علامة الختمة: صفحة ${m.reading.page}.`, `Khatma bookmark: page ${m.reading.page}.`)}${!e && !l.read ? " " + act("readpage", L("قريت الصفحة دي", "I read this page")) : ""}</p>`;
    const rd = m.reading, readN = l.readN !== undefined ? l.readN : rd.readToday;
    const readFoot = l.read && !l.free ? `<footer class="a-rf" aria-label="${L("ورد التلاوة", "Daily reading")}"><p class="a-rf-l"><b>${L("ورد التلاوة", "Daily reading")}</b>${sep}${L(`العلامة صفحة ${rd.page}`, `bookmark at page ${rd.page}`)}${rd.goal ? `${sep}${L(`قريت ${readN} من ${rd.goal}`, `${readN} of ${rd.goal} read`)}` : ""}</p>` +
      `<div class="a-rf-a"><span class="a-rf-i">${L("مستقل عن الحفظ والمراجعة", "apart from memorizing and revising")}</span>${act("readpage", L(`قريت صفحة ${pg}`, `I read page ${pg}`), {cls: "a-btn a-btn-s", a: {"data-p": pg}})}</div></footer>` : "";
    const foot = e ? sessionFoot(m, ui, e, idx, list, "mushaf") : readFoot || sessionFoot(m, ui, {free: true}, 0, [1], "mushaf");
    const sheet = l.sheet ? confirmSheet(m, ui, e, "mushaf") : "";
    return frame("mushaf", ui, runningHead(m, ui, pset[0], label, "mushaf") + `<div class="a-book">${text}${pageNav}${bookmark}</div>` + foot + sheet, "a-r-mushaf" + (ui.chromeOn ? "" : " is-focus"));
  }
  SCR.mushaf = scrMushaf;

  /* ================= guided memorization: quiet marginal steps ================= */
  const GSTEPS = () => [["listen", L("استمع", "Listen"), "ear"], ["repeat", L("كرّر", "Repeat"), "repeat"], ["recite", L("سمّع", "Recite"), "eyeoff"], ["link", L("اربط", "Link"), "link"]];
  function practiceSession(m, ui, prefer){
    const e = sessionFor(m, ui, prefer); if (e) return e;
    return freePassage(m);
  }
  function scrGuided(m, ui){
    const l = ui.local, e = practiceSession(m, ui, "sabaq"), r = Q.normalize(e.ranges);
    const open = Q.normalize(Q.subtract(e.ranges, e.done)), gFirst = (open[0] || r[0])[0], g = l.g || gFirst, [s, a] = Q.sa(g);
    const step = l.gs || "listen", reps = e.p && e.p.reps || P.METHOD.sabaq.reps, rc = +(l.rc || 0), lc = +(l.lc || 0), linkN = 10;
    const gl = r.flatMap(([x, y]) => Array.from({length: y - x + 1}, (_, i) => x + i)), gi = gl.indexOf(g);
    const steps = `<ol class="a-gsteps" aria-label="${L("خطوات الحفظ، كلها اختيارية", "Memorization steps, all optional")}">` + GSTEPS().map(([k, lab, ic], i) => {
      const extra = k === "repeat" ? ` <span class="a-num">${rc}/${reps}</span>` : k === "link" ? ` <span class="a-num">${lc}/${linkN}</span>` : "";
      return `<li>${act("gstep", `<span class="a-ix-n">${i + 1}</span> ${lab}${extra}`, {cls: "a-gs", k: k, a: {"aria-current": step === k ? "step" : null}})}</li>`; }).join("") + `</ol>`;
    let ctl = "", hide = false, from = g;
    if (step === "listen") ctl = `${act("listen", `${K.icon("play")} ${L("استمع للآية", "Listen to the ayah")}`, {cls: "a-btn a-btn-q"})}<p class="a-note">${L("الصوت زرار بس في النموذج (كان هيتصل بـ everyayah.com). أوفلاين من غير ملف محفوظ، الخطوة دي تتخطّى.", "Audio is a control only in the prototype (it would call everyayah.com). Offline without a saved file, this step is skipped.")}</p>`;
    if (step === "repeat") ctl = `${act("grep", `${K.icon("plus")} ${L("مرة كمان", "Once more")} <span class="a-num">${rc}/${reps}</span>`, {cls: "a-btn"})}${act("greset", L("من الأول", "Reset"))}<p class="a-note">${L(`العدّاد على الشاشة بس ومش بيتسجّل. ${reps} مرة اقتراح الطريقة؛ تقدر تغيّره من الخطة.`, `The counter lives on screen only and is not stored. ${reps} is the method's suggestion; change it in the plan.`)}</p>`;
    if (step === "recite"){ hide = !l.rev; ctl = `${act("grev", l.rev ? `${K.icon("eyeoff")} ${L("اخفِ تاني", "Hide again")}` : `${K.icon("eye")} ${L("اكشف الآية", "Reveal the ayah")}`, {cls: "a-btn a-btn-q"})}<p class="a-note">${L("سمّع من غير ما تبص، وبعدين اكشف وقارن بنفسك. مفيش تقييم تلقائي.", "Recite without looking, then reveal and compare yourself. Nothing is evaluated automatically.")}</p>`; }
    if (step === "link"){ from = gi > 0 && Q.sa(gl[gi - 1])[0] === s ? gl[gi - 1] : g; ctl = `${act("glink", `${K.icon("plus")} ${L("مرة كمان", "Once more")} <span class="a-num">${lc}/${linkN}</span>`, {cls: "a-btn"})}<p class="a-note">${gi > 0 ? L("اقرا الآية مع اللي قبلها عشان تربطهم.", "Recite the ayah together with the one before it.") : L("دي أول آية في المقطع؛ اربطها باللي بعدها في الآية الجاية.", "This is the passage's first ayah; link it with the next one at the next ayah.")}</p>`; }
    const [s0, a0] = Q.sa(from);
    const text = `<div class="a-gtext"><p class="qj-text a-mt a-gt">${K.ayahs(s0, a0, a, {hl: [from, g], cur: g, hide, revealed: new Set()})}</p></div>`;
    const ayNav = `<p class="a-gnav">${act("gay", `${K.icon("chev")} ${L("الآية اللي فاتت", "Previous ayah")}`, {cls: "a-link a-pn-prev", k: "-1", a: {"data-d": -1, disabled: gi <= 0}})}<span class="a-note">${L(`الآية ${a} من`, `Ayah ${a} of`)} ${pass(e.ranges)}</span>${act("gay", `${L("الآية الجاية", "Next ayah")} ${K.icon("chev")}`, {cls: "a-link a-pn-next", k: "1", a: {"data-d": 1, disabled: gi >= gl.length - 1}})}</p>`;
    const side = `<div class="a-gside">${e.free ? `<p class="a-note">${L("تجربة حرّة: مفيش جلسة حفظ النهارده، ومفيش حاجة بتتسجّل منها.", "Free practice: no memorization session today, and nothing from it is recorded.")}</p>` : e.track !== "sabaq" ? `<p class="a-note">${L("الجلسة دي مش حفظ جديد؛ الخطوات اختيارية هنا كمان.", "This session is not new memorization; the steps are optional here too.")}</p>` : ""}${steps}<div class="a-gctl">${ctl}</div>` +
      `<p class="a-acts">${act("gskip", L("تخطّى الخطوة", "Skip the step"))}${act("gmark", L("علّم الآية صعبة", "Mark the ayah difficult"), {a: {"aria-pressed": String((l.marks || []).includes(g))}})}${e.free ? "" : act("openconfirm", L("خلّصتها مع المحفظ", "Done with my teacher"))}</p></div>`;
    const label = L("حفظ موجّه", "Guided memorization");
    const foot = e.free ? "" : sessionFoot(m, ui, e, 0, [e.ranges], "guided");
    const sheet = l.sheet ? confirmSheet(m, ui, e, "guided") : "";
    return frame("guided", ui, runningHead(m, ui, g, label, "guided") + `<div class="a-book a-guided">${side}${text}${ayNav}</div>` + foot + sheet, "a-r-mushaf" + (ui.chromeOn ? "" : " is-focus"));
  }
  SCR.guided = scrGuided;

  /* ================= self-recitation ================= */
  function scrRecite(m, ui){
    const l = ui.local, e = practiceSession(m, ui, "manzil"), r = Q.normalize(e.ranges);
    const gl = r.flatMap(([x, y]) => Array.from({length: y - x + 1}, (_, i) => x + i)).slice(0, 60);
    const revealed = new Set(l.rv || []), by = l.by || "ayah", marks = l.marks || [];
    const shown = by === "passage" && l.all ? new Set(gl) : revealed;
    const nextHidden = gl.find(g => !shown.has(g));
    const g1 = gl[0], g2 = gl[gl.length - 1];
    const mk = marks.map(g => ({r: [[g, g]], tag: "forgot"}));
    const text = `<div class="a-mpage a-sz${A.size} a-rtext" style="--qj-tint:transparent">${spanText(g1, g2, {hide: true, revealed: shown, tabbable: true, cur: nextHidden || g1, marks: mk})}</div>`;
    const lastRv = revealed.size ? [...revealed].pop() : null;
    const revealBtn = nextHidden ? act("rnext", `${K.icon("eye")} ${L("اكشف الآية الجاية", "Reveal the next ayah")}`, {cls: e.free ? "a-btn" : "a-btn a-btn-s"}) : "";
    const ctl = `<div class="a-rctl"><p class="a-views" role="group" aria-label="${L("طريقة الإخفاء", "Hide by")}">${act("rby", L("بالآية", "By ayah"), {cls: "a-vw", k: "ayah", a: {"aria-pressed": String(by === "ayah")}})}${act("rby", L("بالمقطع", "By passage"), {cls: "a-vw", k: "passage", a: {"aria-pressed": String(by === "passage")}})}` +
      `<span class="a-rctl-s">${nextHidden ? act("rall", L("اكشف الكل", "Reveal all")) : ""}${shown.size ? act("rhide", L("اخفِ الكل", "Hide all")) : ""}</span></p>` +
      (e.free && revealBtn ? `<p class="a-acts">${revealBtn}</p>` : "") +
      `<p class="a-note">${!nextHidden ? `${K.icon("check")} ${L("كله ظاهر. قارن بنفسك، وعلّم اللي وقفت فيه.", "All shown. Compare for yourself and mark where you stopped.")}` : L("سمّع من حفظك، واكشف آية آية أو اضغط على أي سطر. مفيش تعرّف على الصوت ولا تقييم.", "Recite from memory, then reveal ayah by ayah or tap any line. No speech recognition, no evaluation.")}` +
      (lastRv ? ` ${act("rmark", L(`علّم الآية ${Q.sa(lastRv)[1]} «نسيان»`, `Mark ayah ${Q.sa(lastRv)[1]} “forgetting”`), {a: {"data-g": lastRv, "aria-pressed": String(marks.includes(lastRv))}})}` : "") + `</p>` +
      (marks.length ? `<p class="a-note">${L("علامات الجلسة، وهتظهر في صفحة التسجيل:", "Marks in this session, shown on the record sheet:")} ${marks.map(g => esc(ayahRef(g))).join(L("، ", ", "))}</p>` : "") +
      (gl.length < Q.count(e.ranges) ? `<p class="a-note">${L("أول 60 آية من الجلسة؛ الباقي في المقطع الجاي.", "The session's first 60 ayahs; the rest in the next passage.")}</p>` : "") + `</div>`;
    const label = L("تسميع ذاتي", "Self-recitation");
    const pageNote = l.mode === "page" ? `<p class="a-note">${L("صور الصفحات ملهاش إحداثيات، فالتسميع بيشتغل على النص.", "Page images have no coordinates, so self-recitation works on the text.")}</p>` : "";
    const foot = e.free ? "" : sessionFoot(m, ui, e, 0, [e.ranges], "recite", revealBtn);
    const sheet = l.sheet ? confirmSheet(m, ui, e, "recite") : "";
    return frame("recite", ui, runningHead(m, ui, g1, label, "recite") + `<div class="a-book a-recite">${e.free ? `<p class="a-note">${L("تجربة حرّة على أول محفوظك؛ مفيش حاجة بتتسجّل منها.", "Free practice on the start of what you know; nothing is recorded.")}</p>` : ""}${pageNote}${ctl}${text}</div>` + foot + sheet, "a-r-mushaf" + (ui.chromeOn ? "" : " is-focus"));
  }
  SCR.recite = scrRecite;

  /* ================= the notebook of difficult passages ================= */
  function scrNotebook(m, ui){
    const l = ui.local, tag = l.tag || "all";
    const tags = [["all", L("الكل", "All")]].concat(Object.keys(K.MARK).map(k => [k, L(K.MARK[k].ar, K.MARK[k].en)]));
    const list = m.marks.filter(x => tag === "all" || x.tag === tag);
    const head = mast(L("دفتر المقاطع الصعبة", "Notebook of difficult passages"), {kicker: go("journey", `${K.icon("back")} ${L("رحلتي", "My Journey")}`, {cls: "a-link a-back"}), sub: L("علامات حطّيتها على آيات محددة في الجلسات. مش تقييم، ومش بتغيّر محفوظك.", "Marks you put on exact ayahs during sessions. Not a grade, and they never change your memorization."), cls: "a-mast-s"});
    const filt = `<p class="a-views" role="group" aria-label="${L("فلتر حسب النوع", "Filter by kind")}">${tags.map(([k, lab]) => act("ntag", lab + (k === "all" ? "" : ` <span class="a-num">${m.marks.filter(x => x.tag === k).length}</span>`), {cls: "a-vw", k: k, a: {"aria-pressed": String(tag === k)}})).join("")}</p>`;
    const items = list.map((x, i) => {
      const n = Q.count(x.r), [s, a1] = Q.sa(x.r[0][0]), [, a2] = Q.sa(x.r[x.r.length - 1][1]);
      const verse = n <= 2 && window.QDATA ? `<blockquote class="a-nb-v"><p class="qj-text a-mt">${K.ayahs(s, a1, a2, {})}</p></blockquote>` : "";
      const key = K.range(x.r), q = A.queued.has(key);
      return `<li class="a-nb-i"><p class="a-nb-h">${pass(x.r)} <span class="a-tag a-tag-${x.tag}">${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}</span></p>${verse}` +
        (x.t ? `<p class="a-nb-note"><span class="a-fn-mk" aria-hidden="true">✎</span> ${esc(x.t)}</p>` : `<p class="a-note">${L("من غير ملاحظة مكتوبة.", "No written note.")}</p>`) +
        `<p class="a-note">${L(`اتعلّمت في جلسة ${{revise: "مراجعة", new: "حفظ", consolidate: "ربط"}[x.kind] || ""}، ${dayShort(x.day)}`, `Marked in a ${{revise: "revision", new: "memorization", consolidate: "consolidation"}[x.kind] || ""} session, ${dayShort(x.day)}`)}</p>` +
        `<p class="a-acts">${go("mushaf", L("افتحها في المصحف", "Open in the Mushaf"), {local: {at: x.r[0][0], read: 1}, k: "nbo" + i})}${q ? `<span class="a-st a-st-done">${K.icon("check")} ${L("في التثبيت", "In consolidation")}</span>` : act("sgadd", L("راجعها في التثبيت", "Review it in consolidation"), {k: "nbq" + i, a: {"data-r": key}})}</p></li>`;
    }).join("");
    const body = filt + (items ? `<ol class="a-nb">${items}</ol>` : `<p class="a-empty">${m.marks.length ? L("مفيش علامات من النوع ده.", "No marks of this kind.") : L("لسه مفيش مقاطع متعلّمة. لما تعلّم آية في جلسة (نسيان، تشابه، ربط، ملاحظة من المحفظ) هتلاقيها هنا بنصها وملاحظتك.", "No marked passages yet. When you mark an ayah in a session (forgetting, similar verses, linking, a teacher's note) it appears here with its text and your note.")}</p>`);
    return frame("notebook", ui, head + `<div class="a-narrow">${body}</div>`);
  }
  SCR.notebook = scrNotebook;

  /* ================= رحلتي: a chronicle ================= */
  const KIND_W = {new: ["حفظ", "memorized"], consolidate: ["ربط", "consolidated"], revise: ["مراجعة", "revised"], recite: ["تسميع", "recited"], read: ["قراءة", "read"]};
  function calendar(m, ui){
    const view = ui.local.cv || "month", MK = {done: "■", partial: "◧", planned: "□", rest: "–", none: "·", future: "○"};
    const cell = c => `<li class="a-cal-d a-cal-${c.state}${c.d === T() ? " is-today" : ""}"><span class="a-cal-n" aria-hidden="true">${+c.d.slice(8)}</span><span class="a-cal-m" aria-hidden="true">${MK[c.state]}</span><span class="sr">${esc(day(c.d) + ": " + L(K.CAL[c.state].ar, K.CAL[c.state].en) + (c.n ? L(`، ${c.n} آية`, `, ${c.n} ayahs`) : ""))}</span></li>`;
    let grid = "";
    if (view === "week"){
      const wk = m.cal.filter(c => c.d >= P.addDays(T(), -6) && c.d <= T());
      grid = `<ol class="a-wk">${wk.map(c => `<li><b>${esc(K.weekdayShort(c.d))}</b> <span class="a-note">${+c.d.slice(8)}</span> <span class="a-cal-${c.state} a-wk-s">${MK[c.state]} ${L(K.CAL[c.state].ar, K.CAL[c.state].en)}</span>${c.n ? ` <span class="a-note">${cnt(c.n, "ayah")}</span>` : ""}</li>`).join("")}</ol>`;
    } else {
      const months = [...new Set(m.cal.map(c => c.d.slice(0, 7)))].slice(-2);
      grid = `<div class="a-cals">` + months.map(mo => { const days = m.cal.filter(c => c.d.slice(0, 7) === mo), lead = (P.weekday(days[0].d) + 1) % 7;
        return `<div class="a-cal"><h3 class="a-cal-h">${esc(K.day(mo + "-15", {month: "long", year: "numeric"}))}</h3><ol class="a-cal-g" aria-label="${esc(K.day(mo + "-15", {month: "long", year: "numeric"}))}">${WEEK_ORDER.map(i => `<li class="a-cal-w" aria-hidden="true">${L(WD.sar[i], WD.sen[i])}</li>`).join("")}${"<li class=\"a-cal-x\" aria-hidden=\"true\"></li>".repeat(days[0].d.slice(8) === "01" ? lead : 0)}${days.map(cell).join("")}</ol></div>`; }).join("") + `</div>`;
    }
    const legend = `<p class="a-legend">${Object.keys(MK).map(k => `<span><span class="a-cal-${k} a-lg-m" aria-hidden="true">${MK[k]}</span> ${L(K.CAL[k].ar, K.CAL[k].en)}</span>`).join("")}</p>`;
    return `<section class="a-run" aria-labelledby="a-cl-h">${sh(L("أيام مسجّلة", "Recorded days"), {id: "a-cl-h"})}<p class="a-views" role="group" aria-label="${L("المدة", "Range")}">${act("cv", L("أسبوع", "Week"), {cls: "a-vw", k: "week", a: {"aria-pressed": String(view === "week")}})}${act("cv", L("شهر", "Month"), {cls: "a-vw", k: "month", a: {"aria-pressed": String(view === "month")}})}<span class="a-note">${L("السنة لما السجل يطول.", "Year once the record is longer.")}</span></p>${grid}${legend}<p class="a-note">${L("«لم يُسجّل» مش معناها حاجة فاتت؛ هو بس مفيش تسجيل.", "“Not recorded” means only that nothing was recorded.")}</p></section>`;
  }
  function scrJourney(m, ui){
    const l = ui.local;
    const head = mast(L("رحلتي", "My Journey"), {sub: m.sessions.length ? L(`سجل اللي اتعمل فعلًا، من الجلسات المؤكدة بس. محفوظك المسجّل: ${N(m.totals.ayahs)} آية.`, `A record of what was actually done, from confirmed sessions only. Recorded memorization: ${N(m.totals.ayahs)} ayahs.`) : L("لسه مفيش جلسات مسجّلة. السجل هنا بيتكتب من الجلسات اللي بتأكدها.", "No sessions recorded yet. This record is written from the sessions you confirm."), cls: "a-mast-s"});
    /* cycles: facts from the plans and their own sessions */
    const cycles = m.plans.filter(p => p.track === "manzil").map(p => {
      const st = m.st[p.id], own = m.sessions.filter(s => s.plan === p.id && s.done.length), past = [];
      for (let c = 1; c < st.cycle; c++){ const ss = own.filter(s => (s.cyc || 1) === c); if (ss.length) past.push(L(`الدورة ${c} (${dayShort(ss[0].day)} – ${dayShort(ss[ss.length - 1].day)})`, `cycle ${c} (${dayShort(ss[0].day)} – ${dayShort(ss[ss.length - 1].day)})`)); }
      return `<li><p><b>${esc(planTitle(m, p.id))}</b>${sep}${L(`الدورة ${st.cycle}: اتراجع ${N(st.covered)} من ${N(st.eff)} آية، فاضل ${cnt(st.left, "session")}`, `cycle ${st.cycle}: ${N(st.covered)} of ${N(st.eff)} ayahs revised, ${cnt(st.left, "session")} left`)}</p>${past.length ? `<p class="a-note">${L("دورات خلصت:", "Completed cycles:")} ${esc(past.length > 4 ? past.slice(0, 2).concat([L(`و${past.length - 3} كمان`, `and ${past.length - 3} more`)], past.slice(-1)).join(L("، ", ", ")) : past.join(L("، ", ", ")))}</p>` : ""}</li>`;
    }).join("");
    const cyc = cycles ? `<section class="a-run" aria-labelledby="a-cy-h">${sh(L("دورات المراجعة", "Revision cycles"), {id: "a-cy-h"})}<ul class="a-annot">${cycles}</ul></section>` : "";
    /* the coming week, with exact boundaries (HayatiPlan.day per day) */
    const wk = m.plans.length ? Array.from({length: 6}, (_, i) => P.addDays(T(), i + 1)).map(d => { const list = P.day(m.plans, m.ctx, d);
      return `<li><b>${esc(dayShort(d))}</b> ${list.length ? list.map(x => `<span class="${tone(x.track)}">${K.track(x.track, "sh")}</span> ${pass(x.ranges)}`).join(L("؛ ", "; ")) : `<span class="a-note">${L("راحة", "rest")}</span>`}</li>`; }).join("") : "";
    const week = wk ? `<section class="a-run" aria-labelledby="a-cw-h">${sh(L("الأيام الجاية", "The coming days"), {id: "a-cw-h"})}<ul class="a-runlist a-runlist-v">${wk}</ul></section>` : "";
    /* the chronicle: dated entries from session records, grouped by month */
    const done = m.sessions.filter(s => s.done.length).slice().sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
    const days = [...new Set(done.map(s => s.day))], showN = l.more ? 40 : 10, shown = days.slice(0, showN);
    let lastMonth = "", chron = "";
    shown.forEach(d => { const mo = d.slice(0, 7); if (mo !== lastMonth){ if (lastMonth) chron += `</ol>`; chron += `<h3 class="a-chr-m">${esc(K.day(mo + "-15", {month: "long", year: "numeric"}))}</h3><ol class="a-chr">`; lastMonth = mo; }
      const list = done.filter(s => s.day === d);
      chron += `<li><p class="a-chr-d">${esc(K.day(d, {weekday: "long", day: "numeric"}))}</p><p class="a-chr-e">${list.map(s => `<span class="a-chr-k ${tone(P.TRACKS.find(t => P.KIND[t] === s.kind))}">${L(KIND_W[s.kind][0], KIND_W[s.kind][1])}</span> ${pass(s.done)}${s.status === "partial" ? ` <span class="a-note">${L("(جزء)", "(part)")}</span>` : ""}${s.fb ? ` <span class="a-note">${L("«" + K.FB[s.fb].ar + "»", "“" + K.FB[s.fb].en + "”")}</span>` : ""}${s.by === "teacher" ? ` <span class="a-note">${L("مع المحفظ", "with the teacher")}</span>` : ""}${s.marks ? ` <span class="a-note">${L(`${s.marks.length} علامة`, `${s.marks.length} mark(s)`)}</span>` : ""}`).join(L("؛ ", "; "))}</p></li>`; });
    if (lastMonth) chron += `</ol>`;
    const chronicle = `<section class="a-run" aria-labelledby="a-ch-h">${sh(L("اليوميات", "The chronicle"), {id: "a-ch-h"})}${chron || `<p class="a-empty">${L("لسه مفيش جلسات مؤكدة.", "No confirmed sessions yet.")}</p>`}${days.length > showN ? `<p>${act("jmore", L("اعرض أقدم", "Show older"))}</p>` : ""}</section>`;
    /* memorized with dates, and declared without */
    const newDone = Q.union(...m.sessions.filter(s => s.kind === "new").map(s => s.done)), undated = Q.count(Q.subtract(m.inv, newDone));
    const memo = `<section class="a-run" aria-labelledby="a-mm-h">${sh(L("اتحفظ بتاريخ", "Memorized, with dates"), {id: "a-mm-h"})}${m.recent.length ? `<ul class="a-annot">${m.recent.map(s => `<li><p>${pass(s.done)} <span class="a-note-i">${esc(dayShort(s.day))}</span></p></li>`).join("")}</ul>` : ""}<p class="a-note">${undated ? L(`${N(undated)} آية مسجّلة من غير تاريخ (اتسجّلت في محفوظي من غير جلسة).`, `${N(undated)} ayahs recorded without a date (declared without a session).`) : L("كل المحفوظ ليه تاريخ جلسة.", "Everything memorized has a session date.")}</p></section>`;
    /* the consolidation queue */
    const sq = m.sabqi ? P.progress(m.sabqi, m.ctx).items : [];
    const queue = sq.length ? `<section class="a-run" aria-labelledby="a-qq-h">${sh(L("في التثبيت", "In consolidation"), {id: "a-qq-h"})}<ul class="a-annot">${sq.map(i => `<li><p>${pass(i.r)} <span class="a-note-i">${i.done ? L(`خلص ${i.need} مرات`, `finished, ${i.need} reviews`) : L(`المرة ${i.n + 1} من ${i.need}، ${rel(i.due)}`, `review ${i.n + 1} of ${i.need}, ${rel(i.due)}`)}</span></p></li>`).join("")}</ul></section>` : "";
    const links = `<section class="a-run">${sh(L("كمان", "Also"))}<ul class="a-runlist a-runlist-v"><li>${go("notebook", L(`دفتر المقاطع الصعبة (${m.marks.length})`, `Notebook of difficult passages (${m.marks.length})`))}</li><li>${go("zad", L("مكتبة زاد الحافظ", "The Zad al-Hafiz library"))}</li></ul>` +
      `<p class="a-note">${L(`القراءة: علامة الختمة عند صفحة ${m.reading.page}${m.reading.khatmas ? `، ${m.reading.khatmas} ختمات قبل كده` : ""}. سجل القراءة منفصل عن الحفظ والمراجعة.`, `Reading: the khatma bookmark is at page ${m.reading.page}${m.reading.khatmas ? `, ${m.reading.khatmas} earlier khatmas` : ""}. Reading is kept apart from memorization and revision.`)}</p></section>`;
    const main = calendar(m, ui) + cyc + chronicle;
    const margin = week + queue + memo + links;
    return frame("journey", ui, head + spread(main, margin, L("التقويم والأيام الجاية", "The calendar and the coming days")));
  }
  SCR.journey = scrJourney;

  /* ================= Zād: the anthology ================= */
  function scrZad(m, ui){
    const l = ui.local, mode = ui.state.m;
    const head = mast(L("زاد الحافظ", "Zad al-Hafiz"), {kicker: go("journey", `${K.icon("back")} ${L("رحلتي", "My Journey")}`, {cls: "a-link a-back"}), sub: L("مختارات تقدر ترجعلها. أربع أنواع مختلفة ومش بتختلط: كلام حياتي، آيات، أحاديث، ونصائح ليها مصدر.", "An anthology to return to. Four kinds, kept apart: Hayati's words, verses, hadith, and sourced advice."), cls: "a-mast-s"});
    const sv = btnId => { const s = A.saved.has(btnId); return act("zsave", s ? `${K.icon("saved")} ${L("محفوظة", "Saved")}` : `${K.icon("save")} ${L("احفظ", "Save")}`, {cls: "a-link a-zs", k: btnId, a: {"aria-pressed": String(s), "data-id": btnId}}); };
    const item = x => {
      if (x.kind === "original") return `<li class="a-z a-z-orig"><p class="a-z-t">${esc(L(x.ar, x.en).replace(/\{(\w+)\}/g, "…"))}</p><p class="a-z-s">${esc(L(ZAD.CTX[x.ctx].ar, ZAD.CTX[x.ctx].en))}${x.owner ? sep + L("من أمثلة صاحب التطبيق", "an example from the owner") : ""}${sep}${L("مسودة", "draft")} ${sv(x.id)}</p></li>`;
      if (x.kind === "quran") return `<li class="a-z a-z-q"><blockquote class="a-z-v"><p class="qj-text a-mt">${K.ayahs(x.s, x.a, x.a, {})}</p></blockquote><p class="a-z-s">${pass(Q.range(x.s, x.a))}${sep}${L("النص من quran.json", "text from quran.json")} ${sv(x.id)}</p></li>`;
      if (x.kind === "hadith"){ const h = K.hadith(x.hid); return `<li class="a-z a-z-h">${h ? `<p class="a-z-ht" lang="ar" dir="rtl">${esc(h.text)}</p><p class="a-z-s"><span lang="ar" dir="rtl">${esc(h.grade)}</span>${sep}<span lang="ar" dir="rtl">${esc(h.book)}</span>${sep}<span lang="ar" dir="rtl">${esc(h.src)}</span>${sep}${L("بانتظار مراجعة المرحلة D", "awaiting Batch D's review")} ${sv(x.id)}</p>` : `<p class="a-note">${L("hadith.json مش متاح.", "hadith.json is not available.")}</p>`}</li>`; }
      return `<li class="a-z a-z-a"><p class="a-z-t">${esc(L(x.ar, x.en))}</p><p class="a-z-s">${esc(L(x.src.ar, x.src.en))}${sep}${esc(L(x.check.ar, x.check.en))} ${sv(x.id)}</p></li>`;
    };
    const kinds = {orig: ZAD.M, quran: ZAD.R.filter(x => x.kind === "quran"), hadith: ZAD.R.filter(x => x.kind === "hadith"), advice: ZAD.R.filter(x => x.kind === "advice"), saved: ZAD.all.filter(x => A.saved.has(x.id))};
    const NAMES = {orig: [L("كلام حياتي", "Hayati's words"), L("تشجيع بكلامنا، مش نص ديني", "encouragement in our own words, not a religious text")], quran: [L("آيات", "Verses"), L("النص من بيانات المصحف في التطبيق", "text from the app's Quran data")], hadith: [L("أحاديث", "Hadith"), L("من رياض الصالحين، بدرجتها ومصدرها", "from Riyad as-Salihin, with grading and source")], advice: [L("نصائح عملية", "Practical advice"), L("كل نصيحة بمصدرها", "each with its source")], saved: [L("المحفوظة عندك", "Your saved items"), L("من وردي أو من هنا", "from the daily page or here")]};
    /* the hero: today's message, set large, with the controls that belong to it */
    const msg = mode === "hidden" ? null : ZAD.pick(ZAD.situation(m), T(), A.shift);
    const modes = `<p class="a-views" role="group" aria-label="${L("الرسالة في وردي", "The message on the daily page")}"><span class="a-tl-k">${L("في وردي:", "On the daily page:")}</span>${[["full", L("كاملة", "In full")], ["reduced", L("سطر صغير", "One small line")], ["hidden", L("مخفية", "Hidden")]].map(([k, lab]) => act("zmode", lab, {cls: "a-vw", k: k, a: {"aria-pressed": String(mode === k)}})).join("")}</p>`;
    const hero = `<section class="a-zhero" aria-labelledby="a-zh-h"><h2 class="a-kick" id="a-zh-h">${L("رسالة النهارده في وردي", "Today's message on the daily page")}</h2>` +
      (msg ? `<blockquote class="a-zh-q">${esc(ZAD.fill(L(msg.ar, msg.en), zadVars(m)))}</blockquote><p class="a-acts">${act("zadnext", L("رسالة تانية", "Another message"))}${sv(msg.id)}</p>` : `<p class="a-sf-m">${L("الرسايل مخفية من وردي. المكتبة هنا لما تحب ترجعلها.", "Messages are hidden from the daily page. The library stays here for when you want it.")}</p>`) +
      modes + `<p class="a-note">${L("ثابتة طول اليوم إلا لو طلبت غيرها. مفيش إشعارات، ولا رسايل وقت الحفظ أو القراءة.", "Stable for the day unless you ask for another. No notifications, nothing while memorizing or reading.")}</p></section>`;
    /* the anthology: four kinds kept apart, each a section of its own; saved first once there is something saved */
    const order = (kinds.saved.length ? ["saved"] : []).concat(["orig", "quran", "hadith", "advice"], kinds.saved.length ? [] : ["saved"]);
    const toc = `<nav class="a-ztoc" aria-label="${L("محتويات المكتبة", "Contents of the library")}"><h2 class="a-sh"><span>${L("المحتويات", "Contents")}</span></h2><ol>` + order.map(k => `<li>${act("zjump", `<span>${NAMES[k][0]}</span><span class="a-jz-lead" aria-hidden="true"></span><span class="a-num">${kinds[k].length}</span>`, {cls: "a-ztoc-a", k: k, a: {"data-to": "a-zs-" + k}})}</li>`).join("") + `</ol></nav>`;
    const secs = order.map(k => {
      const all = kinds[k], list = k === "orig" && !l.zmore ? all.slice(0, 4) : all;
      return `<section class="a-anth a-anth-${k}" aria-labelledby="a-zs-${k}"><h2 class="a-sh" id="a-zs-${k}" tabindex="-1"><span>${NAMES[k][0]}</span><span class="a-sh-a">${NAMES[k][1]}</span></h2>` +
        (list.length ? `<ol class="a-zl">${list.map(item).join("")}</ol>` : `<p class="a-empty">${L("لسه مفيش حاجة محفوظة. احفظ رسالة من وردي أو من هنا.", "Nothing saved yet. Save a message from the daily page or here.")}</p>`) +
        (list.length < all.length ? `<p>${act("zmore", L(`اعرض الـ${all.length} كلها`, `Show all ${all.length}`))}</p>` : "") + `</section>`;
    }).join("");
    const draft = `<p class="a-fnote"><span aria-hidden="true">* </span>${L("كل الرسايل هنا مسودات توضيحية للنموذج. الكتالوج الحقيقي (300 رسالة وأكتر) بيتكتب ويتراجع في المرحلة D.", "Every message here is an illustrative draft. The real catalogue (300+ messages) is written and reviewed in Batch D.")}</p>`;
    return frame("zad", ui, head + `<div class="a-narrow">${hero}${toc}${secs}${draft}</div>`);
  }
  SCR.zad = scrZad;

  /* ================= actions ================= */
  function draftSet(ui, m, patch){ const d = Object.assign({}, draftOf(m, ui), patch); ui.set({draft: d}); }
  function onChange(el, ui){
    const k = el.getAttribute("data-a-change"), m = ui.model(), v = el.value, l = ui.local;
    const d = () => draftOf(m, ui);
    switch (k){
      case "cf-how": return ui.set({cf: Object.assign({}, l.cf, {how: v})});
      case "cf-upto": return ui.set({cf: Object.assign({}, l.cf, {upto: v})});
      case "cf-fb": return ui.set({cf: Object.assign({}, l.cf, {fb: v})});
      case "cf-min": return ui.set({cf: Object.assign({}, l.cf, {min: v})});
      case "cf-note": l.cf = Object.assign({}, l.cf, {note: v}); return;
      case "cf-mg": return ui.set({cf: Object.assign({}, l.cf, {mg: v})});
      case "cf-mtag": return ui.set({cf: Object.assign({}, l.cf, {mtag: v})});
      case "hq": return ui.set({q: v});
      case "ea1": return ui.set({ea1: v});
      case "ea2": return ui.set({ea2: v});
      case "b-surah": { const x = d().mat; const list = (x.list || []).slice(); list[0] = +v; return draftSet(ui, m, {mat: {k: "surah", list}}); }
      case "b-rs": return draftSet(ui, m, {mat: {k: "range", s: +v, a1: 1, a2: Q.AYAHS[+v - 1]}});
      case "b-a1": return draftSet(ui, m, {mat: Object.assign({}, d().mat, {a1: Math.max(1, Math.min(+v || 1, Q.AYAHS[d().mat.s - 1]))})});
      case "b-a2": return draftSet(ui, m, {mat: Object.assign({}, d().mat, {a2: Math.max(1, Math.min(+v || 1, Q.AYAHS[d().mat.s - 1]))})});
      case "b-uf": return draftSet(ui, m, {mat: Object.assign({}, d().mat, {from: Math.max(1, +v || 1)})});
      case "b-ut": return draftSet(ui, m, {mat: Object.assign({}, d().mat, {to: Math.max(1, +v || 1)})});
      case "b-amt": return draftSet(ui, m, {amount: Math.max(1, Math.min(600, +v || 1))});
      case "b-unit": return draftSet(ui, m, {unit: v, cuts: v === "cut" ? P.weeklyCuts() : undefined});
      case "b-end": return draftSet(ui, m, {end: v || d().end});
      case "b-min": return draftSet(ui, m, {minutes: Math.max(5, Math.min(240, +v || 20))});
      case "b-reps": return draftSet(ui, m, {reps: Math.max(1, Math.min(100, +v || 20))});
      case "b-start": return draftSet(ui, m, {start: v && v >= T() ? v : T()});
      case "b-tday": return draftSet(ui, m, {tday: v && v >= T() ? v : T()});
      case "rec": return ui.set({rec: v});
      case "msearch": return ui.set({q: v});
    }
  }
  function act$(name, el, ev, ui){
    const m = ui.model(), l = ui.local, scr = ui.state.s, k = el.getAttribute("data-k");
    const set = p => ui.set(p);
    switch (name){
      /* Zād */
      case "zadmenu": return set({zadmenu: !l.zadmenu});
      case "zadnext": A.shift++; ui.announce(L("رسالة تانية", "Another message")); return ui.render();
      case "zadsave": case "zsave": { const id = el.getAttribute("data-id") || (ZAD.pick(ZAD.situation(m), T(), A.shift) || {}).id; if (!id) return; A.saved.has(id) ? A.saved.delete(id) : A.saved.add(id); ui.announce(A.saved.has(id) ? L("اتحفظت في زاد", "Saved to Zad") : L("اتشالت من المحفوظة", "Removed from saved")); return ui.render(); }
      case "zadsrc": return set({zadsrc: !l.zadsrc});
      case "zadreduce": ui.state.m = ui.state.m === "reduced" ? "full" : "reduced"; ui.announce(ui.state.m === "reduced" ? L("الرسايل مخففة", "Messages reduced") : L("الرسايل كاملة", "Messages in full")); return ui.render();
      case "zadhide": ui.state.m = "hidden"; ui.announce(L("الرسايل مخفية. ترجّعها من مكتبة زاد.", "Messages hidden. Bring them back from the Zad library.")); return set({zadmenu: false});
      case "zmode": ui.state.m = k; ui.announce(L("اتغيّر إعداد التشجيع", "Encouragement setting changed")); return ui.render();
      case "zjump": { const t = document.getElementById(el.getAttribute("data-to")); if (t){ t.scrollIntoView({block: "start"}); t.focus({preventScroll: true}); } return; }
      case "zmore": return set({zmore: 1});
      /* وردي */
      case "short": return set({short: !l.short});
      case "shortpick": { const kind = k, plan = el.getAttribute("data-plan"), n = +el.getAttribute("data-n"); ui.announce(kind === "pause" ? L("الحفظ الجديد متوقف النهارده", "New memorization paused") : L("اتغيّر مقدار النهارده", "Today's amount changed")); return set({chosen: {k: kind, plan, n}, short: false}); }
      case "unshort": ui.announce(L("رجع المقدار العادي", "Back to the usual amount")); return set({chosen: null});
      case "resumeNew": ui.announce(L("نموذج: الحفظ الجديد هيرجع من خطتي", "Prototype: new memorization resumes from Plans")); return ui.go("plans");
      case "recov": return set({recov: !l.recov});
      case "recpick": ui.announce(L("المعاينة في خطتي", "The preview is in Plans")); return ui.go("plans", {recov: k});
      case "extra": ui.announce(L("جلسة زيادة: الجزء الجاي من الخطة", "Extra session: the plan's next portion")); return ui.go("mushaf", {free: 1});
      case "read": { const v = Math.max(0, (l.read !== undefined ? l.read : m.reading.readToday) + +el.getAttribute("data-d")); ui.announce(L(`${v} صفحة النهارده`, `${v} pages today`)); return set({read: v}); }
      case "sgadd": { const r = el.getAttribute("data-r"); A.queued.add(r); ui.announce(L("اتضافت لطابور التثبيت (نموذج)", "Added to the consolidation queue (prototype)")); return ui.render(); }
      case "sgno": A.sugg.add(el.getAttribute("data-r")); ui.announce(L("تمام، مش هنقترحها تاني", "Fine, it will not be suggested again")); return ui.render();
      case "queue": A.queued.add(el.getAttribute("data-r")); ui.announce(L("اتضافت للتثبيت", "Added to consolidation")); return ui.render();
      case "noqueue": ui.announce(L("تمام", "Fine")); return ui.go("wird");
      case "undoinv": ui.announce(L("اتشالت من محفوظك (نموذج)", "Removed from your memorization (prototype)")); return ui.render();
      /* confirm sheet */
      case "openconfirm": A.opener = k || name; return set({sheet: 1});
      case "cfclose": if (scr === "confirm") return ui.go("wird"); set({sheet: 0}); setTimeout(() => { const b = document.querySelector('[data-act="openconfirm"]'); if (b) b.focus(); }, 0); return;
      case "cfinv": return set({cf: Object.assign({}, l.cf, {inv: !(l.cf && l.cf.inv === false) ? false : true})});
      case "cfteacher": return set({cf: Object.assign({}, l.cf, {teacher: !(l.cf && l.cf.teacher)})});
      case "cfsave": { const e = sessionFor(m, ui) || nextOf(m); const cf = l.cf || {}; ui.announce(L("اتسجّل", "Recorded")); return ui.go("complete", {sid: e && e.id, upto: cf.how === "part" ? (cf.upto || (e && Q.normalize(Q.subtract(e.ranges, e.done))[0][0])) : null}); }
      /* محفوظي */
      case "hview": return set({view: k, detail: null});
      case "selmode": return set({selecting: !l.selecting, sel: l.selecting ? [] : l.sel, detail: null});
      case "juz": { const n = +el.getAttribute("data-n");
        if (l.selecting){ const s = (l.sel || []).slice(), i = s.indexOf(n); i >= 0 ? s.splice(i, 1) : s.push(n); return set({sel: s}); }
        return set({detail: +l.detail === n ? null : n}); }
      case "juzclose": { const n = l.detail; set({detail: null}); setTimeout(() => { const b = document.querySelector(`[data-act="juz"][data-k="${n}"]`); if (b) b.focus(); }, 0); return; }
      case "pick": { const P5 = {last5: [26, 27, 28, 29, 30], last10: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], amma: [30], tabarak: [29], all: Array.from({length: 30}, (_, i) => i + 1), clear: []}; return set({sel: P5[k] || []}); }
      case "hadd": case "hrem": { const hs = hifzState(m, ui), s = selSet(l.sel || []); A.invUndo.push(hs.inv);
        const inv = name === "hadd" ? Q.union(hs.inv, s) : Q.subtract(hs.inv, s), diff = Math.abs(Q.count(inv) - Q.count(hs.inv));
        const msg = name === "hadd" ? L(`اتضاف ${N(diff)} آية لمحفوظك.`, `${N(diff)} ayahs added.`) : L(`اتشال ${N(diff)} آية من محفوظك.`, `${N(diff)} ayahs removed.`);
        ui.announce(msg); return set({inv, sel: [], selecting: false, msg}); }
      case "hundo": { const prev = A.invUndo.pop(); ui.announce(L("اتراجعت", "Undone")); return set({inv: A.invUndo.length || prev !== m.inv ? prev : null, msg: L("اتراجعت عن آخر تغيير.", "The last change was undone.")}); }
      case "hsf": return set({sf: k});
      case "hedit": { const n = +el.getAttribute("data-n"); return set({edit: +l.edit === n ? null : n, ea1: null, ea2: null}); }
      case "pedadd": case "pedrem": { const s = +el.getAttribute("data-n"), hs = hifzState(m, ui), a1 = +(l.ea1 || 1), a2 = +(l.ea2 || Q.AYAHS[s - 1]), r = Q.range(s, Math.min(a1, a2), s, Math.max(a1, a2)); A.invUndo.push(hs.inv);
        const inv = name === "pedadd" ? Q.union(hs.inv, r) : Q.subtract(hs.inv, r), msg = name === "pedadd" ? L(`اتضاف ${K.range(r)}.`, `${K.range(r)} added.`) : L(`اتشال ${K.range(r)}.`, `${K.range(r)} removed.`);
        ui.announce(msg); return set({inv, msg, edit: null}); }
      /* خطتي */
      case "planpause": ui.announce(L("نموذج: حالة الخطة اتغيّرت على الشاشة بس", "Prototype: the plan's state changes on screen only")); return ui.render();
      case "plandel": return set({del: el.getAttribute("data-id")});
      case "plandel0": return set({del: null});
      case "plandel2": ui.announce(L("نموذج: الخطة مش بتتحذف فعلًا", "Prototype: the plan is not really deleted")); return set({del: null});
      case "planrecov": ui.announce(L("خيارات الرجوع في وردي", "The ways back are on the daily page")); return ui.go("wird", {recov: 1});
      /* builder */
      case "tok": { const t = +el.getAttribute("data-step"); return set({tk: t, step: stepOfTok(t)}); }
      case "bstep": return set({step: +el.getAttribute("data-step"), tk: -1});
      case "bmode": { const md = +el.getAttribute("data-mode"); ui.announce(L("اتغيّر نوع الخطة", "Plan kind changed")); return set({draft: defaultDraft(m, md), mode: md, tk: 0}); }
      case "bkind": { const kd = el.getAttribute("data-kind"), cur = draftOf(m, ui);
        const mat = kd === "surah" ? {k: "surah", list: [cur.mat && cur.mat.s || 18]} : kd === "juz" ? {k: "juz", list: [30]} : kd === "range" ? {k: "range", s: 2, a1: 1, a2: 20} : kd === "inv" ? {k: "inv"} : kd === "all" ? {k: "all"} : kd === "queue" ? {k: "queue"} : {k: "units", u: kd, from: 1, to: kd === "page" ? 20 : 4};
        return draftSet(ui, m, {mat}); }
      case "baddsurah": { const x = draftOf(m, ui).mat, list = (x.list || []).slice(), nx = Math.min(114, (list[list.length - 1] || 1) + 1); if (!list.includes(nx)) list.push(nx); return draftSet(ui, m, {mat: {k: "surah", list}}); }
      case "bjuz": { const n = +el.getAttribute("data-n"), list = (draftOf(m, ui).mat.list || []).slice(), i = list.indexOf(n); i >= 0 ? list.splice(i, 1) : list.push(n); return draftSet(ui, m, {mat: {k: "juz", list}}); }
      case "bhow": return draftSet(ui, m, {how: el.getAttribute("data-how")});
      case "bsuggest": { const q = P.qasimManzil(m.inv); return q ? draftSet(ui, m, {unit: q.unit, amount: q.amount, how: "amount"}) : undefined; }
      case "bday": { const dd = +el.getAttribute("data-d"), days = draftOf(m, ui).days.slice(), i = days.indexOf(dd); if (i >= 0 && days.length > 1) days.splice(i, 1); else if (i < 0) days.push(dd); return draftSet(ui, m, {days: days.sort()}); }
      case "bstart": return draftSet(ui, m, {start: el.getAttribute("data-v")});
      case "brepeat": return draftSet(ui, m, {repeat: el.getAttribute("data-v") === "1"});
      case "border": return draftSet(ui, m, {order: el.getAttribute("data-v")});
      /* preview */
      case "allS": return set({allS: 1});
      case "pack": return set({ack: !l.ack});
      case "psave": if (el.getAttribute("aria-disabled") === "true"){ ui.announce(L("فيه حاجة محتاجة تتصلّح الأول", "Something needs fixing first")); return; } ui.announce(L("اتحفظت الخطة (نموذج)", "Plan saved (prototype)")); return ui.go("plans", {saved: 1});
      /* المصحف */
      case "tools": return set({tools: !l.tools});
      case "focus": { const on = !ui.chromeOn; ui.announce(on ? L("رجعت أدوات التطبيق", "App controls are back") : L("وضع التركيز: أدوات التطبيق مخفية. Esc يرجّعها.", "Focus mode: app controls hidden. Esc brings them back.")); return ui.chrome(on); }
      case "mmode": return set({mode: k});
      case "size": A.size = Math.max(0, Math.min(3, A.size + +el.getAttribute("data-d"))); return ui.render();
      case "listen": return ui.announce(L("النموذج مش بيشغّل صوت", "The prototype does not play audio"));
      case "dl": return ui.announce(L("نموذج: مفيش تحميل", "Prototype: nothing is downloaded"));
      case "pturn": return set({pdelta: (+l.pdelta || 0) + +el.getAttribute("data-d")});
      case "ppass": case "npass": { const e = sessionFor(m, ui); if (!e) return; const list = passagesOf(e), cur = l.pi !== undefined ? +l.pi : 0, ni = Math.max(0, Math.min(list.length - 1, cur + (name === "npass" ? 1 : -1))); ui.announce(L(`مقطع ${ni + 1} من ${list.length}`, `Passage ${ni + 1} of ${list.length}`)); return set({pi: ni, pdelta: 0}); }
      case "readpage": { const rd = m.reading, n = (l.readN !== undefined ? l.readN : rd.readToday) + 1; ui.announce(L(`اتحسبت. قريت ${n} صفحات النهارده؛ في النموذج العلامة مش بتتحفظ.`, `Counted. ${n} pages read today; in the prototype the bookmark is not saved.`)); return set({readN: n, pdelta: (+l.pdelta || 0) + 1}); }
      /* guided */
      case "gstep": return set({gs: k});
      case "grep": { const reps = (sessionFor(m, ui, "sabaq") || {}).p; const max = reps && reps.reps || P.METHOD.sabaq.reps, v = Math.min(max, (+l.rc || 0) + 1); if (v === max) ui.announce(L("خلّصت التكرار", "Repetitions done")); return set({rc: v}); }
      case "greset": return set({rc: 0});
      case "grev": return set({rev: !l.rev});
      case "glink": return set({lc: Math.min(10, (+l.lc || 0) + 1)});
      case "gskip": { const order = ["listen", "repeat", "recite", "link"], i = order.indexOf(l.gs || "listen"); if (i < 3) return set({gs: order[i + 1]}); return act$("gay", {getAttribute: () => "1"}, ev, ui); }
      case "gay": { const e = practiceSession(m, ui, "sabaq"), r = Q.normalize(e.ranges), gl = r.flatMap(([x, y]) => Array.from({length: y - x + 1}, (_, i) => x + i));
        const open = Q.normalize(Q.subtract(e.ranges, e.done)), g = l.g || (open[0] || r[0])[0], i = Math.max(0, Math.min(gl.length - 1, gl.indexOf(g) + +el.getAttribute("data-d")));
        return set({g: gl[i], gs: "listen", rc: 0, lc: 0, rev: false}); }
      case "gmark": { const e = practiceSession(m, ui, "sabaq"), r = Q.normalize(e.ranges), open = Q.normalize(Q.subtract(e.ranges, e.done)), g = l.g || (open[0] || r[0])[0], mk = (l.marks || []).slice(), i = mk.indexOf(g); i >= 0 ? mk.splice(i, 1) : mk.push(g); ui.announce(i >= 0 ? L("اتشالت العلامة", "Mark removed") : L("اتعلّمت؛ هتظهر في صفحة التسجيل", "Marked; it appears on the record sheet")); return set({marks: mk}); }
      /* recite */
      case "rby": return set({by: k, all: false});
      case "rnext": { const e = practiceSession(m, ui, "manzil"), gl = Q.normalize(e.ranges).flatMap(([x, y]) => Array.from({length: y - x + 1}, (_, i) => x + i)).slice(0, 60), rv = new Set(l.rv || []), nx = gl.find(g => !rv.has(g)); if (nx){ rv.add(nx); ui.announce(L(`الآية ${Q.sa(nx)[1]} ظاهرة`, `Ayah ${Q.sa(nx)[1]} shown`)); } return set({rv: [...rv]}); }
      case "rall": { const e = practiceSession(m, ui, "manzil"), gl = Q.normalize(e.ranges).flatMap(([x, y]) => Array.from({length: y - x + 1}, (_, i) => x + i)).slice(0, 60); return set({rv: gl, all: true}); }
      case "rhide": return set({rv: [], all: false});
      case "rmark": { const g = +el.getAttribute("data-g"), mk = (l.marks || []).slice(); if (!mk.includes(g)) mk.push(g); ui.announce(L("اتعلّمت «نسيان»", "Marked “forgetting”")); return set({marks: mk}); }
      /* notebook and journey */
      case "ntag": return set({tag: k});
      case "cv": return set({cv: k});
      case "jmore": return set({more: 1});
    }
  }

  /* reveal a hidden ayah by click or Enter in self-recitation; arrows move between ayahs and juz cells */
  function reveal(ui, g){ const rv = new Set(ui.local.rv || []); rv.add(g); ui.announce(L(`الآية ${Q.sa(g)[1]} ظاهرة`, `Ayah ${Q.sa(g)[1]} shown`)); ui.set({rv: [...rv]}); setTimeout(() => { const t = document.querySelector(`.qj-app [data-g="${g}"]`); if (t) t.focus(); }, 0); }
  function bind(){
    if (A.bound) return; A.bound = true;
    document.addEventListener("change", ev => { const el = ev.target.closest && ev.target.closest('.qj-app[data-concept="A"] [data-a-change]'); if (el) onChange(el, window.UI); });
    document.addEventListener("click", ev => { if (window.UI.state.c !== "A" || window.UI.state.s !== "recite") return; const a = ev.target.closest && ev.target.closest(".qj-aya.hid"); if (a) reveal(window.UI, +a.getAttribute("data-g")); });
  }

  CONCEPTS.register("A", {
    name: {ar: "رفيق القرآن: صفحة الكتاب", en: "Editorial Quran Companion"},
    render(screen, m, ui){ bind(); return (SCR[screen] || SCR.wird)(m, ui); },
    act: act$,
    after(root, m, ui){
      const cur = root.querySelector('.a-nav [aria-current="page"]'); if (cur && cur.scrollIntoView){ const nav = cur.closest("ul"); if (nav && nav.scrollWidth > nav.clientWidth) cur.scrollIntoView({block: "nearest", inline: "center"}); }
      /* the juz map: one tab stop, arrows move (roving tabindex) */
      const cells = [...root.querySelectorAll(".a-jz")]; if (cells.length){ const f = cells.find(c => c.dataset.n === String(ui.local.detail || (ui.local.sel || [])[0])) || cells[0]; f.tabIndex = 0; }
      /* the sheet: focus the heading, trap Tab */
      const sheet = root.querySelector(".a-sheet");
      if (sheet && !sheet.contains(document.activeElement)){ const h = sheet.querySelector("#a-cf-h"); if (h) h.focus({preventScroll: true}); }
      /* .qj-app is a size container, so it is the containing block of fixed elements: place the sheet in the viewport by hand and hold the page still */
      document.documentElement.style.overflow = sheet ? "hidden" : "";
      if (sheet){ const top = root.getBoundingClientRect().top, wide = root.clientWidth >= 768, h = sheet.offsetHeight;
        sheet.style.top = Math.max(0, -top + (wide ? Math.max(24, (innerHeight - h) / 2) : innerHeight - h)) + "px"; }
      clearInterval(A.timer);
      const tm = root.querySelector(".a-timer"); if (tm){ const t0 = Date.now(); A.timer = setInterval(() => { if (document.hidden) return; const s = Math.floor((Date.now() - t0) / 1000); tm.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }, 1000); }
      if (ui.state.s === "builder" && ui.local.tk !== undefined && ui.local.tk >= 0 && document.activeElement && document.activeElement.dataset.act === "tok"){ const h = root.querySelector("#a-step-h"); if (h) h.focus({preventScroll: true}); }
    },
    key(ev, ui){
      if (ui.state.c !== "A") return;
      const t = ev.target, s = ui.state.s;
      if (ev.key === "Escape" && ui.local.sheet){ ev.preventDefault(); act$("cfclose", t, ev, ui); return; }
      if (ev.key === "Escape" && s === "confirm"){ ui.go("wird"); return; }
      if (ev.key === "Tab"){ const sheet = document.querySelector(".a-sheet"); if (sheet){ const f = [...sheet.querySelectorAll('button, [href], input, select, textarea, [tabindex="0"]')].filter(x => !x.disabled); if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && (t === first || !sheet.contains(t))){ ev.preventDefault(); last.focus(); } else if (!ev.shiftKey && (t === last || !sheet.contains(t))){ ev.preventDefault(); first.focus(); } } return; }
      const rtl = document.documentElement.dir === "rtl";
      if (t.classList && t.classList.contains("a-jz")){
        const cells = [...document.querySelectorAll(".a-jz")], i = cells.indexOf(t); let j = i;
        if (ev.key === "ArrowDown") j = i + 1; else if (ev.key === "ArrowUp") j = i - 1; else if (ev.key === "ArrowLeft") j = i + (rtl ? 1 : -1); else if (ev.key === "ArrowRight") j = i + (rtl ? -1 : 1); else if (ev.key === "Home") j = 0; else if (ev.key === "End") j = cells.length - 1; else return;
        ev.preventDefault(); j = Math.max(0, Math.min(cells.length - 1, j)); cells.forEach(c => { c.tabIndex = -1; }); cells[j].tabIndex = 0; cells[j].focus(); return;
      }
      if (t.classList && t.classList.contains("qj-aya")){
        const list = [...document.querySelectorAll(".qj-app .qj-aya[tabindex]")], i = list.indexOf(t); let j = i;
        if (ev.key === "Enter" || ev.key === " "){ if (s === "recite" && t.classList.contains("hid")){ ev.preventDefault(); reveal(ui, +t.getAttribute("data-g")); } return; }
        if (ev.key === "ArrowDown" || ev.key === (rtl ? "ArrowLeft" : "ArrowRight")) j = i + 1; else if (ev.key === "ArrowUp" || ev.key === (rtl ? "ArrowRight" : "ArrowLeft")) j = i - 1; else if (ev.key === "Home") j = 0; else if (ev.key === "End") j = list.length - 1; else return;
        ev.preventDefault(); j = Math.max(0, Math.min(list.length - 1, j)); list.forEach(x => { x.tabIndex = -1; }); list[j].tabIndex = 0; list[j].focus(); return;
      }
      /* page turning in the Mushaf without waiting for anything: left is the next page in Arabic */
      if (s === "mushaf" && !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && (ev.key === "ArrowLeft" || ev.key === "ArrowRight") && !ui.local.sheet){
        ev.preventDefault(); const dlt = (ev.key === "ArrowLeft") === rtl ? 1 : -1; ui.set({pdelta: (+ui.local.pdelta || 0) + dlt});
      }
    }
  });
})();
