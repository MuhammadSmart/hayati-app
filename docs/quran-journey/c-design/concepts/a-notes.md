# Concept A: Editorial Quran Companion (رفيق القرآن: صفحة الكتاب)

Files: `concepts/a.js`, `concepts/a.css`. Refinement log: `concepts/a-passes.md`. Shots: `shots/a/pass0` … `pass5`, `shots/a/final`.

## The idea

The day reads like a well-set page of a book, not a dashboard. Type, rhythm and hairline rules do the grouping, and there are
almost no boxes. Each screen opens with a masthead: the date with its Hijri twin, a large Amiri title and a double rule. Under it,
one passage is set at display size as the standfirst. Everything after it is an index, a running list or a footnote. Amiri carries
what matters (passages, titles, the Zād lede). Plex carries the facts (counts, dates, estimates). Colour is used for the track name
and for one primary button per screen. The 8-point star appears at most once per screen, and only when something is complete.
On desktop (container ≥ 1024 px) every destination becomes a two-column spread: a 660 px measure and a marginalia column
separated by a hairline.

## How each destination is organised

- **وردي.** Masthead, then the Zād line as the lede, then the standfirst. The standfirst has the track in small type, the exact
  passage large, the amount and an estimate marked «تقديري», and one «ابدأ» or «كمّل من الآية N». Under it sit «وقتي ضيق
  النهارده» (lighter day, pause new memorization, small revision) or, for a returning person, «طرق تانية للرجوع» (five recovery
  modes, each previewed with its new last session).
  «ترتيب اليوم» is a numbered index: track, status word, passage, amount, inline action. The next line is weighted and points up
  («فوق») instead of repeating the button. Finished lines are set quieter, and a fleuron closes a finished day. When the order would
  be a one-line copy of the standfirst, it collapses to one sentence.
  Reading is a separate colophon (bookmark page, pages today, a local stepper). The margin holds the week ahead as a three-column
  list, the suggestions taken from the person's own notes, and the notebook.
- **المصحف.** A book page. The running head has the surah, juz, page, session label, tools and focus. The verified text has a
  light tint over only what is still to do, with brass bars at its ends, so the first bar marks where to continue. The running foot
  has two rows: the passage plus «كمّل من الآية 151», then the passage stepper, the timer and «سجّل اللي خلصته».
  Tools sit in one disclosure: view, session mode, reciter, offline, size, go-to and favourites. Focus mode calls `ui.chrome(false)`.
  Khatma reading has its own foot with «قريت صفحة N». Page-image mode shows the frame with nothing drawn on it.
- **Guided memorization and self-recitation** are quiet steps around the verified text. Guided has listen, repeat, recite and
  link, with on-screen counters (a column at the side on desktop). Self-recitation hides ayahs as dashed lines. «اكشف الآية الجاية»
  is the foot's primary action, and marking an ayah appears after each reveal.
- **محفوظي.** The 30 juz typeset like a table of contents: number, dotted leader, mark plus word, declared count. A juz opens a
  footnote-like detail. Selection mode adds quick picks and a sticky review sentence («اخترت جزأين (20، 21). هتضيف 349 آية
  جديدة») with apply and undo. There are also surah and last-revision views.
- **خطتي.** Plans as entries with a definition list of facts (next session, sessions left and the last one, cycle). «خطة جديدة»
  is an index of the five kinds. Teacher assignments and the combined week load come from `P.load`.
- **The builder.** A sentence the person completes. Every token is a button that opens its step. The four steps stay explicit in
  a numbered row. A proof line under the sentence comes from `P.preview`.
- **The preview.** The sentence, the facts, then the sessions printed as proofs from `P.forecast`, limited to the current cycle and
  collapsed with «كل الجلسات». The shorter last session has a footnote. Notes before saving come before «احفظ», and an overlap with
  a plan of the same kind needs «أيوه، عارف». The load table sits in the margin.
- **رحلتي.** The calendar with labelled states (week / month), the revision cycles with completed cycles, then the chronicle:
  month headings and dated entries. The margin holds the coming days with exact boundaries (`P.day`), the consolidation queue,
  memorized-with-dates and the links.
- **The notebook.** An annotated list with a tag filter. Verse text comes from `K.ayahs` for marks of up to two ayahs.
- **Zād.** Today's message is a typographic hero with another message, save, and the full / small line / hidden setting. Below it is
  a contents list with dotted leaders, then the anthology. Hayati's words are in Plex, labelled as drafts. Verses are centred in
  Amiri Quran under a gold rule. Hadith come from `K.hadith` with a mosque-coloured rule, grading and source. Advice has a dotted
  rule and its source. Saved items come first once there are any.

## Component inventory

Masthead (`.a-mast`), section head over a strong hairline (`.a-sh`), lede (`.a-lede`), standfirst (`.a-sf`), numbered index row
(`.a-ix-row`), colophon line (`.a-colo`), three-column week list (`.a-wk2`), annotated list (`.a-annot`), running list
(`.a-runlist`), text toggle with an underline rule (`.a-vw`), link-button (`.a-link`), primary button (`.a-btn`), fleuron (`.a-star`).
Also: juz contents row with leader (`.a-jz`), sentence token (`.a-tok`), step row (`.a-steps-l`), printed schedule (`.a-sched`),
definition facts (`.a-facts`), running head and foot (`.a-rh`, `.a-rf`), tools disclosure (`.a-tools`), record sheet with legends
over rules (`.a-sheet`, `.a-fs`), sticky review line (`.a-review-s`), calendar grid with marks (`.a-cal-g`), chronicle (`.a-chr`),
anthology contents (`.a-ztoc`), and footnote lines (`.a-fnote`, `.a-proto`).

## What it does best

- One reading order on every screen: title, the one thing, then the rest in decreasing weight. Nothing competes with the passage.
- Exact passages everywhere: passages, single ayahs written «البقرة 255», and "continue from ayah N", always from the engines.
- Relief that is honest. A lighter day is offered only where it really is lighter, recovery shows each new end date before
  saving, and nothing counts days missed.
- The Mushaf page stays a page. The tint covers only the work left, there are no outlines across words and nothing is drawn
  over page images. The foot is two rows.
- Restraint holds in dark mode and in English. axe reported no serious or critical violations on any final shot.

## Honest weaknesses

- **Long phone pages.** وردي with four tracks is 2,200 px tall at 390 px. The suggestions block (three items, each with two links
  on its own line) is still heavy.
- **The typographic look relies on Amiri.** Latin passages and titles in Amiri read well, but the English page is less distinct
  than the Arabic one.
- **Self-recitation renders up to 60 ayahs.** That is a 5,000 px page with hidden lines, and the cap moves the rest to "the next
  passage".
- **The lighter-day choice picks half the amount in the UI** (`ceil(amount / 2)`) and asks `P.materialize` for the portion. The
  passage comes from the engine, but the halving rule is mine and should be the engine's.
- **Prototype limits.** Zād saves, khatma pages and inventory edits are module state. The reading bookmark is not moved. Audio and
  page images are placeholders.
