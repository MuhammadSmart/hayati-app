# Mobile 0 baseline

Everything in `docs/mobile/` was measured against one commit. If `main` has moved, re-check the numbers
that matter before relying on them.

## 1. Commit and versions

| Item | Value | Source |
|---|---|---|
| Baseline commit | `9d38ed4479ac576960f5e37bf80fffb83dfced49`, "Merge pull request #54 from MuhammadSmart/feat/video-sources-36" | `git log`, GitHub API `commits/main` |
| Merged at | 2026-12-09T09:18:45Z | GitHub API |
| Previous main | `78c80e8` (PR #53) | `git log` |
| `APP_VERSION` | `2026-12-09.06` | `js/app.js` |
| `SHELL_CACHE` | `hayati-shell-v94` | `sw.js` |
| `SCHEMA_VERSION` (local storage) | 4 | `js/app.js` |
| Content `schemaVersion` / `contentVersion` | 2 / `2026-12-09.1`, 570 items | `content/manifest.json` |

## 2. Pull request inventory that matters

Ancestry was checked with `git merge-base --is-ancestor <head> main`. "Merged" on GitHub is not enough in
this repo: #41 shows merged but is not in main.

| PR | Head | State | In main at `9d38ed4` |
|---|---|---|---|
| #54 | `1e3bd29f` | merged 2026-12-09T09:18:45Z | yes |
| #53 | `90d6eb3a` | merged | yes |
| #51 | `b334bb72` | merged (docs-only procedure, not executed) | yes |
| #49 | `f982563b` | merged, `ayah-boxes.json` removed from the tree, blobs still in history | yes |
| #46 | `4a554341` | merged | yes |
| #44 | `cb1e0866` | merged | yes |
| #43 | `b61e8cfb` | merged | yes |
| #42 | `dc1d5b34` | merged | yes |
| #41 | `18db78e1` | merged into the stack branch `docs/question-form-audit-38` | **no** |
| #50, #47, #45, #26, #24, #16 | open | open | no |

#41 and #54: both carry the same 23-file diff against merge-base `0d1002c`. #54 is six commits
(`2b6ca8f`, `170d3dc`, `0581625`, `1c7e245`, `26416ab`, `1e3bd29f`), 33 files, +2099 / -1012. The #41
changes reach main only through #54. `docs/evolution-3.4/VIDEO_SOURCES.md` is absent from `78c80e8` and
present on `9d38ed4`.

## 3. CI

| Commit | Result |
|---|---|
| `78c80e8` | 6 of 6 success: report-build-status, deploy, build, e2e parts 1, 2, 3 |
| `1e3bd29f` (#54 head) | validate, e2e parts 1, 2, 3 all success |
| `9d38ed4` (baseline) | 7 of 7 success: report-build-status, deploy, build, validate, e2e parts 1, 2, 3 (queried 2026-12-09 11:26 EET) |
| Mobile 0 PR | no e2e run. The e2e and content workflows ignore `**.md` and `docs/**`, and this PR adds only docs and a skill file. This is "skipped by path filter", not "passed". |

## 4. Live site check (2026-12-09, before the #54 deploy)

200: `/`, `/js/app.js` (`2026-12-09.05`), `/sw.js` (`v93`), `/AGENTS.md`, `/CLAUDE.md`,
`/docs/PROJECT_OVERVIEW.md`, `/tests/e2e/run.js`, `/tests/fixtures/synthetic.js`, `/tools/test-all.mjs`,
`/content/drafts/videos-channels.md`, `/content/review/videos.json`, `/prototype/`,
`/.agents/skills/hayati-data-reliability/SKILL.md`.
404: `/quran/ayah-boxes.json`, `/tests/fixtures/ayah-rects.json`, `/content/schemas/`,
`/docs/evolution-3.4/VIDEO_SOURCES.md` (not yet deployed at that time).
The site publishes the whole repository tree, including internal docs and drafts. That is why
`OFFLINE_CONTENT.md` uses an explicit allowlist for the app package.

## 5. Measured sizes at `9d38ed4`

| Item | Value |
|---|---|
| `js/` | 23 files, 1,321,978 bytes |
| Scripts in `index.html` | 15 external, 912,369 bytes |
| `css/` | 11 files, 218,262 bytes |
| `fonts/` | 20 woff2, 611,440 bytes |
| `icons/` | 3 files, 30,009 bytes |
| Core JSON (quran, tafsir, hadith, adhkar, reflection) | 4,648,169 bytes |
| Published content (manifest, featured, packages, paths, games) | 1,728,297 bytes |
| Class A + B total | 8,574,507 bytes raw |
| Class C: `mushaf/` 604 PNG | 56 MB |
| Class C: `quran/tadabbur/` 30 files | 37 MB |
| Class C: `quran/irab/` 30 files | 23 MB |
| Class C: `quran/asbab.json` | 1,326,119 bytes |
| e2e files | 49 suites plus `lib.js` in `tests/e2e/` |
| Whole tree without `.git` | 148 MB, 1,097 files |

## 6. Not measured

- APK or AAB size, cold start time, WebView parse time, memory on a low-end device: nothing was built.
- Behaviour on any real Android device or emulator.
- Whether the e2e suites pass inside a Capacitor WebView.
- Terms of the audio host (everyayah) and the mushaf artwork and font licences: recorded as owner
  decisions, not verified here.
- Whether a Play Console account, signing key or privacy policy exists.

## 7. Method

Claims cite `file:line` and were checked by printing the line. Counts come from `wc`, `ls`, `du` and the
GitHub API on the dates above. The five review rounds in `RISK_REGISTER.md` are self-review by the
author, not independent review.
