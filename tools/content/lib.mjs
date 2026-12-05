/* Shared rules for Hayati content tools (no dependencies). Documented in docs/evolution-3.1/CONTENT_ARCHITECTURE.md. */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const DIR = join(ROOT, "content");
export const SCHEMA_VERSION = 2;
export const TYPES = ["fact", "article", "quiz", "truefalse", "flashcard", "puzzle", "code", "video", "interactive"];
export const CATEGORIES = ["programming", "tech", "arabic", "science", "health", "history", "geography", "general", "personal", "finance", "logic", "language", "video", "islam"];
export const VERIFY = ["editorial-unreviewed", "editorial-checked", "needs-review", "curated", "rejected"];
/* publication lifecycle: draft → review → approved → published → (archived); rejected ends in content/archive/.
   Only "published" and "archived" may sit inside a shipped package; the others live in content/drafts or content/review. */
export const PUBLICATION = ["draft", "review", "approved", "published", "archived", "rejected"];
export const SHIPPED = ["published", "archived"];
export const WIDGETS = ["pointer", "stack", "sort", "binary", "irab", "timeline"];
/* video policy v2: the approved sources, the review checks and the vocabularies live in content/video-policy.json */
export const VIDEO_POLICY = JSON.parse(readFileSync(join(DIR, "video-policy.json"), "utf8"));
export const VIDEO_TOPICS = VIDEO_POLICY.topics;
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
  if (it.type === "video" ? !(d === null || (Number.isInteger(d) && d > 0 && d <= 3600)) : !(Number.isInteger(d) && d >= 10 && d <= 1800)) e(it.type === "video" ? "estimatedDuration: real seconds or null when unknown (never a guess)" : "estimatedDuration: whole seconds 10-1800");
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
      const miss = VIDEO_CHECKS.filter(k => v[k] !== true); if (miss.length) e("approved video without every check recorded as true: " + miss.join(", "));
      if (!ISO.test(v.reviewedAt || "") || !str(v.reviewedBy, 2, 80)) e("approved video needs video.reviewedAt (date) and video.reviewedBy (the person who watched it)");
      if (v.durationSeconds > preferredMax && !str(v.reviewNote, 10, 400)) e(`a clip over ${preferredMax} s needs video.reviewNote saying why the length is worth it`);
      if (v.reviewMethod != null && !["review-page", "owner-statement"].includes(v.reviewMethod)) e("video.reviewMethod: review-page (checks ticked per clip) | owner-statement (approved by the owner in one statement)");
    } else if (live) e("only a clip with reviewStatus approved can be published: unknown is never approved");
  }
  if (it.path && (!ID.test(it.path.id || "") || !Number.isInteger(it.path.order) || it.path.order < 1)) e("path.id and path.order (1+) required");
  if (it.type !== "video" && RELIGIOUS.some(re => re.test(textOf(it)))) e("religious quotation in editorial content: religious text must come from the verified datasets, never from a package");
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
  return { errors, warn, items, byId, packages, paths, pathFiles, pending, dups };
}

/* a small, separately cached index for Today: short published items (no articles, no videos) and the path list, so Today never loads the library */
export function featuredFrom(items, paths){
  const pool = items.filter(it => it.publicationStatus === "published" && it.verificationStatus !== "needs-review" && !["article", "video"].includes(it.type) && it.estimatedDuration <= 120);
  const pick = [], per = {};
  /* two "do" items (question, puzzle, code) and two "read" items (fact, flashcard) per topic: enough for a daily pick by interest, about 50 KB */
  for (const it of pool.sort((a, b) => a.id < b.id ? -1 : 1)){ const k = it.category + "|" + (["fact", "flashcard"].includes(it.type) ? "read" : "do"); if ((per[k] || 0) >= 2) continue; per[k] = (per[k] || 0) + 1; const { _pkg, ...clean } = it; pick.push(clean); }
  const videos = items.filter(it => it.type === "video" && it.publicationStatus === "published" && it.video && it.video.reviewStatus === "approved").length;
  return { videos, items: pick, paths: paths.map(p => ({ id: p.id, title: p.title, summary: p.summary, category: p.category, level: p.level, items: p.items })) };
}
