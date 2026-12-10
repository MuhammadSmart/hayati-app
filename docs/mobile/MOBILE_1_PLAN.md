# Mobile 1 implementation plan

Prepared 2026-12-09 against `main` `e601acabce85236c314a8449b9b5ed53cc3c92d2` (`APP_VERSION` `2026-12-09.10`,
`SHELL_CACHE` `hayati-shell-v98`). Planning only. No Capacitor package, no `android/` project, no workflow and no code is
added by this document. The owner asked for four pull requests (1A to 1D). Owner decisions D-01, D-02, D-03, D-06, D-07,
D-11, D-12 apply, plus the ten decisions in section 1.

This revision folds in `MOBILE_1_DECISIONS.md` (the owner's answers of 2026-12-09) and resolves the two contradictions
the consolidation review found: signing across successive test builds (section 1.2) and process death inside the save
window (section 1.3).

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

## 1. The owner's decisions, and the two contradictions they exposed

### 1.1 The ten decisions, and where each one binds

His answers to the three questions revision 1 left open, plus seven constraints he added in the same message
(`MOBILE_1_DECISIONS.md` holds the record of that message; this table is the authoritative copy).

| # | decision | binds |
|---|---|---|
| 1 | Application id `com.muhammadsmart.hayati`, final unless he changes it | 1B: Capacitor config, generated Android project, manifest inspection; `RELEASE_STRATEGY.md` §4 |
| 2 | Display name «حياتي» in Arabic, «Hayati» in English | 1B: `appName` and the Android app label |
| 3 | The debug APK is built by GitHub Actions | 1D: the workflow is the only place a debug APK is produced |
| 4 | Release signing stays local, under his control. No keystore, key or signing secret in the repository or in CI | 1B, 1D |
| 5 | One consistent signing identity across successive test APKs, so build N+1 installs over build N with the user's data intact | 1B, 1D; resolved in section 1.2 |
| 6 | A publicly accessible Actions artifact counts as distribution. No asset with unresolved terms in it | 1A staging profile, 1D upload; section 1.4 |
| 7 | Capacitor: the latest stable, verified on the day, never a prerelease | 1B verification step |
| 8 | The packaged app keeps the online functionality it has today, each online path listed with the code path that needs it. A blanket "no INTERNET permission" is not acceptable if it removes a working feature | 1B manifest rule |
| 9 | Process death inside the debounced save window is tested, not only a clean background transition | 1C; resolved in section 1.3 |
| 10 | Storage schema 4 preserved throughout Mobile 1: no migration, no bump, no new storage key | all four PRs |

### 1.2 The signing contradiction, resolved

**The contradiction.** 1D as first written said the debug APK is "signed with the throwaway debug key" and uploaded.
Decision 4 says no keystore, key or signing secret in the repository or in CI. Decision 5 says successive test APKs share
one signing identity. Android's default debug key is generated per machine at `~/.android/debug.keystore`; a GitHub
runner starts empty, so `./gradlew assembleDebug` on CI generates a fresh key on every run. Two CI runs therefore produce
two different signing identities, the second install fails (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) and the only way to
install it is to uninstall first, which deletes the app's data. That is exactly what decision 5 forbids, and the only way
to give CI a stable key is to hand CI the key, which decision 4 forbids.

**The resolution, and it is the one consistent with both rules.** The workflow builds the APK and uploads it **unsigned**:
`./gradlew assembleDebug`, then the `META-INF/*.RSA`, `*.SF` and `*.MF` entries are removed from the APK so it cannot be
installed as it comes out of CI. He signs it on his own machine, with one key he keeps outside the repository
(`apksigner sign --ks <his key> --out hayati-debug.apk app-debug-unsigned.apk`), and installs that. The identity is stable
because it is one key on one machine, no key material goes to CI, and the artifact anyone can download is not an
installable app.

What that costs, stated so it is a choice and not a surprise: the artifact is one manual signing step away from
installable; the 1C checklist installs the locally signed file, so its "installed how" line records the signing command
without the key path; and the install-over-previous test (build N, then build N+1 over it, stored data intact) is a manual
step on his phone.

**The alternative, if he wants a CI-signed APK:** one repository secret holding the debug keystore, read only by the debug
workflow. That is an exception to decision 4 as he wrote it and needs his explicit word; this plan does not do it by
default, and 1D does not add a `secrets.*` reference.

**The machine check for decision 5**, in 1D's inspection script: `apksigner verify --print-certs` on the signed APK, and
the certificate SHA-256 recorded in `docs/mobile/BASELINE.md` next to the build. Two consecutive builds must print the
same value. A build whose value differs from the recorded one fails the check, and that is the whole of the enforcement.

### 1.3 The process-death contradiction, resolved

**What the code does today** (`js/app.js`, read at `e601aca`): `put()` applies a change to memory, renders it, and writes
after 500 ms (`flushTimer = setTimeout(flush, 500)`), or immediately if the document is already hidden. `flushOnHide()`
runs on `visibilitychange` and `pagehide` and, in local mode, reaches the synchronous `saveLocal()` before its first
`await`, so a page that is hidden or unloaded does flush. A write that fails calls `restoreFromStorage()` and shows a
toast, so a failed save is rolled back on screen. The only save feedback in the app is that failure toast; there is no
"saved" indicator to be wrong.

**The contradiction.** The plan said the last committed state must return, and the code comment says the screen never
shows a change that is not stored. Both are true of a failed write and of a clean background transition, and neither is
true of a process killed inside the 500 ms window: `pagehide` does not fire on a SIGKILL (`adb shell am kill`, a
low-memory kill), the pending change was already on screen, and it is gone on relaunch. Testing "the last committed
state" would pass while a change the user saw disappear is lost, which is the thing decision 9 exists to catch.

**The resolution: three states, one promise each.**

| state | what it means | what Mobile 1 promises |
|---|---|---|
| pending | in memory, on screen, not yet written (up to 500 ms) | may be lost if the process is killed inside the window. Not promised, but measured |
| committed | written to localStorage or IndexedDB | survives a kill, a crash and a restart. No partial write, no corrupt store, no schema change |
| rolled back | a write failed, the screen was restored from storage | the screen matches storage; the existing toast and `restoreFromStorage()` path, unchanged |

The 1C checklist case kills the process inside the window and records: how many changes were pending, which ones came
back, whether the store was intact (`SCHEMA_VERSION` 4, no partial document), and the measured window length on the
device. "No data lost" is then a statement about the committed state only, and the plan says so instead of implying
more.

**The decision this leaves open, with a recommendation.** If the measurement shows a person would notice the loss (make a
change, get killed within half a second, come back to the old value), the smallest fix is to call `flush()` immediately on
`put()` in the packaged app, where there is no bfcache to protect, or to shorten the timer there; both are `js/` changes,
both keep schema 4, and both belong to 1C's "smallest change a measurement requires". Recommendation: do not change `js/`
before the measurement, and do not claim the window is safe before it. If he wants the guarantee to be "a change on
screen is always stored", that is a `js/` change in 1C and it is his call, not the plan's.

### 1.4 Licensing: what is documented, what is not, and the fail-closed rule

The record is `NOTICE.md` (last updated 2026-12-09) and `OFFLINE_CONTENT.md` §7. Nothing here re-reads a licence page; it
records what the repository says, and the packaging rule that follows.

| asset | in `NOTICE.md` | status for a packaged app |
|---|---|---|
| Quran text (Tanzil), tafsir (QuranEnc `arabic_moyassar`) | yes: §3 for the text, §4 for the tafsir with its conditions quoted | documented; attribution and verbatim rule must reach the about screen |
| `quran/irab`, `quran/asbab.json`, `quran/tadabbur` (Quranpedia) | yes, summarised (§4) | documented; not bundled in Mobile 1 anyway |
| `mushaf/*.png` | the Complex statement plus Quran Foundation's conditional reply (§2) | **conditional**: not packaged until the Developer Console account is confirmed and the credit line exists |
| Amiri, Amiri Quran, IBM Plex Sans Arabic (`css/fonts.css`, `fonts/`) | **not recorded**; no font licence file in `fonts/` | **undocumented** |
| `hadith.json`, `adhkar.json` | **not recorded**; the files name their sources inside | **undocumented** |
| `reflection.json`, `content/` | project-authored; `content/video-policy.json` governs clips | project-owned |
| recitation audio (`everyayah.com`) | not recorded | **blocked** (D-04); Mobile 1 ships no download feature |
| the repository's own code | no `LICENSE` file exists | undecided: an APK given to anyone else carries code with no stated licence. A personal install is not affected |

**The fail-closed rule, as code, not as a paragraph.** Every entry in `tools/mobile/allowlist.json` carries a `licence`
field (`documented`, `conditional`, `undocumented`) and a `noticeRef` pointing at the `NOTICE.md` line or the word
`none`. `tools/mobile/validate-stage.mjs` refuses:

- a **release** entry whose status is not `documented` or `project`;
- an **upload** entry (the debug APK workflow, decision 6) whose status is not `documented` or `project`, so
  `conditional` assets are refused there too: a public artifact is distribution, and "conditional" is not a licence;
- a **local** entry whose status is `undocumented`. Only `local`, which never leaves his machine, may carry a
  `conditional` asset;
- any entry whose `noticeRef` is `none` in the release profile.

Implemented as three profiles in `tools/mobile/allowlist.json`: `local` (`project`, `documented`, `conditional`),
`upload` and `release` (`project`, `documented`). The debug workflow therefore stages only documented entries until
`NOTICE.md` records the fonts, `hadith.json` and `adhkar.json`.

So the answer to revision 1's open question 1 is no: the first debug APK does not carry undocumented assets, because it
is uploaded to Actions and a public artifact counts as distribution. When `NOTICE.md` records a family or a dataset, its
status changes in the allowlist and the gate opens for it, one entry at a time.

What is still owed to him, in one place: the three font families, `hadith.json`, `adhkar.json`, the mushaf artwork and
the recitation audio. Mobile 1 does not block on them beyond the gate above; Mobile 5 and later do.

**10 December 2026: `hadith.json` and `adhkar.json` ship under `owner-accepted`.** The fail-closed rule above is
unchanged: `undocumented` is still refused by every profile, an entry still has to name a licence the profile allows, and
an entry whose licence points at a notice still has to name the `NOTICE.md §...` it rests on. What changed is the licence
of two files, not the rule. No rights holder ever stated terms for either (tracker rows 6 and 7); the owner was shown that
and the Play distribution risk, and decided they go back into the package: «مش هنستناه يرد رجعهم تاني». They now carry
`owner-accepted`, a class that exists for exactly this: the terms are open, the owner accepted them knowingly, and the
notice it points at (NOTICE.md §9) carries the date and his words. Nothing was deleted to make this work.

## 2. Mobile 1A: deterministic asset staging and packaging validation

**Scope.** A Node script and an explicit allowlist that copy the shipped web files into `dist/mobile/www/`, plus a
validator and the licence gate. No Capacitor, no Android, no workflow. It makes packaging reproducible and testable before
any native code exists, and it is the only PR of the four that can merge with no owner input outstanding.

**Files (new).**
- `tools/mobile/allowlist.json`: one entry per file, with `path`, `class` (A shell, B content), `licence` (`documented`,
  `conditional`, `undocumented`) and `noticeRef`. File by file, never a glob (`OFFLINE_CONTENT.md` §3: a `js/*.js` glob
  would ship the two files only `prototype/index.html` uses, `js/learn-visuals.js` and `css/learn-visuals.css`).
- `tools/mobile/stage.mjs`: reads the allowlist, fails if a listed file is missing, warns on any file under `js/` or `css/`
  that is not listed, never copies a directory, writes `dist/mobile/www/` and `dist/mobile/manifest.json` (path, size,
  SHA-256 per file, plus `APP_VERSION`, `SHELL_CACHE`, content `contentVersion`).
- `tools/mobile/validate-stage.mjs`: checks the output. Every file in `index.html`'s `<script>`/`<link>` set and in
  `sw.js` `CRITICAL` is present; nothing outside the allowlist is present; none of `docs/`, `tests/`, `tools/`,
  `.agents/`, `.github/`, `prototype/`, `content/drafts/`, `content/review/`, `content/archive/`, `content/schemas/`,
  `mushaf/`, `quran/irab/`, `quran/tadabbur/`, `quran/asbab.json`, `quran/ayah-boxes.json`,
  `tests/fixtures/ayah-rects.json` is present; the licence gate of section 1.4 holds for the profile it was asked to
  validate.
- `tests/e2e/mobile-stage.js` (or a `tools/mobile/*.test.mjs` run by `tools/test-all.mjs`; the choice follows how
  `tools/test-all.mjs` registers suites): determinism, missing file, unlisted `js/` file warning, forbidden path,
  licence gate for both profiles, and a check that the staged `index.html` equals the repository `index.html`.
- `package.json`: scripts `mobile:stage` and `mobile:validate`. No dependency.
- `.gitignore`: add `dist/`.
- `docs/mobile/OFFLINE_CONTENT.md` §3: link to the real files.

**Exact scope boundaries, so the review has a line to hold.** 1A adds five files and edits two (`package.json`,
`.gitignore`) plus one docs section. It does not add a dependency, does not touch `js/`, `css/`, `index.html`, `sw.js`,
`content/` or `fonts/`, does not decide which assets are legal (it encodes what `NOTICE.md` already says), and does not
create a Capacitor config. If a review finds a sixth new file or a dependency in the diff, the scope has slipped.

**Dependencies.** None. The licence statuses come from `NOTICE.md` as it stands.

**Acceptance criteria.**
1. `npm run mobile:stage` twice produces identical bytes (diff of both trees and manifests empty).
2. The staged tree serves the app: `python3 -m http.server` on `dist/mobile/www`, and the existing smoke path (Today
   renders, a prayer is recorded, reload keeps it) passes in Playwright against that tree.
3. Every forbidden path above is absent from the output, and the validator fails when one is injected.
4. The licence gate fails a release profile while any entry is `conditional` or `undocumented`, and fails a debug profile
   whose artifact is marked for upload while any entry is `undocumented`. Both failures are covered by a test.
5. No file under `js/`, `css/`, `index.html`, `sw.js`, `content/` changes in the PR (`git diff --stat` shows only
   `tools/mobile/**`, `tests/**`, `package.json`, `.gitignore`, docs).
6. The existing 49 suites pass unchanged, and the three required shards report on the PR head.

**Tests.** As in the files list, plus the existing e2e shards.

**Risks.** An allowlist that goes stale when a file is added (the warning in `stage.mjs`, plus a test that walks `js/`
and `css/` and compares against the list); a Windows path separator difference (his machine runs `Start Hayati.bat`:
paths are normalised to `/`); a licence status asserted rather than evidenced (each non-`documented` entry points at the
`NOTICE.md` line or says `none`).

**Rollback.** Revert the merge commit. Nothing else depends on the tool yet.

## 3. Mobile 1B: Capacitor integration and Android project foundation

**Scope.** Pin Capacitor, generate the Android project, configure it to load the staged web directory, harden the
manifest. No plugin, no app code change.

**Files (new or changed).**
- `package.json`: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` as exact versions, chosen after the
  verification below. These are the first runtime-adjacent dependencies in the repository; the PR description says so.
- `package-lock.json`: today it is gitignored (`.gitignore`). A reproducible native build needs it committed;
  removing it from `.gitignore` for this file is part of the PR and is called out for the owner's review.
- `capacitor.config.json`: `appId: "com.muhammadsmart.hayati"` (decision 1, final), `appName: "حياتي"` (decision 2),
  `webDir: "dist/mobile/www"`, `server.androidScheme: "https"`, `server.hostname: "localhost"`, no `server.url`, no
  `allowNavigation`, `android.webContentsDebuggingEnabled: false`, `loggingBehavior: "none"`, `includePlugins: []`.
  Every key is checked against `https://capacitorjs.com/docs/config` on the day.
- `android/**`: the generated project, edited: `allowBackup="false"` with data extraction rules, app label «حياتي» and
  icon from `icons/`, `minSdk` and `targetSdk` as Capacitor's current stable and Play's current rule require at that
  time (`https://developer.android.com/google/play/requirements/target-sdk`, read on the day), `versionCode` and
  `versionName` from `RELEASE_STRATEGY.md` §4, `.gitignore` entries for Gradle output and `local.properties`.
- `tools/mobile/README.md`: the commands to stage, sync, open the project, and sign locally (section 1.2).
- No file under `js/`, `css/`, `index.html`, `sw.js`.

**The manifest rule (decision 8).** The network permission is decided from the code, not from a slogan. The PR lists every
online path the web app uses today with the file and line that needs it (recitation audio from `everyayah.com`, the
Quranpedia content fetch, any CDN font, the content validator's fetch, the external links the app opens) and either keeps
`INTERNET` with that list, or, if a narrower configuration is possible, keeps every path working and says how. Removing a
working feature to avoid a permission is a regression, not a hardening.

**Verification before writing code (done in the PR, recorded in its description).** Run `npm view @capacitor/core
version` and read the current stable documentation the same day (decision 7: latest stable, never a prerelease); record
the exact versions, Node, JDK, Gradle, AGP, `compileSdk`, `targetSdk`, `minSdk`, Android Studio. If any differs from
`ARCHITECTURE.md` §4, that file is corrected in the same PR. Nothing is called verified that was only read.

**Dependencies.** 1A merged (the config points at its output).

**Acceptance criteria.**
1. `npx cap sync android` completes from a clean checkout using the staged output.
2. `./gradlew assembleDebug` succeeds on the build machine, producing an APK.
3. `aapt dump badging` (or the merged manifest) shows: the chosen package id, the label «حياتي», `allowBackup=false`, the
   chosen version name and code, and a permission list that matches the decision-8 list exactly (no permission without a
   named path).
4. The APK contains only files from `dist/mobile/manifest.json` plus Capacitor's own assets; the PR compares both lists.
5. `git diff --stat main` shows no change under `js/`, `css/`, `content/`, `index.html`, `sw.js`.
6. The existing 49 suites pass unchanged.

**Tests.** A script that diffs the APK's `assets/public/**` against the staging manifest; the manifest inspection above.
No device test yet (1C).

**Risks.** Dependency churn and a supply-chain surface (adding three pinned packages and a committed lockfile is a
deliberate expansion, called out); the generated project drifting from conventions; the build failing where Android
Studio cannot run (this document's author cannot build it); `android/` accidentally containing a debug keystore or
`local.properties`.

**Rollback.** Revert the merge commit; the web app does not depend on `android/` or on the Capacitor packages.

## 4. Mobile 1C: offline startup and platform lifecycle

**Scope.** Prove, on a device, that the packaged app starts offline and behaves across the Android lifecycle without
depending on the service worker, and record the evidence. Make the smallest change that measurements require.

**Files (new or changed).**
- `docs/mobile/MOBILE_1C_EVIDENCE.md` (new, or a section appended to `BASELINE.md`): device model, Android version, how
  it was installed and signed, results, and the measured save window.
- `tools/mobile/` additions: the staging profile for the app may omit the service worker registration only if
  measurement shows it harms startup; the default is to ship `sw.js` unchanged.
- `js/app.js` and/or `index.html`: changed **only** if a measured failure requires it, in a minimal and separately
  reviewable commit, with a legacy-fixture test, behind no new storage key. If no failure appears, no `js/` change.
- A Content-Security-Policy (`SECURITY_PRIVACY.md` T2) added where the WebView enforces it, with the device test that
  shows nothing the app needs is blocked. The existing page has no CSP today.
- The `window.claude` investigation (ADR 0012): a list in the PR of every reference. As of `e601aca` a search of `js/`,
  `tests/` and `tools/` finds one use, `js/app.js:445`. The packaged app asserts `window.claude` is undefined; nothing is
  deleted.

**What is measured (device or emulator, none of it measured yet).**
1. Cold start with no network: airplane mode, force-stop, launch. Today renders from local state.
2. Same with the service worker unregistered, with its installation failing, and with it active. The app must start
   in all three (D-12). Record time to first paint for each.
3. **Process death inside the save window (decision 9, section 1.3).** Three cases, each recorded:
   (a) a change, then a clean background transition (`am kill` after `onPause`), relaunch: the change is present, because
   `flushOnHide` reached storage;
   (b) a change, then a SIGKILL inside the 500 ms window (`am kill` immediately after the tap, no pause), relaunch: the
   store is intact, the last committed state returns, and the pending change is recorded as lost or present;
   (c) a change, then a kill during a large write, relaunch: no partial document, no corrupt store, `SCHEMA_VERSION` 4.
   Record the measured window on the device, and whether a person could notice the loss.
4. Rotation and a configuration change, hardware back (map to the sheet and reader behaviour), the keyboard with
   `viewport-fit=cover` insets, RTL and Arabic text.
5. Storage: that localStorage and IndexedDB survive an app restart and, as a negative test, are not copied by Android
   backup (`allowBackup=false`).
6. First launch with no network and an empty profile: no blank screen (`OFFLINE_CONTENT.md` §4).

**Dependencies.** 1B merged. A physical device (preferred) or an emulator.

**Acceptance criteria.**
1. Items 1, 2 and 6 pass on at least one device with the service worker active, unregistered and failed; any other
   result is a finding, not a pass.
2. Item 3 passes in the sense of section 1.3: the committed state always returns, nothing is corrupted or partial, and
   the pending-state loss is measured and written down. A run that loses a committed change fails.
3. The CSP, if added, blocks no request the app makes (device console clean) and the PR lists what it permits.
4. The `window.claude` list is complete and the assertion test passes.
5. The 49 web suites pass unchanged; if `js/` changed, a new test covers the change and `SCHEMA_VERSION` is still 4.

**Tests.** The device checklist above, run by hand and recorded; one scripted smoke (launch, Today renders, record a
prayer, kill, relaunch, record present) through `adb` or an Espresso flow, whichever 1D settles on.

**Risks.** The service worker behaves differently inside the WebView than in a browser (this is what is being measured);
a CSP that breaks the inline `<script>` in `index.html` line 67 (the CSP needs a hash or a refactor, which would be a
`js/` change); first launch slow on low-end devices; Android killing the process before the debounced save, which is
item 3 and is measured rather than assumed away.

**Rollback.** Revert the merge commit. If `js/` changed, the web revert and the app revert are the same commit.

## 5. Mobile 1D: Android build CI, regression tests and first debug APK

**Scope.** A workflow that builds the debug APK on relevant changes, runs the staging checks and the manifest
inspection, uploads the artifact, and the first installable debug build (installable after he signs it, section 1.2).

**Files (new).**
- `.github/workflows/android-debug.yml`: triggers on `workflow_dispatch` and on pull requests that change `android/**`,
  `tools/mobile/**`, `capacitor.config.*`, or any file in the staged allowlist; `permissions: contents: read`; steps:
  checkout, Node (the version the 1B record states), JDK and Gradle as 1B recorded, `npm ci`, `npm run mobile:stage`,
  `npm run mobile:validate`, `npx cap sync android`, `./gradlew assembleDebug`, strip the signature (section 1.2),
  manifest inspection, APK-vs-manifest diff, size report, `actions/upload-artifact`. Actions pinned by version.
- `tools/mobile/inspect-apk.mjs` (or a shell script): the checks from 1B acceptance 3 and 4 as code, plus
  `apksigner verify --print-certs` on a locally signed APK and the certificate SHA-256 comparison of section 1.2.
- `docs/mobile/BASELINE.md`: the APK size, build time, the signing certificate SHA-256 and the measurements of 1C replace
  "not measured".
- `docs/SKILLS_USAGE.md`: one row for `hayati-native-mobile`.

**Dependencies.** 1A, 1B; 1C for the device evidence (the APK is built before 1C and re-built after it).

**Constraints.** The workflow is not added to the required status checks of ruleset 29006222 (ADR 0013). No release
key, keystore, secret or signing step, and no `secrets.*` reference (decision 4). The uploaded artifact is unsigned and
labelled as such in its filename; the signed copy he installs stays on his machine. Artifacts have a short retention,
set explicitly. The artifact contains only `documented` assets until `NOTICE.md` says otherwise (decision 6, section 1.4).

**Acceptance criteria.**
1. The workflow runs green on its own PR and produces an APK artifact, and `apksigner verify` on that artifact reports it
   as not signed.
2. The APK passes the inspection from 1B; its `assets/public` list equals the staging manifest; no `undocumented` asset
   is in it.
3. The 49 web suites pass unchanged (the required `e2e` shards report on this PR because it changes non-ignored paths).
4. The workflow log and artifact contain no secret or keystore; the workflow has no `secrets.*` reference.
5. He signs the artifact with his key, installs it on his device, and the 1C checklist items 1, 3 and 6 pass on it; the
   certificate SHA-256 is recorded, and a second build prints the same value (decision 5). This is the manual step he
   approves.
6. APK size is recorded as a measurement and compared to the estimate in `OFFLINE_CONTENT.md` §2 (3 to 4 MB compressed,
   flagged there as unmeasured); if it differs, the estimate is corrected.

**Tests.** The workflow itself, the inspection script, the staging tests, the 49 suites, the 1C checklist on the
installed build.

**Risks.** CI minutes and Gradle cache cost; a runner image change breaking the build (pin the image version); the Android
SDK licence acceptance step; a workflow that becomes a required check by accident; an unsigned artifact mistaken for an
installable build (name and label).

**Rollback.** Revert the merge commit; delete the artifact; uninstall the debug APK. Web deploy and the e2e workflow
are not touched.

## 6. What Mobile 1 leaves for later

No widget, notification, plugin, storage change, UI change, new route, SQLite or release signing. Those are Mobiles
2 to 9. The history rewrite (D-10) is independent of every PR above.

## 7. Self-review

This plan is a self-review by its author; no independent review has been done. Items that rest on recall rather than
on a source read on 2026-12-09 are marked unmeasured or "to verify in 1B". The signing resolution (1.2), the process-death
resolution (1.3) and the licence gate (1.4) were written against the code and `NOTICE.md` as they stand at `e601aca`, and
each of them needs a second pair of eyes before 1A starts.
