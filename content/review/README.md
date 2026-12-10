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

## Series (policy v1, proposed)
`series.json` is the series review queue: complete ordered courses read from the channels' own playlist
listings, every lesson asked for its oEmbed record, nothing watched and no description read (YouTube
answers with a sign-in wall here, so the inventory claims no objectives and no playback check).
`tools/review/series.html` is where the owner reviews them; `node tools/content/apply-series-review.mjs
<export.json>` publishes only series he approved one by one, with his name, the date, the six course
checks and a note. `publish.mjs` refuses series. Until then nothing from this file reaches the app:
`content/packages/series.json` is empty on purpose. See `docs/evolution-3.4/SERIES_CATALOG.md`.
