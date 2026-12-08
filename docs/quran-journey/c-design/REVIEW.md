# Quran Journey C: design exploration review

**Status: design approval checkpoint.** No app file has changed. This folder holds three interactive concepts and the
evidence for choosing between them. Batch C implementation starts only after the owner approves a direction, and after
the decisions in section 12.

**In short:**

- **Scores** (section 7): C 7.6, A 7.3, B 6.7.
- **Recommendation** (section 8): C's structure, with A's Mushaf page and type, and B's juz board for محفوظي.
- **Side-by-side sheets** of the final shots are in `shots/compare/`.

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

Each concept renders all 14 screens for all 11 fixtures, in Arabic and English, light and dark, from 320 to 1440 px. The
full descriptions, component inventories and each concept's own list of weaknesses are in `concepts/a-notes.md`,
`concepts/b-notes.md` and `concepts/c-notes.md`.

| | A. Editorial Quran Companion | B. Quran Journey Map | C. Personal Quran Workspace |
| --- | --- | --- | --- |
| Organising idea | The day reads as a typeset page: a masthead, one passage set large as the standfirst, then an index. Type and hairlines group things, and there are almost no boxes. | The 30 juz, laid out in reading direction, is the one recurring object. Every screen shows *where* something is before *what* it is. | A working desk: a short ordered list beside an inspector that states boundaries, pages, cycle and what is left. |
| وردي | The Zād line as the lede. The next passage at display size with one action. «ترتيب اليوم» as a numbered index. The week in the margin. | The map with numbered pins for today's sessions. The selected session's detail. The keyed list. Cycles drawn as paths, the queue as a timeline, the week as columns. | The Zād line, the day's total, then the dark «الآن» strip. «بعدها» rows. One «وقتي ضيق النهارده» control whose choices are previewed and can be undone. Three panes from 1024 px. |
| محفوظي | The 30 juz set like a table of contents, with dotted leaders. | 30 cells, each with surah bands proportional to their ayahs. | A 30-cell grid with roving focus, labelled by icon and word. A selection inspector with a live review. |
| خطتي, builder | The builder is a sentence; each word opens its step. | Material is picked on the map. The preview draws the sessions as segments along the material. | A stepper with a sticky summary on phones. On desktop, a form beside a live preview. |
| المصحف | A book page. Only what is left is tinted, and brass bars mark its ends. The running foot has two rows. | The page, with a slim rail for the session, what is confirmed and the khatma. | Washes (gold for open, green for confirmed) with a key. A bottom sheet that folds to one line, and a side panel on desktop. |
| رحلتي | The calendar, the cycles, then a dated chronicle. | Weekly coverage strips, cycles as laps, the calendar. | A ledger: the calendar, a log you can filter, cycles and the queue. |
| Zād | A typographic hero. An anthology with a contents list. | A hero line beside the session. A library with four kinds behind one select. | An inline line with a menu. A library with tabs. |
| Code | a.js 1,201 lines, a.css 514 | b.js 1,216 lines, b.css 681 | c.js 1,297 lines, c.css 755 |

What the three share is not a differentiator, because the brief and the specs required it:

- the real engines and the same fixtures;
- scripture only from quran.json, and hadith only from hadith.json;
- no percentage of mastery, no streak and no missed-day count;
- Latin digits;
- 44 px targets;
- focus mode that hides the app chrome and returns on Esc;
- no marks drawn over the page images.

Measured page heights at 390 px wide (from `shot.js`, final set):

| Screen | A | B | C |
| --- | --- | --- | --- |
| وردي, several plans, Arabic | 2,218 | 2,417 | 1,999 |
| وردي, English | 2,434 | 2,546 | 2,218 |
| وردي at 320 px | 2,442 | 2,561 | 2,245 |
| محفوظي, scattered passages | 2,065 | 1,451 | 1,229 |
| Self-recitation | 5,211 | 2,064 | 2,134 |
| رحلتي | 3,671 | 2,875 | 2,578 |
| Zād library | 3,271 | 3,967 | 2,262 |

## 6. The five refinement passes

Every concept went through the same passes:

- **Pass 0:** a complete first version.
- **Pass 1:** information architecture.
- **Pass 2:** visual composition.
- **Pass 3:** interaction and emotional experience.
- **Pass 4:** Mushaf and Quran usability.
- **Pass 5:** final polish: axe, 320, 768 and 1440 px, dark, English.

Each pass log lists the problem seen, the fix, and the before and after shots:

- `concepts/a-passes.md` (91 shots in `shots/a/pass0…5`);
- `concepts/b-passes.md` (162 shots);
- `concepts/c-passes.md` (88 shots).

Every shot is a real Chrome render taken by `tools/shot.js`.

**Where the three converged.** The concepts were built independently, yet their passes reached the same answers on four
points. These are settled whichever direction is chosen:

1. **The current ayah is never boxed.** A 2 px outline around a multi-line ayah drew a rectangle across the page in all
   three (pass 4). Only what is still open is tinted, and the current ayah gets a stronger tint.
2. **A lighter day must really be lighter.** A and C found that halving «5 صفحات» could materialize the same passages
   (pass 3). The choice is now offered only for a session where the smaller amount really gives a smaller passage,
   checked by materializing it, and it shows the new passage before it applies.
3. **Selection feedback must sit next to the selection.** On phones, all three moved the juz review into a sticky bar
   (pass 3).
4. **Self-recitation needs its controls under the thumb, not above the text** (pass 4).

**The changes that most shaped each concept:**

- **A.**
  - Removed the heavy boxes around titles, and set the juz rows as a contents list instead of cards (pass 2).
  - Made the Mushaf say where to continue, with brass bars at the ends of what is left (pass 4).
  - Folded the running foot into two rows, and fixed the overflow at 320 px (passes 4 and 5).
- **B.**
  - Kept the map as one 30-juz line at every width (pass 2).
  - Made «خفّف النهارده» re-materialize today's portion, so the change is visible (pass 3).
  - Split the confirm sheet into «اتأكد قبل كده», «هيتسجّل دلوقتي» and «يفضل مفتوح» (pass 3).
- **C.**
  - Moved desktop وردي to three panes (pass 1).
  - Made the strip follow the day's state: next, half-done, lighter, paused, returning, done (pass 3).
  - Painted the session wash continuously and added its key (pass 4).

**My verification sweep after pass 5:**

- **Coverage.** 117 states: three concepts, 14 screens, the fixtures, and the 320, 768 and 1440 px variants.
- **Layout and errors.** No horizontal overflow and no page errors.
- **axe.** Six serious findings, all in states that the concepts' own final sets did not cover:
  - in B, the empty path bar on the confirm sheet;
  - in C, the juz names on محفوظي, `aria-pressed` on the Mushaf mode links, two unnamed selects in the builder, and the
    contrast of one label in the builder summary.

  All six are fixed. The six states, and all 78 final shots, now report "axe ok".
- **Small targets.** A's confirm sheet keeps native 20 px radio inputs inside 44 px labels. The label is the target, so
  it passes, but `shot.js` still lists them.

**A fixture error, fixed.** A synthetic teacher note in `proto/data.js` quoted two words of al-Kahf 18:28 that I had typed.
That broke the rule never to type scripture. The note now reads «المحفظ: انتبه لمكان الوقف في أول الآية», and the final
sets were re-captured after the fix. Pass shots taken before it may still show the old note on screens that list notes
(section 14).

## 7. Comparative evaluation

Scores are out of 10, weighted as the brief asks. They are my judgment from the final shots, the pass logs, the measured
heights above and the axe results. No real user has tried these concepts (section 14). Side-by-side sheets of the final
shots are in `shots/compare/`.

| Criterion | Weight | A | B | C |
| --- | --- | --- | --- | --- |
| Visual quality and originality | 20% | 8 | 7 | 7 |
| Quran reading and memorization | 20% | 7 | 7 | 8 |
| Information hierarchy and daily usability | 15% | 6.5 | 6 | 8.5 |
| Encouragement and emotional experience | 15% | 8 | 7.5 | 7 |
| Mobile | 10% | 6 | 5.5 | 7.5 |
| Arabic typography and localization | 10% | 8 | 7 | 7.5 |
| Accessibility | 5% | 8 | 7.5 | 7 |
| Hayati integration and maintainability | 5% | 6 | 5.5 | 8 |
| **Weighted total** | | **7.3** | **6.7** | **7.6** |

No concept wins every criterion, and the gap between A and C is small. The evidence behind each row:

- **Visual quality and originality.**
  - **A** is the only one that looks like nothing else in the app or its category. It achieves this with type alone: Amiri
    at display size, hairlines and one fleuron on completion (`shots/a/final/01`, `09`, `20`).
  - **B** has the strongest signature object, the map, but it is busy. On a phone, pins, leader lines, a ribbon and a
    legend share about 120 px of height (`b/final/01`).
  - **C** is polished and calm, and it is the most conventional: it reads like a good productivity app (`c/final/01`,
    `04`).
- **Quran reading and memorization.**
  - **The page.** A's Mushaf gives the page the most room. Only what is left is tinted, and a brass bar marks where to
    continue (`a/final/14`, `14b`). B's rail, legend and note push the text down (`b/final/14`).
  - **Recitation.** C's self-recitation and guided steps put the controls under the thumb, with counters
    (`c/final/15`, `16`). A's self-recitation renders up to 60 ayahs, a page 5,211 px tall.
  - **The inventory.** B's board is clearly the best: the surah bands show the real shape of what is memorized
    (`b/final/10`, `11`). C's grid is clear. A's contents list is the weakest picture of a scattered inventory.
  - **Overall.** C is the most even across reading, memorizing and recording, so it scores highest here. A has the best
    page, and B the best inventory.
- **Information hierarchy and daily usability.**
  - **C** answers "what now, how long, what after" first. It shows the day's total, the dark strip with one action, and
    the rows after it (`c/final/01`). Every change of state is one plain line with a preview and an undo (`c/final/07`,
    `08`, `24`).
  - **A** has one clear reading order. But its first-use page says "no plan yet" three times (`a/final/05`), and its
    suggestions block is heavy.
  - **B** spends the top of the phone screen on *where* before *what*.
- **Encouragement and emotional experience.**
  - **A** is the warmest without promising anything. The Zād lede is set like a line of a book, relief is offered only
    where it is real, and a finished day closes with one star (`a/final/09`, `20`).
  - **B** is the most reassuring after a break, because the person's place on the map is visibly kept (`b/final/07`).
  - **C** is factual and kind, but the dark strip is assertive, and the Zād line is small next to it.
- **Mobile.**
  - **C** has the shortest pages (table above). In the several-plans, lighter-day and paused shots, its strip and first
    action are above the fold.
  - **A** is long everywhere: 2,218 px for وردي and 5,211 px for self-recitation.
  - **B**'s phone map cells are about 12 px wide, and juz 15 and 16 can be told apart only by their pins or the table.
    Its English Zād line starts at the bottom edge of the fold.
- **Arabic typography and localization.**
  - **A** has the best Arabic page, and its English page is less distinct (its own notes say so).
  - **B** runs the map in reading direction in both languages, but its English labels are longer and the sub-nav
    scrolls.
  - **C** fixed its English overflow in pass 5. Its Arabic headings are good, but less considered than A's.
- **Accessibility.** All three report axe ok on all 78 final shots, with no overflow at 320 px.
  - **A** needed no fixes after its own pass 5. It keeps native radio inputs inside 44 px labels.
  - **B** gives every map a table equivalent and roving focus. It needed one fix after my sweep.
  - **C** needed five fixes after my sweep, all in states its own final set did not cover.
- **Hayati integration and maintainability.**
  - **C** maps most directly onto C-SPEC section 11: one dark surface on وردي in `--night` with the star pattern, rows,
    sheets, segments and a table. Every action goes through the existing writers.
  - **A**'s look rests on fine typographic rules that the app does not have yet. It diverges most from today's cards.
  - **B** needs the most custom graphics code: the map, the bands, the pins and the lanes. Each would have to be built on
    `HayatiCharts` or kept as new SVG code.

## 8. Recommended direction

**C's structure, with A's reading surface and type, and B's inventory board.** Each concept is best at something the
others do poorly. Their components share one data model and the same tokens, so they combine without a new idea. This is
also what C-SPEC section 11 already asks for:

- one dark surface on وردي (C's strip);
- a calm editorial layout (A);
- the juz cell as a new component (B's cell).

What to take, screen by screen:

| Screen | Take | From | Leave out |
| --- | --- | --- | --- |
| وردي | the day's total, the dark «الآن» strip with one action, «بعدها» rows in `m.today` order, one «وقتي ضيق النهارده» control with previews and undo, the recovery card | C | B's map on phones (it costs the fold); A's margin layout |
| وردي | the passage set in Amiri at display size inside the strip; the Zād line as a quiet lede above it; the numbered order's weights (the next line heavier, finished lines quieter) | A | A's suggestion block as designed (too heavy) |
| وردي, desktop | two panes from 1100 px (the app's side-nav breakpoint): the agenda and an inspector holding the session preview and the plan facts | C | C's third pane, which is too dense in the 970 px main column |
| محفوظي | the 30-juz board with surah bands proportional to ayahs, quick picks, a sticky review bar, an inspector that folds long juz into a summary | B | B's 10-column wide layout |
| محفوظي | states labelled by icon and word, never by colour alone; the live review sentence («هتضيف 362 آية جديدة؛ 174 محفوظة أصلًا»); the exact-passage form | C | A's contents list |
| خطتي | plan rows with a menu (edit, pause or resume, recover, delete with confirmation); a stepper builder with a sticky summary on phones and a live preview on desktop | C | |
| خطتي | the builder's summary written as one sentence («أراجع محفوظي كله بمعدل حزب كل يوم…») | A | A's tokens as the only way into each step |
| Preview | the sessions as segments along the material, then the list for the current cycle, folded under «كل الجلسات» | B and A | |
| المصحف | the book page: only what is left is tinted, brass bars at its ends, a one-line key, a two-row foot | A | C's green wash over confirmed ayahs (it competes with the open ones) |
| المصحف | the session sheet that folds to one line with «سجّل», and becomes a side panel from 1100 px; focus mode that keeps only the folded sheet | C | B's rail on phones |
| Guided, self-recitation | the steps with on-screen counters; the sticky thumb bar for reveal and marks; at most one Mushaf page of hidden ayahs at a time | C | A's 60-ayah page |
| Confirm sheet | three layers: «اتأكد قبل كده», «هيتسجّل دلوقتي» and «يفضل مفتوح» | B | |
| رحلتي | the ledger: the calendar with labelled states, a log filtered by track, cycles with completion dates, the queue | C | B's weekly coverage strips (sparse for a new user) |
| Notebook | the annotated list with a tag filter | A | |
| Zād (D) | the typographic hero line in the lede slot; the library's anthology typography: verses centred in Amiri Quran, hadith with grading and source | A | B's single select for the four kinds |

**Why not one concept as it stands:**

- **C alone** would ship the least distinctive Quran area, with a three-pane desktop that is too dense.
- **A alone** would ship the weakest inventory and the longest phone pages. Its daily priority is less clear than C's.
- **B alone** puts the map before the day's work on every phone screen, has 12 px juz cells, and needs the most custom
  graphics.

**The risk of a hybrid.** The combination is not rendered as a fourth prototype. Its parts are all in the three concepts
and in the final shots, but the owner has not seen them on one screen. If the owner wants to see it before approving, a
fourth concept file can reuse the existing components. That is a short piece of work on this branch, with no app change.

## 9. Proposed component architecture

For the recommended direction, in the app's own style: global scripts, template strings with `esc()`, and delegated
`data-act` events.

**The prototypes are not production code.** They rely on the global `K` kit, container queries and in-memory state. The
implementation ports their patterns, not their files.

**Files.** Each new file is listed in index.html, in `sw.js` CRITICAL and in the tools/test-all.mjs map.

| File | Holds |
| --- | --- |
| js/quran-ui.js | `quranModel()`, the shell and sub-nav, وردي, محفوظي, خطتي and رحلتي |
| js/quran-session.js | session mode in `#mushaf/s/<id>`: the session sheet, page text runs, focus mode, guided memorization, self-recitation, the confirm sheet |
| css/quran.css | the new components, over the tokens in css/today.css and css/app.css |

**One model per render.**

- `quranModel()` reads `qplans`, `qsessions`, the inventory and the settings once.
- It calls `HayatiPlan.day`, `status`, `progress`, `load`, `suggest` and `overlaps` once per plan.
- It is memoized on the local date and a revision counter that the six existing writers increment.
- Components are pure functions of `(model, local UI state)`. No component calls an engine per row, and none writes.
- Section 13 gives the render cost this avoids.

**Writers.** Only the existing ones:

- `quranPlanStart`
- `quranPlanConfirm`
- `quranPlanSave`
- `quranPlanQueue`
- `quranSessionSave`
- `quranWrite`

A new stored shape appears only if the owner chooses M1 or N1 (section 12).

**Components.** The origin of each is in brackets.

- **Shell:**
  - the Quran sub-nav, using the existing `.subnav`;
  - the routes of C-SPEC section 3: `#quran`, `#quran-hifz`, `#quran-plans`, `#quran-plans/new`, `#quran-plans/<id>`,
    `#mushaf`, `#mushaf/s/<id>`, `#quran-journey`;
  - the Worship link.
- **وردي:**
  - `zadSlot(situation, facts, prefs)`: facts only in C (section 11) [A's placement];
  - `nowStrip(model)`: seven states: next, in progress, lighter, paused, returning, done, first use [C, with A's passage type];
  - `dayNote` [C];
  - `agendaRow` [C rows, A's weights];
  - `shortOnTime`, which previews through `materialize`, `load` and `day`, and offers undo [C];
  - `recoveryCard`, with `recover` previews [C];
  - `readingLane` [A];
  - `weekLoad`, through `HayatiCharts` or an accessible bar list [C];
  - `completionState` [C, factual].
- **محفوظي:**
  - `juzBoard`, with surah bands, icon and word states, and roving focus [B and C];
  - `quickPicks`;
  - `reviewBar`, sticky [B];
  - `juzInspector`, which folds long juz [B] and gives exact ranges [C];
  - `passageEditor` [C];
  - `bySurahList`.
- **خطتي:**
  - `planRow` with its menu [C];
  - `teacherAssignments`;
  - `builderStepper` [C] and `builderSentence` [A];
  - `livePreview`, desktop only [C];
  - `previewSessions` [B segments, A list];
  - `overlapAck`.
- **Session:**
  - `sessionSheet`, folding, a side panel from 1100 px [C];
  - `pageRuns`: open tint, boundary bars and the key [A];
  - `focusMode`;
  - `guidedSteps` with counters [C];
  - `recitePage`, one page at a time, with a thumb bar [C];
  - `confirmSheet`, with three layers, feedback, marks and the queue offer [B and C-SPEC section 5].
- **رحلتي:**
  - `calendar`, with labelled states [A and C];
  - `sessionLog` [C];
  - `cyclesList`;
  - `consolidationQueue`;
  - `notebook` [A].

**New CSS components.** These match the list in C-SPEC section 11:

- the juz cell;
- the passage label;
- the track row;
- the builder step;
- the session bar or sheet;
- the confirm sheet;
- the now strip.

The now strip is the existing night hero with the star pattern. Everything else reuses:

- `.card`
- `.btn`
- `.seg`
- `.subnav`
- `.chip`
- `.sheet`
- `.pz-fold`
- `.empty`

The chosen layouts move from the prototypes' container queries to the app's 700, 900 and 1100 px media queries.

**Stages.** The components map onto C-SPEC's stages unchanged:

- **C1:** the shell, وردي, the session start and the confirm sheet.
- **C2:** محفوظي.
- **C3:** خطتي.
- **C4:** session mode.
- **C5:** رحلتي and the notebook.
- **C6:** the three refinement passes over the built screens.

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
  - **A finding from the prototypes:** the situation must carry its reason.
    - On the several-plans fixture, the next session is a scheduled consolidation. The stand-in selector chose a draft
      that says «قلت إن المقطع ده محتاج تثبيت», although the person reported nothing (`shots/*/final/01` and `24`).
    - The situation needs `consolidate` with `reason: "scheduled" | "feedback"`. A message that refers to what the person
      said may be chosen only when a confirmed session carries `fb: "firm-up"` or `"again"` for that passage.
    - The prototypes' `ZAD.situation()` also never produces `difficult`, `surah`, `juz` or `cycle`. Those situations
      appear only in the hero gallery. D computes them from the confirm result.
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

| # | Decision | Recommendation |
| --- | --- | --- |
| V1 | The visual direction: the C-led combination of section 8, one of A, B or C as it stands, or a fourth prototype of the combination before deciding | The C-led combination. Ask for the fourth prototype only if seeing the parts in three concepts is not enough. |
| D1 | One PR for all of C, or one PR per stage | One PR per stage (unchanged). |
| D2 | Today's `revisionTodayLine()` | **Changed:** leave Today untouched in C. The brief puts the final Today integration in D and says not to modify unrelated modules (section 3, row 4). |
| D3 / N1 | Notes outside a session: a `qnotes` collection (schema 5) now, or notes only inside sessions | **Changed:** notes only inside sessions in C. The brief asks for notes "using the existing data foundation", and the notebook works from the stored `marks`. `qnotes` can come with D's reminders if it is still wanted. |
| D4 / M1 | Milestones in رحلتي | Show the milestones that are already facts in C: completed surahs, juz and revision cycles, with their dates. Store no choice. Milestones the person picks go with Zād in D, which already brings a schema bump for its own storage. |
| D5 | Source defaults on screen | The book's name without page numbers until the owner checks the printed book (unchanged). This also covers the draft advice item in `proto/zad.js`. |
| D6 | The «ضيفها لمحفوظي» switch when confirming new memorization | On by default, visible, with an undo (unchanged). |
| L1 | The default amount offered by «يوم أخف» (C-SPEC section 4 does not say) | Half the plan's amount, rounded up, with a stepper to change it. It is offered only when the engine gives a smaller passage. |
| Z1 | Zād in production C | The hero and completion slots show the day's facts only. The library is designed but has no route. The catalogue, the selection and the storage are D's (section 10). |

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

- **No real users.** The scores in section 7 are my judgment from screenshots, measurements and axe. Nobody has used
  these concepts.
- **Screen readers.** Only axe-core was run, on 78 final shots and the six rechecked states. No NVDA, TalkBack or
  VoiceOver session was made. Keyboard behaviour (roving focus on the maps, Esc out of focus mode, focus restored after
  a re-render) is implemented, but I did not test it screen by screen.
- **Browsers and devices.** Only Chromium was used, through Playwright with the installed Chrome. No Safari, Firefox,
  physical phone or tablet was tested. Offline behaviour and the installed PWA are untested: the prototypes are not in
  `sw.js`, by design.
- **Audio** is shown and never played, because playing it would call everyayah.com.
- **Page-image mode.** B shows the app's local page image (`mushaf/pageNNN.png`). A shows an empty frame, and C a
  labelled placeholder. None draws marks on an image. Only the pages the fixtures open were rendered, not all 604.
- **Performance.** The 60–90 ms per model was measured in node on this PC. No phone profiling was done.
- **How I reviewed the shots.** I viewed every final shot in the comparison sheets in `shots/compare/`, at reduced size.
  At full size I viewed only some: B's and C's desktop homes, and the shots cited during the sweep. The concept builders
  viewed their own pass shots. C's builder viewed only three of its 26 final shots; I re-captured and checked all 78
  finals after the last fixes.
- **The typed fixture quote.** Until the fix in section 6, a synthetic teacher note quoted two words of al-Kahf 18:28 that I
  had typed rather than rendered from quran.json. Pass shots in `shots/*/pass0…5` of the screens that list notes may
  still show it:
  - the notebook;
  - رحلتي;
  - the notes view of محفوظي;
  - A's margin on وردي and its desktop pages.

  The fixture and every final shot are corrected. I kept the pass shots rather than delete the before and after
  evidence.
- **Religious references.**
  - The two hadith in the Zād fixture (hadith.json items 314 and 312) are flagged `review: true`; their reference and
    grading are D's to check under AGENTS.md rule 8.
  - The advice item names al-Qasim's book without a page (decision D5).
  - The two verses are rendered from quran.json and were not typed.
- **Zād messages** are drafts written to test layouts. Six are the owner's own examples. None is approved catalogue
  text.
- **The Hijri date** comes from the browser's `Intl` calendar. It was not compared with an official calendar.
- **The combined direction** in section 8 has not been rendered as one screen.
- **Charts.** The prototypes draw their own small graphics. Whether `HayatiCharts` can draw the juz board's surah bands
  without a new chart type is not yet checked.
