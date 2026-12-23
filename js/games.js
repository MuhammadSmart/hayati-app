/* Play & Discover (تسلية مفيدة): chess puzzles, sudoku, an Arabic word game, memory pairs and logic challenges.
   Loaded after explore.js and before boot.js; shares the global scope. No libraries, no network except the bundled
   content/games/arabic-words.json, no timers that pressure, no streaks or points. Every set is finite.
   The pure part (chess rules, mate search, sudoku generator and solver, puzzle data) is the HayatiGames object below;
   it has no DOM or storage and is also loadable in node (tools/games/verify.mjs proves it with perft and searches).
   Storage: state.games[id] via put("games/<id>"):
     chess  {kind:"chess", cur: puzzle id, solved:[ids], updatedAt}
     sudoku {kind:"sudoku", level, seed, puzzle, solution, board (81 chars), notes {cell: "digits"}, undo:[[cell, prev, prevNotes]], conf, moves, done, updatedAt}
     words  {kind:"words", mode, round:[ids], i, ans:{id: choice}, updatedAt}
     memory {kind:"memory", theme, size, deck:[card ids], open:[i], matched:[i], moves, done, updatedAt}
     logic  {kind:"logic", round:[ids], i, ans:{id: choice}, updatedAt} */

(function(root){
  "use strict";
  /* ================= chess rules ================= */
  const FILES = "abcdefgh";
  const sqName = i => FILES[i & 7] + ((i >> 3) + 1);
  const sqIdx = s => (s.charCodeAt(0) - 97) + (s.charCodeAt(1) - 49) * 8;
  const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]; /* 0-3 straight, 4-7 diagonal (file, rank) */
  const RAYS = [], KN = [], KG = [];
  for (let s = 0; s < 64; s++){
    const f = s & 7, r = s >> 3; RAYS[s] = []; KN[s] = []; KG[s] = [];
    for (const [df, dr] of DIRS){ const ray = []; let x = f + df, y = r + dr; while (x >= 0 && x < 8 && y >= 0 && y < 8){ ray.push(y * 8 + x); x += df; y += dr; } RAYS[s].push(ray);
      if (f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8) KG[s].push((r + dr) * 8 + f + df); }
    for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) if (f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8) KN[s].push((r + dr) * 8 + f + df);
  }
  const isW = p => p !== "" && p === p.toUpperCase();
  const own = (p, w) => p !== "" && isW(p) === w;

  function parseFEN(fen){
    const [placement, turn, cas, ep, half, full] = String(fen).trim().split(/\s+/);
    const rows = placement.split("/"); if (rows.length !== 8) throw new Error("bad FEN: " + fen);
    const b = new Array(64).fill("");
    rows.forEach((row, i) => { let f = 0; const r = 7 - i; for (const ch of row){ if (/\d/.test(ch)) f += +ch; else { if (!/[prnbqkPRNBQK]/.test(ch) || f > 7) throw new Error("bad FEN: " + fen); b[r * 8 + f] = ch; f++; } } if (f !== 8) throw new Error("bad FEN row: " + fen); });
    let c = 0; if (cas && cas !== "-"){ if (cas.includes("K")) c |= 1; if (cas.includes("Q")) c |= 2; if (cas.includes("k")) c |= 4; if (cas.includes("q")) c |= 8; }
    return {b, w: turn !== "b", c, ep: ep && ep !== "-" ? sqIdx(ep) : -1, h: +half || 0, n: +full || 1};
  }
  function toFEN(p){
    const rows = [];
    for (let r = 7; r >= 0; r--){ let row = "", e = 0; for (let f = 0; f < 8; f++){ const x = p.b[r * 8 + f]; if (!x) e++; else { if (e){ row += e; e = 0; } row += x; } } if (e) row += e; rows.push(row); }
    const cas = (p.c & 1 ? "K" : "") + (p.c & 2 ? "Q" : "") + (p.c & 4 ? "k" : "") + (p.c & 8 ? "q" : "");
    return `${rows.join("/")} ${p.w ? "w" : "b"} ${cas || "-"} ${p.ep >= 0 ? sqName(p.ep) : "-"} ${p.h} ${p.n}`;
  }
  /* is square s attacked by the side "byW" (true = white) */
  function attacked(b, s, byW){
    const f = s & 7;
    if (byW){ if (f > 0 && s - 9 >= 0 && b[s - 9] === "P") return true; if (f < 7 && s - 7 >= 0 && b[s - 7] === "P") return true; }
    else { if (f < 7 && s + 9 < 64 && b[s + 9] === "p") return true; if (f > 0 && s + 7 < 64 && b[s + 7] === "p") return true; }
    const N = byW ? "N" : "n", K = byW ? "K" : "k", R = byW ? "R" : "r", B = byW ? "B" : "b", Q = byW ? "Q" : "q";
    for (const t of KN[s]) if (b[t] === N) return true;
    for (const t of KG[s]) if (b[t] === K) return true;
    for (let d = 0; d < 8; d++){ const ray = RAYS[s][d];
      for (let i = 0; i < ray.length; i++){ const x = b[ray[i]]; if (!x) continue; if (x === Q || x === (d < 4 ? R : B)) return true; break; } }
    return false;
  }
  const kingSq = (b, w) => b.indexOf(w ? "K" : "k");
  const inCheck = (p, w = p.w) => { const k = kingSq(p.b, w); return k >= 0 && attacked(p.b, k, !w); };
  /* pseudo-legal moves: {f, t, pr: promotion piece letter (lower case) or "", k: "" | "d" double push | "e" en passant | "c" castle} */
  function pseudo(p){
    const b = p.b, w = p.w, out = [];
    for (let s = 0; s < 64; s++){
      const x = b[s]; if (!own(x, w)) continue;
      const t = x.toLowerCase();
      if (t === "p"){
        const dir = w ? 8 : -8, r = s >> 3, f = s & 7, start = w ? 1 : 6, last = w ? 6 : 1;
        const push = (to, k) => { if (r === last) for (const pr of "qrbn") out.push({f: s, t: to, pr, k: ""}); else out.push({f: s, t: to, pr: "", k: k || ""}); };
        const one = s + dir;
        if (!b[one]){ push(one); if (r === start && !b[one + dir]) out.push({f: s, t: one + dir, pr: "", k: "d"}); }
        for (const df of [-1, 1]){ if (f + df < 0 || f + df > 7) continue; const to = one + df;
          if (b[to] && !own(b[to], w)) push(to); else if (to === p.ep) out.push({f: s, t: to, pr: "", k: "e"}); }
      } else if (t === "n" || t === "k"){
        for (const to of (t === "n" ? KN : KG)[s]) if (!own(b[to], w)) out.push({f: s, t: to, pr: "", k: ""});
        if (t === "k"){
          const home = w ? 4 : 60, en = !w;
          if (s === home){
            if ((p.c & (w ? 1 : 4)) && b[home + 3] === (w ? "R" : "r") && !b[home + 1] && !b[home + 2] && !attacked(b, home, en) && !attacked(b, home + 1, en) && !attacked(b, home + 2, en)) out.push({f: s, t: home + 2, pr: "", k: "c"});
            if ((p.c & (w ? 2 : 8)) && b[home - 4] === (w ? "R" : "r") && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(b, home, en) && !attacked(b, home - 1, en) && !attacked(b, home - 2, en)) out.push({f: s, t: home - 2, pr: "", k: "c"});
          }
        }
      } else {
        const d0 = t === "b" ? 4 : 0, d1 = t === "r" ? 4 : 8;
        for (let d = d0; d < d1; d++){ for (const to of RAYS[s][d]){ if (!b[to]){ out.push({f: s, t: to, pr: "", k: ""}); continue; } if (!own(b[to], w)) out.push({f: s, t: to, pr: "", k: ""}); break; } }
      }
    }
    return out;
  }
  const RIGHTS = {0: ~2, 7: ~1, 4: ~3, 56: ~8, 63: ~4, 60: ~12};
  function make(p, m){
    const b = p.b.slice(), x = b[m.f], w = p.w, cap = b[m.t];
    b[m.t] = m.pr ? (w ? m.pr.toUpperCase() : m.pr) : x; b[m.f] = "";
    if (m.k === "e") b[m.t + (w ? -8 : 8)] = "";
    if (m.k === "c"){ if (m.t === m.f + 2){ b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = ""; } else { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = ""; } }
    let c = p.c; if (RIGHTS[m.f] !== undefined) c &= RIGHTS[m.f]; if (RIGHTS[m.t] !== undefined) c &= RIGHTS[m.t];
    return {b, w: !w, c, ep: m.k === "d" ? (m.f + m.t) >> 1 : -1, h: (x.toLowerCase() === "p" || cap) ? 0 : p.h + 1, n: p.n + (w ? 0 : 1)};
  }
  function legal(p){ return pseudo(p).filter(m => { const q = make(p, m); return !inCheck(q, p.w); }); }
  function hasLegal(p){ for (const m of pseudo(p)){ if (!inCheck(make(p, m), p.w)) return true; } return false; }
  /* "mate" | "stalemate" | "check" | "" */
  function status(p){ const chk = inCheck(p); if (!hasLegal(p)) return chk ? "mate" : "stalemate"; return chk ? "check" : ""; }
  function perft(p, d){ if (d === 0) return 1; const ms = legal(p); if (d === 1) return ms.length; let n = 0; for (const m of ms) n += perft(make(p, m), d - 1); return n; }
  const uci = m => sqName(m.f) + sqName(m.t) + (m.pr || "");
  const findMove = (p, u) => legal(p).find(m => uci(m) === u) || null;
  function san(p, m){
    const x = p.b[m.f], t = x.toLowerCase(), cap = !!p.b[m.t] || m.k === "e";
    let s;
    if (m.k === "c") s = m.t > m.f ? "O-O" : "O-O-O";
    else if (t === "p") s = (cap ? FILES[m.f & 7] + "x" : "") + sqName(m.t) + (m.pr ? "=" + m.pr.toUpperCase() : "");
    else {
      const others = legal(p).filter(o => o.t === m.t && o.f !== m.f && p.b[o.f] === x);
      let dis = ""; if (others.length){ const sameFile = others.some(o => (o.f & 7) === (m.f & 7)), sameRank = others.some(o => (o.f >> 3) === (m.f >> 3));
        dis = !sameFile ? FILES[m.f & 7] : !sameRank ? String((m.f >> 3) + 1) : sqName(m.f); }
      s = t.toUpperCase() + dis + (cap ? "x" : "") + sqName(m.t);
    }
    const st = status(make(p, m)); return s + (st === "mate" ? "#" : st === "check" ? "+" : "");
  }
  /* ---- mate search ---- */
  const matesIn1 = p => legal(p).filter(m => status(make(p, m)) === "mate");
  /* can the side to move force mate within n of its own moves? */
  function forcedMate(p, n){
    for (const m of legal(p)){ const q = make(p, m), st = status(q); if (st === "mate") return true; if (n > 1 && st !== "stalemate" && legal(q).every(r => forcedMate(make(q, r), n - 1))) return true; }
    return false;
  }
  /* first moves that force mate in exactly n (n = 1 or 2) */
  function keyMoves(p, n){
    if (n === 1) return matesIn1(p);
    return legal(p).filter(m => { const q = make(p, m); if (status(q) !== "" && status(q) !== "check") return false; const rs = legal(q); return rs.length > 0 && rs.every(r => forcedMate(make(q, r), n - 1)); });
  }
  /* the defence that keeps mate furthest away, then leaves the fewest mating moves; ties go to the line written in the puzzle */
  function bestDefence(p, prefer){
    const rs = legal(p); if (!rs.length) return null;
    const score = r => { const q = make(p, r); if (!forcedMate(q, 1)) return 100; return -matesIn1(q).length; };
    let best = null, bs = -Infinity; for (const r of rs){ const s = score(r) + (prefer && uci(r) === prefer ? 0.5 : 0); if (s > bs){ bs = s; best = r; } }
    return best;
  }

  /* ================= chess puzzles =================
     Positions composed for Hayati (not taken from a database). tools/games/verify.mjs proves for every one: the side to move
     mates in exactly n, the first move is the only one that does, and the written line is legal and ends in mate. */
  const PATTERNS = {
    backrank:  ["مات الصف الأخير", "Back-rank mate", "الملك محبوس خلف بيادقه في الصف الأخير، فيكفي هجوم واحد على الصف كله.", "The king is shut in behind its own pawns, so one attack along the back rank is enough."],
    smothered: ["المات الخانق", "Smothered mate", "الملك محاط بقطعه، فلا يقدر أحد على صدّ الحصان ولا على الهرب منه.", "The king is boxed in by its own pieces, and nothing can block a knight's check."],
    anastasia: ["مات أنستازيا", "Anastasia's mate", "الحصان يغلق مربعات الهروب، والرخ يضرب على العمود المفتوح بجوار الملك.", "The knight takes away the escape squares and the rook strikes down the open file beside the king."],
    arabian:   ["المات العربي", "Arabian mate", "من أقدم أنماط المات: الحصان يحمي الرخ ويغطي مربع الهروب الأخير في الركن.", "One of the oldest mating patterns: the knight guards the rook and covers the king's last square in the corner."],
    boden:     ["مات بودن", "Boden's mate", "فيلان على قطرين متقاطعين يغلقان كل المربعات حول الملك المتحصّن.", "Two bishops on crossing diagonals close every square around the castled king."],
    epaulette: ["مات الكتّافة", "Epaulette mate", "قطع الملك نفسها على جانبيه تمنعه من الهروب، كالكتّافتين على الكتفين.", "The king's own pieces on both sides block its escape, like epaulettes on the shoulders."],
    opera:     ["مات الأوبرا", "Opera mate", "الرخ يضرب في الصف الأخير والفيل يحميه ويمنع الهروب.", "The rook mates on the back rank while a bishop protects it and covers the escape."],
    queenking: ["الوزير بحماية الملك", "Queen and king", "الوزير يقف ملاصقًا لملك الخصم، وملكك يحميه فلا يمكن أخذه.", "The queen stands right next to the enemy king, protected by your own king, so it cannot be taken."],
    damiano:   ["مات داميانو", "Damiano's mate", "بيدق متقدّم يحمي الوزير وهو يضرب أمام الملك مباشرة.", "An advanced pawn supports the queen as it lands right in front of the king."],
    lolli:     ["مات لولّي", "Lolli's mate", "بيدق على f6 (أو f3) يفتح الطريق للوزير ليضرب على g7.", "A pawn on f6 (or f3) supports the queen landing on g7."],
    battery:   ["بطارية الوزير والفيل", "Queen and bishop battery", "الفيل يحمي الوزير من بعيد على القطر الطويل، فيضرب الوزير ملاصقًا للملك.", "The bishop backs up the queen from afar on the long diagonal, so the queen can strike right next to the king."],
    greco:     ["مات جريكو", "Greco's mate", "الحصان يضحّي بنفسه ليفتح عمود h، والفيل يغلق مربع الهروب g8.", "The knight is given up to open the h-file, while the bishop seals the escape square on g8."],
    corridor:  ["مات الممر", "Corridor mate", "الملك في ممر ضيق، والرخان يقطعان عليه الصفين معًا.", "The king is in a narrow corridor and the two rooks cut off both ranks."],
    discovered:["كشف مزدوج", "Double check", "تحريك قطعة يكشف هجوم قطعة أخرى، فيصبح الشاه مزدوجًا ولا ينفع إلا تحريك الملك.", "Moving one piece uncovers another, giving double check: only a king move could help, and there is none."],
    queensac:  ["تضحية بالوزير", "Queen sacrifice", "التضحية بالوزير تجرّ قطعة الخصم إلى مربع يغلق على ملكه.", "Giving up the queen drags a defender onto a square that shuts in its own king."],
    pawn:      ["مات بالبيدق", "Pawn mate", "حتى أصغر قطعة تكفي حين يكون كل شيء حول الملك مغلقًا.", "Even the smallest piece is enough when everything around the king is closed."]
  };
  /* id (never renamed: saved progress points at it), FEN, n = mate in n, sol = the main line in UCI, pat = pattern */
  const PUZZLES = [
    ["c01", "6k1/5ppp/8/8/2b5/8/r4PPP/3R2K1 w - - 0 1", 1, "d1d8", "backrank"],
    ["c02", "r1b3rk/pp4pp/8/6N1/8/8/5PPP/6K1 w - - 0 1", 1, "g5f7", "smothered"],
    ["c03", "7k/1R6/p4N1p/8/8/6P1/5PKP/8 w - - 0 1", 1, "b7h7", "arabian"],
    ["c04", "5r2/p3Nppk/8/8/R7/8/6PP/6K1 w - - 0 1", 1, "a4h4", "anastasia"],
    ["c05", "6k1/1b3ppp/8/6q1/8/8/5PPP/5RK1 b - - 0 1", 1, "g5g2", "battery"],
    ["c06", "2kr4/p2n4/2p5/8/5B2/3B4/8/6K1 w - - 0 1", 1, "d3a6", "boden"],
    ["c07", "3rkr2/8/8/8/8/8/Q5PP/6K1 w - - 0 1", 1, "a2e6", "epaulette"],
    ["c08", "1r4k1/p4ppp/8/8/8/8/1Q3PPP/6K1 w - - 0 1", 1, "b2b8", "backrank"],
    ["c09", "4kb1r/p4ppp/4q3/6B1/8/8/PPP2PPP/3R2K1 w - - 0 1", 1, "d1d8", "opera"],
    ["c10", "6k1/5ppp/8/8/4n3/8/6PP/6RK b - - 0 1", 1, "e4f2", "smothered"],
    ["c11", "5rk1/5p2/6P1/8/8/8/5PP1/6KQ w - - 0 1", 1, "h1h7", "damiano"],
    ["c12", "5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1", 1, "h6g7", "lolli"],
    ["c13", "rnbqkb1r/pp1p1ppp/3P4/8/4N3/8/PPP2PPP/4R1K1 w - - 0 1", 1, "e4f6", "discovered"],
    ["c14", "5rk1/5ppp/8/8/7q/6p1/5PP1/5RK1 b - - 0 1", 1, "h4h2", "damiano"],
    ["c15", "6k1/R7/8/8/4n3/8/6PP/1R4K1 w - - 0 1", 1, "b1b8", "corridor"],
    ["c16", "k7/pp5Q/2K5/8/8/8/8/8 w - - 0 1", 1, "h7b7", "queenking"],
    ["c17", "7k/5K1p/6P1/8/8/8/8/8 w - - 0 1", 1, "g6g7", "pawn"],
    ["c18", "3r3k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1", 2, "c4g8 d8g8 h6f7", "smothered"],
    ["c19", "2rr2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1", 2, "d2d8 c8d8 d1d8", "backrank"],
    ["c20", "5r1k/4Nppp/8/7Q/8/3R4/6PP/6K1 w - - 0 1", 2, "h5h7 h8h7 d3h3", "anastasia"],
    ["c21", "6k1/5ppp/8/2q5/8/7n/PPP3PP/5R1K b - - 0 1", 2, "c5g1 f1g1 h3f2", "smothered"],
    ["c22", "2kr4/pp1n4/2n5/8/5B2/2QB4/5PPP/6K1 w - - 0 1", 2, "c3c6 b7c6 d3a6", "boden"],
    ["c23", "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1", 2, "b3b8 d7b8 d1d8", "opera"],
    ["c24", "2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1", 2, "e2e8 c8e8 e1e8", "backrank"],
    ["c25", "Q4rk1/4pppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", 2, "a8f8 g8f8 d1d8", "queensac"],
    ["c26", "r3r2k/pp4pp/2p5/4N3/q1B5/5Q2/PP3PPP/6K1 w - - 0 1", 2, "e5g6 h7g6 f3h3", "greco"],
    ["c27", "3r2k1/5ppp/8/1q6/8/5p2/5PPP/5RK1 b - - 0 1", 2, "b5f1 g1f1 d8d1", "queensac"]
  ].map(([id, fen, n, sol, pat]) => ({id, fen, n, sol: sol.split(" "), pat}));
  /* ================= sudoku ================= */
  function mulberry(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffled = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const BOX = i => 3 * Math.floor((i / 9) / 3) + Math.floor((i % 9) / 3);
  const PEERS = Array.from({length: 81}, (_, i) => { const s = new Set(); const r = Math.floor(i / 9), c = i % 9, b = BOX(i);
    for (let j = 0; j < 81; j++) if (j !== i && (Math.floor(j / 9) === r || j % 9 === c || BOX(j) === b)) s.add(j); return [...s]; });
  const bitCount = m => { let n = 0; while (m){ m &= m - 1; n++; } return n; };
  /* count solutions (stops at "limit"); grid = array of 81 numbers, 0 = empty. Returns {count, solution} */
  function sdkSolve(grid, limit = 2, r = null){
    const g = grid.slice(), rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
    for (let i = 0; i < 81; i++){ const v = g[i]; if (!v) continue; const bit = 1 << v, R = Math.floor(i / 9), C = i % 9, B = BOX(i);
      if ((rows[R] | cols[C] | boxes[B]) & bit) return {count: 0, solution: null}; rows[R] |= bit; cols[C] |= bit; boxes[B] |= bit; }
    let count = 0, solution = null;
    (function go(){
      let best = -1, bestMask = 0, bestN = 10;
      for (let i = 0; i < 81; i++){ if (g[i]) continue; const m = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[BOX(i)]) & 0x3FE, n = bitCount(m);
        if (n < bestN){ best = i; bestMask = m; bestN = n; if (n <= 1) break; } }
      if (best < 0){ count++; if (!solution) solution = g.slice(); return; }
      if (!bestN) return;
      let ds = []; for (let v = 1; v <= 9; v++) if (bestMask & (1 << v)) ds.push(v); if (r) ds = shuffled(r, ds);
      const R = Math.floor(best / 9), C = best % 9, B = BOX(best);
      for (const v of ds){ const bit = 1 << v; g[best] = v; rows[R] |= bit; cols[C] |= bit; boxes[B] |= bit; go(); rows[R] &= ~bit; cols[C] &= ~bit; boxes[B] &= ~bit; g[best] = 0; if (count >= limit) return; }
    })();
    return {count, solution};
  }
  const SDK_LEVELS = {easy: 40, medium: 32, hard: 26};
  /* seeded: the same level and seed always give the same puzzle. Clues are removed one by one, keeping a unique solution. */
  function sdkGenerate(level, seed){
    const target = SDK_LEVELS[level] || SDK_LEVELS.easy, r = mulberry((seed >>> 0) ^ (level === "hard" ? 0x5bd1 : level === "medium" ? 0x2c9b : 0x77));
    const full = sdkSolve(new Array(81).fill(0), 1, r).solution, puz = full.slice(); let clues = 81;
    for (const i of shuffled(r, Array.from({length: 81}, (_, k) => k))){ if (clues <= target) break; const v = puz[i]; puz[i] = 0; if (sdkSolve(puz, 2).count !== 1) puz[i] = v; else clues--; }
    return {level, seed, puzzle: puz.join(""), solution: full.join(""), clues};
  }
  /* cells that clash with another cell in the same row, column or box */
  function sdkConflicts(board){ const out = new Set(); for (let i = 0; i < 81; i++){ const v = board[i]; if (v === "0") continue; for (const j of PEERS[i]) if (board[j] === v){ out.add(i); out.add(j); } } return out; }

  /* ================= logic challenges =================
     Sequence items carry a rule so verify.mjs can recompute the answer; the others carry a check it can compute. */
  const DAYS = [["الأحد","Sunday"],["الاثنين","Monday"],["الثلاثاء","Tuesday"],["الأربعاء","Wednesday"],["الخميس","Thursday"],["الجمعة","Friday"],["السبت","Saturday"]];
  const seqQ = ["ما الرقم التالي؟", "What comes next?"];
  /* options are strings (same in both languages) or [ar, en]; answer = index of the correct option */
  const LOGIC = [
    {id: "l01", kind: "seq", q: seqQ, seq: [2, 4, 8, 16], rule: {t: "geom", a: 2, r: 2}, options: ["24", "32", "30", "64"], answer: 1,
      ex: ["كل رقم ضعف الذي قبله: 16 × 2 = 32.", "Each number doubles the one before: 16 × 2 = 32."]},
    {id: "l02", kind: "seq", q: seqQ, seq: [3, 7, 11, 15], rule: {t: "arith", a: 3, d: 4}, options: ["18", "19", "20", "21"], answer: 1,
      ex: ["نضيف 4 في كل خطوة: 15 + 4 = 19.", "Add 4 each step: 15 + 4 = 19."]},
    {id: "l03", kind: "seq", q: seqQ, seq: [1, 4, 9, 16, 25], rule: {t: "squares", from: 1}, options: ["30", "35", "36", "49"], answer: 2,
      ex: ["مربعات الأعداد: 1², 2², 3², 4², 5²، والتالي 6² = 36.", "Square numbers: 1², 2², 3², 4², 5², so next is 6² = 36."]},
    {id: "l04", kind: "seq", q: seqQ, seq: [1, 1, 2, 3, 5, 8], rule: {t: "fib", a: 1, b: 1}, options: ["11", "12", "13", "15"], answer: 2,
      ex: ["كل رقم مجموع الرقمين قبله: 5 + 8 = 13 (متتالية فيبوناتشي).", "Each number is the sum of the two before it: 5 + 8 = 13 (the Fibonacci sequence)."]},
    {id: "l05", kind: "seq", q: seqQ, seq: [2, 3, 5, 7, 11], rule: {t: "primes"}, options: ["12", "13", "14", "15"], answer: 1,
      ex: ["الأعداد الأولية بالترتيب، وبعد 11 يأتي 13.", "The prime numbers in order; after 11 comes 13."]},
    {id: "l06", kind: "seq", q: seqQ, seq: [1, 3, 6, 10, 15], rule: {t: "tri"}, options: ["20", "21", "22", "25"], answer: 1,
      ex: ["الفرق يزيد واحدًا كل مرة: +2، +3، +4، +5، ثم +6 فيكون 21.", "The gap grows by one each time: +2, +3, +4, +5, then +6 gives 21."]},
    {id: "l07", kind: "seq", q: seqQ, seq: [100, 90, 81, 73], rule: {t: "diff", a: 100, d: -10, step: 1}, options: ["64", "65", "66", "67"], answer: 2,
      ex: ["نطرح 10 ثم 9 ثم 8، فالتالي نطرح 7: 73 − 7 = 66.", "Subtract 10, then 9, then 8, so next subtract 7: 73 − 7 = 66."]},
    {id: "l08", kind: "seq", q: seqQ, seq: [2, 6, 12, 20, 30], rule: {t: "pronic"}, options: ["36", "40", "42", "44"], answer: 2,
      ex: ["1×2، 2×3، 3×4، 4×5، 5×6، والتالي 6×7 = 42.", "1×2, 2×3, 3×4, 4×5, 5×6, so next is 6×7 = 42."]},
    {id: "l09", kind: "seq", q: seqQ, seq: [1, 2, 6, 24], rule: {t: "fact"}, options: ["48", "96", "120", "144"], answer: 2,
      ex: ["نضرب في 2 ثم 3 ثم 4، فالتالي نضرب في 5: 24 × 5 = 120.", "Multiply by 2, then 3, then 4, so next multiply by 5: 24 × 5 = 120."]},
    {id: "l10", kind: "seq", q: seqQ, seq: [5, 10, 7, 14, 11], rule: {t: "alt", a: 5, ops: [["*", 2], ["-", 3]]}, options: ["8", "16", "22", "33"], answer: 2,
      ex: ["نضرب في 2 ثم نطرح 3 بالتناوب: 11 × 2 = 22.", "Alternately multiply by 2 and subtract 3: 11 × 2 = 22."]},
    {id: "l11", kind: "seq", q: seqQ, seq: [1, 8, 27, 64], rule: {t: "cubes", from: 1}, options: ["100", "121", "125", "128"], answer: 2,
      ex: ["مكعبات الأعداد: 1³, 2³, 3³, 4³، والتالي 5³ = 125.", "Cube numbers: 1³, 2³, 3³, 4³, so next is 5³ = 125."]},
    {id: "l12", kind: "seq", q: ["ما الحد التالي؟ (اقرأ كل حد بصوت عالٍ)", "What comes next? (read each term aloud)"], seq: ["1", "11", "21", "1211", "111221"], rule: {t: "looksay", a: "1"},
      options: ["1112221", "312211", "221112", "13112221"], answer: 1,
      ex: ["كل حد يصف الذي قبله: 111221 فيه ثلاثة 1، واثنان 2، وواحد 1، فيصير 312211.", "Each term describes the one before: 111221 has three 1s, two 2s, one 1, giving 312211."]},
    {id: "l13", kind: "seq", q: ["ما الحد التالي؟", "What comes next?"], seq: ["AZ", "BY", "CX"], rule: {t: "letters"}, options: ["DV", "DW", "EW", "CW"], answer: 1,
      ex: ["الحرف الأول يتقدّم في الأبجدية الإنجليزية، والثاني يرجع من آخرها: D ثم W.", "The first letter moves forward through the alphabet and the second moves back from the end: D and W."]},
    {id: "l14", kind: "seq", q: ["ما الشكل التالي؟", "Which shape comes next?"], seq: ["▲", "■", "●", "▲", "■", "●", "▲"], rule: {t: "cycle", items: ["▲", "■", "●"]}, options: ["▲", "■", "●", "◆"], answer: 1,
      ex: ["الأشكال الثلاثة تتكرّر بنفس الترتيب، وبعد المثلث يأتي المربع.", "The three shapes repeat in the same order; after the triangle comes the square."]},
    {id: "l15", kind: "deduce", q: ["أحمد أطول من سامي، وسامي أطول من علي. من الأقصر؟", "Ahmad is taller than Sami, and Sami is taller than Ali. Who is the shortest?"],
      check: {t: "order", names: ["أحمد", "سامي", "علي"], taller: [[0, 1], [1, 2]], ask: "min"}, options: [["أحمد", "Ahmad"], ["سامي", "Sami"], ["علي", "Ali"], ["لا يمكن المعرفة", "Can't tell"]], answer: 2,
      ex: ["الترتيب من الأطول: أحمد ثم سامي ثم علي، فعلي الأقصر.", "From tallest: Ahmad, then Sami, then Ali, so Ali is the shortest."]},
    {id: "l16", kind: "deduce", q: ["إذا كان بعد غدٍ يوم الجمعة، فماذا كان أمس؟", "If the day after tomorrow is Friday, what day was yesterday?"],
      check: {t: "day", known: 5, knownOffset: 2, ask: -1}, options: [["الاثنين", "Monday"], ["الثلاثاء", "Tuesday"], ["الأربعاء", "Wednesday"], ["الخميس", "Thursday"]], answer: 1,
      ex: ["بعد غد الجمعة يعني أن اليوم الأربعاء، فأمس كان الثلاثاء.", "If the day after tomorrow is Friday, today is Wednesday, so yesterday was Tuesday."]},
    {id: "l17", kind: "deduce", q: ["في سباق، تجاوزتَ المتسابق الذي في المركز الثاني. في أي مركز أنت الآن؟", "In a race you overtake the runner in second place. What place are you in now?"],
      check: {t: "race", passed: 2}, options: [["الأول", "First"], ["الثاني", "Second"], ["الثالث", "Third"], ["الأخير", "Last"]], answer: 1,
      ex: ["أخذت مكان من تجاوزته، وهو الثاني. الأول ما زال أمامك.", "You take the place of the runner you passed, which is second. The leader is still ahead."]},
    {id: "l18", kind: "deduce", q: ["عمر الأب 40 سنة وعمر ابنه 10 سنوات. بعد كم سنة يصير عمر الأب ضعف عمر ابنه؟", "A father is 40 and his son is 10. In how many years will the father be twice the son's age?"],
      check: {t: "age", father: 40, son: 10}, options: ["10", "15", "20", "30"], answer: 2,
      ex: ["بعد 20 سنة: الأب 60 والابن 30، و60 ضعف 30.", "In 20 years the father is 60 and the son 30, and 60 is twice 30."]},
    {id: "l19", kind: "deduce", q: ["الساعة الآن 9:00. كم ستكون بعد 500 دقيقة؟", "It is 9:00 now. What time will it be in 500 minutes?"],
      check: {t: "clock", h: 9, m: 0, add: 500}, options: ["4:20", "5:20", "5:40", "6:20"], answer: 1,
      ex: ["500 دقيقة = 8 ساعات و20 دقيقة، و9:00 + 8:20 = 5:20.", "500 minutes is 8 hours 20 minutes, and 9:00 + 8:20 = 5:20."]},
    {id: "l20", kind: "deduce", q: ["5 آلات تصنع 5 قطع في 5 دقائق. كم دقيقة تحتاج 100 آلة لتصنع 100 قطعة؟", "5 machines make 5 parts in 5 minutes. How many minutes do 100 machines need to make 100 parts?"],
      check: {t: "rate", machines: 5, parts: 5, minutes: 5, machines2: 100, parts2: 100}, options: ["1", "5", "20", "100"], answer: 1,
      ex: ["كل آلة تصنع قطعة في 5 دقائق، فـ100 آلة تصنع 100 قطعة في نفس الدقائق الخمس.", "Each machine makes one part in 5 minutes, so 100 machines make 100 parts in the same 5 minutes."]}
  ];
  /* ================= memory pairs ================= */
  /* each pair: [card A, card B]; a card is a string (same in both languages) or [ar, en]. "fixed" cards keep their language. */
  const MEMORY = {
    words: {ar: "كلمة ومعناها", en: "Word and meaning", pairs: [["كتاب","book"],["شمس","sun"],["قمر","moon"],["ماء","water"],["بيت","house"],["شجرة","tree"],["باب","door"],["قلم","pen"],["نجمة","star"],["بحر","sea"],["مفتاح","key"],["طائر","bird"]]},
    elements: {ar: "رمز وعنصر", en: "Symbol and element", pairs: [["H",["هيدروجين","Hydrogen"]],["O",["أكسجين","Oxygen"]],["C",["كربون","Carbon"]],["N",["نيتروجين","Nitrogen"]],["Na",["صوديوم","Sodium"]],["Fe",["حديد","Iron"]],
      ["Au",["ذهب","Gold"]],["Ag",["فضة","Silver"]],["Cu",["نحاس","Copper"]],["Ca",["كالسيوم","Calcium"]],["K",["بوتاسيوم","Potassium"]],["He",["هيليوم","Helium"]]]},
    capitals: {ar: "دولة وعاصمة", en: "Country and capital", pairs: [[["مصر","Egypt"],["القاهرة","Cairo"]],[["السعودية","Saudi Arabia"],["الرياض","Riyadh"]],[["المغرب","Morocco"],["الرباط","Rabat"]],[["الأردن","Jordan"],["عمّان","Amman"]],
      [["العراق","Iraq"],["بغداد","Baghdad"]],[["سوريا","Syria"],["دمشق","Damascus"]],[["لبنان","Lebanon"],["بيروت","Beirut"]],[["السودان","Sudan"],["الخرطوم","Khartoum"]],
      [["اليابان","Japan"],["طوكيو","Tokyo"]],[["فرنسا","France"],["باريس","Paris"]],[["تركيا","Turkey"],["أنقرة","Ankara"]],[["كندا","Canada"],["أوتاوا","Ottawa"]]]}
  };

  const api = {sqName, sqIdx, parseFEN, toFEN, attacked, inCheck, pseudo, legal, make, status, perft, uci, findMove, san, matesIn1, forcedMate, keyMoves, bestDefence,
    PATTERNS, PUZZLES, mulberry, shuffled, sdkSolve, sdkGenerate, sdkConflicts, SDK_LEVELS, PEERS, LOGIC, MEMORY};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.HayatiGames = api;
})(typeof window !== "undefined" ? window : globalThis);

/* ======================================================================================
   UI (browser only). Views are pure functions of state.game and state.games; actions are "g-*".
   ====================================================================================== */
const GAMES_LIST = [
  {id: "chess", ar: "ألغاز الشطرنج", en: "Chess puzzles", descAr: "كش مات في نقلة أو نقلتين، بأنماط كلاسيكية", descEn: "Mate in one or two, with classic patterns"},
  {id: "sudoku", ar: "سودوكو", en: "Sudoku", descAr: "ثلاثة مستويات، ولعبتك محفوظة حتى ترجع", descEn: "Three levels; your game waits for you"},
  {id: "words", ar: "كلمات", en: "Arabic words", descAr: "اعرف الجذر، وأكمل الحرف الناقص", descEn: "Find the root, fill in the missing letter"},
  {id: "memory", ar: "ذاكرة", en: "Memory", descAr: "طابق الأزواج: كلمات وعناصر وعواصم", descEn: "Match pairs: words, elements, capitals"},
  {id: "logic", ar: "تحدّي منطق", en: "Logic challenges", descAr: "متتاليات واستنتاج وأنماط، مع الشرح", descEn: "Sequences, deduction and patterns, explained"},
  {id: "nonogram", ar: "نونوجرام", en: "Nonogram", descAr: "أرقام على كل صف وعمود ترسم صورة واحدة، ولغزك محفوظ", descEn: "Numbers along every row and column draw one picture; your puzzle waits for you"},
  {id: "hanoi", ar: "أبراج هانوي", en: "Tower of Hanoi", descAr: "انقل الأقراص إلى العمود الثالث، قرصًا واحدًا في كل نقلة", descEn: "Move the discs to the third peg, one at a time"},
  {id: "kenken", ar: "كين كين", en: "KenKen", descAr: "مربّع لاتيني بأرقام وأقفاص، ولغزك محفوظ", descEn: "A Latin square with numbered cages; your puzzle waits for you"},
  {id: "mastermind", ar: "الكود السرّي", en: "Mastermind", descAr: "استنتج الكود من إجابتين: كم رقمًا في مكانه، وكم في مكان آخر", descEn: "Work out the code from two answers: how many digits are in place, how many elsewhere"}
];
const HG = (typeof window !== "undefined" ? window : globalThis).HayatiGames;
const HMM = (typeof window !== "undefined" ? window : globalThis).HayatiMastermind;
/* saved records can come from an imported backup, so each is shape-checked before use; a bad one is treated as absent */
const isO = v => !!v && typeof v === "object" && !Array.isArray(v);
const G_VALID = {
  chess: r => (r.solved === undefined || (Array.isArray(r.solved) && r.solved.every(x => typeof x === "string"))) && (r.cur === undefined || typeof r.cur === "string"),
  sudoku: r => ["easy", "medium", "hard"].includes(r.level) && [r.puzzle, r.solution, r.board].every(x => typeof x === "string" && /^[0-9]{81}$/.test(x)) && /^[1-9]{81}$/.test(r.solution)
    && isO(r.notes || {}) && Object.values(r.notes || {}).every(x => typeof x === "string" && /^[1-9]{0,9}$/.test(x)) && Array.isArray(r.undo || [])
    && (r.undo || []).every(u => Array.isArray(u) && typeof u[0] === "string" && /^[0-9]{81}$/.test(u[0]) && typeof u[1] === "string"),
  words: r => ["root", "missing"].includes(r.mode) && Array.isArray(r.round) && r.round.every(x => typeof x === "string") && Number.isInteger(r.i) && r.i >= 0 && isO(r.ans) && (r.off === undefined || isO(r.off)),
  memory: r => typeof r.theme === "string" && Object.prototype.hasOwnProperty.call(HG.MEMORY, r.theme) && Array.isArray(r.deck) && r.deck.length >= 2
    && r.deck.every(c => typeof c === "string" && /^\d{1,2}[ab]$/.test(c) && parseInt(c, 10) < HG.MEMORY[r.theme].pairs.length)
    && [r.open, r.matched].every(a => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 0 && i < r.deck.length)) && Number.isInteger(r.moves),
  logic: r => Array.isArray(r.round) && r.round.every(x => typeof x === "string") && Number.isInteger(r.i) && r.i >= 0 && isO(r.ans) && (r.off === undefined || Number.isInteger(r.off))
    && (r.tier === undefined || [0, 1, 2, 3].includes(r.tier)),
  nonogram: r => typeof r.pid === "string" && typeof r.b === "string" && /^[uefx]+$/.test(r.b) && (r.done === undefined || typeof r.done === "boolean"),
  hanoi: r => Number.isInteger(r.round) && r.round >= 0 && r.round < 3 && Array.isArray(r.pegs) && r.pegs.length === 3
    && r.pegs.every(p => Array.isArray(p) && p.every(d => Number.isInteger(d) && d >= 1 && d <= [3, 4, 5][r.round]))
    && r.pegs.reduce((s, p) => s.concat(p), []).length === [3, 4, 5][r.round] && (r.moves === undefined || Number.isInteger(r.moves)),
  kenken: r => typeof r.pid === "string" && typeof r.b === "string" && /^[0-9]+$/.test(r.b) && (r.done === undefined || typeof r.done === "boolean"),
  mastermind: r => { const R = HMM && Number.isInteger(r.round) && HMM.ROUNDS[r.round]; return !!R && HMM.isCode(r.secret, R.len, R.sym)
    && Array.isArray(r.guesses) && (r.done ? r.guesses.length <= HMM.MAX : r.guesses.length < HMM.MAX) && r.guesses.every(x => HMM.isCode(x, R.len, R.sym))
    && (r.cur === undefined || (typeof r.cur === "string" && r.cur.length <= R.len && HMM.isCode(r.cur, r.cur.length, R.sym))) && (r.done === undefined || typeof r.done === "boolean"); }
};
const gRec = id => { const r = typeof state !== "undefined" && state.games && state.games[id]; return isO(r) && G_VALID[id] && G_VALID[id](r) ? r : null; };
function gSave(id, rec){ put("games/" + id, Object.assign({}, rec, {updatedAt: Date.now()})); }
const gReduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch(e){ return false; } };
const gTx = x => Array.isArray(x) ? L(x[0], x[1]) : String(x);
const gHash = s => { let h = 2166136261; for (const c of String(s)){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const gDayNum = () => { const k = todayKey(); return Math.floor(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86400000); };
const gBack = () => `<button type="button" class="g-back" data-act="g-back">‹ ${L("الألعاب", "Games")}</button>`;
const gHead = (title, sub, tut) => `<div class="g-head">${gBack()}<h1>${esc(title)}</h1>${sub ? `<p class="g-sub">${sub}</p>` : ""}${tut ? `<button type="button" class="btn g-tut-open" data-act="g-tut-open" data-k="${tut}">${L("كيف تُلعب؟", "How to play?")}</button>` : ""}${tut && state.gFirst === tut ? `<p class="small muted g-first">${L("أول مرة تلعبها؟ «كيف تُلعب؟» يشرحها في خطوات قصيرة.", "First time? «How to play?» explains it in a few short steps.")}</p>` : ""}</div>`;
/* calm completion: what happened, then "another one" and "back", the same size */
const gDone = (msg, againAct, againLabel, extra) => `<div class="g-end" role="status"><p>${msg}</p><div class="g-row"><button type="button" class="btn primary" data-act="${againAct}">${againLabel}</button><button type="button" class="btn" data-act="g-back">‹ ${L("الألعاب", "Games")}</button>${extra || ""}</div></div>`;

/* ---------------- hub ---------------- */
const G_ICONS = {chess: "♞︎", sudoku: "#", words: "ض", memory: "◫", logic: "∴", nonogram: "▦", hanoi: "≣", kenken: "±", mastermind: "⁇"};
function gContinue(id){
  const r = gRec(id); if (!r) return "";
  if (id === "chess"){ const i = HG.PUZZLES.findIndex(p => p.id === r.cur); return i >= 0 ? L(`اللغز ${i + 1} من ${HG.PUZZLES.length}`, `Puzzle ${i + 1} of ${HG.PUZZLES.length}`) : ""; }
  if (id === "sudoku") return r.board && !r.done && SDK_NAMES[r.level] ? L(`كمّل لعبتك · ${SDK_NAMES[r.level][0]}`, `Continue · ${SDK_NAMES[r.level][1]}`) : "";
  if (id === "memory") return r.deck && !r.done ? L("كمّل اللعبة", "Continue the game") : "";
  if (id === "nonogram") return r.b && !r.done ? L("كمّل اللغز", "Continue the puzzle") : "";
  if (id === "hanoi") return r.pegs && !r.done ? L("كمّل الأبراج", "Continue the towers") : "";
  if (id === "kenken") return r.b && !r.done ? L("كمّل المربّع", "Continue the square") : "";
  if (id === "mastermind") return !r.done ? L("كمّل الكود", "Continue the code") : "";
  if ((id === "words" || id === "logic") && Array.isArray(r.round) && r.i < r.round.length) return L("كمّل الجولة", "Continue the round");
  return "";
}
function viewGamesHub(){
  const tiles = GAMES_LIST.map(g => { const c = gContinue(g.id);
    return `<button type="button" class="g-tile g-k-${g.id}" data-act="g-open" data-k="${g.id}"><span class="g-ico" aria-hidden="true">${G_ICONS[g.id]}</span><span class="g-tt"><b>${esc(L(g.ar, g.en))}</b><span class="g-desc">${esc(L(g.descAr, g.descEn))}</span>${c ? `<span class="g-cont">${esc(c)}</span>` : ""}</span></button>`; }).join("");
  return `<div class="daybar"><div><h1>${L("تسلية مفيدة", "Play & Discover")}</h1><div class="sub">${L("ألعاب قصيرة تشغّل العقل. ابدأ متى شئت، وتوقّف متى شئت.", "Short games that work the mind. Start when you like, stop when you like.")}</div></div></div>
    <div class="g-hub">${tiles}</div>`;
}
const HGT = (typeof window !== "undefined" ? window : globalThis).HayatiTutorials;
const gFocus = sel => { const el = document.querySelector(sel); if (el) el.focus({preventScroll: true}); };
function viewTutorial(){
  const t = state.tut, T = HGT && t && HGT.TUTORIALS[t.k];
  if (!T){ state.tut = null; return viewGamesHub(); }
  const i = Math.max(0, Math.min(t.i || 0, T.steps.length - 1)), step = T.steps[i];
  const pic = HGT.rowsOf(step).map(r => `<div class="g-tut-row">${Array.from(r).map(ch => `<span class="g-tut-cell ${HGT.cellClass(ch)}" aria-hidden="true">${ch === "?" ? "?" : ""}</span>`).join("")}</div>`).join("");
  return `<div class="g-wrap" id="games"><div class="g-head">${gBack()}<h1>${esc(L(T.titleAr, T.titleEn))}</h1><p class="g-sub">${L(`${i + 1} من ${T.steps.length}`, `${i + 1} of ${T.steps.length}`)}</p></div>
    <div class="g-tut" tabindex="-1" role="group" aria-label="${L(`الخطوة ${i + 1} من ${T.steps.length}`, `Step ${i + 1} of ${T.steps.length}`)}"><p class="g-q">${esc(L(step.ar, step.en))}</p>${step.clueAr ? `<p class="g-count">${esc(L(step.clueAr, step.clueEn))}</p>` : ""}${pic ? `<div class="g-tut-pic">${pic}</div>` : ""}</div>
    <div class="g-row">${i > 0 ? `<button type="button" class="btn" data-act="g-tut-prev">${L("السابق", "Back")}</button>` : ""}<button type="button" class="btn primary" data-act="g-tut-next">${i + 1 < T.steps.length ? L("التالي", "Next") : L("ابدأ اللعب", "Play")}</button></div></div>`;
}
function viewGames(){
  if (state.tut) return viewTutorial();
  const g = state.game, body = g && G_VIEW[g.k] ? G_VIEW[g.k](g) : viewGamesHub();
  return `<div class="g-wrap" id="games">${body}</div>`;
}
/* a compact card for Today: continue an unfinished sudoku, otherwise the day's game (the chess puzzle of the day on chess days) */
function gToday(){
  const s = gRec("sudoku"), cont = !!(s && s.board && !s.done && SDK_NAMES[s.level]);
  const day = GAMES_LIST[gDayNum() % GAMES_LIST.length]; /* a different game each day, in list order; no count is kept */
  let title, text, act, go;
  if (cont){ title = L("السودوكو لسه ما خلصتش", "An unfinished sudoku"); text = L(`مستوى ${SDK_NAMES[s.level][0]} · محفوظة كما تركتها`, `${SDK_NAMES[s.level][1]} · saved where you left it`); act = `data-k="sudoku"`; go = L("كمّل", "Continue"); }
  else if (day.id === "chess"){ const pz = chessToday(); title = L("لغز شطرنج اليوم", "Today's chess puzzle"); text = esc(chessGoal(pz)); act = `data-k="chess" data-p="${esc(pz.id)}"`; go = L("حلّه", "Solve it"); }
  else { const c = gContinue(day.id); title = esc(L(`لعبة اليوم: ${day.ar}`, `Today's game: ${day.en}`)); text = esc(c || L(day.descAr, day.descEn)); act = `data-k="${day.id}"`; go = c ? L("كمّل", "Continue") : L("العب", "Play"); }
  return {title, text, act, go};
}
function gamesTodayTile(){
  const {title, text, act, go} = gToday();
  return `<section class="card g-today" id="g-today"><h2>${L("تسلية مفيدة", "Play & Discover")}</h2><p class="g-today-t"><b>${title}</b><span>${text}</span></p>
    <div class="g-row"><button type="button" class="btn primary" data-act="g-go" ${act}>${go}</button><a class="btn" href="#games">${L("كل الألعاب", "All games")}</a></div></section>`;
}

/* ---------------- chess ---------------- */
const PIECE_NAME = {k: ["ملك", "king"], q: ["وزير", "queen"], r: ["رخ", "rook"], b: ["فيل", "bishop"], n: ["حصان", "knight"], p: ["بيدق", "pawn"]};
const GLYPH = {k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"};
const chessPz = id => HG.PUZZLES.find(p => p.id === id) || HG.PUZZLES[0];
function chessToday(){ const r = gRec("chess"), solved = (r && r.solved) || [], N = HG.PUZZLES.length, start = gDayNum() % N;
  for (let k = 0; k < N; k++){ const pz = HG.PUZZLES[(start + k) % N]; if (!solved.includes(pz.id)) return pz; } return HG.PUZZLES[start]; }
function chessGoal(pz){ const w = HG.parseFEN(pz.fen).w;
  return pz.n === 1 ? L(`${w ? "الأبيض" : "الأسود"} يلعب ويعطي كش مات في نقلة واحدة`, `${w ? "White" : "Black"} to play and mate in one`)
    : L(`${w ? "الأبيض" : "الأسود"} يلعب ويعطي كش مات في نقلتين`, `${w ? "White" : "Black"} to play and mate in two`); }
function chessStart(id){
  const pz = chessPz(id), r = gRec("chess") || {kind: "chess", solved: []};
  state.game = {k: "chess", pid: pz.id, fen: pz.fen, line: [], sel: null, last: null, msg: null, lastSan: "", hint: false, shown: false, done: false, busy: false, promo: null};
  if (r.cur !== pz.id) gSave("chess", Object.assign({}, r, {kind: "chess", cur: pz.id, solved: Array.isArray(r.solved) ? r.solved : []}));
}
/* the written solution in SAN, numbered: "1. Qg8+ Rxg8 2. Nf7#" or "1… Qg1+ 2. Rxg1 Nf2#" */
function chessLine(pz){
  let p = HG.parseFEN(pz.fen), num = p.n; const out = [];
  pz.sol.forEach((u, i) => { const m = HG.findMove(p, u), s = HG.san(p, m);
    if (p.w) out.push(`${num}. ${s}`); else { out.push(i === 0 ? `${num}… ${s}` : s); num++; } p = HG.make(p, m); });
  return out.join(" ");
}
function sqLabel(p, s){ const x = p.b[s], name = HG.sqName(s); if (!x) return name;
  const t = x.toLowerCase(), w = x !== t; return L(`${name}، ${PIECE_NAME[t][0]} ${w ? "أبيض" : "أسود"}`, `${name}, ${w ? "white" : "black"} ${PIECE_NAME[t][1]}`); }
function chessHintSq(g, pz, p){
  if (g.line.length === 0) return HG.sqIdx(pz.sol[0].slice(0, 2));
  const pref = pz.sol[g.line.length] && HG.findMove(p, pz.sol[g.line.length]);
  const m = pref && HG.status(HG.make(p, pref)) === "mate" ? pref : HG.matesIn1(p)[0]; return m ? m.f : -1;
}
function viewChess(g){
  const pz = chessPz(g.pid), p = HG.parseFEN(g.fen), start = HG.parseFEN(pz.fen), flip = !start.w, idx = HG.PUZZLES.indexOf(pz);
  const dests = new Set(g.sel != null ? HG.legal(p).filter(m => m.f === g.sel).map(m => m.t) : []);
  const hintSq = g.hint && !g.done ? chessHintSq(g, pz, p) : -1, chk = HG.inCheck(p) ? p.b.indexOf(p.w ? "K" : "k") : -1;
  let cells = "";
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++){
    const r = flip ? row : 7 - row, f = flip ? 7 - col : col, s = r * 8 + f, x = p.b[s];
    const cls = ["g-sq", (r + f) % 2 ? "l" : "d"]; if (g.sel === s) cls.push("sel"); if (dests.has(s)) cls.push(x ? "cap" : "dest");
    if (g.last && g.last.includes(s)) cls.push("last"); if (s === hintSq) cls.push("hint"); if (s === chk) cls.push("chk");
    const co = (row === 7 ? `<span class="g-co g-cf" aria-hidden="true">${"abcdefgh"[f]}</span>` : "") + (col === 0 ? `<span class="g-co g-cr" aria-hidden="true">${r + 1}</span>` : "");
    const pc = x ? `<span class="g-pc ${x === x.toUpperCase() ? "w" : "b"}" aria-hidden="true">${GLYPH[x.toLowerCase()]}︎</span>` : "";
    cells += `<button type="button" class="${cls.join(" ")}" data-act="g-sq" data-id="${HG.sqName(s)}" aria-label="${esc(sqLabel(p, s) + (dests.has(s) ? L("، نقلة ممكنة", ", possible move") : ""))}"${g.sel === s ? ' aria-pressed="true"' : ""}>${co}${pc}</button>`;
  }
  const side = start.w ? L("الأبيض", "White") : L("الأسود", "Black"), other = start.w ? L("الأسود", "Black") : L("الأبيض", "White");
  const lastSan = `<bdi dir="ltr">${esc(g.lastSan || "")}</bdi>`;
  const MSG = {try: L("مش دي. جرّب نقلة تانية.", "Not that one. Try another move."), illegal: L("النقلة دي مش ممكنة.", "That move isn't possible."),
    reply: L(`${other} يرد…`, `${other} replies…`), your: L(`رد ${other} بـ ${lastSan}. أكمل الهجوم.`, `${other} replied ${lastSan}. Finish it.`),
    solved: L("كش مات. أحسنت!", "Checkmate. Well done!"), shown: L("ده الحل.", "Here is the solution.")};
  const pat = HG.PATTERNS[pz.pat];
  const promo = g.promo ? `<div class="g-promo g-row" role="group" aria-label="${L("اختر قطعة الترقية", "Choose the promotion piece")}">${"qrbn".split("").map(c => `<button type="button" class="btn g-pbtn" data-act="g-promo" data-p="${c}" aria-label="${esc(L(PIECE_NAME[c][0], PIECE_NAME[c][1]))}"><span class="g-pc ${p.w ? "w" : "b"}" aria-hidden="true">${GLYPH[c]}︎</span></button>`).join("")}</div>` : "";
  const explain = g.done ? `<div class="g-explain"><b>${esc(L(pat[0], pat[1]))}</b><p>${esc(L(pat[2], pat[3]))}</p><p class="g-line" dir="ltr">${esc(chessLine(pz))}</p></div>` : "";
  return `${gHead(L("ألغاز الشطرنج", "Chess puzzles"), esc(L(`اللغز ${idx + 1} من ${HG.PUZZLES.length}`, `Puzzle ${idx + 1} of ${HG.PUZZLES.length}`)), "chess")}
    <div class="g-chess">
      <p class="g-goal"><span class="g-turn ${start.w ? "w" : "b"}" aria-hidden="true"></span>${esc(chessGoal(pz))}</p>
      <div class="g-board" role="group" aria-label="${L("رقعة الشطرنج", "Chessboard")}">${cells}</div>
      ${promo}
      <p class="g-msg ${g.msg === "solved" ? "ok" : g.msg === "try" ? "no" : ""}" role="status" aria-live="polite">${g.msg ? MSG[g.msg] : L(`دور ${side}: اضغط قطعة ثم المربع الذي تريده.`, `${side} to move: tap a piece, then its square.`)}</p>
      ${explain}
      <div class="g-row g-ctl">
        ${g.done ? "" : `<button type="button" class="btn" data-act="g-c-hint" ${g.busy ? "disabled" : ""}>${L("تلميح", "Hint")}</button><button type="button" class="btn" data-act="g-c-show" ${g.busy ? "disabled" : ""}>${L("اعرض الحل", "Show solution")}</button>`}
        <button type="button" class="btn" data-act="g-c-reset">${L("من البداية", "Reset")}</button>
        <button type="button" class="btn ${g.done ? "primary" : ""}" data-act="g-c-next">${L("اللغز التالي", "Next puzzle")}</button>
      </div>
    </div>`;
}
function chessTry(m){
  const g = state.game, pz = chessPz(g.pid), p = HG.parseFEN(g.fen), q = HG.make(p, m), st = HG.status(q);
  g.sel = null; g.promo = null;
  /* the first move of a mate in two must be the key (verified unique); any move that mates is accepted */
  const ok = g.line.length === 0 && pz.n > 1 ? HG.uci(m) === pz.sol[0] : st === "mate";
  if (!ok){ g.msg = "try"; render(); return; }
  g.lastSan = HG.san(p, m); g.fen = HG.toFEN(q); g.line.push(HG.uci(m)); g.last = [m.f, m.t]; g.hint = false;
  if (st === "mate"){ g.done = true; g.msg = "solved";
    const r = gRec("chess") || {kind: "chess", solved: []}, solved = Array.isArray(r.solved) ? r.solved : [];
    if (!solved.includes(pz.id)) gSave("chess", Object.assign({}, r, {kind: "chess", cur: pz.id, solved: solved.concat(pz.id)}));
    render(); return; }
  g.busy = true; g.msg = "reply"; render();
  setTimeout(() => {
    if (state.game !== g) return;
    const d = HG.bestDefence(q, pz.sol[g.line.length]); if (!d){ g.busy = false; render(); return; }
    g.lastSan = HG.san(q, d); g.fen = HG.toFEN(HG.make(q, d)); g.line.push(HG.uci(d)); g.last = [d.f, d.t]; g.busy = false; g.msg = "your"; render();
  }, gReduced() ? 60 : 650);
}

/* ---------------- sudoku ---------------- */
const SDK_NAMES = {easy: ["سهل", "Easy"], medium: ["متوسط", "Medium"], hard: ["صعب", "Hard"]};
function sdkNew(level, seed){
  const prev = gRec("sudoku"); if (seed == null) seed = prev && prev.seed ? prev.seed + 1 : +todayKey().replace(/-/g, "");
  const z = HG.sdkGenerate(level, seed);
  gSave("sudoku", {kind: "sudoku", level, seed, puzzle: z.puzzle, solution: z.solution, board: z.puzzle, notes: {}, undo: [], conf: prev ? prev.conf !== false : true, moves: 0, done: false});
  state.game = {k: "sudoku", sel: null, notes: false, pick: false};
}
function sdkCands(board, i){ const used = new Set(HG.PEERS[i].map(j => board[j])); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !used.has(String(d))); }
const sdkOk = r => r && typeof r.board === "string" && r.board.length === 81 && typeof r.puzzle === "string" && typeof r.solution === "string" && SDK_NAMES[r.level];
function viewSudoku(g){
  const r = gRec("sudoku");
  if (!sdkOk(r) || g.pick){
    return `${gHead(L("سودوكو", "Sudoku"), L("املأ الشبكة بحيث يظهر كل رقم من 1 إلى 9 مرة واحدة في كل صف وعمود ومربع.", "Fill the grid so every digit 1 to 9 appears once in each row, column and box."), "sudoku")}
      <div class="g-levels">${Object.keys(SDK_NAMES).map(l => `<button type="button" class="g-level" data-act="g-s-new" data-l="${l}"><b>${L(SDK_NAMES[l][0], SDK_NAMES[l][1])}</b><span>${L(`حوالي ${HG.SDK_LEVELS[l]} رقمًا معطى`, `about ${HG.SDK_LEVELS[l]} given digits`)}</span></button>`).join("")}</div>
      ${sdkOk(r) && !r.done ? `<div class="g-row"><button type="button" class="btn" data-act="g-s-resume">${L("ارجع للعبتك", "Back to your game")}</button></div>` : ""}`;
  }
  const b = r.board, notesAll = r.notes || {}, conf = r.conf ? HG.sdkConflicts(b) : new Set(), sel = g.sel, selV = sel != null ? b[sel] : "0";
  let cells = "";
  for (let i = 0; i < 81; i++){
    const given = r.puzzle[i] !== "0", v = b[i], row = Math.floor(i / 9), col = i % 9, notes = notesAll[i] || "";
    const cls = ["g-cell"]; if (given) cls.push("given"); if (i === sel) cls.push("sel"); else if (sel != null && HG.PEERS[sel].includes(i)) cls.push("peer");
    if (v !== "0" && v === selV && i !== sel) cls.push("same"); if (conf.has(i)) cls.push("conf"); if (col % 3 === 2 && col < 8) cls.push("bx"); if (row % 3 === 2 && row < 8) cls.push("by");
    const label = L(`صف ${row + 1}، عمود ${col + 1}، ${v !== "0" ? v + (given ? " (معطى)" : "") : "فارغ"}${notes && v === "0" ? "، ملاحظات " + notes.split("").join(" ") : ""}${conf.has(i) ? "، تعارض" : ""}`,
      `row ${row + 1}, column ${col + 1}, ${v !== "0" ? v + (given ? " (given)" : "") : "empty"}${notes && v === "0" ? ", notes " + notes.split("").join(" ") : ""}${conf.has(i) ? ", conflict" : ""}`);
    const inner = v !== "0" ? v : notes ? `<span class="g-notes" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<i>${notes.includes(String(d)) ? d : ""}</i>`).join("")}</span>` : "";
    cells += `<button type="button" class="${cls.join(" ")}" data-act="g-cell" data-id="c${i}" aria-label="${esc(label)}"${i === sel ? ' aria-pressed="true"' : ""}>${inner}</button>`;
  }
  const full = !b.includes("0"), wrong = full && b !== r.solution;
  const status = wrong ? `<p class="g-msg no" role="status">${L("الشبكة ممتلئة لكن فيها خطأ. فعّل «أظهر التعارض» ليساعدك.", "The grid is full but something is off. Turn on “Show conflicts” to help.")}</p>`
    : `<p class="g-msg" role="status" aria-live="polite">${sel == null ? L("اختر خانة ثم رقمًا. لعبتك تُحفظ تلقائيًا.", "Pick a cell, then a digit. Your game is saved as you go.") : g.notes ? L("وضع الملاحظات: الأرقام تُكتب صغيرة.", "Notes mode: digits are pencilled in.") : ""}</p>`;
  const pad = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" class="g-num" data-act="g-num" data-d="${d}" aria-label="${g.notes ? L(`ملاحظة ${d}`, `note ${d}`) : d}">${d}</button>`).join("");
  return `${gHead(L("سودوكو", "Sudoku"), esc(L(`مستوى ${SDK_NAMES[r.level][0]}`, `${SDK_NAMES[r.level][1]} level`)), "sudoku")}
    <div class="g-sdk">
      <div class="g-grid" role="group" aria-label="${L("شبكة السودوكو", "Sudoku grid")}">${cells}</div>
      ${r.done ? gDone(L("اكتملت الشبكة، والحل صحيح. وقت جميل قضيته.", "The grid is complete and correct. Time well spent."), "g-s-pick", L("لعبة أخرى", "Another one")) : `${status}
      <div class="g-pad ${g.notes ? "notes" : ""}">${pad}</div>
      <div class="g-row g-ctl">
        <button type="button" class="btn" data-act="g-s-notes" aria-pressed="${!!g.notes}">✎ ${L("ملاحظات", "Notes")}</button>
        <button type="button" class="btn" data-act="g-s-erase">${L("امسح", "Erase")}</button>
        <button type="button" class="btn" data-act="g-s-undo" ${r.undo && r.undo.length ? "" : "disabled"}>↶ ${L("تراجع", "Undo")}</button>
        <button type="button" class="btn" data-act="g-s-hint">${L("تلميح", "Hint")}</button>
        <button type="button" class="btn" data-act="g-s-conf" aria-pressed="${!!r.conf}">${L("أظهر التعارض", "Show conflicts")}</button>
        <button type="button" class="btn ghost" data-act="g-s-pick">${L("لعبة جديدة", "New game")}</button>
      </div>`}
    </div>`;
}
/* every change goes through here: one undo step (a snapshot, capped), then save and check for completion */
function sdkEdit(fn){
  const r = gRec("sudoku"); if (!sdkOk(r) || r.done) return;
  const snap = [r.board, JSON.stringify(r.notes || {})], next = Object.assign({}, r, {notes: Object.assign({}, r.notes || {})});
  if (fn(next) === false) return;
  if (next.board === r.board && JSON.stringify(next.notes) === snap[1]) return;
  next.undo = (r.undo || []).concat([snap]).slice(-40); next.moves = (r.moves || 0) + 1;
  if (next.board === next.solution){ next.done = true; next.undo = []; next.notes = {}; }
  gSave("sudoku", next); render();
}
function sdkPut(d){
  const g = state.game, i = g && g.sel; if (i == null) return;
  sdkEdit(r => { if (r.puzzle[i] !== "0") return false; const ch = String(d);
    if (g.notes){ if (r.board[i] !== "0") return false; const cur = r.notes[i] || "", n = cur.includes(ch) ? cur.replace(ch, "") : (cur + ch).split("").sort().join(""); if (n) r.notes[i] = n; else delete r.notes[i]; return; }
    const v = r.board[i] === ch ? "0" : ch; r.board = r.board.slice(0, i) + v + r.board.slice(i + 1);
    if (v !== "0"){ delete r.notes[i]; for (const j of HG.PEERS[i]) if (r.notes[j] && r.notes[j].includes(ch)){ const n = r.notes[j].replace(ch, ""); if (n) r.notes[j] = n; else delete r.notes[j]; } } });
}

/* ---------------- words (data: content/games/arabic-words.json) ---------------- */
const WORDS = {status: "idle", data: null};
function needWords(){
  if (WORDS.status !== "idle") return; WORDS.status = "loading";
  fetch("content/games/arabic-words.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    const four = o => Array.isArray(o) && o.length === 4 && o.every(x => typeof x === "string") && new Set(o).size === 4;
    const okRoot = x => x && typeof x.id === "string" && typeof x.word === "string" && typeof x.root === "string" && four(x.options) && x.options.includes(x.root);
    const okMiss = x => x && typeof x.id === "string" && typeof x.word === "string" && Number.isInteger(x.index) && x.word[x.index] === x.answer && four(x.options) && x.options.includes(x.answer);
    WORDS.data = {root: (d.root || []).filter(okRoot), missing: (d.missing || []).filter(okMiss)}; WORDS.status = WORDS.data.root.length && WORDS.data.missing.length ? "ready" : "error";
  }).catch(() => { WORDS.status = "error"; }).finally(() => scheduleRender());
}
const WORD_ROUND = 6;
const wordItem = (mode, id) => WORDS.data && WORDS.data[mode] && WORDS.data[mode].find(x => x.id === id);
/* the next round: the following items in a fixed shuffled order, so every item comes up before any repeats */
function roundFrom(list, off, n, seed){ const order = HG.shuffled(HG.mulberry(seed), list.map(x => x.id)), out = []; for (let k = 0; k < Math.min(n, order.length); k++) out.push(order[(off + k) % order.length]); return out; }
function wordsStart(mode){
  const r = gRec("words") || {}, off = Object.assign({}, r.off || {}), list = WORDS.data[mode];
  const at = Number.isInteger(off[mode]) ? off[mode] : 0, round = roundFrom(list, at, WORD_ROUND, mode === "root" ? 101 : 202); off[mode] = (at + round.length) % list.length;
  gSave("words", {kind: "words", mode, round, i: 0, ans: {}, off}); state.game = {k: "words"};
}
/* the word with its gap; zero-width joiners keep the neighbouring letters in their joined shapes (the suffix joins only once answered, so the shape gives nothing away) */
const NON_JOIN = "اأإآدذرزوؤةىء";
function wordGap(it, done){
  const pre = it.word.slice(0, it.index), suf = it.word.slice(it.index + 1), ZWJ = "‍", last = pre.slice(-1);
  const preJ = pre && !NON_JOIN.includes(last) ? ZWJ : "", sufJ = done && !NON_JOIN.includes(it.answer) && suf ? ZWJ : "";
  return `${esc(pre)}${preJ}<span class="g-gap${done ? " on" : ""}">${done ? preJ + esc(it.answer) + sufJ : "؟"}</span>${sufJ}${esc(suf)}`;
}
const optOrder = (id, opts) => HG.shuffled(HG.mulberry(gHash(id)), opts.map((_, i) => i));
function viewWords(g){
  needWords();
  const head = gHead(L("كلمات", "Arabic words"), L("كلمات عربية شائعة: جذورها وحروفها.", "Common Arabic words: their roots and letters."), "words");
  if (WORDS.status === "error") return `${head}<p class="g-msg no">${L("تعذّر تحميل الكلمات. جرّب مرة أخرى بعد قليل.", "Couldn't load the words. Try again in a moment.")}</p>`;
  if (WORDS.status !== "ready") return `${head}<p class="g-msg">${L("بنحمّل…", "Loading…")}</p>`;
  const r = gRec("words"), live = r && Array.isArray(r.round) && wordItem(r.mode, r.round[0]);
  if (!live || g.pick){
    return `${head}<div class="g-levels">
      <button type="button" class="g-level" data-act="g-w-new" data-m="root"><b>${L("الجذر", "The root")}</b><span>${L("اختر جذر الكلمة من أربعة", "Pick the word's root from four")}</span></button>
      <button type="button" class="g-level" data-act="g-w-new" data-m="missing"><b>${L("الحرف الناقص", "The missing letter")}</b><span>${L("أكمل الكلمة بالحرف الصحيح", "Complete the word with the right letter")}</span></button></div>
      ${live && r.i < r.round.length ? `<div class="g-row"><button type="button" class="btn" data-act="g-w-resume">${L("ارجع للجولة", "Back to the round")}</button></div>` : ""}`;
  }
  const correctOf = it => r.mode === "root" ? it.root : it.answer;
  if (r.i >= r.round.length){
    const right = r.round.filter(id => { const it = wordItem(r.mode, id); return it && it.options[r.ans[id]] === correctOf(it); }).length;
    return `${head}${gDone(L(`انتهت الجولة: ${right} من ${r.round.length} صحيحة.`, `Round finished: ${right} of ${r.round.length} right.`), "g-w-again", L("جولة أخرى", "Another round"),
      `<button type="button" class="btn ghost" data-act="g-w-pick">${L("غيّر النوع", "Change mode")}</button>`)}`;
  }
  const id = r.round[r.i], it = wordItem(r.mode, id) || wordItem(r.mode, r.round[0]), ans = r.ans[id], done = ans != null, correct = correctOf(it);
  const q = r.mode === "root" ? `<p class="g-q">${L("إيه جذر الكلمة دي؟", "What is the root of this word?")}</p><p class="g-word" lang="ar" dir="rtl">${esc(it.word)}</p>`
    : `<p class="g-q">${L("ما الحرف الناقص؟", "Which letter is missing?")}</p><p class="g-word" lang="ar" dir="rtl" aria-label="${esc(it.word.slice(0, it.index) + " … " + it.word.slice(it.index + 1))}"><span aria-hidden="true">${wordGap(it, done)}</span></p>`;
  const opts = optOrder(id, it.options).map((k, n) => { const o = it.options[k], isRight = o === correct;
    return `<button type="button" class="ex-opt g-opt ${done ? (isRight ? "right" : k === ans ? "wrong" : "") : ""}" data-act="g-w-ans" data-i="${k}" ${done ? 'aria-disabled="true"' : ""}><span class="ex-l">${n + 1}</span><span lang="ar" dir="rtl" class="g-optt">${esc(o)}</span></button>`; }).join("");
  let fb = "";
  if (done){ const ok = it.options[ans] === correct;
    const exAr = r.mode === "root" ? `«${it.word}» على وزن ${it.pattern} من الجذر ${it.root}، ومعناها: ${it.meaningAr}.` : `الكلمة «${it.word}»، ومعناها: ${it.meaningAr}.`;
    const exEn = r.mode === "root" ? `«${it.word}» (${it.meaningEn}) follows the pattern ${it.pattern}, from the root ${it.root}.` : `The word is «${it.word}»: ${it.meaningEn}.`;
    fb = `<div class="ex-fb g-fb ${ok ? "ok" : "no"}" role="status"><b>${ok ? L("صحيح.", "Right.") : L("مش دي.", "Not quite.")}</b> ${esc(L(exAr, exEn))}${it.noteAr ? ` <span class="g-note">${esc(L(it.noteAr, it.noteEn || it.noteAr))}</span>` : ""}</div>
      <div class="g-row"><button type="button" class="btn primary" data-act="g-w-next">${r.i + 1 < r.round.length ? L("التالي", "Next") : L("النتيجة", "Finish")}</button></div>`; }
  return `${head}<div class="g-quiz"><p class="g-count">${L(`${r.i + 1} من ${r.round.length}`, `${r.i + 1} of ${r.round.length}`)} · ${r.mode === "root" ? L("الجذر", "The root") : L("الحرف الناقص", "The missing letter")}</p>${q}<div class="ex-opts">${opts}</div>${fb}</div>`;
}

/* ---------------- memory ---------------- */
const memCard = (theme, cid) => HG.MEMORY[theme].pairs[parseInt(cid, 10)][cid.slice(-1) === "a" ? 0 : 1];
const memOk = r => r && Array.isArray(r.deck) && HG.MEMORY[r.theme] && Array.isArray(r.open) && Array.isArray(r.matched);
function memNew(theme, size){
  const pairs = HG.MEMORY[theme].pairs, n = size === 16 ? 8 : 6, prev = gRec("memory"), seed = ((prev && prev.seed) || gDayNum()) + 1, r = HG.mulberry(seed);
  const chosen = HG.shuffled(r, pairs.map((_, i) => i)).slice(0, n), deck = HG.shuffled(r, chosen.flatMap(i => [i + "a", i + "b"]));
  gSave("memory", {kind: "memory", theme, size: n * 2, seed, deck, open: [], matched: [], moves: 0, done: false}); state.game = {k: "memory", say: ""};
}
function viewMemory(g){
  const r = gRec("memory"), head = gHead(L("ذاكرة", "Memory"), L("اقلب بطاقتين في كل محاولة، وطابق كل بطاقة بزوجها.", "Turn over two cards at a time and match each card with its pair."), "memory");
  if (!memOk(r) || g.pick){
    return `${head}<div class="g-levels">${Object.keys(HG.MEMORY).map(t => `<button type="button" class="g-level" data-act="g-m-theme" data-t="${t}" aria-pressed="${g.theme === t}"><b>${L(HG.MEMORY[t].ar, HG.MEMORY[t].en)}</b></button>`).join("")}</div>
      <div class="g-row"><button type="button" class="btn ${g.theme ? "primary" : ""}" data-act="g-m-new" data-s="12" ${g.theme ? "" : "disabled"}>${L("12 بطاقة", "12 cards")}</button><button type="button" class="btn" data-act="g-m-new" data-s="16" ${g.theme ? "" : "disabled"}>${L("16 بطاقة", "16 cards")}</button>
      ${memOk(r) && !r.done ? `<button type="button" class="btn ghost" data-act="g-m-resume">${L("ارجع للعبتك", "Back to your game")}</button>` : ""}</div>`;
  }
  const cards = r.deck.map((cid, i) => { const shown = r.open.includes(i) || r.matched.includes(i), matched = r.matched.includes(i), c = memCard(r.theme, cid);
    const fixed = r.theme === "words", text = fixed ? String(c) : gTx(c), lang = fixed ? (cid.slice(-1) === "a" ? 'lang="ar" dir="rtl"' : 'lang="en" dir="ltr"') : "";
    const label = shown ? L(`بطاقة ${i + 1}: ${text}${matched ? "، مطابقة" : ""}`, `Card ${i + 1}: ${text}${matched ? ", matched" : ""}`) : L(`بطاقة ${i + 1}، مقلوبة`, `Card ${i + 1}, face down`);
    return `<button type="button" class="g-card ${shown ? "up" : ""} ${matched ? "ok" : ""}" data-act="g-m-flip" data-id="m${i}" aria-label="${esc(label)}" ${matched ? 'aria-disabled="true"' : ""}>${shown ? `<span ${lang}>${esc(text)}</span>` : `<span aria-hidden="true">؟</span>`}</button>`; }).join("");
  return `${head}<p class="g-count">${L(`المحاولات: ${r.moves}`, `Moves: ${r.moves}`)} · ${L(`${r.matched.length / 2} من ${r.deck.length / 2} أزواج`, `${r.matched.length / 2} of ${r.deck.length / 2} pairs`)} · ${esc(L(HG.MEMORY[r.theme].ar, HG.MEMORY[r.theme].en))}</p>
    <div class="g-cards">${cards}</div><p class="g-msg" role="status" aria-live="polite">${esc(g.say || "")}</p>
    ${r.done ? gDone(L(`طابقت كل الأزواج في ${r.moves} محاولة.`, `You matched every pair in ${r.moves} moves.`), "g-m-again", L("العب مرة أخرى", "Play again"), `<button type="button" class="btn ghost" data-act="g-m-pick">${L("غيّر النوع", "Change theme")}</button>`)
      : `<div class="g-row g-ctl"><button type="button" class="btn ghost" data-act="g-m-pick">${L("لعبة جديدة", "New game")}</button></div>`}`;
}

/* ---------------- logic ---------------- */
/* the bank is content now: generated and re-proved by tools/games/puzzles/*.mjs and loaded on first use. The twenty
   hand-written items stay as the fallback, so the game still plays offline and before the pack arrives.
   There is no round and no end: a sitting is one shuffled queue of the level's puzzles, it is dealt again when it runs
   out, and he stops when he decides to. Nothing on the screen counts how far he has got. */
let LOGIC_BANK = HG.LOGIC, LOGIC_META = null, LOGIC_LOAD = null, LOGIC_BY = null;
const logicItem = id => { if (!LOGIC_BY) LOGIC_BY = new Map(LOGIC_BANK.map(x => [x.id, x])); return LOGIC_BY.get(id) || null; };
const logicFetch = () => LOGIC_LOAD || (LOGIC_LOAD = fetch("content/games/logic-pack.json", {cache: "no-cache"})
  .then(r => r.ok ? r.json() : null).then(j => {
    const list = j && Array.isArray(j.puzzles) ? j.puzzles.filter(p => p && typeof p.id === "string" && typeof p.q === "string" && p.q.trim()
      && Array.isArray(p.o) && p.o.length >= 3 && Number.isInteger(p.a) && p.a >= 0 && p.a < p.o.length && typeof p.e === "string") : [];
    if (!list.length) return null;
    LOGIC_BANK = list.map(p => ({id: p.id, q: [p.q, p.qe || ""], seq: p.seq, options: p.o, answer: p.a, ex: [p.e, p.ee || ""], t: p.t, f: p.f}));
    LOGIC_BY = null;
    LOGIC_META = {families: Array.isArray(j.families) ? j.families : [], tiers: j.totals || {}};
    return LOGIC_META;
  }).catch(() => null));
const logicTier = r => (r && [1, 2, 3].includes(r.tier) ? r.tier : 0);
const LOGIC_TIERS = [[1, "سهل", "Easy"], [2, "متوسط", "Medium"], [3, "صعب", "Hard"], [0, "من الكل", "Mixed"]];
const logicCount = t => (LOGIC_META && LOGIC_META.tiers ? (t ? LOGIC_META.tiers[t] : LOGIC_META.tiers.all) : 0) || 0;
const logicPool = t => (t ? LOGIC_BANK.filter(x => x.t === t) : LOGIC_BANK);
const logicDeal = (t, seed) => HG.shuffled(HG.mulberry(seed), logicPool(t).map(x => x.id));
function logicStart(tier){
  const r = gRec("logic") || {}, t = [1, 2, 3].includes(tier) ? tier : 0;
  if (!logicPool(t).length) return;
  /* changing level keeps his place in the level he left, so coming back does not start it over */
  const saved = isO(r.saved) ? Object.assign({}, r.saved) : {};
  if (Array.isArray(r.round) && r.round.length && [1, 2, 3].includes(r.tier) && r.tier !== t) saved[r.tier] = {round: r.round, i: r.i || 0, ans: isO(r.ans) ? r.ans : {}};
  const back = isO(saved[t]) && Array.isArray(saved[t].round) && saved[t].round.length ? saved[t] : null;
  const n = (r.sessions || 0) + 1;
  gSave("logic", {kind: "logic", tier: t, paused: false, sessions: n, saved,
    round: back ? back.round : logicDeal(t, 303 + t + n * 977), i: back ? back.i || 0 : 0, ans: back && isO(back.ans) ? back.ans : {}});
  state.game = {k: "logic"};
}
/* move to the next puzzle; when the queue runs out the level is dealt again, and the answers given are cleared with it */
function logicAdvance(r){
  let next = Object.assign({}, r, {i: (r.i || 0) + 1});
  if (next.i >= next.round.length){
    const more = logicDeal(r.tier, 4001 + next.round.length + (r.sessions || 0)), ans = Object.assign({}, r.ans);
    for (const id of more) delete ans[id];
    next = Object.assign({}, next, {round: next.round.concat(more), ans});
  }
  gSave("logic", next); render(); window.scrollTo(0, 0);
}
/* the puzzle he is on, or nothing when there is no sitting in progress */
function logicNow(r){
  if (!r || r.paused || !Array.isArray(r.round) || !r.round.length) return null;
  const i = Number.isInteger(r.i) && r.i >= 0 && r.i < r.round.length ? r.i : 0, it = logicItem(r.round[i]);
  return it ? {i, it} : null;
}
function logicPicker(current){
  return `<div class="g-levels">${LOGIC_TIERS.map(([t, ar, en]) => `<button type="button" class="g-level" data-act="g-l-new" data-t="${t}" aria-pressed="${current === t}"><b>${L(ar, en)}</b><span>${L(`${logicCount(t)} سؤالًا`, `${logicCount(t)} puzzles`)}</span></button>`).join("")}</div>`;
}
function viewLogic(g){
  const r = gRec("logic"), head = gHead(L("تحدّي منطق", "Logic challenges"),
    L("سؤال منطق بعد سؤال، ولكل سؤال شرح. تكمّل زي ما تحب، وتوقّف وقت ما تحب.", "Logic puzzles one after another, each with an explanation. Go on as long as you like, and stop whenever you like."), "logic");
  if (!LOGIC_META) logicFetch().then(m => { if (m && state.game && state.game.k === "logic") render(); });
  const ready = !!LOGIC_META, now = logicNow(r), picker = ready ? logicPicker(logicTier(r)) : "";
  if (!now){
    /* before the bank arrives the Start button still works: it deals from the twenty built-in items, whose ids the pack keeps */
    const start = ready ? "" : `<div class="g-row"><button type="button" class="btn primary" data-act="g-l-new" data-t="0">${L("ابدأ", "Start")}</button></div>`;
    const resume = r && Array.isArray(r.round) && r.round.length && logicItem(r.round[r.i]) ? `<div class="g-row"><button type="button" class="btn primary" data-act="g-l-continue">${L("كمّل من حيث وقفت", "Pick up where you left off")}</button></div>` : "";
    const leave = r && r.paused ? `<p class="g-count">${L("وقفت هنا. كل حاجة محفوظة.", "You stopped here. Everything is kept.")}</p>` : "";
    return `${head}${start}${resume}${leave}${picker}`;
  }
  const { it, i } = now, id = r.round[i], ans = r.ans[id], done = ans != null;
  const seq = it.seq ? `<p class="g-seq" dir="ltr">${it.seq.map(x => `<span>${esc(x)}</span>`).join("")}<span class="g-gap">?</span></p>` : "";
  const opts = it.options.map((o, k) => `<button type="button" class="ex-opt g-opt ${done ? (k === it.answer ? "right" : k === ans ? "wrong" : "") : ""}" data-act="g-l-ans" data-i="${k}" ${done ? 'aria-disabled="true"' : ""}><span class="ex-l">${k + 1}</span><span ${Array.isArray(o) ? "" : 'dir="ltr"'}>${esc(gTx(o))}</span></button>`).join("");
  const fb = done ? `<div class="ex-fb g-fb ${ans === it.answer ? "ok" : "no"}" role="status"><b>${ans === it.answer ? L("صحيح.", "Right.") : L("مش دي.", "Not quite.")}</b> ${esc(gTx(it.ex))}</div>
    <div class="g-row"><button type="button" class="btn primary" data-act="g-l-next">${L("التالي", "Next")}</button></div>`
    : `<div class="g-row g-skip"><button type="button" class="btn ghost g-skip-btn" data-act="g-l-skip">${L("مش عارف، عدّي", "Not sure, skip")}</button></div>`;
  return `${head}<div class="g-quiz"><p class="g-q">${esc(gTx(it.q))}</p>${seq}<div class="ex-opts">${opts}</div>${fb}
    <div class="g-row g-ctl"><button type="button" class="btn ghost" data-act="g-l-stop">${L("وقّف هنا", "Stop here")}</button></div></div>${picker}`;
}

/* ---------------- nonogram ---------------- */
/* the puzzles are content, generated and re-proved by tools/games/nonogram.mjs; the screen only draws them */
let NONO = null, NONO_LOAD = null;
const HGN = (typeof window !== "undefined" ? window : globalThis).HayatiNonogram;
const NONO_X = 2, NONO_CH = {"-1": "u", "0": "e", "1": "f", "2": "x"}, NONO_V = {u: -1, e: 0, f: 1, x: 2};
const nonoFetch = () => NONO_LOAD || (NONO_LOAD = fetch("content/games/nonograms.json", {cache: "no-cache"})
  .then(r => r.ok ? r.json() : null).then(j => (NONO = j && Array.isArray(j.puzzles) && j.puzzles.length ? j : null)).catch(() => null));
const nonoPz = id => (NONO && NONO.puzzles.find(p => p.id === id)) || null;
const nonoFlat = b => b.map(r => r.map(c => NONO_CH[c]).join("")).join("");
const nonoBoard = (p, s) => Array.from({length: p.n}, (_, i) => Array.from({length: p.n}, (_, j) => NONO_V[s[i * p.n + j]]));
function nonoSaveRec(){ const g = state.game; if (!g || g.k !== "nonogram" || !g.pid) return; gSave("nonogram", {pid: g.pid, b: nonoFlat(g.b), done: !!g.done}); }
function nonoStart(id){
  const p = nonoPz(id); if (!p) return;
  state.game = {k: "nonogram", pid: p.id, b: Array.from({length: p.n}, () => Array(p.n).fill(-1)), hint: null, msg: "", done: false};
  nonoSaveRec();
}
/* next puzzle in the shipped order, wrapping; the order runs from 5x5 up, so a new puzzle is never harder than the last */
function nonoNext(){
  const g = state.game, i = NONO ? NONO.puzzles.findIndex(p => p.id === (g && g.pid)) : -1;
  nonoStart(NONO.puzzles[(i + 1) % NONO.puzzles.length].id);
}
function nonoResume(){
  if (!NONO){ nonoFetch().then(() => { if (state.game && state.game.k === "nonogram" && !state.game.pid) nonoResume(); render(); }); return; }
  const r = gRec("nonogram"), p = r && nonoPz(r.pid);
  if (p && typeof r.b === "string" && r.b.length === p.n * p.n && !r.done){ state.game = {k: "nonogram", pid: p.id, b: nonoBoard(p, r.b), hint: null, msg: "", done: false}; return; }
  const after = p ? NONO.puzzles[(NONO.puzzles.indexOf(p) + 1) % NONO.puzzles.length] : NONO.puzzles[0];
  nonoStart(after.id);
}
function viewNonogram(g){
  const head = gHead(L("نونوجرام", "Nonogram"), L("كل صف وكل عمود يحمل أطوال المربّعات المصبوغة فيه. ارسم الصورة التي تحقق كل الأرقام معًا.", "Each row and column carries the lengths of its filled runs, in order. Draw the picture that satisfies every clue at once."), "nonogram");
  if (!NONO){ nonoFetch().then(() => render()); return `${head}<p class="g-count">${L("…بنحمّل", "Loading…")}</p>`; }
  const p = nonoPz(g.pid);
  if (!p) return `${head}<div class="g-row"><button type="button" class="btn primary" data-act="g-n-new">${L("ابدأ", "Start")}</button></div>`;
  const n = p.n;
  if (g.done) return `${head}<div class="g-nono" style="grid-template-columns:auto repeat(${n},minmax(0,34px))">${nonoGrid(g, p)}</div>${gDone(L("اكتملت الصورة.", "The picture is complete."), "g-n-new", L("لغز آخر", "Another puzzle"))}`;
  const note = g.msg === "wrong" ? `<div class="ex-fb g-fb no" role="status"><b>${L("هناك مربّع يخالف الأرقام.", "One square contradicts the clues.")}</b> ${L("امسح الصفوف المتعارضة وابدأ منها.", "Clear the rows that disagree and start from there.")}</div>`
    : g.msg === "ok" ? `<div class="ex-fb g-fb ok" role="status"><b>${L("مفيش تعارض لحد دلوقتي.", "No contradiction so far.")}</b> ${L("كل ما رسمته يحتمله أحد الحلول.", "Everything you have drawn still fits a solution.")}</div>`
    : g.msg === "stuck" ? `<div class="ex-fb g-fb" role="status"><b>${L("مفيش مربّع مؤكد دلوقتي.", "Nothing is forced just yet.")}</b> ${L("جرّب صفًّا فيه رقم أكبر من نصف طوله.", "Try a line whose number is more than half its length.")}</div>` : "";
  return `${head}<p class="g-count">${L(`لغز ${p.n}×${p.n}`, `${p.n}×${p.n} puzzle`)}</p>
    <div class="g-nono" style="grid-template-columns:auto repeat(${n},minmax(0,34px))">${nonoGrid(g, p)}</div>${note}
    <div class="g-row"><button type="button" class="btn" data-act="g-n-hint">${L("تلميح", "A hint")}</button><button type="button" class="btn" data-act="g-n-check">${L("تحقّق", "Check")}</button><button type="button" class="btn" data-act="g-n-clear">${L("امسح", "Clear")}</button></div>`;
}
function nonoGrid(g, p){
  const clue = arr => `<span class="g-nono-clue">${arr.length ? arr.map(x => `<i>${x}</i>`).join("") : "<i>0</i>"}</span>`;
  let out = `<div class="g-nono-corner" aria-hidden="true"></div>` + p.cols.map(c => `<div class="g-nono-top">${clue(c)}</div>`).join("");
  for (let i = 0; i < p.n; i++){
    out += `<div class="g-nono-left">${clue(p.rows[i])}</div>`;
    for (let j = 0; j < p.n; j++){
      const v = g.b[i][j], cls = v === 1 ? "on" : v === NONO_X ? "x" : "";
      const lab = v === 1 ? L("مصبوغ", "filled") : v === NONO_X ? L("مستبعد", "crossed out") : L("فارغ", "empty");
      out += `<button type="button" class="g-nono-cell ${cls}${g.hint && g.hint.i === i && g.hint.j === j ? " hint" : ""}" data-act="g-n-cell" data-i="${i}" data-j="${j}" aria-label="${esc(`${L("صف", "row")} ${i + 1}, ${L("عمود", "column")} ${j + 1}: ${lab}`)}"></button>`;
    }
  }
  return out;
}

/* ---------------- tower of hanoi ---------------- */
/* three rounds of 3, 4 and 5 discs; the shortest way is 2^n - 1 moves and the nudge always takes one of them */
const HGH = (typeof window !== "undefined" ? window : globalThis).HayatiHanoi;
const HANOI_ROUNDS = [3, 4, 5];
function hanoiSave(){ const g = state.game; if (!g || g.k !== "hanoi") return; gSave("hanoi", {round: g.round, pegs: g.pegs, moves: g.moves, done: !!g.done}); }
function hanoiStart(round){
  round = Math.max(0, Math.min(HANOI_ROUNDS.length - 1, round));
  state.game = {k: "hanoi", round, pegs: HGH.start(HANOI_ROUNDS[round]), sel: null, hint: null, msg: "", moves: 0, done: false};
  hanoiSave();
}
function hanoiResume(){
  const r = gRec("hanoi");
  if (r && !r.done){ state.game = {k: "hanoi", round: r.round, pegs: r.pegs.map(p => p.slice()), sel: null, hint: null, msg: "", moves: r.moves || 0, done: false}; return; }
  hanoiStart(r ? r.round + 1 : 0);
}
function viewHanoi(g){
  const head = gHead(L("أبراج هانوي", "Tower of Hanoi"), L("انقل كل الأقراص إلى العمود الثالث، قرصًا واحدًا في كل نقلة، ولا تضع قرصًا أكبر على قرص أصغر.", "Move every disc to the third peg, one disc at a time, and never put a larger disc on a smaller one."), "hanoi");
  const n = HANOI_ROUNDS[g.round], best = HGH.optimalLength(n);
  const pegs = g.pegs.map((p, i) => {
    const discs = p.slice().reverse().map(d => `<span class="g-hanoi-disc" style="width:${Math.round(34 + (d / n) * 62)}%"></span>`).join("");
    const cls = `${g.sel === i ? " sel" : ""}${g.hint && g.hint.from === i ? " from" : ""}${g.hint && g.hint.to === i ? " to" : ""}`;
    return `<button type="button" class="g-hanoi-peg${cls}" data-act="g-h-peg" data-i="${i}" aria-label="${esc(`${L("عمود", "peg")} ${i + 1}${p.length ? `, ${p.length} ${L("قرص", "discs")}` : `, ${L("فارغ", "empty")}`}`)}"><span class="g-hanoi-stack">${discs}</span><span class="g-hanoi-base" aria-hidden="true"></span></button>`;
  }).join("");
  if (g.done){
    const last = g.round >= HANOI_ROUNDS.length - 1;
    return `${head}<div class="g-hanoi">${pegs}</div><p class="g-count">${L(`وصلت في ${g.moves} حركة، وأقصر طريق ${best}.`, `Done in ${g.moves} moves; the shortest way is ${best}.`)}</p>
      ${gDone(last ? L("انتهت الجولات الثلاث.", "All three rounds are done.") : L("انتهت الجولة.", "Round finished."), last ? "g-h-reset" : "g-h-next", last ? L("من البداية", "Start again") : L("الجولة التالية", "Next round"))}`;
  }
  const note = g.msg === "illegal" ? `<div class="ex-fb g-fb no" role="status"><b>${L("ما ينفعش تحط قرص أكبر على أصغر منه.", "A larger disc cannot go on a smaller one.")}</b></div>`
    : g.msg === "empty" ? `<div class="ex-fb g-fb" role="status"><b>${L("العمود ده فاضي.", "That peg is empty.")}</b></div>` : "";
  return `${head}<p class="g-count">${L(`جولة ${g.round + 1} من ${HANOI_ROUNDS.length} · ${n} أقراص · الحركات ${g.moves} · أقصر طريق ${best}`, `Round ${g.round + 1} of ${HANOI_ROUNDS.length} · ${n} discs · ${g.moves} moves · shortest ${best}`)}</p>
    <div class="g-hanoi">${pegs}</div>${note}
    <div class="g-row"><button type="button" class="btn" data-act="g-h-hint">${L("تلميح", "A hint")}</button><button type="button" class="btn" data-act="g-h-reset">${L("من جديد", "Start over")}</button></div>`;
}

/* ---------------- kenken ---------------- */
/* the puzzles are content, generated and proved unique by tools/games/kenken.mjs; the screen only draws them */
let KENK = null, KENK_LOAD = null;
const HGK = (typeof window !== "undefined" ? window : globalThis).HayatiKenKen;
const kenkFetch = () => KENK_LOAD || (KENK_LOAD = fetch("content/games/kenken.json", {cache: "no-cache"})
  .then(r => r.ok ? r.json() : null).then(j => (KENK = j && Array.isArray(j.puzzles) && j.puzzles.length ? j : null)).catch(() => null));
const kenkPz = id => (KENK && KENK.puzzles.find(p => p.id === id)) || null;
const kenkFlat = b => b.map(r => r.join("")).join("");
const kenkBoard = (p, s) => Array.from({length: p.n}, (_, i) => Array.from({length: p.n}, (_, j) => Number(s[i * p.n + j]) || 0));
function kenkSave(){ const g = state.game; if (!g || g.k !== "kenken" || !g.pid) return; gSave("kenken", {pid: g.pid, b: kenkFlat(g.b), done: !!g.done}); }
function kenkStart(id){
  const p = kenkPz(id); if (!p) return;
  state.game = {k: "kenken", pid: p.id, b: Array.from({length: p.n}, () => Array(p.n).fill(0)), sel: null, wrong: [], given: [], msg: "", done: false};
  kenkSave();
}
function kenkNext(){ const g = state.game, i = KENK ? KENK.puzzles.findIndex(p => p.id === (g && g.pid)) : -1; kenkStart(KENK.puzzles[(i + 1) % KENK.puzzles.length].id); }
function kenkResume(){
  if (!KENK){ kenkFetch().then(() => { if (state.game && state.game.k === "kenken" && !state.game.pid) kenkResume(); render(); }); return; }
  const r = gRec("kenken"), p = r && kenkPz(r.pid);
  if (p && typeof r.b === "string" && r.b.length === p.n * p.n && !r.done){ state.game = {k: "kenken", pid: p.id, b: kenkBoard(p, r.b), sel: null, wrong: [], given: [], msg: "", done: false}; return; }
  const after = p ? KENK.puzzles[(KENK.puzzles.indexOf(p) + 1) % KENK.puzzles.length] : KENK.puzzles[0];
  kenkStart(after.id);
}
const KENK_OP = {"+": "+", "-": "−", "*": "×", "/": "÷"};
function viewKenKen(g){
  const head = gHead(L("كين كين", "KenKen"), L("كل صف وكل عمود يحمل الأرقام مرة واحدة، وكل قفص من المربّعات يحقق الرقم والعملية المكتوبين عليه.", "Every row and every column holds each number once, and each cage of squares reaches the number and operation written on it."), "kenken");
  if (!KENK){ kenkFetch().then(() => render()); return `${head}<p class="g-count">${L("…بنحمّل", "Loading…")}</p>`; }
  const p = kenkPz(g.pid);
  if (!p) return `${head}<div class="g-row"><button type="button" class="btn primary" data-act="g-k-new">${L("ابدأ", "Start")}</button></div>`;
  const n = p.n, owner = Array.from({length: n}, () => Array(n).fill(-1));
  p.cages.forEach((cage, i) => cage.cells.forEach(([r, c]) => { owner[r][c] = i; }));
  const label = {};
  p.cages.forEach(cage => {
    const first = cage.cells.slice().sort((x, y) => (x[0] - y[0]) || (x[1] - y[1]))[0];
    label[first[0] + "," + first[1]] = `${cage.target}${cage.op ? KENK_OP[cage.op] : ""}`;
  });
  const grid = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++){
    const v = g.b[r][c], ci = owner[r][c];
    const edge = `${c + 1 < n && owner[r][c + 1] !== ci ? " k-right" : ""}${r + 1 < n && owner[r + 1][c] !== ci ? " k-bottom" : ""}`;
    const sel = g.sel && g.sel[0] === r && g.sel[1] === c ? " sel" : "";
    const wrong = (g.wrong || []).some(([a, b2]) => a === r && b2 === c) ? " wrong" : "";
    const given = (g.given || []).some(([a, b2]) => a === r && b2 === c) ? " given" : "";
    grid.push(`<button type="button" class="g-kk-cell${edge}${sel}${wrong}${given}" data-act="g-k-cell" data-i="${r}" data-j="${c}" aria-label="${esc(`${L("صف", "row")} ${r + 1}, ${L("عمود", "column")} ${c + 1}: ${v || L("فارغ", "empty")}`)}"><span class="g-kk-lab" dir="ltr">${label[r + "," + c] || ""}</span><span class="g-kk-val">${v || ""}</span></button>`);
  }
  const pad = Array.from({length: n}, (_, i) => `<button type="button" class="g-kk-num" data-act="g-k-num" data-v="${i + 1}" aria-label="${i + 1}">${i + 1}</button>`).join("");
  if (g.done) return `${head}<div class="g-kk" style="grid-template-columns:repeat(${n},minmax(0,44px))">${grid.join("")}</div>${gDone(L("اكتمل المربّع.", "The square is complete."), "g-k-new", L("لغز آخر", "Another puzzle"))}`;
  const note = g.msg === "wrong" ? `<div class="ex-fb g-fb no" role="status"><b>${L("المربّعات المعلّمة ما ينفعش تكون في الحل.", "The marked squares cannot be in the solution.")}</b></div>`
    : g.msg === "ok" ? `<div class="ex-fb g-fb ok" role="status"><b>${L("مفيش غلط لحد دلوقتي.", "No mistake so far.")}</b></div>`
    : g.msg === "given" ? `<div class="ex-fb g-fb" role="status"><b>${L("المربّع ده من الحل، اديناهولك.", "That square is from the solution, given to you.")}</b></div>` : "";
  return `${head}<p class="g-count">${L(`لغز ${n}×${n}`, `${n}×${n} puzzle`)}</p>
    <div class="g-kk" style="grid-template-columns:repeat(${n},minmax(0,44px))">${grid.join("")}</div>${note}
    <div class="g-kk-pad">${pad}<button type="button" class="g-kk-num clear" data-act="g-k-clear">${L("امسح", "Clear")}</button></div>
    <div class="g-row"><button type="button" class="btn" data-act="g-k-hint">${L("تلميح", "A hint")}</button><button type="button" class="btn" data-act="g-k-check">${L("تحقّق", "Check")}</button></div>`;
}

/* ---------------- mastermind ---------------- */
/* three rounds of a hidden code; each guess gets two numbers back, and the nudge offers a code that fits all of them so far */
function mmSave(){ const g = state.game; if (!g || g.k !== "mastermind") return; gSave("mastermind", {round: g.round, secret: g.secret, guesses: g.guesses, cur: g.cur, done: !!g.done}); }
function mmStart(round){
  round = Math.max(0, Math.min(HMM.ROUNDS.length - 1, round));
  const R = HMM.ROUNDS[round];
  state.game = {k: "mastermind", round, secret: HMM.randomCode(R.len, R.sym), guesses: [], cur: "", msg: "", done: false};
  mmSave();
}
const mmWon = g => g.guesses.indexOf(g.secret) >= 0;
function mmResume(){
  const r = gRec("mastermind");
  if (r && !r.done){ state.game = {k: "mastermind", round: r.round, secret: r.secret, guesses: r.guesses.slice(), cur: r.cur || "", msg: "", done: false}; return; }
  mmStart(r ? (r.guesses.indexOf(r.secret) >= 0 ? r.round + 1 : r.round) : 0);
}
const mmClues = g => g.guesses.map(x => Object.assign({guess: x}, HMM.score(g.secret, x)));
const mmCode = (s, len) => `<span class="g-mm-code" dir="ltr">${Array.from({length: len}, (_, i) => `<span class="g-mm-d">${esc(s[i] || "")}</span>`).join("")}</span>`;
function viewMastermind(g){
  const R = HMM.ROUNDS[g.round];
  const head = gHead(L("الكود السرّي", "Mastermind"), L(`كود من ${R.len} أرقام، كل رقم من 1 إلى ${R.sym} وقد يتكرّر. بعد كل محاولة تعرف كم رقمًا في مكانه الصحيح، وكم رقمًا آخر موجود في الكود في مكان مختلف.`, `A code of ${R.len} digits, each from 1 to ${R.sym}, and a digit may repeat. After each guess you learn how many digits are in the right place, and how many more are in the code but elsewhere.`), "mastermind");
  const log = mmClues(g).map((c, i) => `<li class="g-mm-row" aria-label="${esc(L(`المحاولة ${i + 1}: ${c.guess.split("").join(" ")}، ${c.exact} في مكانه، ${c.near} في مكان آخر`, `Guess ${i + 1}: ${c.guess.split("").join(" ")}, ${c.exact} in place, ${c.near} elsewhere`))}">${mmCode(c.guess, R.len)}<span class="g-mm-clue" aria-hidden="true">${L(`${c.exact} في مكانه · ${c.near} في مكان آخر`, `${c.exact} in place · ${c.near} elsewhere`)}</span></li>`).join("");
  const board = log ? `<ol class="g-mm-log">${log}</ol>` : "";
  if (g.done){
    const won = mmWon(g), last = g.round >= HMM.ROUNDS.length - 1;
    const msg = won ? L(`وجدت الكود في ${g.guesses.length} من ${HMM.MAX} محاولات.`, `You found the code in ${g.guesses.length} of ${HMM.MAX} guesses.`)
      : L(`انتهت المحاولات العشر. الكود كان ${g.secret}.`, `The ten guesses are used. The code was ${g.secret}.`);
    return `${head}${board}${won ? gDone(msg, last ? "g-mm-first" : "g-mm-next", last ? L("من البداية", "Start again") : L("الجولة التالية", "Next round")) : gDone(msg, "g-mm-reset", L("كود جديد", "A new code"))}`;
  }
  const note = g.msg === "nudge" ? `<div class="ex-fb g-fb" role="status"><b>${L(`هذا كود يوافق كل الإجابات حتى الآن. الأكواد الممكنة الباقية: ${HMM.candidates(R.len, R.sym, mmClues(g)).length}.`, `This code fits every answer so far. Codes still possible: ${HMM.candidates(R.len, R.sym, mmClues(g)).length}.`)}</b></div>` : "";
  const pad = Array.from({length: R.sym}, (_, i) => `<button type="button" class="g-kk-num" data-act="g-mm-d" data-v="${i + 1}" aria-label="${i + 1}">${i + 1}</button>`).join("");
  return `${head}<p class="g-count">${L(`جولة ${g.round + 1} من ${HMM.ROUNDS.length} · المحاولة ${g.guesses.length + 1} من ${HMM.MAX}`, `Round ${g.round + 1} of ${HMM.ROUNDS.length} · guess ${g.guesses.length + 1} of ${HMM.MAX}`)}</p>
    ${board}<div class="g-mm-cur" aria-label="${esc(L(`محاولتك: ${g.cur.split("").join(" ") || "فارغة"}`, `Your guess: ${g.cur.split("").join(" ") || "empty"}`))}">${mmCode(g.cur, R.len)}</div>${note}
    <div class="g-kk-pad">${pad}<button type="button" class="g-kk-num clear" data-act="g-mm-del">${L("امسح", "Clear")}</button></div>
    <div class="g-row"><button type="button" class="btn primary" data-act="g-mm-try"${g.cur.length === R.len ? "" : " disabled"}>${L("جرّب", "Try it")}</button><button type="button" class="btn" data-act="g-mm-hint">${L("تلميح", "A hint")}</button><button type="button" class="btn" data-act="g-mm-reset">${L("كود جديد", "A new code")}</button></div>`;
}

const G_VIEW = {chess: viewChess, sudoku: viewSudoku, words: viewWords, memory: viewMemory, logic: viewLogic, nonogram: viewNonogram, hanoi: viewHanoi, kenken: viewKenKen, mastermind: viewMastermind};

/* ---------------- actions ---------------- */
function gOpen(k, opts){
  opts = opts || {};
  state.gFirst = gRec(k) ? null : k; /* read before the game starts, because starting saves a record; kept off state.game, which a content load replaces */
  if (k === "chess"){ const r = gRec("chess"); chessStart(opts.p || (r && r.cur) || chessToday().id); }
  else if (k === "sudoku"){ const r = gRec("sudoku"); state.game = {k: "sudoku", sel: null, notes: false, pick: !(sdkOk(r) && !r.done)}; }
  else if (k === "memory"){ const r = gRec("memory"); state.game = {k: "memory", say: "", pick: !(memOk(r) && !r.done), theme: (memOk(r) && r.theme) || null}; }
  else if (k === "words"){ const r = gRec("words"); state.game = {k: "words", pick: !(r && Array.isArray(r.round) && r.i < r.round.length)}; }
  else if (k === "logic") state.game = {k: "logic"};
  else if (k === "nonogram"){ state.game = {k: "nonogram", hint: null, msg: ""}; nonoResume(); }
  else if (k === "hanoi"){ state.game = {k: "hanoi", hint: null, msg: ""}; hanoiResume(); }
  else if (k === "kenken"){ state.game = {k: "kenken", sel: null, wrong: [], msg: ""}; kenkResume(); }
  else if (k === "mastermind") mmResume();
}
if (typeof ACT !== "undefined") Object.assign(ACT, {
  "g-open": el => { gOpen(el.dataset.k); render(); window.scrollTo(0, 0); },
  "g-go": el => { gOpen(el.dataset.k, {p: el.dataset.p}); if (location.hash !== "#games") location.hash = "#games"; else render(); window.scrollTo(0, 0); },
  "g-back": () => { state.game = null; state.tut = null; render(); window.scrollTo(0, 0); },
  /* tutorials: a short list of labelled steps, then straight into the game itself */
  "g-tut-open": el => { state.tut = {k: el.dataset.k, i: 0}; render(); window.scrollTo(0, 0); gFocus(".g-tut"); },
  "g-tut-next": () => {
    const t = state.tut, T = HGT && t && HGT.TUTORIALS[t.k]; if (!T) return;
    if ((t.i || 0) + 1 < T.steps.length){ t.i = (t.i || 0) + 1; render(); gFocus(".g-tut"); return; }
    const k = t.k; state.tut = null; gOpen(k); render(); window.scrollTo(0, 0); gFocus(`.g-tut-open[data-k="${k}"]`);
  },
  "g-tut-prev": () => { const t = state.tut; if (!t) return; t.i = Math.max(0, (t.i || 0) - 1); render(); gFocus(".g-tut"); },
  /* hanoi: tap a peg to lift its top disc, tap another to drop it; an illegal drop is refused and says why */
  "g-h-peg": el => {
    const g = state.game; if (!g || g.k !== "hanoi" || g.done) return;
    const i = +el.dataset.i;
    if (g.sel === null){
      if (!g.pegs[i].length){ g.msg = "empty"; g.hint = null; render(); return; }
      g.sel = i; g.msg = ""; render(); return;
    }
    if (g.sel === i){ g.sel = null; g.msg = ""; render(); return; }
    const next = HGH.apply(g.pegs, g.sel, i);
    if (!next){ g.msg = "illegal"; g.sel = null; g.hint = null; render(); return; }
    g.pegs = next; g.moves++; g.sel = null; g.hint = null; g.msg = "";
    if (HGH.isSolved(g.pegs, HANOI_ROUNDS[g.round])) g.done = true;
    hanoiSave(); render();
  },
  "g-h-hint": () => { const g = state.game; if (!g || g.k !== "hanoi" || g.done) return; g.hint = HGH.nextMove(g.pegs, HANOI_ROUNDS[g.round]); g.sel = null; g.msg = ""; render(); },
  "g-h-reset": () => { const g = state.game; if (!g || g.k !== "hanoi") return; hanoiStart(g.round); render(); },
  "g-h-next": () => { const g = state.game; if (!g || g.k !== "hanoi") return; hanoiStart(g.round + 1); render(); window.scrollTo(0, 0); },
  /* mastermind: digits fill the guess left to right; a full guess is answered with the two numbers and nothing more */
  "g-mm-d": el => { const g = state.game; if (!g || g.k !== "mastermind" || g.done) return; if (g.cur.length < HMM.ROUNDS[g.round].len) g.cur += el.dataset.v; g.msg = ""; mmSave(); render(); },
  "g-mm-del": () => { const g = state.game; if (!g || g.k !== "mastermind" || g.done) return; g.cur = g.cur.slice(0, -1); g.msg = ""; mmSave(); render(); },
  "g-mm-try": () => {
    const g = state.game; if (!g || g.k !== "mastermind" || g.done || g.cur.length !== HMM.ROUNDS[g.round].len) return;
    g.guesses.push(g.cur); g.cur = ""; g.msg = "";
    if (g.guesses[g.guesses.length - 1] === g.secret || g.guesses.length >= HMM.MAX) g.done = true;
    mmSave(); render();
  },
  "g-mm-hint": () => { const g = state.game; if (!g || g.k !== "mastermind" || g.done) return; const R = HMM.ROUNDS[g.round]; g.cur = HMM.nudge(R.len, R.sym, mmClues(g)) || ""; g.msg = "nudge"; mmSave(); render(); },
  "g-mm-reset": () => { const g = state.game; if (!g || g.k !== "mastermind") return; mmStart(g.round); render(); },
  "g-mm-next": () => { const g = state.game; if (!g || g.k !== "mastermind") return; mmStart(g.round + 1); render(); window.scrollTo(0, 0); },
  "g-mm-first": () => { mmStart(0); render(); window.scrollTo(0, 0); },
  /* kenken: pick a square, then a number; a number that cannot be in the solution is only named when the player asks */
  "g-k-cell": el => { const g = state.game; if (!g || g.k !== "kenken" || g.done) return; g.sel = [+el.dataset.i, +el.dataset.j]; g.msg = ""; render(); },
  "g-k-num": el => {
    const g = state.game; if (!g || g.k !== "kenken" || g.done || !g.sel) return;
    const [r, c] = g.sel, p = kenkPz(g.pid), v = +el.dataset.v;
    if ((g.given || []).some(([a, b]) => a === r && b === c)) return;
    g.b[r][c] = g.b[r][c] === v ? 0 : v;
    g.wrong = (g.wrong || []).filter(([a, b]) => !(a === r && b === c));
    const sol = p && HGK.solutionOf(p.n, p.cages);
    if (sol && g.b.every((row, i) => row.every((x, j) => x === sol[i][j]))) g.done = true;
    kenkSave(); render();
  },
  "g-k-clear": () => { const g = state.game; if (!g || g.k !== "kenken" || !g.sel || g.done) return; const [r, c] = g.sel; if (!(g.given || []).some(([a, b]) => a === r && b === c)) g.b[r][c] = 0; g.wrong = []; kenkSave(); render(); },
  "g-k-check": () => {
    const g = state.game; if (!g || g.k !== "kenken" || g.done) return;
    const p = kenkPz(g.pid), sol = p && HGK.solutionOf(p.n, p.cages);
    if (!sol) return;
    g.wrong = HGK.wrongCells(g.b, sol); g.msg = g.wrong.length ? "wrong" : "ok"; render();
  },
  "g-k-hint": () => {
    const g = state.game; if (!g || g.k !== "kenken" || g.done) return;
    const p = kenkPz(g.pid), sol = p && HGK.solutionOf(p.n, p.cages);
    if (!sol) return;
    for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) if (!g.b[r][c]) { g.b[r][c] = sol[r][c]; g.given = (g.given || []).concat([[r, c]]); g.msg = "given"; g.wrong = []; kenkSave(); render(); return; }
  },
  "g-k-new": () => { if (!KENK){ kenkFetch().then(() => { kenkNext(); render(); }); return; } kenkNext(); render(); window.scrollTo(0, 0); },
  /* nonogram: a tap runs a square through empty, filled, crossed out, empty; the board saves after every tap */
  "g-n-cell": el => {
    const g = state.game; if (!g || g.k !== "nonogram" || g.done) return;
    const p = nonoPz(g.pid); if (!p) return;
    const i = +el.dataset.i, j = +el.dataset.j, v = g.b[i][j];
    g.b[i][j] = v === -1 ? 1 : v === 1 ? NONO_X : -1;
    g.hint = null; g.msg = "";
    /* an unfilled square is a square the player is claiming empty, so a board with every filled run matching is solved */
    if (HGN.isSolved(g.b.map(r => r.map(c => c === -1 ? 0 : c)), p.rows, p.cols)){ g.done = true; g.msg = "solved"; }
    nonoSaveRec(); render();
  },
  "g-n-hint": () => {
    const g = state.game; if (!g || g.k !== "nonogram" || g.done) return;
    const p = nonoPz(g.pid), h = p && HGN.hint(g.b, p.rows, p.cols);
    g.hint = h ? {i: h.i, j: h.j} : null; g.msg = h ? "" : "stuck"; render();
  },
  "g-n-check": () => {
    const g = state.game; if (!g || g.k !== "nonogram" || g.done) return;
    const p = nonoPz(g.pid); if (!p) return;
    g.hint = null; g.msg = HGN.consistent(g.b, p.rows, p.cols) ? "ok" : "wrong"; render();
  },
  "g-n-clear": () => { const g = state.game; if (!g || g.k !== "nonogram") return; nonoStart(g.pid); render(); },
  "g-n-new": () => { if (!NONO){ nonoFetch().then(() => { nonoNext(); render(); }); return; } nonoNext(); render(); window.scrollTo(0, 0); },
  /* chess: tap a piece, then a highlighted square; anything else is refused */
  "g-sq": el => {
    const g = state.game; if (!g || g.k !== "chess" || g.busy || g.done) return;
    const p = HG.parseFEN(g.fen), s = HG.sqIdx(el.dataset.id), x = p.b[s], mine = !!x && (x === x.toUpperCase()) === p.w;
    if (g.sel != null && g.sel !== s && !mine){
      const ms = HG.legal(p).filter(m => m.f === g.sel && m.t === s);
      if (ms.length > 1){ g.promo = {f: g.sel, t: s}; render(); return; }
      if (ms.length === 1){ chessTry(ms[0]); return; }
      g.sel = null; g.promo = null; g.msg = "illegal"; render(); return;
    }
    g.promo = null;
    if (mine){ g.sel = g.sel === s ? null : s; if (g.msg === "illegal" || g.msg === "try") g.msg = null; } else g.sel = null;
    render();
  },
  "g-promo": el => { const g = state.game; if (!g || !g.promo) return; const p = HG.parseFEN(g.fen), m = HG.legal(p).find(x => x.f === g.promo.f && x.t === g.promo.t && x.pr === el.dataset.p); if (m) chessTry(m); },
  "g-c-hint": () => { const g = state.game; if (!g || g.done || g.busy) return; g.hint = true; g.sel = null; render(); },
  "g-c-show": () => { const g = state.game; if (!g || g.busy) return; const pz = chessPz(g.pid); let p = HG.parseFEN(pz.fen), last = null;
    for (const u of pz.sol){ const m = HG.findMove(p, u); last = [m.f, m.t]; p = HG.make(p, m); }
    Object.assign(g, {fen: HG.toFEN(p), line: pz.sol.slice(), last, sel: null, shown: true, done: true, msg: "shown", hint: false, promo: null}); render(); },
  "g-c-reset": () => { const g = state.game; if (!g) return; chessStart(g.pid); render(); },
  "g-c-next": () => { const g = state.game; if (!g) return; const i = HG.PUZZLES.findIndex(p => p.id === g.pid); chessStart(HG.PUZZLES[(i + 1) % HG.PUZZLES.length].id); render(); window.scrollTo(0, 0); },
  /* sudoku */
  "g-s-new": el => { sdkNew(el.dataset.l); render(); },
  "g-s-pick": () => { state.game = {k: "sudoku", sel: null, notes: false, pick: true}; render(); },
  "g-s-resume": () => { state.game = {k: "sudoku", sel: null, notes: false, pick: false}; render(); },
  "g-cell": el => { const g = state.game; if (!g || g.k !== "sudoku") return; const i = +el.dataset.id.slice(1); g.sel = g.sel === i ? null : i; render(); },
  "g-num": el => sdkPut(+el.dataset.d),
  "g-s-erase": () => { const i = state.game && state.game.sel; if (i == null) return; sdkEdit(r => { if (r.puzzle[i] !== "0") return false; r.board = r.board.slice(0, i) + "0" + r.board.slice(i + 1); delete r.notes[i]; }); },
  "g-s-notes": () => { state.game.notes = !state.game.notes; render(); },
  "g-s-undo": () => { const r = gRec("sudoku"); if (!sdkOk(r) || !r.undo || !r.undo.length || r.done) return; const [b, n] = r.undo[r.undo.length - 1]; let notes = {}; try { notes = JSON.parse(n) || {}; } catch(e){}
    gSave("sudoku", Object.assign({}, r, {board: b, notes, undo: r.undo.slice(0, -1)})); render(); },
  "g-s-hint": () => { const r = gRec("sudoku"), g = state.game; if (!sdkOk(r) || r.done) return;
    let i = g.sel != null && r.puzzle[g.sel] === "0" && r.board[g.sel] !== r.solution[g.sel] ? g.sel : -1;
    if (i < 0){ let best = 99; for (let j = 0; j < 81; j++){ if (r.board[j] === r.solution[j]) continue; const n = r.board[j] === "0" ? sdkCands(r.board, j).length : 0; if (n < best){ best = n; i = j; } } }
    if (i < 0) return; g.sel = i; const d = r.solution[i]; sdkEdit(x => { x.board = x.board.slice(0, i) + d + x.board.slice(i + 1); delete x.notes[i]; }); },
  "g-s-conf": () => { const r = gRec("sudoku"); if (!sdkOk(r)) return; gSave("sudoku", Object.assign({}, r, {conf: !r.conf})); render(); },
  /* words */
  "g-w-new": el => { if (WORDS.status !== "ready") return; wordsStart(el.dataset.m); render(); },
  "g-w-again": () => { const r = gRec("words"); if (WORDS.status !== "ready" || !r || !WORDS.data[r.mode]) return; wordsStart(r.mode); render(); },
  "g-w-pick": () => { state.game = {k: "words", pick: true}; render(); },
  "g-w-resume": () => { state.game = {k: "words"}; render(); },
  "g-w-ans": el => { const r = gRec("words"); if (!r || !Array.isArray(r.round) || r.i >= r.round.length) return; const id = r.round[r.i]; if (r.ans[id] != null) return;
    gSave("words", Object.assign({}, r, {ans: Object.assign({}, r.ans, {[id]: +el.dataset.i})})); render(); },
  "g-w-next": () => { const r = gRec("words"); if (!r) return; gSave("words", Object.assign({}, r, {i: r.i + 1})); render(); window.scrollTo(0, 0); },
  /* memory */
  "g-m-theme": el => { state.game.theme = el.dataset.t; render(); },
  "g-m-new": el => { const t = state.game.theme; if (!t) return; memNew(t, +el.dataset.s); render(); },
  "g-m-again": () => { const r = gRec("memory"); if (!memOk(r)) return; memNew(r.theme, r.size); render(); },
  "g-m-pick": () => { const r = gRec("memory"); state.game = {k: "memory", pick: true, theme: (memOk(r) && r.theme) || null, say: ""}; render(); },
  "g-m-resume": () => { state.game = {k: "memory", say: ""}; render(); },
  "g-m-flip": el => {
    const r0 = gRec("memory"), g = state.game; if (!memOk(r0) || r0.done) return; const i = +el.dataset.id.slice(1);
    const r = Object.assign({}, r0, {open: r0.open.slice(), matched: r0.matched.slice()}); if (r.matched.includes(i) || (r.open.includes(i) && r.open.length === 1)) return;
    if (r.open.length >= 2) r.open = []; /* a mismatched pair stays visible until the next tap: no timer to race */
    r.open.push(i); g.say = "";
    if (r.open.length === 2){ r.moves++; const [a, b] = r.open;
      if (parseInt(r.deck[a], 10) === parseInt(r.deck[b], 10)){ r.matched.push(a, b); r.open = []; g.say = L("زوج متطابق.", "A match."); if (r.matched.length === r.deck.length){ r.done = true; g.say = L("اكتملت الأزواج.", "All pairs matched."); } }
      else g.say = L("ليستا زوجًا. اضغط أي بطاقة لتكمل.", "Not a pair. Tap any card to go on."); }
    gSave("memory", r); render();
  },
  /* logic */
  "g-l-new": el => { logicStart(el && el.dataset ? +el.dataset.t : 0); render(); window.scrollTo(0, 0); },
  /* stopping is not abandoning: the screen stays on the game, everything is kept, and one tap picks it up again */
  "g-l-stop": () => { const r = gRec("logic"); if (!r) return; gSave("logic", Object.assign({}, r, {paused: true})); render(); window.scrollTo(0, 0); },
  "g-l-continue": () => { const r = gRec("logic"); if (!r) return; gSave("logic", Object.assign({}, r, {paused: false})); state.game = {k: "logic"}; render(); },
  "g-l-ans": el => { const r = gRec("logic"); if (!r || !Array.isArray(r.round) || r.i >= r.round.length) return; const id = r.round[r.i]; if (r.ans[id] != null) return;
    gSave("logic", Object.assign({}, r, {ans: Object.assign({}, r.ans, {[id]: +el.dataset.i})})); render(); },
  "g-l-next": () => { const r = gRec("logic"); if (r && Array.isArray(r.round)) logicAdvance(r); },
  /* a skip moves on without an answer: nothing goes into the record, and the answer is never shown */
  "g-l-skip": () => { const r = gRec("logic"); if (r && Array.isArray(r.round) && r.ans[r.round[r.i]] == null) logicAdvance(r); },
});
if (typeof VIEWS !== "undefined") Object.assign(VIEWS, {games: () => viewGames()});
/* the tutorial is drawn over its game: Escape closes it and returns focus to the button that opened it (an open sheet keeps Escape) */
if (typeof document !== "undefined") document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || e.defaultPrevented || typeof state === "undefined" || state.view !== "games" || !state.tut) return; /* the shell closes a sheet first and marks the key as used */
  const bg = document.getElementById("sheet-bg"); if (bg && bg.classList.contains("open")) return;
  e.preventDefault(); const k = state.tut.k; state.tut = null; render(); gFocus(`.g-tut-open[data-k="${k}"]`);
});
/* keyboard for sudoku: digits, erase, arrows (the grid is always left-to-right), N for notes; not while its tutorial is open */
if (typeof document !== "undefined") document.addEventListener("keydown", e => {
  if (typeof state === "undefined" || state.view !== "games" || !state.game || state.game.k !== "sudoku" || state.game.pick || state.tut || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && e.target.closest && e.target.closest("input,select,textarea")) return;
  const g = state.game, r = gRec("sudoku"); if (!sdkOk(r) || r.done) return;
  if (/^[1-9]$/.test(e.key)){ e.preventDefault(); sdkPut(+e.key); return; }
  if (e.key === "Backspace" || e.key === "Delete" || e.key === "0"){ e.preventDefault(); ACT["g-s-erase"](); return; }
  if (e.key === "n" || e.key === "N"){ g.notes = !g.notes; render(); return; }
  const mv = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9}[e.key];
  if (mv && g.sel != null){ e.preventDefault(); const c = g.sel % 9, n = g.sel + mv; if (n < 0 || n > 80 || (mv === -1 && c === 0) || (mv === 1 && c === 8)) return; g.sel = n; render();
    const el = document.querySelector(`[data-act="g-cell"][data-id="c${n}"]`); if (el) el.focus({preventScroll: true}); }
});
