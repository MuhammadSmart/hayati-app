/* Nonogram (Issue #37, Batch 1). The rules are the whole game: each row and each column carries the lengths of its
   filled runs, in order, and the picture is the grid that satisfies every clue at once. There is no scoring, no timer
   and no streak. This file is pure: no DOM, no storage, no content. The game screen draws what it returns, and
   tools/games/nonogram.mjs uses the same code to prove that a shipped puzzle has exactly one solution. */
(function (root) {
  const UNKNOWN = -1, EMPTY = 0, FILLED = 1;

  /* every way one line of n cells can carry the given runs, as a bit mask of the filled cells.
     Runs are separated by at least one empty cell, which is what makes the start bound exact. */
  function linePlacements(n, runs) {
    if (!runs.length) return [0];
    const out = [];
    const walk = (i, start, mask) => {
      if (i === runs.length) { out.push(mask); return; }
      const run = runs[i];
      const rest = runs.slice(i + 1).reduce((a, r) => a + r + 1, 0);
      for (let at = start; at + run + rest <= n; at++) {
        let m = mask;
        for (let k = 0; k < run; k++) m |= 1 << (at + k);
        walk(i + 1, at + run + 1, m);
      }
    };
    walk(0, 0, 0);
    return out;
  }

  /* the placements that agree with the cells already decided on this line */
  function fits(n, runs, cells) {
    return linePlacements(n, runs).filter(m => {
      for (let i = 0; i < n; i++) {
        const bit = (m >> i) & 1, c = cells[i];
        if (c === FILLED && !bit) return false;
        if (c === EMPTY && bit) return false;
      }
      return true;
    });
  }

  /* a cell no placement allows stays unknown; a cell every placement agrees on can be filled in without guessing */
  function forced(n, runs, cells) {
    const ps = fits(n, runs, cells);
    const out = [];
    for (let i = 0; i < n; i++) {
      const bit = 1 << i;
      if (ps.every(m => m & bit)) out.push([i, FILLED]);
      else if (ps.every(m => !(m & bit))) out.push([i, EMPTY]);
    }
    return out;
  }

  const line = (grid, i, vertical) => vertical
    ? grid.map(row => row[i])
    : grid[i].slice();

  function consistent(grid, rows, cols) {
    const n = grid.length;
    for (let i = 0; i < n; i++) if (!fits(n, rows[i], line(grid, i, false)).length) return false;
    for (let i = 0; i < n; i++) if (!fits(n, cols[i], line(grid, i, true)).length) return false;
    return true;
  }

  /* fill in every cell that every remaining solution agrees on, until nothing moves. Returns null when the
     current grid cannot be completed at all, which is how the game knows a wrong square was filled. */
  function propagate(grid, rows, cols) {
    const n = grid.length, g = grid.map(r => r.slice());
    let moved = true;
    while (moved) {
      moved = false;
      for (let i = 0; i < n; i++) {
        const cells = line(g, i, false);
        if (!fits(n, rows[i], cells).length) return null;
        for (const [j, v] of forced(n, rows[i], cells)) if (g[i][j] !== v) { g[i][j] = v; moved = true; }
      }
      for (let j = 0; j < n; j++) {
        const cells = line(g, j, true);
        if (!fits(n, cols[j], cells).length) return null;
        for (const [i, v] of forced(n, cols[j], cells)) if (g[i][j] !== v) { g[i][j] = v; moved = true; }
      }
    }
    return g;
  }

  /* how many solutions exist, counted up to `limit`. A puzzle is fair only when this is exactly 1. */
  function countSolutions(rows, cols, limit) {
    const n = rows.length;
    const blank = Array.from({ length: n }, () => Array(n).fill(UNKNOWN));
    let found = 0;
    const search = grid => {
      const g = propagate(grid, rows, cols);
      if (!g || found >= (limit || 2)) return;
      let best = null;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (g[i][j] === UNKNOWN && (!best || fits(n, rows[i], line(g, i, false)).length < best.branches)) {
          best = { i, j, branches: fits(n, rows[i], line(g, i, false)).length };
        }
      }
      if (!best) { found++; return; }
      for (const v of [FILLED, EMPTY]) {
        const next = g.map(r => r.slice());
        next[best.i][best.j] = v;
        search(next);
        if (found >= (limit || 2)) return;
      }
    };
    search(blank);
    return found;
  }

  const runsOf = cells => {
    const runs = [];
    let run = 0;
    for (const c of cells) { if (c === FILLED) run++; else if (run) { runs.push(run); run = 0; } }
    if (run) runs.push(run);
    return runs;
  };

  function cluesFrom(grid) {
    const n = grid.length;
    const rows = grid.map(r => runsOf(r));
    const cols = [];
    for (let j = 0; j < n; j++) cols.push(runsOf(grid.map(r => r[j])));
    return { rows, cols };
  }

  const isSolved = (grid, rows, cols) => {
    const n = grid.length;
    for (let i = 0; i < n; i++) {
      if (grid[i].some(c => c === UNKNOWN)) return false;
      if (runsOf(grid[i]).join(',') !== rows[i].join(',')) return false;
    }
    for (let j = 0; j < n; j++) if (runsOf(grid.map(r => r[j])).join(',') !== cols[j].join(',')) return false;
    return true;
  };

  /* deterministic per seed, so a puzzle can be reproduced and re-proved later */
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* a puzzle is shipped only when the solver finds exactly one solution; a random picture that fails that test is
     thrown away rather than patched, because patching is how a puzzle quietly stops being fair */
  function generate(seed, n) {
    n = n || 5;
    const next = rng(seed);
    for (let attempt = 0; attempt < 200; attempt++) {
      const grid = Array.from({ length: n }, () => Array.from({ length: n }, () => (next() < 0.55 ? FILLED : EMPTY)));
      const { rows, cols } = cluesFrom(grid);
      if (!rows.every(r => r.length) || !cols.every(c => c.length)) continue;   // an empty line teaches nothing
      if (countSolutions(rows, cols, 2) !== 1) continue;
      return { n, rows, cols, solution: grid, seed, attempt };
    }
    return null;
  }

  /* one cell the player can prove from what is on the board, for the hint button and the tutorial */
  function hint(grid, rows, cols) {
    const n = grid.length;
    const g = propagate(grid, rows, cols);
    if (!g) return null;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (grid[i][j] === UNKNOWN && g[i][j] !== UNKNOWN) return { i, j, v: g[i][j] };
    }
    return null;
  }

  root.HayatiNonogram = { UNKNOWN, EMPTY, FILLED, linePlacements, fits, forced, consistent, propagate, countSolutions, cluesFrom, isSolved, generate, hint, runsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.HayatiNonogram;
})(typeof window !== 'undefined' ? window : globalThis);
