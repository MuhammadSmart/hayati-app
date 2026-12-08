# Quran Journey C: design exploration review

**Status: design approval checkpoint.** No app file has changed. This folder holds three interactive concepts and the
evidence for choosing between them. Batch C implementation starts only after the owner approves a direction, and after
the decisions in section 12.

## 1. Repository audit (main at `d87a967`, 2026-12-08)

- **Merged.**
  - PR #21: the offline Mushaf fix. Its review asked to keep the redesign separate, and to verify offline on a physical
    device after deployment.
  - PR #22, Batch A: the canonical passage model and schema 3. Its review rounds fixed corrupt undo snapshots,
    contradictory `done` ranges and impossible dates.
  - PR #23, Batch B: the planner and schema 4. Its last two rounds fixed:
    - the lighter-day persistence: the `amt` field, through cleanup, reload, resume and confirmation;
    - the open extra session in the forecast;
    - the contrast of the sunrise chip.
  - Version 2026-12-08.43, shell cache v57.
- **Engines, on main and unused by any screen.**
  - `HayatiQuran` (js/quran-core.js, 221 lines): exact ayah ranges; surah, page, juz, hizb and rub tables generated from
    quran.json; set operations; coverage; session validation, including `marks`, `fb`, `by`, `amt` and `cyc`.
  - `HayatiPlan` (js/quran-plan.js, 571 lines): the three tracks, forecast, materialize, tidy, status, load, day, rate,
    byDuration, byTime, check, preview, recover, enqueue and suggest.
  - The app's only writers are in js/app.js: `quranPlanStart`, `quranPlanConfirm`, `quranPlanSave`, `quranPlanQueue`,
    `quranSessionSave` and `quranWrite`.
  - No screen reads `qplans` or `qsessions` yet.
- **Data on hand.**
  - quran.json: Tanzil Uthmani text with the basmala kept apart, 1.4 MB.
  - 604 page images (56 MB).
  - hadith.json: Riyad as-Salihin via sunnah.com, 1,335 items, each with a takhrij line.
  - tafsir.json.
  - Five reciters from everyayah.com, the only audio host.
- **Identity.**
  - Tokens: the identity layer in css/today.css over css/app.css. Warm paper `--bg` #F6F1E8, emerald `--accent` #0F6552,
    `--gold` #7E5410 for text, `--brass` #B8873A for decoration, `--mosque` #0A5A78 for the blue, and the night surface
    `--night` #0B4437.
  - Fonts, all bundled: IBM Plex Sans Arabic (400 to 700), Amiri (400 and 700), Amiri Quran.
  - The one pattern: the 8-point star SVG in css/today.css.
  - Digits are Latin in both languages (`ar-EG-u-nu-latn`).
- **Navigation.**
  - The Quran has `#quran` and `#mushaf`.
  - The Worship tab's sub-nav has no Quran link.
  - Explore points its search to `#quran`, but the search is on `#mushaf`.

## 2. The current Quran screens

Shots taken on `main` with the schema-3 legacy fixture, at 390 x 844 unless noted (`shots/current/`):

- `quran-page-ar-light-390.jpg` (full page);
- `quran-page-ar-dark-390.jpg`;
- `quran-page-en-light-390.jpg`;
- `quran-page-ar-light-1280.jpg`;
- `mushaf-page-ar-light-390.jpg`;
- `mushaf-text-ar-light-390.jpg`;
- `mushaf-text-ar-dark-1280.jpg`.

Measured in the browser at 390 x 844:

- `#quran` is 2,987 px tall, five cards and a 114-row list.
- `#mushaf` in page mode has 16 controls above the fold. The page image starts at 601 px of 844.
- In text mode, the first ayah starts at about 704 px.

### UX weaknesses

1. **The landing page cannot say what to do today.** `#quran` opens on the khatma tracker, then a 30-day chart, a weekly
   table of whole surahs, a favourite ayah, four metric tiles and 114 surah rows. Nothing names a passage to memorize or
   revise today, or where the person stopped.
2. **Revision is a calendar of whole surahs** (`revisionCard`): seven rows of surah names and a day flag. It cannot split
   al-Baqarah, does not move with completed work, and its streak chip «أيام متتالية» is the kind of indicator the
   roadmap retires.
3. **Statistics before actions.**
   - The 30-day chart is the second object on the page. With little data it is a dashed line and one bar.
   - The four metric tiles («آيات محفوظة 596»، «9.6%»، «جزء عم 100%») are identical boxes, and two of them are
     percentages.
4. **The 114-row list is the primary inventory.** Each row shows a count and a bar, and memorization can only grow from
   ayah 1. Ranges such as 2:255–286 cannot be expressed on screen, even though the data model now holds them.
5. **The reading surface does not dominate the Mushaf.** On a phone, three rows of selects, two download buttons, a mode
   switch, the bookmark, a reciter picker and two audio buttons come before the page. The page starts at 601 px of
   844.
6. **The Mushaf page header is nearly invisible** (C-SPEC problem 4). css/today.css redefines `--paper-ink` for the hero,
   so the surah and juz names on the page frame are at 1.07:1 contrast.
7. **No session concept in the Mushaf**: no assigned range, no position separate from the khatma bookmark, no
   confirmation of what was done, no focus mode.
8. **The English layout** keeps the Arabic page structure, with mixed-direction labels. A juz label sits next to a
   Gregorian date input that shows `mm/dd/yyyy` in the Arabic interface.
9. **Small targets.** Seven controls on `#quran` and ten on `#mushaf` are under 44 px high.
10. **Reaching it.** The Quran is not in the Worship tab's sub-nav, and Explore's search link points to the wrong page.

## 3. Conflicts between the Batch C brief and the approved specifications

The owner's brief of 2026-12-08 asks for five refinement passes and a full Zād design. Most of it matches ROADMAP.md. The
points below differ from ROADMAP.md or from the C-SPEC draft. The prototypes follow ROADMAP.md and the brief; section 12
lists what needs a decision.

| # | Topic | ROADMAP.md / C-SPEC.md | Batch C brief | What the prototypes do |
| --- | --- | --- | --- | --- |
| 1 | Zād al-Hāfiz | ROADMAP puts Zād in D. C-SPEC lists it as "not in C". | Design and prototype the full experience in C; build the catalogue and the selection engine in D. | Designed and prototyped with labelled draft messages. Production C ships the hero slot with facts only (section 11). C-SPEC section 1 needs this change. |
| 2 | Milestones in رحلتي | ROADMAP puts them in C. C-SPEC D4 recommended moving them to D. | Lists "user-selected milestones" in رحلتي. | Designed in C, following ROADMAP and the brief. Storing the person's choice is a stored-shape change (a schema bump with a migration). Decision M1. |
| 3 | Notes outside a session | C-SPEC D3 recommended a `qnotes` collection (schema 5). | "Teacher notes and difficult passages using the existing data foundation." | The notebook reads the `marks` already stored on session records (A). A note can be added only inside a session. A standalone note needs either the `qnotes` decision or nothing. Decision N1. |
| 4 | Today integration | C-SPEC D2 recommended replacing Today's `revisionTodayLine()` once a revision plan is active. | "Final Today integration" belongs to D; "do not modify unrelated Hayati modules." | Today stays untouched in C. This reverses my D2 recommendation. |
| 5 | Refinement passes | Three. | Five for the exploration. | Five passes per concept, documented. The C implementation keeps three over the built screens. |
| 6 | Digits | C-SPEC examples use Arabic-Indic digits («البقرة ٢٥٥–٢٨٦»). | Silent. | Latin digits, as the app does everywhere; Arabic-Indic digits only in the Mushaf's ayah-end markers. C-SPEC examples to be corrected. |
| 7 | Charts | C-SPEC uses js/charts.js. | "Use the existing shared chart and projection foundations." | The prototypes draw their own small graphics, because the prototype does not load js/charts.js. The implementation must use `HayatiCharts`. |

## 4. How the prototypes are built

- `proto/data.js` builds eleven synthetic fixtures. Every past day is planned by `HayatiPlan.materialize` and then
  confirmed, as the app would do it, so cycles, queues, resumes and lighter days come from the engine.
- The screens read `HayatiPlan.day`, `status`, `progress`, `load`, `suggest` and `overlaps`, and `HayatiQuran.coverage`
  and `perSurah`. No portion, forecast or total is computed in a screen.
- The lighter-day fixture is the PR #23 scenario: an al-Baqarah plan at 20 ayahs a day, today's session started at 10.
  The engine gives 2:1–10 with `amt: {n: 10, unit: "ayah"}`, and tomorrow 2:11–30.
- Scripture comes only from quran.json, through `K.ayahs`, and hadith only from hadith.json, through `K.hadith`. The Zād
  messages are drafts, labelled as such. Six of them are the owner's own examples.
- Audio is shown and never played, because playing it would call everyayah.com.

## 5. The three concepts

(Filled in after the concepts are complete.)

## 6. The five refinement passes

(Filled in after the concepts are complete.)

## 7. Comparative evaluation

(Filled in after the concepts are complete.)

## 8. Recommended direction

(Filled in after the concepts are complete.)

## 9. Proposed component architecture

(Filled in after the concepts are complete.)

## 10. Batch C and Batch D boundaries

| Area | Batch C builds | Batch D builds |
| --- | --- | --- |
| Quran area | the five destinations, routes, sub-nav, Worship link | nothing new |
| وردي | hero with the day's facts (situation, next session, progress), tracks, short-on-time, recovery | the hero's message from the catalogue |
| Session | start, focused Mushaf, guided flow, self-recitation, confirm sheet with feedback and marks, queue offer | nothing new |
| Completion | the factual completion state (what was confirmed, what is next) | the brief completion message in that slot |
| Zād library | the designed screen, not shipped. No route, because there is no content yet. | catalogue (300+ original messages, ar and en), the verified religious catalogue, selection engine, rotation history, saved messages, reduce and hide preferences, the library route |
| Notes | marks on exact ayahs inside sessions, and the notebook that reads them | reminders that point at difficult passages |
| Today | untouched | the one compact entry point, and `revisionTodayLine()` |
| Analytics | untouched (`dayScore`, Worship Insights, the weekly summary) | reading session records |
| Storage | none, unless the owner chooses M1 or N1 (section 12) | `settings.zad` or a collection for saved messages and rotation history (a schema bump with a migration) |

**Nothing temporary ships.** C never stores a message id, a rotation counter or a saved message, so D needs no migration
from C. The prototypes' `ZAD.pick` is a stand-in that shows the behaviour: deterministic for a day and a situation. It is
not production code.

## 11. Zād al-Hāfiz: the interface D builds on

The prototypes fix the visual slots. D fills them without a redesign.

- **Situation**, computed by C from observable state only (ROADMAP.md, Selection), and already shown as facts in C:
  - `first`, `start`, `new`, `revise`, `partial`, `difficult`, `consolidate`, `return`, `lighter`, `done`, `surah`,
    `juz`, `cycle`, `patience`;
  - plus the facts a message may quote, such as `{next, surah, juz, material}`. A message never quotes anything else.
- **Message shape**: `{id, kind: "original"|"quran"|"hadith"|"advice", ctx, ar, en, ref?, src?, review}`.
  - `quran`: `ref {s, a}` points at the corpus, and the text is rendered from quran.json.
  - `hadith`: `ref {hid}` points at hadith.json; the grading and the collection come from the dataset, and the reference
    is checked under AGENTS.md rule 8.
  - `advice`: carries `src`.
  - `original`: never carries a scripture style or a source line.
- **Three components, one per placement:**
  - `zadHero(situation, facts, prefs)`;
  - `zadComplete(situation, facts, prefs)`;
  - `zadLibrary(prefs, saved)`.
  In C, the first two return the factual line only, and the third is not routed. In D, they gain the message, «رسالة
  تانية», «احفظها», «المصدر», and the reduce and hide controls.
- **Preferences**: `full` shows the message and its controls. `reduced` shows one short line with no religious quotation.
  `hidden` shows no message, only the facts. The prototype's Motivation control shows all three.
- **Stability**: the hero's message is chosen once per day and situation. «رسالة تانية» is the only way it changes. The
  rotation history and saved ids are D's storage.
- **Never**: a popup, an overlay inside the Mushaf, a message during practice, a reward promise beyond the authenticated
  text, or any reading of the person's feelings, faith or intention.

## 12. Decisions for the owner

(Filled in after the concepts are complete.)

## 13. Implementation risks and regression testing

### Risks

- **Render cost.**
  - `HayatiPlan.status()` forecasts up to 3,700 days per plan. The fixtures take 60 to 90 ms per model in node with four
    plans and 90 sessions.
  - Hayati's `render()` redraws `#main` on every action, so C must compute the day's model once per render and share it
    between components. It must not compute it per row.
  - The status of every plan is needed only on وردي and خطتي.
- **quran.json (1.4 MB)** stays needed for text mode, guided memorization and self-recitation only. وردي, محفوظي, خطتي and
  رحلتي must render from storage, with boundaries from the name tables.
- **Container queries vs media queries.** The prototypes use container queries, so one window can show every width. The
  app uses media queries at 700, 900 and 1100 px. The implementation maps the chosen layout onto the app's breakpoints.
- **New routes with parameters** (`#mushaf/s/<id>`, `#quran-plans/<id>`) are a first for `route()`. The browser's Back,
  reload and the phase3b route test must all keep working.
- **Focus mode** hides the app chrome. Esc and a visible control must always bring it back, and focus must return to the
  control that opened it.
- **The lighter-day rule.** Any screen that starts a session must pass `amount` through `quranPlanStart`, and nothing on
  وردي may call `tidy` in a way that drops a valid `amt` session (PR #23).
- **Older open tabs.** The narrow window from B-SPEC section 18 stays. C adds no stored shape, unless M1 or N1 is chosen.
- **Size.** js/app.js is 2,337 lines. C adds new files: js/quran-ui.js, js/quran-session.js and css/quran.css. All three
  are listed in index.html, in sw.js CRITICAL and in the tools/test-all.mjs map.

### Regression tests (risk-based)

- **The PR #23 scenario, through the UI** (quran-ui-session):
  1. Create an al-Baqarah plan at 20 ayahs a day.
  2. On وردي, choose «يوم أخف» at 10 ayahs and start.
  3. Expect 2:1–10 on screen, and the stored session with `amt: {n: 10, unit: "ayah"}`.
  4. Reload. Expect «كمّل» on وردي and the same session in the Mushaf.
  5. Confirm. Expect the forecast to show tomorrow at 2:11–30.
  6. Expect every earlier confirmed session to be byte-for-byte unchanged.
  A second case runs the same steps on a legacy session record without `amt`.
- **Journeys 1 to 16** map to the suites in C-SPEC section 14. Every one has at least one browser test through the
  screens:
  - quran-ui-wird
  - quran-ui-hifz
  - quran-ui-plans
  - quran-ui-session
  - quran-ui-journey
  - quran-ui-a11y
- **Existing suites** that touch `#quran` or `#mushaf` follow moved controls to their new screen with the same
  assertions. None is weakened:
  - quran-journey
  - quran-planner
  - life-hub
  - phase2 (offline Mushaf)
  - phase3b
  - ux0
  - phase6
- **Accessibility matrix** (insights.js pattern):
  - the five destinations, session mode and the confirm sheet;
  - Arabic and English, light and dark;
  - 390, 820 and 1280 px;
  - axe at zero serious or critical, no overflow, 44 px targets, keyboard reach, focus restored after sheets, `#live`
    announcements, and no transitions under reduced motion.
- **Visual regression**: the screenshot matrix of C-SPEC section 13. Shots are taken after `document.fonts.ready` and a
  loaded IBM Plex face. tests/visual/shots.js waits 900 ms today, before the fonts arrive; C fixes that.
- **Verification policy**: each stage runs its own suites and the touched existing ones locally; CI runs everything.

## 14. What could not be inspected or verified

(Filled in after the concepts are complete.)
