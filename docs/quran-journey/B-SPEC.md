# Quran Journey B: planner (specification)

Part of [the Quran Journey roadmap](ROADMAP.md). It builds on [A](A-SPEC.md): canonical passages, the inventory and
session records. Sources and the basis of every default: [METHODOLOGY.md](METHODOLOGY.md).

B adds a planning engine and its storage. It adds **no screen**. The existing Quran screens, including the revision
card (whole-surah rotation with the daily `hifzRev` flag), are unchanged; C moves the screens onto this engine.

## 1. Scope

In B:

- a pure, deterministic planner for the three tracks:
  - sabaq (الحفظ الجديد), new memorization;
  - sabqi (ربط المحفوظ الحديث), consolidation of recent memorization;
  - manzil (مراجعة المحفوظ القديم), revision of older memorization;
- material by surah, juz, hizb, rub, page, arbitrary ayah ranges, or any mix;
- planning by daily quantity, by target end date, and by available time (labelled estimates);
- weekdays, rest days and days off;
- several plans at once, with overlap detection and the combined daily load;
- partial completion, resuming, pausing, lighter days, extra sessions, and recovery after missed days;
- replanning with a preview, never rewriting history;
- a consolidation queue with configurable intervals, and suggestions from self-reported feedback;
- plans stored as records, backed up, imported, migrated and kept offline like every other collection.

Not in B: screens (C), the 30-juz map (C), reminders and Zād al-Hāfiz (D), any change to Reels or to the AI
automation.

## 2. Architecture

```
js/quran-core.js   (A, pure)  passages, units, set algebra, cleanSession
        │
js/quran-plan.js   (B, pure)  HayatiPlan: plans, forecast, checks, preview, recovery, consolidation
        │
js/app.js          (writers)  quranPlan*: the only code that writes qplans, and plan sessions via quranSessionSave
        │
state.qplans, state.qsessions, settings.quran.mem   (storage, backup, sync)
```

- **`js/quran-plan.js`** (`window.HayatiPlan` in the browser, `module.exports` in node).
  - No DOM, no storage, no clock, no randomness.
  - Every function receives the day as `"YYYY-MM-DD"` and the records it needs in a context
    `ctx = {today, sessions, inv, now, len}`, and never changes its arguments.
  - The same inputs always give the same output. The exported API and its default tables are frozen.
- **`js/app.js`** builds the context from the stored data (`quranPlanCtx`) and writes the results:
  - plans through `put("qplans/<id>")`;
  - plan sessions through `quranSessionSave` (A's session writer);
  - the inventory only through `quranWrite` (A's single writer, with undo).
- **Load order.** context-engine, explore-engine, quran-core, **quran-plan**, app, … (index.html, sw.js CRITICAL,
  AGENTS.md).

## 3. Records

### `qplans/<id>`: a plan (new collection, schema 4)

```
{ v: 1, id,                       // the record's key: [A-Za-z0-9_-]{1,40}; the key wins over a stored id
  track: "sabaq" | "sabqi" | "manzil",
  unit: "ayah" | "page" | "rub" | "hizb" | "juz" | "surah" | "cut",
  amount: 1..6236,                // units per session
  days: [0..6],                   // planned weekdays, 0 = Sunday; not empty
  start: "YYYY-MM-DD",
  state: "active" | "paused" | "ended",
  mem: [[from, to], ...],         // the material (sabaq, manzil); [] for sabqi
  order: "forward" | "reverse",   // reverse: surah by surah from An-Nas, each surah in ayah order
  brk?: true,                     // ayah unit: a session never runs past the end of a surah
  cuts?: [g, ...],                // unit "cut": the global ayah numbers where portions start
  off?: ["YYYY-MM-DD", ...],      // days off (at most 400, the latest kept)
  end?: "YYYY-MM-DD",             // target end date (on or after start)
  lite?: { from, to, amount },    // a lighter (or heavier) amount for a span of days
  min?: 1..600,                   // minutes the person has per session (information for the plan builder)
  title?: "<= 80 chars",
  // sabaq
  reps?: 1..100, link?: "<plan id>",
  // sabqi
  gaps: [1..365, ...],            // 1 to 60 intervals in days
  queue: [{ r: [[from, to]], since: "YYYY-MM-DD", g?: [gaps] }],   // at most 500
  // manzil
  inv?: true,                     // revise only what the inventory holds now
  cycle: 1..100000,               // the current cycle
  repeat?: false,                 // a single pass instead of repeated cycles
  rev: 1..,                       // revision counter, +1 on every saved change
  at: <created ms>, l: <last change ms> }
```

`HayatiPlan.cleanPlan(record, key)` returns a consistent record with only known fields, or `null`:

- **Dropped (null):** no valid id, track, start, unit or amount; no planned weekday; sabaq or manzil without
  material; sabqi without valid intervals; unit `cut` without cut points.
- **Cleaned:** unknown fields go, ranges are normalized, invalid days, cuts and queue items are dropped, and the title
  is trimmed. Cleaning a clean record gives the same record (tested).

It runs on every read (`quranPlanList`, `quranPlanGet`) and on every import (`validateBackup`). A plan that cannot be
cleaned is skipped on import and counted in the warning `skipped-plans:N`.

### Sessions (`qsessions`, from A)

Plan sessions are ordinary A session records. B uses these fields:

- `plan`: the plan id;
- `kind`: `new` (sabaq), `consolidate` (sabqi) or `revise` (manzil);
- **`cyc` (new, optional):** the manzil cycle the session belongs to, an integer 1..100000. `cleanSession` now keeps
  it. It is additive: a record without it belongs to cycle 1.
- **`amt` (new, optional):** `{n, unit}`, the day's amount chosen on purpose when the session was started (a lighter or
  heavier day), with `n` an integer 1..6236 and `unit` the plan's unit at that time. `cleanSession` keeps it and drops
  a malformed one. It is additive: a record without it was made at the plan's amount. It applies only while the plan
  keeps the same unit.

### What is stored and what is derived

| Fact | Where it lives |
| --- | --- |
| What a plan covers and how | the plan record (configuration) |
| What was confirmed, when | the session records (`done`) |
| What is memorized | the inventory, `settings.quran.mem` (A) |
| The current manzil cycle | the plan (`cycle`), advanced only on confirmation |
| The consolidation queue | the plan (`queue`): which passages, since when |
| Progress, remaining material, the next portion, the end date, an item's due day | **derived** on every read, never stored |

There is one writable source for each fact.

### Schema 4

- `SCHEMA_VERSION` 3 → 4. `MIGRATIONS[3]` is the identity: a schema-3 store simply has no plans. No plan and no
  session is invented from old data:
  - `hifzRev` flags stay day flags;
  - day totals stay day totals;
  - existing sessions keep their ids, passages and statuses.
- The bump exists so that an older build refuses a store that has plans, instead of loading it, dropping `qplans`
  (which it does not know) and saving over it.
- Fixture: `tests/fixtures/quran-v3.js` (synthetic). It holds a schema-3 store with an inventory, its legacy record,
  undo, a partial session, a session tied to a plan id that does not exist, and day flags.

## 4. Invariants

1. **Exact coverage.** A plan's sessions, walked to the end, cover its material exactly: no ayah missing, none twice.
   The last partial portion is never dropped.
2. **Confirmation only.** Progress is the union of the passages confirmed in the plan's sessions. Elapsed days,
   planned sessions and statuses never count as work.
3. **A missed day moves nothing.** The next portion is always the first unconfirmed material. Missed days never add up
   into a larger day: each planned day gets at most one portion of the plan's amount.
4. **One allocation rule.** The forecast, the session made for a day (`materialize`) and the check for stale sessions
   (`stale`) all use the same rule (section 7). What the forecast shows for a day is what that day's session gets.
   A day's amount chosen on purpose is part of the rule: it is stored on that day's session (`amt`) and honoured by
   all three, so the cleanup never takes an intentional workload for a stale proposal.
5. **History is kept.** A session with confirmed passages, or on a day before today, is never changed or removed by
   saving, replanning, starting, confirming, pausing, ending or deleting a plan. Only today's and later sessions with
   nothing confirmed are ever replanned.
6. **Stable identities.**
   - A plan id never changes.
   - A session id is `<plan id>-<YYYYMMDD>`, with `-2`, `-3` … for further sessions that day. The same plan, day and
     position always give the same id. A replanned empty session keeps its id.
7. **Determinism.** The engine has no clock and no randomness. The app's only random value is a new plan's id.
8. **One writer per fact.** Plans are written only through `quranPlan*`, sessions only through `quranSessionSave`, and
   the inventory only through `quranWrite`.
9. **The inventory changes only when asked.** Confirming a new-memorization session adds to the inventory only with
   `inventory: true`. A correction never changes it.
10. **Cycle credit follows confirmation.** A revision cycle counts as complete only while its confirmed passages cover
    the material. A correction that takes credit back reopens the cycle (section 8); a later change to the inventory
    never does.
11. **Consolidation keeps its amount and intervals.** No day gets more than the plan's amount. A scheduled review counts
    only confirmations on or after its due day.
12. **Nothing hidden or dropped.**
    - Checks return errors and warnings, and redundant overlap is refused unless the person accepts it.
    - Estimates carry `estimate: true` and their basis.
    - A target that cannot be met is reported as `does-not-fit`.
    - A full consolidation queue refuses new items explicitly and never removes unfinished ones.

## 5. The tracks

### Material in effect

| Track | Material in effect | Done when |
| --- | --- | --- |
| sabaq | `mem` minus the inventory: passages already declared memorized are skipped | every ayah in effect is confirmed |
| manzil | `mem`, or with `inv` only `mem ∩ inventory` | the cycle's confirmed passages cover it; the next cycle starts (unless `repeat: false`) |
| sabqi | the union of the queue's passages | each item graduates after its schedule |

`progress(plan, ctx)` returns:

- `eff`, `covered`, `remaining`, `cycle`, `complete`, and the plan's sessions;
- for sabqi, the state of each item;
- for sabaq, `held`: material already in the inventory.

### Manzil cycles

- The cycle counter is stored on the plan, and each session carries its cycle in `cyc`.
- Coverage counts only sessions of the current cycle.
- `afterConfirm` advances the counter. The app calls it after each confirmation, and the counter moves only when the
  cycle's confirmed passages cover the material. When a reopened cycle completes again, later cycles that are already
  covered by their own sessions are counted on.
- **Corrections.** `afterCorrect` runs when a confirmation with `replace` takes passages back from a session of a cycle
  already counted as complete:
  - if no other session of that cycle still confirms those passages, the counter goes back to that cycle, which is
    open again for exactly what was taken back;
  - no session is changed. The sessions of later cycles keep their `cyc`, and they count again once the reopened cycle
    completes;
  - only a correction does this. The inventory growing or shrinking later never reopens a cycle, because the counter
    is stored, not recomputed against today's inventory;
  - a correction in the current cycle needs nothing stored: progress is derived.
- Cycle completion (the counter) is tracked apart from cumulative revision activity (all confirmed sessions).

### Consolidation items

- An item is a passage and its `since` day, with the plan's intervals or its own `g`.
- **Scheduled reviews.** Review n is due `gaps[n]` days after the last completed review, or after `since` for the
  first one.
  - It is complete when the passages confirmed on or after its due day cover the item, over one day or several. A
    partial review is kept and resumed.
  - Confirmations before the due day are extra practice, counted in `extra` and never as a scheduled review. This
    includes the item's own day and further sessions on the day a review completed. With intervals [1, 2, 4], an item
    queued on Dec 7 and reviewed fully on Dec 7 and Dec 8 has one review, and the next is due Dec 10.
- After `gaps.length` reviews the item graduates.
- **The day's portion.** Each planned day takes the open part of the due items, oldest due first, up to the day's
  amount in the plan's unit.
  - A large item is split over several days; the review completes on the day the item is covered.
  - The rest waits for the next planned day, so overdue items never pile up into one day.
  - Example: a 20-ayah item at 5 ayahs a day with intervals [1, 2, 4], queued on Dec 7, gives 2:1–5, 2:6–10, 2:11–15
    and 2:16–20 from Dec 8 to Dec 11. The next review starts on Dec 13.
- **Queue capacity.** The queue holds at most 500 items (`QUEUE_MAX`). See section 14.

## 6. Portions

- **Order.** `forward` walks the material in mushaf order. `reverse` walks surah by surah from An-Nas towards
  Al-Baqarah, each surah from its first ayah.
- **Units.**
  - `ayah`: that many ayahs. With `brk`, a portion never runs past the end of the surah it starts in.
  - `page`, `rub`, `hizb`, `juz`, `surah`: the ayahs of that many distinct units, using A's start tables (an ayah
    belongs to the page where it starts).
  - `cut`: portions between given start points, for example the seven weekly portions.
- **Effort.** `pages(set, len)` measures a set in pages. A partial page counts for its share: by text length when the
  lengths are known (the app passes them once quran.json is loaded), otherwise by ayah count. Effort is never "one ayah
  equals one ayah".

Example (tested): al-Baqarah, 286 ayahs, 20 ayahs a session, every day from 2026-12-08:

```
p-20261208  2:1-20
p-20261209  2:21-40
…
p-20261221  2:261-280
p-20261222  2:281-286     ← session 15, the last partial portion
```

Al-Kahf at 5 ayahs a session gives 22 sessions.

**Reverse order and shared pages.** In reverse order, a page shared by two surahs is split at the surah boundary. For
example, page 583 holds 78:31–40 and 79:1–15, and An-Naba (78) comes after An-Nazi'at (79). So one page a day over
juz 30 in reverse order takes 35 sessions for its 23 pages. Every session stays within one page.

## 7. The forecast

`forecast(plan, ctx, {from, days, limit})` lists the sessions ahead, assuming each one is completed as planned. It
applies the plan's single allocation rule:

- **Eligible day:** the plan is active, the day is on or after `start`, its weekday is planned, and it is not a day off.
- **One portion a day, in order.** Days are walked from `from`, and each eligible day takes the next `amount` units of
  the earliest unconfirmed material (or `lite.amount` inside a lighter span).
- **A day's own amount.** When the day's first empty session was made at an amount chosen on purpose (`amt`), that
  day takes that amount, whether or not the session still matches. The other days keep the plan's amount.
- **Sessions with confirmed work** hold their day and their passages, so the forecast never plans them twice. A
  session of another cycle holds nothing in this one.
- **Empty sessions are proposals.** A session with nothing confirmed holds nothing.
  - It is shown in its day's place (`rec: true`) only while it equals what the rule gives that day.
  - Otherwise it is stale: the forecast shows the rule's portion, and the app replans the session or removes it (below).
- **An open extra session.** An empty session on a day whose sessions with confirmed work are all done is the day's
  extra session (`materialize` with `extra`). It is shown after them, with the rule's next portion and cycle at its
  amount (as `allocate` gives it), and the days after it are planned as if it were completed. So `day`, `status` and
  `load` show it, and a session made for the next day starts after it. Like the cleanup, the forecast counts it only
  while it holds that portion or was made at an amount chosen on purpose. A stale plain one is not counted, and
  `tidy` removes it. Example (from the review of `5c587a8`, tested): al-Baqarah at 20 a day, 2:1–10 confirmed today,
  then an extra session of 5 started. Today shows 2:1–10 and the open 2:11–15, and tomorrow is 2:16–35, before and
  after the extra is confirmed.
- **Unfinished sessions.** The unconfirmed part of an earlier session is still remaining material. The next portion
  starts there and keeps the plan's amount.
- **Next cycle.** When a repeating manzil pass ends, the next day starts the next cycle.
- **Limits.** The horizon is at most 3,700 days (ten years) and 5,000 sessions.

`allocate(plan, ctx, day, {force, amount, extra})` is the rule for one day: the portion a new session gets. A later day
is simulated from today and an earlier day from that day. `materialize` and `stale` use it.

Example (from the review of `085fbe8`, tested). The plan is al-Baqarah at 20 a day. Today is Dec 8, and a session for
Dec 9 already holds 2:1–20 with nothing confirmed:

- the forecast for today is 2:1–20, and the session made today is 2:1–20;
- the Dec 9 session is stale (the rule gives 2:21–40 there), so the app removes it when today's session is started;
- if only 2:1–12 is confirmed today, Dec 9 gets 2:13–32. A session made ahead for Dec 9 is replanned to that under
  its id.

Example of a lighter day (from the review of `dd40a59`, tested in node and through the app). The plan is new
memorization of al-Baqarah at 20 a day:

- today's session is started with `amount: 10`. It is stored as 2:1–10 with `amt: {n: 10, unit: "ayah"}`;
- the cleanup keeps it, the forecast shows it for today, and tomorrow is 2:11–30;
- after a reload, starting the day again without an amount returns the same record, with nothing rewritten;
- it is confirmed like any session, and the next day is the plan's 20 ayahs from 2:11;
- if a correction of an earlier day moves today's portion, the cleanup replans the session at 10 ayahs under its id.

Example of a missed day, computed with the engine. The plan is al-Baqarah at 20 a day:

- 2026-12-08: the session is 2:1–20, and 2:1–12 is confirmed;
- 2026-12-09: nothing is done;
- on 2026-12-10, the forecast gives 2:13–32, then 2:33–52, and so on, one portion per day;
- `status` reports `missed: 1` as a fact, never as a penalty.

`status(plan, ctx)` summarizes one plan:

- `next`, `covered`, `remaining`, `left` (sessions in the current pass) and `end` (its projected last day);
- `late` when there is a target end date and the projected end is after it;
- `missed`: planned days in the last 30 with nothing confirmed;
- for sabqi, `items`, `open` and `overdue`.

`materialize(plan, ctx, day, {amount, extra, force})` makes the session record for a day:

- If an open session with confirmed work exists for that day, it is returned unchanged.
- An open empty session is returned when it still holds the day's portion. Otherwise it comes back replanned: the same
  id and creation time, the new passages and cycle.
- Otherwise it makes the day's portion by the allocation rule.
  - With `extra`, it makes a further session after the day's sessions are done; that takes the next portion.
  - With `force`, it works on a day that is not a planned day.
  - With `amount`, the day is lighter (or heavier). The days before it keep their own amounts, and the days after it
    the plan's. An amount other than the day's planned one is recorded on the session as `amt`. A later call without
    an amount keeps it, a new amount replaces it, and the day's planned amount chosen again clears it. An extra session
    can have its own amount too.
- It returns `null` for a paused or ended plan, and when nothing is left.

`stale(plan, ctx, {any})` lists the plan's empty sessions from today on that no longer hold what the rule gives their
day, and second open sessions on one day. A session made at an amount chosen on purpose is compared at that amount.

- `tidy(plan, ctx, {any, now})` says what to do with them: `{drop, put}`.
  - A proposal is dropped. It holds nothing confirmed, and the day's session is made again, under the same id, when it
    is started.
  - A session made at an amount chosen on purpose is an intentional workload. While the plan is active and it is its
    day's open session, it comes back in `put`, replanned at its amount under its id (`materialize`). It is dropped
    only when nothing is left to give it, or when it is a second open session on its day.
- The app applies `tidy` after a session is started (`quranPlanStart`) and after a confirmation (`quranPlanConfirm`).
- Saving, pausing, ending and deleting use `stale` through `preview` (section 12).
- With `any`, a session on a day that is not planned is kept while its passages agree (it was made with `force`).
  Without it, only today's is kept.

## 8. State transitions

```
plan:     active ⇄ paused        active | paused → ended        any → deleted
session:  planned → partial → done   (derived from done, A)      planned may be replanned or dropped (only today and later)
cycle:    n → n+1   (afterConfirm, when the cycle's confirmed passages cover the material)
          n+k → n   (afterCorrect, when a correction takes back passages no other session of cycle n confirms)
item:     waiting → due → reviewed n times → graduated   (derived; scheduled reviews counted from confirmed passages)
```

| Transition | Effect |
| --- | --- |
| Save (new or changed) | `quranPlanSave` refuses on errors, or on same-track overlap without `{overlap: true}`. It drops today's and later empty sessions that are stale under the new plan, and stores the plan with `rev + 1`. |
| Pause or end | `quranPlanState` is always allowed. It drops today's and later empty sessions. Confirmed sessions stay. |
| Resume | Planning continues from the first unconfirmed material. Nothing moved while the plan was paused. |
| Delete | `quranPlanDelete` removes the plan and drops its today's and later empty sessions. Sessions with confirmed passages stay as history. |
| Pause new memorization | `quranPlansPauseNew` pauses every active sabaq plan and returns their ids. Consolidation and revision go on. |
| Start | `quranPlanStart` makes or replans the day's session (`materialize`), with `amount` kept on it, then tidies: stale proposals are removed and sessions made at a chosen amount are replanned at it. |
| Confirm | `quranPlanConfirm` adds the confirmed passages to the session, cut to its passages. It runs `afterConfirm`, adds to the inventory only with `inventory: true` on a new-memorization session, then tidies as after a start. |
| Correct | `quranPlanConfirm` with `replace` sets the confirmed passages exactly. Passages taken back go through `afterCorrect` before `afterConfirm`. The session is the only record changed, and the inventory is never changed by a correction (it has its own undo). |
| Queue | `quranPlanQueue` adds passages to a consolidation plan's queue: a separate step after confirming, which C offers. |

## 9. Several plans

- **`overlaps(plans, inv)`** finds pairs of plans, not ended, whose material in effect overlaps:
  - `same`: the same track twice. Redundant; saved only when the person accepts it.
  - `intended`: consolidation and revision of the same passage. Explained and allowed.
  - `mixed`: new memorization of a passage that is also revised or consolidated. Most likely a mistake; a warning.
- **`load(plans, ctx, {days})`** gives the combined daily load: ayahs, pages (effort), estimated minutes, and the
  plans behind each day.
- **`day(plans, ctx, d)`** lists the day's sessions in this order: consolidation, revision, then new memorization. The
  source gives revision precedence when time is short (METHODOLOGY.md). A later day is simulated from today, so it
  shows the portion it will really have.

## 10. Planning helpers

- **`byDuration(set, {unit, start, end, days, off, …})`** finds the smallest daily amount that finishes by `end`.
  - It returns `{amount, sessions, end, planned}`.
  - Or it returns an error: `no-material`, `bad-dates`, `end-before-start` or `no-planned-days`.
  - Or it returns `does-not-fit`, with the earliest end and the amount that reaches it. This happens when no amount
    meets the target, because the plan needs more sessions than there are planned days. For example, with `brk` each
    surah needs its own session, so surahs 113 and 114 with one planned day give
    `{error: "does-not-fit", amount: 6, sessions: 2, planned: 1, end: <the second planned day>}`.

  Example: juz 30 (23 pages), Sunday to Thursday, from 2026-12-08 to 2027-01-31 gives 1 page a session, 23 sessions,
  ending 2027-01-07.
- **`byTime(minutes, track, ctx, set)`** says what fits in the time. It returns pages, or ayahs below one page, always
  with `rate: {min, basis, n, estimate: true}`. The basis is `default` (the labelled product estimate) until the person
  has 5 timed sessions of that kind; then it is `personal`, their median.
- **`qasimManzil(inventory)`** gives the source's daily revision while memorizing from An-Nas (½ to 3 juz, as hizb).
  It is offered, never applied by itself.
- **`weeklyCuts()`** gives the seven weekly portions as cut points.
- **`gaps({days, every})`** builds consolidation intervals: `gaps({days: 5})` is daily for 5 days;
  `gaps({days: 30, every: 3})` is every third day for 30 days.

## 11. Checks

`check(plan, ctx, others)` returns `{errors, warnings}`. The app runs it before every save, inside `preview`.

| Code | Kind | Meaning |
| --- | --- | --- |
| `invalid` | error | the record could not be cleaned |
| `all-held` | error | sabaq: everything in the material is already memorized |
| `none-held` | error | manzil with `inv`: nothing in the material is memorized |
| `end-passed` | error | the target end date is before today |
| `no-planned-days` | error | no planned day between the start (or today) and the end date |
| `empty-queue` | warning | sabqi with nothing queued yet |
| `held-excluded` | warning | sabaq: `n` ayahs already memorized are skipped |
| `not-held` | warning | manzil: `n` ayahs in the material are not in the inventory |
| `sabaq-over-max` | warning | a session above 2 pages of new memorization (source maximum) |
| `manzil-over-max` | warning | a session above 100 pages (5 juz) of revision |
| `end-not-met` | warning | at this amount, the pass ends after the target date |
| `very-long` | warning | the pass does not finish within the ten-year horizon |
| `overlap-same`, `overlap-intended`, `overlap-mixed` | warning | overlap with another plan: `n` ayahs, `with` the other plan |
| `heavy-day` | warning | `n` days in the next 14 above 102 pages across all plans |

## 12. Replanning

`preview(current, next, ctx, others)` writes nothing and returns:

- `errors` and `warnings` (section 11);
- `keep`: the session ids that stay. These are sessions with confirmed passages, sessions on earlier days, and empty
  ones that still hold what the new plan gives their day;
- `drop`: today's and later sessions with nothing confirmed that are stale under the new plan (`stale`). A session made
  at an amount chosen on purpose stays while it still matches at that amount. When the change moves its passages, it is
  dropped like any empty session, and the preview lists it, so the person sees it before saving. After a change of unit
  its amount no longer applies;
- `before` and `after`: the number of sessions left in the pass, the projected end, and the first session;
- `outside`: confirmed ayahs that fall outside the new material. They are kept as history and no longer count for the
  plan;
- `cycle {from, to, completes}` for manzil.

`quranPlanPreview(rec)` shows this for a draft; `quranPlanSave(rec)` applies it. A dropped session's id is free again,
so a session made again for the same day and position gets the same id (tested).

## 13. Missed days and recovery

`recover(plan, ctx, mode, opt)` returns a candidate plan. The app returns it with its preview
(`quranPlanRecover`), and nothing is saved until `quranPlanSave`.

| Mode | Effect |
| --- | --- |
| `continue` (default) | Unchanged: the first unfinished portion on the next planned day. |
| `redistribute` | Keeps the end date and raises the amount to what fits, never above 1.5 times the plan's amount. With an amount of 1 unit the cap stays at 1; the preview then shows `end-not-met`, and the person can reschedule or change the amount themselves. |
| `lighten` | A lighter amount for some days (default 7 days at half the amount, rounded up). |
| `reschedule` | A later start. The end date moves by the same number of days. |
| `pause` | The plan pauses. |

## 14. Consolidation and feedback

- **`enqueue(sabqiPlan, [{r, since?, g?}], ctx)`** adds passages to the queue. It is pure and returns
  `{plan, added, waiting, full, pruned}`.
  - A passage already waiting with an unfinished schedule is not added twice (`waiting`).
  - The queue holds at most 500 items. When it is full, graduated items make room, the oldest first (`pruned`). Their
    sessions stay.
  - Unfinished items are never removed. What still does not fit is not added and comes back in `full`, so the person
    is told.
  - `plan` is the same object when nothing changed.
  - `quranPlanQueue(id, items)` applies it and adds `ok` (false when something did not fit). Confirmed new memorization
    is queued through it, as a separate step.
- **Import.** A stored or imported plan with more than 500 valid queue items is refused and counted
  (`skipped-plans:N`). It is never cut short.
- **`suggest(ctx, sabqiPlan, {days: 14})`** reads the person's own feedback from the last 14 days:
  - `fb: "firm-up"` (يحتاج تثبيت) suggests a short extra round, 1, 2 and 4 days;
  - `fb: "again"` (أحتاج مراجعته مرة أخرى) suggests the consolidation plan's full schedule;
  - marks `forgot` (نسيان) and `similar` (تشابه آيات) suggest that exact passage, short round;
  - `solid` suggests nothing.
  Suggestions are `{r, reason, session, day, g}` only. They are never applied by themselves and never become a score.
  Passages already waiting are left out.

## 15. Educational defaults

Full table, with sources: [METHODOLOGY.md](METHODOLOGY.md), section 3. In short:

- **From the source** (al-Qasim, *The Easiest Way to Memorize the Noble Qur'an*):
  - 1 page of new memorization a day, warning above 2 (p.38);
  - An-Nas towards Al-Baqarah, every day (p.37);
  - 20 repetitions a verse (pp.39–42);
  - review of the last five days, as five daily reviews of each new passage (p.43, interpreted);
  - revision while memorizing by how far memorization reaches (pp.44–45);
  - 5 juz a day after completion (p.49);
  - the seven weekly portions (pp.50–51);
  - revision before new memorization (p.37).
- **Product decisions:**
  - the 5-page consolidation cap;
  - the 1, 2, 4 day firm-up round;
  - the 1.5× redistribution cap;
  - the 102-page heavy day;
  - the minutes-per-page estimates (new 60, consolidation 4, revision 3);
  - personal estimates after 5 timed sessions.

They live in `HayatiPlan.METHOD`, and each carries its basis in `src`.

## 16. App API (js/app.js)

| Function | Does |
| --- | --- |
| `quranPlanCtx()` | today, the cleaned sessions, the inventory, now, and ayah lengths once quran.json is loaded |
| `quranPlanList()`, `quranPlanGet(id)` | cleaned plans |
| `quranPlanDraft(rec)` | the stored plan with `rec` over it; a new id when there is none |
| `quranPlanPreview(rec)` | the preview (section 12); writes nothing |
| `quranPlanSave(rec, {overlap})` | saves after the preview (section 8) |
| `quranPlanState(id, state)`, `quranPlansPauseNew()`, `quranPlanDelete(id)` | section 8 |
| `quranPlanStatus(id)`, `quranPlanDay(day)`, `quranPlanLoad(days)` | sections 7 and 9 |
| `quranPlanStart(id, {day, amount, extra, force})` | the day's session record, made or replanned through `quranSessionSave`; `amount` is kept on the session (`amt`); then `quranPlanTidy` |
| `quranPlanConfirm(sessionId, done, {fb, by, marks, note, min, replace, inventory})` | section 8 (confirm and correct) |
| `quranPlanTidy(plan)` | applies `tidy`: removes stale proposals and replans sessions made at a chosen amount (section 7) |
| `quranPlanQueue(id, items)`, `quranPlanSuggest()`, `quranPlanRecover(id, mode, opt)` | sections 13 and 14 |

No screen calls them in B.

## 17. Decisions

1. **Progress is derived, never stored.** A stored cursor would be a second source of truth and could move without
   confirmation. The plan stores only what a person decides (configuration, the cycle counter, the queue).
2. **The manzil cycle counter is the one stored progress fact.** Without it, "cycle 2" could not be told apart from
   "cycle 1 again" after replanning. It moves only on confirmation, so it cannot drift with the calendar.
3. **Session ids from plan and day.** They are stable across reloads and devices, and a merge cannot create two
   sessions for the same plan and day under different ids.
4. **The existing revision card is unchanged in B.** Replacing it is a screen change (C). The planner and the old
   rotation run side by side without sharing data.
5. **Plan sessions are A session records**, not a new collection. They are backed up, imported and cleaned by the same
   code.
6. **Schema 4 for a new collection.** It costs one identity migration and protects plans from older builds
   (section 3).
7. **The inventory is never changed by planning.** Only an explicit `inventory: true` on confirming new memorization
   adds to it, through its single writer, with undo.
8. **Defaults follow one published method** (section 15) rather than a blend of unread or partially read sources.

## 18. Limitations

- **No screens.** Plans can be made only through the API until C.
- **Plan sessions only.** Old `hifzRev` flags and day totals do not count as plan progress. Passage-level history
  before B does not exist and is not invented.
- **Reverse order splits shared pages** (section 6). Every session stays within its amount, but a page plan in reverse
  order can have more sessions than pages.
- **Effort without quran.json** is by ayah count. The app passes text lengths once quran.json is loaded.
- **Time estimates** are product estimates until the person has 5 timed sessions. They are labelled and never presented
  as facts.
- **Repetitions** (`reps`) are stored for C's session screen. The engine does not count repetitions.
- **A merge import** brings plans this device does not have, and this device's plan wins on the same id. An imported
  plan can overlap a plan already here; `overlaps()` reports it, and C shows it. Nothing is lost.
- **Older open tabs** (the migration risk documented in A, section 11, unchanged here).
  - **The mechanism.** A tab still running a schema-3 build when this version lands refuses to adopt the schema-4 store
    (`adoptText` refuses a newer schema). If that tab then saves, its `saveLocal` writes its own whole store as schema
    3. That drops `qplans` and any session the newer tab made since the old tab last read storage.
  - **What limits it.** The new service worker calls `skipWaiting` and `clients.claim`. Every tab it controls gets
    `controllerchange` and reloads once into the new build (js/shell.js). So an old tab normally reloads as soon as the
    new worker activates.
  - **What remains.** A tab the worker does not control saves as described, for example one opened before the worker
    was first installed. So does a save that fires in the moment before the old tab reloads.
  - **Why it is not fixed here.** The code that would need to change is the old build already running in that tab. B
    cannot change it.
  - **Recovery.** Backups (`buildBackup`) keep plans and sessions, and `skipped-plans` reports anything an import could
    not keep.
- **The ten-year horizon.** A plan that would take longer is flagged (`very-long`) and its end is not projected beyond
  it.

## 19. Tests

- **`tests/e2e/quran-plan.js`** (node, new, 21 tests). It covers:
  - large surahs: al-Baqarah 15 sessions ending 2:281–286, `brk`, al-Kahf 22 sessions;
  - exact coverage for every unit and both orders over a mixed selection;
  - complete Quran cycles: 30 juz then cycle 2, the seven weekly portions, 5 juz a day in 6 days, the source's
    revision table;
  - non-contiguous memorization;
  - overlapping plans and the combined load;
  - partial completion and resuming;
  - missed and rest days, days off, and date boundaries (year end, 2028-02-29, 2100-03-01);
  - cycles advancing only on confirmation;
  - replanning: keep, drop and outside;
  - consolidation schedules, the daily cap, partial reviews and graduation;
  - feedback suggestions;
  - planning by duration and by time, and impossible or unrealistic constraints;
  - hostile plan records and stable cleaning;
  - pausing, lighter days, extra sessions and recovery modes;
  - the cases from the review of `085fbe8`:
    - one allocation rule: a stale future session, today's start, a session made ahead, the next day resuming, and
      cycle tags;
    - the queue at capacity: an explicit refusal, graduated items making room, and an import over the limit refused;
    - consolidation within its amount: a large item split, a partial session, early and same-day practice, spaced
      reviews, missed days, and an existing session counting only for what it holds;
    - `byDuration` reporting `does-not-fit`;
    - a correction reopening a cycle, with inventory changes never reopening one.
  - the case from the review of `dd40a59`: a day's amount chosen on purpose, recorded, shown by the forecast, kept by
    `stale` and `tidy`, resumed, cleared or changed, confirmed, an extra session at its own amount, a moved portion
    replanned at that amount, a plain proposal still removed, another unit, and a malformed amount dropped;
  - the case from the review of `5c587a8`: an open extra session in the forecast, `status`, `day` and `load`; the next
    day after it; a resume; a session for the next day replanned; nothing counted twice once confirmed; a stale plain
    extra not counted; a manzil extra finishing a cycle; and a consolidation extra continuing an item.
- **`tests/e2e/quran-planner.js`** (browser, new, 10 tests). It covers:
  - schema 3 → 4 with nothing invented, idempotent, and a newer store refused;
  - preview writing nothing, refusals, stable ids, and partial work across a reload;
  - confirming into the inventory and the queue (an explicit step), a cycle advancing, and a correction reopening it
    with history kept;
  - one allocation rule through the app: a stale later session removed at start, a session made ahead, and a reload;
  - a lighter day through the app: started at 10 ayahs, stored, shown by the forecast, kept across a reload and a
    resume, confirmed, the next day at 20, and an extra session at its own amount kept, then confirmed;
  - an open extra session through the app: shown by the forecast, the day, the status and the load before it is
    confirmed, tomorrow starting after it, a session made ahead removed, a reload, a resume with and without `extra`,
    and one confirmation;
  - replanning that keeps history byte for byte;
  - pausing new memorization, and deleting a plan without losing history;
  - backup and restore, merge, hostile plans, a queue over the limit refused, and undo import;
  - offline reload with the service worker.
- **Updated:** `tests/e2e/quran-journey.js` and `tests/e2e/run.js` expect schema 4.
