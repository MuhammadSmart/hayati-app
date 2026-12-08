---
name: hayati-video-experience
description: Use when changing how clips are found, reviewed, published or watched: content/video-policy.json, the review queue (content/review/videos.json), tools/content/collect-videos.mjs, tools/review/videos.html, tools/content/apply-video-review.mjs, the videos package, verify-media, the Videos tab, the speaker filter, the #watch viewer, the calm-round clip and the owner's own clips. Covers video policy v2 (approved sources only, full human review, no music, no women), attribution, privacy-friendly embeds, no autoplay and one player at a time.
---
# Hayati video experience
**Activate when** a clip or channel is added, reviewed or removed, or the viewer, Videos tab, calm round or own-clips form changes.

**Inputs** content/video-policy.json, docs/evolution-3.1/VIDEO_POLICY.md, docs/evolution-3.1/VIDEO_EXPERIENCE.md, `npm run content:report` (policy table), `npm run content:media`.

## Rules (video policy v2, 2026-12-05)
1. **Sources:** only the sources listed in content/video-policy.json (ids, channels, handles, evidence), on their verified channels.
   Fan and re-upload channels are not sources. Adding a source or channel is the owner's decision; the engine
   (`VIDEO_POLICY` in js/explore-engine.js) and the policy file must match (the validator checks speakers, channels,
   checks and the policy version). A source is not one person's voice by default: where a channel publishes more than one
   scholar's material (إنه القرآن, مكاني), the reviewer confirms who is speaking in each clip.
2. **Two approval methods exist, and only one is a viewing.** `review-page`: a clip is published only after a person watched all of it: picture, sound, intro, outro and the thumbnail, and
   recorded every check as true: fullClipWatched, musicFree (no music anywhere), noFemaleAppearance (no woman at any
   point), thumbnailChecked (no woman in the poster), beneficial, titleAccurate, contextIntact. Plus reviewedAt and
   reviewedBy. Unknown (null) is never approval. Never set these from a title, description, transcript, channel
   reputation or an AI guess.
3. **Workflow:** `collect-videos.mjs` (pending only) → the owner on `tools/review/videos.html` → export →
   `apply-video-review.mjs` → `npm run content:build`. `publish.mjs` refuses videos. Rejections stay in the queue.
   Every approval records `reviewMethod`: "review-page" (checks ticked per clip) or "owner-statement" (the owner
   approved a batch in one statement, as on 2026-12-05 for the first 236; quote the statement in reviewNote and keep
   `topicsSuggested: true`). Never present an owner statement as a per-clip review. A re-upload (same
   title and length, e.g. Fahem's main and clips channels) is the same clip: one copy only (collector and apply check).
   `trusted-source` (2026-12-09, owner decision): for **only** the three sources the owner named in
   `approval.trustedSource.scope`, a clip may be approved without anyone watching it. The record must carry
   `trustedSourceApproval` with the owner's `authorizedAt`, the automated checks that were run, `viewingPerformed: false`
   and a note, and every viewing check must stay `null`. The app, the validator and the apply script all refuse a trusted
   record that claims a viewing or names another source. Never describe such a clip as watched, reviewed or verified for
   music or women; say it is approved under the owner's source trust.
4. **Every path enforces it:** `HayatiExplore.isContentPublishable` calls `videoAllowed` in both modes, so Explore, the
   viewer, Today, Now, search, related items, saved links, the calm round, old cached packages and last-known-good
   copies can never show an unreviewed clip. The owner's own clips need the same checks, ticked by the owner (`rv`).
5. **Whole videos only.** No start/end excerpts: the YouTube player can be scrubbed outside a segment. 30 s to 15 min;
   over 5 min needs a reviewNote saying why.
6. Nothing plays by itself: poster first, the player loads on a tap, from youtube-nocookie.com, `rel=0`, one player at
   a time, removed when leaving. The list is finite, varied by channel, filterable by speaker and topic.
7. If verify-media finds a clip gone, off an approved channel, or with a different length, it is archived: a changed
   video is not the one that was reviewed.

## Verification
tests/e2e/videos.js (policy engine, every path, empty state, Today via the featured count, speaker filter, last-known-good,
saved records, own clips, validator, the review workflow end to end), tests/e2e/explore.js video test, `npm run content:validate`.

## Common failures
Marking a clip approved because the channel is trusted; approving from the thumbnail or title only; adding a fan channel;
embedding an excerpt of a long episode; a built-in list of clips in the code that bypasses the package; forgetting that
YouTube can still show its own end-screen suggestions or ads (documented, not controllable).

## 3.2
`video.roleTags` (in the policy's list, which now includes `learner`) only rank. Clips still obey interests: a clip whose topic is outside the person's interests is not offered automatically, including the calm round's clip. A clip played anywhere in the app (`vSeen` or a consumed library record) is not offered again by itself.
