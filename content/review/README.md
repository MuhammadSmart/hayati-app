# Review
Items waiting for a human reader, and quick facts waiting for a better source.

**Quick facts (tag `quick-fact`) do not wait for a reader.** They skip the human reader because an automatic source gate
stands in its place: `node tools/content/source-gate.mjs` reads every package and every review file, classifies the
publisher of each source against `../source-class.json`, and rejects Wikipedia in every language and every publisher
outside the trusted class. A quick fact that fails the gate does not ship, even when the fact is true; it stays here
until it has a source from the trusted class. `node tools/content/publish-gated.mjs <review file> <package>` publishes
only the facts that pass. Everything else in this folder keeps the human review below.

The reader checks every claim against the named source, then sets
"publicationStatus": "approved" (and, if they checked everything, "verificationStatus": "editorial-checked" with
"review": {"by", "date", "evidence"}). Then: node tools/content/publish.mjs content/review/<file>.json <package>.
Rejected items move to ../archive/ with "publicationStatus": "rejected".

## Videos (policy v2)
`videos.json` is the video review queue. `node tools/content/collect-videos.mjs` adds candidates from the approved
channels in `../video-policy.json` as `reviewStatus: "pending"`. A person reviews each clip in full on
`tools/review/videos.html` (picture, sound, intro, outro, thumbnail) and exports the decisions;
`node tools/content/apply-video-review.mjs <file>` publishes full approvals into `../packages/videos.json` and keeps
rejections here so they are never offered again. `publish.mjs` refuses videos. Unknown is never approved.
