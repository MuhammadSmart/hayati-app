# Play & Discover (تسلية مفيدة) — game experience (3.1)

The games live in `#games`, which is reached from:
- Explore's Games tab;
- the Today "Got time?" card;
- the More menu;
- an optional Today card, "Play & Discover", which is in the balanced preset.

Code: js/games.js and css/games.css. Data: content/games/arabic-words.json. Checks: tools/games/verify.mjs and tests/e2e/games.js.

## Games
| Game | What is in it | Correctness check (verify.mjs) |
|---|---|---|
| Chess puzzles | 27 composed puzzles: 17 mate-in-1, 10 mate-in-2, 5 with Black to move, 18 classic patterns. Own legal-move generator with castling, en passant, promotion with a picker, check, mate and stalemate. Tap a piece to see its legal squares; illegal or wrong moves are refused gently. Hint, show solution with an explanation, reset, next. | Perft matches the published counts: start position 20/400/8902/197281, Kiwipete 48/2039/97862, position 3 14/191/2812/43238, positions 4 and 5 to depth 3. A search proves every puzzle is a forced mate in exactly n with a unique first move. Mate-in-2 puzzles have no mate-in-1. Positions are legal. |
| Sudoku | Seeded generator, three levels (40/32/26 givens). Notes, undo (40 steps), a hint that fills one correct cell, optional conflict highlighting, completion detection. Every move is saved and resumes after leaving. Keyboard: digits, Backspace, arrows, N for notes. | 50 puzzles per level: valid, a unique solution (two independent solvers), deterministic, distinct. |
| كلمات | "الجذر" (49 items) and "الحرف الناقص" (48). Rounds of 6 with a calm stopping card. Each answer is explained, e.g. «مكتبة» على وزن مَفْعَلة من الجذر ك ت ب. | Structure: 4 unique options, the answer is among them, the root letters appear in the word in order. The Arabic itself needs a native reader (below). |
| ذاكرة | Three themes (word and meaning, symbol and element, country and capital), 12 or 16 cards, every card a labelled button with text. | Pairs are consistent. |
| تحدّي منطق | 20 items (14 sequences or patterns, 6 deduction) in rounds of 5, each explained. | All answers recomputed independently. |

## Calm by design
- **No pressure mechanics:** no timers, no best times, no streaks, no lives, no leaderboards, no sounds, no "one more" prompts.
- **Memory:** a mismatched pair stays face-up until the next tap, so there is no time pressure. A move counter is the only number.
- **Rounds end:** word and logic rounds end with a stopping card that offers another round or going back.
- **Nothing is lost:** progress is saved after every move (`put("games/<id>")`), so leaving at any point loses nothing.

## Data
- `state.games` is a new storage collection.
  - It is additive: COLS in js/app.js now ends with "games".
  - It is included in backups.
- Saved records from an imported backup are shape-checked (`G_VALID`). A broken one is ignored without errors, and the test covers that.

## Accessibility
- **Chess:** every square has a label such as «g1، ملك أبيض». The board stays left to right with coordinates, and flips when Black is to move.
- **Touch targets at 360 px:**
  - Chess squares reach 44 px by using the page's side padding.
  - Sudoku cells are about 39 px, because nine columns cannot reach 44 px at that width.
  - The number pad and every other button are at least 44 px.
- **axe:** the games test runs it in light and dark.

## Tests (tests/e2e/games.js, 12)
- The hub in Arabic and English (dark).
- Chess: an illegal move and a wrong move are refused, a mate-in-1 is solved by clicks, the mate-in-2 defence plays automatically.
- Sudoku: notes, undo, conflicts, progress surviving a reload, completion, hint, keyboard.
- Words: the explanations.
- Memory: played to the end.
- Logic: one round.
- Layout: no sideways scroll at 360 px.
- axe, light and dark.
- Backups: games are included.
- Broken saved games are ignored.

## Needs a human
- **Arabic word data needs a native reader.** Items the builder flagged:
  - سؤال: one distractor is the unrelated real root س و ل.
  - مطار is treated as the weak root ط ي ر.
  - استماع belongs to the افتعال pattern.
- **Sudoku "difficulty" is the number of givens,** not the solving technique needed.
- **Chess pieces are Unicode symbols,** so their look varies by system.
