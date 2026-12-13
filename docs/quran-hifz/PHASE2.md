# Phase 2: derived memorisation view model + generated bounds asset

Phase 2 of the hifz view. No production UI yet; nothing here is wired into a screen.

## What was added

| Path | What it is |
| --- | --- |
| `quran-bounds.json` | Generated asset at the repo root. Ayah-level juz and page boundaries, per-surah ayah counts, per-juz ayah totals. |
| `tools/quran/build-hifz-bounds.mjs` | The only writer. `node tools/quran/build-hifz-bounds.mjs` regenerates the asset; `--check` fails unless the file on disk is byte-identical to a fresh build. |
| `js/hifz-model.js` | Pure module `HayatiHifzModel.derive({hifz, hifzCurrent, ayahs, bounds, scheduled, recordedToday})`. No DOM, no storage, no network. |
| `tools/quran/hifz-model.test.mjs` | 65 checks, run as `npm run hifz:test` and from `tools/test-all.mjs`. |

## The asset

- Measured size: **14,330 bytes** (14 KB), against ~1.5 MB for `quran.json`.
- Contents: 114 surahs, 6,236 ayahs, 19 surahs that cross a juz boundary, **662 per-surah page spans naming 604 distinct pages** (a page shared by two surahs is stored once in each surah), 135 juz spans, per-juz ayah totals. Memorising the whole Quran therefore gives exactly 604 fully memorised pages, which the tests assert.
- Shape: one record per surah (`n`, `ayahs`, `juz`, `pageSpans`), each holding `[boundary, fromAyah, toAyah]` spans. It holds numbers about surahs and no geometry of any kind. The page spans are named `pageSpans`, not `pages`, and sit inside the surah record: `tools/mobile/restricted.json` and `tests/e2e/ayah-boxes.js` treat any JSON with a top-level `pages` array of 50+ entries as the removed ayah coordinate map, and this file is not that map, so it should not be mistaken for one. Both guards are unchanged and both pass.
- Generated deterministically from `quran.json` (its per-ayah `p` and `j` arrays), which stays the only source of truth. Nothing in the asset is hand-maintained; nothing is persisted to the user's data.
- The map does not need `quran.json` to draw: the view model reads the asset for boundaries and names, and only the reading view keeps its existing lazy load of the full text.

## Offline

`sw.js` warms `quran-bounds.json` in the background with the other data files (`OPTIONAL`, next to `quran.json`), so the map works offline through the caching the app already has. No cache-version bump and no install-path change: the warm pass runs on every start and skips files already saved.

## Tests

`npm run hifz:test` — 65 checks, all passing: empty data, partial memorisation, cross-juz surahs, scattered memorisation, page counting (including a page shared by two surahs), completed ajza, the fully memorised Quran, invalid input (negative, fractional, over-length, non-numeric) clamped and reported, the current memorisation position, and revision semantics. Page and juz totals are also re-counted independently from `quran.json` inside the test and compared to the model, so the rule is checked against a second implementation rather than against itself.

## Packaging

`tools/mobile/allowlist.json` gains two entries, `js/hifz-model.js` (class A, project) and `quran-bounds.json` (class B, project: generated numbers, no Quran text). `node tools/mobile/stage.mjs --profile upload` and `node tools/mobile/validate-stage.mjs --profile upload` both pass with the file staged at 14,330 bytes.

## What the Phase 3 reference implies but the current data cannot support

- The four summary tiles in the reference include **"fully memorised pages"**. That number only exists under the strict rule that every ayah of every surah on a page sits inside that surah's memorised prefix. A page shared by two surahs counts only when both surahs are complete up to their part of it, and a page that a surah straddles counts only when the memorisation reaches through it. The model implements exactly that rule and the tests pin it, but the tile's wording should not read as "pages you have read": it is a derived count, and scattered memorisation can leave a page at 99% and uncounted.
- The reference also suggests **per-surah revision state**. The app records only what is scheduled for today (`revisionPlan`/`revisionFor`) plus one daily completion flag (`days[k].hifzRev`). It cannot establish that an individual surah was reviewed, so the UI must keep the two apart: scheduled revision versus a day recorded as done. The view model returns `revision.perSurahCompletionKnown: false` for that reason.
