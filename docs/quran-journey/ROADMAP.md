# Quran Journey | رحلتي مع القرآن: initiative roadmap

This is the owner's brief of 2026-12-07, recorded so that every batch builds on the same rules. Nothing below
belongs to one batch alone; the batch sections at the end say who builds what. It comes before Phase 3B.4, and
3B.4 resumes only after Quran Journey D. Nothing here changes the deferred AI review automation (`infra/`).

## Mission

Turn Hayati's Quran, Mushaf, hifz and revision tracking into a calm daily Quran companion that helps a person:

- memorize new passages;
- consolidate what they memorized recently;
- maintain older memorization;
- follow a structured revision plan;
- keep coming back to the Quran.

It is a personal companion, not an analytics dashboard. The Arabic-first name is «رحلتي مع القرآن».

## What the old model got wrong (never reproduce)

These limitations were confirmed in the code (see the audit in [A-SPEC.md](A-SPEC.md)). For each one, the right-hand
column says which batch retires it.

| Limitation in the code before Quran Journey | Retired by |
| --- | --- |
| Memorization is a count from ayah 1 of each surah (`settings.hifz = {surah: N}`) | A: canonical ayah ranges |
| The revision planner treats a memorized surah as one indivisible unit, so a long surah cannot be spread over days | B |
| Revision is a daily boolean (`days/<k>.hifzRev`) with no passages | A: dated session records; B and C write them |
| Assignments come from calendar rotation (`epochDay % groups`), not from completed work | B |
| Changing memorization or `revDays` silently changes assignments, with no history | B: stored plans and stable session ids |
| Reading, memorization, revision, favourites and a 114-row surah list compete on one page | C |
| No passage workflow and no consolidation | B, C |

## Non-negotiable rules (all batches)

- **Canonical ayah ranges are the source of truth.** A juz, hizb, rub, page or surah selection resolves to exact
  ayah ranges from the verified corpus (`quran.json`) through `js/quran-core.js`. Never infer a whole juz from a
  surah name or an approximate page count.
- **Unique counts.** Selecting a juz and then a surah inside it never counts anything twice. Revising a passage
  many times never increases memorization coverage.
- **Passages need not start at ayah 1.**
- **Scripture comes only from project data.** Quran text and page images are never generated, retyped or replaced.
  No approximate or unverified ayah overlays on page images: a highlight is drawn only where the scan itself fixes the
  words, and a line whose boundaries are not verified shows no highlight and offers the text instead.
- **Independent records.** These are kept apart and never derived from each other:
  - declared memorization (the inventory);
  - reading (`readingPage`, khatmas, `days/<k>.quran.read`);
  - revision and other sessions (dated session records);
  - self-assessed confidence and teacher notes.
- **No invented history.** Old `hifzRev` booleans stay what they are and are never turned into passage records.
  Past figures are never rewritten because today's inventory changed.
- **One writer per fact.** No two independently writable copies of the same data.
- **Calm, never punitive.** No invented daily scores, faith or mastery scores, rankings, guilt copy or streak loss.
  No radar charts. Weak memorization is never inferred from elapsed time alone.
- **Local-first.** No telemetry, accounts or new third-party hosts. Offline Mushaf behaviour from PR #21 is kept.
  Audio is promised offline only when it was actually downloaded.
- **Old routes keep working** (`#quran`, `#mushaf`, deep links), inside the existing Hayati navigation.
- **Accessibility.** RTL Arabic and LTR English, light and dark, mobile to desktop. WCAG AA contrast, colour never the
  only signal, keyboard navigation, focus restoration, reduced motion, touch targets of at least 44 px.
- **Verification** follows the project's risk-based policy. Data and architecture changes get broader local runs;
  CI runs everything.

## Educational methodology

The inspiration is the classical three-track practice and the Takrar programme's memorize, link and revise method:

- **Sabaq** (الحفظ الجديد): new memorization.
- **Sabqi** (ربط المحفوظ الحديث): consolidation of recently memorized passages.
- **Manzil** (مراجعة المحفوظ القديم): systematic revision of older memorization.

**Status: research done in B.** The sources, their exact references and the basis of every default are in
[METHODOLOGY.md](METHODOLOGY.md). Each default there is marked as following a source (with its page) or as a product
decision. Sources that could not be read are listed as unread, and nothing rests on them. A later batch can add
sources the same way.

No schedule is presented as universally optimal. The person, and their teacher, can change:

- the workload;
- the consolidation period;
- the repetition count;
- the revision cycle.

Five starting modes (B models them, C presents them):

1. أبدأ الحفظ: starting to memorize.
2. أحفظ وأراجع: memorize and revise.
3. أثبّت محفوظي: consolidate what I have.
4. أراجع القرآن كاملًا: revise the whole Quran (a complete hafiz).
5. أتابع مع محفظ: follow a teacher's assignments.

New memorization can be paused at any time while the revision plan keeps running.

## Information architecture (C)

One Quran area, inside the existing navigation, with five destinations:

- **وردي**: today's Quran session. This is the landing view, not the list of 114 surahs.
- **محفوظي**: the memorization inventory and the 30-juz map.
- **خطتي**: memorization and revision plans.
- **المصحف**: reading and focused practice.
- **رحلتي**: history, review cycles and progress.

### وردي (daily home)

Above the fold:

- a concise date and title;
- one context-aware hero;
- the next actionable session;
- progress from recorded work only;
- one obvious primary action.

The day is organised in four tracks:

- **الحفظ الجديد**: surah, exact ayah range, planned amount, progress so far, start or resume.
- **ربط المحفوظ الحديث**: the passages chosen for consolidation, the amount assigned, and full or partial completion.
- **مراجعة المحفوظ القديم**: the next portion with exact boundaries, the cycle's progress, resume.
- **ورد التلاوة**: the existing reading and khatma workflow, unchanged and independent.

When time is short, the person can choose a lighter day, pause new memorization or do a small revision portion.
Secondary statistics sit below the actions.

### محفوظي (30-juz map)

Status colours, each always paired with a label or icon:

- emerald: fully declared;
- brass: partially declared;
- neutral paper: not recorded.

The map supports:

- multi-select, including arbitrary combinations;
- quick picks: the last 5 or 10 juz, Juz Amma, Juz Tabarak, all 30;
- a review step before a selection is applied;
- editing earlier passages, and undo;
- inspecting a juz's surahs and its exact memorized ranges.

It shows factual totals: complete juz, partial juz, complete surahs and unique ayahs. Declared coverage is kept apart
from revision recency and self-assessed confidence. A separate view shows when each passage was last revised.

### خطتي (planner, B engine and C builder)

1. **Choose the material**: surahs, juz, hizb, rub, pages or exact passages.
2. **Choose the method**:
   - a daily quantity (ayahs, pages, rub or hizb, or whole short surahs);
   - a target duration or end date, from which the portions are computed;
   - a time budget per session. Personal estimates are offered only after enough timed sessions, are always labelled,
     and never assume that every ayah takes equal effort.
3. **Choose the schedule**:
   - weekdays and rest days;
   - separate schedules for memorization, consolidation and revision;
   - optional sessions assigned by a teacher;
   - a start date;
   - repeatable revision cycles.
4. **Preview before activating**:
   - the number of sessions and the expected end date;
   - the exact boundaries of every session;
   - the combined daily load;
   - overlaps between plans;
   - conflicts and unrealistic constraints.

Several independent plans can run at once, for example:

- five ayahs of al-Kahf a day;
- twenty ayahs of al-Baqarah a day;
- four pages from the last five juz;
- consolidation of recent passages.

Redundant overlap is never created silently. Intentional overlap between consolidation and long-term revision is
explained.

### Revision engine (B)

A deterministic, passage-based planner replaces the whole-surah calendar rotation. It:

- splits long surahs across sessions with exact boundaries;
- covers every selected passage and never drops the last partial portion. For example, al-Baqarah at 20 ayahs a
  session gives sessions 1 to 14 of 20 ayahs each, then session 15 with ayahs 281 to 286;
- supports passage, page, hizb and rub workloads;
- keeps stable session ids;
- advances only on confirmed completion, supports partial completion and resumes at the first unfinished passage.

When days are missed:

- a missed day never moves the cursor;
- by default, work continues from the first unfinished portion on the next eligible day;
- alternatives are to redistribute, temporarily lighten, reschedule or pause;
- missed days never pile up into one excessive day.

When a plan changes, the engine keeps the completed history and shows a preview before replanning. Completing a
revision cycle is tracked apart from cumulative revision activity.

### Consolidation and teacher feedback (B queue, C screens)

- An optional consolidation queue for recent memorization, with a configurable window and review intervals. When new
  memorization is confirmed, the person is offered to add it to the queue.
- Optional feedback after a session: متمكن من المقدار, يحتاج تثبيت, أحتاج مراجعته مرة أخرى. It only suggests extra
  consolidation; it never computes a mastery or spiritual score.
- Private notes tied to exact ayahs: نسيان, تشابه آيات, ربط بين الآيات, ملاحظة من المحفظ. A notebook of difficult
  passages can be reviewed explicitly.
- No claim of automatic recitation evaluation or speech-based error detection.

### Focused Mushaf (C)

- Every existing reader feature stays.
- Session modes: reading, memorization, consolidation, revision and self-recitation.
- A planned session opens at its first passage and marks the assigned range. It keeps its position apart from the
  khatma bookmark, and a revision session never advances that bookmark.
- Passage next/previous, a distraction-free mode, resumable progress, partial completion, and an explicit confirmation
  of what was actually completed.
- An optional memorization flow: استمع ← كرّر ← سمّع ← اربط. It can be skipped, for example to confirm work done
  with a teacher. Repetition counts are configurable, and passage audio comes only from the existing trusted sources.
- Self-recitation hides and reveals verified text, by ayah or by passage, and can mark a difficult passage. In image
  mode, without accurate coordinates, it uses text mode.
- Opening a page, listening, or stepping through guidance never counts as memorization.

### رحلتي (progress and history, C)

It uses the shared chart foundation and shows:

- the coverage map and the current cycle;
- the upcoming week;
- a calendar of recorded Quran activity;
- the passages actually memorized;
- dated revision sessions and recently revised passages;
- passages marked for consolidation;
- completed cycles and milestones the person chose.

Views are week, month and year where meaningful. Historical records are kept apart from current snapshots. Each day is
marked planned, completed, partly completed, rest day, not recorded or future. Legends are accessible and amounts
exact. There is no performance score, no inferred mastery percentage and no radar chart.

## Zād al-Hāfiz | زاد الحافظ (D)

### The catalogue

At least 300 original Arabic messages, each with an English version, genuinely distinct in meaning and wording:

| Situation | Messages |
| --- | --- |
| Starting a session | 30 |
| New memorization | 30 |
| Revision and maintenance | 40 |
| Consolidation and difficult passages | 40 |
| Returning after a break | 30 |
| Limited time | 30 |
| Finishing the day's plan | 30 |
| Finishing a surah or juz | 30 |
| Finishing a revision cycle | 20 |
| Patience and consistency | 20 |

The tone is warm: Egyptian Arabic for conversational encouragement, standard Arabic for scripture and formal
explanation.

### Religious content

Religious content is a separate catalogue:

- verses from the corpus with exact references;
- hadith in exact wording with collection, reference and grading;
- sourced practical advice.

Scripture, hadith, commentary and original encouragement are kept visibly apart. Quotations are never attributed
without a source. Content follows Hayati's review and publication rules (AGENTS.md rule 8), so unverified material is
never published as guidance.

### Selection

Messages are selected from observable state only:

- a new user;
- the first session of the day, or a session just started;
- a partly done revision;
- new memorization confirmed;
- consolidation needed, by self-report;
- a return after a gap;
- all daily sessions done;
- a surah, juz or cycle completed;
- a lighter day the person chose.

The person's feelings, faith or intentions are never assumed. Missed days are never shamed. Divine rewards are promised
only as the authenticated texts state them. Selection is deterministic and local, with stable ids and a persisted
rotation history. The hero does not change on every render.

### Controls and placement

The person can:

- ask for another message;
- save a message to Zād;
- see the original source;
- browse saved messages and tips;
- hide or reduce motivation.

There are three placements only:

- a daily hero;
- a brief completion message;
- the optional library.

Nothing interrupts reading or memorization: no automatic popups, no unsolicited overlays, no engagement loops. A panel
the reader asks for - the ayah detail opened by tapping a verified line, or from the text - is not an interruption.

## Reminders (D)

In-app reminders, factual, actionable and dismissible:

- pending daily portions;
- the next revision passage;
- recent passages awaiting consolidation;
- passages the person marked as difficult;
- a cycle nearing its end.

Today gets one compact entry point, not another dashboard. The reminder data model is designed so that the future
Phase 4 notification system can consume it. There is no push service in this initiative, and no promise of
background scheduling.

## Visual direction (C)

The existing Hayati tokens are used:

- **Colour and texture**: warm ivory paper, deep emerald, restrained brass, muted blue for revision where contrast
  allows, and subtle geometric patterns from local assets.
- **Type**: IBM Plex Sans Arabic for interface text, Amiri and Amiri Quran where they fit.
- **Composition**: calm editorial layout, generous breathing room, and one dominant object per screen.

Avoid:

- generic SaaS dashboards;
- heavy gradients, shadows or glass effects;
- stacks of identical cards, and too many pills and badges;
- decorative charts;
- tall heroes and tiny controls;
- illustrations that compete with the Quran text.

The Mushaf session stays distraction-free. Concept images are inspiration only: their numbers and Arabic text are never
copied, and all scripture on screen comes from project data.

## Required user journeys

| # | Journey | Data in | Screens in |
| --- | --- | --- | --- |
| 1 | Declare the last five juz memorized in one operation | A | C |
| 2 | Declare juz that split surahs, with correct coverage | A | C |
| 3 | Select overlapping juz and surahs without double counting | A | C |
| 4 | Memorize a range that does not start at ayah 1 | A | C |
| 5 | Create a 20-ayah daily al-Baqarah revision plan | B | C |
| 6 | Follow a combined memorization, consolidation and revision schedule | B | C |
| 7 | Complete part of today's portion and resume after a reload | A (session record), B | C |
| 8 | Miss two weeks and resume without losing unreviewed passages | B | C |
| 9 | A complete hafiz runs a recurring Quran-wide cycle | B | C |
| 10 | Change a plan without changing completed history | A (sessions keep their own ranges), B | C |
| 11 | Work with a teacher and record feedback | A (fields), B | C |
| 12 | Read and revise offline with downloaded Mushaf pages | kept from PR #21 | C |
| 13 | A returning legacy user keeps every record | A | A, C |
| 14 | Export and import a backup without losing ranges or sessions | A | |
| 15 | Open the Quran area with no plan configured | | C |
| 16 | Revision only, with new memorization paused | B | C |

## Batches

Each batch starts only after the previous one is reviewed and merged. Each batch is its own branch and PR, is not
deployed without the owner's OK, and updates this file if its scope moves.

### A: data foundation

Scope: [A-SPEC.md](A-SPEC.md).

It delivers:

- the canonical passage model and exact structural metadata;
- range operations;
- the legacy migration;
- dated session records;
- backup and import compatibility;
- shared projections;
- the minimal integration that keeps today's behaviour.

There is no new screen. It ships with tests for boundaries and invariants, and with its schema and migration decisions
documented.

### B: planner

- A planning engine independent of rendering: daily quantity and duration planning, weekly schedules, revision cycles,
  partial completion, missed-day recovery, replanning with a preview, and the consolidation queue.
- Plans are stored records. Sessions are generated with stable ids.
- The methodology research comes first (see above), together with `METHODOLOGY.md`. Spec: [B-SPEC.md](B-SPEC.md).

### C: visual experience

- The daily home, the 30-juz map, the plan builder, focused Mushaf sessions, progress and history, and teacher notes
  and difficult passages, all responsive.
- Three purposeful visual refinement passes, each based on real screenshots and named UX issues.
- Real screenshots in Arabic light, Arabic dark and English, covering: first use, populated, partial memorization,
  revision only, completed day and missed-day recovery.

### D: motivation and integration

- The Zād al-Hāfiz catalogue (300+ original messages) and the verified religious catalogue, with contextual rotation.
- In-app reminders and Today integration.
- Final analytics compatibility, including Worship Insights and weekly summaries reading session records.
- Documentation and an end-to-end acceptance review.
