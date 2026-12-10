/* Hayati explore engine ("استكشف"). Pure and deterministic: no DOM, no storage, no network, no clock.
   It ranks content for one finite collection. Everything arrives in arguments, so tests can replay any situation.

   item    = {id, type, category, tags[], roleTags[]?, knowledge[]?, difficulty 1-3, estimatedDuration s, verificationStatus}
   profile = {interests:[cat], cats:{cat:-3..3}, tags:{tag:-3..3}, hidden:[cat], no:[id], level:1-3}
   ctx     = {seed, minutes: 1|5|10|15|30|null, intent: learn|relax|interesting|read|watch|challenge|surprise|null,
              calm: bool (evening), online: bool, history: {id: {st, l (last ms), v, c, k, e, s, sn}}, known: Set of knowledge keys,
              now: ms, only: cat|null, role: [roleTag]|null, exclude:[id], mode: "set"|"browse",
              roles: [{tag, w, name}] (active roles, for ranking), goalWords: [word] (active goals, for ranking)}
   Not optimised for clicks or time spent: relevance, novelty, variety, fit to the time the user has, and quality.

   Hayati 3.2: ONE pipeline for every automatic recommendation (sets, Today, Now, the clip viewer, the Videos tab, related
   items, role suggestions, the calm round's clip). Stages 1 to 4 are eligibility filters; ranking (5, 6) only orders what passed:
     1. publication and content policy (isContentPublishable, video policy v2)
     2. selected interests (a hard filter on the category: no interests = nothing), hidden topics, "not interested"
     3. the person's own filters (topic, role, time, mood, tab, online)
     4. consumption history and knowledge (3.2: opening is not consuming; an unfinished article, video or interactive widget is resumable, not recycled): never an item already seen or consumed, nor one whose every piece of knowledge
        (knowledge keys) is already known from another item. "browse" lists (the Videos tab, New) drop consumed items only.
     5. role and goal relevance, 6. context, novelty and variety.
   Search, the library, history, saved items, direct links, learning paths and reviews are explicit and skip 2 to 4. */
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
  const VIDEO_POLICY = {version: 3,
    speakers: ["amjad-samir", "yasser-alhazimi", "fahem-podcast", "ahmad-abdelmoneim", "ahmad-alnufais", "abdulrahman-thaker"],
    channels: ["UC_FFy2YxiElNMba-t-6VwTA", "UCoFflcHXUS78RlNMQJDbNGw", "UC5Tdzct1NlgjX1CsmnGuWGg", "UCuIayeub56xP83u7u-_d-SQ", "UCHsCmuI9Tc3a5YDA1Zll74Q", "UCCy0qwIz722Gi2MtjYlrQeg", "UCTY0UNILf_OBsWF2WEv0mLQ", "UC2hgUdruvEzm4-sxTWrP2zg"],
    /* source and channel are one fact: with more than one source, "an approved speaker" and "an approved channel" apart
       would let a clip be attributed to one scholar while sitting on another one's channel */
    pairs: ["amjad-samir:UC_FFy2YxiElNMba-t-6VwTA", "amjad-samir:UCoFflcHXUS78RlNMQJDbNGw", "yasser-alhazimi:UC5Tdzct1NlgjX1CsmnGuWGg", "fahem-podcast:UCuIayeub56xP83u7u-_d-SQ", "fahem-podcast:UCHsCmuI9Tc3a5YDA1Zll74Q", "ahmad-abdelmoneim:UCCy0qwIz722Gi2MtjYlrQeg", "ahmad-alnufais:UCTY0UNILf_OBsWF2WEv0mLQ", "abdulrahman-thaker:UC2hgUdruvEzm4-sxTWrP2zg"],
    checks: ["musicFree", "noFemaleAppearance", "thumbnailChecked", "fullClipWatched", "beneficial", "titleAccurate", "contextIntact"],
    minSeconds: 30, maxSeconds: 900,
    /* the owner's trusted authorization (2026-12-09, content/video-policy.json approval.trustedSource): for these
       three sources only, a clip may be approved without anyone watching it, on the automated checks, and the record has
       to say so. It never sets a viewing check true, so nothing claims the clip was seen, heard or found free of music. */
    trustedSources: ["ahmad-abdelmoneim", "ahmad-alnufais", "abdulrahman-thaker"],
    trustedSourceAuthorizedAt: "2026-12-09",
    trustedChecks: ["sourceVerified", "speakerVerified", "durationChecked", "titleChecked", "topicChecked", "duplicateChecked", "editorialScopeChecked"]};
  /* the review record alone: a person watched this clip and recorded every check. Kept apart from the source and length
     rules so the specialist gate (below) can count a reviewed clip as human-reviewed in every format. */
  function clipReviewed(it){
    const v = it && it.video; if (!v || typeof v.youtube !== "string" || !/^[\w-]{11}$/.test(v.youtube)) return false;
    if (v.reviewStatus !== "approved" || !v.reviewedAt || !v.reviewedBy) return false;
    if (v.start != null || v.end != null) return false;
    /* 3.2 (policy v3): the checks must come from a per-clip review (the review page), outro included. A batch statement
       ("I reviewed them all") or a missing outro check is not an individual audiovisual review: that clip stays pending. */
    if (v.speaker === "mine") return v.reviewedBy === "owner"; /* a clip the owner added and checked himself in the app */
    /* "owner-attested": the owner's own recorded statement that he watched the clip (attestedAt + attestedBasis). It exists only for the
       clips he re-confirmed on 2026-12-05; the review page and apply-video-review never produce it, so new clips still need a review-page review. */
    const attested = v.reviewMethod === "owner-attested" && v.reviewedBy === "owner" && !!v.attestedAt && !!v.attestedBasis;
    if (attested) return true;
    /* the owner's trusted authorization: the three sources it names only, the automated checks recorded, and an
       explicit statement that nobody watched it. A trusted clip may not claim any viewing check. */
    if (v.reviewMethod === "trusted"){
      const t = v.trustedSourceApproval;
      if (!VIDEO_POLICY.trustedSources.includes(v.speaker)) return false;
      if (!t || t.authorizedAt !== VIDEO_POLICY.trustedSourceAuthorizedAt || t.viewingPerformed !== false) return false;
      if (!VIDEO_POLICY.trustedChecks.every(k => t.checks && t.checks[k] === true)) return false;
      return VIDEO_POLICY.checks.every(k => v[k] !== true);
    }
    return v.reviewMethod === "review-page" && v.endedSeen === true && VIDEO_POLICY.checks.every(k => v[k] === true);
  }
  function videoAllowed(it){
    if (!clipReviewed(it)) return false;
    const v = it.video;
    if (v.speaker === "mine") return true; /* the owner's own clip: no channel in the approved list to match */
    return VIDEO_POLICY.pairs.includes(v.speaker + ":" + v.channelId)
      && typeof v.durationSeconds === "number" && v.durationSeconds >= VIDEO_POLICY.minSeconds && v.durationSeconds <= VIDEO_POLICY.maxSeconds;
  }
  /* Sensitive specialist domains (3.3 brief, section 5; follow-up brief, section 4): unreviewed medical, financial and
     parenting guidance must not reach automatic discovery before a person reviewed it, whatever format it arrives in.
     Internal rule only: nothing about it is shown, and the check applies to discovery, so an item the person already
     saved still opens (mode "direct").
     The domain comes from what the item is about, not from its format: an article in one of the three categories, a clip
     whose subject is family, parenting, health or finance, or any item that declares a specialist tag is gated. A single
     fact, quiz or flashcard in the same category states one piece of general knowledge and keeps flowing; gating those
     would empty the family category, which nobody asked for. A reviewed clip counts as human-reviewed, so the approved
     video catalogue is untouched. */
  const SPECIALIST = ["health", "finance", "family"];
  const GUIDANCE_CATS = ["health", "finance", "family"];
  /* the subject of a clip, as an interest: a video item's category is "video", so what it is about lives in video.topic */
  const SUBJECT_OF_TOPIC = {quran: "islam", islam: "islam", family: "family", parenting: "family",
    self: "personal", emotions: "personal", character: "personal", responsibility: "personal", meaning: "personal", communication: "personal",
    arabic: "arabic", programming: "programming", tech: "tech", science: "science", history: "history", practical: "career", curiosity: "general", lecture: "general"};
  const SPECIALIST_TOPICS = {family: "family", parenting: "family", health: "health", finance: "finance"};
  /* the interest a clip's subject belongs to, or null when it carries none (the owner's own clips, an untagged clip) */
  function videoSubject(it){
    if (!it || it.type !== "video") return null;
    const t = String((it.video && it.video.topic) || it.topic || "").toLowerCase();
    return SUBJECT_OF_TOPIC[t] || null;
  }
  function specialistGuidance(it){
    if (!it) return false;
    const topic = it.type === "video" ? String((it.video && it.video.topic) || it.topic || "").toLowerCase() : "";
    const domain = it.type === "video" ? SPECIALIST_TOPICS[topic] : SPECIALIST.includes(it.category) ? it.category : null;
    if (!domain) return false;
    if (it.type === "video") return true;
    if (Array.isArray(it.tags) && it.tags.some(t => SPECIALIST_TAGS.has(String(t).toLowerCase()))) return true;
    return it.type === "article" && GUIDANCE_CATS.includes(domain);
  }
  const SPECIALIST_TAGS = new Set(["parenting", "discipline", "treatment", "diagnosis", "medication", "dosage", "symptoms", "investing", "investment", "debt", "loans", "insurance"]);
  const humanReviewed = it => !!it && ((it.verificationStatus === "editorial-checked" && !!it.review && !!it.review.by && !!it.review.date) || (it.type === "video" && clipReviewed(it)));
  /* Long-form series (issue #36, Phase B; content/series-policy.json). A series is shown when the owner named its scholar
     or approved it as a whole, recorded with his words; it never plays inside the app, so a series without external
     lesson links is refused. The tracks and the version are mirrored here and compared
     with the policy file by tools/content/validate.mjs, so the app and the build cannot drift apart. */
  const SERIES_POLICY = {version: 1, playback: "external-link",
    /* the owner's hard rule (2026-12-10): the app carries only 1-to-10-minute videos, so a series lesson is 60 to 600 s */
    minLessonSeconds: 60, maxLessonSeconds: 600,
    tracks: ["worship", "quran", "sunnah", "seerah", "character", "family", "enrichment"],
    courseChecks: ["playlistOpened", "sequenceComplete", "completenessLabelRight", "attributionOk", "editorialScopeOk", "suitableForApp"]};
  function seriesAllowed(it){
    const x = it && it.series; if (!x) return false;
    if (!SERIES_POLICY.tracks.includes(x.track)) return false;
    if (x.reviewStatus !== "approved") return false;
    /* the owner's rule: naming the scholar is the authorization, recorded with his words and the date. Nothing is asked of
       him per course and no review state is shown or claimed in the app. */
    const a = x.authorization;
    if (!a || typeof a.by !== "string" || !a.by.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(a.at || "")) return false;
    if (!Array.isArray(a.words) || !a.words.length) return false;
    const L = Array.isArray(x.lessons) ? x.lessons : [];
    if (!L.length) return false;
    /* every lesson opens on the channel's own page; there is no embed and nothing to play here */
    /* and nothing longer than ten minutes, whatever the source: the app carries only 1-to-10-minute videos */
    return L.every(l => l && /^[\w-]{11}$/.test(l.youtube || "") && l.watchUrl === `https://www.youtube.com/watch?v=${l.youtube}`
      && Number.isInteger(l.seconds) && l.seconds >= SERIES_POLICY.minLessonSeconds && l.seconds <= SERIES_POLICY.maxLessonSeconds);
  }
  function isContentPublishable(it, ctx){
    if (!it || typeof it.id !== "string" || !it.id || typeof it.title !== "string" || !it.title || !it.type || !it.category) return false;
    if (it.type === "video" && !videoAllowed(it)) return false;
    /* a series is a catalogue the person opens by hand from Learn: it is never suggested in a set, never on Today and never
       in the calm round, so only the direct path may reach it */
    if (it.type === "series" && !(seriesAllowed(it) && ctx && ctx.mode === "direct")) return false;
    if (!(ctx && ctx.mode === "direct") && specialistGuidance(it) && !humanReviewed(it)) return false;
    const v = it.verificationStatus || "editorial-unreviewed";
    if (!SHOWABLE_VERIFY.includes(v)) return false;
    const generated = v === "dataset" || v === "curated";
    const pub = it.publicationStatus || (generated ? "published" : "draft");
    if (!generated && !it.source) return false;
    if (pub === "published") return true;
    return !!(ctx && ctx.mode === "direct" && pub === "archived");
  }
  /* Specialised content cannot hide in a general category. Strict interests filter on the category, so an item that is really
     programming but filed under "tech", "general" or "science" would reach someone who never chose programming. The engine
     therefore also derives a domain from what the item IS (a code question, a code or pointer widget, programming tags, a
     language name in the title) and requires that interest as well. The publishing check (tools/content/lib.mjs) fails the
     build for such items, so this only guards content that did not go through it. */
  const PROG_TAGS = new Set(["programming", "coding", "code", "python", "javascript", "typescript", "java", "html", "css", "sql", "git", "c", "cpp", "c++", "rust", "golang", "embedded",
    "pointers", "data-structures", "algorithms", "big-o", "software-engineering", "compilers", "debugging", "recursion", "malloc", "bitwise", "version-control", "regex", "twos-complement"]);
  const PROG_WIDGETS = ["pointer", "stack", "binary"];
  const PROG_TITLE = /\b(python|javascript|typescript|sql|html|css|git|c\+\+|rust|golang|regex|malloc|compiler)\b|بايثون|جافاسكريبت|جافاسكربت/i;
  function specialized(it){
    if (!it || it.type === "video" || it.category === "programming") return null;
    if (it.type === "code" || it.code) return "programming";
    if (it.widget && PROG_WIDGETS.includes(it.widget.kind)) return "programming";
    if ((it.tags || []).some(t => PROG_TAGS.has(String(t).toLowerCase()))) return "programming";
    if (PROG_TITLE.test(it.title || "")) return "programming";
    return null;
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

  /* ---- consumption and knowledge (3.2) ----
     consumed = the person actually took the information in: opened, started (played, flipped, hint), read, finished or
     answered; or the card showed the whole item and was really on screen (a hadith, a dhikr, an ayah, a short fact).
     Being recommended, rendered or prefetched never counts. A record keeps c (when) and k (knowledge keys) once consumed. */
  const WHOLE_ON_CARD = ["hadith", "dhikr", "ayah"];
  const wholeOnCard = it => !!it && (WHOLE_ON_CARD.includes(it.type) || (it.type === "fact" && String(it.body || "").split(/\n\n+/).length <= 1 && String(it.body || "").length <= 420));
  /* Opening is not consuming (3.2). Per kind of item:
       article  consumed when marked finished, or read to the end (85%+ of the way down) for at least 40% of its estimated time;
       video    consumed when marked finished, or watched for 80%+ of its length (seconds of the clip on screen);
       question, card, puzzle, exercise: only an answer, a reveal or "done" counts, never opening or a hint;
       short fact, hadith, dhikr, ayah: reading it counts (a card that was really on screen counts when it shows the whole item).
     Unfinished articles, videos and interactive widgets stay resumable and add nothing to the knowledge that is already known. The stored c and k
     fields are never trusted alone (older builds wrote them on opening): consumption is re-derived from the record. */
  const UNFINISHED = ["opened", "started", "progress"], LONG_FORM = ["article", "video"], RESUMABLE = LONG_FORM.concat(["interactive"]), PRACTICE = ["quiz", "truefalse", "puzzle", "code", "flashcard", "interactive", "qquiz"];
  const READ_PCT = 85, READ_DWELL = 0.4, WATCH_FRAC = 0.8;
  function finishedLongForm(rec, it){
    if (it.type === "video"){ const d = it.estimatedDuration || (it.video && it.video.durationSeconds) || 0; return d > 0 && rec.w >= d * WATCH_FRAC; }
    const est = it.estimatedDuration || 60;
    return rec.p >= READ_PCT && (rec.w === undefined || rec.w >= est * READ_DWELL);
  }
  /* .29: a record that is only a bookmark (saved, or saved and unsaved again) says nothing about what was seen. Saving writes s
     alone; builds before .29 also wrote st "seen" with every save, so a saved "seen" record counts as a sighting only with
     evidence of one: e (seen as a preview), c (a card seen whole), x (reported), sn (a sighting recorded since .29, before or
     after the save), a stronger status or an answer. Without evidence it is only a bookmark: not exposure, not consumption,
     nothing known, and the item can be recommended. Readers of the history ask historyOf() instead of reading ctx.history. */
  function bookmarkOnly(rec){
    return !!rec && typeof rec === "object" && "s" in rec && rec.a === undefined && !rec.c && !rec.sn && !rec.x && (!rec.st || (rec.st === "seen" && !rec.e));
  }
  const historyOf = (ctx, id) => { const r = ((ctx && ctx.history) || {})[id]; return r && !bookmarkOnly(r) ? r : null; };
  function isConsumed(rec, it){
    if (!rec || bookmarkOnly(rec)) return false;
    if (rec.st === "done" || rec.a !== undefined) return true;
    const type = it && it.type;
    if (type && LONG_FORM.includes(type)) return finishedLongForm(rec, it);
    if (type && PRACTICE.includes(type)) return false;
    if (rec.st === "seen") return rec.e ? false : type ? wholeOnCard(it) : !!rec.c; /* e: seen only as a preview (.26): exposure, not consumption */
    if (UNFINISHED.includes(rec.st)) return type ? true : rec.p >= READ_PCT;
    return false;
  }
  /* What a stored library record means, for every reader of the history (Explore's known set and its "In progress" list, the
     Phase 3A projections): "consumed", "started" (opened or begun, not finished), "exposure" (seen, or seen only as a preview)
     or null (only saved or noted: nothing was seen yet; bookmarkOnly above). it = the item when its content is loaded, else null; then the record's
     own fields decide: a c written by 3.2 rules (cv 2) is trusted, an older c is trusted only for a card seen whole. */
  function libraryState(rec, it){
    if (!rec || typeof rec !== "object") return null;
    if ((!rec.st && rec.a === undefined && !rec.c) || bookmarkOnly(rec)) return null;
    const item = it || null, live = rec.st === "seen" ? Object.assign({}, rec, {st: ""}) : rec;
    if (isConsumed(rec.st === "seen" && rec.c && !item ? rec : live, item) || (!item && rec.cv === 2 && !!rec.c) || (rec.st === "seen" && !rec.e && !!item && wholeOnCard(item))) return "consumed";
    return UNFINISHED.includes(rec.st) ? "started" : "exposure";
  }
  /* an article, video or interactive widget that was opened or started and not finished: it can be picked up again (an
     interactive item is finished only when its widget reached its end, js/widgets.js) */
  function isResumable(rec, it){ return !!rec && !!it && RESUMABLE.includes(it.type) && UNFINISHED.includes(rec.st) && !isConsumed(rec, it); }
  /* stable knowledge identifiers: items that teach the same thing share a key; a deeper item adds a key of its own, so it
     stays eligible while it still has something new. Without declared keys an item is its own piece of knowledge. */
  const knowledgeOf = it => it && Array.isArray(it.knowledge) && it.knowledge.length ? it.knowledge : it ? [it.id] : [];
  /* role tags: declared on the item (roleTags), or a cautious default from the category (weighted half in ranking) */
  const ROLE_TAGS = ["self", "worshipper", "spouse", "parent", "child", "family", "friend", "worker", "learner", "community"];
  const CAT_ROLES = {islam: ["worshipper", "learner"], personal: ["self"], family: ["family"], career: ["worker"], programming: ["worker", "learner"], tech: ["worker", "learner"],
    finance: ["self", "family"], health: ["self"], arabic: ["learner"], language: ["learner"], science: ["learner"], history: ["learner"], geography: ["learner"]};
  function roleTagsOf(it){
    const own = (it && (Array.isArray(it.roleTags) ? it.roleTags : it.video && Array.isArray(it.video.roleTags) ? it.video.roleTags : null)) || null;
    return own && own.length ? {tags: own.filter(t => ROLE_TAGS.includes(t)), derived: false} : {tags: CAT_ROLES[it && it.category] || [], derived: true};
  }
  const normWord = w => String(w || "").toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/^(وال|بال|فال|لل|ال)/, "");
  const wordsOf = t => String(t || "").split(/[^\p{L}\p{N}]+/u).map(normWord).filter(w => w.length >= 4);

  /* Question-form items ask something the person is expected to answer. In deliberate practice they are the point; arriving
     unasked in discovery they teach nothing, because an unknown answer is a guess (Issue #38). */
  /* 2026-12-10: qquiz joins the list. A generated Quran question is a question like any other, so discovery never hands one to
     someone unasked; the challenges tab asks them on purpose, and review asks them again when they are due. */
  const ASK_TYPES = ["quiz", "truefalse", "flashcard", "puzzle", "qquiz"];
  /* why an item is excluded, or null when it may be shown. The order is the pipeline's order (stages 1 to 4). */
  function blocked(it, p, ctx){
    /* 1. publication and content policy */
    if (!isContentPublishable(it, {mode: "discover"})) return "not-published";
    /* 1b. knowledge-first discovery: never hand someone a question they cannot answer. Browse lists keep every published
       type, and ctx.asked is the door for a surface that deliberately asks. Nothing in the app sets ctx.asked today: the
       review queue, the library and a path are their own code paths and never reach this function. The branch is kept so
       that a future caller cannot quietly reintroduce questions into discovery, and the suite exercises it directly. */
    if (!ctx.asked && ctx.mode !== "browse" && ASK_TYPES.includes(it.type)) return "question-form";
    /* 2. interests are a hard filter on the category; secondary tags never widen it */
    if (!Array.isArray(p.interests) || !p.interests.length) return "no-interests";
    if (!p.interests.includes(it.category)) return "outside-interests";
    /* a clip carries its own subject: enabling the video format does not enable every subject the format can hold, and a
       clip nobody could place is never recommended automatically (Phase 0 acceptance check). The Videos tab passes
       recommend:false so the catalogue still lists what the person can open by hand. */
    const vs = videoSubject(it);
    if (it.type === "video" && !vs && ctx.recommend !== false) return "unknown-subject";
    if (vs && !p.interests.includes(vs)) return "outside-subject";
    if (vs && (p.hidden || []).includes(vs)) return "hidden-subject";
    const sp = specialized(it); if (sp && !p.interests.includes(sp)) return "outside-interests";
    if ((p.hidden || []).includes(it.category) || (sp && (p.hidden || []).includes(sp))) return "hidden-topic";
    if ((p.no || []).includes(it.id)) return "not-interested";
    /* 3. the person's own filters */
    if (ctx.only && it.category !== ctx.only) return "filter";
    if (Array.isArray(ctx.role) && ctx.role.length && !roleTagsOf(it).tags.some(t => ctx.role.includes(t))) return "role-filter";
    if (it.type === "video" && ctx.online === false) return "offline";
    const b = BUDGET[ctx.minutes]; if (b){ const d = dur(it); if (d === null) return "unknown-duration"; if (d > b * SLACK) return "too-long"; }
    if (ctx.intent === "watch" && it.type !== "video") return "not-a-video";
    /* 4. consumption history and knowledge */
    if ((ctx.exclude || []).includes(it.id)) return "already-in-session";
    const rec = historyOf(ctx, it.id);
    if (rec){
      if (isConsumed(rec, it)) return "consumed";
      /* unfinished long-form items come back only through the resume path (and in browse lists); other unfinished items may be offered again */
      if (isResumable(rec, it)){ if (ctx.mode !== "browse" && !ctx.resume) return "in-progress"; }
      else if (ctx.mode !== "browse" && rec.st && !UNFINISHED.includes(rec.st)) return "already-seen";
    }
    const known = ctx.known; if (known && known.size && knowledgeOf(it).every(k => known.has(k))) return "known-information";
    return null;
  }
  /* unfinished articles and videos that pass every stage (interests, filters, knowledge), most recently touched first */
  function resumable(items, profile, ctx){
    const p = profile || {}, c = Object.assign({}, ctx || {}, {resume: true, mode: "set"}), h = c.history || {};
    return (items || []).filter(it => isResumable(h[it.id], it) && !blocked(it, p, c)).sort((a, b) => (h[b.id].l || 0) - (h[a.id].l || 0) || (a.id < b.id ? -1 : 1));
  }
  /* how many items each stage removed: lets the screen say honestly why nothing is left */
  function eligibility(items, profile, ctx){
    const p = profile || {}, c = ctx || {}, out = {ok: 0};
    for (const it of items || []){ const r = blocked(it, p, c) || "ok"; out[r] = (out[r] || 0) + 1; }
    return out;
  }
  /* role and goal relevance: a bounded nudge, never more than a strong topic preference, and none when relaxing */
  function roleBoost(it, ctx){
    if (!Array.isArray(ctx.roles) || !ctx.roles.length || ctx.intent === "relax") return 0;
    const r = roleTagsOf(it), f = r.derived ? 0.5 : 1;
    let s = 0; for (const x of ctx.roles) if (r.tags.includes(x.tag)) s += (x.w || 1) * 0.5 * f;
    if (Array.isArray(ctx.goalWords) && ctx.goalWords.length){ const w = new Set(wordsOf([it.title, (it.tags || []).join(" ")].join(" "))); if (ctx.goalWords.some(g => w.has(g))) s += 0.3; }
    return Math.min(0.8, s);
  }
  function score(it, p, ctx){
    let s = 1;
    s += roleBoost(it, ctx);
    s += clamp((p.cats || {})[it.category] || 0, -3, 3) * 0.4;
    s += clamp((it.tags || []).reduce((a, t) => a + ((p.tags || {})[t] || 0), 0), -3, 3) * 0.35;
    if (ctx.intent && INTENT[ctx.intent]) s *= INTENT[ctx.intent][it.type] ?? 0.5;
    s -= Math.abs((it.difficulty || 1) - (p.level || 2)) * 0.3;
    /* only "browse" lists can hold an item that was on screen before (never one that was consumed): it goes lower */
    const h = historyOf(ctx, it.id);
    if (!h) s += 0.6; else s -= 0.5;
    if (ctx.calm){ if (["ayah", "dhikr", "hadith", "fact"].includes(it.type)) s += 0.4; if (it.difficulty === 3 || it.type === "code") s -= 0.6; }
    if (isVerified(it)) s += 0.15;
    return s + hash01(ctx.seed || 1, it.id) * 0.5;
  }
  function rank(items, profile, ctx){
    const p = profile || {}, c = ctx || {};
    return (items || []).filter(it => !blocked(it, p, c)).map(it => ({it, s: score(it, p, c)})).sort((a, b) => b.s - a.s || (a.it.id < b.it.id ? -1 : 1));
  }
  /* one finite collection: best items first, with variety (no two neighbours from the same topic, at most a third of
     the set from one topic or one format) unless the person filtered to a single topic, and no two items that share a
     knowledge key. With a time chosen, the set is
     filled until the estimated durations add up to that time (never more than 10% over); without one, SET_SIZE items. */
  function collection(items, profile, ctx, n){
    const c = ctx || {}, budget = n ? 0 : (BUDGET[c.minutes] || 0), size = n || (budget ? MAX_ITEMS : SET_SIZE[0]);
    const ranked = rank(items, profile, c), out = [], cat = {}, typ = {}, kn = new Set();
    let total = 0;
    const capOf = k => Math.max(1, Math.floor((budget ? Math.max(3, Math.min(size, Math.round(budget / 90))) : size) / 3));
    const full = () => out.length >= size || (budget && total >= budget);
    for (const pass of [0, 1]) for (const {it} of ranked){
      if (full()) break; if (out.includes(it)) continue;
      /* never two items of one set that teach the same thing (a lesson and the question that checks it) */
      const ks = knowledgeOf(it); if (ks.some(k => kn.has(k))) continue;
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
      out.splice(at, 0, it); total += d; cat[it.category] = (cat[it.category] || 0) + 1; typ[it.type] = (typ[it.type] || 0) + 1; ks.forEach(k => kn.add(k));
    }
    return out;
  }
  /* estimated seconds of a set (unknown durations count as unknown, not as a guess) */
  const setSeconds = items => items.reduce((a, it) => a + (dur(it) || 0), 0);
  /* plain reasons the person can read ("why this?") */
  function explain(it, profile, ctx){
    const p = profile || {}, c = ctx || {}, r = [], h = historyOf(c, it.id);
    if ((p.interests || []).includes(it.category)) r.push({ar: "من اهتماماتك", en: "One of your interests"});
    const rt = roleTagsOf(it).tags, roles = (c.roles || []).filter(x => rt.includes(x.tag) && x.name);
    if (roles.length && c.intent !== "relax") r.push({ar: `مناسب لدورك: ${roles.slice(0, 2).map(x => x.name).join("، ")}`, en: `Fits your role: ${roles.slice(0, 2).map(x => x.name).join(", ")}`});
    const liked = (it.tags || []).filter(t => ((p.tags || {})[t] || 0) > 0); if (liked.length) r.push({ar: `قلت «عايز زي ده» لحاجات عن ${liked.slice(0, 2).join("، ")}`, en: `You asked for more about ${liked.slice(0, 2).join(", ")}`});
    if (((p.cats || {})[it.category] || 0) > 0) r.push({ar: "طلبت حاجات أكتر من الموضوع ده", en: "You asked for more of this topic"});
    if (BUDGET[c.minutes] && dur(it)) r.push({ar: `يخلص في حدود ${c.minutes === 1 ? "دقيقة" : c.minutes <= 10 ? c.minutes + " دقايق" : c.minutes + " دقيقة"}`, en: `Fits in ${c.minutes} min`});
    if (c.intent && INTENT[c.intent] && (INTENT[c.intent][it.type] || 0) >= 1.1) r.push({ar: "مناسب للي اخترته", en: "Matches what you picked"});
    if (!h) r.push({ar: "جديد عليك: ما ظهرلكش قبل كده، ومعلومته مش مكررة من حاجة شفتها", en: "New to you: not shown before, and it doesn't repeat something you've already seen"}); else if (h.st === "seen") r.push({ar: "ظهرلك قبل كده في قائمة بس ما فتحتهوش", en: "It was in a list before, but you didn't open it"});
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
  const api = {rank, collection, resumable, isResumable, bookmarkOnly, specialized, specialistGuidance, humanReviewed, SPECIALIST, videoSubject, clipReviewed, SUBJECT_OF_TOPIC, UNFINISHED, READ_PCT, READ_DWELL, WATCH_FRAC, explain, feedback, review, blocked, eligibility, score, isContentPublishable, videoAllowed, VIDEO_POLICY, isVerified, setSeconds, BUDGET, SET_SIZE, INTENT, BOX_DAYS, ISLAMIC, hash01,
    isConsumed, libraryState, wholeOnCard, knowledgeOf, roleTagsOf, ROLE_TAGS, CAT_ROLES, wordsOf};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiExplore = api;
})(typeof window !== "undefined" ? window : globalThis);
