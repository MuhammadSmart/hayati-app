# Information value audit (issue #28)

Working document. Every finding here was read off a rendered screen, not off the source alone: each was opened at
390x844 with the synthetic fixture named in the row, Arabic, light theme, and the text dumped in reading order.
Confirmed findings are separate from hypotheses, and nothing is listed just to make the list longer.

The rule applied to every element: it must carry new information, a meaningful interpretation, essential context, a
distinct action, orientation, accessibility, or error prevention. If it carries none, it is removed, merged or folded.
Missing records are never treated as failure, and the clarification lines that stop a wrong reading (for example
«الصلاة اللي مش مسجّلة مش معناها إنها فاتت» and the single-scale note on the finance chart) are kept.

## Coverage so far

| Screen | Route | Fixture | Period | Status |
| --- | --- | --- | --- | --- |
| Worship insights | `#prayers/insights` | `tests/fixtures/insights.js` `rich` | week | audited |
| Fitness insights | `#gym/insights` | `rich` | week | audited |
| Finance insights | `#money/insights` | `money` | month | audited |
| Learning insights | `#learn/insights` | `courses` | month | no insights mode exists for Learning (no `.ix-page`); recorded, nothing to audit |
| Today, Worship track, Fitness track, Finance track, Work, Life and roles, Explore, Library, Reflection and progress, Quick record, Settings, Quran reader (redundancy only) | — | — | — | not yet audited |
| Empty, loading, error and partially populated states; English; dark theme; 1280x900 desktop; 360x800 narrow | — | — | — | not yet audited |

## Confirmed findings

### Worship insights (`#prayers/insights`), week, rich fixture

| # | Component | What is shown | Where the same information already appears | Source | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 | Prayer card, one line per prayer | «الفجر: سجّلت إنك صليتها يومين»، «الظهر: سجّلت إنك صليتها 3 أيام»، «العصر: … 3 أيام»، «المغرب: … يومين»، «العشاء: … يوم واحد» | The same card's matrix prints the same five counts against the prayer names: الفجر 2، الظهر 3، العصر 3، المغرب 2، العشاء 1 | `js/insights-engine.js:440` (`onePrayer`), `:657` (`prayers-one` fact), rendered by the prayer card in `js/insights.js` | REMOVE (suppress the `prayers-one` fact when the matrix is on the same screen) | This is the owner's own example: a sentence that only restates a visible count. No interpretation is added | P1 |
| W2 | Hero insight line | «قرأت صفحتين النهارده.» | The Quran card's chart already has today's bar, and the day detail line below it says «صفحتين» | `js/insights-engine.js` `quranSmall` | REMOVE (suppress when the same day is on screen with its own value) | Repeats a visible number with different wording, which the brief rules out | P2 |
| W3 | «مكانك دلوقتي» card | The ring reads «212 / من 604» and the list row under it reads «علامتك في المصحف: صفحة 212 من 604» | The ring and the row are the same two numbers in the same card | `js/insights.js:302–303` | MERGE (keep the ring with its accessible label; drop the duplicate row) | Identical information twice inside one card | P1 |
| W4 | Daily portion, three places | Chart key «وردك 4»، day detail «ورد اليوم ده 4 صفحات»، place card row «وردك اليومي 4 صفحات» | Each of the three prints the same setting | `js/insights.js:284`, `:303` | COLLAPSE (keep one: the place card row, which is the only place it reads as a setting rather than a measurement) | A setting shown as if it were three different measurements | P2 |
| W5 | Encouragement under the hero | «الانتظام ده باين في الصورة.» | Nothing: it carries no fact and no interpretation | `js/insights-engine.js:479` | REMOVE (this wording and the same class of general encouragement) | Generic filler; the brief forbids it explicitly | P2 |

### Fitness insights (`#gym/insights`), week, rich fixture

| # | Component | What is shown | Where the same information already appears | Source | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Calendar card insight | «المدة المسجّلة: 47 دقيقة في تمرين واحد.» | The hero chip directly above reads «47 دقايق مسجّلة · لكل التمارين» | `js/insights-engine.js:459` (`minutes`) | REMOVE (suppress when the hero already prints the total) | Same total, same screen, different sentence | P2 |
| F2 | Progression card insight | «أعلى وزن سجّلته في سكوات: 90 كجم (الاثنين 30 نوفمبر).» | The card immediately below, «أفضل أرقامك المسجّلة», prints أعلى وزن 90 كجم · 30 نوفمبر 2026 | `js/insights-engine.js:460` (`pbTop`), tiles in `js/insights.js:485` | MERGE (suppress `pbTop` when a bests tile prints the same value and date) | The same record twice in two adjacent cards | P1 |
| F3 | Encouragement under the hero | «الحركة القليلة جزء من الطريق.» | Nothing | `js/insights-engine.js:497` | REMOVE | Generic filler | P3 |

### Finance insights (`#money/insights`), month, money fixture

| # | Component | What is shown | Where the same information already appears | Source | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Hero insight | «فواتير وإيجار كانت أكبر فئة الشهر ده: 4,200 ج.م من 4,905.15 ج.م.» | The «توزيع المصروف» card prints فواتير وإيجار 4,200 · 86% and then «4,200 ج.م / 86% من المصروف · معاملة واحدة» | `js/insights-engine.js:518–519` (`finTopCat`) | MERGE (keep the distribution card, drop the hero fact) | Same category, amount and share, twice on one screen | P1 |
| M2 | Encouragement under the hero | «الانتظام ده بيخلي الأرقام تحكي بوضوح.» | Nothing | `js/insights-engine.js:546` | REMOVE | Generic filler | P3 |

### Second pass: Today and the Worship track (`#today`, `#prayers`), populated fixture, 390x844, Arabic, light

These four were read off the rendered screens in the same way; the exact source line is pinned during implementation.

| # | Screen and component | What is shown | Where the same information already appears | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Today, the timeline row | «مواقيت الصلاة · الجاي: العشاء 6:17 م» | The hero says «الصلاة القادمة العشاء · بعد 48 د · 6:17 م» and the five tiles print العشاء 6:17 م | MERGE (the timeline row keeps the times it is alone in showing, and drops the "next" repeat that the hero already owns) | The next prayer and its time appear three times above the fold and just below it | P1 |
| T2 | Today, the work line | «خلّصت 2 · 1 كمان في الشغل · مفيش شغل النهاردة» | The same block prints both a remaining-work count and "no work today" | VERIFY, then remove the line that does not apply to the current day | Two opposite statements in one block; at most one can be true | P1 |
| P1 | Worship track, prayer times card | The six times are listed (الفجر 5:05 ص … العشاء 6:17 م) and then printed again in the adjustable table (الفجر (دقيقة) 5:05 ص، الشروق 6:37 ص، الظهر 11:47 ص …) | The two blocks are in the same card and carry the same six times | MERGE (one block that both shows and adjusts the time) | The same six values twice in one card | P1 |
| P2 | Worship track, fasting card | «أيام قضاء متبقية 0» with «فاتني يوم · تراجع» | The same card's table already prints «قضاء 0» | MERGE | Same count twice in one card | P2 |

Hypotheses from this pass, not findings: the rawātib aggregate («السنن الرواتب (12 ركعة) 0% · 0 من 150») against the individual sunnah rows below it; and «77% · 68 من 88 مسجلة», where the percentage and the fraction are the same fact in two forms (the fraction is what makes the percentage checkable, so it is probably right to keep both).

### Third pass: Quran, Adhkar, Work, Money, Reflection (populated fixture, 390x844, Arabic, light)

| # | Screen and component | What is shown | Where the same information already appears | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| Q1 | Money, summary card | «المتبقي 8,835 ج.م» | The next line of the same card reads «98% من الدخل اتوفّر» | MERGE (keep the amount, drop the percentage, or keep the percentage only when it adds a reading the amount does not) | One number in two forms, in one card | P2 |
| Q2 | Money, «الفلوس راحت فين» | بقالة وخضار 120 ج.م، مواصلات 45 ج.م | The transaction list directly above prints the same two amounts with the same categories and dates | MERGE (the breakdown keeps the categories that have no transaction on screen, and stops reprinting single transactions) | Two lists of the same two expenses on one screen | P2 |
| Q3 | Adhkar, category counts | «الأكثر استخدامًا» prints أذكار الصباح والمساء 24، الأذكار بعد السلام 8، أذكار النوم 13 … and «كل الأبواب 132» prints the same categories with the same counts again | Both lists are visible on the page at once | COLLAPSE (one list; the most-used order is the useful one, the full list stays behind its fold) | The same counts printed twice in the same view | P2 |
| Q4 | Work, pressure card | «مهام مفتوحة 3» | The same card prints «جارٍ العمل: 1 · متأخرة 1» and the task list below shows exactly those three tasks | MERGE (keep the components, drop the total, or show the total only where the components are not visible) | A total that is the sum of the numbers printed next to it | P2 |

Hypotheses from this pass, not findings: the Quran card's «1 من 604» against the «أنا في صفحة» input that holds the same number (the input is the control, so it may be the right place for it); the three framings of an empty hifz record (آيات 0 · سور 0 من 114 · جزء عمّ 0/564); the Quran place «1 من 604» against «ختمات: 0»; and Reflection's weekly grid against its per-day rows, which read as a summary and its detail rather than a duplicate.

## Deliberately preserved (looked like candidates, and are not)

- «الصلاة اللي مش مسجّلة مش معناها إنها فاتت.» — stops a wrong reading of an empty cell. Kept.
- «اليوم اللي مفيهوش تسجيل مش معناه إنك ما صرفتش أو ما كسبتش.» — same, for money. Kept.
- The finance chart note «الرسم من الصفر وبمقياس واحد… اختار «المصروف» عشان تشوفه بمقياسه.» — explains why the expense line looks small. Kept.
- «الحصة الوحيدة في الفترة دي. شهر أو سنة بيورّوا الحصص اللي قبلها.» — explains an empty-looking progression. Kept.
- «اعرضها كجدول» on every card — the screen-reader table alternative. Kept.
- «أكتر يوم قرأت فيه: الأحد 6 ديسمبر، 3 صفحات.» — the chart shows the tallest bar but prints no per-day value, so the exact figure is new information. Kept (revisit if per-day values are ever printed).
- Chart keys, units, period labels and the selected-period heading. Kept.

## Hypotheses, not yet confirmed

- H1: the fitness per-session line «أعلى وزن 90 كجم · 3 مجموعات · 17 عدة · الحجم 1,530 كجم» may duplicate the table row underneath when the table is expanded; it may exist for the collapsed state, which would make it the only visible copy. Needs a check of both states before any change.
- H2: the hero subtitles «من تسجيلاتك، من غير تقييم ولا مقارنة» and «من غير حكم على الأرقام» are orientation, but they may be filler. Owner's call rather than mine.
- H3: the finance hero sub «فرق اللي سجّلته، مش رصيد ولا ادخار» and the chart note may overlap in what they prevent; needs both read together before deciding.

## Evidence

`docs/ux-audit/evidence/` holds the rendered before screens for the three audited screens
(`worship-insights-week-ar-before.png`, `fitness-insights-week-ar-before.png`, `finance-insights-month-ar-before.png`),
390x844, Arabic, light, synthetic fixture. After screenshots are added with the implementation.

## Scope added by the owner: reading confirmation in the reader toolbar

The owner approved one reader change for this same PR, which supersedes the earlier "do not reopen the reader" line
for this one thing only. Recording a finished page is a core action and is currently buried in the reader settings under
«وردك», so it moves to the bottom toolbar as its primary action:

- Toolbar, top to bottom: the page progress line («6 / 604»), then one row with playback, «قرأت هذه الصفحة ✓» and the
  bookmark. Page-mode spreads read «قرأت الصفحتين ✓». Secondary controls move into the existing tools sheet; page-jump
  controls that duplicate each other are consolidated, and search, navigation and downloads stay reachable.
- Behaviour: reuse `m-read` and `markPagesRead()`. A confirmation records the displayed page in today's reading, advances
  the khatma bookmark, turns to the next page and gives a brief confirmation. Rapid repeated taps must not record twice,
  while deliberate consecutive confirmations must still work. Page 604 rolls the khatma over.
- Swiping, jumping, opening the Mushaf, selecting an ayah, opening tafsir, playing audio and moving the bookmark never
  count as read. Quran Journey session and planner semantics are untouched.
- With the action in the toolbar, the duplicate confirmation button leaves the page-mode settings sheet; text mode keeps
  its own confirmation.
- The toolbar keeps its auto-hide, never covers Quran text, respects safe-area insets, and the reader and ayah panel
  spacing follow the real toolbar height so the last line of a page stays reachable. 44px targets, both languages, both
  themes, reduced motion. The ayah panel, highlight algorithm, touch detection and swipe direction are not touched.
- Tests: one page, a desktop spread, today's reading progress, bookmark advance, next-page navigation, page 604 rollover,
  duplicate-tap protection, swipe and bookmark without recording, toolbar auto-hide and return, and the existing panel and
  page-turn suites. Evidence: before and after in both languages, both themes, mobile and desktop, toolbar shown and
  hidden, and the panel open.

## What was implemented, and the two findings that were reversed

Implemented in this branch: W1 (no per-prayer sentence), W2 (no today-pages line), W3 (the place card prints the page
once), W4 (the daily portion leaves the place card; the chart legend and the day detail stay, because one explains the
goal line and the other gives that day's own goal), W5/F3/M2 (general encouragement removed from every period that has
records; an empty period keeps its own words), F1 (no repeated minutes), F2 (no repeated best weight), M1 (the top
category stays in its own card), T1 (Today's timeline no longer repeats the next prayer), P1 (the worship card's
per-prayer sentence; the times table was left alone, see below), P2 (the fasting qada count stays in the table only),
Q1 (the money card stops calling unspent recorded money "saved" as a percentage) and Q3 (the adhkar counts appear once).

Reversed on a second read, and not implemented: Q2 (the money breakdown against the transaction list) and Q4 (the work
open-task total against its in-progress count). Both are a summary next to its breakdown rather than a restatement of the
same fact, and the brief protects useful summaries; the money breakdown also groups by category, which the transaction
list does not. P1 was narrowed for the same reason: the second block in the prayer-times card is the adjustment table,
which shows the resulting time next to each offset, so it carries the control and not only the number.

## Evidence

`docs/ux-audit/evidence/` holds JPEG captures at the sizes the brief asks for:

- Reader bar, before and after: `reader-{before,after}-ar-light-bar.jpg`, `-en-dark-bar.jpg`, `-ar-desktop-bar.jpg`.
- Bar hidden for reading: `reader-after-{ar-light,en-dark,ar-desktop}-quiet.jpg` (the hidden state looks the same on both
  sides, so only the after side is kept).
- Ayah panel open over the bar: `reader-{before,after}-{ar-light,en-dark}-panel.jpg`.
- Dashboards, before and after: `{worship-insights-week,fitness-insights-week,finance-insights-month}-ar-{before,after}.jpg`.
- The other screens audited: `today-ar-before.jpg`, `prayers-track-ar-before.jpg`, `quran-ar-before.jpg`,
  `adhkar-ar-before.jpg`, `work-ar-before.jpg`, `money-ar-before.jpg`, `reflect-ar-before.jpg`.

Not yet captured: English and dark for the dashboards, 1280 desktop for the dashboards, the 360 narrow viewport, and the
empty and sparse states for the reader. Those are listed as remaining limitations in the PR rather than claimed.
