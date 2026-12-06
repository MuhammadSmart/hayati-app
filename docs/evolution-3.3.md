# 3.3 — Reels, and the end of Phase 0

The owner's 3.3 brief (2026-12-05) on branch `claude/ux-consolidation`, PR #1. No merge, no deploy.

## Phase 0 matrix

| Issue | State | Where |
| --- | --- | --- |
| H-29 data lost when the tab closes | fixed in .13, extended in .14: queued IndexedDB writes drain, photo writes wait for the transaction and report failure | `js/app.js` |
| Qada confirmation | fixed in .14: a missed prayer asks before it becomes qada | `js/record.js`, `js/shell.js` |
| Nighttime restrictions | already correct in .13; the copy follows the setting | `js/shell.js` |
| Specialist content eligibility | guidance-only gate in .14: health, finance and family items need their specialist guidance on screen in discovery; direct links still open | `js/explore-engine.js` |
| H-01 prayer option contrast | fixed in .13 | `css/today.css` |
| H-02 calm-round end card in dark | fixed in .13 | `css/explore.css` |
| H-24 accessible names, axe | fixed in .13 | `js/app.js`, `js/shell.js` |
| H-10 30-day grid | fixed in .13 | `css/today.css` |
| H-11 one name for Worship | fixed in .13 | `js/app.js`, `js/shell.js` |
| H-27 sheets | fixed in .13 | `css/app.css`, `js/shell.js` |
| D-1 clip review labels | removed from the interface in .14 (brief, section 7); the record stays in the content | `js/explore.js`, `js/pause.js` |
| H-18 clip count | fixed in .13, reworded in .14 to the count only | `js/pause.js` |
| H-03 bedtime copy | fixed in .13 | `js/explore.js` |
| H-04 More tile | fixed in .13 | `js/shell.js` |
| H-16 workout keys in Arabic | fixed in .13 | `js/app.js` |
| H-26 Quran count | fixed in .13 | `js/app.js` |

## Specialist gate

17 of 557 items are gated: family 9, finance 6, health 2. The gate is guidance-only: an item is shown in discovery only when its specialist guidance category is on screen, so the person always sees the caveat with the content. Opening an item directly still works. Open question for the owner: whether the gate should cover the whole health, finance and family domain instead, which would remove about half of "الأسرة" and most of "الفلوس" from Explore.

## Reels viewer

One clip fills the frame; scroll-snap, wheel, arrow keys and the up/down buttons move between clips; the clip in view owns the only iframe and every other slide falls back to its poster. Position is kept per clip in the session and restored on return, never through a start/end parameter in the embed (the policy keeps whole videos). The queue is the same eligible, varied, unseen list as 3.2; it is rebuilt when interests change and ends on an end card that says nothing is recycled. Autoplay is the brief's exception to rule 9 and is documented in `AGENTS.md`.

## Limits

- The end of the queue is a real end, so a person who has watched everything sees the end card until new clips are reviewed; there is no filler.
- Autoplay with sound can be refused by the browser; the slide then shows tap-to-play.
- Clips need internet: the viewer says so and starts no player.
