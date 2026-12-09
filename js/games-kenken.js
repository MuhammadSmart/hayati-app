/* KenKen (Issue #37, Batch 1). The rules are the whole game: a Latin square, each row and each column holding 1..n once,
   with the grid cut into cages that carry a target and an operation. Nothing here guesses: a puzzle is only fit to ship
   when a search finds exactly one grid that satisfies every row, every column and every cage, which is what the solver in
   this file counts. This file is pure: no DOM, no storage, no content. The game screen draws what it returns. */
(function (root) {
  const OPS = ["+", "-", "*", "/"];

  /* a puzzle is {n, cages: [{cells: [[r, c], ...], op, target}]}; a solution is n rows of 1..n */
  function ownerOf(n, cages) {
    const owner = Array.from({ length: n }, () => Array(n).fill(-1));
    cages.forEach((c, i) => c.cells.forEach(([r, col]) => { owner[r][col] = i; }));
    return owner;
  }

  function targetOk(cage, vals) {
    const v = vals.slice().sort((a, b) => a - b);
    if (v.length === 1) return !cage.op && v[0] === cage.target;
    if (cage.op === "+") return v.reduce((a, b) => a + b, 0) === cage.target;
    if (cage.op === "*") return v.reduce((a, b) => a * b, 1) === cage.target;
    if (v.length !== 2) return false;
    if (cage.op === "-") return v[1] - v[0] === cage.target;
    if (cage.op === "/") return v[0] !== 0 && v[1] % v[0] === 0 && v[1] / v[0] === cage.target;
    return false;
  }

  /* a cage with empty squares still has to be reachable: the sum cannot pass the target, and the product must divide it */
  function partialOk(cage, vals) {
    const known = vals.filter(v => v > 0);
    if (!known.length) return true;
    if (cage.op === "+") return known.reduce((a, b) => a + b, 0) <= cage.target;
    if (cage.op === "*") { const p = known.reduce((a, b) => a * b, 1); return p > 0 && cage.target % p === 0; }
    if (cage.op === "-") return known.length < 2 || Math.max(...known) - Math.min(...known) <= cage.target;
    if (cage.op === "/") return known.length < 2 || (Math.max(...known) % Math.min(...known) === 0 && Math.max(...known) / Math.min(...known) <= cage.target);
    return known.length < 1;
  }

  /* counts solutions up to limit (2 is enough to prove uniqueness); returns the grids found */
  function solve(n, cages, limit) {
    limit = limit || 2;
    const owner = ownerOf(n, cages);
    const grid = Array.from({ length: n }, () => Array(n).fill(0));
    const out = [];
    const rowHas = Array.from({ length: n }, () => new Set());
    const colHas = Array.from({ length: n }, () => new Set());
    function cageState(i) {
      const cage = cages[i], vals = cage.cells.map(([r, c]) => grid[r][c]);
      if (vals.some(v => v === 0)) return partialOk(cage, vals);
      return targetOk(cage, vals);
    }
    function dfs(pos) {
      if (out.length >= limit) return;
      if (pos === n * n) { out.push(grid.map(r => r.slice())); return; }
      const r = Math.floor(pos / n), c = pos % n, ci = owner[r][c];
      for (let v = 1; v <= n; v++) {
        if (rowHas[r].has(v) || colHas[c].has(v)) continue;
        grid[r][c] = v; rowHas[r].add(v); colHas[c].add(v);
        if (cageState(ci)) dfs(pos + 1);
        grid[r][c] = 0; rowHas[r].delete(v); colHas[c].delete(v);
        if (out.length >= limit) return;
      }
    }
    dfs(0);
    return out;
  }

  const countSolutions = (n, cages, limit) => solve(n, cages, limit || 2).length;

  /* one solution, or null: used by the screen to check a player's grid without revealing it */
  const solutionOf = (n, cages) => { const s = solve(n, cages, 2); return s.length === 1 ? s[0] : null; };

  const latinOk = grid => {
    const n = grid.length;
    for (let i = 0; i < n; i++) {
      if (new Set(grid[i]).size !== n) return false;
      if (new Set(grid.map(r => r[i])).size !== n) return false;
    }
    return grid.every(r => r.every(v => v >= 1 && v <= n));
  };

  /* a cell is wrong when the player's number cannot be there in the one solution, which is a fact about the puzzle
     rather than about the player's arithmetic */
  function wrongCells(grid, solution) {
    const out = [];
    grid.forEach((row, r) => row.forEach((v, c) => { if (v && v !== solution[r][c]) out.push([r, c]); }));
    return out;
  }

  /* deterministic per seed, so a shipped puzzle can be regenerated and re-proved later */
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const shuffle = (arr, next) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* a random Latin square, built the same way a player would: fill a row, keep every choice consistent */
  function latinSquare(n, next) {
    const grid = Array.from({ length: n }, () => Array(n).fill(0));
    const rowHas = Array.from({ length: n }, () => new Set());
    const colHas = Array.from({ length: n }, () => new Set());
    function dfs(pos) {
      if (pos === n * n) return true;
      const r = Math.floor(pos / n), c = pos % n;
      for (const v of shuffle(Array.from({ length: n }, (_, i) => i + 1), next)) {
        if (rowHas[r].has(v) || colHas[c].has(v)) continue;
        grid[r][c] = v; rowHas[r].add(v); colHas[c].add(v);
        if (dfs(pos + 1)) return true;
        grid[r][c] = 0; rowHas[r].delete(v); colHas[c].delete(v);
      }
      return false;
    }
    return dfs(0) ? grid : null;
  }

  /* cages grow from a random cell into its neighbours, up to three squares, so every cage is connected */
  function cagesFor(n, solution, next) {
    const used = Array.from({ length: n }, () => Array(n).fill(false));
    const cages = [];
    const order = shuffle(Array.from({ length: n * n }, (_, i) => i), next);
    for (const start of order) {
      const r0 = Math.floor(start / n), c0 = start % n;
      if (used[r0][c0]) continue;
      const want = 1 + Math.floor(next() * 3);
      const cells = [[r0, c0]];
      used[r0][c0] = true;
      while (cells.length < want) {
        const around = [];
        for (const [r, c] of cells) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const r2 = r + dr, c2 = c + dc;
          if (r2 >= 0 && r2 < n && c2 >= 0 && c2 < n && !used[r2][c2] && !around.some(([a, b]) => a === r2 && b === c2)) around.push([r2, c2]);
        }
        if (!around.length) break;
        const [r2, c2] = around[Math.floor(next() * around.length)];
        cells.push([r2, c2]); used[r2][c2] = true;
      }
      const vals = cells.map(([r, c]) => solution[r][c]);
      let op = null, target = vals[0];
      if (vals.length === 1) { op = null; target = vals[0]; }
      else if (vals.length === 2) {
        const [a, b] = vals.slice().sort((x, y) => x - y);
        const choices = [["+", a + b], ["*", a * b]];
        if (b - a > 0) choices.push(["-", b - a]);
        if (a > 0 && b % a === 0) choices.push(["/", b / a]);
        const pick = choices[Math.floor(next() * choices.length)];
        op = pick[0]; target = pick[1];
      } else {
        op = next() < 0.5 ? "+" : "*";
        target = op === "+" ? vals.reduce((x, y) => x + y, 0) : vals.reduce((x, y) => x * y, 1);
      }
      cages.push({ cells, op, target });
    }
    return cages;
  }

  /* a puzzle is shipped only when exactly one grid satisfies it; anything else is thrown away rather than patched */
  function generate(seed, n) {
    const next = rng(seed);
    for (let attempt = 0; attempt < 60; attempt++) {
      const solution = latinSquare(n, next);
      if (!solution) continue;
      const cages = cagesFor(n, solution, next);
      if (cages.length < n + 1) continue;
      const found = solve(n, cages, 2);
      if (found.length !== 1) continue;
      if (found[0].map(r => r.join("")).join("|") !== solution.map(r => r.join("")).join("|")) continue;
      return { n, cages, solution, seed, attempt };
    }
    return null;
  }

  root.HayatiKenKen = { OPS, solve, countSolutions, solutionOf, latinOk, wrongCells, generate, targetOk, partialOk };
  if (typeof module !== "undefined" && module.exports) module.exports = root.HayatiKenKen;
})(typeof window !== "undefined" ? window : globalThis);
