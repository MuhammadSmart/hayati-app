# Play & Discover: inventory, phased scope and examples (Issue #37)

Status: proposal. Nothing here is implemented, nothing is published, and no game
or puzzle in the app changes. It answers the Delivery section of Issue #37:
inventory, phased scope and examples, so the owner can approve a scope before any
implementation PR opens. Issue #37 also says small PRs come after the #36
sequencing is agreed and not in parallel, so this document stops at the proposal.

## 1. What exists at e022d4b

Five mechanics in `js/games.js` (`GAMES_LIST`, line 297), all with saved state in
`state.games[id]`, all finite, none timed, none scored:

| id | Mechanic | What the person actually does | Content behind it |
| --- | --- | --- | --- |
| chess | Mate search | Find the mate in one or two from a position | 20-30 FEN puzzles in `HayatiGames.PUZZLES`, each with a proven unique first move |
| sudoku | Constraint placement | Fill a 9x9 grid, notes, undo | Generated from a seed: 50 puzzles per level, three levels, each proven single-solution |
| words | Arabic morphology | Find the root, or fill the missing letter | `content/games/arabic-words.json` (`root`, `missing`) |
| memory | Pair recall | Turn cards, match pairs | Themes: words, elements, capitals |
| logic | Deduction and sequences | Answer a round of puzzle or quiz items, with explanation | `content/packages/logic.json`: 20 `puzzle` + 6 `quiz` |

The puzzle bank is small and narrow. `content/packages/logic.json` holds 20
puzzles, all `category: logic`, difficulty 1/2/3 = 6/9/5, and 6 quiz items. Every
puzzle carries `q`, `hint`, `answer`, `explain`, `source`, `license`,
`verificationStatus: editorial-unreviewed` and a `publishedAt`. `tools/games/verify.mjs`
recomputes the logic answers, proves the chess mates unique, and proves the sudoku
single-solution. There is no other puzzle category in the bank: no spatial, no
arithmetic, no ordering, no pattern-discovery content, and no Arabic-language
puzzles beyond the word game's data.

So the honest gap: **five mechanics, and a bank of 26 items in one category.** The
issue's target of about 20 distinct mechanics and 150 verified puzzles is a real
build, not a reskin.

## 2. What counts as distinct

A new game counts only if the thing the person does is different, not the surface.
By that test the existing five are distinct. These would **not** count as new
mechanics, and I would not ship them as such: a second word game with a different
grid, a third sequence game, a memory deck with a new theme, a "harder" sudoku
level, a quiz with more questions.

A new mechanic has to bring its own rule set, its own solver or proof, and its own
failure mode, or it is a skin.

## 3. Phased scope

### Batch 1: three games, each with testable rules and an independent check

Chosen because each one can be proven correct by a program rather than by
opinion, and each practices a different relationship than the five that exist.

**1. Nonogram (spatial constraint deduction).** Category: spatial planning. A
grid where each row and column carries run counts; the person fills cells until
the picture matches every clue. Testable: a solver enumerates all line-consistent
solutions and must find exactly one; the shipped clues come from that solver, not
from a hand-drawn grid. Skill explained: deduction from partial information, the
same reasoning as the sudoku but with a spatial answer instead of digits. Tutorial:
one 5x5 solved in four labelled steps.

Example (5x5, one solution, given as clue lists):

```
rows:  [1] [3] [1 1] [3] [1]
cols:  [2] [1 1] [3] [1 1] [2]
```

**2. Tower of Hanoi (planning).** Category: spatial planning. Move a stack of
discs between three pegs, one at a time, never a larger disc on a smaller.
Testable without a solver: the minimum move count is 2^n - 1, and the verifier can
check every generated puzzle's optimal length by search. Skill explained: breaking
a goal into a repeated smaller goal. Tutorial: three discs moved in seven steps
with the recursive reason named. Finite: three rounds of 3, 4 and 5 discs, then a
calm end card.

**3. KenKen (arithmetic under constraint).** Category: arithmetic. A Latin square
whose cages carry a target and an operation; each row and column holds 1..n once.
Testable: a solver proves a unique solution per size and cage layout; generated
puzzles are rejected unless the solver finds exactly one. Skill explained: using
arithmetic facts as constraints rather than as a calculation drill. Tutorial: one
4x4 with the cage arithmetic spoken aloud.

Why these three and not the others first: each is solvable by reasoning from the
supplied information alone, each has a program that can prove the puzzle fair, and
together they cover the three categories the bank has none of (spatial, planning,
arithmetic).

### Batch 2 (proposed, after Batch 1 is reviewed)

Mastermind (deduction from constrained feedback; solver-checkable), a maze
(spatial, generated with a guaranteed path and a unique shortest route), 2048
(strategy under consequence; no unique solution, so the explanation must carry the
skill rather than a proof), sliding tiles (planning with a parity check that
rejects unsolvable shuffles).

### Batch 3 (proposed, only if the first two hold up)

Pattern discovery (a sequence with a rule that is stated and provable, never
"guess the author's intention"), word building or a small crossword (Arabic, with
language review), sequence memory (a different mechanic from the pair-recall game),
sliding-block escape (spatial planning with a solver), balancing equations
(arithmetic, verifiable).

That is 3 + 4 + 5 = 12 new mechanics against the existing 5, so 17, with room for
three more later. I would rather propose 17 honest ones than pad to 20.

### Explicitly out

Timers that pressure, streaks, lives, leaderboards, ads, sound, paid anything,
endless replay prompts, and any claim of IQ, memory treatment or medical benefit.
Also out: religious texts as game material, and trivia dressed as reasoning.

## 4. The puzzle catalog

Target 150 distinct verified puzzles over batches, mixed about 40% easy, 45%
medium, 15% challenging-but-solvable, revisited after real testing. The bank is at
20, so this is the larger half of the work and it should not be bulk-generated.

Every puzzle record keeps the shape the bank already uses, with two additions:
`category` widens beyond `logic` (spatial, arithmetic, ordering, pattern,
constraint, everyday), and `solutionPath` carries the walkthrough step by step
rather than one paragraph. Required per puzzle: complete premises, an unambiguous
goal, the accepted answer or an explicit multiple-solution rule, progressive hints,
a solution walkthrough, a difficulty rationale, and an estimated duration.

Verification, by category: nonogram, KenKen, sudoku, sliding tiles, mazes and
balancing are checked by a solver in `tools/games/verify.mjs`; river-crossing,
weighing and ordering puzzles are checked by enumerating the legal state space;
anything that cannot be checked by a program gets a written reasoning path in the
record and a named human reviewer, and does not ship on my say-so.

Provenance: original Hayati text or a permissively licensed source named in
`source` and `license`, as the 20 existing puzzles already do. Arabic language
review is a human step; `verificationStatus` stays `editorial-unreviewed` until
someone reads it. No religious texts.

Deduplication: a normalised title and a per-category solution-shape key, checked
in the verifier, so a reworded duplicate is rejected. Existing ids never change.

## 5. One catalog, two surfaces

Issue #37 asks for the same records in Games and in explicit Explore challenges
rather than duplicates. Proposal: the puzzle record stays in
`content/packages/<category>.json`; Games reads it through the round picker it
already uses for `logic`, and an Explore challenge references the same `id`. One
record, one `verificationStatus`, two ways in, no second copy to keep in sync.

## 6. State, migration, and not losing progress

`state.games[id]` grows one key per new mechanic, additively, with a `G_VALID`
shape check per id exactly as the five existing ones have. An imported backup with
an unknown or malformed game record is treated as absent today; that stays, and a
migration test proves an old backup still loads with all five games' progress
intact.

## 7. What a Batch 1 PR would contain

Per game: the rule module in the pure `HayatiGames` part, a view in the existing
pattern, a tutorial, a skill explanation, three to five finite rounds, explicit
next-game and exit, resume from `state.games`, undo and reset, keyboard input,
44px targets, 360px reflow, both themes, Arabic and English. In the verifier: the
solver and the uniqueness proof. In e2e: rules, hints, completion, persistence,
resume, undo, reset, accessible input, finite rounds, offline, and no progress
loss across a reload. Screenshots in both languages, both themes, 390 and 1280.
Then `npm run content:validate`, the games verifier, and the three exact-head CI
shards.

## 8. What needs the owner's approval

1. The three Batch 1 mechanics (nonogram, Tower of Hanoi, KenKen) and the batch
   order.
2. The catalog target and the per-puzzle fields, including `solutionPath`.
3. Whether Explore challenges may reference the same records (one catalog, two
   surfaces) or stay separate.
4. Sequencing against #36: Issue #37 says small PRs after the #36 sequencing is
   agreed and not in parallel. #36 Phase A is in review at PR #41; Batch 1 can
   start when he says the sequencing allows it.
5. Who reviews Arabic puzzle wording, since that is the gate that keeps the bank
   at `editorial-unreviewed` until someone reads it.
