# Owner decisions

Recorded on 2026-12-09 from the owner's WhatsApp message of 13:59 EET
(message id `wamid.HBgMMjAxMDA1NDAxNjkxFQIAEhggQUNGMEFCN0M5RTIyRUYwNERENEE2NkI2NTE0MDJEOTYA`), which answered
the questions this file first asked. Each entry has the decision, what is still open, and the documents changed.
"Verification required" and "conditional" mean the condition is part of the decision: nothing downstream may treat
it as met until the evidence is in the repository.

Status key: **approved**, **approved with changes**, **conditional**, **verification required**, **deferred**.

| ID | Subject | Status |
|---|---|---|
| D-01 | Capacitor 9, Android first, shared web core, allowlist | approved |
| D-02 | Personal sideloaded app first, Play path kept open | approved with future expansion |
| D-03 | Mushaf artwork, fonts and datasets | conditional |
| D-04 | Recitation audio terms | verification required |
| D-05 | Notifications and prayer logging | approved direction, not before Mobile 5 |
| D-06 | `android/` in this repository, separate workflows | approved |
| D-07 | Keep the JSON document store, add an abstraction | approved |
| D-08 | Widgets are a major priority, extensible and customizable | approved with changes |
| D-09 | Health Connect | deferred, not rejected |
| D-10 | History remediation | principle approved, no execution authorized |
| D-11 | `window.claude` host bridge | conditional |
| D-12 | Service worker | approved, measure first |
| D-13 | Register `hayati-native-mobile` in `AGENTS.md` | approved |
| D-14 | Usage statistics and Digital Wellbeing | approved future direction |

## D-01 Approved

Capacitor 9, Android first, the existing shared web core, deterministic asset packaging with an explicit
packaging allowlist. No frontend framework migration.

**Condition carried with it.** The actual stable versions and toolchain requirements must be pinned and verified
before implementation. What `ARCHITECTURE.md` §4 records about Capacitor 9 was read from the official pages on
2026-12-09 and is not re-verified by a build. Mobile 1B re-reads them on the day it starts and records the pinned
versions in its PR (`MOBILE_1_PLAN.md`).

**Changed in.** `ARCHITECTURE_DECISIONS.md` ADR 0001 and ADR 0010, `MOBILE_1_PLAN.md`.

## D-02 Approved with future expansion

Start with a personal Android application distributed by sideloading. Keep production-quality engineering and keep
Google Play distribution possible: no shortcut that makes public distribution harder later. The repository's own
code licence stays undecided.

**Still open.** The code licence. With no `LICENSE` file, "all rights reserved" is the default. Public or Play
distribution needs the licence, the Play data safety form and the privacy policy (`RELEASE_STRATEGY.md` §6).

**Changed in.** `RELEASE_STRATEGY.md` §6, `ARCHITECTURE_DECISIONS.md` ADR 0013.

## D-03 Conditional approval

Keep the Mushaf experience intact where legally permitted. Do not bundle artwork, fonts or datasets unless the
redistribution permission and the attribution requirement are documented. Download on demand is not automatically
exempt from licensing restrictions. Personal use is not assumed to settle every obligation.

**Still open.** The documented permission. `NOTICE.md` §2 records the Quran Foundation reply of 2026-12-09 as
conditional on an active Developer Console account; it was not verified here that the account exists. The earlier
"download on demand is fine regardless" recommendation in this file is withdrawn. Until the permission is
documented, the Android build does not package the mushaf PNGs, the Quran Foundation fonts or the class C datasets
(`quran/tadabbur`, `quran/irab`, `quran/asbab.json`), and does not offer a downloader for them either.

**Changed in.** `OFFLINE_CONTENT.md` §7, `ARCHITECTURE_DECISIONS.md` ADR 0010, `RISK_REGISTER.md` R1,
`MOBILE_1_PLAN.md` 1A.

## D-04 Verification required

Investigate the recitation audio licensing and document the permitted streaming, caching, downloading and
redistribution cases. Do not implement unverified downloads.

**Still open.** Everything: `NOTICE.md` has no entry for `everyayah.com`, which the app streams from
(`js/app.js:1618`). The existing web behaviour (streaming, and the `hayati-quran-audio` cache) is unchanged by
Mobile 1; no new download feature is allowed until the four use cases are written down with their source.

**Changed in.** `OFFLINE_CONTENT.md` §7, `RISK_REGISTER.md` R3, Mobile 6 gate in `MOBILE_ROADMAP.md`.

## D-05 Approved notification direction

Intentional, local-first, opt-in notifications for: prayer times; morning and evening adhkar; Quran reading; hifz
and revision; important user-created tasks; evening Muhasabah. Each category has independent settings. No
engagement, guilt, urgency, marketing or unnecessary badge.

Interactive prayer logging is approved as a future feature on these conditions: the person deliberately confirms
the prayer was performed; the correct prayer and date are recorded; duplicates are prevented; undo exists;
scheduling respects the person's timezone; an unrecorded prayer is never marked missed or completed
automatically.

Notifications are not implemented before Mobile 5.

**Supersedes.** The earlier recommendation against recording a prayer from a notification (W2) is withdrawn; W2 is
now approved with the conditions above. It still ships only in Mobile 5, after the notification policy document
is approved.

**Changed in.** `MOBILE_ROADMAP.md` Mobile 5, `NATIVE_FEATURES.md` W1, W2 and W13, `SECURITY_PRIVACY.md`,
`RISK_REGISTER.md` R9.

## D-06 Approved

The Android project lives in the existing repository, with separate Android build workflows. Release signing stays
under the owner's control; no signing credential may be exposed in the repository, logs or artifacts.

**Changed in.** `RELEASE_STRATEGY.md` §2 and §5, `ARCHITECTURE_DECISIONS.md` ADR 0013, `MOBILE_1_PLAN.md` 1D.

## D-07 Approved

Keep the current JSON document store. Introduce a reliable storage abstraction. No SQLite without measured
justification. Priorities: atomic persistence, verified migration, interrupted-write recovery, backup
compatibility, zero data loss. Biometric access protection and encrypted backups are approved as optional future
capabilities, and the product must say plainly that biometric access control is not encryption at rest.

**Changed in.** `STORAGE_MIGRATION.md` §6 and §7, `SECURITY_PRIVACY.md` §5, ADR 0004 and ADR 0005.

## D-08 Approved with changes

Home screen widgets are a major priority. Start with prayer times, Quran progress and daily tasks. The set is not
permanently limited to three. The architecture lets future widgets be added independently. Meaningful
customization is allowed: available sizes, displayed information, privacy settings. Sensitive information stays
hidden by default.

**Supersedes.** "Three widgets maximum, no customization" from the first version of this file and of the roadmap.
The first widget set is named "daily tasks", replacing the earlier "top three".

**Changed in.** `MOBILE_ROADMAP.md` Mobile 4, `NATIVE_FEATURES.md` D1 and A5, `SECURITY_PRIVACY.md`,
`ARCHITECTURE_DECISIONS.md` ADR 0014, the project skill.

## D-09 Deferred, not rejected

Health Connect stays on the roadmap as a future integration for the fitness dashboard. Technical feasibility, the
privacy model, data provenance and the Play distribution policy are evaluated in Mobile 7. No health data is
collected without explicit consent.

**Changed in.** `NATIVE_FEATURES.md` H1 to H3, `MOBILE_ROADMAP.md` Mobile 7.

## D-10 History remediation: principle only

The owner approves the principle of removing the unauthorized Quran geometry from Git history. This is not
authorization to force-push, delete a branch or rewrite remote history. The procedure had to be revised first;
that revision is `docs/audit/quran-geometry-history-remediation.md` revision 2, with every number recalculated
on 2026-12-09. The Hayati worker owns the dry run in an isolated mirror and an independent reviewer checks it; the
Mobile documentation author does not run it. The remote rewrite waits for the owner's explicit approval of the
final reviewed procedure.

**Open.** The dry-run evidence, the independent review, the freeze, the Support request, and the owner's approval.
None exists yet. Nothing in any mobile phase depends on the rewrite.

## D-11 Conditional approval

Investigate the `window.claude` host bridge. Disable or exclude it from the packaged Android build if it is
unnecessary. Do not remove it from the web version until its dependencies and usage are verified.

**Changed in.** ADR 0012 (the "remove in Mobile 2" plan is replaced: exclude from the package only, after the
investigation in `MOBILE_1_PLAN.md` 1C; no web removal).

## D-12 Approved

Keep the existing service worker where appropriate. Measure its behaviour in the Android WebView. The packaged
app must start offline without depending on a successful service worker installation. Measured results decide the
long-term caching and filesystem strategy.

**Changed in.** ADR 0006, `OFFLINE_CONTENT.md`, `MOBILE_1_PLAN.md` 1C.

## D-13 Approved

Register `hayati-native-mobile` in `AGENTS.md`; all future mobile work follows it together with the relevant
existing project skills. This revision includes the one-line `AGENTS.md` change. It is a proposed change in the pull
request for the owner's review at merge, because `AGENTS.md` governs every agent in the repository.

## D-14 Approved future direction

Android usage statistics and Digital Wellbeing stay on the roadmap. All processing local and opt-in; no
unnecessary collection, no transmission, no invasive monitoring, no misuse of accessibility permissions, no
manipulative interventions; user autonomy preserved.

**Changed in.** `MOBILE_ROADMAP.md` Mobile 8, `SECURITY_PRIVACY.md`, `NATIVE_FEATURES.md`.

## Already decided by your brief, not reopened here

- Android first, iOS a future architectural requirement.
- Capacitor preferred, subject to feasibility (this document set is the feasibility).
- Preserve web and PWA, shared codebase, no React Native, no Flutter, no frontend framework change.
- Preserve the visual identity, Arabic first, RTL, English, dark mode.
- Local first, no mandatory accounts, no telemetry, no backend without justification, no unnecessary
  dependencies, no engagement manipulation.
- Mobile 0 is documentation only, one branch, one PR, no merge, no deploy.
- Notifications need explicit approval. Health data needs consent and provenance. Digital wellbeing
  must not abuse Accessibility Services or misrepresent permissions.
