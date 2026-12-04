# Test report (interim, after Phases 1 to 3b)

Environment: headless Google Chrome (system), playwright-core, axe-core, Lighthouse (npm), Linux sandbox, local static server, synthetic data only. Date 2026-12-04.

## Automated e2e (node tests/e2e/<file>.js)
| File | Result | Covers |
|---|---|---|
| run.js | 12 pass, 0 fail, 0 skip | legacy v1 load, v2 save, corrupt data kept, newer schema not overwritten, photo + dhikr + prefs backup round trip into a clean profile, old backup import, hostile/malformed import, merge + undo, save-failure rollback, safety-copy failure cancels import, import UI flow, bad file UI |
| phase2.js | 8 pass, 0 fail, 0 skip | prayer times identical to old version for 60 days, city/method/Asr settings, settings UI, Quran goal history, SW install + offline reload, SW install with one data file failing, old cache cleanup keeps user data, hostile text in every stored field on all 16 routes |
| phase3.js | 6 pass, 0 fail, 0 skip | plan adherence: unrecorded vs missed, pending vs not recorded, future days, rest day, Quran goal per day, card renders in Arabic and English |
| phase3b.js | 6 pass, 0 fail, 0 skip | bottom nav (5 items, 44px+ targets, hidden on desktop), routing and active state, Back/Forward, deep link, Quick Add focus trap/Esc/focus restore, More sheet reaches all routes, all 16 routes no overflow or page errors at 390 px |
| fonts.js | 1 pass, 0 fail | fonts load from own origin, no third-party host contacted on Today and Prayers |
| axe.js | 0 critical/serious, 1 minor (empty table header, 50 nodes) | axe-core wcag2a/aa/21aa/22aa + best-practice on 10 routes, 390 px, light and dark, empty profile |

## Lighthouse (lab, mobile emulation, simulated throttling, local server, 3 runs each, noisy)
| | Performance | LCP | TBT | CLS | Accessibility |
|---|---|---|---|---|---|
| Baseline e661327 | 0.64 to 0.66 | 6.2 to 6.3 s | 260 to 310 ms | 0 | 0.96 |
| Current | 0.51 to 0.64 | 6.4 s | 280 to 780 ms | 0 to 0.025 | 1.00 |
These are lab values, not field INP. LCP is far above the 2.5 s target in both: this is a confirmed performance problem (large inline script, font requests) that is NOT fixed yet. TBT varies a lot between runs, so no regression or improvement is claimed.

## Update after self-hosting fonts (commit 6d3083f)
Lighthouse lab, 2 runs: performance 0.64 to 0.65, LCP 3.5 to 3.6 s (was 6.2 to 6.4 s), FCP 2.9 s (was 3.3 to 3.5 s), TBT 930 to 970 ms (was 260 to 780 ms, noisy, may be worse), CLS 0 to 0.025. LCP is better but still above the 2.5 s target. TBT is high: the 360 KB inline script is parsed and run at start. Not fixed yet.

## Not run / not verified
- Screen reader, manual keyboard pass of every screen, 200% zoom.
- Populated-state screenshots, English screenshots, tablet and desktop navigation review, visual regression diff baselines.
- Real device (Android Chrome, install prompt, real Arabic-locale date inputs).
- Update from an installed old service worker on a real device (simulated only: old cache name removed, user data kept).
- Static review of every innerHTML template (only the hostile-string render test).


## Final run (after the split, sidebar, customization, first run, timeline)
| File | Result |
|---|---|
| run.js | 12 pass |
| phase2.js | 8 pass |
| phase3.js | 6 pass |
| phase3b.js | 6 pass |
| phase4.js | 4 pass (customization x2, first-run setup, timeline) |
| fonts.js | 1 pass |
| axe.js | 0 critical/serious, 1 minor (empty table header) |
Total 37 e2e checks, 0 failed, 0 skipped.

## Lighthouse with gzip (like GitHub Pages), mobile emulation, 2 runs each
| | Performance | LCP | FCP | TBT |
|---|---|---|---|---|
| Baseline e661327 | 0.76 to 0.77 | 4.9 s | 2.0 s | 180 to 210 ms |
| Current | 0.68 | 4.5 to 4.6 s | 2.1 s | 530 to 580 ms |
Earlier numbers in this file (LCP 3.5 s) were taken without gzip on a plain Python server and are not comparable to this table. With gzip, LCP is slightly better than baseline, but total blocking time is about three times higher. A CPU profile shows the time is rendering and layout of the first screen after the script runs (forced layout in `setHeaderVar`, style and layout), not a single slow function. Moving the header measurement to requestAnimationFrame made it worse and was reverted. NOT fixed: needs lazy loading of rarely used views and a lighter first render.

## Visual review (screenshots)
Populated and empty profiles at 390 px (Arabic, light) and 1366 px (English, dark). Found and fixed: prayer tile time wrapped at 390 px; timeline looked cramped as a full-width row and left an empty column next to the prayer card, so it is now a third-width card beside it. Open: Daily plan and Quran leave an empty third in one row on desktop.
Not reviewed: every secondary page in populated state, tablet width, real device.


## Performance fix: fonts loaded after first screen (commit "Load web fonts after first screen")
Profiling showed the self-hosted web fonts (UI and headings) made the first render slow: a build with no web fonts scored 0.89 to 0.93 (LCP 2.3 s, TBT 220 to 320 ms) against 0.67 to 0.74 with them. Fix: the @font-face rules moved to css/fonts.css, which is added 1.5 s after the page loads; the system font shows until then, then the bundled fonts swap in. No third-party request. Quran text faces load only when the Quran view is used.
Lighthouse with gzip, 2 runs: performance 0.89 to 0.90, LCP 2.3 s (target 2.5 s met; baseline 4.9 s), FCP 2.0 s, TBT 300 to 320 ms (baseline 180 to 210 ms, slightly higher), CLS 0.06 (baseline 0 to 0.08, from the font swap). Performance score 0.90 vs baseline 0.76. Cache v11.
Trade-off the owner may want to know: on the very first visit, text shows in the device font for about 1.5 s before the bundled fonts swap in.


## Final results (cache v12, APP_VERSION 2026-12-04.6)
e2e: run 12, phase2 8, phase3 6, phase3b 6, phase4 5, fonts 1, keyboard 2, total 40 pass, 0 fail. axe: 0 critical/serious on 10 routes, light and dark, 390 px.
Lighthouse (gzip, 3 runs) after content-visibility on cards below the first screen: performance 0.95 to 0.96, LCP 2.1 to 2.2 s, FCP about 2.0 s, TBT 140 to 150 ms, CLS 0.06. Baseline e661327: 0.76, 4.9 s, 190 ms. Lab numbers only.
320 px sweep of 10 routes: no horizontal overflow, no page errors.
Keyboard: Tab through the first 70 stops on Today (phone and desktop): every focused control shows an indicator, no errors.

## Hayati 2.1 (cache v13, APP_VERSION 2026-12-04.7)
Run after the Today rebuild, the record forms and the Pause redesign. Every suite is run on its own against a static server started by the test itself.

| Suite | Checks | Result |
|---|---|---|
| tests/e2e/run.js | 12 | pass |
| tests/e2e/phase2.js | 8 | pass |
| tests/e2e/phase3.js | 6 | pass |
| tests/e2e/phase3b.js | 6 | pass (Quick Add assertion rewritten for the record sheet) |
| tests/e2e/phase4.js | 5 | pass (customization tests rewritten for the focused default) |
| tests/e2e/phase5.js | 9 | pass (new) |
| tests/e2e/fonts.js | 1 | pass |
| tests/e2e/keyboard.js | 2 | pass |
| **Total** | **49** | **0 failed** |
| tests/e2e/axe.js | 10 routes x 2 schemes | 0 critical/serious; 50 minor empty-table-header nodes on 2 screens (pre-existing) |

New in phase5: six record types save in place (hash unchanged, sheet closes, data stored for the viewed day); validation keeps the sheet open; recording works with gym/money/reflect/quran hidden; a past-day record lands on that day while a new task still lands on today; a historical day shows what was done with no add form and no overdue chips; the prayer method label follows the chosen method; the timeline combines tasks, due items, workout and prayers without repeating priorities; reorder moves a card, keeps focus on the control, saves the order and survives a reload; two lanes at 1280 px with balanced heights and one column at 390 px; English and Arabic both render the new Today.

Lighthouse with gzip (like GitHub Pages), mobile emulation, 1 run each:
| Build | Performance | LCP | FCP | TBT | CLS |
|---|---|---|---|---|---|
| 2.0 (cache v12) | 0.95 to 0.96 | 2.1 to 2.2 s | ~2.0 s | 140 to 150 ms | 0.06 |
| 2.1 first measurement | 0.88 | 2.35 s | 1.48 s | 360 ms | 0.07 |
| 2.1 after the fixes below | 0.92 | 2.21 s | 1.47 s | 255 ms | 0.07 |

Fixes between the two 2.1 measurements: local mode paints once at boot instead of painting empty and then painting again with data (startLocal now runs before the first render); the customization list is built only when it is opened; cards from the third one on in a column use content-visibility with a remembered intrinsic size.
Remaining regression: TBT is 255 ms against 140 ms in 2.0 and performance is 0.92 against 0.95. `mainthread-work-breakdown` puts 1.26 s of 2.8 s in Style & Layout (4x CPU throttling): the first screen now carries a hero with five tiles, the top three, a timeline and the record affordance. NOT fixed; the next step would be to paint the fold first and fill the rest after input, which changes the first-paint order and needs its own review.

Visual review: before/after screenshots of Today and Pause at 390, 820 and 1280 px, Arabic and English, light and dark, populated and empty profiles, plus the Pause breathe/tasbih/choose/done steps. Baseline shots were rendered from live main c7a7e65 with the same harness. Found and fixed across five passes: setup card above the hero, tablet column stretched edge to edge, focus lost after a keyboard reorder, announcement wiped by the follow-up render, empty screen-time card showing three dash boxes, badges wall, "where do I find the number" help spanning the card, a `.hint` class collision with the old gold banner, English labels wrapping in the progress row.
Not reviewed: real device, screen reader, Money/Work/Courses inner cards.
