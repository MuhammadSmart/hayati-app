# Clip catalog (issue #36)

The clips the app already carries, laid out by the subject each clip carries in its own title, so a subject can be
opened on purpose instead of waited for. `#clips`, linked from the Videos tab and from the Learn page.

## What decides whether a clip is in the catalog

One rule, and it is the video policy's rule, not a second one. `HayatiExplore.clipsByTopic` calls `videoAllowed` on
every item before the page sees it, so a clip that the policy refuses cannot appear here, by a link, a search or a stale
cache. The policy asks for:

- an approved source and the speaker's own channel (`content/video-policy.json` `sources`);
- a length between 60 and 600 seconds (`minSeconds`/`maxSeconds`);
- published, and no segment (`start`/`end`), so the player cannot be scrubbed past the clip;
- an approval route that fits the speaker: the owner's own statement, the trusted sources, or, for the two scholars he
  named on 2026-12-10, the screen record described below.

The catalog adds nothing to that list. It groups and it links.

## Grouping

By `video.topic`, which the collector sets from the clip's own title. Subjects with the most clips come first; clips
inside a subject are ordered by title. The subject names live in `VID_TOPICS` in `js/explore.js`, in both languages, so a
subject never shows its raw key.

Today: 249 clips in ten subjects (معنى الحياة 143, دين 33, قرآن 19, أسرة 16, مشاعر 9, نفسك 9, تربية 6, تواصل 5, أخلاق 5,
مسؤولية 4). Screenshots: `clip-catalog/phone-390.jpg`, `clip-catalog/desktop-1366.jpg`.

## The screen record (the two scholars the owner named)

On 2026-12-10 the owner named إياد قنيبي and أحمد السيد and said he trusts the scholar himself, so their own channel needs
no per-clip review by him. The same message set a condition: no music, and no women on screen. That condition is a
condition on this content, and naming a scholar says nothing about it, so it is enforced by exclusion and never by claim:
a clip goes in only if the pipeline can show it meets the condition, and a clip with no record, or a record that could
not establish a half, stays out.

`reviewMethod: "screened"` on a clip means its `video.screen` record carries `womanSeen: false`, `musicDetected: false`,
`framesChecked` (6 or more), a `method` that says how the frames and the audio were checked and what that covers, and the
date. Both `tools/content/lib.mjs` `checkItem` and `js/explore-engine.js` refuse anything less, and a screened clip may not
claim any viewing check.

The record is kept with its evidence: `clip-screen/<youtube id>/screen.json` plus the frames themselves, so a screened
clip can always be shown to have been looked at rather than assumed. `tools/content/screen-check.mjs` checks that the
record matches the files it names: every frame exists and is a real image, the timestamps and the frames match one to one
and run in order, the method and the coverage say what was checked and what that leaves out, and a record that claims an
admission has established both halves.

### Where the audio half stands

The visual half can be shown. The cloud browser plays a clip, and seeking plus a screenshot gives the real frame at any
timestamp; `clip-screen/nfNri00S49g/` is the worked example, three frames of a 54 s clip at 0:05, 0:25 and 0:45, each
looked at.

The audio half cannot be shown from the environment this was built in: the video cannot be downloaded (yt-dlp asks for a
sign-in), YouTube's own sampled frames return 403 without a signed token, and an AudioContext in the cloud browser hangs
the page. So no clip from those two scholars is in the catalog yet, and `content/clip-catalog.json` records exactly that
in `emptyReason`, along with the two sources held back.

The clips already in the app are untouched by this: they rest on the owner's own statement of 2026-12-05 that he had
watched and approved them, not on a claim this pipeline made.

## The empty state

`content/clip-catalog.json` `appEmptyState` holds the words the page shows when nothing in the library passes the rule,
and `content:validate` fails if `js/explore.js` stops carrying them unchanged. The page says what a clip is and nothing
about how it was approved.

## Tests

`tests/e2e/clips.js`, four checks:

1. the groups hold exactly the clips the policy allows, each clip in one group, biggest subject first;
2. a screened clip with a full record plays and is in the catalog; with no record, no music result, music found, a woman
   in the frames, too few frames or no method it is refused and absent; a scholar the owner did not name cannot take the
   route at all;
3. the page holds the same count the engine allows, every allowed clip has a tile, the subjects add up, every subject has
   a name in both languages, and there are no page errors;
4. with no admissible clip the page shows the empty line in the file's own words, and the file names the two sources held
   back and points at the screen records.
