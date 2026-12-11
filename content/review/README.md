# Review
Items waiting for a human reader. The reader checks every claim against the named source, then sets
"publicationStatus": "approved" (and, if they checked everything, "verificationStatus": "editorial-checked" with
"review": {"by", "date", "evidence"}). Then: node tools/content/publish.mjs content/review/<file>.json <package>.
Rejected items move to ../archive/ with "publicationStatus": "rejected".
Quick facts (tag `quick-fact`) skip the reader: the owner allowed them to publish as `editorial-unreviewed` (AGENTS.md rule 8).

## Videos (policy v2)
`videos.json` is the video review queue. `node tools/content/collect-videos.mjs` adds candidates from the approved
channels in `../video-policy.json` as `reviewStatus: "pending"`. A person reviews each clip in full on
`tools/review/videos.html` (picture, sound, intro, outro, thumbnail) and exports the decisions;
`node tools/content/apply-video-review.mjs <file>` publishes full approvals into `../packages/videos.json` and keeps
rejections here so they are never offered again. `publish.mjs` refuses videos. Unknown is never approved.
