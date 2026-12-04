# Changelog

## 2026-12-04.6 (unreleased)
Performance: cards below the first screen skip rendering until near view (Lighthouse 0.96, TBT 140 ms). Accessibility: visible focus ring on form fields. Product: Deen page shows counts instead of streaks; manual prayer-minute adjustments (-30 to +30). Cache v12.

## 2026-12-04.5
Performance: web fonts load after the first screen (css/fonts.css); Lighthouse performance 0.76 to 0.90, LCP 4.9 s to 2.3 s. Cache v11.

## 2026-12-04.4
Structure: index.html is markup only; styles in css/app.css, code in js/app.js (deferred), fonts inlined into the CSS. Cache v10.
Navigation: desktop side navigation at 1100 px and up.
Product: Timeline card; Today customization (Focused, Balanced, Everything, per-card switches, saved in settings and backups); optional first-run setup (city, Quran goal) shown once on an empty profile; garden, heat map and "fullest day" count what was recorded instead of the 100-point score.
Design: tokens for spacing, radius, elevation and type; card hierarchy; docs/DESIGN_SYSTEM.md.
Tests: tests/e2e/phase4.js (customization, first run, timeline).
Known: load-time TBT is higher than the old version (see docs/TEST_REPORT.md); Pause revisions, manual prayer-minute adjustments, lazy-loading of view code not done.

## 2026-12-04.2
Data protection: backup includes photos, dhikr counters and prefs; versioned (schemaVersion 2); safe import (validate, preview, merge or replace, automatic safety copy, rollback, undo); corrupt data is kept and offered for download; newer-schema data is never overwritten.
Reliability: service worker installs with a small shell, big data files cached best-effort; shell cache v8; prayer city, method and Asr settings; Quran goal changes no longer rewrite past days.
Product: "Daily plan" card replaces the 100-point day score (unrecorded is not missed, rest days not counted against); Today ordered by priority; bottom navigation and Quick Add / More sheets on phones.
Privacy/performance: fonts (IBM Plex Sans Arabic, Amiri, Amiri Quran) are bundled in fonts/ (OFL), so no request goes to Google; LCP 6.3 s to 3.5 s in lab.
Accessibility: gold token darkened for contrast, focusable scrollable heat map, themed link buttons.
Tests: tests/e2e (32 checks) and axe run.
Known: heat map, best-day and streak still use the legacy dayScore total; LCP about 6 s lab; desktop sidebar, timeline, personalization, Pause revisions, design system doc, module split not done yet.
