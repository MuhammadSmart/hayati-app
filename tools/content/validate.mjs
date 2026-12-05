#!/usr/bin/env node
/* Hayati content validator. No dependencies.
   node tools/content/validate.mjs            check every pack, every path and the manifest; exit 1 on any error
   node tools/content/validate.mjs --write    same checks, then rewrite content/manifest.json (counts, hashes, new version)
   Rules are documented in docs/evolution-3.0/CONTENT_ARCHITECTURE.md and .agents/skills/hayati-content-integrity. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = join(ROOT, "content"), PACKS = join(DIR, "packs");
export const TYPES = ["fact", "article", "quiz", "truefalse", "flashcard", "puzzle", "code", "video"];
export const CATEGORIES = ["programming", "tech", "arabic", "science", "health", "history", "geography", "general", "personal", "finance", "logic", "language", "video"];
export const STATUSES = ["editorial-unreviewed", "editorial-checked", "dataset", "needs-review"];
const ISO = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;
/* religious text is never authored in editorial packs (AGENTS rule 5): these markers mean a quotation slipped in */
const RELIGIOUS = [/[﴿﴾]/, /قال (الله )?تعالى/, /صلى الله عليه وسلم|ﷺ/, /قال رسول الله/, /رضي الله عن/, /\bhadith\b/i, /\bsurah\b/i];
const norm = t => String(t || "").toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const grams = t => { const w = norm(t).split(" "), s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w.slice(i, i + 3).join(" ")); return s; };
const jacc = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
const str = (v, min = 1, max = 1e5) => typeof v === "string" && v.trim().length >= min && v.length <= max;
const textOf = it => [it.title, it.summary, it.body, it.quiz && it.quiz.q, it.quiz && it.quiz.explain, it.quiz && (it.quiz.options || []).join(" "), it.tf && it.tf.statement, it.tf && it.tf.explain,
  it.card && it.card.front, it.card && it.card.back, it.puzzle && it.puzzle.q, it.puzzle && it.puzzle.answer, it.puzzle && it.puzzle.explain, it.code && it.code.q, it.code && it.code.explain].filter(Boolean).join(" ");

function checkItem(it, where, err){
  const e = m => err(`${where} ${it && it.id || "?"}: ${m}`);
  if (!it || typeof it !== "object") return e("not an object");
  if (!ID.test(it.id || "")) e("id must be kebab-case with a category prefix");
  if (!TYPES.includes(it.type)) e("bad type " + it.type);
  if (!CATEGORIES.includes(it.category)) e("bad category " + it.category);
  if (!str(it.title, 3, 120)) e("title 3-120 chars");
  if (!str(it.summary, 10, 260)) e("summary 10-260 chars");
  if (!Array.isArray(it.tags) || !it.tags.length || it.tags.some(t => !str(t, 1, 30))) e("tags: 1+ short strings");
  if (!["ar", "en"].includes(it.language)) e("language ar|en");
  if (![1, 2, 3].includes(it.difficulty)) e("difficulty 1|2|3");
  if (!Number.isInteger(it.estimatedDuration) || it.estimatedDuration < 10 || it.estimatedDuration > 1500) e("estimatedDuration: whole seconds 10-1500");
  if (!str(it.source, 3, 300)) e("source required");
  if (!str(it.author, 2, 80)) e("author required");
  if (!str(it.license, 3, 120)) e("license required");
  if (!STATUSES.includes(it.verificationStatus)) e("bad verificationStatus");
  if (!ISO.test(it.publishedAt || "") || !ISO.test(it.updatedAt || "") || it.updatedAt < it.publishedAt) e("publishedAt/updatedAt as YYYY-MM-DD, updated >= published");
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
  if (it.type === "video" && (!it.video || !/^[\w-]{11}$/.test(it.video.youtube || "") || !str(it.video.channel, 2, 80))) e("video.youtube (11-char id) and video.channel required");
  if (it.type === "video" && it.offlineAvailable) e("a video is online-only (offlineAvailable must be false)");
  if (it.path && (!ID.test(it.path.id || "") || !Number.isInteger(it.path.order) || it.path.order < 1)) e("path.id and path.order (1+) required");
  if (it.verificationStatus !== "dataset" && it.category !== "video" && RELIGIOUS.some(re => re.test(textOf(it)))) e("religious quotation in editorial content: religious text must come from the verified datasets, never from a pack");
}

export function validate({ write = false } = {}){
  const errors = [], warn = [], err = m => errors.push(m);
  if (!existsSync(PACKS)) return { errors: ["content/packs missing"], warn, items: [] };
  const files = readdirSync(PACKS).filter(f => f.endsWith(".json")).sort(), items = [], byId = new Map(), packs = [];
  for (const f of files){
    const raw = readFileSync(join(PACKS, f), "utf8"); let arr;
    try { arr = JSON.parse(raw); } catch (x){ err(`${f}: invalid JSON (${x.message})`); continue; }
    if (!Array.isArray(arr)) { err(`${f}: must be an array of items`); continue; }
    arr.forEach(it => { checkItem(it, f, err); if (it && it.id){ if (byId.has(it.id)) err(`${f} ${it.id}: duplicate id (also in ${byId.get(it.id).f})`); byId.set(it.id, { it, f }); items.push(it); } });
    packs.push({ id: f.replace(/\.json$/, ""), file: "content/packs/" + f, count: arr.length, sha256: createHash("sha256").update(raw).digest("hex").slice(0, 16) });
  }
  for (const it of items) for (const r of it.relatedItems || []) if (!byId.has(r)) err(`${it.id}: relatedItems points to unknown id ${r}`);
  /* duplicates: the same title, or near-identical text (3-word shingles) */
  const seenT = new Map(), g = items.map(it => [it, grams(textOf(it))]);
  for (const it of items){ const t = norm(it.title); if (seenT.has(t)) err(`${it.id}: same title as ${seenT.get(t)}`); else seenT.set(t, it.id); }
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++){ const s = jacc(g[i][1], g[j][1]); if (s > 0.6) err(`${g[i][0].id} and ${g[j][0].id}: near-duplicate text (${s.toFixed(2)})`); }
  /* learning paths */
  let paths = []; const PD = join(DIR, "paths"), pathFiles = [];
  if (existsSync(PD)) for (const f of readdirSync(PD).filter(f => f.endsWith(".json")).sort()){
    const raw = readFileSync(join(PD, f), "utf8"); let arr; try { arr = JSON.parse(raw); } catch (x){ err(`paths/${f}: invalid JSON`); continue; }
    if (!Array.isArray(arr)){ err(`paths/${f}: must be an array`); continue; }
    paths.push(...arr); pathFiles.push({ file: "content/paths/" + f, count: arr.length, sha256: createHash("sha256").update(raw).digest("hex").slice(0, 16) });
  }
  {
    const pids = new Set();
    for (const p of paths){
      if (!ID.test(p.id || "") || pids.has(p.id)) err(`path ${p.id}: bad or repeated id`); pids.add(p.id);
      if (!str(p.title, 3, 80) || !str(p.summary, 10, 300) || !CATEGORIES.includes(p.category)) err(`path ${p.id}: title, summary, category required`);
      if (!Array.isArray(p.items) || p.items.length < 3) err(`path ${p.id}: at least 3 items`);
      (p.items || []).forEach((id, k) => { const x = byId.get(id); if (!x) err(`path ${p.id}: unknown item ${id}`); else if (!x.it.path || x.it.path.id !== p.id || x.it.path.order !== k + 1) err(`path ${p.id}: item ${id} must carry path {id:"${p.id}", order:${k + 1}}`); });
    }
    for (const it of items) if (it.path && !paths.some(p => p.id === it.path.id)) err(`${it.id}: path ${it.path.id} is not in content/paths/`);
  }
  const counts = {}; items.forEach(it => { counts[it.category] = (counts[it.category] || 0) + 1; });
  const mf = join(DIR, "manifest.json");
  let man = null; try { man = JSON.parse(readFileSync(mf, "utf8")); } catch (x){}
  const fresh = { packs, paths: pathFiles };
  const same = man && JSON.stringify({ packs: man.packs, paths: man.paths }) === JSON.stringify(fresh);
  if (write && !errors.length){
    const today = new Date().toISOString().slice(0, 10), n = man && man.version && man.version.startsWith(today) ? +man.version.split(".")[1] + (same ? 0 : 1) : 1;
    const out = { format: "hayati-content", version: `${today}.${n}`, schema: 1, items: items.length, categories: counts, ...fresh };
    if (!same || !man) writeFileSync(mf, JSON.stringify(out, null, 2) + "\n");
    man = same && man ? man : out;
  } else if (!same) err("content/manifest.json is out of date: run node tools/content/validate.mjs --write");
  return { errors, warn, items, paths, counts, manifest: man };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)){
  const r = validate({ write: process.argv.includes("--write") });
  console.log(`items ${r.items.length} · paths ${(r.paths || []).length} · ${Object.entries(r.counts || {}).map(([k, v]) => k + " " + v).join(", ")}`);
  if (r.manifest) console.log(`manifest ${r.manifest.version}`);
  r.errors.slice(0, 80).forEach(m => console.log("ERROR " + m));
  if (r.errors.length > 80) console.log(`… ${r.errors.length - 80} more`);
  console.log(r.errors.length ? `${r.errors.length} errors` : "content OK");
  process.exit(r.errors.length ? 1 : 0);
}
