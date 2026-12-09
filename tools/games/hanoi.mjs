// Proves the Tower of Hanoi rules and the nudge. Checks, for 3, 4 and 5 discs, that one shortest path from the start is
// exactly 2^n - 1 moves, that every move in it is legal, and that it ends solved. Then, for every state reachable with up
// to 4 discs, that the nudge move reduces the true distance to the goal by exactly one, measured by breadth-first search
// over the reachable states rather than by trusting the recursion that produced it.
// Usage: node tools/games/hanoi.mjs   → prints a summary and "hanoi OK", exits 1 on any failure.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const H = require(join(ROOT, "js", "games-hanoi.js"));

const errors = [];
const err = m => { errors.push(m); console.log("  FAIL " + m); };
const key = pegs => pegs.map(p => p.join(",")).join("|");

/* 1. a shortest path from the start */
for (const n of [3, 4, 5]) {
  const path = H.pathFrom(H.start(n), n);
  if (!Array.isArray(path)) { err(`${n} discs: no path`); continue; }
  if (path.length !== H.optimalLength(n)) err(`${n} discs: path is ${path.length} moves, shortest is ${H.optimalLength(n)}`);
  let cur = H.start(n);
  for (const m of path) {
    const next = H.apply(cur, m.from, m.to);
    if (!next) { err(`${n} discs: illegal move ${m.from}->${m.to}`); break; }
    cur = next;
  }
  if (!H.isSolved(cur, n)) err(`${n} discs: path does not end solved`);
}

/* 2. the nudge is optimal from every reachable state, up to 4 discs */
for (const n of [3, 4]) {
  const all = new Map([[key(H.start(n)), H.start(n)]]);
  const queue = [H.start(n)];
  while (queue.length) {
    const cur = queue.shift();
    for (const m of H.moves(cur)) {
      const next = H.apply(cur, m.from, m.to), k = key(next);
      if (!all.has(k)) { all.set(k, next); queue.push(next); }
    }
  }
  /* distance to the goal, computed from the goal backwards, since every move is reversible */
  const goal = H.start(n).map(() => []); goal[2] = Array.from({ length: n }, (_, i) => n - i);
  const dist = new Map([[key(goal), 0]]);
  const q2 = [goal];
  while (q2.length) {
    const cur = q2.shift(), d = dist.get(key(cur));
    for (const m of H.moves(cur)) {
      const next = H.apply(cur, m.from, m.to), k = key(next);
      if (!dist.has(k)) { dist.set(k, d + 1); q2.push(next); }
    }
  }
  if (all.size !== Math.pow(3, n)) err(`${n} discs: reached ${all.size} states, expected ${Math.pow(3, n)}`);
  let checked = 0;
  for (const [k, cur] of all) {
    const here = dist.get(k);
    if (here === undefined) { err(`${n} discs: state ${k} cannot reach the goal`); continue; }
    if (here === 0) continue;
    const m = H.nextMove(cur, n);
    if (!m) { err(`${n} discs: no nudge from ${k}`); continue; }
    const next = H.apply(cur, m.from, m.to);
    if (!next) { err(`${n} discs: nudge ${m.from}->${m.to} is illegal at ${k}`); continue; }
    const after = dist.get(key(next));
    if (after !== here - 1) err(`${n} discs: nudge at ${k} leaves ${after} moves, shortest from there is ${here - 1}`);
    checked++;
  }
  console.log(`  ${n} discs: ${checked} states nudged, each one move closer`);
}

/* 3. illegal moves are refused rather than played */
const s3 = H.start(3);
if (H.apply(s3, 0, 0) !== null) err("a move onto its own peg was allowed");
if (H.apply(s3, 1, 2) !== null) err("a move from an empty peg was allowed");
const afterOne = H.apply(s3, 0, 2);
if (!afterOne) err("the first legal move was refused");
else if (H.apply(afterOne, 2, 0) === null) err("moving the same disc back was refused");
const big = H.apply(H.apply(s3, 0, 1), 0, 2);
if (big && H.apply(big, 2, 1) !== null) err("a larger disc was allowed onto a smaller one");

console.log(errors.length ? `\nhanoi FAILED: ${errors.length} problem(s)` : `\nhanoi OK: shortest paths for 3, 4 and 5 discs, and every nudge up to 4 discs is optimal`);
process.exit(errors.length ? 1 : 0);
