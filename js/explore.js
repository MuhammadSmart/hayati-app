/* Explore (استكشف), Learn (تعلّم) and the Library (مكتبتي). Loaded after today.js; shares the global scope.
   Content: editorial packs from content/ (docs/evolution-3.0/CONTENT_ARCHITECTURE.md) plus items built on the device from the
   verified Quran, tafsir, hadith and adhkar files. Ranking is in js/explore-engine.js (pure). The person decides when to start
   and stop: every collection is finite, a new one starts only when they ask, nothing loads or plays by itself.
   Storage: state.library[itemId] = {s: saved, st: seen|opened|progress|done, f/l: first/last ms, v: visits, p: % read, a: last answer right,
   box/due: spaced-repetition box and next review day, n: note}. Preferences: settings.explore. */

const EX_CATS = [["islam","إسلاميات","Islam"],["programming","برمجة","Programming"],["tech","تكنولوجيا","Technology"],["arabic","اللغة العربية","Arabic"],["science","علوم","Science"],
  ["health","صحة","Health"],["history","تاريخ","History"],["geography","جغرافيا","Geography"],["general","معلومات عامة","General knowledge"],["personal","تطوير الذات","Personal growth"],
  ["finance","فلوس","Money"],["logic","ألغاز ومنطق","Puzzles & logic"],["language","إنجليزي","English"],["video","مقاطع","Clips"]];
const EX_DEFAULT = ["islam", "science", "arabic", "general", "logic"];
const EX_TIMES = [[1,"دقيقة","1 min"],[5,"5 دقايق","5 min"],[10,"10","10 min"],[15,"15","15 min"],[30,"30","30 min"],[0,"براحتي","Any"]];
const EX_INTENTS = [["surprise","فاجئني","Surprise me"],["learn","أتعلم","Learn"],["relax","أرتاح","Relax"],["interesting","حاجة مثيرة","Interesting"],["read","أقرأ","Read"],["watch","أتفرج","Watch"],["challenge","تحدّي","Challenge"]];
const EX_TYPE = {fact:["معلومة","Fact"], article:["مقال","Article"], quiz:["سؤال","Question"], truefalse:["صح ولا غلط؟","True or false?"], flashcard:["بطاقة","Flashcard"], puzzle:["لغز","Puzzle"],
  code:["كود","Code"], video:["مقطع","Clip"], ayah:["آية وتفسيرها","Ayah and tafsir"], hadith:["حديث","Hadith"], dhikr:["ذكر","Dhikr"], qquiz:["سؤال من القرآن","Quran question"]};
const EX_REVIEW = ["quiz", "truefalse", "flashcard", "code", "qquiz"];
/* answers, opened cards and hints live for the session only; what matters is stored in the library */
state.exAns = {}; state.exOpen = new Set(); state.exHint = new Set();
const exCatL = c => { const x = EX_CATS.find(y => y[0] === c); return x ? L(x[1], x[2]) : c; };
/* Arabic minute counts: دقيقة، دقيقتين، 3–10 دقايق، 11+ دقيقة */
const minsAr = n => n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? `${n} دقايق` : `${n} دقيقة`;
const exDur = s => s < 60 ? L("أقل من دقيقة", "under 1 min") : L(`${Math.round(s / 60)} د`, `${Math.round(s / 60)} min`);
const exInl = s => esc(s).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
function exText(t){
  return String(t || "").split(/\n\n+/).filter(p => p.trim()).map(p => { const lines = p.split("\n");
    return lines.every(l => /^- /.test(l)) ? `<ul>${lines.map(l => `<li>${exInl(l.slice(2))}</li>`).join("")}</ul>` : `<p>${lines.map(exInl).join("<br>")}</p>`; }).join("");
}
/* content in Arabic stays right-to-left inside the English interface */
const exDir = it => it.language === "en" ? 'lang="en" dir="ltr"' : 'lang="ar" dir="rtl"';

/* ---------- content loading: the manifest, then every file it lists. A broken file is skipped, never fatal. ---------- */
const CONTENT = {items: [], byId: {}, paths: [], status: "idle", version: null, failed: []};
const exValid = it => it && typeof it.id === "string" && typeof it.title === "string" && EX_TYPE[it.type] && typeof it.category === "string";
function needContent(){
  if (CONTENT.status !== "idle") return;
  CONTENT.status = "loading";
  fetch("content/manifest.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async m => {
    CONTENT.version = m.version;
    const files = (m.packs || []).map(p => p.file).concat((m.paths || []).map(p => p.file)).filter(f => /^content\/[\w\/-]+\.json$/.test(f));
    const res = await Promise.allSettled(files.map(f => fetch(f).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
    res.forEach((r, i) => { const f = files[i]; if (r.status !== "fulfilled" || !Array.isArray(r.value)){ CONTENT.failed.push(f); return; }
      if (f.includes("/paths/")) CONTENT.paths.push(...r.value.filter(p => p && p.id && Array.isArray(p.items)));
      else r.value.forEach(it => { if (exValid(it) && !CONTENT.byId[it.id]){ CONTENT.byId[it.id] = it; CONTENT.items.push(it); } }); });
    CONTENT.status = "ready";
  }).catch(() => { CONTENT.status = "error"; }).finally(() => scheduleRender());
}

/* ---------- items built on the device from the verified datasets (never typed by hand) ----------
   Every item is rebuilt from its id alone (islamicById), so saves, history and reviews work on any day:
   isl-ayah-<s>-<a>, isl-hadith-<n>, isl-dhikr-<cat>-<i>, isl-qq-which-<s>-<a>, isl-qq-count-<s>, isl-qq-complete-<s>-<a>.
   Question options are shuffled with a seed made from the id, so the same question always looks the same. */
const ISL_BASE = {category: "islam", language: "ar", difficulty: 1, verificationStatus: "dataset", offlineAvailable: true, relatedItems: []};
const idRng = id => rng(Math.floor(HayatiExplore.hash01(7, id) * 4294967296));
const qWords = t => t.split(/\s+/).filter(Boolean);
function islAyah(s, a){
  const Q = DATA.quran && DATA.quran.s; if (!Q || !Q[s-1] || !Q[s-1].a[a-1]) return null;
  const ref = FEED_AYAHS.concat(S().favAyahs || []).find(x => x[0] === s && x[1] === a), b = Math.min((ref && ref[2]) || a, Q[s-1].a.length);
  return Object.assign({}, ISL_BASE, {id: `isl-ayah-${s}-${a}`, type: "ayah", s, a, b, tags: ["quran", "tafsir"], estimatedDuration: 40 + 20 * (b - a), title: `سورة ${SURAH_AR[s-1]} · ${a}${b > a ? "–" + b : ""}`, summary: Q[s-1].a[a-1].slice(0, 120), source: "مصحف المدينة (tanzil.net) · التفسير الميسر"});
}
function islHadith(x){
  return x && Object.assign({}, ISL_BASE, {id: `isl-hadith-${x[0]}`, type: "hadith", n: x[0], t: x[2], ref: x[3], tags: ["hadith", "riyad"], estimatedDuration: Math.max(30, Math.round(x[2].length / 5)), title: `رياض الصالحين (${x[0]})`, summary: x[2].slice(0, 120), source: `رياض الصالحين (${x[0]}) · ${x[3]}`});
}
function islDhikr(ci, ii){
  const c = DATA.adhkar && DATA.adhkar.cats[ci], it = c && c.i[ii]; if (!it) return null;
  return Object.assign({}, ISL_BASE, {id: `isl-dhikr-${ci}-${ii}`, type: "dhikr", c: c.c, t: it.t, tags: ["dhikr"], estimatedDuration: 30, title: c.c, summary: it.t.slice(0, 120), source: `حصن المسلم · ${c.c}`});
}
function islWhich(s, a){
  const Q = DATA.quran && DATA.quran.s, t = Q && Q[s-1] && Q[s-1].a[a-1]; if (!t) return null;
  const id = `isl-qq-which-${s}-${a}`, r = idRng(id), opts = shuffleR(r, [s].concat(shuffleR(r, Array.from({length: 114}, (_, j) => j + 1).filter(x => x !== s)).slice(0, 3)));
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "which", s, a, tags: ["quran", "surah"], estimatedDuration: 35, title: `من أي سورة؟ (${a})`, summary: t.slice(0, 100),
    quiz: {q: t, options: opts.map(x => "سورة " + SURAH_AR[x-1]), answer: opts.indexOf(s)}, source: "مصحف المدينة (tanzil.net)"});
}
function islCount(s){
  if (!AYAHS[s-1]) return null;
  const id = `isl-qq-count-${s}`, r = idRng(id), n = AYAHS[s-1], set = new Set([n]); let g = 0; while (set.size < 4 && g++ < 60){ const d = n + (Math.floor(r() * 15) - 7); if (d > 2) set.add(d); }
  const opts = shuffleR(r, [...set]);
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "count", s, tags: ["quran", "surah"], estimatedDuration: 25, title: `عدد آيات سورة ${SURAH_AR[s-1]}`, summary: `كم آية في سورة ${SURAH_AR[s-1]}؟`,
    quiz: {q: `كم آية في سورة ${SURAH_AR[s-1]}؟`, options: opts.map(String), answer: opts.indexOf(n)}, source: "مصحف المدينة (tanzil.net)"});
}
function islComplete(s, a){
  const Q = DATA.quran && DATA.quran.s, sur = Q && Q[s-1], t = sur && sur.a[a-1]; if (!t) return null;
  const w = qWords(t); if (w.length < 6) return null;
  const others = sur.a.map((x, j) => [j + 1, qWords(x)]).filter(x => x[0] !== a && x[1].length >= 6); if (others.length < 2) return null;
  const id = `isl-qq-complete-${s}-${a}`, r = idRng(id), tail = ws => ws.slice(Math.ceil(ws.length / 2)).join(" "), head = w.slice(0, Math.ceil(w.length / 2)).join(" ");
  const opts = shuffleR(r, [tail(w)].concat(shuffleR(r, others).slice(0, 2).map(x => tail(x[1]))));
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "complete", s, a, tags: ["quran", "hifz"], difficulty: 2, estimatedDuration: 40, title: `أكمل الآية · سورة ${SURAH_AR[s-1]}`, summary: head,
    quiz: {q: head + " …", options: opts, answer: opts.indexOf(tail(w))}, source: "مصحف المدينة (tanzil.net)"});
}
function islamicById(id){
  let m;
  if ((m = /^isl-ayah-(\d+)-(\d+)$/.exec(id))) return islAyah(+m[1], +m[2]);
  if ((m = /^isl-hadith-(\d+)$/.exec(id))) return DATA.hadith ? islHadith(DATA.hadith.h.find(x => +x[0] === +m[1])) : null;
  if ((m = /^isl-dhikr-(\d+)-(\d+)$/.exec(id))) return islDhikr(+m[1], +m[2]);
  if ((m = /^isl-qq-which-(\d+)-(\d+)$/.exec(id))) return islWhich(+m[1], +m[2]);
  if ((m = /^isl-qq-count-(\d+)$/.exec(id))) return islCount(+m[1]);
  if ((m = /^isl-qq-complete-(\d+)-(\d+)$/.exec(id))) return islComplete(+m[1], +m[2]);
  return null;
}
/* today's pool: which ayahs, hadith and questions are on offer changes by day; each item itself never does */
let ISL = {key: null, items: [], byId: {}};
function islamicItems(){
  if (!DATA.quran) return [];
  const k = todayKey(), key = k + (DATA.hadith ? "h" : "") + (DATA.adhkar ? "a" : "") + (S().favAyahs || []).length;
  if (ISL.key === key) return ISL.items;
  const r = rng(+k.replace(/-/g, "")), Q = DATA.quran.s, out = [], add = it => { if (it && !out.some(x => x.id === it.id)) out.push(it); };
  for (const [s, a] of FEED_AYAHS.concat(S().favAyahs || [])) add(islAyah(s, a));
  if (DATA.hadith) shuffleR(r, DATA.hadith.h.filter(x => x[2].length <= 420)).slice(0, 40).forEach(x => add(islHadith(x)));
  if (DATA.adhkar) DATA.adhkar.cats.forEach((c, ci) => { if (!FEED_DHIKR_CATS.includes(c.c)) return; c.i.forEach((it, ii) => { if (it.t.length <= 320) add(islDhikr(ci, ii)); }); });
  for (let i = 0; i < 14; i++){
    const s = 1 + Math.floor(r() * 114), sur = Q[s-1]; if (!sur) continue;
    const kind = i % 3;
    if (kind === 0){ const a = 1 + Math.floor(r() * sur.a.length), t = sur.a[a-1]; if (t.length >= 30 && t.length <= 220) add(islWhich(s, a)); }
    else if (kind === 1) add(islCount(s));
    else { const cand = sur.a.map((t, j) => [j + 1, qWords(t).length]).filter(x => x[1] >= 8 && x[1] <= 30); if (cand.length >= 3) add(islComplete(s, pickR(r, cand)[0])); }
  }
  ISL = {key, items: out, byId: Object.fromEntries(out.map(x => [x.id, x]))}; return out;
}
function videoItems(){
  const {mine, base} = videoPool();
  return mine.concat(base).map(x => ({id: `vid-${x.v}`, type: "video", category: "video", language: "ar", tags: x.ch ? ["lecture", "islam"] : ["mine"], difficulty: 1, estimatedDuration: 75, verificationStatus: "curated",
    title: x.t || L("مقطع", "Clip"), summary: x.t || "", video: {youtube: x.v, channel: x.ch ? L(VID_CH[x.ch][0], VID_CH[x.ch][1]) : L("من مقاطعك", "From your clips")}, offlineAvailable: false, relatedItems: []}));
}
const exAll = () => CONTENT.items.filter(it => it.verificationStatus !== "needs-review").concat(islamicItems(), videoItems());
const exGet = id => CONTENT.byId[id] || (islamicItems(), ISL.byId[id]) || (String(id).startsWith("isl-") ? islamicById(id) : null) || videoItems().find(x => x.id === id) || null;

/* ---------- preferences, history ---------- */
function exPrefs(){ const e = S().explore || {}; return Object.assign({interests: null, cats: {}, tags: {}, hidden: [], no: [], level: 2, limit: 0, nightLock: false, calm: "auto", time: 5, intent: "surprise"}, e); }
function saveExPrefs(patch){ saveSettings({explore: Object.assign({}, S().explore || {}, patch)}); }
const exProfile = () => { const p = exPrefs(); return Object.assign({}, p, {interests: Array.isArray(p.interests) ? p.interests : EX_DEFAULT}); };
const libOf = id => (state.library || {})[id] || null;
function libSet(id, patch){ const cur = libOf(id) || {f: Date.now(), v: 0}; put("library/" + id, Object.assign({}, cur, patch, {l: Date.now()})); }
const ST_RANK = {seen: 0, opened: 1, progress: 2, done: 3};
/* status only ever moves forward (opened never overwrites done); each open counts a visit */
function libTouch(id, st, extra){ const cur = libOf(id) || {}; const keep = cur.st && ST_RANK[cur.st] >= ST_RANK[st] ? cur.st : st;
  libSet(id, Object.assign({st: keep, v: (cur.v || 0) + (st === "seen" ? 0 : 1)}, extra || {})); }
const exCalm = () => { const p = exPrefs(); if (p.calm === "off") return false; try { const t = prayerTimes(todayKey()); return new Date() >= t.isha || isNight(); } catch(e){ return false; } };
function exCtx(extra){ const p = exPrefs(); return Object.assign({seed: state.exSeed || 1, minutes: state.exTime ?? p.time, intent: (state.exIntent ?? p.intent) === "surprise" ? null : (state.exIntent ?? p.intent),
  calm: exCalm(), online: navigator.onLine, history: state.library || {}, now: Date.now(), only: state.exOnly || null, exclude: (state.exSession && state.exSession.ids) || []}, extra || {}); }

/* ---------- one finite collection ---------- */
function exNewSet(){
  if (!state.exSession) state.exSession = {start: Date.now(), ids: [], sets: 0};
  state.exSeed = (state.exSeed || Date.now() % 100000) + 7919;
  const items = HayatiExplore.collection(exAll(), exProfile(), exCtx());
  state.exSet = {ids: items.map(x => x.id), at: Date.now()}; state.exSession.sets++; state.exSession.ids.push(...state.exSet.ids);
  state.exAns = {}; state.exOpen = new Set(); state.exWhy = null; state.exMenu = null;
  /* remember what was shown (for freshness) after this paint, in one batch */
  setTimeout(() => { items.forEach(it => { if (!libOf(it.id)) libSet(it.id, {st: "seen", v: 0}); }); }, 0);
}
const exNightLocked = () => exPrefs().nightLock && isNight();

/* ---------- card ---------- */
function exActs(it, opts){
  const saved = !!(libOf(it.id) || {}).s, why = state.exWhy === it.id, menu = state.exMenu === it.id;
  return `<div class="ex-acts"><button type="button" class="ex-a" data-act="ex-save" data-id="${esc(it.id)}" aria-pressed="${saved}">${saved ? "★" : "☆"} ${saved ? L("محفوظ", "Saved") : L("احفظ", "Save")}</button>
    ${opts.noFeedback ? "" : `<button type="button" class="ex-a" data-act="ex-fb" data-k="more" data-id="${esc(it.id)}">${L("زي ده أكتر", "More like this")}</button>
    <button type="button" class="ex-a" data-act="ex-menu" data-id="${esc(it.id)}" aria-expanded="${menu}">${L("أقل", "Less")} ▾</button>`}
    <button type="button" class="ex-a" data-act="ex-why" data-id="${esc(it.id)}" aria-expanded="${why}">${L("ليه ده؟", "Why this?")}</button></div>
    ${menu ? `<div class="ex-menu"><button type="button" class="btn sm" data-act="ex-fb" data-k="less" data-id="${esc(it.id)}">${L("أقل من النوع ده", "Less like this")}</button><button type="button" class="btn sm" data-act="ex-fb" data-k="no" data-id="${esc(it.id)}">${L("مش مهتم بده", "Not interested")}</button><button type="button" class="btn sm" data-act="ex-fb" data-k="hide" data-id="${esc(it.id)}">${L(`خبّي «${exCatL(it.category)}»`, `Hide “${exCatL(it.category)}”`)}</button></div>` : ""}
    ${why ? `<ul class="ex-why small">${HayatiExplore.explain(it, exProfile(), exCtx()).map(x => `<li>${esc(L(x.ar, x.en))}</li>`).join("")}</ul>` : ""}`;
}
function exMcq(it, o, lab){
  const a = state.exAns[it.id], done = a !== undefined;
  const btn = (x, i) => `<button type="button" class="ex-opt ${done ? (i === o.answer ? "right" : i === a ? "wrong" : "") : ""}" data-act="ex-ans" data-id="${esc(it.id)}" data-i="${i}" ${done ? 'aria-disabled="true"' : ""}><span class="ex-l">${lab ? lab[i] : toArDigits(i + 1)}</span><span ${exDir(it)}>${esc(x)}</span></button>`;
  const fb = done ? `<div class="ex-fb ${a === o.answer ? "ok" : "no"}" role="status"><b>${a === o.answer ? L("✓ صح", "✓ Right") : L("✗ مش دي", "✗ Not quite")}</b>${a === o.answer ? "" : ` · ${L("الصح", "Answer")}: <span ${exDir(it)}>${esc(o.options[o.answer])}</span>`}${o.explain ? `<div ${exDir(it)}>${exInl(o.explain)}</div>` : ""}</div>` : "";
  return `<div class="ex-opts">${o.options.map(btn).join("")}</div>${fb}`;
}
function exCard(it, opts = {}){
  const t = EX_TYPE[it.type] || ["", ""], open = state.exOpen && state.exOpen.has(it.id), lib = libOf(it.id) || {};
  const kick = `<div class="ex-kick"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span>${L(t[0], t[1])}</span><span>${exDur(it.estimatedDuration || 60)}</span>${it.type === "video" ? `<span class="chip">${L("محتاج نت", "Online only")}</span>` : ""}${lib.st === "done" ? `<span class="chip good">${L("خلصته", "Done")}</span>` : ""}</div>`;
  const title = `<h3 class="ex-t" ${exDir(it)}>${esc(it.title)}</h3>`, Q = DATA.quran && DATA.quran.s;
  let body = "", cls = "";
  if (it.type === "fact"){ const paras = String(it.body || "").split(/\n\n+/), long = paras.length > 1 || (it.body || "").length > 420;
    body = title + `<div class="ex-body" ${exDir(it)}>${exText(open || !long ? it.body : paras[0].slice(0, 420) + (paras[0].length > 420 ? "…" : ""))}</div>${long && !open ? `<button type="button" class="btn sm ghost" data-act="ex-open" data-id="${esc(it.id)}">${L("اقرأ الباقي", "Read the rest")}</button>` : ""}`; }
  else if (it.type === "article"){ cls = "ex-mag";
    body = `<h3 class="ex-t ex-display" ${exDir(it)}>${esc(it.title)}</h3><p class="ex-sum" ${exDir(it)}>${esc(it.summary)}</p>${lib.p && lib.st !== "done" ? `<div class="bar" style="width:100%"><i style="width:${Math.min(100, lib.p)}%"></i></div>` : ""}<button type="button" class="btn primary" data-act="ex-read" data-id="${esc(it.id)}">${lib.p && lib.st !== "done" ? L("كمّل القراءة", "Continue reading") : L("اقرأ المقال", "Read the article")}</button>`; }
  else if (it.type === "quiz") body = `<div class="ex-q" ${exDir(it)}>${exInl(it.quiz.q)}</div>` + exMcq(it, it.quiz);
  else if (it.type === "code") body = `<div class="ex-q" ${exDir(it)}>${exInl(it.code.q)}</div><pre class="ex-code" dir="ltr"><code>${esc(it.code.snippet)}</code></pre>` + exMcq(it, it.code);
  else if (it.type === "truefalse"){ const o = {options: [L("صح", "True"), L("غلط", "False")], answer: it.tf.answer ? 0 : 1, explain: it.tf.explain}; cls = "ex-tf";
    body = `<div class="ex-q ex-big" ${exDir(it)}>${exInl(it.tf.statement)}</div>` + exMcq(it, o, ["✓", "✗"]); }
  else if (it.type === "flashcard"){ cls = "ex-flash"; const a = state.exAns[it.id];
    body = `<div class="ex-q ex-big" ${exDir(it)}>${exInl(it.card.front)}</div>${open ? `<div class="ex-back" ${exDir(it)}>${exInl(it.card.back)}</div>${a === undefined ? `<div class="row ex-grade"><span class="small muted">${L("كنت عارفها؟", "Did you know it?")}</span><button type="button" class="btn sm" data-act="ex-grade" data-v="1" data-id="${esc(it.id)}">${L("أيوه", "Yes")}</button><button type="button" class="btn sm" data-act="ex-grade" data-v="0" data-id="${esc(it.id)}">${L("لسه", "Not yet")}</button></div>` : `<div class="small muted">${a ? L("هتظهرلك تاني بعد فترة أطول.", "You'll see it again after a longer gap.") : L("هتظهرلك تاني بكرة للمراجعة.", "It comes back tomorrow for review.")}</div>`}` : `<button type="button" class="btn primary" data-act="ex-open" data-id="${esc(it.id)}">${L("اقلب البطاقة", "Flip the card")}</button>`}`; }
  else if (it.type === "puzzle"){ cls = "ex-puz"; const hint = state.exHint && state.exHint.has(it.id);
    body = title + `<div class="ex-q" ${exDir(it)}>${exInl(it.puzzle.q)}</div>${hint && it.puzzle.hint ? `<div class="ex-hint small" ${exDir(it)}>💡 ${exInl(it.puzzle.hint)}</div>` : ""}
      ${open ? `<div class="ex-fb ok" ${exDir(it)}><b>${L("الحل", "Answer")}:</b> ${exInl(it.puzzle.answer)}<div>${exInl(it.puzzle.explain)}</div></div>` : `<div class="row">${it.puzzle.hint && !hint ? `<button type="button" class="btn sm" data-act="ex-hint" data-id="${esc(it.id)}">${L("تلميح", "Hint")}</button>` : ""}<button type="button" class="btn sm primary" data-act="ex-reveal" data-id="${esc(it.id)}">${L("اكشف الحل", "Show the answer")}</button></div>`}`; }
  else if (it.type === "video"){ const v = it.video.youtube, play = state.exPlay === it.id; cls = "ex-vid";
    body = (!navigator.onLine ? `<div class="empty">${L("المقطع ده محتاج نت. جرّب معلومة أو سؤال لحد ما النت يرجع.", "This clip needs internet. Try a fact or a question until you're back online.")}</div>`
      : !APP_MODE ? `<a class="btn primary" href="https://www.youtube.com/shorts/${v}" target="_blank" rel="noopener">${L("شغّل على يوتيوب", "Play on YouTube")}</a>`
      : play ? `<div class="ex-frame"><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="${esc(it.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`
      : `<button type="button" class="ex-poster" data-act="ex-play" data-id="${esc(it.id)}" aria-label="${L("شغّل المقطع", "Play the clip")}: ${esc(it.title)}"><img src="https://i.ytimg.com/vi/${v}/hqdefault.jpg" alt="" loading="lazy"><span class="fc-play">▶</span></button>`)
      + `<h3 class="ex-t">${esc(it.title)}</h3><div class="small muted">${esc(it.video.channel)} · ${L("يوتيوب بيعرض اقتراحاته جوه المشغّل", "YouTube may show its own suggestions inside the player")}</div>`; }
  else if (it.type === "ayah" && Q){ cls = "ex-paper";
    const tx = Q[it.s-1].a.slice(it.a-1, it.b).map((x, j) => `${esc(x)} <span class="aya-n">﴿${toArDigits(it.a + j)}﴾</span>`).join(" ");
    const tf = open ? (DATA.tafsir ? `<div class="fc-tafsir" dir="rtl"><b>${L("التفسير الميسر", "Al-Muyassar")}:</b> ${DATA.tafsir.t[it.s-1].slice(it.a-1, it.b).map(esc).join(" ")}</div>` : `<div class="small muted">${DATA.err.tafsir ? L("تعذّر تحميل التفسير.", "Couldn't load the tafsir.") : L("جارٍ تحميل التفسير…", "Loading the tafsir…")}</div>`) : "";
    body = `<div class="ex-quran" dir="rtl" lang="ar">${tx}</div><div class="fc-ref">${L(`سورة ${SURAH_AR[it.s-1]} · ${toArDigits(it.a)}${it.b > it.a ? "–" + toArDigits(it.b) : ""}`, `${SURAH_TR[it.s-1]} ${it.s}:${it.a}${it.b > it.a ? "–" + it.b : ""}`)}</div>${tf}
      <div class="row">${open ? "" : `<button type="button" class="btn sm" data-act="ex-open" data-id="${esc(it.id)}">${L("التفسير الميسر", "Tafsir")}</button>`}<button type="button" class="btn sm" data-act="q-go" data-s="${it.s}" data-a="${it.a}">${L("افتحها في المصحف", "Open in the mushaf")}</button></div>`; }
  else if (it.type === "hadith"){ cls = "ex-calm"; body = `<div class="fc-hadith" dir="rtl" lang="ar">${esc(it.t.replace(/^وعن /, "عن "))}</div><div class="fc-ref">${L(`رياض الصالحين (${toArDigits(it.n)}) · ${it.ref}`, `Riyad as-Salihin ${it.n} · ${it.ref}`)}</div>`; }
  else if (it.type === "dhikr"){ cls = "ex-calm"; body = `<div class="fc-ar fc-dhikr" dir="rtl" lang="ar">${esc(it.t)}</div><div class="fc-ref">${L(`حصن المسلم · ${it.c}`, `Hisn al-Muslim · ${it.c}`)}</div>`; }
  else if (it.type === "qquiz"){ cls = "ex-paper"; const a = state.exAns[it.id];
    const q = it.qk === "count" ? `<div class="ex-q ex-big">${esc(it.quiz.q)}</div>` : `<div class="small muted">${it.qk === "which" ? L("الآية دي من أي سورة؟", "Which surah is this ayah from?") : L("كمّل الآية:", "Complete the ayah:")}</div><div class="ex-quran" dir="rtl" lang="ar">${esc(it.quiz.q)}</div>`;
    const explain = it.qk === "which" ? `سورة ${SURAH_AR[it.s-1]}، الآية ${toArDigits(it.a)}.` : it.qk === "count" ? `سورة ${SURAH_AR[it.s-1]} ${toArDigits(AYAHS[it.s-1])} آية.` : `الآية ${toArDigits(it.a)} من سورة ${SURAH_AR[it.s-1]}.`;
    body = q + exMcq(Object.assign({}, it, {language: "ar"}), Object.assign({}, it.quiz, {explain})) + (a !== undefined && it.a ? `<button type="button" class="btn sm" data-act="q-go" data-s="${it.s}" data-a="${it.a}">${L("افتحها في المصحف", "Open in the mushaf")}</button>` : ""); }
  else body = title + `<p class="muted">${esc(it.summary || "")}</p>`;
  const extra = (it.type === "quiz" || it.type === "code" || it.type === "truefalse") && state.exAns[it.id] !== undefined && it.body ? `<div class="ex-body" ${exDir(it)}>${exText(it.body)}</div>` : "";
  const src = it.source && !["ayah", "hadith", "dhikr"].includes(it.type) ? `<div class="ex-src small">${L("المصدر", "Source")}: ${esc(it.source)}${it.verificationStatus === "editorial-unreviewed" ? ` · ${L("محتوى تحريري لم يُراجع بعد", "Editorial, not yet reviewed")}` : ""}</div>` : "";
  const done = opts.lesson && ["fact", "article"].includes(it.type) && lib.st !== "done" ? `<button type="button" class="btn primary" data-act="ex-done" data-id="${esc(it.id)}">${L("خلصت الدرس ✓", "Lesson done ✓")}</button>` : "";
  return `<article class="ex-card ${cls} t-${it.type}" id="ex-${esc(it.id)}">${kick}${body}${extra}${done}${src}${opts.noActs ? "" : exActs(it, opts)}</article>`;
}

/* ---------- reader (articles) ---------- */
function readerView(){
  const it = exGet(state.exRead); if (!it){ state.exRead = null; return ""; }
  const lib = libOf(it.id) || {}, rel = (it.relatedItems || []).map(exGet).filter(Boolean).slice(0, 4);
  return `<article class="reader" id="reader" ${exDir(it)}><button type="button" class="btn ghost" data-act="ex-close">${L("‹ رجوع", "‹ Back")}</button>
    <div class="ex-kick"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span>${L("مقال", "Article")}</span><span>${exDur(it.estimatedDuration)}</span></div>
    <h1 class="ex-display">${esc(it.title)}</h1><p class="ex-sum">${esc(it.summary)}</p><div class="reader-body">${exText(it.body)}</div>
    <div class="ex-src small">${L("المصدر", "Source")}: ${esc(it.source)} · ${esc(it.license || "")}${it.verificationStatus === "editorial-unreviewed" ? ` · ${L("محتوى تحريري لم يُراجع بعد", "Editorial, not yet reviewed")}` : ""}</div>
    <div class="row" style="gap:8px;margin:14px 0">${lib.st === "done" ? `<span class="chip good">${L("خلصته ✓", "Finished ✓")}</span>` : `<button type="button" class="btn primary" data-act="ex-done" data-id="${esc(it.id)}">${L("خلصت المقال ✓", "I finished it ✓")}</button>`}
      <button type="button" class="btn" data-act="ex-save" data-id="${esc(it.id)}" aria-pressed="${!!lib.s}">${lib.s ? L("★ محفوظ", "★ Saved") : L("☆ احفظه", "☆ Save")}</button></div>
    <label class="stack" for="ex-note"><span class="lbl">${L("ملاحظتك (اختياري)", "Your note (optional)")}</span><textarea id="ex-note" data-change="ex-note" data-id="${esc(it.id)}" maxlength="2000">${esc(lib.n || "")}</textarea></label>
    ${rel.length ? `<h2 style="margin-top:18px">${L("مرتبط بيه", "Related")}</h2><div class="ex-list">${rel.map(x => exRow(x)).join("")}</div>` : ""}</article>`;
}
/* how far the article was read (kept on leaving it, never counted as "finished") */
let readMax = 0;
window.addEventListener("scroll", () => { if (!state.exRead) return; const r = document.getElementById("reader"); if (!r) return; const b = r.getBoundingClientRect(); readMax = Math.max(readMax, Math.min(100, Math.round((innerHeight - b.top) / b.height * 100))); }, {passive: true});
function closeReader(){ const id = state.exRead; if (!id) return; const lib = libOf(id) || {}; if (readMax > (lib.p || 0)) libSet(id, {p: readMax, st: lib.st === "done" ? "done" : readMax >= 25 ? "progress" : "opened"}); state.exRead = null; readMax = 0; }

/* a compact row (library, search, continue) */
function exRow(it){
  const lib = libOf(it.id) || {}, st = lib.st === "done" ? L("خلصته", "Done") : lib.st === "progress" ? L(`قريت ${lib.p || 0}%`, `${lib.p || 0}% read`) : lib.st === "opened" ? L("فتحته", "Opened") : "";
  return `<button type="button" class="ex-row" data-act="ex-show" data-id="${esc(it.id)}"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span class="ex-row-t" ${exDir(it)}>${esc(it.title)}</span><span class="small muted">${esc(L(EX_TYPE[it.type][0], EX_TYPE[it.type][1]))} · ${exDur(it.estimatedDuration || 60)}${st ? " · " + st : ""}${lib.s ? " · ★" : ""}</span></button>`;
}

/* ---------- Explore ---------- */
function interestsPicker(first){
  const cur = state.exPick || (Array.isArray(exPrefs().interests) ? exPrefs().interests : EX_DEFAULT);
  return `<section class="card ex-interests" id="ex-interests"><h2>${first ? L("إيه اللي يهمك؟", "What are you into?") : L("اهتماماتك", "Your interests")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("اختار المواضيع اللي تحب تشوفها. تقدر تغيّرها في أي وقت، ومش لازم تختار كل حاجة.", "Pick the topics you'd like to see. Change them any time; you don't need them all.")}</p>
    <div class="ex-chips">${EX_CATS.map(([id, a, e]) => `<button type="button" class="ex-chip" data-act="ex-pick" data-c="${id}" aria-pressed="${cur.includes(id)}">${L(a, e)}</button>`).join("")}</div>
    <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn primary" data-act="ex-pick-save">${first ? L("يلا نبدأ", "Let's go") : L("حفظ", "Save")}</button>${first ? "" : `<button type="button" class="btn ghost" data-act="ex-pick-close">${L("إلغاء", "Cancel")}</button>`}</div></section>`;
}
function exControls(){
  const p = exPrefs(), tm = state.exTime ?? p.time, it = state.exIntent ?? p.intent, prof = exProfile();
  return `<section class="ex-ctl" aria-label="${L("اختياراتك", "Your choices")}">
    <div class="ex-ctl-row"><span class="lbl">${L("معاك قد إيه؟", "How much time?")}</span><div class="ex-chips">${EX_TIMES.map(([v, a, e]) => `<button type="button" class="ex-chip" data-act="ex-time" data-v="${v}" aria-pressed="${(tm || 0) === v}">${v && v !== 1 && v !== 5 ? L(`${a} د`, e) : L(a, e)}</button>`).join("")}</div></div>
    <div class="ex-ctl-row"><span class="lbl">${L("عايز إيه؟", "In the mood for?")}</span><div class="ex-chips">${EX_INTENTS.map(([v, a, e]) => `<button type="button" class="ex-chip" data-act="ex-intent" data-v="${v}" aria-pressed="${it === v}">${L(a, e)}</button>`).join("")}</div></div>
    <div class="ex-ctl-row"><span class="lbl">${L("الموضوع", "Topic")}</span><div class="ex-chips"><button type="button" class="ex-chip" data-act="ex-only" data-c="" aria-pressed="${!state.exOnly}">${L("كله", "All")}</button>${prof.interests.map(c => `<button type="button" class="ex-chip" data-act="ex-only" data-c="${c}" aria-pressed="${state.exOnly === c}">${esc(exCatL(c))}</button>`).join("")}<button type="button" class="ex-chip ghost" data-act="ex-interests">${L("✎ اهتماماتك", "✎ Interests")}</button></div></div></section>`;
}
function exEnd(){
  const ses = state.exSession || {start: Date.now()}, mins = Math.max(1, Math.round((Date.now() - ses.start) / 60000)), lim = exPrefs().limit, over = lim && mins >= lim;
  return `<section class="ex-end"><div class="ex-end-t">${L("خلصت المجموعة دي", "That's the end of this set")}</div>
    <p>${over ? L(`وصلت للوقت اللي حددته لنفسك (${minsAr(lim)}). القرار ليك: تقف هنا أو تكمّل.`, `You've reached the time you set for yourself (${lim} min). Your call: stop here or keep going.`) : L(`بقالك حوالي ${minsAr(mins)} هنا. تقدر تقف، أو تبدأ مجموعة جديدة بنفسك.`, `You've been here about ${mins} min. Stop here, or start a new set yourself.`)}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn primary" data-act="ex-next">${L("مجموعة جديدة", "A new set")}</button><a class="btn" href="#learn">${L("كمّل مسار تعلّم", "Continue a learning path")}</a><a class="btn ghost" href="#today">${L("ارجع لليوم", "Back to Today")}</a></div></section>`;
}
function exContinue(){
  const lib = state.library || {}, rows = Object.entries(lib).filter(([id, r]) => (r.st === "opened" || r.st === "progress") && exGet(id) && exGet(id).type === "article").sort((a, b) => b[1].l - a[1].l).slice(0, 3).map(([id]) => exRow(exGet(id)));
  const pth = learnPaths().find(p => p.done > 0 && p.done < p.items.length), s = S();
  const tiles = [pth ? `<button type="button" class="ex-tile" data-act="ex-path" data-p="${esc(pth.id)}"><b>${esc(pth.title)}</b><span>${L(`الدرس ${pth.done + 1} من ${pth.items.length}`, `Lesson ${pth.done + 1} of ${pth.items.length}`)}</span></button>` : "",
    `<button type="button" class="ex-tile" data-act="q-go-page" data-p="${s.readingPage}"><b>${L("وردك من القرآن", "Your Quran reading")}</b><span>${L(`كمّل من صفحة ${s.readingPage}`, `Continue from page ${s.readingPage}`)}</span></button>`,
    `<a class="ex-tile" href="#feed"><b>${L("الجولة الهادية", "The calm round")}</b><span>${L("آيات وأحاديث وأذكار، كارت ورا كارت", "Ayahs, hadith and adhkar, one card at a time")}</span></a>`].filter(Boolean);
  return `<section class="ex-sec"><h2>${L("كمّل من مكان ما وقفت", "Pick up where you left off")}</h2><div class="ex-tiles">${tiles.join("")}</div>${rows.length ? `<div class="ex-list">${rows.join("")}</div>` : ""}</section>`;
}
function exCollections(){
  const c = (k, ar, en, sar, sen, act) => `<button type="button" class="ex-col c-${k}" ${act}><b>${L(ar, en)}</b><span>${L(sar, sen)}</span></button>`;
  return `<section class="ex-sec"><h2>${L("مجموعات", "Collections")}</h2><div class="ex-cols">
    ${c("puz", "ألغاز وتحديات", "Puzzles and challenges", "شغّل دماغك شوية", "Give your brain a workout", 'data-act="ex-preset" data-only="logic" data-intent="challenge"')}
    ${c("quran", "من القرآن", "From the Quran", "آيات بتفسيرها وأسئلة من المصحف", "Ayahs with tafsir, and Quran questions", 'data-act="ex-preset" data-only="islam" data-intent="surprise"')}
    ${c("vid", "مقاطع مفيدة", "Worthwhile clips", "مقاطع قصيرة، بتشتغل لما تدوس", "Short clips that play only when you tap", 'data-act="ex-preset" data-only="video" data-intent="watch"')}
    ${c("read", "قراءة على راحتك", "Unhurried reading", "مقالات أطول لوقت فاضي أكتر", "Longer reads for more free time", 'data-act="ex-preset" data-only="" data-intent="read" data-time="30"')}
    ${c("learn", "مسارات التعلّم", "Learning paths", "دروس قصيرة بالترتيب، وأسئلة", "Short lessons in order, with checks", 'data-act="go" data-h="#learn"')}</div></section>`;
}
function exSearchResults(){
  const q = normAr(String(state.exQ || "").toLowerCase()); if (!q) return "";
  const hits = CONTENT.items.filter(it => normAr([it.title, it.summary, (it.tags || []).join(" "), it.body || ""].join(" ").toLowerCase()).includes(q)).slice(0, 30);
  return `<section class="ex-sec"><h2>${L(`نتايج «${esc(state.exQ)}»`, `Results for “${esc(state.exQ)}”`)} <span class="muted small">${hits.length}</span></h2>${hits.length ? `<div class="ex-list">${hits.map(exRow).join("")}</div>` : `<div class="empty">${L("مفيش نتايج. جرّب كلمة تانية.", "No results. Try another word.")}</div>`}
    <p class="small muted">${L("للبحث في آيات القرآن استخدم البحث في صفحة القرآن.", "To search the Quran itself, use search on the Quran page.")} <a href="#quran">${L("صفحة القرآن", "Quran page")}</a></p></section>`;
}
function viewExplore(){
  need("quran"); need("hadith"); need("adhkar"); needContent();
  if (state.exRead) return readerView();
  if (state.exShow) return `<button type="button" class="btn ghost" data-act="ex-unshow">${L("‹ رجوع", "‹ Back")}</button>` + (exGet(state.exShow) ? exCard(exGet(state.exShow)) : "");
  const p = exPrefs(), first = !Array.isArray(p.interests), head = `<div class="daybar"><div><h1>${L("استكشف", "Explore")}</h1><div class="sub">${L("حاجات مفيدة وممتعة لوقتك الفاضي. إنت اللي بتقرر تبدأ إمتى وتقف إمتى.", "Worthwhile, enjoyable things for your free time. You decide when to start and when to stop.")}</div></div>
    <div class="nav"><a class="btn" href="#learn">${L("تعلّم", "Learn")}</a><a class="btn" href="#library">${L("مكتبتي", "My library")}</a></div></div>`;
  if (exNightLocked()) return head + `<section class="card"><h2>${L("وقت النوم", "Bedtime")}</h2><p>${L("اخترت إن الاستكشاف يقفل من وقت النوم لحد الفجر.", "You chose to close Explore from bedtime until Fajr.")}</p><div class="row" style="gap:8px"><button class="btn" data-act="open-adhkar" data-n="أذكار النوم">${L("أذكار النوم", "Adhkar before sleep")}</button><button class="btn ghost" data-act="ex-unlock">${L("افتحه المرة دي", "Open it this time")}</button></div></section>`;
  if (first || state.exPickOpen) return head + interestsPicker(first);
  const loading = CONTENT.status !== "ready" && CONTENT.status !== "error" && !DATA.quran;
  if (loading) return head + `<div class="card"><div class="empty">${L("بنجهّز المحتوى…", "Getting things ready…")}</div></div>`;
  if (!state.exSet) exNewSet();
  const items = state.exSet.ids.map(exGet).filter(Boolean), calm = exCalm();
  const search = `<form class="ex-search" data-form="ex-search" role="search"><input type="search" name="q" value="${esc(state.exQ || "")}" placeholder="${L("دوّر على موضوع أو كلمة", "Search a topic or word")}" aria-label="${L("بحث في المحتوى", "Search content")}"><button class="btn">${L("بحث", "Search")}</button>${state.exQ ? `<button type="button" class="btn ghost" data-act="ex-q-clear">${L("مسح", "Clear")}</button>` : ""}</form>`;
  const note = CONTENT.status === "error" ? `<div class="banner">${L("تعذّر تحميل بعض المحتوى، فبنعرض المتاح بس. هيتحمّل لما النت يرجع.", "Some content couldn't load, so only what's available is shown. It loads when you're back online.")}</div>` : "";
  const calmNote = calm ? `<p class="small ex-calm-note">${L("🌙 وضع المساء: اختيارات أهدى.", "🌙 Evening mode: calmer picks.")} <button type="button" class="btn sm ghost" data-act="ex-calm-off">${L("اقفله", "Turn off")}</button></p>` : "";
  return head + note + exControls() + search + (state.exQ ? exSearchResults() : `${calmNote}<section class="ex-set" aria-label="${L("مجموعتك", "Your set")}">${items.length ? items.map(it => exCard(it)).join("") + exEnd()
    : `<section class="ex-end"><div class="ex-end-t">${L("شفت كل الجديد هنا", "You've seen everything new here")}</div><p>${L("جرّب موضوع تاني، أو وقت أطول، أو ابدأ من جديد.", "Try another topic, a longer time, or start fresh.")}</p><div class="row" style="gap:8px;justify-content:center"><button type="button" class="btn primary" data-act="ex-reset-session">${L("ابدأ من جديد", "Start fresh")}</button><button type="button" class="btn" data-act="ex-only" data-c="">${L("كل المواضيع", "All topics")}</button></div></section>`}</section>`)
    + exContinue() + exCollections() + exSettingsCard();
}
function exSettingsCard(){
  const p = exPrefs();
  return `<details class="card ex-settings" id="ex-settings" ${state.exSettingsOpen ? "open" : ""}><summary><b>${L("إعدادات الاستكشاف", "Explore settings")}</b></summary><div class="stack" style="gap:12px;margin-top:10px">
    <label class="row small" style="gap:8px" for="ex-level">${L("المستوى", "Level")} <select id="ex-level" data-change="ex-level">${[[1, "سهل", "Easy"], [2, "متوسط", "Medium"], [3, "متقدم", "Advanced"]].map(([v, a, e]) => `<option value="${v}" ${p.level === v ? "selected" : ""}>${L(a, e)}</option>`).join("")}</select></label>
    <label class="row small" style="gap:8px" for="ex-limit">${L("فكّرني بعد", "Remind me after")} <select id="ex-limit" data-change="ex-limit">${[0, 10, 15, 30, 45, 60].map(v => `<option value="${v}" ${p.limit === v ? "selected" : ""}>${v ? L(minsAr(v), `${v} min`) : L("من غير تذكير", "No reminder")}</option>`).join("")}</select></label>
    <label class="row small" style="gap:8px"><input type="checkbox" data-change="ex-calm" ${p.calm !== "off" ? "checked" : ""}> ${L("اختيارات أهدى بعد العشاء", "Calmer picks after Isha")}</label>
    <label class="row small" style="gap:8px"><input type="checkbox" data-change="ex-night" ${p.nightLock ? "checked" : ""}> ${L("اقفل الاستكشاف والجولة الهادية من وقت النوم لحد الفجر", "Close Explore and the calm round from bedtime until Fajr")}</label>
    <div class="row" style="gap:8px"><button type="button" class="btn sm ${state.armed === "ex-reset" ? "danger" : ""}" data-act="ex-reset">${state.armed === "ex-reset" ? L("متأكد؟ دوس تاني", "Sure? Tap again") : L("صفّر الاقتراحات", "Reset recommendations")}</button>
      <span class="small muted">${L("بيمسح «زي ده أكتر/أقل» والمواضيع المخفية. محفوظاتك وسجلك بيفضلوا.", "Clears more/less, not-interested and hidden topics. Saves and history stay.")}</span></div>
    <p class="small muted" style="margin:0">${L("كل ده محفوظ على جهازك بس، ومفيش أي تتبّع.", "All of this stays on your device. No tracking.")} ${CONTENT.version ? L(`نسخة المحتوى ${CONTENT.version}`, `Content version ${CONTENT.version}`) : ""}</p></div></details>`;
}

/* ---------- Learn ---------- */
function learnPaths(){ return CONTENT.paths.map(p => { const items = p.items.filter(id => CONTENT.byId[id]); return Object.assign({}, p, {items, done: items.filter(id => (libOf(id) || {}).st === "done").length, mins: Math.round(items.reduce((a, id) => a + (CONTENT.byId[id].estimatedDuration || 60), 0) / 60)}); }).filter(p => p.items.length); }
const dueItems = () => Object.entries(state.library || {}).filter(([id, r]) => r.due && r.due <= todayKey() && exGet(id) && EX_REVIEW.includes(exGet(id).type)).map(([id]) => exGet(id));
function pathView(p){
  const cur = state.exLesson && p.items.includes(state.exLesson) ? state.exLesson : p.items.find(id => (libOf(id) || {}).st !== "done") || p.items[p.items.length - 1], i = p.items.indexOf(cur);
  return `<button type="button" class="btn ghost" data-act="ex-path" data-p="">${L("‹ كل المسارات", "‹ All paths")}</button>
    <div class="daybar"><div><h1>${esc(p.title)}</h1><div class="sub">${esc(p.summary)}</div></div></div>
    <div class="bar" style="width:100%;margin-bottom:12px"><i style="width:${pct(p.done, p.items.length)}%"></i></div>
    <div class="path-grid"><ol class="path-list">${p.items.map((id, k) => { const it = CONTENT.byId[id], st = (libOf(id) || {}).st === "done";
      return `<li><button type="button" class="path-step ${id === cur ? "cur" : ""} ${st ? "done" : ""}" data-act="ex-lesson" data-id="${esc(id)}" ${id === cur ? 'aria-current="step"' : ""}><span class="n">${st ? "✓" : k + 1}</span><span ${exDir(it)}>${esc(it.title)}</span></button></li>`; }).join("")}</ol>
    <div class="path-lesson">${exCard(CONTENT.byId[cur], {lesson: true, noFeedback: true})}${CONTENT.byId[cur].type === "article" ? `<div class="ex-body reader-body" ${exDir(CONTENT.byId[cur])}>${exText(CONTENT.byId[cur].body)}</div>` : ""}
      <div class="row" style="gap:8px;margin-top:10px">${i > 0 ? `<button type="button" class="btn" data-act="ex-lesson" data-id="${esc(p.items[i - 1])}">${L("‹ اللي قبله", "‹ Previous")}</button>` : ""}${i < p.items.length - 1 ? `<button type="button" class="btn primary" data-act="ex-lesson" data-id="${esc(p.items[i + 1])}">${L("الدرس اللي بعده ›", "Next lesson ›")}</button>` : `<span class="chip good">${p.done === p.items.length ? L("خلصت المسار ✓ ما شاء الله", "Path complete ✓") : L("آخر درس", "Last lesson")}</span>`}</div></div></div>`;
}
function viewLearn(){
  needContent(); need("quran");
  if (state.exRead) return readerView();
  const paths = learnPaths(), cur = state.exPath && paths.find(p => p.id === state.exPath);
  if (cur) return pathView(cur);
  const due = dueItems(), going = paths.filter(p => p.done > 0 && p.done < p.items.length), s = S(), hifz = Object.keys(s.hifz || {}).length;
  const review = state.exReview ? `<section class="ex-sec"><h2>${L("مراجعة", "Review")} <button type="button" class="btn sm ghost" data-act="ex-review-end">${L("إنهاء", "End")}</button></h2>${state.exReview.map(exGet).filter(Boolean).map(it => exCard(it, {noFeedback: true})).join("")}</section>` : "";
  const pathCard = p => `<button type="button" class="path-card k-${esc(p.category)}" data-act="ex-path" data-p="${esc(p.id)}"><span class="ex-cat k-${esc(p.category)}">${esc(exCatL(p.category))}</span><b>${esc(p.title)}</b><span class="small">${esc(p.summary)}</span>
    <span class="small muted">${L(`${p.items.length} دروس · حوالي ${minsAr(p.mins)}`, `${p.items.length} lessons · about ${p.mins} min`)}</span><span class="bar"><i style="width:${pct(p.done, p.items.length)}%"></i></span><span class="btn sm ${p.done ? "" : "primary"}">${p.done === p.items.length ? L("راجعه", "Revisit") : p.done ? L("كمّل", "Continue") : L("ابدأ", "Start")}</span></button>`;
  const active = coursesArr().filter(c => (c.status || "active") === "active").length;
  return `<div class="daybar"><div><h1>${L("تعلّم", "Learn")}</h1><div class="sub">${L("دروس قصيرة بالترتيب، أسئلة تثبّت المعلومة، ومراجعة على فترات. خمس دقايق كفاية.", "Short lessons in order, questions that make it stick, and spaced review. Five minutes is enough.")}</div></div><div class="nav"><a class="btn" href="#explore">${L("استكشف", "Explore")}</a><a class="btn" href="#library">${L("مكتبتي", "My library")}</a></div></div>
    ${review || (due.length ? `<section class="card learn-due"><h2>${L(`عندك ${due.length} للمراجعة النهارده`, `${due.length} to review today`)}</h2><p class="small muted" style="margin:0 0 8px">${L("أسئلة جاوبتها قبل كده، راجعة في وقتها عشان المعلومة تثبت.", "Questions you answered before, back at the right time so they stick.")}</p><button type="button" class="btn primary" data-act="ex-review">${L("ابدأ المراجعة", "Start the review")}</button></section>` : "")}
    ${going.length ? `<section class="ex-sec"><h2>${L("كمّل مسارك", "Continue your path")}</h2><div class="path-cards">${going.map(pathCard).join("")}</div></section>` : ""}
    <section class="ex-sec"><h2>${L("مسارات التعلّم", "Learning paths")}</h2>${CONTENT.status === "ready" ? `<div class="path-cards">${paths.filter(p => !going.includes(p)).map(pathCard).join("") || `<div class="empty">${L("مفيش مسارات لسه.", "No paths yet.")}</div>`}</div>` : `<div class="empty">${CONTENT.status === "error" ? L("تعذّر تحميل المسارات. هتظهر لما النت يرجع.", "Couldn't load the paths. They appear when you're back online.") : L("بنحمّل المسارات…", "Loading paths…")}</div>`}</section>
    <section class="ex-sec"><h2>${L("خمس دقايق؟", "Five minutes?")}</h2><div class="ex-cols">
      <button type="button" class="ex-col c-puz" data-act="ex-preset" data-only="" data-intent="challenge" data-time="5"><b>${L("اختبر نفسك", "Test yourself")}</b><span>${L("أسئلة سريعة من اهتماماتك", "Quick questions from your interests")}</span></button>
      ${hifz ? `<button type="button" class="ex-col c-quran" data-act="ex-hifz"><b>${L("راجع حفظك", "Revise your hifz")}</b><span>${L("كمّل الآية من السور اللي بتحفظها", "Complete ayahs from the surahs you memorize")}</span></button>` : `<button type="button" class="ex-col c-quran" data-act="ex-preset" data-only="islam" data-intent="challenge" data-time="5"><b>${L("أسئلة من القرآن", "Quran questions")}</b><span>${L("من أي سورة؟ كام آية؟ كمّل الآية", "Which surah? How many ayahs? Complete it")}</span></button>`}
      <a class="ex-col c-learn" href="#deen-courses"><b>${L("دوراتك", "Your courses")}</b><span>${active ? L(`${active} دورة شغّالة`, `${active} active`) : L("تابع دورة من برّه التطبيق", "Track a course from outside the app")}</span></a></div></section>`;
}
/* hifz revision: "complete the ayah" from the surahs the person memorizes (quran.json text) */
function hifzSet(){
  if (!DATA.quran) return [];
  const r = rng(Date.now() % 1e9), h = Object.entries(S().hifz || {}).filter(([n, v]) => +v > 0), out = [];
  for (let g = 0; g < 40 && out.length < 5 && h.length; g++){ const [n, v] = pickR(r, h), s = +n, a = 1 + Math.floor(r() * Math.min(+v, AYAHS[s-1]));
    if (out.some(x => x.a === a && x.s === s)) continue; const it = islComplete(s, a); if (it) out.push(it); }
  return out;
}

/* ---------- Library ---------- */
function viewLibrary(){
  needContent(); need("quran"); need("hadith"); need("adhkar");
  if (state.exRead) return readerView();
  if (state.exShow) return `<button type="button" class="btn ghost" data-act="ex-unshow">${L("‹ رجوع", "‹ Back")}</button>` + (exGet(state.exShow) ? exCard(exGet(state.exShow)) : `<div class="empty">${L("العنصر ده مش متاح دلوقتي.", "This item isn't available right now.")}</div>`);
  const f = state.libTab || "saved", lib = Object.entries(state.library || {});
  const sel = {saved: ([, r]) => r.s, going: ([, r]) => r.st === "opened" || r.st === "progress", done: ([, r]) => r.st === "done", notes: ([, r]) => r.n, history: ([, r]) => r.st && r.st !== "seen"}[f] || (() => true);
  const rows = lib.filter(sel).sort((a, b) => (b[1].l || 0) - (a[1].l || 0)), shown = rows.map(([id]) => exGet(id)).filter(Boolean), missing = rows.length - shown.length;
  const tab = (k, a, e, n) => `<button type="button" class="ex-chip" data-act="lib-tab" data-k="${k}" aria-pressed="${f === k}">${L(a, e)}${n ? ` <span class="muted">${n}</span>` : ""}</button>`, cnt = fn => lib.filter(fn).length;
  return `<div class="daybar"><div><h1>${L("مكتبتي", "My library")}</h1><div class="sub">${L("اللي حفظته، واللي بتقرا فيه، واللي خلصته. محفوظ على جهازك وبيتنسخ مع النسخة الاحتياطية.", "What you saved, are reading and finished. Kept on your device and included in backups.")}</div></div><div class="nav"><a class="btn" href="#explore">${L("استكشف", "Explore")}</a><a class="btn" href="#learn">${L("تعلّم", "Learn")}</a></div></div>
    <div class="ex-chips" style="margin-bottom:12px">${tab("saved", "محفوظ", "Saved", cnt(([, r]) => r.s))}${tab("going", "بقرا فيه", "In progress", cnt(([, r]) => r.st === "opened" || r.st === "progress"))}${tab("done", "خلصته", "Finished", cnt(([, r]) => r.st === "done"))}${tab("notes", "ملاحظاتي", "Notes", cnt(([, r]) => r.n))}${tab("history", "السجل", "History", 0)}</div>
    ${shown.length ? `<div class="ex-list">${shown.map(exRow).join("")}</div>` : `<div class="empty">${f === "saved" ? L("لسه ما حفظتش حاجة. دوس ☆ على أي حاجة عجبتك في استكشف.", "Nothing saved yet. Tap ☆ on anything you like in Explore.") : L("مفيش حاجة هنا لسه.", "Nothing here yet.")}</div>`}
    ${missing > 0 ? `<p class="small muted">${L(`${missing} عنصر مش ظاهر لأن محتواه لسه بيتحمّل أو اتشال.`, `${missing} items aren't shown because their content is still loading or was removed.`)}</p>` : ""}
    ${f === "history" && rows.length ? `<button type="button" class="btn sm ${state.armed === "lib-clear" ? "danger" : "ghost"}" data-act="lib-clear">${state.armed === "lib-clear" ? L("متأكد؟ دوس تاني", "Sure? Tap again") : L("امسح السجل (المحفوظ والملاحظات بيفضلوا)", "Clear history (saves and notes stay)")}</button>` : ""}`;
}

/* ---------- Today: "got time? make it count" ---------- */
function discoverCard(){
  needContent();
  const go = (intent, ar, en, sub_ar, sub_en, extra) => `<button type="button" class="dc-go" data-act="ex-preset" data-intent="${intent}" data-only="${extra || ""}"><b>${L(ar, en)}</b><span>${L(sub_ar, sub_en)}</span></button>`;
  const lastRead = Object.entries(state.library || {}).filter(([id, r]) => (r.st === "opened" || r.st === "progress") && CONTENT.byId[id]).sort((a, b) => b[1].l - a[1].l)[0];
  const pth = learnPaths().find(p => p.done > 0 && p.done < p.items.length);
  const cont = pth ? `<button type="button" class="dc-go dc-cont" data-act="ex-path" data-p="${esc(pth.id)}"><b>${L("كمّل اللي بدأته", "Continue")}</b><span>${esc(pth.title)} · ${L(`${pth.done}/${pth.items.length}`, `${pth.done}/${pth.items.length}`)}</span></button>`
    : lastRead ? `<button type="button" class="dc-go dc-cont" data-act="ex-read" data-id="${esc(lastRead[0])}"><b>${L("كمّل اللي بدأته", "Continue")}</b><span>${esc(CONTENT.byId[lastRead[0]].title)}</span></button>`
    : `<a class="dc-go dc-cont" href="#learn"><b>${L("ابدأ مسار تعلّم", "Start a learning path")}</b><span>${L("دروس قصيرة بالترتيب", "Short lessons in order")}</span></a>`;
  return `<section class="card c12 discover" id="discover"><h2>${L("معاك وقت؟ خلّيه مفيد", "Got some time? Make it count")}</h2>
    <div class="dc-grid">${go("read", "اقرأ حاجة حلوة", "Read something good", "معلومة أو مقال", "A fact or an article")}${go("watch", "اتفرج على مقطع مفيد", "Watch a good clip", "مقاطع قصيرة", "Short clips", "video")}${go("learn", "اتعلم حاجة جديدة", "Learn something new", "من اهتماماتك", "From your interests")}${go("challenge", "حل تحدّي", "Take a challenge", "لغز أو سؤال", "A puzzle or a question")}${cont}${go("surprise", "فاجئني", "Surprise me", "تشكيلة متنوعة", "A varied mix")}</div>
    <div class="dc-foot small"><a href="#explore">${L("كل الاستكشاف ›", "All of Explore ›")}</a><a href="#pause">${L("أو دقيقة هدوء", "or a calm minute")}</a></div></section>`;
}
/* today's discoveries: its own card under Now, so the next action stays on the first screen */
function picksCard(){
  needContent(); const picks = todayDiscoveries(); if (!picks.length) return "";
  return `<section class="card c12 picks" id="picks"><h2>${L("اكتشافات النهارده", "Today's discoveries")}</h2><div class="dc-picks">${picks.map(it => exCard(it, {noFeedback: true})).join("")}</div></section>`;
}
/* two picks for the day, the same all day: one to interact with, one to read. Editorial packs only, so Today never loads the 1.4 MB Quran file. */
function todayDiscoveries(){
  if (CONTENT.status !== "ready") return [];
  const ctx = Object.assign(exCtx({seed: +todayKey().replace(/-/g, ""), minutes: 5, intent: null, only: null, exclude: []}), {history: {}}), prof = exProfile();
  const pool = CONTENT.items.filter(it => it.verificationStatus !== "needs-review" && it.type !== "article");
  const ranked = HayatiExplore.rank(pool, prof, ctx).map(x => x.it);
  const a = ranked.find(it => ["quiz", "truefalse", "puzzle", "code"].includes(it.type)), b = ranked.find(it => ["fact", "flashcard"].includes(it.type) && (!a || it.category !== a.category));
  return [a, b].filter(Boolean);
}

/* leaving Explore, Learn or the Library: keep how far an article was read, close single-item views */
function exLeave(){ closeReader(); state.exShow = null; state.exReview = null; state.exPickOpen = false; }

/* ---------- actions ---------- */
function exAnswer(it, correct){
  const cur = libOf(it.id) || {}, rv = EX_REVIEW.includes(it.type) ? HayatiExplore.review(cur, correct) : null;
  libTouch(it.id, "done", Object.assign({a: correct ? 1 : 0}, rv ? {box: rv.box, due: addDays(todayKey(), rv.days)} : {}));
  const live = document.getElementById("live"); if (live) live.textContent = correct ? L("إجابة صحيحة", "Correct") : L("إجابة غير صحيحة", "Not correct");
}
const exFind = id => exGet(id) || hifzSet().find(x => x.id === id) || (state.exReviewItems || []).find(x => x.id === id);
Object.assign(ACT, {
  "ex-time": el => { state.exTime = +el.dataset.v || 0; saveExPrefs({time: state.exTime}); exNewSet(); render(); },
  "ex-intent": el => { state.exIntent = el.dataset.v; saveExPrefs({intent: state.exIntent}); exNewSet(); render(); },
  "ex-only": el => { state.exOnly = el.dataset.c || null; state.exQ = ""; exNewSet(); render(); },
  "ex-preset": el => { state.exOnly = el.dataset.only || null; state.exIntent = el.dataset.intent || "surprise"; if (el.dataset.time) state.exTime = +el.dataset.time; state.exQ = ""; state.exShow = null; state.exRead = null;
    exNewSet(); if (state.view !== "explore") location.hash = "#explore"; else { render(); window.scrollTo(0, 0); } },
  "ex-next": () => { exNewSet(); render(); const s = document.querySelector(".ex-set"); if (s) s.scrollIntoView({block: "start"}); },
  "ex-reset-session": () => { state.exSession = null; exNewSet(); render(); },
  "ex-open": el => { const id = el.dataset.id, it = exFind(id); state.exOpen = state.exOpen || new Set(); state.exOpen.add(id); if (it && it.type === "ayah") need("tafsir"); if (it && !["flashcard"].includes(it.type)) libTouch(id, "opened"); render(); },
  "ex-hint": el => { state.exHint = state.exHint || new Set(); state.exHint.add(el.dataset.id); render(); },
  "ex-reveal": el => { const id = el.dataset.id; state.exOpen = state.exOpen || new Set(); state.exOpen.add(id); libTouch(id, "done"); render(); },
  "ex-ans": el => { const id = el.dataset.id, it = exFind(id); state.exAns = state.exAns || {}; if (!it || state.exAns[id] !== undefined) return; const i = +el.dataset.i; state.exAns[id] = i;
    const o = it.type === "truefalse" ? {answer: it.tf.answer ? 0 : 1} : it.type === "code" ? it.code : it.quiz; exAnswer(it, i === o.answer); render(); },
  "ex-grade": el => { const id = el.dataset.id, it = exFind(id); if (!it) return; state.exAns = state.exAns || {}; state.exAns[id] = el.dataset.v === "1"; exAnswer(it, el.dataset.v === "1"); render(); },
  "ex-play": el => { if (!navigator.onLine) return; state.exPlay = el.dataset.id; libTouch(el.dataset.id, "opened"); const v = el.dataset.id.slice(4), s = S(); if (!(s.vSeen || []).includes(v)) saveSettings({vSeen: (s.vSeen || []).concat([v]).slice(-400)}); render(); },
  "ex-save": el => { const id = el.dataset.id, cur = libOf(id) || {}; libSet(id, {s: !cur.s, st: cur.st || "seen", v: cur.v || 0}); toast(cur.s ? L("اتشال من المحفوظات", "Removed from saved") : L("اتحفظ في مكتبتك ★", "Saved to your library ★")); },
  "ex-why": el => { state.exWhy = state.exWhy === el.dataset.id ? null : el.dataset.id; state.exMenu = null; render(); },
  "ex-menu": el => { state.exMenu = state.exMenu === el.dataset.id ? null : el.dataset.id; state.exWhy = null; render(); },
  "ex-fb": el => { const it = exFind(el.dataset.id); if (!it) return; const k = el.dataset.k, p = HayatiExplore.feedback(exPrefs(), it, k);
    saveExPrefs({cats: p.cats, tags: p.tags, no: p.no || exPrefs().no, hidden: p.hidden || exPrefs().hidden}); state.exMenu = null;
    toast(k === "more" ? L("تمام، هنجيبلك حاجات زي دي أكتر.", "Got it: more like this.") : k === "less" ? L("تمام، هتشوف من النوع ده أقل.", "Got it: less like this.") : k === "no" ? L("مش هيظهر تاني.", "It won't show again.") : L(`«${exCatL(it.category)}» اتخبّى. ترجّعه من اهتماماتك.`, `“${exCatL(it.category)}” is hidden. Bring it back in your interests.`));
    if (k === "no" || k === "hide"){ if (state.exSet) state.exSet.ids = state.exSet.ids.filter(id => k === "no" ? id !== it.id : (exGet(id) || {}).category !== it.category); } render(); },
  "ex-interests": () => { state.exPickOpen = true; state.exPick = null; render(); window.scrollTo(0, 0); },
  "ex-pick": el => { const c = el.dataset.c, cur = state.exPick || (Array.isArray(exPrefs().interests) ? exPrefs().interests.slice() : EX_DEFAULT.slice()); state.exPick = cur.includes(c) ? cur.filter(x => x !== c) : cur.concat([c]); render(); },
  "ex-pick-save": () => { const cur = state.exPick || (Array.isArray(exPrefs().interests) ? exPrefs().interests : EX_DEFAULT); const ints = cur.length ? cur : EX_DEFAULT;
    saveExPrefs({interests: ints, hidden: (exPrefs().hidden || []).filter(c => !ints.includes(c))}); state.exPick = null; state.exPickOpen = false; state.exOnly = null; exNewSet(); render(); },
  "ex-pick-close": () => { state.exPick = null; state.exPickOpen = false; render(); },
  "ex-read": el => { state.exRead = el.dataset.id; readMax = 0; libTouch(el.dataset.id, "opened"); if (!["explore", "learn", "library"].includes(state.view)) location.hash = "#explore"; else render(); window.scrollTo(0, 0); },
  "ex-close": () => { closeReader(); render(); },
  "ex-done": el => { const id = el.dataset.id; libTouch(id, "done", {p: 100}); toast(L("ما شاء الله ✓", "Well done ✓")); render(); },
  "ex-show": el => { const it = exGet(el.dataset.id); if (!it) return; if (it.type === "article"){ state.exRead = it.id; readMax = 0; libTouch(it.id, "opened"); } else state.exShow = it.id; render(); window.scrollTo(0, 0); },
  "ex-unshow": () => { state.exShow = null; render(); },
  "ex-q-clear": () => { state.exQ = ""; render(); },
  "ex-calm-off": () => { saveExPrefs({calm: "off"}); exNewSet(); render(); },
  "ex-unlock": () => { state.exUnlocked = true; saveExPrefs({nightLock: false}); toast(L("الاستكشاف مفتوح. ترجّع القفل من الإعدادات.", "Explore is open. Turn the lock back on in settings.")); render(); },
  "ex-reset": () => { if (!arm("ex-reset")) return; saveExPrefs({cats: {}, tags: {}, no: [], hidden: []}); state.armed = null; exNewSet(); toast(L("الاقتراحات رجعت من الأول.", "Recommendations reset.")); render(); },
  "ex-path": el => { state.exPath = el.dataset.p || null; state.exLesson = null; state.exRead = null; if (state.view !== "learn") location.hash = "#learn"; else { render(); window.scrollTo(0, 0); } },
  "ex-lesson": el => { state.exLesson = el.dataset.id; const it = CONTENT.byId[el.dataset.id]; if (it && ["fact", "article"].includes(it.type)) libTouch(it.id, "opened"); render(); const l = document.querySelector(".path-lesson"); if (l && innerWidth < 760) l.scrollIntoView({block: "start"}); },
  "ex-review": () => { const items = dueItems().slice(0, 12); state.exReviewItems = items; state.exReview = items.map(x => x.id); state.exAns = {}; state.exOpen = new Set(); render(); },
  "ex-review-end": () => { state.exReview = null; render(); },
  "ex-hifz": () => { const items = hifzSet(); state.exReviewItems = items; state.exReview = items.map(x => x.id); state.exAns = {}; render(); },
  "lib-tab": el => { state.libTab = el.dataset.k; render(); },
  "lib-clear": () => { if (!arm("lib-clear")) return; for (const [id, r] of Object.entries(state.library || {})){ if (r.s || r.n) put("library/" + id, {s: r.s, n: r.n, st: r.st === "done" ? "done" : "seen", f: r.f, l: r.l, v: 0}); else put("library/" + id, null); } state.armed = null; toast(L("السجل اتمسح.", "History cleared.")); },
  "q-go-page": el => { goMushaf(+el.dataset.p || 1); },
  "go": el => { location.hash = el.dataset.h; }
});
Object.assign(CHANGE, {
  "ex-note": el => { const v = el.value.slice(0, 2000); libSet(el.dataset.id, {n: v || undefined}); },
  "ex-level": el => { saveExPrefs({level: clamp(+el.value, 1, 3)}); exNewSet(); render(); },
  "ex-limit": el => { saveExPrefs({limit: clamp(+el.value, 0, 240)}); },
  "ex-calm": el => { saveExPrefs({calm: el.checked ? "auto" : "off"}); exNewSet(); render(); },
  "ex-night": el => { saveExPrefs({nightLock: el.checked}); }
});
Object.assign(FORMS, {
  "ex-search": (f) => { state.exQ = String(new FormData(f).get("q") || "").trim().slice(0, 80); render(); }
});
Object.assign(VIEWS, {explore: () => viewExplore(), learn: () => viewLearn(), library: () => viewLibrary()});
