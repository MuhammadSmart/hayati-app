# Phase 3B, batch 2: «مالي» and «تعلّمي» (3B.3)

Branch `feat/phase-3b3-finance-learning`, started from main after PR #17 (batch 1) was merged. Version 2026-12-07.34, cache `hayati-shell-v48`, after the review round and the follow-up review of PR #18 (section 8). Not merged and not deployed.

This batch adds the Finance and Learning dashboards on top of the batch 1 foundation (docs/phase-3b/README.md). It reuses:

- the projections (`HayatiData`);
- the insight engine (`HayatiInsights`);
- the chart primitives (`HayatiCharts`);
- the Track / Insights switch, the periods and the remembered preferences.

No new storage, no new schema version and no change to Today. Nothing in this branch touches PR #16 or `infra/`. Phase 3B.4 and 3C are not started.

## 1. Navigation decision

| Route | Track (default) | Insights |
|---|---|---|
| `#money` | The Money page as it was: month, add a transaction, budgets, savings goals | «مالي» |
| `#deen-courses` | Religious lessons as they were | «تعلّمي» |
| `#work-courses` | Courses in my field as they were | «تعلّمي» |

- **Finance lives on the Money page.** The switch sits under the title, as on Worship and Fitness. Recording stays one tap away in Track. The first-use card offers «سجّل مصروف» (back to Track and its form) and «افتح صفحة الفلوس».
- **Learning has one dashboard and two entrances.** Religious lessons and courses in the field are one learning story, and the brief asks for both areas side by side. So both course pages open the same dashboard, with one remembered mode (`learning`).
  - Switching to Insights on one course page also opens Insights on the other. That is intended: it is one dashboard.
  - The «مجالات التعلّم» card links back to each page in Track mode (`#deen-courses/track`, `#work-courses/track`). The courses card has the same two links when there are no courses.
- **Deep links.** `#money/insights`, `#money/track`, `#deen-courses/insights`, `#work-courses/track` and so on. As in batch 1, the mode is remembered and the usual route is put back in the address bar.
- **Explore stays separate.** Reading and watching in Explore have their own history there. The Learning dashboard says so and links to Explore. It never counts them as lessons (section 3.3).
- **Unchanged:** the course pages' own actions (add, edit, lesson done, status), the Money page's month navigation and forms, Today and its pinned free-time card, and every existing route.

## 2. What the person sees

### 2.1 «مالي»

- **Hero «شوف صورة أوضح لفلوسك»**, in brass and emerald, with a wallet and coins.
  - The spotlight is the net of what was recorded (income − expenses) when both sides are recorded and the net is above zero. Otherwise it is the number of transactions recorded. A zero or negative net still shows in its chip and in the flow card, just not as the headline.
  - The chips show recorded income and recorded expenses, plus the net when the spotlight is not the net. Savings goals have their own card, so they are not a chip.
  - A side with no records shows «—», never 0. The net chip shows «—» unless both sides are recorded.
  - A milestone of the period (the 10th, 25th, 50th … transaction in the log) is a badge under the chips, «المعاملة رقم 100 في سجلك», with its date.
  - No fact is said twice on a page: the hero insight leaves out what the spotlight, a chip or the badge says, and a card leaves out a fact the hero already said.
- **«الدخل والمصروف».** Grouped bars per day (a week or a month) or per month (a year): income in emerald, expenses in brass.
  - A day with no record of a kind has no bar for it. «مش مسجّل» means not recorded, not zero.
  - When both sides are recorded, a «الاتنين / الدخل / المصروف» switch shows one side alone, on its own scale from zero. The choice lasts while the page is open; it is not stored.
  - When one large amount makes the other side hard to read (that side's median × 12 is at most the other side's largest amount), a note says so and points to the switch. The scale is never cut or made logarithmic. A recorded amount is never drawn shorter than 2 px.
  - The selected day lists both sides with their totals and counts.
  - The net-flow fact shows income minus expenses equals net, unless the spotlight already says the net. An «الدخل حسب المصدر» detail lists the income sources.
- **«المصروف راح فين».** A donut of recorded expenses by category, with the stored names as they are (custom and legacy names included).
  - Past five slices, the rest become «فئات تانية». Selecting that slice lists every category inside it, each with its amount, share and number of transactions.
  - The table lists all categories.
  - Selecting a category shows its transactions.
- **«الميزانية الشهرية».** A snapshot, labelled with its month and «النهارده · 7 ديسمبر».
  - A month period compares that month's recorded spending with today's budgets, and says so: budgets keep no history.
  - Week and year periods use the current month up to today.
  - Budgets are never divided into weeks or multiplied into years.
  - **Nothing recorded is not zero.** A budgeted category with no expense recorded in the month is neither "0 spent" nor "the whole budget left". It shows «الميزانية 4,500» over a dashed empty track, with no progress bar. When the month has other expenses, the row says «مفيش مصروف مسجّل في الفئة دي»; when it has none, the total line says it once.
  - The total line names the case: the recorded amount in budgeted categories against the budgets; «مفيش مصروف مسجّل في ديسمبر 2026؛ المسجّل دخل بس.» for a month with income only; no transactions at all; or expenses only outside the budgeted categories.
  - A category with records says «فاضل 300 ج.م حسب المسجّل» or «757.5 ج.م فوق الميزانية، حسب المسجّل». A note says that what is left is worked out from the recorded transactions only and is not money actually available.
  - It shows the spending in categories without a budget. Its wording is «المسجّل في الفئات اللي ليها ميزانية», never "spent".
- **«أهداف الادخار».** One tile per goal, in a dashed "snapshot" card in any period: a ring with today's percentage, the saved amount against the target, and what is left. A reached goal turns emerald, with a check and «وصلت للمبلغ اللي حددته». Each ring is labelled for screen readers ("Umrah: EGP 18,500 of EGP 40,000, 46%"). Savings are never inferred from income minus expenses, and the card says so.
- **Amounts.** Added up in integer piastres, shown in EGP: «4,905.15 ج.م» / "EGP 4,905.15". A negative net keeps its sign, with no red and no word of judgment.

### 2.2 «تعلّمي»

- **Hero «كل درس بيضيف لحكايتك»**, in blue, with books, a notebook and a sprout.
  - The spotlight is the lessons recorded in the period. In a week where the weekly goal was reached, it is the goal instead («8 / 7»).
  - The chips show days with lessons, courses with lessons and, in a week, the weekly-goal ring. The lessons are the spotlight and the year goals have their own card, so neither is repeated as a chip.
  - A lesson milestone is a badge under the chips, as in Finance.
- **«نشاط التعلّم».**
  - A week is bars per day. A year is bars per month, with the number of days.
  - A month is a compact calendar with one mark per lesson, up to four. A hollow fourth mark means more than four.
  - The selected day lists its courses. Several lessons on one day stay several.
  - There are no streaks.
- **«رحلة دوراتك».** Each course as it stands now: category, teacher or source, status, done of total with a percentage, and the lessons of the period beside it.
  - It shows the last lesson and the next lesson number.
  - The existing actions: «كمّل ↗» opens the course link (through the app's `safeUrl`), and «خلصت درس ✓» is the same action as on the course page.
  - A course with no total says it has no percentage.
  - Ticks mark a quarter, half and three quarters on the bar. The last one reached, on the exact counts (149 of 200 has not passed three quarters), is a short chip beside the buttons, with a flag: «عدّيت نصها», «خلصت كل دروسها». It is current progress, like the bar, and screen readers hear «دلوقتي:» before it.
- **«أهدافك».**
  - **One weekly target for all lessons.** The weekly lessons goal is the weekly goals of the courses in progress now, added up, as the course pages add them. Every lesson recorded counts toward it: in a course finished later, in a planned course, or in a course with no weekly goal. The card names what the target is made of («أحكام التجويد 3 + السيرة النبوية 1 + جافاسكريبت متقدم 3») and, in a week, how many of its lessons are in courses outside the target.
  - It has no history, so a past week is measured against «هدفك الأسبوعي الحالي», and no target is made up for a past week.
  - Month and year show the whole weeks that reached it, or just the current goal when there are none.
  - A week with no lesson shows the goal and «لسه مفيش دروس مسجّلة الأسبوع ده», not an empty bar.
  - Year goals in lessons come from `goalProgress`. They are labelled "up to today" for this year and as the year-end figure for a past year. A year goal with nothing recorded shows its target and that no lesson is recorded yet.
- **First use.** Before the first lesson, the first-use card is followed by the courses, the goals that are set (each saying that nothing is recorded yet, so there is no progress to count) and the areas.
- **«مجالات التعلّم».** Religious lessons and courses in the field: lessons, days and courses in the period, and what is in progress now. Each tile opens its course page.

### 2.3 Shared

The batch 1 interaction model, unchanged:

- Track / Insights, with Track the default.
- Week, month and year, with previous and next.
  - Next is disabled in the current period.
  - Previous stops at the first record.
  - «ارجع للفترة الحالية».
- Remembered mode and kind. For Finance and Learning only these two are kept, cleaned by `insCleanPrefs`, and they travel in backups.
- Charts:
  - selection with details;
  - pointer scrubbing on bars;
  - roving tabindex with arrow keys, Home and End. Bars run in time order left to right in both languages; the month calendar follows the reading direction.
  - an accessible table for every chart;
  - reduced motion;
  - light, dark and forced colours;
  - works offline: the dashboard files are in the service worker's critical list.

## 3. Data semantics

### 3.1 Finance (`HayatiInsights.finance`)

- **Source.** `money/<month>.tx` through `HayatiData.events`: one event per transaction id (a repeated id is counted once), and only up to today. A transaction dated in the future is not counted until its day.
- **Piastres.** Every sum is `Math.round(value × 100)`, added as integers, so totals never drift. The UI divides by 100.
- **Missing is not zero.** A bucket's income or expense is `null` when nothing of that kind was recorded in it. States are the batch 1 states: recorded, not recorded, still to come, and before the first record.
- **Categories.** Grouped by the stored `cat` («Other» when empty), largest first. Each has its share of recorded expenses and its transactions, newest first.
- **Budgets.** `settings.budgets` are today's monthly amounts and keep no history. They are compared with one month only: the period's month when the period is a month, otherwise the current month up to today.
  - Per category, `spent` is `null` when no expense of that category was recorded in the month; `remaining` is then `null` and `over` 0. A recorded transaction is never 0 (the data layer drops an amount of 0), so `null` is the only way to say "nothing recorded".
  - The model also returns how many expense and income transactions the month has (`expCount`, `incCount`), how many budgeted categories have records (`recorded`; the total `spent` is `null` when none has), and the spending in categories without a budget.
  - `remaining` is worked out from the records and is labelled so; it is never a balance.
- **Savings.** `settings.savings` hold the amount saved now, with no dated history. `pct` is rounded like the Money page but reads 100 only once the goal is reached (999.99 of 1,000 is 99%). They are returned apart from the period and labelled as today's in any period. Cash flow, lower spending and charity are never counted as savings.
- **The one comparison** is days with records, against the same calendar window of the previous period. It is valid only with records in both windows, and only an increase becomes a message. Amounts are never compared: spending less is not better by itself, and more income is not a merit.
- **Insights are facts, not advice.** The net, the largest category, the transactions and days, a milestone (the 10th, 25th, 50th … transaction in the log), the savings state. There is no "you should", no budget warning tone and no judgment of amounts.

### 3.2 Learning (`HayatiInsights.learning`)

- **Lessons** are the dated entries of `courses/<id>.log`: one event each, so two lessons on one day are two (`lesson:<id>:<day>:1`, `…:2`). Lessons after today are not counted.
- **The projection adds `meta.cat`** to lesson events: `deen`, `work` or `""`. This is additive and read-only, and no stored data changes (docs/phase-3a/README.md).
- **Current progress against the period.** A course's `done` and `total` are its progress now; `pct` is rounded but reads 100 only when every lesson is done (199 of 200 is 99%). `done` can be edited by hand, so it never makes up a date. Period figures come from the log only, and the two are shown apart: «دلوقتي» for the course state and «في الفترة دي» for the period's lessons.
- **The weekly goal** is one global target (`scope: "all-lessons"`): the sum of `weekly` over the courses whose status is `active` now (`from` lists them). `done` counts every lesson recorded in the week, whatever its course and that course's status now; `other` counts the lessons in courses outside `from`. It has no history, so past weeks are measured against the current goal and worded so, and no target is made up for a past week.
- **Year goals** with the metric `lessons` come from `HayatiData.goalProgress(…, {to: today})`. Lessons are dated, so a past year's figure is that year's records.
- **Areas.** `deen` and `work`, plus «أخرى» only if a course has no category. Each has the lessons, days and courses of the period and its courses in progress and finished now.

### 3.3 The Explore boundary

Explore reading, watching and saved items are Explore's own history (`HayatiData` Explore events, `src: "explore"`). The Learning model reads only events with `kind: "lesson"` and `src: "courses"`, so nothing is counted twice. A test records Explore history beside the courses and checks that every Learning figure is unchanged.

### 3.4 Encouragement

- 30 wordings per area in 10 situations, in Arabic and English, all different:
  - first record, back after a gap, limited history, a small step, steady recording, a goal reached, a milestone, progress, general, empty.
  - Finance: `mFirst` … `mEmpty`. Learning: `lFirst` … `lEmpty`.
- **The situation comes from the records only.** Money and lessons are not daily by nature, so "steady" means records on at least half of the period's days so far (at least 3).
- **Savings words live in the savings card.** A savings goal has no date of being reached, so its words never set the period's headline.
- **Facts and encouragement are separate lines.** The encouragement is picked deterministically: the same records give the same words.
- **No guilt.** There is no streak, no "you missed", no pressure. A wording test scans every fact and encouragement for blame, comparison and pressure words in both languages.

### 3.5 Names from the data

Category names and course ids are keys typed by a person or brought in by an import (a backup or older data). The models add them up in a `Map` or a null-prototype object and look them up with `hasOwnProperty`, so names such as `constructor`, `toString` or `__proto__` are ordinary names with exact totals. `catLabel()` translates only its own keys. `S()` copies the budgets with a spread instead of `Object.assign`, so a budget called `__proto__` stays a budget. The spending chart's selection keys are namespaced: `c:` plus the name for a category, `g:more` for the group of the others, so a category called `__more` or `g:more` keeps its own slice and detail.

## 4. Engine and chart changes

- `js/insights-engine.js` (api v3): `finance()`, `learning()`, `milestone()`, `weeksAt()`, `egp()`. It adds the count words `tx`, `lesson` and `course`, and the finance and learning facts and encouragement. Worship and fitness models are unchanged.
- `js/charts.js` (api v3):
  - `pairs()`: grouped bars with two fills per bucket, null-aware, with the same keyboard, selection and scrubbing as `bars()`. `show: "a"` or `"b"` draws one series alone, on its own scale.
  - `progress()` accepts `ticks`, marks at given percentages (decorative, hidden from screen readers). A tick is reached on the exact amounts, and a bar or ring toward a target is never drawn full before the target (at most 99.9%).
  - The donut centre accepts a size class, so long amounts fit.
- `js/insights.js`: `ixFinance()` and `ixLearning()` with their cards, dispatched through `IX_VIEWS`. `ixHeroFacts()` and `ixFresh()` keep a fact from being said twice on a page; `ixMilestone()` draws the milestone badge.
- `css/insights.css`:
  - finance and learning tokens for light and dark (`--ix-inc`, `--ix-exp`, `--ix-lrn` and the hero colours), plus the hero patterns and illustrations;
  - styles for pairs, the money cards, the course cards and the areas;
  - forced-colours rules.
- `js/app.js`:
  - `INS_ROUTES` and `INS_AREAS` gain the new areas;
  - `insTitle()`;
  - the switch on the Money page and on both course pages.

  `js/shell.js` gains the deep-link routes.
- `js/projections.js`: lesson `meta.cat`.

## 5. Visual review

Three passes, each on real renders of synthetic data (`tests/fixtures/insights.js`), at a fixed date (7 December 2026, Cairo) with the web fonts loaded. The passes covered:

- 390 px Arabic light;
- 360 and 390 px Arabic dark;
- English;
- 820 px tablet and 1280 px desktop;
- selected points, snapshot sections, first use, empty periods and every encouragement situation.

Found and fixed across the passes:

- **Spending card.**
  - The donut's centre amount ran past the ring, so it now has size classes.
  - Legend labels broke mid-word, so a label and its figures now sit on two rows.
- **Unrecorded is not zero.** A side with no records showed «0» in a chip; it now shows «—».
- **Budgets on first use.** They showed "0 spent" with no records at all. They were hidden until the first transaction, and the wording says «المسجّل». Since the review round they show each budget with nothing recorded instead (section 2.1).
- **Learning chips.**
  - The year-goal chip overflowed, so it became a value with a unit («76 / 150») and a shorter label. The review round removed it, since the goals card shows the year goals.
  - A big «0 أسابيع» read as pressure. It is now a plain line with the current weekly goal.
  - In a week at the goal, the «lessons» chip repeated the spotlight's number. It is now left out.
- **Weekly-goal ring.** Its label ran into the arc, so it now wraps inside the ring. Learning's ring is blue, not the fitness green.
- **Hero art at 820 px and up.** It overlapped the chips; its margin is fixed.
- **Bidi.** Arabic lines that mixed text and numbers were reversed by the number style (`direction: ltr`), which is now used only on pure numbers.
- **Fallback fonts at 320 px.** Detail-list lines in the money cards ran past the screen before the web font loaded; they now wrap.

**Review round (PR #18).** A fourth pass, on the same renders, after the review changes: 390 px Arabic light and dark, populated past periods (November, the previous week), first use, English and 820 px. Found and fixed:

- Savings tiles sat two to a row at 390 px, so names and amounts wrapped onto four lines. They are now one to a row on phones.
- The course milestone chip took a line of its own. It is shorter now and sits beside the buttons.
- The note under the goals ran to four lines; it is shorter.
- An empty month repeated «مفيش مصروف مسجّل في الفئة دي» on every budget row. The total line now says it once.
- The milestone chip's text was below AA contrast at 820 px in English, light (found by axe). Its text is darker.

Screenshots (in `screens/3b3/`):

| File | What |
|---|---|
| 01-finance-390-ar-light.png | «مالي», month, 390 px, Arabic, light |
| 02-finance-360-ar-dark.png | «مالي», month, 360 px, Arabic, dark |
| 03-finance-390-en-year.png | Finance, year, 390 px, English |
| 04-learning-390-ar-light.png | «تعلّمي», month, 390 px, Arabic, light |
| 05-learning-dark-360-390.png | «تعلّمي» dark: 360 px month and 390 px year |
| 06-learning-390-en-week.png | Learning, week, 390 px, English (the week at the goal) |
| 07-finance-820-en.png | Finance, tablet, 820 px, English |
| 08-learning-1280-ar.png | «تعلّمي», desktop, 1280 px, Arabic |
| 09-selected-points.png | A day with income and expenses; «فئات تانية» opened; a day with two lessons; paired bars in English |
| 10-historical-vs-snapshot.png | November spending against today's budgets; savings as of today; courses now beside the period's lessons |
| 11-first-use-and-empty.png | Finance first use (budgets with nothing recorded, savings shown); Learning first use with a year goal; an empty week |
| 12-encouragement.png | Money: first record, back, a small week, a milestone; Lessons: first, back, limited history, a week at the goal |
| 13-before-after-details.png | Spending card and Learning hero, first pass against final |
| 14-before-after-tablet.png | Finance at 820 px, first pass against final |
| 15-review-history-finance.png | «مالي», November (a populated past month), Arabic light and dark |
| 16-review-history-learning.png | «تعلّمي», the previous week (a populated past week), Arabic light and dark |
| 17-review-first-use.png | «مالي» and «تعلّمي» on first use, Arabic light and dark |
| 18-review-income-only-month.png | Budgets in a month with income only, light and dark |
| 19-review-ba-budgets-savings.png | Before and after the review: budgets in an income-only month; savings goals |
| 20-review-ba-flow-hero.png | Before and after: income and expenses with one large income; the Finance hero |
| 21-review-ba-learning.png | Before and after: the Learning hero; course milestones |
| 22-review-ba-learning-first-use.png | Before and after: Learning first use with courses and goals |

Screenshots 01–12 and 15–18 show the reviewed code. 13 and 14 are from the first visual passes and show the design before the review. In 19–22, "before" is commit `a1c835d`, served from a clean `git archive` of it.

Numbers in the screenshots come from the synthetic fixture, not from a person's data.

## 6. Tests

`tests/e2e/insights-fl.js` has 42 tests: 21 engine tests and 21 browser tests.

- **Engine.**
  - Finance arithmetic in piastres and the per-day buckets, checked against an independent count.
  - Records, duplicate ids, edits and future dates.
  - Categories against an independent count, budgets for a past and the current month, and the savings snapshot.
  - Lessons, with several on a day, against the logs.
  - Course progress against the period, the areas, goals and goal weeks.
  - The Explore boundary.
  - Every number in a fact checked against the model.
  - At least 20 encouragement wordings per area, all different, every situation reachable, and determinism.
  - The wording guard. The `pairs()` chart. The version and cache bump.
- **Browser.**
  - Track is the default and its forms are present.
  - The learning mode is shared by both course pages; deep links.
  - The finance figures on screen match the model.
  - The «فئات تانية» group, and zero expenses shown as «—».
  - The snapshot labels.
  - The learning calendar and «خلصت درس ✓».
  - Arrow keys in Arabic for bars and for the calendar.
  - First use and empty states. Offline. Axe and overflow at every width.
  - 320 px with fallback fonts. Reduced motion.
  - Backups keep the prefs.
  - Worship and Fitness unchanged.
- **Review round (PR #18).** Eight tests, each failing on `a1c835d`:
  - **Engine.**
    - Budgets with nothing recorded: income-only and empty months, a category without expenses, the total, and remaining from the records.
    - Reserved names: a JSON fixture with an own `__proto__` key, plus `constructor` and `toString`, as categories, budgets and course ids, with exact totals.
    - The weekly goal's scope: active, finished and planned courses, a course with no goal, past weeks, and no target made up.
  - **Browser.**
    - Budgets on screen.
    - Reserved names on screen.
    - Learning goals on first use.
    - The weekly goal on screen, with what it is made of.
    - Less repetition and clearer pictures:
      - no fact twice on a page, over three data sets, two languages and both areas;
      - the one-series view, the dominance note and focus kept on the switch;
      - the 2 px floor;
      - savings rings and their labels;
      - the milestone badge;
      - course ticks and the milestone chip.
- **Follow-up review (PR #18).** Three tests, each failing on `f2dc7cd`:
  - **Engine.** Exact thresholds: 199 of 200 and 999.99 of 1,000 read 99%, counts unchanged; ticks at 49, 50, 149, 150 and 1,499 of 2,000; bar and ring fills just under and at the target.
  - **Browser.**
    - Exact thresholds on screen: course milestones at 199, 149 and 200 of 200, and a savings ring at 999.99 of 1,000.
    - Real categories called `__more` and `g:more`, among the five largest with the group active: one key each, and each opens its own detail.
- **Existing suites.**
  - `tests/e2e/insights.js`: its wording sample covers the new fields.
  - `tools/test-all.mjs` maps the changed files to the new suite.

## 7. Known limitations

- **Budgets and savings have no history.** A past month is compared with today's budgets, and savings are always today's. Both are labelled so, and nothing is inferred.
- **The weekly lessons goal has no history and one scope.** Past weeks are measured against the current goal and worded so. It is one target for all lessons: the courses in progress now set the target, and every recorded lesson counts toward it, including lessons in courses that are not part of the target now. The card says both.
- **No learning minutes and no mastery.** The data has neither. Learning counts lessons, days and courses only. The roadmap's "recorded learning time" is not available.
- **Finance compares only days with records.** It never compares amounts.
- **Percentages are rounded.** As on the Money page, 149 of 200 reads 75%. Milestones, ticks and 100% use the exact amounts, so that course still says «عدّيت نصها».
- **Long course logs are truncated.** Recording a lesson keeps the latest 1000 log entries of a course (existing behaviour in `js/shell.js`). Older entries are not counted.
- **One Learning mode.** Both course pages share one remembered mode: switching on one switches the other.
- **Category names are shown as stored.** Known keys are translated, and custom names show as typed.

## 8. Review round (PR #18)

The independent review of `a1c835d` (review 6225396284) asked for five changes. All five are in this branch, with tests (section 6). Recording workflows and the current-against-historical labels are unchanged.

| Finding | What changed |
|---|---|
| P1: budgets, missing data | A budgeted category with no expense in the month is `spent: null`: no "0 spent", no "whole budget left", no bar (sections 2.1 and 3.1). Income-only and empty months say what was recorded. What is left is labelled as worked out from the records, not money available. |
| P2: weekly-goal scope | The goal is defined and labelled as one target for all lessons, set by the courses in progress now. Lessons in courses finished later still count. Past weeks use the current goal, worded so, and no target is made up (sections 2.2 and 3.2). |
| P2: reserved names | Categories, budgets and course ids are added up in a `Map` or a null-prototype object and looked up with `hasOwnProperty`. `S()` keeps a `__proto__` budget (section 3.5). |
| P2: Learning first use | The weekly and year goals that are set show before the first lesson, each saying that nothing is recorded yet, with no empty bar. |
| P3: visual refinement | Fewer repeated numbers and facts. A one-series view and a note when one income dwarfs the expenses, on a scale that still starts at zero. Savings rings, with a check when reached. Course quarter ticks with a milestone chip, and a milestone badge in the hero. Shorter pages at 390 px, Arabic, light (December): Finance 3380 → 3297 px, Learning 3211 → 3118 px. Screenshots 15–22. |

**Follow-up review (6226607764 on `f2dc7cd`).** It accepted the round above and asked for two edge cases. Both are fixed, with no other change:

- **Exact thresholds.** Course milestones and bar ticks compare the exact counts (`done × 100 ≥ total × threshold`). A percentage of a target (courses, savings goals) reads 100 only once the target is reached, and a bar or ring is never drawn full before it. Counts, amounts and goal semantics are unchanged.
- **The group's key.** The spending chart's keys are namespaced (`c:` + name, `g:more`), so a real category called `__more` no longer shares the group's key.

The review's scope limits hold: no new roadmap work, nothing in `infra/` or the deferred automation, no storage change, not merged and not deployed.

## 9. Results

See the PR description for the local suite results and the CI run of the final commit.
