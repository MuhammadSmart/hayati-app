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

## Missing or partial metadata

`derive()` never throws for absent or unusable boundaries, and it never reports a number it cannot support. `dataState` says what it could read:

| `dataState` | When | `pages` | `juz` | `totals` |
| --- | --- | --- | --- | --- |
| `ok` | ayah counts and all 114 boundary records | numbers | 30 rows | numbers |
| `no-bounds` | ayah counts but no asset | `null` | `null` | numbers |
| `partial-bounds` | the asset is present but truncated, or a record has no spans | `null` | `null` | numbers |
| `no-data` | no ayah counts and no usable asset | `null` | `null` | `null` |

`pages` and `juz` are `null`, never `0`, so a tile cannot show "0 pages memorised" because a file failed to load. In `no-bounds` and `partial-bounds` the per-surah numbers are still real and `continueAt` still resolves, with `juz: null` instead of a guess.

**`no-data` is unknown, not nothing.** When neither ayah counts nor the asset can be read, the model cannot say how much of any surah is memorised, so it says so: `surahs[].mem`, `total` and `nextAyah` are `null`, `state` is `"unknown"`, `continueAt.kind` is `"unknown"` rather than `"empty"`, and scheduled revision entries carry `mem: null, total: null`. `surahs[].stored` keeps the raw stored number, so a caller can still say something is recorded without claiming a count. `derive({ hifz: { 2: 50 } })` therefore never reports "nothing recorded" for someone who has 50 ayahs: it reports `no-data` with null counts.

**A caller must check `dataState` before showing any count, surah state or continue card.** When the caller passes no ayah counts but the asset is readable, the asset's own per-surah counts stand in and the state is `ok`. All four states are pinned by tests.

## Packaging

`tools/mobile/allowlist.json` gains two entries, `js/hifz-model.js` (class A, project) and `quran-bounds.json` (class B, project: generated numbers, no Quran text). `node tools/mobile/stage.mjs --profile upload` and `node tools/mobile/validate-stage.mjs --profile upload` both pass with the file staged at 14,330 bytes.

## What the Phase 3 reference implies but the current data cannot support

- The four summary tiles in the reference include **"fully memorised pages"**. That number only exists under the strict rule that every ayah of every surah on a page sits inside that surah's memorised prefix. A page shared by two surahs counts only when both surahs are complete up to their part of it, and a page that a surah straddles counts only when the memorisation reaches through it. The model implements exactly that rule and the tests pin it, but the tile's wording should not read as "pages you have read": it is a derived count, and scattered memorisation can leave a page at 99% and uncounted.
- The reference also suggests **per-surah revision state**. The app records only what is scheduled for today (`revisionPlan`/`revisionFor`) plus one daily completion flag (`days[k].hifzRev`). It cannot establish that an individual surah was reviewed, so the UI must keep the two apart: scheduled revision versus a day recorded as done. The view model returns `revision.perSurahCompletionKnown: false` for that reason.
