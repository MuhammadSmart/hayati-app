/* Quick record: real forms in a sheet. Each form saves for the day on screen and closes, so you never leave the page you were on.
   Works the same when the related Today card is hidden: the entry is stored, and the sheet says where it went. Loaded after shell.js. */
const REC_TYPES = [
  ["prayer", "صلاة", "Prayer", "prayer"], ["quran", "قرآن", "Quran", "quran"], ["task", "مهمة", "Task", "priorities"],
  ["expense", "مصروف", "Expense", "money"], ["workout", "تمرين", "Workout", "gym"], ["reflect", "تأمل", "Reflection", "reflect"]];
let recState = null;

function recDayNote(){
  const k = state.day; if (k === todayKey()) return "";
  return `<p class="rec-note small muted">${L(`التسجيل ليوم ${fmtDay(k, {day: "numeric", month: "long"})}`, `Recording for ${fmtDay(k, {day: "numeric", month: "long"})}`)}</p>`;
}
function recDefaultPrayer(){
  const k = state.day, t = prayerTimes(k), p = (state.days[k] || {}).prayers || {}, now = new Date();
  const passed = PRAYERS.filter(x => k !== todayKey() || t[x.k] <= now);
  const open = passed.filter(x => !p[x.k]);
  return (open.length ? open[open.length - 1] : (passed.length ? passed[passed.length - 1] : PRAYERS[0])).k;
}
function recForm(type){
  const k = state.day, s = S(), day = state.days[k] || {};
  const radio = (name, opts, cur) => `<div class="rec-seg" role="radiogroup">${opts.map(([v, a, e], i) => `<label class="rec-opt"><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(cur) ? "checked" : ""}><span>${L(a, e)}</span></label>`).join("")}</div>`;
  const msg = `<p class="rec-err small" role="alert" id="rec-err" hidden></p>`;
  if (type === "prayer"){
    const cur = recDefaultPrayer();
    return `<label class="stack" style="gap:4px"><span class="lbl">${L("أي صلاة","Which prayer")}</span><select name="p" id="rec-first">${PRAYERS.map(x => `<option value="${x.k}" ${x.k === cur ? "selected" : ""}>${pName(x)} · ${fmtTime(prayerTimes(k)[x.k])}</option>`).join("")}</select></label>
      <div class="stack" style="gap:4px"><span class="lbl">${L("كيف صليتها","How did it go")}</span>${radio("s", Object.keys(PSTATUS).map(x => [x, PSTATUS[x].ar, PSTATUS[x].en]), "ontime")}</div>${msg}`;
  }
  if (type === "quran"){
    const q = quranOf(k);
    return `<div class="stack" style="gap:4px"><span class="lbl">${L("صفحات قرأتها الآن","Pages you just read")}</span>${radio("n", [[1, "1", "1"], [2, "2", "2"], [4, "4", "4"], [5, "5", "5"], [10, "10", "10"]], 1)}</div>
      <p class="small muted" style="margin:0">${L(`النهارده ${q.read} من ${s.quranGoal} · هتتحسب من صفحة ${s.readingPage}`, `Today ${q.read} of ${s.quranGoal} · counting from page ${s.readingPage}`)}</p>${msg}`;
  }
  if (type === "task"){
    return `<label class="stack" style="gap:4px"><span class="lbl">${L("المهمة","Task")}</span><input type="text" name="title" id="rec-first" maxlength="200" required placeholder="${L("اتصل بالبنك","Call the bank")}"></label>
      <div class="stack" style="gap:4px"><span class="lbl">${L("الأولوية","Priority")}</span>${radio("prio", [["high", "مهمة", "Important"], ["normal", "عادية", "Normal"]], "high")}</div>
      ${k !== todayKey() ? `<p class="small muted" style="margin:0">${L("المهام الجديدة بتتضاف لليوم الحالي.","New tasks are added to today.")}</p>` : ""}${msg}`;
  }
  if (type === "expense"){
    return `<div class="row" style="gap:10px;flex-wrap:wrap"><label class="stack" style="gap:4px;flex:1 1 120px"><span class="lbl">${L("المبلغ (جنيه)","Amount (EGP)")}</span><input type="number" name="amt" id="rec-first" inputmode="decimal" min="0.01" step="0.01" required placeholder="150"></label>
      <label class="stack" style="gap:4px;flex:2 1 160px"><span class="lbl">${L("الفئة","Category")}</span><select name="cat">${EXP_CATS.map(c => `<option value="${c}">${catLabel(c)}</option>`).join("")}</select></label></div>${msg}`;
  }
  if (type === "workout"){
    const w = day.workout || {};
    return `<div class="stack" style="gap:4px"><span class="lbl">${L("نوع التمرين","Type")}</span>${radio("name", Object.keys(WORKOUTS).map(n => [n, WORKOUTS[n], n]), w.name || "Push")}</div>
      <label class="stack" style="gap:4px;max-width:180px"><span class="lbl">${L("المدة بالدقايق (اختياري)","Minutes (optional)")}</span><input type="number" name="min" inputmode="numeric" min="1" max="600" value="${w.min || ""}" placeholder="45"></label>
      ${(w.ex || []).length ? `<p class="small muted" style="margin:0">${L("فيه تمرين مسجّل في اليوم ده. ده هيحدّث النوع والمدة بس.","A workout is already logged for this day. This only updates its type and minutes.")}</p>` : ""}${msg}`;
  }
  if (type === "reflect"){
    const r = day.reflect || {};
    return `<div class="stack" style="gap:4px"><span class="lbl">${L("المزاج","Mood")}</span>${radio("mood", MOODS_EN.map((m, i) => [i + 1, moodL(i), moodL(i)]), r.mood || "")}</div>
      <label class="stack" style="gap:4px"><span class="lbl">${L("ما أحسنت فيه اليوم (اختياري)","What went well (optional)")}</span><textarea name="good" id="rec-first" rows="2" maxlength="2000">${esc(r.good || "")}</textarea></label>${msg}`;
  }
  return "";
}
function recPaint(){
  const bg = document.getElementById("sheet-bg"), type = recState && recState.type;
  const head = type ? REC_TYPES.find(x => x[0] === type) : null;
  const body = !type
    ? `<div class="opts rec-types">${REC_TYPES.map(([id, a, e]) => `<button type="button" data-act="rec-type" data-t="${id}">${L(a, e)}</button>`).join("")}</div>`
    : `<form class="rec-form" data-form="rec-save" data-type="${type}" novalidate>${recForm(type)}
        <div class="row" style="gap:8px;justify-content:space-between"><button type="button" class="btn ghost" data-act="rec-back">${L("رجوع","Back")}</button><button class="btn primary" type="submit">${L("حفظ","Save")}</button></div></form>`;
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t"><h2 id="sheet-t">${head ? L(head[1], head[2]) : L("تسجيل سريع","Quick record")}</h2>${recDayNote()}${body}<button type="button" class="close" data-act="sheet-close">${L("إغلاق","Close")}</button></div>`;
  bg.classList.add("open");
  const f = bg.querySelector("#rec-first") || bg.querySelector("input:checked, select, .opts button, button"); if (f) f.focus();
}
function openRecord(type){
  const bg = document.getElementById("sheet-bg"); if (!bg.classList.contains("open")) sheetReturn = document.activeElement;
  recState = {type: type || null}; recPaint();
}
function recHint(type){
  const id = (REC_TYPES.find(x => x[0] === type) || [])[3], names = {quran: L("القرآن","Quran"), money: L("الفلوس","Money"), gym: L("الجيم","Gym"), reflect: L("التأمل","Reflection")};
  if (!id || !names[id] || state.view !== "today" || todayShown().includes(id)) return "";
  return L(` · كارت ${names[id]} مخفي من اليوم، لكن اتحفظ`, ` · the ${names[id]} card is hidden on Today, but it is saved`);
}
function recFail(f, msg){ const e = f.querySelector("#rec-err"); if (e){ e.textContent = msg; e.hidden = false; } const first = f.querySelector("#rec-first"); if (first) first.focus(); }
function recDone(type, text){ closeSheet(); recState = null; toast(text + recHint(type)); }

Object.assign(ACT, {
  "rec-open": () => openRecord(),
  "rec-type": el => { recState = {type: el.dataset.t}; recPaint(); },
  "rec-back": () => { recState = {type: null}; recPaint(); }
});
FORMS["rec-save"] = async f => {
  const type = f.dataset.type, k = state.day, v = n => (f.elements[n] || {}).value;
  if (type === "prayer"){
    const p = v("p"), s = v("s"), day = getDay(k); if (!PRAYERS.some(x => x.k === p) || !PSTATUS[s]) return recFail(f, L("اختار الصلاة والحالة.","Choose a prayer and how it went."));
    day.prayers = day.prayers || {}; day.prayers[p] = s; state.openPrayer = null; saveDay(k, day);
    return recDone(type, `${pName(PRAYERS.find(x => x.k === p))} · ${psL(s)}`);
  }
  if (type === "quran"){
    const n = parseInt(v("n"), 10); if (!(n >= 1 && n <= 604)) return recFail(f, L("اختار عدد الصفحات.","Choose how many pages."));
    setQuran("read", n); return recDone(type, L(`اتسجّل ${n} صفحة`, `${n} page${n > 1 ? "s" : ""} recorded`));
  }
  if (type === "task"){
    const title = (v("title") || "").trim(); if (!title) return recFail(f, L("اكتب المهمة.","Write the task."));
    put("tasks/" + uid(), {title: title.slice(0, 200), status: "todo", prio: v("prio") === "normal" ? "normal" : "high", due: todayKey(), created: Date.now()});
    return recDone(type, L("اتضافت المهمة لليوم","Task added to today"));
  }
  if (type === "expense"){
    const amt = parseFloat(v("amt")); if (!(amt > 0)) return recFail(f, L("اكتب مبلغًا أكبر من صفر.","Enter an amount above zero."));
    const date = k <= todayKey() ? k : todayKey(), m = monthKey(date), before = clone(state.money[m]) || null;
    addTx({id: uid(), t: "exp", amt: Math.round(amt * 100) / 100, cat: EXP_CATS.includes(v("cat")) ? v("cat") : "Other", date, created: Date.now()});
    if (!(await saveNow())){ applyLocal("money/" + m, before); render(); return recFail(f, L("ما اتحفظش. جرّب تاني.","Not saved. Try again.")); }
    return recDone(type, L(`اتسجّل مصروف ${fmtMoney(Math.round(amt * 100) / 100)}`, `${fmtMoney(Math.round(amt * 100) / 100)} expense saved`));
  }
  if (type === "workout"){
    const name = Object.keys(WORKOUTS).includes(v("name")) ? v("name") : "Push", min = parseInt(v("min"), 10), day = getDay(k);
    const w = day.workout || {name, ex: []}; w.name = name; if (min > 0) w.min = Math.min(600, min); else delete w.min;
    if (!(w.ex || []).length) w.ex = [{n: name, s: []}];
    day.workout = w; delete day.rest; saveDay(k, day); return recDone(type, L(`اتسجّل تمرين ${wkLabel(name)}`, `${wkLabel(name)} workout saved`));
  }
  if (type === "reflect"){
    const mood = parseInt(v("mood"), 10), good = (v("good") || "").trim().slice(0, 2000), day = getDay(k); day.reflect = day.reflect || {};
    if (!(mood >= 1 && mood <= 5) && !good) return recFail(f, L("اختار المزاج أو اكتب سطر.","Pick a mood or write a line."));
    if (mood >= 1 && mood <= 5) day.reflect.mood = mood; if (good) day.reflect.good = good; else delete day.reflect.good;
    saveDay(k, day); return recDone(type, L("اتحفظ التأمل","Reflection saved"));
  }
};
