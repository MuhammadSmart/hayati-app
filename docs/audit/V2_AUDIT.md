# Second independent audit: Hayati 2.1 (2026-12-04)

A fresh pass over the live 2.0 build (commit c61bd70) before any change, at 390, 820 and 1280 px, Arabic and English, light and dark, with an empty profile and a populated synthetic profile. Each finding below is what the rendered screens and the code showed, what changed, and how the change is checked. The baseline screenshots are the "before" set in the bundle; the 2.0 audit files next to this one cover the earlier round.

| # | Finding in 2.0 | Change in 2.1 | Checked by |
|---|---|---|---|
| 1 | Today opened with every module on: 17 cards, about 6,600 px tall at 390 px. | Focused default (priorities, timeline, Quran, pause). Balanced and Everything one tap away; a saved per-card choice still wins. | phase4, phase5 layout tests; screenshots |
| 2 | The page led with the prayer card, then a plan card, then a timeline that printed the same prayer times again. | One strong object (next prayer), then top three, then one timeline for the day that skips tasks already shown as priorities. | phase5 timeline test |
| 3 | Quick Add was a list of links to other pages; recording a prayer or a task meant leaving Today. | Real recording forms in a sheet: prayer, Quran, task, expense, workout, reflection. They save for the viewed day and close in place. | phase5: six types save in place, hash stays #today, validation stays in the sheet, works with the related cards hidden |
| 4 | Nothing tied worship, work, workouts and commitments into one readable sequence. | "Your day in order": prayer times plus tasks, things due, workout or rest and Quran, in time order. | phase5 timeline test |
| 5 | Card order was fixed; the customization list only switched cards on and off. | Reorder with up/down buttons, focus kept on the control, a spoken announcement, order saved in settings and carried in backups. | phase5 reorder test (keyboard, saved order, survives reload) |
| 6 | Desktop left empty columns beside short cards; tablet stretched single cards edge to edge. | Two lanes balanced by content from 900 px; a 720 px column between 700 and 899 px. | phase5 lane test; screenshots at 820/1280 |
| 7 | Cards repeated the same layout: heading, four metric boxes, list. Empty states showed dashes in boxes. | Different shapes for different jobs: hero, priority rows, timeline with dots, a single number with a bar, folded detail behind a summary. Empty states say one honest sentence. | screenshots (before/after) |
| 8 | The look was a generic dashboard: flat white cards, accent-bordered first card, no identity beyond the green. | Identity layer: warm paper ground, deep emerald hero with a faint geometric pattern, brass accents, Arabic-first type scale, one dark object per screen. | screenshots at three widths, two languages, two schemes |
| 9 | Pause was five cards in four visual languages; badges were a wall of chips. | One calm room: a dial with a progress ring and a breathe/tasbih switch, one primary action, one decision step, badges folded away, honest empty states. | screenshots before/after; axe; keyboard |
| 10 | The prayer card printed "الهيئة المصرية العامة للمساحة" whatever method was chosen. | The label follows the chosen method (`PRAYER_METHODS[cfg.mk]`). | phase5 prayer-method test |
| 11 | Today's task list ignored the day being viewed: it showed today's open tasks on any day. | A past day shows the tasks finished that day, no add form, no overdue chips; a new task from a past day still goes to today. | phase5 historical-day test |
| 12 | The record path assumed the related dashboard cards were visible. | Recording works from the day bar and from the sheet whatever is hidden; a hidden-card hint appears when it matters. | phase5: record with gym/money/reflect/quran hidden |
| 13 | js/app.js was one file of about 390 KB. | Split into app, pause, shell, record, today, boot in one global scope with a fixed load order, mirrored in the service-worker shell list. | all suites; fonts test (no third-party request) |
| 14 | Nothing verified that the new work kept the old behaviour. | Functionality, data shape and offline behaviour unchanged; 49 e2e checks (9 new) and the axe run pass. | test report |

## What the audit did not find
No data-loss risk in the new forms: they use the same `saveDay`/`put` path as the rest of the app, and the past-day test covers the case where a task is added while viewing another day.
No new third-party request: fonts, Quran text, adhkar and tafsir stay local.

## Open
- Lighthouse performance is 0.92 against 0.95 in 2.0 (LCP 2.21 s, TBT 255 ms). Style & Layout dominates the main thread; the richer first screen is the cause. Not fixed in this pass; see docs/EVALUATION.md.
- Money, Work and Courses inner cards still use the older component language.
