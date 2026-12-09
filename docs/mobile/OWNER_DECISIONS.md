# Decisions needed from the owner

Each item is a question only the owner can answer, with the options, my recommendation, and what
happens if it waits. Nothing below is decided. Where the brief already decided something, it is not
reopened here; those items are listed at the end so the boundary is visible.

Ordered by what blocks the most work.

## D-01 Approve the architecture direction

**Question.** Do you accept Capacitor 9 as the native layer, Android first, with the existing web
application as the shared core, a deterministic packaging step with an explicit allowlist, and no
framework or build-system change?

**Why it matters.** Mobile 1 cannot start without it. It is also the decision that keeps the web app
and the app on one codebase.

**Recommendation.** Accept. `ARCHITECTURE.md` §4 records the verified Capacitor facts and §5 the
rejected alternatives (remote-URL wrapper, React Native, Flutter, TWA, Vite/TypeScript).

**If deferred.** Nothing else in the roadmap can start.

## D-02 Who is the app for, and under what licence

**Question.** Is the Android app for your own phone only, or will other people install it? And if
others, what licence should the repository's own code carry? There is no `LICENSE` file today, so
"all rights reserved" is the default.

**Why it matters.** It decides whether the Play path exists at all, whether the licensing questions in
D-03 and D-04 are blocking or academic, and whether a keystore custody process is needed.

**Options.**
1. Owner only, sideloaded: no licence work, no Play, no data safety form. Fastest.
2. A small group of people, sideloaded with a written licence: a licence decision, no Play.
3. Public on Google Play: everything in `RELEASE_STRATEGY.md` §6 and `ACCEPTANCE_CRITERIA.md` §10.

**Recommendation.** Start with 1 for Mobile 1 to 6, decide 2 or 3 at Mobile 9. Say which one now,
because it changes how much evidence each phase has to keep.

## D-03 The mushaf artwork and the fonts

**Question.** Does an active Quran Foundation Developer Console account exist on your side? `NOTICE.md`
§2 records their 9 December 2026 reply: the page images and the fonts may be bundled with credit, with
an active Developer Console account. The King Fahd Complex's own statement permits use "in websites,
computer programs and the like".

**Why it matters.** It decides whether the 56 MB of mushaf pages can be inside an app at all, and
whether the bundled fonts (597 KB, already served by the site today) are covered.

**Options.** (a) Confirm the account and bundle with the credit line; (b) do not bundle, keep the
download-on-demand behaviour the web app has today; (c) remove the artwork from the app entirely and
link out.

**Recommendation.** (b) for Mobile 1 to 5 regardless, because it also keeps the install small, and get
(a) answered before Mobile 6.

## D-04 The recitation audio terms

**Question.** The app streams per-ayah audio from `https://everyayah.com/data/` (`js/app.js:1618`), and
`NOTICE.md` has no entry for it. Before any download feature, what are its terms?

**Why it matters.** Streaming from a website and shipping a downloader that stores the recitation on
devices are different uses. Mobile 6 cannot ship without this.

**Recommendation.** Ask the host, or switch to a source whose terms are already documented, and record
the answer in `NOTICE.md` in the same style as the other sections.

## D-05 The notification policy

**Question.** Your brief says implementing notifications needs your explicit approval. Which
notifications do you actually want, and under what rules?

**Recommendation, as a starting proposal.** Three kinds, all local, all off until switched on: the
five prayer times; one evening Muhasabah reminder in the hour before the bedtime you already set; and
Quran revision reminders derived from your own plan. No summaries, no digests, no re-engagement, no
badge. Lock-screen text is the app name only unless you switch on details. Nothing fires for a day you
already recorded.

**Also decide.** Do you want the notification action that records a prayer in one tap? I recommend
against it: it can record a prayer you did not pray, which contradicts the app's own rule that
unrecorded is not missed.

**If deferred.** Mobile 5 does not start. That is fine; Mobile 4 does not depend on it.

## D-06 Where the Android project lives, and who builds it

**Question.** Should `android/` be committed in this repository (one place, one CI, simpler) or kept in
a sibling repository that consumes the staged web assets? And should release builds be signed on your
machine or in CI?

**Recommendation.** In this repository, signed locally by you, until there is a reason for CI signing.
A committed `android/` costs nothing on the web side because it is not part of the web asset set.

**If deferred.** Mobile 1's second PR cannot be written.

## D-07 The storage approach

**Question.** Do you accept keeping the current JSON document store (no SQLite), with the storage
adapter and the import hardening described in `STORAGE_MIGRATION.md`, and the two optional features
(biometric gate, encrypted export) both off by default?

**Recommendation.** Yes to all four. The reasoning against SQLite is in `STORAGE_MIGRATION.md` §6, with
the measurements that would change my mind.

**Also confirm the wording** of the two statements the app must show: that the biometric lock is a
gate and not encryption, and that a forgotten backup passphrase means the file is unreadable by
anyone. Both are in `SECURITY_PRIVACY.md` §5.

## D-08 What may appear on a home screen and in a notification

**Question.** Approve the default: a widget or notification shows a time, a count, or a title you
wrote, and never a money amount, a reflection, a health value or a photo. Three widgets maximum
(prayer, Quran progress, top three), no widget customization.

**Why it matters.** A home screen is visible to anyone holding the phone. This is the single most
likely place for the app to expose something you would not want seen.

**Recommendation.** As stated, with an opt-in switch per surface for anyone who wants more.

## D-09 Health Connect

**Question.** Do you want Health Connect at all? Google Play restricts it to apps with "approved
health, fitness, medical care, or health research core use cases"
(`https://support.google.com/googleplay/android-developer/answer/9888170`, read 2026-12-09), and
Hayati's core use case is a personal life dashboard.

**Recommendation.** Do not pursue it unless you intend to publish and are willing to make the health
case to Play. Manual gym and weight records already work and are the safer product.

**If deferred.** Nothing else changes; H1 to H5 in `NATIVE_FEATURES.md` simply stay unbuilt.

## D-10 The history remediation, and old shell caches

**Question.** PR #51's procedure (`docs/audit/quran-geometry-history-remediation.md`) is prepared and
not executed. It needs your authorisation for the force-push of 14 branches, branch deletion, a GitHub
Support request and contacting fork owners. Separately: should the mobile app refuse to run, or warn,
when it finds a device that still holds the removed geometry in an old shell cache?

**Recommendation.** Keep them separate. The app cannot reach an old browser cache on the same phone
(different storage), so a mobile-side warning would only confuse. The history work stays its own
decision, with its own risk, and it is not part of any mobile phase.

## D-11 The `window.claude` host bridge

**Question.** `boot()` (`js/app.js:443`) still supports a Firestore-shaped host (`startDb()`
`js/app.js:426`) that only exists when the page is embedded in another host. In a packaged app it is
dead code. Remove it in Mobile 2, or keep it?

**Recommendation.** Remove it, in its own PR, with the dead branches and the `revoked` path, once you
confirm nothing else uses that host. It is the only second storage backend left in the code.

## D-12 The service worker inside the app

**Question.** Do you want the packaged app to keep the service worker for the content, mushaf, font
and audio caches, or to move downloads to the filesystem in Mobile 6 and retire it there?

**Recommendation.** Keep it in Mobile 1 and measure; decide in Mobile 6 with numbers. I am not
recommending removal now, because the content cache and the audio cache are the parts that work.

## D-13 Registering the new skill in `AGENTS.md`

**Question.** The new project skill is at `.agents/skills/hayati-native-mobile/SKILL.md`. Should
`AGENTS.md` list it alongside the other 14?

**Why I did not do it.** `AGENTS.md` is the file that governs every agent in this repository, another
agent is active in the same tree, and the recent video-sources work deliberately left `AGENTS.md`
alone. A one-line addition is yours to approve.

**Recommendation.** Yes, one line, in the same PR that first uses the skill (Mobile 1), not in this
documentation-only PR.

## D-14 Usage access for digital wellbeing

**Question.** Do you want the app to read Android usage statistics (a special permission granted in
system settings) to show how much time went into other apps?

**Recommendation.** Only if you would actually use it, and only on-device with no transmission. It is
the most sensitive permission in the whole plan and the easiest to misread.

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
