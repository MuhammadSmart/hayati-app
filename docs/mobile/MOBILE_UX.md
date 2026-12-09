# Mobile experience

Planning artifact only. Nothing here changes the current UI, and no screenshot in this document is a
rendering of the app: the wireframes are conceptual sketches in text, drawn to fix layout decisions
before any code exists.

The rule the whole document serves, from the owner's brief: the app must feel like a deliberate
mobile product, not a website in a container. The existing design system stays
(`docs/DESIGN_SYSTEM.md`, tokens in `css/app.css:2-12` refined in `css/today.css:3-14`).

## 1. Audit of the app as it is on a phone today

Every line names the code that decides the behaviour. "Verdict" says whether mobile work changes it.

| Area | What the code does now | Evidence | Verdict |
|---|---|---|---|
| Bottom navigation | five destinations: اليوم، استكشف، تسجيل، العبادات، حياتي | `BNAV` `js/shell.js:136`, `updateBnav()` `:140` | keep; it already matches the roadmap's proposed mobile primary navigation (`docs/PRODUCT_ROADMAP.md` §4 line 60) |
| Reach beyond the bottom bar | 19 further destinations live in a "more" sheet | `MORE_LINKS` `js/shell.js:138` | keep as the secondary layer; audit the order once, in Mobile 3 |
| Top bar | brand, tab row, language button; sticky, offset by `env(safe-area-inset-top)` | `css/app.css:36` | keep; the tab row is hidden on phones and the bottom bar takes over |
| Touch targets | a 44 px pass landed in Phase 1; the reader's own bars are 44 px and 48 px | `css/interaction.css` (5 declarations of `44px`), `js/app.js:1746` | keep, and re-measure on device in Mobile 3 (the last recorded measurement, `docs/phase-1/BASELINE.md`, counted 35 of 55 controls under 44 px before that pass) |
| Safe areas | top, left, right, bottom insets all consumed | `css/app.css:31,35,36,188,375,376` | keep; the `SystemBars` plugin can also inject `--safe-area-inset-*` (Capacitor 9 config docs) and that must be reconciled with these rules, not doubled |
| Arabic RTL | `dir="rtl"` on the document, `L(ar, en)` for every string, `loc()` for dates | `index.html`, `js/app.js:10-11` | keep; the widget and notification surfaces are the new risk |
| English | a language button, `hayati-lang`, full second string table | `js/app.js:9`, `applyLang()` `js/app.js:15` | keep |
| Dark mode | `prefers-color-scheme` with a `data-theme` override | `css/today.css:13-21`, `css/app.css:428-429` | keep; the native system bars must follow the same value or the app looks broken at the edges |
| Native back | `history.pushState` for the sheet, `popstate` closes it; per-route scroll restore | `js/interaction.js:114-125`, `:130-145` | Mobile 3 maps the hardware back button onto this exact order |
| Gestures | the mushaf page turn, the clip viewer's swipe, and the sheet's drag | `MNav` `js/shell.js:225`, `#watch` in `js/explore.js` | conflict risk: an edge swipe for "back" would fight the page turn. Decision: no system gesture navigation override, no edge-swipe handler |
| Keyboard | plain text inputs; the sheet is a dialog with a focus trap | `js/interaction.js` dialog controller, `tests/e2e/keyboard.js` | Mobile 3 tests the keyboard over the sheet (resize, scroll into view, Enter submits or not) |
| Loading states | a 10 s "stale" timer in `startDb()`; `needScript()` gives a lazy script 8 s | `js/app.js:429`, `js/app.js:2398` | keep; in the app there is no network for the shell, so these timers must not fire spuriously |
| Empty states | the setup card and per-card empty copy | `js/today.js:196` | keep; the first-run card gains the import entry point (see `STORAGE_MIGRATION.md` §4) |
| Offline states | the app is offline-first and shows nothing special when offline; only the data-cache warm reports failures | `sw.js` `postMessage({type:"hayati-data-cache", failed})`, `js/shell.js:725` | Mobile 3 adds one honest line when a network-only action fails (Quran audio, YouTube embed) |
| Permission prompts | none today (the app asks for no permission) | no `geolocation`, `Notification`, `getUserMedia` in `js/` | new in Mobile 2 and later; each one is pre-explained in place, never on launch |
| Small screens | tested at 320 px and 390 px | `docs/TEST_REPORT.md`, `tests/e2e/phase3b.js` | keep; the widget surfaces need their own 2x1 minimum layout |
| Large screens and foldables | two lanes from 900 px, a 720 px column between 700 and 899 px, a 3-column board at 1100 px | `css/app.css:397,409,438`, `docs/EVALUATION.md` iteration 4 | Mobile 3 adds window size classes so a foldable's hinge and posture do not split a card |
| Scroll performance | whole-page re-render on state change (`render()` `js/shell.js:7`); `content-visibility` rules were removed in 3.x | `js/shell.js:7`, `CHANGELOG.md` 2026-12-06.24 | measure on device in Mobile 3; a WebView is slower than Chrome and the re-render cost is the first suspect |
| Typography | two families, system font for the first 1.5 s, then the bundled faces | `js/boot.js` (fonts link added after `load` + 1500 ms), `css/fonts.css` | keep; in the app the fonts are local, so the delay can be removed or shortened, which is a measurable win |
| Accessibility | axe 0 critical/serious on 10 routes, focus survives re-render, live region for reorder | `tests/e2e/axe.js`, `docs/EVALUATION.md` | keep; Mobile 3 re-runs axe inside the WebView and adds TalkBack checks the browser cannot prove |

### Two defects found while auditing, both small and both pre-existing

1. `js/app.js:232` tells the person "لم يتم حفظ التغيير. تأكد من الاتصال بالإنترنت." ("Couldn't save that
   change. Check your connection.") when a local write fails. In local mode there is no connection
   involved. It is a copy bug, not a data bug, and it should say the storage is full or unavailable.
2. The toast that reports it sits at `bottom: calc(84px + env(safe-area-inset-bottom))`
   (`css/app.css:188`), which clears the bottom bar in the browser; inside the app the bar is the same
   height, so it still clears, but the value should be derived from the bar's real height rather than a
   constant. Low risk, worth fixing in Mobile 3 with the other chrome work.

## 2. Information architecture on a phone

The phone IA stays what the app already ships. What mobile adds is not a new structure but three
entry points outside the app:

```
launcher icon ─┬─ tap ───────────────► اليوم (the Today page)
               ├─ long press ────────► shortcuts: سجّل مصروف · سجّل مهمة · افتح القرآن · وقفة · أكمل آخر درس
               └─ widget tap ────────► the page the widget shows

notification ──┬─ tap ───────────────► العبادات (prayer page, that prayer's row)
               └─ action (if approved) ► «سجّل» with a 30 s undo inside the app
```

Inside the app, nothing moves in Mobile 1 to 3. The one proposed change is a "settings" grouping in
حياتي (the My Life hub) for the new native controls (notifications, widgets, biometric lock, storage,
backup encryption), because scattering them across existing cards would make them undiscoverable.

## 3. Conceptual wireframes

Sketches only. Arabic labels are the real copy where the app already has it.

### 3.1 Android home screen (launcher and widgets)

```
┌──────────────────────────────────────┐
│  ١٢:٤١                      ٩ ديسمبر │
│                                      │
│  ┌────────────────┐ ┌──────────────┐ │
│  │  حياتي         │ │  حياتي       │ │
│  │  العصر         │ │  القرآن      │ │
│  │  ٣:٤٢ م        │ │  صفحة ١٢٤    │ │
│  │  بعد ٤٨ دقيقة  │ │  ✓ ٣ / ٥     │ │
│  └────────────────┘ └──────────────┘ │
│                                      │
│  ┌────────────────────────────────┐  │
│  │  حياتي · أول ٣                 │  │
│  │  □ مراجعة سورة البقرة          │  │
│  │  □ مصاريف الشهر                │  │
│  └────────────────────────────────┘  │
│                                      │
│  [حياتي]  [غيره]  [غيره]  [غيره]     │
└──────────────────────────────────────┘
```

The first set (D-08) is two 2x1 widgets (prayer, Quran) and one 4x2 (daily tasks); sizes are a per-widget setting
and more widgets can be added later. The snapshot behind them is a small,
non-sensitive projection written by the app when the widget is enabled, never the store itself (see
`NATIVE_FEATURES.md` W5/D1). No amounts, no reflection text, no health numbers.

### 3.2 Prayer widget

```
┌────────────────────────┐
│ العصر          ⏱       │
│ ٣:٤٢ م                 │
│ بعد ٤٨ دقيقة           │
│ ─────────────────────  │
│ الفجر ✓  الظهر ✓  العصر │
└────────────────────────┘
```

States: next prayer (above), prayer now (the time turns to "الآن" for 20 minutes), after Isha (shows
Fajr tomorrow with "بكرة"), and no city set (shows "حدّد مدينتك" and opens the prayer settings, not
the app's home).

### 3.3 Quran progress widget

```
┌────────────────────────┐
│ القرآن اليوم           │
│ ▓▓▓▓▓▓░░░░  ٣ / ٥      │
│ صفحة ١٢٤ · الحزب ٦     │
│ [كمّل]                 │
└────────────────────────┘
```

"كمّل" opens `#mushaf` at the stored page. If the person has a plan (`qplans`), the same widget shows
the plan's session instead of the free goal, because two competing targets on one widget is a
product lie.

### 3.4 Quick expense entry

```
┌────────────────────────────────┐
│  سجّل مصروف                ✕   │
│                                │
│  ١٢٥                           │
│  [ج.م]                         │
│                                │
│  [أكل] [مواصلات] [بيت] [تاني]  │
│  (most used three, from history)│
│                                │
│  ملاحظة (اختياري)              │
│                                │
│  [ حفظ ]                       │
└────────────────────────────────┘
```

Opened from the shortcut, straight onto this sheet over the Today page, not over a blank route. The
amount field is focused and the numeric keyboard is up. Category chips come from the person's own
history (`exerciseHistory()` is the existing precedent for that pattern). Save shows the toast with
undo (`HUI.toastUndo`, `js/interaction.js:29`).

### 3.5 Interactive prayer notification

```
┌────────────────────────────────────┐
│ حياتي · الآن                       │
│ حان وقت العصر                      │
│ [سجّل]  [افتح]                     │
└────────────────────────────────────┘
```

Default without the owner's approval for W2: the same notification with one action, "افتح", which
opens the prayer page. The lock-screen text can be reduced to «حياتي · الآن» by a setting.

### 3.6 Evening Muhasabah entry

```
┌────────────────────────────────┐
│  وقفة قبل النوم            ✕   │
│                                │
│  ما الذي أحسنت فيه؟            │
│  ┌──────────────────────────┐  │
│  │                          │  │
│  └──────────────────────────┘  │
│  وما الذي تحب أن تحسّنه غدًا؟  │
│  ┌──────────────────────────┐  │
│  │                          │  │
│  └──────────────────────────┘  │
│                                │
│  [ احفظ الوقفة ]  [ لاحقًا ]   │
└────────────────────────────────┘
```

The window logic already exists: the card appears in the hour before the bedtime set in settings,
with an off/30/60/90 lead time (`CHANGELOG.md` 2026-12-09.04). The notification, if approved, uses the
same window and fires once per evening, never twice, and never on a day the person already recorded.

### 3.7 Native share sheet (out)

```
┌────────────────────────────────┐
│  شارك                           │
│  ┌──────────────────────────┐  │
│  │ «وقت تقضيه في حياتي، مش   │  │
│  │ وقت تضيعه من حياتك»       │  │
│  └──────────────────────────┘  │
│  [واتساب] [تلجرام] [نسخ] [أخرى] │
└────────────────────────────────┘
```

Replaces the `wa.me` link at `js/pause.js:442`, which currently hard-codes WhatsApp. The shared text is
the person's own words or a line they chose; no record is ever shared from this sheet.

### 3.8 First-time data migration

```
┌────────────────────────────────┐
│  حياتي                         │
│                                │
│  عندك بيانات في المتصفح؟       │
│  انقلها هنا مرة واحدة.         │
│                                │
│  [ عندي نسخة احتياطية ]        │
│  [ ابدأ من جديد ]              │
│                                │
│  البيانات بتتحفظ على جهازك بس. │
└────────────────────────────────┘

        ▼ after picking the file

┌────────────────────────────────┐
│  النسخة دي فيها:               │
│  • ٢٤١ يوم                     │
│  • ٣٢ مهمة                     │
│  • ١١٨ حركة مالية              │
│  • ٩ صور                       │
│  من نسخة 2026-12-09.05          │
│  ✓ التحقق من الملف تمام        │
│                                │
│  [ دمج ]  [ استبدال ]  [ إلغاء ]│
└────────────────────────────────┘
```

The counts and the source version are shown before any write, the digest line is the new part, and the
cancel button is not smaller than the others. Nothing is deleted in the browser.

### 3.9 Biometric access

```
┌────────────────────────────────┐
│                                │
│           حياتي                │
│                                │
│      افتح ببصمة الإصبع         │
│                                │
│         [ افتح ]               │
│                                │
│  الحماية دي بتمنع الفتح،      │
│  لكنها مش بتشفّر البيانات.     │
└────────────────────────────────┘
```

The last line is required by the brief and is not a footnote: it is on the same screen, in the same
size, before the person relies on the lock.

### 3.10 Offline content management

```
┌────────────────────────────────┐
│  المحتوى على جهازك             │
│                                │
│  المصحف        ٦٠٤ صفحة · ٥٦ م  │
│  ▓▓▓▓▓▓▓▓▓▓▓▓  ١٠٠٪  [احذف]    │
│                                │
│  التلاوة       ٣ سور · ١٢ م     │
│  ▓▓▓▓░░░░░░░░  ٣٣٪   [كمّل]    │
│                                │
│  محتوى استكشف  ٥٥٧ عنصر · ٢ م   │
│  ▓▓▓▓▓▓▓▓▓▓▓▓  ١٠٠٪            │
│                                │
│  المساحة الحرة: ٤.٢ جيجا        │
│  [ نزّل كل التلاوة (١٨ م) ]     │
└────────────────────────────────┘
```

Numbers come from a real measurement (`navigator.storage.estimate()` where available, filesystem
sizes in the app) and from the staged manifest, never from a hard-coded guess. Deleting a download
never touches a record.

## 4. Design constraints that the wireframes must not break

1. One strong object per screen (`docs/DESIGN_SYSTEM.md` principles). A widget is one object.
2. No new colors, no new radii, no new shadows. The widget uses the same tokens, which means the
   widget's colours must be defined from `css/today.css` values, in one place.
3. No decorative metrics. A widget that shows a number the person did not ask to see is clutter.
4. Arabic first. Every widget and notification string exists in both languages before it ships, and
   the Arabic is written first.
5. Nothing in a notification, a widget or a lock screen shows financial amounts, reflections, health
   data or prayer names unless the person turned it on.
6. No streak, no score, no "you missed" copy, no badge. `AGENTS.md` rule 9 and
   `hayati-meaningful-engagement`.

## 5. What has to be measured before this document becomes a plan of record

- Real-device screenshots of every route at 360, 390, 412 and 480 dp, Arabic and English, light and
  dark, inside the WebView. Today's evidence is Chrome at 320/390/820/1280 (`docs/TEST_REPORT.md`).
- A tap-target measurement inside the WebView, not in Chrome.
- TalkBack pass on Today, Worship, Quran and the record sheet.
- Time from tap to first paint, on a low-memory device (Mobile 1 and 3 own the numbers).
- The keyboard-over-sheet behaviour on a device with a tall keyboard (Samsung and Pixel differ).

Until those exist, this document is a proposal, and the roadmap's Mobile 3 exit criteria say so.
