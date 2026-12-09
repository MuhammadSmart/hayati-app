---
name: hayati-native-mobile
description: Use for any change to the Hayati Android or iOS shell, the mobile packaging step, native capabilities, widgets, notifications, permissions, storage adapters or data migration between the browser and the app.
---
# Hayati native mobile

Hayati is one web application with native shells around it. This skill governs every change that
touches a shell, a native capability, or the boundary between them. Read `docs/mobile/` first: that
set is the plan of record, and `docs/mobile/ARCHITECTURE_DECISIONS.md` holds the decisions this skill
enforces.

## The shape that must not change

- One shared application core in `js/` (no framework, no build step, one global scope, hash routing,
  relative paths). The shell loads the same bytes the web serves.
- One domain layer (`HayatiQuran`, `HayatiPlan`, `HayatiExplore`, `HayatiData`, `HayatiInsights`,
  `HayatiCharts`, `HUI`). Never a second implementation of a rule for the app.
- One platform abstraction, `HayatiPlatform`, with a web implementation first. A feature asks it, never
  a plugin.
- One storage shape (`hayati-v1`, `SCHEMA_VERSION`, `MIGRATIONS`) behind a storage adapter.
- One release story: `APP_VERSION` and `SHELL_CACHE` bump together, the Android `versionCode` derives
  from `APP_VERSION`, content versions independently (`docs/mobile/RELEASE_STRATEGY.md` §4).

## Workflow for a mobile change

1. **Say which phase it belongs to** (`docs/mobile/MOBILE_ROADMAP.md`) and check its acceptance criteria
   (`docs/mobile/ACCEPTANCE_CRITERIA.md`). A change with no phase is a change to re-scope first.
2. **State the web behaviour it must preserve**, then prove it: the web suites are the contract.
3. **Add the capability to `HayatiPlatform` with a web implementation** that either does today's
   behaviour or reports `{available:false}`. The feature degrades; it never throws.
4. **Update the allowlist** (`tools/mobile/allowlist.txt`) when a new file must ship, and never add a
   directory.
5. **Add the test at the right layer** (`docs/mobile/TEST_STRATEGY.md` §2): unit for rules, contract for
   adapters, Playwright for the web, instrumentation for the device. A device-only behaviour is never
   claimed from an emulator.
6. **Record the evidence**: the device, the build, the numbers, the screenshots. "It works" is not
   evidence.
7. **Ask the owner before anything that leaves the device or changes what they see**: a new permission,
   a notification, a widget, a share, a release.

## Storage and data

- Data preservation is not negotiable (`AGENTS.md` rule 1). The storage adapter's web implementation is
  the existing code verbatim; the data-safety suite passes before and after.
- No destructive step before a verified copy. The import order is: validate, snapshot, apply, verify,
  then offer undo (`docs/mobile/STORAGE_MIGRATION.md` §4).
- Never change a storage key, a collection name or a schema without a `MIGRATIONS` entry, a
  `SCHEMA_VERSION` bump, a legacy fixture and a test.
- Never write over a store from a newer schema.
- Do not adopt SQLite, Room or a key/value database without a measured problem
  (`ARCHITECTURE_DECISIONS.md` ADR 0005).
- The app's private storage is not encrypted. Say so wherever a lock is offered.

## Permissions

- Ask at the moment of use, with the reason on screen in Arabic and English. Never on launch.
- The smallest permission that works: the system file picker instead of storage permission, coarse
  location instead of fine, a one-shot read instead of background access.
- No Accessibility Service, no Device Admin, no overlay, no `QUERY_ALL_PACKAGES`, no background
  location, no usage access without a written policy and the owner's approval.
- A denied permission is a normal path, not an error: the feature explains itself and everything else
  keeps working.

## Native UX

- The app is not a website in a frame: hardware back follows the app's own order (sheet, then
  sub-view, then root, then exit), the system bars match the theme, safe areas come from
  `env(safe-area-inset-*)` and are never guessed, the keyboard never covers the field being typed in.
- Keep the design system. No new colour, radius or shadow outside the tokens in `css/app.css` and
  `css/today.css`. No generic dashboard card.
- Arabic first, RTL first, then English. Every native string exists in both before it ships, and the
  Arabic is written first.
- 44x44 dp minimum for every interactive control, measured inside the WebView, not in Chrome.
- No edge-swipe handler: it fights the mushaf page turn and the clip viewer.
- A widget shows one thing, hides sensitive fields by default, and is its own provider with its own snapshot section so the next widget does not touch it. The first three are fixed (prayer, Quran progress, daily tasks); more need the owner's naming. Customization (sizes, fields, privacy) is approved.

## Offline and performance

- First launch without internet must work for Today, Worship, Quran text, Explore, Learn and games
  (`docs/mobile/OFFLINE_CONTENT.md` §4).
- The first paint never waits for a fetch.
- Downloaded content has a known size and a checksum before it starts; an interrupted download resumes
  or restarts and never renders a partial file.
- Measure cold start, tap-to-response, memory and size on a device before optimizing anything. A number
  without a device and a date is not a measurement.
- Do not add a startup script to `index.html` without stating its byte cost in the PR.

## Privacy and security

- No telemetry, no accounts, no crash reporting, no remote config, no new third-party host without the
  owner's approval (`AGENTS.md` rule 4).
- `esc()` every interpolated value; treat an imported file as hostile.
- The release build has `allowBackup="false"`, `dataExtractionRules` excluding everything,
  `webContentsDebuggingEnabled: false`, `loggingBehavior: "none"`, `allowMixedContent: false`,
  `cleartext: false`, an empty `allowNavigation`, and a CSP that the WebView enforces.
- The bridge exposes typed, validated methods only. No plugin takes a path from the page and returns
  its contents without a directory check.
- Money, reflections, health values and prayer practice never appear on a widget, a lock screen or in
  a share unless the person switched that surface on.
- A keystore never enters the repository, a workflow file, a commit or a chat message.

## Testing and release

- The web suites stay green. They are the reason the shared core can be trusted.
- New native behaviour gets a test at its own layer, and the test must fail when the behaviour is
  removed. Run it once with the behaviour broken before trusting it.
- Report skipped and unrun checks as skipped and unrun. Never write "passed" for a check that did not
  run, and say plainly when a documentation-only change triggers no CI at all.
- No merge, no install for another person, no store upload without the owner's explicit OK in writing,
  for that build (`AGENTS.md` rule 6).

## Owner decisions that bind this skill (2026-12-09)

`docs/mobile/OWNER_DECISIONS.md` records D-01 to D-14. The ones that change daily work: no bundling or download of
artwork, fonts or datasets without documented redistribution and attribution (D-03, download is not exempt); no
unverified audio downloads (D-04); no notification code before Mobile 5, six independent opt-in categories, no
engagement, guilt, urgency or marketing, prayer logging only on the six conditions in `NATIVE_FEATURES.md` W2
(D-05); `android/` in this repository with separate workflows and owner-held signing, never a key in the repo (D-06);
JSON store kept, no SQLite without measured justification, biometric lock is not encryption (D-07); the packaged app
starts offline without depending on service worker installation (D-12); the `window.claude` bridge is excluded from
the package, never removed from the web without a verified usage list (D-11); no history rewrite or force-push without
the owner's explicit approval of the reviewed procedure (D-10); health and usage data only with explicit, local,
opt-in consent (D-09, D-14).

## Licensing

- Bundled and downloaded content must satisfy `NOTICE.md`. Quran text, tafsir, the mushaf artwork, the
  i'rab and tadabbur data, the fonts and the recitation audio each have their own terms; record a new
  source there before shipping it.
- The repository has no `LICENSE` file. Do not distribute a build to anyone else until that is decided.

## Independent review and owner approval

- A phase is reviewed by someone other than its author where that is possible. Self-review is described
  as self-review, never as independent review.
- Findings are recorded with severity and evidence, and the correction is applied before the phase
  closes.
- The owner approves: the phase scope, any new permission, the notification policy, any release, and
  anything the roadmap marks as needing a decision (`docs/mobile/OWNER_DECISIONS.md`).

## Anti-patterns (do not do these)

1. A WebView pointed at the live site as the final architecture.
2. Duplicating domain logic across platforms, or a "quick" second implementation of a rule.
3. Introducing a framework, a bundler or TypeScript without a demonstrated need.
4. Mandatory cloud accounts, or a backend that was never asked for.
5. A permission prompt on launch, or one that is asked for a feature the person did not open.
6. Background polling, or a periodic sync "just in case".
7. A migration that deletes or rewrites in place without a verified copy and an undo.
8. A plugin that was never pinned, reviewed, or covered by a test that fails when it is missing.
9. Shipping development files: `docs/`, `tests/`, `tools/`, `.agents/`, `content/drafts/`,
   `content/review/`, `prototype/`, `.git`.
10. Shipping content whose licence is unrecorded or unapproved.
11. Notification spam, streaks, guilt copy, or a reminder for something already done.
12. Claiming native compatibility without a device test.
13. Declaring a phase complete with a failing, skipped or missing test.
14. Adding a rule that contradicts `AGENTS.md` without naming the conflict and asking the owner.

## Where to look

| Question | Document |
|---|---|
| What the repository is and what blocks mobile | `docs/mobile/READINESS_AUDIT.md` |
| The verified baseline and what is green | `docs/mobile/BASELINE.md` |
| The layered model and the Capacitor facts | `docs/mobile/ARCHITECTURE.md` |
| Why a decision was made | `docs/mobile/ARCHITECTURE_DECISIONS.md` |
| Data map, import design, zero-data-loss criterion | `docs/mobile/STORAGE_MIGRATION.md` |
| Feature verdicts and phases | `docs/mobile/NATIVE_FEATURES.md` |
| Mobile UX rules and wireframes | `docs/mobile/MOBILE_UX.md` |
| Threat model and defaults | `docs/mobile/SECURITY_PRIVACY.md` |
| What ships, what downloads, what may not | `docs/mobile/OFFLINE_CONTENT.md` |
| Test layers, matrix, targets | `docs/mobile/TEST_STRATEGY.md` |
| Versioning, signing, artifacts | `docs/mobile/RELEASE_STRATEGY.md` |
| Phase scope and PR breakdown | `docs/mobile/MOBILE_ROADMAP.md` |
| What "done" means per phase | `docs/mobile/ACCEPTANCE_CRITERIA.md` |
| Risks and the review findings | `docs/mobile/RISK_REGISTER.md` |
| What the owner still has to decide | `docs/mobile/OWNER_DECISIONS.md` |
