#!/usr/bin/env node
// Builds content/games/logic-pack.json from the families in families.mjs, and prints what it built.
//
//   node tools/games/puzzles/generate.mjs            write the pack (fixed seed: the same pack every time)
//   node tools/games/puzzles/generate.mjs --report   build in memory and print the report, write nothing
//
// Every answer in the pack is computed by the family that built the puzzle, never typed by a person. The seed is fixed,
// so a re-run reproduces the file byte for byte; solve.mjs re-solves the written file independently and fails the build
// if any answer disagrees with the premises. Duplicates and near-duplicates are dropped here and counted in the report.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FAMILIES, tierOf } from "./families.mjs";
import { CURATED } from "./curated.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const OUT = join(ROOT, "content", "games", "logic-pack.json");
const SEED = 20261210;

/* the seeded generator: mulberry32, the same one the sudoku puzzles in the app use */
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Arabic text compared as a person reads it: no diacritics, alef and hamza forms folded, taa marbuta as haa, no punctuation */
export function norm(s){
  return String(s == null ? "" : s).replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();
}
const words = s => norm(s).split(" ").filter(Boolean);
/* token-set similarity: how much two puzzles say the same thing */
function jaccard(a, b){
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let hit = 0; for (const x of A) if (B.has(x)) hit++;
  return hit / (A.size + B.size - hit);
}
const optText = o => (Array.isArray(o) ? o[1] : String(o));

/* the premises, in a fixed order, so the same premises always produce the same key */
function stable(v){
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => k + ":" + stable(v[k])).join(",") + "}";
  return String(v);
}
function variantOf(item){
  const s = item.s || {};
  return [s.t, s.rule && s.rule.t, s.kind, s.rel, s.prop, typeof s.ask === "string" ? s.ask : "", s.alpha, s.attr].filter(Boolean).join("/");
}
function contentKey(it){ return [norm(it.q), it.seq ? it.seq.join(",") : "", it.o.map(optText).join(",")].join("|"); }

/* ---------- build ---------- */
const rng = mulberry32(SEED);
const puzzles = [];
const stats = { attempts: {}, dropped: { text: 0, sig: 0, near: 0, variant: 0, shape: 0 }, families: {} };
const seenText = new Set(), seenSig = new Set(), byTier = new Map(), variantCount = new Map();

function admit(it, familyId, tier, variant){
  const key = contentKey(it), sig = familyId + "|" + (it.s && it.s.sig ? it.s.sig : norm(it.q) + "|" + stable(it.s));
  if (seenText.has(key)){ stats.dropped.text++; return false; }
  if (seenSig.has(sig)){ stats.dropped.sig++; return false; }
  const tierKey = tier, list = byTier.get(tierKey) || [];
  const w = words(it.q + " " + it.o.map(optText).join(" "));
  for (const other of list) if (jaccard(w, other.w) >= 0.9){ stats.dropped.near++; return false; }
  const quota = (FAMILIES[familyId] && FAMILIES[familyId].quota[tier]) || 6;
  const vKey = familyId + ":" + tier + ":" + variant, cap = Math.max(3, Math.ceil(quota * 0.45));
  if ((variantCount.get(vKey) || 0) >= cap){ stats.dropped.variant++; return false; }
  seenText.add(key); seenSig.add(sig); variantCount.set(vKey, (variantCount.get(vKey) || 0) + 1);
  list.push({ w }); byTier.set(tierKey, list);
  return true;
}

/* the curated bank first: it keeps its ids, and a generated puzzle that repeats one of them is dropped */
for (const c of CURATED){
  const item = {
    id: c.id, f: "curated", t: c.t, d: c.d,
    q: c.q[0], qe: c.q[1], o: c.options, a: c.answer, e: c.ex[0], ee: c.ex[1], c: 1,
    s: { t: "curated", kind: c.kind, rule: c.rule, check: c.check, seq: c.seq }
  };
  if (c.seq) item.seq = c.seq;
  admit(item, "curated", c.t, "curated");
  puzzles.push(item);
  stats.families.curated = stats.families.curated || { 1: 0, 2: 0, 3: 0 };
  stats.families.curated[c.t]++;
}

const ORDER = Object.keys(FAMILIES);
for (const id of ORDER){
  const F = FAMILIES[id];
  stats.families[id] = { 1: 0, 2: 0, 3: 0 };
  for (const tier of [1, 2, 3]){
    const quota = F.quota[tier] || 0;
    if (!quota) continue;
    let made = 0, tries = 0, limit = quota * 60;
    while (made < quota && tries < limit){
      tries++;
      let it;
      try { it = F.build(rng, tier); } catch (e){ stats.dropped.shape++; continue; }
      if (!it){ stats.dropped.shape++; continue; }
      if (tierOf(it.d) !== tier){ stats.dropped.shape++; continue; }
      const [eAr, eEn] = Array.isArray(it.e) ? it.e : [it.e, it.ee];
      const item = { id: `${id}-t${tier}-${String(made + 1).padStart(2, "0")}`, f: id, t: tier, d: it.d, q: it.q, qe: it.qe, o: it.o, a: it.a, e: eAr, ee: eEn, s: it.s };
      if (it.seq) item.seq = it.seq;
      if (it.note) item.note = it.note;
      if (!admit(item, id, tier, variantOf(item))) continue;
      puzzles.push(item); made++; stats.families[id][tier]++;
    }
    stats.attempts[`${id}:${tier}`] = tries;
  }
}

/* ---------- the pack ---------- */
const counts = {};
for (const it of puzzles){
  counts[it.f] = counts[it.f] || { 1: 0, 2: 0, 3: 0 };
  counts[it.f][it.t]++;
}
const tierTotals = { 1: 0, 2: 0, 3: 0 };
for (const it of puzzles) tierTotals[it.t]++;
const header = {
  format: "hayati-logic-pack",
  schemaVersion: 1,
  generator: "tools/games/puzzles/generate.mjs",
  seed: SEED,
  generatedAt: new Date().toISOString().slice(0, 19) + "Z",
  fields: {
    id: "stable puzzle id (curated keeps its l01..l20)", f: "family", t: "tier 1 easy, 2 medium, 3 hard", d: "difficulty score the tier is derived from",
    q: "question, Arabic", qe: "question, English", seq: "the shown terms, when the question is a sequence", o: "options, in display order",
    a: "index of the right option in o", e: "why, Arabic", ee: "why, English", s: "the premises, machine readable: solve.mjs re-solves from these alone",
    note: "what kind of thinking it practises", c: "1 for a curated puzzle"
  },
  families: ORDER.map(id => ({ id, ar: FAMILIES[id].ar, en: FAMILIES[id].en, counts: counts[id] || { 1: 0, 2: 0, 3: 0 } }))
    .concat([{ id: "curated", ar: "من بنك حياتي الأصلي", en: "From Hayati's original bank", counts: counts.curated || { 1: 0, 2: 0, 3: 0 } }]),
  totals: { all: puzzles.length, ...tierTotals }
};
const body = "[\n" + puzzles.map(p => JSON.stringify(p)).join(",\n") + "\n]";
const text = JSON.stringify(header, null, 1).replace(/\n}$/, ",\n \"puzzles\": ") + body + "\n}\n";
const gz = gzipSync(Buffer.from(text, "utf8"), { level: 9 });

/* ---------- report ---------- */
const kb = n => (n / 1024).toFixed(1);
console.log(`seed ${SEED}`);
console.log(`${puzzles.length} puzzles  (tier 1: ${tierTotals[1]}, tier 2: ${tierTotals[2]}, tier 3: ${tierTotals[3]})`);
console.log("family                 t1   t2   t3  total");
for (const id of ["curated", ...ORDER]){
  const c = counts[id] || { 1: 0, 2: 0, 3: 0 }, tot = c[1] + c[2] + c[3];
  if (!tot) continue;
  console.log(`${(id + " ").padEnd(22)}${String(c[1]).padStart(3)}  ${String(c[2]).padStart(3)}  ${String(c[3]).padStart(3)}  ${String(tot).padStart(5)}`);
}
console.log(`dropped: ${stats.dropped.text} repeat, ${stats.dropped.sig} same premises, ${stats.dropped.near} near-duplicate, ${stats.dropped.variant} over a variant cap, ${stats.dropped.shape} unusable`);
console.log(`pack: ${kb(Buffer.byteLength(text))} KB raw, ${kb(gz.length)} KB gzipped`);
if (!process.argv.includes("--report")){
  writeFileSync(OUT, text);
  console.log(`wrote ${OUT.replace(ROOT + "/", "")}`);
}
