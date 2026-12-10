/* Shared rules for Hayati content tools (no dependencies). Documented in docs/evolution-3.1/CONTENT_ARCHITECTURE.md. */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ENGINE = createRequire(import.meta.url)("../../js/explore-engine.js");
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const DIR = join(ROOT, "content");
export const SCHEMA_VERSION = 2;
export const TYPES = ["fact", "article", "quiz", "truefalse", "flashcard", "puzzle", "code", "video", "interactive", "series"];
export const CATEGORIES = ["programming", "tech", "arabic", "science", "health", "history", "geography", "general", "personal", "finance", "logic", "language", "video", "islam", "family", "career"];
/* Hayati 3.2: the life roles an item can serve (optional roleTags), the same list as ROLE_TAGS in js/explore-engine.js (checked) */
export const ROLE_TAGS = ["self", "worshipper", "spouse", "parent", "child", "family", "friend", "worker", "learner", "community"];
/* stable knowledge ids: two items that teach the same thing share one, so the app never recommends that information twice */
const KEY = /^[a-z0-9][a-z0-9:._-]{1,60}$/;
export const VERIFY = ["editorial-unreviewed", "editorial-checked", "needs-review", "curated", "rejected"];
/* publication lifecycle: draft → review → approved → published → (archived); rejected ends in content/archive/.
   Only "published" and "archived" may sit inside a shipped package; the others live in content/drafts or content/review. */
export const PUBLICATION = ["draft", "review", "approved", "published", "archived", "rejected"];
export const SHIPPED = ["published", "archived"];
export const WIDGETS = ["pointer", "stack", "sort", "binary", "irab", "timeline"];
/* video policy v2: the approved sources, the review checks and the vocabularies live in content/video-policy.json */
export const VIDEO_POLICY = JSON.parse(readFileSync(join(DIR, "video-policy.json"), "utf8"));
export const VIDEO_TOPICS = VIDEO_POLICY.topics;
/* long-form series (issue #36, Phase B): the tracks, the editorial boundary, the completeness labels and the owner-approval
   rule live in content/series-policy.json; this file enforces them, js/explore-engine.js mirrors the parts the app needs */
export const SERIES_POLICY = JSON.parse(readFileSync(join(DIR, "series-policy.json"), "utf8"));
export const SERIES_TRACKS = SERIES_POLICY.tracks.map(t => t.id);
/* مكاني is a centre's channel, not one person's, so a clip is attributed to Dr Abdulrahman Thaker Al-Hashimi only where
   its own title names him. The listing the collector reads carries an id, a title and a length and nothing else, so the
   title is the only field there is to read; a clip whose title names nobody is held, never approved. If a description ever
   becomes available without an extra request per clip, this is the function that widens. */
export const ATTRIBUTION_SOURCE = "abdulrahman-thaker";
const THAKER = /عبد\s*الرحمن\s*ذاكر|ذاكر\s*الهاشمي|Abdulrahman\s*Thaker/i;
export function attributionOf(title){
  const names = THAKER.test(String(title || ""));
  return { basis: "title", attributed: names, held: !names };
}
export function attributionRefusal(it){
  const v = (it && it.video) || {};
  if (v.speaker !== ATTRIBUTION_SOURCE || !SHIPPED.includes(it.publicationStatus)) return null;
  return attributionOf(it.title).held ? "مكاني clip whose title names nobody: hold it for attribution, do not publish it" : null;
}


/* ---------- long-form series (issue #36, Phase B) ----------
   A series is a complete ordered set of long lectures from one verified source. It is published only after the owner
   approved it as a whole or named its scholar, it plays nothing inside the app (every lesson is an external
   link), and the completeness label has to be earned: "complete" is refused when the source is still adding lessons. */
export const SERIES_COMPLETENESS = Object.keys(SERIES_POLICY.completeness);
export const SERIES_LEVELS = SERIES_POLICY.levels;
export const SERIES_EXCLUDED = SERIES_POLICY.editorialBoundary.excludedTerms;
const SERIES_CHECKS = SERIES_POLICY.review.courseChecks.map(c => c.id);
/* the owner's editorial boundary, checked on what a person would read: the title, the summary, the playlist title and
   every lesson title. A hit is refused unless the owner cleared that exact series in writing. */
export function seriesBoundaryHits(it){
  const x = (it && it.series) || {};
  const hay = [it && it.title, it && it.summary, x.playlistTitle].concat((x.lessons || []).map(l => l && l.title)).filter(Boolean).join(" | ");
  return SERIES_EXCLUDED.filter(t => hay.includes(t));
}
export function seriesRefusal(it){
  if (!it || it.type !== "series") return null;
  const x = it.series || {};
  if (!SHIPPED.includes(it.publicationStatus)) return null;   // a candidate in the review queue is not published
  if (x.reviewStatus !== "approved") return "a series is published only on the owner's authorization for its scholar";
  /* the owner's standing rule (2026-12-10): naming a scholar is the decision. The record carries his words and the date;
     nothing is put to him for approval and no review state is claimed. */
  const a = x.authorization || {};
  if (!str(a.by, 2, 80) || !ISO.test(a.at || "")) return "a published series records the owner's authorization: who and when";
  if (!Array.isArray(a.words) || !a.words.length || !a.words.every(w => str(w, 5, 400))) return "a published series carries the owner's own words as the source of the authorization";
  const hits = seriesBoundaryHits(it);
  if (hits.length && !(it.series.editorialException && str(it.series.editorialException.note, 20, 400) && it.series.editorialException.clearedBy === "owner")) return "outside the editorial boundary: " + hits.join(", ");
  return null;
}

const VIDEO_CHECKS = Object.keys(VIDEO_POLICY.requiredChecks), REVIEW_STATES = ["pending", "approved", "rejected"];
const ISO = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z0-9]+(-[a-z0-9_]+)+$/;
/* religious text is never authored in editorial content (AGENTS rule 5); videos are exempt (they are references, not text) */
export const RELIGIOUS = [/[﴿﴾]/, /قال (الله )?تعالى/, /صلى الله عليه وسلم|ﷺ/, /قال رسول الله/, /رضي الله عن/, /\bhadith\b/i, /\bsurah\b/i];
export const norm = t => String(t || "").toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
export const grams = t => { const w = norm(t).split(" "), s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w.slice(i, i + 3).join(" ")); return s; };
export const jacc = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
export const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 16);
const str = (v, min = 1, max = 1e5) => typeof v === "string" && v.trim().length >= min && v.length <= max;
export const textOf = it => [it.title, it.summary, it.body, it.quiz && it.quiz.q, it.quiz && it.quiz.explain, it.quiz && (it.quiz.options || []).join(" "), it.tf && it.tf.statement, it.tf && it.tf.explain,
  it.card && it.card.front, it.card && it.card.back, it.puzzle && it.puzzle.q, it.puzzle && it.puzzle.answer, it.puzzle && it.puzzle.explain, it.code && it.code.q, it.code && it.code.explain, it.widget && JSON.stringify(it.widget)].filter(Boolean).join(" ");

export function checkItem(it, where, err, { shipped = true } = {}){
  const e = m => err(`${where} ${it && it.id || "?"}: ${m}`);
  if (!it || typeof it !== "object") return e("not an object");
  if (it.type === "video" ? it.id !== "vid-" + ((it.video || {}).youtube || "") : !ID.test(it.id || "")) e(it.type === "video" ? "a video id is vid-<youtube id> (saves and the calm round already use it)" : "id must be kebab-case with a category prefix");
  if (!TYPES.includes(it.type)) e("bad type " + it.type);
  if (!CATEGORIES.includes(it.category)) e("bad category " + it.category);
  if (!str(it.title, 3, 140)) e("title 3-140 chars");
  if (!str(it.summary, it.type === "video" ? 0 : 10, 260) && it.type !== "video") e("summary 10-260 chars");
  if (!Array.isArray(it.tags) || !it.tags.length || it.tags.some(t => !str(t, 1, 30))) e("tags: 1+ short strings");
  if (!["ar", "en"].includes(it.language)) e("language ar|en");
  if (![1, 2, 3].includes(it.difficulty)) e("difficulty 1|2|3");
  const d = it.estimatedDuration;
  if (it.type === "video" ? !(d === null || (Number.isInteger(d) && d > 0 && d <= 3600)) : it.type === "series" ? !(Number.isInteger(d) && d > 0 && d <= SERIES_POLICY.duration.maxSeriesSeconds) : !(Number.isInteger(d) && d >= 10 && d <= 1800)) e(it.type === "video" ? "estimatedDuration: real seconds or null when unknown (never a guess)" : it.type === "series" ? `estimatedDuration: the whole series in seconds (1-${SERIES_POLICY.duration.maxSeriesSeconds})` : "estimatedDuration: whole seconds 10-1800");
  if (!str(it.source, 3, 300)) e("source required");
  if (!str(it.author, 2, 80)) e("author required");
  if (!str(it.license, 3, 160)) e("license required");
  if (!VERIFY.includes(it.verificationStatus)) e("bad verificationStatus " + it.verificationStatus);
  if (!PUBLICATION.includes(it.publicationStatus)) e("bad publicationStatus " + it.publicationStatus);
  else if (shipped && !SHIPPED.includes(it.publicationStatus)) e(`publicationStatus "${it.publicationStatus}" cannot ship in a package (only published or archived); keep it in content/drafts or content/review`);
  if (shipped && it.publicationStatus === "published" && ["needs-review", "rejected"].includes(it.verificationStatus)) e("a needs-review or rejected item cannot be published");
  if (it.verificationStatus === "editorial-checked" && !(it.review && str(it.review.by, 2, 80) && ISO.test(it.review.date || "") && str(it.review.evidence, 5, 400))) e("editorial-checked needs review {by, date, evidence}: a human checked every claim against the source");
  if (it.publicationStatus === "published" && !ISO.test(it.publishedAt || "")) e("published items need publishedAt");
  if (it.publishedAt && !ISO.test(it.publishedAt)) e("publishedAt YYYY-MM-DD");
  if (!ISO.test(it.updatedAt || "") || (it.publishedAt && it.updatedAt < it.publishedAt)) e("updatedAt YYYY-MM-DD, not before publishedAt");
  if (!Array.isArray(it.relatedItems)) e("relatedItems must be an array");
  if (typeof it.offlineAvailable !== "boolean") e("offlineAvailable boolean");
  const needBody = ["fact", "article"].includes(it.type);
  if (needBody && !str(it.body, 40, it.type === "article" ? 9000 : 1600)) e(`body required (${it.type === "article" ? "40-9000" : "40-1600"} chars)`);
  if (it.type === "article" && (it.body || "").split(/\n\n/).length < 3) e("an article has at least 3 paragraphs (blank line between)");
  const mcq = (o, label) => { if (!o || !str(o.q, 5, 600)) return e(label + ".q required"); if (!Array.isArray(o.options) || o.options.length < 2 || o.options.length > 5 || o.options.some(x => !str(x, 1, 200))) e(label + ".options: 2-5 strings");
    else if (new Set(o.options.map(norm)).size !== o.options.length) e(label + ".options repeat"); if (!Number.isInteger(o.answer) || o.answer < 0 || o.answer >= (o.options || []).length) e(label + ".answer index out of range"); if (!str(o.explain, 10, 900)) e(label + ".explain required"); };
  if (it.type === "quiz") mcq(it.quiz, "quiz");
  if (it.type === "code"){ if (!it.code || !str(it.code.snippet, 5, 1800) || !str(it.code.lang, 1, 20)) e("code.lang and code.snippet required"); else mcq(it.code, "code"); }
  if (it.type === "truefalse" && (!it.tf || !str(it.tf.statement, 8, 400) || typeof it.tf.answer !== "boolean" || !str(it.tf.explain, 10, 900))) e("tf.statement, tf.answer (boolean), tf.explain required");
  if (it.type === "flashcard" && (!it.card || !str(it.card.front, 2, 300) || !str(it.card.back, 2, 700))) e("card.front and card.back required");
  if (it.type === "puzzle" && (!it.puzzle || !str(it.puzzle.q, 8, 800) || !str(it.puzzle.answer, 1, 300) || !str(it.puzzle.explain, 5, 900))) e("puzzle.q, puzzle.answer, puzzle.explain required");
  if (it.type === "interactive" && (!it.widget || !WIDGETS.includes(it.widget.kind))) e("interactive items need widget.kind in " + WIDGETS.join("|"));
  if (it.type === "video"){
    const v = it.video || {};
    if (!/^[\w-]{11}$/.test(v.youtube || "") || !str(v.channel, 2, 120)) e("video.youtube (11-char id) and video.channel required");
    if (!ISO.test(v.checkedAt || "")) e("video.checkedAt: the day availability and embedding were last checked");
    if (it.offlineAvailable) e("a video is online-only (offlineAvailable must be false)");
    const src = VIDEO_POLICY.sources.find(x => x.id === v.speaker);
    if (!src) e("video.speaker must be one of the approved sources: " + VIDEO_POLICY.sources.map(x => x.id).join("|"));
    else if (!src.channels.some(c => c.id === v.channelId)) e(`video.channelId must be one of ${src.id}'s verified channels`);
    /* the attribution rule for مكاني, applied where publication is decided rather than in someone's reading of a list */
    const attrNo = attributionRefusal(it); if (attrNo) e(attrNo);
    if (v.sourceUrl !== `https://www.youtube.com/watch?v=${v.youtube}`) e("video.sourceUrl must be the clip's watch URL");
    const { min, max, preferredMax } = VIDEO_POLICY.duration;
    if (!Number.isInteger(v.durationSeconds) || v.durationSeconds < min || v.durationSeconds > max) e(`video.durationSeconds: measured seconds, ${min}-${max}`);
    else if (it.estimatedDuration !== v.durationSeconds) e("estimatedDuration must equal video.durationSeconds");
    if (!Array.isArray(v.topics) || !v.topics.length || !v.topics.every(t => VIDEO_TOPICS.includes(t)) || v.topic !== v.topics[0]) e("video.topics: 1+ of " + VIDEO_TOPICS.join("|") + ", and video.topic = topics[0]");
    if (!Array.isArray(v.roleTags) || !v.roleTags.every(t => VIDEO_POLICY.roleTags.includes(t))) e("video.roleTags: any of " + VIDEO_POLICY.roleTags.join("|"));
    if (v.start != null || v.end != null) e("excerpts (video.start/end) are not allowed: the player cannot keep playback inside the segment");
    if (!REVIEW_STATES.includes(v.reviewStatus)) e("video.reviewStatus: pending | approved | rejected");
    const live = ["published", "approved"].includes(it.publicationStatus);
    if (v.reviewStatus === "approved"){
      /* the owner's trusted authorization (2026-12-09): these three sources only, automated checks recorded, and
         nothing claiming the clip was watched. Every other source keeps the full per-clip record. */
      const ts = (VIDEO_POLICY.approval || {}).trustedSource || {}, trusted = v.reviewMethod === "trusted";
      if (trusted){
        if (!(ts.scope || []).includes(v.speaker)) e("video.reviewMethod trusted is allowed only for the sources the owner named on 2026-12-09: " + (ts.scope || []).join("|"));
        const t = v.trustedSourceApproval || {};
        const missT = (ts.automatedChecks || []).filter(k => !t.checks || t.checks[k] !== true);
        if (missT.length) e("trusted approval without the automated check: " + missT.join(", "));
        if (t.authorizedAt !== ts.authorizedAt) e("trustedSourceApproval.authorizedAt must be the owner's authorization date, " + ts.authorizedAt);
        if (t.viewingPerformed !== false) e("a trusted approval must record viewingPerformed false: nobody watched this clip, and the record has to say so");
        if (!str(t.note, 10, 400)) e("trustedSourceApproval.note: why this clip fits the source's approved subjects");
        const claimed = VIDEO_CHECKS.filter(k => v[k] === true); if (claimed.length) e("a trusted clip may not claim a viewing check: " + claimed.join(", "));
        if (!ISO.test(v.reviewedAt || "") || !str(v.reviewedBy, 2, 80)) e("an approved video needs video.reviewedAt (date) and video.reviewedBy (who approved it)");
      } else {
        const miss = VIDEO_CHECKS.filter(k => v[k] !== true); if (miss.length) e("approved video without every check recorded as true: " + miss.join(", "));
        if (!ISO.test(v.reviewedAt || "") || !str(v.reviewedBy, 2, 80)) e("approved video needs video.reviewedAt (date) and video.reviewedBy (the person who watched it)");
        const attested = v.reviewMethod === "owner-attested" && v.reviewedBy === "owner" && v.attestedAt && v.attestedBasis;
        if (!attested && v.reviewMethod !== "review-page") e("video.reviewMethod must be review-page (policy v3): every check ticked for this clip on tools/review/videos.html. A batch statement is not an individual audiovisual review, so that clip stays pending (only the owner-attested clips he re-confirmed himself on 2026-12-05 are exempt)");
        if (!attested && v.endedSeen !== true) e("video.endedSeen must be true (policy v3): the review page confirms the clip played to its end, so the outro was reviewed too");
      }
      if (v.durationSeconds > preferredMax && !str(v.reviewNote, 10, 400)) e(`a clip over ${preferredMax} s needs video.reviewNote saying why the length is worth it`);
    } else if (live) e("only a clip with reviewStatus approved can be published: unknown is never approved");
  }
  if (it.type === "series"){
    const x = it.series || {}, src = VIDEO_POLICY.sources.find(s => s.id === x.sourceId);
    if (!SERIES_TRACKS.includes(x.track)) e("series.track must be one of " + SERIES_TRACKS.join("|"));
    if (!SERIES_LEVELS.includes(x.level) || it.difficulty !== { beginner: 1, intermediate: 2, advanced: 3 }[x.level]) e("series.level (beginner|intermediate|advanced) and difficulty must agree");
    if (!SERIES_COMPLETENESS.includes(x.completeness) || !str(x.completenessNote, 20, 400)) e("series.completeness (complete|ongoing|partial) and the note that earns it are required");
    if (!src) e("series.sourceId must be a source in content/video-policy.json: " + VIDEO_POLICY.sources.map(s => s.id).join("|"));
    else if (!src.channels.some(c => c.id === x.channelId)) e(`series.channelId must be one of ${x.sourceId}'s verified channels`);
    if (!/^PL[\w-]{10,}$/.test(x.playlistId || "") || x.playlistUrl !== `https://www.youtube.com/playlist?list=${x.playlistId}`) e("series.playlistId and series.playlistUrl (the channel's own playlist) are required");
    if (!str(x.playlistTitle, 2, 200)) e("series.playlistTitle: the playlist's own title, as the source published it");
    /* the attribution rule for مكاني, which is a centre's channel and not one person's: the series may only be filed under
       him where the playlist's own title names him */
    const a = x.attribution || {};
    if (!str(a.evidence, 20, 400)) e("series.attribution.evidence: how the speaker in this series was identified");
    if (x.sourceId === ATTRIBUTION_SOURCE && !(a.basis === "playlist-title" && THAKER.test(x.playlistTitle || ""))) e("a مكاني series is filed under Dr Abdulrahman Thaker Al-Hashimi only where the playlist's own title names him");
    const L = Array.isArray(x.lessons) ? x.lessons : [], { minLessonSeconds, maxLessonSeconds } = SERIES_POLICY.duration;
    if (!L.length) e("series.lessons: the ordered lesson list is the point of a series");
    if (L.some((l, i) => !l || l.n !== i + 1 || !/^[\w-]{11}$/.test(l.youtube || "") || !str(l.title, 2, 200) || !Number.isInteger(l.seconds) || l.seconds < minLessonSeconds || l.seconds > maxLessonSeconds || l.watchUrl !== `https://www.youtube.com/watch?v=${l.youtube}`)) e(`series.lessons: every lesson needs n = its place (1, 2, 3…), an 11-char youtube id, a title, its length in ${minLessonSeconds}-${maxLessonSeconds} s and the watch URL that matches the id`);
    else {
      if (new Set(L.map(l => l.youtube)).size !== L.length) e("series.lessons: the same video is listed twice");
      const total = L.reduce((n, l) => n + l.seconds, 0);
      if (x.lessonCount !== L.length) e("series.lessonCount must equal the number of lessons");
      if (x.totalSeconds !== total || it.estimatedDuration !== total) e("series.totalSeconds and estimatedDuration must be the sum of the lesson lengths, not an estimate");
    }
    if (x.completeness === "complete" && !(L.length >= 1)) e("a complete series still needs its lessons");
    if (it.offlineAvailable) e("a series is online-only (offlineAvailable must be false)");
    if (!REVIEW_STATES.includes(x.reviewStatus)) e("series.reviewStatus: pending | approved | rejected");
    const v = x.verification || {};
    if (!ISO.test(v.checkedAt || "") || !str(v.method, 30, 600)) e("series.verification: checkedAt (date) and the method that verified the listing are required");
    if (v.lessonsAnswered !== L.length) e("series.verification.lessonsAnswered must be the number of lessons that answered their own record");
    if (!["unverified", "verified"].includes(v.playback)) e("series.verification.playback: unverified | verified (nothing here plays inside the app)");
    if (v.playback === "verified") e("no series playback has been verified: every lesson is an external link until the owner approves a long-form playback policy");
    if (!str(v.notVerified, 20, 600)) e("series.verification.notVerified: say plainly what was not checked");
    const no = seriesRefusal(it); if (no) e(no);
    if (SHIPPED.includes(it.publicationStatus) && it.verificationStatus !== "curated") e("a published series is curated: its source and its lesson list were verified");
  }
  /* 3.2: optional role tags, knowledge ids and declared distinctness (the targets of distinctFrom are checked in loadAll) */
  if (it.roleTags !== undefined && (!Array.isArray(it.roleTags) || !it.roleTags.length || !it.roleTags.every(t => ROLE_TAGS.includes(t)) || new Set(it.roleTags).size !== it.roleTags.length)) e("roleTags: 1+ distinct of " + ROLE_TAGS.join("|"));
  if (it.knowledge !== undefined && (!Array.isArray(it.knowledge) || !it.knowledge.length || it.knowledge.length > 12 || !it.knowledge.every(k => typeof k === "string" && KEY.test(k)) || new Set(it.knowledge).size !== it.knowledge.length)) e("knowledge: 1-12 distinct ids (lowercase letters, digits, : . _ -)");
  if (it.distinctFrom !== undefined && (!Array.isArray(it.distinctFrom) || !it.distinctFrom.every(x => typeof x === "string" && x !== it.id))) e("distinctFrom: ids of other items");
  if (it.path && (!ID.test(it.path.id || "") || !Number.isInteger(it.path.order) || it.path.order < 1)) e("path.id and path.order (1+) required");
  /* 3.2: specialised content cannot sit in a general category (strict interests filter on the category) */
  { const sp = ENGINE.specialized(it); if (sp) e(`this is ${sp} content (code, a code widget, programming tags or a language in the title) filed under "${it.category}": set category to "${sp}" so strict interests keep it away from people who did not choose it`); }
  if (!["video", "series"].includes(it.type) && RELIGIOUS.some(re => re.test(textOf(it)))) e("religious quotation in editorial content: religious text must come from the verified datasets, never from a package");
}

const readJSON = (f, err) => { try { return { raw: readFileSync(f, "utf8"), data: JSON.parse(readFileSync(f, "utf8")) }; } catch (x){ err(`${f.replace(ROOT, "")}: invalid JSON (${x.message})`); return null; } };

/* load and check every shipped package, every path file and (leniently) drafts and review files */
export function loadAll(){
  const errors = [], warn = [], err = m => errors.push(m);
  const PK = join(DIR, "packages"), items = [], byId = new Map(), packages = [];
  if (!existsSync(PK)) err("content/packages missing");
  else for (const f of readdirSync(PK).filter(f => f.endsWith(".json")).sort()){
    const r = readJSON(join(PK, f), err); if (!r) continue; const p = r.data, id = f.replace(/\.json$/, "");
    if (!p || p.id !== id || !Array.isArray(p.items) || p.schemaVersion !== SCHEMA_VERSION || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(p.version || "")) { err(`packages/${f}: needs {id:"${id}", version:"YYYY-MM-DD.N", schemaVersion:${SCHEMA_VERSION}, items:[]}`); continue; }
    p.items.forEach(it => { checkItem(it, "packages/" + f, err); if (it && it.id){ if (byId.has(it.id)) err(`${f} ${it.id}: duplicate id (also in ${byId.get(it.id).f})`); byId.set(it.id, { it, f }); items.push(Object.assign({ _pkg: id }, it)); } });
    packages.push({ id, file: "content/packages/" + f, version: p.version, raw: r.raw, itemsHash: sha(JSON.stringify(p.items)), count: p.items.length, title: p.title || null });
  }
  for (const it of items) for (const rel of it.relatedItems || []) if (!byId.has(rel)) err(`${it.id}: relatedItems points to unknown id ${rel}`);
  /* duplicates: same title, or near-identical text (3-word shingles); videos: the same youtube id twice */
  const seenT = new Map(), seenV = new Map(), live = items.filter(it => it.publicationStatus === "published"), g = live.filter(it => it.type !== "video").map(it => [it, grams(textOf(it))]);
  for (const it of live){ const t = norm(it.title) + "|" + it.type; if (seenT.has(t)) err(`${it.id}: same title as ${seenT.get(t)}`); else seenT.set(t, it.id);
    if (it.type === "video"){ const v = it.video.youtube; if (seenV.has(v)) err(`${it.id}: same video as ${seenV.get(v)}`); else seenV.set(v, it.id); } }
  const dups = [];
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++){ const s = jacc(g[i][1], g[j][1]); if (s > 0.6){ err(`${g[i][0].id} and ${g[j][0].id}: near-duplicate text (${s.toFixed(2)})`); dups.push([g[i][0].id, g[j][0].id, s]); } }
  /* 3.2 semantic duplicates: the same information in other words, another format (fact and quiz) or another language.
     Every flagged pair must either share a knowledge id (the app then treats the information as one) or declare
     distinctFrom (an editor says each teaches something the other does not). See KNOWN_LIMITATIONS for what this misses. */
  for (const it of items) for (const x of it.distinctFrom || []) if (!byId.has(x)) err(`${it.id}: distinctFrom points to unknown id ${x}`);
  const semantic = semanticPairs(live.filter(it => it.type !== "video"));
  for (const p of semantic) if (!p.resolved) err(`${p.a.id} and ${p.b.id}: possible semantic duplicate (${p.why}): give both the same knowledge id if they teach the same thing, or list each other in distinctFrom if each adds something new`);
  const audit = knowledgeAudit(live);
  for (const p of audit) (p.score >= AUDIT_ERROR ? err : m => warn.push(m))(`${p.a.id} and ${p.b.id}: may teach the same thing (${p.why}): give both the same knowledge id, or list each other in distinctFrom if each adds something new`);
  /* videos: the same clip under another id (a re-upload) or the same title from two channels */
  { const vids = live.filter(it => it.type === "video"), key = it => norm(it.title) + "|" + (it.video && it.video.durationSeconds);
    const m = new Map(); for (const it of vids){ const k = key(it); if (m.has(k)) err(`${it.id}: the same clip as ${m.get(k)} (same title and length): publish one copy`); else m.set(k, it.id); } }
  /* learning paths */
  const paths = [], pathFiles = [], PD = join(DIR, "paths");
  if (existsSync(PD)) for (const f of readdirSync(PD).filter(f => f.endsWith(".json")).sort()){
    const r = readJSON(join(PD, f), err); if (!r) continue; if (!Array.isArray(r.data)){ err(`paths/${f}: must be an array`); continue; }
    paths.push(...r.data); pathFiles.push({ file: "content/paths/" + f, raw: r.raw, count: r.data.length });
  }
  const pids = new Set();
  for (const p of paths){
    if (!ID.test(p.id || "") || pids.has(p.id)) err(`path ${p.id}: bad or repeated id`); pids.add(p.id);
    if (!str(p.title, 3, 80) || !str(p.summary, 10, 300) || !CATEGORIES.includes(p.category)) err(`path ${p.id}: title, summary, category required`);
    if (!Array.isArray(p.items) || p.items.length < 3) err(`path ${p.id}: at least 3 items`);
    (p.items || []).forEach((id, k) => { const x = byId.get(id); if (!x) err(`path ${p.id}: unknown item ${id}`); else { if (!x.it.path || x.it.path.id !== p.id || x.it.path.order !== k + 1) err(`path ${p.id}: item ${id} must carry path {id:"${p.id}", order:${k + 1}}`); if (x.it.publicationStatus !== "published") err(`path ${p.id}: item ${id} is not published`); } });
  }
  for (const it of items) if (it.path && !paths.some(p => p.id === it.path.id)) err(`${it.id}: path ${it.path.id} is not in content/paths/`);
  /* drafts and review: checked as items, never shipped */
  const pending = [];
  for (const sub of ["drafts", "review"]){ const D = join(DIR, sub); if (!existsSync(D)) continue;
    for (const f of readdirSync(D).filter(f => f.endsWith(".json")).sort()){ const r = readJSON(join(D, f), m => warn.push(m)); if (!r || !Array.isArray(r.data)) continue;
      r.data.forEach(it => { if (it && it.type){ checkItem(it, `${sub}/${f}`, m => warn.push(m), { shipped: false }); pending.push({ it, file: `${sub}/${f}` }); } }); } }
  return { errors, warn, items, byId, packages, paths, pathFiles, pending, dups, semantic, audit };
}

/* ---------- semantic duplicate detection (3.2) ----------
   1. Same language: TF-IDF cosine over normalised, lightly stemmed words of every text field (title, summary, body, question,
      options, explanation, card, puzzle). Catches the same fact reworded. A lesson and a question that are linked (relatedItems
      or next to each other in a path) are flagged from a lower score, because a short question shares few words with the
      lesson it tests.
   2. Across languages: words do not match, so two items in different languages that cite the same first source, or share
      the same distinctive numbers and Latin names, are flagged. Translations without a shared source or number are missed. */
export const SEMANTIC_THRESHOLD = 0.35, LINKED_THRESHOLD = 0.2;
const READ_T = ["fact", "article", "interactive"], DO_T = ["quiz", "truefalse", "flashcard", "puzzle", "code"];
const linked = (a, b) => (a.relatedItems || []).includes(b.id) || (b.relatedItems || []).includes(a.id) || !!(a.path && b.path && a.path.id === b.path.id && Math.abs(a.path.order - b.path.order) === 1);
const lessonAndCheck = (a, b) => (READ_T.includes(a.type) && DO_T.includes(b.type)) || (READ_T.includes(b.type) && DO_T.includes(a.type));
const STOP = new Set("في من على الى إلى عن مع هذا هذه ذلك تلك التي الذي الذين هو هي هم ما ماذا لا لم لن أن ان إن كان كانت يكون تكون كل بعض او أو ثم قد لقد حتى عند بين كما مثل أي اي اذا إذا لكن بل غير ليس ولا وهو وهي هل كيف لماذا متى اين أين جدا أكثر اكثر اقل أقل عدد واحد نفس the a an of to in on and or is are was be it this that for with as by at from not no you your".split(" ").map(norm));
const stemW = w => { w = w.replace(/^(وال|بال|كال|فال|لل|ال|و(?=..{3}))/, ""); w = w.replace(/(ات|ون|ين|ها|هم|هن|كم|نا|ية|يه|ه)$/, m => w.length > 4 ? "" : m); return w.replace(/(ing|ed|es|s)$/, m => w.length > 5 ? "" : m); };
const semText = it => [it.title, it.summary, it.body, it.quiz && [it.quiz.q, ...(it.quiz.options || []), it.quiz.explain].join(" "), it.tf && [it.tf.statement, it.tf.explain].join(" "), it.card && [it.card.front, it.card.back].join(" "), it.puzzle && [it.puzzle.q, it.puzzle.answer, it.puzzle.explain].join(" "), it.code && [it.code.q, it.code.explain].join(" ")].filter(Boolean).join(" ");
const semToks = it => norm(semText(it).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))).split(" ").filter(w => w.length > 2 && !STOP.has(w)).map(stemW).filter(w => w.length > 2);
const firstSource = it => norm(String(it.source || "").split(";")[0]).replace(/\b(19|20)\d\d\b/g, "").trim();
const anchors = it => new Set((semText(it).match(/\b(1[5-9]\d\d|20\d\d|\d{3,}[.,]?\d*)\b/g) || []).concat((semText(it).match(/\b[A-Z][a-z]{3,}\b/g) || []).map(w => w.toLowerCase())));
export function semanticPairs(items, threshold = SEMANTIC_THRESHOLD){
  const docs = items.map(it => ({ it, t: semToks(it) })), df = new Map(), N = docs.length || 1;
  docs.forEach(d => new Set(d.t).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  docs.forEach(d => { const m = new Map(); d.t.forEach(w => m.set(w, (m.get(w) || 0) + 1)); let n = 0; for (const [w, c] of m){ const v = (1 + Math.log(c)) * Math.log(N / df.get(w)); m.set(w, v); n += v * v; } d.v = m; d.n = Math.sqrt(n); d.src = firstSource(d.it); d.anc = anchors(d.it); });
  const cos = (a, b) => { let s = 0; const [x, y] = a.v.size < b.v.size ? [a, b] : [b, a]; for (const [w, v] of x.v) if (y.v.has(w)) s += v * y.v.get(w); return s / (a.n * b.n || 1); };
  const keys = it => new Set(Array.isArray(it.knowledge) && it.knowledge.length ? it.knowledge : [it.id]);
  const out = [];
  for (let i = 0; i < docs.length; i++) for (let j = i + 1; j < docs.length; j++){
    const a = docs[i], b = docs[j]; let why = "";
    if (a.it.language === b.it.language){ const c = cos(a, b); if (c >= threshold) why = `similar wording ${c.toFixed(2)}`; else if (c >= LINKED_THRESHOLD && linked(a.it, b.it) && lessonAndCheck(a.it, b.it)) why = `a linked lesson and question ${c.toFixed(2)}`; }
    else if (a.src && a.src === b.src) why = "same source in two languages";
    else { let n = 0; for (const x of a.anc) if (b.anc.has(x)) n++; if (n >= 3) why = `${n} shared numbers and names in two languages`; }
    if (!why) continue;
    const ka = keys(a.it), shared = [...keys(b.it)].some(k => ka.has(k)), declared = (a.it.distinctFrom || []).includes(b.it.id) || (b.it.distinctFrom || []).includes(a.it.id);
    out.push({ a: a.it, b: b.it, why, shared, declared, resolved: shared || declared });
  }
  return out;
}
/* 3.2 knowledge audit: the first pass only fires from 0.35 (0.2 for a linked lesson and question). An item with NO knowledge ids
   counts as its own piece of knowledge, so a reworded copy of it is invisible to the app. For pairs that involve such an
   item, look lower (0.15) when the two share at least two tags (or one tag and the same category in two formats), and look at
   cross-category pairs too. Equivalent items must share a knowledge id; items that merely sit near each other declare distinctFrom. */
export const AUDIT_THRESHOLD = 0.15, AUDIT_ERROR = 0.22;
export function knowledgeAudit(items){
  const live = items.filter(it => it.type !== "video"), out = [];
  for (const p of semanticPairs(live, AUDIT_THRESHOLD - 0.001)){
    if (p.resolved) continue;
    const unkeyed = !(p.a.knowledge && p.a.knowledge.length) || !(p.b.knowledge && p.b.knowledge.length);
    const ta = new Set(p.a.tags || []), tags = (p.b.tags || []).filter(t => ta.has(t));
    const c = parseFloat((p.why.match(/[\d.]+$/) || [0])[0]);
    const sameTopic = tags.length >= 2 || (tags.length >= 1 && p.a.category === p.b.category && p.a.type !== p.b.type) || p.a.category !== p.b.category && c >= 0.2;
    if (unkeyed && sameTopic && c >= AUDIT_THRESHOLD) out.push({ ...p, score: c, why: `${p.why}; ${unkeyed ? "an item has no knowledge id" : ""}${tags.length ? "; shared tags: " + tags.join(",") : ""}` });
  }
  return out;
}
/* the ROLE_TAGS list in the app must match the one here (the engine is plain JS, read as text) */
export function engineRoleTags(){ const m = /const ROLE_TAGS = \[([^\]]*)\]/.exec(readFileSync(join(ROOT, "js/explore-engine.js"), "utf8")); return m ? m[1].split(",").map(x => x.trim().replace(/^"|"$/g, "")).filter(Boolean) : null; }

/* a separately cached index for Today: the short published items (no articles, no videos) and the path list, so Today never loads the library */
export function featuredFrom(items, paths){
  const pool = items.filter(it => it.publicationStatus === "published" && it.verificationStatus !== "needs-review" && !["article", "video", "series"].includes(it.type) && it.estimatedDuration <= 120);
  /* every short published item (.26): Today's two daily discoveries never repeat an item, so a capped index (it was two
     "do" and two "read" items per topic, 54 in all) ran out within a week. Cached with the app and fetched again only when
     the content changes. */
  const pick = pool.sort((a, b) => a.id < b.id ? -1 : 1).map(it => { const { _pkg, ...clean } = it; return clean; });
  const videos = items.filter(it => it.type === "video" && it.publicationStatus === "published" && it.video && it.video.reviewStatus === "approved").length;
  return { videos, items: pick, paths: paths.map(p => ({ id: p.id, title: p.title, summary: p.summary, category: p.category, level: p.level, items: p.items })) };
}
