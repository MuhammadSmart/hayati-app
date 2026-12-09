# Acceptance criteria

Every criterion is written so that a reviewer can check it and answer yes or no. "Measured" means a
number with a device, a build and a date beside it. A criterion that cannot be measured yet says what
has to exist first.

## §1 Mobile 0: this plan

| # | Criterion | How it is checked |
|---|---|---|
| 1.1 | The PR contains only documentation: `docs/mobile/**`, `.agents/skills/hayati-native-mobile/SKILL.md`, and at most one line in `docs/SKILLS_USAGE.md` | `git diff --stat <base>..<head>` |
| 1.2 | No production file changes: `index.html`, `js/**`, `css/**`, `sw.js`, `manifest.webmanifest`, `content/**`, `quran/**`, `mushaf/**`, `package.json` are untouched | the same diff |
| 1.3 | No dependency installed, no `node_modules` change, no `android/` directory | the same diff, plus `git status` |
| 1.4 | Every architectural claim cites a file and symbol that exists at the base commit | spot-check of the ten most load-bearing claims by a second reader |
| 1.5 | Every relative link between the documents resolves | a link check over `docs/mobile/*.md` |
| 1.6 | The fifteen required documents plus the skill exist | `ls docs/mobile .agents/skills/hayati-native-mobile` |
| 1.7 | The baseline commit, the version pair and the CI state in `BASELINE.md` match what GitHub reports at the time of review | compare `BASELINE.md` with the commit page and the checks list |
| 1.8 | Five review rounds are recorded with findings, severity, evidence and the correction applied | `REVIEWS` section in the PR body and in `RISK_REGISTER.md` |
| 1.9 | The quality rubric is scored with evidence, and no score is 100 | `QUALITY` section in the PR body |
| 1.10 | The PR is open, not merged, and its base is `main` | the PR page |

## §2 Mobile 1: Android foundation

| # | Criterion | Threshold |
|---|---|---|
| 2.1 | Staging is allowlist-only | a test proves that a file added to the repository but not to the allowlist does not appear in `dist/mobile/www/` |
| 2.2 | Staged bytes are the repository bytes | SHA-256 per file, compared in a test |
| 2.3 | The app launches with no network on a physical device | cold start, airplane mode on, Today renders, no empty screen |
| 2.4 | All 49 web suites still pass, unchanged | CI green on the merge commit |
| 2.5 | A record survives a process kill | record a prayer, force stop, relaunch, the record is there |
| 2.6 | The release manifest is clean | no `android:debuggable`, `allowBackup="false"`, no permission the phase did not declare, `targetSdk 37` |
| 2.7 | A CSP is enforced in the WebView | an injected inline script that is not the two allowed ones does not execute; the YouTube embed still plays |
| 2.8 | Cold start is measured, not estimated | p75 on one mid-range physical device, recorded in the PR |
| 2.9 | APK size is measured | download size and installed size, recorded in the PR |
| 2.10 | No user-visible change on the web | the Pages build for the merge commit serves the same `APP_VERSION` behaviour as before, and the CHANGELOG entry says what changed |

## §3 Mobile 2: data reliability

The zero-data-loss criterion in `STORAGE_MIGRATION.md` §8 is the gate for this phase. In addition:

| # | Criterion | Threshold |
|---|---|---|
| 3.1 | The adapter changes no stored shape | `SCHEMA_VERSION` unchanged, no key renamed, `tests/e2e/run.js` green before and after |
| 3.2 | A backup with a mismatched digest is refused | refused, nothing written, the reason shown in Arabic and English |
| 3.3 | Re-importing the same export changes nothing | the second import reports "already imported" and writes nothing |
| 3.4 | The 200 MB cap is enforced in the validator, not only at the file input | a file supplied by any path over the cap is refused before parsing |
| 3.5 | Killing the app at three points during an import never leaves a mixed state | three device runs, each with the outcome recorded |
| 3.6 | A cleared app storage is reported as a loss, not as a new install | marker set, store gone, the app says so and offers the last export |
| 3.7 | The biometric gate never locks the person out | a device with no enrolment and a device with a failed attempt both have a path back |
| 3.8 | An encrypted export round-trips, and a wrong passphrase writes nothing | both paths tested |
| 3.9 | `allowBackup="false"` and the extraction rules are in the release build | manifest inspection |

## §4 Mobile 3: mobile experience

| # | Criterion | Threshold |
|---|---|---|
| 4.1 | Hardware back order is sheet, then sub-view, then root, then exit | a test per step |
| 4.2 | The keyboard never hides the field being typed in | every record form, on two devices |
| 4.3 | No content under the system bars or the notch | screenshots on a notched device, both themes |
| 4.4 | Every interactive control in the WebView is at least 44x44 dp | a measured list, with the count of exceptions (target: zero) |
| 4.5 | A foldable's hinge and posture do not split a card | screenshots folded and unfolded |
| 4.6 | Tap to visible response is measured | p95 recorded; a fix only if it exceeds the target in `TEST_STRATEGY.md` §5 |
| 4.7 | TalkBack reads Today, Worship, Quran and the record sheet in a sensible order | a written script with the result per screen |
| 4.8 | The two known copy and layout defects are fixed or explicitly deferred | `js/app.js:232` message, toast offset |

## §5 Mobile 4: widgets and shortcuts

| # | Criterion | Threshold |
|---|---|---|
| 5.1 | The snapshot matches the store after every record type that feeds it | a test per type |
| 5.2 | No widget contains a financial amount, a reflection, a health value or a photo | a test that fails if the snapshot's keys ever include one |
| 5.3 | Widgets render correctly in Arabic RTL and English, light and dark | four screenshots per widget |
| 5.4 | A widget with an empty profile shows an honest state, not a zero | screenshot |
| 5.5 | Every shortcut lands on the intended surface in one tap | five taps counted |
| 5.6 | The widget survives a device restart and an app update | two runs |
| 5.7 | A person can turn every widget off, and the snapshot is deleted when they do | a test |
| 5.8 | A new widget is added by adding files only: no edit to another widget's provider, layout or snapshot section (D-08, ADR 0014) | a diff review of the second and third widget PRs |
| 5.9 | Each widget offers its sizes, displayed fields and privacy setting; sensitive fields start hidden and stay hidden after an update | a configuration test and an upgrade test |

## §6 Mobile 5: notifications

| # | Criterion | Threshold |
|---|---|---|
| 6.1 | The owner approved a written notification policy before any scheduling code merged | the policy document is in the repository and the approval is recorded in `OWNER_DECISIONS.md` |
| 6.2 | With notifications off, nothing is scheduled | an inspection of the pending notification list |
| 6.3 | Prayer notifications match `prayerTimes()` for 30 days in two cities | a comparison table |
| 6.4 | A denied permission degrades to no notification, with an in-app explanation, and breaks nothing else | device run |
| 6.5 | A reboot, a timezone change and a date rollover each keep the schedule correct | three device runs |
| 6.6 | The Muhasabah reminder fires once per evening and never on a day already recorded | a two-week observation |
| 6.7 | The lock-screen text contains no prayer name, task title, amount or reflection unless switched on | screenshots with the switch off and on |
| 6.8 | No notification is ever sent for engagement, guilt, urgency or marketing, and no badge is set | a code review of every scheduling call site |
| 6.9 | The six categories (prayer times, adhkar, Quran reading, hifz and revision, important tasks, Muhasabah) each have an independent opt-in switch, off by default (D-05) | a settings test per category |
| 6.10 | Interactive prayer logging meets the six conditions in `NATIVE_FEATURES.md` W2: deliberate confirmation, the scheduled prayer and date, no duplicates, undo, the person's timezone, nothing auto-marked | a test per condition, including a duplicate delivery and a midnight rollover |
| 6.11 | No notification code is merged before Mobile 5 | a search of the tree at each earlier phase's merge |

## §7 Mobile 6: Quran native experience

| # | Criterion | Threshold |
|---|---|---|
| 7.1 | The recitation source's terms are recorded in `NOTICE.md` before the feature ships | the record exists |
| 7.2 | Audio continues with the screen off for 30 minutes without a gap or a crash | device run |
| 7.3 | Lock-screen controls play, pause and move between passages, and the app's own state agrees | device run |
| 7.4 | A download resumes after an interruption and its checksum matches | a seeded fixture |
| 7.5 | A corrupted download is rejected and re-fetched, never played | a corrupted fixture |
| 7.6 | Deleting a download deletes no record | a test |
| 7.7 | Storage reporting matches the real file sizes | a comparison with the filesystem |

## §8 Mobile 7: life integration

| # | Criterion | Threshold |
|---|---|---|
| 8.1 | Share out produces the person's own text and no record data | a payload test |
| 8.2 | Health Connect is not implemented unless the Play policy answer is positive, recorded in writing | the record exists |
| 8.3 | With health off, the app requests no health permission | a manifest and runtime check |
| 8.4 | Health data never leaves the device | a network assertion during a read |
| 8.5 | Revoking consent stops reads immediately | device run |
| 8.6 | Camera access happens only from an explicit tap, and the photo stays local | device run |

## §9 Mobile 8: digital wellbeing

| # | Criterion | Threshold |
|---|---|---|
| 9.1 | Without the usage permission the insight is absent, not zero | a test |
| 9.2 | The app never uses an Accessibility Service, Device Admin or an overlay | manifest inspection |
| 9.3 | Usage data never leaves the device | a network assertion |
| 9.4 | Revoking the permission deletes the derived insight | device run |
| 9.5 | No copy shames the person, and there is no streak, score or badge in the feature | a copy review |
| 9.6 | A focus session can be stopped at any moment without a penalty | device run |

## §10 Mobile 9: production readiness

| # | Criterion | Threshold |
|---|---|---|
| 10.1 | The full test matrix in `TEST_STRATEGY.md` §4 has a recorded result per row | a results table with device names and dates |
| 10.2 | Every licence attribution appears in the app's own about screen | a review of the screen against `NOTICE.md` |
| 10.3 | The performance targets in `TEST_STRATEGY.md` §5 are either met or the miss is explained with a number | the report |
| 10.4 | The release APK and AAB are signed with the upload key, and the keystore is not in the repository or in any workflow file | inspection |
| 10.5 | The Play data safety form matches what the app actually does | a field-by-field review against `SECURITY_PRIVACY.md` §1 |
| 10.6 | No new third-party host is contacted by any feature | a network log per feature |
| 10.7 | The owner has approved distribution explicitly, in writing, for a named audience | the record |

## What a passing phase never means

- It never means the web app is unaffected. Every phase re-runs the web suites for that reason.
- It never means "tested" when only an emulator ran. Device-only behaviours are listed in
  `TEST_STRATEGY.md` §4 and must be recorded on a device.
- It never means the phase is finished if a criterion is marked "deferred". A deferral is a decision
  the owner makes, recorded in `OWNER_DECISIONS.md`, not a note in a PR.
