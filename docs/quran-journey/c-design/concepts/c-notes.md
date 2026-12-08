# Concept C: Personal Quran Workspace

## The structural idea

C treats the Quran area as a calm working desk for someone running several independent plans at once: linking recent
passages, revising older memorization, memorizing new ayahs, a teacher's assignments, and a khatma that stays separate.
Every screen pairs a short, ordered list with an inspector that explains the selected item in exact terms. The list is
today's agenda, the 30-juz map, the plan table or the session log. The inspector shows boundaries, pages, cycle,
what is left, the end date, and missed days stated as a fact. On a phone the inspector folds under its row. From 1024 px
it becomes a pane. The look is warm paper, Amiri headings, hairlines that group, one dark surface per screen (the
"now" strip, the hifz selection bar or the focus-mode sheet), and `K.STAR` only behind the strip. All numbers come from
the model or the engines. The UI adds up only the sessions' own estimates, labelled تقديري.

## How each destination is organised

- **وردي.** A Zād line comes first, then «اتأكد 0 من 5 · النهارده حوالي 60 دقيقة (تقديري)», then the dark now strip.
  The strip holds the next session, or the one in progress («كمّل من الآية 151»). Under it:
  - a one-line day note (lighter amount, paused new memorization);
  - on return after a break, a «مكانك محفوظ» card with the previewed recovery choices behind one control;
  - «بعدها» rows in `m.today` order, teacher assignments marked with their own glyph, each with a quiet start;
  - one «وقتي ضيق النهارده» control (lighter day, pause new, small revision; after the day, an extra session), each
    choice previewed through `materialize`, `load` and `day`, with undo;
  - «اتأكد النهارده».

  The reading lane is set apart by a double rule. Below the fold: the 7-day load as an accessible bar list, facts and
  suggestions offered as offers. From 1024 px the layout is three panes: agenda, session preview (boundaries, two opening
  ayahs, steps, start) and plan inspector.
- **محفوظي.** Totals as facts. A switch between declared, last revision and notes. Quick picks. The 30-juz map as a
  roving grid, labelled by icon and word, never by colour alone. The selection inspector shows the live review («هتضيف
  362 آية جديدة؛ 174 محفوظة أصلًا»), apply/remove/undo, exact ranges per surah, and an exact-passage form. On phones a
  sticky bar carries the counts next to the map.
- **خطتي.** The plan table: on phones, rows; from 1024, an 8-column table. Groups for active, paused and completed. A row
  menu (edit, pause/resume, recover, delete with confirmation). Overlaps and teacher assignments. The builder is a
  stepper on phones, with the chosen kind collapsed and a sticky summary. On desktop it is a form beside an
  always-visible live preview built from `material`, `byDuration`/`byTime`, `cleanPlan`, `preview` and `load`.
- **المصحف.** The verified text with continuous washes (gold = open, green = confirmed, with a key), boundary marks, and
  the current ayah as a light wash with a baseline. A bottom sheet collapses to one line with «سجّل»; on desktop it is a
  side panel. The panel offers: «روح للآية الجاية», record, a passage or page stepper, an optional timer, the mode
  switch, focus mode (`ui.chrome(false)`, sheet folded), and a page-image toggle. Guided memorization runs استمع ← كرّر ←
  سمّع ← اربط with on-screen counters. Self-recitation hides the text and keeps a thumb bar for reveal and marks.
- **رحلتي.** The ledger. The calendar has labelled states. The log can be filtered by track and «مع المحفظ». Beside it:
  coverage, cycles with completion dates, the consolidation queue, the notebook, reading and Zād.

## Component inventory (for Batch C)

- **Shell:** area tabs and header.
- **وردي:** NowStrip (7 states), DayNote, ZadLine (inline menu), CompletionLine (undo), AgendaRow, ShortOnTime,
  RecoveryCard, ReadingLane, WeekLoadList, FactList, SuggestionOffer, SessionPreviewPane, PlanInspector.
- **محفوظي:** JuzMap (three views), MapLegend, SelectionInspector, SelectionBar, ExactPassageForm, BySurahList.
- **خطتي:** PlanTable/PlanRow (actions menu), TeacherAssignments, PlanBuilder (stepper, kind chooser, source chips,
  amount methods, schedule), LivePreview, SummaryBar, PlanPreview (session list, combined load, warnings, overlap
  acknowledgement).
- **المصحف:** MushafPage (runs, boundaries, key), SessionPanel/Sheet, GuidedSession, RecitationPage.
- **Records:** ConfirmSheet, Notebook, JourneyCalendar, SessionLog, CyclesList, ConsolidationQueue, ZadLibrary.

## What it does best

- It answers "what exactly, from where to where, how long, and why" without a dashboard.
- Several plans at once stay legible; nothing is a percentage.
- State changes (partial, lighter, paused, returning, done) are said in one plain line next to the strip, always with
  their preview and an undo.
- The Mushaf stays readable, with no overlays on page images.

## Honest weaknesses

- وردي is long on a phone (about 2000 px) because the week, facts and suggestions live on the same page. The three
  desktop panes are dense in the roughly 970 px main column, and long opening ayahs make the preview tall.
- On phones the hifz inspector sits below the map. The sticky bar is a workaround. With 3 or more juz selected, only the
  first is detailed.
- Recovery applies one plan at a time. «وزّع» is unavailable without an end date. The calendar's month view runs only to
  the week ahead.
- In the Mushaf, prev/next moves within a session (passage or page). Jumping to the next session in the queue means
  going back to وردي.
- Page-image mode is a labelled placeholder (no network). Audio and listening are simulated. Prototype state is in
  memory only.
- The first ayah of al-Fātiḥa, as a tabbable single-line inline span, measures 42 px. It is exempt as inline text, and
  arrow keys reach it.
