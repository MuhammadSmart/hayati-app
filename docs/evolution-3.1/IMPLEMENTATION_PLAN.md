# Implementation plan (3.1) and what happened to each step

Order followed the brief's priorities: P0 integrity, then P0/P1 engine fixes, then the content system, then the P1
experience, then P2. Three self-contained pieces ran in parallel as separate agents, each with its own files and tests:
games, interactive widgets, and video research. They were integrated and re-tested here.

| # | Step | Status | Where |
|---|---|---|---|
| 1 | Baseline: revision, tests, screenshots, Lighthouse, confirmed defects | done | BASELINE_AUDIT.md |
| 2 | CLAUDE.md; skills for 3.1 (3 new, 4 extended) | done | CLAUDE.md, .agents/skills/ |
| 3 | One eligibility function on every path, with publication states | done | js/explore-engine.js `isContentPublishable`, js/explore.js `exOk/exAll/exGet` |
| 4 | Cumulative time budget (1/5/10/15/30/none) | done | js/explore-engine.js `collection`, BUDGET, SLACK 1.1 |
| 5 | Real video lengths, unknown stays unknown | done | videos package + verify-media.mjs; `exDur(null)` = "length unknown" |
| 6 | Honest history (recommended → rendered → seen → opened → started → progress → done; saved, revisited) | done | js/explore.js `AFTER_RENDER` observer, ST_RANK, `libTouch` |
| 7 | Load-failure recovery (retry, online event, last good copy, partial content) | done | js/content-store.js |
| 8 | Simpler card actions (Save + ⋯ menu with more, less, not interested, hide, why, link, report) | done | `exActs` |
| 9 | Content packages, schemas, lifecycle, build/report/publish/verify-media, CI workflow | done | content/, tools/content/, .github/workflows/ |
| 10 | Independent versions; content without a shell bump; hash check; last-known-good; own cache | done | js/content-store.js, sw.js |
| 11 | Content-first Explore: compact header, search, filter sheet, 8 tabs, pick of the day, varied layout | done | `viewExplore`, css/explore.css |
| 12 | Vertical video viewer (#watch) and source diversity | done | `viewWatch`, VIDEO_EXPERIENCE.md |
| 13 | Direct links `#item/<id>` | done | js/shell.js `route` |
| 14 | Today: featured index only, compact previews, game and video shortcuts | done | `needFeatured`, `picksCard`, `discoverCard`, Today card "play" |
| 15 | Games: chess, sudoku, Arabic words, memory, logic | done (agent) | js/games.js, GAME_EXPERIENCE.md |
| 16 | Interactive visuals: pointer, stack, sort, binary, i'rab, timeline | done (agent); 10 published, 5 in review | js/widgets.js |
| 17 | Learning: exposure / practice / understanding / completion | done | `learnLevels` in Learn |
| 18 | Content audit: execute code, duplicates, sample check | done | CONTENT_AUDIT.md |
| 19 | Regression tests for every engine and content fix | done | tests/e2e/content.js (15), explore.js updated |
| 20 | Screenshots after, Lighthouse after, five improvement passes, docs | done | screenshots/after, PERFORMANCE_REPORT.md, IMPROVEMENT_PASSES.md |
| 21 | Local commits; ask before pushing | commits local; push waits for the owner | |

## Deliberately not done
- Growing the library to 500–1,000 items. The brief allows it only if verifiable. 373 published items plus the pipeline was
  chosen instead of generating hundreds of unreviewed items (KNOWN_LIMITATIONS.md).
- A new colour palette. The brief's hex values (Paper #F6F1E8, Emerald #0B4437, Brass #B8873A, Ink #1B2822) are not the
  tokens the app uses (green #0E7563, gold #85570C, background #F2F4F0). Changing the identity without the owner was out
  of scope, so the existing tokens were kept.

> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.1/screenshots`.
