/* Explore (استكشف), Learn (تعلّم) and the Library (مكتبتي). Loaded after today.js; shares the global scope.
   Content: editorial packs from content/ (docs/evolution-3.0/CONTENT_ARCHITECTURE.md) plus items built on the device from the
   verified Quran, tafsir, hadith and adhkar files. Ranking is in js/explore-engine.js (pure). The person decides when to start
   and stop: every collection is finite, a new one starts only when they ask, nothing loads or plays by itself.
   Storage: state.library[itemId] = {s: saved, st: seen|opened|progress|done, f/l: first/last ms, v: visits, p: % read, a: last answer right,
   box/due: spaced-repetition box and next review day, n: note, sn: when a saved item was really seen (.29), wg: an interactive widget's
   progress (js/widgets.js)}. Preferences: settings.explore. */

const EX_CATS = [["islam","إسلاميات","Islam"],["programming","برمجة","Programming"],["tech","تكنولوجيا","Technology"],["arabic","اللغة العربية","Arabic"],["science","علوم","Science"],
  ["health","صحة","Health"],["history","تاريخ","History"],["geography","جغرافيا","Geography"],["general","معلومات عامة","General knowledge"],["personal","تطوير الذات","Personal growth"],
  ["family","الأسرة والعلاقات","Family & relationships"],["career","الشغل والتطور المهني","Work & career"],
  ["finance","فلوس","Money"],["logic","ألغاز ومنطق","Puzzles & logic"],["language","إنجليزي","English"],["video","مقاطع","Clips"]];
/* the interest picker starts empty: nothing is chosen for the person. He picks his own topics on
   the first visit, and from then on the same screen is the place he edits them. */
const EX_DEFAULT = [];
const EX_TIMES = [[1,"دقيقة","1 min"],[5,"5 دقايق","5 min"],[10,"10","10 min"],[15,"15","15 min"],[30,"30","30 min"],[0,"براحتي","Any"]];
const EX_INTENTS = [["surprise","فاجئني","Surprise me"],["learn","أتعلم","Learn"],["relax","أرتاح","Relax"],["interesting","حاجة مثيرة","Interesting"],["read","أقرأ","Read"],["watch","أتفرج","Watch"],["challenge","تحدّي","Challenge"]];
const EX_TYPE = {fact:["معلومة","Fact"], article:["مقال","Article"], quiz:["سؤال","Question"], truefalse:["صح ولا غلط؟","True or false?"], flashcard:["بطاقة","Flashcard"], puzzle:["لغز","Puzzle"],
  code:["كود","Code"], video:["مقطع","Clip"], ayah:["آية وتفسيرها","Ayah and tafsir"], hadith:["حديث","Hadith"], dhikr:["ذكر","Dhikr"], qquiz:["سؤال من القرآن","Quran question"], interactive:["شرح تفاعلي","Interactive"]};
const EX_REVIEW = ["quiz", "truefalse", "flashcard", "code", "qquiz"];
/* answers, opened cards and hints live for the session only; what matters is stored in the library */
state.exAns = {}; state.exOpen = new Set(); state.exHint = new Set();
const exCatL = c => { const x = EX_CATS.find(y => y[0] === c); return x ? L(x[1], x[2]) : c; };
/* Arabic minute counts: دقيقة، دقيقتين، 3–10 دقايق، 11+ دقيقة */
const minsAr = n => n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? `${n} دقايق` : `${n} دقيقة`;
const exDur = s => !(s > 0) ? L("المدة مش معروفة", "length unknown") : s < 60 ? L("أقل من دقيقة", "under 1 min") : L(`${Math.round(s / 60)} د`, `${Math.round(s / 60)} min`);
const exInl = s => esc(s).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
function exText(t){
  return String(t || "").split(/\n\n+/).filter(p => p.trim()).map(p => { const lines = p.split("\n");
    return lines.every(l => /^- /.test(l)) ? `<ul>${lines.map(l => `<li>${exInl(l.slice(2))}</li>`).join("")}</ul>` : `<p>${lines.map(exInl).join("<br>")}</p>`; }).join("");
}
/* content in Arabic stays right-to-left inside the English interface */
const exDir = it => it.language === "en" ? 'lang="en" dir="ltr"' : 'lang="ar" dir="rtl"';

/* content loading lives in js/content-store.js (CONTENT, FEATURED, needContent, needFeatured, contentRetry) */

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
  return Object.assign({}, ISL_BASE, {id: `isl-ayah-${s}-${a}`, type: "ayah", s, a, b, tags: ["quran", "tafsir"], knowledge: Array.from({length: b - a + 1}, (_, j) => `q:${s}:${a + j}`), estimatedDuration: 40 + 20 * (b - a), title: `سورة ${SURAH_AR[s-1]} · ${a}${b > a ? "–" + b : ""}`, summary: Q[s-1].a[a-1].slice(0, 120), source: L(`مصحف المدينة (tanzil.net) · ${TAFSIR_CREDIT.ar}`, `Madinah mushaf text (tanzil.net) · ${TAFSIR_CREDIT.en}`)});
}
function islHadith(x){
  return x && Object.assign({}, ISL_BASE, {id: `isl-hadith-${x[0]}`, type: "hadith", n: x[0], t: x[2], ref: x[3], tags: ["hadith", "riyad"], knowledge: [`h:${x[0]}`], estimatedDuration: Math.max(30, Math.round(x[2].length / 5)), title: `رياض الصالحين (${x[0]})`, summary: x[2].slice(0, 120), source: `رياض الصالحين (${x[0]}) · ${x[3]}`});
}
function islDhikr(ci, ii){
  const c = DATA.adhkar && DATA.adhkar.cats[ci], it = c && c.i[ii]; if (!it) return null;
  return Object.assign({}, ISL_BASE, {id: `isl-dhikr-${ci}-${ii}`, type: "dhikr", c: c.c, t: it.t, tags: ["dhikr"], knowledge: [`d:${Math.floor(HayatiExplore.hash01(1, it.t) * 1e9)}`], estimatedDuration: 30, title: c.c, summary: it.t.slice(0, 120), source: `حصن المسلم · ${c.c}`});
}
function islWhich(s, a){
  const Q = DATA.quran && DATA.quran.s, t = Q && Q[s-1] && Q[s-1].a[a-1]; if (!t) return null;
  const id = `isl-qq-which-${s}-${a}`, r = idRng(id), opts = shuffleR(r, [s].concat(shuffleR(r, Array.from({length: 114}, (_, j) => j + 1).filter(x => x !== s)).slice(0, 3)));
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "which", s, a, tags: ["quran", "surah"], knowledge: [`q:${s}:${a}`], estimatedDuration: 35, title: `من أي سورة؟ (${a})`, summary: t.slice(0, 100),
    quiz: {q: t, options: opts.map(x => "سورة " + SURAH_AR[x-1]), answer: opts.indexOf(s)}, source: "مصحف المدينة (tanzil.net)"});
}
function islComplete(s, a){
  const Q = DATA.quran && DATA.quran.s, sur = Q && Q[s-1], t = sur && sur.a[a-1]; if (!t) return null;
  const w = qWords(t); if (w.length < 6) return null;
  const others = sur.a.map((x, j) => [j + 1, qWords(x)]).filter(x => x[0] !== a && x[1].length >= 6); if (others.length < 2) return null;
  const id = `isl-qq-complete-${s}-${a}`, r = idRng(id), tail = ws => ws.slice(Math.ceil(ws.length / 2)).join(" "), head = w.slice(0, Math.ceil(w.length / 2)).join(" ");
  const opts = shuffleR(r, [tail(w)].concat(shuffleR(r, others).slice(0, 2).map(x => tail(x[1]))));
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "complete", s, a, tags: ["quran", "hifz"], knowledge: [`q:${s}:${a}`], difficulty: 2, estimatedDuration: 40, title: `أكمل الآية · سورة ${SURAH_AR[s-1]}`, summary: head,
    quiz: {q: head + " …", options: opts, answer: opts.indexOf(tail(w))}, source: "مصحف المدينة (tanzil.net)"});
}
/* A hadith question built from the hadith text itself: half of it is shown and the other half has to be recognised among
   three other endings. Nothing here is metadata: the person read this hadith in Explore, and the answer is the wording they
   read. (The book-of-Riyad question that used to live here is gone: nobody carries the book divisions in their head, and
   answering it proved nothing about what was read. Owner decision, 2026-12-10: «لا مش عايز أسئلة زي دي ... عايزين سؤال
   أسهل، وسؤال يكون عدا على المستخدم قبل كدة في استكشف».) */
function islHadithComplete(n){
  const H = DATA.hadith && DATA.hadith.h; if (!H) return null;
  const x = H.find(y => +y[0] === +n); if (!x) return null;
  const w = qWords(x[2]); if (w.length < 10) return null;
  const cut = Math.ceil(w.length / 2), head = w.slice(0, cut).join(" "), tail = w.slice(cut).join(" ");
  const others = H.filter(y => +y[0] !== +n).map(y => qWords(y[2])).filter(o => o.length >= 10 && Math.abs(o.length - w.length) <= 10).slice(0, 60);
  if (others.length < 2) return null;
  const id = `isl-hq-complete-${n}`, r = idRng(id);
  const opts = shuffleR(r, [tail].concat(shuffleR(r, others).slice(0, 3).map(o => o.slice(Math.ceil(o.length / 2)).join(" "))));
  return Object.assign({}, ISL_BASE, {id, type: "qquiz", qk: "hcomplete", n: +n, tags: ["hadith", "riyad"], knowledge: [`h:${n}`], estimatedDuration: 45,
    title: `كمّل الحديث · رياض الصالحين (${n})`, summary: head,
    quiz: {q: head + " …", options: opts, answer: opts.indexOf(tail), explain: `رياض الصالحين (${n}) · ${x[3]}`},
    source: `رياض الصالحين (${n}) · ${x[3]}`});
}
function islamicById(id){
  let m;
  if ((m = /^isl-ayah-(\d+)-(\d+)$/.exec(id))) return islAyah(+m[1], +m[2]);
  if ((m = /^isl-hadith-(\d+)$/.exec(id))) return DATA.hadith ? islHadith(DATA.hadith.h.find(x => +x[0] === +m[1])) : null;
  if ((m = /^isl-dhikr-(\d+)-(\d+)$/.exec(id))) return islDhikr(+m[1], +m[2]);
  if ((m = /^isl-qq-which-(\d+)-(\d+)$/.exec(id))) return islWhich(+m[1], +m[2]);
  if ((m = /^isl-qq-complete-(\d+)-(\d+)$/.exec(id))) return islComplete(+m[1], +m[2]);
  if ((m = /^isl-hq-complete-(\d+)$/.exec(id))) return islHadithComplete(+m[1]);
  return null;
}
/* ---------- the corpus (owner decision, 2026-12-10: Explore may not run out) ----------
   The bundled files hold 6,236 ayahs with their tafsir, 1,335 hadith and 267 adhkar, and every one of them is reachable:
     - in a set: islamicItems() draws all three sections, the whole Quran among them, in a rotation that moves with the date,
       one batch at a time, and
       ex-grow opens the next batch when a set runs dry, so the pool grows to the whole corpus instead of stopping at a
       fixed daily sample;
     - in order: corpusItem() walks one section in its own sequence (mushaf order for the Quran, Riyad order for hadith,
       category order for adhkar); the hadith page (#hadith, under worship) pages through Riyad al-Salihin with it;
     - in challenges: myQuestions() builds the questions from the items this person has already passed through, each tied to
     its ayah or hadith and answerable from the text they read.
   Ids are computed up front; a card is built by islamicById() only when it is shown, so nothing is built twice. */
const EX_ISL_BATCH = 600;
let ISL = {key: null, items: [], byId: {}, order: null, open: 1};
const QURAN_TOTAL = () => AYAHS.reduce((a, b) => a + b, 0);
/* a global ayah number (1..6236) in the bundled order: the same numbering js/quran-core.js uses */
function ayahAt(g){ for (let s = 1; s <= 114; s++){ if (g <= AYAHS[s - 1]) return [s, g]; g -= AYAHS[s - 1]; } return null; }
const ayahNo = (s, a) => AYAHS.slice(0, s - 1).reduce((x, y) => x + y, a);
const corpusJuz = g => { const J = typeof HayatiQuran !== "undefined" ? HayatiQuran.JUZ_START : []; let j = 1; for (let k = 0; k < J.length; k++) if (J[k] <= g) j = k + 1; return j; };
function islCorpusIds(){
  /* The three sections are woven together in proportion, not concatenated: a batch of 600 is drawn from one ring, and a ring
     that put the whole Quran first meant a person could read 600 ayahs before meeting a single hadith (the failure the
     explore suite caught). Woven, any window carries its share of each: about 477 ayahs, 102 hadith and 20 adhkar. */
  const ay = [], hd = [], dk = [], total = QURAN_TOTAL();
  /* the whole Quran is in the ring (owner, 2026-12-13: the ayah share goes back to what it was). A hand-picked list of 90
     short ayahs stood here for one commit and made ayahs 5% of every set; the weaving below was never the problem, the pool
     was. tests/e2e/ayah-pool.js holds both the pool and the share. */
  if (DATA.quran) for (let g = 1; g <= total; g++){ const p = ayahAt(g); if (p) ay.push(`isl-ayah-${p[0]}-${p[1]}`); }
  if (DATA.hadith) DATA.hadith.h.forEach(x => hd.push(`isl-hadith-${x[0]}`));
  if (DATA.adhkar) DATA.adhkar.cats.forEach((c, ci) => c.i.forEach((x, ii) => dk.push(`isl-dhikr-${ci}-${ii}`)));
  const all = ay.length + hd.length + dk.length, out = [];
  let i = 0, j = 0, k = 0;
  /* Bresenham over the three: at every position take the section that is furthest behind its own share */
  while (out.length < all){
    const n = out.length + 1;
    const due = (have, len) => len > have && (have + 0.5) / len <= n / all;
    if (due(i, ay.length)) out.push(ay[i++]);
    else if (due(j, hd.length)) out.push(hd[j++]);
    else if (due(k, dk.length)) out.push(dk[k++]);
    else if (i < ay.length) out.push(ay[i++]);
    else if (j < hd.length) out.push(hd[j++]);
    else if (k < dk.length) out.push(dk[k++]);
    else break;
  }
  return out;
}
/* the corpus in the order a set draws from it: rotated by the date, so a new day starts somewhere new, and the person's own
   favourite ayahs always first. The whole corpus is one ring; growing the pool walks forward along it. */
function islOrder(){
  const key = todayKey() + (DATA.quran ? "q" : "") + (DATA.hadith ? "h" : "") + (DATA.adhkar ? "a" : "");
  if (ISL.order && ISL.order.key === key) return ISL.order.ids;
  const ids = islCorpusIds(), n = ids.length, shift = n ? (+todayKey().replace(/-/g, "")) % n : 0;
  const rot = ids.slice(shift).concat(ids.slice(0, shift));
  const fav = (S().favAyahs || []).map(([s, a]) => `isl-ayah-${s}-${a}`).filter(id => rot.includes(id));
  const out = fav.concat(rot.filter(id => !fav.includes(id)));
  ISL.order = {key, ids: out};
  return out;
}
function islamicItems(){
  if (!DATA.quran) return [];
  const order = islOrder(), key = order.key + "#" + ISL.open;
  if (ISL.key === key) return ISL.items;
  const take = Math.min(order.length, EX_ISL_BATCH * ISL.open), items = [];
  /* the batch strides across the whole ring instead of taking a contiguous run of it: today's rotation put a 600-item run
     entirely inside the Quran (575 ayahs and 25 adhkar, no hadith at all), so a set could not offer a hadith until the pool
     had grown past the Quran. The stride keeps every section in the pool from the first batch, and the step falls to 1 as the
     pool grows, so the whole corpus is still reached. */
  const step = Math.max(1, Math.floor(order.length / take));
  for (let i = 0; i < take; i++){ const it = islamicById(order[i * step]); if (it) items.push(it); }
  ISL = Object.assign(ISL, {key, items, byId: Object.fromEntries(items.map(x => [x.id, x]))});
  return items;
}
/* how many corpus items are still outside the pool (0 means the whole corpus is in it) */
function islLeft(){ const n = islOrder().length; return Math.max(0, n - EX_ISL_BATCH * ISL.open); }
function islGrow(){ if (!islLeft()) return false; ISL.open++; islamicItems(); return true; }
/* one section of the corpus, in order, for the browser: 0-based position in, item out */
function dhikrAt(i){ let k = i; const cats = DATA.adhkar ? DATA.adhkar.cats : []; for (let ci = 0; ci < cats.length; ci++){ if (k < cats[ci].i.length) return [ci, k]; k -= cats[ci].i.length; } return null; }
function corpusCount(sec){
  if (sec === "hadith") return DATA.hadith ? DATA.hadith.h.length : 0;
  if (sec === "adhkar") return DATA.adhkar ? DATA.adhkar.cats.reduce((s, c) => s + c.i.length, 0) : 0;
  return DATA.quran ? QURAN_TOTAL() : 0;
}
function corpusItem(sec, i){
  if (i < 0 || i >= corpusCount(sec)) return null;
  if (sec === "hadith") return islHadith(DATA.hadith.h[i]);
  if (sec === "adhkar"){ const p = dhikrAt(i); return p ? islDhikr(p[0], p[1]) : null; }
  const p = ayahAt(i + 1); return p ? islAyah(p[0], p[1]) : null;
}
function corpusPage(sec, off, n){ const out = [], end = Math.min(off + n, corpusCount(sec)); for (let i = off; i < end; i++){ const it = corpusItem(sec, i); if (it) out.push(it); } return out; }
function corpusWhere(sec, i){
  if (sec === "hadith"){ const x = DATA.hadith.h[i]; return L(`الحديث ${(i + 1)} من ${(corpusCount("hadith"))} · ${x[1]}`, `Hadith ${i + 1} of ${corpusCount("hadith")} · ${x[1]}`); }
  if (sec === "adhkar"){ const p = dhikrAt(i), c = DATA.adhkar.cats[p[0]]; return L(`${c.c} · ${(p[1] + 1)} من ${c.i.length}`, `${c.c} · ${p[1] + 1} of ${c.i.length}`); }
  const [s, a] = ayahAt(i + 1);
  return L(`سورة ${SURAH_AR[s - 1]} · ${a} · الجزء ${(corpusJuz(i + 1))}`, `${SURAH_TR[s - 1]} ${s}:${a} · Juz ${corpusJuz(i + 1)}`);
}
/* ---------- the questions generated from the corpus (challenges) ----------
   Every question is built from the same verified text and its answer is checkable: the ayah opens in the mushaf, and a hadith
   question shows the hadith, its book and its reference with the answer. Nothing here is typed by hand. */
/* ---------- the questions the person can be asked ----------
   Only about an item they have already passed through in Explore (owner decision, 2026-12-10: «سؤال يكون عدا على المستخدم
   قبل كدة في استكشف»). That is what makes the answer fair, and it is why the count on the tile is the person's own history
   and not the size of the corpus. A bookmark is not a sighting: only a card that was seen, opened or finished counts. */
const sighted = rec => !!rec && (rec.st === "seen" || rec.st === "opened" || rec.st === "done" || !!rec.v || !!rec.l);
let MYQ = {key: "", quran: [], hadith: []};
function myQuestions(kind){
  const src = questionSource(), lib = state.library || {};
  const key = (state.libVer || 0) + "#" + src.ids.length + "#" + (src.fresh ? "f" : "h") + "#" + kind;
  if (MYQ.key === key) return MYQ[kind === "hadith" ? "hadith" : "quran"];
  const quran = [], hadith = [];
  for (const id of src.ids){
    if (!src.fresh && !sighted(lib[id])) continue;
    let m;
    if ((m = /^isl-ayah-(\d+)-(\d+)$/.exec(id))){ const w = islWhich(+m[1], +m[2]); if (w) quran.push(w); const c = islComplete(+m[1], +m[2]); if (c) quran.push(c); }
    else if ((m = /^isl-hadith-(\d+)$/.exec(id))){ const h = islHadithComplete(+m[1]); if (h) hadith.push(h); }
  }
  MYQ = {key, quran, hadith};
  return kind === "hadith" ? hadith : quran;
}
/* What a challenge may draw from. First the person's own sightings in Explore; on a fresh install (nothing seen yet) the
   cards of the set he was just shown, which is the honest fallback: those are on his screen, so they are the things he has
   been through. Never a random slice of the corpus. */
function questionSource(){
  const seen = Object.keys(state.library || {}).filter(id => sighted(state.library[id]) && /^isl-(ayah|hadith)-/.test(id));
  if (seen.length) return { ids: seen, fresh: false };
  const ids = ((state.exSet && state.exSet.ids) || []).filter(id => /^isl-(ayah|hadith)-/.test(id));
  return { ids, fresh: true };
}
/* A question is worth more when the card was opened or finished than when it was only on screen, and more when it was
   touched recently. The weight only decides the order of the draw; every item stays reachable. */
function questionWeight(id){
  const rec = (state.library || {})[id] || {}, strong = rec.st === "opened" || rec.st === "done";
  const at = [rec.c, rec.l].find(x => typeof x === "number" && x > 1e11) || 0;
  const fresh = at && (Date.now() - at) < 3 * 864e5;
  return (strong ? 2 : 1) + (fresh ? 1 : 0);
}
/* how much the corpus could supply per family, for the audit (not what this person can be asked) */
function questionCapacity(){
  const complete = [], Q = DATA.quran ? DATA.quran.s : [];
  for (let s2 = 1; s2 <= Q.length; s2++){ const long = Q[s2 - 1].a.map((t, j) => [j + 1, qWords(t).length]).filter(x => x[1] >= 6); if (long.length < 3) continue; long.forEach(x => complete.push([s2, x[0]])); }
  const H = DATA.hadith ? DATA.hadith.h : [];
  const hc = H.filter(x => qWords(x[2]).length >= 10).length;
  return { which: DATA.quran ? QURAN_TOTAL() : 0, complete: complete.length, hcomplete: hc, hadith: H.length };
}
/* The owner's own clips (settings.videos). Adding a clip is the owner's approval of it (owner decision, 2026-12-05: he is
   never asked to approve clips one by one), so every own clip carries an approved record for HayatiExplore.videoAllowed;
   older entries saved with the old checklist (x.rv) keep its date, older ones saved without it play too. Their length was
   never measured, so it stays unknown (null). Catalog clips come only from the videos package. */
function ownVideoItems(){
  return (S().videos || []).filter(x => x && /^[\w-]{11}$/.test(x.v)).map(x => { const at = (x.rv && typeof x.rv === "object" && x.rv.at) || x.at || "2026-12-05";
    return {id: `vid-${x.v}`, type: "video", category: "video", language: "ar", tags: ["mine"], difficulty: 1, estimatedDuration: null, verificationStatus: "curated", publicationStatus: "published",
      title: x.t || L("مقطع من مقاطعك", "One of your clips"), summary: "", offlineAvailable: false, relatedItems: [],
      video: Object.assign({youtube: x.v, channel: L("من مقاطعك", "From your clips"), speaker: "mine", topic: "mine", reviewStatus: "approved", reviewedAt: at, reviewedBy: "owner"},
        Object.fromEntries(HayatiExplore.VIDEO_POLICY.checks.map(k => [k, true])))}; });
}
function videoItems(){
  const pkg = new Set(CONTENT.items.filter(it => it.type === "video").map(it => it.video && it.video.youtube));
  return ownVideoItems().filter(it => !pkg.has(it.video.youtube));
}
/* Every way to reach an item goes through HayatiExplore.isContentPublishable (js/explore-engine.js):
   discover mode (sets, search, Today, related, Learn) shows published items only; direct mode (saved items, history,
   links, notes) also opens archived ones, so nothing the person saved disappears. Drafts, review and rejected never show. */
const exOk = (it, mode) => !!it && HayatiExplore.isContentPublishable(it, {mode: mode || "discover"});
/* every published item, from the packages, the corpus and the clips. Memoised on what it is built from: it is asked for
   several times per render, and the corpus pool is a few hundred items now instead of a few dozen. */
let EX_ALL = {key: "", items: []};
function exAll(){
  /* the on-device corpus is in the pool, so a file that has not arrived yet is part of the key: without it the empty
     pool computed before quran.json landed was cached under the same key and returned forever, and a person whose content
     failed to load got no cards at all instead of the Quran, hadith and adhkar that ship with the app. */
  const key = [CONTENT.status, CONTENT.items.length, !!DATA.quran, !!DATA.hadith, !!DATA.adhkar, ISL.key, (state.library && state.libVer) || 0, (S().videos || []).length].join("|");
  if (EX_ALL.key === key) return EX_ALL.items;
  const items = CONTENT.items.concat(islamicItems(), videoItems()).filter(it => exOk(it));
  EX_ALL = {key, items};
  return items;
}
/* the text each type carries when it is shared (#91): one builder per surface, one link form, and the words around the
   item follow the app's language. The ayah carries its own text, because the receiver has to be able to read it without
   opening anything; the tafsir stays out, since it would bury the ayah. The quiz carries no answer until the person has
   answered it themselves, so a share cannot spoil the question. Nothing about the sender is claimed: no "I watched", no
   framing the item does not already carry. */
const exPlain = s => String(s == null ? "" : s).replace(/`/g, "");
function exShareLabel(it){
  return it.type === "ayah" ? L("شارك الآية", "Share the ayah") : it.type === "video" ? L("شارك المقطع", "Share the clip")
    : it.type === "hadith" ? L("شارك الحديث", "Share the hadith") : it.type === "dhikr" ? L("شارك الذكر", "Share the dhikr")
    : it.type === "quiz" || it.type === "qquiz" ? L("شارك السؤال", "Share the question") : L("شارك المعلومة", "Share the fact");
}
function exShareText(it){
  if (!it) return "";
  const link = location.origin + location.pathname + "#item/" + encodeURIComponent(it.id);
  if (it.type === "ayah" && DATA.quran && DATA.quran.s[it.s-1]){
    const Q = DATA.quran.s[it.s-1], text = Q.a.slice(it.a-1, it.b).join(" ");
    const ref = L(`سورة ${SURAH_AR[it.s-1]} · ${it.a}${it.b > it.a ? "–" + it.b : ""}`, `${SURAH_TR[it.s-1]} ${it.s}:${it.a}${it.b > it.a ? "–" + it.b : ""}`);
    const mushaf = location.origin + location.pathname + `#mushaf/${it.s}/${it.a}`;
    return `﴿${text}﴾\n[${ref}]\n${mushaf}`;
  }
  /* the clip: its approved title, who it is by, how long it runs, and the way back to it. Its content is never described
     beyond the title the owner approved, and the sender's own watching is never implied. */
  if (it.type === "video" && it.video) return `${it.title}\n${it.video.channel} · ${exDur(it.estimatedDuration)}\n${link}`;
  /* a hadith: its text, the book and the reference it carries, and the way back to it. Nothing about the sender. */
  if (it.type === "hadith") return `${it.t}\n[رياض الصالحين (${it.n}) · ${it.ref}]\n${link}`;
  /* a dhikr: the text as the card shows it, and where it is from */
  if (it.type === "dhikr") return `${it.t}\n[حصن المسلم · ${it.c}]\n${link}`;
  /* a question generated from the corpus: what it asks and its options (a hadith question carries the hadith it asks about),
     the answer only when the person answered it here, then its source, so the receiver can check it */
  if (it.type === "qquiz" && it.quiz){
    const o = it.quiz, a = state.exAns[it.id], lines = [];
    if (it.qk === "hcomplete" && it.quiz.q) lines.push(exPlain(it.quiz.q), "");
    lines.push(exPlain(o.q));
    o.options.forEach((x, i) => lines.push(`${i + 1}. ${exPlain(x)}`));
    if (a !== undefined){ lines.push("", L("الإجابة: ", "Answer: ") + exPlain(o.options[o.answer])); if (o.explain) lines.push(exPlain(o.explain)); }
    if (it.source) lines.push("", L("المصدر: ", "Source: ") + it.source);
    lines.push("", link); return lines.join("\n");
  }
  /* the quiz: the question and its options, and the answer only when the person has already answered it here */
  if (it.type === "quiz" && it.quiz){
    const o = it.quiz, a = state.exAns[it.id], lines = [exPlain(o.q)];
    o.options.forEach((x, i) => lines.push(`${i + 1}. ${exPlain(x)}`));
    if (a !== undefined){ lines.push("", L("الإجابة: ", "Answer: ") + exPlain(o.options[o.answer])); if (o.explain) lines.push(exPlain(o.explain)); }
    /* #102: the card shows the source line for a quiz exactly as it does for a fact, so the share carries it too, in the same
       wording. An item with no source adds nothing rather than an empty label. */
    if (it.source) lines.push("", L("المصدر: ", "Source: ") + it.source);
    lines.push("", link); return lines.join("\n");
  }
  /* the fact: the text as the card shows it, the source line it already carries, and the link */
  if (it.type === "fact"){ const parts = [exPlain(it.title), exPlain(it.body)]; if (it.source) parts.push(L("المصدر: ", "Source: ") + it.source); parts.push(link); return parts.filter(Boolean).join("\n\n"); }
  return "";
}
function exGet(id, mode){
  const it = CONTENT.byId[id] || FEATURED.byId[id] || (islamicItems(), ISL.byId[id]) || (String(id).startsWith("isl-") ? islamicById(id) : null) || videoItems().find(x => x.id === id) || null;
  return exOk(it, mode || "direct") ? it : null;
}

/* ---------- preferences, history ---------- */
function exPrefs(){ const e = S().explore || {}; return Object.assign({interests: null, cats: {}, tags: {}, hidden: [], no: [], level: 2, limit: 0, nightLock: false, calm: "auto", time: 5, intent: "surprise"}, e, e.intent === "challenge" ? {intent: "surprise"} : {}); } /* «تحدّي» only opens the challenges tab now; an old saved one means no mood */
function saveExPrefs(patch){ saveSettings({explore: Object.assign({}, S().explore || {}, patch)}); }
/* 3.2: selected interests are a hard filter for every automatic recommendation (HayatiExplore.blocked, stage 2). Nothing
   chosen yet (null) or nothing left ([]) means no automatic content: the screens ask the person to pick topics instead. */
const exInterests = () => { const i = exPrefs().interests; return Array.isArray(i) ? i.filter(c => EX_CATS.some(x => x[0] === c)) : null; };
const exProfile = () => Object.assign({}, exPrefs(), {interests: exInterests() || []});
const libOf = id => (state.library || {})[id] || null;
/* .29: no history for this item: no record, or only a bookmark (HayatiExplore.bookmarkOnly). Saving is not seeing. */
const exNoHistory = id => { const r = libOf(id); return !r || HayatiExplore.bookmarkOnly(r); };
/* any item by id, without the publication check (only to read its type and knowledge keys for the history) */
const exLookup = id => CONTENT.byId[id] || FEATURED.byId[id] || ISL.byId[id] || (String(id).startsWith("isl-") ? islamicById(id) : null) || (String(id).startsWith("vid-") ? videoItems().find(x => x.id === id) : null) || null;
/* 3.2: one consumption history for every section. When an item is consumed (opened, started, read, finished, answered, or a
   whole-on-card item really seen) its record keeps c (when) and k (its knowledge keys), so the knowledge it carried is
   known even when its content is not loaded. */
/* cv 2 marks a record written by 3.2 rules: c was set only for meaningful consumption (opening or starting is not enough, see
   HayatiExplore.isConsumed). Older records keep their c field untouched but are judged again from st, p, w and a. */
function exConsumeFields(id, rec){ const it = exLookup(id); return {c: Date.now(), cv: 2, k: HayatiExplore.knowledgeOf(it || {id}).slice(0, 12)}; }
function libSet(id, patch){ const cur = libOf(id) || {f: Date.now(), v: 0}, next = Object.assign({}, cur, patch, {l: Date.now()});
  if (next.st !== "seen") delete next.e; /* opened, answered or read: no longer only a preview sighting */
  if (!next.c && HayatiExplore.isConsumed(Object.assign({}, next, {st: next.st === "seen" ? "" : next.st}), exLookup(id))) Object.assign(next, exConsumeFields(id, next));
  put("library/" + id, next); }
/* the knowledge keys of everything consumed so far, rebuilt only when the library changes */
const EX_KNOWN = {lib: null, ver: -1, keys: new Set()};
function exKnown(){
  const lib = state.library || {}, ver = state.libVer || 0;
  if (EX_KNOWN.lib === lib && EX_KNOWN.ver === ver) return EX_KNOWN.keys;
  const keys = new Set();
  /* only information that was really taken in is known: finished, answered or read items, never one that was just opened */
  for (const [id, r] of Object.entries(lib)){
    const it = exLookup(id);
    if (HayatiExplore.libraryState(r, it) !== "consumed") continue; /* the one shared reading of a record (js/explore-engine.js) */
    HayatiExplore.knowledgeOf(it || {id}).concat(Array.isArray(r.k) ? r.k : []).forEach(k => keys.add(k));
  }
  Object.assign(EX_KNOWN, {lib, ver, keys}); return keys;
}
/* History (3.1), from weakest to strongest: recommended (in a set, this session only) → rendered → seen (the card was at least
   60% on screen, or filled most of it, for 1.2 s) → opened → started (played, flipped, hint, began reading) → progress → done.
   Status only moves forward; each open counts a visit (v), so v > 1 means revisited. t keeps the title so Today and the
   library can name an item without loading the whole library. */
const ST_RANK = {seen: 0, opened: 1, started: 2, progress: 2, done: 3};
function libTouch(id, st, extra){ const cur = libOf(id) || {}; const keep = cur.st && ST_RANK[cur.st] >= ST_RANK[st] ? cur.st : st, it = exGet(id);
  libSet(id, Object.assign({st: keep, v: (cur.v || 0) + (st === "seen" || st === "started" ? 0 : 1)}, it && it.title ? {t: String(it.title).slice(0, 120)} : {}, extra || {})); }
/* "seen" is written without a re-render: nothing on screen depends on it.
   .26: exposure is kept apart from consumption. An id in `preview` was only seen as a preview (a Today discovery shows its
   title and summary, never the whole item): its record gets e: 1 and no c/k, so it never counts as consumed or known. A
   later sighting of the whole card (Explore) upgrades such a record. .29: so does any sighting of an item that was only
   saved: the bookmark stays and the record becomes "seen", with sn = when it was seen (f stays the time of the save). Any
   other existing record is left alone. */
function libSeenQuiet(ids, preview){
  const now = Date.now();
  ids.forEach(id => { const old = libOf(id), pv = !!(preview && preview.has(id)), saved = HayatiExplore.bookmarkOnly(old);
    if (old && !saved && !(old.st === "seen" && old.e && !pv)) return;
    const path = "library/" + id, rec = old ? Object.assign({}, old, {l: now}, saved ? {st: "seen", sn: now} : {}) : {st: "seen", v: 0, f: now, l: now}, it = exLookup(id);
    if (pv) rec.e = 1; else { delete rec.e; if (HayatiExplore.wholeOnCard(it)) Object.assign(rec, {c: now, k: HayatiExplore.knowledgeOf(it).slice(0, 12)}); }
    pending.set(path, rec); applyLocal(path, rec); });
  clearTimeout(flushTimer); flushTimer = setTimeout(flush, 500);
}
/* session.seenIn: id -> the page visit (state.visit) in which it was first seen, so Today can tell "still on screen in this
   visit" from "seen on an earlier visit"; preview: ids seen only as a preview (data-seen-fast), recorded as exposure */
const EX_SEEN = {obs: null, timers: new Map(), batch: new Set(), preview: new Set(), flushT: 0, session: {rendered: new Set(), seen: new Set(), seenIn: new Map()}};
function exSeenFlush(){ const ids = [...EX_SEEN.batch], pv = new Set(EX_SEEN.preview); EX_SEEN.batch.clear(); EX_SEEN.preview.clear(); if (ids.length) libSeenQuiet(ids, pv); }
AFTER_RENDER.push(main => {
  const T = EX_SEEN; T.timers.forEach(clearTimeout); T.timers.clear(); if (T.obs) T.obs.disconnect();
  const cards = main.querySelectorAll("[data-seen]"); cards.forEach(el => T.session.rendered.add(el.dataset.seen));
  if (!cards.length || !("IntersectionObserver" in window)) return;
  if (!T.obs) T.obs = new IntersectionObserver(es => es.forEach(e => {
    /* .26: a Today discovery is a short preview read at a glance (its summary often is the whole fact), so half of it on
       screen for 0.3 s counts; a card in Explore keeps the longer look */
    const id = e.target.dataset.seen, fast = e.target.hasAttribute("data-seen-fast"), enough = e.isIntersecting && (e.intersectionRatio >= (fast ? 0.5 : 0.6) || e.intersectionRect.height >= innerHeight * 0.6);
    if (enough && !T.timers.has(id)) T.timers.set(id, setTimeout(() => { T.timers.delete(id); T.session.seen.add(id); if (!T.session.seenIn.has(id)) T.session.seenIn.set(id, state.visit || 0);
      T.batch.add(id); if (fast) T.preview.add(id); else T.preview.delete(id); clearTimeout(T.flushT); T.flushT = setTimeout(exSeenFlush, 400); }, fast ? 300 : 1200));
    else if (!enough && T.timers.has(id)){ clearTimeout(T.timers.get(id)); T.timers.delete(id); }
  }), {threshold: [0, 0.25, 0.5, 0.6, 0.75, 1]});
  cards.forEach(el => T.obs.observe(el));
});
const exCalm = () => { const p = exPrefs(); if (p.calm === "off") return false; try { const t = prayerTimes(todayKey()); return new Date() >= t.isha || isNight(); } catch(e){ return false; } };
function exCtx(extra){ const p = exPrefs(); return Object.assign({seed: state.exSeed || 1, minutes: state.exTime ?? p.time, intent: (state.exIntent ?? p.intent) === "surprise" ? null : (state.exIntent ?? p.intent),
  calm: exCalm(), online: navigator.onLine, history: state.library || {}, known: exKnown(), now: Date.now(), only: state.exOnly || null, exclude: (state.exSession && state.exSession.ids) || [],
  mode: "set"}, extra || {}); }
/* items picked for today (the pick of the day, Today's two discoveries) stay the same all day, even after they were seen.
   They are re-checked against stages 1 to 3 on every use, so removing an interest or a policy change takes effect at once.
   Kept in localStorage only (hayati-daily): it is a cache, not data, and is never backed up.
   live (the pick of the day): a kept pick is also checked against the history and the known knowledge. One that was finished,
   is under way (it waits in "pick up where you left off") or teaches only what is already known leaves and is not replaced
   that day; during the visit in which it was shown it stays, so a card never disappears under the person. */
const EX_DAILY_GONE = ["consumed", "in-progress", "known-information", "question-form"], EX_DAILY_SHOWN = {};
function exDaily(slot, pool, prof, ctx, pick, live){
  const day = todayKey(); let mem = {}; try { mem = JSON.parse(localStorage.getItem("hayati-daily") || "{}") || {}; } catch (e){}
  const free = Object.assign({}, ctx, {history: {}, known: null, exclude: []}), byId = new Map(pool.map(it => [it.id, it]));
  const sig = (prof.interests || []).slice().sort().join(",");
  const kept = mem.d === day && mem.sig === sig && Array.isArray((mem.s || {})[slot]) ? mem.s[slot].map(id => byId.get(id)).filter(it => it && !HayatiExplore.blocked(it, prof, free)) : null;
  const v = state.visit || 0, held = EX_DAILY_SHOWN[slot], hold = it => !!held && held.v === v && held.ids.includes(it.id);
  if (kept && kept.length === mem.s[slot].length && kept.length){
    if (!live) return kept;
    const out = kept.filter(it => hold(it) || !EX_DAILY_GONE.includes(HayatiExplore.blocked(it, prof, ctx)));
    EX_DAILY_SHOWN[slot] = {v, ids: out.map(x => x.id)}; return out;
  }
  const out = pick(HayatiExplore.rank(pool, prof, ctx).map(x => x.it));
  if (out.length){ const next = mem.d === day && mem.sig === sig ? mem : {d: day, sig, s: {}}; next.s = Object.assign({}, next.s, {[slot]: out.map(x => x.id)}); try { localStorage.setItem("hayati-daily", JSON.stringify(next)); } catch (e){} }
  if (live) EX_DAILY_SHOWN[slot] = {v, ids: out.map(x => x.id)};
  return out;
}

/* ---------- one finite collection ---------- */
/* The set is kept across visits of Explore, so each new visit checks its items again (Issue #19): one that was finished, is
   under way (it waits in "pick up where you left off"), is fully known by now or is no longer allowed leaves; nothing is added
   and the set is not rebuilt. Seen items stay (exposure is not consumption) unless everything they teach is known by now
   (blocked() reports "already-seen" before it looks at knowledge, so that is checked here). The set's own items do not count as already shown,
   and the time, topic, intent and role filters it was built with are not applied again. Within a visit nothing moves. */
function exRecheckSet(){
  const prof = exProfile(), ctx = exCtx({exclude: [], minutes: 0, intent: null, only: null, online: true});
  state.exSet.visit = state.visit;
  const known = ctx.known, redundant = it => !!known && known.size > 0 && HayatiExplore.knowledgeOf(it).every(k => known.has(k));
  state.exSet.ids = state.exSet.ids.filter(id => { const it = exGet(id), why = it ? HayatiExplore.blocked(it, prof, ctx) : null; return !why || (why === "already-seen" && !redundant(it)); });
}
function exNewSet(){
  if (!state.exSession) state.exSession = {start: Date.now(), ids: [], sets: 0};
  state.exSeed = (state.exSeed || Date.now() % 100000) + 7919;
  const tab = exTabOf() === "knowledge" ? "knowledge" : "for", pool = exTabPool(tab), feat = tab === "for" ? exFeatured() : null;
  const items = HayatiExplore.collection(pool, exProfile(), exCtx(Object.assign({mix: tab === "for"}, feat ? {exclude: ((state.exSession && state.exSession.ids) || []).concat([feat.id])} : {})));
  state.exSet = {ids: items.map(x => x.id), at: Date.now(), tab, pool: pool.length, lib: contentUsable(), visit: state.visit}; state.exSession.sets++; state.exSession.ids.push(...state.exSet.ids);
  state.exAns = {}; state.exOpen = new Set(); state.exWhy = null; state.exMenu = null;
  /* what was only recommended is not history: a card counts as seen when it was actually on screen (AFTER_RENDER above) */
}
const exNightLocked = () => exPrefs().nightLock && isNight();

/* ---------- card ---------- */
/* card actions (3.1): Save is the one visible action; feedback, why, link and report sit behind ⋯ */
const exLink = id => location.origin + location.pathname + "#item/" + encodeURIComponent(id);
function exActs(it, opts){
  const saved = !!(libOf(it.id) || {}).s, why = state.exWhy === it.id, menu = state.exMenu === it.id, id = esc(it.id);
  const mi = (act, k, ar, en) => `<button type="button" class="ex-mi" data-act="${act}"${k ? ` data-k="${k}"` : ""} data-id="${id}">${L(ar, en)}</button>`;
  /* one share, one placement: the card's own action row, never its primary action (#91) */
  const share = ["ayah", "video", "quiz", "fact", "hadith", "dhikr", "qquiz"].includes(it.type) ? `<button type="button" class="ex-a ex-share" data-act="ex-share" data-id="${id}" aria-label="${esc(exShareLabel(it))}">${L("شارك", "Share")}</button>` : "";
  return `<div class="ex-acts"><button type="button" class="ex-a" data-act="ex-save" data-id="${id}" aria-pressed="${saved}">${saved ? "★" : "☆"} ${saved ? L("محفوظ", "Saved") : L("احفظ", "Save")}</button>${share}
    <button type="button" class="ex-a ex-more" data-act="ex-menu" data-id="${id}" aria-expanded="${menu}" aria-label="${L("خيارات أكتر", "More options")}"><span aria-hidden="true">⋯</span></button></div>
    ${menu ? `<div class="ex-menu" role="group" aria-label="${L("خيارات", "Options")}">${opts.noFeedback ? "" : mi("ex-fb", "more", "زي ده أكتر", "More like this") + mi("ex-fb", "less", "أقل من النوع ده", "Less like this") + mi("ex-fb", "no", "مش مهتم بده", "Not interested") + mi("ex-fb", "hide", `خبّي «${exCatL(it.category)}»`, `Hide “${exCatL(it.category)}”`)}${mi("ex-why", "", "ليه ده؟", "Why this?")}${mi("ex-link", "", "انسخ الرابط", "Copy link")}${mi("ex-report", "", "فيه غلط؟ بلّغ", "Report a problem")}</div>` : ""}
    ${why ? `<ul class="ex-why small">${HayatiExplore.explain(it, exProfile(), exCtx()).map(x => `<li>${esc(L(x.ar, x.en))}</li>`).join("")}</ul>` : ""}`;
}
/* the answer a card counts as right: the option index (true/false keeps «صح» first) */
const exKey = it => it.type === "truefalse" ? (it.tf.answer ? 0 : 1) : (it.type === "code" ? it.code : it.quiz || {}).answer;
/* typed answers are compared without tashkeel or tatweel, with one form of alef, ه for ة, ي for ى, Western digits and no punctuation */
function exNorm(s){
  return String(s || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x6F0).replace(/٫/g, ".")
    .toLowerCase().replace(/(?<!\d)\.|\.(?!\d)/g, " ").replace(/[^\p{L}\p{N}.\/+\-\s]/gu, " ")
    .replace(/[+-](?!\d)|(?<=\S)[+-]/g, " ").replace(/(?<!\d)\/|\/(?!\d)/g, " ").replace(/\s+/g, " ").trim(); /* a leading sign and a fraction slash stay: -5 is not 5 */
}
/* in a challenge of these kinds the answer can be typed, and the options are one press away (owner, 2026-12-18) */
const EX_TYPED = new Set(["math", "reason", "words", "riddle", "estimate"]);
/* `opts`: a question that can only be answered by looking at the options (odd one out, the deduction grid) opens with them */
const exTyped = it => !!(state.exChallenge && EX_TYPED.has(state.exChallenge.k) && it.quiz && !it.opts);
function exMcq(it, o, lab){
  const a = state.exAns[it.id], done = a !== undefined;
  if (!done && exTyped(it) && !(state.exOpts && state.exOpts.has(it.id)))
    return `<form class="ex-type row" data-form="ex-type" data-id="${esc(it.id)}" style="gap:8px;flex-wrap:wrap"><input type="text" name="a" autocomplete="off" ${exDir(it)} aria-label="${L("إجابتك", "Your answer")}" placeholder="${L("اكتب إجابتك", "Type your answer")}"><button class="btn sm primary">${L("تأكد", "Check")}</button><button type="button" class="btn sm" data-act="ex-opts" data-id="${esc(it.id)}">${L("إظهار الاختيارات", "Show the options")}</button></form>`;
  const miss = !done && state.exMiss && state.exMiss.has(it.id) ? `<div class="ex-fb no" role="status">${L("إجابتك مش مطابقة. اختار من الاختيارات.", "Your answer didn't match. Pick from the options.")}</div>` : "";
  const btn = (x, i) => `<button type="button" class="ex-opt ${done ? (i === o.answer ? "right" : i === a ? "wrong" : "") : ""}" data-act="ex-ans" data-id="${esc(it.id)}" data-i="${i}" ${done ? 'aria-disabled="true"' : ""}><span class="ex-l">${lab ? lab[i] : (i + 1)}</span><span ${exDir(it)}>${esc(x)}</span></button>`;
  const fb = done ? `<div class="ex-fb ${a === o.answer ? "ok" : "no"}" role="status"><b>${a === o.answer ? L("✓ صح", "✓ Right") : L("✗ مش دي", "✗ Not quite")}</b>${a === o.answer ? "" : ` · ${L("الصح", "Answer")}: <span ${exDir(it)}>${esc(o.options[o.answer])}</span>`}${o.explain ? `<div ${exDir(it)}>${exInl(o.explain)}</div>` : ""}</div>` : "";
  return `${miss}<div class="ex-opts">${o.options.map(btn).join("")}</div>${fb}`;
}
function exCard(it, opts = {}){
  const t = EX_TYPE[it.type] || ["", ""], open = state.exOpen && state.exOpen.has(it.id), lib = libOf(it.id) || {};
  /* a hadith question is a question about a hadith, not about the Quran: its label says so */
  const tl = it.type === "qquiz" && it.qk === "hcomplete" ? ["سؤال حديث", "Hadith question"] : t;
  const kick = `<div class="ex-kick"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span>${L(tl[0], tl[1])}</span><span>${exDur(it.estimatedDuration || 60)}</span>${it.type === "video" ? `<span class="chip">${L("محتاج نت", "Online only")}</span>` : ""}${lib.st === "done" ? `<span class="chip good">${L("خلصته", "Done")}</span>` : ""}</div>`;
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
  /* a clip in a set or on Today is a compact poster; tapping it opens the viewer (#watch), so there is only ever one player */
  else if (it.type === "video"){ const v = it.video.youtube; cls = "ex-vid";
    body = (!navigator.onLine ? `<div class="empty">${L("المقطع ده محتاج نت. جرّب معلومة أو سؤال لحد ما النت يرجع.", "This clip needs internet. Try a fact or a question until you're back online.")}</div>`
      : `<button type="button" class="ex-poster" data-act="watch-open" data-id="${esc(it.id)}" aria-label="${L("افتح المقطع", "Open the clip")}: ${esc(it.title)}"><img src="https://i.ytimg.com/vi/${esc(v)}/mqdefault.jpg" alt="" loading="lazy"><span class="fc-play">▶</span><span class="ex-vdur">${exDur(it.estimatedDuration)}</span></button>`)
      + `<h3 class="ex-t" ${exDir(it)}>${esc(it.title)}</h3><div class="small muted">${esc(it.video.channel)}</div>`; }
  else if (it.type === "ayah" && Q){ cls = "ex-paper";
    const tx = Q[it.s-1].a.slice(it.a-1, it.b).map((x, j) => `${esc(x)} <span class="aya-n">﴿${toArDigits(it.a + j)}﴾</span>`).join(" ");
    const tf = open ? (DATA.tafsir ? `<div class="fc-tafsir" dir="rtl"><b>${L("التفسير الميسر", "Al-Muyassar")}:</b> ${DATA.tafsir.t[it.s-1].slice(it.a-1, it.b).map(esc).join(" ")}</div><div class="fc-ref small" dir="rtl">${esc(tafsirCredit())}</div>` : `<div class="small muted">${DATA.err.tafsir ? L("تعذّر تحميل التفسير.", "Couldn't load the tafsir.") : L("بنحمّل التفسير…", "Loading the tafsir…")}</div>`) : "";
    body = `<div class="ex-quran" dir="rtl" lang="ar">${tx}</div><div class="fc-ref">${L(`سورة ${SURAH_AR[it.s-1]} · ${it.a}${it.b > it.a ? "–" + it.b : ""}`, `${SURAH_TR[it.s-1]} ${it.s}:${it.a}${it.b > it.a ? "–" + it.b : ""}`)}</div>${tf}
      <div class="row">${open ? "" : `<button type="button" class="btn sm" data-act="ex-open" data-id="${esc(it.id)}">${L("التفسير الميسر", "Tafsir")}</button>`}<button type="button" class="btn sm" data-act="q-go" data-s="${it.s}" data-a="${it.a}">${L("افتحها في المصحف", "Open in the mushaf")}</button></div>`; }
  else if (it.type === "hadith"){ cls = "ex-calm";
    /* the hadith exactly as the dataset carries it: its own text already opens with the narrator, so there is no
       separate narrator line above it */
    body = `<div class="fc-hadith" dir="rtl" lang="ar">${esc(it.t.replace(/^وعن /, "عن "))}</div><div class="fc-ref">${L(`رياض الصالحين (${it.n}) · ${it.ref}`, `Riyad as-Salihin ${it.n} · ${it.ref}`)}</div>`; }
  else if (it.type === "dhikr"){ cls = "ex-calm"; body = `<div class="fc-ar fc-dhikr" dir="rtl" lang="ar">${esc(it.t)}</div><div class="fc-ref">${L(`حصن المسلم · ${it.c}`, `Hisn al-Muslim · ${it.c}`)}</div>`; }
  else if (it.type === "qquiz"){ cls = "ex-paper"; const a = state.exAns[it.id];
    /* the hadith question shows the hadith it asks about, its number and its reference (never its book: that is the answer) */
    const q = it.qk === "hcomplete"
      ? `<div class="small muted">${L("كمّل الحديث:", "Complete the hadith:")}</div><div class="fc-hadith" dir="rtl" lang="ar">${esc(it.quiz.q)}</div>`
      : `<div class="small muted">${it.qk === "which" ? L("الآية دي من أي سورة؟", "Which surah is this ayah from?") : L("كمّل الآية:", "Complete the ayah:")}</div><div class="ex-quran" dir="rtl" lang="ar">${esc(it.quiz.q)}</div>`;
    const explain = it.qk === "which" ? `سورة ${SURAH_AR[it.s-1]}، الآية ${it.a}.` : it.qk === "hcomplete" ? "" : `الآية ${it.a} من سورة ${SURAH_AR[it.s-1]}.`;
    /* the answer is checked against its source: the ayah in the mushaf, or the hadith itself */
    const open = it.qk === "hcomplete" ? `<button type="button" class="btn sm" data-act="ex-show" data-id="isl-hadith-${it.n}">${L("افتح الحديث", "Open the hadith")}</button>`
      : it.a ? `<button type="button" class="btn sm" data-act="q-go" data-s="${it.s}" data-a="${it.a}">${L("افتحها في المصحف", "Open in the mushaf")}</button>` : "";
    body = q + exMcq(Object.assign({}, it, {language: "ar"}), Object.assign({}, it.quiz, {explain: explain || it.quiz.explain})) + (a !== undefined ? open : ""); }
  else if (it.type === "interactive"){ cls = "ex-int"; body = needWidgets() && typeof widgetCard === "function" ? widgetCard(it) : title + `<p class="muted">${esc(it.summary || "")}</p>`; } /* js/widgets.js loads on demand (3.2) */
  else body = title + `<p class="muted">${esc(it.summary || "")}</p>`;
  const extra = (it.type === "quiz" || it.type === "code" || it.type === "truefalse") && state.exAns[it.id] !== undefined && it.body ? `<div class="ex-body" ${exDir(it)}>${exText(it.body)}</div>` : "";
  const src = it.source && !["ayah", "hadith", "dhikr", "video"].includes(it.type) ? `<div class="ex-src small">${L("المصدر", "Source")}: ${esc(it.source)}</div>` : "";
  const done = opts.lesson && ["fact", "article"].includes(it.type) && lib.st !== "done" ? `<button type="button" class="btn primary" data-act="ex-done" data-id="${esc(it.id)}">${L("خلصت الدرس ✓", "Lesson done ✓")}</button>` : "";
  return `<article class="ex-card ${cls}${opts.wide ? " wide" : ""} t-${it.type}" id="ex-${esc(it.id)}"${opts.noSeen ? "" : ` data-seen="${esc(it.id)}"`}>${kick}${body}${extra}${done}${src}${opts.noActs ? "" : exActs(it, opts)}</article>`;
}

/* ---------- reader (articles) ---------- */
function readerView(){
  const it = exGet(state.exRead);
  if (!it){ if (!contentUsable() && CONTENT.status !== "error") return `<div class="empty loading">${L("بنحمّل…", "Loading…")}</div>`; state.exRead = null; return `<div class="empty">${L("المقال ده مش متاح دلوقتي.", "This article isn't available right now.")}</div>`; }
  const lib = libOf(it.id) || {}, rprof = exProfile(), rctx = exCtx({minutes: 0, intent: null, only: null, exclude: [it.id]});
  const rel = (it.relatedItems || []).map(id => exGet(id, "discover")).filter(x => x && !HayatiExplore.blocked(x, rprof, rctx)).slice(0, 4);
  return `<article class="reader" id="reader" ${exDir(it)}><button type="button" class="btn ghost" data-act="ex-close">${L("‹ رجوع", "‹ Back")}</button>
    <div class="ex-kick"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span>${L("مقال", "Article")}</span><span>${exDur(it.estimatedDuration)}</span></div>
    <h1 class="ex-display">${esc(it.title)}</h1><p class="ex-sum">${esc(it.summary)}</p>${lib.p >= 10 && lib.p < 95 && lib.st !== "done" ? `<p class="ex-resume small" role="status">${L(`كملنا من حيث وقفت (حوالي ${lib.p}٪).`, `Picked up where you stopped (about ${lib.p}%).`)} <button type="button" class="ex-a" data-act="ex-top" data-id="${esc(it.id)}">${L("ابدأ من أول المقال", "Start from the top")}</button></p>` : ""}<div class="reader-body">${exText(it.body)}</div>
    <div class="ex-src small">${L("المصدر", "Source")}: ${esc(it.source)} · ${esc(it.license || "")}</div>
    <div class="row" style="gap:8px;margin:14px 0">${lib.st === "done" ? `<span class="chip good">${L("خلصته ✓", "Finished ✓")}</span>` : `<button type="button" class="btn primary" data-act="ex-done" data-id="${esc(it.id)}">${L("خلصت المقال ✓", "I finished it ✓")}</button>`}
      <button type="button" class="btn" data-act="ex-save" data-id="${esc(it.id)}" aria-pressed="${!!lib.s}">${lib.s ? L("★ محفوظ", "★ Saved") : L("☆ احفظه", "☆ Save")}</button></div>
    <label class="stack" for="ex-note"><span class="lbl">${L("ملاحظتك (اختياري)", "Your note (optional)")}</span><textarea id="ex-note" data-change="ex-note" data-id="${esc(it.id)}" maxlength="2000">${esc(lib.n || "")}</textarea></label>
    ${rel.length ? `<h2 style="margin-top:18px">${L("مرتبط بيه", "Related")}</h2><div class="ex-list">${rel.map(x => exRow(x)).join("")}</div>` : ""}</article>`;
}
/* how far the article was read and for how long it was on screen (kept on leaving it). Reading to the end (85%) for at least 40%
   of its estimated time counts as finished; opening it, or scrolling to the bottom in a second, does not. */
let readMax = 0;
const READ = {id: null, t0: 0, w: 0, resumed: false};
window.addEventListener("scroll", () => { if (!state.exRead) return; const r = document.getElementById("reader"); if (!r) return; const b = r.getBoundingClientRect(); readMax = Math.max(readMax, Math.min(100, Math.round((innerHeight - b.top) / b.height * 100))); }, {passive: true});
function readAccrue(){ if (READ.id && READ.t0){ READ.w += (Date.now() - READ.t0) / 1000; READ.t0 = document.hidden ? 0 : Date.now(); } }
function readSave(id){
  readAccrue(); const lib = libOf(id) || {}, it = exLookup(id), p = Math.max(lib.p || 0, readMax), w = Math.round((lib.w || 0) + READ.w); READ.w = 0;
  if (p <= (lib.p || 0) && w <= (lib.w || 0)) return;
  let st = lib.st === "done" ? "done" : p >= 25 ? "progress" : (lib.st || "opened");
  if (st !== "done" && it && HayatiExplore.isConsumed({st: "progress", p, w}, it)) st = "done";
  libSet(id, {p, w, st});
}
function closeReader(){ const id = state.exRead; if (!id) return; readSave(id); state.exRead = null; readMax = 0; READ.id = null; READ.w = 0; READ.t0 = 0; READ.resumed = false; }
document.addEventListener("visibilitychange", () => { if (READ.id){ readAccrue(); READ.t0 = document.hidden ? 0 : Date.now(); } if (WATCH.id) watchPause(); });
window.addEventListener("pagehide", () => { if (state.exRead) readSave(state.exRead); watchEnd(); });
AFTER_RENDER.push(main => {
  const id = state.exRead, el = document.getElementById("reader");
  if (!id || !el){ if (!id) READ.id = null; return; }
  if (READ.id !== id){ READ.id = id; READ.w = 0; READ.t0 = document.hidden ? 0 : Date.now(); READ.resumed = false; }
  /* coming back to an unfinished article: continue from where the person stopped, never from the top by force */
  const lib = libOf(id) || {};
  if (!READ.resumed){ READ.resumed = true; if (lib.p >= 10 && lib.p < 95 && lib.st !== "done" && !state.exFromTop){ const b = el.getBoundingClientRect(); window.scrollTo(0, Math.max(0, window.scrollY + b.top + b.height * lib.p / 100 - innerHeight * 0.6)); } state.exFromTop = false; }
});

/* video: watched seconds come from the player itself (follow-up brief, section 1). The YouTube frame reports currentTime and
   playerState through infoDelivery, and only the advance between two of those reports counts, and only while the player says
   it is playing. A paused, buffering, failed or autoplay-blocked clip therefore adds nothing at all, and a seek forward is
   ignored because the jump is larger than the time that actually passed. 80% of the clip's length counts as watched. */
const WATCH = {id: null, w: 0, ct: null, at: 0, playing: false};
function watchBegin(id){ watchEnd(); WATCH.id = id; WATCH.w = 0; WATCH.ct = null; WATCH.at = 0; WATCH.playing = false; }
/* one player report: ct is currentTime in seconds, state is playerState (1 = playing) when the player sent one */
function watchPlayed(ct, state){
  if (!WATCH.id) return;
  if (typeof state === "number") WATCH.playing = state === 1;
  const now = Date.now();
  if (typeof ct !== "number" || !isFinite(ct)) return;
  if (WATCH.playing && WATCH.ct != null && ct > WATCH.ct){
    const jump = ct - WATCH.ct, wall = WATCH.at ? (now - WATCH.at) / 1000 : 0;
    /* playback advances about one second per second; a bigger jump is a seek or a gap, not watching */
    if (jump <= Math.max(1.5, wall * 2 + 1.5)) WATCH.w += jump;
  }
  WATCH.ct = ct; WATCH.at = now;
}
/* the player stopped: paused, buffering, errored, or the page went away. Nothing counts until it plays again. */
function watchPause(){ WATCH.playing = false; WATCH.ct = null; WATCH.at = 0; }
function watchEnd(){
  if (!WATCH.id) return; const id = WATCH.id, add = Math.floor(WATCH.w); WATCH.id = null; WATCH.w = 0; WATCH.ct = null; WATCH.at = 0; WATCH.playing = false; if (add <= 0) return;
  const it = exLookup(id), cur = libOf(id) || {}, d = (it && it.estimatedDuration) || 0, w = Math.min((cur.w || 0) + add, d ? Math.round(d * 1.5) : 1e5), p = d ? Math.min(100, Math.round(w / d * 100)) : (cur.p || 0);
  const st = cur.st === "done" || (it && HayatiExplore.isConsumed({st: "progress", w}, it)) ? "done" : "progress";
  libSet(id, {w, p, st});
  if (state.watch) reelQueue();
}
window.addEventListener("hashchange", () => { if (!/^#watch/.test(location.hash)) watchEnd(); });

/* a compact row (library, search, continue) */
/* in progress = opened or started and not yet taken in (3.2): a short fact that was read, or a question answered, is not "in progress" */
const exGoing = (id, r) => HayatiExplore.libraryState(r, exLookup(id)) === "started";
function exRow(it){
  const lib = libOf(it.id) || {}, st = lib.st === "done" ? L("خلصته", "Done") : lib.st === "progress" ? L(`قريت ${lib.p || 0}%`, `${lib.p || 0}% read`) : lib.st === "opened" ? L("فتحته", "Opened") : "";
  return `<button type="button" class="ex-row" data-act="ex-show" data-id="${esc(it.id)}"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span class="ex-row-t" ${exDir(it)}>${esc(it.title)}</span><span class="small muted">${esc(L(EX_TYPE[it.type][0], EX_TYPE[it.type][1]))} · ${exDur(it.estimatedDuration || 60)}${st ? " · " + st : ""}${lib.s ? " · ★" : ""}</span></button>`;
}

/* ---------- Explore ---------- */
function interestsPicker(first){
  const cur = state.exPick || exInterests() || EX_DEFAULT;
  return `<section class="card ex-interests" id="ex-interests"><h2>${first ? L("إيه اللي يهمك؟", "What are you into?") : L("اهتماماتك", "Your interests")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("اختار المواضيع اللي تحب تشوفها. الاقتراحات كلها هتبقى منها بس، ومش هيظهرلك موضوع ما اخترتهوش. تقدر تغيّرها في أي وقت.", "Pick the topics you'd like to see. Every suggestion comes from them only; a topic you didn't pick never shows up. Change them any time.")}</p>
    ${!cur.length ? `<p class="small" role="status" style="margin:0 0 10px">${L("مفيش ولا موضوع مختار. اختار واحد على الأقل عشان نقدر نقترح عليك.", "No topic selected. Pick at least one so we can suggest something.")}</p>` : ""}
    <div class="ex-chips">${EX_CATS.map(([id, a, e]) => `<button type="button" class="ex-chip" data-act="ex-pick" data-c="${id}" aria-pressed="${cur.includes(id)}">${L(a, e)}</button>`).join("")}</div>
    <div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn primary" data-act="ex-pick-save">${first ? L("اعرض مواضيعي", "Show my subjects") : L("حفظ", "Save")}</button>${first ? "" : `<button type="button" class="btn ghost" data-act="ex-pick-close">${L("إلغاء", "Cancel")}</button>`}</div></section>`;
}
function exEnd(){
  const ses = state.exSession || {start: Date.now()}, mins = Math.max(1, Math.round((Date.now() - ses.start) / 60000)), lim = exPrefs().limit, over = lim && mins >= lim;
  return `<section class="ex-end"><div class="ex-end-t">${L("خلصت المجموعة دي", "That's the end of this set")}</div>
    <p>${over ? L(`وصلت للوقت اللي حددته لنفسك (${minsAr(lim)}). القرار ليك: تقف هنا أو تكمّل.`, `You've reached the time you set for yourself (${lim} min). Your call: stop here or keep going.`) : L(`بقالك حوالي ${minsAr(mins)} هنا. تقدر تقف، أو تبدأ مجموعة جديدة بنفسك.`, `You've been here about ${mins} min. Stop here, or start a new set yourself.`)}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn primary" data-act="ex-next">${L("مجموعة جديدة", "A new set")}</button><a class="btn" href="#learn">${L("كمّل مسار تعلّم", "Continue a learning path")}</a><a class="btn ghost" href="#today">${L("ارجع لليوم", "Back to Today")}</a></div></section>`;
}
/* unfinished articles, videos and interactive widgets that still pass interests, filters and knowledge: opened or started, not finished (HayatiExplore.resumable) */
function exResumeList(n){
  const lib = state.library || {}, items = Object.keys(lib).filter(id => lib[id] && ["opened", "started", "progress"].includes(lib[id].st)).map(id => exGet(id)).filter(Boolean);
  return HayatiExplore.resumable(items, exProfile(), exCtx({minutes: 0, intent: null, only: null, exclude: [], online: navigator.onLine})).slice(0, n);
}
function exResumeRow(it){
  const lib = libOf(it.id) || {}, vid = it.type === "video", wg = it.type === "interactive" && lib.wg, steps = it.widget && Array.isArray(it.widget.steps) ? it.widget.steps.length : 0;
  const pct = wg && Number.isInteger(wg.i) && steps ? L(`وقفت عند خطوة ${(Math.min(wg.i, steps - 1) + 1)} من ${steps}`, `Stopped at step ${Math.min(wg.i, steps - 1) + 1} of ${steps}`) : wg ? L("بدأته", "Started")
    : lib.p ? (vid ? L(`شفت حوالي ${lib.p}٪`, `About ${lib.p}% watched`) : L(`قريت ${lib.p}٪`, `${lib.p}% read`)) : L("فتحته", "Opened");
  return `<button type="button" class="ex-row" data-act="${vid ? "watch-open" : it.type === "interactive" ? "ex-show" : "ex-read"}" data-id="${esc(it.id)}"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span><span class="ex-row-t" ${exDir(it)}>${esc(it.title)}</span><span class="small muted">${esc(L(EX_TYPE[it.type][0], EX_TYPE[it.type][1]))} · ${exDur(it.estimatedDuration || 60)} · ${pct}</span></button>`;
}
function exContinue(){
  const rows = exResumeList(3).map(exResumeRow);
  const pth = learnPaths().find(p => p.done > 0 && p.done < p.items.length), s = S();
  const tiles = [pth ? `<button type="button" class="ex-tile" data-act="ex-path" data-p="${esc(pth.id)}"><b>${esc(pth.title)}</b><span>${L(`الدرس ${pth.done + 1} من ${pth.items.length}`, `Lesson ${pth.done + 1} of ${pth.items.length}`)}</span></button>` : "",
    `<button type="button" class="ex-tile" data-act="q-go-page" data-p="${s.readingPage}"><b>${L("وردك من القرآن", "Your Quran reading")}</b><span>${L(`كمّل من صفحة ${s.readingPage}`, `Continue from page ${s.readingPage}`)}</span></button>`,
    `<a class="ex-tile" href="#feed"><b>${L("الفيد الصحي", "The healthy feed")}</b><span>${L("آيات وأحاديث وأذكار، كارت ورا كارت", "Ayahs, hadith and adhkar, one card at a time")}</span></a>`].filter(Boolean);
  return `<section class="ex-sec"><h2>${L("كمّل من مكان ما وقفت", "Pick up where you left off")}</h2><div class="ex-tiles">${tiles.join("")}</div>${rows.length ? `<div class="ex-list">${rows.join("")}</div>` : ""}</section>`;
}
function exSearchResults(){
  const q = normAr(String(state.exQ || "").toLowerCase()); if (!q) return "";
  const hits = CONTENT.items.concat(videoItems()).filter(it => exOk(it) && normAr([it.title, it.summary, (it.tags || []).join(" "), it.body || ""].join(" ").toLowerCase()).includes(q)).slice(0, 30);
  return `<section class="ex-sec"><h2>${L(`نتايج «${esc(state.exQ)}»`, `Results for “${esc(state.exQ)}”`)} <span class="muted small">${hits.length}</span></h2>${hits.length ? `<div class="ex-list">${hits.map(exRow).join("")}</div>` : `<div class="empty">${L("مفيش نتايج. جرّب كلمة تانية.", "No results. Try another word.")}</div>`}
    <p class="small muted">${L("للبحث في آيات القرآن استخدم البحث في صفحة القرآن.", "To search the Quran itself, use search on the Quran page.")} <a href="#quran">${L("صفحة القرآن", "Quran page")}</a></p></section>`;
}
/* ---------- Explore (3.1): content first. A compact header, eight tabs, one pick of the day, then a finite set.
   Time, mood and topic live in a filter sheet; the content starts on the first screen. ---------- */
/* four sections (owner, 2026-12-11): a mix for you, knowledge, videos only, and challenges with the games. The ordered
   hadith moved to its own page under worship (#hadith); the mushaf and the adhkar were already there. */
const EX_TABS = [["for", "لك", "For you"], ["knowledge", "معرفة", "Knowledge"], ["videos", "فيديوهات", "Videos"], ["challenge", "تحديات", "Challenges"]];
const exTabOf = () => EX_TABS.some(t => t[0] === state.exTab) ? state.exTab : "for";
const EX_KNOW_TYPES = ["fact", "article", "interactive", "flashcard", "truefalse"];
const EX_PAGE = 12;
/* the pool a set is built from depends on the tab: everything, knowledge only, or the religious items only */
function exTabPool(tab){
  const all = exAll();
  if (tab === "knowledge") return all.filter(it => EX_KNOW_TYPES.includes(it.type) && it.category !== "islam");
  return all;
}
function exControls(){
  const p = exPrefs(), tm = state.exTime ?? p.time, it = state.exIntent ?? p.intent, prof = exProfile();
  return `<section class="ex-ctl" aria-label="${L("اختياراتك", "Your choices")}">
    <div class="ex-ctl-row"><span class="lbl">${L("معاك قد إيه؟", "How much time?")}</span><div class="ex-chips">${EX_TIMES.map(([v, a, e]) => `<button type="button" class="ex-chip" data-act="ex-time" data-v="${v}" aria-pressed="${(tm || 0) === v}">${v && v !== 1 && v !== 5 ? L(`${a} د`, e) : L(a, e)}</button>`).join("")}</div></div>
    <div class="ex-ctl-row"><span class="lbl">${L("عايز إيه؟", "In the mood for?")}</span><div class="ex-chips">${EX_INTENTS.map(([v, a, e]) => `<button type="button" class="ex-chip" data-act="ex-intent" data-v="${v}" aria-pressed="${it === v}">${L(a, e)}</button>`).join("")}</div></div>
    <div class="ex-ctl-row"><span class="lbl">${L("الموضوع", "Topic")}</span><div class="ex-chips"><button type="button" class="ex-chip" data-act="ex-only" data-c="" aria-pressed="${!state.exOnly}">${L("كله", "All")}</button>${prof.interests.map(c => `<button type="button" class="ex-chip" data-act="ex-only" data-c="${c}" aria-pressed="${state.exOnly === c}">${esc(exCatL(c))}</button>`).join("")}<button type="button" class="ex-chip ghost" data-act="ex-interests">${L("✎ اهتماماتك", "✎ Interests")}</button></div></div>
    </section>`;
}
/* one line that says what the filters are set to, so the sheet can stay closed */
function exFilterSummary(){
  const p = exPrefs(), tm = state.exTime ?? p.time, it = state.exIntent ?? p.intent, t = EX_TIMES.find(x => x[0] === (tm || 0)), m = EX_INTENTS.find(x => x[0] === it);
  return [t ? (t[0] && t[0] !== 1 && t[0] !== 5 ? L(`${t[1]} د`, t[2]) : L(t[1], t[2])) : "", m ? L(m[1], m[2]) : "", state.exOnly ? exCatL(state.exOnly) : ""].filter(Boolean).join(" · ");
}
function exHeader(){
  const tab = exTabOf();
  const search = `<form class="ex-search" data-form="ex-search" role="search"><input type="search" name="q" value="${esc(state.exQ || "")}" placeholder="${L("دوّر على موضوع أو كلمة", "Search a topic or word")}" aria-label="${L("بحث في المحتوى", "Search content")}"><button class="btn">${L("بحث", "Search")}</button>${state.exQ ? `<button type="button" class="btn ghost" data-act="ex-q-clear">${L("مسح", "Clear")}</button>` : ""}</form>
    <a class="btn sm" href="#library">${L("مكتبتي", "Library")}</a>`;
  const tabs = EX_TABS.map(([k, a, e]) => `<button type="button" class="ex-tab" data-act="ex-tab" data-k="${k}" aria-pressed="${tab === k}">${L(a, e)}</button>`).join("");
  const filters = ["for", "knowledge"].includes(tab) ? `<details class="ex-filters" id="ex-filters" ${state.exFiltOpen ? "open" : ""}><summary><span>${L("الفلاتر", "Filters")}</span> <span class="small muted">${esc(exFilterSummary())}</span></summary>${exControls()}</details>` : "";
  if ((state.settings || {}).look === "radio") return exRadioHead(tab, tabs) + `<div class="ex-head ex-r-search">${search}</div>` + filters;
  return `<div class="ex-head"><h1>${L("استكشف", "Explore")}</h1>
    ${search}</div>
    <nav class="ex-tabs" aria-label="${L("أقسام الاستكشاف", "Explore sections")}">${tabs}</nav>
    ${filters}`;
}
/* the radio look's Explore (owner's mock-up, 2026-12-22): a speaker grille with the title, the four tabs as stations under a
   dial needle, one «كمّل» item, four doors and a five-minute card. Search, Library, filters and the set stay below, as before. */
function exRadioHead(tab, tabs){
  const n = Math.max(0, EX_TABS.findIndex(t => t[0] === tab)), r = exResumeList(1)[0], s = S();
  const cont = r ? {t: esc(r.title), a: `data-act="${r.type === "video" ? "watch-open" : r.type === "interactive" ? "ex-show" : "ex-read"}" data-id="${esc(r.id)}"`, dir: exDir(r)}
    : {t: L(`وردك من القرآن: صفحة ${s.readingPage}`, `Your Quran reading: page ${s.readingPage}`), a: `data-act="q-go-page" data-p="${s.readingPage}"`, dir: ""};
  const door = (attr, ar, en) => `<${attr.startsWith("href") ? "a" : "button type=\"button\""} class="ex-r-door" ${attr}>${L(ar, en)}</${attr.startsWith("href") ? "a" : "button"}>`;
  return `<div class="ex-r-grille"><h1 class="ex-r-plate">${L("استكشف", "Explore")}</h1></div>
    <nav class="ex-r-dial" aria-label="${L("أقسام الاستكشاف", "Explore sections")}"><div class="ex-r-scale" aria-hidden="true"><span class="ex-r-needle" style="left:${12.5 + n * 25}%"></span></div><div class="ex-r-st" dir="ltr">${tabs}</div></nav>
    <section class="ex-r-card"><p class="ex-r-lbl">${L("كمّل من مكان ما وقفت", "Pick up where you left off")}</p><p class="ex-r-t" ${cont.dir}>${cont.t}</p><button type="button" class="btn ex-r-go" ${cont.a}>${L("كمّل", "Continue")}</button></section>
    <div class="ex-r-doors">${door('href="#hadith"', "رياض الصالحين", "Riyad as-Salihin")}${door('data-act="ex-tab" data-k="challenge"', "التحدي", "The challenge")}${door('href="#games"', "ألعاب", "Games")}${door('href="#learn"', "مسارات التعلّم", "Learning paths")}</div>
    <section class="ex-r-card ex-r-five"><div><p class="ex-r-lbl">${L("خمس دقايق؟", "Five minutes?")}</p><p class="ex-r-t">${L("حاجة صغيرة تتعلمها دلوقتي", "Something small to learn now")}</p></div><button type="button" class="btn ex-r-go" data-act="ex-preset" data-only="" data-intent="learn" data-time="5">${L("يلا", "Go")}</button></section>`;
}
/* the pick of the day: one longer or richer item, the same all day, never repeated in the set below */
function exFeatured(){
  const pool = exAll().filter(it => ["article", "interactive"].includes(it.type)); if (!pool.length) return null;
  const ctx = exCtx({seed: +todayKey().replace(/-/g, "") + 3, minutes: 0, intent: null, only: null, exclude: []});
  return exDaily("feat", pool, exProfile(), ctx, r => r.slice(0, 1), true)[0] || null;
}
function exFeaturedCard(it){
  const t = EX_TYPE[it.type] || ["", ""], id = esc(it.id);
  return `<section class="ex-feat k-${esc(it.category)}" aria-label="${L("اختيار النهارده", "Today's pick")}"><span class="ex-feat-k">${L("اختيار النهارده", "Today's pick")} · ${esc(exCatL(it.category))} · ${L(t[0], t[1])} · ${exDur(it.estimatedDuration)}</span>
    <h2 class="ex-display" ${exDir(it)}>${esc(it.title)}</h2>${it.summary ? `<p class="ex-sum" ${exDir(it)}>${esc(it.summary)}</p>` : ""}
    <button type="button" class="btn primary" data-act="ex-show" data-id="${id}">${it.type === "article" ? L("اقرأه", "Read it") : L("افتحه", "Open it")}</button></section>`;
}
function exSetHtml(items){
  return `<section class="ex-set" aria-label="${L("مجموعتك", "Your set")}">${items.length ? items.map(it => exCard(it, {wide: ["article", "interactive"].includes(it.type)})).join("") + exEnd() : exEmpty(exTabPool(exTabOf()))}</section>`;
}
/* 3.2: when nothing is left, say why, in plain words. Seen or already-known content is never brought back by itself: it stays
   in the library, the history and search. The counts come from the same pipeline (HayatiExplore.eligibility). */
function exEmpty(pool, opts = {}){
  const prof = exProfile(), ctx = exCtx(opts.ctx || {}), e = HayatiExplore.eligibility(pool, prof, ctx), n = k => e[k] || 0;
  if (!prof.interests.length) return exAskInterests();
  const filt = n("filter") + n("too-long") + n("unknown-duration") + n("not-a-video") + n("offline"), used = n("consumed") + n("already-seen") + n("known-information") + n("already-in-session"), ask = n("question-form");
  /* everything left here is a question or a card: discovery explains, practice asks, so say which door it is behind */
  if (ask && !used && !e.ok && !n("outside-subject")) return `<section class="ex-end ex-empty"><div class="ex-end-t">${L("الباقي هنا أسئلة وبطاقات", "What's left here is questions and cards")}</div><p>${L(`الاستكشاف بيشرح المعلومة على طول. الـ${ask} سؤال والبطاقة اللي فاضلين مستنيينك في التعلّم والمراجعة، عشان تجاوبهم وإنت جاهز.`, `Discovery explains the idea straight away. The ${ask} question${ask === 1 ? "" : "s"} and cards left are waiting in Learn and review, to answer when you're ready.`)}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn primary" data-act="ex-challenge" data-k="quran">${L("ابدأ أسئلة قرآنية", "Start Quran questions")}</button><a class="btn" href="#library">${L("المراجعة في مكتبتك", "Review in your library")}</a><a class="btn" href="#learn">${L("التعلّم", "Learn")}</a></div></section>`;
  /* nothing was seen and no filter is on: the interests themselves leave nothing here. Never say "you've seen everything". */
  if (!filt && !used){
    const gap = n("outside-subject") ? vidSubjectHelp() : "";
    return `<section class="ex-end ex-empty"><div class="ex-end-t">${gap ? L("المقاطع محتاجة موضوع", "Clips need a topic") : L("مفيش حاجة هنا دلوقتي", "Nothing here right now")}</div>${gap ? `<div>${gap}</div>` : `<p>${L("مفيش حاجة في اهتماماتك هنا دلوقتي. ضيف اهتمامات أكتر عشان نقترح عليك.", "Nothing in your interests here right now. Add more interests to get suggestions.")}</p>`}
      <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn ${gap ? "" : "primary"}" data-act="ex-interests">${L("ضيف اهتمامات", "Add interests")}</button></div></section>`;
  }
  /* The end of a set is never a dead end (owner decision, 2026-12-10: «أنا عايز دي متكونش بتخلص»). What is left here is
     said plainly, and every door that leads somewhere stays open: the rest of the corpus, everything the app holds, the
     items already seen, more interests, and the library with its review. Nothing on this screen says the content stops. */
  const why = filt && (state.exOnly || ctx.minutes || ctx.intent) ? L("الفلاتر اللي اخترتها (الموضوع أو الوقت أو المزاج) ضيّقت الاختيار. جرّب تشيل فلتر.", "Your filters (topic, time or mood) narrowed it down. Try removing one.")
    : L(`شفت كل اللي هنا في اهتماماتك${used ? ` (${used} حاجة شفتها أو معلومتها اتكررت قبل كده)` : ""}. وفاضل كتير لسه ما وصلكش.`, `You've been through what's here for your interests${used ? ` (${used} items seen or repeating something you know)` : ""}. Plenty is still ahead.`);
  const left = islLeft(), more = left ? `<button type="button" class="btn primary" data-act="ex-grow">${L(`افتح ${left} كمان من المصحف والحديث`, `Open ${left} more from the Quran and the hadith`)}</button>` : "";
  return `<section class="ex-end ex-empty"><div class="ex-end-t">${filt && state.exOnly ? L("مفيش حاجة بالفلاتر دي", "Nothing with these filters") : L("خلصت المجموعة اللي هنا", "You've finished what's here")}</div><p>${why}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap">${state.exOnly ? `<button type="button" class="btn primary" data-act="ex-clear-filters">${L("شيل الفلاتر", "Clear filters")}</button>` : more}
      <button type="button" class="btn ${!left && !state.exOnly ? "primary" : ""}" data-act="ex-browse" data-k="all">${L("افتح كل حاجة", "Open everything")}</button>
      <button type="button" class="btn" data-act="ex-browse" data-k="seen">${L("هات حاجة شفتها قبل كده", "Show me something I've seen")}</button>
      <button type="button" class="btn" data-act="ex-interests">${L("ضيف اهتمامات", "Add interests")}</button>
      <a class="btn" href="#library">${L("مكتبتك والمراجعة", "Your library and review")}</a></div>
    <p class="small muted" style="margin-top:8px">${L("المصحف كله والحديث والأذكار جوه التطبيق، والجديد بينزل مع كل تحديث.", "The whole Quran, the hadith and the adhkar are inside the app, and new content arrives with each update.")}</p></section>`;
}
function exAskInterests(){
  return `<section class="ex-end ex-empty"><div class="ex-end-t">${L("اختار اهتماماتك الأول", "Pick your interests first")}</div><p>${L("بنقترح بس من المواضيع اللي إنت اخترتها. اختار موضوع واحد على الأقل.", "Suggestions come only from topics you chose. Pick at least one.")}</p><button type="button" class="btn primary" data-act="ex-interests">${L("اختار اهتماماتك", "Pick your interests")}</button></section>`;
}
/* ---------- everything the app holds (the door out of a finished set) ----------
   "all": every published item, whatever the interests and whatever was seen, the untouched ones first. "seen": the person's
   own history, newest first. Neither is a recommendation: nothing here is ranked, nothing is hidden, and a card that was taken
   in is marked by its own row. */
function exBrowsePool(kind){
  const lib = state.library || {};
  if (kind === "seen") return Object.keys(lib).filter(id => HayatiExplore.libraryState(lib[id], exLookup(id)) !== null)
    .map(id => exGet(id)).filter(Boolean).sort((a, b) => ((lib[b.id] || {}).l || 0) - ((lib[a.id] || {}).l || 0));
  return exAll().slice().sort((a, b) => ((lib[a.id] && lib[a.id].l) || 0) - ((lib[b.id] && lib[b.id].l) || 0) || a.id.localeCompare(b.id));
}
function exBrowseView(){
  const kind = state.exBrowse === "seen" ? "seen" : "all", pool = exBrowsePool(kind), n = state.exBrowseN || EX_PAGE, shown = pool.slice(0, n);
  return `<button type="button" class="btn ghost" data-act="ex-browse-close">${L("‹ رجوع", "‹ Back")}</button>
    <section class="ex-sec"><h2>${kind === "seen" ? L("حاجات شفتها قبل كده", "Things you've seen") : L("كل اللي في التطبيق", "Everything in the app")} <span class="small muted">${pool.length}</span></h2>
    <p class="small muted" style="margin:0 0 10px">${kind === "seen" ? L("سجلك كله، الأحدث الأول. افتح أي حاجة تاني، والمراجعة بتحسب.", "Your whole history, newest first. Open anything again; review still counts.") : L("كل حاجة منشورة، من غير ترتيب ولا اقتراح. اللي شفته موجود في سجلك.", "Everything published, in no particular order. What you've seen stays in your history.")}</p>
    ${shown.length ? `<div class="ex-list">${shown.map(exRow).join("")}</div>${pool.length > n ? `<div class="row" style="justify-content:center;margin-top:12px"><button type="button" class="btn" data-act="ex-browse-more">${L(`اعرض ${Math.min(EX_PAGE, pool.length - n)} كمان`, `Show ${Math.min(EX_PAGE, pool.length - n)} more`)}</button></div>` : ""}` : `<div class="empty">${L("لسه ما شفتش حاجة.", "Nothing seen yet.")}</div>`}</section>`;
}

/* ---------- Riyad al-Salihin, in order (#hadith) ----------
   Hadith by hadith number with its book, a real position in a real book rather than a feed. The card is the same card as
   everywhere else, so saving, sharing and answering work on it. The Quran in order is the mushaf and the adhkar in order
   are the adhkar page, both under worship. */
function exCorpusJumps(off){
  const books = [...new Set((DATA.hadith ? DATA.hadith.h : []).map(x => x[1]))], cur = DATA.hadith && DATA.hadith.h[off] ? DATA.hadith.h[off][1] : "";
  return `<label class="small">${L("الكتاب", "Book")} <select data-change="ex-corpus-book">${books.map(b => `<option value="${esc(b)}" ${b === cur ? "selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`;
}
function exCorpusTab(){
  const sec = "hadith";
  const total = corpusCount(sec), off = Math.max(0, Math.min(state.exCorpusOff || 0, Math.max(0, total - 1))), n = state.exCorpusN || EX_PAGE;
  const items = corpusPage(sec, off, n), last = Math.min(total, off + items.length);
  return `<section class="ex-sec">
    <h2>${L("رياض الصالحين", "Riyad as-Salihin")} <span class="small muted">${L("بالترتيب", "in order")}</span></h2>
    <div class="row small" style="gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0 12px">${exCorpusJumps(off)}</div>
    ${items.length ? `<div class="ex-set">${items.map(it => exCard(it)).join("")}</div>` : `<div class="empty loading">${L("بنحمّل المحتوى…", "Loading…")}</div>`}
    <div class="row" style="gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">
      <button type="button" class="btn" data-act="ex-corpus-page" data-d="-1" ${off <= 0 ? "disabled" : ""}>${L("‹ اللي قبله", "‹ Previous")}</button>
      <span class="small muted">${L(`${(off + 1)}–${last} من ${total}`, `${off + 1}–${last} of ${total}`)}</span>
      <button type="button" class="btn" data-act="ex-corpus-page" data-d="1" ${last >= total ? "disabled" : ""}>${L("اللي بعده ›", "Next ›")}</button>
    </div></section>`;
}

/* ---------- challenges ----------
   Questions generated from the corpus, and the logic puzzles. A question is only ever asked where the person came to answer
   it: nothing here reaches discovery (ASK_TYPES in js/explore-engine.js). Each Quran question opens its ayah in the mushaf,
   and each hadith question shows the hadith, its book and its reference with the answer, so the answer is checkable. */
/* weighted draw without replacement: the strong and recent sightings come up first, and the order still moves with the
   seed so the same person does not get the same five every time */
function drawWeighted(pool, want, r){
  const left = pool.slice(), out = [];
  while (out.length < want && left.length){
    const w = left.map(x => questionWeight("isl-" + (x.qk === "hcomplete" ? "hadith-" + x.n : "ayah-" + x.s + "-" + x.a)));
    const total = w.reduce((a, b) => a + b, 0); let t = r() * total, i = 0;
    while (i < left.length - 1 && t > w[i]){ t -= w[i]; i++; }
    out.push(left[i]); left.splice(i, 1);
  }
  return out;
}
/* A session: "mix" takes from both kinds in the proportion the person actually has (so someone who only read Quran is never
   asked a hadith question), "quran" and "hadith" stay to their own kind, "logic" is the puzzles, which carry their own text. */
/* three tiles come from the logic game's bank (content/games/logic-pack.json, loaded by logicFetch in js/games.js, every
   answer re-proved by tools/games/puzzles/solve.mjs), split by family; riddles and estimates are quiz items by tag */
const EX_BANK = {math: ["seq", "traps", "count", "weigh", "scale", "jugs", "sets", "clock"], reason: ["order", "seat", "grid", "liar", "dir", "code", "curated"], words: ["word", "letters", "analogy", "odd"]};
const EX_TAG = {riddle: "riddle", estimate: "everyday-estimation"};
const exBankPool = k => (typeof LOGIC_BANK === "undefined" ? [] : LOGIC_BANK).filter(x => EX_BANK[k].includes(x.f));
const exTagPool = k => CONTENT.items.filter(it => it.type === "quiz" && (it.tags || []).includes(EX_TAG[k]) && exOk(it));
function exBankItem(x){
  const t = v => Array.isArray(v) ? L(v[0], v[1] || v[0]) : String(v);
  return {id: "lp-" + x.id, bank: true, opts: x.f === "odd" || x.f === "grid" || !exNorm(t(x.options[x.answer])), type: "quiz", category: "logic", language: L("ar", "en"), estimatedDuration: 45,
    quiz: {q: t(x.q) + (x.seq ? " " + x.seq.join("، ") + "، ؟" : ""), options: x.options.map(t), answer: x.answer, explain: t(x.ex)}};
}
function challengeIds(kind, n){
  if (EX_BANK[kind]){ state.exBankItems = shuffleR(rng((state.exSeed || 1) + 53), exBankPool(kind)).slice(0, n).map(exBankItem); return state.exBankItems.map(it => it.id); }
  if (EX_TAG[kind]) return shuffleR(rng((state.exSeed || 1) + 59), exTagPool(kind)).slice(0, n).map(it => it.id);
  if (kind === "logic"){ const pool = CONTENT.items.filter(it => it.type === "puzzle" && exOk(it)); return shuffleR(rng((state.exSeed || 1) + 37), pool).slice(0, n).map(it => it.id); }
  const q = myQuestions("quran"), h = myQuestions("hadith"), r = rng((state.exSeed || 1) + (kind === "hadith" ? 23 : kind === "quran" ? 11 : 41));
  let wantQ, wantH;
  if (kind === "hadith"){ wantQ = 0; wantH = n; }
  else if (kind === "quran"){ wantQ = n; wantH = 0; }
  else { const both = q.length + h.length; wantQ = both ? Math.round(n * q.length / both) : 0; wantH = Math.min(n - wantQ, h.length); wantQ = Math.min(n - wantH, q.length); }
  const out = drawWeighted(q, Math.min(wantQ, q.length), r).concat(drawWeighted(h, Math.min(wantH, h.length), r));
  return shuffleR(r, out).map(x => x.id);
}
function exChallengeTab(){
  const quranN = myQuestions("quran").length, hadithN = myQuestions("hadith").length, logicN = CONTENT.items.filter(it => it.type === "puzzle" && exOk(it)).length;
  const src = questionSource(), mixN = quranN + hadithN;
  if (typeof logicFetch === "function" && !LOGIC_META) logicFetch().then(m => { if (m && state.view === "explore" && !state.exChallenge) render(); });
  if (state.exChallenge){
    const items = state.exChallenge.ids.map(id => exFind(id)).filter(Boolean);
    /* a puzzle is done once its answer is shown; the score counts only cards with a right option */
    const done = items.filter(it => state.exAns[it.id] !== undefined || (it.type === "puzzle" && state.exOpen && state.exOpen.has(it.id))).length;
    const scored = items.filter(it => it.type !== "puzzle"), right = scored.filter(it => state.exAns[it.id] === exKey(it)).length;
    const typedN = items.filter(it => state.exTyped && state.exTyped.has(it.id)).length;
    return `<button type="button" class="btn ghost" data-act="ex-challenge-end">${L("‹ رجوع للتحديات", "‹ Back to challenges")}</button>
      <section class="ex-sec"><h2>${L("التحدي", "The challenge")} <span class="small muted">${L(`${done} من ${items.length}`, `${done} of ${items.length}`)}</span></h2>
      ${items.length ? `<div class="ex-set">${items.map(it => exCard(it, it.bank ? {noActs: true, noSeen: true} : {})).join("")}</div>` : `<div class="empty">${L("مفيش أسئلة متاحة دلوقتي.", "No questions available right now.")}</div>`}
      ${items.length && done === items.length ? `<section class="ex-end"><div class="ex-end-t">${(scored.length ? L(`خلصت التحدي · ${right} صح من ${scored.length}`, `Challenge done · ${right} right of ${scored.length}`) : L("خلصت التحدي", "Challenge done")) + (typedN ? L(` · ${typedN} من غير اختيارات`, ` · ${typedN} without the options`) : "")}</div>
        <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn primary" data-act="ex-challenge" data-k="${esc(state.exChallenge.k)}">${L("تحدي تاني", "Another challenge")}</button><a class="btn" href="#library">${L("المراجعة", "Review")}</a></div></section>` : ""}</section>`;
  }
  const card = (k, title, count, emptyText, own) => count
    ? `<button type="button" class="ex-tile" data-act="ex-challenge" data-k="${k}"><b>${title}</b><span>${own ? L(`${count} لغز · حوالي 5 دقايق`, `${count} puzzles · about 5 min`) : L(`${count} سؤال من اللي شفته · حوالي ٥ دقايق`, `${count} questions from what you've seen · about 5 min`)}</span></button>`
    : `<div class="ex-tile off" data-k="${k}"><b>${title}</b><span>${emptyText}</span></div>`;
  const none = !mixN;
  return `<section class="ex-sec"><h2>${L("تحديات", "Challenges")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("الأسئلة دي عن حاجات عدّت عليك في استكشف: آية قريتها أو حديث شفته، والإجابة بتظهر مع مصدرها عشان تتأكدها. والألغاز لوحدها، مش محتاجة معرفة دينية.", "These questions are about what you have already been through in Explore: an ayah you read or a hadith you saw, and every answer comes with its source so you can check it. The puzzles are separate and need no religious knowledge.")}</p>
    ${none ? `<div class="empty">${L("لسه ما شفتش حاجة تتسأل عنها. افتح استكشف، واقرأ آية أو حديث، وأول ما تعدّي عليك هتلاقي أسئلتها هنا.", "Nothing to be asked about yet. Open Explore, read an ayah or a hadith, and the questions about them appear here.")}<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="btn primary" data-act="ex-tab-for">${L("افتح استكشف", "Open Explore")}</button></div></div>` : ""}
    <div class="ex-tiles">${mixN ? card("mix", L("تحدي من اللي شفته", "A challenge from what you've seen"), mixN, "") : ""}${card("quran", L("أسئلة قرآنية", "Quran questions"), quranN, L("لسه ما شفتش آيات", "No ayahs seen yet"))}${card("hadith", L("أسئلة الحديث", "Hadith questions"), hadithN, L("لسه ما شفتش أحاديث", "No hadith seen yet"))}${card("logic", L("ألغاز ومنطق", "Puzzles and logic"), logicN, L("مفيش ألغاز", "No puzzles"), true)}${card("math", L("حساب ذهني", "Mental math"), exBankPool("math").length, L("مش متاح دلوقتي", "Not available right now"), true)}${card("reason", L("منطق واستنتاج", "Logic and deduction"), exBankPool("reason").length, L("مش متاح دلوقتي", "Not available right now"), true)}${card("words", L("ألغاز لغة", "Word puzzles"), exBankPool("words").length, L("مش متاح دلوقتي", "Not available right now"), true)}${card("riddle", L("فوازير", "Riddles"), exTagPool("riddle").length, L("مفيش فوازير", "No riddles"), true)}${exTagPool("estimate").length ? card("estimate", L("تقدير أرقام", "Estimates"), exTagPool("estimate").length, "", true) : ""}</div>
    ${src.fresh && mixN ? `<p class="small muted" style="margin:10px 0 0">${L("الأسئلة دي من المجموعة اللي شفتها دلوقتي. اللي هتقراه بعد كده هو اللي هيجيله أسئلة.", "These are from the set you were just shown. What you read from now on is what gets questions.")}</p>` : ""}
    <div class="row" style="margin-top:12px"><a class="btn" href="#learn">${L("الأسئلة المستحقة للمراجعة", "Questions due for review")}</a></div></section>${exGamesSec()}`;
}

/* the clips the Videos tab and the viewer may offer: policy, interests and history (browse mode: a clip whose tile was on
   screen stays, one that was played leaves). "Watched" lists the played ones on purpose (explicit replay). */
/* opts.recommend: false keeps the manual Videos tab complete (a clip with no subject can still be opened by hand there);
   every automatic path leaves it on, so a clip nobody could place is never recommended */
function exVideoPool(watched, opts){
  const vids = exAll().filter(it => it.type === "video");
  if (watched) return vids.filter(it => HayatiExplore.isConsumed(libOf(it.id), it));
  const prof = exProfile(), ctx = exCtx({mode: "browse", minutes: 0, intent: null, only: null, exclude: [], online: true, recommend: !(opts && opts.recommend === false)});
  return vids.filter(it => !HayatiExplore.blocked(it, prof, ctx));
}
/* The owner's default view (2026-12-11): the videos tab and the clip catalog open on clips of 1 to 10 minutes, and «كل
   الأطوال» widens to everything the policy allows (VIDEO_POLICY 30 to 900 s). It is a view, not a rule: nothing outside
   it is refused. The owner's own clips were never measured, so no length hides them. The choice lives for the session. */
const CLIP_VIEW = [60, 600];
const clipInView = v => !!state.clipAllLengths || vSpeaker(v) === "mine" || (v.video.durationSeconds >= CLIP_VIEW[0] && v.video.durationSeconds <= CLIP_VIEW[1]);
/* only the chip in force carries a number, so every number on the page counts the range that is showing */
const clipLenChips = n => `<div class="ex-chips one-row" role="group" aria-label="${L("المدة", "Length")}" data-clips-range="${state.clipAllLengths ? "all" : "60-600"}" style="margin-bottom:8px">${[["", L("من دقيقة لـ 10 دقايق", "1 to 10 min")], ["all", L("كل الأطوال", "All lengths")]].map(([k, label]) => { const on = !!state.clipAllLengths === !!k;
  return `<button type="button" class="ex-chip" data-act="clip-len" data-k="${k}" aria-pressed="${on}">${label}${on ? ` <span class="muted">${n}</span>` : ""}</button>`; }).join("")}</div>`;
function exVideosTab(){
  clipWireFrames(); setTimeout(chipsWire, 0);
  const prof = exProfile(); if (!prof.interests.length) return `<section class="ex-sec">${exAskInterests()}</section>`;
  if (!prof.interests.includes("video")) return `<section class="ex-sec"><div class="empty">${L("المقاطع مش من اهتماماتك، فمش بنقترح منها. تقدر تضيفها في أي وقت.", "Clips aren't among your interests, so none are suggested. You can add them any time.")}<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="btn primary" data-act="ex-add-interest" data-c="video">${L("ضيف المقاطع لاهتماماتك", "Add clips to your interests")}</button></div></div></section>`;
  const watched = state.exVidWatched, nWatched = exVideoPool(true).filter(clipInView).length;
  const all = exVideoPool(watched, { recommend: false }).filter(clipInView);
  /* Two rules hold this screen together, and both are about the same thing: a filter that is in force must have a chip on
     screen, and a chip's number must be the number of tiles tapping it shows.
       - a speaker whose chip would not be drawn is cleared, so the grid is never filtered by something untappable;
       - a topic that the chosen speaker has nothing in, or that leaves no topic row at all, is cleared for the same reason.
     The speaker row is then built inside the topic, so it never offers a chip whose number is zero. */
  const speakersIn = list => HayatiExplore.VIDEO_POLICY.speakers.filter(k => list.some(v => vSpeaker(v) === k))
    .concat(list.some(v => vSpeaker(v) === "mine") ? ["mine"] : []);
  let sp = state.exVidSpk || "", f = state.exVidTopic || "";
  if (sp && !speakersIn(all).includes(sp)) sp = "";
  const topicsFor = k => [...new Set(all.filter(v => !k || vSpeaker(v) === k).map(vTopic).filter(Boolean))];
  if (f && (topicsFor(sp).length < 2 || !topicsFor(sp).includes(f))) f = "";
  const inTopic = v => !f || vTopic(v) === f;
  const spks = speakersIn(all.filter(inTopic));
  if (sp && !spks.includes(sp)) sp = "";
  state.exVidSpk = sp; state.exVidTopic = f;
  const bySpk = all.filter(v => !sp || vSpeaker(v) === sp), topics = topicsFor(sp);
  const list = bySpk.filter(inTopic), n = state.exVidN || EX_PAGE, shown = list.slice(0, n);
  const cnt = k => all.filter(v => vSpeaker(v) === k && inTopic(v)).length;
  const chip = (k, label, c) => `<button type="button" class="ex-chip" data-act="ex-vid-spk" data-k="${esc(k)}" aria-pressed="${sp === k}">${esc(label)}${c != null ? ` <span class="muted">${c}</span>` : ""}</button>`;
  /* the empty line names the reason that actually holds. A scholar is named only when a scholar is the reason: a selection
     that survives into an empty pool is cleared above, and an empty pool is explained by its own cause (nothing watched yet,
     everything watched, or clips that live in subjects the person has not turned on). */
  const empty = !all.length
    ? (watched ? L("لسه ما اتفرجتش على مقاطع.", "No watched clips yet.")
      : vidSubjectGap() && vidSubjectHelp() ? vidSubjectHelp()
      : nWatched && exAll().some(it => it.type === "video") ? L("اتفرجت على كل المقاطع المتاحة. اللي شفته تحت «اتفرجت عليها»، والجديد هيظهر هنا أول ما ينزل.", "You've watched every clip available. The ones you saw are under “Watched”, and new ones appear here when they arrive.")
      : L("مفيش مقاطع جديدة هنا دلوقتي.", "No new clips here right now.") + (nWatched ? " " + L("المقاطع اللي شفتها تحت «اتفرجت عليها».", "The ones you watched are under “Watched”.") : ""))
    : sp && !list.length ? L(`مفيش مقاطع من ${vidSpeakerL(sp)} هنا دلوقتي.`, `No clips from ${vidSpeakerL(sp)} here right now.`)
    : L("مفيش مقاطع هنا دلوقتي.", "No clips here right now.");
  return `<section class="ex-sec">
    <div class="row" style="justify-content:flex-end;margin-bottom:8px"><a class="btn sm ghost" href="#clips">${L("كتالوج المقاطع بالموضوع", "Clip catalog by subject")}</a></div>
    ${clipLenChips(all.length)}
    <div class="ex-chips one-row" data-sel="${esc(sp || "")}" role="group" aria-label="${L("المتحدث", "Speaker")}" style="margin-bottom:8px">${chip("", L("الكل", "All"), null)}${spks.map(k => chip(k, vidSpeakerL(k), cnt(k))).join("")}${nWatched ? `<button type="button" class="ex-chip" data-act="ex-vid-watched" aria-pressed="${!!watched}">${L("اتفرجت عليها", "Watched")} <span class="muted">${nWatched}</span></button>` : ""}</div>
    ${topics.length > 1 ? `<div class="ex-chips one-row" data-sel="${esc(f || "")}" role="group" aria-label="${L("الموضوع", "Topic")}" style="margin-bottom:12px"><button type="button" class="ex-chip" data-act="ex-vid-topic" data-k="" aria-pressed="${!f}">${L("كل المواضيع", "All topics")}</button>${topics.map(t => `<button type="button" class="ex-chip" data-act="ex-vid-topic" data-k="${esc(t)}" aria-pressed="${f === t}">${esc(vidTopicL(t))}</button>`).join("")}</div>` : ""}
    ${shown.length ? `<div class="ex-vgrid">${shown.map(v => `<button type="button" class="ex-vtile" data-act="watch-open" data-id="${esc(v.id)}" data-seen="${esc(v.id)}"><span class="ex-vthumb" data-fit="${clipFitOf(v)}"><img src="${clipThumb(v, v.video.frameSize || "hqdefault")}" alt="" loading="lazy" decoding="async" data-fb="${esc(v.video.youtube)}" data-size="${esc(v.video.frameSize || "hqdefault")}">${clipFitOf(v) === "fill" ? `<span class="ex-vdur">${exDur(v.estimatedDuration)}</span>` : ""}</span><b ${exDir(v)}>${esc(v.title)}</b><span class="small muted">${esc(vidSpeakerL(vSpeaker(v)) || v.video.channel || "")}${clipFitOf(v) === "whole" ? ` · ${esc(exDur(v.estimatedDuration))}` : ""}</span></button>`).join("")}</div>
      ${list.length > n ? `<div class="row" style="justify-content:center;margin-top:12px"><button type="button" class="btn" data-act="ex-vid-more">${L(`اعرض ${Math.min(EX_PAGE, list.length - n)} كمان`, `Show ${Math.min(EX_PAGE, list.length - n)} more`)}</button></div>` : ""}` : `<div class="empty">${empty}</div>`}</section>`;
}
/* ---------- Clip catalog (#36) ----------
   The catalog is not a second feed: it is the same clips the app already carries, laid out by the subject each clip
   carries in its own title, so a subject can be opened on purpose instead of waited for. Two rules hold it:
     - a clip the video policy refuses is not here at all. The engine filters before the page sees anything, so a clip
       waiting on a check cannot be shown by this screen, by a link or by a search;
     - nothing about how a clip was approved is shown. The page says what a clip is, never how it got here.
   The empty line is the file's own words (content/clip-catalog.json appEmptyState), kept identical by content:validate. */
const CLIP_CATALOG_EMPTY = ["مفيش مقاطع هنا لسه. بنحط المقطع لما نتأكد منه، واللي مش متأكدين منه ما بينزلش.", "Nothing here yet. A clip goes in once we are sure of it, and what we are not sure of stays out."];
function clipCatalogGroups(){ return HayatiExplore.clipsByTopic(exAll().filter(it => it.type !== "video" || clipInView(it))); }
function clipCatalogTile(v){
  return `<button type="button" class="ex-vtile" data-act="watch-open" data-id="${esc(v.id)}" data-seen="${esc(v.id)}"><span class="ex-vthumb" data-fit="${clipFitOf(v)}"><img src="${clipThumb(v, v.video.frameSize || "hqdefault")}" alt="" loading="lazy" decoding="async" data-fb="${esc(v.video.youtube)}" data-size="${esc(v.video.frameSize || "hqdefault")}">${clipFitOf(v) === "fill" ? `<span class="ex-vdur">${exDur(v.estimatedDuration)}</span>` : ""}</span><b ${exDir(v)}>${esc(v.title)}</b><span class="small muted">${esc(vidSpeakerL(vSpeaker(v)) || v.video.channel || "")}${clipFitOf(v) === "whole" ? ` · ${esc(exDur(v.estimatedDuration))}` : ""}</span></button>`;
}
function viewClips(){
  needContent(); clipWireFrames();
  const head = `<div class="daybar"><div><h1>${L("كتالوج المقاطع", "Clip catalog")}</h1><div class="sub">${L("كل مقطع في موضوعه، والموضوع اللي فيه مقاطع أكتر بيجي الأول.", "Every clip under its subject, the subject with the most clips first.")}</div></div><div class="nav"><button type="button" class="btn" data-act="ex-go-videos">${L("‹ الفيديوهات", "‹ Videos")}</button></div></div>`;
  if (!contentUsable()) return head + `<section class="ex-sec"><div class="empty">${CONTENT.status === "error" ? L("تعذّر تحميل المقاطع. هتظهر لما النت يرجع.", "Couldn't load the clips. They appear when you're back online.") : L("بنحمّل المقاطع…", "Loading clips…")}</div></section>`;
  const groups = clipCatalogGroups(), total = groups.reduce((a, g) => a + g.count, 0);
  if (!total) return head + `<section class="ex-sec">${clipLenChips(0)}<div class="empty" data-clips-empty>${L(CLIP_CATALOG_EMPTY[0], CLIP_CATALOG_EMPTY[1])}</div></section>`;
  return head + `<section class="ex-sec" data-clips-total="${total}">${clipLenChips(total)}${groups.map(g => `<section class="ex-sec" data-clips-topic="${esc(g.topic)}"><h2>${esc(vidTopicL(g.topic))} <span class="muted small">${g.count}</span></h2><div class="ex-vgrid">${g.clips.map(clipCatalogTile).join("")}</div></section>`).join("")}</section>`;
}
/* the games sit inside Challenges (owner, 2026-12-11): play happens on #games */
function exGamesSec(){
  const games = typeof GAMES_LIST !== "undefined" ? GAMES_LIST : [];
  return games.length ? `<section class="ex-sec"><h2>${L("ألعاب", "Games")}</h2><p class="small muted" style="margin:0 0 10px">${L("ألعاب تشغّل الدماغ، من غير عدّاد وقت ولا سلاسل أيام. تقدر تقف في أي وقت وتكمّل بعدين.", "Games that work your brain, with no timers or streaks. Stop any time and pick up later.")}</p>
    <div class="ex-cols">${games.map(g => { const c = typeof gContinue === "function" ? gContinue(g.id) : ""; return `<button type="button" class="ex-col c-game" data-act="g-go" data-k="${esc(g.id)}"><b>${esc(L(g.ar, g.en))}</b><span>${esc(L(g.descAr || "", g.descEn || ""))}</span>${c ? `<span class="g-cont">${esc(c)}</span>` : ""}</button>`; }).join("")}</div></section>` : "";
}
function exLoadNote(){
  if (CONTENT.status === "error") return `<div class="banner ex-retry" role="status">${L("تعذّر تحميل المحتوى. بنعرض المتاح على الجهاز بس.", "Content couldn't load. Showing only what's on this device.")} <button type="button" class="btn sm" data-act="ex-retry">${L("حاول تاني", "Try again")}</button></div>`;
  if (CONTENT.status === "partial") return `<div class="banner ex-retry" role="status">${L(`جزء من المحتوى ما اتحمّلش (${CONTENT.failed.length}). الباقي شغّال عادي.`, `Part of the content didn't load (${CONTENT.failed.length}). The rest works as usual.`)} <button type="button" class="btn sm" data-act="ex-retry">${L("حاول تاني", "Try again")}</button></div>`;
  return "";
}
function viewExplore(){
  /* the Quran, hadith and adhkar files (about 2 MB) are only needed once a set is shown: not for the interest picker or the night lock.
     3.2: the content packages neither. With no interests nothing is suggested, so nothing is downloaded until a topic is chosen. */
  const needIsl = () => { need("quran"); need("hadith"); need("adhkar"); };
  if (state.exRead){ needContent(); return readerView(); }
  if (state.exShow){ needContent(); if (String(state.exShow).startsWith("isl-")) needIsl(); const it = exGet(state.exShow);
    return `<button type="button" class="btn ghost" data-act="ex-unshow">${L("‹ رجوع", "‹ Back")}</button>` + (it ? exCard(it) : !contentUsable() && CONTENT.status !== "error" ? `<div class="empty loading">${L("بنحمّل…", "Loading…")}</div>` : `<div class="empty">${L("العنصر ده مش متاح. ممكن يكون اتشال أو لسه تحت المراجعة.", "This item isn't available. It may have been removed or still be under review.")}</div>`); }
  const p = exPrefs(), first = !Array.isArray(p.interests), none = !first && !exInterests().length;
  if (exNightLocked()) return `<div class="ex-head"><h1>${L("استكشف", "Explore")}</h1></div><section class="card"><h2>${L("وقت النوم", "Bedtime")}</h2><p>${L("اخترت إن الاستكشاف يقفل من وقت النوم لحد الفجر.", "You chose to close Explore from bedtime until Fajr.")}</p><div class="row" style="gap:8px"><button class="btn" data-act="open-adhkar" data-n="أذكار النوم">${L("أذكار النوم", "Adhkar before sleep")}</button><button class="btn ghost" data-act="ex-unlock">${L("افتحه المرة دي", "Open it this time")}</button></div></section>`;
  if (first || none || state.exPickOpen) return `<div class="ex-head"><h1>${L("استكشف", "Explore")}</h1></div>` + interestsPicker(first || none);
  needContent();
  needIsl();
  const head = exHeader() + exLoadNote(), tab = exTabOf();
  if (state.exQ) return head + exSearchResults();
  /* the door out of a finished set: everything the app holds, or the person's own history */
  if (state.exBrowse) return head + exBrowseView();
  if ((CONTENT.status === "idle" || CONTENT.status === "loading") && !DATA.quran) return head + `<div class="card"><div class="empty">${L("بنجهّز المحتوى…", "Getting things ready…")}</div></div>`;
  if (tab === "videos") return head + exVideosTab();
  if (tab === "challenge") return head + exChallengeTab();
  /* for / knowledge: a finite set. It is rebuilt once more content arrives only if it came out empty or was built
     before the library loaded, and only while nothing in it was touched, so what the person is reading never changes under them. */
  const untouched = !Object.keys(state.exAns).length && !state.exOpen.size;
  const stale = state.exSet && ((!state.exSet.ids.length && exTabPool(tab).length > (state.exSet.pool || 0)) || (!state.exSet.lib && contentUsable()));
  if (!state.exSet || state.exSet.tab !== tab || (untouched && stale)){ if (state.exSet && state.exSession && state.exSet.tab === tab){ state.exSession.ids = state.exSession.ids.filter(id => !state.exSet.ids.includes(id)); state.exSession.sets--; } exNewSet(); }
  if (state.exSet.visit !== state.visit && contentUsable()) exRecheckSet();
  const feat = tab === "for" ? exFeatured() : null, items = state.exSet.ids.map(id => exGet(id)).filter(Boolean).filter(it => !feat || it.id !== feat.id), calm = exCalm();
  const calmNote = calm ? `<p class="small ex-calm-note">${L("🌙 وضع المساء: اختيارات أهدى.", "🌙 Evening mode: calmer picks.")} <button type="button" class="btn sm ghost" data-act="ex-calm-off">${L("اقفله", "Turn off")}</button></p>` : "";
  return head + (feat ? exFeaturedCard(feat) : "") + calmNote + exSetHtml(items) + (tab === "for" ? exContinue() : "") + exSettingsCard();
}
function exSettingsCard(){
  const p = exPrefs();
  return `<details class="card ex-settings" id="ex-settings" ${state.exSettingsOpen ? "open" : ""}><summary><b>${L("إعدادات الاستكشاف", "Explore settings")}</b></summary><div class="stack" style="gap:12px;margin-top:10px">
    <label class="row small" style="gap:8px" for="ex-level">${L("المستوى", "Level")} <select id="ex-level" data-change="ex-level">${[[1, "سهل", "Easy"], [2, "متوسط", "Medium"], [3, "متقدم", "Advanced"]].map(([v, a, e]) => `<option value="${v}" ${p.level === v ? "selected" : ""}>${L(a, e)}</option>`).join("")}</select></label>
    <label class="row small" style="gap:8px" for="ex-limit">${L("فكّرني بعد", "Remind me after")} <select id="ex-limit" data-change="ex-limit">${[0, 10, 15, 30, 45, 60].map(v => `<option value="${v}" ${p.limit === v ? "selected" : ""}>${v ? L(minsAr(v), `${v} min`) : L("من غير تذكير", "No reminder")}</option>`).join("")}</select></label>
    <label class="row small" style="gap:8px"><input type="checkbox" data-change="ex-calm" ${p.calm !== "off" ? "checked" : ""}> ${L("اختيارات أهدى بعد العشاء", "Calmer picks after Isha")}</label>
    <label class="row small" style="gap:8px"><input type="checkbox" data-change="ex-night" ${p.nightLock ? "checked" : ""}> ${L("اقفل الاستكشاف والفيد الصحي من وقت النوم لحد الفجر", "Close Explore and the healthy feed from bedtime until Fajr")}</label>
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
const exPathCard = p => `<button type="button" class="path-card k-${esc(p.category)}" data-act="ex-path" data-p="${esc(p.id)}"><span class="ex-cat k-${esc(p.category)}">${esc(exCatL(p.category))}</span><b>${esc(p.title)}</b><span class="small">${esc(p.summary)}</span>
    <span class="small muted">${L(`${p.items.length} دروس · حوالي ${minsAr(p.mins)}`, `${p.items.length} lessons · about ${p.mins} min`)}</span><span class="bar"><i style="width:${pct(p.done, p.items.length)}%"></i></span><span class="btn sm ${p.done ? "" : "primary"}">${p.done === p.items.length ? L("راجعه", "Revisit") : p.done ? L("كمّل", "Continue") : L("ابدأ", "Start")}</span></button>`;
/* four levels, never mixed up (3.1): exposure = seen; practice = answered or worked through; understanding = answered right
   again after a spaced gap (review box 2+); completion = every item of a path done */
function learnLevels(paths){
  const lib = Object.values(state.library || {}), seen = lib.filter(r => r.st && !HayatiExplore.bookmarkOnly(r)).length, practised = lib.filter(r => r.a !== undefined || r.st === "done").length;
  const understood = lib.filter(r => (r.box || 0) >= 2).length, completed = paths.filter(p => p.items.length && p.done === p.items.length).length;
  if (!seen) return "";
  const cell = (n, ar, en, sar, sen) => `<div class="ll-c"><b>${n}</b><span>${L(ar, en)}</span><small>${L(sar, sen)}</small></div>`;
  return `<section class="ex-sec learn-levels" aria-label="${L("تقدّمك", "Your progress")}"><div class="ll">${cell(seen, "شفته", "Seen", "مرّ عليك", "came across")}${cell(practised, "اتمرّنت عليه", "Practised", "جاوبت أو خلّصت", "answered or finished")}${cell(understood, "ثبت معاك", "Understood", "صح تاني بعد فترة", "right again after a gap")}${cell(completed, "مسارات خلصت", "Paths done", "كل دروسها", "every lesson")}</div></section>`;
}
function viewLearn(){
  needContent();
  /* the Quran file serves only hifz revision and Quran questions waiting for review here */
  if (Object.keys(S().hifz || {}).length || Object.entries(state.library || {}).some(([id, r]) => r.due && id.startsWith("isl-"))) need("quran");
  if (state.exRead) return readerView();
  const paths = learnPaths(), cur = state.exPath && paths.find(p => p.id === state.exPath);
  if (cur) return pathView(cur);
  const due = dueItems(), going = paths.filter(p => p.done > 0 && p.done < p.items.length), s = S(), hifz = Object.keys(s.hifz || {}).length;
  const review = state.exReview ? `<section class="ex-sec"><h2>${L("مراجعة", "Review")} <button type="button" class="btn sm ghost" data-act="ex-review-end">${L("إنهاء", "End")}</button></h2>${state.exReview.map(exGet).filter(Boolean).map(it => exCard(it, {noFeedback: true})).join("")}</section>` : "";
  const active = coursesArr().filter(c => (c.status || "active") === "active").length;
  return `<div class="daybar"><div><h1>${L("تعلّم", "Learn")}</h1><div class="sub">${L("دروس قصيرة بالترتيب، أسئلة تثبّت المعلومة، ومراجعة على فترات. خمس دقايق كفاية.", "Short lessons in order, questions that make it stick, and spaced review. Five minutes is enough.")}</div></div><div class="nav"><a class="btn" href="#explore">${L("استكشف", "Explore")}</a><a class="btn" href="#library">${L("مكتبتي", "My library")}</a></div></div>
    ${review || (due.length ? `<section class="card learn-due"><h2>${L(`عندك ${due.length} للمراجعة النهارده`, `${due.length} to review today`)}</h2><p class="small muted" style="margin:0 0 8px">${L("أسئلة جاوبتها قبل كده، راجعة في وقتها عشان المعلومة تثبت.", "Questions you answered before, back at the right time so they stick.")}</p><button type="button" class="btn primary" data-act="ex-review">${L("ابدأ المراجعة", "Start the review")}</button></section>` : "")}
    ${going.length ? `<section class="ex-sec"><h2>${L("كمّل مسارك", "Continue your path")}</h2><div class="path-cards">${going.map(exPathCard).join("")}</div></section>` : ""}
    ${learnLevels(paths)}
    ${contentUsable() ? learnPathSections(paths.filter(p => !going.includes(p))) : `<section class="ex-sec"><h2>${L("مسارات التعلّم", "Learning paths")}</h2><div class="empty">${CONTENT.status === "error" ? L("تعذّر تحميل المسارات. هتظهر لما النت يرجع.", "Couldn't load the paths. They appear when you're back online.") : L("بنحمّل المسارات…", "Loading paths…")}</div></section>`}
    <section class="ex-sec"><h2>${L("خمس دقايق؟", "Five minutes?")}</h2><div class="ex-cols">
      <button type="button" class="ex-col c-puz" data-act="ex-preset" data-only="" data-intent="challenge" data-time="5"><b>${L("اختبر نفسك", "Test yourself")}</b><span>${L("أسئلة سريعة من اهتماماتك", "Quick questions from your interests")}</span></button>
      ${hifz ? `<button type="button" class="ex-col c-quran" data-act="ex-hifz"><b>${L("راجع حفظك", "Revise your hifz")}</b><span>${L("كمّل الآية من السور اللي بتحفظها", "Complete ayahs from the surahs you memorize")}</span></button>` : ""}
      <a class="ex-col c-learn" href="#clips"><b>${L("كتالوج المقاطع", "Clip catalog")}</b><span>${L("كل مقطع في موضوعه", "Every clip under its subject")}</span></a><a class="ex-col c-learn" href="#deen-courses"><b>${L("دوراتك", "Your courses")}</b><span>${active ? L(`${active} دورة شغّالة`, `${active} active`) : L("تابع دورة من برّه التطبيق", "Track a course from outside the app")}</span></a></div></section>`;
}
/* 3.2: suggested paths are those in the person's interests; every other path stays one tap away (explicit). Roles ranked
   these paths until 2026-12-10.50; the roles feature is gone, so the person's interests are the whole rule now. */
function learnPathSections(rest){
  const ints = exProfile().interests;
  const sug = rest.filter(p => ints.includes(p.category) && p.done < p.items.length), other = rest.filter(p => !sug.includes(p));
  /* #87: the paths are the screen. On a fresh install nothing is picked yet, so there is nothing to suggest from, and the
     empty state used to hide the paths themselves behind it. The paths are listed instead; the hint to pick interests
     stays as a line above them. An empty state is kept for the case where there is genuinely no path to show. */
  if (!sug.length && other.length) return `<section class="ex-sec"><h2>${L("مسارات التعلّم", "Learning paths")}</h2>
    <p class="small muted">${ints.length ? L("مفيش مسار جديد في اهتماماتك دلوقتي، ودي كل المسارات.", "Nothing new in your interests right now; these are all the paths.") : L("اختار اهتماماتك عشان نرشّح لك مسارات، ودي كل المسارات دلوقتي.", "Pick your interests to get suggestions; for now these are all the paths.")}</p>
    <div class="path-cards">${other.map(exPathCard).join("")}</div></section>`;
  return `<section class="ex-sec"><h2>${L("مسارات مقترحة لك", "Paths for you")}</h2>${sug.length ? `<div class="path-cards">${sug.map(exPathCard).join("")}</div>` : `<div class="empty">${ints.length ? L("مفيش مسارات جديدة في اهتماماتك.", "No new paths in your interests.") : L("اختار اهتماماتك عشان نقترح مسارات.", "Pick your interests to get path suggestions.")}</div>`}</section>
    ${other.length ? `<details class="ex-sec"><summary><b>${L(`كل المسارات (${other.length})`, `All paths (${other.length})`)}</b></summary><div class="path-cards" style="margin-top:10px">${other.map(exPathCard).join("")}</div></details>` : ""}`;
}
/* hifz revision: "complete the ayah" from the surahs the person memorizes (quran.json text) */
function hifzSet(){
  if (!DATA.quran) return [];
  const r = rng(Date.now() % 1e9), h = Object.entries(S().hifz || {}).filter(([n, v]) => +v > 0), out = [];
  for (let g = 0; g < 40 && out.length < 5 && h.length; g++){ const [n] = pickR(r, h), s = +n, held = quranAyahs(s), a = held[Math.floor(r() * held.length)];
    if (out.some(x => x.a === a && x.s === s)) continue; const it = islComplete(s, a); if (it) out.push(it); }
  return out;
}

/* ---------- Library ---------- */
function viewLibrary(){
  needContent();
  if (Object.keys(state.library || {}).some(id => id.startsWith("isl-")) || String(state.exShow || "").startsWith("isl-")){ need("quran"); need("hadith"); need("adhkar"); }
  if (state.exRead) return readerView();
  if (state.exShow) return `<button type="button" class="btn ghost" data-act="ex-unshow">${L("‹ رجوع", "‹ Back")}</button>` + (exGet(state.exShow) ? exCard(exGet(state.exShow)) : `<div class="empty">${L("العنصر ده مش متاح دلوقتي.", "This item isn't available right now.")}</div>`);
  const f = state.libTab || "saved", lib = Object.entries(state.library || {});
  const sel = {saved: ([, r]) => r.s, going: ([id, r]) => exGoing(id, r), reported: ([, r]) => r.x, done: ([, r]) => r.st === "done", notes: ([, r]) => r.n, history: ([, r]) => r.st && r.st !== "seen"}[f] || (() => true);
  const rows = lib.filter(sel).sort((a, b) => (b[1].l || 0) - (a[1].l || 0)), shown = rows.map(([id]) => exGet(id)).filter(Boolean), missing = rows.length - shown.length;
  const tab = (k, a, e, n) => `<button type="button" class="ex-chip" data-act="lib-tab" data-k="${k}" aria-pressed="${f === k}">${L(a, e)}${n ? ` <span class="muted">${n}</span>` : ""}</button>`, cnt = fn => lib.filter(fn).length;
  return `<div class="daybar"><div><h1>${L("مكتبتي", "My library")}</h1><div class="sub">${L("اللي حفظته، واللي بتقرا فيه، واللي خلصته. محفوظ على جهازك وبيتنسخ مع النسخة الاحتياطية.", "What you saved, are reading and finished. Kept on your device and included in backups.")}</div></div><div class="nav"><a class="btn" href="#explore">${L("استكشف", "Explore")}</a><a class="btn" href="#learn">${L("تعلّم", "Learn")}</a></div></div>
    <div class="ex-chips" style="margin-bottom:12px">${tab("saved", "محفوظ", "Saved", cnt(([, r]) => r.s))}${tab("going", "بقرا فيه", "In progress", cnt(([id, r]) => exGoing(id, r)))}${tab("done", "خلصته", "Finished", cnt(([, r]) => r.st === "done"))}${tab("notes", "ملاحظاتي", "Notes", cnt(([, r]) => r.n))}${tab("history", "السجل", "History", 0)}${cnt(([, r]) => r.x) ? tab("reported", "بلّغت عنه", "Reported", cnt(([, r]) => r.x)) : ""}</div>
    ${f === "reported" && shown.length ? `<p class="small muted">${L("دي حاجات قلت إن فيها مشكلة. لو عايز تبلّغ صاحب المحتوى، افتح بلاغ على GitHub (فيه رقم العنصر ونسخة المحتوى بس).", "Items you reported. To tell the maintainer, open a GitHub issue (it carries only the item id and content version).")}</p>${shown.map(it => `<a class="btn sm" target="_blank" rel="noopener" href="https://github.com/MuhammadSmart/hayati-app/issues/new?title=${encodeURIComponent("Content issue: " + it.id)}&body=${encodeURIComponent("Item: " + it.id + " / content " + (CONTENT.version || "?") + " / what is wrong: ")}">${esc(it.id)} ↗</a>`).join(" ")}` : ""}
    ${shown.length ? `<div class="ex-list">${shown.map(exRow).join("")}</div>` : `<div class="empty">${f === "saved" ? L("لسه ما حفظتش حاجة. دوس ☆ على أي حاجة عجبتك في استكشف.", "Nothing saved yet. Tap ☆ on anything you like in Explore.") : L("مفيش حاجة هنا لسه.", "Nothing here yet.")}</div>`}
    ${missing > 0 ? `<p class="small muted">${L(`${missing} عنصر مش ظاهر لأن محتواه لسه بيتحمّل أو اتشال.`, `${missing} items aren't shown because their content is still loading or was removed.`)}</p>` : ""}
    ${f === "history" && rows.length ? `<button type="button" class="btn sm ${state.armed === "lib-clear" ? "danger" : "ghost"}" data-act="lib-clear">${state.armed === "lib-clear" ? L("متأكد؟ دوس تاني", "Sure? Tap again") : L("امسح السجل (المحفوظ والملاحظات بيفضلوا)", "Clear history (saves and notes stay)")}</button>` : ""}`;
}

/* ---------- Today: "picking up your phone? make it count" ----------
   Today never loads the Explore library: it reads content/featured.json (every short published item, ~100 KB gzipped,
   cached with the app) through needFeatured(), and the library's own records (state.library keeps each title as t). */
function todayPaths(){ return todayPool().paths.map(p => Object.assign({}, p, {done: p.items.filter(id => (libOf(id) || {}).st === "done").length})); }
/* .26: Today's first card under the prayer card. Picking up the phone should land here instead of on social media: the six
   ways into free time are all visible at once (two columns on a phone, nothing to swipe sideways), with the calm minute,
   five minutes and the healthy feed (not at night) right under them. It replaces the separate pause card, which was off
   by default since 3.0. */
function freeCard(){
  const u = urgeOf(todayKey());
  const sub = u.ok ? L(`قاومت ${timesWord(u.ok)} النهارده. كمّل كده`, `You turned it around ${timesWord(u.ok)} today. Keep going`) : L("بدل السكرول، اختار حاجة تفيدك", "Instead of scrolling, pick something worthwhile");
  const ic = x => `<span aria-hidden="true">${x}</span>`;
  return `<section class="card c12 free" id="free" aria-labelledby="free-h"><h2 id="free-h">${L("عايز تمسك الموبايل؟ خلّيه مفيد", "Picking up your phone? Make it count")}</h2>
    <p class="small free-sub"><span class="muted">${sub}</span><a href="#explore">${L("كل الاستكشاف ›", "All of Explore ›")}</a></p>${discoverCard()}
    <div class="free-quick"><a class="btn primary" href="#pause">${ic("🌿")} ${L("دقيقة هدوء", "A calm minute")}</a>${isNight() ? "" : `<a class="btn" href="#feed">${L("الفيد الصحي", "Healthy feed")}</a>`}</div></section>`;
}
/* the six ways in. The id, .dc-go and .dc-cont stay as they were, so links, tests and habits keep working. */
function discoverCard(){
  needFeatured();
  const tile = (attrs, icon, tint, ar, en, sub_ar, sub_en, tag) => `<${tag || "button"} ${tag === "a" ? "" : 'type="button" '}class="dc-go t-${tint}" ${attrs}><span class="dc-ic" aria-hidden="true">${icon}</span><span class="dc-tx"><b>${L(ar, en)}</b><span>${sub_ar === null ? sub_en : L(sub_ar, sub_en)}</span></span></${tag || "button"}>`;
  const go = (intent, icon, tint, ar, en, sub_ar, sub_en) => tile(`data-act="ex-preset" data-intent="${intent}" data-only=""`, icon, tint, ar, en, sub_ar, sub_en);
  const lastRead = exResumeList(1).map(it => [it.id, {t: it.title}, it.type])[0];
  const pth = todayPaths().find(p => p.done > 0 && p.done < p.items.length);
  const cont = pth ? tile(`data-act="ex-path" data-p="${esc(pth.id)}"`, "🔖", "cont", "كمّل اللي بدأته", "Continue", null, `${esc(pth.title)} · ${pth.done}/${pth.items.length}`).replace('class="dc-go', 'class="dc-go dc-cont')
    : lastRead && lastRead[2] === "interactive" ? tile(`href="#item/${esc(encodeURIComponent(lastRead[0]))}"`, "🔖", "cont", "كمّل اللي بدأته", "Continue", null, esc(lastRead[1].t), "a").replace('class="dc-go', 'class="dc-go dc-cont') /* the widget opens where it stopped */
    : lastRead ? tile(`data-act="${lastRead[2] === "video" ? "watch-open" : "ex-read"}" data-id="${esc(lastRead[0])}"`, "🔖", "cont", "كمّل اللي بدأته", "Continue", null, esc(lastRead[1].t)).replace('class="dc-go', 'class="dc-go dc-cont')
    : tile('href="#learn"', "🧭", "cont", "ابدأ مسار تعلّم", "Start a path", "خطوة بخطوة", "Step by step", "a").replace('class="dc-go', 'class="dc-go dc-cont');
  const games = typeof GAMES_LIST !== "undefined" && GAMES_LIST.length, vids = hasVideos();
  const challenge = go("challenge", "🧩", "play", "حل تحدّي", "A challenge", "لغز أو سؤال", "A puzzle or a question");
  const watch = vids ? tile('href="#watch"', "🎬", "watch", "اتفرج على مقطع", "Watch a clip", "مقاطع معتمدة", "Approved clips", "a") : games ? challenge : "";
  const game = games ? tile('href="#games"', "♟️", "play", "العب حاجة مفيدة", "Play a game", "شطرنج وسودوكو", "Chess, Sudoku", "a").replace('class="dc-go', 'class="dc-go dc-game') : challenge;
  /* owner, 16 Dec: hifz and revision as a way in. A surah still due today opens the guided revision through the same
     atlas-mushaf action as «ابدأ المراجعة» (same first surah, same ayah); with none left it opens the journey's revision card. */
  const rk = todayKey(), rp = revisionFor(rk), rDone = revisionDone(rk), due = rp ? rp.units.filter(u => !rDone.includes(u.n)) : [], nd = due.length;
  const qIc = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
  const quran = (nd ? tile(`data-act="atlas-mushaf" data-review="true" data-n="${due[0].n}" data-a="${due[0].parts?.[0]?.[0] || 1}"`, qIc, "quran", "احفظ وراجع القرآن", "Quran hifz", null,
      L(nd === 1 ? "سورة للمراجعة النهارده" : nd === 2 ? "سورتين للمراجعة النهارده" : nd <= 10 ? `${nd} سور للمراجعة النهارده` : `${nd} سورة للمراجعة النهارده`, nd === 1 ? "1 surah due today" : `${nd} surahs due today`))
    : tile('href="#quran"', qIc, "quran", "احفظ وراجع القرآن", "Quran hifz", rp && rp.units.length ? "خلّصت مراجعة النهارده" : "مفيش مراجعة النهارده", rp && rp.units.length ? "Today's revision is done" : "Nothing due today", "a")).replace('class="dc-go', 'class="dc-go dc-quran');
  return `<div class="discover" id="discover"><div class="dc-grid">${quran}${go("read", "📖", "read", "اقرأ حاجة حلوة", "Read", "معلومة أو مقال", "A fact or an article")}${watch}${go("learn", "💡", "learn", "اتعلم حاجة جديدة", "Learn", "من اهتماماتك", "Your interests")}${game}${cont}${tile('data-act="surprise-open"', "✨", "surprise", "فاجئني", "Surprise me", "حاجة جديدة كل مرة", "Something new each time").replace('class="dc-go', 'class="dc-go dc-surp')}</div></div>`;
}
/* owner, 16 Dec: «فاجئني» on Today opens one surprise in place: a short item the discovery rules allow (the person's
   interests, nothing hidden, no question forms), unseen ones first, a new one on each «التالي» and none twice in a session.
   «افتحه» opens it in full. */
const SURP_SEEN = new Set();
function surprisePick(){
  const prof = exProfile(), ctx = exCtx({minutes: 10, intent: null, only: null, exclude: []});
  const items = todayPool().items.filter(it => it.type !== "article" && !SURP_SEEN.has(it.id) && !HayatiExplore.blocked(it, prof, ctx));
  const fresh = items.filter(it => exNoHistory(it.id)), from = fresh.length ? fresh : items;
  const it = from[Math.floor(Math.random() * from.length)]; if (it) SURP_SEEN.add(it.id); return it || null;
}
function surpriseBody(it){
  if (!exProfile().interests.length) return `<p class="muted">${L("بنفاجئك بس من المواضيع اللي إنت اخترتها. اختار اهتماماتك الأول.", "Surprises come only from topics you chose. Pick your interests first.")}</p><button type="button" class="btn primary" data-act="surprise-go" data-id="">${L("اختار اهتماماتك", "Pick your interests")}</button>`;
  if (!it) return `<p class="muted">${todayPool().items.length ? L("شفت كل اللي عندنا في اهتماماتك دلوقتي. جرّب تضيف موضوع تاني.", "You've seen everything in your interests for now. Try adding another topic.") : L("بنجهّز المحتوى، جرّب كمان لحظة.", "Getting the content ready, try again in a moment.")}</p><button type="button" class="btn" data-act="surprise-next">${L("جرّب تاني", "Try again")}</button>`;
  const t = EX_TYPE[it.type] || ["", ""];
  return `<article class="surp-card k-${esc(it.category)}"><p class="surp-k"><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span> · ${L(t[0], t[1])} · ${exDur(it.estimatedDuration)}</p>
    <h3 class="surp-t" ${exDir(it)}>${esc(it.title)}</h3>${it.summary ? `<p class="surp-s" ${exDir(it)}>${esc(it.summary)}</p>` : ""}</article>
    <div class="row surp-acts"><button type="button" class="btn primary" data-act="surprise-go" data-id="${esc(it.id)}">${L("افتحه", "Open it")}</button><button type="button" class="btn" data-act="surprise-next">${L("التالي", "Next")} <span aria-hidden="true">✦</span></button></div>`;
}
/* today's discoveries: its own card under Now, so the next action stays on the first screen. Compact previews: tap to open. */
function picksCard(){
  needFeatured();
  if (!exProfile().interests.length) return `<section class="ctx-b picks" id="picks"><h3 class="ctx-h">${L("اكتشافات النهارده", "Today's discoveries")}</h3><p class="small muted" style="margin:0 0 8px">${L("بنقترح بس من المواضيع اللي إنت اخترتها. اختار اهتماماتك الأول.", "Suggestions come only from topics you chose. Pick your interests first.")}</p><a class="btn primary" href="#explore">${L("اختار اهتماماتك", "Pick your interests")}</a></section>`;
  const picks = todayDiscoveries(); if (!picks.length && !todayPool().items.length) return ""; /* the index is still loading */
  if (!picks.length) return `<section class="ctx-b picks" id="picks"><h3 class="ctx-h">${L("اكتشافات النهارده", "Today's discoveries")}</h3><p class="small muted" style="margin:0 0 8px">${L("شفت كل الاكتشافات الجديدة في اهتماماتك اللي على الجهاز، ومش هنكرر عليك حاجة. هيظهر الجديد أول ما ينزل، أو ضيف موضوع تاني.", "You've seen every new discovery in your interests on this device, and nothing is repeated. New ones show up when they arrive, or add another topic.")}</p><a class="btn" href="#explore">${L("استكشف أو ضيف اهتمامات", "Explore or add interests")}</a></section>`;
  /* .26: nothing is shown twice. The two picks stay the same all day (exDaily). One seen in this visit to Today stays on
     screen through redraws (a tap elsewhere on the page); one seen on an earlier visit (another page and back, or an
     earlier load) is left out, and so is one with any history (.29: a bookmark alone is not history). When both are out,
     one quiet line says so. */
  const v = state.visit || 0, seenIn = EX_SEEN.session.seenIn;
  const fresh = picks.filter(it => seenIn.has(it.id) ? seenIn.get(it.id) === v : exNoHistory(it.id));
  if (!fresh.length) return `<section class="ctx-b picks picks-done" id="picks"><p class="small muted picks-line">${L("✓ شفت اكتشافات النهارده، وبكرة فيه اتنين جداد.", "✓ You've seen today's discoveries. Two new ones tomorrow.")} <a href="#explore">${L("عايز أكتر؟ استكشف ›", "Want more? Explore ›")}</a></p></section>`;
  const tile = it => { const t = EX_TYPE[it.type] || ["", ""];
    return `<a class="dc-pick k-${esc(it.category)}" href="#item/${encodeURIComponent(it.id)}" data-seen="${esc(it.id)}" data-seen-fast><span class="dc-pick-k"><span><span class="ex-cat k-${esc(it.category)}">${esc(exCatL(it.category))}</span> · ${L(t[0], t[1])} · ${exDur(it.estimatedDuration)}</span><span class="dc-pick-go">${["quiz", "truefalse", "code", "puzzle", "flashcard"].includes(it.type) ? L("جرّبه ›", "Try it ›") : L("اقرأه ›", "Read it ›")}</span></span><b ${exDir(it)}>${esc(it.title)}</b>${it.summary ? `<span class="dc-pick-s" ${exDir(it)}>${esc(it.summary)}</span>` : ""}</a>`; };
  return `<section class="ctx-b picks" id="picks"><h3 class="ctx-h">${L("اكتشافات النهارده", "Today's discoveries")}</h3><div class="dc-picks">${fresh.map(tile).join("")}</div></section>`;
}
/* two picks for the day, the same all day: one to interact with, one to read. From the featured index (every short published item), or the library when it is loaded. */
function todayDiscoveries(){
  const pool0 = todayPool(); if (!pool0.items.length) return [];
  const ctx = exCtx({seed: +todayKey().replace(/-/g, ""), minutes: 5, intent: null, only: null, exclude: []}), prof = exProfile();
  const pool = pool0.items.filter(it => exOk(it) && it.type !== "article");
  return exDaily("picks", pool, prof, ctx, all => { const met = exExposedKeys(), ranked = all.filter(it => !HayatiExplore.knowledgeOf(it).some(k => met.has(k)));
    const a = ranked.find(it => ["quiz", "truefalse", "puzzle", "code"].includes(it.type)), b = ranked.find(it => ["fact", "flashcard"].includes(it.type) && (!a || it.category !== a.category) && (!a || !HayatiExplore.knowledgeOf(it).some(k => HayatiExplore.knowledgeOf(a).includes(k))));
    return [a, b].filter(Boolean); });
}
/* .26: exposure, not consumption. The knowledge keys of everything in the history, including items only seen as a
   preview. Used for one thing: Today never picks a discovery that shares a piece of knowledge with one the person has
   already met in any form (a preview can give the answer away). It writes nothing and is not the known-information rule:
   what counts as consumed or known (exKnown, isConsumed) is unchanged by it. */
function exExposedKeys(){
  const keys = new Set();
  for (const [id, r] of Object.entries(state.library || {})){ if (!r || HayatiExplore.bookmarkOnly(r)) continue; HayatiExplore.knowledgeOf(exLookup(id) || {id}).concat(Array.isArray(r.k) ? r.k : []).forEach(k => keys.add(k)); }
  return keys;
}



/* ---------- vertical video viewer (#watch, 3.1) ----------
   One clip at a time, swipe or ‹ › to move, nothing plays until tapped, one player at most, paused when the page is
   hidden, removed when leaving. Consecutive clips come from different channels where the list allows it. */
const VID_TOPICS = {quran: ["قرآن", "Quran"], islam: ["دين", "Islam"], arabic: ["لغة عربية", "Arabic"], programming: ["برمجة", "Programming"], tech: ["تكنولوجيا", "Technology"], science: ["علوم", "Science"], history: ["تاريخ", "History"], practical: ["مهارات عملية", "Practical"], curiosity: ["معلومة", "Curiosity"], lecture: ["محاضرات", "Lectures"], mine: ["مقاطعي", "My clips"],
  /* the catalog's group for a clip with no subject */
  other: ["موضوعات تانية", "Other"],
  self: ["تطوير الذات", "Personal growth"], family: ["الزواج والأسرة", "Marriage and family"], parenting: ["التربية", "Parenting"], communication: ["التواصل", "Communication"], emotions: ["النضج العاطفي", "Emotional maturity"], character: ["الأخلاق", "Character"], responsibility: ["المسؤولية", "Responsibility"], meaning: ["معنى الحياة", "Meaningful living"]};
/* the approved sources (content/video-policy.json); "mine" is the owner's own clips */
const VID_SPEAKERS = {"amjad-samir": ["الشيخ أمجد سمير", "Sheikh Amjad Samir"], "yasser-alhazimi": ["ياسر الحزيمي", "Yasser Al-Hazimi"], "fahem-podcast": ["بودكاست فاهم", "Fahem Podcast"], "ahmad-abdelmoneim": ["د. أحمد عبد المنعم", "Dr Ahmad Abdel Moneim"], "ahmad-alnufais": ["الشيخ أحمد النفيس", "Sheikh Ahmad Al-Nufais"], "abdulrahman-thaker": ["د. عبد الرحمن ذاكر الهاشمي", "Dr Abdulrahman Thaker Al-Hashimi"], "eyad-qunaibi": ["د. إياد قنيبي", "Dr Eyad Qunaibi"], "ahmad-alsayed": ["أحمد السيد", "Ahmed Al-Sayed"], mine: ["مقاطعي", "My clips"]};
const vSpeaker = it => (it.video && it.video.speaker) || "";
const vidSpeakerL = k => VID_SPEAKERS[k] ? L(VID_SPEAKERS[k][0], VID_SPEAKERS[k][1]) : "";
const vidFilter = it => (!state.exVidTopic || vTopic(it) === state.exVidTopic) && (!state.exVidSpk || vSpeaker(it) === state.exVidSpk);
/* approved clips exist? Today asks without loading the library: the featured index carries the count */
const hasVideos = () => exProfile().interests.includes("video") && ((contentUsable() ? CONTENT.items.some(it => it.type === "video" && exOk(it)) : (FEATURED.videos || 0) > 0) || ownVideoItems().some(it => exOk(it)));
const vTopic = it => (it.video && it.video.topic) || it.topic || "";
const vidTopicL = t => VID_TOPICS[t] ? L(VID_TOPICS[t][0], VID_TOPICS[t][1]) : t;
/* keep rank order, but never two clips from the same channel in a row when another channel is still waiting */
function vidDiverse(list){
  const rest = list.slice(), out = [];
  while (rest.length){ const last = out.length ? out[out.length - 1].video.channel : null; let k = rest.findIndex(x => x.video.channel !== last); if (k < 0) k = 0; out.push(rest.splice(k, 1)[0]); }
  return out;
}
/* one clip per piece of knowledge inside the queue itself (follow-up brief, section 3): two entries that teach the same
   thing, or the same YouTube video reached twice, never both sit in the list */
/* an item declares what it teaches (knowledge); with no declaration it is one piece of knowledge of its own */
const declaresKnowledge = it => !!(it && Array.isArray(it.knowledge) && it.knowledge.length);
function vidUnique(list){
  const seenV = new Set(), seenK = new Set(), out = [];
  for (const it of list){
    const v = (it.video && it.video.youtube) || "", ks = HayatiExplore.knowledgeOf(it) || [];
    if ((v && seenV.has(v)) || (declaresKnowledge(it) && it.knowledge.every(k => seenK.has(k)))) continue;
    out.push(it); if (v) seenV.add(v); ks.forEach(k => seenK.add(k));
  }
  return out;
}
function watchIds(){
  const vids = exVideoPool(state.exVidWatched).filter(vidFilter);
  if (state.exVidWatched) return vidUnique(vids).map(x => x.id);
  const ctx = exCtx({seed: +todayKey().replace(/-/g, ""), minutes: 0, intent: "watch", only: null, exclude: [], mode: "browse", online: true});
  return vidDiverse(vidUnique(HayatiExplore.rank(vids, exProfile(), ctx).map(x => x.it))).map(x => x.id);
}
/* what is still ahead is revalidated against what the person knows now, not only when the queue was built: finishing a clip
   can make the ones behind it redundant, and those leave the queue in the same session (follow-up brief, section 3) */
function reelRevalidate(ids){
  const known = exKnown(), cur = state.watch ? state.watch.ids[state.watch.i] : null, seenV = new Set(), seenK = new Set(), out = [];
  for (const id of ids || []){
    const it = exGet(id); if (!it) continue;
    const v = (it.video && it.video.youtube) || "", ks = HayatiExplore.knowledgeOf(it) || [];
    if (id !== cur){
      if (v && seenV.has(v)) continue;
      if (declaresKnowledge(it) && it.knowledge.every(k => seenK.has(k))) continue;
      if (known && known.size && declaresKnowledge(it) && it.knowledge.every(k => known.has(k))) continue;
    }
    out.push(id); if (v) seenV.add(v); ks.forEach(k => seenK.add(k));
  }
  return out;
}
function watchSrc(v, muted){ const q = ["autoplay=1", "rel=0", "playsinline=1", "modestbranding=1", "enablejsapi=1", "origin=" + encodeURIComponent(location.origin), muted ? "mute=1" : "mute=0"];
  if (state.watchCC) q.push("cc_load_policy=1", "cc_lang_pref=ar");
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}?${q.join("&")}`; }

/* ---------- Reels: the clip viewer (#watch, 3.3) ----------
   The owner's 3.3 brief (2026-12-05) asked for a viewer that feels like Reels: one clip fills the screen, a swipe, a
   wheel turn or an arrow key moves to the next one, and the clip in view is the only player. This replaces the 3.1
   tap-then-watch viewer for the same catalogue: the policy (HayatiExplore.videoAllowed), the interests, the history and
   the knowledge rules are untouched, and watchIds() still returns the same eligible, varied, unseen list. Nothing is
   recycled when it runs out: the last slide says so and offers a way back. */
const REEL = {i: -1, retryT: 0, target: null, iframe: null, id: null, v: null, playing: false, muted: false, ready: false, err: null,
  state: null, t: 0, dur: 0, tick: 0, watchdog: 0, pos: {}, seek: 0, keep: true, bound: false};
/* how a clip was approved: internal only, for the clips page count. The review labels are gone from the interface (3.3 brief, section 7). */
function vidApproval(it){ const v = (it && it.video) || {}; return v.reviewMethod === "review-page" && v.endedSeen === true ? "full" : v.reviewMethod === "owner-attested" ? "attested" : null; }
function reelPool(){ return ((state.watch && state.watch.ids) || []).map(id => exGet(id)).filter(it => it && it.type === "video"); }
/* the person's own position in a clip, kept for this session and restored on return (never via the embed URL: the policy
   keeps whole videos, and a start parameter would be an excerpt) */
function reelResume(it){ const id = it.id, lib = libOf(id) || {}, d = it.estimatedDuration || 0;
  if (REEL.pos[id] != null) return REEL.pos[id];
  return d && lib.p >= 5 && lib.p < 95 && lib.st !== "done" ? Math.round(d * lib.p / 100) : 0; }
/* ---------- sharing a clip ----------
   A clip's poster is YouTube's own thumbnail, as it always was: the grid tile, the clip card and the viewer poster all ask
   i.ytimg.com for the frame. Nothing here draws a cover. The share card is the one thing made in the app: a still image
   built on the clip's own thumbnail, carrying the app's name, the clip's topic, its title, who it is by, how long it is and
   the real youtu.be link, so the card can be read without opening anything and the link in the caption opens it. */
const reelLink = it => "https://youtu.be/" + ((it && it.video && it.video.youtube) || "");
const clipThumb = (it, size) => "https://i.ytimg.com/vi/" + ((it && it.video && it.video.youtube) || "") + "/" + (size || "hqdefault") + ".jpg";
const clipTopic = it => vidTopicL(vTopic(it)) || L("مقطع", "Clip");
/* A tall tile shows a portrait clip's own picture and a 16:9 graphic whole, and which one a clip is comes from its
   thumbnail. It is measured once per clip and kept; a clip that has not been measured yet shows whole, so an unknown kind
   can never end up cropped. */
/* the kind is measured once when the content package is built (tools/content/measure-frames.mjs) and stored on the item,
   so the browser reads it instead of scanning pixels: `video.frame` is "portrait" or "wide", and anything else, including a
   clip measured before this field existed, shows whole rather than being cropped */
const CLIPKIND = { wired: false };
const clipThumbSizes = ["maxresdefault", "sddefault", "hqdefault", "mqdefault"];
const clipFitOf = it => it && it.video && it.video.frame === "portrait" ? "fill" : "whole";
/* the tile asks for the largest frame YouTube has and steps down the chain when a video has none of a size */
/* a filter row that scrolls sideways: the edge that still holds chips is marked so it can fade, and the chip in force is
   brought into view after a pick, so choosing a scholar at the far end of the row does not leave the choice off screen */
const CHIPROW = { wired: false };
const REPACK = { t: 0, w: 0, cols: 0 };
function chipRowState(row){
  if (!row || !row.classList || !row.classList.contains("one-row")) return;
  const max = row.scrollWidth - row.clientWidth, pos = Math.abs(row.scrollLeft);
  row.dataset.overflow = max <= 2 ? "" : pos <= 2 ? "end" : pos >= max - 2 ? "start" : "both";
  const on = row.querySelector('.ex-chip[aria-pressed="true"]'), sel = row.dataset.sel || "";
  if (on && sel && row.dataset.shown !== sel){
    row.dataset.shown = sel;
    /* the chip in force is brought into the row by the shortest move, so a pick at the far end of the row leaves the
       choice on screen with the row's start edge still where the person left it */
    const r = row.getBoundingClientRect(), c = on.getBoundingClientRect();
    let delta = 0;
    if (c.left < r.left) delta = c.left - r.left;
    else if (c.right > r.right) delta = c.right - r.right;
    if (delta) row.scrollLeft += delta;
    const m2 = row.scrollWidth - row.clientWidth, p2 = Math.abs(row.scrollLeft);
    row.dataset.overflow = m2 <= 2 ? "" : p2 <= 2 ? "end" : p2 >= m2 - 2 ? "start" : "both";
  }
}
function chipsWire(){
  if (!CHIPROW.wired){
    CHIPROW.wired = true;
    document.addEventListener("scroll", e => { const t = e.target; if (t && t.classList && t.classList.contains("one-row")) chipRowState(t); }, true);
    /* a rotation or a wider window changes the column count, and the tiles are placed by hand, so the packing has to be
       computed again. It waits for the resize to settle and only runs when the grid width or the column count changed. */
    const repack = () => { clearTimeout(REPACK.t); REPACK.t = setTimeout(() => {
      const g = document.querySelector(".ex-vgrid"); if (!g) return;
      const w = Math.round(g.getBoundingClientRect().width);
      const cols = (getComputedStyle(g).gridTemplateColumns || "").split(" ").filter(Boolean).length;
      if (w === REPACK.w && cols === REPACK.cols) return;
      REPACK.w = w; REPACK.cols = cols; clipPackGrid();
    }, 150); };
    window.addEventListener("resize", () => { document.querySelectorAll(".ex-chips.one-row").forEach(chipRowState); repack(); });
  }
  document.querySelectorAll(".ex-chips.one-row").forEach(chipRowState);
}
/* YouTube answers a size a video does not have with a 404 that still carries a 120x90 placeholder JPEG, so the browser
   fires load rather than error and the chain below would never run. A frame narrower than this is a miss, and the next
   size down is tried; the last size in the chain is 320 wide, so a real frame always clears it. */
const CLIPMINW = 320;
function clipNextFrame(img){
  const at = clipThumbSizes.indexOf(img.dataset.size || "maxresdefault"), next = clipThumbSizes[at + 1];
  if (!next) return;
  img.dataset.size = next; img.src = clipThumb({ video: { youtube: img.dataset.fb } }, next);
}
/* Two columns of tiles that are not the same height: a portrait clip is a tall tile and a wide clip is a short one, so a
   plain grid leaves the short tile's row full of empty field. The tiles are placed by hand instead, each in the column that
   is currently shortest, on a single list in the document, so the order a screen reader reads is the order on the page. */
function clipPackGrid(){
  document.querySelectorAll(".ex-vgrid").forEach(g => {
    const tiles = Array.from(g.children).filter(t => t.classList && t.classList.contains("ex-vtile"));
    if (!tiles.length) return;
    tiles.forEach(t => { t.style.gridColumn = ""; t.style.gridRowStart = ""; t.style.gridRowEnd = ""; });
    const cols = (getComputedStyle(g).gridTemplateColumns || "").split(" ").filter(Boolean).length || 1;
    const UNIT = 4, GAP = 12;
    const heights = tiles.map(t => t.getBoundingClientRect().height);
    const used = new Array(cols).fill(0);
    tiles.forEach((t, i) => {
      let c = 0; for (let k = 1; k < cols; k++) if (used[k] < used[c] - 0.5) c = k;
      const span = Math.max(1, Math.ceil((heights[i] + GAP) / UNIT));
      t.style.gridColumn = String(c + 1);
      t.style.gridRowStart = String(Math.round(used[c] / UNIT) + 1);
      t.style.gridRowEnd = "span " + span;
      used[c] += heights[i] + GAP;
    });
  });
}
/* packed right after the render and before the first paint: a timer could let one frame show the tiles unpacked, and the
   clips page then jumped (layout shift 0.55) */
AFTER_RENDER.push(main => { if (main.querySelector(".ex-vgrid")) clipPackGrid(); });
function clipWireFrames(){
  if (CLIPKIND.wired) return;
  CLIPKIND.wired = true;
  const tile = e => { const img = e.target; return img && img.tagName === "IMG" && img.dataset && img.dataset.fb ? img : null; };
  document.addEventListener("error", e => { const img = tile(e); if (img) clipNextFrame(img); }, true);
  document.addEventListener("load", e => { const img = tile(e); if (img && img.naturalWidth && img.naturalWidth < CLIPMINW) clipNextFrame(img); }, true);
}
/* the card is a phone-shaped still: the thumbnail across the top, then the clip's own title as the largest line on it */
const CLIPCARD = { w: 1080, h: 1350, last: null };
function cardLines(g, text, max, n){
  const words = String(text || "").split(/\s+/).filter(Boolean), out = []; let cur = "";
  for (const word of words){ const next = cur ? cur + " " + word : word; if (g.measureText(next).width > max && cur){ out.push(cur); cur = word; } else cur = next; }
  if (cur) out.push(cur);
  return out.slice(0, n);
}
/* the thumbnail is drawn when it is there and skipped when it is not: offline, or a clip whose frame does not load, still
   leaves a card with the title and the link on it rather than no card at all */
/* A portrait clip is posted into a landscape frame with a blurred copy of itself filling the sides, and the line where the
   sharp picture stops is visible on a card. The sharp picture is found by the strongest vertical edge either side of the
   middle; where there is no such edge the frame is an ordinary landscape shot and the whole 16:9 picture is used. */
function clipFrameBox(img){
  const box = { sx: 0, sy: 0, sw: img.width, sh: Math.round(img.width * 9 / 16), sharp: false };
  if (box.sh > img.height){ box.sh = img.height; box.sw = Math.round(img.height * 16 / 9); }
  box.sx = Math.round((img.width - box.sw) / 2); box.sy = Math.round((img.height - box.sh) / 2);
  try {
    const W = 120, H = Math.max(8, Math.round(W * img.height / img.width));
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data;
    const col = x => { let t = 0; for (let y = 0; y < H; y++){ const i = (y * W + x) * 4; t += (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000; } return t / H; };
    const d = []; for (let x = 1; x < W - 1; x++) d.push(Math.abs(col(x) - col(x + 1)));
    const sorted = d.slice().sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 0;
    const edge = Math.max(med * 6, 8);
    let left = -1, right = -1;
    for (let x = 1; x < Math.floor(W * 0.45); x++) if (d[x - 1] > edge){ left = x; break; }
    for (let x = W - 2; x > Math.ceil(W * 0.55); x--) if (d[x - 1] > edge){ right = x; break; }
    const frac = (right - left) / W;
    if (left > 0 && right > left && frac > 0.18 && frac < 0.75){
      const k = img.width / W;
      box.sharp = true; box.sharpX = Math.round(left * k); box.sharpW = Math.round((right - left) * k);
    }
  } catch (e){}
  return box;
}
function clipCardCanvas(it, img){
  const cv = document.createElement("canvas"); cv.width = CLIPCARD.w; cv.height = CLIPCARD.h;
  const g = cv.getContext("2d"), w = cv.width, h = cv.height, u = Math.min(w, h);
  const gold = "#E2B45E", cream = "#F6F1E6", soft = "rgba(246,241,230,.74)", deep = "#0B2A23";
  const SANS = `"IBM Plex Sans Arabic", sans-serif`, AMIRI = `"Amiri", "IBM Plex Sans Arabic", serif`;
  g.fillStyle = deep; g.fillRect(0, 0, w, h);
  const photo = Math.round(h * 0.44);
  if (img && img.width && img.height){
    /* YouTube's hqdefault is a 4:3 frame with the 16:9 picture letterboxed inside it, so the black bars are cropped off
       before it is scaled: a frame that keeps them leaves a dark band across the top and bottom of the card */
    const fb = clipFrameBox(img);
    g.save(); g.beginPath(); g.rect(0, 0, w, photo); g.clip();
    const s = Math.max(w / fb.sw, photo / fb.sh), dw = fb.sw * s, dh = fb.sh * s, dx = (w - dw) / 2, dy = (photo - dh) / 2;
    g.drawImage(img, fb.sx, fb.sy, fb.sw, fb.sh, dx, dy, dw, dh);
    /* the frame is blurred over itself and the sharp picture is laid back on top, faded out at its own edges, so the
       picture loses focus into the blurred fill instead of stopping at a hard vertical line */
    if (fb.sharp && typeof g.filter === "string"){
      const x0 = dx + (fb.sharpX - fb.sx) * s, x1 = x0 + fb.sharpW * s;
      const tmp = document.createElement("canvas"); tmp.width = w; tmp.height = photo;
      tmp.getContext("2d").drawImage(cv, 0, 0, w, photo, 0, 0, w, photo);
      g.filter = "blur(" + Math.round(u * 0.013) + "px)"; g.drawImage(tmp, 0, 0); g.filter = "none";
      const sharp = document.createElement("canvas"); sharp.width = w; sharp.height = photo;
      const sg = sharp.getContext("2d");
      sg.drawImage(img, fb.sharpX, fb.sy, fb.sharpW, fb.sh, x0, dy, fb.sharpW * s, dh);
      sg.globalCompositeOperation = "destination-in";
      const ramp = Math.round(u * 0.037), mask = sg.createLinearGradient(0, 0, w, 0);
      mask.addColorStop(0, "rgba(0,0,0,0)");
      mask.addColorStop(Math.min(1, x0 / w), "rgba(0,0,0,0)");
      mask.addColorStop(Math.min(1, (x0 + ramp) / w), "rgba(0,0,0,1)");
      mask.addColorStop(Math.max(0, (x1 - ramp) / w), "rgba(0,0,0,1)");
      mask.addColorStop(Math.min(1, x1 / w), "rgba(0,0,0,0)");
      mask.addColorStop(1, "rgba(0,0,0,0)");
      sg.fillStyle = mask; sg.fillRect(0, 0, w, photo);
      g.drawImage(sharp, 0, 0);
    }
    g.restore();
  }
  /* the frame fades into the card well before its bottom edge, so there is no seam where the photo stops and the field
     starts, and the title sits on the field rather than on a busy part of the photo */
  const fade = g.createLinearGradient(0, h * 0.22, 0, photo * 0.94);
  fade.addColorStop(0, "rgba(11,42,35,0)"); fade.addColorStop(.62, "rgba(11,42,35,.85)"); fade.addColorStop(1, deep);
  g.fillStyle = fade; g.fillRect(0, h * 0.22, w, photo * 0.94 - h * 0.22);
  g.fillStyle = deep; g.fillRect(0, photo * 0.94, w, photo - photo * 0.94 + 1);
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
  const appSize = Math.round(u * 0.046), topicSize = Math.round(u * 0.052), metaSize = Math.round(u * 0.032);
  const maxTitle = Math.round(u * 0.076);
  /* the title is the largest thing on the card, and a long one is set smaller until the whole block fits the field above
     the footer, so a three-line title never runs into the rule under it */
  const topicGap = u * 0.026, titleGap = u * 0.030, metaGap = u * 0.022;
  const fieldTop = photo + u * 0.030, fieldBottom = h * 0.785, avail = fieldBottom - fieldTop;
  const minTitle = Math.round(u * 0.062);
  let titleSize = maxTitle, lines = [], step = 0, blockH = 0;
  for (;;){
    g.font = `700 ${titleSize}px ${SANS}`; lines = cardLines(g, it.title, w * 0.80, 3); step = Math.round(titleSize * 1.14);
    blockH = appSize * 1.24 + topicGap + topicSize * 1.2 + titleGap + (lines.length - 1) * step + titleSize + metaGap + metaSize;
    if (blockH <= avail || titleSize <= minTitle) break;
    titleSize = Math.max(minTitle, Math.round(titleSize * 0.96));
  }
  if (blockH > avail){ /* the longest titles lose their tail to an ellipsis rather than the card's shape */
    g.font = `700 ${minTitle}px ${SANS}`;
    const cut = cardLines(g, it.title, w * 0.80, 3).slice(0, 2);
    cut[1] = String(cut[1] || "").replace(/\s*\S+$/, "") + "…";
    lines = cut; titleSize = minTitle; step = Math.round(titleSize * 1.14);
    blockH = appSize * 1.24 + topicGap + topicSize * 1.2 + titleGap + step + titleSize + metaGap + metaSize;
  }
  /* the block is centred in the field between the frame and the footer, so a short title and a long one both sit right */
  let cur = fieldTop + Math.max(0, (fieldBottom - fieldTop - blockH) / 2);
  const appYc = cur + appSize * 0.62; cur = appYc + appSize * 0.62 + topicGap;
  const topicYc = cur + topicSize * 0.62; cur = topicYc + topicSize * 0.62 + titleGap;
  const titleTop = cur + titleSize * 0.62; cur = titleTop + (lines.length - 1) * step + titleSize * 0.62 + metaGap;
  const metaY = cur + metaSize * 0.62;
  /* the app's name sits on the field under the frame, not on the frame: a thumbnail carries its own burned-in lettering and
     nothing put over it stays legible */
  g.fillStyle = gold; g.font = `700 ${appSize}px ${AMIRI}`;
  g.fillText(L("حياتي", "Hayati"), w / 2, appYc);
  /* the topic, once, as the clip's family above its title */
  g.fillStyle = gold; g.font = `700 ${topicSize}px ${AMIRI}`;
  g.fillText(clipTopic(it), w / 2, topicYc);
  g.fillStyle = cream; g.font = `700 ${titleSize}px ${SANS}`;
  lines.forEach((line, i) => g.fillText(line, w / 2, titleTop + i * step));
  const spk = vidSpeakerL(vSpeaker(it)) || (it.video && it.video.channel) || "";
  const meta = [spk, exDur(it.estimatedDuration)].filter(Boolean).join(" · ");
  g.fillStyle = soft; g.font = `400 ${metaSize}px ${SANS}`;
  g.fillText(meta, w / 2, metaY);
  g.strokeStyle = "rgba(226,180,94,.45)"; g.lineWidth = Math.max(1, u * 0.0025);
  g.beginPath(); g.moveTo(w * 0.16, h * 0.845); g.lineTo(w * 0.84, h * 0.845); g.stroke();
  g.fillStyle = gold; g.font = `400 ${Math.round(u * 0.034)}px ui-monospace, ${SANS}`;
  g.direction = "ltr"; /* the link is Latin, and the arrow belongs before it */
  g.fillText("▶ " + reelLink(it).replace(/^https?:\/\//, ""), w / 2, h * 0.895);
  g.direction = "rtl";
  g.fillStyle = soft; g.font = `400 ${Math.round(u * 0.030)}px ${SANS}`;
  g.fillText(L("شوف المقطع كامل على يوتيوب", "Watch the whole clip on YouTube"), w / 2, h * 0.940);
  CLIPCARD.last = { topic: clipTopic(it), title: it.title, lines: lines, speaker: spk, meta: meta, link: reelLink(it),
    sizes: { app: appSize, topic: topicSize, title: titleSize, meta: metaSize }, hasPhoto: !!(img && img.width) };
  return cv;
}
function clipThumbImage(it){
  return new Promise(res => {
    try {
      const img = new Image();
      /* the frame is drawn onto a canvas, so it has to come back with CORS or the canvas cannot be exported; i.ytimg.com
         answers with `access-control-allow-origin: *`, and a frame that does not load just leaves the card without it */
      img.crossOrigin = "anonymous";
      const done = ok => { res(ok ? img : null); };
      img.onload = () => done(true); img.onerror = () => done(false);
      setTimeout(() => done(img.complete && img.width > 0), 4000);
      img.src = clipThumb(it, "hqdefault");
    } catch (e){ res(null); }
  });
}
function clipCardBlob(it, img){
  return new Promise(res => { try { clipCardCanvas(it, img).toBlob(b => res(b), "image/jpeg", 0.92); } catch (e){ res(null); } });
}
/* the share: the card goes as an image where the browser can send files, and the caption always carries the real link; with
   no share sheet the same text goes through shareText(), so the fallback chain stays one implementation */
async function reelShare(it){
  const link = reelLink(it), caption = L(`من «حياتي» · ${clipTopic(it)}`, `From Hayati · ${clipTopic(it)}`) + "\n" + link;
  try {
    const blob = await clipCardBlob(it, await clipThumbImage(it));
    if (blob && typeof File === "function" && navigator.share && navigator.canShare){
      /* the name comes from the image type rather than a literal: the file is made here at share time and is not one the app
         fetches from the tree, so the mobile stage check must not read it as a missing asset */
      const file = new File([blob], "hayati." + (String(blob.type).split("/")[1] || "jpeg"), { type: blob.type });
      if (navigator.canShare({ files: [file] })){ await navigator.share({ files: [file], text: caption }); return; }
    }
  } catch (e){ if (e && e.name === "AbortError") return; }
  await shareText(caption);
}

function reelSlide(it, i){
  const v = it.video.youtube, id = esc(it.id), lib = libOf(it.id) || {}, spk = vidSpeakerL(vSpeaker(it)) || it.video.channel || "";
  return `<article class="reel" data-i="${i}" data-id="${id}" aria-roledescription="${L("مقطع", "clip")}" aria-label="${esc(it.title)}">
    <div class="reel-stage" data-stage="${i}" data-fit="${clipFitOf(it)}">
      <img class="reel-poster" src="https://i.ytimg.com/vi/${esc(v)}/hqdefault.jpg" alt="" loading="lazy" decoding="async">
      <span class="reel-mark" aria-hidden="true"></span>
      <button type="button" class="reel-tap" data-act="reel-tap" data-i="${i}" hidden><span class="reel-tap-i" aria-hidden="true">▶</span><span>${L("اضغط للتشغيل", "Tap to play")}</span></button>
      <div class="reel-bad" hidden><p>${L("المقطع مش متاح دلوقتي. يمكن اتحذف أو مش بيسمح بالتشغيل جوه تطبيق تاني.", "This clip isn't available right now. It may have been removed or not allowed to play inside another app.")}</p>
        <button type="button" class="btn sm" data-act="watch-broken" data-id="${id}">${L("اتخطاه", "Skip it")}</button></div>
    </div>
    <div class="reel-info watch-meta">
      <h2 class="reel-title" ${exDir(it)}>${esc(it.title)}</h2>
      <div class="reel-sub">${esc(spk)}${exDur(it.estimatedDuration) ? " · " + exDur(it.estimatedDuration) : ""}${vTopic(it) ? " · " + esc(vidTopicL(vTopic(it))) : ""}</div>
      <div class="reel-src small">${L("المصدر", "Source")}: ${vSpeaker(it) === "mine" ? L("مقطع ضفته بنفسك", "A clip you added") : `${L("يوتيوب", "YouTube")}, ${esc(it.video.channel || "")}${it.video.sourceChannel ? ` <span dir="ltr">(${esc(it.video.sourceChannel)})</span>` : ""}`}</div>
      <div class="reel-bar" role="progressbar" aria-label="${L("التقدم في المقطع", "Clip progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <div class="reel-row">
        <button type="button" class="reel-btn play" data-act="reel-toggle" data-i="${i}" aria-label="${L("تشغيل أو إيقاف", "Play or pause")}" aria-pressed="false"><span aria-hidden="true">▶</span></button>
        <button type="button" class="reel-btn" data-act="reel-mute" aria-label="${L("الصوت", "Sound")}" aria-pressed="false"><span aria-hidden="true">🔊</span></button>
        <button type="button" class="reel-btn" data-act="ex-save" data-id="${id}" aria-pressed="${!!lib.s}" aria-label="${L("احفظ المقطع", "Save this clip")}"><span aria-hidden="true">${lib.s ? "★" : "☆"}</span></button>
        <button type="button" class="reel-btn" data-act="reel-share" data-id="${id}" aria-label="${L("شارك المقطع", "Share the clip")}"><span aria-hidden="true">↗</span></button>
        <button type="button" class="reel-btn" data-act="reel-less" data-id="${id}" aria-label="${L("أقل من النوع ده", "Less like this")}"><span aria-hidden="true">✕</span></button>
        <span class="reel-say small" aria-live="polite"></span>
      </div>
    </div>
  </article>`;
}
function reelEnd(){
  return `<article class="reel reel-end" data-i="end"><div class="reel-endbox">
    <div class="reel-endt">${L("خلصت المقاطع المتاحة", "That's every clip available")}</div>
    <p>${L("مفيش مقاطع جديدة عليك دلوقتي. مش بنكرر اللي شفته، ومش بنحط مواضيع مش من اختيارك عشان نكمّل.", "No new clips for you right now. Nothing you watched is repeated, and nothing outside your topics is added to keep going.")}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><a class="btn" href="#explore">${L("تبويب المقاطع", "The Videos tab")}</a><a class="btn ghost" href="#today">${L("ارجع لليوم", "Back to today")}</a></div>
  </div></article>`;
}
/* the queue follows the person's current interests and history: an interest added or removed while the viewer is open
   rebuilds it (3.3 brief, section 9: queued recommendations are revalidated after an interest change) */
function reelQueueSig(){ const p = exProfile(); return [(p.interests || []).join(","), (p.hidden || []).join(","), (p.no || []).length, state.exVidWatched ? "w" : "", state.exVidSpk || "", state.exVidTopic || ""].join("|"); }
/* the video format on its own is not a subject (follow-up brief, section 2): when the person turned clips on but none of their
   topics holds any, the empty screen says that instead of claiming there is nothing new */
function vidSubjectGap(){
  const p = exProfile(); if (!p.interests.includes("video")) return false;
  const pool = contentUsable() ? CONTENT.items.filter(it => it.type === "video" && HayatiExplore.videoAllowed(it)) : [];
  const subs = new Set(pool.map(it => HayatiExplore.videoSubject(it)).filter(Boolean));
  return subs.size > 0 && ![...subs].some(s => p.interests.includes(s));
}
/* the topics that hold clips and are not among the interests, with how many clips each: "add this topic" chips for the
   empty states, so clips-as-an-interest never ends on a dead end or a wrong "you've seen everything" */
function vidSubjects(){
  const p = exProfile(), m = new Map();
  if (contentUsable()) for (const it of CONTENT.items){
    if (it.type !== "video" || !HayatiExplore.videoAllowed(it)) continue;
    const k = HayatiExplore.videoSubject(it); if (k && !p.interests.includes(k) && EX_CATS.some(x => x[0] === k)) m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m].sort((a, b) => b[1] - a[1]);
}
function vidSubjectHelp(){
  const subs = vidSubjects(); if (!subs.length) return "";
  return L("كل مقطع ليه موضوع، والمقاطع بتظهر جوه مواضيعك بس. ضيف موضوع من دول وهتظهرلك مقاطعه:", "Each clip has a subject, and clips appear only inside your topics. Add one of these to see its clips:")
    + `<div class="ex-chips" style="justify-content:center;margin-top:10px">${subs.map(([k, n]) => `<button type="button" class="ex-chip" data-act="ex-add-interest" data-c="${esc(k)}">+ ${esc(exCatL(k))} <span class="muted">${n}</span></button>`).join("")}</div>`;
}
function reelQueue(){
  const sig = reelQueueSig(), keepId = state.watch && state.watch.ids[state.watch.i];
  if (!state.watch || state.watch.sig !== sig || (!state.watch.ids.length && contentUsable())){
    const ids = watchIds();
    state.watch = {ids, i: Math.max(0, ids.indexOf(keepId)), sig};
  } else if (state.watch.ids.length && contentUsable()){
    const cur = state.watch.ids[state.watch.i], at = state.watch.i, next = reelRevalidate(state.watch.ids);
    if (next.length !== state.watch.ids.length){
      const keep = next.indexOf(cur);
      state.watch.ids = next;
      state.watch.i = keep >= 0 ? keep : clamp(at, 0, Math.max(0, next.length - 1));
      state.watch.stale = true;   /* the slides on screen were built from the old list */
    }
  }
  reelResync();
  return state.watch;
}
/* the queue and the track on screen have to agree (Phase 0 acceptance check). When a revalidation removes a clip, its slide
   leaves the track, every remaining slide is renumbered to its new position (the article, its stage and its own buttons), and
   the counter, the back/next buttons and the live player stay pointed at the clip in view. The view is not re-rendered, so the
   player keeps playing and nothing flickers. Deferred: reelQueue can run inside reelRelease. */
function reelResync(){
  if (!state.watch || !state.watch.stale) return;
  state.watch.stale = false;
  if (state.view !== "watch") return;
  setTimeout(reelSyncDom, 0);
}
function reelSyncDom(){
  const tr = document.getElementById("reels-track");
  if (!tr || !state.watch) return;
  const ids = state.watch.ids || [], live = new Set(ids);
  for (const el of [...tr.querySelectorAll(".reel[data-i]:not(.reel-end)")]){
    const id = el.getAttribute("data-id");
    if (!live.has(id)){ el.remove(); continue; }              /* the slide of a clip that left the queue */
    const k = String(ids.indexOf(id));
    el.setAttribute("data-i", k);
    const st = el.querySelector(".reel-stage"); if (st) st.setAttribute("data-stage", k);
    for (const b of el.querySelectorAll("[data-i]")) b.setAttribute("data-i", k);
  }
  const end = tr.querySelector(".reel-end"); if (end) end.setAttribute("data-i", String(ids.length));
  /* the player belongs to the clip in view: keep it when that clip is still queued, otherwise hand over to a normal activation */
  if (REEL.id && !live.has(REEL.id)){ reelRelease(); }
  const act = tr.querySelector(".reel.active");
  if (act){
    REEL.i = Number(act.getAttribute("data-i"));
    state.watch.i = REEL.i;
    tr.scrollTop = REEL.i * (tr.clientHeight || 1);
  } else if (ids.length) reelActivate(clamp(state.watch.i || 0, 0, ids.length - 1));
  reelCount();
}
function viewWatch(){
  reelQueue();
  const list = reelPool(), n = list.length;
  const top = `<div class="reels-top"><a class="reels-back" href="#explore" aria-label="${L("رجوع", "Back")}"><span aria-hidden="true">‹</span></a>`;
  if (!n) return `<section class="watch reels" id="watch" aria-label="${L("مقاطع", "Clips")}"><h1 class="sr">${L("مقاطع", "Clips")}</h1>${top}<span></span></div>
    <div class="empty">${!exProfile().interests.includes("video") ? L("المقاطع مش من اهتماماتك، فمش بنقترح منها.", "Clips aren't among your interests, so none are suggested.") + `<div class="row" style="justify-content:center;margin-top:10px"><button type="button" class="btn primary" data-act="ex-add-interest" data-c="video">${L("ضيف المقاطع لاهتماماتك", "Add clips to your interests")}</button></div>` : vidSubjectGap() && vidSubjectHelp() ? vidSubjectHelp() : contentUsable() || CONTENT.status === "error" ? L("مفيش مقاطع جديدة عليك دلوقتي. اللي اتفرجت عليه في تبويب الفيديوهات تحت «اتفرجت عليها».", "No clips new to you right now. The ones you watched are in the Videos tab under “Watched”.") : L("بنحمّل…", "Loading…")}</div></section>`;
  /* a direct #watch link can render before the catalogue finishes loading (boot renders once, and the content-ready
     render is skipped until boot is done): ask for one more render when it arrives instead of leaving the viewer empty */
  if (!n && !contentUsable()){ clearTimeout(REEL.retryT); REEL.retryT = setTimeout(() => { if (state.view === "watch" && contentUsable()) render(); }, 300); }
  if (!navigator.onLine) return `<section class="watch reels" id="watch" aria-label="${L("مقاطع", "Clips")}"><h1 class="sr">${L("مقاطع", "Clips")}</h1>${top}<span></span></div>
    <div class="reels-track" style="position:relative"><div class="watch-off">${L("المقاطع محتاجة نت. ارجع لها لما النت يرجع.", "Clips need internet. Come back when you're online.")}</div></div></section>`;
  const i = clamp(state.watch.i || 0, 0, n - 1); state.watch.i = i; REEL.keep = true;
  return `<section class="watch reels" id="watch" aria-label="${L("مقاطع", "Clips")}">
    <h1 class="sr">${L("مقاطع", "Clips")}</h1>
    <div class="reels-top"><a class="reels-back" href="#explore" aria-label="${L("رجوع", "Back")}"><span aria-hidden="true">‹</span></a>
      <span class="reels-count" aria-live="polite">${L(`${(i + 1)} من ${n}`, `${i + 1} of ${n}`)}</span>
      <span class="reels-nav"><button type="button" class="reel-btn sm" data-act="reel-prev" aria-label="${L("المقطع اللي قبله", "Previous clip")}" ${i === 0 ? "disabled" : ""}><span aria-hidden="true">▲</span></button>
      <button type="button" class="reel-btn sm" data-act="reel-next" aria-label="${L("المقطع اللي بعده", "Next clip")}"><span aria-hidden="true">▼</span></button></span></div>
    <div class="reels-track" id="reels-track" tabindex="0" aria-label="${L("مقاطع، واحد تحت التاني", "Clips, one below the next")}">
      ${list.map((it, k) => reelSlide(it, k)).join("")}${reelEnd()}
    </div>
    <p class="sr" id="reels-hint">${L("اسحب لفوق أو تحت، أو استخدم أسهم الكيبورد، للتنقل بين المقاطع.", "Swipe up or down, or use the arrow keys, to move between clips.")}</p>
  </section>`;
}
/* one player: the slide in view owns the only iframe; every other slide keeps its poster */
function reelActivate(i, opts){
  const tr = document.getElementById("reels-track"); if (!tr) return;
  const list = reelPool(), n = list.length;
  if (!(i >= 0) || i >= n){ state.watch.i = n; reelRelease(); return; }
  if (REEL.i === i && REEL.iframe && REEL.iframe.isConnected) return;
  reelRelease();
  const it = list[i]; if (!it) return;
  const slide = tr.querySelector(`.reel[data-i="${i}"]`), stage = slide && slide.querySelector(".reel-stage"); if (!stage) return;
  const id = it.id, v = it.video.youtube, start = reelResume(it);
  const f = document.createElement("iframe");
  f.className = "reel-frame"; f.id = "reel-frame"; f.title = it.title;
  f.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); f.setAttribute("allowfullscreen", "");
  f.src = watchSrc(v, false);
  stage.appendChild(f); slide.classList.add("active");
  Object.assign(REEL, {i, iframe: f, id, v, playing: true, muted: false, ready: false, err: null, state: null, t: start, seek: start, dur: it.estimatedDuration || 0, lastReport: 0});
  state.watch.i = i; reelMark(true); reelPaintBar(); reelCount();
  libTouch(id, "opened"); libTouch(id, "started"); watchBegin(id);
  const s = S(); if (!(s.vSeen || []).includes(v)) saveSettings({vSeen: (s.vSeen || []).concat([v]).slice(-400)});
  /* the player answers through the iframe API; if it has not by now, autoplay with sound was refused and the slide offers a tap */
  clearTimeout(REEL.watchdog); REEL.watchdog = setTimeout(() => { if (REEL.iframe && !REEL.ready) reelTap(true); }, 2600);
  setTimeout(() => { try { f.contentWindow.postMessage(JSON.stringify({event: "listening", id: "hayati-reels", channel: "hayati"}), "*"); } catch(e){} }, 700);
  clearInterval(REEL.tick); REEL.tick = setInterval(reelClock, 500);
}
/* the bar follows the player's own currentTime; this tick only covers a gap when no report arrived, and it never counts as
   watched time (watchPlayed does that) */
function reelClock(){ if (!REEL.iframe) { clearInterval(REEL.tick); REEL.tick = 0; return; }
  if (REEL.playing && !document.hidden && REEL.dur && Date.now() - (REEL.lastReport || 0) > 1200) REEL.t = Math.min(REEL.dur, REEL.t + 0.5);
  /* a player that is not playing is asked for its state every other tick: a tap on the video itself or the end of the clip
     then still reaches the button and the label */
  REEL.poll = (REEL.poll || 0) + 1;
  if (REEL.state !== 1 && REEL.poll % 2 === 0) reelListen();
  reelPaintBar(); }
function reelRelease(){
  clearTimeout(REEL.watchdog); clearTimeout(REEL.stateT); REEL.stateT = 0; clearInterval(REEL.tick); REEL.tick = 0; REEL.watchdog = 0;
  if (REEL.id && REEL.t > 2) REEL.pos[REEL.id] = Math.round(REEL.t);
  if (REEL.iframe){ try { REEL.iframe.remove(); } catch(e){} }
  if (REEL.i >= 0){ const el = document.querySelector(`.reel[data-i="${REEL.i}"]`); if (el) el.classList.remove("active"); }
  const was = REEL.id;
  Object.assign(REEL, {i: -1, iframe: null, id: null, v: null, playing: false, ready: false, state: null, t: 0, seek: 0});
  watchEnd(); void was;
}
function reelCommand(func, args){ if (!REEL.iframe) return false; try { REEL.iframe.contentWindow.postMessage(JSON.stringify({event: "command", func, args: args || []}), "*"); return true; } catch(e){ return false; } }
/* the player talks back about its own state; these two keep the iframe API listening to us */
function reelListen(){
  if (!REEL.iframe) return;
  try { REEL.iframe.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "hayati-reels", channel: "hayati" }), "*"); } catch(e){}
}
/* The button asks the player to play or pause and shows the answer, not its own guess. When the player ignores playVideo (it
   does after a pause on some builds) the clip is rebuilt at the same second, which starts it again. */
function reelToggle(){
  if (!REEL.iframe) return;
  if (REEL.err){ reelRetry(); return; }
  const want = !REEL.playing;
  REEL.want = want;
  reelListen();                                    /* a reloaded player has forgotten us */
  reelCommand(want ? "playVideo" : "pauseVideo");
  if (!want){ REEL.playing = false; watchPause(); }
  reelMark(want); reelSay(want ? L("شغّال", "Playing") : L("واقف", "Paused"));
  clearTimeout(REEL.nudge);
  if (want) REEL.nudge = setTimeout(() => { if (REEL.iframe && !REEL.playing && REEL.want) reelResumeAt(); }, 900);
}
/* the player did not start: rebuild it at the same second (the person just tapped, so it may play with sound) */
function reelResumeAt(){
  if (!REEL.iframe || !REEL.v) return;
  const at = Math.round(REEL.t || 0);
  if (REEL.id) REEL.pos[REEL.id] = at;
  Object.assign(REEL, {seek: at, ready: false, err: null, playing: true, want: true});
  REEL.iframe.src = watchSrc(REEL.v, false);
  reelMark(true); reelSay(L("شغّال", "Playing"));
  clearTimeout(REEL.watchdog); REEL.watchdog = setTimeout(() => { if (REEL.iframe && !REEL.ready) reelTap(true); }, 2600);
}
function reelMute(){
  REEL.muted = !REEL.muted; reelCommand(REEL.muted ? "mute" : "unMute");
  const b = document.querySelector(".reel.active [data-act=reel-mute]");
  if (b){ b.setAttribute("aria-pressed", String(REEL.muted)); const s = b.querySelector("span"); if (s) s.textContent = REEL.muted ? "🔇" : "🔊"; }
  reelSay(REEL.muted ? L("الصوت مقفول", "Muted") : L("الصوت شغّال", "Sound on"));
}
function reelRetry(){ if (!REEL.iframe || !REEL.v) return; REEL.err = null; REEL.ready = false; REEL.playing = true;
  REEL.iframe.src = watchSrc(REEL.v, false); reelMark(true); reelBad(false);
  clearTimeout(REEL.watchdog); REEL.watchdog = setTimeout(() => { if (REEL.iframe && !REEL.ready) reelTap(true); }, 2600); }
/* autoplay was refused (no answer from the player): show the tap, which starts it with sound from a real tap */
/* a ready player that never reports a state leaves the person with YouTube's own play button, no label and no tap overlay
   (live check, 2026-12-06: a cold profile's first clip, unmuted autoplay refused, player ready, no playerState). Treat it
   like "not ready": show the tap and say what is true. */
function reelStateWatch(){
  clearTimeout(REEL.stateT);
  REEL.stateT = setTimeout(() => { if (REEL.iframe && (REEL.state == null || REEL.state < 0)) reelTap(true); }, 2200);
}
function reelTap(show){
  const slide = document.querySelector(".reel.active"), t = slide && slide.querySelector(".reel-tap"); if (!t) return;
  /* showing the tap means nothing is playing; hiding it says nothing about the state (the player reports that) */
  t.hidden = !show;
  if (show){ REEL.playing = false; watchPause(); reelMark(false); reelSay(L("اضغط للتشغيل", "Tap to play")); }
}
function reelBad(show){ const slide = document.querySelector(".reel.active"), b = slide && slide.querySelector(".reel-bad"); if (b) b.hidden = !show; }
function reelMark(playing){
  const b = document.querySelector(".reel.active [data-act=reel-toggle]"); if (!b) return;
  b.setAttribute("aria-pressed", String(!!playing)); const s = b.querySelector("span"); if (s) s.textContent = playing ? "❚❚" : "▶";
}
function reelSay(msg){ const s = document.querySelector(".reel.active .reel-say"); if (s) s.textContent = msg; }
function reelPaintBar(){
  const slide = document.querySelector(".reel.active .reel-bar"); if (!slide) return;
  const pct = REEL.dur ? clamp(Math.round(REEL.t / REEL.dur * 100), 0, 100) : 0;
  slide.setAttribute("aria-valuenow", String(pct)); const i = slide.querySelector("i"); if (i) i.style.width = pct + "%";
}
function reelCount(){ const el = document.querySelector(".reels-count"); const n = reelPool().length, i = clamp(state.watch.i || 0, 0, Math.max(0, n - 1));
  /* the back button follows the clip in view: it is drawn disabled on the first slide, and the view is not re-rendered */
  const prev = document.querySelector(".reels-nav [data-act=reel-prev]"); if (prev) prev.disabled = i === 0;
  if (!el) return; el.textContent = L(`${(i + 1)} من ${n}`, `${i + 1} of ${n}`); }
function reelScrollTo(i, smooth){
  const tr = document.getElementById("reels-track"); if (!tr) return;
  const h = tr.clientHeight || 1, top = clamp(i, 0, tr.children.length - 1) * h;
  try { tr.scrollTo({top, behavior: smooth ? "smooth" : "auto"}); } catch(e){ tr.scrollTop = top; }
}
function reelGo(d){
  const tr = document.getElementById("reels-track"); if (!tr) return;
  const n = reelPool().length, j = clamp((state.watch.i || 0) + d, 0, n);
  /* a smooth scroll passes every slide on the way; the target is set so the scroll handler does not activate the ones it
     passes (that used to start a player, kill it and start it again) */
  REEL.target = j; reelScrollTo(j, true);
  if (j < n) reelActivate(j); else { state.watch.i = n; reelRelease(); }
  reelCount();
}
let reelRAF = 0;
function reelOnScroll(){
  if (REEL.sync || reelRAF) return;
  reelRAF = requestAnimationFrame(() => { reelRAF = 0;
    if (REEL.sync) return;
    const tr = document.getElementById("reels-track"); if (!tr) return;
    const h = tr.clientHeight || 1, n = reelPool().length, i = clamp(Math.round(tr.scrollTop / h), 0, n);
    /* our own smooth scroll passes every slide on the way: ignore it until it arrives. A person who takes over mid-scroll
       interrupts it, and the settled scroll (reelOnScrollEnd) then follows them. */
    if (REEL.target != null){ if (i !== REEL.target && Math.abs(tr.scrollTop - REEL.target * h) > 2) return; REEL.target = null; }
    if (i === REEL.i) return;
    if (i >= n){ state.watch.i = n; reelRelease(); } else reelActivate(i);
    reelCount();
  });
}
/* when the scroll settles, whatever is in view owns the player: the wheel, a drag, a trackpad flick and the swipe all end here */
function reelOnScrollEnd(){
  if (REEL.sync) return;
  const tr = document.getElementById("reels-track"); if (!tr || !state.watch) return;
  const h = tr.clientHeight || 1, n = reelPool().length, i = clamp(Math.round(tr.scrollTop / h), 0, n);
  REEL.target = null;
  if (i >= n){ if (REEL.i !== -1){ state.watch.i = n; reelRelease(); reelCount(); } return; }
  if (i !== REEL.i) reelActivate(i);
  reelCount();
}
/* the player talks back: onReady, onError (removed, embedding refused) and infoDelivery (state, position, duration) */
window.addEventListener("message", e => {
  if (!REEL.iframe || e.source !== REEL.iframe.contentWindow) return;
  let d = e.data; if (typeof d === "string"){ try { d = JSON.parse(d); } catch(err){ return; } }
  if (!d || typeof d !== "object" || !d.event) return;
  if (d.event === "onReady"){ REEL.ready = true; reelTap(false); reelListen(); reelStateWatch(); if (REEL.seek > 2) reelCommand("seekTo", [REEL.seek, true]); return; }
  if (d.event === "onError"){ REEL.ready = true; REEL.err = d.info; REEL.playing = false; watchPause(); reelTap(false); reelBad(true); reelMark(false); return; }
  if (d.event === "infoDelivery" && d.info && typeof d.info === "object"){
    const inf = d.info; REEL.ready = true; reelTap(false);
    if (typeof inf.playerState === "number"){
      /* -1 is "unstarted", which is what a refused autoplay reports: it is not a state, so it must not disarm the
         silent-player timer (live check, 2026-12-06: on a cold profile YouTube sent -1 inside the first second and
         the timer was cancelled before it could fire, leaving no tap and no label) */
      if (inf.playerState >= 0){ clearTimeout(REEL.stateT); REEL.stateT = 0; }
      REEL.state = inf.playerState; const pl = inf.playerState === 1;
      if (pl !== REEL.playing){ REEL.playing = pl; reelMark(pl); }
      if (REEL.want === pl) REEL.want = null;
      clearTimeout(REEL.nudge);
      /* the label follows the player too: autoplay, a tap on the video itself, the end of the clip */
      if (inf.playerState === 0) reelSay(L("خلص المقطع", "Clip finished"));
      else if (inf.playerState === 1) reelSay(L("شغّال", "Playing"));
      else if (inf.playerState === 3) reelSay(L("بيحمّل", "Loading"));
      else if (inf.playerState === 2) reelSay(L("واقف", "Paused"));
    }
    if (typeof inf.currentTime === "number"){
      REEL.lastReport = Date.now();
      if (inf.currentTime > 0) REEL.t = inf.currentTime;
      watchPlayed(inf.currentTime, typeof inf.playerState === "number" ? inf.playerState : undefined);
    } else if (typeof inf.playerState === "number") watchPlayed(undefined, inf.playerState);
    if (typeof inf.duration === "number" && inf.duration > 0) REEL.dur = inf.duration;
    reelPaintBar(); return;
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && REEL.iframe && REEL.playing){ reelCommand("pauseVideo"); REEL.playing = false; watchPause(); reelMark(false); REEL.pos[REEL.id] = Math.round(REEL.t); }
});
document.addEventListener("keydown", e => { if (state.view !== "watch" || e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) return;
  if (e.key === "ArrowDown" || e.key === "PageDown"){ e.preventDefault(); reelGo(1); }
  else if (e.key === "ArrowUp" || e.key === "PageUp"){ e.preventDefault(); reelGo(-1); }
  else if (e.key === " " || e.key === "k"){ e.preventDefault(); reelToggle(); }
  else if (e.key === "m"){ e.preventDefault(); reelMute(); } });
/* the track is rebuilt on every render of this view; keep the slide in view and its player alive */
AFTER_RENDER.push(main => {
  const tr = main.querySelector("#reels-track");
  if (!tr){ if (REEL.iframe) reelRelease(); return; }
  /* bound per element: the flag used to live on REEL, so a re-rendered track never got the handler and scrolling moved the
     cards without switching the player (live check, 2026-12-06) */
  if (!tr.dataset.reelBound){ tr.dataset.reelBound = "1"; tr.addEventListener("scroll", reelOnScroll, { passive: true }); tr.addEventListener("scrollend", reelOnScrollEnd); }
  const n = reelPool().length, i = clamp(state.watch ? state.watch.i : 0, 0, n);
  /* place the track at the clip the person opened, and place it instantly. The track scrolls smoothly, so assigning
     scrollTop animated away from 0 and the first scroll events read slide 0 and activated it, overwriting the tapped clip
     (live check, 2026-12-06: a grid tap on clip 15 opened clip 1). The handlers stay inert until the placement settles. */
  REEL.sync = true;
  const wasSmooth = tr.style.scrollBehavior;
  tr.style.scrollBehavior = "auto";
  tr.scrollTop = i * (tr.clientHeight || 1);
  tr.style.scrollBehavior = wasSmooth;
  if (i < n) reelActivate(i); else reelRelease();
  clearTimeout(REEL.syncT); REEL.syncT = setTimeout(() => { REEL.sync = false; }, 300);
});

/* leaving Explore, Learn or the Library: keep how far an article was read, close single-item views */
function exLeave(){ closeReader(); reelRelease(); watchEnd(); state.exShow = null; state.exReview = null; state.exPickOpen = false; state.watchPlay = null; state.exPlay = null; state.exBrowse = null; state.exChallenge = null; }

/* ---------- actions ---------- */
function exAnswer(it, correct){
  const cur = libOf(it.id) || {}, rv = EX_REVIEW.includes(it.type) ? HayatiExplore.review(cur, correct) : null;
  if (!it.bank) libTouch(it.id, "done", Object.assign({a: correct ? 1 : 0}, rv ? {box: rv.box, due: addDays(todayKey(), rv.days)} : {})); /* a bank puzzle is not a library item: no save, no review */
  const live = document.getElementById("live"); if (live) live.textContent = correct ? L("إجابة صحيحة", "Correct") : L("إجابة غير صحيحة", "Not correct");
}
/* after a typed answer or the options button the form is gone: keep focus on the same card, not the page or the next card */
function exFocusCard(id){ const q = `[data-act="ex-ans"][data-id="${CSS.escape(id)}"]`, el = document.querySelector(q + ".right") || document.querySelector(q); if (el) el.focus({preventScroll: true}); }
const exFind = id => exGet(id) || hifzSet().find(x => x.id === id) || (state.exReviewItems || []).find(x => x.id === id) || (state.exBankItems || []).find(x => x.id === id);
/* the chip that was pressed is redrawn with the new tab, and a preset's own tile is gone: either way the open tab is where focus belongs */
const exFocusTab = () => { const t = document.querySelector('.ex-tab[aria-pressed="true"]'); if (t) t.focus(); };
Object.assign(ACT, {
  "surprise-open": () => { needFeatured(); if (window.OPEN_SHEET_HTML) window.OPEN_SHEET_HTML(`<div class="sheet surp" role="dialog" aria-modal="true" aria-labelledby="sheet-t">${sheetHead(L("فاجئني", "Surprise me"))}<div class="surp-body" aria-live="polite">${surpriseBody(surprisePick())}</div></div>`, ".surp-body .btn"); },
  "surprise-next": () => { const b = document.querySelector("#sheet-bg .surp-body"); if (!b) return; needFeatured(); b.innerHTML = surpriseBody(surprisePick()); const n = b.querySelector('[data-act="surprise-next"]'); if (n) n.focus({preventScroll: true}); },
  "surprise-go": el => { const id = el.dataset.id; closeSheet(); location.hash = id ? "#item/" + encodeURIComponent(id) : "#explore"; },
  "ex-time": el => { state.exTime = +el.dataset.v || 0; saveExPrefs({time: state.exTime}); exNewSet(); render(); },
  /* discovery never asks questions (ASK_TYPES in js/explore-engine.js), so «تحدّي» opens the challenges tab, where they are asked */
  "ex-intent": el => { if (el.dataset.v === "challenge"){ ACT["ex-tab"]({dataset: {k: "challenge"}}); exFocusTab(); return; } /* the chip is gone: keep keyboard focus on the open tab */ state.exIntent = el.dataset.v; saveExPrefs({intent: state.exIntent}); exNewSet(); render(); },
  "ex-only": el => { state.exOnly = el.dataset.c || null; state.exQ = ""; exNewSet(); render(); },
  "ex-preset": el => { state.exOnly = el.dataset.only || null; const v = el.dataset.intent || "surprise"; if (v === "challenge") state.exTab = "challenge"; else state.exIntent = v; if (el.dataset.time) state.exTime = +el.dataset.time; state.exQ = ""; state.exShow = null; state.exRead = null;
    exNewSet(); if (state.view !== "explore"){ location.hash = "#explore"; /* the tab is drawn by the render the route change causes, so focus waits one frame for it */ addEventListener("hashchange", () => requestAnimationFrame(exFocusTab), {once: true}); } else { render(); window.scrollTo(0, 0); if (v === "challenge") exFocusTab(); } },
  "ex-next": () => { exNewSet(); render(); const s = document.querySelector(".ex-set"); if (s) s.scrollIntoView({block: "start"}); },
  "ex-reset-session": () => { state.exSession = null; exNewSet(); render(); },
  "ex-clear-filters": () => { state.exOnly = null; exNewSet(); render(); },
  "ex-add-interest": el => { const c = el.dataset.c, cur = exInterests() || []; if (!EX_CATS.some(x => x[0] === c)) return; saveExPrefs({interests: cur.includes(c) ? cur : cur.concat([c]), hidden: (exPrefs().hidden || []).filter(x => x !== c)}); state.watch = null; exNewSet(); toast(L(`«${exCatL(c)}» اتضافت لاهتماماتك.`, `“${exCatL(c)}” added to your interests.`)); render(); },
  "ex-vid-watched": () => { state.exVidWatched = !state.exVidWatched; state.exVidN = EX_PAGE; state.watch = null; render(); },
  "ex-open": el => { const id = el.dataset.id, it = exFind(id); state.exOpen = state.exOpen || new Set(); state.exOpen.add(id); if (it && it.type === "ayah") need("tafsir"); if (it) libTouch(id, it.type === "flashcard" ? "started" : "opened"); render(); },
  "ex-hint": el => { state.exHint = state.exHint || new Set(); state.exHint.add(el.dataset.id); libTouch(el.dataset.id, "started"); render(); },
  "ex-reveal": el => { const id = el.dataset.id; state.exOpen = state.exOpen || new Set(); state.exOpen.add(id); libTouch(id, "done"); render(); },
  "ex-ans": el => { const id = el.dataset.id, it = exFind(id); state.exAns = state.exAns || {}; if (!it || state.exAns[id] !== undefined) return; const i = +el.dataset.i; state.exAns[id] = i;
    exAnswer(it, i === exKey(it)); render(); },
  "ex-opts": el => { state.exOpts = state.exOpts || new Set(); state.exOpts.add(el.dataset.id); render(); exFocusCard(el.dataset.id); },
  "ex-grade": el => { const id = el.dataset.id, it = exFind(id); if (!it) return; state.exAns = state.exAns || {}; state.exAns[id] = el.dataset.v === "1"; exAnswer(it, el.dataset.v === "1"); render(); },
  /* .29: saving is not seeing. The save writes the bookmark alone (before .29 it also wrote st "seen", so a saved short fact
     counted as read and known before it was ever on screen); the card's own sighting records what was seen. A record that
     was really seen keeps that: sn = when it was seen, so the added s does not make it read as only a bookmark. */
  "ex-save": el => { const id = el.dataset.id, cur = libOf(id) || {}, on = !cur.s, patch = {s: on};
    if (cur.st && !HayatiExplore.bookmarkOnly(cur) && HayatiExplore.bookmarkOnly(Object.assign({}, cur, patch))) patch.sn = cur.f || cur.l || Date.now();
    libSet(id, patch);
    /* the viewer keeps its live player, so its own save control updates in place instead of waiting for a render */
    document.querySelectorAll(`[data-act="ex-save"][data-id="${CSS.escape(id)}"]`).forEach(b => {
      b.setAttribute("aria-pressed", String(on)); const sp = b.querySelector("span"); if (sp) sp.textContent = on ? "★" : "☆";
      if (b.classList.contains("ex-a")) b.textContent = (on ? "★ " + L("محفوظ", "Saved") : "☆ " + L("احفظ", "Save")); });
    toast(on ? L("اتحفظ في مكتبتك ★", "Saved to your library ★") : L("اتشال من المحفوظات", "Removed from saved")); },
  "ex-why": el => { state.exWhy = state.exWhy === el.dataset.id ? null : el.dataset.id; state.exMenu = null; render(); },
  "ex-menu": el => { state.exMenu = state.exMenu === el.dataset.id ? null : el.dataset.id; state.exWhy = null; render(); },
  "ex-fb": el => { const it = exFind(el.dataset.id); if (!it) return; const k = el.dataset.k, p = HayatiExplore.feedback(exPrefs(), it, k);
    saveExPrefs({cats: p.cats, tags: p.tags, no: p.no || exPrefs().no, hidden: p.hidden || exPrefs().hidden}); state.exMenu = null;
    toast(k === "more" ? L("تمام، هنجيبلك حاجات زي دي أكتر.", "Got it: more like this.") : k === "less" ? L("تمام، هتشوف من النوع ده أقل.", "Got it: less like this.") : k === "no" ? L("مش هيظهر تاني.", "It won't show again.") : L(`«${exCatL(it.category)}» اتخبّى. ترجّعه من اهتماماتك.`, `“${exCatL(it.category)}” is hidden. Bring it back in your interests.`));
    if (k === "no" || k === "hide"){ const keep = id => k === "no" ? id !== it.id : (exGet(id) || {}).category !== it.category; if (state.exSet) state.exSet.ids = state.exSet.ids.filter(keep); if (state.watch && k === "no"){ state.watch.ids = state.watch.ids.filter(keep); state.watchPlay = null; } } render(); },
  "ex-interests": () => { state.exPickOpen = true; state.exPick = null; render(); window.scrollTo(0, 0); },
  "ex-pick": el => { const c = el.dataset.c, cur = state.exPick || (exInterests() || EX_DEFAULT).slice(); state.exPick = cur.includes(c) ? cur.filter(x => x !== c) : cur.concat([c]); render(); },
  /* takes effect at once everywhere: the set, the viewer's list, Today's pins (re-checked) and Now. Saving none is allowed:
     then nothing is suggested and the screens ask for interests. */
  "ex-pick-save": () => { const ints = (state.exPick || exInterests() || EX_DEFAULT).filter(c => EX_CATS.some(x => x[0] === c));
    saveExPrefs({interests: ints, hidden: (exPrefs().hidden || []).filter(c => !ints.includes(c))}); state.exPick = null; state.exPickOpen = false; state.exOnly = null; state.watch = null; exNewSet(); render(); },
  "ex-pick-close": () => { state.exPick = null; state.exPickOpen = false; render(); },
  "ex-read": el => { state.exRead = el.dataset.id; readMax = 0; libTouch(el.dataset.id, "opened"); if (!["explore", "learn", "library"].includes(state.view)) location.hash = "#explore"; else render(); window.scrollTo(0, 0); },
  "ex-close": () => { closeReader(); render(); },
  "ex-top": () => { state.exFromTop = true; window.scrollTo(0, 0); const lib = libOf(state.exRead); if (lib) libSet(state.exRead, {p: 0}); readMax = 0; render(); },
  "ex-done": el => { const id = el.dataset.id; libTouch(id, "done", {p: 100}); toast(L("ما شاء الله ✓", "Well done ✓")); render(); },
  "ex-show": el => { const it = exGet(el.dataset.id); if (!it) return; if (it.type === "article"){ state.exRead = it.id; readMax = 0; libTouch(it.id, "opened"); } else state.exShow = it.id; render(); window.scrollTo(0, 0); },
  "ex-unshow": () => { state.exShow = null; render(); },
  "ex-q-clear": () => { state.exQ = ""; render(); },
  "ex-calm-off": () => { saveExPrefs({calm: "off"}); exNewSet(); render(); },
  "ex-night-on": () => { state.exUnlocked = false; saveExPrefs({nightLock: true}); toast(L("اتقفل. الاستكشاف والفيد الصحي هيتقفلوا كل ليلة من وقت النوم لحد الفجر، وتقدر تلغي ده من إعدادات الاستكشاف.", "Done. Explore and the healthy feed now close every night from bedtime until Fajr; turn this off in Explore's settings.")); render(); },
  "ex-unlock": () => { state.exUnlocked = true; saveExPrefs({nightLock: false}); toast(L("الاستكشاف مفتوح. ترجّع القفل من الإعدادات.", "Explore is open. Turn the lock back on in settings.")); render(); },
  "ex-reset": () => { if (!arm("ex-reset")) return; saveExPrefs({cats: {}, tags: {}, no: [], hidden: []}); state.armed = null; exNewSet(); toast(L("الاقتراحات رجعت من الأول.", "Recommendations reset.")); render(); },
  "ex-path": el => { state.exPath = el.dataset.p || null; state.exLesson = null; state.exRead = null; if (state.view !== "learn") location.hash = "#learn"; else { render(); window.scrollTo(0, 0); } },
  "ex-lesson": el => { state.exLesson = el.dataset.id; const it = CONTENT.byId[el.dataset.id]; if (it && ["fact", "article"].includes(it.type)) libTouch(it.id, "opened"); render(); const l = document.querySelector(".path-lesson"); if (l && innerWidth < 760) l.scrollIntoView({block: "start"}); },
  "ex-review": () => { const items = dueItems().slice(0, 12); state.exReviewItems = items; state.exReview = items.map(x => x.id); state.exAns = {}; state.exOpen = new Set(); render(); },
  "ex-review-end": () => { state.exReview = null; render(); },
  "ex-hifz": () => { const items = hifzSet(); state.exReviewItems = items; state.exReview = items.map(x => x.id); state.exAns = {}; render(); },
  "lib-tab": el => { state.libTab = el.dataset.k; render(); },
  "ex-tab": el => { state.exTab = el.dataset.k || "for"; state.exQ = ""; state.exMenu = null; state.exWhy = null; state.exBrowse = null; state.exChallenge = null; render(); },
  /* the rest of the corpus: one more batch into the pool, then a fresh set from it */
  "ex-grow": () => { const grew = islGrow(); if (grew){ exNewSet(); toast(L(`فتحنا ${EX_ISL_BATCH} كمان من المصحف والحديث.`, `Opened ${EX_ISL_BATCH} more from the Quran and the hadith.`)); } render(); },
  "ex-browse": el => { state.exBrowse = el.dataset.k === "seen" ? "seen" : "all"; state.exBrowseN = EX_PAGE; render(); window.scrollTo(0, 0); },
  "ex-browse-close": () => { state.exBrowse = null; render(); },
  "ex-browse-more": () => { state.exBrowseN = (state.exBrowseN || EX_PAGE) + EX_PAGE; render(); },
  "ex-corpus-page": el => { const d = +el.dataset.d || 0; state.exCorpusOff = Math.max(0, (state.exCorpusOff || 0) + d * EX_PAGE); state.exCorpusN = EX_PAGE; render(); window.scrollTo(0, 0); },
  "ex-challenge": el => { state.exChallenge = {k: el.dataset.k, ids: challengeIds(el.dataset.k, el.dataset.k === "logic" ? 5 : 10)}; state.exAns = {}; state.exOpen = new Set(); state.exOpts = new Set(); state.exMiss = new Set(); state.exTyped = new Set(); render(); window.scrollTo(0, 0); },
  "ex-challenge-end": () => { state.exChallenge = null; render(); },
  "ex-tab-for": () => { state.exChallenge = null; state.exTab = "for"; render(); window.scrollTo(0, 0); },
  "ex-go-videos": () => { state.exTab = "videos"; state.exQ = ""; state.exBrowse = null; state.exChallenge = null; location.hash = "#explore"; },
  "clip-len": el => { state.clipAllLengths = el.dataset.k === "all"; state.exVidN = EX_PAGE; state.watch = null; render(); },
  "ex-vid-topic": el => { state.exVidTopic = el.dataset.k || ""; state.exVidN = EX_PAGE; state.watch = null; render(); },
  /* picking a speaker keeps the topic in force: the two filters narrow the same grid, and a chip whose number was counted
     inside the topic must show that many clips when it is tapped, not more */
  "ex-vid-spk": el => { state.exVidSpk = el.dataset.k || ""; state.exVidN = EX_PAGE; state.watch = null; render(); },
  "ex-vid-more": () => { state.exVidN = (state.exVidN || EX_PAGE) + EX_PAGE; render(); },
  "ex-retry": () => { contentRetry(); render(); },
  /* #91: one share mechanism, the same helper the pause cards use, so the fallback chain (Web Share, clipboard, wa.me) is
     not written twice. The ayah is the point of the share: its text travels with the link, so the receiver can read it
     without opening anything. The link is the #mushaf/<surah>/<ayah> form from #92. */
  "ex-share": el => { const it = exGet(el.dataset.id); if (!it) return; const t = exShareText(it); if (t) shareText(t); },
  "ex-link": el => { const u = exLink(el.dataset.id); state.exMenu = null;
    const done = () => toast(L("الرابط اتنسخ.", "Link copied."));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, () => toast(u)); else toast(u); render(); },
  /* a report stays on the device: the item leaves every set and shows under Library › Reported, with an optional
     link to open a GitHub issue that carries the item id and content version only */
  "ex-report": el => { const id = el.dataset.id; libSet(id, {x: 1, st: (libOf(id) || {}).st || "seen", v: (libOf(id) || {}).v || 0}); const no = exPrefs().no || [];
    saveExPrefs({no: no.includes(id) ? no : no.concat([id]).slice(-500)}); state.exMenu = null; if (state.exSet) state.exSet.ids = state.exSet.ids.filter(x => x !== id);
    toast(L("اتسجّل عندك وهيختفي من الاقتراحات. تلاقيه في المكتبة › بلّغت عنه.", "Noted on this device and removed from suggestions. Find it under Library › Reported.")); render(); },
  /* the tapped clip opens first and the queue goes on after it (ranked and varied by channel as before), so a tap on the
     first tile never opens on "62 of 64" with two clips left ahead */
  "watch-open": el => { const id = el.dataset.id, it = exGet(id), rest = watchIds().filter(x => x !== id).map(x => exGet(x)).filter(x => x && x.video);
    const ids = it && it.video ? vidDiverse([it].concat(rest)).map(x => x.id) : [id].concat(rest.map(x => x.id)); state.watch = {ids, i: 0, sig: reelQueueSig()}; state.exPlay = null; reelRelease(); location.hash = "#watch"; },
  /* Reels (3.3): every control acts on the one live player. None of them re-renders the view, so the clip keeps playing. */
  "reel-toggle": () => reelToggle(),
  "reel-mute": () => reelMute(),
  "reel-prev": () => reelGo(-1),
  "reel-next": () => reelGo(1),
  "reel-tap": () => { if (!REEL.iframe) return; REEL.ready = false; REEL.err = null; reelTap(false); REEL.iframe.src = watchSrc(REEL.v, false);
    REEL.playing = true; reelMark(true); clearTimeout(REEL.watchdog); REEL.watchdog = setTimeout(() => { if (REEL.iframe && !REEL.ready) reelTap(true); }, 2600); },
  "reel-share": el => { const it = exGet(el.dataset.id); if (it) reelShare(it); },
  "reel-less": el => { const id = el.dataset.id; ACT["ex-fb"]({dataset: {id, k: "less"}}); if (state.watch) state.watch.ids = state.watch.ids.filter(x => x !== id);
    REEL.keep = false; reelRelease(); toast(L("أقل من النوع ده. مش هيتكرر عليك لوحده.", "Less like this. It won't come back by itself.")); render(); },
  "watch-broken": el => { const id = el.dataset.id; libSet(id, {x: 1, st: (libOf(id) || {}).st || "seen", v: (libOf(id) || {}).v || 0}); const no = exPrefs().no || [];
    saveExPrefs({no: no.includes(id) ? no : no.concat([id]).slice(-500)}); if (state.watch){ state.watch.ids = state.watch.ids.filter(x => x !== id); state.watch.i = Math.min(state.watch.i, Math.max(0, state.watch.ids.length - 1)); }
    REEL.keep = false; reelRelease(); toast(L("اتخطّيناه ومش هيظهر تاني.", "Skipped. It won't show again.")); render(); }
});
Object.assign(CHANGE, {
  "ex-note": el => { const v = el.value.slice(0, 2000); libSet(el.dataset.id, {n: v || undefined}); },
  "ex-level": el => { saveExPrefs({level: clamp(+el.value, 1, 3)}); exNewSet(); render(); },
  "ex-limit": el => { saveExPrefs({limit: clamp(+el.value, 0, 240)}); },
  "ex-calm": el => { saveExPrefs({calm: el.checked ? "auto" : "off"}); exNewSet(); render(); },
  "ex-night": el => { saveExPrefs({nightLock: el.checked}); },
  /* the hadith page jumps to the first hadith of a book */
  "ex-corpus-book": el => { const i = (DATA.hadith ? DATA.hadith.h : []).findIndex(x => x[1] === el.value); state.exCorpusOff = Math.max(0, i); state.exCorpusN = EX_PAGE; render(); }
});
Object.assign(FORMS, {
  /* a typed answer that matches is right and skips the options; one that doesn't opens the options instead of counting as wrong */
  "ex-type": (f) => { const id = f.dataset.id, it = exFind(id), v = exNorm(new FormData(f).get("a")); if (!it || !v || state.exAns[id] !== undefined) return;
    const o = it.quiz; if ([o.options[o.answer]].concat(o.accept || []).some(x => exNorm(x) === v)){ state.exAns[id] = o.answer; state.exTyped.add(id); exAnswer(it, true); }
    else { state.exMiss.add(id); state.exOpts.add(id); const live = document.getElementById("live"); if (live) live.textContent = L("إجابتك مش مطابقة. اختار من الاختيارات.", "Your answer didn't match. Pick from the options."); }
    render(); exFocusCard(id); },
  "ex-search": (f) => { state.exQ = String(new FormData(f).get("q") || "").trim().slice(0, 80); render(); }
});
function viewHadith(){ need("hadith"); return `<div class="daybar"><div><h1>${L("الحديث", "Hadith")}</h1></div></div>${deenNav()}` + (DATA.hadith ? exCorpusTab() : DATA.err.hadith ? loadingCard("hadith") : `<div class="card"><div class="empty loading">${L("بنحمّل الأحاديث…", "Loading the hadith…")}</div></div>`); }
Object.assign(VIEWS, {hadith: viewHadith, explore: () => viewExplore(), learn: () => viewLearn(), library: () => viewLibrary(), watch: () => { needContent(); return viewWatch(); }});
