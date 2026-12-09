# Release strategy

Design only. Nothing here is implemented, and no workflow in this document exists yet.

The rule that governs all of it is `AGENTS.md` rule 6: "Never publish or deploy without the owner's
explicit OK." An upload to Google Play, an APK handed to someone else, and a push to `main` are all
deployments.

## 1. What the release pipeline looks like today

| Step | How it happens | Evidence |
|---|---|---|
| Test | `node tools/test-all.mjs` on every push to any branch, three shards, plus `content:validate` | `.github/workflows/e2e.yml` |
| Content validation | on pushes and PRs that touch `content/**` or `tools/content/**` | `.github/workflows/content-validation.yml` |
| Deploy | pushing `main`; GitHub Pages builds and publishes automatically | the `pages build and deployment` runs on `main` |
| Verify | fetch the live `js/app.js` and `sw.js` and grep the version pair | `docs/evolution-3.1/DEPLOYMENT_GUIDE.md` steps 6-7 |
| Rollback | restore the previous files from a commit, or re-push a known commit | `docs/ROLLBACK.md` |
| Release notes | `CHANGELOG.md`, one entry per version, written in the owner's voice | `CHANGELOG.md` |

Two facts about this pipeline matter for mobile:

- The e2e workflow ignores `**.md` and `docs/**`. A documentation-only PR therefore produces no e2e
  run at all. That is correct for cost, and it means a docs PR must say so instead of implying a green
  test run.
- There is no lockfile (`package.json` uses `^` ranges, `.gitignore` excludes `package-lock.json`), so
  two CI runs a month apart can install different test tools. For the web this has been acceptable. For
  a signed app binary it is not.

## 2. Proposed pipeline

```
                 ┌──────────────────────────────┐
 pull request ──►│ web regression (unchanged)   │  e2e shards 1-3 + content:validate
                 │ android debug (new)          │  assembleDebug, unit tests, instrumentation
                 └──────────────┬───────────────┘
                                │ merge to main (owner's tap)
                 ┌──────────────▼───────────────┐
                 │ pages deploy (unchanged)     │  the web app keeps shipping exactly as now
                 └──────────────────────────────┘

 manual dispatch only, protected environment, owner approval required
                 ┌──────────────────────────────┐
                 │ android release (new)        │  assembleRelease + bundleRelease, signed
                 │ verify + artifact            │  manifest flags, permissions, size, checksum
                 └──────────────┬───────────────┘
                                │ owner downloads the artifact
                 ┌──────────────▼───────────────┐
                 │ internal testing / Play      │  manual upload, never automated in Mobile 0-8
                 └──────────────────────────────┘
```

Design decisions:

1. **The web pipeline does not change.** Mobile work must not make the web release harder.
2. **The Android workflow triggers on paths, not on every push.** `android/**`, `tools/mobile/**`,
   the allowlist, `js/**`, `css/**`, `index.html`, `sw.js`, `manifest.webmanifest`. A docs-only change
   runs nothing, which is the same policy the e2e workflow already applies.
3. **The release workflow is manual (`workflow_dispatch`) and lives behind a GitHub environment with a
   required reviewer.** That is the mechanical form of "the owner's explicit OK". No tag, push or
   merge can start it.
4. **No automatic upload to Play in any phase before Mobile 9.** The artifact is uploaded by hand so
   that a mistake costs a rejected upload, not a published release.
5. **The release workflow never touches the web deployment**, and the Pages workflow never touches
   Android.

## 3. Artifacts

| Artifact | Produced by | Retained | Named |
|---|---|---|---|
| Debug APK | the PR workflow | 14 days | `hayati-debug-<APP_VERSION>-<shortsha>.apk` |
| Release APK | the release workflow | 90 days | `hayati-<APP_VERSION>-<versionCode>.apk` |
| Release AAB | the release workflow | 90 days | `hayati-<APP_VERSION>-<versionCode>.aab` |
| Staging manifest | `tools/mobile/stage.mjs` | with the run | `stage-manifest.json`, one SHA-256 per file |
| Size report | the release workflow | with the run | APK, AAB and installed-size estimate |
| Manifest inspection | the release workflow | with the run | the permissions, `debuggable`, `allowBackup`, `targetSdk`, `minSdk`, the signature subject |

Every release artifact is accompanied by the `APP_VERSION`, the `SHELL_CACHE`, the content
`contentVersion` and the git commit it was built from, in a single `release-info.json`. Without that,
a bug report cannot be tied to a build.

## 4. Versioning

| Number | Format | Example | Who bumps it | Rule |
|---|---|---|---|---|
| `APP_VERSION` | `YYYY-MM-DD.NN` | `2026-12-09.10` | the release PR | one per shell release; `AGENTS.md` rule 7 |
| `SHELL_CACHE` | `hayati-shell-vNN` | `hayati-shell-v98` | the release PR, together with `APP_VERSION` | monotonic; a bump invalidates the shell cache on every device |
| `SCHEMA_VERSION` | integer | `4` | only with a `MIGRATIONS` entry | `AGENTS.md` rule 1 |
| content `schemaVersion` | integer | `2` | only with a validator change | `content/manifest.json` |
| `contentVersion` | `YYYY-MM-DD.N` | `2026-12-09.1` | `npm run content:build` | content releases do not bump the app |
| Android `versionName` | same as `APP_VERSION` | `2026-12-09.10` | the release PR | keeps one label across web and app |
| Android `versionCode` | integer | `2026120910` | the release PR | derived from `APP_VERSION`: the date as `YYYYMMDD` times 100 plus `NN` |

The `versionCode` formula gives `2026-12-09.10` → `20261209 * 100 + 10` = `2026120910`, which fits in a
32-bit signed integer until the year 2147 and is strictly increasing as long as `APP_VERSION` is. A
build that only changes the Android side (a native fix with no shell change) increments `NN` in
`APP_VERSION` too, so the two never drift. A content-only release bumps neither.

## 5. Signing

1. One upload keystore, generated once, `keytool` defaults with a 25-year validity, algorithm
   recorded in the repository's release notes but the keystore and its passwords never in the
   repository, never in a commit, never in a chat message.
2. Custody: the owner holds the keystore and its passwords. If the owner wants CI signing, the keystore
   goes into a GitHub Actions secret in a protected environment and nowhere else, and the owner
   accepts that a compromised repository secret can sign a release. My recommendation for Mobile 1 to
   8 is local signing by the owner on their own machine, because the app is not yet distributed.
3. If Play is used, enroll in Play App Signing so Google holds the app signing key and the upload key
   can be rotated. That is a decision for Mobile 9.
4. A lost upload key with no Play enrollment means a new package name, which loses the install base.
   The keystore backup is therefore a first-class deliverable, not an afterthought.

Owner decisions D-02 and D-06 (2026-12-09): the first distribution is a personal sideloaded build, the Android
project lives in this repository with its own workflows, and signing stays under the owner's control. No signing
credential, keystore, password or fingerprint-bearing file may appear in the repository, a log, an artifact or a
pull request. The debug workflow in Mobile 1 uses no key at all: a GitHub runner starts empty, so a debug keystore
generated there would be a different key on every run, and the second build would not install over the first
(`INSTALL_FAILED_UPDATE_INCOMPATIBLE`, and the only fix is an uninstall, which deletes the app's data). The workflow
builds the APK and uploads it **unsigned**; the owner signs it locally with one debug key he keeps on his own machine
and outside the repository, and installs that. The signing certificate's SHA-256 is recorded in
`docs/mobile/BASELINE.md` and must be identical on the next build, which is how one signing identity across successive
test APKs is enforced. `MOBILE_1_PLAN.md` §1.2 carries the full resolution and the one exception that would need his
explicit word (a CI secret holding the debug key). Play-readiness is kept open, not built: nothing here may make a later
Play release harder (package id, versioning, target SDK, data safety answers, privacy policy, licence).

## 6. What each phase needs from the pipeline

| Phase | Pipeline need |
|---|---|
| Mobile 1 | debug APK on PRs, staging allowlist check, cold-start device job, manifest inspection, size report |
| Mobile 2 | instrumentation job for the migration suite, release build with `allowBackup=false` verified |
| Mobile 3 | a device matrix job (two API levels, Pixel and Samsung images) |
| Mobile 4 | widget tests need an instrumentation runner; widget rendering screenshots |
| Mobile 5 | notification tests need a device with the permission granted and denied |
| Mobile 6 | download and integrity tests need a seeded file server or a local fixture host |
| Mobile 7 | Health Connect tests need a device with the Health Connect app installed |
| Mobile 8 | usage-access tests need a device where the permission can be granted through adb |
| Mobile 9 | the release workflow becomes the real one: signing, size budget gate, licence evidence, Play upload by hand |
| Mobile 10 | an iOS lane, which is a separate workflow and a separate machine |

## 7. Repository hygiene the pipeline depends on

- `dist/`, `android/` build outputs, `.gradle/`, `node_modules/` and any keystore are in
  `.gitignore`. Today the file ignores `node_modules/`, `node_modules` and `package-lock.json` only.
- The staged tree is a build output and is never committed.
- A release PR includes: the version pair, the CHANGELOG entry, the staged manifest summary, the size
  report, and a one-line note of what was verified on a device.
- The owner's own rule from `docs/PRODUCT_ROADMAP.md` §11 (delivery contract per phase) applies
  unchanged: every phase ends with evidence, not with a claim.
