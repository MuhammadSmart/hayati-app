# Hayati 3.2: Life Roles & Personalized Discovery

Version 2026-12-05.9, shell cache v23, content 2026-12-05.7. Built on 3.1 and video policy v2 (5e9b5d5): nothing was rebuilt, renamed or removed.

## 1. Life roles (`#roles`, js/roles.js)
- **Optional setup.** Template chips (عبد لله، أب، زوج، ابن، أخ، مهندس، طالب علم، نفسي) and "write your own". "Not now" hides the setup; it can be opened again. Nothing is created until the person picks.
- **A role** has a name, a role tag, a vision, goals with milestones, recurring commitments, linked items, "this week", reflections, content for the role, and settings (rename, pause, archive, delete). Roles can be reordered (↑ ↓), and paused and archived roles fold away.
- **No duplicate records.**
  - Goals are the existing year goals (`ygoals`, with their milestones).
  - Commitments are the existing recurring goals (`goals`, shown on the People page).
  - Tasks, courses, learning paths and trackers (prayers, Quran, adhkar, gym, fasting, hifz) are linked by id.
  - One record can belong to several roles. Deleting a role keeps everything it linked.
- **Neutral progress.**
  - The numbers shown are a goal's value against its own target, milestones done, and what was recorded this week.
  - There is no score of the person as a parent, spouse or Muslim.
  - An empty week says: "لسه مفيش تسجيلات الأسبوع ده. ده عادي، ومش معناه تقصير."
- **Weekly review.** Optional (Roles settings). Per role: what was done, goals, reflections, what is coming, and a priority for next week, saved in that week's review record.
- **Today.** A compact "My roles" card with each role's next step and a check button. It sits after the priorities and is on in the focused and balanced presets. It can be turned off and reordered in Customize Today, and the Roles page chooses which roles it shows.

## 2. Role-based personalization
- `roleTags` on items: `self, worshipper, spouse, parent, child, family, friend, worker, learner, community`. Items without the field get a cautious default from their topic, which gives half the nudge.
- Explore's filters have a role. Each role page shows three items from the same pipeline with the role as a filter, plus "More in Explore".
- **Ranking only.**
  - `roleBoost` is at most 0.8 (a strong topic preference is up to 1.2) and is 0 when the intent is "relax".
  - It runs after every eligibility stage, so it can never bring in an item outside the interests, unpublished, consumed or filtered out.
- **New content.** Family (20 items) and career (15 items), plus 5 personal-growth items.
  - Every item names its source. The sources include Gottman, Baumrind, the World Health Organization, the American Academy of Sleep Medicine, the journal *Pediatrics*, the Harvard Study of Adult Development, Holt-Lunstad, Edmondson, Ericsson, Locke & Latham and Granovetter.
  - All are `editorial-unreviewed`: AI-written, labelled as not yet checked by a person.

## 3. Semantic anti-repetition
- **One history** (`library`) for Explore, New, Videos, Today, role pages, the daily corner, Now and the calm round's clip.
- **What counts as consumed.**
  - Opened, started, progress, done, answered, or `c` set.
  - "Seen" counts only when the whole item fits on its card (hadith, dhikr, ayah, a fact of one paragraph up to 420 characters).
  - Recommending, rendering or prefetching never counts (test "prefetch consumes nothing").
- **Knowledge.**
  - Items declare `knowledge` keys, and a consumed record keeps its keys (`k`).
  - An item whose keys are all known is skipped ("known-information"). A deeper item that adds a key still shows.
  - A set never holds two items with a shared key. Without this rule, 21 of 30 seeded family sets held the four-horsemen lesson together with its own contempt quiz; with it, 0 of 30.
- **Publishing workflow.** `validate.mjs` flags similar pairs: TF-IDF within a language, lesson and check pairs, cross-language shared sources or anchors. Each pair must share a key or declare `distinctFrom`. All 61 flagged pairs were resolved by reading both items.
- **Still reachable.**
  - Consumed items stay in history, search, saved items, learning paths and spaced review.
  - The daily corner has an explicit "start again".
  - Nothing is recycled by itself: a used-up pool says how many were seen and offers more topics or the history.

## 4. Strict interest filtering
- **Interests are hard filters** on every automatic surface: sets, New, Videos, Today's picks, the daily corner, role content, Now and the calm round's clip.
- **No interests.** Explore shows the picker with "مفيش ولا موضوع مختار. اختار واحد على الأقل عشان نقدر نقترح عليك."; Today's picks show a prompt; the daily corner explains its topics.
- **Changes apply at once.** Adding or removing an interest changes the next set, and the role page offers "add this topic" chips.
- **Explicit access is unfiltered.** Search, saved items, history, direct links and learning paths work whatever the interests.

## Pipeline order (`HayatiExplore.blocked`, then `score` and `collection`)
1. publication;
2. interests and excluded topics;
3. filters (topic, role, offline, time budget, format);
4. history and knowledge;
5. role relevance;
6. context, novelty and variety.

Stages 1 to 4 are mandatory everywhere; test "pipeline order" checks which stage blocks first.

## Data
- `roles` is a new additive collection: in COLS and in backups, validated by the generic validator, no schema bump.
- Library records gain `c` and `k`.
- Settings: `rolesToday`, `rolesWeekly`, `rolesSkip`, `dailyPick`, `dailySeen`.
- Weekly role priorities: `reviews/<week>.roles`.
- Everything stays on the device. No new network requests, no telemetry.

## Tests (synthetic data only)
Full suite on the final build (2026-12-05, playwright-core with system Chrome): **161 passed, 0 failed** in 19 files, plus axe.js with 0 critical or serious nodes. `node tools/content/validate.mjs` prints `content OK`.

| File | Result | 3.2 coverage |
|---|---|---|
| roles.js (new) | 9 / 9 | Optional setup; customize, reorder, pause, archive, delete keeping links; goals, milestones and commitments reuse records (one goal, two roles); neutral progress and weekly review; Today card; role content through the pipeline; storage, backups, hostile and broken records; on-demand loading (none without roles, before the first visible screen with roles, failure and retry); axe light and dark |
| discovery.js (new) | 10 / 10 | Strict interests in the engine; pipeline order; bounded role ranking, none when relaxing; anti-repetition (consumed, known information, deeper items, never two items of one knowledge in a set); one history across sections, plus history, search and replay; prefetch consumes nothing; honest exhausted pool; no interests (prompt, picker downloads nothing, changes at once, explicit access); daily corner; publishing duplicate check |
| widgets.js | 18 / 18 | + js/widgets.js loads only when an explainer is drawn, and works |
| explore.js, content.js, videos.js | 16, 15, 10 | updated for strict interests (test profiles name their interests) |
| run, phase2 to phase9, keyboard, fonts, games | all pass | unchanged |

## Performance
**Lighthouse method.** Same as docs/evolution-3.1/PERFORMANCE_REPORT.md:
- Lighthouse 13.7 CLI, mobile preset with simulated throttling (slow 4G, 4x CPU), headless Chrome.
- `python -m http.server` on 127.0.0.1. It does not gzip, so transfers are uncompressed.
- Every run is a first visit: empty storage, no service worker.
- Five runs per route, median.
- origin/main (5e9b5d5) was served from a `git archive` copy, 3.2 from the working tree.
- 2026-12-05, same Windows 11 machine. Raw files stay in the session scratchpad.

| Route (first visit) | Version | Perf | LCP | FCP | TBT | Transfer |
|---|---|---:|---:|---:|---:|---:|
| #today | origin/main | 78 | 5869 ms (5722 to 6032) | 1522 ms | 78 ms | 833 KB |
| | **3.2** | 78 | 6016 ms (6015 to 6028) | 1511 ms | 77 ms | 834 KB |
| #explore | origin/main | 74 | 11744 ms | 1514 ms | 12 ms | 1821 KB |
| | **3.2** | **79** | **5476 ms** | 1512 ms | 13 ms | **758 KB** |
| #roles (new) | 3.2 | 78 | 5775 ms | 1512 ms | 4 ms | 806 KB |

Accessibility was 100 on every route. In this setup FCP is sometimes reported at about 4 s instead of 1.5 s (2 of 16 origin/main runs, 2 of 15 final 3.2 runs). Medians absorb it.

**What moved and why.**
- **Today, first measurement:** 3.2 at first measured LCP +0.55 s and +80 KB on Today, because js/roles.js (48 KB) loaded on every startup.
  - It now loads on demand: only with a role stored or on `#roles`, preloaded when roles exist.
  - js/widgets.js (26 KB, 3.1 explainers) now loads only when an interactive item is drawn. Removing it alone moved Today's LCP from 6.32 s to 6.01 s in a 3-run check.
- **Today now:** transfer is equal (+1 KB).
  - The 3.2 engine and Explore code (+20 KB) is offset by widgets.js.
  - featured.json gained 13 KB: 8 items for the two new topics.
  - The LCP median is 0.15 s higher. That is inside origin/main's own range, but at its top: 3.2 measured 6.02 s in every run, origin/main between 5.72 and 6.03 s.
  - Main-thread work did not grow (script evaluation 167 ms in origin/main, 151 ms in an intermediate 3.2 build that already loaded js/roles.js on demand).
- **Explore, first visit: the page waits on 1.06 MB less, LCP −6.3 s.** The interest picker no longer requests the content packages itself: with strict interests, nothing can be suggested before a topic is chosen.
  - **Caveats:**
    - The service worker still precaches every package in the background after it installs, for offline use (3.1 behaviour, unchanged). On a real first visit, the total data downloaded is therefore about the same. What improves is the page: the picker no longer waits on or competes with those downloads.
    - Lighthouse's numbers do not include the service worker's background downloads.
    - An everyday Explore visit with interests set still loads the packages, as in origin/main. It was not measured here.

**Warm start.** This measures what Lighthouse does not:
- `#today` with a populated synthetic profile;
- unthrottled, 14 runs each after a warm-up pair, alternating versions, no service worker;
- timed from navigation start to the first visible card.

| Profile | origin/main | 3.2 |
|---|---:|---:|
| without roles | 106 ms | 106 ms |
| with 5 roles | 107 ms | 136 ms |

The 29 ms with roles is loading js/roles.js after boot and drawing the roles card, which origin/main does not have. To keep every screen ranking with the roles, the first screen waits for the script; the screen drawn before the data stays hidden meanwhile, so there is no late jump.

## Screenshots (synthetic data, `screenshots/`)
> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.2/screenshots`.
- `roles-setup-390-ar.jpg`: the optional setup.
- `roles-390-ar.jpg`, `roles-390-ar-dark.jpg` and `roles-1280-ar.jpg`: the roles list, with the weekly review in the light shots.
- `role-detail-390-ar.jpg` and `role-detail-390-en.jpg`: a role with a goal, milestones, a commitment, a reflection and role content.
- `role-detail-empty-390-ar.jpg`: a new role, with the neutral empty week.
- `role-content-outside-interests-390-ar.jpg`: role content when the role's topics are outside the interests.
- `today-roles-card-390-ar.jpg`: the Today card.
- `explore-role-filter-390-ar.jpg`: an Explore set filtered to the role "أب".
- `explore-exhausted-390-ar.jpg`: every family item consumed, an honest empty state.
- `explore-no-interests-390-ar.jpg`: no interests chosen.

Fixed after looking at the screens:
- In-set knowledge repetition (a lesson and its own quiz in one set).
- A cramped goal header.
- A repeated "this week" on weekly commitments.
- Mixed Arabic and English user text running together in English mode, now isolated with `<bdi>`.
- The Today card's link style.

Limitations: KNOWN_LIMITATIONS.md.

## Additions after the first 3.2 push (2026-12-05.10)
Built on top of the live 3.2; nothing in it was replaced.
- **The weekly review covers any week.** ‹ › move back and forward, the header shows the Saturday-to-Friday range, and "this week" returns. A priority is saved against the week on screen, so last week's intention is still readable when you look back. "Coming up" is shown only for the current week, because for a past week it would list things that are already done.
- **Bidi isolation.** Task, goal, course, milestone, tracker and reflection lines in the review are wrapped in `<bdi>`, so an Arabic title inside an English sentence no longer reorders the text around it.
- **Numbers keep their order.** `.num` is `direction:ltr; unicode-bidi:isolate`, so "8 / 30" no longer displays as "30 / 8" in Arabic, where Arabic-Indic digits next to a slash reorder.
- **Wording.** "1 lesson" / "2 lessons" instead of "1 lesson(s)"; "(2 times)" instead of "(2×)"; the goal ± buttons use the same digits as the rest of the app.
- **Tests.** `tests/e2e/phase10.js` runs the thirteen behaviours the 3.2 brief named against this implementation: roles CRUD, one record for two roles, the weekly review (including another week), role ranking that never widens eligibility, strict interests, changing interests on an existing queue, consumption across every path, knowledge duplicates and real extensions, honest exhaustion, the publication and video pipeline, backup/restore, and content validation plus the offline shell.

### 2026-12-05.11: title and label in a row
A list row's title and the small label after it (cadence, due date, progress) were separated by only the inline space, about 3px. Arabic descenders in the label ran into the title's letters, and a done row's strike-through crossed the label as well. The label now carries `.meta`: `display:inline-block`, `margin-inline-start:6px`, `text-decoration:none`. Measured on the commitments, task, course, path and tracker rows at 360 and 390 in Arabic and English: no ink intersection, gap 6 to 9.5px, and the label's computed `text-decoration-line` is `none` inside a done row. Because it is an atomic inline, the label moves to its own line when it doesn't fit rather than crowding the title.
