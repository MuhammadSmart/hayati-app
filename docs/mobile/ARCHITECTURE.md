# Mobile architecture

Status: proposal for owner review. Phase: Mobile 0 (documentation only, nothing implemented).
Baseline this document is written against: `main` = `21224ac` (`2026-12-09.10`, `hayati-shell-v98`).
Verification date for every external source cited here: 2026-12-09.

**The name.** The app's display name is «رأس مالي» (Latin: "Ras Mali"). It is the name only: the application id
`com.muhammadsmart.hayati`, the storage key `hayati-v1`, the `hayati-shell-` cache prefixes, the `hayati-backup` format,
the repository and every `Hayati*` namespace keep "hayati", because a new id or a new data key would be a different app
with empty data for anyone who already has one installed. `HayatiPlatform` and the other namespace names are unaffected.

This document answers one question: what is the smallest change to Hayati that lets the same code run
as an installed Android app, without giving up the no-build web app or the local-first data model.
Repository evidence is cited by file and symbol. Anything I could not verify is marked as an
assumption, and everything that needs a decision is collected in `OWNER_DECISIONS.md`.

## 1. What the current application actually is

| Fact | Evidence |
|---|---|
| Static files, no build step, no framework, no server | `AGENTS.md` ("Static, local-first PWA… No build step, no framework, no server"); `package.json` has no `build` script, only test and content tools |
| One HTML document, 3,873 bytes, that draws every screen | `index.html`; `#main` is filled by `render()` in `js/shell.js:7` |
| 19 scripts load in `index.html` in a fixed order (the four `games-*.js` files joined in #55 to #59), and 8 more files load on demand | `index.html` script tags; `AGENTS.md` "Layout" describes the same order for the shell scripts |
| The on-demand files load through three separate mechanisms | `needInsights()` `js/app.js:2359` (`INS_FILES`: `projections.js`, `insights-engine.js`, `charts.js`, `insights.js` plus `css/insights.css`), `wakfaLoad()` `js/record.js:92` (`css/reflect.css`, `projections.js`, `reflect.js`), `needScript()` `js/app.js:2394` (`roles.js`, `widgets.js`) |
| Two files are referenced by no shipped page | `js/learn-visuals.js` (13,426 B) and `css/learn-visuals.css` (8,580 B) appear in no `index.html` `<script>`, no `<link>`, no `sw.js` list and no loader |
| 12,295 lines of JavaScript in 27 files, no ES modules, no bundler | `wc -l js/*.js`; no `import`/`export` in `js/`; four files fall back to a guarded `require()` only when loaded under Node for unit tests (`js/quran-plan.js:16`, `js/insights-engine.js:19`, `js/projections.js:91,96`) |
| Routing is the URL hash only | `route()` `js/shell.js:54`, `window.addEventListener("hashchange", route)` `js/shell.js:693`; routes resolved against `VIEWS` at `js/app.js:2407` |
| All persistent state is one localStorage blob plus one IndexedDB store | `LS_KEY = "hayati-v1"` `js/app.js:195`, `COLS` `js/app.js:194`, `indexedDB.open("hayati-photos", 1)` `js/app.js:302` |
| Offline comes from a hand-written service worker | `sw.js`, four caches, `SHELL_CACHE = "hayati-shell-v98"` |
| Content ships as hashed JSON packages with their own cache | `content/manifest.json`, `js/content-store.js`, `sw.js` `contentManifest()` |
| No accounts, no telemetry, no backend | `AGENTS.md` rule 4; `boot()` `js/app.js:443` has no network call at startup except the optional host bridge |
| Two runtime scripts load on demand | `needScript()` `js/app.js:2394`, used by `needRoles()` and `needWidgets()` |
| A host bridge exists but only for the Claude page | `boot()` `js/app.js:443` checks `window.claude` and falls back to `startLocal()` when it is absent |

The app is already, in effect, a single-page application with a global namespace, a hash router, a
repository of pure rule engines and a persistence layer that is isolated behind a handful of
functions (`put`, `saveLocal`, `saveNow`, `flush`, `buildBackup`, `validateBackup`, `applyImport`,
`undoImport`, `idbAll`, `idbWrite`). That shape is what makes a native shell feasible without a
rewrite.

### 1.1 Script loading map (this is the cold-start budget)

| Loaded when | Files | Mechanism |
|---|---|---|
| always, before the first paint | 19 files (see `index.html` lines 46 to 64 at `21224ac` for the exact order; the order and count are read from the tags, not restated here) | `<script src>` in `index.html`, in that order, all `defer` |
| the first time Insights opens | `projections.js`, `insights-engine.js`, `charts.js`, `insights.js`, `css/insights.css` | `needInsights()` `js/app.js:2359`, `async = false` so the order holds |
| the first time the reflection sheet opens | `css/reflect.css`, `projections.js`, `reflect.js` | `wakfaLoad()` `js/record.js:92`, 8 s budget then the short form still records |
| when a role is stored or `#roles` opens | `js/roles.js` | `needScript()` `js/app.js:2394` |
| when an interactive explainer is drawn | `js/widgets.js` | `needScript()` `js/app.js:2394` |
| the first screen, 1.5 s after `load` | `css/fonts.css` | `js/boot.js` |
| never | `js/learn-visuals.js`, `css/learn-visuals.css` | referenced only by `prototype/index.html` (lines 7 and 67), which is not shipped to the app, and by no shipped page, worker or loader at `21224ac` |

Two consequences for mobile: the first paint pays for 19 scripts (961,368 bytes of the 1,370,977 bytes in
`js/`), and the two files used only by the prototype are 22 KB that a naive `js/*.js` allowlist would ship for nothing.

## 2. The layered model

```
┌──────────────────────────────────────────────────────────────────────┐
│ Platform adapters (thin, replaceable)                                │
│  ┌────────────────────────┐   ┌────────────────────────┐             │
│  │ Web adapter (today)    │   │ Android adapter (M1+)  │  iOS later  │
│  │ window, localStorage,  │   │ Capacitor bridge,      │             │
│  │ IndexedDB, Cache API,  │   │ Preferences, Filesystem│             │
│  │ service worker, fetch  │   │ LocalNotifications,    │             │
│  └───────────┬────────────┘   └───────────┬────────────┘             │
└──────────────┼────────────────────────────┼──────────────────────────┘
               │   one capability interface  │
┌──────────────┴────────────────────────────┴──────────────────────────┐
│ Platform abstraction (new, small)                                    │
│  HayatiPlatform.capabilities() -> {storage, files, notifications,    │
│  share, biometrics, ...} each with a web implementation today and    │
│  a native implementation later. Absent capability = the current      │
│  web behaviour, unchanged.                                           │
└──────────────┬───────────────────────────────────────────────────────┘
┌──────────────┴───────────────────────────────────────────────────────┐
│ Shared application core (exists today, unchanged in Mobile 0)         │
│  shell.js  render/route/toast        app.js  domain + storage        │
│  today.js  insights.js  reflect.js   quran-*.js  explore*.js          │
│  games.js  pause.js  record.js  life.js  roles.js  widgets.js         │
│  context-engine.js  explore-engine.js  insights-engine.js             │
│  content-store.js  projections.js  charts.js  interaction.js          │
└──────────────┬───────────────────────────────────────────────────────┘
┌──────────────┴───────────────────────────────────────────────────────┐
│ Shared UI (exists today)                                             │
│  index.html markup + 11 CSS files + CSS custom properties tokens      │
│  (css/app.css:2-12, refined in css/today.css:3-14), Arabic first,     │
│  RTL, dark via prefers-color-scheme with a data-theme override        │
└──────────────────────────────────────────────────────────────────────┘
```

The important property: every arrow points down. A native capability is reached through
`HayatiPlatform`, never called directly from `today.js` or `quran-plan.js`. When the adapter is the
web one, `HayatiPlatform` returns exactly what the code does today.

### 2.1 Domain logic

The rule engines are already separable from the DOM. They are pure or nearly pure and they are the
part of Hayati that must never be duplicated per platform:

| Module | Role | Purity today |
|---|---|---|
| `js/context-engine.js` | the "Now" recommendation rules, ranking, dismissals | pure functions over state |
| `js/explore-engine.js` | publication rule `isContentPublishable`, knowledge keys, eligibility | pure |
| `js/quran-core.js` | canonical memorization ranges, cleaning, merge, migration of `settings.hifz` | pure, `migrateSettings` takes the clock as an argument |
| `js/quran-plan.js` | plan validity, tidying stale proposals, consolidation queue | pure, `tidy(p, ctx, {now})` takes the clock |
| `js/projections.js` | derived views over stored records | pure |
| `js/insights-engine.js` | the dashboard maths | pure |
| `js/prayerTimes` in `js/app.js:153` | solar position, prayer times, no network | pure, takes a date key |

Nothing in this table touches `localStorage`, `document` or `fetch`. That is why the native
architecture does not need a second implementation of any product rule, and why "duplicate domain
logic across platforms" is on the anti-pattern list in the project skill.

### 2.2 Storage abstraction

Today there is exactly one persistence path and it is already centralised:

- `put(path, data)` (`js/app.js:208`) stages a change and debounces a flush by 500 ms.
- `flush()` (`js/app.js:223`) calls `saveLocal()` (`js/app.js:269`), which writes the whole blob
  under `hayati-v1`, merges per document if another tab wrote first, and returns false if the
  write cannot be verified by reading it back.
- `flushOnHide()` (`js/app.js:220`) is wired to `visibilitychange` and `pagehide`
  (`js/app.js:221-222`), so a change made just before the app is backgrounded is not lost.
- Photos go to IndexedDB through `idbWrite()` / `idbAll()` (`js/app.js:301-319`).

A `StorageAdapter` therefore does not need to be invented from nothing: it needs to be lifted out of
`saveLocal`/`adoptText`/`idb*` behind four functions (read, write, enumerate, remove) with the
existing web implementation as the first adapter. Details and the migration plan are in
`STORAGE_MIGRATION.md`.

## 3. Can the no-build architecture survive mobile packaging?

Yes, and it should. The proposal is a deterministic packaging step, not a build system:

1. `tools/mobile/stage.mjs` (new, Mobile 1) copies an explicit allowlist of paths from the repository
   into `dist/mobile/www/`, refuses anything not on the list, and prints a manifest with a SHA-256 per
   file and the total byte count. It never rewrites a file, never minifies, never bundles.
2. `npx cap sync android` copies that directory into the Android project's assets.
3. The packaged app is byte-identical to what GitHub Pages serves for those paths, so a bug found in
   the app can be reproduced in the browser and the reverse.

The allowlist is defined in `OFFLINE_CONTENT.md` §3. The reason it is not optional: the repository
root contains `.git`, `.agents/` (14 project skills), `docs/` (23 MB of internal audits, including
screenshots), `tests/` (1 MB), `tools/` (162 KB), `content/drafts/`, `content/review/`,
`content/archive/`, `prototype/`, `Start Hayati.bat`, `AGENTS.md`, `CLAUDE.md` and `NOTICE.md`. All of
it is currently served by GitHub Pages (verified 2026-12-09: `200` on `/AGENTS.md`,
`/docs/PROJECT_OVERVIEW.md`, `/tests/e2e/run.js`, `/content/drafts/videos-channels.md`,
`/content/review/videos.json`, `/prototype/`, `/.agents/skills/hayati-data-reliability/SKILL.md`).
Shipping the repository root as the WebView asset directory would put all of that inside an APK.

What the no-build architecture costs, and what mobile does about it:

| Cost | Effect on mobile | Handling |
|---|---|---|
| 16 blocking-ish scripts, one global scope | 2,631-line `app.js` parsed on every cold start; no tree shaking | measure cold start in Mobile 1; only then consider a split (a Mobile 3 decision, not a Mobile 1 one) |
| Global identifiers are the module system | a plugin may not introduce a second copy of a symbol | the platform abstraction is one namespace object, `HayatiPlatform`, following the existing `HayatiQuran`, `HayatiPlan`, `HayatiExplore` convention |
| Hash routing | good for `file://`-like origins and for `androidScheme: https` path restrictions | keep hash routing; `server.appStartPath` exists if a path other than `/index.html` is ever needed (Capacitor 9 config) |
| Relative asset paths | already relative (`js/app.js`, `css/app.css`, `content/...`) | unchanged; `sw.js` resolves against `self.registration.scope` |
| No bundler | no source maps, no dead-code elimination | accepted; the web version has run this way since 1.x and the e2e suite holds it |

## 4. Capacitor evaluation

Capacitor is the proposed native layer. Facts below are from the official documentation, read
2026-12-09.

| Question | Finding | Source |
|---|---|---|
| Current major version | Capacitor 9 is current; the upgrade guide is "Updating to Capacitor 9" | https://capacitorjs.com/docs/updating/9-0 |
| Toolchain | Node 24 or higher; Android Studio 2026.1.4 or newer; AGP 9.4.1; Android SDK Platform API 26 or greater | https://capacitorjs.com/docs/getting-started/environment-setup , https://capacitorjs.com/docs/updating/9-0 |
| Target API | "Capacitor 9 projects target API 37 (Android 17)" | https://capacitorjs.com/docs/updating/9-0 |
| Web asset directory | `webDir` is "the directory of your compiled web assets… should contain the final index.html" | https://capacitorjs.com/docs/config |
| Local origin | `server.hostname` defaults to `localhost`; `server.androidScheme` defaults to `https`. The docs warn that custom schemes cannot change the URL path as of WebView 117 and recommend a hash-based URL strategy | https://capacitorjs.com/docs/config |
| Secure context | the docs recommend keeping `hostname` as `localhost` so Web APIs that need a secure context (`geolocation`, `getUserMedia`) work | https://capacitorjs.com/docs/config |
| External URLs | "By default, all external URLs are opened in the external browser (not in the Web View)"; `allowNavigation` is documented as not for production | https://capacitorjs.com/docs/config |
| Service workers | `android.resolveServiceWorkerRequests` (since 7.0.0, default true) makes service worker requests go through the Capacitor bridge | https://capacitorjs.com/docs/config |
| Bridge | `android.useLegacyBridge` defaults to false, so the newer `addWebMessageListener` path is used instead of `addJavascriptInterface` | https://capacitorjs.com/docs/config |
| Debugging in release | `android.webContentsDebuggingEnabled` must stay false; it is on automatically in development | https://capacitorjs.com/docs/config |
| Mixed content and cleartext | `allowMixedContent` and `server.cleartext` are documented as not for production | https://capacitorjs.com/docs/config |
| Minimum WebView | `android.minWebViewVersion` defaults to 60, cannot be below 55 | https://capacitorjs.com/docs/config |
| Safe areas and system bars | the `SystemBars` plugin (since 8.0.0) has `insetsHandling: native | css | disable` and reads `viewport-fit=cover`; it can also inject `--safe-area-inset-*` variables | https://capacitorjs.com/docs/config |
| Signing and release artifacts | `android.buildOptions` carries keystore path, alias, `releaseType: "AAB" | "APK"` (default AAB) and `signingType` | https://capacitorjs.com/docs/config |

What that means for Hayati specifically:

1. The web layer loads from `https://localhost` inside the WebView. `index.html` uses relative paths
   and `start_url: "./"` (`manifest.webmanifest`), so nothing needs rewriting. The app must not
   assume it is served from `/hayati-app/`; `sw.js` already derives its scope from
   `self.registration.scope` rather than a hard-coded path.
2. Hash routing is the compatible choice. The app already uses only `location.hash`, plus two
   `history.pushState` calls for the sheet back-stack (`js/interaction.js:114`) and
   `history.replaceState` in `route()` (`js/shell.js:57`). All of them work with a hash strategy.
3. The service worker's role changes. Inside the app, the assets are already local, so the shell
   cache is no longer what makes startup work offline; it only adds a second copy. Mobile 1 must
   measure whether the service worker helps (content cache, audio cache) or only costs startup time,
   and decide per cache, not by removing `sw.js` wholesale. `MUSHAF_CACHE`, `FONT_CACHE`,
   `CONTENT_CACHE` and `hayati-quran-audio` still have value for downloaded content.
4. `allowNavigation` stays empty and `server.url` stays unset. Every external link (the Quran audio
   host, YouTube thumbnails and embeds, `wa.me`, `quran.com`, `github.com`) opens in the system
   browser, which is both the documented default and the privacy-preserving choice.
5. No new runtime permission is needed for the Mobile 1 shell. Storage, files, notifications,
   location, camera and health are all later phases with their own permission prompts.

Assumption to verify in Mobile 1, not asserted here: that a service worker registers and controls the
page under Capacitor 9's `https://localhost` origin on a real device, and that `Cache` storage is not
evicted by the Android WebView between launches. `resolveServiceWorkerRequests` existing implies
support, but "the config option exists" is not a test result. The Mobile 1 acceptance criteria
therefore require a device log, not an emulator screenshot.

## 5. Alternatives considered and rejected

| Alternative | Why it is rejected for Hayati |
|---|---|
| WebView wrapper pointed at the live GitHub Pages URL | It is the anti-pattern the brief names. It makes the app unusable offline, makes the app's behaviour depend on a deploy, breaks the "no third-party requests" rule, and puts the owner's data behind a network the app does not control. Also fails first-launch-without-internet. |
| React Native / Flutter / Kotlin rewrite of the UI | Throws away 12,295 lines of working, tested product, splits the domain logic in two, and contradicts the owner's decision "do not rewrite using React Native, Flutter or another frontend framework". |
| Trusted Web Activity (TWA) | Needs the site to be online for the shell, has no local asset packaging, and gives no place to put native capabilities beyond what the browser exposes. It is the weakest form of "installed", not the strongest. |
| Introducing Vite/TypeScript/React to "prepare for mobile" | Adds a build step to a repository whose entire review process (50 e2e suites, `--changed` mapping in `tools/test-all.mjs`, hash-pinned content cache, no lockfile) assumes plain files. No demonstrated need. |
| SQLite as the storage layer from day one | See `STORAGE_MIGRATION.md` §6: the current data is a few hundred KB of small JSON documents with no queries, and the migration risk is larger than the benefit. Revisit only if a measured problem appears. |
| PWA-only, no native shell | The owner's brief asks for native capabilities that a PWA cannot provide on Android today (widgets, exact local scheduling without a push service, Health Connect, usage insights). Keeping the PWA is required; relying on it alone is not the plan. |

## 6. Native capability plugins

Only three kinds of plugin are proposed, and each one is justified by a feature that has no
acceptable web equivalent. The full per-feature evaluation is in `NATIVE_FEATURES.md`.

| Capability | First-party plugin | Community plugin | Verdict |
|---|---|---|---|
| Small settings and flags | `@capacitor/preferences` (string key/value, not a database) | n/a | candidate for Mobile 2, only for values that must survive WebView data clearing |
| Files and downloads (audio, backups) | `@capacitor/filesystem`, `@capacitor/file-transfer` (the docs deprecate `downloadFile` as of 7.1.0) | n/a | candidate for Mobile 6 |
| Local notifications | `@capacitor/local-notifications` | n/a | candidate for Mobile 5, owner approval required before any notification exists |
| Share sheet | `@capacitor/share` | n/a | candidate for Mobile 7 |
| Camera, scanning | `@capacitor/camera` | a document-scanner plugin | candidate for Mobile 7, evaluation only |
| SQLite | n/a | `@capacitor-community/sqlite` | not selected (see `STORAGE_MIGRATION.md` §6) |
| Health Connect | n/a | a community Health Connect plugin | candidate for Mobile 7, Play policy review first |
| Biometric unlock | n/a | a community biometric plugin, or `BiometricPrompt` in a small local plugin | candidate for Mobile 2, and only as a gate, never as encryption |

Rule that follows from the brief and from `AGENTS.md` rule 4: a plugin is added only when the feature
it serves is approved, the plugin is pinned to an exact version, its transitive dependencies are
recorded, and it is covered by a test that fails when the plugin is missing. No plugin is added in
Mobile 0.

## 7. Lifecycle, back button, deep links

- Foreground and background: the app already reacts to `visibilitychange` (`js/app.js:221`,
  `js/shell.js:715`, `js/explore.js:349`). Under Capacitor the same events fire, but the app must
  also handle the case where Android kills the process while backgrounded. Today the state is
  flushed on hide, so a killed process loses nothing that was saved; what it loses is unsaved draft
  text in a form, which `js/interaction.js` keeps in memory only. Mobile 3 decides whether drafts are
  persisted.
- Hardware back: today Back is the browser's history. `js/interaction.js:121` pops the sheet entry
  first. Inside the app, Capacitor's `App.backButton` event must be mapped to the same order: close
  sheet, then leave a sub-view, then leave the app from a root view. This is a Mobile 3 item with a
  test per step.
- Deep links: out of scope for Mobile 1. The app's own shortcuts in `manifest.webmanifest`
  (`./#pause`, `./#feed`) are a PWA feature; Android App Links would need an `intent-filter` and a
  verified domain, and that is a Mobile 9 decision.

## 8. What Mobile 1 must not change

Recorded here so the first implementation PR has a hard boundary:

- `package.json` scripts and dependencies, except adding Capacitor packages in that PR and nothing
  else.
- `js/app.js` `APP_VERSION`, `sw.js` `SHELL_CACHE`, `SCHEMA_VERSION`, `COLS`, `LS_KEY`, and every
  storage key in `docs/mobile/STORAGE_MIGRATION.md` §2.
- `index.html` script order, `sw.js` `CRITICAL` order, hash routes, and the relative-path rule.
- Anything under `content/`, `quran/`, `mushaf/`, `fonts/`, `quran.json`, `tafsir.json`,
  `hadith.json`, `adhkar.json`, `reflection.json`. Content changes have their own workflow and their
  own validator.

## 9. Open architecture questions

These are genuine unknowns, not decisions I can make from the repository:

1. Does the owner want the Android app to read the same data as the web app on the same phone, or are
   they separate stores with an explicit export/import between them? Today they are separate by
   construction (WebView storage is isolated from Chrome's). `STORAGE_MIGRATION.md` §3 assumes
   separate stores plus an explicit file move, because a silent shared store is not possible on
   Android without shared storage and is a privacy downgrade.
2. Is a Google Play listing in scope at all, or is the Android app for the owner's own device first?
   This changes the whole distribution section of `RELEASE_STRATEGY.md` (signing custody, Play data
   safety form, licensing evidence for the mushaf artwork).
3. Should the app keep the "Claude page" host bridge (`window.claude` in `boot()`)? It is dead code
   in a packaged app and it is the only place where a second storage backend (`startDb()` at
   `js/app.js:426`, a Firestore-shaped `onSnapshot` API) still exists. Removing it is a Mobile 2
   candidate but it is the owner's call because it may still be in use on another surface.
