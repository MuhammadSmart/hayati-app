/* Mastermind (Issue #37, Batch 2). A hidden code of digits; each guess is answered with how many digits are in the right
   place and how many more are in the code but elsewhere. Nothing else is said, so the whole game is deduction from those
   two numbers. The nudge offers a code that fits every answer so far, and the verifier proves that always taking such a
   code finds every secret within the guess limit. This file is pure: no DOM, no storage, no content. */
(function (root) {
  /* three rounds; digits may repeat in every round */
  const ROUNDS = [{ len: 3, sym: 4 }, { len: 4, sym: 5 }, { len: 4, sym: 6 }];
  const MAX = 10;

  const isCode = (s, len, sym) => typeof s === "string" && s.length === len && [...s].every(ch => ch >= "1" && ch <= String(sym));

  /* exact: right digit, right place. near: digits shared beyond those, each digit counted as often as both codes hold it */
  function score(secret, guess) {
    let exact = 0, near = 0;
    const a = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], b = a.slice();
    for (let i = 0; i < secret.length; i++) {
      if (secret[i] === guess[i]) exact++;
      else { a[+secret[i]]++; b[+guess[i]]++; }
    }
    for (let d = 1; d <= 9; d++) near += Math.min(a[d], b[d]);
    return { exact, near };
  }

  /* every code of a round, in counting order: "111", "112", ...; built once per round and handed out as a copy */
  const ALL = {};
  function allCodes(len, sym) {
    const k = len + "x" + sym;
    if (!ALL[k]) {
      const out = [];
      const walk = s => { if (s.length === len) { out.push(s); return; } for (let d = 1; d <= sym; d++) walk(s + d); };
      walk("");
      ALL[k] = out;
    }
    return ALL[k].slice();
  }

  /* history: [{guess, exact, near}] as the game answered them */
  const fits = (code, history) => history.every(h => { const r = score(code, h.guess); return r.exact === h.exact && r.near === h.near; });
  const candidates = (len, sym, history) => allCodes(len, sym).filter(c => fits(c, history));
  const nudge = (len, sym, history) => candidates(len, sym, history)[0] || null;

  const randomCode = (len, sym, rnd) => Array.from({ length: len }, () => 1 + Math.floor((rnd || Math.random)() * sym)).join("");

  root.HayatiMastermind = { ROUNDS, MAX, isCode, score, allCodes, fits, candidates, nudge, randomCode };
  if (typeof module !== "undefined" && module.exports) module.exports = root.HayatiMastermind;
})(typeof window !== "undefined" ? window : globalThis);
