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
/* A form writes to the day it was opened for. The reflection form can be opened for a named day (the evening card asks
   about the day that is ending, which after midnight is not state.day), and that day has to survive the fallback form too.
   Only a well-formed day that is not in the future is honoured; anything else leaves the form on the page's own day. */
function recDay(type){
  const d = recState && recState.type === type ? recState.day : "";
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayKey() ? d : "";
}
function recForm(type){
  const k = recDay(type) || state.day, s = S(), day = state.days[k] || {};
  const radio = (name, opts, cur) => `<div class="rec-seg" role="radiogroup">${opts.map(([v, a, e], i) => `<label class="rec-opt"><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(cur) ? "checked" : ""}><span>${L(a, e)}</span></label>`).join("")}</div>`;
  const msg = `<p class="rec-err small" role="alert" id="rec-err" hidden></p>`;
  if (type === "prayer"){
    const cur = recDefaultPrayer();
    return `<label class="stack" style="gap:4px"><span class="lbl">${L("أي صلاة","Which prayer")}</span><select name="p" id="rec-first">${PRAYERS.map(x => `<option value="${x.k}" ${x.k === cur ? "selected" : ""}>${pName(x)} · ${fmtTime(prayerTimes(k)[x.k])}</option>`).join("")}</select></label>
      <div class="stack" style="gap:4px"><span class="lbl">${L("كيف صليتها","How did it go")}</span>${radio("s", Object.keys(PSTATUS).map(x => [x, PSTATUS[x].ar, PSTATUS[x].en]), "ontime")}</div>${msg}`;
  }
  if (type === "quran"){
    const q = quranOf(k), qg = quranGoalOn(k);
    return `<div class="stack" style="gap:4px"><span class="lbl">${L("صفحات قرأتها الآن","Pages you just read")}</span>${radio("n", [[1, "1", "1"], [2, "2", "2"], [4, "4", "4"], [5, "5", "5"], [10, "10", "10"]], 1)}</div>
      <p class="small muted" style="margin:0">${L(`النهارده ${q.read} من ${qg} · هتتحسب من صفحة ${s.readingPage}`, `Today ${q.read} of ${qg} · counting from page ${s.readingPage}`)}</p>${msg}`;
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
  const head = type === "qada" ? ["qada", "قضاء", "Qada"] : type ? REC_TYPES.find(x => x[0] === type) : null;
  const body = type === "qada"
    ? `<p style="margin:0 0 10px">${L(`اتسجلت ${pName(PRAYERS.find(x => x.k === recState.p))} فائتة. تحب تضيفها للقضاء اللي عليك؟`, `${pName(PRAYERS.find(x => x.k === recState.p))} is recorded as missed. Add it to the qada you owe?`)}</p>
      <p class="small muted" style="margin:0 0 12px">${L("مش بنحسبها قضاء لوحدنا. القضاء اللي عليك في صفحة العبادات هو اللي تختاره بنفسك.", "It isn't counted as qada by itself. What you owe is what you choose to add on the Worship page.")}</p>
      <div class="row" style="gap:8px;justify-content:space-between"><button type="button" class="btn ghost" data-act="qada-no">${L("لا، مش محتاج", "No, not needed")}</button><button type="button" class="btn primary" data-act="qada-yes">${L("أيوه، ضيفها", "Yes, add it")}</button></div>`
    : !type
    ? `<div class="opts rec-types">${REC_TYPES.map(([id, a, e]) => `<button type="button" data-act="rec-type" data-t="${id}">${L(a, e)}</button>`).join("")}</div>`
    : `<form class="rec-form" data-form="rec-save" data-type="${type}" novalidate>${recForm(type)}
        <div class="row" style="gap:8px;justify-content:space-between"><button type="button" class="btn ghost" data-act="rec-back">${L("رجوع","Back")}</button><button class="btn primary" type="submit">${L("حفظ","Save")}</button></div></form>`;
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">${sheetHead(head ? L(head[1], head[2]) : L("تسجيل سريع","Quick record"))}${recDayNote()}${body}</div>`;
  bg.classList.add("open");
  const f = bg.querySelector("#rec-first") || bg.querySelector("input:checked, select, .opts button, button"); if (f) f.focus();
}
function openRecord(type){
  const bg = document.getElementById("sheet-bg"); if (!bg.classList.contains("open")) sheetReturn = document.activeElement;
  if (type === "reflect" && wakfaStart()) return;
  recState = {type: type || null}; recPaint();
}
/* Phase 3A: «وقفة النهارده» (js/reflect.js) takes the place of the reflection form. Its files load the first time it opens; they are in
   the shell cache (sw.js CRITICAL), so it opens offline too. If they can't load within 8 s, the short form above still records the day. */
const WAKFA_REQ = {};
let wakfaNext = null, wakfaTok = 0;
function wakfaReq(tag, url){
  if (!WAKFA_REQ[url]) WAKFA_REQ[url] = new Promise((res, rej) => {
    const el = document.createElement(tag); if (tag === "link"){ el.rel = "stylesheet"; el.href = url; } else el.src = url;
    el.onload = () => res(); el.onerror = () => { el.remove(); delete WAKFA_REQ[url]; rej(new Error(url)); };
    (tag === "link" ? document.body : document.head).appendChild(el); }); /* the stylesheet goes after the page's own, so it wins ties */
  return WAKFA_REQ[url];
}
function wakfaLoad(){
  const files = Promise.all([wakfaReq("link", "css/reflect.css"),
    (typeof HayatiData === "object" ? Promise.resolve() : wakfaReq("script", "js/projections.js")).then(() => typeof wakfaOpen === "function" || wakfaReq("script", "js/reflect.js"))]);
  return Promise.race([files.then(() => typeof wakfaOpen === "function"), new Promise(res => setTimeout(() => res(false), 8000))]).catch(() => false);
}
function wakfaStart(opt){
  const bg = document.getElementById("sheet-bg"); if (!bg) return false;
  if (!bg.classList.contains("open")) sheetReturn = document.activeElement;
  const o = opt || wakfaNext || {}, tok = ++wakfaTok; wakfaNext = null; recState = {type: "wakfa"};
  bg.innerHTML = `<div class="sheet wf-wait" role="dialog" aria-modal="true" aria-labelledby="sheet-t" aria-busy="true">${sheetHead(L("وقفة النهارده", "Today's pause"))}<p class="muted" role="status">${L("لحظة…", "One moment…")}</p></div>`;
  bg.classList.add("open"); const x = bg.querySelector(".sheet-x"); if (x) x.focus();
  const live = () => tok === wakfaTok && bg.classList.contains("open") && recState && recState.type === "wakfa";
  wakfaLoad().then(async ok => {
    if (!live()) return;
    let shown = false; if (ok){ try { shown = await wakfaOpen(o); } catch (e){ shown = false; } }
    if (shown || !live()) return;
    recState = {type: "reflect", fallback: true, day: o.day || ""}; recPaint();
  });
  return true;
}
/* the qada question, asked once the prayer itself is stored (record sheet or the hero picker) */
function askQada(k, p){
  const bg = document.getElementById("sheet-bg"); if (!bg) return;
  if (!bg.classList.contains("open")) sheetReturn = document.activeElement;
  recState = {type: "qada", k, p}; recPaint();
}
function recHint(type){
  const id = (REC_TYPES.find(x => x[0] === type) || [])[3], names = {quran: L("القرآن","Quran"), money: L("الفلوس","Money"), gym: L("الجيم","Gym"), reflect: L("التأمل","Reflection")};
  if (!id || !names[id] || state.view !== "today" || todayShown().includes(id)) return "";
  return L(` · كارت ${names[id]} مخفي من اليوم، لكن اتحفظ`, ` · the ${names[id]} card is hidden on Today, but it is saved`);
}
function recFail(f, msg){ const e = f.querySelector("#rec-err"); if (e){ e.textContent = msg; e.hidden = false; } const first = f.querySelector("#rec-first"); if (first) first.focus(); }
function recDone(type, text){
  closeSheet(); recState = null; toast(text + recHint(type));
  if (!lastChange) return; const t = document.getElementById("toast"); clearTimeout(undoTimer);
  const b = document.createElement("button"); b.type = "button"; b.className = "toast-undo"; b.dataset.act = "rec-undo"; b.textContent = L("تراجع", "Undo"); t.append(" ", b);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; lastChange = null; }, 7000);
}

/* Undo only runs when the stored documents are still exactly what the save produced; otherwise something changed since and undoing could destroy newer data. */
async function recUndo(){
  const c = lastChange; lastChange = null; if (!c) return; const t = document.getElementById("toast");
  if (c.after.some(([p, d]) => JSON.stringify(pathData(p)) !== JSON.stringify(d))){ toast(L("اتغيّر بعد كده، فمش هينفع التراجع.", "It changed since, so it can't be undone.")); return; }
  const ok = await persistChange(c.before.map(x => x[0]), () => c.before.forEach(([p, d]) => put(p, d)));
  toast(ok ? L("اتراجع.", "Undone.") : L("ما اتراجعش. التغيير لسه موجود.", "Couldn't undo. The change is still saved.")); lastChange = null; void t;
}
Object.assign(ACT, {
  "rec-undo": () => { recUndo(); },
  "rec-open": () => openRecord(),
  "rec-type": el => { if (el.dataset.t === "reflect" && wakfaStart()) return; recState = {type: el.dataset.t}; recPaint(); },
  "wakfa-open": el => { wakfaNext = {step: el.dataset.s || "", day: el.dataset.day || ""}; openRecord("reflect"); },
  "rec-back": () => { recState = {type: null}; recPaint(); },
  "qada-yes": () => { const st = recState; if (!st || st.type !== "qada") return; qadaAdd(st.k, st.p); recState = null; closeSheet();
    toast(L("اتضافت للقضاء اللي عليك. تقدر تشوفه وتنقصه من صفحة العبادات.", "Added to the qada you owe. You can see it and reduce it on the Worship page.")); render(); },
  "qada-no": () => { const st = recState; if (!st || st.type !== "qada") return; qadaSkip(st.k, st.p); recState = null; closeSheet();
    toast(L("تمام، مش هتتحسب قضاء.", "Fine, it won't count as qada.")); render(); }
});

/* One lifecycle for every quick record: validate -> snapshot -> mutate -> persist and read back -> only then close and confirm.
   On failure the in-memory state goes back to the snapshot, the form stays open and the typed input is kept. */
const pathData = path => { const [col, id] = path.split("/"); return col === "life" ? clone(state.settings) : clone((state[col] || {})[id]) || null; };
let recBusy = false, lastChange = null, undoTimer = null;
async function persistChange(paths, mutate){
  const before = paths.map(p => [p, pathData(p)]);
  mutate();
  let ok = false; try { ok = await saveNow(); } catch(e){ ok = false; }
  if (!ok){ before.forEach(([p, d]) => { pending.delete(p); applyLocal(p, d); }); render(); }
  else lastChange = {before, after: paths.map(p => [p, pathData(p)])};
  return ok;
}
const recNotSaved = f => recFail(f, L("ما اتحفظش. اللي كتبته لسه موجود، جرّب تاني.", "Not saved. What you typed is still here. Try again."));
FORMS["rec-save"] = async f => {
  if (recBusy) return; recBusy = true;
  const btn = f.querySelector("button[type=submit]"); if (btn) btn.disabled = true;
  try { await recSave(f); } finally { recBusy = false; if (btn && document.contains(btn)) btn.disabled = false; }
};
async function recSave(f){
  const type = f.dataset.type, k = state.day, v = n => (f.elements[n] || {}).value;
  if (type === "prayer"){
    const p = v("p"), s = v("s"), day = getDay(k); if (!PRAYERS.some(x => x.k === p) || !PSTATUS[s]) return recFail(f, L("اختار الصلاة والحالة.","Choose a prayer and how it went."));
    if (!(await persistChange(["days/" + k], () => { day.prayers = day.prayers || {}; day.prayers[p] = s; state.openPrayer = null; saveDay(k, day); }))) return recNotSaved(f);
    /* 3.3: the prayer is saved; the qada debt is a separate record and needs the person's own yes */
    if (s === "missed") return askQada(k, p);
    qadaDrop(k, p);
    return recDone(type, `${pName(PRAYERS.find(x => x.k === p))} · ${psL(s)}`);
  }
  if (type === "quran"){
    const n = parseInt(v("n"), 10); if (!(n >= 1 && n <= 604)) return recFail(f, L("اختار عدد الصفحات.","Choose how many pages."));
    if (!(await persistChange(["days/" + k, "life/settings"], () => setQuran("read", n)))) return recNotSaved(f);
    return recDone(type, L(`اتسجّل ${n} صفحة`, `${n} page${n > 1 ? "s" : ""} recorded`));
  }
  if (type === "task"){
    const title = (v("title") || "").trim(); if (!title) return recFail(f, L("اكتب المهمة.","Write the task."));
    const tid = uid();
    if (!(await persistChange(["tasks/" + tid], () => put("tasks/" + tid, {title: title.slice(0, 200), status: "todo", prio: v("prio") === "normal" ? "normal" : "high", due: todayKey(), created: Date.now()})))) return recNotSaved(f);
    return recDone(type, L("اتضافت المهمة لليوم","Task added to today"));
  }
  if (type === "expense"){
    const amt = parseFloat(v("amt")); if (!(amt > 0)) return recFail(f, L("اكتب مبلغًا أكبر من صفر.","Enter an amount above zero."));
    const date = k <= todayKey() ? k : todayKey(), m = monthKey(date);
    if (!(await persistChange(["money/" + m], () => addTx({id: uid(), t: "exp", amt: Math.round(amt * 100) / 100, cat: EXP_CATS.includes(v("cat")) ? v("cat") : "Other", date, created: Date.now()})))) return recNotSaved(f);
    return recDone(type, L(`اتسجّل مصروف ${fmtMoney(Math.round(amt * 100) / 100)}`, `${fmtMoney(Math.round(amt * 100) / 100)} expense saved`));
  }
  if (type === "workout"){
    const name = Object.keys(WORKOUTS).includes(v("name")) ? v("name") : "Push", min = parseInt(v("min"), 10), day = getDay(k);
    const w = day.workout || {name, ex: []}; w.name = name; if (min > 0) w.min = Math.min(600, min); else delete w.min;
    if (!(w.ex || []).length) w.ex = [{n: name, s: []}];
    if (!(await persistChange(["days/" + k], () => { day.workout = w; delete day.rest; saveDay(k, day); }))) return recNotSaved(f);
    return recDone(type, L(`اتسجّل تمرين ${wkLabel(name)}`, `${wkLabel(name)} workout saved`));
  }
  if (type === "reflect"){
    const kk = recDay("reflect") || k;
    const mood = parseInt(v("mood"), 10), good = (v("good") || "").trim().slice(0, 2000), day = getDay(kk); day.reflect = day.reflect || {};
    if (!(mood >= 1 && mood <= 5) && !good) return recFail(f, L("اختار المزاج أو اكتب سطر.","Pick a mood or write a line."));
    if (!(await persistChange(["days/" + kk], () => { if (mood >= 1 && mood <= 5) day.reflect.mood = mood; if (good) day.reflect.good = good; else delete day.reflect.good; saveDay(kk, day); }))) return recNotSaved(f);
    return recDone(type, L("اتحفظ التأمل","Reflection saved"));
  }
}
