# أساسيات المسلم — the series catalog (issue #36, Phase B)

A series is a **complete, ordered course** from a source channel: lessons numbered the way the
channel published them, each one an external link, nothing rehosted. It is not a playlist dump and
not a pile of clips.

This PR ships the **frame, the schema, the review page and a source-reviewed inventory**. It does
**not** make any series visible in the app. Nothing plays inside the app: every lesson opens on the
channel's own page (`playback: "external-link"`, forced by the validator).

## What ships

| Path | What it is |
| --- | --- |
| `content/series-policy.json` | v1, `status: "proposed"`. Tracks, completeness labels, editorial boundary, duration limits, the six course-level checks, the owner-approval rule. |
| `content/review/series.json` | The inventory: 5 candidates, 81 lessons, every lesson a real id, title, length and watch URL. All `publicationStatus: "review"`. |
| `content/packages/series.json` | An empty published package (`schemaVersion: 2`, no items) so an approved series has a home. |
| `tools/content/lib.mjs` | The `series` type: policy mirror, boundary scan, `checkItem` rules, `seriesRefusal`. |
| `tools/content/validate.mjs` | Mirrors the policy into the engine, checks every queue candidate, prints a `series queue:` line. |
| `tools/content/apply-series-review.mjs` | Owner review export → published package. Refuses half approvals, a claimed lesson viewing, duplicates. |
| `tools/review/series.html` | The page the owner reviews on. Arabic, RTL, per-series checks, lesson list with safe external links, note required, JSON export. |
| `js/explore-engine.js` | `SERIES_POLICY` mirror + `seriesAllowed()`. `isContentPublishable` refuses a series unless the owner approved it **and** the mode is `direct` — never in discovery. |
| `js/explore.js` | `#deen-series` view, `seriesCard()`, track/level/completeness labels in Arabic and English, no player, external links only. Door in Learn's «خمس دقايق؟» row. |
| `tests/fixtures/series.js`, `tests/e2e/series.js` | 5 tests: approval gate, honest empty state, ordered external links, English/320 px, review page. |

## The rule that gates everything

`content/series-policy.json → ownerApproval`:

> A series is published only after the app's owner has approved **that exact series**: his name and
> the date, the six course checks marked true, and a note. Approval of one series is not approval of
> the channel, and approval of a channel for short clips (Phase A) is not approval of its long-form
> series.

`isContentPublishable` enforces it. A series with `reviewStatus: "pending"` or `ownerApproval: null`
cannot render, and no test or fixture pretends otherwise. The queue lives in `content/review/`, which
is not shipped to the app, so an unapproved series has no route into the UI at all.

## The editorial boundary (from the issue, applied to every candidate)

Practical learning only. Excluded, by the same term list the validator scans with
(`content/series-policy.json → editorialBoundary`):

- no aqidah or creed curriculum
- no sectarian comparisons or polemics
- no madhhab as default

A course's approach is stated honestly where it matters; nothing implies consensus. Arabic term
matching uses whole unambiguous phrases — bare «الفرق» ("the difference") falsely flagged a fiqh
lesson titled «فقه الفرق بين…», so the list carries «الفرق الإسلامية» instead.

## The inventory

All five were read from the channels' own playlist listings: id, title, order and length per lesson.
Then **every one of the 81 lessons** was asked for its oEmbed record; all 81 answered 200 with that
channel as the author.

| Series | Speaker | Track | Lessons | Length | Completeness | Verification |
| --- | --- | --- | --- | --- | --- | --- |
| مجالس فقه الغضب | د. عبد الرحمن ذاكر الهاشمي (مكاني) | character | 13 | 22 h 7 m | complete | 13/13 oEmbed 200 |
| رحلة التغيير | د. أحمد عبد المنعم | character | 3 | 1 h 39 m | complete | 3/3 oEmbed 200 |
| فقه القول أو لسان النفس | د. عبد الرحمن ذاكر الهاشمي (مكاني) | enrichment | 15 | 27 h 57 m | complete | 15/15 oEmbed 200 |
| مجالس الأدب المفرد | د. أحمد عبد المنعم | sunnah | 33 | 21 h 51 m | **ongoing** | 33/33 oEmbed 200 |
| تفسير سورة البقرة | د. أحمد عبد المنعم | quran | 17 | 27 h 49 m | **partial** | 17/17 oEmbed 200 |

Two labels carry the honesty the issue asks for:

- **تفسير سورة البقرة is incomplete.** The playlist stops at al-Baqarah 177 of 286 and no later
  lesson exists on the channel, so it is `partial` with a note saying exactly where it stops. It is
  never presented as a finished tafsir.
- **مجالس الأدب المفرد still grows.** The channel keeps adding to it, so it is `ongoing`, and its
  lesson count is a snapshot dated 2026-12-10, not a claim about the finished course.

`مجالس فقه الغضب` and `فقه القول` are filed under د. عبد الرحمن ذاكر الهاشمي only because their own
playlist titles name him — مكاني is a centre's channel, so a title that does not name him would not
be attributed to him.

## What could not be verified — stated plainly

1. **No description was read for any lesson.** YouTube answers `/youtubei/v1/player` with a sign-in
   wall from this environment, so no learning objectives are claimed anywhere in the inventory.
2. **No lesson was watched.** `verification.playback` is `"unverified"` for all five, and the
   validator forces it. Picture, sound, intro/outro and whether a lesson is suitable for the app are
   the owner's check on the review page, not ours.
3. **Completeness is read from the playlist's own shape**, not from the speaker's word: a numbering
   that runs to an obvious closing lesson reads `complete`; a numbering that stops mid-course reads
   `partial`; a course the channel is still adding to reads `ongoing`.
4. **Lesson count and length are a snapshot.** If a channel adds a lesson tomorrow, the numbers here
   are yesterday's; re-run the collector before approving.

## How the owner approves

1. Open `tools/review/series.html` (served from the repo, no build step).
2. For each series: open the playlist on YouTube, watch enough to answer the six checks, tick them,
   write the note.
3. Export the JSON and run:
   `node tools/content/apply-series-review.mjs <export.json>`
4. `node tools/content/build.mjs && node tools/content/validate.mjs` — `content OK`.

`apply-series-review.mjs` refuses a half approval (a tick without a note, a series marked approved
without a named owner and date), refuses a claimed lesson viewing (nobody watched 81 lessons, and the
export has no field for it), and refuses duplicates.

## What is not in this PR

- **Any published series.** `content/packages/series.json` is empty on purpose. The approval question
  goes to the owner separately; nothing here makes a series live early.
- **Progress tracking.** A series lesson is an external link, so the app cannot see how far the user
  got. The page says so («مفيش متابعة تقدّم هنا لسه») instead of faking a progress bar.
- **In-app playback.** Out of scope by the policy: `playback` is `external-link` and the validator
  refuses anything else.
- **Phase A top-up for the two thin speakers.** Separate work; the issue sequences it after this.

## Evidence

`docs/evolution-3.4/series-catalog/`:

- `before-learn-390.png`, `after-learn-390.png` — the Learn door before and after, phone width.
- `series-empty-390.png` — what a user sees today: no approved series, and the page says why.
- `series-open-fixture-390.png` — a **fixture** series (test data, not real content) to show the
  layout: track heading, completeness label, lesson list in order, external links.
- `review-page.png` — the owner review page.

Content: `content 2026-12-10.3`, 570 published items, `content OK`.
