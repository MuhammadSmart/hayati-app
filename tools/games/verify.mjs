// Proves the Play & Discover games: chess move generator (perft), every chess puzzle (forced mate, unique first move),
// sudoku generator (valid, unique, deterministic), Arabic word data (structure), logic answers (recomputed), memory pairs.
// Usage: node tools/games/verify.mjs   → prints a summary and "games OK", exits 1 on any failure.
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const G = require(join(ROOT, "js", "games.js"));
const errors = [];
const err = m => { errors.push(m); console.log("  FAIL " + m); };
const t0 = Date.now();

/* ---------- 1. perft ---------- */
console.log("perft");
const PERFT = [
  ["start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", [20, 400, 8902, 197281]],
  ["kiwipete", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
  ["position 3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  ["position 4 (extra)", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
  ["position 5 (extra)", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486, 62379]]
];
for (const [name, fen, want] of PERFT){
  const p = G.parseFEN(fen), got = want.map((_, i) => G.perft(p, i + 1));
  const ok = got.every((n, i) => n === want[i]); console.log(`  ${ok ? "ok  " : "FAIL"} ${name}: ${got.join(", ")}`); if (!ok) err(`perft ${name}: got ${got} want ${want}`);
  if (G.toFEN(p) !== fen) err(`FEN round trip ${name}: ${G.toFEN(p)}`);
}

/* ---------- 2. chess puzzles ---------- */
console.log("chess puzzles");
const ids = new Set(); let m1 = 0, m2 = 0, blackToMove = 0;
for (const pz of G.PUZZLES){
  const tag = pz.id;
  if (ids.has(pz.id)) err(`${tag}: duplicate id`); ids.add(pz.id);
  if (!G.PATTERNS[pz.pat]) err(`${tag}: unknown pattern ${pz.pat}`); else if (G.PATTERNS[pz.pat].length !== 4 || G.PATTERNS[pz.pat].some(s => !s)) err(`${tag}: pattern text incomplete`);
  let p; try { p = G.parseFEN(pz.fen); } catch (e){ err(`${tag}: ${e.message}`); continue; }
  /* a position that could arise in a game: one king each, kings apart, no pawns on the edge ranks, side not to move not in check */
  const count = c => p.b.filter(x => x === c).length;
  if (count("K") !== 1 || count("k") !== 1) err(`${tag}: needs exactly one king per side`);
  const kw = p.b.indexOf("K"), kb = p.b.indexOf("k");
  if (Math.max(Math.abs((kw & 7) - (kb & 7)), Math.abs((kw >> 3) - (kb >> 3))) < 2) err(`${tag}: kings touch`);
  if (p.b.some((x, i) => (x === "P" || x === "p") && (i < 8 || i >= 56))) err(`${tag}: pawn on the first or last rank`);
  if (count("P") > 8 || count("p") > 8 || p.b.filter(x => x && x === x.toUpperCase()).length > 16 || p.b.filter(x => x && x === x.toLowerCase()).length > 16) err(`${tag}: too many pieces`);
  if (G.inCheck(p, !p.w)) err(`${tag}: the side not to move is in check`);
  if (!p.w) blackToMove++;
  const mates1 = G.matesIn1(p).map(G.uci);
  if (pz.n === 1){
    m1++;
    if (pz.sol.length !== 1) err(`${tag}: mate in 1 must list one move`);
    if (mates1.length !== 1) err(`${tag}: ${mates1.length} mating moves (${mates1.join(" ")}), need exactly one`);
    else if (mates1[0] !== pz.sol[0]) err(`${tag}: the mating move is ${mates1[0]}, not ${pz.sol[0]}`);
  } else if (pz.n === 2){
    m2++;
    if (pz.sol.length !== 3) err(`${tag}: mate in 2 must list three moves`);
    if (mates1.length) err(`${tag}: has a mate in 1 (${mates1.join(" ")})`);
    const keys = G.keyMoves(p, 2).map(G.uci);
    if (keys.length !== 1) err(`${tag}: ${keys.length} first moves force mate in 2 (${keys.join(" ")}), need exactly one`);
    else if (keys[0] !== pz.sol[0]) err(`${tag}: the key is ${keys[0]}, not ${pz.sol[0]}`);
    /* the written line is legal and ends in mate, and the automatic defence still loses to a mate in 1 */
    const a = G.findMove(p, pz.sol[0]); if (!a){ err(`${tag}: first move illegal`); continue; }
    const q = G.make(p, a), b = G.findMove(q, pz.sol[1]); if (!b){ err(`${tag}: defence ${pz.sol[1]} illegal`); continue; }
    const z = G.make(q, b), c = G.findMove(z, pz.sol[2]); if (!c || G.status(G.make(z, c)) !== "mate") err(`${tag}: ${pz.sol[2]} does not mate`);
    const d = G.bestDefence(q, pz.sol[1]); if (!d || !G.matesIn1(G.make(q, d)).length) err(`${tag}: automatic defence escapes`);
    if (G.legal(q).length < 1) err(`${tag}: defender has no reply`);
  } else err(`${tag}: n must be 1 or 2`);
}
console.log(`  ${G.PUZZLES.length} puzzles: ${m1} mate in 1, ${m2} mate in 2, ${blackToMove} with Black to move; each first move proven unique`);
if (G.PUZZLES.length < 20 || G.PUZZLES.length > 30) err(`need 20 to 30 puzzles, have ${G.PUZZLES.length}`);

/* ---------- 3. sudoku ---------- */
console.log("sudoku");
/* an independent solution counter (not the engine's) so uniqueness is checked twice */
function countSolutions(s, limit){
  const g = s.split("").map(Number); let n = 0;
  const can = (i, v) => { const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3;
    for (let k = 0; k < 9; k++){ if (g[r * 9 + k] === v || g[k * 9 + c] === v || g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false; } return true; };
  (function go(){
    let best = -1, opts = null;
    for (let i = 0; i < 81; i++){ if (g[i]) continue; const o = []; for (let v = 1; v <= 9; v++) if (can(i, v)) o.push(v); if (!opts || o.length < opts.length){ best = i; opts = o; if (o.length < 2) break; } }
    if (best < 0){ n++; return; }
    for (const v of opts){ g[best] = v; go(); g[best] = 0; if (n >= limit) return; }
  })();
  return n;
}
const validFull = s => { if (!/^[1-9]{81}$/.test(s)) return false; for (let k = 0; k < 9; k++){ const row = new Set(), col = new Set(), box = new Set();
  for (let j = 0; j < 9; j++){ row.add(s[k * 9 + j]); col.add(s[j * 9 + k]); box.add(s[(3 * Math.floor(k / 3) + Math.floor(j / 3)) * 9 + 3 * (k % 3) + j % 3]); } if (row.size + col.size + box.size !== 27) return false; } return true; };
for (const level of ["easy", "medium", "hard"]){
  const clues = []; let bad = 0; const seen = new Set();
  for (let seed = 1; seed <= 50; seed++){
    const z = G.sdkGenerate(level, seed), tag = `sudoku ${level} #${seed}`;
    if (!/^[0-9]{81}$/.test(z.puzzle)){ err(`${tag}: bad puzzle string`); bad++; continue; }
    if (!validFull(z.solution)){ err(`${tag}: solution is not a valid grid`); bad++; continue; }
    if ([...z.puzzle].some((ch, i) => ch !== "0" && ch !== z.solution[i])){ err(`${tag}: givens disagree with the solution`); bad++; }
    const n = countSolutions(z.puzzle, 2); if (n !== 1){ err(`${tag}: ${n} solutions`); bad++; }
    if (G.sdkSolve(z.puzzle.split("").map(Number), 2).count !== 1){ err(`${tag}: engine solver disagrees`); bad++; }
    const c = [...z.puzzle].filter(ch => ch !== "0").length; clues.push(c); if (c !== z.clues) err(`${tag}: clue count mismatch`);
    if (JSON.stringify(G.sdkGenerate(level, seed)) !== JSON.stringify(z)) err(`${tag}: not deterministic`);
    seen.add(z.puzzle);
  }
  if (seen.size !== 50) err(`sudoku ${level}: only ${seen.size} distinct puzzles from 50 seeds`);
  const min = Math.min(...clues), max = Math.max(...clues), avg = (clues.reduce((a, b) => a + b, 0) / clues.length).toFixed(1);
  console.log(`  ${bad ? "FAIL" : "ok  "} ${level}: 50 puzzles valid and unique, clues ${min}-${max} (mean ${avg}), deterministic`);
  if (min < G.SDK_LEVELS[level]) err(`sudoku ${level}: fewer clues than the target`);
}
{ const e = G.sdkGenerate("easy", 1), m = G.sdkGenerate("medium", 1), h = G.sdkGenerate("hard", 1); if (!(e.clues > m.clues && m.clues > h.clues)) err("sudoku levels are not ordered by clue count"); }

/* ---------- 4. Arabic words ---------- */
console.log("Arabic words");
const W = JSON.parse(readFileSync(join(ROOT, "content", "games", "arabic-words.json"), "utf8"));
const AR = /^[ء-ي]$/, norm = s => s.replace(/[ً-ْٰ]/g, "").replace(/[أإآؤئء]/g, "ء").replace(/ى/g, "ي");
const wids = new Set();
for (const it of W.root || []){
  const tag = `${it.id} ${it.word}`;
  if (wids.has(it.id)) err(`${tag}: duplicate id`); wids.add(it.id);
  for (const k of ["word", "root", "pattern", "meaningAr", "meaningEn"]) if (typeof it[k] !== "string" || !it[k].trim()) err(`${tag}: missing ${k}`);
  if (!Array.isArray(it.options) || it.options.length !== 4 || new Set(it.options).size !== 4) err(`${tag}: needs 4 unique options`);
  else if (!it.options.includes(it.root)) err(`${tag}: the root is not among the options`);
  const letters = it.root.split(" "); if (letters.length !== 3 || !letters.every(l => AR.test(l))) err(`${tag}: root must be three Arabic letters`);
  for (const o of it.options || []){ const l = o.split(" "); if (l.length !== 3 || !l.every(x => AR.test(x))) err(`${tag}: option "${o}" is not three letters`); }
  /* the root letters appear in the word in order (hamza seats and alif maqsura normalised); weak roots: the sound letters only */
  const w = norm(it.word), need = letters.map(norm).filter(l => !(it.weak && (l === "و" || l === "ي")));
  let pos = -1; const inOrder = need.every(l => { pos = w.indexOf(l, pos + 1); return pos >= 0; });
  if (!inOrder) err(`${tag}: root letters ${it.root} are not in the word in order`);
  if (it.weak && need.length === 3) err(`${tag}: marked weak but has no weak letter`);
  if (it.word.replace(/[ً-ْ]/g, "").length < 3) err(`${tag}: word too short`);
}
const missWords = new Set();
for (const it of W.missing || []){
  const tag = `${it.id} ${it.word}`;
  if (wids.has(it.id)) err(`${tag}: duplicate id`); wids.add(it.id);
  for (const k of ["word", "answer", "meaningAr", "meaningEn"]) if (typeof it[k] !== "string" || !it[k].trim()) err(`${tag}: missing ${k}`);
  if (!Number.isInteger(it.index) || it.index < 0 || it.index >= it.word.length) err(`${tag}: index out of range`);
  else if (it.word[it.index] !== it.answer) err(`${tag}: letter at index ${it.index} is ${it.word[it.index]}, not ${it.answer}`);
  if (!Array.isArray(it.options) || it.options.length !== 4 || new Set(it.options).size !== 4) err(`${tag}: needs 4 unique options`);
  else { if (!it.options.includes(it.answer)) err(`${tag}: answer not among options`); if (!it.options.every(o => AR.test(o))) err(`${tag}: options must be single Arabic letters`); }
  /* a distractor must not rebuild any word in the data set (a cheap guard; the full check was done by hand) */
  missWords.add(it.word);
}
const allWords = new Set([...(W.root || []).map(x => x.word), ...missWords]);
for (const it of W.missing || []) for (const o of it.options || []){ if (o === it.answer) continue; const alt = it.word.slice(0, it.index) + o + it.word.slice(it.index + 1); if (allWords.has(alt)) err(`${it.id}: option ${o} makes another real word (${alt})`); }
console.log(`  root ${(W.root || []).length} items, missing letter ${(W.missing || []).length} items`);
if ((W.root || []).length < 40 || (W.missing || []).length < 40) err("need at least 40 items per mode");

/* ---------- 5. logic ---------- */
console.log("logic");
const primes = n => { const out = []; for (let k = 2; out.length < n; k++) if (out.every(p => k % p)) out.push(k); return out; };
const fact = n => n <= 1 ? 1 : n * fact(n - 1);
const lookSay = s => s.replace(/(.)\1*/g, m => m.length + m[0]);
function terms(rule, n){ const out = [];
  switch (rule.t){
    case "arith": for (let i = 0; i < n; i++) out.push(rule.a + i * rule.d); break;
    case "geom": for (let i = 0; i < n; i++) out.push(rule.a * rule.r ** i); break;
    case "squares": for (let i = 0; i < n; i++) out.push((rule.from + i) ** 2); break;
    case "cubes": for (let i = 0; i < n; i++) out.push((rule.from + i) ** 3); break;
    case "fib": { let a = rule.a, b = rule.b; for (let i = 0; i < n; i++){ out.push(a); [a, b] = [b, a + b]; } break; }
    case "primes": out.push(...primes(n)); break;
    case "tri": for (let i = 1; i <= n; i++) out.push(i * (i + 1) / 2); break;
    case "pronic": for (let i = 1; i <= n; i++) out.push(i * (i + 1)); break;
    case "fact": for (let i = 1; i <= n; i++) out.push(fact(i)); break;
    case "alt": { let x = rule.a; for (let i = 0; i < n; i++){ out.push(x); const [op, v] = rule.ops[i % rule.ops.length]; x = op === "*" ? x * v : op === "+" ? x + v : x - v; } break; }
    case "diff": { let x = rule.a, d = rule.d; for (let i = 0; i < n; i++){ out.push(x); x += d; d += rule.step; } break; }
    case "looksay": { let s = rule.a; for (let i = 0; i < n; i++){ out.push(s); s = lookSay(s); } break; }
    case "letters": for (let i = 0; i < n; i++) out.push(String.fromCharCode(65 + i) + String.fromCharCode(90 - i)); break;
    case "cycle": for (let i = 0; i < n; i++) out.push(rule.items[i % rule.items.length]); break;
    default: return null;
  } return out.map(String); }
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function solve(it){ const c = it.check;
  switch (c.t){
    case "order": { const score = c.names.map(() => 0); for (const [a, b] of c.taller){ score[a]++; score[b]--; } /* consistent chain: rank by wins */
      const order = c.names.map((_, i) => i).sort((x, y) => score[y] - score[x]); return c.ask === "min" ? order[order.length - 1] : order[0]; }
    case "day": return DAYS[(((c.known - c.knownOffset + c.ask) % 7) + 7) % 7];
    case "race": return c.passed;
    case "age": { for (let y = 0; y < 200; y++) if (c.father + y === 2 * (c.son + y)) return String(y); return null; }
    case "clock": { const t = (c.h * 60 + c.m + c.add) % 720, h = Math.floor(t / 60) || 12; return `${h}:${String(t % 60).padStart(2, "0")}`; }
    case "rate": { const perMachineMin = c.minutes * c.machines / c.parts; return String(perMachineMin * c.parts2 / c.machines2); }
    default: return undefined;
  } }
const optText = o => Array.isArray(o) ? o[1] : String(o);
const lids = new Set(); let recomputed = 0;
for (const it of G.LOGIC){
  const tag = it.id;
  if (lids.has(it.id)) err(`${tag}: duplicate id`); lids.add(it.id);
  if (!Array.isArray(it.options) || it.options.length !== 4 || new Set(it.options.map(optText)).size !== 4) err(`${tag}: needs 4 unique options`);
  if (!(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < it.options.length)) err(`${tag}: answer index out of range`);
  if (!it.ex || !it.ex[0] || !it.ex[1] || !it.q || !it.q[0] || !it.q[1]) err(`${tag}: question and explanation need Arabic and English`);
  const correct = optText(it.options[it.answer]);
  if (it.kind === "seq"){
    const t = terms(it.rule, it.seq.length + 1); if (!t){ err(`${tag}: unknown rule`); continue; }
    if (t.slice(0, -1).join(",") !== it.seq.map(String).join(",")) err(`${tag}: shown terms ${it.seq} do not follow the rule (${t.slice(0, -1)})`);
    if (t[t.length - 1] !== correct) err(`${tag}: rule gives ${t[t.length - 1]}, answer says ${correct}`);
    if (it.options.filter(o => optText(o) === t[t.length - 1]).length !== 1) err(`${tag}: the right answer must appear exactly once`);
    recomputed++;
  } else {
    const s = solve(it); if (s === undefined){ err(`${tag}: no check`); continue; }
    if (it.check.t === "order"){ if (it.answer !== s) err(`${tag}: computed ${s}, answer ${it.answer}`); }
    else if (it.check.t === "race"){ if (it.answer !== s - 1) err(`${tag}: computed place ${s}, answer index ${it.answer}`); }
    else if (correct !== s) err(`${tag}: computed ${s}, answer says ${correct}`);
    recomputed++;
  }
}
console.log(`  ${G.LOGIC.length} items, ${recomputed} answers recomputed`);
if (G.LOGIC.length < 20) err("need 20 logic items");

/* ---------- 5b. the generated logic pack ---------- */
/* the bank the logic game now plays from: built by tools/games/puzzles/generate.mjs, re-solved by solve.mjs, which
   works every answer out again from the premises alone and fails here if one disagrees */
console.log("logic pack");
const PACK_PATH = join(ROOT, "content", "games", "logic-pack.json");
if (!existsSync(PACK_PATH)) err("content/games/logic-pack.json is missing: run node tools/games/puzzles/generate.mjs");
else {
  const pack = JSON.parse(readFileSync(PACK_PATH, "utf8"));
  const items = Array.isArray(pack.puzzles) ? pack.puzzles : [];
  if (items.length < 400) err(`the pack holds ${items.length} puzzles, expected at least 400`);
  for (const t of [1, 2, 3]) if (!(pack.totals && pack.totals[t] >= 100)) err(`tier ${t} holds ${pack.totals && pack.totals[t]}, expected at least 100`);
  const fams = new Set(items.map(x => x.f));
  if (fams.size < 15) err(`the pack draws on ${fams.size} families, expected at least 15`);
  const run = spawnSync(process.execPath, [join(ROOT, "tools", "games", "puzzles", "solve.mjs"), "--quiet"], {encoding: "utf8"});
  if (run.status !== 0) err(`the pack does not re-solve from its premises:\n${(run.stdout || "") + (run.stderr || "")}`);
  else console.log(`  ${items.length} puzzles in ${fams.size} families, every answer re-solved from its premises`);
}

/* ---------- 6. memory ---------- */
console.log("memory");
for (const [k, th] of Object.entries(G.MEMORY)){
  const txt = c => Array.isArray(c) ? c.join("|") : String(c), all = th.pairs.flat().map(txt);
  if (th.pairs.length < 8) err(`memory ${k}: needs at least 8 pairs for a 4x4 grid`);
  if (new Set(all).size !== all.length) err(`memory ${k}: duplicate card text`);
  if (th.pairs.some(p => p.length !== 2 || p.some(c => !txt(c).trim()))) err(`memory ${k}: malformed pair`);
  console.log(`  ${k}: ${th.pairs.length} pairs`);
}

/* ---------- 7. mastermind ---------- */
/* the clue is checked against a second, independent count (all shared digits minus the exact ones), on every pair of codes
   in every round; then every secret of every round is played out by always guessing the first code that fits every clue
   so far, which is what the nudge offers, and must be found within the guess limit */
console.log("mastermind");
{
  const MM = require(join(ROOT, "js", "games-mastermind.js"));
  for (const {len, sym} of MM.ROUNDS){
    const codes = MM.allCodes(len, sym);
    if (codes.length !== Math.pow(sym, len) || new Set(codes).size !== codes.length) err(`mastermind ${len}x${sym}: ${codes.length} codes, expected ${Math.pow(sym, len)} distinct`);
    const tally = c => { const t = Array(sym + 1).fill(0); for (const ch of c) t[+ch]++; return t; }, T = new Map(codes.map(c => [c, tally(c)]));
    let bad = 0;
    for (const a of codes) for (const b of codes){
      const ta = T.get(a), tb = T.get(b); let shared = 0, exact = 0;
      for (let d = 1; d <= sym; d++) shared += Math.min(ta[d], tb[d]);
      for (let i = 0; i < len; i++) if (a[i] === b[i]) exact++;
      const r = MM.score(a, b);
      if (r.exact !== exact || r.near !== shared - exact){ if (bad++ < 3) err(`mastermind ${len}x${sym}: clue for ${a} / ${b} is ${r.exact},${r.near}, expected ${exact},${shared - exact}`); }
    }
    let worst = 0;
    for (const secret of codes){
      const history = []; let found = false;
      for (let turn = 1; turn <= MM.MAX; turn++){
        const g = MM.nudge(len, sym, history);
        if (!g){ err(`mastermind ${len}x${sym}: no code fits the clues for ${secret}`); break; }
        const r = MM.score(secret, g); history.push({guess: g, exact: r.exact, near: r.near});
        if (r.exact === len){ found = true; worst = Math.max(worst, turn); break; }
      }
      if (!found) err(`mastermind ${len}x${sym}: ${secret} is not found within ${MM.MAX} guesses`);
    }
    console.log(`  ${len} digits from 1 to ${sym}: ${codes.length} codes, every clue checked, every code found in at most ${worst} of ${MM.MAX} guesses`);
  }
}

console.log(`\n${errors.length ? `${errors.length} problem(s)` : "games OK"} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(errors.length ? 1 : 0);
