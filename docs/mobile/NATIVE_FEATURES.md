# Native feature opportunity matrix

Every feature in the owner's brief §8 is assessed here, one row each, with the same fields. Nothing
in this document is implemented or approved. "Phase" means the Mobile phase that would carry it
(`MOBILE_ROADMAP.md`), and a phase is not a commitment: the owner approves each one.

Legend for the verdict column:
**RECOMMEND** = clear value, fits the product, low policy risk. **EVALUATE** = worth building only if a
named condition holds. **POSTPONE** = not before a later phase, and possibly never. **REJECT** = the
web app already does it as well, or it conflicts with the product's rules.

## 0. The test every native feature has to pass

From the owner's brief: "Native features must provide meaningful functionality beyond website
installation." Concretely, a feature passes only if it clears all four:

1. It cannot be done, or cannot be done reliably, in the installed PWA on Android today.
2. It serves something the person already does in Hayati, or removes a step they take every day.
3. It does not add a notification, a badge, a streak or a prompt unless the person asked for it
   (`AGENTS.md` rule 9, `hayati-meaningful-engagement`).
4. It does not send anything off the device, and it does not need an account.

## 1. Summary matrix

Value is my judgement on the product's own terms, not engagement metrics. "Web today" names the
existing alternative in this repository.

### Worship and Quran

| # | Feature | Value | Web today | Android | iOS later | Phase | Verdict |
|---|---|---|---|---|---|---|---|
| W1 | Prayer time notifications | high | none (no `Notification` use anywhere in `js/`) | local scheduling, exact alarms | local notifications | 5 | RECOMMEND |
| W2 | Interactive prayer logging from the notification | high | 2 taps in `viewPrayers()` | notification actions | notification actions | 5 | APPROVED by the owner on 2026-12-09 (D-05) with conditions, Mobile 5 only |
| W3 | Qibla compass | medium | none | rotation vector sensor | CoreLocation heading | 7 | EVALUATE |
| W4 | Location-assisted prayer calculation | medium | manual city (`prayerCfg()` `js/app.js:28`) | coarse location, one shot | CoreLocation | 3 | EVALUATE |
| W5 | Quran reading widget | high | none | App Widget | WidgetKit | 4 | RECOMMEND |
| W6 | Hifz and revision widget | medium | none | App Widget | WidgetKit | 4 | RECOMMEND |
| W7 | Background Quran audio | high | `qrPlay()` stops when the page is not foreground | foreground service + MediaSession | AVAudioSession | 6 | RECOMMEND |
| W8 | Lock screen media controls | high | `MediaSession` partially via the browser | MediaSession in the service | MPNowPlayingInfo | 6 | RECOMMEND |
| W9 | Offline audio downloads | high | per-ayah files in `hayati-quran-audio` cache (`js/app.js:1618`) | filesystem + integrity check | filesystem | 6 | RECOMMEND |
| W10 | Recitation recording | medium | none | MediaRecorder / AudioRecord | AVAudioRecorder | 6 | EVALUATE |
| W11 | Repeated passage playback | high | the existing player (`qrPlayAt()`, `qrPlay()`) can loop a passage list with no native API | not needed | not needed | n/a | REJECT as native (build it in the web app) |
| W12 | Screen wake lock | low | `navigator.wakeLock` where supported | FLAG_KEEP_SCREEN_ON | UIApplication idle timer | 3 | EVALUATE |
| W13 | Quran revision reminders | medium | none | local notifications | local notifications | 5 | RECOMMEND |

### Daily life

| # | Feature | Value | Web today | Android | iOS later | Phase | Verdict |
|---|---|---|---|---|---|---|---|
| D1 | Home screen widgets | high | none | App Widget | WidgetKit | 4 | RECOMMEND. Owner D-08: first set is prayer times, Quran progress, daily tasks; more can be added independently; customizable |
| D2 | App shortcuts (long press icon) | high | manifest `shortcuts` (only in an installed PWA) | `shortcuts.xml` | UIApplicationShortcutItem | 4 | RECOMMEND |
| D3 | Quick task creation | high | `record.js` sheet | shortcut + widget | same | 4 | RECOMMEND (via D2) |
| D4 | Quick expense recording | high | `record.js` sheet | shortcut + widget | same | 4 | RECOMMEND (via D2) |
| D5 | Muhasabah reminders | medium | none | local notification, one per evening | local notification | 5 | RECOMMEND, using the existing window |
| D6 | Daily and weekly summaries | low | in-app `insights.js` | would be a notification | same | 5 | REJECT as a push; keep in-app |
| D7 | Calendar integration | low | none | `CalendarContract` insert | EventKit | 7 | POSTPONE |
| D8 | Native share target (out) | medium | `wa.me` link in `js/pause.js:442` | Sharesheet | UIActivityViewController | 7 | RECOMMEND |
| D9 | Share target (in) | low | none | intent filter | share extension | 7 | EVALUATE |
| D10 | Voice input | low | the system keyboard's own dictation already works in every text field | extra plugin adds nothing | same | n/a | REJECT |
| D11 | Document and receipt scanning | medium | photo downscaled by `readPhoto()` `js/app.js:863` | ML Kit document scanner | VisionKit | 7 | EVALUATE |
| D12 | Biometric access protection | medium | none | `BiometricPrompt` | LocalAuthentication | 2 | RECOMMEND (gate only, never encryption) |
| D13 | Local encrypted backups | high | plain JSON export (`buildBackup()`) | WebCrypto AES-GCM, no permission | CryptoKit | 2 | RECOMMEND |

### Health and fitness

| # | Feature | Value | Web today | Android | iOS later | Phase | Verdict |
|---|---|---|---|---|---|---|---|
| H1 | Health Connect read | medium | manual gym and body records (`viewGym()`, `bodyCard()`) | Health Connect | HealthKit | 7 | EVALUATE, policy gate first |
| H2 | Health Connect write | low | manual records only | Health Connect | HealthKit | 7 | POSTPONE |
| H3 | Steps and distance | medium | manual | Health Connect or `SensorManager` | HealthKit | 7 | EVALUATE with H1 |
| H4 | Sleep | low | none | Health Connect | HealthKit | 8 | POSTPONE |
| H5 | Weight records | medium | manual in `bodyCard()` | Health Connect | HealthKit | 7 | EVALUATE with H1 |
| H6 | Consent and provenance UI | required if H1 ships | n/a | per-type consent screens | HealthKit sheet | 7 | REQUIRED with H1 |

Health Connect is not a neutral integration. Google Play restricts it to apps with "approved health,
fitness, medical care, or health research core use cases" and requires a declaration
(https://support.google.com/googleplay/android-developer/answer/9888170, read 2026-12-09). Hayati's
core use case is a personal life dashboard, not a health app, so a submission that declares Health
Connect access may be refused. That is the gate on H1: get the policy answer before writing code, and
do not build H3 to H5 before H1 is approved. Manual records stay the default either way.

### Learning

| # | Feature | Value | Web today | Android | iOS later | Phase | Verdict |
|---|---|---|---|---|---|---|---|
| L1 | Offline learning packages | medium | content cache already stores packages (`js/content-store.js`) | explicit per-path download | filesystem | 6 | EVALUATE (mostly web work) |
| L2 | Spaced repetition reminders | medium | review queue in Learn | local notification | local notification | 5 | EVALUATE |
| L3 | Learning progress widget | low | none | App Widget | WidgetKit | 4 | POSTPONE |
| L4 | Native audio learning | medium | `speechSynthesis` for one pronunciation (`js/shell.js:496`) | TTS engine | AVSpeechSynthesizer | 7 | POSTPONE |
| L5 | Download management screen | high | none; storage is invisible | filesystem + storage report | filesystem | 6 | RECOMMEND |
| L6 | Resume last lesson shortcut | medium | hash route | shortcut | shortcut | 4 | RECOMMEND (via D2) |

### Digital wellbeing

| # | Feature | Value | Web today | Android | iOS later | Phase | Verdict |
|---|---|---|---|---|---|---|---|
| B1 | Screen usage insights | medium | none: the app measures nothing about other apps (no usage code in `js/`) | `UsageStatsManager` behind a special permission | DeviceActivity | 8 | EVALUATE, strict rules |
| B2 | Android usage statistics access | same as B1 | n/a | `PACKAGE_USAGE_STATS` granted in system settings | n/a | 8 | EVALUATE |
| B3 | Intentional focus sessions | high | `pause.js` breathing, the calm round | in-app timer only | same | 8 | RECOMMEND (in-app) |
| B4 | Blocking other apps | low | n/a | needs Accessibility or Device Admin | needs Screen Time API | n/a | REJECT |
| B5 | Interventions for excessive use | low | none | notification or overlay | same | 8 | POSTPONE with a written policy |
| B6 | Meaningful alternatives to scrolling | high | Explore, Learn, games, `#watch` | widget + shortcut into them | same | 4 | RECOMMEND (via D1, D2) |
| B7 | iOS Screen Time | n/a now | n/a | n/a | Family Controls entitlement | 10 | POSTPONE |
| B8 | Smartwatch | low | n/a | Wear OS module | watchOS app | 10 | POSTPONE |

### Advanced, evaluated without committing

| # | Feature | Verdict | Reason |
|---|---|---|---|
| A1 | Quick Settings tiles | POSTPONE | a tile is a shortcut; D2 covers the need with less surface |
| A2 | Samsung S Pen | REJECT | no evidence of use in the product or in the owner's requests |
| A3 | Foldable and tablet layouts | RECOMMEND (Mobile 3) | `css/app.css` already has a 900 px breakpoint and a 720 px column; foldables need window size classes, not a new design |
| A4 | Wear OS companion | POSTPONE (Mobile 10) | a second UI to maintain for one device class |
| A5 | Widget customization | APPROVED (D-08, replaces POSTPONE) | sizes, displayed fields and privacy per widget, designed in from the first widget; the test matrix is managed by one shared configuration model, see ADR 0014 |
| A6 | Sharesheet integration | see D8 | |
| A7 | App Links | REJECT until a custom domain exists | App Links need `https://<host>/.well-known/assetlinks.json` on the host that the link uses. The app is served from `muhammadsmart.github.io`, a host the owner does not control, so the file cannot be placed at the domain root and verification cannot succeed. A custom domain is a prerequisite, not a plugin |
| A8 | On-device OCR | EVALUATE with D11 | same dependency; do not add two |
| A9 | On-device speech recognition | REJECT | the keyboard already dictates; a second recogniser adds a permission and a download |
| A10 | On-device intelligence (small models) | POSTPONE | tens to hundreds of MB in the APK, and the product has no feature that needs it |
| A11 | Optional encrypted cross-device sync | POSTPONE (Mobile 10+) | needs a server, which ADR 0011 forbids without an explicit owner decision |
| A12 | Android system backup integration | RECOMMEND as a decision in Mobile 2, default OFF | `android:allowBackup` defaults to true, which uploads app data to the person's Google Drive. For an app holding worship records, financial entries and reflections, the default must be off with an explicit export instead |

## 2. Detail on the features that matter

Each block answers the brief's fields for the features a phase would actually carry.

### W1 Prayer time notifications

- **User value.** The five prayers are the spine of the day and the app already computes them
  (`prayerTimes()` `js/app.js:153`, `nextPrayer()` `js/app.js:167`, method and city in `prayerCfg()`
  `js/app.js:28`). A notification at the prayer's own minute is the one thing a PWA cannot do
  reliably on Android.
- **Relationship to existing functionality.** Extends the prayer card and `viewPrayers()`; no new data.
- **Android feasibility.** `@capacitor/local-notifications` schedules locally; Android 13+ needs
  `POST_NOTIFICATIONS`; exact delivery needs `SCHEDULE_EXACT_ALARM` on Android 12+ and users can
  still turn exact alarms off in settings, which the plugin exposes through
  `checkExactNotificationSetting()` (https://capacitorjs.com/docs/apis/local-notifications, read
  2026-12-09). `USE_EXACT_ALARM` (Android 14) avoids the prompt but Play restricts it to alarm-clock
  and calendar use cases, so it is not proposed.
- **iOS feasibility.** Local notifications work; the same schedule model applies.
- **Permissions.** `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`.
- **Plugin and maintenance.** First-party `@capacitor/local-notifications`, actively released (the
  docs reference 8.3.0 behaviour).
- **Offline.** Fully offline; the schedule is local.
- **Privacy.** Notification text on the lock screen reveals prayer practice. Default: title only
  («حياتي»), body configurable, and a "hide prayer name on lock screen" setting that the person turns
  on. This is the sensitive-content rule the brief asks for.
- **Battery.** One scheduled alarm per prayer per day, refreshed on timezone change and date rollover.
  No polling.
- **Security.** None beyond the lock-screen exposure above.
- **Complexity.** Medium: 25 prayers need re-scheduling on app open, on timezone change, on reboot
  (the plugin reschedules persisted notifications), and after a city or method change.
- **Dependencies.** W1 before W2, W13, D5.
- **Testing.** Per-prayer schedule correctness against `prayerTimes()` for 30 days and two cities;
  permission denied path; reboot path; timezone change; date rollover at midnight; Doze.
- **Play policy.** Notification permission use is routine; no declaration needed. Must not be used for
  marketing (there is nothing to market).
- **Phase.** Mobile 5, after the owner approves a written notification policy.

### W2 Interactive prayer logging from the notification

- **User value.** Recording a prayer becomes one confirmation on the notification instead of opening the app.
- **Owner decision (D-05, 2026-12-09).** Approved as a future feature, in Mobile 5 and not before. This replaces the
  earlier "evaluate, lean against" position.
- **Risk.** A notification action that logs "prayed" can log a prayer the person has not prayed, which
  turns a record of worship into noise. The app's own principle ("الصلاة اللي مش مسجّلة مش معناها إنها
  فاتت", CHANGELOG 2026-12-08.73) says unrecorded is not missed.
- **Conditions, all required.**
  1. The person deliberately confirms the prayer was performed. A tap on the notification body only opens the app.
  2. The action carries the prayer id and the local date it was scheduled for, and the handler records exactly that
     prayer on that date, not "the current prayer" and not "today" computed later.
  3. A second confirmation for the same prayer and date does not create a second record.
  4. Undo is available, in the app and for at least 30 seconds after the confirmation.
  5. Scheduling uses the person's timezone, recomputed on timezone change, reboot and date rollover.
  6. A prayer without a confirmation is never marked missed or done by any background path.
- **Tests (Mobile 5).** Duplicate action delivery, action after midnight, action after timezone change, undo,
  and a check that no code path writes a prayer record without a person's action.
- **Phase.** Mobile 5, after the written notification policy is approved.

### W5 / W6 / D1 Widgets

- **User value.** A widget is the only surface that shows a value without opening the app. The first set,
  fixed by the owner (D-08): next prayer with its time, today's Quran portion (page and done/left), and today's
  tasks. The set is not capped at three. Each later widget is its own provider with its own snapshot section, added
  without touching the others, and each can be customized (sizes, displayed fields, privacy).
- **Relationship.** Reads the same records: `state.days[k].prayers`, the Quran goal in
  `settings.quran`, the top three priorities from `today.js`.
- **The hard part, and the architectural constraint.** An Android widget cannot read the WebView's
  localStorage. The widget needs its data from somewhere a native process can read. Three options:
  1. a small native preference file written by the app on every save (through a Capacitor plugin or a
     tiny local plugin): the widget reads that file. Simple, but it duplicates a projection of the
     data outside the WebView.
  2. a headless JS context in the widget provider: heavy, slow, and it would run the app's scripts in
     a second place.
  3. a `RemoteViews` update driven by a scheduled job that asks the app to publish a snapshot when it
     is next opened: stale between launches.
  Recommendation: option 1 with a deliberately tiny, non-sensitive snapshot (next prayer time and
  name, Quran pages done and goal, task count), written only when the person enables the widget, and
  documented as a copy, not a second source of truth. The snapshot must never include financial
  amounts, reflections or health data.
- **Permissions.** None.
- **Privacy.** The lock-screen/home-screen exposure rule applies: every widget starts with sensitive fields hidden
  (no amounts, no reflection text, no health value, no photo). Showing more is a per-widget setting the person turns
  on; the default never changes with a software update.
- **Customization (D-08).** Per widget: the sizes it offers, which non-sensitive fields it displays, and its privacy
  setting. The configuration is stored in the same small native preference file as the snapshot, keyed by widget id.
- **Testing.** Snapshot correctness after each record type; widget with an empty profile; RTL layout in
  the widget; two languages; dark and light; device restart; app data cleared.
- **Phase.** Mobile 4.

### W7 / W8 / W9 Background audio, media controls, offline audio

- **User value.** Quran listening is the most-used audio path in the app (`qrPlay()`,
  `qrDownload()`), and today it stops when the phone is locked or the app is backgrounded.
- **Android feasibility.** A foreground service with a `MediaSession` and a persistent notification;
  audio files fetched from `https://everyayah.com/data/` (`js/app.js:1618`) and stored on the
  filesystem.
- **Permissions.** `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`
  for the media notification on Android 13+.
- **Licensing.** The audio is third-party. Before any download feature ships, the recitation's terms
  must be recorded in `NOTICE.md` the way the mushaf and tafsir already are. This is a Mobile 6 gate.
- **Complexity.** High: a media session, a queue, gapless behaviour, and the app's own playback state
  (`QR` object in `js/app.js`) must stay the single source of truth for what is playing.
- **Testing.** Lock screen controls, headset unplug, incoming call, audio focus loss, background
  kill, download resume, checksum, storage full.
- **Phase.** Mobile 6.

### D12 Biometric access protection

- **User value.** A person handing their phone to someone else does not expose their reflections,
  money and worship records.
- **What it is not.** It is a gate, not encryption. Android's `BiometricPrompt` unlocks a UI; the data
  behind it is still plain localStorage in the app's private directory. The brief requires this be
  stated plainly, and the settings screen must say it in Arabic and English.
- **Failure modes to design.** No biometrics enrolled; too many attempts; device without a secure
  lock screen; the person forgets and needs a recovery path that does not lock them out of their own
  data forever (recommendation: biometrics can be disabled by re-authenticating with the device
  credential, and the data is never gated behind an app-only secret).
- **Phase.** Mobile 2.

### D13 Local encrypted backups

- **User value.** Today the backup is a plain JSON file with the person's whole life in it
  (`buildBackup()` `js/app.js:320`). An optional passphrase-encrypted backup (WebCrypto AES-GCM, PBKDF2
  or Argon2 where available) makes the file safe to store in a cloud drive.
- **Constraint.** The import path must accept both encrypted and plain files, and an encrypted file
  must fail loudly and safely on a wrong passphrase, with no partial write.
- **Where the key lives.** Nowhere. The passphrase is typed at export and at import, never stored.
  That is the only design that keeps the "no accounts" rule and still protects the file.
- **Phase.** Mobile 2.

### B1 / B2 Screen usage insights

- **User value.** The app's stated purpose includes replacing habitual scrolling with something
  better. Knowing how much time went into short-video apps is the honest input to that, and today the
  app has no measurement of any other app at all.
- **Android feasibility.** `UsageStatsManager` with `PACKAGE_USAGE_STATS`, a special permission the
  person grants in system settings. It is not a runtime permission and cannot be requested in-app.
- **Hard rules** (these come from the brief and from `hayati-meaningful-engagement`):
  no Accessibility Service, no device admin, no overlay, no per-app blocking, no shaming copy, no
  streaks, no score, no upload. Data stays in the WebView's own store and is deleted when the person
  clears it.
- **Play policy.** Usage access is a sensitive capability; the store listing must declare why. This
  needs verification in the Play Console before code, in Mobile 8.
- **Phase.** Mobile 8, EVALUATE.

### A12 Android system backup

- **Finding.** Android's `allowBackup` defaults to true, so the app's private data is eligible for
  upload to the person's Google Drive backup. For this app that is a silent export of worship records,
  money entries, reflections and photos.
- **Decision proposed.** `android:allowBackup="false"` plus explicit `dataExtractionRules` that exclude
  everything, with the app's own export as the only backup path. The alternative (allow it and trust
  the person's Google account) contradicts "no telemetry, data leaves only when the person exports
  it".
- **Phase.** Mobile 2, and it is a one-line manifest decision that must not be forgotten.

## 3. What is not on the list, and why

- No push notifications of any kind: they need a sender and therefore a server (ADR 0011), and
  `docs/PRODUCT_ROADMAP.md` §4A line 151 already reaches the same conclusion.
- No analytics, crash reporting or remote config.
- No accounts, no sync, no sharing of records with other people.
- No social or comparative features.
- No streaks, badges for engagement, or re-engagement campaigns.
