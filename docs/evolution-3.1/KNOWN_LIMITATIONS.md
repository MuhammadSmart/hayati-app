# Known limitations (3.1)

## Content
1. **No item is human-checked yet.**
   - All 266 editorial items and the 10 published interactive explainers are `editorial-unreviewed`, and the cards say so.
   - The interactive explainers' code and counts were verified by running them, but no person has read their text.
2. **The library was not grown to 500–1,000 items.** The brief allowed growth only if verifiable. 276 non-video items (266 editorial, 10 explainers) plus the pipeline to add more was chosen over hundreds of unreviewed items. A daily heavy user will meet older items within weeks. Since video policy v2 the clips are the 236 in limitation 7a.
3. **Items waiting for the owner** (not published, not visible in the app):
   - 5 interactive items in content/review/interactive.json: i'rab and timelines.
   - The Amjad Samir main channel (no verified badge): the owner should confirm it is the one they mean (docs/evolution-3.1/VIDEO_POLICY.md).
   - The Arabic word game list (97 words), checked by the builder, not by a native reader.
4. **No tool watched or listened to any clip.** Every published clip rests on the owner's approval (limitation 7a).
5. **Arabic only.** Editorial content has no English version.
6. **Search is simple:** a substring match, with no stemming and no diacritic folding.

## Video
7a. **The 236 clips were approved by the owner's statement, not clip by clip.**
    - The owner wrote in chat on 2026-12-05 that they had reviewed and approved every clip in the queue, and asked for them to be published without the review page.
    - Each clip records `reviewMethod: "owner-statement"` and quotes the statement.
    - Topics and role tags are suggestions from the titles: 143 clips fell to the default topic "meaning".
    - The 35 clips over 5 minutes carry the statement, not a reason written for each clip.
    - New clips go through the review page.
7b. **YouTube controls part of the player.** End-screen suggestions, pause overlays and ads are YouTube's. A thumbnail or title changed after the review is not detected (docs/evolution-3.1/VIDEO_POLICY.md, provider-controlled elements).
7. **Needs internet.** YouTube can show its own suggestions inside the player at the end of a clip.
8. **Removed clips are found late.** A removed or private clip is detected only when `npm run content:media` runs, or when the person taps "Not playing? Skip it". Reading the player's error would need YouTube's iframe API script, a new third-party request.
9. **Poster images come from i.ytimg.com** when a clip tile is on screen (as in 3.0's video cards). No player loads until Play is tapped.

## Performance
10. **Explore's first visit is slow on a slow phone.**
    - Under Lighthouse's simulated mobile throttling, Explore's LCP is about 9.8 s (it was 18.3 s in 3.0).
    - The LCP element is the interest picker's text. It is repainted when the 17 content files (667 KB uncompressed) arrive.
    - Repeat visits read the content cache.
    - The local server did not gzip, so real transfer on GitHub Pages is smaller.
11. **First paint is about 0.3 s later on Explore and Learn** than in 3.0 (FCP about 1.5 s, was 1.2 s). The shell has three more scripts and two more style sheets (games, widgets, content store). Today's first paint improved from 3.9 s to 1.5 s.
12. **No real-device run.** Tests used desktop Chrome with phone viewports, not iOS Safari or Android Chrome.

## Product
13. **No measured behaviour.** By design there is no telemetry, so whether Hayati replaces scrolling is not measured. The scores in FINAL_EVALUATION.md are estimates from tests, screenshots and walkthroughs.
14. **"Understood" is a proxy:** a right answer after a spaced gap, not a measure of comprehension. Flashcards are self-graded.
15. **Tabs are buttons with `aria-pressed`,** not an ARIA tablist.
16. **Sudoku:** cells are about 39 px at 360 px wide (below 44 px), and its "difficulty" is the number of givens, not the solving technique needed.
17. **Screen readers were checked only through axe and the accessibility tree,** not with TalkBack or VoiceOver.
18. **The colour palette in the brief was not applied.** It differs from the app's tokens, and changing the identity needs the owner's decision.

## Rollback
19. **Rolling back to 3.0 keeps 3.1 data but leaves part of it unused.**
    - 3.0 ignores game progress and `started` records. The data stays.
    - A 3.0 build would read `started` as an unknown status. See ROLLBACK_GUIDE.md.
