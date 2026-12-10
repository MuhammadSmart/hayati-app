# أساسيات المسلم — the series catalog (issue #36, Phase B)

A series is an ordered course from a scholar's own channel: lessons in the order the channel
published them, each one an external link. Nothing plays inside the app.

**The catalog is empty on purpose.** The owner's rule (2026-12-10) is that the app carries only
1-to-10-minute videos, and nothing in these scholars' series fits: every lesson is a lecture of 10 to
62 minutes. So no series is listed, and the four tafsir series that were built earlier in this
branch (الملك، الأعلى، المجادلة، الإنسان — 17 lessons) were removed rather than kept as a placeholder.

## What ships

| Path | What it is |
| --- | --- |
| `content/series-policy.json` | v1, `status: "approved"`: tracks, completeness labels, the editorial boundary as a scanned term list, the 1-to-10-minute ceiling for a lesson, and the owner's authorization rule with his own words |
| `content/packages/series.json` | The published package: empty, with the reason recorded in the file |
| `content/review/series.json` | The queue for future candidates. Empty |
| `tools/content/lib.mjs` | The `series` type: policy mirror, boundary scan, `checkItem` rules, `seriesRefusal` |
| `tools/content/validate.mjs` | Mirrors the policy into the app and checks every series, published or queued |
| `js/explore-engine.js` | `SERIES_POLICY` mirror + `seriesAllowed()`. A series renders only with the owner's authorization recorded, and never in discovery, Today or a search |
| `js/explore.js` | `#deen-series` view: track headings, lesson list in order, external links only, no player, no progress bar, no completeness chip |
| `tests/fixtures/series.js`, `tests/e2e/series.js` | 4 tests: the authorization gate, the length ceiling, the empty catalogue from Learn, ordered external links |

## The length rule, enforced twice

`content/series-policy.json → duration`: `minLessonSeconds 60`, `maxLessonSeconds 600`,
`maxSeriesSeconds 7200`. The build refuses a longer lesson in `checkItem`, and the app refuses one in
`seriesAllowed`, so a long series cannot reach a user even if the content file is edited by hand.
`tools/content/validate.mjs` compares the two mirrors.

## The authorization

The owner's rule in his own words on 2026-12-10, recorded in the policy and on any published series:

> «أنا موافق عليهم بس مش شرط نكتب ده»
> «انا مش عايز امشي على كل درس اوافق عليه. انا عارف ان الشيوخ دي كويسة وانا واثق فيهم فانا هحطهم... متقولش اي حاجة خالص عن المحتوى»

Naming a scholar is the decision. There is no per-course approval step, no review queue in front of
him, and the app says nothing about the content being reviewed. `seriesAllowed()` requires the
authorization record (who, when, his words); a series without it does not render, in any mode.

## What the app says

The Learn door says the series come from their speakers' own channels, in order. The page says a
lesson opens on its own channel on YouTube. Neither claims a series is complete, verified or
reviewed.

## Why nothing is listed

- **The four tafsir series** (الملك 5، الأعلى 3، المجادلة 3، الإنسان 6): lessons are 10-62 minutes.
- **The five long courses** from the first inventory (الأدب المفرد 33 lessons, فقه القول 15، فقه الغضب 13،
  البقرة 17، رحلة التغيير 3): lessons are 20-45 minutes.
- **The topics he named** (الصلاة، الطهور والتطهر، فقه الوضوء، فقه الصيام، أصول الفقه، الثبات): nothing from the
  scholars he named covers them as short material, and nothing was relabelled to fill a grid.

The live path for content that fits is the short-clip catalog: 1-to-10-minute clips from the scholars
he named, grouped by topic. That is separate work.

## Evidence

`docs/evolution-3.4/series-catalog/`: `before-learn-390.png`, `after-learn-390.png` (the Learn door),
`series-empty-390.png` (the catalogue as it renders today), `series-fixture-390.png` (a fixture card,
test data, showing the layout a short series would use).

Content: `content 2026-12-10.5`, 570 published items, `content OK`.
