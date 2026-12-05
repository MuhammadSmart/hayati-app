# Hayati 2.2 implementation (baseline revision 2026-12-04.8, main at 428201b)

Status: **not yet release-ready**. A first slice is built and tested; several phases are not done (see KNOWN_LIMITATIONS.md). Nothing is pushed or deployed.

## Verified findings from the prompt
| Finding | Verified? | Result |
|---|---|---|
| Quick Add: only expense confirmed persistence | Yes (js/record.js: expense used saveNow with rollback, the other five closed and toasted before the write) | Fixed: one lifecycle `persistChange` for all six forms |
| Today components use current Quran goal instead of `quranGoalOn(date)` | Yes (js/today.js timeline row and Quran card, js/record.js form hint) | Fixed in those three places. The 30-day chart in the Quran tab still draws today's goal as its reference line (documented) |
| Desktop layout balances cards by HTML string length | Yes (`lanes` weighted by `html.length`) | Replaced by one CSS column flow; the browser balances from real heights and DOM order is reading and Tab order |
| Timeline repeats prayer times | Partly | Past prayers now fold under "Earlier today"; tasks are labelled "No set time"; no times invented |

## Changes
- `js/record.js`: `persistChange(paths, mutate)` snapshots, mutates, calls `saveNow()` (which reads localStorage back), rolls memory back on failure, keeps the sheet open with typed input, shows success only after a confirmed write. Submit is locked while saving (double submit records once).
- `js/context-engine.js` (new, pure): deterministic rules, injectable clock via `ctx.now`, explicit tie-break on id, dismissal and snooze with expiry, disable switch.
- `js/now.js` (new): builds context from stored data, draws the Now card (action, another, not now, dismiss, why this, turn off). Actions open the normal form or screen and never mark anything done. Not shown on past days.
- Today: "Now" card first in the focused and balanced presets; on/off in Customize Today. Settings keys: `nowDismissed`, `nowEnabled` (travel with backup, no schema change).
- `APP_VERSION` 2026-12-05.1, `SHELL_CACHE` hayati-shell-v15, two new files in the precache list.

## Rules (js/context-engine.js)
prayer-soon (<=30 min) 100, prayer-log (unlogged prayer within 3 h, neutral wording) 80, adhkar-morning (Fajr to Dhuhr) 70, adhkar-evening (Asr to Isha) 65, quran-left (number from real read vs goal) 60, focus-task (09-17, open priority, not a rest day) 55, wind-down (an hour before the set bedtime, no reflection yet) 50, otherwise "room to rest". Working hours 09-17 are a fixed default, not yet a setting.
