---
name: hayati-data-reliability
description: Use for any change to stored data, backup/restore/import, migrations, privacy or security in Hayati.
---
# Hayati data reliability, privacy and security
**Data map** localStorage `hayati-v1` (schemaVersion, settings, COLS), `hayati-dhikr-YYYY-MM-DD`, prefs `hayati-lang|mmode|qsize|reciter`; IndexedDB `hayati-photos`; safety keys `hayati-v1.pre-v2`, `hayati-v1.pre-import`, `hayati-v1.corrupt-*`. Caches hold no user data.
## Workflow for a storage change
1. Write the legacy fixture first. 2. Add migration to `MIGRATIONS`, bump `SCHEMA_VERSION`. 3. Keep the old data until the new write is verified (write, read back, compare). 4. Test interruption/quota failure and rollback. 5. Update backup (`buildBackup`) and validator (`validateBackup`) together; round-trip test including photos.
## Import rules
Treat files as hostile: size cap, schema/version check, strip `__proto__`/`constructor`/`prototype`, validate keys and data-URL images, preview counts, merge (existing wins) or replace, auto safety copy first, cancel if the copy cannot be saved, roll back if the save fails, undo.
## Privacy/security
No telemetry, no accounts, no new third-party hosts. Render user text with `esc()`. Never put real data in fixtures, screenshots or commits. Document that local storage is not encrypted and can be evicted (ask for persistent storage, remind to back up).
## Acceptance
tests/e2e/run.js passes; hostile-string render test passes; no destructive step without a verified copy.

## 3.0: library and explore preferences
New stored data: `library/<itemId>` records `{s saved, st seen|opened|progress|done, f first ms, l last ms, v visits, p reading %, a last answer, box, due, n note}` and `settings.explore` (interests, cats, tags, hidden, no, level, limit, nightLock, calm, time, intent). Both go into backups; a backup without `library` (older versions) restores with an empty library (test "library is in backups"). Status only moves forward. Clearing history keeps saved items and notes.

## 3.2: roles and consumption
- `roles/<id>` is `{name, tpl, tag, vision, order, status: active|paused|archived, links: [{k, id}], notes: [{d, t}], created, updated}`.
  - It is an additive collection: in COLS, in backups and in the generic validator, so no schema bump.
  - Links point at existing records (`ygoal`, `goal`, `task`, `course`, `path`, `act`): never copy a record into a role.
  - Deleting a role deletes only the role.
  - Renderers skip non-object records and unknown link kinds (test "storage, backup, hostile and broken records" in tests/e2e/roles.js).
- Weekly role priorities: `reviews/<weekStart>.roles[roleId]` (text, at most 600 characters).
- Library records gain `c` (first consumed, ms) and `k` (knowledge keys at that time). An old record without them is read through `isConsumed` from its status.
- Settings keys: `rolesToday` (ids, or unset = first three active), `rolesWeekly`, `rolesSkip`, `dailyPick` ({d, section: index}) and `dailySeen` ({section: [indexes]}).
- Known pre-existing risk, not changed in 3.2: `put()` saves after a 500 ms debounce and there is no flush on `pagehide`. A change made less than half a second before the tab closes can be lost.

## Quran Journey A: memorization ranges and Quran sessions (schema 3)
- `settings.quran = {v: 1, mem, at, legacy?, undo}` is the only source of truth for declared memorization. `mem` is a canonical set of global ayah numbers (`[[from, to], ...]`, js/quran-core.js); `quranWrite()` in js/app.js is its only writer, and keeps a 10-step `undo`.
- `settings.hifz` (`{surah: N}`, ayahs 1..N) is the legacy record. It is kept verbatim, never written, and read only while `settings.quran` does not exist. `S().hifz` is the per-surah count derived from `mem`.
- `MIGRATIONS[2]` and `validateBackup` convert it with `HayatiQuran.migrateSettings`. The conversion is idempotent and runs only when `settings.quran` is absent. A merge import goes per surah, and existing wins (`mergeQuran`).
- `qsessions/<id>` is an additive collection of dated sessions with exact passages, cleaned by `HayatiQuran.cleanSession`.
- `days/<k>.hifzRev` and `days/<k>.quran` are untouched legacy records. They are never converted into sessions.
- Structural metadata is generated from quran.json (`node tools/quran/build-meta.mjs`, `--check`); never type boundaries by hand.
- Details: docs/quran-journey/A-SPEC.md. Tests: tests/e2e/quran-core.js, tests/e2e/quran-journey.js.

## Quran Journey B: plans (schema 4)
- `qplans/<id>` is a collection of memorization, consolidation and revision plans, cleaned by `HayatiPlan.cleanPlan` (js/quran-plan.js) on every read and import (`skipped-plans:N`). `MIGRATIONS[3]` is the identity; the bump keeps older builds from dropping the collection.
- A plan stores configuration, the manzil `cycle` and the consolidation `queue` only. Progress is derived from the confirmed `done` of the plan's sessions (`qsessions` with `plan`, `cyc` for the manzil cycle, and `amt` for a day's amount chosen on purpose); never store a cursor.
- Writers are the `quranPlan*` functions in js/app.js: plans through `put`, sessions through `quranSessionSave`, the inventory only through `quranWrite`. Replanning, starting, confirming, pausing, ending and deleting remove or replan only today's and later sessions with nothing confirmed (`HayatiPlan.stale`, `HayatiPlan.tidy`); a session started at a chosen amount is replanned at it, never removed as a stale proposal. The consolidation queue never drops an unfinished item (at most 500; a fuller import is refused and counted).
- Details: docs/quran-journey/B-SPEC.md. Tests: tests/e2e/quran-plan.js, tests/e2e/quran-planner.js.
