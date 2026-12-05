# Video experience (3.1)

> **Superseded for the catalog by video policy v2 (2026-12-05.8).** The 97-clip catalog and the channel list described below were removed. The viewer, the Videos tab and the calm-round card described here are still in use. For the sources, the review rules and the current clips, see [VIDEO_POLICY.md](VIDEO_POLICY.md).

## Before (3.0, confirmed in code)
- Every default clip came from one speaker (AMGAD_SHORTS in js/pause.js, 90 shorts from Amgad Samir's two channels).
- Every clip had a made-up length of 75 seconds (`estimatedDuration: 75` in videoItems()).
- Clips played inline inside an Explore card; there was no way to watch several in a row, filter by topic, or skip a broken one.

## Sources and verification
- The videos package (`content/packages/videos.json`) has **97 published clips from 47 channel names**.
  - 82 come from an agent-verified candidate list.
  - 15 are a selection from the existing Amgad Samir shorts, so the familiar default stays but no longer dominates.
- The full channel table, with why each channel was chosen, is in content/drafts/videos-channels.md.
- Every candidate was checked on 2026-12-05:
  - YouTube oEmbed returned 200, so the clip is embeddable.
  - The watch page reported playable, embeddable and family-safe.
  - Nothing was downloaded.
- Lengths are measured, not guessed. `node tools/content/verify-media.mjs --write` re-checked all 97 clips the same day: 0 unavailable, every length recorded.
  - Shortest 16 s, median 71 s, longest 234 s.
- Clips by topic:

| Topic | Clips |
|---|---|
| islam | 24 (incl. the 15 Amgad shorts) |
| quran | 10 |
| arabic | 10 |
| programming | 10 |
| science | 10 |
| practical | 10 |
| tech | 9 |
| history | 8 |
| curiosity | 6 |

- Language: 68 Arabic, 29 English.
- The owner asked for religious channels too. Quran recitation and tafsir come from official channels:
  - Saudi Quran TV, Sheikh Maher Al-Muaiqly, the Sha'rawi official channel, Rawa'i al-Bayan (Dr. Fadel Al-Samarrai).
  - Others are listed in the channel table.
- 6 clips are held in `content/review/videos.json` for the owner, not published:
  - 3 Khawater clips: may carry background music.
  - 2 Al-Dahih clips: the owner decides on the channel.
  - 1 fiqh ruling on travel prayer: details differ between madhhabs.
- Open review points from the research, which the owner should look at:
  - The Quran shorts' audio was not played, so added effects were not checked.
  - The Abdul Basit channel is a heritage channel, not his own.
  - Yasser Al-Dosari's channel has no verified badge.
  - Three channels are small or unverified (Saudi CERT, the Nabulsi Encyclopedia channel, Fihm AI).
  - Three are news broadcasters (TRT World, Al Arabiya, Al-Araby 2), although the clips are non-political.
- Titles are the channels' own titles from oEmbed. Hashtags and emoji were removed from the displayed title; no other wording was changed.

## The viewer (`#watch`)
- **One clip at a time** in a 9:16 stage. It opens on a poster; **nothing plays until a tap**.
  - The player loads from youtube-nocookie.com and appears only after the tap.
- **One player at most:**
  - Moving to another clip, stopping, or leaving the viewer removes the iframe.
  - Hiding the page sends YouTube's `pauseVideo` command through the iframe API.
- **Moving between clips:**
  - Swipe up or down outside the player.
  - Previous and Next buttons.
  - ArrowUp/ArrowDown and PageUp/PageDown.
  - "1 of N" is announced politely.
- **Controls:**
  - Play/Stop and Save.
  - Captions: asks the player for Arabic captions, and says they appear only when the uploader provided them.
  - More like this / Less.
  - "Not playing? Skip it": records the clip locally, removes it from the list and from suggestions.
- **Attribution:** channel name, measured length, topic, "Online only" chip, source line, and a note that YouTube may show its own suggestions inside the player.
- **Order:** ranked by the person's interests, then rearranged so no two consecutive clips share a channel when another channel is waiting (`vidDiverse`).
- **The list is finite.** The last clip says it is the last; there is no autoplay and no "up next" countdown.
- **Offline:** the stage says clips need internet and Play is disabled. Explore sets drop videos offline.

## Explore's Videos tab
- A grid of posters: 12 at a time, more only with "Show 12 more".
- Topic chips filter the grid, and a tapped tile opens the viewer at that clip.
- Thumbnails come from i.ytimg.com. They are requested only when the person opens the Videos tab or the viewer, the same as the 3.0 inline card.

## Tests
tests/e2e/explore.js, "videos: real lengths, nothing loads before a tap, one player, varied channels, offline label":
- the grid is finite and has no iframe before a tap;
- every length is measured or null;
- the viewer opens on a poster;
- 12 consecutive clips never repeat a channel;
- exactly one iframe appears after Play, and it is privacy-enhanced;
- moving on removes the iframe, and leaving the viewer removes it;
- offline, sets have no clips and the viewer shows the offline message.

## Not done
- Removed videos are detected only when `verify-media` runs, or when the person taps "Not playing? Skip it". The app cannot read a cross-origin player error without loading YouTube's full iframe API script, which would be a new third-party request.
