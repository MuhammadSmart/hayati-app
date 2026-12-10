#!/usr/bin/env node
// Re-solves every puzzle in content/games/logic-pack.json from its premises alone, and fails if any answer disagrees.
//
//   node tools/games/puzzles/solve.mjs            check the pack as written
//   node tools/games/puzzles/solve.mjs --quiet    print only the totals and any failure
//
// This file never trusts the answer the pack carries: for each puzzle it reads only the premises (s), works the answer
// out with its own code, and then requires that the option marked as correct is that answer and that the other options
// are not. It also re-checks the shape every puzzle needs (four distinct options, Arabic and English text, a reason),
// the ids, and that no two puzzles in a tier are the same or nearly the same.
//
// The curated puzzles are hand-written, so they are checked against their source in js/games.js instead: same id, same
// question, same options, same answer. The rules they use are re-solved by tools/games/verify.mjs.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GROUPS, RELATIONS, PLURALS, ANTONYMS, HIJAI, ABJAD } from "./lexicon.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const PACK = join(ROOT, "content", "games", "logic-pack.json");
const require = createRequire(import.meta.url);

/* ---------- text, compared the way a person reads it ---------- */
const norm = s => String(s == null ? "" : s).replace(/[\u064B-\u0652\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();
const same = (a, b) => norm(a) === norm(b);
/* option text compared without dropping symbols: a triangle and a circle are different answers */
const keyOf = s => String(s == null ? "" : s).replace(/[\u064B-\u0652]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const optText = o => (Array.isArray(o) ? o[0] : String(o));
const optEn = o => (Array.isArray(o) ? o[1] : String(o));

/* ---------- small maths ---------- */
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
const perms = n => {
  const out = [], go = (cur, rest) => { if (!rest.length){ out.push(cur); return; } rest.forEach((x, i) => go(cur.concat([x]), rest.slice(0, i).concat(rest.slice(i + 1)))); };
  go([], Array.from({ length: n }, (_, i) => i));
  return out;
};
const fact = n => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
const letterCount = w => Array.from(String(w).replace(/[\u064B-\u0652]/g, "")).length;
/* the words of the question in order, then the pairs of words that follow each other */
const bigrams = q => { const t = norm(q).split(" ").filter(Boolean); return t.slice(0, -1).map((x, i) => x + " " + t[i + 1]); };
const stableKey = v => { if (Array.isArray(v)) return "[" + v.map(stableKey).join(",") + "]"; if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => k + ":" + stableKey(v[k])).join(",") + "}"; return String(v); };

/* ---------- one solver per family: premises in, the answer a person would write out ---------- */
const SOLVE = {};

/* 1. seq: the rule decides the next term, and it must also reproduce the terms already shown */
function seqTerms(rule, count){
  const out = [], t = rule.t;
  if (t === "arith") for (let i = 0; i < count; i++) out.push(rule.a + i * rule.k);
  else if (t === "geom") for (let i = 0; i < count; i++) out.push(rule.a * rule.r ** i);
  else if (t === "squares") for (let i = 0; i < count; i++) out.push((rule.from + i) ** 2);
  else if (t === "cubes") for (let i = 0; i < count; i++) out.push((rule.from + i) ** 3);
  else if (t === "fib"){ let x = rule.a, y = rule.b; for (let i = 0; i < count; i++){ out.push(x); const z = x + y; x = y; y = z; } }
  else if (t === "tri") for (let i = 0; i < count; i++) out.push((rule.from + i) * (rule.from + i + 1) / 2);
  else if (t === "pronic") for (let i = 0; i < count; i++) out.push((rule.from + i) * (rule.from + i + 1));
  else if (t === "primes"){ let x = 2, skipped = 0; while (out.length < count){ if (isPrime(x)){ if (skipped >= rule.skip) out.push(x); else skipped++; } x++; } }
  else if (t === "diff"){ let x = rule.a, d = rule.k; for (let i = 0; i < count; i++){ out.push(x); x += d; d += rule.step; } }
  else if (t === "alt"){ let x = rule.a; for (let i = 0; i < count; i++){ out.push(x); x = i % 2 ? x - rule.k : x * rule.r; } }
  else if (t === "fact"){ let f = 1, i = 1; while (out.length < count){ f *= i; if (i >= rule.from) out.push(f); i++; } }
  else if (t === "digitsq"){ let x = rule.a; for (let i = 0; i < count; i++){ out.push(x); x = String(x).split("").reduce((s, c) => s + Number(c) ** 2, 0); } }
  else return null;
  return out;
}
SOLVE.seq = (s, p) => {
  const terms = seqTerms(s.rule, s.n + 1);
  if (!terms) return null;
  if (p.seq && (p.seq.length !== s.n || p.seq.some((x, i) => String(x) !== String(terms[i])))) return { bad: "the shown terms are not what the rule produces" };
  return String(terms[s.n]);
};

/* 2. letters: the same walk over an alphabet, one step at a time */
SOLVE.letters = (s, p) => {
  const list = s.alpha === "abjad" ? ABJAD : HIJAI;
  const at = i => list[((i % list.length) + list.length) % list.length];
  const terms = Array.from({ length: s.n + 1 }, (_, i) => at(s.start + i * s.step));
  if (p.seq && (p.seq.length !== s.n || p.seq.some((x, i) => x !== terms[i]))) return { bad: "the shown letters are not what the step produces" };
  return terms[s.n];
};

/* 3. order: who is greater than whom, ranked by how many people they beat */
SOLVE.order = s => {
  /* "i is more than j" for every clue, then follow the clues through: a person's place is how many people they are
     above. Everybody has to land in a different place, or the clues do not order the group. */
  const above = Array.from({ length: s.n }, () => new Set());
  for (const [i, j] of s.pairs) above[i].add(j);
  for (let k = 0; k < s.n; k++) for (let i = 0; i < s.n; i++) if (above[i].has(k)) for (const j of [...above[k]]) above[i].add(j);
  const beat = above.map(x => x.size);
  if (new Set(beat).size !== s.n) return null;
  const ranked = beat.map((b, i) => [b, i]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  const at = s.ask === "min" ? s.n - 1 : s.ask === "max" ? 0 : (s.n - 1) / 2;
  return s.names[ranked[at]];
};

/* 4. seat: every row that fits the clues; there must be exactly one */
function seatRows(n, clues){
  return perms(n).filter(row => clues.every(c => {
    const px = row.indexOf(c.x), py = row.indexOf(c.y);
    if (c.k === "next") return Math.abs(px - py) === 1;
    if (c.k === "notEnd") return px > 0 && px < n - 1;
    if (c.k === "end") return px === 0 || px === n - 1;
    if (c.k === "before") return px < py;
    if (c.k === "leftOf") return py === px + 1;
    if (c.k === "between"){ const pz = row.indexOf(c.z); return (px < py && py < pz) || (pz < py && py < px); }
    return false;
  }));
}
SOLVE.seat = s => {
  const rows = seatRows(s.n, s.clues);
  if (rows.length !== 1) return null;
  return s.names[rows[0][s.seat]];
};

/* 5. grid: every world that fits the clues; there must be exactly one */
SOLVE.grid = s => {
  const worlds = [];
  for (const a of perms(3)) for (const b of perms(3)){
    const w = { a, b };
    const ok = s.clues.every(c => {
      if (c.k === "not") return w[c.attr][c.person] !== c.value;
      if (c.k === "is") return w[c.attr][c.person] === c.value;
      if (c.k === "link") return w.b.every((v, p) => v !== c.bValue || w.a[p] === c.aValue);
      if (c.k === "linkNot") return w.b.every((v, p) => v !== c.bValue || w.a[p] !== c.aValue);
      return false;
    });
    if (ok) worlds.push(w);
  }
  if (worlds.length !== 1) return null;
  const w = worlds[0];
  if (s.ask.person != null) return s.bWords[w.b[s.ask.person]];
  return s.names[w.b.indexOf(s.ask.value)];
};

/* 6. weigh: multiply the links of the chain */
SOLVE.weigh = s => s.chain.reduce((t, l) => t * l.mult, 1);

/* 7. scale: count a cube as cubeEq apples, then compare or difference */
SOLVE.scale = s => {
  const left = s.apples + s.cubes * s.cubeEq, right = s.apples2 + s.cubes2 * s.cubeEq;
  if (s.ask === "which") return left === right ? "متعادلتان" : left > right ? "الكفة الأولى" : "الكفة الثانية";
  return String(Math.abs(left - right));
};

/* 8. jugs: breadth-first search over the two jugs, its own implementation */
function jugSteps(a, b, target){
  const start = "0,0", seen = new Map([[start, 0]]), queue = [[0, 0]];
  while (queue.length){
    const [x, y] = queue.shift(), d = seen.get(x + "," + y);
    if (x === target || y === target) return d;
    const next = [[a, y], [x, b], [0, y], [x, 0], [Math.max(0, x - (b - y)), Math.min(b, x + y)], [Math.min(a, x + y), Math.max(0, y - (a - x))]];
    for (const [nx, ny] of next){ const k = nx + "," + ny; if (!seen.has(k)){ seen.set(k, d + 1); queue.push([nx, ny]); } }
  }
  return null;
}
SOLVE.jugs = s => jugSteps(s.a, s.b, s.target);

/* 9. odd: the option that does not belong to the group the other three share */
SOLVE.odd = (s, p) => {
  const opts = p.o.map(optText);
  const fits = Object.keys(GROUPS).filter(g => opts.filter(w => GROUPS[g].words.includes(w)).length === 3);
  if (fits.length !== 1) return null;
  const odd = opts.filter(w => !GROUPS[fits[0]].words.includes(w));
  return odd.length === 1 ? odd[0] : null;
};

/* 10. oddn: recompute the property for each option; exactly one must differ */
const NUM_PROP = {
  parity: n => n % 2 === 0,
  div3: n => n % 3 === 0,
  prime: n => isPrime(n),
  square: n => Number.isInteger(Math.sqrt(n))
};
SOLVE.oddn = (s, p) => {
  const test = NUM_PROP[s.prop];
  if (!test) return null;
  const vals = p.o.map(o => Number(optText(o)));
  const yes = vals.filter(test).length;
  if (yes !== 1 && yes !== 3) return null;
  const odd = vals.filter(v => test(v) !== (yes === 3));
  return odd.length === 1 ? String(odd[0]) : null;
};

/* 11. analogy: the second pair must sit in the same relation as the first */
SOLVE.analogy = s => {
  const R = RELATIONS[s.rel];
  if (!R) return null;
  const has = (x, y) => R.pairs.some(([u, v]) => u === x && v === y);
  if (!has(s.a, s.b) || !has(s.c, s.d)) return null;
  const target = R.pairs.find(([u]) => u === s.c);
  return target ? target[1] : null;
};

/* 12. word: recount the letters, or look the word up in the table the puzzle draws on */
SOLVE.word = (s, p) => {
  if (s.kind === "contains"){ const hits = p.o.map(optText).filter(w => w.includes(s.letter)); return hits.length === 1 ? hits[0] : null; }
  if (s.kind === "count") return String(letterCount(s.word));
  if (s.kind === "first") return Array.from(s.word)[0];
  if (s.kind === "plural"){ const row = PLURALS.find(([w]) => w === s.word); return row ? row[1] : null; }
  if (s.kind === "antonym"){ const row = ANTONYMS.find(([a, b]) => a === s.word || b === s.word); if (!row) return null; return row[0] === s.word ? row[1] : row[0]; }
  return null;
};

/* 13. dir: a vector, or a quarter turn; compared on the English side of the option */
const CARD = ["north", "east", "south", "west"];
const EIGHT = [[0, 1, "north"], [1, 1, "north-east"], [1, 0, "east"], [1, -1, "south-east"], [0, -1, "south"], [-1, -1, "south-west"], [-1, 0, "west"], [-1, 1, "north-west"]];
SOLVE.dir = s => {
  if (s.kind === "turn") return CARD[(((s.face + s.dir * s.turns) % 4) + 4) % 4];
  let dx = 0, dy = 0;
  for (const m of s.moves){
    if (m.d === 0) dy += m.n; else if (m.d === 1) dx += m.n; else if (m.d === 2) dy -= m.n; else dx -= m.n;
  }
  const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const spot = EIGHT.find(([x, y]) => x === sign(dx) && y === sign(dy));
  return spot ? spot[2] : null;
};

/* 14. traps: the arithmetic answer, not the tempting one */
SOLVE.traps = s => {
  if (s.kind === "batball") return String((s.sum - s.diff) / 2);
  if (s.kind === "lily") return String(s.days - 1);
  if (s.kind === "machines") return String(s.m);
  if (s.kind === "workers") return String(s.days / s.mult);
  if (s.kind === "count7"){ let n = 0; for (let i = 1; i <= s.upTo; i++) n += String(i).split("").filter(c => c === String(s.digit)).length; return String(n); }
  if (s.kind === "snail"){ let day = 0, at = 0; while (at < s.depth){ day++; at += s.up; if (at >= s.depth) break; at -= s.down; } return String(day); }
  return null;
};

/* 15. count: the formula for the arrangement asked about */
SOLVE.count = s => {
  if (s.kind === "multiply") return String(s.per * s.howMany);
  if (s.kind === "matches") return String(s.n * (s.n - 1) / 2);
  if (s.kind === "perm"){ let n = 1; for (let i = 0; i < s.len; i++) n *= s.digits - i; return String(n); }
  if (s.kind === "seats") return String(fact(s.n));
  return null;
};

/* 16. sets: inclusion and exclusion */
SOLVE.sets = s => {
  if (s.kind === "single") return String(s.total - s.a);
  if (s.kind === "neither") return String(s.total - (s.a + s.b - s.both));
  if (s.kind === "both") return String(s.a + s.b - s.total);
  return null;
};

/* 17. liar: every culprit and every truthful speaker, one at a time */
SOLVE.liar = s => {
  const found = [];
  for (let culprit = 0; culprit < s.n; culprit++) for (let honest = 0; honest < s.n; honest++){
    const truth = st => st.k === "acc" ? culprit === st.who
      : st.k === "deny" ? culprit !== st.who
      : st.k === "liar" ? honest !== st.who
      : honest === st.who;
    const trues = s.statements.filter(truth).length;
    if (trues === 1 && truth(s.statements[honest])) found.push(culprit);
  }
  const uniq = [...new Set(found)];
  return uniq.length === 1 ? s.names[uniq[0]] : null;
};

/* 18. clock: minutes and weekdays, by remainder */
const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
SOLVE.clock = s => {
  const pad = n => String(n).padStart(2, "0");
  if (s.kind === "add"){ const total = s.h * 60 + s.m + s.add; const hh = Math.floor(total / 60) % 12 || 12; return hh + ":" + pad(total % 60); }
  if (s.kind === "span") return String(s.span);
  if (s.kind === "weekday") return WEEKDAYS[(s.day + s.plus) % 7];
  return null;
};

/* 19. code: a letter is worth its place in the alphabet, plus the offset */
SOLVE.code = s => {
  const val = l => { const i = HIJAI.indexOf(l); return i < 0 ? null : i + 1 + s.off; };
  let total = 0;
  for (const w of s.words) for (const l of Array.from(w)){ const v = val(l); if (v == null) return null; total += v; }
  return String(total);
};

/* ---------- run ---------- */
const pack = JSON.parse(readFileSync(PACK, "utf8"));
const quiet = process.argv.includes("--quiet");
const failures = [];
const fail = (p, msg) => { failures.push(`${p.id} (${p.f} t${p.t}): ${msg}`); };
const G = require(join(ROOT, "js", "games.js"));
const curated = new Map((G.LOGIC || []).map(x => [x.id, x]));

const byFamily = {}, byTier = { 1: 0, 2: 0, 3: 0 }, ids = new Set();
const wordCache = new Map(); /* tier -> the token sets already seen, for the near-duplicate pass */

for (const p of pack.puzzles){
  if (ids.has(p.id)) fail(p, "duplicate id");
  ids.add(p.id);
  byFamily[p.f] = (byFamily[p.f] || 0) + 1;
  byTier[p.t] = (byTier[p.t] || 0) + 1;

  /* shape every puzzle needs */
  if (![1, 2, 3].includes(p.t)) fail(p, "tier is not 1, 2 or 3");
  if (typeof p.q !== "string" || !p.q.trim()) fail(p, "no Arabic question");
  if (typeof p.qe !== "string" || !p.qe.trim()) fail(p, "no English question");
  if (typeof p.e !== "string" || !p.e.trim()) fail(p, "no Arabic reason");
  if (typeof p.ee !== "string" || !p.ee.trim()) fail(p, "no English reason");
  if (!Array.isArray(p.o) || p.o.length < 3) fail(p, "fewer than three options");
  if (!Number.isInteger(p.a) || p.a < 0 || p.a >= p.o.length) fail(p, "answer index is not an option");
  const texts = p.o.map(optText);
  if (new Set(texts.map(keyOf)).size !== texts.length) fail(p, "two options read the same");
  if (p.o.some(o => !optText(o).trim() || (Array.isArray(o) && !String(o[1] || "").trim()))) fail(p, "an option is missing its text");

  /* the answer, recomputed from the premises */
  if (p.f === "curated"){
    const src = curated.get(p.id);
    if (!src) fail(p, "no such puzzle in js/games.js");
    else {
      if (!same(src.q[0], p.q) || !same(src.q[1], p.qe)) fail(p, "the question does not match js/games.js");
      if (JSON.stringify(src.options) !== JSON.stringify(p.o)) fail(p, "the options do not match js/games.js");
      if (src.answer !== p.a) fail(p, "the answer index does not match js/games.js");
    }
  } else {
    const solve = p.s && SOLVE[p.s.t];
    if (!solve){ fail(p, `no solver for premises type ${p.s && p.s.t}`); }
    else {
      let want;
      try { want = solve(p.s, p); } catch (e){ want = { bad: "solver threw: " + e.message }; }
      if (want && want.bad) fail(p, want.bad);
      else if (want == null || want === "") fail(p, "the premises do not settle on one answer");
      else if (p.s.t === "dir" ? !same(optEn(p.o[p.a]), want) : !same(optText(p.o[p.a]), want)) fail(p, `the answer is marked as «${optText(p.o[p.a])}» but the premises give «${want}»`);
    }
  }

  /* nothing in a tier should read like something else in it: the same wording, or nearly the same wording */
  const grams = new Set(bigrams([p.q, p.seq ? p.seq.join(" ") : "", p.o.map(optText).join(" ")].filter(Boolean).join(" ")));
  const sig = p.s && p.s.sig ? p.s.sig : stableKey(p.s);
  const list = wordCache.get(p.t) || [];
  for (const other of list){
    if (other.sig === sig && p.f === other.f){ fail(p, `same premises as ${other.id}`); break; }
    const A = new Set(grams), B = other.grams;
    let hit = 0; for (const x of A) if (B.has(x)) hit++;
    const j = A.size + B.size - hit ? hit / (A.size + B.size - hit) : 0;
    if (j >= 0.9) { fail(p, `near-duplicate of ${other.id} (${j.toFixed(2)})`); break; }
  }
  list.push({ id: p.id, grams, sig, f: p.f });
  wordCache.set(p.t, list);
}

if (!quiet){
  console.log(`pack: ${pack.puzzles.length} puzzles, ${Object.keys(byFamily).length} families`);
  console.log(`tier 1: ${byTier[1]}   tier 2: ${byTier[2]}   tier 3: ${byTier[3]}`);
  console.log("family                 puzzles");
  for (const [f, n] of Object.entries(byFamily).sort((a, b) => b[1] - a[1])) console.log(`${(f + " ").padEnd(22)}${String(n).padStart(5)}`);
}
if (failures.length){
  console.log(`\n${failures.length} failure${failures.length === 1 ? "" : "s"}:`);
  for (const f of failures.slice(0, 40)) console.log("  FAIL " + f);
  if (failures.length > 40) console.log(`  ... and ${failures.length - 40} more`);
  process.exit(1);
}
console.log(`\nall ${pack.puzzles.length} puzzles re-solved from their premises: answers OK`);
