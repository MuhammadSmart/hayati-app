/* Hayati explore engine ("استكشف"). Pure and deterministic: no DOM, no storage, no network, no clock.
   It ranks content for one finite collection. Everything arrives in arguments, so tests can replay any situation.

   item    = {id, type, category, tags[], difficulty 1-3, estimatedDuration s, verificationStatus}
   profile = {interests:[cat], cats:{cat:-3..3}, tags:{tag:-3..3}, hidden:[cat], no:[id], level:1-3}
   ctx     = {seed, minutes: 1|5|10|15|30|null, intent: learn|relax|interesting|read|watch|challenge|surprise|null,
              calm: bool (evening), online: bool, history: {id: {st, l (last ms), v}}, now: ms, only: cat|null, exclude:[id]}
   Not optimised for clicks or time spent: relevance, novelty, variety, fit to the time the user has, and quality. */
(function(root){
  const DAY = 86400000;
  /* the time the person said they have, in seconds: the whole set fits in it (a little over is fine, it's an estimate) */
  const BUDGET = {1: 60, 5: 300, 10: 600, 15: 900, 30: 1800};
  const SLACK = 1.1, MAX_ITEMS = 16;
  /* with no time chosen, a set holds this many items: a natural stopping point, never an endless list */
  const SET_SIZE = {0: 6};
  const dur = it => (Number.isFinite(it.estimatedDuration) && it.estimatedDuration > 0 ? it.estimatedDuration : null);

  /* ONE rule for what may be shown, used by every path (sets, search, Today, related items, the library, direct links).
     mode "discover": only published items that need no review.
     mode "direct": saved items, history and links may also open archived items (marked as such), never drafts, items
     under review, rejected or needs-review ones. Dataset items (Quran, hadith, adhkar from the bundled files) and the
     curated videos are generated on the device and count as published. */
  const SHOWABLE_VERIFY = ["editorial-unreviewed", "editorial-checked", "dataset", "curated"];
  /* Video policy (v2, content/video-policy.json): a clip plays only after a person watched all of it and recorded that it has
     no music, no woman in it or in its thumbnail, and that it is beneficial, accurately titled and not cut out of context.
     Only the three approved sources, or the owner's own clips that the owner reviewed the same way. Unknown (null) is never
     approved. Whole videos only: an embed with start/end can still be scrubbed outside the segment. Applies in every mode,
     so a saved link to a removed or unreviewed clip does not play either. */
  const VIDEO_POLICY = {version: 2,
    speakers: ["amjad-samir", "yasser-alhazimi", "fahem-podcast"],
    channels: ["UC_FFy2YxiElNMba-t-6VwTA", "UCoFflcHXUS78RlNMQJDbNGw", "UC5Tdzct1NlgjX1CsmnGuWGg", "UCuIayeub56xP83u7u-_d-SQ", "UCHsCmuI9Tc3a5YDA1Zll74Q"],
    checks: ["musicFree", "noFemaleAppearance", "thumbnailChecked", "fullClipWatched", "beneficial", "titleAccurate", "contextIntact"],
    minSeconds: 30, maxSeconds: 900};
  function videoAllowed(it){
    const v = it && it.video; if (!v || typeof v.youtube !== "string" || !/^[\w-]{11}$/.test(v.youtube)) return false;
    if (v.reviewStatus !== "approved" || !v.reviewedAt || !v.reviewedBy) return false;
    if (!VIDEO_POLICY.checks.every(k => v[k] === true)) return false;
    if (v.start != null || v.end != null) return false;
    if (v.speaker === "mine") return v.reviewedBy === "owner";
    return VIDEO_POLICY.speakers.includes(v.speaker) && VIDEO_POLICY.channels.includes(v.channelId)
      && typeof v.durationSeconds === "number" && v.durationSeconds >= VIDEO_POLICY.minSeconds && v.durationSeconds <= VIDEO_POLICY.maxSeconds;
  }
  function isContentPublishable(it, ctx){
    if (!it || typeof it.id !== "string" || !it.id || typeof it.title !== "string" || !it.title || !it.type || !it.category) return false;
    if (it.type === "video" && !videoAllowed(it)) return false;
    const v = it.verificationStatus || "editorial-unreviewed";
    if (!SHOWABLE_VERIFY.includes(v)) return false;
    const generated = v === "dataset" || v === "curated";
    const pub = it.publicationStatus || (generated ? "published" : "draft");
    if (!generated && !it.source) return false;
    if (pub === "published") return true;
    return !!(ctx && ctx.mode === "direct" && pub === "archived");
  }
  /* "checked" is shown only with a recorded human review */
  const isVerified = it => it && (it.verificationStatus === "dataset" || (it.verificationStatus === "editorial-checked" && it.review && it.review.by && it.review.date));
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
    if (!isContentPublishable(it, {mode: "discover"})) return "not-published";
    if ((p.no || []).includes(it.id)) return "not-interested";
    if ((p.hidden || []).includes(it.category)) return "hidden-topic";
    if ((ctx.exclude || []).includes(it.id)) return "already-in-session";
    if (ctx.only && it.category !== ctx.only) return "filter";
    if (it.type === "video" && ctx.online === false) return "offline";
    const b = BUDGET[ctx.minutes]; if (b){ const d = dur(it); if (d === null) return "unknown-duration"; if (d > b * SLACK) return "too-long"; }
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
    if (isVerified(it)) s += 0.15;
    return s + hash01(ctx.seed || 1, it.id) * 0.5;
  }
  function rank(items, profile, ctx){
    const p = profile || {}, c = ctx || {};
    return (items || []).filter(it => !blocked(it, p, c)).map(it => ({it, s: score(it, p, c)})).sort((a, b) => b.s - a.s || (a.it.id < b.it.id ? -1 : 1));
  }
  /* one finite collection: best items first, with variety (no two neighbours from the same topic, at most a third of
     the set from one topic or one format) unless the person filtered to a single topic. With a time chosen, the set is
     filled until the estimated durations add up to that time (never more than 10% over); without one, SET_SIZE items. */
  function collection(items, profile, ctx, n){
    const c = ctx || {}, budget = n ? 0 : (BUDGET[c.minutes] || 0), size = n || (budget ? MAX_ITEMS : SET_SIZE[0]);
    const ranked = rank(items, profile, c), out = [], cat = {}, typ = {};
    let total = 0;
    const capOf = k => Math.max(1, Math.floor((budget ? Math.max(3, Math.min(size, Math.round(budget / 90))) : size) / 3));
    const full = () => out.length >= size || (budget && total >= budget);
    for (const pass of [0, 1]) for (const {it} of ranked){
      if (full()) break; if (out.includes(it)) continue;
      const d = dur(it) || 60;
      if (budget && total + d > budget * SLACK) continue;
      /* a short budget gets several short things, not one long one, unless the person asked to read or watch */
      if (pass === 0 && budget && budget <= 600 && d > budget * 0.6 && !c.only && c.intent !== "read" && c.intent !== "watch") continue;
      const prev = out[out.length - 1], cap = capOf();
      if (pass === 0 && !c.only){ if ((cat[it.category] || 0) >= cap || (typ[it.type] || 0) >= cap + (c.intent === "watch" ? size : 0)) continue; if (prev && prev.category === it.category) continue; }
      /* filling up (few topics left): put the item where neither neighbour shares its topic, when such a place exists */
      let at = out.length;
      if (pass === 1 && !c.only && prev && prev.category === it.category){
        for (let i = 0; i <= out.length; i++){ if ((!out[i - 1] || out[i - 1].category !== it.category) && (!out[i] || out[i].category !== it.category)){ at = i; break; } }
      }
      out.splice(at, 0, it); total += d; cat[it.category] = (cat[it.category] || 0) + 1; typ[it.type] = (typ[it.type] || 0) + 1;
    }
    return out;
  }
  /* estimated seconds of a set (unknown durations count as unknown, not as a guess) */
  const setSeconds = items => items.reduce((a, it) => a + (dur(it) || 0), 0);
  /* plain reasons the person can read ("why this?") */
  function explain(it, profile, ctx){
    const p = profile || {}, c = ctx || {}, r = [], h = (c.history || {})[it.id];
    if ((p.interests || []).includes(it.category)) r.push({ar: "من اهتماماتك", en: "One of your interests"});
    const liked = (it.tags || []).filter(t => ((p.tags || {})[t] || 0) > 0); if (liked.length) r.push({ar: `قلت «عايز زي ده» لحاجات عن ${liked.slice(0, 2).join("، ")}`, en: `You asked for more about ${liked.slice(0, 2).join(", ")}`});
    if (((p.cats || {})[it.category] || 0) > 0) r.push({ar: "طلبت حاجات أكتر من الموضوع ده", en: "You asked for more of this topic"});
    if (BUDGET[c.minutes] && dur(it)) r.push({ar: `يخلص في حدود ${c.minutes === 1 ? "دقيقة" : c.minutes <= 10 ? c.minutes + " دقايق" : c.minutes + " دقيقة"}`, en: `Fits in ${c.minutes} min`});
    if (c.intent && INTENT[c.intent] && (INTENT[c.intent][it.type] || 0) >= 1.1) r.push({ar: "مناسب للي اخترته", en: "Matches what you picked"});
    if (!h) r.push({ar: "جديد عليك", en: "New to you"}); else if (h.st === "seen") r.push({ar: "ظهرلك قبل كده بس ما فتحتهوش", en: "You saw it before but didn't open it"}); else if (h.st !== "done") r.push({ar: "فتحته قبل كده ولسه ما خلصتهوش", en: "You opened it before and haven't finished"});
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
  const api = {rank, collection, explain, feedback, review, blocked, score, isContentPublishable, videoAllowed, VIDEO_POLICY, isVerified, setSeconds, BUDGET, SET_SIZE, INTENT, BOX_DAYS, ISLAMIC, hash01};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiExplore = api;
})(typeof window !== "undefined" ? window : globalThis);
