# Phase 1 baseline — measured before any change

Date: 6 December 2026. Branch: `phase-1/interaction-fast-entry`. Baseline commit: `2d52e41` on `main`
(app version `2026-12-06.15`, cache `hayati-shell-v29`).

Method: the repository served locally over http, real Chrome through the repository's own Playwright
harness (`tests/e2e/lib.js`), 390x844 mobile viewport, a fresh profile for each flow. Taps are counted
inside the page with a capture-phase click listener, so they are the real number of taps from Today
until the record is saved.

## Interaction steps, before

| Flow | Taps | Text fields | Feedback today |
|---|---|---|---|
| Worship — prayer status | 2 (open tile, tap status) | 0 | none: no toast, no undo |
| Quran — one page | 1 (card `+` stepper) | 0 | toast + undo |
| Quran — through the record sheet | 4 | 0 | toast + undo |
| Task | 3 | 1 (title) | toast + undo |
| Expense | 3 | 2 (amount, category) | toast + undo |
| Workout | 4 | 2 (type, minutes) | toast + undo |
| Adhkar / top-3 priorities | 1 when the card is shown | 0 | none |

Default Today set is "focused" (discover, now, picks, priorities, roles, timeline, quran), so the
money, gym, adhkar and sunnah cards are not on Today for a new profile.

## Gaps measured

- **H-09 touch targets.** 35 of 55 visible controls on Today are under 44 px: adhkar and sunnah chips
  are 29 px tall, the day steppers 36x36, the language button 32 px, the setup button 38 px.
- **H-12 forms.** All six record forms already share one dialog shell (`role=dialog`,
  `aria-labelledby`, sticky header, 44x44 close, Escape, focus return). Missing: draft protection.
  Typed a task title, closed the sheet, reopened it: the text was gone. A backdrop tap also closes
  and discards silently.
- **H-08 Back.** No `popstate`/`pushState` anywhere in `js/`. With a sheet open, browser Back changed
  the route underneath (`#explore` to `#today`) and left the sheet open over the new page. No route
  keeps its own state, so returning to a page never restores what was open there.
- **H-13 undo and feedback.** Undo exists for record-sheet saves (7 s window, verified against the
  stored data) and for import. Prayer status, top-3, adhkar and sunnah toggles save with no
  confirmation and no undo. Deletions use a double-tap "arm" confirm (14 places) with no recovery.
- **H-14 / H-15 localization.** One number formatter, using `en-US`, so the Arabic interface shows
  Latin digits. Exactly one Arabic plural helper exists (Quran pages, H-26). No shared plural,
  numeral or date helper. English mode switches the whole interface correctly.
- **H-25.** The day-bar Record button is `display:none` under 760 px while the bottom bar also has
  "تسجيل"; two paths to the same sheet.

## What this phase will close

1. One shared interaction layer instead of per-module patterns: dialog controller with draft
   protection and Back integration, per-route state and scroll restore, one undo and confirm policy.
2. Save feedback and undo for the toggles that are silent today.
3. 44 px touch targets for the small controls above, without changing the visual language.
4. Fast entry for the five named flows, built from the person's own history, always editable and
   never auto-submitting.
5. One Arabic plural, numeral and date helper used across the app.
6. A regression test per item, plus the existing suites, before and after screenshots, version
   `2026-12-06.16`, cache `hayati-shell-v30`.
