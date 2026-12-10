# Review
Items waiting for a human reader. The reader checks every claim against the named source, then sets
"publicationStatus": "approved" (and, if they checked everything, "verificationStatus": "editorial-checked" with
"review": {"by", "date", "evidence"}). Then: node tools/content/publish.mjs content/review/<file>.json <package>.
Rejected items move to ../archive/ with "publicationStatus": "rejected".

## Videos (policy v2)
`videos.json` is the video review queue. `node tools/content/collect-videos.mjs` adds candidates from the approved
channels in `../video-policy.json` as `reviewStatus: "pending"`. A person reviews each clip in full on
`tools/review/videos.html` (picture, sound, intro, outro, thumbnail) and exports the decisions;
`node tools/content/apply-video-review.mjs <file>` publishes full approvals into `../packages/videos.json` and keeps
rejections here so they are never offered again. `publish.mjs` refuses videos. Unknown is never approved.

## Series (policy v1, approved)
`series.json` is the queue for series candidates that are not published yet. It is empty: the four
tafsir series in this release are published in `../packages/series.json`, each carrying the owner's
authorization in his own words (2026-12-10, naming a scholar is the decision). There is no per-course
approval step and nothing is put to him for review; `tools/content/validate.mjs` checks the published
series against the policy and the app refuses one that has no authorization. See
`docs/evolution-3.4/SERIES_CATALOG.md`.
