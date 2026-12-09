# Mobile 1: the owner's decisions, 2026-12-09

His answers to the three questions `MOBILE_1_PLAN.md` §1 left open, plus seven constraints he added in the same
message. Each item says what it decides and which part of the plan it binds. The plan file itself is edited in a
follow-up PR once #61 is on `main`, so that two open PRs are not both adding the same file.

## The three that were open

1. **Application id: `com.muhammadsmart.hayati`.** Binds 1B: the Capacitor config, the generated Android project, the
   manifest inspection, and `RELEASE_STRATEGY.md` §4. It cannot change later without losing the install, so 1B states it
   as final unless he changes it.
2. **Display name: «حياتي» in Arabic, «Hayati» in English.** Binds the Android app label and the Capacitor `appName`.
3. **The debug APK is built by GitHub Actions.** Binds 1D: the workflow is the only place a debug APK is produced, and
   its artifact is what the 1C checklist installs.

## The seven he added

4. **Release signing stays local, under his control.** No keystore, key or signing secret in the repository or in CI;
   the debug workflow has no `secrets.*` reference.
5. **One consistent signing identity across successive test APKs**, so an update installs over the previous build
   instead of needing an uninstall, which would take the user's data with it. Binds 1B and 1D: the debug key is created
   once and reused, or the build is signed with a stable key held outside the repository; the inspection script refuses
   a build whose key would change. The check is an install of build N, then build N+1 over it, with stored data intact.
6. **A publicly accessible GitHub Actions artifact counts as distribution.** No asset with unresolved redistribution
   terms may be packaged into an artifact anyone can download. Binds 1A's staging profile and 1D's upload step: until
   `NOTICE.md` records the terms of Amiri, Amiri Quran, IBM Plex Sans Arabic, `hadith.json` and `adhkar.json`, the
   artifact carries the recorded subset or none of them, and the release profile still fails on an undocumented entry.
7. **Capacitor: the latest stable, verified on the day, not a prerelease.** Binds 1B's verification step. A newer
   documentation page is not a reason to take a prerelease.
8. **The packaged app keeps the online functionality it has today.** Binds 1B's manifest rule: the network permission
   policy must preserve every authorized online path the web app already uses, each one listed with the code path that
   needs it. A blanket "no INTERNET permission" is not acceptable if it removes a working feature.
9. **Process death inside the debounced save window is tested**, not only a clean background transition. Binds 1C: the
   checklist gains a case that kills the process while a save is debounced; the last committed state must return, with
   no partial write and no data loss.
10. **Storage schema 4 is preserved throughout Mobile 1.** No migration, no schema bump, no new storage key beyond what
    exists; a PR that would change the schema is out of scope.

## What this does not settle

- The three fonts, `hadith.json` and `adhkar.json` are still undocumented in `NOTICE.md`; item 6 decides what a public
  artifact may carry until they are.
- The recitation audio terms (D-04) are not verified, so Mobile 1 contains no download feature at all.
- Independent review: this document, the plan and the Mobile 0 package have been read by their author only. That is
  self-review and does not count as the independent review his rules require.
