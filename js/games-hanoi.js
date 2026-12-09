/* Tower of Hanoi (Issue #37, Batch 1). The rules are the whole game: three pegs, one disc at a time, and never a larger
   disc on a smaller one. The shortest way to move n discs is 2^n - 1 moves, and the move that keeps a player on that
   shortest path can be computed from where the discs are right now, which is what the nudge uses and what the verifier
   re-proves. This file is pure: no DOM, no storage, no content. The game screen draws what it returns. */
(function (root) {
  const PEGS = 3;

  /* a state is three arrays of disc sizes, bottom first: [[3, 2, 1], [], []] */
  const start = n => [Array.from({ length: n }, (_, i) => n - i), [], []];
  const top = (pegs, i) => (pegs[i].length ? pegs[i][pegs[i].length - 1] : 0);

  function isLegal(pegs, from, to) {
    if (!(from >= 0 && from < PEGS && to >= 0 && to < PEGS) || from === to) return false;
    const disc = top(pegs, from);
    if (!disc) return false;
    const under = top(pegs, to);
    return !under || disc < under;
  }

  const moves = pegs => {
    const out = [];
    for (let from = 0; from < PEGS; from++) for (let to = 0; to < PEGS; to++) if (isLegal(pegs, from, to)) out.push({ from, to });
    return out;
  };

  /* returns a new state; an illegal move returns null rather than a silently wrong board */
  function apply(pegs, from, to) {
    if (!isLegal(pegs, from, to)) return null;
    const next = pegs.map(p => p.slice());
    next[to].push(next[from].pop());
    return next;
  }

  const isSolved = (pegs, n) => pegs[2].length === n && pegs[0].length === 0 && pegs[1].length === 0;
  const optimalLength = n => Math.pow(2, n) - 1;

  /* the disc n sits either on the target peg, in which case the remaining problem is discs 1..n-1 on the same peg, or
     somewhere else, in which case discs 1..n-1 must first clear out of the way onto the third peg. That recursion is the
     whole solution, and it is why the game teaches one idea rather than n tricks. */
  function nextMove(pegs, n, target) {
    target = target === undefined ? 2 : target;
    if (n <= 0) return null;
    const from = pegs.findIndex(p => p.indexOf(n) >= 0);
    if (from < 0) return null;
    if (from === target) return nextMove(pegs, n - 1, target);
    const spare = 3 - from - target;
    const inner = nextMove(pegs, n - 1, spare);
    return inner || { from, to: target };
  }

  /* every move of one shortest path, for the verifier and for "show me" */
  function pathFrom(pegs, n, target) {
    const out = [];
    let cur = pegs.map(p => p.slice());
    for (let guard = 0; guard <= optimalLength(n) + 1; guard++) {
      const m = nextMove(cur, n, target);
      if (!m) return out;
      const next = apply(cur, m.from, m.to);
      if (!next) return null;
      out.push(m);
      cur = next;
    }
    return null;
  }

  root.HayatiHanoi = { PEGS, start, top, isLegal, moves, apply, isSolved, optimalLength, nextMove, pathFrom };
  if (typeof module !== "undefined" && module.exports) module.exports = root.HayatiHanoi;
})(typeof window !== "undefined" ? window : globalThis);
