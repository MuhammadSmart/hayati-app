# Quran Journey A: data foundation (specification)

Part of [the Quran Journey roadmap](ROADMAP.md). This batch has no new screen. It replaces the storage model of
memorization under the existing screens, and every current workflow keeps working.

## 1. The corpus, as checked

`quran.json` is `{basmala, src, s}`:

- `src` is "Tanzil Quran Text (Uthmani), tanzil.net, via api.alquran.cloud".
- `s` holds 114 surahs. Each surah is `{n, e, m, a, p, j, h, sj}`, and `a` (texts), `p` (page), `j` (juz) and `h`
  (rub' al-hizb, 1..240) are per-ayah arrays of equal length.

Measured on the file:

- There are 6236 ayahs in all.
- Page, juz and rub numbers never decrease and never skip, which gives 604 pages, 30 juz and 240 rub.
- Every juz starts exactly on a rub start (rub 8k+1).
- The juz starts are 1:1, 2:142, 2:253, 3:93, 4:24, 4:148, 5:82, 6:111, 7:88, 8:41, 9:93, 11:6, 12:53, 15:1, 17:1,
  18:75, 21:1, 23:1, 25:21, 27:56, 29:46, 33:31, 36:28, 39:32, 41:47, 46:1, 51:31, 58:1, 67:1 and 78:1.
- `AYAHS` and `JUZ_START` (page numbers) in `js/app.js` agree with the corpus.

The exact boundaries can therefore come from the corpus itself. `tools/quran/build-meta.mjs` writes them into
`js/quran-core.js`, and `tests/e2e/quran-core.js` checks them against `quran.json` on every run. No boundary is typed
by hand. The Quran text is not touched.

## 2. The data model before this batch, and every consumer

| Record | Shape | Meaning, precision |
| --- | --- | --- |
| `settings.hifz` | `{surah: N}` | N memorized ayahs, read as ayahs 1..N. No dates. Values are clamped on read, never validated |
| `settings.hifzCurrent` | surah number or null | The surah being memorized now |
| `settings.revDays` | 2..30 | Length of the revision rotation |
| `days/<k>.hifzRev` | `true` or absent | "I revised today". No passages |
| `days/<k>.quran` | `{read, rev, newA}` | Day totals: pages read, pages revised, new ayahs. No passages |
| `settings.readingPage`, `khatmas`, `khatmaTarget`, `quranGoal`, `quranGoalHistory` | | Reading position and khatma; independent of hifz |
| `settings.favAyahs`, prefs `hayati-reciter`, `hayati-mmode`, `hayati-qsize` | | Favourites and reader preferences |
| Cache `hayati-mushaf` | | Downloaded page images (PR #21). Not user data |

Every reader and writer of memorization:

| Where | Reads / writes | Assumes ayahs 1..N? |
| --- | --- | --- |
| `js/app.js` `S()` | copies `settings.hifz` for everyone below | |
| `js/app.js` `hifzTotal` | sum of clamped counts | no (a count) |
| `js/app.js` `viewQuran` | totals, complete surahs, Juz Amma share, the per-surah stepper list | counts only |
| `js/app.js` `revisionPlan`, `unitLabel`, `revisionCard`, `revisionTodayLine` | whole-surah units, label "(1–m)", `hifzRev` streak | **yes** (the label) |
| `js/app.js` `goalValue` (Goals card, metric `hifz`) | `hifzTotal` | no |
| `js/app.js` day score | `hifzRev` | |
| `js/shell.js` `setHifz`, actions `hifz`, `hifz-add`, `hifz-set`, `aya-hifz` | **write** `settings.hifz` | yes |
| `js/shell.js` `setQuran("newA")` (Today, Quick Add "Memorized ✓") | **writes** `days/<k>.quran.newA` and `settings.hifz[hifzCurrent]` | yes |
| `js/shell.js` `hifz-rev` | **writes** `days/<k>.hifzRev` | |
| `js/today.js` Quran card | current surah count | counts only |
| `js/pause.js` free-time cards, Quick Add `hifzNew` / `review` | pick an ayah in 1..N; the next ayah is N+1 | **yes** |
| `js/explore.js` `hifzSet` ("complete the ayah" revision) | pick an ayah in 1..N | **yes** |
| `js/roles.js` role activity `hifz` | `hifzTotal` | no |
| `js/projections.js` `goalProgress` (year goals for Reflect, Worship Insights) | `snap.settings.hifz` | no |
| `js/insights-engine.js` | goal figures; a past year's hifz goal is "no-history" | no |
| `js/record.js` | nothing (Quick Add goes through `setQuran`) | |

Weekly summaries (`reviews/`) store no hifz figure.

## 3. Representation

**A canonical ayah range set over global ayah numbers.**

- An ayah is its global number g in 1..6236, in corpus order.
- A passage set is an array of inclusive `[from, to]` pairs, kept canonical: sorted, inside 1..6236, never
  overlapping, never touching. For example `[[1,5],[6,9]]` is stored as `[[1,9]]`.

Why this representation:

- Ranges cross surah boundaries naturally, as juz, hizb, rub and pages do (juz 2 is 2:142..2:252, page 2 is 2:1..2:5).
  Per-surah maps would split every such selection.
- Union, subtraction and intersection are linear merges. Equal sets are equal arrays, so "no double counting" holds by
  construction: the count is the sum of `to - from + 1`.
- It is small. A whole hafiz is `[[1,6236]]`, and a fragmented inventory is a few dozen pairs.
- It needs no ids that could drift. Global numbers are fixed by the corpus order (Hafs, Tanzil).

Structural units resolve to sets from the generated start tables:

- surah: the cumulative ayah counts;
- page: the first ayah of each of the 604 pages;
- rub: the first ayah of each of the 240 rub;
- hizb: every fourth rub start;
- juz: every eighth rub start (checked against the corpus `j` array).

A page is the set of ayahs that start on it, which is the corpus's own page assignment.

## 4. `js/quran-core.js` (new, pure)

`js/quran-core.js` is a UMD module: `window.HayatiQuran` in the app, `require()` in node. It has no DOM, storage or
network, and never mutates its input. Every function returns a canonical set, or `[]` / `0` / `null` for invalid input.

- **Metadata**: `TOTAL`, `AYAHS`, `SURAH_START`, `PAGE_START`, `RUB_START`, `HIZB_START`, `JUZ_START`.
  - `gid(s, a)` turns surah and ayah into a global number; `sa(g)` does the reverse.
  - `unitOf(g)` gives `{s, a, page, juz, hizb, rub}`.
- **Sets**:
  - `normalize`, and `validate(x)`, which returns `{set, bad}` for untrusted input;
  - `union(...)`, `subtract`, `intersect`, `overlaps`, `contains`, `equals`, `count`, `has`.
- **Selection**: `all()`, `surah(n)`, `juz(n)`, `hizb(n)`, `rub(n)`, `page(n)`, `pages(a, b)`, `range(s1, a1, s2, a2)`.
  `select([{t: "juz", n: 30}, {t: "surah", n: 18}, {t: "pages", from: 1, to: 20}, {t: "ayahs", s: 2, a: 255, a2: 257},
  ...])` is the union of any mix. Non-consecutive juz are simply several items.
- **Coverage**: `coverage(set, "juz" | "hizb" | "rub" | "surah" | "page")` gives, per unit,
  `{n, total, have, state: "full" | "partial" | "none"}`. It is exact, because it is the intersection with the unit's
  own ayah set.
- **Per surah**: `perSurah(set)` (`{surah: count}`), `surahParts(set, s)` (local ayah ranges),
  `surahAyahs(set, s)`, `nextAyah(set, s)`.
- **The old surah-level controls, on sets**: `addNext(set, s, n)`, `removeLast(set, s, n)`, `setPrefix(set, s, n)`.
- **Legacy and settings**: `fromLegacy(hifz)`, `inventory(settings)`, `migrateSettings(settings, at)`,
  `cleanQuran(q)`, `mergeQuran(curSettings, impSettings, at)`.
- **Sessions**: `cleanSession(rec, id)`, and the enumerations `KINDS`, `STATUS`, `FEEDBACK`, `MARK_TAGS`.

## 5. Schema (SCHEMA_VERSION 2 → 3)

### `settings.quran`: declared memorization, the only source of truth

```
{ v: 1,
  mem: [[from, to], ...],      // canonical set of global ayah numbers
  at: "2026-12-07T10:00:00.000Z",  // last change of mem
  legacy?: { from: "settings.hifz", precision: "surah-prefix-count", at: "<when it was converted>" },
  undo: [ { at, mem }, ... ] }  // up to 10 earlier inventories, newest first
```

`mem` is *declared* memorization: what the person says they hold. It says nothing about when a passage was revised,
or how confident the person is; those belong to sessions (below) and to later batches.

### `settings.hifz`: legacy, kept verbatim, no longer written

`settings.hifz` keeps exactly what the person had. Its precision is recorded in `settings.quran.legacy`:

- **What it means**: N is ayahs 1..N of the surah.
- **What it does not hold**: dates.

Once `settings.quran` exists, nothing reads `settings.hifz` as a source, and nothing writes it. That leaves one
writable source.

`S().hifz`, which every existing consumer reads, is now the per-surah count derived from `settings.quran.mem`. It is
memoised on the stored objects. For legacy data the counts are the old ones, clamped to the surah length.

### `qsessions/<id>`: dated session records (new additive collection)

```
{ v: 1, id, day: "YYYY-MM-DD",
  kind: "new" | "consolidate" | "revise" | "read" | "recite",
  ranges: [[from, to], ...],   // the passage the session was about (canonical, not empty)
  done:   [[from, to], ...],   // the passages actually confirmed (always inside ranges)
  status: "planned" | "partial" | "done" | "skipped",
  fb?:    "solid" | "firm-up" | "again",   // متمكن من المقدار / يحتاج تثبيت / أحتاج مراجعته مرة أخرى
  by?:    "self" | "teacher",
  marks?: [{ r: [[from, to]], tag: "forgot" | "similar" | "link" | "teacher", t?: "<= 300 chars" }],  // ≤ 50
  note?:  "<= 600 chars", plan?: "<plan id, B>", min?: minutes 0..600,
  at: <created ms>, l: <last change ms> }
```

`cleanSession` keeps a record consistent. It reads stored and imported records, so it never trusts the stored status:

- `done` is cut to `ranges`. A missing or broken `done` confirms nothing, the same as an explicit `[]`.
- The status is derived from `done`: `done` when it covers all of `ranges`, `partial` when it covers some, `planned`
  when it is empty.
- A stored status never confirms a passage. A record that says `done` with 5 of 20 ayahs confirmed is `partial` with
  those 5.
- `skipped` is kept only while nothing is confirmed. A `skipped` record with confirmed passages is `partial` (or
  `done`), and the passages are kept.

The shorthand "status `done` with no `done` list means every passage was confirmed" exists only at the trusted write,
`quranSessionSave` in js/app.js. An explicit `done: []` is not covered by it.

The id never changes. A record is dropped when its kind is unknown, it has no passage, or its day is not a real
calendar day (`2026-02-31` is dropped; leap days follow the Gregorian rule, so `2028-02-29` is kept and `2100-02-29`
is not).

Sessions are independent of the inventory. Completing a `new` session does not add to `settings.quran.mem`, and
revising a passage ten times adds nothing to coverage. B decides how a confirmed new passage is offered to the
inventory. No screen creates sessions in A. `quranSessionSave`, `quranSessionDelete` and `quranSessionsOn` (js/app.js)
and `HayatiData.quranSessions` (js/projections.js) are the API for B to D.

### Legacy records that stay as they are

| Record | Precision label (`HayatiQuran.PRECISION`) | Kept, converted? |
| --- | --- | --- |
| `settings.hifz` | `surah-prefix-count` | kept; converted once into `settings.quran.mem` |
| `days/<k>.hifzRev` | `day-flag`: a revision happened, which passages is unknown | kept; **never** converted into sessions |
| `days/<k>.quran.newA`, `.rev`, `.read` | `day-total`: amounts, no passages | kept; unchanged writers |

## 6. Migration

`HayatiQuran.migrateSettings(settings, at)`:

- When `settings.quran` is absent and `settings.hifz` has at least one valid entry, it returns a copy with
  `settings.quran = {v: 1, mem: fromLegacy(hifz), at, legacy: {...}, undo: []}`.
- Otherwise it returns the same object.

`fromLegacy` rules:

- A key must be an integer from 1 to 114.
- A value is read as a number, floored, and clamped to 0..surah length.
- Non-numbers are ignored.
- Keys "2" and "02" are the same surah, so nothing is counted twice.

The migration runs in four places:

1. **Local load and another tab's save** (`startLocal`, `adoptText` → `migrateData`). `MIGRATIONS[2]` runs it on data
   saved with schema 1 or 2.
2. **Import** (`validateBackup`). The imported settings go through it, so a backup from any earlier version arrives
   in the new shape. In merge mode, `mergeQuran` merges the two inventories surah by surah: for a surah the device
   already has, the device's passages stay; a surah it does not have comes from the backup. This is the existing
   "existing wins" rule of `fillMissing`, applied per surah, so two legacy datasets merge exactly as before.
3. **Read time** (`inventory(settings)`). Without a valid `settings.quran`, the inventory is derived from
   `settings.hifz`. This covers the db mode, which has no schema step, and data written while `settings.quran` did
   not exist yet.
4. **First write**. The single writer always stores a full `settings.quran`.

Why this is safe:

- **Idempotent.** It never runs when `settings.quran` exists, and running it twice gives the same `mem`.
- **Reload and repeated initialization.** It is a pure function of stored data.
- **Interrupted persistence.** Nothing is deleted. `settings.hifz` stays, so a save that never lands leaves the old
  data, and the next load converts it again to the same `mem`.
- **No loss or inflation.** The unique count after conversion equals the old `hifzTotal`, for every valid record
  (tested, including over-long, fractional, negative, string and duplicate keys).

## 7. One writer

`quranWrite(fn)` in js/app.js is the only place that writes `settings.quran`:

1. It reads the current inventory and applies `fn`.
2. It normalizes the result and does nothing if it is unchanged.
3. It pushes the previous inventory onto `undo` (ten at most) and saves.

`quranUndo()` restores the newest undo entry. It reads the list through `cleanQuran`, which keeps only whole snapshots
(section 9), so it never restores a broken one.

The existing controls now call it:

| Control | Before | Now (identical for ayahs-1..N data) |
| --- | --- | --- |
| Surah stepper ±1, "+5" | count ± d | `+d` adds the first d ayahs not yet held; `−d` removes the last d held |
| "Whole surah" / "Reset" | count = length / 0 | add / remove the whole surah |
| Mushaf "Memorized up to here" (s:a) | count = a | the surah becomes exactly ayahs 1..a (the same meaning, including going down) |
| Today and Quick Add "new ayahs" ± | `newA` ± and count ± | `newA` ± unchanged; the current surah gets `+n` / `−n` as above |

Readers that picked "an ayah in 1..N" (Pause cards, Quick Add, Explore's hifz revision) now pick from the ayahs
actually held. For ayahs-1..N data the random pick is the same: same list, same seed, same order. "The next ayah to
memorize" is the first ayah of the current surah not yet held, which is N+1 for legacy data. The revision schedule
labels a partial surah by its real parts, for example "البقرة (1–20، 255–257)". For legacy data that is "(1–m)" as
before. The schedule itself (whole-surah units, calendar rotation, the `hifzRev` flag) is unchanged until B.

## 8. Projections and history

- **Year goals.** `HayatiData.goalProgress` reads a canonical `settings.quran` exactly (the count of `mem`, no table
  needed). Legacy snapshots go through the old path, which still returns null without the ayah table. The number is
  "current declared memorization", as before. A past year's hifz goal stays "no-history". The app still keeps no
  history of the inventory, and A does not invent one.
- **Session records.** `HayatiData.quranSessions(snap, {from, to, kind})` returns them validated and sorted. They are
  deliberately **not** added to `HayatiData.events` in A: Worship Insights counts every worship event towards
  "recorded days", so adding them would change today's insights. D integrates them.
- **History stays put.** Changing the inventory changes no past figure. Day totals and `hifzRev` are untouched, and
  no analytic reads the inventory for a past date.

## 9. Backup and import

- **Backups** carry `settings.quran` and `qsessions` with everything else. `qsessions` is in `COLS`.
- **`validateBackup`** cleans untrusted input:
  - `settings.quran` through `cleanQuran`: bad pairs are dropped and counted (warning `skipped-ranges:N`), and an
    unusable value is removed (warning `skipped-quran`);
  - an undo snapshot is kept only when it is whole: an array of valid pairs. An explicit `[]` is a real earlier
    state and is kept. A snapshot that is not an array, or has any bad pair, is dropped and counts once in
    `skipped-ranges:N`, because undoing to it would replace the inventory with less than was stored;
  - every `qsessions` record through `cleanSession` (warning `skipped-sessions:N`).
- **Merge** keeps a session the device already has (same id). **Replace** takes the backup's.
- **Undo import** restores the earlier inventory and sessions with the rest of the snapshot.
- **A backup from schema 3** is refused by older app versions ("newer version"), as for every schema bump.

## 10. Decisions

1. **Global ayah numbers, not `{surah, ayah}` pairs**, so cross-surah units stay one range (section 3).
2. **Metadata generated from the corpus and tested against it**, never typed. `AYAHS` and `JUZ_START` in app.js stay
   for the existing code, and the test checks that they agree.
3. **The inventory lives in `settings`**, not in a collection. It is one small document, saved atomically with the
   settings, and backed up and synced like `hifz` was.
4. **`settings.hifz` is frozen, not mirrored.**
   - A mirror would be a second copy that old code could write.
   - Frozen, it is the legacy record exactly as the person left it.
   - Readers get the derived counts through `S()`.
5. **The schema bump** (AGENTS.md rule 1) makes an older build refuse to load and save over the new shape, instead of
   writing `settings.hifz` that the new build would ignore.
6. **Merge is per surah, existing wins.** It reproduces the old merge for old data and never inflates.
7. **"Memorized up to here" keeps its meaning** (the surah becomes 1..a, also downwards). Undo is the safety net.
   Range editing is a C screen.
8. **Sessions are a collection, separate from the inventory and from the day totals.** Nothing derives one from the
   other, and A writes no session.
9. **The educational defaults are not set in A.** The research is a B gate (see the roadmap).

## 11. Known limitations

- **No screens.** There is no screen to declare a juz, a page range or a non-ayah-1 passage yet (C), and no screen
  for undo or sessions. Batch A ships the API and the tests.
- **The revision schedule** is still the whole-surah calendar rotation with the daily `hifzRev` flag, until B.
- **No inventory history.** The app keeps no dated history of the inventory, so a past year's hifz goal stays
  unavailable.
- **Older open tabs.** A tab still running an older build when this version lands can save once over the new data.
  That is the existing cross-tab rule for any schema change: its own settings document wins. The next load converts
  its `settings.hifz` again, and nothing older is lost. This was not changed in A.
- **db mode** (the Claude storage path) has no schema step. It relies on the read-time derivation and the first
  write. The same build reads both shapes.
- **Page sets** use the corpus page of each ayah's start. An ayah that runs over a page break belongs to the page
  where it starts.

## 12. Tests

- **`tests/e2e/quran-core.js`** (node, new). It covers:
  - the metadata against `quran.json`, and the app constants;
  - every juz, hizb and rub start, the first and last pages and the last partial portions;
  - set algebra properties on random sets (union, subtract and intersect against a brute-force bitmap);
  - selection without double counting (juz 30 + surah 78 + Juz Amma pages);
  - coverage states;
  - legacy conversion (no loss, no inflation, odd values);
  - the surah-level controls;
  - session cleaning, including a stored `done` with only some passages confirmed, and days that are not calendar days;
  - settings migration idempotence;
  - per-surah merge;
  - import validation of hostile shapes, including undo snapshots that are not whole.
- **`tests/e2e/quran-journey.js`** (browser, new). It covers:
  - a legacy v2 store loading as v3 with `settings.hifz` untouched;
  - the same total on the Quran page, Today and the Goals card (the roles card reads the same `hifzTotal(S().hifz)`);
  - repeated loads and cross-tab adoption;
  - an interrupted save;
  - the existing controls writing only `settings.quran`, with undo;
  - non-ayah-1 passages in Pause, Explore and the revision labels;
  - backup round trip with sessions and ranges, merge and replace imports, old backups, hostile imports;
  - a broken undo snapshot never replacing memorization, on import and in a stored inventory; contradictory and
    calendar-invalid sessions on import, in stored records and in the projection;
  - day totals, `hifzRev`, reading position, khatmas and favourites unchanged.
- **Existing suites updated where the schema number is asserted**: `run.js` (2 → 3).
- **Fixture**: `tests/fixtures/quran-legacy.js` (synthetic legacy v2 store).
