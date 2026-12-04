# Hayati 2.0 evaluation (2026-12-04)

Scored by the agent that built it, from tests, measurements and screenshots, not by an outside reviewer. Points are lost where work is not done or not verified.

| Area | Max | Score | Evidence | Gap |
|---|---|---|---|---|
| Data safety (backup, import, migration, corruption) | 20 | 18 | 12 e2e tests: legacy load, corrupt kept, newer schema untouched, photo round trip, hostile files, merge + undo, rollback | Not tested on a real device or with real data |
| Reliability and offline | 10 | 9 | 8 tests: SW install with a failing data file, offline reload, cache cleanup, prayer times vs Aladhan within 1 min, per-prayer minute adjustment | Update from an old installed SW only simulated |
| Product and behavior (calm, no guilt) | 15 | 12 | Daily plan tally; garden, heat map, fullest day, Deen page use counts not scores or streaks; customization, first-run, timeline | Positive-only badges and the Pause streak remain; no smart reordering by time of day |
| Mobile and navigation | 10 | 9 | bottom nav, Quick Add, More sheet, 10 routes no overflow at 320 and 390 px, desktop sidebar | Tablet width and real-device checks not done |
| Accessibility | 10 | 9 | axe 0 critical/serious, Lighthouse a11y 1.00, keyboard test (every focused control on Today shows a focus ring), focus trap and Esc on sheets | No screen reader pass, no 200% zoom pass beyond the 320 px check |
| Visual design | 15 | 10 | tokens, card hierarchy, timeline, sidebar, populated screenshots at 390 and 1366, Arabic and English, light and dark | Several secondary pages only lightly restyled; no visual regression baseline |
| Performance | 10 | 9 | Lighthouse (gzip), 3 runs: perf 0.95 to 0.96 (baseline 0.76), LCP 2.1 to 2.2 s (baseline 4.9 s), TBT 140 to 150 ms (baseline 190 ms), CLS 0.06 | Lab only, no field data; first visit shows system font for about 1.5 s |
| Code structure and tests | 10 | 6 | index.html split into css and js, 43 e2e checks, docs, AGENTS.md | js/app.js is still one 390 KB file, no module split |
| **Total** | 100 | **82** | | |

## Iterations (what each found and fixed)
1. Populated screenshots (390 and 1366): prayer time wrapped; timeline cramped. Fixed.
2. Today layout: empty grid columns beside the prayer card and between plan and Quran. Fixed.
3. Secondary pages (Deen, Gym, Work, Reflect, Money): "five prayers in a row: 0" and witr streak were discouraging streak numbers; replaced with counts over the last 30 days. Orphan tile in metric grids spans full width on phones.
4. 320 px sweep and keyboard test: all routes no overflow. Keyboard test found that text fields, selects and text areas had no focus ring (only a border colour change). Fixed with a visible outline.
5. Performance: web fonts load after the first screen; cards far below the first screen use content-visibility. Perf 0.76 to 0.95, TBT below baseline.
Not iterated: tablet widths, screen reader, real device.
