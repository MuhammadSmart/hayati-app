# Phase 2 baseline — Adaptive experience & information architecture

Measured on main at `6227742` (APP_VERSION 2026-12-06.19, cache hayati-shell-v33), before any Phase 2 change.
Fresh browser context, populated fixture, 390x844, Arabic UI. Script: `/downloads/audit/phase2-baseline.txt`.

## What the app looks like now

| Thing | Today (measured) |
| --- | --- |
| Bottom navigation | 5 items: اليوم، استكشف، تسجيل، العبادات، المزيد (`more`) |
| What "المزيد" is | a **sheet**, not a page: one flat list of **19** links (`#roles`, `#learn`, `#library`, `#games`, `#watch`, `#reflect`, `#quran`, `#mushaf`, `#adhkar`, `#gym`, `#work`, `#people`, `#money`, `#pause`, `#album`, `#deen-courses`, `#work-courses`, `#quick`, `#feed`) |
| Settings | **no settings screen at all**. Language is a header toggle, backup/import sit in the page footer, interests and the night lock live inside Explore, install appears only when the browser offers it |
| Today's sections | 8 in this order: `hero`, `discover`, `now`, `picks`, `priorities`, `timeline`, `quran-card`, `customize` |
| Free-time duplication | `discover` (اكتشافات النهارده), `now` (معاك وقت؟ خلّيه مفيد) and `picks` all offer content, three blocks for one job |
| First run | the interest picker is shown inside Explore, not as an introduction; there is no onboarding and no help page |
| Taps from Today to Settings | not possible: no such screen |
| Taps from Today to backup | 1 (footer button, only visible at the bottom of the page) |
| Taps from Today to interests | 2 (`#explore`, then the interests picker) |

## What Phase 2A changes first (H-04, H-05, H-17, H-21)

1. **حياتي (My Life) replaces المزيد** as the fifth bottom tab, as a real page with four groups:
   Plan (خطط): roles, work and tasks, people and goals, courses in my field.
   Track (تابع): gym and health, money, album, clips, free minutes, library.
   Reflect (راجع): review and progress, the calm round.
   App (التطبيق): settings, backup, import, help.
   The old `#more` link keeps working and lands on My Life.
2. **One Settings destination** (`#settings`): language, content and interests, your data (backup, import, install), about (help, version). Every control keeps working where it was; Settings is the one place that names them together.
3. **A short Help page** (`#help`): where the data lives, backups, Today vs Explore, and how to find a page.

Everything is a row that opens a screen or runs an action that already existed. No new records, no stored data shape changed, no route removed.

## Not in this step (still to come in Phase 2)

- Consolidating `discover` + `now` + `picks` into one contextual area on Today, with old card ids migrated and existing visibility and order preferences preserved (H-05, H-17).
- The skippable first-run introduction and the personalization centre (H-06, H-19, H-20, H-23).
- Empty states that separate "no data" from "zero", and replayable first-use tips.

## Measurements to repeat after the change

- Bottom navigation: ids and labels, and that no `more` tab remains.
- My Life: four groups, row count, and that every row opens a real view.
- Every `VIEWS` route is still reachable from some screen (checked by collecting the links each screen renders).
- Taps from Today to Settings: 2 (My Life, then Settings), where it was impossible before.
- Taps from Today to backup: 1 in the footer, and now also 2 through My Life → Settings.
- No page errors, no horizontal overflow, and the record sheet's 44 px close button still in view at 360x800.
