---
name: hayati-game-experience
description: Use when adding or changing Play & Discover (تسلية مفيدة): js/games.js, css/games.css, content/games/*.json, tools/games/verify.mjs, the #games route, game tiles on Today or Explore, saved game progress (state.games) and its backup. Covers chess puzzles, Sudoku, Arabic word games, memory and logic games, fairness and calm game design.
---
# Hayati game experience
**Activate when** a game, a puzzle set, game progress storage or a game entry point changes.

**Inputs** docs/evolution-3.1/GAME_EXPERIENCE.md, `node tools/games/verify.mjs`, tests/e2e/games.js.

## Rules
1. Calm by design: no timers by default, no streaks, no daily-loss, no leaderboards, no lives, no "one more" prompts, no sound by default. A game can be left at any moment and resumed later.
2. Correctness first: chess puzzles use real chess rules (legal moves only, the solution verified by the tool); every Sudoku has exactly one solution (checked by a solver); word lists are reviewed Arabic, no religious text in word puzzles.
3. Every game has notes or hints where the genre expects them, undo, a reset, and a way out to Today.
4. Progress lives in `state.games` (`put("games/<id>", ...)`), is in backups, and is migrated additively. Never wipe progress on a content update.
5. Touch targets at least 44 px, works at 360 px wide, keyboard playable, screen-reader labels on cells and pieces, RTL-aware layout.

## Verification
`node tools/games/verify.mjs`, tests/e2e/games.js (rules, persistence, backup, resume), axe on #games, screenshots at 360, 390, 768 and 1280.

## Common failures
Puzzles with two solutions; illegal chess positions; a timer sneaking in as "best time"; progress keyed by index instead of a stable puzzle id; games that trap focus.
