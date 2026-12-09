# Architecture decision records

Each record states the decision, the evidence behind it, what it costs, and who can change it.
Status values: proposed (needs the owner), accepted (settled by the owner's brief of 2026-12-09),
rejected (considered and refused), deferred (later phase).

| ADR | Title | Status |
|---|---|---|
| 0001 | Capacitor as the native layer, Android first | accepted (D-01); versions to be pinned and verified in Mobile 1B |
| 0002 | Keep the no-build web core, add a deterministic packaging step | accepted (D-01) |
| 0003 | Keep hash routing as the only navigation model | proposed |
| 0004 | Keep one storage shape, add an adapter under it | accepted (D-07) |
| 0005 | Do not adopt SQLite in Mobile 1 or 2 | accepted (D-07): no SQLite without measured justification |
| 0006 | Keep the service worker, re-scope it per cache | accepted (D-12), measure first |
| 0007 | Capabilities go through one `HayatiPlatform` namespace | proposed |
| 0008 | Plugin policy: first-party preferred, pinned, tested | proposed |
| 0009 | One version story across five version numbers | proposed |
| 0010 | Explicit packaging allowlist, no repository-root asset directory | accepted (D-01), with a licence status per entry (D-03) |
| 0011 | No backend, no accounts, no telemetry in any phase | accepted by the brief |
| 0012 | Exclude the `window.claude` host bridge from the packaged build, keep it on the web | accepted with conditions (D-11) |
| 0013 | Android project in this repository, separate workflows, owner-held signing | accepted (D-06, D-02) |
| 0014 | Widget architecture: independent providers, one snapshot, per-widget configuration | accepted (D-08) |

---

## ADR 0001: Capacitor as the native layer, Android first

**Context.** The owner approved Capacitor subject to feasibility. iOS must stay architecturally
possible. The web app must keep working.

**Evidence.** Capacitor 9 is current, targets API 37, needs Android Studio 2026.1.4 or newer and
Node 24 (`https://capacitorjs.com/docs/updating/9-0`, read 2026-12-09). It loads a local `webDir`
over `https://localhost` by default, keeps external URLs in the system browser, and exposes a
`SystemBars` plugin that handles `viewport-fit=cover` and safe-area insets, which the app already
declares in `index.html` (`viewport-fit=cover`) and consumes in CSS
(`css/app.css:31,35,36,188,375,376`).

**Decision.** Capacitor, Android first, no UI rewrite, no framework change. iOS is a second adapter
on the same core, not a second codebase.

**Costs.** A Gradle project enters the repository (or a sibling repository, see ADR 0010's note).
Builds move to a machine with the Android SDK. Two toolchains (Node for the web, Gradle for Android)
have to be kept green.

**Owner decision (2026-12-09, D-01).** Approved: Capacitor 9, Android first, shared web core, deterministic
packaging, explicit allowlist, no framework migration. The Capacitor 9 facts above were read from the official page
on 2026-12-09 and not exercised by a build. The actual stable versions and toolchain requirements are pinned and
verified at the start of Mobile 1B, with the result recorded in that PR, before any implementation depends on them.

**Alternatives rejected.** Remote-URL WebView wrapper; React Native or Flutter rewrite; Trusted Web
Activity. Reasons in `ARCHITECTURE.md` §5.

---

## ADR 0002: Keep the no-build web core, add a deterministic packaging step

**Context.** `AGENTS.md` describes a repository with no build step. The review process depends on it:
`tools/test-all.mjs --changed` maps changed files to suites, `tests/e2e/lib.js` serves the repository
root over `python3 -m http.server`, and the service worker's `CRITICAL` list mirrors `index.html`
script order by hand.

**Decision.** Mobile packaging is a copy with an allowlist and a hash manifest, not a transform.
`tools/mobile/stage.mjs` (Mobile 1) reads a checked-in allowlist, copies into `dist/mobile/www/`,
refuses anything outside the list, and emits `dist/mobile/stage-manifest.json` with a SHA-256 per
file. The staged tree must be byte-identical to the corresponding repository files, and a test
asserts it.

**Consequences.** No source maps, no minification, no dead-code elimination, and the packaged size is
the sum of the allowlisted files (measured in `OFFLINE_CONTENT.md` §2). In exchange, a bug in the app
reproduces in the browser, and the e2e suite keeps testing the exact bytes that ship.

**Alternatives rejected.** Vite or esbuild bundling (adds a build system the repository does not
need and cannot review cheaply); serving the repository root as `webDir` (ships `.git`, `docs/`,
`tests/`, `content/drafts/`, `.agents/`).

---

## ADR 0003: Keep hash routing as the only navigation model

**Context.** `route()` (`js/shell.js:54`) reads `location.hash` and resolves it against `VIEWS`
(`js/app.js:2407`). The router already handles a `more` alias, `item/<id>` deep links, and
`/insights` and `/track` mode suffixes. `history.pushState` is used once, for the sheet back-stack
(`js/interaction.js:114`), and `history.replaceState` once, to normalise a mode suffix
(`js/shell.js:58`).

**Decision.** Keep hash routing. Do not introduce path routing for the native build.

**Evidence.** Capacitor's own configuration docs warn that custom schemes cannot change the URL path
as of WebView 117 and recommend a hash-based URL strategy
(`https://capacitorjs.com/docs/config`, read 2026-12-09). GitHub Pages also needs the hash to keep
working (`AGENTS.md` rule 2).

**Consequences.** Deep links from outside the app (App Links) would need a translation layer from
`https://host/path` to `#path`. That is a Mobile 9 decision, and it does not change the router.

---

## ADR 0004: Keep one storage shape, add an adapter under it

**Context.** `hayati-v1` is a single JSON blob holding `settings` plus 16 collections (`COLS`,
`js/app.js:194`), at `SCHEMA_VERSION = 4` (`js/app.js:242`), with three migrations
(`MIGRATIONS`, `js/app.js:250`). Photos live in IndexedDB `hayati-photos`.

**Decision.** Introduce `HayatiPlatform.storage` with four operations (read blob, write blob,
enumerate keys, remove key) plus the photo store's three operations. The first implementation is the
current code, moved, not rewritten. Native implementations come later and must pass the same
contract tests.

**Consequences.** One place to test data safety instead of five. The risk is a refactor of the one
path that must never lose data, so the rule is: the web adapter is the current code verbatim, and the
existing `tests/e2e/run.js` data-safety suite must pass unchanged before and after.

**Owner approval.** Needed before Mobile 2 touches `saveLocal`.

---

## ADR 0005: Do not adopt SQLite in Mobile 1 or 2

**Context.** The brief says "Do not select SQLite merely because it is available."

**Evidence.** The stored data is a handful of small documents: one day record per date with five
prayer flags, tasks, money entries, reviews, goals, courses, contacts, library records, roles, Quran
sessions and plans. There is no query pattern that needs an index; every read is "load the whole
store, then filter in memory" (`adoptText` at `js/app.js:264`, `saveLocal` at `js/app.js:269`). The
existing backup format is a single JSON file with `format: "hayati-backup"` and `schemaVersion`
(`buildBackup`, `js/app.js:320`), and `validateBackup` (`js/app.js:330`) is the only door for
imported data.

**Decision.** Keep the JSON document store. Revisit only if a measured problem appears: a store that
no longer fits comfortably in memory, a write that takes long enough to be felt, or a query that
cannot be answered without an index. The measurement belongs in Mobile 2, not in a decision now.

**Costs.** A single-blob write rewrites everything on each change (debounced 500 ms, `js/app.js:220`).
For a store of a few hundred KB this is not measurable on a phone; the Mobile 2 baseline must show
the number rather than assume it.

**Alternatives rejected.** SQLite for all records (migration risk, a second schema, plugin
maintenance, and the backup format would have to change); `@capacitor/preferences` for everything
(documented as a string key/value store, not a database).

---

## ADR 0006: Keep the service worker, re-scope it per cache

**Context.** `sw.js` manages four caches: the shell (`SHELL_CACHE`, 43 `CRITICAL` entries), mushaf
pages (604 PNGs, 56 MB), fonts, Explore content, plus `hayati-quran-audio` from `js/app.js:1618`.

**Decision.** Inside the packaged app, the shell cache is redundant (assets are local) and must not
be what startup depends on. The content, mushaf, font and audio caches keep their value. Mobile 1
measures cold start with and without the service worker and decides per cache, in that PR, with the
numbers in the PR description.

**Consequences.** If the service worker proves unreliable under the WebView, the app must still work:
`pageNetworkFirst()` already falls back to the cache, and the cache is populated at install. The
failure mode to avoid is a first launch with no network and an unpopulated cache.

**Owner decision (2026-12-09, D-12).** Approved. Added requirement: the packaged app starts offline without
depending on a successful service worker installation. Startup must work with the worker unregistered, failed or
blocked; the worker is an optimisation for the content, font and audio caches, not a precondition. Measurements
in the Android WebView decide the long-term caching and filesystem strategy (Mobile 1C and Mobile 6). Nothing in
this record is a measurement; no WebView behaviour here has been tested.

**Open question.** Whether `Cache` storage survives Android's storage pressure for a multi-GB
download set. Mobile 6 measures it before promising offline audio.

---

## ADR 0007: Capabilities go through one `HayatiPlatform` namespace

**Context.** The app already namespaces domain logic (`HayatiQuran`, `HayatiPlan`, `HayatiExplore`,
`HayatiData`, `HUI`).

**Decision.** One new global, `HayatiPlatform`, exposing `capabilities()`, `storage`, `files`,
`notifications`, `share`, `biometrics`, `health`, `usage`. Each member returns a promise and each has
a web implementation that either does the current thing or reports `{ available: false }`. No feature
module calls a Capacitor plugin directly.

**Consequences.** A missing plugin degrades to today's behaviour instead of throwing. The contract
test in Mobile 2 asserts that every capability has a web implementation and that calling an
unavailable capability never rejects with an unhandled error.

---

## ADR 0008: Plugin policy

**Decision.** A plugin enters only with the feature it serves, pinned to an exact version, with its
licence recorded in `NOTICE.md` if it ships assets, with a test that fails when the plugin is absent,
and with the transitive dependency count recorded in the PR. First-party Capacitor plugins are
preferred over community plugins. A community plugin needs a named maintainer, a release in the last
12 months, and a documented Android permission set.

**Why.** The repository's rule 4 forbids new third-party requests without approval, and a plugin is a
dependency that runs with the app's full privileges. The brief also forbids blindly selecting
third-party plugins.

---

## ADR 0009: One version story across five numbers

| Number | Where | Meaning today |
|---|---|---|
| `APP_VERSION` | `js/app.js:4` | the web release, `2026-12-09.10` |
| `SHELL_CACHE` | `sw.js:7` | the service worker cache generation, `hayati-shell-v98` |
| `SCHEMA_VERSION` | `js/app.js:242` | the stored data shape, `4` |
| content `schemaVersion` / `contentVersion` | `content/manifest.json` | the content package contract, `2` / `2026-12-09.1` |
| Android `versionCode` / `versionName` | new, Mobile 1 | the store's monotonic integer and the human label |

**Decision.** `versionName` mirrors `APP_VERSION`. `versionCode` is derived deterministically from
the release, documented in `RELEASE_STRATEGY.md` §4, and never reused. A release bumps
`APP_VERSION` and `SHELL_CACHE` together (`AGENTS.md` rule 7) and, when the shell changed, the
Android `versionCode`. A content-only release changes neither the Android version nor
`SHELL_CACHE`, because content has its own cache and its own version.

---

## ADR 0010: Explicit packaging allowlist

**Context.** GitHub Pages serves the entire repository. Verified 2026-12-09: `200` for `/AGENTS.md`,
`/CLAUDE.md`, `/docs/PROJECT_OVERVIEW.md`, `/tests/e2e/run.js`, `/tests/fixtures/synthetic.js`,
`/tools/test-all.mjs`, `/content/drafts/videos-channels.md`, `/content/review/videos.json`,
`/prototype/`, `/.agents/skills/hayati-data-reliability/SKILL.md`.

**Decision.** The allowlist lives in `tools/mobile/allowlist.txt` and is the only input to staging.
Anything not listed does not ship. The list is in `OFFLINE_CONTENT.md` §3.

**Note on the Android project itself.** Two options: keep `android/` in this repository, or keep it in
a sibling repository that consumes the staged tree. Keeping it here is simpler for the owner (one
place, one CI) and is the recommendation; the cost is that `android/` appears in every clone and in
the Pages tree, which is harmless because it is not part of the web asset set. This needs the owner's
confirmation (D-06 in `OWNER_DECISIONS.md`).

---

## ADR 0011: No backend, no accounts, no telemetry

**Status.** Accepted by the owner's brief. Restated here because every later ADR depends on it.

**Consequences.** No push notifications (which need a sender and therefore a server, see
`docs/PRODUCT_ROADMAP.md` §4A line 151, which already says so). No cross-device sync in any phase
before Mobile 10, and then only optional and encrypted with the owner's explicit approval. No crash
reporting. A bug report is a file the person exports.

---

## ADR 0012: Exclude the `window.claude` host bridge from the packaged build, keep it on the web

**Context.** `boot()` (`js/app.js:443`) checks `window.claude`, and if present uses `c.use("db")`,
`c.use("user")`, `c.use("downloads")`, with `startDb()` (`js/app.js:426`) subscribing to a
Firestore-shaped API and a `revoked` error path that sets `state.mode = "private"`. In a Capacitor
app `window.claude` is never defined, so the app already takes the `startLocal()` path. That is read from the
code, not tested in a WebView.

**Owner decision (2026-12-09, D-11).** Conditional approval. Investigate the bridge. Disable it or exclude it from
the packaged Android build if it is unnecessary. Do not remove anything from the web version until its
dependencies and usage are verified. This replaces the earlier plan to delete it in Mobile 2.

**Decision.** (1) Mobile 1C records what uses it: every reference in `js/`, `tests/`, `tools/` and `docs/`, and
whether any e2e suite sets `window.claude`. (2) If nothing the packaged app needs depends on it, the staging step
keeps the code (it is inside `js/app.js`) and the app asserts at startup in a test that `window.claude` is
undefined in the packaged WebView; no source is deleted. (3) A later PR may delete the bridge from the web only
after the usage list is verified and the owner approves that deletion.

**Why this shape.** Removing storage code is the kind of change that must not ride along with a packaging
change, and the web version must not lose a path whose users are not yet known.

---

## ADR 0013: Android project in this repository, separate workflows, owner-held signing

**Decision (D-06, D-02).** `android/` is committed here. Android builds run in workflows of their own
(`.github/workflows/android-*.yml`), never inside the existing e2e or deploy workflows, so a Gradle failure cannot
block a web deploy and a web change does not trigger a native build unless it touches the staged files. Release
signing is held by the owner; the repository, its logs and its artifacts never contain a keystore, password or
signing secret. Debug builds use a debug key generated on the build machine.

**Evidence.** The existing ruleset "Protection" requires three status checks named `e2e (part N of 3)` on every
pull request and has no bypass (ruleset 29006222, read 2026-12-09). A path-filtered Android workflow therefore must
not become a required check unless it also runs on every pull request, or a docs-only or Android-only PR will
hang as #56 did before its merge of main. The Android workflow stays non-required until the owner chooses otherwise.

**Play.** Sideloaded personal distribution first; Play stays possible: no decision here fixes a package id or a
versioning rule that would have to change for Play. The repository's own code licence remains undecided.

---

## ADR 0014: Widget architecture

**Decision (D-08).** Each widget is an independent Android `AppWidgetProvider` with its own layout, its own section
in one small non-sensitive snapshot file written by the app, and its own configuration entry (sizes, displayed
fields, privacy). Adding a widget adds files; it changes no other widget's code or snapshot section. Sensitive
fields (amounts, reflections, health values, photos) are hidden by default and shown only when the person changes
that widget's privacy setting. Widgets cannot read WebView storage (`NATIVE_FEATURES.md` W5/W6/D1), so the snapshot
is a copy and never a second source of truth. Nothing here has been built or run on a device.

**Phase.** Mobile 4. First set: prayer times, Quran progress, daily tasks.
