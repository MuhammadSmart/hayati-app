# Phase 3B, batch 2: «مالي» and «تعلّمي» (3B.3)

Branch `feat/phase-3b3-finance-learning`, started from main after PR #17 (batch 1) was merged. Version 2026-12-07.32, cache `hayati-shell-v46`. Not merged and not deployed.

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
  - The chips show recorded income, recorded expenses, transactions recorded, and savings goals as of today.
  - A side with no records shows «—», never 0. The net chip shows «—» unless both sides are recorded.
- **«الدخل والمصروف».** Grouped bars per day (a week or a month) or per month (a year): income in emerald, expenses in brass.
  - A day with no record of a kind has no bar for it. «مش مسجّل» means not recorded, not zero.
  - The selected day lists both sides with their totals and counts.
  - The net-flow card shows income minus expenses equals net. An «الدخل حسب المصدر» detail lists the income sources.
- **«المصروف راح فين».** A donut of recorded expenses by category, with the stored names as they are (custom and legacy names included).
  - Past five slices, the rest become «فئات تانية». Selecting that slice lists every category inside it, each with its amount, share and number of transactions.
  - The table lists all categories.
  - Selecting a category shows its transactions.
- **«الميزانية الشهرية».** A snapshot, labelled with its month and «النهارده · 7 ديسمبر».
  - A month period compares that month's recorded spending with today's budgets, and says so: budgets keep no history.
  - Week and year periods use the current month up to today.
  - Budgets are never divided into weeks or multiplied into years.
  - It shows the spending in categories without a budget. Its wording is «المسجّل في الفئات اللي ليها ميزانية», never "spent".
- **«أهداف الادخار».** Today's saved amount against each target, in a dashed "snapshot" card in any period. It is never inferred from income minus expenses, and the card says so.
- **Amounts.** Added up in integer piastres, shown in EGP: «4,905.15 ج.م» / "EGP 4,905.15". A negative net keeps its sign, with no red and no word of judgment.

### 2.2 «تعلّمي»

- **Hero «كل درس بيضيف لحكايتك»**, in blue, with books, a notebook and a sprout.
  - The spotlight is the lessons recorded in the period. In a week where the weekly goal was reached, it is the goal instead («8 / 7»).
  - The chips show days with lessons, courses with lessons, the weekly-goal ring (week view) and this year's lessons goal ("up to today").
- **«نشاط التعلّم».**
  - A week is bars per day. A year is bars per month, with the number of days.
  - A month is a compact calendar with one mark per lesson, up to four. A hollow fourth mark means more than four.
  - The selected day lists its courses. Several lessons on one day stay several.
  - There are no streaks.
- **«رحلة دوراتك».** Each course as it stands now: category, teacher or source, status, done of total with a percentage, and the lessons of the period beside it.
  - It shows the last lesson and the next lesson number.
  - The existing actions: «كمّل ↗» opens the course link (through the app's `safeUrl`), and «خلصت درس ✓» is the same action as on the course page.
  - A course with no total says it has no percentage.
- **«أهدافك».** The weekly lessons goal: the weekly targets of the courses in progress now, added up, as each course page adds its own.
  - It has no history, so a past week is measured against «هدفك الأسبوعي الحالي».
  - Month and year show the whole weeks that reached it, or just the current goal when there are none.
  - Year goals in lessons come from `goalProgress`. They are labelled "up to today" for this year and as the year-end figure for a past year.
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
- **Budgets.** `settings.budgets` are today's monthly amounts and keep no history. They are compared with one month only: the period's month when the period is a month, otherwise the current month up to today. Spent, remaining and over are reported per category, plus the spending in categories without a budget.
- **Savings.** `settings.savings` hold the amount saved now, with no dated history. They are returned apart from the period and labelled as today's in any period. Cash flow, lower spending and charity are never counted as savings.
- **The one comparison** is days with records, against the same calendar window of the previous period. It is valid only with records in both windows, and only an increase becomes a message. Amounts are never compared: spending less is not better by itself, and more income is not a merit.
- **Insights are facts, not advice.** The net, the largest category, the transactions and days, a milestone (the 10th, 25th, 50th … transaction in the log), the savings state. There is no "you should", no budget warning tone and no judgment of amounts.

### 3.2 Learning (`HayatiInsights.learning`)

- **Lessons** are the dated entries of `courses/<id>.log`: one event each, so two lessons on one day are two (`lesson:<id>:<day>:1`, `…:2`). Lessons after today are not counted.
- **The projection adds `meta.cat`** to lesson events: `deen`, `work` or `""`. This is additive and read-only, and no stored data changes (docs/phase-3a/README.md).
- **Current progress against the period.** A course's `done` and `total` are its progress now. `done` can be edited by hand, so it never makes up a date. Period figures come from the log only, and the two are shown apart: «دلوقتي» for the course state and «في الفترة دي» for the period's lessons.
- **The weekly goal** is the sum of `weekly` over courses in progress now, as each course page adds its own. It has no history, so past weeks are measured against the current goal and worded so.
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

## 4. Engine and chart changes

- `js/insights-engine.js` (api v3): `finance()`, `learning()`, `milestone()`, `weeksAt()`, `egp()`. It adds the count words `tx`, `lesson` and `course`, and the finance and learning facts and encouragement. Worship and fitness models are unchanged.
- `js/charts.js` (api v3):
  - `pairs()`: grouped bars with two fills per bucket, null-aware, with the same keyboard, selection and scrubbing as `bars()`.
  - The donut centre accepts a size class, so long amounts fit.
- `js/insights.js`: `ixFinance()` and `ixLearning()` with their cards, dispatched through `IX_VIEWS`.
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
- **Budgets on first use.** They showed "0 spent" with no records at all. They are now hidden until the first transaction, and the wording says «المسجّل».
- **Learning chips.**
  - The year-goal chip overflowed, so it is now a value with a unit («76 / 150») and a shorter label.
  - A big «0 أسابيع» read as pressure. It is now a plain line with the current weekly goal.
  - In a week at the goal, the «lessons» chip repeated the spotlight's number. It is now left out.
- **Weekly-goal ring.** Its label ran into the arc, so it now wraps inside the ring. Learning's ring is blue, not the fitness green.
- **Hero art at 820 px and up.** It overlapped the chips; its margin is fixed.
- **Bidi.** Arabic lines that mixed text and numbers were reversed by the number style (`direction: ltr`), which is now used only on pure numbers.
- **Fallback fonts at 320 px.** Detail-list lines in the money cards ran past the screen before the web font loaded; they now wrap.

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
| 11-first-use-and-empty.png | Finance first use (savings shown, budgets hidden); Learning first use; an empty week |
| 12-encouragement.png | Money: first record, back, a small week, a milestone; Lessons: first, back, limited history, a week at the goal |
| 13-before-after-details.png | Spending card and Learning hero, first pass against final |
| 14-before-after-tablet.png | Finance at 820 px, first pass against final |

Numbers in the screenshots come from the synthetic fixture, not from a person's data.

## 6. Tests

`tests/e2e/insights-fl.js` has 31 tests: 17 engine tests and 14 browser tests.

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
- **Existing suites.**
  - `tests/e2e/insights.js`: its wording sample covers the new fields.
  - `tools/test-all.mjs` maps the changed files to the new suite.

## 7. Known limitations

- **Budgets and savings have no history.** A past month is compared with today's budgets, and savings are always today's. Both are labelled so, and nothing is inferred.
- **The weekly lessons goal has no history.** Past weeks are measured against the current goal and worded so.
- **No learning minutes and no mastery.** The data has neither. Learning counts lessons, days and courses only. The roadmap's "recorded learning time" is not available.
- **Finance compares only days with records.** It never compares amounts.
- **Long course logs are truncated.** Recording a lesson keeps the latest 1000 log entries of a course (existing behaviour in `js/shell.js`). Older entries are not counted.
- **Milestones are text only.** A milestone is a fact line, with no badge or visual of its own.
- **One Learning mode.** Both course pages share one remembered mode: switching on one switches the other.
- **Category names are shown as stored.** Known keys are translated, and custom names show as typed.

## 8. Results

See the PR description for the local suite results and the CI run of the final commit.
