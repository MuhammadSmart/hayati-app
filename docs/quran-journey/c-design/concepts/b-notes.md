# Concept B: Quran Journey Map (خريطة الرحلة)

## The structural idea

In this concept, the person's place in the whole Quran is what organizes every screen.

- **One recurring object.** Every destination is built around the same object: the 30 juz laid out in reading direction. Juz 1 is at the start of the line, so it sits on the right in Arabic.
- **What the map draws.** Each juz is coloured from `m.juz` / `m.inv`:
  - emerald where it is fully declared;
  - brass where it is partly declared;
  - paper where nothing is recorded.

  Today's sessions are pinned to where their material starts, and the khatma bookmark is a ribbon.
- **Where the other views come from.** Plans are drawn as material on the same line, and the board, the builder, the preview and the notebook reuse it. You always see *where* something is before you see *what* it is.
- **Every mark is a fact.** All numbers and portions come from the model or from `HayatiPlan` / `HayatiQuran` calls (`materialize`, `preview`, `recover`, `load`, `forecast`, `coverage`, `intersect`, `subtract`). The UI computes no portions, forecasts or totals itself.
- **Accessibility.** Every map has a text equivalent ("الخريطة كجدول", or screen-reader lists) and roving keyboard focus.

## How each destination is organized

- **وردي (daily home)**
  - **Above the fold** at 390x844, in order:
    - the title and date (Gregorian and Hijri);
    - the map, with numbered pins for today's sessions and the khatma ribbon;
    - the selected session's detail: the track eyebrow, the passage, the amount, confirmed and the estimate labelled تقديري;
    - one primary action ("ابدأ من …"), with "وقتي ضيق" beside it;
    - the Zad hero line.
  - **Selection.** Tapping a pin or a row of the keyed list ("النهارده على الخريطة") selects that session.
  - **Below the list:**
    - revision cycles as a path along their material;
    - the consolidation queue as a 7-day timeline;
    - the week ahead as columns, one block per real session from `HayatiPlan.load`.
  - **States** replace the detail without changing the frame: first use, paused, a lighter day (re-materialized at the smaller amount), return after missed days (five engine-previewed choices as radios), day complete (tomorrow's pin dashed), and hafiz.
- **محفوظي (memorization).**
  - **The board.** It has 30 juz cells. Each cell carries a surah band proportional to the surah's ayahs, coloured by what is recorded.
  - **Above the board:** quick picks (آخر 5 / آخر 10 / عمّ / تبارك / الكل) and multi-select.
  - **Below the board:** the layer switch ("المسجّل في محفوظي" / "آخر مراجعة"). The second layer shows the last-revision date on each cell.
  - **Review bar.** A sticky bar holds the selection and the review action.
  - **Inspector.** It shows the chosen juz's surahs with their declared ranges. Long juz fold into a factual summary.
  - **Totals** are counts (juz, surahs, ayahs of 6,236), never a percentage of mastery.
- **خطتي (plans).**
  - **Lanes.** One lane per plan, drawn as material on the 30-juz line, with its next session marked and its title above it.
  - **Plan rows.** Each row has a material bar with the next session, facts from the engine (cycle, remaining, the expected last session), resume information and the actions.
  - **Builder.** Four steps: material, workload, schedule, preview. Material is picked on the map: juz, hizb and rub', surah, pages or ayahs.
- **Preview.** It shows the material on a mini map. Under it, every session from `HayatiPlan.preview` is a segment along the material, followed by the session list, the overlap warning with an acknowledgement, and the daily load alongside the other plans.
- **المصحف (Mushaf).** The page dominates the screen.
  - **Session bar.** It is compact, with two rows on phones and one on wide screens.
  - **Rail.** A slim rail runs beside the page: session material, confirmed portion, the current page and the khatma marks.
  - **Ayah marks.** In text mode, open ayahs are tinted, confirmed ayahs keep a rule under the line, and the current ayah is tinted more strongly. Nothing is ever drawn on page images.
  - **Focus mode** (`ui.chrome(false)`) leaves a dark bar, the page and the rail.
  - **Guided memorization and self-recitation** reuse the text mode, with hidden ayahs drawn as soft numbered blocks.
- **رحلتي (journey).**
  - week-by-week coverage strips drawn from dated sessions only;
  - revision cycles as laps;
  - memorized-with-dates and recently confirmed lists;
  - a week or month calendar of recorded days;
  - the consolidation queue, the week ahead, the notebook on a mini map, and the reading bookmark.
- **Zad.** It appears in three places:
  - the hero line beside the session;
  - the completion message in the day-complete detail;
  - the library, with four distinct categories (كلام حياتي, آيات via `K.ayahs`, أحاديث via `K.hadith`, نصائح), a full / short / hidden switch and a filter.

## Component inventory (what Batch C would build)

| Area | Components |
| --- | --- |
| Map | `placeMap` (phone variant with labels every 5 juz, wide variant with every juz numbered; pins with leader lines; ribbon; material under the strip; legend plus table) and `mapTable` |
| Daily home | `matPath` (a passage along its juz), `queueLine` (consolidation timeline), `weekCols` (week columns from `HayatiPlan.load`), `zadHero`, `sessionDetail` with `facts` and `startBtn`, `keyList`, `shortPanel` (lighter day via `materialize`), `recoverPanel` (radios from `recover`), `cyclePaths` |
| Memorization | `scrHifz` board with `bandHTML` surah bands, quick picks, layer switch, sticky review bar, `inspector` with fold, `editor` |
| Plans | `planLanes`, `planRow`, a builder that picks material on the board (`builderMaterial`, `builderWork`, `builderSched`), `teacherForm`, preview session segments |
| Reader | `sessBar` (light and dark), `rail`, `pageText` with reading marks, `pageNav`, `readerTools`, `guidedSession`, `reciteSession`, confirm sheet with "was / now / still open" layers |
| Journey | `weeklyStrips`, `calendar` (week and month), `laps`, notebook map |
| Controls | 44 px button-based radio (`opt`), switch (`sw`), checkbox (`chk`), segments, stepper, labelled selects, roving focus for pins, weeks, board and calendar |

## What it does best

- **One mental model.** The same 30-juz line answers four questions everywhere: what I hold, where today's work is, where a plan walks, and where my difficult passages are. Moving between destinations never changes the picture.
- **Everything is anchored to place.** A session is never just a list item. Its pin, its span on the map and its row are the same selection.
- **Honest numbers.** The detail shows amount, confirmed and an estimate labelled as an estimate. Totals are counts. The lighter day and the return choices are real engine results, not copy.
- **The Mushaf stays clean.** Marks appear only in text mode. Focus mode leaves a single dark bar.

## Honest weaknesses

- **Density on phones.** The phone map fits 30 juz into about 358 px (cells about 12 px wide). Juz 15/16 can be told apart only through the numbered pins and the table. The plan lanes on phones are thin.
- **English length.** The English labels are longer. The sub-nav scrolls sideways inside itself, and on wird the Zad hero line starts at the bottom edge of the 390x844 fold, not fully above it.
- **Wide screens.** At 1440 px the three-column wird leaves empty space under the detail. The shell is 1200 px wide (harness), so the map is wide but short.
- **Context-free hero gallery.** The Zad gallery shows every situation next to the same sample session.
- **A sparse calendar.** The calendar shows only the days the model has entries for. A user with little history sees a sparse month and a near-empty weekly strip.
