# Privacy and security architecture

Threat model for the mobile app, written against `main` = `21224ac`. This document assumes the
existing web app stays as it is and adds only what an installed app changes. Nothing here is
implemented.

Two facts frame everything below:

- The app holds religious practice, financial records, personal reflections and (if a later phase is
  approved) health data. All four are treated as sensitive personal information, and the app's own
  promise is that they never leave the device (`AGENTS.md` rule 4, `docs/PROJECT_MANIFESTO.md` P07
  "Earn trust by design").
- The app is not encrypted today. `localStorage` and IndexedDB are plain files inside the browser's or
  the app's private directory. A lock screen in front of the app does not change that, and the app
  must say so where the person turns the lock on.

## 1. Data classes and default exposure

| Class | Examples in this app | Stored where | Default exposure in the app |
|---|---|---|---|
| Religious practice | prayer log, Quran progress, hifz plans, adhkar counts | `hayati-v1` `days`, `settings.quran`, `qsessions`, `qplans`, `hayati-dhikr-*` | visible on the prayer and Quran screens only; not on a widget, not in a notification, unless switched on |
| Financial | `money` collection: amounts, categories, notes | `hayati-v1` `money` | never in a widget or a notification; never in a share |
| Personal reflection | `reviews`, `reflection.json`-backed notes, Muhasabah drafts (`hayati-wakfa-draft`) | `hayati-v1`, localStorage | never in a widget, never in a notification body, never shared |
| Health and body | gym records, weight entries (`bodyCard()` `js/app.js:1113`) | `hayati-v1` | never in a widget or notification |
| Photos | one image per day, downscaled to 1000 px JPEG (`readPhoto()` `js/app.js:863`) | IndexedDB `hayati-photos` | never in a widget; never shared |
| Content and caches | Quran, tafsir, mushaf pages, Explore packages, audio | Cache Storage | not personal |

Rule that follows: a widget or a notification shows a *time*, a *count* or a *title the person wrote*,
and nothing else. Anything from the last four rows is opt-in per surface and off by default.

## 2. Threat model

Severity is my judgement of impact times likelihood for this app. "Phase" is where the mitigation
belongs.

| # | Threat | How it reaches Hayati | Severity | Mitigation | Phase |
|---|---|---|---|---|---|
| T1 | XSS through stored or imported text | a backup file, a content package, a role name, a task title rendered into `innerHTML` | high | `esc()` on every interpolation (`js/app.js:175`); `validateBackup` strips prototype keys and rejects bad shapes; a hostile-string test renders hostile text on all routes (`tests/e2e/phase2.js`). **Gap: no static review of every `innerHTML` template exists** (`docs/TEST_REPORT.md` "Not run") | 1 (audit), 2 (fixes) |
| T2 | Content Security Policy absent | Mobile 1C: the packaged app's staged `index.html` carries a hash-based policy written by `tools/mobile/csp.mjs` and checked by `validate-stage.mjs` and `smoke.mjs`; the web page still has none (ADR 0012). Device check pending, `MOBILE_1C_EVIDENCE.md` | high once a WebView exists | add a CSP. It must allow the two inline scripts in `index.html` (the `window.HAYATI_APP` flag and the mixed-build guard) and the `style` attribute usage; with no build step the pragmatic route is a hash-based policy computed by the staging tool for those two scripts, plus `'self'` for everything else and `frame-src https://www.youtube-nocookie.com` | 1 |
| T3 | Unsafe navigation from untrusted content | a YouTube embed, an external link, a deep link | medium | `server.allowNavigation` stays empty so every external URL opens in the system browser (Capacitor 9 config docs); no `window.open` without `noopener` (the existing `wa.me` share does pass `noopener`, `js/pause.js:442`) | 1 |
| T4 | Native bridge exposure | a plugin method callable from any script in the page | high | Capacitor 9 defaults to `useLegacyBridge: false`, i.e. `addWebMessageListener` rather than `addJavascriptInterface`; only allowlisted plugins are included (`includePlugins`); every plugin method that mutates data validates its own inputs; no plugin exposes a "read arbitrary file" or "run shell" surface | 1 |
| T5 | Deep-link injection | an `intent://` or App Link that opens the app with a crafted URL | medium | App Links are rejected until a custom domain exists (see `NATIVE_FEATURES.md` A7), so there is no external deep-link surface in Mobile 1. Any future intent handling parses a hash route against a fixed table (`VIEWS`, `js/app.js:2407`) and never executes a string | 9 |
| T6 | Malicious backup file | the person is sent a file that looks like a Hayati backup | high | the existing validator plus the Mobile 2 additions: digest, size cap inside the validator, `exportId` idempotency, no write before validation, safety snapshot first, rollback on failure (`STORAGE_MIGRATION.md` §4-5) | 2 |
| T7 | Local database exposure | a device that is rooted, a backup extraction, a forensic tool | high | app-private storage only, no external storage; `android:allowBackup="false"` plus `dataExtractionRules` excluding everything (A12); an optional app lock that is honestly described as a gate; an optional encrypted export (D13) | 2 |
| T8 | Android auto-backup uploads the store | `allowBackup` defaults to true | high | same as T7: turn it off, and say so in the privacy copy | 2 |
| T9 | Sensitive text on a lock screen or in a widget | prayer names, task titles, a reflection | medium | opt-in per surface, short default text, a "hide details" switch, and a test that fails if a widget snapshot ever contains a money amount or a reflection | 4, 5 |
| T10 | Screenshot and recent-apps preview | the person switches apps with a sensitive screen open | medium | `FLAG_SECURE` behind a setting (off by default, because it also blocks the person's own screenshots); the recents preview can be blanked without blocking screenshots | 3 |
| T11 | Encryption key management | an encrypted backup (D13) | medium | no key is ever stored: the passphrase is typed at export and at import; a forgotten passphrase means the file is gone, and the UI must say that before it encrypts; AES-GCM with a fresh IV per export; parameters recorded in the file header so a future version can still read it | 2 |
| T12 | Biometric bypass | a lock that can be skipped | medium | the lock is a UI gate in front of a WebView; the honest mitigations are: no data in the app switcher, a lock that re-arms on every foreground after a configurable delay, and a recovery path that uses the device credential. It is not a security boundary against a rooted device, and the copy says so | 2 |
| T13 | Dependency supply chain | `npm install` resolves `^` ranges with no lockfile (`.gitignore` excludes `package-lock.json`); Gradle resolves plugin coordinates | high | the repository already chose no lockfile for the web test tools; for mobile, pin exact versions in `package.json` for Capacitor packages, commit a Gradle dependency verification file, record every plugin and its transitive count in the PR, and run `npm audit`/`gradle dependencies` in CI as a report, not a gate | 1 |
| T14 | Content integrity | a tampered content package served to the app | medium | `content/manifest.json` carries a `sha256` per package; `js/content-store.js` requests `<file>?v=<hash>` and keeps a last-known-good manifest; a mismatch falls back rather than rendering tampered content | exists; add a Mobile 2 test |
| T15 | App signing and release builds | a debug-signed APK distributed as if it were the app | high | a keystore outside the repository, `webContentsDebuggingEnabled: false` in release, `debuggable false`, Play App Signing if Play is used, and a release checklist item that inspects the built APK's manifest | 1, 9 |
| T16 | Permission abuse | a feature that asks for more than it needs | high | each permission is requested at the moment of use with a written reason in Arabic and English; no `READ_EXTERNAL_STORAGE` (use the system file picker); no `ACCESS_BACKGROUND_LOCATION`; no `QUERY_ALL_PACKAGES`; no Accessibility Service; no Device Admin | every phase |
| T17 | Third-party requests | a new host contacted by a new feature | medium | the current set is closed: `everyayah.com` (audio), `i.ytimg.com` and `www.youtube-nocookie.com` (video), plus outbound links the person taps (`wa.me`, `quran.com`, `github.com`). A new host needs the owner's approval (`AGENTS.md` rule 4) and a line in this table | every phase |
| T18 | Log leakage | a debug log with a record in it | medium | `loggingBehavior: "none"` in production config; no `console.log` of state in shipping code (audit in Mobile 1) | 1 |

## 3. The bridge: what the native side may expose

Principles, in the order they bind:

1. A plugin method is an API. It takes typed arguments, validates them, and returns a result. No method
   takes a path from the page and returns its contents without a directory check.
2. The WebView loads exactly one origin (`https://localhost`) and one entry document. `allowNavigation`
   is empty. Nothing else is loadable inside the WebView.
3. The native side never injects a script that reads the store. If a widget needs a value, the page
   writes a small snapshot through an explicit plugin call, and the native side stores that snapshot
   only.
4. Every plugin is included through `includePlugins`, so a transitive plugin cannot appear silently.
5. Every plugin call that writes is logged in a debug build only, with the record's shape, never its
   content.

## 4. Privacy-preserving defaults

| Setting | Default | Where the person changes it |
|---|---|---|
| Notifications | off, and nothing is scheduled until the person turns it on | a settings section with the full policy text (Mobile 5) |
| Notification content | app name only, no prayer name, no task title | per-category switch (D-05: prayer times, adhkar, Quran reading, hifz and revision, important tasks, Muhasabah each have independent settings) |
| Widgets | not placed; once placed, each widget shows only its non-sensitive fields (D-08); sensitive fields are hidden by default and a per-widget privacy setting is the only way to show more | widget configuration |
| Biometric lock | off | settings, with the "this is a gate, not encryption" line |
| Encrypted backup | off (plain export stays the default, because a lost passphrase is a lost backup) | export dialog |
| Android system backup | off | not user-facing; a manifest decision (A12) |
| Usage access | off, and it is a system-settings grant the person can revoke | settings, with a plain explanation |
| Health Connect | off, and only if the Play policy allows the use case at all | settings, per data type |
| Screenshot blocking | off | settings |
| Crash reporting, analytics, remote config | do not exist | n/a |

## 5. What the app must tell the person, in its own words

Owner decision D-07 (2026-12-09) states the first distinction plainly: biometric access control is not encryption
at rest, and the app must never describe it as if it were. Both features stay optional and off by default.

Three statements have to appear in the app before the corresponding feature ships, in Arabic first and
English second:

1. With the app lock: the lock stops someone opening the app; it does not encrypt what is stored, and
   someone with full access to the phone's files could still read it.
2. With the encrypted export: if the passphrase is lost, the file cannot be opened by anyone, including
   this app.
3. With any health integration: the data is read on the device and is never sent anywhere; it can be
   turned off and deleted at any time.

## 6. Security work that belongs to Mobile 1 (before any feature)

1. Stage only allowlisted files (T2, T15): no `.git`, no `docs/`, no `tests/`, no `tools/`, no
   `content/drafts/`, no `content/review/`, no `prototype/`, no `.agents/`.
2. Add the CSP and verify it in a device WebView, including that the YouTube embed still plays.
3. Set `loggingBehavior: "none"`, `webContentsDebuggingEnabled: false`, `allowMixedContent: false`,
   `cleartext: false`, `allowNavigation: []`.
4. Confirm the release APK's manifest: no `android:debuggable`, no `allowBackup`, no unexpected
   permission.
5. Run a static audit of every `innerHTML` site that interpolates data (T1), which the test report
   lists as never done, and record the result in the PR.
