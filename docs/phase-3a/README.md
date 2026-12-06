# Phase 3A: data foundation and «وقفة النهارده»

Branch `feat/phase-3a-reflection`, version 2026-12-07.27, cache `hayati-shell-v41`. Not merged and not deployed.

This phase adds two things:

- A read-only data foundation, `js/projections.js`. It reads the records the app already stores and adds no store of its own.
- «وقفة النهارده», an optional reflection of about a minute. It opens from the existing reflection entry points.

Phases 3B (dashboards) and 3C (weekly story), and anything to do with notifications, are not part of this phase.

## 1. What the person sees

The flow is Welcome → Mood → Moments → Tomorrow's intention → Review → Done. It runs in the existing sheet (`#sheet-bg`): full screen on a phone, and a centred dialog of fixed height from 761 px up, so the size never jumps between steps.

- **Ways in.** All of these open the pause:
  - «تأمل» in Quick record (`openRecord("reflect")`);
  - the evening «ختام اليوم» suggestion (the context engine's `wind-down`);
  - a new row at the top of the Muhasabah card on Today.

  The row says «ابدأ» before a pause, «كمّل» when there is a draft, and shows the saved feeling with «عدّل» once a pause is saved. The card's older fields (1–5 mood and energy, three text boxes) are unchanged. There is no new Today card, the free card stays pinned under the prayer card, and Explore, Reels, Games and Learning are never blocked.
- **Welcome.** It has the brief's title, text and three benefits, plus «ابدأ الوقفة» and «لاحقًا», and the line «حوالي دقيقة · كل سؤال تقدر تتخطاه» with no timer. It only shows until the person starts once (`settings.wakfaIntro`). After that, the pause opens on the first question.
- **Mood.** Six equal tiles: 😄 جميل, 😌 هادي, 😐 عادي, 😴 مرهق, 😟 صعب, 😊 متحمس.
  - Nothing is selected by default; the selected tile gets a check badge.
  - Before a choice there is a neutral note («كل المشاعر ليها مكان هنا، ومفيش إجابة غلط.»).
  - A choice immediately shows that mood's response card: its own colour and a small scene, a title that acknowledges first and a line that encourages. The response is read out to screen readers.
- **Moments.** One adaptive question, then:
  - up to two factual lines taken only from that day's real records (for example «سجلت قراءة صفحتين من القرآن النهارده»);
  - six ranked options, «حاجة تانية», and «مش فاكر حاجة معينة» (choosing it clears the others);
  - an optional note (600 characters) that opens on demand.
- **Intention.** One adaptive question, six ranked choices and «لسه مش محدد». The subtitle says it won't become a task or a reminder, and nothing is created.
- **Review.**
  - Only answered rows appear, each with its own edit button. «تعديل الإجابات» goes back to the first question, and the explicit «احفظ الوقفة» saves («احفظ التعديلات» for a saved pause).
  - When everything was skipped, it says nothing will be saved and offers to go back. No empty record is written.
- **Done.** «تم حفظ وقفتك 🌿» with the brief's line, an animated check, «ارجع لليوم» and «استكشف حاجة مفيدة». There are no points, streaks or confetti. This screen appears only after the save succeeded.
- **Every step:**
  - Back, Skip and ✕. Nothing advances by itself.
  - Esc, the backdrop and the system Back button close the pause, and the answers are kept as a draft (with a toast saying so).
  - Focus moves to the question heading. A polite live region announces «السؤال ١ من ٣» and the response.
  - Tab stays inside the dialog. Every target is at least 44 px.
- **Motion.**
  - press 100 ms; selection 180 ms; step 240 ms (it slides in the reading direction); completion check 450 ms;
  - all of it is switched off with `prefers-reduced-motion: reduce`.

## 2. Architecture

| File | Role | Loaded |
|---|---|---|
| `js/projections.js` | `HayatiData`: pure read-only projections (also `require()`-able in node) | on demand, first time the pause opens |
| `reflection.json` | the content: moods, 126 responses, questions, options | on demand (`need("reflection")` / `wfData()`) |
| `js/reflect.js` | `HayatiReflect` (pure engines) and the flow (`wakfaOpen`, screens, save) | on demand |
| `css/reflect.css` | the flow's styles; every new colour is a token with a dark value | on demand |
| `js/record.js` | `wakfaStart` / `wakfaLoad`: open the sheet at once, load the three files (8 s limit), fall back to the old form if they don't load | shell |
| `js/app.js` | `WK_MOODS`, Today entry row, journal lines, day summary bit | shell |
| `js/today.js` | the `reflected` flag (stops the evening suggestion) counts a saved pause | shell |

All four new files are in the shell cache (`sw.js` CRITICAL), so the pause works offline. Nothing they contain is needed at startup: in total they add about 40 KB gzipped, downloaded the first time the pause opens.

### 2.1 Storage (no migration)

The pause reuses the day's existing reflection record. It adds optional fields only; the old fields (`mood`, `energy`, `good`, `improve`, `grateful`) are kept on save.

```
days/<k>.reflect = { …older fields…,
  feel: "joy|calm|ordinary|tired|hard|excited",   // a feeling, never a score
  moments: ["quran", "family", …] | ["none"],      // ids from reflection.json
  mq: "m-…", nq: "n-…",                            // which questions were asked
  next: "quran|family|learn|health|rest|connect|undecided",
  note: "…" (≤ 600), msg: "calm-07", at: <ms> }
settings.reflectSeen = { <mood>: {c, ids, last} }  // which responses were shown (≤ 21 ids per mood)
settings.wakfaIntro  = 1                           // the welcome was seen
localStorage "hayati-wakfa-draft"                  // unsaved answers, per day, 5 days at most; device only, not in backups
```

All fields are additive and optional, so SCHEMA_VERSION stays 2, as with the earlier library and roles fields. Unknown or broken values are dropped when read (`HayatiReflect.clean`). The note is escaped wherever it is shown. A save goes through `persistChange`: snapshot, write, read back, and roll back on failure. On a failure the answers stay on screen with «ما اتحفظتش. إجاباتك لسه هنا، جرّب تاني.».

### 2.2 Data foundation (`HayatiData`)

`events(snapshot, {from, to})` returns one event per stored fact with a stable id, e.g. `prayer:<k>:<p>`, `quran:<k>:read`, `tx:<id>`, `checkin:<goal>:<date>`, `explore:<id>`. Each event carries its source collection and record (`ref`), its Cairo date, a value and a unit. Each event is flagged `recorded`, `planned`, `feeling` or `exposure`. Other helpers: `summarize`, `dayFacts`, `goalProgress`, `weekRange` / `monthRange` / `yearRange` / `rangeStatus`, `dayKeyOf`.

| Kept apart | How |
|---|---|
| missing vs zero | no record means no event; `quran.read: 0` stored on purpose is value 0; `dayFacts` returns `null` for unknown |
| exposure vs consumption | library records are read exactly like `HayatiExplore.isConsumed(rec)` (a test compares them record by record). A Today preview (`e:1`) is an exposure, opened is started, only finished/answered/seen whole is consumed |
| planned vs recorded | open tasks, unfinished priorities and the chosen intention (dated the next day) are `planned` |
| feelings vs records | `feel` and the old 1–5 mood are `feeling` events, never in activity totals |
| double counting | ids are unique per record, `events()` drops repeats, the same transaction twice in a month counts once, a role's commitments count once (roles only link to goals) |

Weeks run Saturday to Friday (the app's `weekStart`); Cairo days come from `Intl` with the Africa/Cairo zone, summer time included. Every call reads the current snapshot, so edits and deletions show up on the next call. Old backups (missing collections, nulls, bad dates) are skipped without throwing. In 3A only the pause's factual lines and question ranking read it. 3B and 3C can build on it without a new store.

### 2.3 Emotional Response Engine

- **Content.** `reflection.json` holds 126 responses, 21 per mood, in Arabic (Egyptian, matching the app) and English.
  - Fields: `id`, `mood`, `theme`, `illus`, `title {ar,en}`, `body {ar,en}`, optional `ref`.
  - Themes: gratitude, patience, hope, tranquility, trust, rest, self-compassion, perspective, small-steps.
- **References.** 25 responses carry one: 17 Quran and 8 hadith from Riyad as-Salihin (Bukhari, Muslim, agreed upon, or graded hasan in the dataset).
  - The text shown is taken from the app's own `quran.json` and `hadith.json` at display time, never typed by hand.
  - The response's own words never quote or attribute anything to Allah or the Prophet ﷺ. A test checks this for all 126.
  - On screen, the response's own text is plain original reflective wording. Only the boxed quotation, set in the Quran font or the hadith style with its source caption («سورة …» or «رياض الصالحين (n) · …»), is scripture or hadith.
  - Hadith 733 was not used because of a typo in the dataset text, which is not edited by hand.
- **Selection** (`HayatiReflect.pickMessage`) is deterministic and local.
  - Each mood has a fixed shuffled order per cycle. The first response not shown yet is used, so every response is shown once before any repeats.
  - A new cycle uses another order and never starts with the last one shown.
  - A response counts as seen when it is shown, and the history keeps no duplicates.
  - The response shown for a mood stays the same for that day: on Back, on changing mood and back, on reopening (draft), and when editing a saved pause (`msg`). Tapping the chosen mood again never draws a new one.
- **Safety.** No diagnosis, scores, shame, forced positivity or promises. Hard days get rest, patience and small steps.

### 2.4 Adaptive Question Engine

`HayatiReflect.questions(content, ctx)` is pure and deterministic.

- **Context.** It takes `ctx = {date, feel, facts, roles, interests, noWork, history}`. The facts come from `HayatiData.dayFacts`, the roles from the stored roles' tags, the interests from Explore, and the history from up to 14 earlier days.
- **Choosing the questions.** The moment question and the intention question are chosen from those written for the selected mood (or the neutral ones). The choice is a hash of date, mood and question type, and yesterday's question is not asked again.
- **Ranking.** Options are ranked by:
  - what was recorded that day (Quran pages, prayers, lessons or finished Explore items, tasks/wins/priorities, workout or rest day, check-ins);
  - roles (worshipper, learner, worker, family, friend, community) and interests;
  - the mood (rest comes first on hard or tired days);
  - and, lightly, earlier choices.

  The `noWork` setting pushes work down.
- **Categories.** Worship, gratitude, learning, relationships, work, health, rest, growth and general all appear among the options and questions.
- **Edge cases.** With no data at all, it still returns neutral questions and the core options. Interests only change the order; nothing is hidden or added because of them.

## 3. Visual refinement against the reference

The reference image was used for layout, hierarchy and palette only; it is not embedded. All pictures are original inline SVG coloured with tokens. Every pass used real screenshots from headless Chrome with the synthetic populated profile at 17:30 Cairo.

- **Pass 1: 390 px, Arabic, light, all eight screens.** Compared with the reference:
  - The sheet was white, where the reference sits on cream. The sheet now uses `--bg`, with white tiles and cards.
  - Question titles rendered at 17 px. Cause: the lazily added stylesheet sat before `css/app.css` in document order, so `.sheet h2` won the tie. Fix: the stylesheet is now added at the end of the body, with more specific selectors. Questions are 25 px and the welcome title 30 px.
  - Next and Skip stacked took 126 px on every question. They are now one row (Next wide, Skip as text).
  - The progress line had no filled part; an accent fill now grows with the step.
  - The selected mood's check badge was on the end corner. The reference puts it on the start corner, and it moved there.
  - The welcome and review pictures were small and boxed. Both are now full-bleed: the welcome has a warm band with a sun glow; the review has a 150 px sunset scene with the summary card overlapping it, the card raised with a soft shadow.
  - The benefit icons were all gold; now the bars are gold and the heart and target warm red, as in the reference.
- **Pass 2: 390 Arabic light, 360 Arabic dark, 1280 English light.**
  - The 17 px title problem was found still present (it came from document order, not the selector) and fixed.
  - The back arrow pointed left in Arabic and right in English. Back now points to the start side: right in Arabic, as in the reference.
  - In dark mode the welcome's sun glow read as a brown disc; it was softened.
- **Pass 3: all 20 combinations, 160 screenshots.** The combinations were 360/390/412/820/1280 × Arabic/English × light/dark, across all eight screens.
  - Automatic checks on every screen found no page errors, no horizontal overflow, no target under 44 px and no clipped label.
  - By eye: on a 360×740 phone the response card landed under the buttons after choosing a mood. It is now scrolled into view (instantly with reduced motion).

Screenshots of the final pass are in [`screens/`](screens/). They use synthetic data at 17:30 Cairo; each phone strip shows welcome, the mood with its response, moments, intention, review and done:
- `1-ar-light-390.png`, `2-ar-dark-390.png` and `3-en-light-390.png`: a 390×844 phone in each language and theme;
- `4-ar-light-1280.png`: the centred dialog on a 1280 px desktop;
- `5-today-entry.png`: the Muhasabah card's entry row, before a pause (light) and after one (dark).

**Deliberate differences from the reference:**

1. **Arrows follow the reading direction.** In Arabic, forward arrows point left and Back points right. The reference's primary buttons show → in an Arabic layout.
2. **Skip on every question.** The reference shows only «التالي». The brief makes every question skippable, so «تخطي» sits beside it on one line.
3. **✕ on every step.** The reference shows ✕ only on the welcome, and a forward arrow at the top on later steps. Closing is always safe because the answers are kept. There is one way forward: «التالي» in the footer.
4. **Copy follows the brief.** For example «ابدأ الوقفة» and «تقدّر اللحظات الجميلة», where the reference has «ابدأ الآن» and «تقدر اللحظات الإيجابية».
5. **More on the moments screen.** It has factual lines from the records above the options, plus «مش فاكر حاجة معينة». On a 390×844 phone the last options and the note need a short scroll; the buttons stay fixed.
6. **Emoji and fonts come from the device.** Emoji use the device's own font (Segoe, Noto, Apple), so they don't look like the reference's 3D emoji. Text uses the app's IBM Plex Sans Arabic.
7. **Pictures are flat local SVG,** not photos. The welcome shows books, a cup and a plant; the review a mosque at sunset; each mood response has its own small scene.

## 4. Tests

- **`tests/e2e/projections.js`** (15, node): weeks Saturday to Friday across month and year ends; month and leap-year lengths; incomplete, complete and future ranges; Cairo days in winter and summer time; missing vs zero; stable ids and deduplication; roles not double-counted; exposure vs consumption, including a record-by-record match with the Explore engine; planned vs recorded; feelings vs records; edits and deletions; old and broken backups; range filters; year goals.
- **`tests/e2e/reflect.js`** (21, browser):
  - content: at least 20 responses per mood in both languages, ids, themes, pictures; no invented quotations; every reference resolves and every hadith is graded authentic; questions for every mood; offline cache entries and the version bump;
  - entry and welcome, and «لاحقًا» saving nothing;
  - moods: no default, 44 px, each mood's own response, stable on Back, mood changes and reopening, no reroll on a second tap, rotation without repeats across days;
  - returning users go straight to the questions;
  - adaptive questions;
  - factual lines only from records, multi-select and the exclusive «none», the note kept on Back;
  - the intention creates no task, goal or reminder;
  - review rows and the all-skipped case;
  - saving, reload, Today row, journal, escaping and backup;
  - editing a saved pause while keeping the older fields;
  - drafts across close and reload;
  - a failed save keeps the answers, then a retry works;
  - the fallback form when `js/reflect.js` can't load;
  - keyboard, focus and announcements;
  - reduced motion;
  - every step in ar/en and light/dark at 360 px with no overflow and no serious or critical axe issue;
  - offline;
  - the facts match the app's own numbers.
- **Updated:** `phase5.js` (Quick record «تأمل» now goes through the pause) and `phase6.js` (the reflection's failed save moved to `reflect.js`).
- `tools/test-all.mjs` maps the new files to their suites.
- `phase8.js`, fixed in passing: its update test assumed the Now card is always drawn, which stopped being true in .26 (no filler suggestion), so it depended on the hour. It failed on main too. It now checks the card against the engine's own answer.

The results of each run are in the PR.

## 5. Known limitations

- **Not tried on a real phone.** All screenshots and tests are headless Chrome.
- **Device emoji.** Emoji look different on each platform.
- **Scrolling on small phones.** On a 360×740 phone the moments list needs a scroll to reach the note.
- **References in Arabic only.** Quran and hadith references are shown in Arabic in both languages; the app has no hadith translation dataset.
- **Old scale and charts unchanged.** The 1–5 mood and energy scale and their charts stay as they were. The new feelings are deliberately not mapped to numbers or charted.
- **Drafts on the device only.** A draft lives in this device's storage and is not in backups, by design. It is dropped after saving, and only the last 5 days are kept.
- **Projections not yet used widely.** They are in place but used only by the pause; 3B and 3C will reuse them.
