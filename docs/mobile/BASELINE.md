# Mobile 0 baseline

Everything in `docs/mobile/` was measured against one commit. This file was refreshed on 2026-12-09 at about 14:06
EET against the latest `main`. If `main` has moved since, re-check the numbers that matter before relying on them.

## 1. Commit and versions

| Item | Value | Source |
|---|---|---|
| Baseline commit | `21224ac562f99e44b692e4d33c8d245eb8596d39`, "Merge pull request #59 from MuhammadSmart/feat/games-tutorials-37" | `git fetch`, GitHub API `pulls/59` (`merged` true, `merge_commit_sha` as given) |
| Earlier baseline | `9d38ed4` (PR #54), `APP_VERSION` `2026-12-09.06`, `hayati-shell-v94`: the first draft of these documents | superseded |
| `APP_VERSION` | `2026-12-09.10` | `js/app.js` line 4 region |
| `SHELL_CACHE` | `hayati-shell-v98` | `sw.js:7` |
| `SCHEMA_VERSION` (local storage) | 4 | `js/app.js` |
| Content `schemaVersion` / `contentVersion` | 2 / `2026-12-09.1`, 570 items | `content/manifest.json` |
| Live site | serves `hayati-shell-v98`; `/quran/ayah-boxes.json` and `/tests/fixtures/ayah-rects.json` answer 404 | `curl`, 2026-12-09 14:00 EET |

Between `9d38ed4` and `21224ac` the shipped changes are the three games and their tutorials: four new `js/games-*.js`
files, `js/games.js`, `css/games.css`, four script tags in `index.html`, and `sw.js` `CRITICAL` (now 43 entries). A
diff of `js/app.js` shows only the `APP_VERSION` line changed, so every `js/app.js` line citation in these documents
was checked to be unchanged; `js/shell.js`, `js/record.js`, `js/today.js`, `js/content-store.js` and `js/boot.js` are
byte-identical to the earlier baseline.

## 2. Pull requests that matter

Ancestry is checked with `git merge-base --is-ancestor <head> main`, not by the word "merged".

| PR | Result |
|---|---|
| #59 games tutorials | merged, merge commit `21224ac`, head `72aa420` |
| #58 KenKen | merged, in main |
| #57 Hanoi, #55 nonogram | merged, in main (reported by the Hayati worker; #55 and #57 not re-derived here) |
| #56 Mobile 0 documentation | merged as `9264d8b`; this revision is a follow-up |
| #54 video sources | merged 2026-12-09T09:18:45Z, carries the #41 changes |
| #41 | merged into a stack branch, not an ancestor of main; reaches main only through #54 |
| #49 | merged, `ayah-boxes.json` removed from the tree, bytes still in history |
| #51 | merged, a procedure document; revised again as revision 2 of `docs/audit/quran-geometry-history-remediation.md` |
| Open at the time of writing | #50, #47, #45, #26, #24, #16 |

## 3. CI

| Commit | Result |
|---|---|
| `21224ac` | success: report-build-status, deploy, build, e2e parts 1, 2 and 3 (GitHub API `check-runs`, 2026-12-09 14:00 EET). No `validate` job appears for this commit because `content-validation.yml` runs only on content paths |
| `9d38ed4` | 7 of 7 success (the earlier baseline) |
| This revision's PR | docs, `AGENTS.md` and a skill file. `AGENTS.md` is a `.md` file, so the whole change is ignored by `e2e.yml` (`paths-ignore: ["**.md", "docs/**"]`) and the three required checks will not report. The repository ruleset 29006222 requires them, so GitHub will show the PR blocked, as it did #56 until main was merged into it. That is a skipped workflow, not a failure and not a pass |

## 4. Measured sizes at `21224ac`

| Item | Value |
|---|---|
| `js/` | 27 files, 1,370,977 bytes, 12,295 lines |
| Scripts in `index.html` | 19 external, 961,368 bytes |
| `css/` | 11 files, 222,330 bytes |
| `fonts/` | 20 woff2, 611,440 bytes |
| `icons/` | 3 files, 30,009 bytes |
| Core JSON (quran, tafsir, hadith, adhkar, reflection) | 4,648,169 bytes |
| Published content (manifest, featured, packages, paths, games) | 1,769,150 bytes |
| `index.html`, `sw.js`, `manifest.webmanifest` | 16,642 bytes |
| Class A + B total | 8,668,717 bytes raw (8.27 MiB) |
| Class C: `mushaf/` 604 PNG | 56 MB |
| Class C: `quran/tadabbur/`, `quran/irab/` | 37 MB, 23 MB |
| Class C: `quran/asbab.json` | 1,326,119 bytes |
| e2e | 49 suites by `node tools/test-all.mjs --list`, 48 suite files plus `lib.js` and `run.js` in `tests/e2e/` |
| Whole tree without `.git` | 148 MB, 1,108 files |

## 5. Official sources re-read for this revision (2026-12-09, about 14:06 EET)

| Claim | Source | Result |
|---|---|---|
| Capacitor 9 needs Node 24 or greater | https://capacitorjs.com/docs/updating/9-0 | read, matches |
| Capacitor 9 needs Android Studio 2026.1.4 or newer; AGP 9.4.1 | same page | read, matches |
| `minSdkVersion` 26, `compileSdkVersion` 37, `targetSdkVersion` 37 | same page, `variables.gradle` section | read, matches |
| Play target API: new apps and updates must target API 36 from 2026-08-31; existing apps 35 | https://developer.android.com/google/play/requirements/target-sdk | read, matches |
| `@capacitor/core` latest on npm is 9.1.1 | npm search result for `@capacitor/core` dated 2026-12-07, "published a day ago" | a search snippet, not a registry query: **to verify with `npm view` in Mobile 1B** |

"Read" means the page text was read. No Capacitor project has been created or built, no Android build has run, and no
WebView behaviour has been tested. Every statement in these documents about how the app will behave inside a
Capacitor WebView is a design hypothesis until Mobile 1C measures it.

## 6. Claim audit by evidence class

- **Repository fact** (read from a file or measured on `21224ac`): sizes, line citations, storage keys, service worker
  structure, CI paths, the ruleset, ref counts. Re-verified in this revision: version pair, sizes, counts, the `js/`
  citations (by diffing), the `index.html` inline script line.
- **Official documentation read on a date**: Capacitor and Play requirements above; Android permission behaviour in
  `NATIVE_FEATURES.md` (`POST_NOTIFICATIONS`, exact alarms) and Health Connect policy, read on 2026-12-09 in the first
  draft and **not** re-read in this revision.
- **Recorded by someone else**: the Quran Foundation reply and the Complex's statement (`NOTICE.md`); not re-checked.
- **Untested hypothesis**: every WebView, service worker, backup, widget, notification, storage-pressure and
  performance statement. They are labelled "to measure" where they appear.

## 7. Not measured

APK or AAB size, cold start, WebView parse time, memory on a low-end device, any real Android behaviour, whether the
e2e suites pass in a WebView, the terms of the audio host, the licences of the fonts, `hadith.json` and `adhkar.json`,
and whether a Play Console account, signing key or privacy policy exists.

## 8. Method

Claims cite `file:line` and were checked by printing the line. The five review rounds and the sixth in
`RISK_REGISTER.md` are self-review by the author, not independent review.
