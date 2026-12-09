# Risk register

Risks that could make the mobile programme fail, with what would show it early and what the owner may
have to decide. Severity is likelihood times impact for this repository.

| ID | Risk | Likelihood | Impact | Severity | Early signal | Mitigation | Phase | Owner decision |
|---|---|---|---|---|---|---|---|---|
| R1 | The mushaf artwork cannot be redistributed in an app | medium | high | **critical** | Quran Foundation's reply is conditional on an active Developer Console account (`NOTICE.md` §2) | D-03: not bundled and not downloaded until the permission and credit are documented; download on demand is not exempt. The web app's own fetch of the pages is unchanged | 6, 9 | D-03 |
| R2 | The repository's own code has no licence, so distribution is legally unclear | medium | high | **critical** | no `LICENSE` file in the tree | decide the audience (owner only, or others) before Play | 9 | D-02 |
| R3 | The recitation audio host's terms are unrecorded | high | high | **critical** | `NOTICE.md` has no entry for `everyayah.com` | record the terms before any download feature; streaming today is unchanged | 6 | D-04 |
| R4 | A storage refactor loses data | low | catastrophic | **critical** | any change to `saveLocal`, `adoptText`, `idbWrite` | the web adapter is the existing code verbatim; the data-safety suite passes before and after; zero-data-loss criterion | 2 | D-07 |
| R5 | The service worker misbehaves inside the WebView and cold start depends on it | medium | high | high | a device run with the network off and an empty cache | measure per cache; keep the local-assets-first path | 1 | none |
| R6 | Health Connect is refused by Play for a use case the app does not have | high | medium | high | the Play policy answer for the declared use case | ask first; manual records stay the default | 7 | D-09 |
| R7 | The Android toolchain cannot be built in this environment | high | medium | medium | Capacitor 9 needs Android Studio 2026.1.4+ and Node 24 | build locally or in a CI image; the web pipeline is unaffected | 1 | D-06 |
| R8 | Cold start exceeds the target on a low-memory phone | medium | medium | medium | the first measured p75 | 910 KB of shell script is the budget; measure before optimizing | 1, 3 | none |
| R9 | Notifications become noise and violate the product's own rules | medium | high | high | a second notification in a day, a reminder for something already recorded | a written policy approved before code; one switch per kind; no engagement copy | 5 | D-08 |
| R10 | A widget leaks money, reflection or health data on a home screen | low | high | high | a snapshot key that should not be there | an explicit snapshot schema and a test that fails on a forbidden key | 4 | D-08 |
| R11 | The biometric lock is mistaken for encryption | medium | medium | medium | the settings copy | say it plainly on the same screen, in both languages | 2 | none |
| R12 | Dependency supply chain: no lockfile, unpinned plugins, Gradle coordinates | medium | high | high | `npm install` resolving different versions weeks apart | pin Capacitor packages exactly; commit Gradle verification metadata; record every plugin | 1 | none |
| R13 | The geometry blobs are still reachable in history and in old device caches | high (known) | medium | medium | `git log --all -- quran/ayah-boxes.json` still answers | PR #51's procedure, which is prepared and not executed, on the owner's authorisation | outside mobile | D-10 |
| R14 | Packaging ships internal files | medium | medium | medium | a staged tree containing `docs/`, `tests/`, `.agents/` | allowlist plus a test; the current Pages deployment serves all of it, so the habit exists | 1 | none |
| R15 | A foldable or tablet layout breaks the existing breakpoints | medium | low | low | a hinge screenshot | window size classes, not new breakpoints | 3 | none |
| R16 | The hardware back button breaks the sheet or the reader | medium | medium | medium | a back press with a sheet open | map `App.backButton` onto the existing popstate order, with a test per step | 3 | none |
| R17 | A notification or widget feature drifts into engagement design | low | high | medium | a streak, a badge, a "you missed" string | `AGENTS.md` rule 9 and `hayati-meaningful-engagement` are review gates | 4, 5 | none |
| R18 | The documentation overstates readiness and someone builds on it | medium | medium | medium | a claim without a file or a measurement | every claim cites a file and symbol; unknowns are labelled; the five review rounds | 0 | none |
| R19 | Two agents working in the same repository collide | high | low | low | overlapping branches on `docs/`, `content/` | this phase touches only `docs/mobile/`, one skill file and one line of the skills log | 0 | none |
| R20 | The 16 KB page size requirement catches a native dependency | low | medium | low | an APK warning in Play Console | apps targeting API 35+ must support 16 KB pages; Capacitor 9 targets 37, so verify plugin native libs (Play requirement effective 2027-02-01 per `https://developer.android.com/guide/practices/page-sizes`, read 2026-12-09) | 1, 9 | none |
| R21 | Fonts, `hadith.json` and `adhkar.json` have no recorded redistribution terms (found 2026-12-09 while applying D-03) | high | medium | high | `NOTICE.md` has no entry for them; `fonts/` has no licence file | read and record each publisher's terms in `NOTICE.md` before the release profile of the staging tool passes; the tool fails closed | 1A | D-03 |
| R22 | The history rewrite is blocked or partly undone by the repository ruleset and by GitHub-owned pull refs | high (known) | medium | high | `non_fast_forward` in ruleset 29006222; 54 `refs/pull/*` refs | procedure revision 2, dry run by the worker, Support request, owner approval | none | D-10 |
| R23 | Interactive prayer logging records a prayer that was not prayed, twice, or on the wrong date | medium | high | high | a prayer record with no person action; two records for one prayer and date | six conditions in `NATIVE_FEATURES.md` W2, tests in Mobile 5 | 5 | D-05 |

## 1. Review rounds (five at the first draft, a sixth at finalization below)

These are self-reviews by the same agent that wrote the documents, each with a different lens. They
are not independent review, and this document does not describe them as independent. An independent
reviewer is recommended before Mobile 1 starts; the brief allows for it and this phase cannot supply
it.

### Review 1: repository accuracy

Method: every `file:line` citation in the documents was extracted mechanically (79 distinct citations)
and each one was printed from the source and compared with the sentence that cites it. Counts were
re-derived (`ls`, `wc`, `du`, `jq`), and every behavioural claim was traced to a symbol.

| ID | Finding | Severity | Evidence | Correction applied |
|---|---|---|---|---|
| F1-1 | The architecture described "16 scripts in a fixed order"; the truth is 15 in `index.html` plus 8 files loaded on demand through three different mechanisms | medium | `grep -c '<script src=' index.html` = 15; `INS_FILES` `js/app.js:2359`; `wakfaLoad()` `js/record.js:92`; `needScript()` `js/app.js:2394` | new §1.1 in `ARCHITECTURE.md` with the loading map and the byte budget |
| F1-2 | `js/learn-visuals.js` and `css/learn-visuals.css` are referenced by no shipped page (only `prototype/index.html` names them) | medium | no `index.html` tag, no `sw.js` entry, no loader mentions them | recorded in `READINESS_AUDIT.md` §1 and `OFFLINE_CONTENT.md` §3; allowlist is explicit and excludes them |
| F1-3 | Three citations were off by one to three lines | low | `startLocal()` corrupt copy is `js/app.js:285`, the "newer schema" guard is `:291`, the pre-v2 copy is `:293`, the stale timer is `js/app.js:429`, `replaceState` is `js/shell.js:58` | corrected in all four documents |
| F1-4 | The migration document claimed the 200 MB import cap was "not enforced"; it is enforced, at the file input | medium | `js/shell.js:612`; `MAX_IMPORT_BYTES` declared at `js/app.js:246` | corrected: enforced at the input, still not enforced inside `validateBackup` |
| F1-5 | The migration document proposed a first-run import entry point that already exists | medium | `js/today.js:196` ("عندي نسخة احتياطية · استرجعها"), `js/life.js:44,61` | rewritten as "keep it and make it primary" |
| F1-6 | "No imports" was imprecise | low | four files use a guarded `require()` when loaded under Node | qualified in `ARCHITECTURE.md` §1 |
| F1-7 | The project skill `hayati-data-reliability` still says `put()` has no flush on `pagehide`, but `js/app.js:221-222` wires one | low | the skill text versus `js/app.js:220-222` | recorded as a documentation drift to fix in a separate documentation PR; not changed here, because it is outside this phase's files |

### Review 2: architecture and feasibility

Method: each architectural decision was challenged with "what in this repository would stop it", and
each external technology claim was re-read at its source.

| ID | Finding | Severity | Evidence | Correction applied |
|---|---|---|---|---|
| F2-1 | Widgets cannot read the WebView's store, so the widget plan had no data path | high | Android widgets run in a different process and have no access to WebView storage | snapshot design added to `NATIVE_FEATURES.md` W5/D1, with a forbidden-key test |
| F2-2 | App Links cannot be verified on `muhammadsmart.github.io` | medium | verification needs `https://<host>/.well-known/assetlinks.json` at the host root, which the owner does not control | A7 changed to REJECT until a custom domain exists |
| F2-3 | "Keep the service worker as it is" was wrong for a packaged app | medium | shell assets are already local in `webDir`; only the content, mushaf, font and audio caches add value | ADR 0006 rewritten as "measure per cache" |
| F2-4 | The Android toolchain is not present in this environment | medium | Capacitor 9 requires Node 24 and Android Studio 2026.1.4+ (`https://capacitorjs.com/docs/updating/9-0`) | stated in `RELEASE_STRATEGY.md` §2 and R7; Mobile 1 names it as a prerequisite |
| F2-5 | "No build step" survives only if staging never rewrites a file | medium | the e2e suite tests repository bytes | byte-identical test added to `ACCEPTANCE_CRITERIA.md` 2.2 |

### Review 3: security and data reliability

Method: every place a byte of the person's data can leave, be exposed, or be lost was traced, then the
default configuration of the native layer was checked against it.

| ID | Finding | Severity | Evidence | Correction applied |
|---|---|---|---|---|
| F3-1 | There is no Content Security Policy anywhere, and two inline scripts make a strict policy non-trivial | high | no `Content-Security-Policy` in the repository; `index.html` has two inline `<script>` blocks | T2 added with the hash-based approach, and criterion 2.7 |
| F3-2 | Android auto-backup would upload the store by default | high | `allowBackup` defaults to true | A12, T8, criterion 3.9 |
| F3-3 | The import cap is enforced only at the UI | medium | `js/shell.js:612` versus `validateBackup()` `js/app.js:330` | added to the Mobile 2 list and criterion 3.4 |
| F3-4 | No `LICENSE` file, so the app's own code has no stated terms | medium | the tracked file list contains no licence file | D-02 |
| F3-5 | The recitation audio source is not recorded in `NOTICE.md` | medium | `NOTICE.md` covers artwork, geometry, text, panel data; not `everyayah.com` | D-04 and a Mobile 6 gate |
| F3-6 | A failed local save tells the person to check their connection | low | `js/app.js:232` | listed as a defect in `MOBILE_UX.md` §1 |
| F3-7 | The XSS surface has never been statically reviewed | medium | `docs/TEST_REPORT.md` "Not run: Static review of every innerHTML template" | Mobile 1 security work item 5, and T1 |

### Review 4: product and mobile UX

Method: every proposed feature was read against `AGENTS.md` rule 9, `docs/PRODUCT_MANIFESTO.md` and
`hayati-meaningful-engagement`, and against the question "does this add a step, a prompt or a number
the person did not ask for".

| ID | Finding | Severity | Evidence | Correction applied |
|---|---|---|---|---|
| F4-1 | Logging a prayer from a notification can record a prayer that was not prayed | medium | the app's own rule that unrecorded is not missed (`CHANGELOG.md` 2026-12-08.73) | W2 downgraded to EVALUATE with a condition (undo, and the owner's explicit choice) |
| F4-2 | Daily and weekly summary notifications are an engagement mechanism in disguise | medium | rule 9, and the brief's ban on engagement manipulation | D6 rejected as a push; kept in-app |
| F4-3 | Repeated passage playback and voice input were listed as native opportunities with no native need | medium | the existing player loops a passage list; every input is a plain text field the keyboard can dictate | W11 and D10 rejected as native, with the web path named |
| F4-4 | "Optional interventions" has no policy behind it | low | rule 9 and B4 | B5 postponed until a written policy exists |
| F4-5 | The widget plan did not state what must never appear on a home screen | medium | `SECURITY_PRIVACY.md` §1 | forbidden keys plus criterion 5.2 |
| F4-6 | Widget customization multiplies the test matrix. Superseded by owner decision D-08 (2026-12-09): customization is approved | low | the matrix cost is real | one configuration model shared by every widget (ADR 0014); this finding is kept as history. Previously: A5 postponed; three widgets is the cap |

### Review 5: implementation readiness

Method: read the Mobile 1 section as an engineer who has not seen this repository, and list every
question they would have to ask before writing code.

| ID | Finding | Severity | Evidence | Correction applied |
|---|---|---|---|---|
| F5-1 | Mobile 1 did not name the Capacitor configuration values | high | none existed | `MOBILE_ROADMAP.md` Mobile 1 now lists `appId`, `appName`, `webDir`, `androidScheme`, `hostname`, the debugging and logging flags, and `includePlugins` |
| F5-2 | No `versionCode` scheme | medium | none existed | formula in `RELEASE_STRATEGY.md` §4 |
| F5-3 | A glob allowlist would ship the two prototype-only files | medium | F1-2 | explicit file list in `OFFLINE_CONTENT.md` §3 |
| F5-4 | Nothing said what CI runs on a documentation-only change | medium | `e2e.yml` `paths-ignore` | stated in `TEST_STRATEGY.md` §1 and in the PR body |
| F5-5 | Keystore custody was undefined | medium | none existed | `RELEASE_STRATEGY.md` §5 |
| F5-6 | The storage-cleared marker needs `@capacitor/preferences` before Mobile 2's storage work | medium | the marker must live outside the WebView's storage | named in Mobile 2 scope and in ADR 0008 |

## 1b. Round 6: finalization against the owner's decisions (2026-12-09)

Self-review by the same author, after the owner's decisions D-01 to D-14. Lens: does each document agree with the
decisions, with the latest `main`, and with its own evidence. Not independent review.

| # | Finding | Fix |
|---|---|---|
| F6-1 | The baseline had moved from `9d38ed4` to `21224ac`: version pair, 19 scripts instead of 15, 27 `js/` files, 43 `CRITICAL` entries, new byte counts | every number re-measured; `BASELINE.md` rewritten; citations into unchanged files checked by diff |
| F6-2 | "Referenced by nothing" about `js/learn-visuals.js` and `css/learn-visuals.css` was false: `prototype/index.html` lines 7 and 67 reference them | reworded to "no shipped page, worker or loader" in four documents |
| F6-3 | Class A and B bundling was called safe because the files are already public. D-03 says documented permission, not public availability, is the test, and fonts, `hadith.json` and `adhkar.json` have no recorded terms | R21 added; licence table in `OFFLINE_CONTENT.md` §7; licence status per allowlist entry in `MOBILE_1_PLAN.md` 1A; release profile fails closed |
| F6-4 | Three documents held positions the owner reversed: three widgets and no customization, notification action W2 recommended against, the three notification kinds | `NATIVE_FEATURES.md`, `MOBILE_ROADMAP.md`, `MOBILE_UX.md`, `SECURITY_PRIVACY.md`, `ACCEPTANCE_CRITERIA.md`, the skill and F4-6 updated; ADR 0014 added |
| F6-5 | ADR 0012 planned to delete the `window.claude` bridge in Mobile 2; D-11 forbids removal from the web before usage is verified | ADR 0012 rewritten to exclusion only |
| F6-6 | The CI explanation said "pull request" but `e2e.yml` triggers on `push`; the ruleset requires the three shards, which a docs-only push never reports | `MOBILE_1_PLAN.md` §0, `BASELINE.md` §3 and ADR 0013 state it exactly |
| F6-7 | The history remediation procedure said 14 branches and 29 commits; measured today it is 20 heads and 109 descendants of the first bad commit, with a ruleset that blocks force-push and 54 GitHub-owned pull refs | procedure rewritten as revision 2; R22 added |
| F6-8 | Capacitor 9 requirements and the Play target rule were read once, on the first draft | re-read on 2026-12-09 about 14:06 EET; `@capacitor/core` 9.1.1 comes from a search snippet and is marked to verify |

## 2. Unresolved risks carried forward

1. R1, R2, R3, R6: licensing and policy answers that only the owner or a third party can give.
2. R5, R8: unmeasured device behaviour. They stay open until Mobile 1 produces numbers.
3. F1-7: a stale note in a project skill. Low, but it is exactly the kind of drift that makes a later
   reader distrust the rest of the file.
4. No independent review of the documents has been performed; rounds 1 to 6 are all the author's own. Every finding above is from the author of the text it
   corrects.
