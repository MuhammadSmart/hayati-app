# Skills usage log
| Skill | Where it was applied | What it changed |
|---|---|---|
| hayati-data-reliability | Phase 1 | versioned backup with photos, validator, safe import, recovery, migration table, tests |
| hayati-frontend-engineering | Phase 2, 3b | SW critical/optional split, test harness, nav sheet focus handling, Lighthouse runs |
| hayati-islamic-content | Phase 2 | prayer method/city/Asr settings with transparent angles, validation against a reference (docs/PRAYER_VALIDATION.md); no Quran/hadith text touched |
| hayati-product-ux | Phase 3a, 3b | plan adherence replaces day score (no universal score, unrecorded is not missed), Today order by priority, bottom nav, Quick Add |
| hayati-mobile-accessibility | Phase 3b | 44px+ nav targets, safe area, focus trap and restore, axe fixes (contrast, focusable scroll region) |
| hayati-visual-design | Phase 3b (partial) | themed link buttons, gold token darkened for 4.5:1. The full visual pass (Phase 4) is NOT done |
| hayati-visual-design | Phase 4 (2.1) | Identity layer in css/today.css (warm paper, deep emerald hero, brass), one strong object per screen, before/after review at 3 widths x 2 languages x 2 schemes; skill updated with the new tokens |
| hayati-product-ux | Phase 4 (2.1) | Focused default Today, record-in-place forms, historical days show what was done, Pause as one decision; skill updated with the "record where you are" rule |
| hayati-frontend-engineering | Phase 4 (2.1) | Module split with a fixed load order mirrored in sw.js; single paint at boot in local mode; focus preservation in render(); page-level live region |
| hayati-mobile-accessibility | Phase 4 (2.1) | Focus kept across re-renders, reorder announcement in a live region, record sheet focus trap, axe 0 critical/serious |
| hayati-data-reliability | Phase 4 (2.1) | Record forms reuse saveDay/put; past-day write test added; no new storage path |
| hayati-data-reliability | 2.2 | persistChange lifecycle for all six record forms, failure and double-submit tests |
| hayati-context-engine (new) | 2.2 | Now rules, ranking, dismissals, 8 unit tests |
| hayati-frontend-engineering | 2.2 | measured layout (CSS columns) replaces HTML-length guess; Lighthouse medians recorded in docs/evolution-2.2/PERFORMANCE.md |
| hayati-product-ux, hayati-visual-design | 2.2 (partial) | Now card contrast and tap targets, timeline fold. Route-by-route redesign NOT done |
| hayati-meaningful-engagement (new) | 3.0 | finite sets with stopping card, feed cap/taper/guilt removed, optional night lock and reminder, calm evening, free-time Now below worship |
| hayati-content-experience (new) | 3.0 | Explore engine (scoring, variety, explain, feedback), card types, reader progress, Library, contained chip rows |
| hayati-learning-experience (new) | 3.0 | Learn: paths with checks, Leitner review with due dates, hifz revision, continue from Today |
| hayati-content-integrity (new) | 3.0 | content schema and validator, no religious text in packs, honest statuses, two second-read passes (12 corrections) |
| hayati-product-ux, hayati-context-engine, hayati-islamic-content, hayati-frontend-engineering, hayati-data-reliability, hayati-mobile-accessibility, hayati-visual-design | 3.0 | nav and Today order, discover rule, dataset Quran questions rebuilt from id, SW content caching, additive library, axe routes, card surfaces; each skill got a 3.0 section |
| hayati-content-engineering (new) | 3.1 | content packages and schemas, build/validate/report/publish/verify-media, manifest hashes, last-known-good, content cache, CI workflow |
| hayati-video-experience (new) | 3.1 | videos package with real lengths (verify-media), channel list, held clips, #watch viewer, channel diversity, compact posters |
| hayati-game-experience (new) | 3.1 | five games without timers, streaks or scores to chase; tools/games/verify.mjs proves puzzles; Today tile |
| hayati-content-integrity | 3.1 | `isContentPublishable` on every path, publication and verification states, tamper and schema fallback tests, review files for held items |
| hayati-meaningful-engagement | 3.1 | cumulative time budget, honest seen history, ⋯ action menu, report a problem, no autoplay in the viewer |
| hayati-learning-experience | 3.1 | four learning levels in Learn, flashcard flips counted as started, interactive explainers |
| hayati-content-experience, hayati-visual-design, hayati-mobile-accessibility, hayati-frontend-engineering | 3.1 | Explore tabs, filter sheet, pick of the day, 768 px header overflow fix, viewer heading for axe, deferred large data files on Explore and Learn |
| hayati-islamic-content, hayati-data-reliability, hayati-mobile-accessibility, hayati-visual-design, hayati-meaningful-engagement, hayati-frontend-engineering | Phase 3A | Reflection references come only from quran.json and hadith.json, shown with their source, and nothing is attributed in the reflection's own words (validated). Additive optional fields saved through persistChange, with a backup round-trip test. 44 px targets, focus, live region, reduced motion, and axe at 360 px in ar/en and light/dark. Tokens with dark values and three screenshot passes against the reference. No streaks, points or notifications; the pause is optional. New files load on demand and are in the shell cache |
