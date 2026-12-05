/* Hayati explore engine ("استكشف"). Pure and deterministic: no DOM, no storage, no network, no clock.
   It ranks content for one finite collection. Everything arrives in arguments, so tests can replay any situation.

   item    = {id, type, category, tags[], difficulty 1-3, estimatedDuration s, verificationStatus}
   profile = {interests:[cat], cats:{cat:-3..3}, tags:{tag:-3..3}, hidden:[cat], no:[id], level:1-3}
   ctx     = {seed, minutes: 1|5|10|15|30|null, intent: learn|relax|interesting|read|watch|challenge|surprise|null,
              calm: bool (evening), online: bool, history: {id: {st, l (last ms), v}}, now: ms, only: cat|null, exclude:[id]}
   Not optimised for clicks or time spent: relevance, novelty, variety, fit to the time the user has, and quality. */
(function(root){
  const DAY = 86400000;
  /* the longest single item that fits the time the person said they have */
  const BUDGET = {1: 75, 5: 300, 10: 600, 15: 900, 30: 1500};
  /* how many items one collection holds: a natural stopping point, never an endless list */
  const SET_SIZE = {1: 2, 5: 4, 10: 6, 15: 7, 30: 10};
  const ISLAMIC = ["ayah", "hadith", "dhikr", "qquiz"];
  const INTENT = {
    learn:       {article: 1.4, fact: 1.1, code: 1.2, quiz: 1.1, flashcard: 1.1, truefalse: 0.9, qquiz: 1, ayah: 0.8, hadith: 0.8, puzzle: 0.5, video: 0.7, dhikr: 0.4},
    relax:       {fact: 1.1, ayah: 1.3, dhikr: 1.2, hadith: 1, video: 1.1, puzzle: 0.8, article: 0.7, flashcard: 0.6, truefalse: 0.7, quiz: 0.4, qquiz: 0.6, code: 0.2},
    interesting: {fact: 1.4, truefalse: 1.2, video: 1, article: 0.9, puzzle: 1, quiz: 0.8, ayah: 0.8, hadith: 0.8, flashcard: 0.6, qquiz: 0.8, code: 0.6, dhikr: 0.5},
    read:        {article: 1.6, fact: 1.2, ayah: 1, hadith: 1, dhikr: 0.7, flashcard: 0.5, truefalse: 0.5, quiz: 0.4, qquiz: 0.4, puzzle: 0.4, code: 0.5, video: 0.1},
    watch:       {video: 3, fact: 0.3, ayah: 0.3},
    challenge:   {puzzle: 1.5, quiz: 1.3, code: 1.3, qquiz: 1.3, truefalse: 1.1, flashcard: 0.9, fact: 0.3, article: 0.3, ayah: 0.3, hadith: 0.3, dhikr: 0.2, video: 0.2}
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* stable pseudo-random number in [0, 1) from a seed and an id: the same session always gets the same order */
  function hash01(seed, id){ let h = 2166136261 ^ (seed >>> 0); const s = String(id); for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }

  /* why an item is excluded, or null when it may be shown */
  function blocked(it, p, ctx){
    if (!it || !it.id) return "invalid";
    if (it.verificationStatus === "needs-review") return "needs-review";
    if ((p.no || []).includes(it.id)) return "not-interested";
    if ((p.hidden || []).includes(it.category)) return "hidden-topic";
    if ((ctx.exclude || []).includes(it.id)) return "already-in-session";
    if (ctx.only && it.category !== ctx.only) return "filter";
    if (it.type === "video" && ctx.online === false) return "offline";
    const b = BUDGET[ctx.minutes]; if (b && (it.estimatedDuration || 60) > b) return "too-long";
    if (ctx.intent === "watch" && it.type !== "video") return "not-a-video";
    return null;
  }
  function score(it, p, ctx){
    let s = 1;
    if ((p.interests || []).length && !ctx.only) s += (p.interests.includes(it.category) ? 1 : -1.2);
    s += clamp((p.cats || {})[it.category] || 0, -3, 3) * 0.4;
    s += clamp((it.tags || []).reduce((a, t) => a + ((p.tags || {})[t] || 0), 0), -3, 3) * 0.35;
    if (ctx.intent && INTENT[ctx.intent]) s *= INTENT[ctx.intent][it.type] ?? 0.5;
    s -= Math.abs((it.difficulty || 1) - (p.level || 2)) * 0.3;
    const h = (ctx.history || {})[it.id], age = h && h.l ? (ctx.now - h.l) / DAY : Infinity;
    if (!h) s += 0.6; else { s -= age < 3 ? 2 : age < 14 ? 1 : 0.3; if (h.st === "done") s -= 1; }
    if (ctx.calm){ if (["ayah", "dhikr", "hadith", "fact"].includes(it.type)) s += 0.4; if (it.difficulty === 3 || it.type === "code") s -= 0.6; }
    if (it.verificationStatus === "editorial-checked" || it.verificationStatus === "dataset") s += 0.15;
    return s + hash01(ctx.seed || 1, it.id) * 0.5;
  }
  function rank(items, profile, ctx){
    const p = profile || {}, c = ctx || {};
    return (items || []).filter(it => !blocked(it, p, c)).map(it => ({it, s: score(it, p, c)})).sort((a, b) => b.s - a.s || (a.it.id < b.it.id ? -1 : 1));
  }
  /* one finite collection: best items first, with variety (no two neighbours from the same topic, at most a third of
     the set from one topic or one format) unless the person filtered to a single topic */
  function collection(items, profile, ctx, n){
    const c = ctx || {}, size = n || SET_SIZE[c.minutes] || 6, ranked = rank(items, profile, c), out = [], cat = {}, typ = {};
    const cap = Math.max(1, Math.floor(size / 3));
    for (const pass of [0, 1]) for (const {it} of ranked){
      if (out.length >= size) break; if (out.includes(it)) continue;
      const prev = out[out.length - 1];
      if (pass === 0 && !c.only){ if ((cat[it.category] || 0) >= cap || (typ[it.type] || 0) >= cap + (c.intent === "watch" ? size : 0)) continue; if (prev && prev.category === it.category) continue; }
      /* filling up (few topics left): put the item where neither neighbour shares its topic, when such a place exists */
      let at = out.length;
      if (pass === 1 && !c.only && prev && prev.category === it.category){
        for (let i = 0; i <= out.length; i++){ if ((!out[i - 1] || out[i - 1].category !== it.category) && (!out[i] || out[i].category !== it.category)){ at = i; break; } }
      }
      out.splice(at, 0, it); cat[it.category] = (cat[it.category] || 0) + 1; typ[it.type] = (typ[it.type] || 0) + 1;
    }
    return out;
  }
  /* plain reasons the person can read ("why this?") */
  function explain(it, profile, ctx){
    const p = profile || {}, c = ctx || {}, r = [], h = (c.history || {})[it.id];
    if ((p.interests || []).includes(it.category)) r.push({ar: "من اهتماماتك", en: "One of your interests"});
    const liked = (it.tags || []).filter(t => ((p.tags || {})[t] || 0) > 0); if (liked.length) r.push({ar: `قلت «عايز زي ده» لحاجات عن ${liked.slice(0, 2).join("، ")}`, en: `You asked for more about ${liked.slice(0, 2).join(", ")}`});
    if (((p.cats || {})[it.category] || 0) > 0) r.push({ar: "طلبت حاجات أكتر من الموضوع ده", en: "You asked for more of this topic"});
    if (BUDGET[c.minutes]) r.push({ar: `يخلص في حدود ${c.minutes === 1 ? "دقيقة" : c.minutes <= 10 ? c.minutes + " دقايق" : c.minutes + " دقيقة"}`, en: `Fits in ${c.minutes} min`});
    if (c.intent && INTENT[c.intent] && (INTENT[c.intent][it.type] || 0) >= 1.1) r.push({ar: "مناسب للي اخترته", en: "Matches what you picked"});
    if (!h) r.push({ar: "جديد عليك", en: "New to you"}); else if (h.st !== "done") r.push({ar: "فتحته قبل كده ولسه ما خلصتهوش", en: "You opened it before and haven't finished"});
    if (c.calm && ["ayah", "dhikr", "hadith", "fact"].includes(it.type)) r.push({ar: "اختيار هادي لآخر اليوم", en: "A calm pick for the evening"});
    if (it.verificationStatus === "dataset") r.push({ar: "من مصادر موثقة جوه التطبيق", en: "From the verified sources inside the app"});
    if (!r.length) r.push({ar: "عشان التنوع: موضوع مختلف عن اللي قبله", en: "For variety: a different topic"});
    return r;
  }
  /* "more like this" / "less like this": small, bounded nudges to topic and tags. Returns a new profile. */
  function feedback(profile, it, kind){
    const p = JSON.parse(JSON.stringify(profile || {})); p.cats = p.cats || {}; p.tags = p.tags || {};
    const d = kind === "more" ? 1 : kind === "less" ? -1 : 0;
    if (d){ p.cats[it.category] = clamp((p.cats[it.category] || 0) + d, -3, 3); (it.tags || []).slice(0, 4).forEach(t => { p.tags[t] = clamp((p.tags[t] || 0) + d, -3, 3); }); }
    if (kind === "no"){ p.no = (p.no || []).filter(x => x !== it.id).concat([it.id]).slice(-500); }
    if (kind === "hide"){ p.hidden = (p.hidden || []).filter(x => x !== it.category).concat([it.category]); }
    return p;
  }
  /* spaced repetition (Leitner): right answers move a card up a box, wrong answers back to box 1. Returns {box, due (days from now)}. */
  const BOX_DAYS = [1, 3, 7, 16, 35];
  function review(prev, correct){ const box = correct ? Math.min(BOX_DAYS.length, ((prev && prev.box) || 0) + 1) : 1; return {box, days: BOX_DAYS[box - 1]}; }
  const api = {rank, collection, explain, feedback, review, blocked, score, BUDGET, SET_SIZE, INTENT, BOX_DAYS, ISLAMIC, hash01};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiExplore = api;
})(typeof window !== "undefined" ? window : globalThis);
