# Phase 3B, batch 1: analytics foundation, «عباداتي» and «رياضتي»

Branch `feat/phase-3b-dashboards` (from main after Phase 3A was merged), version 2026-12-07.31, cache `hayati-shell-v45`. Not merged and not deployed. Sections 1–6 describe the first version (.30, cache v44). Section 7 covers the review round in PR #17 and what it changed.

This batch covers roadmap items 3B.1 and 3B.2:

- a shared analytics foundation: one aggregation layer, chart primitives and a local insight engine;
- the first two category dashboards, Worship and Fitness.

Finance, Learning and the other categories are not part of it. Batch 2 (3B.3, Finance and Learning) is described in [finance-learning.md](finance-learning.md). Neither is the deferred AI review automation: nothing in this branch touches PR #16 or `infra/`.

## 1. What the person sees

- **Two modes, Track by default.** Worship (`#prayers`) and Fitness (`#gym`) each get a switch under the page title: «التسجيل والمتابعة» / «الإحصائيات والتحليلات» (Track / Insights).
  - Track is the page exactly as it was, with its fast recording.
  - Insights is optional. Nothing about it appears on Today, and the free-time card stays pinned under the prayer card.
  - The mode is remembered per area on this device. `#prayers/insights`, `#gym/track` and so on open a page in a given mode, then put the usual route back in the address bar, so every existing link keeps working.
- **Periods.** Week (Saturday to Friday), month and year, with previous and next.
  - Next is disabled in the current period; there is no way into the future.
  - Previous stops at the period of the first record.
  - Away from the current period, «ارجع للفترة الحالية» brings it back.
  - The period kind is remembered. The period itself always starts at today.
- **«عباداتي».**
  - **Hero «شوف أثر خطواتك».** Three counts: prayers recorded, Quran pages, days with adhkar. Under them, up to two factual lines and one line of encouragement. There is no faith score, percentage or rank anywhere.
  - **«الصلوات الخمس».** The week is a 7 × 5 grid (days × prayers), the month a calendar with five marks a day, the year twelve monthly bars. Each prayer also has a count. Recorded mosque / on time / late / "missed", not recorded, still to come, and before the first record each look different. The card says that an unrecorded prayer only means it wasn't recorded.
  - **«قراءة القرآن».**
    - Pages per day (or per month) as bars, with the daily portion as a line.
    - Days with reading, days at the portion, memorised ayahs, revision.
    - The place in the mushaf, and the year goals (pages, khatma, hifz) taken from the Goals calculation.
    - A comparison chip appears only when the comparison is valid and the number went up.
  - **«الأذكار».** Morning and evening days. The week is a strip and the month a calendar, with a sun and a moon mark; the year is monthly bars. There is no streak, so nothing can be lost.
  - **«تفاصيل أكتر».** Mosque prayers, sunnah, fasting days, memorised ayahs and revision pages, only those above zero.
- **«رياضتي».**
  - **Hero.** Workouts recorded, minutes recorded (with "recorded for 3 of 4" when some workouts have no duration) and rest days recorded. In week view it also shows the weekly-goal ring; in month and year views, the number of whole weeks at the goal.
  - **«التمرين والراحة».** The activity and recovery calendar: a week strip, a month calendar or yearly bars. A rest day is its own state, said plainly: «الراحة جزء طبيعي من أي جدول».
  - **«تطور تمارينك».** Pick an exercise, then a measure:
    - top weight, volume, reps or sets; bodyweight exercises offer reps and sets only;
    - one point per real session, on a time axis;
    - personal bests with their dates;
    - a table of every session.
  - **«تفصيل النشاط».** A donut by number of workouts, or by recorded time when durations exist.
  - **«آخر التمارين في الفترة».** The latest six workouts in the period.
- **Every chart.**
  - Tap, click or arrow keys choose a point, and its detail shows in place without a re-render. A finger can scrub along bar charts.
  - The colour key lists only the states on screen.
  - «اعرضها كجدول» opens the same numbers as a table.
  - Each chart has a text caption and a factual line.
- **Empty states.**
  - **First use** (no record at all): a calm card with «سجّل صلاة» / «سجّل قراءة» or «سجّل تمرين» / «سجّل يوم راحة».
  - **Empty period:** one card ("Nothing recorded in this period", with no hero of zeros) and a way to the period before.
  - **Insufficient data:** a "two sessions on" note on progression, and limited-history encouragement.
  - **Unsupported metrics:** the measure is not offered (no top weight for a bodyweight exercise; no time breakdown without durations).

  No screen ever shows invented data.

## 2. Architecture

| File | What it does |
|---|---|
| `js/projections.js` (`HayatiData`, Phase 3A) | Extended with `exerciseSessions()`; API version 3. One session per exercise name per day. The name is matched exactly as stored, so two exercises are never merged. kg is rounded to 0.01. A set with neither weight nor reps is dropped, and a quick-logged workout with no sets gives no session. |
| `js/insights-engine.js` (`HayatiInsights`, new) | The aggregation layer and the insight engine. Pure: no DOM, storage, network, timers or randomness. Loads in node for the tests. |
| `js/charts.js` (`HayatiCharts`, new) | Dependency-free SVG/CSS chart builders: bars (with a goal line), line, donut, heat grid, calendar, ring, progress, metric tile, period bar, detail, table, insight, empty state, timeline. They return escaped HTML strings and know nothing about worship or fitness. |
| `js/insights.js` (new) | The two dashboards: it turns models into charts and adds the selection, keyboard, scrubbing and motion. |
| `css/insights.css` (new) | Dashboard styles. Every colour is a token with a dark value; `forced-colors` and reduced-motion rules are included. |
| `js/app.js` | `insSwitch`, the `hayati-insights` pref (cleaned by `insCleanPrefs`, and in backups via `PREF_KEYS` and `validateBackup`), and `needInsights()`, the lazy loader. |
| `js/shell.js` | The `ins-mode` and `ins-retry` actions, and the deep links. |
| `css/today.css` | `.ins-switch`, which is drawn before the dashboard CSS loads. |

- **Calculation is separate from rendering.** `HayatiInsights.worship()` and `.fitness()` build a plain model from the records. `HayatiInsights.insights(model)` turns that model into messages. `js/insights.js` only draws: it never counts.
- **Loading.**
  - The four files and the stylesheet load on demand, the first time Insights opens, in order. They are not in `index.html`.
  - They are in the shell cache (`sw.js` CRITICAL), so Insights also opens offline.
  - If loading fails, the page says so, keeps the data untouched, and offers «جرّب تاني» and a way back to tracking.
- **Storage: no migration.** Records are only read. The one new key is the pref `hayati-insights`: `{worship: {mode, kind}, fitness: {mode, kind, ex, metric, dist}}`.
  - Only known fields and values are kept, both on write and when restoring a backup.
  - No route or `VIEWS` key was added or renamed.

### 2.1 States and semantics

Five states are kept apart in every model, chart, key, table and screen-reader label:

| State | Meaning | Never shown as |
|---|---|---|
| `rec` | A stored fact: a prayer status, pages read, a workout, a rest day | — |
| `zero` | A value stored as 0 on purpose ("0 pages") | missing |
| `none` | A past day with no record | a failure, "didn't pray", "didn't train" |
| `future` | A day, or today's prayer time, that has not come yet | missing |
| `before` | A day before the first record of the area | zero; it is never compared |

- **Prayers.**
  - A recorded "missed" is a record the person made. It is shown as "Recorded: missed" and does not count as performed.
  - An unrecorded prayer is never inferred as missed.
  - Today's prayers whose time has not started (from the app's prayer times) are `future`.
- **Quran.** Only a numeric `read` counts as a reading record. A day with no Quran record is `none`, not 0.
- **Fitness.**
  - A workout counts only when it lists exercises.
  - A day with both a workout and a rest mark counts once, as a workout (and says it was also marked rest).
  - Minutes are only what was typed: a workout without a duration adds nothing, and the hero says how many workouts had one.
  - Volume is Σ(kg × reps) over the sets that have both.
  - Progression compares like with like: same exact exercise name, same measure, real sessions only.
- **Boundaries.** Weeks run Saturday to Friday, and months and years are calendar ones. All days are Cairo days, from the Phase 3A projections.
  - A year view has 12 monthly buckets that add up to the year.
  - A period is incomplete, complete or future. Its last day so far bounds every count.

### 2.2 Comparisons

- The current period is compared with the **same calendar window** of the previous one. Saturday to Monday of this week is compared with Saturday to Monday of last week, and the 1st to the 7th with the 1st to the 7th. A finished period is compared with the whole period before it. A month that is longer than the one before is cut to its length.
- A comparison is **valid** only when:
  - both windows contain records of that measure;
  - and history covers the previous window: the first record falls on or before its first day.

  Otherwise nothing is compared, and the Quran card says that a comparison appears once there are enough reading records.
- A **decrease is never turned into a message**: no chip, no fact, no "less than".

### 2.3 Insight engine

`HayatiInsights.insights(model)` returns `{hero: [≤2 facts], encourage, sections}`.

- Facts and encouragement are separate objects (`type: "fact" | "encourage"`). Every number in a fact comes from the model. Encouragement never contains a number.
- **Situations, in priority order:**
  1. first activity (the first record falls in the period, with at most 2 days of history);
  2. returning after a gap (at least 8 days without records, ending within the last 6 days);
  3. empty period;
  4. limited data (fewer than 3 days of history);
  5. explicit rest (Fitness: rest days and no workout);
  6. the area's general pool.

  The facts cover consistent recording (all five prayers on N days, adhkar both on N days), measurable progress (weight up by N kg, more pages or workouts than the same window before, weekly goal reached), small effort (1–2 pages today), and the fullest day or personal best.
- **Arabic and English, varied but stable.** Each message is picked from its list by a hash of area, period and the fact itself. The same records always give the same words, and other periods may word it differently.
- **Wording rules,** enforced by a test that scans every message: no guilt, streaks, scores, percentages for worship, health or calorie claims, faith claims, comparison with other people, or "should / must". No claims about emotions or intentions.

### 2.4 Charts, accessibility and motion

- **Selection.**
  - Each chart is one group with one tab stop, the chosen point.
  - Arrow keys move inside it (rows and columns on grids), and Home and End jump to its ends.
  - The detail region is `role="status"`, polite and atomic.
  - Choosing a point never re-renders the page.
- **Text alternatives.**
  - Every point has an `aria-label` with its date and value or state.
  - Every chart has a table in a `<details>`, and each card has a caption and factual line.
  - Progress bars are `role="progressbar"`, capped at their maximum.
- **Direction.**
  - Time series (bars, line) run left to right in both languages. That is the app's existing chart convention (`.chart{direction:ltr}`).
  - Calendars and the prayer grid follow the reading direction, so in Arabic the left arrow goes to the next day.
- **Motion.**
  - On a period change, bars, rings and progress grow from what was on screen before, a line draws itself when its data changed, and the page fades in briefly.
  - With `prefers-reduced-motion` nothing moves.
  - There is no confetti, XP, badges or leaderboard.
- **Targets and layout.**
  - Buttons are at least 44 px.
  - Phones get one column. Tablets (700–899 px) get one 720 px column, and from 900 px the cards flow into two columns.
  - Only the hero has a gradient.

## 3. Visual review

Three refinement passes used real screenshots from headless Chrome. The data was the synthetic profile (`tests/fixtures/insights.js`) at 17:30 Cairo on Monday 7 December 2026. The two reference images were used for hierarchy, layout and palette only. Their numbers are illustrative and appear nowhere.

- **While building**, before the passes, two class names clashed:
  - The progression card shared `.ix-prog` with the progress bars and took their styles. It is now `.ix-progc`.
  - The page container `.ix-grid` clashed with the chart gridlines. It is now `.ix-body`.
- **Pass 1: layout, hierarchy and readability** (390 px Arabic light; empty, first-record and populated data).
  - An empty period repeated its message twice, once in a hero of zeros and once in the card. Now the empty card stands alone.
  - The first-use page showed a period bar with nothing to walk through. It is gone until there is a record.
  - The exercise-measure toggle wrapped at 360 px. Small toggles are now a full-width grid under 520 px.
- **Pass 2: charts, interactions and insights** (English, dark, 820 and 1280 px).
  - The donut's fourth legend swatch had the class `c4`, which the app's grid uses for `grid-column: span 4`. That broke the legend. The swatches are now `pc1`–`pc6`.
  - Each bar chart's key now lists only the states on screen, drawn exactly as the bars draw them.
  - The hero title rendered at 14 px in a muted ink, because the generic `.card h2` rule won. The selector is now `.card h2.ix-hero-t`, at 22 px (24 from 700 px, 20 under 420 px).
  - The khatma count rendered as an oversized pill. It is now a plain line under the mushaf progress.
  - The line chart's y labels were raw values (54.6 / 95.4). They are now a rounded scale (100 / 75 / 50).
  - In a year, the progression axis now ends today, and it starts at the first record, so a few months of sessions are no longer squeezed into a corner.
  - Number blocks now put their caption first.
  - The page fade now plays only when the period changes, not on every redraw.
  - The note for a single session now tells a first-ever session apart from the only one in the period.
  - Wording:
    - the "small effort" line appears only in week view;
    - the minutes fact says "across N workouts";
    - the reps personal best prefers the heavier set on a tie.
- **Pass 3: responsive, themes and accessibility** (320/360/390/820/1280 px, Arabic and English, light and dark, week, month and year).
  - axe-core (WCAG 2.0/2.1/2.2 A and AA, plus best practice) found no violations in 42 combinations of width, language, theme, area and period.
  - At 320 px, the first-use card was squeezed to 38 px in the old grid container. It now sits in `.ix-body`, and no element is wider than the screen.
  - A month of daily bars is thin to hit one by one on a phone, so a finger can now scrub along any bar chart. The chart keeps `touch-action: pan-y`, so a vertical drag still scrolls the page.

- **Final check, while taking the screenshots below.**
  - In English at 390 px, the hero title ran under the illustration in the corner. The pass-2 title fix (`margin: 0 0 2px`) had also reset the side margin that keeps the title clear of the art, and the app's `.card h2` rule outranked the plain `.ix-hero-t` one. The title now sets only its vertical margin, and the side margins use the same selector as the title.
  - The first desktop shots showed the side menu above the page. That came from the screenshot script, which made the header static for full-page shots; the app was not affected.

Screenshots (synthetic data) are in [`screens/`](screens/). They were regenerated with version .31; the before-and-after set of the review round is in [`screens/review/`](screens/review/) (section 7.5).

| File | What it shows |
|---|---|
| `01-worship-390-ar-light.png` | «عباداتي», week, 390 px, Arabic, light (full page) |
| `02-worship-390-ar-dark.png` | the same in dark |
| `03-worship-390-en.png` | English, light, with a recorded "missed" prayer selected |
| `04-fitness-390-ar-light.png` | «رياضتي», week, Arabic, light (full page) |
| `05-fitness-390-ar-dark-month.png` | Fitness, month, Arabic, dark |
| `06-fitness-390-en-month.png` | Fitness, month, English, Deadlift volume selected |
| `07-worship-820-ar-month.png` | tablet, Worship, month calendar |
| `08-fitness-820-en-dark-year.png` | tablet, Fitness, year, English, dark |
| `09-worship-1280-ar.png` | desktop, Worship, week, two columns |
| `10-fitness-1280-en-month.png` | desktop, Fitness, month |
| `11-period-switching.png` | the period bar: this week, the week before (with "back to current"), a month so far, a year |
| `12-selected-points.png` | selected points: a recorded "missed" prayer, a Quran day (Arabic), an exercise session on a year line, a donut part (Arabic, dark) |
| `13-insights-variations.png` | the hero's words: first record, back after a 9-day gap, a week of rest only, limited history |
| `14-empty-360.png` | 360 px empty states: first use (Worship Arabic, Fitness English), empty period with the way back |

**Deliberate differences from the references:**

1. **No illustrative numbers.** Every number comes from the records. A tile shows "—" when the duration was never recorded.
2. **More states.** The references show recorded and empty. The dashboards also tell zero, unrecorded, still to come and before the first record apart, each with its own look and key entry.
3. **No worship percentages.** Prayer counts and day counts only.
4. **Time series run left to right in Arabic,** like the app's existing charts. Calendars run right to left.
5. **The switch sits under the page title,** so Track stays one tap away and remains the default.

## 4. Tests

- **`tests/e2e/insights.js`** (new). The first version had 35 tests: 22 in node, 13 in the browser. It now has 51; sections 7.4 and 7.6 list the 16 added in the review round.
  - Engine:
    - **Periods:** Saturday-to-Friday weeks, leap February, a week that crosses the year, steps that never reach the future or go before the first record.
    - **Comparison windows**, including the 31st against February.
    - **Prayer semantics:** recorded "missed", unrecorded, still to come and before the first record; no score, rate, percent or streak keys in the model.
    - **Quran:** zero vs missing, totals, goal days, the fullest day, revision, memorisation; comparison validity, both up and down.
    - **Goals** equal `HayatiData.goalProgress()`; adhkar without streaks.
    - **Exact totals:** week, month and year checked against an independent recount of the fixture, and the months add up to the year.
    - **Fitness:** no double counting; like-for-like progression (exact names, kg to 0.01, junk sets, bodyweight metrics); personal bests and tie-breaks; minutes never manufactured; weekly goal and whole weeks; rest days.
    - **Insights:** every number in every fact is a number of the model, across 15 weeks, 4 months and the year, in both languages; stability; the situations; a wording scan of every message.
    - **Chart builders:** escaping, one tab stop, states, goal line, rounded scale, zero donut parts, tables, capped progress.
    - **Purity:** no DOM, storage or network, and the input is unchanged.
    - **Static checks:** the files are in the shell cache and not in `index.html`, and the version and cache moved together.
  - Browser:
    - Track is the default and no dashboard file loads; Today is untouched.
    - The switch loads the files once, remembers the mode across a reload and switches back.
    - Deep links.
    - Period navigation with "back to current", no future, and the kind remembered.
    - Selection by click and keyboard, mirrored in Arabic, without a re-render.
    - The exercise, measure and breakdown are remembered; a bodyweight exercise offers reps and sets only.
    - First-use and empty-period states.
    - A prayer recorded on Today shows in Insights.
    - Offline.
    - A failed load.
    - axe and overflow in 24 combinations of width, language, theme, area and period.
    - Reduced motion.
    - Backup round-trip of the cleaned prefs, with the records never written.
- **Updated:** `tests/e2e/reflect.js`. Its version check now accepts any later version (≥ .29 / v43), so later bumps don't break it.
- **Runner:** `tools/test-all.mjs` maps the new files to `insights` and adds it to the suites for `js/projections.js`, `js/shell.js`, `js/app.js`, `sw.js` and `css/today.css`.

Results: see section 6.

## 5. Known limitations

- **Not tried on a real phone.** All screenshots and tests are headless Chrome.
- **The weekly training goal has no history.** The app stores only the current goal, so a past week is measured against it and says "your current goal". Quran goals do have a history, and each day uses its own (section 7.1).
- **Pages are 4–11 % longer than the first version.** The spotlight, the "Where you are now" card and the bests card account for it (section 7.2).
- **Goal ticks** appear in week and month views. A year shows, for each month, the days that reached that day's portion, and a note when the portion changed.
- **Mixed directions in Arabic.** Time series run left to right while calendars run right to left. This follows the existing chart convention, but it is a choice the owner may want to revisit.
- **Thin month bars.** On a phone, a month of daily bars is narrow. Choosing one relies on finger scrubbing, the keyboard and the table, and the Quran axis labels every fifth day.
- **Dense year lines.** With many sessions in a year, points on the progression line can overlap. The table lists every session.
- **Memorisation** is shown only as the ayahs recorded in the period (`newA`). Hifz goal progress comes from the existing goals calculation. That calculation reads the current `settings.hifz`, which has no history, so a past year's hifz goal says it is not available (section 7.6).
- **Duration** is only what was typed. Many quick-logged workouts have none, so time views say how many workouts they cover.
- **Exercise names are matched exactly.** "Bench press" and "bench press" are two series. This is deliberate (nothing is merged by guess), but a typo splits a series.
- **No configurable visibility per chart yet.** The whole dashboard is optional (Track is the default). Hiding single cards is not built.
- **Week start** is fixed to Saturday, as in the rest of the app.
- **Not in this batch:** Finance, Learning and the other categories; the weekly story (3C).

## 6. Results

Local runs on Windows 11 with Chrome.

**First version (.30):**
- `tests/e2e/insights.js`: 35 of 35 passed.
- Full run: 32 of 34 suites were green on the first run.
  - `reels-player` failed under load and passed on its retry.
  - `today-layout` failed 1 of 7: see below.
- `content:validate` was OK.
- CI passed on all three shards for `1f053cb`.

**Review round (.31):**
- `tests/e2e/insights.js`: 51 of 51 passed after the last code change (section 7.6). After the layout fix below it was 49 of 49.
- **Full run 1** (`node tools/test-all.mjs`, after the engine and test changes, before the trims):
  - 33 of 34 suites were green.
  - `fonts` failed on the first run and on its retry: see below.
  - `content:validate` was OK.
- **Full run 2** (after the trims and the contrast fix): 34 of 34 suites green on the first run, `insights` 48 of 48 (it had 48 tests then), `content:validate` OK.
  - Only the hero illustration size and the English hero titles changed after it. Those touch only `js/insights.js` and `css/insights.css`, whose suite is `insights`, and it passed again.
- **CI on `b2db807`**, the first push of this round ([run 47822770043](https://github.com/MuhammadSmart/hayati-app/actions/runs/47822770043)): parts 2 and 3 passed. Part 1 failed in `insights`, "Accessibility and layout…", with "320 ar dark worship week overflow": rows of the "Where you are now" card were wider than a 320 px screen.
  - **Cause.** `js/boot.js` adds the web font (`css/fonts.css`) 1.5 s after the page loads, so the test measured the page in the system fallback font. The Linux runner's fallback font (usually DejaVu Sans) is wider than the Windows one, and the card's label and value rows did not wrap. Locally on Windows the test passed.
  - **Fix.** Those rows now wrap (`.ix-nowl` in `css/insights.css`). A new test, "Layout before the web font arrives", blocks `css/fonts.css`, forces a wide fallback font (Verdana, Tahoma, DejaVu Sans) and checks every Arabic and English view of both areas, week, month and year, at 320 px. It fails on the old CSS and passes on the fix.
- **CI on `0f8f93a`**, the layout fix ([run 47826978034](https://github.com/MuhammadSmart/hayati-app/actions/runs/47826978034)): all three parts passed.
- **CI on the historical-goals fix (section 7.6):** see the PR.

**Windows-only failures, kept apart from this PR's results.** Neither test opens Insights or loads a dashboard file.
- `today-layout`, "today's discoveries never come back… a glance was recorded, as a preview sighting", at its 8 December step:
  - It failed 1 of 7 in the first version's runs.
  - It fails the same way on an untouched checkout of main (`bbb13e3`) on this machine, and main's Linux CI passed.
  - In both review-round full runs it passed 7 of 7.
- `fonts`, "fonts load locally and no third-party host is contacted on Today and Prayers", failing at "woff2 requested":
  - Run six times in a row on an untouched checkout of main (`bbb13e3`) with the same Chrome, it passed 3 times.
  - Run six times on this branch, it passed 5 times.
  - It is intermittent on this machine and predates the branch. It passed in full run 2.
- `reels-player`, in the final round: one of two tests failed per run, "playerState -1 still shows the tap…" or "a player that is ready but never reports a state…".
  - Both wait fixed times (1.2 s after load, then 2.5 s) against the player's 2.6 s timer, so they depend on machine load. Neither opens Insights, and the dashboard files never load on `#watch`.
  - In one stretch, 12 runs on branch commits failed: the final tree 5, `0f8f93a` 3, `b2db807` 2, `1f053cb` 2. Three runs on main in the middle of that stretch passed.
  - Run alternately afterwards, main and `1f053cb` each passed 3 of 3, then the final tree passed 3 of 3. The same commit both fails and passes, so this is timing, not a change in this PR. CI passed it on every push.

## 7. Review round (PR #17)

An independent review approved the architecture. It asked for four data fixes, a stronger visual pass, a larger encouragement library and wider verification.

This round is version 2026-12-07.31, cache `hayati-shell-v45`. The architecture and scope are unchanged: the same files, the same engine and chart layers, and still only Worship and Fitness.

### 7.1 Data correctness

1. **Quran goals follow their history.**
   - The engine looks up each day's goal with the same rule as `quranGoalOn(k)` in `js/app.js`: the last `quranGoalHistory` entry that started on or before that day, otherwise the current setting, otherwise 1. Broken entries are skipped.
   - Each day carries its own `goal` and `met`. Goal days, each month of a year and the facts all count against that day's goal, never today's. The dashboard no longer passes today's goal to the engine.
   - **One goal in the period:** the chart keeps the single goal line.
   - **The goal changed in the period:**
     - each past day gets a tick at its own goal;
     - a dated note says how it changed, for example "Your portion changed in this period: 3 pages (28–30 Nov), 4 pages (1–4 Dec). Each day counts against its own.";
     - the fact `quran-goal-varied` names no single goal;
     - a selected day shows "that day's portion".
   - The synthetic profile now changes its goal twice: 2 pages at first, 3 from 16 November, 4 from 1 December. So a week, a month and the year each cross a change.
2. **Prayer words.**
   - The model keeps three counts apart, for the period, for each prayer and for each month:
     - `recorded`: any status;
     - `performed`: mosque, on time or late;
     - `missed`: recorded as missed.
   - Every figure of performed prayers now says so: «صلوات سجّلت إنك صليتها» / "Prayers recorded as prayed". The facts say «سجّلت إنك صليت…» / "recorded … as prayed".
   - The total of every status is labelled "All prayer records".
   - A week with only "missed" records gets no prayer fact and no prayer spotlight.
3. **Years and tables.**
   - In the year bars, a month with only "missed" prayers is a recorded zero, keyed "Only “missed” recorded". A month with only rest is drawn as rest, keyed "Rest only".
   - Every year table lists all twelve months. Each month says what it is: before the first record, nothing recorded, its counts, or still to come.
   - Week and month tables list every day.
   - The prayer year table has these columns: Month, Recorded as prayed, Recorded missed, Not recorded, then the five prayers.
   - The prayer status bar counts only from the first record on. Prayers before it are not a status; the chart shows them as such.
4. **Now and the period.**
   - The place in the mushaf, the khatmas, the daily portion and this year's goals left the period cards. They now sit in one card, «مكانك دلوقتي» / "Where you are now", with a chip "Today · 7 Dec".
   - In a past period the card adds: "This is where you are today, not part of the period you're viewing."
   - A past year shows that year's goals, as they stood on 31 December, under "The whole year". A hifz goal is the exception, since the app keeps no history of it: see section 7.6.
   - The app keeps no history for the weekly training goal. So any week but the current one is measured against "your current goal", and labelled that way.

### 7.2 Visual pass

- **Heroes.** Each area has its own title, gradient, pattern and a larger illustration: a lit niche with a lantern and a mushaf for Worship; a kettlebell, plates and a water bottle for Fitness. The titles are «شوف أثر خطواتك» / "Your steps, added up" and «شوف أثر تمرينك» / "Your training, added up". The Arabic title fits on one line from 360 px up.
- **One spotlight.** The hero leads with the period's most meaningful recorded accomplishment: a large number (56 px, 64 px from 700 px) with a small picture drawn from the same records. It is chosen in this order:
  - **Worship:** days with all five prayers recorded as prayed (when there are two or more), then prayers recorded as prayed, Quran pages, adhkar days.
  - **Fitness:** a new personal best, then the weekly goal reached, weeks at the goal, workouts, rest days.

  The other figures sit beside it as smaller chips.
- **Personal bests** have their own card. Each exercise gets one line: its newest best, the value before it, and how many times it moved up. The card is skipped when it would only repeat the spotlight. There are no badges, points or streaks.
- **Less repetition and less length.**
  - The hero no longer repeats in words the figures its chips and spotlight show. It keeps only facts that add something, such as a comparison or a gain.
  - The Quran total moved into the card head.
  - The prayer card shows one status bar whose key carries the counts. The adhkar key carries the morning and evening counts, in place of two tiles.
  - Detail lists use two columns, also at 360 px.
  - The latest workouts list is cut to three.
  - Notes were removed where the chart already says it, including the note about a missing comparison.
- **Charts.**
  - A selected value sits in a pill on its bar, and detail panels are callouts.
  - Keys carry counts.
  - Line points have a 44 px target. The selected point shows its value in a pill, and the best point is marked "Best". A finger can scrub along line charts as well as bars.
  - A one-session progress chart draws one marked point and a dashed "next" mark, with a note on what it means. There is no line and no trend. The detail below it gives the value, the date and the sets.
- **Contrast.** In light mode, the day number on a rest day was 3.9:1 on its tint. The rest colour is now #3E6A3B (5.3:1), and a test checks all three themes.
- **Page length.** After the trims, pages are 4–11 % longer than before the round. The remaining height is the new content the review asked for: the spotlight, the separate "Where you are now" card and the bests card. Measured from full-page screenshots of both versions, the same synthetic data, each taken after the web font had loaded:

  | View | Before (1f053cb) | After |
  |---|---|---|
  | Worship, November, 390 px, Arabic light | 3672 px | 3951 px (+7.6 %) |
  | Worship, the week before, 390 px, Arabic dark | 3313 px | 3518 px (+6.2 %) |
  | Worship, 2026, 360 px, Arabic light | 3573 px | 3937 px (+10.2 %) |
  | Worship, November, 390 px, English | 3870 px | 4181 px (+8.0 %) |
  | Worship, November, 820 px, English | 3378 px | 3541 px (+4.8 %) |
  | Fitness, November, 390 px, Arabic light | 3501 px | 3800 px (+8.5 %) |
  | Fitness, the week before, 360 px, Arabic dark | 3626 px | 4001 px (+10.3 %) |
  | Fitness, 2026, 390 px, English | 3590 px | 3751 px (+4.5 %) |
  | Fitness, November, 1280 px, Arabic | 2274 px | 2393 px (+5.2 %) |

  An earlier version of this table, and the 12–19 % of the first draft, were measured before the web font loaded, in the fallback font. Those numbers are not comparable to these.

### 7.3 Encouragement

- The encouragement library grew from 21 wordings in 8 groups to 79 wordings in 20 groups, each in Arabic and English. Every situation has its own words in each area:
  - **Worship:** first record, back after a gap, limited history, a small step, a portion reached, steady recording, general. The Quran card has its own lines for a small step, a portion reached and general.
  - **Fitness:** first record, back after a gap, limited history, one workout, the weekly goal, a personal best, steady training, a rest week, general.
  - An empty period keeps its one plain line.
- New facts: a Quran goal that changed, a new best (weight or reps), and goals met in a past week.
- Situations come from the records only:
  - A best must beat every earlier session as it stood that day. The first session of an exercise is never a best, and an equal value is not a new one.
  - "Steady" needs at least three past days, with records on 70 % of them.
- Every wording was re-read against the rule that triggers it. Eight claimed more than the records show and were reworded:
  - "days add up" could appear for a single day;
  - "Today's reading" could appear while a past week is shown;
  - "the weights are climbing" could appear for a reps-only best.
- The wording scan still rejects guilt, streaks, scores, faith or health claims, and comparisons with other people.

### 7.4 Tests added

`tests/e2e/insights.js` now has 51 tests: 31 in node and 20 in the browser. 16 are new in this round; the last two are in section 7.6.

- **Node:**
  - goal history: each day against its own goal, the fallbacks, the months of a year, the varied fact;
  - prayer words;
  - annual states;
  - now against the period;
  - new bests;
  - the spotlight value is always a number of the model;
  - every encouragement situation, with at least three distinct wordings per group and at least 60 in all;
  - the chart additions: goal ticks, dense bars, one point, small pictures;
  - rest-day contrast in light and both dark themes.
- **Browser:**
  - On screen, a changed goal shows its ticks, the dated note and "that day's portion". `quranGoalOn()` and the engine agree on every day of the year.
  - Prayer words in week, month and year.
  - Year tables with all twelve months: before the first record, nothing, only "missed", only rest, and still to come.
  - The Now card in the current period and in a past one.
  - The one-point chart.
  - Layout before the web font arrives: at 320 px, with `css/fonts.css` blocked and a wide fallback font, no element of any view is wider than the screen. Added after CI caught the overflow described in section 6.

### 7.5 Verification

- **Screenshots** are in [`screens/review/`](screens/review/), built from synthetic data at 17:30 Cairo on 7 December 2026. Every screenshot, before and after, was taken once the web font had loaded: the scripts wait for `css/fonts.css` and a loaded IBM Plex Sans Arabic face. The before shots were served from a clean checkout of `1f053cb` with the same data.

  | File | What it shows |
  |---|---|
  | `01`–`09` | before (commit 1f053cb) and after, side by side, full pages, mostly historical periods: November, the week before, 2026 |
  | `10`, `11` | after: Arabic at 360 and 390 px, light and dark, November (Worship, Fitness) |
  | `12` | a goal change in English and Arabic, "Where you are now" in a past week, the 2026 prayer card |
  | `13` | the one-point chart (English, Arabic dark), new bests in November, a selected session |
  | `14` | the current week, both areas |

  The 14 screenshots in [`screens/`](screens/) were regenerated with this version. That covers English, 820 px tablet and 1280 px desktop, light and dark.
- **Accessibility sweep:** axe-core (WCAG 2.0/2.1/2.2 A and AA, plus best practice), horizontal overflow and page errors, over 90 views:
  - 8 combinations of width, language and theme (360 px Arabic light and dark, 390 px Arabic light and dark, 390 px English, 820 px English dark, 1280 px English light, 1280 px Arabic dark);
  - × both areas × week, month and year × the current and the previous period (views with no earlier period are skipped);
  - plus 10 small-data views (empty, first record, a stale week, back after a gap, rest only).

  The first sweep found one issue, the rest-day contrast in section 7.2. After the fix the sweep was clean. It was run again with the web font loaded after the layout fix: 90 views checked, no finding.
- **Reduced motion and offline** are covered by the suite's Motion and Offline tests, which pass. The suite's own axe test still covers 24 combinations.
- **Data accuracy** is checked by the node tests, which compare against an independent recount and against `quranGoalOn()` on every day.

### 7.6 Historical year goals (final review)

The final review found that a past year's goals card showed today's hifz total as that year's result.

- **Hifz has no history.**
  - The hifz goal is measured by `goalValue()` from `settings.hifz`, which holds the current total only.
  - The app keeps no dated snapshot of it. `days/<k>.quran.newA` records only ayahs added with the daily counter. The surah list (+5, whole surah, reset) and the mushaf's "Memorized up to here" set the total directly and leave no dated record. So a year-end figure cannot be rebuilt from the records.
  - **A past year:** the hifz goal now says «مش متاح» / "Not available", with its target and one line saying why. It has no bar and no number. In the engine it is `value: null, unavailable: "no-history"`.
  - **This year:** the hifz goal is unchanged. It is today's total, in the "Where you are now" card under "up to today", which is what it is.
- **"Up to today" now stops at today.**
  - The year goals in the "Where you are now" card counted every record of the year, so a reading saved on a later date was included.
  - The dashboard now passes `to: today` to `HayatiData.goalProgress()`. Records dated after it (days and course lessons) are left out.
  - Without `to`, `goalProgress()` still counts every record of the year, exactly like the Goals card. The Goals card, Roles and the weekly review are unchanged.
  - The period figures already stopped at today (`events(…, {to: today})`).
- **Unchanged:** storage, goal semantics, the Goals card and the layout. The only new UI is the "Not available" line.
- **Tests:** 2 new, so `tests/e2e/insights.js` now has 51.
  - **Node:**
    - a past year's hifz goal is unavailable, not today's 74;
    - that year's pages come from its own records;
    - this year's hifz is today's total;
    - readings dated after today are left out of "up to today" but still count on the Goals card;
    - `to` applies to lessons and fasts, never to manual goals or hifz, and a malformed `to` is ignored.
  - **Browser:**
    - the 2025 card shows the reading goal at 10 / 100 and the hifz goal as not available, in English and Arabic, with no bar and no "74";
    - the "Where you are now" card leaves out a reading dated 20 December.
  - Both fail on the code before this fix. The 2025 hifz goal showed 74, and "up to today" showed 997 / 1,500, the later reading included, instead of 397 / 1,500.
- **Results:** `insights` 51 of 51, `projections` 18 of 18, `reflect` 33 of 33. All 34 suites (`node tools/test-all.mjs --changed`): 31 green on the first run; `fonts` passed on its retry; `today-layout` failed at its known Windows-only step; `reels-player` failed one timing test on both tries and then passed 3 of 3 (section 6). `content:validate` OK.
