# Hayati 2.1 evaluation (2026-12-04)

Scored by the agent that built it, from tests, measurements and screenshots, not by an outside reviewer. Points are lost where work is not done or not verified. The 2.0 score is in the same table for comparison.

| Area | Max | 2.1 | 2.0 | Evidence | Gap |
|---|---|---|---|---|---|
| Data safety (backup, import, migration, corruption) | 20 | 18 | 18 | 12 e2e tests: legacy load, corrupt kept, newer schema untouched, photo round trip, hostile files, merge + undo, rollback. New record forms write through the same `saveDay`/`put` path; phase5 proves a past-day prayer lands on that day and a new task still lands on today | Not tested on a real device or with real data |
| Reliability and offline | 10 | 9 | 9 | 8 tests: SW install with a failing data file, offline reload, cache cleanup, prayer times vs Aladhan within 1 min. The shell list in sw.js names all six js files and css/today.css | Update from an installed 2.0 worker only simulated |
| Product and behavior (calm, no guilt) | 15 | 14 | 12 | Focused default Today; recording happens where you are, in one sheet, for the day you are looking at; a past day shows what was finished instead of what you missed; Pause counts turned-around times and never grades a day | Positive-only badges and the Pause streak remain; no reordering by time of day |
| Mobile and navigation | 10 | 9 | 9 | 10 routes at 320/390/820/1280 px with no overflow and no page errors; two balanced lanes from 900 px; tablet portrait held to a 720 px column | No real-device pass |
| Accessibility | 10 | 9 | 9 | axe 0 critical/serious on 10 routes, light and dark; focus survives a re-render (the moved card keeps focus); reorder announces its result in a live region; record sheet traps focus and restores it | No screen-reader pass; no 200% zoom pass beyond the 320 px sweep |
| Visual design | 15 | 13 | 10 | Identity layer (css/today.css): warm paper, deep emerald hero, brass accents; one strong object per screen; before/after screenshots for Today and Pause at 390/820/1280, Arabic and English, light and dark, populated and empty | Money, Work and Courses inner cards are still in the old component language; no automated visual regression |
| Performance | 10 | 7 | 9 | Lighthouse (gzip) 0.92 perf, LCP 2.21 s, TBT 255 ms, CLS 0.07 | Worse than 2.0 (0.95 / 2.1 s / 140 ms). Style & Layout is 1.26 s of the 2.8 s main-thread work under 4x throttling: the first screen now carries a hero, top three, a timeline and the record affordance. Two fixes applied (one paint at boot, lazy customization list, content-visibility); the rest is not done |
| Code structure and tests | 10 | 9 | 6 | app.js split into app, pause, shell, record, today, boot in one global scope with a fixed order; 49 e2e checks; visual harness with fixtures | app.js is still ~2,000 lines; no bundler or tree shaking |
| **Total** | 100 | **88** | **82** | | |

## Iterations (what each found and fixed)
1. Baseline review of the live 2.0 build at 390 px: Today ran about 6,600 px tall with every module on; the prayer card and the timeline printed the same times twice; task rows carried an always-visible delete; Quick Add navigated away from the page. Fixed by the focused default, the single timeline, and the record sheet.
2. Historical day: the priorities card answered "your priorities are done" for a day that had nothing to do, and listed tasks done that day only as a count. Fixed: a past day lists what was finished, has no add form, and shows no overdue chips.
3. Empty profile: the setup card sat above the prayer card and pushed the anchor of the page down; the screen-time card showed three empty metric boxes and an empty chart. Fixed: setup moved under the hero; screen time shows one honest line and its help folded away until there is a first number.
4. Tablet at 820 px: single column stretched edge to edge with long empty rows. Fixed: two lanes from 900 px, and a 720 px column between 700 and 899 px.
5. Keyboard: moving a card with Enter dropped focus to the body because the save path re-rendered a tick later. Fixed generically in `render()`: a control that acts on the view keeps focus after the re-render; the reorder message moved to a page-level live region so the announcement survives.
6. Pause: the old page was five cards in four visual languages, the breathing circle filled the first screen with pale emptiness, and the badges were a wall of chips. Rebuilt as one stage plus a quiet side column.
Not iterated: real device, screen reader, the inner cards of Money/Work/Courses, and the blocking-time regression above.

## Remaining limitations (honest list)
- Lighthouse performance is 0.92, below the 2.0 result of 0.95. The first screen renders more, and Style & Layout dominates. Not fixed in this pass.
- The fonts/ folder is still not on GitHub (binary files cannot go through the web editor), so the live site shows fallback fonts until it is uploaded by hand.
- Money, Work and Courses inner cards still use the older component language.
- Badges are positive-only but still a collection to complete; the Pause streak still counts consecutive days.
- No automated visual regression; screenshots are reviewed by eye.
