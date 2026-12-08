# Quran Journey C: visual experience (specification)

**Status: draft for the owner's review. Nothing in this file is built yet.** It turns the C sections of
[ROADMAP.md](ROADMAP.md) into screens, flows and acceptance criteria. It builds on the engines from A
([A-SPEC.md](A-SPEC.md)) and B ([B-SPEC.md](B-SPEC.md)). The open decisions are listed in section 15; the build starts
only after the owner answers them.

## 1. Scope

In C:

- one Quran area with five destinations: وردي, محفوظي, خطتي, المصحف, رحلتي (section 3);
- the daily home on the B planner, with the four tracks and the short-on-time choices (section 4);
- the session flow: start, focused practice, confirming what was actually done, feedback, notes, and the offer to
  queue new memorization for consolidation (section 5);
- the 30-juz map and passage editing (section 6);
- the plan builder, plan management and missed-day recovery (section 7);
- focused Mushaf sessions, with every existing reader feature kept (section 8);
- progress and history, and the notebook of difficult passages (section 9);
- replacing the whole-surah revision card in the Quran area (section 10);
- three visual refinement passes and the screenshot set (section 13).

Not in C:

- Zād al-Hāfiz, reminders, Today integration beyond section 10, and analytics reading session records (all D);
- any change to the engines' rules (A and B are done; C only calls their APIs);
- Reels, Phase 3B.4, the AI review automation (`infra/`), and PR #16;
- any new third-party host. The audio host already in use (everyayah.com) stays the only one.

## 2. What exists today

Facts from the code on `main` at `d87a967`. Section 12 lists the problems below that C fixes.

- **Routing.** `route()` in js/shell.js picks `VIEWS[hash]`; there are no sub-paths, except the `#prayers/insights`
  pattern. The Quran has two routes: `#quran` (`viewQuran`) and `#mushaf` (`viewMushaf`), both in js/app.js.
  `PARENT.mushaf = "quran"`. The page, ayah and selection are passed in `state` (`goMushaf`), not in the URL.
- **Reaching the Quran on a phone.** The bottom nav's Worship tab opens `#prayers`, whose sub-nav (`deenNav`) has no
  Quran link. The Quran is reached from My Life, from the Today Quran card, and from Pause, Quick and Feed.
- **`#quran` today**, in order:
  - the khatma card: `readingPage`, the daily page goal, the target date, `khatmaLine()`;
  - pages read over 30 days (`barChart`);
  - `revisionCard()`, the whole-surah rotation with the daily `hifzRev` flag, `revDays` and a streak chip;
  - favourite ayahs;
  - hifz metrics and the searchable, filterable list of 114 surahs, with steppers that write through `quranWrite`.
- **`#mushaf`** has:
  - page-image and text modes;
  - offline page download per juz or whole (PR #21);
  - per-ayah audio from five everyayah.com reciters, cached in `hayati-quran-audio`;
  - the khatma bookmark and "I read this page";
  - search, font size, and the selected-ayah bar (memorize up to here, copy, favourite, an external quran.com link).
  It has no session mode, no focus mode, no range marking and no tafsir.
- **Today.** `quranCard()` in js/today.js shows the reading goal, `q-read`/`q-rev`/`q-new` steppers and, in a fold,
  `revisionTodayLine()`.
- **Not yet on any screen:** `qplans`, `qsessions` and every `quranPlan*` function. `quranUndo` has no button.
- **Data on hand.** `HayatiQuran` (structure tables, ranges, coverage), `HayatiPlan` (forecast, day, load, status,
  check, preview, recover, enqueue, suggest), quran.json (Tanzil Uthmani text, pages, juz, rub, sajda), tafsir.json
  (al-Muyassar, used by Explore), 604 page images, and the plain surah names in `SURAH_AR` and `SURAH_TR`.

## 3. Information architecture and routes

One Quran area inside the existing navigation. A five-item sub-nav replaces today's two-item `quranNav()`:

| Destination | Route | Holds |
| --- | --- | --- |
| وردي (landing) | `#quran` | today's sessions in four tracks |
| محفوظي | `#quran-hifz` | the inventory, the 30-juz map, last revision per passage |
| خطتي | `#quran-plans`, `#quran-plans/new`, `#quran-plans/<plan id>` | plans, the builder, editing and recovery |
| المصحف | `#mushaf`, `#mushaf/s/<session id>` | reading, and a planned session in focus mode |
| رحلتي | `#quran-journey` | history, cycles, the calendar, notes |

- **Old routes keep working** (AGENTS.md rule 2). `#quran` still opens the Quran area, now on وردي; `#mushaf` is
  unchanged. Every existing entry point (`open-mushaf`, `q-go`, Pause, Quick, Feed, My Life) keeps its target.
- **The two parameter routes** follow the existing `#prayers/insights` pattern in `route()`, except that the hash is
  kept. A reload of `#mushaf/s/<id>` reopens the same session, and of `#quran-plans/new` the same builder step.
- **New routes are linked from a screen.** The phase3b route test requires it.
- **Reachable from the Worship tab.** `deenNav()` gains a Quran entry, so on a phone the Quran is two taps from
  anywhere. `BNAV_OF` already puts the Quran under Worship.
- **The sub-nav** uses the existing `.subnav` with `aria-current="page"`. Its targets are at least 44 px. On narrow
  screens it scrolls sideways and keeps the current item in view.
- **Code layout.** The new screens go in a new `js/quran-ui.js` with `css/quran.css`. They register through
  `Object.assign(VIEWS, …)` and `Object.assign(ACT, …)`, as other modules do. The new files are listed in index.html
  and in the sw.js `CRITICAL` list. js/app.js keeps the data helpers.

### Where the current `#quran` sections go

| Today on `#quran` | In C |
| --- | --- |
| khatma card (page, goal, target date) | وردي, track ورد التلاوة, unchanged in behaviour |
| pages read over 30 days | رحلتي, reading section |
| `revisionCard()` | replaced by the revision track (section 10) |
| favourite ayahs | المصحف, a fold |
| hifz metrics and the 114-surah list | محفوظي, the "by surah" view, with the same controls and `data-act` names |

## 4. وردي: the daily home

### Above the fold, at 390 x 844

- the date and the title;
- one hero: the only dark surface on the screen (DESIGN_SYSTEM.md). It is the next actionable session or the day's
  state (below);
- the hero's one primary action;
- progress from recorded work only: today's confirmed sessions out of today's planned ones.

### The hero's states

| State | When | Hero shows | Primary action |
| --- | --- | --- | --- |
| First use | no plan and an empty inventory | what the area does, in two lines | «سجّل محفوظك» (محفوظي); a second button «اعمل خطة» |
| Inventory, no plan | memorized passages, no active plan | the inventory in one line, and an offer of a revision plan | «اعمل خطة مراجعة» (builder, starting mode 4 or 2 prefilled) |
| Next session | an open or planned session today | track, exact boundaries, amount, an estimate labelled تقديري | «ابدأ», or «كمّل من الآية N» when partly done |
| Day done | every planned session of today confirmed | a calm line, and tomorrow's first session | none; a small «جلسة زيادة» link |
| Rest day | no planned day today in any plan | «النهارده يوم راحة في خطتك» | none; a small «مراجعة خفيفة» link |
| Back after missed days | a plan's `status.missed > 0`, with no confirmed work since | «نكمل من آخر موضع وقفت عنده» | «كمّل», plus the recovery choices (section 7.4) |
| Revision only | new memorization paused | the next revision session | «ابدأ» |

### The four tracks, below the hero

Order: consolidation, revision, new memorization, as in `HayatiPlan.day()` (revision before new memorization when time
is short; METHODOLOGY.md), then reading.

- **ربط المحفوظ الحديث, مراجعة المحفوظ القديم, الحفظ الجديد.** Each lists today's sessions of that track from
  `quranPlanDay()`, plus teacher assignments for today (section 7.1, mode 5). Each row shows:
  - the plan's title;
  - the exact boundaries («البقرة ٢٥٥–٢٨٦», or a page or juz label when the plan's unit is a page or juz);
  - the amount;
  - for a session in progress, what is confirmed and what is open;
  - for a manzil plan, the cycle and its progress («الدورة ٢: ٩ من ٣٠»);
  - «ابدأ», «كمّل» or «تم», and an open extra session (B-SPEC section 7) as its own row.
  A track with nothing today shows one quiet line. When the track has no plan, the line links to the builder. A
  track is never presented as a failure.
- **ورد التلاوة.** The current khatma card, unchanged and independent:
  - the bookmark page, the daily page goal and the target date;
  - «افتح المصحف عند صفحة N»;
  - the pages-read stepper (`setQuran`).
  Reading never counts as memorization or revision, and a revision session never moves the bookmark.

### Short on time

One quiet control, «وقتي ضيق النهارده», offers three choices. Each says what it changes before it does it:

- **يوم أخف:** today's session at a smaller amount (`quranPlanStart(id, {amount})`). It is kept on the session (`amt`)
  and the next day returns to the plan's amount.
- **إيقاف الحفظ الجديد:** `quranPlansPauseNew()`, while consolidation and revision go on. Resuming is one tap on the
  same control.
- **مراجعة صغيرة:** a revision session at a small amount.

### Below the actions

- the next seven days at a glance, from `quranPlanLoad(7)`: sessions and estimated minutes, labelled as estimates;
- suggestions from the person's own feedback (`quranPlanSuggest()`). They are offered and never applied by
  themselves; each has «أضف للتثبيت» and «لا».
- warnings that stay true until acted on, from `HayatiPlan.check` (for example `heavy-day` and `end-not-met`). Each
  is one line with a link to the plan.

### Acceptance

- It renders from storage alone, without quran.json: boundaries use `SURAH_AR`/`SURAH_TR` and ayah numbers.
- Every session shown is the one `quranPlanStart` would return. The forecast rule (B-SPEC invariant 4) holds on screen.
- No number grades the day. «تم» comes only from confirmed passages.
- With no plan at all, it is still useful: the reading track works, and the first-use hero says what to do next.

## 5. The session flow

1. **Start.** «ابدأ» calls `quranPlanStart(planId, opt)` and opens `#mushaf/s/<session id>` (section 8). A teacher
   assignment opens the same way.
2. **Practice** in the focused Mushaf. Opening pages, listening or stepping through guidance records nothing.
3. **Confirm what was done**, in a sheet using the existing sheet, focus trap and focus restore (js/shell.js):
   - «خلّصت كله» confirms the whole range.
   - «خلّصت جزء» picks the last ayah reached. For a session made of several pieces, it lists the pieces with a
     check for each. The result is the exact ayahs, passed to `quranPlanConfirm(sessionId, done, opt)`.
   - **For new memorization:** a visible switch «ضيفها لمحفوظي» (`inventory: true`). Its default is open decision
     D6. An undo toast follows, through `quranUndo`.
   - **Optional, one tap each:**
     - the feedback (`fb`): متمكن من المقدار, يحتاج تثبيت, أحتاج مراجعته مرة أخرى;
     - «مع المحفظ» (`by: "teacher"`);
     - the time, prefilled from the session's own timer and editable (`min`);
     - a note on the session (`note`).
   - **Marks on exact ayahs** (`marks`): نسيان, تشابه آيات, ربط بين الآيات, ملاحظة من المحفظ, each with optional
     text.
4. **After confirming:**
   - The plan's next step is shown («بكرة: البقرة ٢١–٤٠»).
   - When new memorization was confirmed and a consolidation plan exists (the sabaq plan's `link`, or the one active
     sabqi plan), the sheet offers «أضفها للتثبيت». That calls `quranPlanQueue`. If the queue is full, the person is
     told what did not fit (`full`). Nothing is ever dropped silently.
   - Feedback that `suggest()` turns into a suggestion appears on وردي as an offer, never applied by itself.
5. **Resume.** A partly confirmed session shows «كمّل من الآية N» on وردي and in the Mushaf. This holds after a reload
   too (journey 7), because the session record holds the confirmed ayahs.
6. **Correct.** From the session in رحلتي, «عدّل اللي اتسجّل» uses `quranPlanConfirm(..., {replace: true})`. The sheet
   says that a correction never changes the inventory, and points to the inventory's own undo.

All writes go through `quranPlanStart`, `quranPlanConfirm`, `quranPlanQueue`, `quranSessionSave` and `quranWrite`.
No screen writes `qsessions`, `qplans` or `settings.quran` directly. C changes no stored shape, except the
collection in decision D3 if the owner chooses it. The builder draft lives in `sessionStorage`, and the focus-mode
choice in `localStorage`, like the reader's mode (`hayati-mmode`).

## 6. محفوظي: the inventory

### The 30-juz map

- **Layout.** A grid of 30 cells: 5 columns on a phone, 6 or 10 on wider screens. Order follows the reading direction.
- **Each cell** shows the juz number, a status icon and a short label:
  - full (emerald, «محفوظ»);
  - partial (brass, «جزئي ٤٥٪»);
  - not recorded (paper, «غير مسجّل»).
  Colour is never the only signal. The percentage is the declared coverage of that juz's ayahs, a fact and not a
  mastery score.
- **Selection.** Cells are buttons with `aria-pressed`. Arrow, Home and End keys move between them with a roving
  tabindex, as in charts.js.
- **Quick picks:** آخر ٥ أجزاء, آخر ١٠ أجزاء, جزء عمّ, جزء تبارك, الكل, and «امسح الاختيار».
- **Review before applying.** A bar shows what the selection will do. For example: «هتضيف ٣ أجزاء كاملة (٢٨–٣٠)،
  ١٬٢٧٥ آية جديدة؛ ٤٢ آية محفوظة أصلًا». Then «أضف لمحفوظي» or «شيل من محفوظي». Applying goes through `quranWrite`
  with an undo toast. Counts use `HayatiQuran` set operations, so overlapping selections never count twice
  (journeys 1 to 3).
- **Juz detail.** Tapping «تفاصيل» on a juz lists its surahs and the exact memorized ranges in it. Ranges come from
  `HayatiQuran` (`surahParts` and `coverage`); juz that split surahs are shown correctly (journey 2).

### Editing passages

- **A passage editor**, from a surah in the juz detail or in the "by surah" view, sets a range by first and last ayah.
  It need not start at ayah 1 (journey 4). The person can add, remove or change a range, then sees what changes,
  then applies.
- **Undo.** The inventory's undo list (10 steps) gets a visible «تراجع» after every change, and a toast.
- **By surah.** The current searchable list of 114 surahs and its controls move here unchanged. They keep the same
  `data-act` names (`surah-open`, `hifz`, `hifz-add`, `hifz-set`, `hifz-current`) and the "current surah" setting.

### Totals and last revision

- **Totals**, all factual: complete juz, partial juz, complete surahs, unique ayahs out of 6,236.
- **«آخر مراجعة»** is a separate view. It shows, per passage, the date of the last confirmed revision or
  consolidation that covered it, from session records. The value «لم تُسجّل مراجعة» never means weak. Old `hifzRev`
  days are not turned into passage dates (A-SPEC section 5).
- Declared coverage, revision dates and self-reported feedback are never merged into one number.

## 7. خطتي: plans

### 7.1 The plan list and starting modes

- **The list.** Each plan is one row with:
  - track and title;
  - the material in words («البقرة»، «آخر ٥ أجزاء»);
  - amount and unit, and the weekdays;
  - the next session, what remains, and the projected end. `late` is shown as a fact: «الخطة هتخلص بعد التاريخ اللي
    حددته».
  - its state, and actions: pause or resume, edit, recover (when days were missed), delete. Delete asks first, and
    says that confirmed sessions stay as history.
- **Overlaps** between plans (`overlaps()`) are explained in words. Consolidation with revision of the same passage is
  intended and says so; the other kinds are warnings.
- **The five starting modes** (ROADMAP.md) are templates that prefill the builder. Every value stays editable:

| Mode | Prefills |
| --- | --- |
| ١ أبدأ الحفظ | a sabaq plan (1 page a day from An-Nas, the source default), and an optional linked sabqi plan |
| ٢ أحفظ وأراجع | sabaq and sabqi as in mode 1, plus a manzil plan over the inventory at `qasimManzil()`'s rate, offered as a suggestion |
| ٣ أثبّت محفوظي | a manzil plan over the inventory (`inv: true`), and an optional sabqi plan; no new memorization |
| ٤ أراجع القرآن كاملًا | a repeating manzil plan over the whole Quran: 5 juz a day, or the seven weekly portions (`weeklyCuts()`) |
| ٥ أتابع مع محفظ | no generated schedule. The person enters each assignment: an exact passage, its kind and its day. It is saved as a session without a plan, through `quranSessionSave`, and appears on وردي on its day. |

### 7.2 The builder

Four steps. Each step has a heading that takes focus when the step opens, with «التالي» and «رجوع». The draft is kept
in `sessionStorage`, so a reload or the browser's Back never loses it. A banner on the list offers «كمّل المسودة».

1. **The material.** Surahs, juz, hizb, rub, pages or an exact passage; several can be mixed. «من محفوظي» uses the
   inventory, with `inv: true` for revision. A sabqi plan has no material: it takes the queue.
2. **The method:**
   - a daily quantity, as a unit and an amount;
   - a target end date: `byDuration`. A target that cannot be met is shown as «مش هتلحق»: the earliest end and its
     amount are given, and nothing is presented as fitting (`does-not-fit`).
   - a time budget: `byTime`. It is labelled تقديري and gives its basis: the default estimate, or the person's median
     after 5 timed sessions.
   - for consolidation, the window and the interval (`gaps({days, every})`);
   - the repetition count for new memorization (`reps`, default 20).
   Source defaults are offered as suggestions, never as requirements (METHODOLOGY.md). How they are attributed on
   screen is open decision D5.
3. **The schedule:**
   - weekdays and rest days;
   - days off;
   - the start date;
   - for new memorization, the order (from An-Nas, or in mushaf order) and the surah break (`brk`);
   - for revision, repeating cycles or a single pass.
4. **The preview** (`quranPlanPreview`) shows:
   - the errors, which block saving, and the warnings, each in words;
   - the number of sessions and the expected end;
   - the first sessions' exact boundaries, with «كل الجلسات» to see every one;
   - the combined daily load with the other plans, and the heavy days;
   - overlaps. Same-track overlap needs an explicit «أيوه، عارف» before saving (`overlap: true`).
   «احفظ الخطة» calls `quranPlanSave`. Nothing is written before it.

### 7.3 Editing

Editing opens the builder with the plan's values. The preview also shows:

- the sessions kept and dropped (`keep`, `drop`);
- confirmed ayahs that fall outside the new material (`outside`). They stay as history.

Confirmed sessions are never changed (journey 10).

### 7.4 Missed days

When a plan has missed days, وردي and the plan's row show a calm recovery card. It has no count of «فاتك» and no
guilt. The choices come from `quranPlanRecover`, and each shows its preview before anything is saved:

- كمّل من آخر موضع (continue; the default);
- وزّع على الأيام الجاية (redistribute, never above 1.5 times the amount);
- خفّف كام يوم (lighten);
- غيّر البداية (reschedule);
- أوقف مؤقتًا (pause).

Unreviewed passages are never lost (journey 8).

## 8. المصحف: focused sessions

Everything the reader does today stays: page and text modes, offline download, audio, search, font size, the khatma
bookmark, favourites and the ayah bar.

### Session mode (`#mushaf/s/<id>`)

- **The mode follows the session's kind.** New memorization offers the memorization flow; consolidation and revision
  offer recitation and self-recitation; reading stays the normal reader. Each can switch to the others.
- **Scripture comes only from project data:** the text from quran.json, the pages from the page images. Nothing is
  retyped or generated, and no approximate overlay is drawn.
- **Opening.** It opens at the session's first passage. Text mode marks the assigned ayahs with a tinted background
  and a marker at each end. Ayahs outside the range are not dimmed, so every ayah keeps AA contrast.
- **Page mode has no ayah coordinates.** So it draws no overlay on the image. It shows the range in the session bar,
  with the pages it spans, and offers «اعرض النص» for exact marking.
- **The session bar** stays in view and shows:
  - the track and the exact boundaries;
  - what is confirmed, what is open, and the next unfinished ayah;
  - passage next and previous;
  - a timer, which pauses while the page is hidden;
  - «سجّل اللي خلصته» (the confirm sheet, section 5);
  - «خروج».
- **The khatma bookmark is separate.** A session keeps its own position. It never moves `readingPage` and never adds
  to the day's pages read; «قريت الصفحة دي» is hidden in session mode.
- **Focus mode** hides the app header, the navigation and the reader toolbar. It is a toggle, it is announced, and
  Esc or the toggle brings the chrome back. It needs no fullscreen API.

### The memorization flow

استمع ← كرّر ← سمّع ← اربط, ayah by ayah. It is optional and can be skipped at any step, for example to confirm work
done with a teacher.

- **استمع** plays the ayah from the existing audio (same reciters and cache). Offline without a saved file, it says so
  and the step can be skipped.
- **كرّر** shows a counter up to the plan's `reps` (default 20 per ayah; METHODOLOGY.md, source pp.39–42). The count
  lives only on screen; it is not stored, and the engine does not count repetitions (B-SPEC section 18).
- **سمّع** hides the ayah's text and reveals it on request.
- **اربط** recites the ayah with the previous one, with a counter of 10 (the source's connection step).
- At the end of a page, two optional rounds follow: each half page, then the whole page, 10 times each (same source).
  Every count can be changed; how the source is named on screen is decision D5.

### Self-recitation

- Text mode hides the verified text by ayah or by passage, and reveals it one ayah at a time or all at once.
- Marking a difficult ayah adds a mark (نسيان or تشابه آيات) to the session's confirm sheet.
- In page mode it switches to text mode, because there are no coordinates.
- Nothing here evaluates recitation. There is no speech recognition.

### Accessibility in the reader

- Ayahs in session mode are reachable by keyboard, with a roving tabindex across the range.
- The arrow keys turn pages in both modes without waiting for quran.json; today they need it.

## 9. رحلتي: progress and history

It uses the shared chart foundation (js/charts.js), with its accessible buttons, tables and live details. It shows:

- **Coverage:** the 30-juz map, read-only, with the current cycle of each revision plan.
- **The coming week:** sessions per day from the forecast, with exact boundaries.
- **A calendar of recorded Quran activity** (`HayatiCharts.calendar`). Each day is one of: planned, completed, partly
  completed, rest day, not recorded, or future. Each has a legend entry, an icon and a text label.
- **Memorized passages with dates:** from confirmed new-memorization sessions. Passages declared without a session are
  listed as «مسجّل من غير تاريخ», never given an invented date.
- **Revision:**
  - dated revision and consolidation sessions;
  - recently revised passages;
  - old `hifzRev` days, shown for what they are: «مراجعة مسجّلة من غير تحديد المقاطع».
- **Consolidation:** queue items with their next due day; graduated items.
- **Completed cycles**, and the milestones the person chose to show (open decision D4).
- **Reading:** pages read over a week, month or year (moved from `#quran`), apart from memorization and revision.
- **The notebook of difficult passages:**
  - every mark from sessions, and standalone notes (open decision D3);
  - filtered by tag;
  - each opens in the Mushaf at its ayah, and has «راجعها» to add it to the consolidation queue (`quranPlanQueue`) or
    start an extra session.

Views are week, month and year where meaningful. Historical records stay apart from current snapshots. There is no
performance score, no inferred mastery percentage and no radar chart.

## 10. The old revision card and the Today screen

- **On `#quran`**, `revisionCard()` is replaced by the revision track.
- **A person with no revision plan** but with the old rotation (`revDays`, `hifzRev`) keeps it. وردي's revision
  track shows the old line («المراجعة بالسور») and offers «حوّلها لخطة». That opens the builder with mode 2 or 3
  prefilled, and the preview shows the result. Nothing is converted silently.
- **Once a revision plan is active**, the old line no longer shows on وردي. Its `hifzRev` history stays, and رحلتي
  shows it.
- **Today.** `quranCard()` is unchanged. Whether its `revisionTodayLine()` changes is open decision D2.
- **Not read before D:** plan sessions do not feed `dayScore`, Worship Insights or the weekly summaries. ROADMAP.md
  gives that to D.

## 11. Visual direction

The existing identity layer (css/today.css over css/app.css) and DESIGN_SYSTEM.md apply.

- **One dark surface per screen.**
  - On وردي it is the hero, in `--night`/`--night-2` with the existing 8-point star pattern.
  - On محفوظي, خطتي and رحلتي there is none: paper surfaces only.
  - In the Mushaf it is the session bar in focus mode, or nothing.
- **Colours:**
  - emerald (`--accent`) for memorized and for actions;
  - brass (`--brass`, decoration only; `--gold` for text) for partial and for "next";
  - muted blue (`--mosque`) for revision, wherever its contrast passes;
  - paper (`--surface`, `--surface-2`) for not recorded.
  Every new colour pair gets a dark value and passes AA.
- **Type:**
  - IBM Plex Sans Arabic for the interface;
  - Amiri for headings where it fits;
  - Amiri Quran only for Quran text.
  Ranges in the English interface are isolated (`<bdi dir="rtl">`), so surah names and Arabic digits read correctly.
- **Concept images** are inspiration only. Their numbers and Arabic text are never copied, and all scripture on screen
  comes from project data.
- **Motion** runs only under `prefers-reduced-motion: no-preference` (the global switch in css/app.css), and nothing
  depends on it.
- **Composition:** a calm editorial layout, generous space, and one dominant object per screen. Avoid stacks of
  identical cards, rows of pills, decorative charts, tall heroes and tiny controls.
- **New components:**
  - the juz cell;
  - the passage label (surah, range, unit);
  - the track row;
  - the builder step;
  - the session bar;
  - the confirm sheet.
  Everything else reuses `.card`, `.btn`, `.seg`, `.subnav`, `.chip`, `.sheet`, `.pz-fold`, `.empty` and
  `HayatiCharts.empty`.
- **Copy:**
  - Arabic first, in the app's existing colloquial tone, with an English equivalent for every string.
  - No guilt and no streak loss (AGENTS.md rule 9). Forgetting is normal, as the source says of the first years
    (METHODOLOGY.md, «assembly stage»).
  - Never «فاتك»; use «نكمل من آخر موضع».

## 12. Existing problems C fixes

These were found while writing this spec. All are inside the Quran area.

| # | Problem | Fixed in |
| --- | --- | --- |
| 1 | The Quran is not reachable from the Worship tab on a phone (`deenNav` has no Quran link) | C1 |
| 2 | Explore says "search on the Quran page" and links to `#quran`, but search is on `#mushaf` | C1 |
| 3 | The inventory's undo has no button | C2 |
| 4 | Mushaf page headers (surah and juz), page numbers and the loading text use `--paper-ink`. css/today.css redefines it as #F4EEDD for the hero, over the Mushaf's #7A5A1E. Measured in light mode at 390 px: 1.07:1 on the page paper #FBF5E6, so they are effectively invisible. Fix: a Mushaf-only token. | C4 |
| 5 | Mushaf arrow keys only turn pages once quran.json is loaded | C4 |
| 6 | Ayahs in text mode cannot be reached by keyboard | C4 |
| 7 | axe does not check `#mushaf`, and checks `#quran` only for an empty Arabic profile | C1, then every stage |
| 8 | tests/visual/shots.js waits 900 ms, before the fonts load (1.5 s after load), so its shots can show fallback fonts | C6 |

Unchanged on purpose: «قريت الصفحة دي» counts from the page on screen, while the Today stepper counts from the
bookmark. Reading is outside C's changes (ROADMAP.md: "unchanged and independent").

## 13. Delivery, screenshots and refinement

### Stages

Each stage is reviewable on its own. How stages map to PRs is open decision D1.

| Stage | Delivers |
| --- | --- |
| C0 | this spec, approved |
| C1 | the area, routes and sub-nav, Worship link; وردي with the four tracks and short-on-time; the session start and the confirm sheet (feedback, marks, notes, queue offer); the old `#quran` sections moved as they are (the surah list to محفوظي, redesigned in C2); problems 1, 2 and 7 |
| C2 | محفوظي: juz map, quick picks, review bar, juz detail, passage editor, undo, last revision; problem 3 |
| C3 | خطتي: list, starting modes, builder, preview, editing, recovery; teacher assignments |
| C4 | المصحف sessions: session mode, bar, focus mode, memorization flow, self-recitation; problems 4 to 6 |
| C5 | رحلتي and the notebook |
| C6 | three refinement passes, the screenshot set, problem 8, and the acceptance review |

### Screenshots

- **Fixture.** A new synthetic fixture, tests/fixtures/quran-c.js, with a fixed clock (`setFixedTime`) and six states:
  - first use;
  - populated (three plans, a partial session, history);
  - partial memorization;
  - revision only (new memorization paused);
  - a completed day;
  - recovery after missed days.
- **Matrix:**
  - Arabic light, Arabic dark and English light;
  - at 390 x 844 for every state, plus 820 and 1280 for the populated state;
  - each state on the screens it concerns, and the populated state on all five plus session mode and the confirm sheet.
- **Capture.** It waits for `document.fonts.ready` and a loaded IBM Plex face. The shots are stored in
  docs/quran-journey/c-screens/<pass>/.

### Refinement passes

Three passes. Each one captures the matrix, lists named UX issues (in docs/quran-journey/C-REVIEW.md), fixes them,
and captures again. No pass is repeated without a code change (CLAUDE.md).

## 14. Tests and verification

New browser suites, one per stage:

- tests/e2e/quran-ui-wird.js
- tests/e2e/quran-ui-hifz.js
- tests/e2e/quran-ui-plans.js
- tests/e2e/quran-ui-session.js
- tests/e2e/quran-ui-journey.js
- tests/e2e/quran-ui-a11y.js

**The accessibility suite** follows the insights matrix (tests/e2e/insights.js):

- the five destinations, session mode and the confirm sheet;
- Arabic and English, light and dark, at 390, 820 and 1280, empty and populated;
- axe at 0 critical or serious, no horizontal overflow, the `dir` of each page;
- targets of at least 44 px;
- keyboard reach and a visible focus ring;
- focus restored after every sheet;
- `#live` announcements on save;
- with `reducedMotion: 'reduce'`, no transition on the sheet, the juz map or the builder steps.

**tools/test-all.mjs** gets MAP rows for js/quran-ui.js and css/quran.css, and SECS entries for the new suites.
Without the MAP rows, every change to them runs all suites.

**Journeys and where each is tested:**

| Journey | Suite |
| --- | --- |
| 1, 2, 3, 4 (declaring memorization) | quran-ui-hifz |
| 5, 6, 9, 10, 16 (plans) | quran-ui-plans, quran-ui-wird |
| 7 (partial, then reload) | quran-ui-session |
| 8 (missed days) | quran-ui-wird |
| 11 (teacher) | quran-ui-plans, quran-ui-session |
| 12 (offline Mushaf) | quran-ui-session, with phase2 kept |
| 13 (legacy user) | quran-ui-wird, with quran-journey kept |
| 14 (backup) | quran-planner kept; plus D3's collection if chosen |
| 15 (no plan) | quran-ui-wird |

**Existing suites.** Suites that use `#quran` controls (quran-journey, life-hub, phase3b, ux0, phase6) keep passing.
Where a control moves, the test follows it to its new screen, with the same assertion. No test is weakened.

**Each stage** bumps `APP_VERSION` and `SHELL_CACHE` together and adds a CHANGELOG entry (AGENTS.md rule 7).

**Verification** follows the risk-based policy: each stage runs its own suites and the touched existing ones locally;
CI runs everything.

## 15. Decisions for the owner

| # | Question | Recommended |
| --- | --- | --- |
| D1 | One PR for all of C, or one PR per stage (C1 to C6), each reviewed and merged in order? | One PR per stage. C is several times larger than B, and each stage can be reviewed with real screens. |
| D2 | Today's `revisionTodayLine()` when a revision plan is active: replace it with a link to وردي, or leave it until D? | Replace it with a link, so two revision systems never compete on one screen. Without a plan it stays as it is. |
| D3 | Notes not made in a session (from the Mushaf or the notebook): a new collection `qnotes/<id>` (schema 5, with migration, legacy fixture, backup and import), or notes only inside sessions? | `qnotes`. Marks inside sessions stay as they are. Like every schema bump, it brings back the older-tab risk for one release (B-SPEC section 18). |
| D4 | Milestones in رحلتي: a short list the person chooses, stored in settings (a small stored-shape change), or move them to D? ROADMAP.md lists them in C. | Move them to D, next to Zād al-Hāfiz. C still shows completed cycles, which already exist as facts. If kept in C, they go in C5. |
| D5 | Source defaults on screen: name the book without page numbers until the owner checks the pages against the printed book, or check first? | The book's name without page numbers. METHODOLOGY.md asks for the check before any screen quotes a page. |
| D6 | The «ضيفها لمحفوظي» switch when confirming new memorization: on or off by default? | On, visible, with an undo toast. Confirming new memorization is the person saying they memorized it. |

## 16. Risks and limitations

- **Size.** js/app.js is 2,337 lines. Putting C in js/quran-ui.js keeps it reviewable, but `render()` still redraws the
  whole `#main`. Coverage and forecasts are computed once per render, not once per row.
- **quran.json (1.44 MB)** stays needed only for text mode, search, audio and self-recitation. وردي, محفوظي, خطتي and
  رحلتي render without it.
- **Older open tabs.** A tab running a build from before Batch B can still overwrite plans in a narrow window
  (B-SPEC section 18). C does not change that.
- **Analytics.** Until D, `dayScore`, Worship Insights and the weekly summaries do not count plan sessions.
- **Estimates** stay estimates until there are 5 timed sessions, and are labelled.
- **Page mode marking** depends on coordinates that do not exist. It stays a text-mode feature.
