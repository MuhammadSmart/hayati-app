# Phase 3A: data foundation and «وقفة النهارده»

Branch `feat/phase-3a-reflection`, version 2026-12-07.29, cache `hayati-shell-v43`. Not merged and not deployed. Version .28 is the second round after the review of PR #15; what it changed is in section 6. Version .29 stops a bookmark from counting as a sighting (section 7).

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
  - A choice immediately shows that mood's response card, centred: its own colour and scene (150 px), a 23 px title that acknowledges first and a line that encourages (16.5 px). It closes with the verified reference when it has one, otherwise with a short line for its theme after a divider (for example «الراحة جزء من الطريق 🌿»). The response is read out to screen readers.
  - The response's id is stored with the draft the moment it is shown, so a reload shows the same mood and the same response.
- **Moments.** One adaptive question, then:
  - up to two factual lines taken only from that day's real records (for example «سجلت قراءة صفحتين من القرآن النهارده»);
  - six ranked options, plus any moment already chosen (an answer never disappears because the ranking changed), «حاجة تانية», and «مش فاكر حاجة معينة» (choosing it clears the others);
  - an optional note (600 characters) that opens on demand.
- **Intention.** One adaptive question, six ranked choices and «لسه مش محدد». The question and the order follow the moments chosen just before. The subtitle says it won't become a task or a reminder, and nothing is created.
- **Review.**
  - Only answered rows appear, each with its own edit button. «تعديل الإجابات» goes back to the first question, and the explicit «احفظ الوقفة» saves («احفظ التعديلات» for a saved pause).
  - When everything was skipped, it says nothing will be saved and offers to go back. No empty record is written.
- **Done.** «تم حفظ وقفتك 🌿» with the brief's line, an animated check between two leaves, a short card recalling today's feeling and tomorrow's step (when they were answered), «ارجع لليوم» and «استكشف حاجة مفيدة». The block is centred on the screen. There are no points, streaks or confetti. This screen appears only after the save succeeded.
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

`events(snapshot, {from, to, items})` returns one event per stored fact with a stable id, e.g. `prayer:<k>:<p>`, `quran:<k>:read`, `tx:<id>`, `checkin:<goal>:<date>`, `explore:<id>`. Each event carries its source collection and record (`ref`), its Cairo date, a value and a unit. Each event is flagged `recorded`, `planned`, `feeling` or `exposure`. Other helpers: `summarize`, `dayFacts`, `goalProgress`, `weekRange` / `monthRange` / `yearRange` / `rangeStatus`, `dayKeyOf`.

| Kept apart | How |
|---|---|
| missing vs zero | no record means no event; `quran.read: 0` stored on purpose is value 0; `dayFacts` returns `null` for unknown |
| exposure vs consumption | one shared rule, `HayatiExplore.libraryState(rec, item)` in `js/explore-engine.js`, which Explore itself now uses for what is known (`exKnown`) and what is «in progress» (`exGoing`). The projection passes the item when `items(id)` finds it (the app passes Explore's own `exLookup`), so item types count: an article needs 85% read for 40% of its estimated time, a video 80% watched, a question an answer; a short fact, hadith, dhikr or ayah seen whole is consumed; a Today preview (`e:1`) is an exposure. Without the item the record's own fields decide: a `c` written by 3.2 rules (`cv: 2`) is trusted, an older `c` only for a card seen whole. Tests compare real content items and the records the app's own writers produce, legacy records included |
| planned vs recorded | open tasks, unfinished priorities and the chosen intention (dated the next day) are `planned` |
| feelings vs records | `feel` and the old 1–5 mood are `feeling` events, never in activity totals |
| year goals | `goalProgress(snapshot, year, {ayahs, to})` gives the number the Goals card shows (`goalValue` in `js/app.js`): Quran pages read in the year, khatmas (pages / 604), memorised ayahs (each surah capped at its length; without the ayah table it is `null`, never a wrong total), course lessons in the year, fasting days, or the goal's own `val` for manual goals. The optional `to` (a day key, added in Phase 3B) leaves out records dated after it, for a figure "up to today"; memorised ayahs have no dates and stay the current total |
| double counting | ids are unique per record, `events()` drops repeats, the same transaction twice in a month counts once, a role's commitments count once (roles only link to goals) |
| lesson area | lesson events (`lesson:<course>:<day>:<n>`, one per log entry, so two lessons on one day are two events) carry `meta.cat`: `deen`, `work` or `""`. Added in Phase 3B.3 for the Learning dashboard (docs/phase-3b/finance-learning.md); no stored data changes |

Weeks run Saturday to Friday (the app's `weekStart`); Cairo days come from `Intl` with the Africa/Cairo zone, summer time included. Every call reads the current snapshot, so edits and deletions show up on the next call. Old backups (missing collections, nulls, bad dates) are skipped without throwing. In 3A only the pause's factual lines and question ranking read it. 3B and 3C can build on it without a new store.

### 2.3 Emotional Response Engine

- **Content.** `reflection.json` holds 126 responses, 21 per mood, in Arabic (Egyptian, matching the app) and English.
  - Fields: `id`, `mood`, `theme`, `illus`, `title {ar,en}`, `body {ar,en}`, optional `ref`.
  - Themes: gratitude, patience, hope, tranquility, trust, rest, self-compassion, perspective, small-steps.
  - `taglines`: one short original line per theme («النعم الصغيرة بتفرق 🤍», «الراحة جزء من الطريق 🌿», …), shown under a response that has no reference. A test checks there is one per theme and that none quotes or attributes.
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

- **Context.** It takes `ctx = {date, feel, facts, roles, interests, noWork, moments, keep, history}`. The facts come from `HayatiData.dayFacts` (with Explore's item lookup), the roles from the stored roles' tags, the interests from Explore, `moments` from this pause, `keep` from a saved pause being edited, and the history from up to 14 earlier days.
- **Content.** 19 moment questions and 13 intention questions; every mood has at least 5 and 4, of which at least 3 of each need no record (hard: 7 and 4, tired: 7 and 6). A question may carry:
  - `cues`: the parts of a day it fits best: `worship`, `learning`, `work`, `people`, `health` (a record of that kind that day), `did` (any record that day), `moments` (moments chosen in this pause);
  - `needs`: what it assumes, so it is never asked without it. «من اللي عملته النهارده…» and «حتى في يوم زي ده، إيه اللي قدرت تعمله؟» need a record that day; «إيه حاجة من النهارده حابب تكمّلها بكرة؟» needs a chosen moment.
- **Choosing the questions.** Among the questions written for the mood (or the neutral ones):
  - a recorded activity scores 3 (`did` 2, it is vaguer), a matching role or interest 1 (it says what the person cares about, never that something happened), anything else 0;
  - the best-scoring questions are kept, minus any asked in the last two days when another one fits;
  - one of them is picked by a hash of date, mood and question type, so the same day always gives the same question;
  - when a saved pause is edited, its answers stay under the questions they were given to (`mq`, `nq`).

  So a day with recorded Quran or prayers gets a question about peace or calm, a day with lessons one about what was useful, a day with tasks one about what went well, and tomorrow's question follows the moments just chosen. A test runs three weeks per mood, with and without records, and checks that no moment question comes back within two days and no intention question on the next day.
- **Ranking.** Options are ranked by:
  - what was recorded that day (Quran pages, prayers, lessons or finished Explore items, tasks/wins/priorities, workout or rest day, check-ins);
  - roles (worshipper, learner, worker, family, friend, community) and interests;
  - the mood (rest comes first on hard or tired days);
  - for tomorrow, the moments chosen today (Quran or prayer → Quran, family → family, friends or helping → reaching out, learning → learning, health → health, rest → rest);
  - and, lightly, earlier choices.

  The `noWork` setting pushes work down. The six best moments are shown, plus any moment already chosen.
- **Categories.** Worship, gratitude, learning, relationships, work, health, rest, growth and general all appear among the options and questions.
- **Edge cases.** With no data at all, it still returns neutral questions and the core options. Interests can choose a question and change the order; no option is hidden or added because of them.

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

Screenshots (updated in the fourth pass, section 6) are in [`screens/`](screens/). They use synthetic data at 17:30 Cairo; each phone strip shows welcome, the mood with its response, moments, intention, review and done:
- `1-ar-light-390.png`, `2-ar-dark-390.png` and `3-en-light-390.png`: a 390×844 phone in each language and theme;
- `4-ar-light-1280.png`: the centred dialog on a 1280 px desktop;
- `5-today-entry.png`: the Muhasabah card's entry row, before a pause (light) and after one (dark).
- `6-response-scenes.png`: the twelve response scenes (two per mood) in light and dark, top of each card.

**Deliberate differences from the reference:**

1. **Arrows follow the reading direction.** In Arabic, forward arrows point left and Back points right. The reference's primary buttons show → in an Arabic layout.
2. **Skip on every question.** The reference shows only «التالي». The brief makes every question skippable, so «تخطي» sits beside it on one line.
3. **✕ on every step.** The reference shows ✕ only on the welcome, and a forward arrow at the top on later steps. Closing is always safe because the answers are kept. There is one way forward: «التالي» in the footer.
4. **Copy follows the brief.** For example «ابدأ الوقفة» and «تقدّر اللحظات الجميلة», where the reference has «ابدأ الآن» and «تقدر اللحظات الإيجابية».
5. **More on the moments screen.** It has factual lines from the records above the options, plus «مش فاكر حاجة معينة». On a 390×844 phone the last options and the note need a short scroll; the buttons stay fixed.
6. **Emoji and fonts come from the device.** Emoji use the device's own font (Segoe, Noto, Apple), so they don't look like the reference's 3D emoji. Text uses the app's IBM Plex Sans Arabic.
7. **Pictures are flat local SVG,** not photos. The welcome shows books, a cup and a plant; the review a mosque at sunset; each mood has two scenes for its response (sun, blossom, leaves, water drop, path, tea cup, moon, clouds, a lit house, a lantern, sunrise, sparkles), each on a soft disc in the mood's colour with small gold sparkles, in the style of the owner's mock-up of the tired card (moon, cloud, sparkles).

## 4. Tests

- **`tests/e2e/projections.js`** (18, node): weeks Saturday to Friday across month and year ends; month and leap-year lengths; incomplete, complete and future ranges; Cairo days in winter and summer time; missing vs zero; stable ids and deduplication; roles not double-counted; exposure vs consumption without items, matched record by record with `HayatiExplore.libraryState`; exposure vs consumption with real content items (article, video, short and long fact, quiz, flashcard, true/false, hadith) and the records the app writes for them, legacy records included; planned vs recorded; feelings vs records; edits and deletions; old and broken backups; range filters; manual goals; automatic goals for every metric against the app's formula; the populated fixture day by day.
- **`tests/e2e/reflect.js`** (33: 7 content checks in node, 26 in the browser):
  - content: at least 20 responses per mood in both languages, ids, themes, pictures; no invented quotations; every reference resolves and every hadith is graded authentic; questions for every mood, at least 5 moment and 4 intention questions each, with known cues and needs; a closing line for every theme; offline cache entries and the version bump;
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
  - the facts match the app's own numbers;
  - the regressions of section 6: year goals equal the Goals card on the populated fixture; Explore consumption in the running app (real items, the app's own writers, Explore's known set and «in progress» list); the response id stored at once and kept across an immediate reload; chosen moments kept when the ranking changed; every saved answer visible and editable under its own question; records and interests choosing the question and moments choosing tomorrow's; no repeats and real variety; the response card's layout; no empty gap on welcome, review and done; small phones.
- **Updated:** `phase5.js` (Quick record «تأمل» now goes through the pause) and `phase6.js` (the reflection's failed save moved to `reflect.js`).
- `tools/test-all.mjs` maps the new files to their suites.
- `phase8.js`, fixed in passing: its update test assumed the Now card is always drawn, which stopped being true in .26 (no filler suggestion), so it depended on the hour. It failed on main too. It now checks the card against the engine's own answer.

The results of each run are in the PR.

## 5. Known limitations

- **Not tried on a real phone.** All screenshots and tests are headless Chrome.
- **Device emoji.** Emoji look different on each platform.
- **Scrolling on small phones.** On a 360×740 phone the moments list needs a scroll to reach the note. The response card is taller than before: after choosing a mood the sheet scrolls so the card is in view, and the mood tiles move up (they are still one scroll away; the buttons stay fixed).
- **Item types need the item.** The pause reads Explore records with whatever Explore has loaded (`exLookup`): Today's featured items always, the full catalogue once Explore was opened. A record whose item is not loaded is judged by its own fields, exactly as Explore judges it in that state.
- **References in Arabic only.** Quran and hadith references are shown in Arabic in both languages; the app has no hadith translation dataset.
- **Old scale and charts unchanged.** The 1–5 mood and energy scale and their charts stay as they were. The new feelings are deliberately not mapped to numbers or charted.
- **Drafts on the device only.** A draft lives in this device's storage and is not in backups, by design. It is dropped after saving, and only the last 5 days are kept.
- **Projections not yet used widely.** They are in place but used only by the pause; 3B and 3C will reuse them.

## 6. Second round: the review of PR #15 (version .28)

Each finding got a test first. The data and reflection tests were run on the old code and failed; the visual ones were checked against the previous commit (10606cd) in a separate worktree.

| Finding | Test that reproduced it (before → after) | Fix |
|---|---|---|
| `goalProgress()` returned the goal's own `val` for every metric | node: automatic metrics gave `[3, null, null, null, null]` instead of the app's numbers; browser: every goal on the populated fixture vs `goalValue` | it now computes pages, khatmas, memorised ayahs, lessons and fasts with the app's formula; `auto` says which goals are measured |
| two copies of the consumption rule; records judged without their item | node: the new test stopped at the missing shared rule; the same records run through the old projection gave an article read to 92% in a tenth of its time «consumed», a video watched to 85% «started», a short fact seen whole an «exposure», an opened long fact «started» and a long fact with a legacy `c` «consumed», all five wrong; browser: the running app's records vs `exKnown` and `exGoing` | `HayatiExplore.libraryState` is the one rule; Explore, the projection and the pause use it, with the item when it is loaded |
| the response id reached the draft only on the next action | browser: draft had the mood but not `msgs`; a reload picked a second response | the response is picked before the draft is written |
| a chosen moment vanished when the ranking moved | browser: a draft with «وقت مع صحابي» and «اهتميت بصحتي» showed neither | chosen moments are always in the list |
| an edited pause showed its answers under another question | browser: the moments step asked today's question, not the saved `mq` | `keep` holds the saved `mq` and `nq` while editing |
| questions ignored records and interests; tomorrow's ignored the moments | browser: per mood and kind of record over ten days, and per moment | `cues` and `needs` on the questions, the scoring above, and the moments' boost on tomorrow's options |
| few questions for hard and tired days | node: joy had 3 moment questions, hard and tired 2, hard 1 intention question | 11 moment and 8 intention questions added (hard and tired: 7 moment questions each, 4 and 6 intention questions) |
| small response card | browser: title 16.5 px, side picture 64 px | centred card: 150 px scene, 23 px title, 16.5 px words at 1.95 line height, a divider and the theme's closing line |
| empty space on welcome, review and done | browser: 136 px empty above the buttons on the welcome at 390×844 | the free height goes to the welcome's band and the review's sky; done is centred and recalls the feeling and tomorrow's step |
| small screens | browser at 320×568 and 360×640: buttons on screen, response in view, nothing wider than the screen | a guard, not a reproduction: the old version passed it too. Mood tiles are 92 px on screens under 760 px tall |

**Fourth visual pass.** Screenshots at 360/390/412/820/1280 in Arabic and English, light and dark, after these changes, with the same automatic checks (page errors, horizontal overflow, targets under 44 px, clipped labels), plus a sheet of all twelve response scenes in both themes. The images in `screens/` were taken again.

Not changed in this round: the architecture, the stored shape (the fields are the same; `settings.reflectSeen` and the draft are unchanged), Phase 3B and 3C, notifications.

## 7. Bookmarks are not sightings (version .29)

Asked for before merging: saving an item without reading it must not count as exposure, consumption or known knowledge, and seeing a saved item later must upgrade its history.

**What was wrong.** Since 3.0 the ☆ handler (`ex-save`) wrote `st: cur.st || "seen"`. The sighting check (`libSeenQuiet`) left every existing record alone except a preview. Measured on 86131e6 through the real button, at 390×844 with the populated fixture:

- A short fact opened by its direct link and saved at once was stored as `{f, v: 0, s: true, st: "seen", l}`. `libraryState` called it «consumed» and its knowledge was in `exKnown()`. The same happens to every hadith, dhikr and ayah, since each shows whole on its card.
- The last card of an Explore set, a quiz that had never been on screen, got the same record. That made it an «exposure», and the pipeline answered `already-seen`, so the item would never be recommended.
- Once the card was on screen the record did not change, because it already existed.
- The new browser test failed on the old code at its first check (`["st"] vs []`). The engine test stopped at the missing `bookmarkOnly`.

**The fix.**

| Where | Before | Now |
|---|---|---|
| `ex-save` (js/explore.js) | `{s, st: cur.st \|\| "seen", v}` | `{s}` only. Saving a record that was really seen adds `sn` (= its `f`), so the bookmark does not hide the sighting |
| `libSeenQuiet` | an existing record was left alone, except a preview upgraded to a full sighting | a record that is only a bookmark is upgraded: `st: "seen"`, `sn` = now, then `e: 1` for a Today preview, or `c`/`k` for a card that shows the whole item. `s` and `f` (the time of the save) stay |
| `HayatiExplore.bookmarkOnly` (new, js/explore-engine.js) | none | a record with `s`, no answer, no `c`, `sn` or `x`, and no status or only a `"seen"` without `e` |
| `libraryState`, `isConsumed` | read the save's `"seen"` as a sighting | a bookmark-only record gives null and false |
| `blocked`, `score`, `explain` | read `ctx.history` directly | read it through `historyOf`, so a bookmark-only item is new: no `already-seen`, no `consumed`, the novelty bonus, «جديد عليك» |
| Explore's met set (`exExposedKeys`), Learn's «شفته» count, Today's discoveries | any record counted | a bookmark alone does not count; a saved discovery still shows on Today |
| projection (js/projections.js) | exposure dated at `f` | dated at `sn` when present, so an item saved Monday and seen Wednesday is an exposure on Wednesday |

**Older records.** Nothing is rewritten, and every bookmark stays in «محفوظ». An old saved record with `st: "seen"` counts as a sighting only with evidence of one: `e`, `c`, `x`, a stronger status or an answer. Its next sighting upgrades it like any other bookmark.

The cost is one ambiguous case. An item seen and then saved before .29, whose card had not recorded `c`, now reads as only saved. That means any item that does not show whole on its card (an article, a quiz, a video, a long fact), and a hadith, dhikr or ayah seen before 3.2 (41ec161), which is when sightings started writing `c`. Such an item can be recommended again, and it no longer adds an exposure to the projection.

Time stamps could have told the two cases apart: the old save wrote `f` and `l` in the same moment, so a later `l` suggests a sighting came first. That was not used, because unsaving and saving again also moves `l`, so it cannot tell a sighting from a second tap. When in doubt, the rule claims less than it knows rather than more.

**Storage.** `sn` is an additive optional field on `library/<id>`. It survives backups (checked in the test), and no migration is needed.

**Tests.** tests/e2e/explore.js has two new tests.

- **Browser, through the real ☆ button:**
  1. A card not yet seen: right after the save the record holds only the bookmark. It is not exposure, started or consumed; its knowledge is neither known nor met; the pipeline, ranking and «ليه ده؟» are the same as with no record; there is no projection event. Once the card stays on screen the same record becomes «seen» with `sn` and `f` unchanged. Unsaving keeps the sighting.
  2. A card seen first, then saved: `sn` equals the sighting's `f`, and the reading is unchanged.
  3. A hadith opened by its direct link and saved at once: only the bookmark. Once it is on screen it is consumed and known.
  4. A bookmark written by an older build: read as only saved, not counted by Learn, upgraded by a sighting, and `sn` kept in a backup.
  5. One of Today's discoveries, saved from its link: Today still shows it, and its preview counts as an exposure, never as read.
- **Node:** 13 kinds of record, with a short fact and an article. They cover bookmarks from this build and older ones, saved then seen, seen then saved, a preview, a report, opened and answered. For each the test checks the shared reading, the pipeline with and without the record, the projection, and the date of a sighting after the save.

**Mutation check.** Each of eight parts of the fix was undone in turn, and the new tests were run against the result. Each one failed: the save writing `"seen"` again; the sighting not upgrading a bookmark; Today hiding any record; the met set counting bookmarks; Learn counting them; the exposure dated by the save; ranking reading raw history; no `sn` when a seen item is saved.
