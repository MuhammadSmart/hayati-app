# Mobile 1 implementation plan

Prepared 2026-12-09 against `main` `21224ac` (`APP_VERSION` `2026-12-09.10`, `SHELL_CACHE` `hayati-shell-v98`).
Planning only. No Capacitor package, no `android/` project, no workflow and no code is added by this document.
The owner asked for four pull requests (1A to 1D). Owner decisions D-01, D-02, D-03, D-06, D-07, D-11, D-12
apply; see `OWNER_DECISIONS.md`.

## 0. Rules for all four PRs

- Existing web functionality is preserved: the 49 e2e suites plus `lib.js`/`run.js` in `tests/e2e/` stay unchanged and
  green on every PR that runs them.
- The storage schema is not touched: `SCHEMA_VERSION` stays 4, no `MIGRATIONS` entry, no key rename, no change to
  `saveLocal`, `adoptText`, `idbWrite`. `js/` behaviour does not change in 1A, 1B or 1D. 1C may change `js/` only
  where it says so, and only if a measurement requires it; the default is none.
- Each PR is independent to review, merge and revert. Order: 1A, then 1B, then 1C, then 1D. 1C and 1D can swap if 1D
  ships with a `webDir` stub, but the plan assumes the order given.
- Each PR raises the version pair only if it changes a shipped web file (it should not; 1A to 1D change none).
  A PR that touches no shipped file must not bump `APP_VERSION` or `SHELL_CACHE`.
- The required status checks (`e2e (part 1 of 3)`, `(part 2 of 3)`, `(part 3 of 3)`) come from `e2e.yml`, which runs on
  `push` with `paths-ignore: ["**.md", "docs/**"]` (read from the file, 2026-12-09). GitHub skips a push only when every
  changed file matches an ignored pattern, so a push that changes any file outside `*.md` and `docs/` runs the shards,
  and a docs-only push does not, which is why #56 stayed blocked until main was merged into it. Every PR in this plan
  changes non-ignored paths (`tools/`, `package.json`, `android/`), so the shards should report. If they do not
  appear on a PR's head, the author reports that rather than calling the PR green.
- Nothing is merged by the author. Nothing is deployed. No keystore or secret is created.
- Everything below that says "measure" has not been measured. Numbers in the PRs come from runs, not from this plan.

## 1. Open questions the owner must answer before 1A merges

1. **Licence status of bundled assets (D-03).** `NOTICE.md` documents the Tanzil Quran text and the Quranpedia files. It
   does not document the fonts (Amiri, Amiri Quran, IBM Plex Sans Arabic), `hadith.json` or `adhkar.json`
   (`OFFLINE_CONTENT.md` §7). Default answer, until the owner says otherwise: a **release** staging profile fails for
   any entry whose licence status is not "documented". Question: may a personal **debug** APK, installed only on
   the owner's phone and never distributed, carry those assets while their terms are being recorded? If the answer
   is no, 1D produces a debug APK only after `NOTICE.md` records them.
2. **Package id (`appId`).** One value is needed for 1B and it cannot be changed without losing the install, and
   it matters for a possible Play release (D-02). `RELEASE_STRATEGY.md` §4 lists the form. The plan does not pick one.
3. **Build machine.** Capacitor 9 needs Android Studio 2026.1.4 or newer and Node 24 (page read 2026-12-09). Whether
   the owner builds locally or CI builds the debug APK decides how 1D is verified. The assumed answer is CI for the
   debug build (D-06: separate Android workflows) and a local install of that artifact.

## 2. Mobile 1A: deterministic asset staging and packaging validation

**Scope.** A Node script and an explicit allowlist that copy the shipped web files into `dist/mobile/www/`, plus a
validator. No Capacitor, no Android. It makes packaging reproducible and testable before any native code exists.

**Files (new).**
- `tools/mobile/allowlist.json`: one entry per file, with `path`, `class` (A shell, B content), `licence` (`documented`,
  `conditional`, `undocumented`) and `noticeRef`. File by file, never a glob (OFFLINE_CONTENT §3: a `js/*.js` glob would
  ship the two files only `prototype/index.html` uses, `js/learn-visuals.js` and `css/learn-visuals.css`).
- `tools/mobile/stage.mjs`: reads the allowlist, fails if a listed file is missing, warns on any file under `js/` or `css/`
  that is not listed, never copies a directory, writes `dist/mobile/www/` and `dist/mobile/manifest.json` (path, size,
  SHA-256 per file, plus the `APP_VERSION`, `SHELL_CACHE`, content `contentVersion`).
- `tools/mobile/validate-stage.mjs`: checks the output: every file in `index.html`'s `<script>`/`<link>` set and in
  `sw.js` `CRITICAL` is present; nothing outside the allowlist is present; none of `docs/`, `tests/`, `tools/`,
  `.agents/`, `.github/`, `prototype/`, `content/drafts/`, `content/review/`, `content/archive/`, `content/schemas/`,
  `mushaf/`, `quran/irab/`, `quran/tadabbur/`, `quran/asbab.json`, `quran/ayah-boxes.json`,
  `tests/fixtures/ayah-rects.json`, `NOTICE.md`-excluded files are present; the release profile fails on any entry whose
  licence is not `documented`.
- `tests/e2e/mobile-stage.js` (or a `tools/mobile/*.test.mjs` run by `tools/test-all.mjs`; the choice follows how
  `tools/test-all.mjs` registers suites): determinism (two runs give byte-identical output and manifest), missing
  file, unlisted `js/` file warning, forbidden path, licence gate, and a check that the staged `index.html` equals
  the repository `index.html`.
- `package.json`: scripts `mobile:stage` and `mobile:validate`. No dependency.
- `.gitignore`: add `dist/`. (Today it ignores only `node_modules` and `package-lock.json`.)
- `docs/mobile/OFFLINE_CONTENT.md` §3: link to the real files.

**Dependencies.** None. Needs the answer to open question 1 before the release profile is final.

**Acceptance criteria.**
1. `npm run mobile:stage` twice produces identical bytes (diff of both trees and manifests empty).
2. The staged tree serves the app: `python3 -m http.server` on `dist/mobile/www` and the existing smoke path
   (Today renders, a prayer is recorded, reload keeps it) pass in Playwright against that tree.
3. Every forbidden path above is absent from the output; the validator fails when one is injected.
4. No file under `js/`, `css/`, `index.html`, `sw.js`, `content/` changes in the PR (`git diff --stat` shows only
   `tools/mobile/**`, `tests/**`, `package.json`, `.gitignore`, docs).
5. Release profile fails with a clear message while any entry is `undocumented` or `conditional`.
6. Existing 49 suites pass unchanged.

**Tests.** As in the files list, plus the existing e2e shards.

**Risks.** An allowlist that goes stale when a file is added (the warning in `stage.mjs` and a CI check
on the allowlist catches it); a Windows path separator difference (the owner's machine uses `Start Hayati.bat`:
paths are normalised to `/`); the licence statuses being asserted rather than evidenced (each non-`documented`
entry points at the `NOTICE.md` line or says "none").

**Rollback.** Revert the merge commit. Nothing else depends on the tool yet.

## 3. Mobile 1B: Capacitor integration and Android project foundation

**Scope.** Pin Capacitor, generate the Android project, configure it to load the staged web directory, harden the
manifest. No plugin, no app code change.

**Files (new or changed).**
- `package.json`: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` as exact versions, chosen after the
  verification below. These are the first runtime-adjacent dependencies in the repository; the PR description says so.
- `package-lock.json`: today it is gitignored (`.gitignore`). A reproducible native build needs it committed;
  removing it from `.gitignore` for this file is part of the PR and is called out for the owner's review.
- `capacitor.config.json` (or `.ts`): `appId` (open question 2), `appName`, `webDir: "dist/mobile/www"`,
  `server.androidScheme: "https"`, `server.hostname: "localhost"`, no `server.url`, no `allowNavigation`,
  `android.webContentsDebuggingEnabled: false`, `loggingBehavior: "none"`, `includePlugins: []`.
  Every key is checked against `https://capacitorjs.com/docs/config` on the day (read 2026-12-09, not exercised).
- `android/**`: the generated project, edited: `allowBackup="false"` with data extraction rules, app label and icon
  from `icons/`, no extra permission (none), `minSdk` and `targetSdk` as Capacitor 9 and Play's current rule require
  at that time (`https://developer.android.com/google/play/requirements/target-sdk`, read 2026-12-09), `versionCode`
  and `versionName` from `RELEASE_STRATEGY.md` §4, `.gitignore` entries for Gradle output and `local.properties`.
- `tools/mobile/README.md`: the commands to stage, sync and open the project.
- No file under `js/`, `css/`, `index.html`, `sw.js`.

**Verification before writing code (done in the PR, recorded in its description).** Run `npm view @capacitor/core
version` and read the Capacitor 9 update guide and environment setup page the same day; record the exact versions,
Node, JDK, Gradle, AGP, `compileSdk`, `targetSdk`, `minSdk`, Android Studio. If any differs from
`ARCHITECTURE.md` §4, that file is corrected in the same PR. Nothing is called verified that was only read.

**Dependencies.** 1A merged (the config points at its output).

**Acceptance criteria.**
1. `npx cap sync android` completes from a clean checkout using the staged output.
2. `./gradlew assembleDebug` succeeds on the build machine named in open question 3, producing an APK.
3. `aapt dump badging` (or the Gradle merged manifest) shows: no `INTERNET` permission unless Capacitor requires it
   and is justified in the PR, no extra permissions, `allowBackup=false`, the chosen package id, the
   chosen version name and code.
4. The APK contains only files from `dist/mobile/manifest.json` plus Capacitor's own assets; the PR compares both lists.
5. `git diff --stat main` shows no change under `js/`, `css/`, `content/`, `index.html`, `sw.js`.
6. The existing 49 suites pass unchanged.

**Tests.** A script that diffs the APK's `assets/public/**` against the staging manifest; the manifest inspection
above. No device test yet (1C).

**Risks.** Dependency churn and a supply-chain surface (14 packages today, 4 paths; adding three pinned packages and
their lockfile is a deliberate expansion, called out); the generated project drifting from conventions;
the build failing in the environments that cannot run Android Studio (this document's author cannot build it);
`android/` accidentally containing a debug keystore or `local.properties`.

**Rollback.** Revert the merge commit; the web app does not depend on `android/` or on the Capacitor packages.

## 4. Mobile 1C: offline startup and platform lifecycle

**Scope.** Prove, on a device, that the packaged app starts offline and behaves across the Android lifecycle without
depending on the service worker, and record the evidence. Make the smallest change that measurements require.

**Files (new or changed).**
- `docs/mobile/MOBILE_1C_EVIDENCE.md` (new, or a section appended to `BASELINE.md`): device model, Android version,
  how it was installed, results.
- `tools/mobile/` additions: the staging profile for the app may omit the service worker registration only if
  measurement shows it harms startup; the default is to ship `sw.js` unchanged.
- `js/app.js` and/or `index.html`: changed **only** if a measured failure requires it, in a minimal and separately
  reviewable commit, with a legacy-fixture test, behind no new storage key. If no failure appears, no `js/` change.
- A Content-Security-Policy (`SECURITY_PRIVACY.md` T2) added where the WebView enforces it, with the device test
  that shows nothing the app needs is blocked. The existing page has no CSP today.
- The `window.claude` investigation (ADR 0012): a list in the PR of every reference. As of `21224ac` a search of
  `js/`, `tests/` and `tools/` finds one use, `js/app.js:445`. The packaged app asserts `window.claude` is
  undefined; nothing is deleted.

**What is measured (device or emulator, none of it measured yet).**
1. Cold start with no network: airplane mode, force-stop, launch. Today renders from local state.
2. Same with the service worker unregistered, with its installation failing, and with it active. The app must start
   in all three (D-12). Record time to first paint for each.
3. Background and foreground: a change made, the app sent to background and killed by the system
   (`adb shell am kill`), relaunched: the change is present (the page flushes on `pagehide`, `js/app.js:221-222`).
4. Rotation and a configuration change, hardware back (map to the sheet and reader behaviour), the keyboard
   with `viewport-fit=cover` insets, RTL and Arabic text.
5. Storage: that localStorage and IndexedDB survive an app restart and, as a negative test, are not copied by
   Android backup (`allowBackup=false`).
6. First launch with no network and an empty profile: no blank screen (`OFFLINE_CONTENT.md` §4).

**Dependencies.** 1B merged. A physical device (preferred) or an emulator.

**Acceptance criteria.**
1. Items 1, 3 and 6 pass on at least one device with the service worker active, unregistered and failed; any other
   result is a finding, not a pass.
2. No data is lost in item 3; the storage schema is unchanged (`SCHEMA_VERSION` 4).
3. The CSP, if added, blocks no request the app makes (device console clean) and the PR lists what it permits.
4. The `window.claude` list is complete and the assertion test passes.
5. The 49 web suites pass unchanged; if `js/` changed, a new test covers the change.

**Tests.** The device checklist above, run by hand and recorded; one scripted smoke (launch, Today renders, record a
prayer, kill, relaunch, record present) through `adb` or an Espresso flow, whichever 1D settles on.

**Risks.** The service worker behaves differently inside the WebView than in a browser (this is exactly what is being
measured); a CSP that breaks the inline `<script>` in `index.html` line 67 (the CSP needs a hash or a refactor, which
would be a `js/` change); first launch slow on low-end devices; Android killing the process before a debounced
save (`pagehide` may not fire on a kill).

**Rollback.** Revert the merge commit. If `js/` changed, the web revert and the app revert are the same commit.

## 5. Mobile 1D: Android build CI, regression tests and first debug APK

**Scope.** A workflow that builds the debug APK on relevant changes, runs the staging checks and the manifest
inspection, uploads the artifact, and the first installable debug build.

**Files (new).**
- `.github/workflows/android-debug.yml`: triggers on `workflow_dispatch` and on pull requests that change `android/**`,
  `tools/mobile/**`, `capacitor.config.*`, or any file in the staged allowlist; `permissions: contents: read`; steps:
  checkout, Node (the version the 1B record states), JDK and Gradle as 1B recorded, `npm ci`, `npm run mobile:stage`,
  `npm run mobile:validate`, `npx cap sync android`, `./gradlew assembleDebug`, manifest inspection, APK-vs-manifest diff,
  size report, `actions/upload-artifact` of the debug APK. Actions pinned by version.
- `tools/mobile/inspect-apk.mjs` (or a shell script): the checks from 1B acceptance 3 and 4 as code.
- `docs/mobile/BASELINE.md`: the APK size, build time and the measurements of 1C replace "not measured".
- `docs/SKILLS_USAGE.md`: one row for `hayati-native-mobile`.

**Dependencies.** 1A, 1B; 1C for the device evidence (the APK is built before 1C and re-built after it).

**Constraints.** The workflow is not added to the required status checks of ruleset 29006222 (ADR 0013). No release
key, keystore, secret or signing step. The artifact is a debug build signed with the throwaway debug key and
is labelled as such in its filename. Artifacts have a short retention, set explicitly.

**Acceptance criteria.**
1. The workflow runs green on its own PR and produces a debug APK artifact.
2. The APK passes the inspection from 1B; its `assets/public` list equals the staging manifest.
3. The 49 web suites pass unchanged (the required `e2e` shards report on this PR because it changes non-ignored paths).
4. The workflow log and artifact contain no secret or keystore; the workflow has no `secrets.*` reference.
5. The first APK is installed on the owner's device and the 1C checklist items 1, 3 and 6 pass; this is a manual
   step the owner approves ("to install the first debug build on their own phone", `MOBILE_ROADMAP.md` Mobile 1).
6. APK size is recorded as a measurement and compared to the estimate in `OFFLINE_CONTENT.md` §2 (an estimate of 3 to
   4 MB compressed, flagged there as unmeasured); if it differs, the estimate is corrected.

**Tests.** The workflow itself, the inspection script, the staging tests, the 49 suites, the 1C checklist on the
installed build.

**Risks.** CI minutes and Gradle cache cost; a runner image change breaking the build (pin the image version);
the Android SDK licence acceptance step; a workflow that becomes a required check by accident; a debug APK being
mistaken for a release (name and label).

**Rollback.** Revert the merge commit; delete the artifact; uninstall the debug APK. Web deploy and the e2e workflow
are not touched.

## 6. What Mobile 1 leaves for later

No widget, notification, plugin, storage change, UI change, new route, SQLite or release signing. Those are Mobiles
2 to 9. The history rewrite (D-10) is independent of every PR above.

## 7. Self-review

This plan is a self-review by its author; no independent review has been done. Items that rest on recall rather than
on a source read on 2026-12-09 are marked unmeasured or "to verify in 1B".
