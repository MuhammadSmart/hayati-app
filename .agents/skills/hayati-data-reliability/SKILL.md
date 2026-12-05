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
