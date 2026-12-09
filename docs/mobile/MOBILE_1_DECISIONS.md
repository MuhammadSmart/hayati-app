# Mobile 1: the owner's decisions, 2026-12-09

**Folded into the plan.** This file is kept as the record of the message that carried the decisions, and the decisions
themselves now live in one place: `MOBILE_1_PLAN.md` §1.1 (the ten decisions and where each binds), §1.2 (signing),
§1.3 (process death) and §1.4 (licensing). Edit the plan, not this file.

What the message decided, in one line each, so the record is readable without the plan:

1. Application id `com.muhammadsmart.hayati`.
2. Display name «حياتي» in Arabic, «Hayati» in English.
3. The debug APK is built by GitHub Actions.
4. Release signing stays local; no keystore, key or signing secret in the repository or in CI.
5. One consistent signing identity across successive test APKs, so an update installs over the previous build with the
   user's data intact.
6. A publicly accessible Actions artifact counts as distribution; no asset with unresolved terms in it.
7. Capacitor: the latest stable, verified on the day, never a prerelease.
8. The packaged app keeps the online functionality it has today, each online path listed with the code path that needs it.
9. Process death inside the debounced save window is tested, not only a clean background transition.
10. Storage schema 4 is preserved throughout Mobile 1.

Two of these pulled against the plan as written, and both are resolved in the plan: the signing identity across CI builds
(§1.2) and the promise made about a change that is on screen but not yet written (§1.3).
