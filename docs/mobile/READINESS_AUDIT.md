# Readiness audit

Twenty areas, the same list the owner's brief §4 names. Each row answers three questions: what the
code does today (with evidence), whether it is ready for a native shell, and what mobile work it
needs. Verdicts:

- **READY**: the web app can carry it into a native shell with no change.
- **READY WITH WORK**: it works, but a specific piece has to be built or measured first.
- **BLOCKER**: it cannot be done as it stands, or it must not be shipped without a decision.

Audited at `main` = `21224ac`, `APP_VERSION` `2026-12-09.10`, `SHELL_CACHE` `hayati-shell-v98`,
`SCHEMA_VERSION` 4.

## 1. Application startup and initialization

**Today.** `js/boot.js` is the last of 19 scripts in `index.html`; it calls `applyLang()`, `route()` and
`boot()`. `boot()` (`js/app.js:443`) opens IndexedDB, then either `startLocal()` (localStorage, the only
path in a packaged app) or, if `window.claude` exists, a Firestore-shaped subscription (`startDb()`
`js/app.js:426`). `render()` (`js/shell.js:7`) draws the whole page from `state`. Web fonts are added
1.5 s after `load` (`js/boot.js`).

**Verdict: READY WITH WORK.** Startup has no network dependency in local mode, which is exactly what a
packaged app needs. Two things to measure: the cost of parsing 912,369 bytes of shell script on a
phone, and whether the 1.5 s font delay is still wanted when the fonts are local.

## 2. Global JavaScript dependencies

**Today.** No modules. 27 files, 19 of them in the shell, sharing one global scope. Named namespaces:
`HayatiQuran`, `HayatiPlan`, `HayatiExplore`, `HayatiData`, `HayatiInsights`, `HayatiCharts`, `HUI`,
plus module-level state objects `DATA` (`js/app.js:1590`), `QR` (`js/app.js:1619`), `MUSHAF`
(`js/app.js:1934`). Load order is enforced by hand in `index.html` and mirrored in `sw.js` `CRITICAL`.

**Verdict: READY WITH WORK.** The risk is a second definition of a symbol, which is how this
architecture fails. The mitigation is one new namespace (`HayatiPlatform`) and a load-order test:
`tests/e2e/run.js` already fails on any page error, which catches most collisions.

## 3. Routing and navigation

**Today.** Hash only (`route()` `js/shell.js:54`, `hashchange` `js/shell.js:693`), routes resolved
against `VIEWS` (`js/app.js:2407`). Aliases and deep links: `more` → `life`, `item/<id>`, and
`#prayers/insights`, `#gym/track`, `#money/insights`, `#deen-courses/track`, `#work-courses/track`
(`js/shell.js:56-58`). One `pushState` for the sheet back-stack (`js/interaction.js:114`), one
`popstate` handler (`js/interaction.js:121`).

**Verdict: READY.** Hash routing is the compatible model for `androidScheme: https` (Capacitor config
docs warn about path restrictions on custom schemes). Hardware back needs a mapping layer (Mobile 3).

## 4. Context Engine (the "Now" recommendation)

**Today.** `js/context-engine.js`, pure rules over state with ranking and dismissals; documented in
`.agents/skills/hayati-context-engine/SKILL.md`; unit tested.

**Verdict: READY.** No DOM, no storage, no network. It is the model for what a domain module should
look like on both platforms.

## 5. Storage architecture

**Today.** One localStorage blob `hayati-v1` (`js/app.js:195`) with `settings` plus 16 collections
(`COLS` `js/app.js:194`), per-day dhikr keys, five preference keys, IndexedDB `hayati-photos`, three
safety keys. Writes are debounced 500 ms and flushed on `visibilitychange` and `pagehide`
(`js/app.js:220-222`). A failed write restores memory from storage (`restoreFromStorage()`
`js/app.js:267`).

**Verdict: READY WITH WORK.** The path is already centralised, which is what makes an adapter
possible; the work is Mobile 2 and it is the highest-risk work in the programme.

## 6. Schema migrations

**Today.** `SCHEMA_VERSION = 4` (`js/app.js:242`), `MIGRATIONS` 1→2 identity, 2→3
`HayatiQuran.migrateSettings`, 3→4 identity (`js/app.js:250`). A newer schema sets `state.noSave` so
the app never writes over it (`js/app.js:291`). A v1 store is copied once to `hayati-v1.pre-v2`
(`js/app.js:293`).

**Verdict: READY.** The pattern is sound and tested (`tests/e2e/run.js`: legacy load, newer schema
untouched). Mobile adds no migration; it adds an import path.

## 7. Backup and restore

**Today.** `buildBackup()` (`js/app.js:320`) produces `format: "hayati-backup"` with settings, all 16
collections, dhikr, prefs and photos. `validateBackup()` (`js/app.js:330`) is hostile-input aware.
`applyImport()` (`js/app.js:378`) takes a safety snapshot, downloads a second copy, applies, rolls back
on failure, and `undoImport()` reverses it. Entry points: the setup card (`js/today.js:196`) and the
Life page (`js/life.js:44,61`).

**Verdict: READY WITH WORK.** This is the migration mechanism between browser and app. Missing pieces
are a digest, idempotency, post-write verification, and the size cap inside the validator
(`STORAGE_MIGRATION.md` §4).

## 8. Offline behaviour

**Today.** The shell is cached on install; data files warm afterwards; page is network-first with a
3.5 s fallback to cache; code and styles are network-first with a cache fallback; mushaf pages, fonts
and content are cache-first. Data files are optional, so a failed download never blocks activation.

**Verdict: READY WITH WORK.** In a packaged app the shell is local, so the service worker's job
shrinks to content and downloads. It must be measured, not assumed (`ARCHITECTURE_DECISIONS.md` ADR
0006).

## 9. Service Worker lifecycle

**Today.** `install` awaits only `CRITICAL`; `activate` deletes old `hayati-shell-*` caches and keeps
the content, mushaf and font caches; `warm()` runs on a message from the page; `controllerchange`
reloads the page once. `index.html` has a mixed-build guard that unregisters the worker and clears
shell caches if a stale script is served beside a fresh page.

**Verdict: READY WITH WORK.** The mixed-build guard is the piece to re-examine first: in an app whose
assets cannot mismatch, it is dead weight, but if the content cache and the shell disagree it may still
fire. Mobile 1 must test an update from a previous install, not just a fresh install.

## 10. Content delivery and updates

**Today.** `content/manifest.json` (`schemaVersion` 2, `contentVersion` `2026-12-09.1`, 570 items,
per-package `sha256`), fetched network-first with a last-known-good fallback, cached by hashed URL,
pruned when a new manifest arrives. `tools/content/validate.mjs` gates it in CI. Content updates never
bump `SHELL_CACHE`.

**Verdict: READY.** This is the most mobile-friendly subsystem in the repository: versioned,
hash-verified, independently updatable. The app must keep it that way, and a bundled manifest must
ship so the first launch offline still has content.

## 11. Quran Journey architecture

**Today.** `js/quran-core.js` holds the canonical memorization set (`settings.quran.mem` as ayah
ranges), cleaning, merge and the legacy conversion; `js/quran-plan.js` holds plans, sessions, the
manzil cycle and the consolidation queue; `qplans` and `qsessions` are collections in `COLS`. Schema 3
and 4 exist for these. Documented in `docs/quran-journey/A-SPEC.md` and `B-SPEC.md`.

**Verdict: READY.** Pure, tested, and its data is inside the same backup. Nothing about it depends on
the browser.

## 12. Mushaf assets

**Today.** 604 PNG pages, 56 MB, cache-first in `hayati-mushaf`, downloaded per page on demand
(`savePage()` `js/app.js:1946`), with `MUSHAF.per` deciding one page or a spread (`APP_MODE ? 1 : 2`,
`js/app.js:1934`). Panel data (i'rab 23 MB, tadabbur 37 MB, asbab 1.3 MB) loads per juz.

**Verdict: BLOCKER for bundling, READY for download.** The artwork's redistribution terms are an open
question in `NOTICE.md` §2 (the King Fahd Complex permits use in programs; Quran Foundation's reply
adds a credit condition tied to a Developer Console account). Bundling 56 MB also changes the install
size decision. The licensing answer gates Mobile 6.

## 13. Worship tracking

**Today.** Prayer times computed locally (`prayerTimes()` `js/app.js:153`, settings in `prayerCfg()`
`js/app.js:28`), logging in `days/<date>.prayers`, qada list in `settings.qadaMissed`, adhkar counters
in `hayati-dhikr-*`, adhkar audio optional offline.

**Verdict: READY WITH WORK.** The data is ready; the notification surface is new and needs the
owner's approval before any code.

## 14. Financial records

**Today.** `money/<YYYY-MM>` documents with `tx[]` (`addTx()` `js/app.js:1154`, `delTx()`
`js/app.js:1155`), rendered by `moneyCard()` and the insights dashboards.

**Verdict: READY.** Sensitive, so it must never appear on a widget, a notification or a share
(`SECURITY_PRIVACY.md` §1).

## 15. Fitness tracking

**Today.** `days/<date>.workout` with exercises (`editWorkout()` `js/shell.js:122`), weight in the body
card (`bodyCard()` `js/app.js:1113`), workout history (`exerciseHistory()` `js/app.js:1306`).

**Verdict: READY WITH WORK.** Health Connect is the only new surface, and it is gated by Play policy
(`NATIVE_FEATURES.md` H1).

## 16. Learning progress

**Today.** `library/<itemId>` records with status, box, due date and notes; four learning levels;
paths in `content/paths/`; the review queue in Learn. Documented in the data-reliability skill and
`hayati-learning-experience`.

**Verdict: READY.** No native dependency. A reminder would be a notification (Mobile 5).

## 17. Personalization

**Today.** `settings.explore` (interests, categories, tags, hidden, level, limit, night lock, calm,
time budget, intent), `settings.rolesToday`, `settings.dailyPick`, `settings.dailySeen`, the language
and Quran preferences, and the Today card order.

**Verdict: READY.** All inside the same store, all in the backup.

## 18. Explore and Library

**Today.** `js/explore-engine.js` (publication rule `isContentPublishable`, eligibility, knowledge
keys), `js/explore.js` (screens, viewer, reader, feedback), `js/content-store.js` (manifest, hashes,
last-known-good). 570 published items at `2026-12-09.1`.

**Verdict: READY.** Bundled content makes Explore work offline on first launch.

## 19. Digital wellbeing

**Today.** Finite sets with a stopping card, an optional night lock, a cumulative time budget, the
calm round, and `#pause`. Rules are in `.agents/skills/hayati-meaningful-engagement/SKILL.md` and
`AGENTS.md` rule 9. The app measures nothing about other apps.

**Verdict: READY WITH WORK.** The in-app side is ready; any OS-level insight is a new permission and a
policy question (Mobile 8).

## 20. Video playback

**Today.** Approved clips only (`content/video-policy.json`, policy v3 per `AGENTS.md`), embedded from
`https://www.youtube-nocookie.com/embed/<id>` with `origin=` set (`js/explore.js:820`), thumbnails
from `i.ytimg.com`, one player in view at a time in `#watch`, no autoplay outside the viewer.

**Verdict: READY WITH WORK.** Two mobile considerations: a YouTube embed inside a WebView is a
network dependency the app must degrade without, and the iframe needs `frame-src` in the CSP. A WebView
also reports a different user agent and referrer, which may affect the embed's behaviour; that is a
device test in Mobile 1.

## Summary

| Verdict | Areas |
|---|---|
| READY | routing, Context Engine, migrations, content delivery, Quran Journey, financial records, learning progress, personalization, Explore and Library (9) |
| READY WITH WORK | startup, global dependencies, storage, backup and restore, offline, service worker, worship, fitness, digital wellbeing, video (10) |
| BLOCKER | mushaf assets (licensing), and by extension any feature that bundles or downloads them (1) |

The one blocker is not technical. Everything else is work that can be planned, sequenced and tested.
