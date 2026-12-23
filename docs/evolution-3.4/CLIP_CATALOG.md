# Clip catalog (issue #36)

The clips the app already carries, laid out by the subject each clip carries in its own title, so a subject can be
opened on purpose instead of waited for. `#clips`, linked from the Videos tab and from the Learn page.

## What decides whether a clip is in the catalog

One rule, and it is the video policy's rule, not a second one. `HayatiExplore.clipsByTopic` calls `videoAllowed` on
every item before the page sees it, so a clip that the policy refuses cannot appear here, by a link, a search or a stale
cache. The policy asks for:

- an approved source and the speaker's own channel (`content/video-policy.json` `sources`);
- a length between 30 and 900 seconds, the policy's own bounds (`minSeconds`/`maxSeconds`). The page opens on clips of 1 to
  10 minutes (60 to 600 seconds) and can be widened to every length the policy allows: that range is the default view,
  not part of this rule;
- published, and no segment (`start`/`end`), so the player cannot be scrubbed past the clip;
- an approval route that fits the speaker: the owner's own statement, the trusted sources, or, for the two scholars he
  named on 2026-12-10, the screen record described below.

The catalog adds nothing to that list. It groups and it links.

## Grouping

By the five categories the owner chose on 2026-12-23: قرآن، إيمان وعبادة، أخلاق، أسرة وتربية، نفسك.
`HayatiExplore.clipCategory` reads `video.category` where a clip has one, and otherwise its `video.topic`: responsibility
is under أخلاق, parenting under أسرة وتربية, emotions and communication under نفسك. Both come from the clip's title. The
category only sorts: the interest a clip follows stays with its topic, so sorting a clip hides it from nobody. The topic
`meaning` only says that the title did not tell, so with no `video.category` those clips are in no category and show under «موضوعات تانية». The category with the most clips comes first; clips inside
one are ordered by title. The names live in `VID_TOPICS` in `js/explore.js`, in both languages.

Today, on the default 1 to 10 minutes: 136 clips (إيمان وعبادة 43, أخلاق 25, قرآن 24, نفسك 22, موضوعات تانية 13,
أسرة وتربية 9). Widened to every length: 264 clips (إيمان وعبادة 95, نفسك 56, أخلاق 38, قرآن 34, أسرة وتربية 21,
موضوعات تانية 20). The categories are read from the titles; nobody watched a clip to sort it. The screenshots are older
than the categories. Screenshots, on the default range: `clip-catalog/phone-500.jpg`, 500 wide
because the browser that took it goes no narrower (the 390 width is covered by the size check in the tests), and
`clip-catalog/desktop-1366.jpg`, a 1366-wide window.

## The screen record (the two scholars the owner named)

On 2026-12-10 the owner named إياد قنيبي and أحمد السيد and said he trusts the scholar himself, so their own channel needs
no per-clip review by him. The same message set a condition: no music, and no women on screen. That condition is a
condition on this content, and naming a scholar says nothing about it, so it is enforced by exclusion and never by claim:
a clip goes in only if the pipeline can show it meets the condition, and a clip with no record stays out.

On 2026-12-11 he settled the other half: clean frames are enough, and the audio does not need screening. So the check is
the picture only, and nothing waits on an audio check.

`reviewMethod: "screened"` on a clip means its `video.screen` record carries `womanSeen: false`, `framesChecked` (six or
more), a `method` that says how the frames were taken and looked at and what that covers, and the date. Both
`tools/content/lib.mjs` `checkItem` and `js/explore-engine.js` refuse anything less, and a screened clip may not claim any
viewing check. A record may say what was heard; it is never the reason a clip is in or out.

The record is kept with its evidence: `clip-screen/<youtube id>/screen.json` plus the frames themselves, so a screened
clip can always be shown to have been looked at rather than assumed. `tools/content/screen-check.mjs` checks that the
record matches the files it names: every frame exists and is a real image, the timestamps and the frames match one to one
and run in order, the method and the coverage say what was checked and what that leaves out, and a record that clears a
clip has found no woman in its frames.

### Where the two scholars stand

Nine clips of theirs are in the catalog, on the owner's own statement of 2026-12-23 that he had reviewed them. No clip of
theirs has been frame-screened, so nothing else of theirs is in. The frames can be taken: the cloud browser plays a clip, and seeking plus a screenshot gives the real frame at any timestamp.
`clip-screen/nfNri00S49g/` is the worked example, three frames of a 54 s clip at 0:05, 0:25 and 0:45, each looked at and
none of them showing anyone but the speaker. It stays out on the six-frame minimum, and it is the procedure's example
rather than an admission. `content/clip-catalog.json` records the state in `emptyReason`.

The clips already in the app are untouched by this: they rest on the owner's own statements of 2026-12-05 and
2026-12-23 that he had reviewed and approved them, or on his trust in the source, not on a claim this pipeline made.

## The empty state

`content/clip-catalog.json` `appEmptyState` holds the words the page shows when nothing in the library passes the rule,
and `content:validate` fails if `js/explore.js` stops carrying them unchanged. The page says what a clip is and nothing
about how it was approved.

## Tests

`tests/e2e/clips.js`, six checks:

1. the groups hold exactly the clips the policy allows, each clip in one group, biggest subject first;
2. a screened clip with a full record plays and is in the catalog, and what its record says was heard changes nothing;
   with no record, no frame result, a woman in the frames, too few frames or no method it is refused and absent; a
   screened clip that claims a viewing check is refused; a scholar the owner did not name cannot take the route at all;
3. the page holds the same count the engine allows for the range in force, every allowed clip in that range has a tile,
   the subjects add up under their Arabic names, the two length chips are 44px or more each way at 390 wide, widening
   to every length shows every allowed clip, and there are no page errors;
4. `tools/content/screen-check.mjs` refuses a frame that is not a whole JPEG or PNG of at least 160x90, whatever its size,
   and passes the frames kept here;
5. a screened clip of each named scholar renders with the scholar's own name on its tile;
6. with no admissible clip the page shows the empty line in the file's own words, and the file names the two scholars whose
   other clips are held back and points at the screen records.
