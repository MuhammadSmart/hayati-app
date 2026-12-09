# Test strategy

The web test net is the reason this project can be changed at all: 49 Playwright suites plus a content
validator, three CI shards, and a change map that decides which suites a diff needs. Mobile must add
layers without weakening that net, and it must not pretend that a browser test proves an Android
behaviour.

## 1. What exists today, measured

| Thing | Fact | Evidence |
|---|---|---|
| Suites | 49 files in `tests/e2e/` plus `lib.js` | `ls tests/e2e/*.js` |
| Runner | `node tools/test-all.mjs`, parallel, retry once on failure, exit 1 if anything stays red | `tools/test-all.mjs` header |
| Sharding | `--shard k/3`, split by measured seconds per suite | `tools/test-all.mjs` `SECS` table, `.github/workflows/e2e.yml` |
| Change map | `--changed` maps changed files to suites; an unmapped new `js/` or `css/` file runs everything | `tools/test-all.mjs` `MAP` |
| Browser | system Chrome through `playwright-core`; `CHROME_PATH=/usr/bin/google-chrome` in CI | `package.json` devDependencies, `e2e.yml` |
| Data | synthetic fixtures only (`tests/fixtures/`), never real data | `AGENTS.md` rule 6 |
| Accessibility | axe-core on 10 routes, light and dark, 0 critical/serious | `tests/e2e/axe.js` |
| Content | `npm run content:validate` must print `content OK`; `node tools/games/verify.mjs` must print `games OK` | `AGENTS.md` "Commands" |
| Visual | a screenshot harness exists, no automated diff baselines | `tests/visual/shots.js`; `docs/EVALUATION.md` "No automated visual regression" |
| What CI runs on a docs-only change | nothing: `e2e.yml` has `paths-ignore: ["**.md", "docs/**"]` and `content-validation.yml` triggers only on `content/**` and `tools/content/**` | the two workflow files |
| Reproducibility | no lockfile by design (`.gitignore` excludes `package-lock.json`), so `npm install` resolves `^` ranges | `package.json`, `.gitignore` |

The last two rows are the honest weak points and both get worse with a native build. A mobile pipeline
that installs Capacitor, Gradle and an Android SDK without pinned versions is not reproducible, and a
test result that cannot be reproduced is not evidence.

## 2. The layered model

| Layer | What it proves | Tool | Runs where |
|---|---|---|---|
| L0 domain unit | the rule engines: prayer times, Quran ranges, plan tidying, projections, content eligibility | Node, the existing guarded `require()` pattern (`js/quran-plan.js:16`) | every push |
| L1 adapter contract | each `HayatiPlatform` capability behaves the same on web and native, and an absent capability degrades | Node plus a fake | every push |
| L2 storage and migration | no data loss across every failure mode in `STORAGE_MIGRATION.md` §5 | Playwright (web adapter), Node (hostile corpus), instrumentation (native) | every push, plus a nightly device run |
| L3 web E2E | the app as it ships, all 49 suites | Playwright, unchanged | every push |
| L4 native E2E | the installed app: launch, navigate, record, background, kill, restart | Android instrumentation and/or Maestro | every Android PR |
| L5 visual | layout inside the WebView at real densities | screenshot compare against baselines | nightly |
| L6 accessibility | TalkBack order, labels, contrast inside the WebView | axe in WebView plus a manual TalkBack script | each UX PR, manual on device |
| L7 offline and lifecycle | cold start offline, download interruption, process death, reboot | instrumentation plus a device script | each phase |
| L8 permissions | granted, denied, permanently denied, revoked later | instrumentation | each permission-bearing PR |
| L9 security | CSP enforced, bridge surface, debug flags absent from release | a release-APK inspection script | every release build |
| L10 performance | cold start, warm start, memory, APK size, battery | Macrobenchmark and a size report | every release build |

## 3. Tool evaluation for L4

| Tool | Strength for this app | Weakness | Verdict |
|---|---|---|---|
| AndroidX Test with Espresso and UIAutomator | first-class WebView interaction through `Espresso-Web` and `evaluateJavascript`; runs in the same Gradle build; no extra runtime on the device | verbose; every flow is Kotlin/Java; needs an emulator or device farm | **recommended primary** |
| Maestro | declarative YAML flows, quick to write, good at "tap, type, assert visible" | its ability to reach into WebView content must be proven with a spike before it is relied on for in-app assertions; a YAML suite that only sees the shell would pass while the app is broken | **recommended for smoke flows only, after a spike** |
| Appium | the only realistic single driver for Android and iOS later | heaviest setup; slowest feedback; a second runtime (Node) beside Gradle | deferred to Mobile 10, when iOS exists |
| Manual device scripts | catches what no automation does here: real keyboard, real Arabic shaping, real TalkBack | not repeatable evidence on its own | required alongside, not instead |

Recommendation: Espresso plus UIAutomator for the assertions that matter (data survives, records land,
back order is right), Maestro only if the spike shows it can see the app's own content, Appium not
before iOS.

## 4. Test matrix

| Axis | Values | Why it is in the matrix |
|---|---|---|
| Android version | 8.0 (API 26, the Capacitor minimum), 10 (29), 12 (31), 13 (33), 14 (34), 15 (35), 16 (36), 17 (37) | permission changes at 33, exact alarms at 31 and 34, page size at 35, target API at 36/37 |
| Device family | Pixel (stock), Samsung (One UI: different keyboard, different background limits) | the owner's own phone is likely a Samsung; One UI changes notification and battery behaviour |
| Device type | physical and emulator | storage eviction, Doze and biometrics are not emulator behaviours |
| Memory | a 2 GB device or an emulator with 2 GB | the WebView plus a 2,631-line script is the risk |
| Screen | 360x640, 390x844, 412x915, 480x1000, a foldable (unfolded and folded), a 10" tablet | `css/app.css` breakpoints at 600, 761, 900, 1100 px |
| Language and direction | Arabic RTL, English LTR | every string is doubled; widgets and notifications are new surfaces |
| Theme | light, dark, system | `prefers-color-scheme` plus `data-theme` |
| Network | online, offline, flaky, slow 3G | first launch offline is a hard requirement |
| Permissions | granted, denied, denied permanently, revoked after grant | notification, location, camera, usage access, health |
| Lifecycle | cold start, warm start, background, process death, reboot, upgrade over the previous version | data must survive all six |
| Time | timezone change, date rollover at midnight, DST, Hijri month boundary | prayer times and the day key are time-dependent; `tests/e2e/phase6.js` and `phase7.js` already cover dates on the web |
| Battery | default optimization, restricted, unrestricted | notification timing and background audio |
| Notifications | allowed, blocked at the app level, blocked at the channel level, Do Not Disturb | a blocked notification must not break anything |

## 5. Performance targets and the baselines they are measured against

**Measured today (web, lab, Chrome mobile emulation, gzip like GitHub Pages).** These are the only
numbers in this document that exist:

| Metric | Value | Date and source |
|---|---|---|
| Lighthouse performance | 0.89 to 0.90 | `docs/TEST_REPORT.md`, after the fonts fix, commit "Load web fonts after first screen" |
| LCP | 2.3 s (target 2.5 s met) | same |
| FCP | 2.0 s | same |
| TBT | 300 to 320 ms | same |
| CLS | 0.06, from the font swap | same |
| Lighthouse performance, later run | 0.92, LCP 2.21 s, TBT 255 ms, CLS 0.07 | `docs/EVALUATION.md` (2.1, 2026-12-04) |
| Test suite wall time | ~115 s for the slowest suite (`insights`), 49 suites in three shards | `tools/test-all.mjs` `SECS` |

These are 2026-12-04 values on a desktop CPU with simulated throttling. They are a starting point, not
an Android measurement, and the app has grown since (Explore, Learn, games, insights, reflection).

**Proposed targets for the Android app.** Proposed, not measured. Each one names the phase that
measures it and the tool.

| Metric | Target | Rationale | Phase |
|---|---|---|---|
| Cold start to first content on a mid-range device | ≤ 2.5 s p75 | the WebView has to parse ~1.4 MB of JS; the web LCP is 2.3 s with throttling | 1 |
| Warm start (process alive) | ≤ 1.0 s | nothing is re-fetched | 1 |
| Tap to visible response | ≤ 100 ms p95 | the whole app re-renders per change (`render()`), so this is the number that would expose a problem | 3 |
| Memory (PSS) after 5 minutes of use | ≤ 250 MB | a WebView plus a mushaf page image set | 3 |
| APK download size | ≤ 15 MB | class A + B estimated at 3 to 4 MB compressed plus the Capacitor runtime | 1 |
| Installed size before downloads | ≤ 45 MB | install size is what a person notices | 1 |
| Battery, idle with notifications on | ≤ 1% per 24 h | one alarm per prayer, no polling | 5 |
| Offline availability of the core | 100% of Today, Worship, Quran text, Explore, Learn, games | the product is local-first | 1 |
| Crash-free sessions | 100% in the owner's own use | there is no crash reporting by design, so this is a manual observation | every phase |

No number in the second table may be copied into a report as a result. `docs/mobile/BASELINE.md`
records which measurements exist and which do not.

## 6. What each phase must add

| Phase | New tests |
|---|---|
| Mobile 1 | staging allowlist test (nothing extra staged, bytes identical), APK manifest inspection, cold start offline on device, Espresso smoke: launch, Today, record a prayer, kill, relaunch, the record is there, CSP enforcement test |
| Mobile 2 | adapter contract, migration suite from `STORAGE_MIGRATION.md` §9, biometric granted/denied/no-enrolment, encrypted export round trip with a wrong passphrase |
| Mobile 3 | back-button order (sheet, sub-view, root), keyboard over sheet, safe areas on a notch device, foldable posture, 44 px target measurement inside the WebView, TalkBack script |
| Mobile 4 | widget snapshot correctness, widget with an empty profile, RTL widget layout, shortcut targets |
| Mobile 5 | schedule correctness for 30 days and two cities, permission denied, reboot, timezone change, Doze, channel blocked |
| Mobile 6 | background audio, media controls, download resume, checksum, storage full, audio licence gate |
| Mobile 7 | Health Connect consent and revoke, share sheet, camera permission |
| Mobile 8 | usage access grant and revoke, focus session timer, no data leaves the device (a network assertion) |
| Mobile 9 | full matrix run, performance report, licence evidence, Play data safety form review |
| Mobile 10 | iOS build and the same L4 layer through Appium or XCUITest |

## 7. Rules that keep the net honest

1. A test that cannot fail is not a test. Every new suite gets a deliberate failure run before it is
   trusted.
2. No test uses the owner's real data, and no fixture contains a real record.
3. A skipped test is reported as skipped, with the reason, in the PR. "Not run" is never written as
   "passed" (`docs/TEST_REPORT.md` is the model for that honesty).
4. A device-only behaviour is never claimed from an emulator run.
5. When a documentation-only PR changes nothing the workflows watch, say so explicitly in the PR
   instead of implying a green run.
