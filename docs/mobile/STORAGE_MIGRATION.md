# Data reliability and migration

The rule this document serves, from `AGENTS.md` rule 1 and from the owner's brief §7: never lose user
data. No source record may be deleted before a successful, verified migration. The acceptance
criterion in §9 is written so that a reviewer can falsify it.

Written against `main` = `21224ac` (`2026-12-09.10`). Every storage claim below was read from the
code on that commit.

## 1. The problem mobile creates

On Android, a WebView inside an app and the Chrome browser are different storage partitions. The app's
data in Chrome (localStorage `hayati-v1`, IndexedDB `hayati-photos`, the `hayati-dhikr-*` counters and
the `hayati-*` preferences) is not visible to the installed app, and the installed app's data is not
visible to Chrome. There is no API that shares one origin's storage between the two, and there is no
plan here to introduce one: a shared store on Android means either shared external storage or a
backend, and both are worse than the problem.

So "migration" in Hayati means: the person exports a backup from the web app and imports it into the
installed app, and the import is safe enough that a failure costs nothing.

That machinery already exists and is already tested. The mobile work is to make it the only door, to
make it verifiable, and to make the first-run experience of the app point at it.

## 2. Complete data map

| Where | Key or store | Shape | Written by | In backup |
|---|---|---|---|---|
| localStorage | `hayati-v1` | `{schemaVersion, settings, days, tasks, wins, goals, money, reviews, courses, contacts, events, debts, ygoals, library, games, roles, qsessions, qplans}` | `saveLocal()` `js/app.js:269`, `put()` `js/app.js:208` | yes, per collection |
| localStorage | `hayati-dhikr-YYYY-MM-DD` | `{counterIndex: number}` | `saveDhikr()` `js/app.js:1818` | yes, as `dhikr` |
| localStorage | `hayati-lang`, `hayati-mmode`, `hayati-qsize`, `hayati-reciter`, `hayati-insights` | strings | settings UI | yes, as `prefs` (each value validated in `validateBackup`) |
| localStorage | `hayati-content-lkg` | last known good content manifest | `js/content-store.js` | no, and it should not be: it is a cache pointer, not a record |
| localStorage | `hayati-v1.pre-import` | safety snapshot taken before an import | `applyImport()` `js/app.js:378` | no |
| localStorage | `hayati-v1.pre-v2` | the pre-schema-version copy of a v1 store | `startLocal()` `js/app.js:293` | no |
| localStorage | `hayati-v1.corrupt-<ts>` | an unparseable store, kept verbatim | `startLocal()` `js/app.js:285` | no, but downloadable from the banner |
| localStorage | `hayati-wakfa-draft` | pause drafts by day | `js/app.js:80` | no |
| localStorage | `hayati-recover` (session) | mixed-build guard flag | `index.html` inline script | no |
| IndexedDB | `hayati-photos` / store `photos` | `{YYYY-MM-DD: data URL}` | `idbPut()` `js/app.js:854`, `idbWrite()` `js/app.js:310` | yes, as `photos` |
| Cache Storage | `hayati-shell-v98`, `hayati-mushaf`, `hayati-fonts`, `hayati-content`, `hayati-quran-audio` | app assets and downloaded media | `sw.js`, `js/app.js:1618` | no, and it must not be: caches hold no user data (`sw.js` header comment) |

Two properties matter for migration and are already true:

- Caches never hold user records. Deleting every cache costs downloads, never data.
- The store is versioned. `MIGRATIONS` (`js/app.js:250`) covers 1→2 (identity), 2→3
  (`HayatiQuran.migrateSettings`, hifz to canonical ranges), 3→4 (identity, plans collection).
  `migrateData()` refuses a store from a newer schema (`js/app.js:259`), and `startLocal()` then sets
  `state.noSave = true` so the app never writes over it (`js/app.js:288-291`).

## 3. Migration paths evaluated

| Path | How it would work | Verdict |
|---|---|---|
| A. Explicit export and import (file) | Web app: Settings → backup file (`buildBackup()` → JSON download). App: first run offers "I have a Hayati backup", `validateBackup` then `applyImport` | **recommended**, and it is the only path in Mobile 2 |
| B. Android share sheet hand-off | Web app shares the backup through `@capacitor/share` into the app | rejected as the primary path: it needs a share target in the app (Mobile 7) and the web app cannot share from a browser to a different app reliably |
| C. Read the browser's storage from the app | Android `run-as`/root or a WebView pointing at the Chrome profile | rejected: not possible without root, and it would be a privacy hole |
| D. A server that holds the data during the move | upload, download | rejected by ADR 0011 and by the owner's "no backend" decision |
| E. `@capacitor/preferences` as the store | key/value | rejected as the store (string-only, documented as lightweight), kept as an option for the few flags that must survive a WebView data clear |

Path A has one practical problem to design for: on the phone, the person has to get a JSON file from
Chrome into the app. Two acceptable routes: (1) the file lands in Downloads and the app picks it with
the system file picker (Storage Access Framework, no permission needed); (2) the person opens the
backup in any app that can share it and picks Hayati as the target, which needs a share intent filter
(Mobile 2, small). Route 1 needs no permission and no plugin beyond a file picker, and it is the
Mobile 2 default.

## 4. The import design

The existing import is already conservative. `applyImport()` (`js/app.js:378`):

1. writes a safety snapshot to `hayati-v1.pre-import` and cancels if that write cannot be verified
   (`snapOk` check);
2. downloads `hayati-before-import-<date>.json` as a second copy;
3. applies in memory, persists, and rolls the in-memory state back if the persist fails;
4. records what it wrote so `undoImport()` can reverse it.

`validateBackup()` (`js/app.js:330`) treats the file as hostile: it checks the format tag, refuses a
newer `schemaVersion`, strips `__proto__`, `constructor` and `prototype` (`stripBad`), validates every
day key against `/^\d{4}-\d{2}-\d{2}$/`, validates photo data URLs against
`/^data:image\/(jpeg|png|webp);base64,.../` with a 4 MB per-photo cap, and runs the Quran, session and
plan cleaners.

What Mobile 2 must add, in order of importance:

1. **A migration report shown before anything is written.** Counts per collection, the backup's
   `appVersion` and `exported` date, and every warning `validateBackup` produced. Today the counts are
   shown (`importBanner()` `js/app.js:410`), but not the backup's origin version.
2. **A content digest.** The backup gains `digest: {algorithm: "sha-256", value, covers: [...]}` over a
   canonical serialisation of the payload. On import the digest is recomputed and compared, and a
   mismatch is a hard stop with the reason shown. This is not a security boundary against a
   determined attacker (the file is the person's own), it is a corruption detector, and it is the
   piece that makes "verified" mean something.
3. **Idempotency.** A backup carries `exportId` (a UUID created at export). After a successful import
   the app stores the last imported `exportId` in `settings.lastImport`. Re-importing the same
   `exportId` with the same digest is a no-op that says so, instead of silently merging twice. This is
   the duplicate-prevention rule the brief asks for.
4. **Post-write verification.** After `saveLocal()` returns true, read the blob back, parse it, and
   compare per-collection counts and the digest of what was written. Only then clear the pending
   state and show success. Today `saveLocal()` verifies only that the string it wrote is the string it
   reads back; that is necessary but not sufficient.
5. **Keep the existing first-run import entry point and make it primary.** A first-run profile already
   gets "عندي نسخة احتياطية · استرجعها" on the setup card (`js/today.js:196`, the same `data-change="import-file"`
   handler as the Life page at `js/life.js:44,61`). In the app that control must be the first thing on
   the first screen, and no import starts without an explicit tap.
6. **Storage headroom check.** Before applying a replace import, compare the incoming size against
   `navigator.storage.estimate()` where available, and refuse with an explanation if the write is
   likely to hit the quota. The quota path already exists at the write (`js/app.js:232`), but it fires
   after the attempt.

## 5. Failure modes and what happens

| Failure | Today | Required in Mobile 2 |
|---|---|---|
| App killed mid-import | The write is a single `localStorage.setItem`; either the old value or the new one survives, never a mix. Photos are written after the blob, so a kill can leave the blob applied and photos missing | Keep the order (blob first, then photos) and add a `pendingPhotos` list so the next launch finishes or reports the gap |
| localStorage quota exceeded | `saveLocal()` returns false, `flush()` toasts "Storage is full" (`js/app.js:232`), memory is restored from storage | Same, plus a pre-flight estimate and a "remove old photos" suggestion with counts |
| Corrupted backup file | `validateBackup` returns errors, the import never starts | Same, plus the reason shown in Arabic and English, not a code |
| Backup from a newer app version | Refused (`newer-version`) | Same, plus "update the app" copy that names the version |
| Backup with a hostile payload | `stripBad` removes prototype keys; unknown keys are dropped; invalid records are counted as skipped | Same, plus the digest check, and the 200 MB cap must move from the file input into `validateBackup` so every future entry point (a share intent, a file picker) is covered. Today the cap is enforced at the `<input type=file>` handler (`js/shell.js:612`, `MAX_IMPORT_BYTES` declared at `js/app.js:246`), not in the validator |
| Duplicate import of the same file | Merges again, silently | `exportId` no-op |
| Photos larger than the cap | Skipped and counted | Same |
| Storage evicted by Android | The app shows an empty profile as if new | The app must distinguish "never had data" from "had data and lost it": keep a small marker `hayati-install-marker` in `@capacitor/preferences` (native side, not WebView) with the date of the last successful save, and if the marker is newer than the store, say plainly that the device cleared the app's storage and offer the last export |
| Rollback after a bad import | `undoImport()` restores the snapshot and reverses photo writes | Same, and it must stay available for the whole session, not only until the next import |

## 6. SQLite: evaluated and not selected

| Criterion | JSON blob (today) | SQLite |
|---|---|---|
| Migration risk now | zero, it is the current format | a full data migration plus a second schema to keep in step with `SCHEMA_VERSION` |
| Transactions | a single `setItem` is atomic per key | full |
| Query performance | whole-store load, fine at this size | better, unneeded |
| Backup format | one JSON file that already round-trips with tests | either a new format or an export step that re-creates the JSON |
| Plugin risk | none | a community plugin, native code, 16 KB page-size and API 37 compatibility to verify |
| Web parity | the web version keeps localStorage anyway | two storage implementations to test |

Decision: not selected (ADR 0005). Revisit triggers, to be measured in Mobile 2: a store above 2 MB
of JSON, a write that takes more than 100 ms on the target device, or any feature that needs a query
the current in-memory filters cannot answer.

## 7. The storage adapter

```js
HayatiPlatform.storage = {
  async read()                      // -> { text, meta } | null
  async write(text)                 // -> { ok: true } | { ok: false, reason }
  async listKeys(prefix)            // -> string[]
  async readKey(key)                // -> string | null
  async writeKey(key, value)        // -> { ok }
  async removeKey(key)              // -> { ok }
  async readPhotos()                // -> { [day]: dataUrl }
  async writePhotos(entries, remove) // -> { ok }
}
```

Contract tests (Mobile 2, run against both adapters):

1. write then read returns the exact bytes written;
2. a write that the platform rejects leaves the previous value intact;
3. `listKeys("hayati-dhikr-")` returns only dhikr keys;
4. photos round-trip byte-for-byte, and a failed photo write does not damage the blob;
5. a store written by the web adapter is readable by the native adapter after the file import, and
   the reverse;
6. every operation is idempotent when repeated.

The web adapter is the current code moved behind these functions with no behaviour change, and the
existing data-safety suite (`tests/e2e/run.js`, 12 checks: legacy load, corrupt copy, newer schema,
photo round trip, hostile import, merge and undo, rollback, safety-copy failure) must pass unchanged.

## 8. Zero-data-loss acceptance criterion

A migration from the web app to the installed app passes when all of the following hold, on a real
device, with a real export from the owner's own browser:

1. The exported file's digest is verified by the app before any write, and the app refuses a file
   whose digest does not match.
2. After import, the app reports the same counts as the export for every collection, and the counts
   are shown on screen and written to the import report the person can save.
3. A canonical re-serialisation of the imported store hashes to the same digest as the source for
   every collection the person had (order-insensitive comparison, documented in the test).
4. Every one of the person's photos is present and renders, compared one by one against the source
   list, not by count alone.
5. Re-importing the same file changes nothing and says so.
6. Killing the app during the import, at three points (before the blob write, after the blob write
   and before the photos, after the photos), leaves the app in a state that either has the old data
   or the new data, and the next launch says which.
7. After the import, the source data in the browser is still intact. Nothing in the flow deletes it,
   and the app tells the person they can keep it or clear it themselves.
8. The undo path restores the pre-import state exactly, including photos.

Measured evidence required: a screen recording or a screenshot pair per step, the import report file,
and the digest values. An emulator-only run does not satisfy this criterion, because the storage
eviction behaviour that matters is a real-device behaviour.

## 9. Test additions for Mobile 2

| Test | Layer | Proves |
|---|---|---|
| `tests/e2e/migration.js` (new) | web, Playwright | the digest, `exportId` no-op, the pre-flight size check and the report are correct, using synthetic fixtures only |
| adapter contract | Node, no browser | both adapters satisfy §7 |
| kill-and-resume | Android instrumentation or Maestro | failure modes 1 and 6 |
| storage eviction | Android, manual with `adb shell pm clear` plus a forced low-storage run | the marker logic in §5 |
| hostile file corpus | Node | 12 crafted files (prototype pollution, 5 MB string in a day key, 10,000 collections, a photo that is an `http://` URL, a `__proto__` in `settings`, a zip, an empty file, a UTF-16 file, a 300 MB file, a valid file with one broken record, a file with a future `schemaVersion`) are all refused or cleaned without a write |

Synthetic data only, never the owner's real data (`AGENTS.md` rule 6, and the data-reliability skill).
