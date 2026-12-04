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
