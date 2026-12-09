# Information value audit (issue #28)

Working document. Every finding here was read off a rendered screen, not off the source alone: each was opened at
390x844 with the synthetic fixture named in the row, Arabic, light theme, and the text dumped in reading order.
Confirmed findings are separate from hypotheses, and nothing is listed just to make the list longer.

The rule applied to every element: it must carry new information, a meaningful interpretation, essential context, a
distinct action, orientation, accessibility, or error prevention. If it carries none, it is removed, merged or folded.
Missing records are never treated as failure, and the clarification lines that stop a wrong reading (for example
«الصلاة اللي مش مسجّلة مش معناها إنها فاتت» and the single-scale note on the finance chart) are kept.

## Coverage

Every screen the app renders, at 390x844, Arabic, light, with the fixture named. `tests/fixtures/populated.js` is the
populated profile; `tests/fixtures/insights.js` (`rich`, `money`, `full`) is the dashboard fixture. "No confirmed issue"
means the screen was read line by line against the rule and nothing in it repeated a fact, carried no information, or
needed a different shape; the KEEP reasons are in their own section below.

| Screen | Route | Fixture and state | Status |
| --- | --- | --- | --- |
| Today | `#today` | populated | audited: T1, T2 |
| Worship track | `#prayers` | populated | audited: P1, P2 |
| Worship insights | `#prayers/insights` | `rich`, week | audited: W1–W5 |
| Fitness track | `#gym` | populated | audited: no confirmed issue |
| Fitness insights | `#gym/insights` | `rich`, week | audited: F1–F3 |
| Finance track | `#money` | populated | audited: Q1, Q2 |
| Finance insights | `#money/insights` | `money`, month | audited: M1, M2 |
| Learning insights | `#deen-courses/insights`, `#work-courses/insights` (one shared mode) | `full`, month | audited: no confirmed issue |
| Religious lessons | `#deen-courses` | populated, no courses | audited: C1 |
| Field courses | `#work-courses` | populated, no courses | audited: C1 |
| Quran reader | `#mushaf` | populated | audited for redundancy; the reader change is a separate section below |
| Adhkar | `#adhkar` | populated | audited: Q3 |
| Work | `#work` | populated | audited: Q4 |
| Reflection and progress | `#reflect` | populated | audited: R1 |
| People | `#people` | populated (one goal, one contact) | audited: no confirmed issue |
| Life and roles | `#life`, `#roles` | populated hub; roles in its first-use state (the fixture carries no roles) | audited: no confirmed issue, see the limitation below |
| Explore | `#explore` | populated, two interests chosen | audited: H4 |
| Learn | `#learn` | populated, no saved content | audited: no confirmed issue |
| Library | `#library` | populated, empty library | audited: no confirmed issue |
| Album | `#album` | populated, no photos | audited: no confirmed issue |
| Quick record | `#quick` | populated | audited: no confirmed issue |
| Settings | `#settings` | populated | audited: no confirmed issue |
| Pause | `#pause` | populated | audited: no confirmed issue |

States and variants inspected, in addition to the screens above:

| State | How it was produced | What was read |
| --- | --- | --- |
| First use, no records | populated fixture for the app's own data, empty for Explore interests, library, album and courses | the empty states of Explore, Library, Album, Learn, the course tracks, People and Pause |
| Error | every `*.json` request aborted | Learn says «تعذّر تحميل المسارات. هتظهر لما النت يرجع.» and keeps its cards; Explore falls back to the interest picker; Today, Money and the rest still render, because the profile is local-first and a network failure does not empty them |
| English, dark theme | `en` + `settings.theme = dark`, 390x844 | the four dashboards: the removed facts stay removed, the layout holds |
| 1280x900 desktop | Arabic, light | the four dashboards: two-column layout, no repeated fact |
| 360x800 narrow | Arabic, light | the four dashboards: nothing wider than the screen, the same content |

Not inspected, and named as a limitation rather than claimed: the roles screen with roles chosen (the fixture has no
roles), the loading state of a slow network (the app has no spinner state that outlives a render), and the reader's empty
and download-failure states.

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
| Q3 | Adhkar, category counts | «الأكثر استخدامًا» prints أذكار الصباح والمساء 24، الأذكار بعد السلام 8، أذكار النوم 13 … and «كل الأبواب 132» prints the same categories with the same counts again | Both lists are visible on the page at once | KEEP both lists, print the count once: the shortcut lists («الأكثر استخدامًا» and «المفضلة») now show the chapter names only, and the count stays in the full index | Collapsing the two lists would delete a shortcut (twelve chapters reached without scrolling 132) to fix a repeated number; keeping the lists and dropping the repeated number fixes the fact and keeps the navigation | P2 |
| Q4 | Work, pressure card | «مهام مفتوحة 3» | The same card prints «جارٍ العمل: 1 · متأخرة 1» and the task list below shows exactly those three tasks | MERGE (keep the components, drop the total, or show the total only where the components are not visible) | A total that is the sum of the numbers printed next to it | P2 |

Hypotheses from this pass, not findings: the Quran card's «1 من 604» against the «أنا في صفحة» input that holds the same number (the input is the control, so it may be the right place for it); the three framings of an empty hifz record (آيات 0 · سور 0 من 114 · جزء عمّ 0/564); the Quran place «1 من 604» against «ختمات: 0»; and Reflection's weekly grid against its per-day rows, which read as a summary and its detail rather than a duplicate.

## Fourth pass: the screens that had not been audited

Populated fixture, 390x844, Arabic, light, one route at a time; each screen's text was dumped in reading order and read
against the rule, and the screens were looked at as pixels. The screens with nothing confirmed are in the KEEP table
below, with what was checked on each.

| # | Screen and component | What is shown | Where the same information already appears | Action | Rationale | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | Religious lessons (`#deen-courses`) and field courses (`#work-courses`), the three group headers | «شغال فيها 0»، «ناوي أبدأ 0»، «خلصتها 0» above each group | The four counts at the top of the same page print the same three numbers, and the weekly lessons count that the headers do not have | REMOVE (the header keeps its label and its empty state; the numbers stay in the summary at the top) | Three of the four numbers were printed twice on one screen, and with no courses the duplicate read as a row of stray zeros beside each heading | P2 |
| H4 | Explore, the end-of-set block | «كمّل مسار تعلّم» and «كمّل من مكان ما وقفت» as two buttons in the same block | Nothing: they lead to different places, the learning paths and the saved reading position | HYPOTHESIS, no change | The wording is near-identical while the destinations differ, so it may read as one action offered twice; rewording it is the owner's copy decision, not an information-value fix | P3 |

## Inspected and kept, with the reason

Every screen here was read line by line against the rule and left alone. None is listed as clear because it was not
looked at.

| Screen | What was checked | Why it stays |
| --- | --- | --- |
| People | the goals card, its weekly and monthly goals, the contacts card, the cadence chips, the birthday list | Each block answers a different question (what you owe someone, who you have not seen, whose birthday is coming); no fact is printed twice, and the counts are each printed once |
| Life and roles (hub) | every tile and the version line | It is navigation only; a hub that names where things live is orientation, not a repeated fact |
| Roles, first-use state | the intro, the role chips, the two exits | The intro line explains what the progress means before there is any, which is the only thing that stops «0 of 1» reading as failure; the chips are the input, not a display of data |
| Explore | the feed cards, the card meta (category, reading time), the end-of-set block, the two resumes | The per-card category and time are labels for a choice, not restatements of a visible value; the feed carries no running total anywhere |
| Learn | the header, the two links, the three cards, the paths card | The three cards lead to different tools (a five-minute session, a quick quiz, a Quran question) and the paths card says why it is empty rather than showing an empty list |
| Library | the tabs and the empty state | The tabs are the only way into the three states, and the empty state names the action that fills it |
| Album | the month stepper and the empty state | One photo per day is the whole screen; the empty state says the photos stay on the device, which is a fact about the data, not a repeat |
| Quick record | the three time chips | One question, three answers, nothing else on the screen |
| Settings | the four groups and the version line | Every row is a control with its current value; the version line is the only place the build is named |
| Pause | the breathing timer, today's count, the week, the streak, the screen-time target | The counts are different quantities (resisted today, the week's sessions, the streak, minutes) and each is printed once; the placeholder for the owner's own reasons says why it is empty |
| Fitness track | the week's sessions, the numbers, the bests | The per-session line and the bests tiles print different quantities; H1 stays open for the expanded table |
| Learning insights | the hero, the calendar, the courses card, the areas card | The hero's lesson count, the calendar's marked days and the courses card's own figures are different quantities; nothing is printed twice in the same card |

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

Every capture is listed at the end of this document, with the size and the state it was taken in.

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
Q1 (the money card stops calling unspent recorded money "saved" as a percentage) and Q3 (the adhkar counts appear once: the shortcut lists print the chapter names, the count stays in the full index).

From the independent review, in the same PR: C1 (the two course track screens stop printing their three group counts twice), the coverage table above now lists every rendered screen with the fixture and state it was read in, and the reader's confirmation validates against the leaves the reader is actually showing and guards a repeat activation with a monotonic window, so a spread entered at an even page and the last spread both record while a double tap still records once.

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
- The course tracks, before and after C1: `courses-track-ar-{before,after}.jpg` (390x844, the three group headers with
  and without the repeated count).
- The dashboards in the other states, after: `{worship-insights-week,fitness-insights-week,finance-insights-month,
  learning-insights-month}-{en-dark,ar-desktop,ar-narrow}.jpg`.
- The error state: `learn-error-ar.jpg` (every `*.json` request aborted, the page says what it could not load).

Not yet captured: the roles screen with roles chosen, and the reader's empty and download-failure states. Those are
listed as remaining limitations in the PR rather than claimed.

## Correction: the ayah tap and the highlight bands (Issue #39b / #49)

The line above, that "the ayah panel, highlight algorithm, touch detection and swipe direction are not touched", was true
of that PR and is no longer true of the reader. On licence grounds the per-ayah geometry was removed: `quran/ayah-boxes.json`,
the fixtures derived from it, the tap on the paper page that resolved a finger to an ayah, and the highlight bands drawn
over the text. The reading confirmation described in this section is unaffected, and so are the page turn, the bookmark
and the khatma rollover.

The panel still exists and still carries its five tabs. It opens on a named ayah from the reader's own entry points (a
search result, a saved reflection, and the panel's own next and previous). It no longer opens by tapping the leaf, and a tap
on the leaf now turns no page and opens nothing.

Where the coverage moved, so the #33 guarantee is not lost while the suite still looks green: `tests/e2e/ayah-panel.js`
keeps the drag, cancelled-gesture, backgrounding and ghost-layer cases as tests that do not depend on a tap existing, and
the tap-specific cases became one test asserting that a tap opens nothing and turns no page. The per-ayah tap-resolution
cases needed the removed map; they are gone with it and are not replaced with invented coordinates.
