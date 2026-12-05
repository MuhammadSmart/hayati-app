---
name: hayati-frontend-engineering
description: Use for architecture refactors, performance work, PWA/service worker/offline changes, and writing or running automated and visual tests in Hayati.
---
# Hayati frontend engineering
**Constraints** vanilla JS, no framework, no build step, GitHub Pages relative paths, small incremental refactors only with regression tests in place.
## Workflow
1. Measure first (Lighthouse lab run, same device profile before/after; lab numbers are lab numbers, not field INP).
2. Refactor by extracting one cohesive piece at a time (storage, router, a feature view); keep global behavior; run tests after each step.
3. Service worker: CRITICAL shell small and must install; large data best-effort; never store user data in caches; only delete old `hayati-shell-*`; bump version with APP_VERSION; no reload loops.
4. Tests: `node tests/e2e/run.js`, `node tests/e2e/phase2.js`; use synthetic fixtures, fixed data, isolated browser contexts. For visual regression capture the same viewports before/after and inspect diffs by eye; never auto-approve baselines.
## Acceptance
All tests pass (skips are reported as skips); offline reload works after first online load; update path keeps user data; before/after perf numbers recorded in docs/TEST_REPORT.md.
## Common failures
`cache.addAll` over large optional files; hand-bumped versions drifting apart; full re-render on every keystroke.

## 2.1 module layout
js/app.js (data, storage, domain helpers), js/pause.js (pause, feed, quick), js/shell.js (render, router, nav, sheets, ACT, FORMS, listeners), js/record.js (record sheet and its forms), js/today.js (Today cards, timeline, customization), js/boot.js (start-up, must be last). One global scope: no import/export, so load order is the contract. The same order is listed in sw.js CRITICAL and in index.html; change all three together.
Anything a module registers late (VIEWS entries that point at a later module) must stay a lazy arrow, or it is undefined at parse time.
Paint once: in local mode `boot()` loads localStorage before the first render. Do not add an empty-state render before the data is in.
Keyboard focus must survive a re-render: `render()` records the focused control's `data-act`/`data-id`/`data-d` and restores it after `innerHTML`. Announcements go to the page-level `#live` region, not into re-rendered markup.

## 3.0 additions
Load order: context-engine.js, explore-engine.js, app.js, pause.js, shell.js, record.js, today.js, content-store.js, explore.js, games.js, boot.js (mirrored in sw.js CRITICAL). Since 3.2, js/roles.js and js/widgets.js load on demand through `needScript()` in js/app.js: roles only with roles stored or on `#roles` (render waits for it then), widgets only when an interactive item is drawn. A feature that most screens don't need should load the same way, so it adds nothing to startup. Tests: "startup: js/roles.js is not loaded without roles" (tests/e2e/roles.js) and "on demand (3.2)" (tests/e2e/widgets.js). css/explore.css is critical too. The service worker caches content/manifest.json and every file it lists at install (failures are reported, not fatal); the app skips any pack that fails to load, and Explore still works on dataset items alone (test "content that fails to load").
`library` is an additive collection in COLS (no SCHEMA_VERSION bump): a 2.2 build reading 3.0 data ignores it.
Tests: tests/e2e/explore.js (16 tests) covers the engine, journeys, reader, learn, Now, calm round, videos, offline and backups.
