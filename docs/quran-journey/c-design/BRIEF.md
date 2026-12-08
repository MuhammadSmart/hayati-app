# Quran Journey C: design exploration brief

The brief every concept in this folder is built against. It condenses the owner's Batch C brief of 2026-12-08, ROADMAP.md
(the authoritative product specification) and C-SPEC.md (the functional draft). Where they differ, ROADMAP.md wins, and the
difference is recorded in REVIEW.md.

## What this exploration is

- Three structurally different, high-fidelity, interactive concepts for the Quran area of Hayati. A concept is judged on
  composition, typography, hierarchy and interaction, not on colour or radius changes.
- **Nothing in the app changes.** The prototypes live in `docs/quran-journey/c-design/` and are not loaded by the app or
  sw.js. After the owner picks a direction, Batch C implements it in the app (C-SPEC.md stages).
- Every number on screen comes from the real engines (`js/quran-core.js`, `js/quran-plan.js`) run over synthetic fixtures
  (`proto/data.js`). A screen never computes a portion, a forecast, a cycle or a total itself.

## The product, in one paragraph

A calm, personal Quran companion inside Hayati: it knows what the person recorded and how much time they have, and tells them
what to do today, from which exact ayah, with one obvious action. It is not a task manager and not an analytics dashboard.
No gamification: no scores (spiritual, mastery or daily), no rankings, no streak loss, no guilt copy, no invented
achievements. Missing data is never shown as zero or as failure.

## Fixed decisions (do not redesign these)

- **Five destinations**, inside the existing Hayati navigation (Worship tab): وردي (daily home, the landing view), محفوظي
  (inventory and 30-juz map), خطتي (plans), المصحف (reading and focused practice), رحلتي (history and progress). Routes:
  `#quran`, `#quran-hifz`, `#quran-plans`, `#mushaf`, `#quran-journey` (C-SPEC section 3). The Hayati shell (header, bottom
  nav, side nav at 1100 px) is drawn by the harness; concepts draw the Quran area's own sub-navigation.
- **Four daily tracks**, never four identical cards: الحفظ الجديد (sabaq), ربط المحفوظ الحديث (sabqi), مراجعة المحفوظ القديم
  (manzil), ورد التلاوة (reading and khatma, independent: a revision session never moves the khatma bookmark). Prominence
  follows the person's state and the next action. For each track: exact boundaries, planned amount, confirmed progress,
  status, start or resume, contextual controls.
- **Above the fold on وردي** (390 x 844): concise date and title, one context-aware hero (not tall), the next actionable
  session, progress from confirmed records only, one dominant primary action. No scrolling past encouragement or statistics
  to begin.
- **Short on time**: lighter day (a smaller amount for today only; kept on the session as `amt`), pause new memorization
  (revision continues), a small revision portion, an extra session after the day is done. Missed days: continue from the
  first unfinished passage by default; redistribute, lighten, reschedule or pause, each with a preview. Never «فاتك».
- **Zād al-Hāfiz** placements: exactly three. (1) the daily hero, (2) a brief completion message after confirming, (3) the
  optional library. No popups, no overlays during reading, memorization or revision, no engagement loops. The hero is stable
  for the day. Controls: another message, save, see the source, reduce, hide. Categories are visibly distinct: original
  encouragement (Hayati's words), Quran verses (from quran.json), authenticated hadith (from hadith.json, with collection and
  grading), sourced practical advice (with its source). Original encouragement is never styled as scripture.
- **محفوظي**: the 30-juz map is the primary object, not 114 surah rows. States: fully declared (emerald), partially declared
  (brass), not recorded (paper), each with a text label or icon, never colour alone. Quick picks: last 5, last 10, Juz Amma,
  Juz Tabarak, all 30; multi-select and arbitrary combinations; by surah and by exact passage; a review step before applying;
  edit and undo; inspect exact ranges. Totals as facts: complete juz, partial juz, complete surahs, unique ayahs. Declared
  memorization, revision recency, recently memorized, self-assessed feedback and difficult passages stay visibly separate.
- **خطتي**: five starting modes (أبدأ الحفظ، أحفظ وأراجع، أثبّت محفوظي، أراجع القرآن كاملًا، أتابع مع محفظ); builder in four
  steps (material: surahs, juz, hizb, rub, pages, exact ranges, combinations; workload: daily quantity, target duration or
  end date, time budget labelled as an estimate; schedule: weekdays, rest days, start date, per-track schedules, teacher
  assignments, repeating cycles; preview: exact boundaries, sessions, end date, combined daily load, overlaps, conflicts,
  unrealistic constraints, the final partial portion). Existing plans: one, several, paused, completed, edit and replan
  with a preview, temporary lighter schedule, revision only, teacher assignments. Confirmed history is never changed.
- **المصحف**: every existing reader feature stays (page and text modes, offline download, five reciters, khatma bookmark,
  search, font size, favourites, the ayah bar). Modes: التلاوة، الحفظ، التثبيت، المراجعة، التسميع الذاتي. The reading
  surface dominates. A planned session opens at its first unfinished passage, shows its boundaries, keeps its own position
  apart from the khatma bookmark, has next and previous passage, partial completion, resume after reload, and an explicit
  confirmation. Opening a page, listening, scrolling or stepping through guidance records nothing. Focus mode hides the app
  chrome (`UI.chrome(false)`, Esc restores). Guided flow استمع ← كرّر ← سمّع ← اربط: configurable counts, skip any step,
  confirm work done with a teacher, mark difficult passages, resume the step. Self-recitation: hide verified text, reveal by
  ayah or by passage, mark difficult, resume, explicit confirmation. No speech recognition, no automatic evaluation. **Page
  images have no ayah coordinates: never draw an overlay on a page image; marking and hiding happen in text mode.**
- **Notes on exact passages**: نسيان، تشابه آيات، ربط بين الآيات، ملاحظة من المحفظ (stored as `marks` on session records), and
  a notebook of difficult passages.
- **رحلتي**: coverage, the current cycle, the coming week, a calendar of recorded activity, memorized passages, revision
  sessions, recently revised, the consolidation queue, difficult passages, completed cycles, milestones the person chose.
  Week, month and year where meaningful. Day states: planned, completed, partly completed, rest day, not recorded, future,
  each with a label. No radar charts, no percentages of mastery, no streaks.

## Visual identity (use, do not reinvent)

- Tokens from css/app.css and css/today.css (the prototype links both): `--bg` warm paper, `--surface`, `--surface-2`,
  `--line`, `--ink`, `--ink-2`, `--ink-3`, `--accent` deep emerald, `--accent-soft`, `--gold` (text-safe brass), `--brass`
  (decoration only, never text on paper), `--gold-soft`, `--mosque` / `--mosque-soft` (muted blue for revision),
  `--night` / `--night-2` (the one dark surface), `--paper-ink` (text on the dark surface only), `--good`, `--warn`.
  Spacing `--s1..--s6`, radii `--r-sm/--r/--r-lg`. The harness adds `--qj-new`, `--qj-link`, `--qj-rev`, `--qj-read` (+ `-soft`).
  Dark mode comes free through the tokens; any new colour needs a dark value and must pass WCAG AA.
- Type: IBM Plex Sans Arabic (`var(--ui)`) for the interface; Amiri (`var(--ar)`) for headings and editorial display where it
  fits; Amiri Quran (`var(--qj-quran)`) only for Quran text.
- The geometric pattern is the existing 8-point star (`K.STAR`, from css/today.css). Use it sparingly and only where it means
  something. At most one dark surface per screen (DESIGN_SYSTEM.md).
- Avoid: a big greeting card, stacks of identical rounded cards, progress rings, decorative gradients, glass, heavy shadows,
  random ornaments, illustrations, rows of pills and badges, large empty areas, tall heroes, tiny controls.
- Prefer: editorial composition, a clear typographic scale, purposeful asymmetry, hairline dividers that group, compact but
  comfortable density, one dominant action per screen.
- Hayati shows Latin digits in Arabic too (`ar-EG-u-nu-latn`); keep that. Arabic-Indic digits only inside the Mushaf's
  ayah-end markers (K.ayahs does it).
- Copy: Arabic first in the app's warm Egyptian colloquial; standard Arabic for formal explanation; an English equivalent for
  every string via `K.L(ar, en)`. Passage labels go through `K.passage(set)` (bdi-isolated).

## Scripture and religious content (hard rules)

- Quran text only through `K.ayahs(s, a1, a2, opt)` / `QJ.text(s, a)` (quran.json). Never type, paste or paraphrase an ayah,
  not even a few words, anywhere: not in strings, not in placeholders, not in alt text. Surah names come from `QJ.NAMES`.
- Hadith only through `K.hadith(id)` (hadith.json, Riyad as-Salihin via sunnah.com), shown with its grading line and source,
  and tagged as awaiting D's review.
- Zād messages come from `ZAD` (proto/zad.js): they are illustrative drafts, labelled as such in the library and the gallery.
  Do not add messages that promise rewards or describe the person's feelings, faith or intentions.

## Technical contract

- A concept owns exactly two files: `concepts/<x>.js` and `concepts/<x>.css`. Do not edit `proto/*`, `index.html`, other
  concepts, or anything outside `docs/quran-journey/c-design/` (no app files, no tests, no git commits). If a helper is
  missing, write it inside your own file.
- Register: `CONCEPTS.register("A", {name: {ar, en}, render(screen, m, ui) => html, act(name, el, ev, ui), after(root, m, ui), key(ev, ui)})`.
  `render` returns the HTML of the Quran area for a screen. Clicks on `[data-go="screen"]` navigate (a history entry, so Back
  works; `data-local='{"json":1}'` passes local state). Clicks on `[data-act="name"]` call your `act`; give repeated controls
  a `data-k` so focus is restored after a re-render. Keep transient UI state in `ui.local` via `ui.set({...})`. Use
  `ui.announce(text)` for the live region and `ui.chrome(false)` for focus mode. `ui.state.m` is the motivation preference
  (`full` | `reduced` | `hidden`), `ui.state.l` the language.
- Scope every CSS rule under `.qj-app[data-concept="X"]`. Responsive rules use container queries on the app:
  `@container app (min-width: 768px) {...}` (the width selector in the bar resizes the container, not the window).
- Screens to implement, each for every fixture: `wird`, `complete`, `heroes` (a gallery of the hero in each situation, a
  prototype-only page, labelled), `confirm` (the confirm sheet), `hifz`, `plans`, `builder`, `preview`, `mushaf`, `guided`,
  `recite`, `notebook`, `journey`, `zad`.
- Fixtures (`QJ.SCENARIOS`): first, multi, partial, lighter, returning, done, paused, hafiz, beginner, last5, scattered.
  Every screen must make sense for every fixture: empty, partial, completed, paused and recovery states included.
- The model `m` (see proto/data.js `model()`):
  - `m.today`: today's sessions from `HayatiPlan.day()`, ordered consolidation, revision, new. Each has `track`, `plan`,
    `p` (plan), `title {ar,en}`, `ranges`, `done`, `status` (planned|partial|done), `amt` (lighter day), `ayahs`,
    `openAyahs`, `pages`, `min` (estimate, minutes), `resume` ([surah, ayah] or null), `cyc` (manzil cycle), `items` (sabqi).
  - `m.teacher` (plan-less assignments today), `m.tomorrow`, `m.week` (`HayatiPlan.load`, 7 days with ayahs, pages, min,
    plans), `m.plans`, `m.st[planId]` (`HayatiPlan.status`: cycle, covered, remaining, left, end, missed, items, open),
    `m.prog[planId]` (`HayatiPlan.progress`), `m.inv` (declared set), `m.juz` (30 entries: n, total, have, state, surahs:
    [{s, total, have, parts, whole}]), `m.surahs` (114), `m.totals` (juzFull, juzPartial, surahFull, ayahs), `m.lastRev`
    (juz -> last revision day), `m.recent` (recent new-memorization sessions), `m.marks` (notes with r, tag, t, day),
    `m.cal` (62 days, state per day), `m.sessions`, `m.reading` (page, goal, khatmas, readToday, target), `m.suggestions`,
    `m.overlaps`, `m.missed` (plans with missed days), `m.gap` (days since the last confirmed work), `m.flags` (first,
    noPlan, paused, returning, done, partial, lighter, rest), `m.TODAY`.
  - Engines are on `window.HayatiQuran` and `window.HayatiPlan` if you need another real call (for example
    `HayatiPlan.preview`, `HayatiPlan.byDuration`, `HayatiPlan.recover`, `HayatiQuran.select`). Call them; never reimplement.
- Helpers (`proto/kit.js`): `K.L`, `K.esc`, `K.n`, `K.day`, `K.hijri`, `K.weekdayShort`, `K.passage`, `K.range`,
  `K.surah`, `K.track`, `K.TRACKS`, `K.DEST`, `K.FB`, `K.MARK`, `K.CAL`, `K.icon(name, label?)`, `K.STAR`, `K.ayahs`,
  `K.basmala`, `K.surahTitle`, `K.hadith`, `K.pages`, `K.count`, `K.estimate`. Zād: `ZAD.situation(m)`, `ZAD.pick(ctx, day, shift)`,
  `ZAD.fill`, `ZAD.M`, `ZAD.R`, `ZAD.CTX`.
- No network requests except the files the harness already loads. Audio is shown as a control and never played (it would
  call everyayah.com); say so in a small note where it appears.
- Accessibility: real buttons and links, visible focus, 44 px targets, `aria-pressed` / `aria-current` where they apply,
  headings in order, dialogs and sheets with a label and focus handling, reduced motion respected (the harness turns off
  transitions under `prefers-reduced-motion: reduce`), no clipped Arabic, no horizontal overflow from 320 px to 1440 px.

## Screenshots and the five refinement passes

Tool: `node docs/quran-journey/c-design/tools/shot.js <outDir> "<query>@WxH[:full][:name=file]" ... [--axe]`
(set `CHROME_PATH="/c/Program Files/Google/Chrome/Application/chrome.exe"` in Git Bash). It prints overflow, small targets,
page errors and, with `--axe`, serious or critical violations. View the JPEGs with the Read tool. Never claim something is
visually checked without having looked at the rendered image.

Work in this order, keeping each pass to the shots it needs (about 8 to 14, JPEG):

0. Build a complete first version of every screen. Capture `shots/<x>/pass0/`.
1. **Information architecture**: next action, navigation, content priority, above the fold. Capture, list concrete
   weaknesses, fix, capture `shots/<x>/pass1/`.
2. **Visual composition**: type, spacing, grouping, density, alignment, balance.
3. **Interaction and emotional experience**: hero and encouragement placement, lighter day, missed-day recovery, session
   transitions, completion states.
4. **Mushaf and Quran-specific usability**: reading comfort, passage navigation, guided memorization, focus mode,
   self-recitation.
5. **Final polish**: accessibility (`--axe`), 320 / 768 / 1440 px, dark and English, edge-case fixtures, distinctive quality.

A cosmetic colour change is not a pass. Write `concepts/<x>-passes.md`: per pass, the shots looked at, the named problems
(what, where, why it matters), what changed and why, and the before/after files. Then capture the final set into
`shots/<x>/final/` with these names (390 x 844 unless noted; `:full` where the page is long):

| File | Query |
| --- | --- |
| 01-home-ar-light | s=wird&f=multi |
| 02-home-ar-dark | s=wird&f=multi&t=dark |
| 03-home-en | s=wird&f=multi&l=en |
| 04-home-desktop (1440x900) | s=wird&f=multi |
| 05-first-use | s=wird&f=first |
| 06-multi-track (full) | s=wird&f=multi |
| 07-returning | s=wird&f=returning |
| 08-lighter | s=wird&f=lighter |
| 09-completed | s=wird&f=done |
| 10-hifz-partial | s=hifz&f=scattered |
| 11-hifz-hafiz | s=hifz&f=hafiz |
| 12-builder | s=builder&f=last5 |
| 13-preview | s=preview&f=multi |
| 14-mushaf (and 14b at 1440x900) | s=mushaf&f=partial |
| 15-guided | s=guided&f=multi |
| 16-recite | s=recite&f=multi |
| 17-notebook | s=notebook&f=multi |
| 18-journey (full) | s=journey&f=multi |
| 19-heroes (full) | s=heroes&f=multi |
| 20-complete | s=complete&f=done |
| 21-zad-library | s=zad&f=multi |
| 22-tablet-768 | s=wird&f=multi |
| 23-narrow-320 | s=wird&f=multi |
| 24-paused | s=wird&f=paused |
| 25-hafiz-home | s=wird&f=hafiz |

Finish with `concepts/<x>-notes.md`: the concept's structural idea in a paragraph, how each destination is organised, its
component inventory (what Batch C would build), what it does best, and its honest weaknesses.
