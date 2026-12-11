/* «وقفة النهارده» — «دقيقة مع رأس مالي» (Phase 3A): an optional, short, offline reflection.
   Welcome → how was your day (with a response that acknowledges first, then encourages) → a meaningful moment →
   tomorrow's small step → review and save → done. Every question can be skipped, nothing advances on its own, and nothing
   here creates a task, a goal or a reminder.

   Loaded on demand by record.js (wakfaStart) with js/projections.js; content in reflection.json.
   Storage: the existing day record, days/<k>.reflect, gains optional fields (no migration: old records and backups simply
   have none, and older app versions ignore them):
     feel     one of joy|calm|ordinary|tired|hard|excited   (a feeling chosen by the person, never scored or inferred)
     moments  [option id] or ["none"]                        mq: the moment question that was asked
     next     intention id (or "undecided")                  nq: the intention question that was asked
     note     optional text (600 characters at most)         msg: the response shown for feel; at: saved (ms)
   The old fields (mood 1-5, energy, good, improve, grateful) are kept untouched.
   settings.reflectSeen = {<mood>: {c: cycle, ids: [shown in this cycle], last}}: which responses were already shown.
   settings.wakfaIntro = 1 once the welcome was passed, so returning people start at the first question.
   An unsaved draft stays on this device (localStorage "hayati-wakfa-draft", per day) and is never in a backup. */

/* ---------- 1. the engine: pure and deterministic (no DOM, no storage, no clock) ---------- */
const HayatiReflect = (function(){
  const MOODS = ["joy", "calm", "ordinary", "tired", "hard", "excited"];
  function hash(s){ let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffle(list, seed){ const a = list.slice(); let x = hash(seed) || 1;
    for (let i = a.length - 1; i > 0; i--){ x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a; }
  /* The response for a mood: the first message of this cycle's fixed order that was not shown yet. When every message of
     the mood was shown, a new cycle starts in a different order, never with the message shown last. */
  function pickMessage(messages, mood, hist){
    const pool = (messages || []).filter(m => m && m.mood === mood).map(m => m.id);
    if (!pool.length) return null;
    const h = hist && typeof hist === "object" ? hist : {}, c = Number.isInteger(h.c) && h.c >= 0 ? h.c : 0;
    const used = new Set(Array.isArray(h.ids) ? h.ids : []);
    const id = shuffle(pool, mood + ":" + c).find(x => !used.has(x));
    if (id) return {id, hist: {c, ids: [...used, id].filter(x => pool.includes(x)), last: id}};
    const order = shuffle(pool, mood + ":" + (c + 1)), first = order.find(x => x !== h.last) || order[0];
    return {id: first, hist: {c: c + 1, ids: [first], last: first}};
  }
  /* ---- adaptive questions ----
     A question can name the parts of a day it speaks to (reflection.json):
       cues   it fits these best: worship, learning, work, people, health (a record of that kind that day), did (any record
              that day), moments (moments chosen in this pause)
       needs  it assumes one of these and is never asked without it ("of what you did today…" needs a record that day)
     strong = recorded in the app that day (or chosen in this pause); weak = what the person cares about (roles, interests),
     which never claims anything happened. Score: a strong cue 3 ("did" 2, it is the vaguer one), a weak cue 1, none 0.
     The question is picked among the best-scoring ones for the mood, deterministically by day, never one asked in the last
     two days when another fits, and the question a saved answer was given to is kept when that answer is edited. */
  const FAMILY_ROLES = ["parent", "spouse", "child", "family"];
  const LEARN_CATS = ["science", "tech", "programming", "history", "arabic", "language", "general", "personal", "geography", "career"];
  const CUE_FACTS = {
    worship: f => f.quranPages > 0 || (!!f.prayers && f.prayers.recorded - f.prayers.missed > 0) || f.sunnah > 0 || (Array.isArray(f.adhkar) && f.adhkar.length > 0),
    learning: f => f.lessons > 0 || f.exploreConsumed > 0,
    work: f => f.tasksDone > 0 || f.wins > 0 || f.prioritiesDone > 0,
    people: f => f.checkins > 0 || f.commitments > 0,
    health: f => !!f.workout || f.restDay === true
  };
  const CUE_WEAK = {
    worship: (r, i) => r.has("worshipper") || i.has("islam"),
    learning: (r, i) => r.has("learner") || [...i].some(x => LEARN_CATS.includes(x)),
    work: (r, i, c) => !c.noWork && (r.has("worker") || i.has("career")),
    people: (r, i) => [...r].some(x => FAMILY_ROLES.includes(x) || x === "friend" || x === "community") || i.has("family"),
    health: (r, i) => i.has("health")
  };
  function cuesOf(c){
    const f = c.facts || {}, roles = new Set(c.roles || []), ints = new Set(c.interests || []), strong = new Set(), weak = new Set();
    Object.keys(CUE_FACTS).forEach(k => { if (CUE_FACTS[k](f)) strong.add(k); else if (CUE_WEAK[k](roles, ints, c)) weak.add(k); });
    if (strong.size) strong.add("did");
    if ((c.moments || []).some(m => typeof m === "string" && m !== "none")) strong.add("moments");
    return {strong, weak};
  }
  function cueScore(q, cues){
    const needs = Array.isArray(q.needs) ? q.needs : [], tags = (Array.isArray(q.cues) ? q.cues : []).concat(needs);
    if (needs.length && !needs.some(t => cues.strong.has(t))) return -1;
    return tags.reduce((m, t) => Math.max(m, cues.strong.has(t) ? (t === "did" ? 2 : 3) : cues.weak.has(t) ? 1 : 0), 0);
  }
  function chooseQuestion(list, ctx, salt, cues, recent, keepId){
    if (keepId){ const k = list.find(q => q.id === keepId); if (k) return k; }
    const mood = ctx.feel || "";
    let cand = list.filter(q => (q.moods || []).includes(mood));
    if (!cand.length) cand = list.filter(q => (q.moods || []).includes(""));
    if (!cand.length) cand = list.slice();
    const scored = cand.map(q => ({q, s: cueScore(q, cues)})).filter(x => x.s >= 0);
    let pool = scored.filter(x => !recent.has(x.q.id)); if (!pool.length) pool = scored;
    if (!pool.length) return cand[0];
    const best = Math.max(...pool.map(x => x.s)), top = pool.filter(x => x.s === best);
    return top[hash(`${ctx.date}|${mood}|${salt}`) % top.length].q;
  }
  function rankOptions(opts, score){
    return opts.map((o, i) => ({o, i, s: score(o)})).sort((a, b) => b.s - a.s || a.i - b.i);
  }
  /* a moment chosen today makes the matching step for tomorrow come first */
  const MOMENT_NEXT = {quran: "quran", prayer: "quran", family: "family", friends: "connect", helped: "connect", learned: "learn", health: "health", rest: "rest"};
  /* ctx = {date, feel, facts (HayatiData.dayFacts), roles: [role tags], interests: [explore categories], noWork,
            moments: [moment ids chosen in this pause], keep: {mq, nq} (the questions a saved answer was given to),
            history: [{date, feel, moments, next, mq, nq}] for the days before ctx.date, newest first} */
  function questions(content, ctx){
    const c = ctx || {}, f = c.facts || {}, roles = new Set(c.roles || []), ints = new Set(c.interests || []);
    const hist = (c.history || []).filter(h => h && h.date < c.date).slice(0, 14), since = addDaysK(c.date, -2);
    const recent = k => new Set(hist.filter(h => h.date >= since && typeof h[k] === "string").map(h => h[k]));
    const mood = c.feel || "", cues = cuesOf(c), keep = c.keep || {}, chosen = (c.moments || []).filter(m => typeof m === "string");
    const M = content.moment, N = content.next;
    const mq = chooseQuestion(M.questions, c, "m", cues, recent("mq"), keep.mq);
    const nq = chooseQuestion(N.questions, c, "n", cues, recent("nq"), keep.nq);
    const used = {}; hist.forEach(h => (h.moments || []).forEach(m => { used[m] = (used[m] || 0) + 1; }));
    const core = ["quran", "family", "learned", "work", "rest", "helped"];
    const prayed = f.prayers ? f.prayers.recorded - f.prayers.missed : 0;
    const mScore = o => {
      let s = core.includes(o.id) ? 2 : 0;
      if (o.id === "quran"){ if (f.quranPages > 0) s += 3; if (roles.has("worshipper")) s += .5; }
      if (o.id === "prayer"){ if (prayed >= 3) s += 2.5; if (roles.has("worshipper")) s += 1; }
      if (o.id === "learned"){ if (f.lessons || f.exploreConsumed) s += 3; if (roles.has("learner")) s += 1; if ([...ints].some(x => LEARN_CATS.includes(x))) s += .5; if (mood === "excited") s += .5; }
      if (o.id === "work"){ if (f.tasksDone || f.wins || f.prioritiesDone) s += 3; if (roles.has("worker")) s += 1; if (c.noWork) s -= 2.5; }
      if (o.id === "family"){ if ([...roles].some(r => FAMILY_ROLES.includes(r))) s += 1; if (f.checkins) s += 1; if (ints.has("family")) s += .5; }
      if (o.id === "friends"){ if (roles.has("friend")) s += 2.5; }
      if (o.id === "health"){ if (f.workout || f.restDay) s += 2.5; if (ints.has("health")) s += 1; }
      if (o.id === "rest"){ if (mood === "tired" || mood === "hard") s += 1; if (mood === "calm") s += .5; }
      if (o.id === "helped"){ if (roles.has("community")) s += 1; }
      return s + Math.min(1.2, (used[o.id] || 0) * .4);
    };
    /* the six most relevant moments, plus any moment already chosen: an answer never disappears because the ranking moved */
    const mRank = rankOptions(M.options, mScore).map(x => x.o).filter((o, i) => i < 6 || chosen.includes(o.id));
    const nUsed = {}; hist.slice(0, 3).forEach(h => { if (h.next) nUsed[h.next] = (nUsed[h.next] || 0) + 1; });
    const fromMoments = {}; chosen.forEach(m => { const n = MOMENT_NEXT[m]; if (n) fromMoments[n] = (fromMoments[n] || 0) + 2.5; });
    const nScore = o => {
      let s = fromMoments[o.id] || 0;
      if (o.id === "rest" && (mood === "tired" || mood === "hard")) s += 2;
      if (o.id === "learn"){ if (mood === "excited") s += 1; if (roles.has("learner")) s += 1; }
      if (o.id === "family" && [...roles].some(r => FAMILY_ROLES.includes(r))) s += 1;
      if (o.id === "connect" && (roles.has("friend") || roles.has("community"))) s += 1;
      if (o.id === "quran" && roles.has("worshipper")) s += .5;
      if (o.id === "health" && ints.has("health")) s += .5;
      if ((nUsed[o.id] || 0) >= 2) s += 1;
      return s;
    };
    return {moment: {q: mq, options: mRank.concat([M.other]), none: M.none},
      next: {q: nq, options: rankOptions(N.options, nScore).map(x => x.o).concat([N.undecided])}};
  }
  function addDaysK(k, n){ if (typeof k !== "string") return ""; const [y, m, d] = k.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
  /* factual lines from the day's own records only; nothing is said about what was not recorded */
  function insights(f){
    const out = [];
    if (!f) return out;
    if (f.quranPages > 0) out.push({id: "quran", n: f.quranPages});
    const prayed = f.prayers ? f.prayers.recorded - f.prayers.missed : 0; if (prayed > 0) out.push({id: "prayers", n: prayed});
    if (f.tasksDone > 0) out.push({id: "tasks", n: f.tasksDone});
    if (f.workout) out.push({id: "workout", n: f.workout.minutes || 0});
    if (f.lessons > 0) out.push({id: "lessons", n: f.lessons});
    if (f.exploreConsumed > 0) out.push({id: "explore", n: f.exploreConsumed});
    if (f.checkins > 0) out.push({id: "checkins", n: f.checkins});
    return out.slice(0, 2);
  }
  /* a stored record read back safely: unknown values are dropped, never shown */
  function clean(r, content){
    const o = r && typeof r === "object" ? r : {}, out = {};
    const mIds = content ? new Set(content.moment.options.map(x => x.id).concat(["other", "none"])) : null;
    const nIds = content ? new Set(content.next.options.map(x => x.id).concat(["undecided"])) : null;
    if (MOODS.includes(o.feel)) out.feel = o.feel;
    if (Array.isArray(o.moments)){ const m = [...new Set(o.moments.filter(x => typeof x === "string" && (!mIds || mIds.has(x))))].slice(0, 10); if (m.length) out.moments = m.includes("none") ? ["none"] : m; }
    if (typeof o.next === "string" && (!nIds || nIds.has(o.next))) out.next = o.next;
    if (typeof o.note === "string" && o.note.trim()) out.note = o.note.trim().slice(0, 600);
    ["mq", "nq", "msg"].forEach(k => { if (typeof o[k] === "string" && /^[\w-]{1,40}$/.test(o[k])) out[k] = o[k]; });
    return out;
  }
  const answered = a => !!(a && (a.feel || (a.moments && a.moments.length) || a.next || (a.note && a.note.trim())));
  return {MOODS, hash, shuffle, pickMessage, questions, insights, clean, answered};
})();
window.HayatiReflect = HayatiReflect;

/* ---------- 2. state, content and drafts ---------- */
const WF = {open: false, step: "mood", k: null, a: {}, msgs: {}, edit: false, sawWelcome: false, saving: false, err: "", noteOpen: false, dir: 1};
const WF_DRAFT = "hayati-wakfa-draft", WF_STEPS = ["mood", "moment", "next"];
let WF_LOAD = null;
function wfData(){
  if (DATA.reflection) return Promise.resolve(DATA.reflection);
  if (!WF_LOAD) WF_LOAD = fetch("reflection.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { if (!j || !Array.isArray(j.messages)) throw new Error("bad"); DATA.reflection = j; return j; })
    .catch(e => { WF_LOAD = null; throw e; });
  return WF_LOAD;
}
function wfDrafts(){ try { const o = JSON.parse(localStorage.getItem(WF_DRAFT) || "null"); return o && typeof o === "object" && o.d && typeof o.d === "object" ? o.d : {}; } catch (e){ return {}; } }
function wfDraftOf(k){ const d = wfDrafts()[k]; return d && typeof d === "object" ? d : null; }
function wfSaveDraft(){
  if (!WF.k || WF.step === "done") return;
  const all = wfDrafts();
  if (HayatiReflect.answered(WF.a) || Object.keys(WF.msgs).length) all[WF.k] = {a: WF.a, msgs: WF.msgs, step: WF.step, edit: WF.edit, at: Date.now()};
  else delete all[WF.k];
  const keep = Object.keys(all).sort().slice(-5), out = {}; keep.forEach(k => { out[k] = all[k]; });
  try { if (keep.length) localStorage.setItem(WF_DRAFT, JSON.stringify({v: 1, d: out})); else localStorage.removeItem(WF_DRAFT); } catch (e){}
}
function wfDropDraft(k){ const all = wfDrafts(); delete all[k]; try { if (Object.keys(all).length) localStorage.setItem(WF_DRAFT, JSON.stringify({v: 1, d: all})); else localStorage.removeItem(WF_DRAFT); } catch (e){} }
const wfSaved = k => HayatiReflect.clean(((state.days[k] || {}).reflect) || {}, DATA.reflection);
const wfReturning = () => !!S().wakfaIntro || Object.values(state.days || {}).some(d => d && d.reflect && (d.reflect.feel || d.reflect.moments || d.reflect.next));
function wfSnapshot(){ return {days: state.days, tasks: state.tasks, wins: state.wins, goals: state.goals, money: state.money, courses: state.courses, library: state.library, roles: state.roles, reviews: state.reviews, ygoals: state.ygoals, settings: S()}; }
/* Explore items as Explore itself finds them, so the day's facts read each library record with its item (js/explore.js) */
const wfItems = () => (typeof exLookup === "function" ? exLookup : null);
function wfCtx(){
  const k = WF.k, facts = typeof HayatiData !== "undefined" ? HayatiData.dayFacts(wfSnapshot(), k, {items: wfItems()}) : null;
  const roles = []; Object.values(state.roles || {}).forEach(r => { if (!r || typeof r !== "object" || r.status === "archived" || r.status === "paused") return;
    const t = typeof roleTagsFor === "function" ? roleTagsFor(r) : [r.tag]; (t || []).forEach(x => { if (typeof x === "string") roles.push(x); }); });
  const ex = (S().explore || {}), interests = Array.isArray(ex.interests) ? ex.interests : [];
  const history = Object.keys(state.days || {}).filter(d => d < k).sort().reverse().slice(0, 14).map(d => Object.assign({date: d}, HayatiReflect.clean((state.days[d] || {}).reflect, DATA.reflection)));
  /* editing a saved pause: its answers stay under the questions they were given to */
  const keep = WF.edit && WF.saved ? {mq: WF.saved.mq, nq: WF.saved.nq} : null;
  return {date: k, feel: WF.a.feel || "", facts, roles, interests, noWork: S().workHours === false, history, moments: WF.a.moments || [], keep};
}

/* ---------- 3. small helpers ---------- */
const wfN = v => (window.HUI ? HUI.num(v) : String(v));
function wfCount(n, ar, en){ /* ar = [one, two, few (3-10), many (11+)] */
  if (LANG === "en") return `${n} ${n === 1 ? en[0] : en[1]}`;
  if (n === 1) return `${ar[0]} واحدة`.replace(/(درس|تمرين|هدف) واحدة/, "$1 واحد");
  if (n === 2) return ar[1];
  const r = n % 100; return `${wfN(n)} ${r >= 3 && r <= 10 ? ar[2] : ar[3]}`;
}
const wfMood = id => (DATA.reflection.moods || []).find(m => m.id === id);
const wfLbl = o => o ? L(o.ar, o.en) : "";
const wfToday = () => WF.k === todayKey();
function wfInsightText(x){
  const day = wfToday() ? L("النهارده", "today") : L("في اليوم ده", "that day");
  if (x.id === "quran") return L(`سجلت قراءة ${wfCount(x.n, ["صفحة", "صفحتين", "صفحات", "صفحة"], ["page", "pages"])} من القرآن ${day}`, `You recorded ${wfCount(x.n, [], ["page", "pages"])} of Quran ${day}`);
  if (x.id === "prayers") return L(`سجلت ${wfCount(x.n, ["صلاة", "صلاتين", "صلوات", "صلاة"], ["prayer", "prayers"])} ${day}`, `You recorded ${wfCount(x.n, [], ["prayer", "prayers"])} ${day}`);
  if (x.id === "tasks") return L(`خلّصت ${wfCount(x.n, ["مهمة", "مهمتين", "مهام", "مهمة"], ["task", "tasks"])} ${day}`, `You finished ${wfCount(x.n, [], ["task", "tasks"])} ${day}`);
  if (x.id === "workout") return x.n ? L(`سجلت تمرين ${wfCount(x.n, ["دقيقة", "دقيقتين", "دقائق", "دقيقة"], ["minute", "minutes"])} ${day}`, `You logged a ${x.n}-minute workout ${day}`) : L(`سجلت تمرين ${day}`, `You logged a workout ${day}`);
  if (x.id === "lessons") return L(`سمعت ${wfCount(x.n, ["درس", "درسين", "دروس", "درس"], ["lesson", "lessons"])} من دوراتك ${day}`, `You listened to ${wfCount(x.n, [], ["lesson", "lessons"])} from your courses ${day}`);
  if (x.id === "explore") return L(`خلّصت ${wfCount(x.n, ["حاجة", "حاجتين", "حاجات", "حاجة"], ["item", "items"])} في استكشف ${day}`, `You finished ${wfCount(x.n, [], ["item", "items"])} in Explore ${day}`);
  if (x.id === "checkins") return L(`سجلت ${wfCount(x.n, ["هدف", "هدفين", "أهداف", "هدف"], ["goal", "goals"])} مع الأهل والأصدقاء ${day}`, `You checked off ${wfCount(x.n, [], ["goal", "goals"])} with family and friends ${day}`);
  return "";
}
/* the reference text always comes from the bundled datasets, never from reflection.json */
function wfRef(ref){
  if (!ref) return "";
  if (ref.t === "quran"){
    if (!DATA.quran){ need("quran"); return ""; }
    const s = DATA.quran.s[ref.s - 1]; if (!s) return "";
    const a = []; for (let i = ref.a[0]; i <= ref.a[1]; i++){ if (s.a[i - 1]) a.push(s.a[i - 1]); }
    if (!a.length) return "";
    const range = ref.a[0] === ref.a[1] ? wfN(ref.a[0]) : `${wfN(ref.a[0])}–${wfN(ref.a[1])}`;
    return `<figure class="wf-ref"><blockquote class="wf-q" lang="ar" dir="rtl">﴿${esc(a.join(" ۝ "))}﴾</blockquote><figcaption>${L(`سورة ${SURAH_AR[ref.s - 1]} · ${range}`, `Quran, ${SURAH_TR[ref.s - 1]} ${ref.s}:${ref.a[0] === ref.a[1] ? ref.a[0] : ref.a[0] + "–" + ref.a[1]}`)}</figcaption></figure>`;
  }
  if (ref.t === "hadith"){
    if (!DATA.hadith){ need("hadith"); return ""; }
    const h = DATA.hadith.h.find(x => +x[0] === +ref.n); if (!h) return "";
    return `<figure class="wf-ref"><blockquote class="wf-h" lang="ar" dir="rtl">${esc(h[2])}</blockquote><figcaption>${L(`رياض الصالحين (${wfN(h[0])}) · ${esc(h[3])}`, `Riyad as-Salihin ${h[0]} · ${esc(h[3])}`)}</figcaption></figure>`;
  }
  return "";
}

/* ---------- 4. illustrations (local SVG; colours from tokens in css/reflect.css, so both themes work) ----------
   Response scenes: 120 x 100, a soft disc in the mood's colour behind one quiet picture, with small sparkles. */
const WF_ART = {
  sun: `<g class="g2s" stroke-width="3.5" stroke-linecap="round"><path d="M60 18v8M60 78v8M26 52h8M86 52h8M36 28l6 6M78 70l6 6M36 76l6-6M78 34l6-6"/></g><circle class="g1" cx="60" cy="52" r="17"/><path class="pf" d="M29 87c-6 0-10-4-10-9s4-9 9-9c2-6 7-9 13-9 7 0 12 5 13 11 4 0 8 3 8 8s-4 8-8 8z"/><path class="sp" d="M101 17v10M96 22h10M107 36.5v7.0M103.5 40h7.0"/>`,
  blossom: `<path class="l2s" fill="none" stroke-width="3" stroke-linecap="round" d="M60 58v28"/><path class="l1" d="M60 80c8-1 14-7 15-16-8 0-14 7-15 16z"/><path class="l3" d="M60 84c-7-1-12-6-13-14 7 0 12 6 13 14z"/><g class="g3"><ellipse cx="60" cy="31" rx="8.5" ry="13" transform="rotate(0 60 45)"/><ellipse cx="60" cy="31" rx="8.5" ry="13" transform="rotate(72 60 45)"/><ellipse cx="60" cy="31" rx="8.5" ry="13" transform="rotate(144 60 45)"/><ellipse cx="60" cy="31" rx="8.5" ry="13" transform="rotate(216 60 45)"/><ellipse cx="60" cy="31" rx="8.5" ry="13" transform="rotate(288 60 45)"/></g><circle class="g1" cx="60" cy="45" r="8"/><path class="sp" d="M99 19v10M94 24h10M24 26.5v7.0M20.5 30h7.0"/>`,
  leaves: `<path class="l1" d="M38 86C36 60 50 38 84 31c2 31-15 51-46 55z"/><path class="l2s" fill="none" stroke-width="2.6" stroke-linecap="round" d="M40 84C52 68 65 53 80 37"/><path class="l3" d="M28 60c0-13 8-22 20-23 1 13-7 22-20 23z"/><path class="sp" d="M99 59.5v9.0M94.5 64h9.0M28 20.5v7.0M24.5 24h7.0"/>`,
  water: `<path class="w1" d="M60 16c12 16 19 26 19 36a19 19 0 0 1-38 0c0-10 7-20 19-36z"/><path class="wh" fill="none" stroke-width="3" stroke-linecap="round" d="M50 54a10 10 0 0 0 7 9"/><g class="w2s" fill="none" stroke-width="3" stroke-linecap="round"><path d="M26 84c6-4 10-4 16 0s10 4 16 0 10-4 16 0 10 4 16 0 6-2 8-2"/></g><path class="sp" d="M96 21v10M91 26h10M26 30.5v7.0M22.5 34h7.0"/>`,
  path: `<path class="p1s" fill="none" stroke-width="7" stroke-linecap="round" d="M32 87c12-12 34-8 34-22S42 49 48 35s20-10 30-12"/><path class="wh" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="4 6" d="M32 87c12-12 34-8 34-22S42 49 48 35s20-10 30-12"/><circle class="p2" cx="32" cy="87" r="5"/><path class="l2s" fill="none" stroke-width="2.4" stroke-linecap="round" d="M80 23v-9"/><path class="l1" d="M80 16c6-1 9-5 9-11-6 1-9 5-9 11z"/><path class="l3" d="M80 18c-5 0-8-3-9-9 5 0 8 3 9 9z"/><path class="sp" d="M100 35.5v9.0M95.5 40h9.0M24 36.5v7.0M20.5 40h7.0"/>`,
  cup: `<ellipse class="c3" cx="58" cy="83" rx="29" ry="5"/><path class="c1" d="M35 48h46v14a23 23 0 0 1-46 0z"/><path class="c2s" fill="none" stroke-width="4" d="M81 52h5a8 8 0 0 1 0 16h-7"/><ellipse class="te" cx="58" cy="49" rx="21" ry="3.5"/><path class="l1" d="M58 74c-6-2-8-8-5-13 5 2 7 8 5 13z"/><g class="c2s" fill="none" stroke-width="3" stroke-linecap="round"><path d="M50 39c-4-5 4-8 0-14M66 39c-4-5 4-8 0-14"/></g><path class="sp" d="M99 23.5v9.0M94.5 28h9.0M24 30.5v7.0M20.5 34h7.0"/>`,
  moon: `<path class="mg" d="M64 20a30 30 0 1 0 22 50A25 25 0 0 1 64 20z"/><path class="pf" d="M31 85c-7 0-12-5-12-11s5-11 11-11c2-7 8-11 15-11 8 0 14 6 15 13 5 0 9 4 9 9s-4 11-9 11z"/><path class="sp" d="M97 25v10M92 30h10M103 48.5v7.0M99.5 52h7.0"/>`,
  clouds: `<path class="m1" d="M74 17a19 19 0 1 0 15 31A15 15 0 0 1 74 17z"/><path class="k1" d="M31 78c-7 0-12-5-12-11s5-11 12-11c2-9 10-15 19-15 10 0 18 7 20 16 6 0 11 5 11 11s-5 10-11 10z"/><path class="pf" d="M60 89c-5 0-8-3-8-7s3-7 7-7c2-5 6-8 11-8 6 0 10 4 11 9 4 0 7 3 7 7s-3 6-7 6z"/><path class="sp" d="M101 58v8M97 62h8M24 26.5v7.0M20.5 30h7.0"/>`,
  shelter: `<g class="r1s" stroke-width="3" stroke-linecap="round"><path d="M32 20l-3 8M46 14l-3 8M78 14l-3 8M92 22l-3 8M26 42l-3 8M98 44l-3 8"/></g><circle class="h4" cx="60" cy="70" r="20"/><path class="h1" d="M36 58L60 38l24 20v29H36z"/><path class="h2s" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M31 60L60 34l29 26"/><rect class="h2" x="53" y="66" width="14" height="21" rx="3"/><circle class="h3" cx="60" cy="53" r="4.5"/>`,
  lamp: `<g class="r1s" stroke-width="3" stroke-linecap="round"><path d="M28 24l-3 8M92 20l-3 8M26 54l-3 8M98 56l-3 8"/></g><circle class="h4" cx="60" cy="56" r="27"/><path class="h2s" fill="none" stroke-width="3" stroke-linecap="round" d="M60 14v11"/><path class="h1" d="M50 25h20l5 10v27a5 5 0 0 1-5 5H50a5 5 0 0 1-5-5V35z"/><path class="h2" d="M52 38h16v19a3 3 0 0 1-3 3H55a3 3 0 0 1-3-3z"/><path class="g1" d="M60 41c4 4 5.5 7 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2.5 1.5-5.5 5.5-9.5z"/><rect class="h1" x="47" y="69" width="26" height="5" rx="2.5"/>`,
  sunrise: `<g class="g2s" stroke-width="3.5" stroke-linecap="round"><path d="M60 22v9M33 33l6 6M87 33l-6 6M23 56h9M97 56h-9"/></g><path class="g1" d="M36 64a24 24 0 0 1 48 0z"/><path class="l3" d="M23 66C37 58 49 59 60 64s24 6 37-1A40 40 0 0 1 23 66z"/><path class="l1" d="M30 78c10-6 20-6 30-2s21 4 31-2A40 40 0 0 1 30 78z"/><path class="sp" d="M103 26v8M99 30h8M17 33v6M14 36h6"/>`,
  spark: `<path class="g1" d="M56 16l6 21 21 6-21 6-6 21-6-21-21-6 21-6z"/><path class="g3" d="M85 58l3.5 11 11 3.5-11 3.5-3.5 11-3.5-11-11-3.5 11-3.5z"/><circle class="g2" cx="33" cy="75" r="4"/><circle class="g2" cx="90" cy="27" r="3"/><path class="sp" d="M28 26.5v7.0M24.5 30h7.0"/>`
};
const wfArt = id => `<svg class="wf-art" viewBox="0 0 120 100" aria-hidden="true" focusable="false"><circle class="bd" cx="60" cy="52" r="40"/>${WF_ART[id] || WF_ART.path}</svg>`;
const WF_WELCOME_ART = `<svg class="wf-hero" viewBox="0 0 260 150" aria-hidden="true" focusable="false">
  <circle class="gl" cx="214" cy="34" r="26"/><ellipse class="bk" cx="130" cy="96" rx="122" ry="50"/>
  <g class="pl"><rect class="pt" x="200" y="92" width="34" height="30" rx="5"/><path class="l1" d="M217 92c-14-6-18-22-12-34 12 6 16 20 12 34z"/><path class="l3" d="M218 92c4-16 16-24 28-22-2 14-14 22-28 22z"/><path class="l1" d="M216 90c-2-16 4-30 14-36 4 14-2 28-14 36z"/></g>
  <g><rect class="b1" x="28" y="104" width="96" height="18" rx="4"/><rect class="b2" x="36" y="88" width="84" height="16" rx="4"/><path class="pg" d="M40 92h72M40 98h72" stroke-width="1.5"/><path class="pg" d="M32 110h86M32 116h86" stroke-width="1.5"/></g>
  <g><ellipse class="sc" cx="160" cy="122" rx="38" ry="6"/><path class="cu" d="M132 74h56v22a28 28 0 0 1-56 0z"/><path class="hd" fill="none" stroke-width="5" d="M188 80h6a10 10 0 0 1 0 20h-7"/><ellipse class="te" cx="160" cy="75" rx="27" ry="4.5"/><path class="l1" d="M160 108c-7-3-9-11-5-17 6 3 8 10 5 17z"/></g>
  <g class="st" fill="none" stroke-width="3" stroke-linecap="round"><path d="M150 64c-6-8 6-12 0-20"/><path d="M168 62c-6-8 6-12 0-20"/></g></svg>`;
const WF_REVIEW_ART = `<div class="wf-rv-band"><svg class="wf-hero wf-hero-rv" viewBox="0 0 320 110" aria-hidden="true" focusable="false">
  <rect class="sk" x="0" y="0" width="320" height="110"/><circle class="sn" cx="226" cy="74" r="24"/>
  <path class="hl" d="M0 92c40-14 80-14 120-4s80 10 120-2 60-8 80-4v28H0z"/>
  <g class="si"><path d="M118 92V70a26 26 0 0 1 52 0v22z"/><path d="M144 38c-2 4-6 6-6 10h12c0-4-4-6-6-10z"/><rect x="141" y="44" width="6" height="6"/><rect x="186" y="40" width="9" height="52"/><path d="M186 40l4.5-12 4.5 12z"/><rect x="96" y="72" width="22" height="20"/><rect x="170" y="72" width="16" height="20"/></g>
  <g class="pm"><path d="M44 92c2-14 2-26 0-38" fill="none" stroke-width="3"/><path d="M44 54c-8-6-18-6-24 0 8-1 16 1 24 4zM44 54c8-6 18-6 24 0-8-1-16 1-24 4zM44 54c-4-8-12-12-20-10 8 2 14 6 20 12zM44 54c4-8 12-12 20-10-8 2-14 6-20 12z"/><path d="M282 92c-1-12-1-22 1-32" fill="none" stroke-width="3"/><path d="M283 60c-7-5-15-5-20 0 7-1 13 1 20 3zM283 60c7-5 15-5 20 0-7-1-13 1-20 3zM283 60c-3-7-10-10-17-8 7 2 12 5 17 10z"/></g></svg></div>`;
const WF_ICON = {
  bars: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20v-6M12 20V8M19 20V4" stroke-width="3" stroke-linecap="round"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  target: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-width="2.2" fill="none"/><circle cx="12" cy="12" r="3.5" stroke-width="2.2" fill="none"/></svg>`,
  back: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,
  fwd: `<svg viewBox="0 0 24 24" aria-hidden="true" class="wf-fwd"><path d="M19 12H5M11 6l-6 6 6 6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,
  pen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" stroke-width="2" stroke-linejoin="round" fill="none"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-width="2" fill="none"/><path d="M12 11v6M12 7.5v.5" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke-width="2.2" stroke-linecap="round"/></svg>`
};

/* ---------- 5. the screens ---------- */
function wfQs(){ return HayatiReflect.questions(DATA.reflection, wfCtx()); }
function wfMsgFor(mood){
  if (!mood) return null;
  let id = WF.msgs[mood];
  if (!id && WF.edit && WF.saved && WF.saved.feel === mood && WF.saved.msg) id = WF.saved.msg;
  if (!id){
    const seen = Object.assign({}, S().reflectSeen || {}), r = HayatiReflect.pickMessage(DATA.reflection.messages, mood, seen[mood]);
    if (!r) return null;
    id = r.id; seen[mood] = r.hist;
    saveSettings({reflectSeen: seen}); /* shown on screen = seen, whether or not the reflection is saved later */
  }
  WF.msgs[mood] = id;
  return DATA.reflection.messages.find(m => m.id === id) || null;
}
function wfRespHtml(){
  const mood = WF.a.feel;
  if (!mood) return `<div class="wf-info">${WF_ICON.info}<span>${L("كل المشاعر ليها مكان هنا، ومفيش إجابة غلط.", "Every feeling has a place here, and there's no wrong answer.")}</span></div>`;
  const m = wfMsgFor(mood); if (!m) return "";
  /* picture, title, words; then the verified reference when the response has one, otherwise the short line of its theme */
  const tag = !m.ref && DATA.reflection.taglines ? DATA.reflection.taglines[m.theme] : null;
  return `<div class="wf-resp v-${esc(m.mood)}" data-msg="${esc(m.id)}">${wfArt(m.illus)}<h3>${esc(L(m.title.ar, m.title.en))}</h3><p class="wf-rb">${esc(L(m.body.ar, m.body.en))}</p>${m.ref ? wfRef(m.ref) : tag ? `<p class="wf-tag">${esc(L(tag.ar, tag.en))}</p>` : ""}</div>`;
}
function wfProgress(){
  const i = WF_STEPS.indexOf(WF.step); if (i < 0) return "";
  return `<div class="wf-prog"><div class="wf-dots" role="progressbar" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${i + 1}" aria-label="${L(`السؤال ${wfN(i + 1)} من ${wfN(3)}`, `Question ${i + 1} of 3`)}"><b class="wf-fill" style="--wf-p:${i / 2}"></b>${WF_STEPS.map((s, j) => `<i class="${j < i ? "done" : j === i ? "cur" : ""}"></i>`).join("")}</div><span class="wf-count" aria-hidden="true">${L(`${wfN(i + 1)} من ${wfN(3)}`, `${i + 1} of 3`)}</span></div>`;
}
const wfOptBtn = (act, o, on, extra) => `<button type="button" class="wf-opt${extra ? " " + extra : ""}" data-act="${act}" data-v="${esc(o.id)}" aria-pressed="${on}">${o.emoji ? `<span class="wf-emo" aria-hidden="true">${o.emoji}</span>` : ""}<span class="wf-ol">${esc(wfLbl(o))}</span><span class="wf-tick" aria-hidden="true">${WF_ICON.check}</span></button>`;
function wfStepHtml(){
  const s = WF.step, a = WF.a, dayNote = wfToday() ? "" : `<p class="wf-day">${L(`الوقفة دي ليوم ${esc(fmtDay(WF.k, {weekday: "long", day: "numeric", month: "long"}))}`, `This pause is for ${esc(fmtDay(WF.k, {weekday: "long", day: "numeric", month: "long"}))}`)}</p>`;
  if (s === "welcome") return {body: `<div class="wf-band">${WF_WELCOME_ART}</div><h2 id="wf-h" tabindex="-1">${L("وقفة النهارده", "Today's pause")}</h2>
      <p class="wf-lead">${L("خُد دقيقة بسيطة لنفسك، تراجع فيها يومك، وتفتكر لحظاته، وتختار خطوة بسيطة لبكرة.", "Take a simple minute for yourself to look back on your day, remember its moments and choose a small step for tomorrow.")}</p>
      <p class="wf-dur">${L("حوالي دقيقة · كل سؤال تقدر تتخطاه", "About a minute · you can skip any question")}</p>
      <ul class="wf-bens"><li>${WF_ICON.bars}<span>${L("تفهم يومك بشكل أفضل", "Understand your day better")}</span></li><li>${WF_ICON.heart}<span>${L("تقدّر اللحظات الجميلة", "Appreciate the good moments")}</span></li><li>${WF_ICON.target}<span>${L("تختار خطوة بسيطة لبكرة", "Choose a small step for tomorrow")}</span></li></ul>${dayNote}`,
    foot: `<button type="button" class="wf-btn primary" data-act="wf-start">${L("ابدأ الوقفة", "Start")} ${WF_ICON.fwd}</button><button type="button" class="wf-btn" data-act="wf-later">${L("لاحقًا", "Later")}</button>`};
  if (s === "mood") return {body: `${dayNote}<h2 id="wf-h" tabindex="-1">${L("كان يومك عامل إزاي؟", "How was your day?")}</h2><p class="wf-sub">${L("اختار الإحساس الأقرب ليك دلوقتي.", "Choose the feeling closest to you right now.")}</p>
      <div class="wf-moods" role="group" aria-labelledby="wf-h">${DATA.reflection.moods.map(m => `<button type="button" class="wf-mood" data-act="wf-mood" data-v="${m.id}" aria-pressed="${a.feel === m.id}"><span class="wf-memo" aria-hidden="true">${m.emoji}</span><span class="wf-ml">${esc(L(m.ar, m.en))}</span><span class="wf-badge" aria-hidden="true">${WF_ICON.check}</span></button>`).join("")}</div>
      <div class="wf-slot" id="wf-slot">${wfRespHtml()}</div>`,
    foot: wfNavFoot()};
  if (s === "moment"){
    const q = wfQs().moment, ins = HayatiReflect.insights(wfCtx().facts), sel = new Set(a.moments || []);
    return {body: `<h2 id="wf-h" tabindex="-1">${esc(wfLbl(q.q))}</h2><p class="wf-sub">${L("اختار اللي ينطبق، وتقدر تختار أكتر من حاجة.", "Pick what fits. You can choose more than one.")}</p>
      ${ins.length ? `<div class="wf-facts"><span class="wf-facts-l">${wfToday() ? L("من تسجيلاتك النهارده", "From what you recorded today") : L("من تسجيلاتك في اليوم ده", "From what you recorded that day")}</span>${ins.map(x => `<span class="wf-fact">${WF_ICON.check}${esc(wfInsightText(x))}</span>`).join("")}</div>` : ""}
      <div class="wf-list" role="group" aria-labelledby="wf-h">${q.options.map(o => wfOptBtn("wf-moment", o, sel.has(o.id))).join("")}${wfOptBtn("wf-moment", q.none, sel.has("none"), "wf-none")}</div>
      <details class="wf-note" id="wf-note-box" ${WF.noteOpen || a.note ? "open" : ""}><summary>${WF_ICON.pen}<span>${L("أضف ملاحظة (اختياري)", "Add a note (optional)")}</span></summary>
        <label class="sr" for="wf-note">${L("ملاحظتك", "Your note")}</label><textarea id="wf-note" maxlength="600" rows="3" placeholder="${L("سطر قصير عن لحظة النهارده…", "A short line about today's moment…")}">${esc(a.note || "")}</textarea></details>`,
      foot: wfNavFoot()};
  }
  if (s === "next"){
    const q = wfQs().next;
    return {body: `<h2 id="wf-h" tabindex="-1">${esc(wfLbl(q.q))}</h2><p class="wf-sub">${L("اختار حاجة واحدة، ولو لسه مش متأكد مفيش مشكلة. مش هتتحول لمهمة ولا تذكير.", "Pick one. If you're not sure yet, that's fine. It won't become a task or a reminder.")}</p>
      <div class="wf-list" role="group" aria-labelledby="wf-h">${q.options.map(o => wfOptBtn("wf-next", o, a.next === o.id, o.id === "undecided" ? "wf-und" : "")).join("")}</div>`,
      foot: wfNavFoot(L("مراجعة الإجابات", "Review answers"), true)};
  }
  if (s === "review"){
    const rows = wfReviewRows();
    if (!rows.length) return {body: `${WF_REVIEW_ART}<div class="wf-rv"><h2 id="wf-h" tabindex="-1">${L("مراجعة وقفتك", "Review your pause")}</h2><p class="wf-sub">${L("مختارتش أي إجابة، وده تمام خالص. مفيش حاجة هتتحفظ.", "You didn't choose any answers, and that's completely fine. Nothing will be saved.")}</p></div>`,
      foot: `<button type="button" class="wf-btn primary" data-act="wf-goto" data-s="mood">${L("ارجع للأسئلة", "Back to the questions")}</button><button type="button" class="wf-btn" data-act="wf-home">${L("ارجع لليوم", "Back to today")}</button>`};
    return {body: `${WF_REVIEW_ART}<div class="wf-rv"><h2 id="wf-h" tabindex="-1">${WF_ICON.check}<span>${L("مراجعة وقفتك", "Review your pause")}</span></h2><p class="wf-sub">${WF.edit ? L("دي وقفتك المحفوظة. تقدر تعدّل أي إجابة.", "This is your saved pause. You can change any answer.") : L("دي خلاصة سريعة لوقفتك.", "A quick summary of your pause.")}</p>${dayNote}
      <div class="wf-sum">${rows.join("")}</div><p class="wf-err" id="wf-err" role="alert" ${WF.err ? "" : "hidden"}>${esc(WF.err)}</p></div>`,
      foot: `<button type="button" class="wf-btn primary" data-act="wf-save" ${WF.saving ? "disabled" : ""}>${WF_ICON.check} ${WF.edit ? L("احفظ التعديلات", "Save changes") : L("احفظ الوقفة", "Save my pause")}</button><button type="button" class="wf-btn" data-act="wf-goto" data-s="mood">${WF_ICON.pen} ${L("تعديل الإجابات", "Edit answers")}</button>`};
  }
  if (s === "done"){
    const sv = WF.saved || {}, C = DATA.reflection, mood = sv.feel ? wfMood(sv.feel) : null, nx = sv.next && sv.next !== "undecided" ? C.next.options.find(o => o.id === sv.next) : null;
    const kept = (mood ? `<li><span class="wf-ke" aria-hidden="true">${mood.emoji}</span><span>${L("إحساس اليوم", "Today's feeling")}: <b>${esc(L(mood.ar, mood.en))}</b></span></li>` : "")
      + (nx ? `<li><span class="wf-ke" aria-hidden="true">${nx.emoji}</span><span>${L("خطوتك لبكرة", "Your step for tomorrow")}: <b>${esc(wfLbl(nx))}</b></span></li>` : "");
    return {body: `<div class="wf-done"><svg class="wf-ok" viewBox="0 0 120 100" aria-hidden="true"><path class="l3" d="M20 72c0-15 9-25 23-26 1 15-8 25-23 26z"/><path class="l1" d="M100 76c0-14-8-23-21-24-1 14 7 23 21 24z"/><circle cx="60" cy="50" r="33"/><path class="ck" d="M44 51l11 11 21-23"/><path class="sp" d="M97 16v10M92 21h10M25 24v7M21.5 27.5h7"/></svg>
      <h2 id="wf-h" tabindex="-1">${L("تم حفظ وقفتك 🌿", "Your pause is saved 🌿")}</h2><p class="wf-lead">${L("خدت لحظة لنفسك النهارده، وده في حد ذاته شيء يستحق التقدير.", "You took a moment for yourself today, and that in itself deserves appreciation.")}</p>
      ${kept ? `<ul class="wf-kept">${kept}</ul>` : ""}</div>`,
    foot: `<button type="button" class="wf-btn primary" data-act="wf-home">${L("ارجع لليوم", "Back to today")}</button><button type="button" class="wf-btn" data-act="wf-explore">${L("استكشف حاجة مفيدة", "Explore something worthwhile")}</button>`};
  }
  return {body: "", foot: ""};
}
function wfNavFoot(label, last){
  return `<button type="button" class="wf-btn primary" data-act="wf-next-step">${last ? WF_ICON.check + " " : ""}${label || L("التالي", "Next")}${last ? "" : " " + WF_ICON.fwd}</button><button type="button" class="wf-btn ghost" data-act="wf-skip">${L("تخطي", "Skip")}</button>`;
}
function wfReviewRows(){
  const a = WF.a, rows = [], C = DATA.reflection;
  const row = (icon, label, value, step, editLabel) => `<div class="wf-row"><span class="wf-ri" aria-hidden="true">${icon}</span><div class="wf-rt"><span class="wf-rl">${label}</span><b>${value}</b></div><button type="button" class="wf-edit" data-act="wf-goto" data-s="${step}" aria-label="${editLabel}">${WF_ICON.pen}</button></div>`;
  if (a.feel){ const m = wfMood(a.feel); rows.push(row(m.emoji, L("إحساس اليوم", "Today's feeling"), esc(L(m.ar, m.en)), "mood", L("عدّل إحساس اليوم", "Edit today's feeling"))); }
  if (a.moments && a.moments.length){
    const all = C.moment.options.concat([C.moment.other, C.moment.none]), picked = a.moments.map(id => all.find(o => o.id === id)).filter(Boolean);
    if (picked.length) rows.push(row(picked[0].emoji || "🕊️", L("لحظة من يومك", "A moment from your day"), esc(picked.map(wfLbl).join(L("، ", ", "))), "moment", L("عدّل لحظة اليوم", "Edit the moment")));
  }
  if (a.note && a.note.trim()) rows.push(row("✍️", L("ملاحظتك", "Your note"), `<bdi>${esc(a.note.trim())}</bdi>`, "note", L("عدّل الملاحظة", "Edit the note")));
  if (a.next){ const all = C.next.options.concat([C.next.undecided]), o = all.find(x => x.id === a.next); if (o) rows.push(row(o.emoji, L("خطوتك لبكرة", "Your step for tomorrow"), esc(wfLbl(o)), "next", L("عدّل خطوة بكرة", "Edit tomorrow's step"))); }
  return rows;
}
function wfPaint(focus){
  const bg = document.getElementById("sheet-bg"); if (!bg || !WF.open) return;
  const v = wfStepHtml(), i = WF_STEPS.indexOf(WF.step);
  const back = WF.step === "done" || WF.step === "welcome" || (WF.step === "mood" && !WF.sawWelcome) ? `<span class="wf-ic-sp"></span>` : `<button type="button" class="wf-ic" data-act="wf-back" aria-label="${L("رجوع", "Back")}">${WF_ICON.back}</button>`;
  bg.innerHTML = `<div class="sheet wf wf-s-${WF.step}" role="dialog" aria-modal="true" aria-labelledby="wf-h">
    <div class="wf-top">${back}<span class="wf-brand" id="sheet-t">${L("دقيقة مع " + APP_NAME[0], "A minute with " + APP_NAME[1])}</span><button type="button" class="wf-ic" data-act="sheet-close" aria-label="${L("إغلاق", "Close")}">${WF_ICON.close}</button></div>
    ${wfProgress()}<div class="wf-scroll"><div class="wf-body wf-in ${WF.dir < 0 ? "wf-back" : ""}">${v.body}</div></div><div class="wf-foot${i >= 0 ? " wf-foot-row" : ""}">${v.foot}</div>
    <p class="sr" id="wf-live" role="status" aria-live="polite"></p></div>`;
  bg.classList.add("open");
  if (focus !== false){ const h = bg.querySelector("#wf-h"); if (h) h.focus({preventScroll: true}); }
  if (i >= 0 && focus !== false) wfSay(L(`السؤال ${wfN(i + 1)} من ${wfN(3)}`, `Question ${i + 1} of 3`));
}
function wfSay(t){ const el = document.getElementById("wf-live"); if (!el) return; el.textContent = ""; setTimeout(() => { el.textContent = t; }, 60); }
function wfGo(step, dir){ WF.step = step; WF.dir = dir || 1; WF.err = ""; wfSaveDraft(); wfPaint(); const sc = document.querySelector(".wf-scroll"); if (sc) sc.scrollTop = 0; }

/* ---------- 6. opening, closing and saving ---------- */
async function wakfaOpen(opt){
  const o = opt || {}, bg = document.getElementById("sheet-bg");
  try { await wfData(); } catch (e){ return false; }
  if (!bg || !bg.classList.contains("open")) return true; /* closed while the content was loading */
  need("quran"); need("hadith"); /* for the verified references; the response works without them */
  /* the caller may name the day it is asking about (the evening card asks about the day that is ending, which after midnight
     is not state.day); a day it cannot name — a future date, a malformed one — falls back to the page's own day. */
  const asked = typeof o.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.day) && o.day <= todayKey() ? o.day : "";
  const k = asked || (state.day <= todayKey() ? state.day : todayKey()), saved = wfSaved(k), draft = wfDraftOf(k);
  Object.assign(WF, {open: true, k, a: {}, msgs: {}, edit: false, saved, sawWelcome: false, saving: false, err: "", noteOpen: false, dir: 1});
  /* responses already shown for this day stay the same when the pause is reopened */
  if (draft && draft.msgs && typeof draft.msgs === "object") Object.keys(draft.msgs).forEach(m => { if (HayatiReflect.MOODS.includes(m) && typeof draft.msgs[m] === "string") WF.msgs[m] = draft.msgs[m]; });
  if (draft && HayatiReflect.answered(draft.a)){
    WF.a = HayatiReflect.clean(draft.a, DATA.reflection); WF.edit = !!draft.edit && HayatiReflect.answered(saved);
    WF.step = ["mood", "moment", "next", "review"].includes(draft.step) ? draft.step : "mood";
  } else if (HayatiReflect.answered(saved)){
    WF.a = {feel: saved.feel, moments: saved.moments, next: saved.next, note: saved.note}; Object.keys(WF.a).forEach(x => { if (WF.a[x] === undefined) delete WF.a[x]; });
    if (saved.feel && saved.msg && !WF.msgs[saved.feel]) WF.msgs[saved.feel] = saved.msg;
    WF.edit = true; WF.step = "review";
  } else if (wfReturning() && o.step !== "welcome"){ WF.step = "mood"; }
  else { WF.step = "welcome"; }
  if (o.step && ["mood", "moment", "next", "review"].includes(o.step)) WF.step = o.step;
  if (WF.step === "welcome") WF.sawWelcome = true;
  wfPaint();
  if (draft && HayatiReflect.answered(draft.a)) wfSay(L("كمّلنا من حيث وقفت.", "Picked up where you left off."));
  return !!bg;
}
function wfClosed(){
  const was = WF.open; WF.open = false;
  if (!was) return;
  if (WF.step !== "done" && HayatiReflect.answered(WF.a) && !WF.edit){ wfSaveDraft(); toast(L("وقفتك محفوظة كمسودة على الجهاز، تكمّلها وقت ما تحب.", "Your pause is kept as a draft on this device. Finish it whenever you like.")); }
  if (typeof recState !== "undefined" && recState && recState.type === "wakfa") recState = null;
  render();
  /* the page under the sheet was drawn again: keep the focus on the way back in when it was lost */
  if (!document.activeElement || document.activeElement === document.body){ const f = document.querySelector('#main [data-act="wakfa-open"]'); if (f) f.focus({preventScroll: true}); }
}
/* the sheet can close by Esc, the backdrop, the system Back button or the ✕: the draft is already stored each time */
const _wfCloseSheet = closeSheet;
closeSheet = function(){ const bg = document.getElementById("sheet-bg"), was = WF.open && bg && bg.querySelector(".sheet.wf"); _wfCloseSheet(); if (was) wfClosed(); };
async function wfSave(){
  if (WF.saving) return;
  const a = HayatiReflect.clean(WF.a, DATA.reflection);
  if (!HayatiReflect.answered(a)){ wfGo("review"); return; }
  WF.saving = true; WF.err = "";
  const btn = document.querySelector('[data-act="wf-save"]'); if (btn) btn.disabled = true;
  const k = WF.k, day = getDay(k), r = Object.assign({}, day.reflect || {}), q = wfQs();
  ["feel", "moments", "next", "note", "mq", "nq", "msg"].forEach(f => { delete r[f]; });
  if (a.feel){ r.feel = a.feel; if (WF.msgs[a.feel]) r.msg = WF.msgs[a.feel]; }
  if (a.moments){ r.moments = a.moments; r.mq = q.moment.q.id; }
  if (a.next){ r.next = a.next; r.nq = q.next.q.id; }
  if (a.note) r.note = a.note;
  r.at = Date.now();
  let ok = false;
  try { ok = await persistChange(["days/" + k], () => { day.reflect = r; saveDay(k, day); }); } catch (e){ ok = false; }
  WF.saving = false;
  if (!WF.open) return;
  if (!ok){ WF.err = L("ما اتحفظتش. إجاباتك لسه هنا، جرّب تاني.", "Not saved. Your answers are still here. Try again."); wfPaint(false); const b = document.querySelector('[data-act="wf-save"]'); if (b) b.focus(); return; }
  lastChange = null;
  wfDropDraft(k);
  if (!S().wakfaIntro) saveSettings({wakfaIntro: 1});
  WF.saved = HayatiReflect.clean(r, DATA.reflection); WF.step = "done"; WF.dir = 1; wfPaint();
  wfSay(L("تم حفظ وقفتك.", "Your pause is saved."));
}
function wfSelectMood(v){
  if (!HayatiReflect.MOODS.includes(v)) return;
  if (WF.a.feel === v) return; /* tapping the chosen feeling again changes nothing and never draws a new response */
  WF.a.feel = v; wfMsgFor(v); wfSaveDraft(); /* the response is picked first, so the draft holds the mood and its response together */
  document.querySelectorAll(".wf-mood").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  const slot = document.getElementById("wf-slot");
  if (slot){ slot.innerHTML = wfRespHtml(); const c = slot.firstElementChild; if (c){ c.classList.add("wf-pop"); /* on a short phone the response would sit under the buttons: bring it into view */
      try { c.scrollIntoView({block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); } catch (e){} } const m = DATA.reflection.messages.find(x => x.id === WF.msgs[v]); if (m) wfSay(`${L(m.title.ar, m.title.en)}. ${L(m.body.ar, m.body.en)}`); }
}
function wfToggleMoment(v){
  const cur = new Set(WF.a.moments || []);
  if (v === "none"){ if (cur.has("none")) cur.clear(); else { cur.clear(); cur.add("none"); } }
  else { cur.delete("none"); if (cur.has(v)) cur.delete(v); else cur.add(v); }
  WF.a.moments = [...cur]; if (!WF.a.moments.length) delete WF.a.moments;
  wfSaveDraft();
  document.querySelectorAll('[data-act="wf-moment"]').forEach(b => b.setAttribute("aria-pressed", String(cur.has(b.dataset.v))));
}
function wfPickNext(v){
  if (WF.a.next === v) return;
  WF.a.next = v; wfSaveDraft();
  document.querySelectorAll('[data-act="wf-next"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
}
const WF_PREV = {moment: "mood", next: "moment", review: "next"};
Object.assign(ACT, {
  "wf-start": () => { WF.sawWelcome = true; if (!S().wakfaIntro) saveSettings({wakfaIntro: 1}); wfGo("mood"); },
  "wf-later": () => closeSheet(),
  "wf-mood": el => wfSelectMood(el.dataset.v),
  "wf-moment": el => wfToggleMoment(el.dataset.v),
  "wf-next": el => wfPickNext(el.dataset.v),
  "wf-next-step": () => { const i = WF_STEPS.indexOf(WF.step); wfGo(i >= 0 && i < 2 ? WF_STEPS[i + 1] : "review"); },
  "wf-skip": () => {
    if (WF.step === "mood") delete WF.a.feel;
    if (WF.step === "moment"){ delete WF.a.moments; }
    if (WF.step === "next") delete WF.a.next;
    const i = WF_STEPS.indexOf(WF.step); wfGo(i >= 0 && i < 2 ? WF_STEPS[i + 1] : "review");
  },
  "wf-back": () => { if (WF.step === "mood" && WF.sawWelcome) return wfGo("welcome", -1); const p = WF_PREV[WF.step]; if (p) wfGo(p, -1); },
  "wf-goto": el => { const s = el.dataset.s; if (s === "note"){ WF.noteOpen = true; wfGo("moment", -1); const t = document.getElementById("wf-note"); if (t) t.focus(); return; } if (["mood", "moment", "next"].includes(s)) wfGo(s, -1); },
  "wf-save": () => { wfSave(); },
  "wf-home": () => { closeSheet(); if (location.hash !== "#today" && location.hash !== "") location.hash = "#today"; },
  "wf-explore": () => { closeSheet(); location.hash = "#explore"; }
});
document.addEventListener("input", e => { if (e.target && e.target.id === "wf-note" && WF.open){ const v = e.target.value.slice(0, 600); if (v.trim()) WF.a.note = v; else delete WF.a.note; wfSaveDraft(); } });
document.addEventListener("toggle", e => { if (e.target && e.target.id === "wf-note-box") WF.noteOpen = e.target.open; }, true);
/* a reference that was still loading when the response appeared is drawn as soon as its dataset arrives */
AFTER_RENDER.push(() => { if (!WF.open || WF.step !== "mood" || !WF.a.feel) return; const slot = document.getElementById("wf-slot"), card = slot && slot.querySelector(".wf-resp");
  if (!card || card.querySelector(".wf-ref")) return; const m = DATA.reflection.messages.find(x => x.id === WF.msgs[WF.a.feel]); if (m && m.ref){ const html = wfRef(m.ref); if (html) card.insertAdjacentHTML("beforeend", html); } });
