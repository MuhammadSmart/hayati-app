/* Today: one next prayer, three priorities, one timeline for the whole day, and optional cards you can switch off and reorder.
   Loaded after shell.js and record.js, before boot.js. Shares the global scope with app.js. */

/* ---------- cards you can show, hide and reorder (kept in settings, so they travel with backups) ---------- */
const TODAY_CARDS = [
  ["priorities", "أولويات اليوم", "Priorities", () => prioritiesCard(), true],
  ["timeline", "يومك بالترتيب", "Your day", () => timelineCard()],
  ["quran", "القرآن", "Quran", () => quranCard()], ["pause", "وقفة", "Pause", () => pauseCard()],
  ["plan", "الالتزام بالخطة", "Plan", () => scoreCard()], ["daily", "معلومة اليوم", "Daily fact", () => dailyCard()],
  ["garden", "الحديقة", "Garden", () => gardenCard()], ["deen", "الدين", "Deen", () => deenCard()], ["gym", "الجيم", "Gym", () => gymCard()],
  ["challenge", "التحدي", "Challenge", () => challengeCard()], ["work", "الشغل", "Work", () => workCard()], ["people", "الناس", "People", () => peopleCard()],
  ["money", "الفلوس", "Money", () => moneyCard()], ["courses", "الكورسات", "Courses", () => coursesCard()],
  ["upcoming", "الجاي والتسبيح", "Upcoming and tasbih", () => { const up = upcomingCard(); return up + tasbihCard(!up, false); }],
  ["reflect", "تأمل اليوم", "Reflection", () => reflectCard()], ["body", "الجسم", "Body", () => bodyCard()]];
const TODAY_PRESETS = {
  focused: ["priorities", "timeline", "quran", "pause"],
  balanced: ["priorities", "timeline", "quran", "pause", "plan", "deen", "gym", "work", "money", "upcoming", "reflect"],
  full: TODAY_CARDS.map(c => c[0])};
const todayLocked = id => (TODAY_CARDS.find(c => c[0] === id) || [])[4] === true;
/* No saved choice yet means the focused set. An older saved list of hidden cards still works: everything not in it is shown. */
function todayShown(){
  const h = state.settings.todayHidden, all = TODAY_CARDS.map(c => c[0]);
  return Array.isArray(h) ? all.filter(id => todayLocked(id) || !h.includes(id)) : TODAY_PRESETS.focused;
}
function todayOrder(){
  const all = TODAY_CARDS.map(c => c[0]), saved = Array.isArray(state.settings.todayOrder) ? state.settings.todayOrder.filter((id, i, a) => all.includes(id) && a.indexOf(id) === i) : [];
  return saved.concat(all.filter(id => !saved.includes(id)));
}
function setTodayShown(ids){ const keep = new Set(ids); saveSettings({todayHidden: TODAY_CARDS.map(c => c[0]).filter(id => !keep.has(id) && !todayLocked(id))}); render(); }
function moveTodayCard(id, d){
  const o = todayOrder(), i = o.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= o.length) return null;
  o.splice(i, 1); o.splice(j, 0, id); saveSettings({todayOrder: o}); return {pos: j + 1, of: o.length};
}

/* ---------- the day on screen ---------- */
const todayWide = () => window.matchMedia("(min-width:900px)").matches;

function heroCard(){
  const k = state.day, isToday = k === todayKey(), t = prayerTimes(k), d = state.days[k] || {}, p = d.prayers || {}, ad = d.adhkar || {};
  const np = isToday ? nextPrayer() : null, cfg = prayerCfg(), method = (PRAYER_METHODS[cfg.mk] || {});
  const tiles = PRAYERS.map(x => { const s = p[x.k], nx = np && np.day === k && np.p.k === x.k;
    return `<button class="ptile ${s || ""} ${nx ? "next" : ""}" data-act="prayer-open" data-p="${x.k}" aria-expanded="${state.openPrayer === x.k}">
      <span class="ar">${x.ar}</span>${LANG === "en" ? `<span class="en">${x.en}</span>` : ""}<span class="tm">${fmtTime(t[x.k])}</span><span class="st">${s ? psL(s) : L("لم تُسجَّل", "Not logged")}</span></button>`; }).join("");
  const openP = PRAYERS.find(x => x.k === state.openPrayer);
  const opts = openP ? `<div class="popts" role="group" aria-label="${L("تسجيل صلاة", "Log")} ${esc(pName(openP))}">
      ${Object.keys(PSTATUS).map(s => `<button class="btn sm ${p[openP.k] === s ? "primary" : ""}" data-act="prayer-set" data-p="${openP.k}" data-s="${s}">${psL(s)}</button>`).join("")}
      <button class="btn sm ghost" data-act="prayer-set" data-p="${openP.k}" data-s="">${L("مسح", "Clear")}</button></div>` : "";
  const head = np
    ? `<div class="hero-next"><span class="hero-k">${L("الصلاة القادمة", "Next prayer")}</span><span class="hero-name ${LANG === "ar" ? "arf" : ""}" id="np-name">${pName(np.p)}</span>
        <span class="hero-in" id="np-in">${L("بعد", "in")} ${untilText(np.at - new Date())} · ${fmtTime(np.at)}</span></div>`
    : `<div class="hero-next"><span class="hero-k">${L("صلوات يوم", "Prayers on")}</span><span class="hero-name">${esc(fmtDay(k, {weekday: "long", day: "numeric", month: "long"}))}</span></div>`;
  const adhk = [ad.morning ? L("الصباح", "Morning") : "", ad.evening ? L("المساء", "Evening") : "", ad.sleep ? L("النوم", "Before sleep") : ""].filter(Boolean);
  const sunN = Object.keys(d.sunnah || {}).length;
  return `<section class="card hero" id="hero" aria-label="${L("الصلاة", "Salah")}">${head}<div class="prayers">${tiles}</div>${opts}
    <p class="hero-meta small muted">${L("الشروق", "Sunrise")} ${fmtTime(t.sunrise)} · ${esc(L(method.ar || cityName(), method.en || cityName()))} · ${esc(cityName())}</p>
    <details id="adh-details" class="hero-more" ${state.adhOpen ? "open" : ""}><summary>${L("الأذكار", "Adhkar")}${adhk.length ? ` <span class="muted small">· ${adhk.join(" · ")} ✓</span>` : ""}</summary>
    <div class="row" style="margin-top:8px">
      <button class="btn sm ${ad.morning ? "primary" : ""}" data-act="adhkar" data-k="morning">${L("الصباح", "Morning")}</button>
      <button class="btn sm ${ad.evening ? "primary" : ""}" data-act="adhkar" data-k="evening">${L("المساء", "Evening")}</button>
      <button class="btn sm ${ad.sleep ? "primary" : ""}" data-act="adhkar" data-k="sleep">${L("النوم", "Before sleep")}</button>
      <button class="btn sm" data-act="listen-adhkar" data-n="أذكار الصباح والمساء">${L("▶ استمع", "▶ Listen")}</button>
      <button class="btn sm ghost" data-act="open-adhkar" data-n="أذكار الصباح والمساء">${L("اقرأ الأذكار ↗", "Read the adhkar ↗")}</button></div></details>
    <details id="sun-details" class="hero-more" ${state.sunOpen ? "open" : ""}><summary>${L("السنن", "Sunnah prayers")}${sunN ? ` <span class="muted small">· ${sunN}/${SUNNAH.length} ✓</span>` : ""}</summary><div class="toggles" style="margin-top:8px">
      ${SUNNAH.map(x => `<button class="btn sm ${(d.sunnah || {})[x.k] ? "on" : ""}" data-act="sunnah" data-k="${x.k}" aria-pressed="${!!(d.sunnah || {})[x.k]}">${L(x.ar, x.en)}</button>`).join("")}</div></details></section>`;
}

/* ---------- three priorities ---------- */
function priorityItems(k){
  const day = state.days[k] || {}, all = tasksArr(), out = [];
  (day.top3 || []).forEach((x, i) => { if (x && x.t) out.push({kind: "top", i, t: x.t, done: !!x.done}); });
  const seen = new Set(out.map(o => o.t.trim().toLowerCase()));
  if (k === todayKey() && !day.off){
    sortTasks(all.filter(t => t.status !== "done" && (t.status === "doing" || t.prio === "high" || (t.due && t.due <= k)))).forEach(t => { if (!seen.has(String(t.title).trim().toLowerCase())) out.push({kind: "task", id: t.id, t: t.title, done: false, task: t}); });
  }
  all.filter(t => t.status === "done" && t.doneAt === k).forEach(t => out.push({kind: "task", id: t.id, t: t.title, done: true, task: t}));
  return out;
}
function prioritiesCard(){
  const k = state.day, isToday = k === todayKey(), day = state.days[k] || {}, items = priorityItems(k);
  const open = items.filter(x => !x.done), done = items.filter(x => x.done);
  /* A past day has nothing left to do: it shows what was finished that day instead of a bare count. */
  const shown = open.length ? open.slice(0, 3) : (isToday ? [] : done.slice(0, 8)), more = open.length ? open.length - shown.length : 0;
  const row = x => {
    const chips = x.task ? [x.task.status === "doing" ? `<span class="chip accent">${L("جارٍ", "In progress")}</span>` : "", x.task.due && x.task.due < todayKey() && !x.done ? `<span class="chip bad">${L("متأخرة", "Overdue")}</span>` : ""].join("") : "";
    const act = x.kind === "top" ? `data-act="top3-done" data-i="${x.i}"` : `data-act="task-toggle" data-id="${x.id}"`;
    return `<li class="pr-row ${x.done ? "done" : ""}"><button class="check ${x.done ? "on" : ""}" ${act} aria-pressed="${x.done}" aria-label="${x.done ? L("إلغاء الإنجاز", "Mark not done") : L("تم", "Done")}: ${esc(x.t)}"></button><span class="pr-t">${esc(x.t)}</span>${chips}</li>`; };
  const body = shown.length ? `<ol class="pr-list">${shown.map(row).join("")}</ol>`
    : `<p class="pr-empty">${done.length ? L("خلّصت أهم حاجاتك. ارتاح، أو أضف حاجة.", "Your priorities are done. Rest, or add one more.") : isToday ? L("إيه أهم حاجة هتعملها النهارده؟", "What is the one thing that matters today?") : L("مفيش مهام اتسجّلت في اليوم ده.", "No tasks were recorded on this day.")}</p>`;
  const add = isToday && !day.off ? `<form class="pr-add" data-form="task-today"><input type="hidden" name="prio" value="high"><input type="hidden" name="why" value="">
      <input type="text" id="today-task" name="title" maxlength="200" placeholder="${L("أضف أولوية", "Add a priority")}" aria-label="${L("مهمة جديدة لليوم", "New task for today")}" required><button class="btn primary sm">${L("إضافة", "Add")}</button></form>` : "";
  const foot = `<div class="pr-foot small muted">${done.length ? `<span>${L(`خلّصت ${done.length}`, `${done.length} done`)}</span>` : ""}${more > 0 ? `<a href="#work">${L(`${more} كمان في الشغل`, `${more} more in Work`)}</a>` : ""}
    ${isToday ? `<button class="btn sm ghost" data-act="day-off" aria-pressed="${!!day.off}">${day.off ? L("🌴 يوم إجازة · رجّع الشغل", "🌴 Day off · back to work") : L("مفيش شغل النهاردة", "No work today")}</button>` : ""}</div>`;
  return `<section class="card prio" id="priorities"><h2>${L("أهم 3 حاجات", "Top three")}</h2>${body}${add}${foot}</section>`;
}

/* ---------- one timeline: prayers, tasks, workouts and things due ---------- */
function dayTimeline(k){
  const skip = new Set(priorityItems(k).filter(x => !x.done).slice(0, 3).filter(x => x.kind === "task").map(x => x.id));
  const live = k === todayKey(), t = prayerTimes(k), d = state.days[k] || {}, p = d.prayers || {}, now = new Date(), all = [], timed = [];
  if (live && !d.off){
    tasksArr().filter(x => x.status !== "done" && x.due && x.due <= k && !skip.has(x.id)).forEach(x => all.push({kind: "task", id: x.id, title: x.title, over: x.due < k, ord: 1}));
  }
  tasksArr().filter(x => x.status === "done" && x.doneAt === k).forEach(x => all.push({kind: "task", id: x.id, title: x.title, done: true, ord: 1}));
  if (live) upcomingItems().filter(x => x.k && x.k <= k && x.type !== "contact" && x.type !== "debt").forEach(x => all.push({kind: "due", item: x, title: x.title, over: x.k < k, ord: 0}));
  const w = d.workout; if (w && (w.ex || []).length) all.push({kind: "workout", title: wkLabel(w.name), meta: w.min ? L(`${w.min} دقيقة`, `${w.min} min`) : "", done: true, ord: 2}); else if (d.rest) all.push({kind: "rest", title: L("يوم راحة", "Rest day"), done: true, ord: 2});
  const qn = quranOf(k).read, goal = S().quranGoal; if (qn || live) all.push({kind: "quran", title: L("القرآن", "Quran"), meta: L(`${qn} من ${goal} صفحة`, `${qn} of ${goal} pages`), done: qn >= goal, ord: 3});
  all.sort((a, b) => a.ord - b.ord);
  let nxt = -1;
  const times = [["fajr", L("الفجر", "Fajr")], ["sunrise", L("الشروق", "Sunrise")], ["dhuhr", L("الظهر", "Dhuhr")], ["asr", L("العصر", "Asr")], ["maghrib", L("المغرب", "Maghrib")], ["isha", L("العشاء", "Isha")]];
  if (live) nxt = times.findIndex(x => t[x[0]] > now);
  times.forEach((x, i) => timed.push({kind: x[0] === "sunrise" ? "sun" : "prayer", key: x[0], title: x[1], at: t[x[0]], st: p[x[0]], next: i === nxt, past: live && t[x[0]] <= now}));
  return {all, timed};
}
function timelineCard(){
  const k = state.day, {all, timed} = dayTimeline(k), kindLabel = {task: L("مهمة", "Task"), due: L("موعد", "Due"), workout: L("تمرين", "Workout"), rest: L("راحة", "Rest"), quran: L("قرآن", "Quran")};
  const allRows = all.map(x => {
    let act = "";
    if (x.kind === "task") act = `<button class="check ${x.done ? "on" : ""}" data-act="task-toggle" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? L("إلغاء الإنجاز", "Mark not done") : L("تم", "Done")}: ${esc(x.title)}"></button>`;
    else if (x.kind === "due" && x.item.type === "bill") act = `<button class="btn sm" data-act="bill-paid" data-id="${x.item.id}" data-occ="${x.item.occ}">${L("دفعت ✓", "Paid ✓")}</button>`;
    else act = `<span class="tl-mark ${x.done ? "on" : ""}" aria-hidden="true">${x.done ? "✓" : ""}</span>`;
    return `<li class="tl-it k-${x.kind} ${x.done ? "done" : ""}"><span class="tl-k">${kindLabel[x.kind]}</span><span class="tl-t">${esc(x.title)}${x.meta ? ` <span class="muted small">· ${esc(x.meta)}</span>` : ""}${x.over ? ` <span class="chip bad">${L("متأخرة", "Overdue")}</span>` : ""}</span>${act}</li>`; }).join("");
  const timedRows = timed.map(x => `<li class="tl-it k-${x.kind} ${x.next ? "next" : ""} ${x.past ? "past" : ""}"><span class="tl-tm num">${esc(fmtTime(x.at))}</span><span class="tl-t">${x.title}${x.next ? ` <span class="chip">${L("الجاي", "Next")}</span>` : ""}</span>${x.kind === "prayer" ? (x.st && x.st !== "missed" ? `<span class="tl-mark on" aria-label="${psL(x.st)}">✓</span>` : x.st ? `<span class="chip">${psL(x.st)}</span>` : `<span class="tl-mark" aria-hidden="true"></span>`) : ""}</li>`).join("");
  return `<section class="card tl2" id="timeline"><h2>${L("يومك بالترتيب", "Your day")}</h2>
    ${allRows ? `<div class="tl-group-h small muted">${L("خلال اليوم", "During the day")}</div><ul class="tl-list" aria-label="${L("خلال اليوم", "During the day")}">${allRows}</ul>` : ""}
    <div class="tl-group-h small muted">${L("مواقيت الصلاة", "Prayer times")}</div><ol class="tl-list" aria-label="${L("مواقيت اليوم بالترتيب", "Today's times in order")}">${timedRows}</ol></section>`;
}

/* ---------- first run ---------- */
function setupCard(){
  if (state.settings.setupDone || Object.keys(state.days).length || state.mode === "private") return "";
  const c = prayerCfg(), g = S().quranGoal;
  return `<section class="card c12 setup" id="setup"><h2>${L("ابدأ في ٣٠ ثانية", "Set up in 30 seconds")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("اختياري. كل حاجة هنا تقدر تغيّرها بعدين، وبياناتك بتفضل على جهازك.", "Optional. You can change all of this later. Your data stays on your device.")}</p>
    <div class="row" style="gap:10px;flex-wrap:wrap">
      <label class="stack" style="gap:2px;flex:1 1 160px"><span class="lbl">${L("المدينة (لمواقيت الصلاة)", "City (for prayer times)")}</span><select id="p-city" data-change="p-city">${PRAYER_CITIES.map(x => `<option value="${esc(x[0])}" ${x[0] === c.city[0] ? "selected" : ""}>${esc(L(x[1], x[2]))}</option>`).join("")}</select></label>
      <label class="stack" style="gap:2px;flex:1 1 160px"><span class="lbl">${L("هدف القرآن (صفحات في اليوم)", "Quran goal (pages a day)")}</span><select id="su-goal" data-change="su-goal">${[1, 2, 4, 5, 10, 20].map(n => `<option value="${n}" ${n === g ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="stack" style="justify-content:flex-end"><button class="btn" type="button" data-act="setup-done">${L("تمام", "Done")}</button></div></div>
    <p class="small muted" style="margin:10px 0 0">${L("نصيحة: من «المزيد» تقدر تحفظ نسخة احتياطية من بياناتك في أي وقت.", "Tip: under More you can save a backup of your data at any time.")}</p></section>`;
}

/* ---------- customize: switch cards on and off, and move them up or down (works with the keyboard) ---------- */
function todayCustomizer(){
  const on = new Set(todayShown()), open = !!state.custToday, order = todayOrder();
  const list = open ? order.map((id, i) => { const c = TODAY_CARDS.find(x => x[0] === id), nm = L(c[1], c[2]), lock = todayLocked(id);
    return `<li class="cust-row"><label class="row" style="gap:8px"><input type="checkbox" data-act="cust-card" data-id="${id}" ${on.has(id) ? "checked" : ""} ${lock ? "disabled" : ""}> <span>${nm}</span></label>
      <span class="cust-mv"><button class="iconbtn sm" type="button" data-act="cust-move" data-id="${id}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="${L(`حرّك ${nm} لفوق`, `Move ${nm} up`)}">↑</button>
      <button class="iconbtn sm" type="button" data-act="cust-move" data-id="${id}" data-d="1" ${i === order.length - 1 ? "disabled" : ""} aria-label="${L(`حرّك ${nm} لتحت`, `Move ${nm} down`)}">↓</button></span></li>`; }).join("") : "";
  return `<section class="card cust" id="customize"><h2>${L("تخصيص اليوم", "Customize Today")} <span class="right"><button class="btn sm" type="button" data-act="cust-toggle" aria-expanded="${open}" aria-controls="cust-panel">${open ? L("إغلاق", "Close") : L("تعديل", "Edit")}</button></span></h2>
    <div id="cust-panel" ${open ? "" : "hidden"}><p class="small muted" style="margin:0 0 10px">${L("الصلاة دايمًا فوق. اختار الكروت اللي تظهر ورتّبها بالأسهم. بتتحفظ مع النسخة الاحتياطية.", "The next prayer always stays on top. Choose which cards show and move them with the arrows. This is saved in your backup.")}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${[["focused", "مركّز", "Focused"], ["balanced", "متوازن", "Balanced"], ["full", "الكل", "Everything"]].map(x => `<button class="btn sm" type="button" data-act="cust-preset" data-p="${x[0]}">${L(x[1], x[2])}</button>`).join("")}</div>
      <ol class="cust-list">${list}</ol></div></section>`;
}

/* ---------- Quran: today's reading first, revision and memorising folded under it ---------- */
function quranCard(){
  const k = state.day, q = quranOf(k), s = S(), cur = s.hifzCurrent, p = pct(q.read, s.quranGoal);
  const curLine = cur ? `<div class="small muted">${L("أحفظ الآن سورة","Memorizing")} <b style="color:var(--ink);font-family:var(--ar);font-size:16px">${SURAH_AR[cur-1]}</b>${LANG==="en"?` (${SURAH_TR[cur-1]})`:""} · ${clamp(s.hifz[cur]||0,0,AYAHS[cur-1])}/${AYAHS[cur-1]} ${L("آية","ayahs")}</div>` : `<div class="small muted">${L("اختر سورة للحفظ من صفحة القرآن.","Pick a surah to memorize in the Quran tab.")}</div>`;
  const extra = q.rev || q.newA;
  return `<section class="card qr" id="quran-card"><h2>${L("القرآن","Quran")} <span class="right muted">${L("صفحة","Page")} ${s.readingPage} · ${L("الجزء","Juz")} ${juzOf(s.readingPage)}</span></h2>
    <div class="qr-main"><div class="qr-n"><b class="num">${q.read}</b><span class="muted">${L(`من ${s.quranGoal} صفحة`, `of ${s.quranGoal} pages`)}</span></div><span class="spacer"></span>${stepper("q-read", q.read)}</div>
    <div class="bar gold" style="margin:10px 0 12px"><i style="width:${Math.min(100, p)}%"></i></div>
    <div class="row"><button class="btn sm" data-act="open-mushaf">${L(`افتح المصحف عند صفحة ${s.readingPage}`, `Open the mushaf at page ${s.readingPage}`)}</button></div>
    <details class="qr-more" ${extra ? "open" : ""}><summary>${L("المراجعة والحفظ", "Revision and memorising")}${extra ? ` <span class="muted small">· ${q.rev} / ${q.newA}</span>` : ""}</summary><div class="stack" style="margin-top:10px">
      <div class="row"><div class="metric"><span class="l">${L("صفحات المراجعة","Revision pages")}</span></div><span class="spacer"></span>${stepper("q-rev",q.rev)}</div>
      <div class="row"><div class="metric"><span class="l">${L("آيات حفظتها اليوم","New ayahs memorized")}</span></div><span class="spacer"></span>${stepper("q-new",q.newA)}</div>
      ${curLine}${revisionTodayLine()}${khatmaLine()}</div></details></section>`;
}

/* ---------- the page ---------- */
function todayFlow(night){
  const on = new Set(todayShown()), items = [];
  todayOrder().forEach(id => { if (!on.has(id) || (night && id === "reflect")) return; const html = TODAY_CARDS.find(c => c[0] === id)[3](); if (html) items.push({id, html}); });
  return items;
}
function viewToday(){
  const f = weekFocus(), live = state.day === todayKey(), night = live && isNight(), morning = live && !night && isMorning();
  const rec = `<button class="btn primary rec-btn" type="button" data-act="rec-open">+ ${L("تسجيل", "Record")}</button>`;
  const top = night ? nightCard() + reflectCard() : morning ? morningCard() : "";
  /* setup sits under the prayer card, so the one strong object is still the next prayer */
  const hero = heroCard() + setupCard(), items = todayFlow(night);
  let body;
  if (todayWide()){
    const lanes = [{w: hero.length, h: [hero]}, {w: 0, h: []}];
    items.forEach(x => { const l = lanes[0].w <= lanes[1].w ? lanes[0] : lanes[1]; l.h.push(x.html); l.w += x.html.length; });
    body = `<div class="lanes"><div class="lane">${lanes[0].h.join("")}</div><div class="lane">${lanes[1].h.join("")}</div></div>`;
  } else body = `<div class="flow">${hero}${items.map(x => x.html).join("")}</div>`;
  return dayBar(null, rec) + (f ? `<div class="focus">${L("هدف هذا الأسبوع", "This week's focus")}: <b>${esc(f)}</b></div>` : "") + (top ? `<div class="flow top-cards">${top}</div>` : "") + body + `<div class="flow" style="margin-top:14px">${todayCustomizer()}</div>`;
}

Object.assign(ACT, {
  "cust-toggle": () => { state.custToday = !state.custToday; render(); },
  "cust-preset": el => setTodayShown(TODAY_PRESETS[el.dataset.p] || TODAY_PRESETS.full),
  "cust-card": el => { const on = new Set(todayShown()); if (el.checked) on.add(el.dataset.id); else on.delete(el.dataset.id); setTodayShown([...on]); },
  "cust-move": el => {
    const id = el.dataset.id, d = +el.dataset.d, r = moveTodayCard(id, d); if (!r) return;
    const c = TODAY_CARDS.find(x => x[0] === id); render();
    const live = document.getElementById("live"); if (live) live.textContent = L(`${c[1]} في المركز ${r.pos} من ${r.of}`, `${c[2]} is now number ${r.pos} of ${r.of}`);
  }
});
window.matchMedia("(min-width:900px)").addEventListener("change", () => { if (state.view === "today") render(); });
