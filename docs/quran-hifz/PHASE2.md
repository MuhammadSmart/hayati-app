# Phase 2: derived memorisation view model + generated bounds asset

Phase 2 of the hifz view. No production UI yet; nothing here is wired into a screen.

## What was added

| Path | What it is |
| --- | --- |
| `quran-bounds.json` | Generated asset at the repo root. Ayah-level juz and page boundaries, per-surah ayah counts, per-juz ayah totals. |
| `tools/quran/build-hifz-bounds.mjs` | The only writer. `node tools/quran/build-hifz-bounds.mjs` regenerates the asset; `--check` fails unless the file on disk is byte-identical to a fresh build. |
| `js/hifz-model.js` | Pure module `HayatiHifzModel.derive({hifz, hifzCurrent, ayahs, bounds, scheduled, recordedToday})`. No DOM, no storage, no network. |
| `tools/quran/hifz-model.test.mjs` | 81 checks, run as `npm run hifz:test` and from `tools/test-all.mjs`. |

## The asset

- Measured size: **14,330 bytes** (14 KB), against ~1.5 MB for `quran.json`.
- Contents: 114 surahs, 6,236 ayahs, 19 surahs that cross a juz boundary, **662 per-surah page spans naming 604 distinct pages** (a page shared by two surahs is stored once in each surah), 135 juz spans, per-juz ayah totals. Memorising the whole Quran therefore gives exactly 604 fully memorised pages, which the tests assert.
- Shape: one record per surah (`n`, `ayahs`, `juz`, `pageSpans`), each holding `[boundary, fromAyah, toAyah]` spans. It holds numbers about surahs and no geometry of any kind. The page spans are named `pageSpans`, not `pages`, and sit inside the surah record: `tools/mobile/restricted.json` and `tests/e2e/ayah-boxes.js` treat any JSON with a top-level `pages` array of 50+ entries as the removed ayah coordinate map, and this file is not that map, so it should not be mistaken for one. Both guards are unchanged and both pass.
- Generated deterministically from `quran.json` (its per-ayah `p` and `j` arrays), which stays the only source of truth. Nothing in the asset is hand-maintained; nothing is persisted to the user's data.
- The map does not need `quran.json` to draw: the view model reads the asset for boundaries and names, and only the reading view keeps its existing lazy load of the full text.

## Offline

`sw.js` warms `quran-bounds.json` in the background with the other data files (`OPTIONAL`, next to `quran.json`), so the map works offline through the caching the app already has. No cache-version bump and no install-path change: the warm pass runs on every start and skips files already saved.

**The existing-installation limit, stated plainly.** A device that already has the old shell cache does not receive the file when the worker updates. `SHELL_CACHE` is unchanged, so the new worker installs into the same cache and its install step copies across only the optional files the old cache already held; `quran-bounds.json` was not one of them. The file arrives on the **first start after the worker updates, and only while online**, when `js/shell.js` asks the worker to warm. Between the update and that start the app has no boundaries, so the map must be built from `derive()`'s `no-bounds` state rather than from page numbers. In the Android package this does not apply: the asset is inside the package.

Measured in a browser against a real server, at this head:

| Case | Result |
| --- | --- |
| Fresh install, new worker | `hayati-shell-v178` holds 80 entries, including `quran-bounds.json`; worker active and controlling |
| Existing install, old worker (79 entries, no bounds), then the deploy | `controllerchange` fired, reload and warm ran, the same `hayati-shell-v178` cache then held 81 entries with `quran-bounds.json` present, and `quran.json` was still there |

## Tests

`npm run hifz:test` — 81 checks, all passing: empty data, partial memorisation, cross-juz surahs, scattered memorisation, page counting (including a page shared by two surahs), completed ajza, the fully memorised Quran, invalid input (negative, fractional, over-length, non-numeric) clamped and reported, the current memorisation position, and revision semantics. Page and juz totals are also re-counted independently from `quran.json` inside the test and compared to the model, so the rule is checked against a second implementation rather than against itself.

## Missing, invalid or unavailable metadata

`derive()` never throws for absent or unusable boundaries, and it never erases what the app already knows. A stored prefix of *n* ayahs **is** *n* memorised ayahs: that fact needs neither the boundary asset nor the ayah-count array, so the per-surah counts, the totals over them, the current surah and today's scheduled revision all survive without either. Only what genuinely needs the missing metadata goes `null`: the page counts, the juz placement, a surah's own length, and the completeness derived from it.

`dataState` says what could be read:

| `dataState` | When | `pages` | `juz` | `surahs[].mem` / `total` | `surahs[].state` | `totals` |
| --- | --- | --- | --- | --- | --- | --- |
| `ok` | ayah counts and all 114 boundary records | numbers | 30 rows | count / length | `none`, `partial`, `full` | all numbers |
| `no-bounds` | ayah counts, no asset | `null` | `null` | count / length | `none`, `partial`, `full` | all numbers |
| `partial-bounds` | the asset is present but unusable (truncated, a record without spans, a malformed span) | `null` | `null` | count / length | `none`, `partial`, `full` | all numbers |
| `no-counts` | no ayah counts anywhere | `null` | `null` | count / `null` | `none`, `recorded` | `totalAyahs` and `completeSurahs` `null` |

In `no-counts` the memorised counts are still real: `derive({ hifz: { 2: 50 } })` reports 50 ayahs in surah 2, `nextAyah` 51, `totals.ayahs` 50, `startedSurahs` 1, the continue position `{ kind: "continue", surah: 2, ayah: 51, juz: null }`, and today's scheduled revision with `mem: 50, total: null`. It never reports that nothing is recorded. A surah with ayahs but an unknown length has `state: "recorded"` and `complete: null`, so no caller can read it as complete or as empty.

`nextAyah` is the next ayah to memorise: `mem + 1` while any ayah remains, and **`null` for a surah whose prefix covers the whole surah**, because a complete surah has no next ayah. It is `mem + 1` even when the surah's length is unknown, since the next ayah of the surah is the same either way. A caller must treat `null` as "nothing left here" and must not add one to `mem` itself.

`pages` and `juz` are `null`, never `0`, whenever they cannot be computed, so a tile cannot show "0 pages memorised" because a file failed to load. Recovery is a plain re-derive: the same stored data with valid boundaries supplied afterwards returns the full numbers, with nothing cached or sticky, and a test pins that.

A caller must check `dataState` before showing a page count, a juz figure or a completeness claim. The per-surah counts, the continue card and the scheduled revision are safe in every state.

## Flaky suites

The full CI run at head `fa22a43` was **not** a 72/72 first-pass pass, and should not be described as one. Three suites failed on their first run under parallel load and passed on retry, unchanged by this PR: `content` (one eligibility rule: a draft, review or rejected item never appears in sets, search, Today, related items or direct links), `prayer-row` (ar/dark: tapping still logs, and undo puts the row back) and `reels` (a clip resumes where it stopped, and the embed stays a whole video). They are flaky, not fixed by this branch and not caused by it. First-run counts were 23/24, 22/24 and 24/24 across the three shards.

## Packaging

`tools/mobile/allowlist.json` gains two entries, `js/hifz-model.js` (class A, project) and `quran-bounds.json` (class B, project: generated numbers, no Quran text). `node tools/mobile/stage.mjs --profile upload` and `node tools/mobile/validate-stage.mjs --profile upload` both pass with the file staged at 14,330 bytes.

## What the Phase 3 reference implies but the current data cannot support

- The four summary tiles in the reference include **"fully memorised pages"**. That number only exists under the strict rule that every ayah of every surah on a page sits inside that surah's memorised prefix. A page shared by two surahs counts only when both surahs are complete up to their part of it, and a page that a surah straddles counts only when the memorisation reaches through it. The model implements exactly that rule and the tests pin it, but the tile's wording should not read as "pages you have read": it is a derived count, and scattered memorisation can leave a page at 99% and uncounted.
- The reference also suggests **per-surah revision state**. The app records only what is scheduled for today (`revisionPlan`/`revisionFor`) plus one daily completion flag (`days[k].hifzRev`). It cannot establish that an individual surah was reviewed, so the UI must keep the two apart: scheduled revision versus a day recorded as done. The view model returns `revision.perSurahCompletionKnown: false` for that reason.
