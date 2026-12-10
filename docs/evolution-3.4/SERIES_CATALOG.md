# أساسيات المسلم — the series catalog (issue #36, Phase B)

A series is an ordered course from a scholar's own channel: lessons in the order the channel
published them, each one an external link. Nothing plays inside the app.

This release ships **four series, 17 lessons**, all from إنه القرآن, the channel of
د. أحمد عبد المنعم, plus the frame and schema that hold them.

## What ships

| Path | What it is |
| --- | --- |
| `content/packages/series.json` | The four published series, with their ordered lessons |
| `content/series-policy.json` | v1, `status: "approved"`: tracks, completeness labels, the editorial boundary as a scanned term list, duration limits, and the owner's authorization rule with his own words |
| `content/review/series.json` | The queue for future candidates. Empty: every series in this release is published |
| `tools/content/lib.mjs` | The `series` type: policy mirror, boundary scan, `checkItem` rules, `seriesRefusal` |
| `tools/content/validate.mjs` | Mirrors the policy into the app and checks every series, published or queued |
| `js/explore-engine.js` | `SERIES_POLICY` mirror + `seriesAllowed()`. A series renders only when the owner's authorization is recorded, and never in discovery, Today or a search |
| `js/explore.js` | `#deen-series` view, track headings, lesson list in order, external links only, no player, no progress bar |
| `tests/fixtures/series.js`, `tests/e2e/series.js` | 4 tests: the authorization gate, the real catalog from Learn, ordered external links, English and 320 px |

## The catalog

| Series | Scholar | Track | Lessons | Length | Lessons cover |
| --- | --- | --- | --- | --- | --- |
| تفسير سورة الملك | د. أحمد عبد المنعم | quran | 5 | 1 h 46 m | مقدمة، then verses 1-12, 13-21, 22-30, then a khutbah of questions on the surah |
| تفسير سورة الأعلى | د. أحمد عبد المنعم | quran | 3 | 1 h 39 m | the surah in one sitting, then the same tafsir in two parts |
| تفسير سورة المجادلة | د. أحمد عبد المنعم | quran | 3 | 1 h 36 m | verses 1-5, 6-13, 14-22 |
| تفسير وتدبر سورة الإنسان | الشيخ عمرو الشرقاوي | quran | 6 | 1 h 38 m | the surah in order, first verse to last |

Every one of the 17 lessons was asked for its oEmbed record: all answered 200 with إنه القرآن as the
author. Lesson ids, titles, order and lengths come from the channel's own playlist listing.

## The authorization

The owner's rule, in his own words on 2026-12-10, recorded in `content/series-policy.json` and on
every published series:

> «أنا موافق عليهم بس مش شرط نكتب ده»
> «انا مش عايز امشي على كل درس اوافق عليه. انا عارف ان الشيوخ دي كويسة وانا واثق فيهم فانا هحطهم... متقولش اي حاجة خالص عن المحتوى»

Naming a scholar is the decision. There is no per-course approval step, no review queue in front of
him, and the app says nothing about the content being reviewed. `seriesAllowed()` requires the
authorization record (who, when, his words); a series without it does not render, in any mode.

## What the app does not claim

The Learn door says the series come from their speakers' own channels, in order. The page says a
lesson opens on its own channel on YouTube. Neither claims a series is complete, verified or
reviewed, and no completeness chip is shown. Where a playlist's own shape needs saying, the card
carries a plain note (for الملك: the fourth lesson ends the surah and the fifth is a khutbah of
questions; for الأعلى: the first lesson is the whole surah and the next two are the same tafsir in
two parts).

## What was not verified — stated plainly

1. **No lesson was watched.** The player endpoint answers with a sign-in wall from this environment,
   so `verification.playback` is `"unverified"` on all four and the validator forces it.
2. **No description was read**, so no learning objectives are claimed anywhere.
3. **Lengths are a snapshot** of the playlist listing on 2026-12-10.

## What is not in this release

- **The five long courses** from the first inventory (الأدب المفرد 33 lessons, فقه القول 15, فقه الغضب 13,
  البقرة 17, رحلة التغيير 3). They are not series here: he asked for short topical series, and these are
  20-45 minute lectures.
- **Topics he named that have no source content**: الصلاة، الطهور والتطهر، فقه الوضوء، فقه الصيام، أصول الفقه،
  الثبات. Nothing from the scholars he named covers them as short series, and nothing was relabelled to
  fill the grid.
- **Progress tracking and in-app playback.** A lesson is an external link, so the app cannot see how far
  someone got; the page says so instead of faking a bar.

## Evidence

`docs/evolution-3.4/series-catalog/`: `before-learn-390.png`, `after-learn-390.png` (the Learn door),
`series-page-390.png` (the catalog as it now renders), `series-open-390.png` (a card opened, lessons in
order), `series-en-390.png` (English at 320 px).

Content: `content 2026-12-10.4`, 574 published items, `content OK`.
