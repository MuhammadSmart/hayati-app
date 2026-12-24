# Video content policy v2 (2026-12-05.8)

> **Source list updated on 2026-12-09 (issue #36).** The review rules below are unchanged and still current (policy v3).
> The source list is no longer three: Dr Ahmad Abdel Moneim, Sheikh Ahmad Al-Nufais and Dr Abdulrahman Thaker
> Al-Hashimi were added, each on its verified channel, with the evidence and the look-alike channels that are not used:
> see `docs/evolution-3.4/VIDEO_SOURCES.md` and `content/video-policy.json`. Nothing in this document is relaxed by that.

This replaces the 3.1 video catalog. The viewer, the content pipeline and the recommendation engine were kept. What changed is the catalog, the eligibility rule and the review workflow.

## The policy (content/video-policy.json)
- **Sources.** Only three:
  - Sheikh Amjad Samir (الشيخ أمجد سمير)
  - Yasser Al-Hazimi (ياسر الحزيمي)
  - Fahem Podcast (بودكاست فاهم)

  Each must be on one of its verified channels below.
- **Every published clip must satisfy all of these,** recorded by a person who watched the entire clip:
  - Picture, sound, intro, middle and outro were all watched.
  - No music anywhere.
  - No woman at any point.
  - No woman in the thumbnail.
  - Beneficial content.
  - An honest title.
  - The excerpt does not distort the speaker's meaning.
  - Plus the date and the reviewer's name.
- **Unknown is never approval.**
- **Whole videos only, 30 s to 15 min.** Over 5 min needs a written reason. Timestamped excerpts are refused, because the YouTube player can be scrubbed outside a segment.
- **Topics:** islam, quran, self, family, parenting, communication, emotions, character, responsibility, meaning.
- **Generic role tags** for the coming Life Roles system: self, worshipper, spouse, parent, child, family, friend, worker, community.

## Channel verification
Checked on 2026-12-05 from YouTube's own channel pages and channel search: name, handle, verified badge, subscriber count, and the links between channels.

| Source | Channel | Evidence |
|---|---|---|
| Amjad Samir | @amgad_samir (UC_FFy2YxiElNMba-t-6VwTA) | Main channel, 884K subscribers, no verified badge. Links to the scholarly channel. |
| Amjad Samir | @قناةأمجدسميرالعلمية (UCoFflcHXUS78RlNMQJDbNGw) | "أمجد سمير \| القناة العلمية", 128K subscribers, linked from the main channel |
| Yasser Al-Hazimi | @ybh_1000 (UC5Tdzct1NlgjX1CsmnGuWGg) | "ياسر الحزيمي \| القناة الرسمية", verified badge, 1.51M subscribers. The handle matches his Snapchat (ybh100). |
| Fahem Podcast | @Fahem.Podcast (UCuIayeub56xP83u7u-_d-SQ) | Verified badge, 1.5M subscribers |
| Fahem Podcast | @fahem.podcast.videos (UCHsCmuI9Tc3a5YDA1Zll74Q) | "قناة المقاطع" (clips channel). The main channel links to it and it links back. 75.1K subscribers. |

**Not used:**
- **Fan or re-upload channels:** @qtofAmjadSamir (verified, but describes itself as selected clips by fans), @FahemPodcast (describes itself as a fan page), and dozens of small channels named after the speakers.
- **@Mashura_ksa:** a Saudi Broadcasting Authority programme Yasser Al-Hazimi presents, not his own channel.
- **@amgadsamirmusic:** a different person, a musician.

**The owner should confirm** that the Amjad Samir main channel (no verified badge) is the one they mean. It is the one the app's built-in list used since 2.x, and 94 approved clips come from it or the linked scholarly channel.

## Results
| Measure | Number |
|---|---:|
| Previous videos removed from the app | **103**: all 97 published clips from 47 channels, plus the 6 held ones |
| Of these, from an approved source | 15 Amjad Samir shorts. They were removed as published, re-collected under the new rules and are among the approved clips below. |
| The old built-in list of 90 Amjad Samir shorts (js/pause.js) | removed from the code. 87 were re-collected; 3 were skipped (under 30 s or unavailable). |
| **Approved videos** | **236**: Amjad Samir 94 (129 min), Yasser Al-Hazimi 66 (252 min), Fahem Podcast 76 (192 min) |
| Re-uploads kept once | 32: the same clip on Fahem's main and clips channels (30), and two Yasser Al-Hazimi re-uploads. The main channel's copy, or the earlier upload, was kept. |
| **Pending review** | **0** |
| **Rejected** | **0** |
| Skipped automatically by the collector | 106: 14 under 30 s, 92 over 15 min |
| **Total approved viewing time** | **573 min (9.6 hours)**. 201 clips are 5 min or shorter, 35 are 5 to 15 min. |

### How the 236 clips were approved
- **Collected by the tool, approved by the owner.** The collector found 268 clips on the five verified channels. No tool watched or listened to any of them.
- **32 were the same clip twice.** After the approval the content build refused them as duplicates: same title, same length. One copy of each was kept, so 236 are published. The collector and the apply script now refuse re-uploads.
- **The approval is the owner's statement.** On 2026-12-05 the owner wrote in chat that they had reviewed every clip in the queue and approved them ("أنا راجعت كل الفيديوهات ووافقت عليها"). They asked for the clips to be published without filling in the review page.
- **How it is recorded:**
  - Each clip has `reviewedBy: "owner"`, `reviewedAt: 2026-12-05` and `reviewMethod: "owner-statement"`.
  - Each clip's `reviewNote` quotes that statement.
  - The seven checks are recorded as true on the strength of that statement. They were not ticked clip by clip.
  - `npm run content:report` shows how many approvals came from each method. A clip reviewed later on the review page is recorded as `reviewMethod: "review-page"`.
- **What this means:**
  - **Topics and role tags are suggestions from the title** (`topicsSuggested: true`). They were not corrected by a person. 143 clips fell to the default topic "meaning". The topic filter is therefore rougher than the speaker filter.
  - **Clips over 5 min (35) carry the owner's statement as their note,** not a reason written for each clip.
  - **New clips go through the review page.** `collect-videos.mjs` adds them as pending, and they stay hidden until reviewed.

## The review workflow
1. **Collect.** `node tools/content/collect-videos.mjs` reads only the five policy channels (Shorts and Videos tabs). For each clip it checks the watch page: channel id, playable, embeddable, not live, not unlisted, family-safe and real length. It adds new clips to `content/review/videos.json` as pending. Topics and role tags are suggested from the title only (`suggested: true`) for the reviewer to correct.
2. **Review.** Serve the repo (`python -m http.server 8790 --bind 127.0.0.1`), then open http://127.0.0.1:8790/tools/review/videos.html. For each clip the page shows:
   - the player, loaded only on a tap, with a note when it played to the end;
   - both thumbnails;
   - the seven checks, the topics and the role tags.

   Approving needs every check, a topic and the reviewer's name. Rejecting needs a reason. Decisions stay in that browser until exported.
3. **Apply.** `node tools/content/apply-video-review.mjs video-review-YYYY-MM-DD.json`:
   - Approvals move into `content/packages/videos.json` with the checks, reviewer and date.
   - Rejections stay in the queue, so they are never offered again.
   - Any incomplete approval stops the whole file; nothing is written.
   - So does a re-upload of a clip already approved (same title and length): the same clip is approved once.
4. **Publish.** `npm run content:measure-frames && npm run content:build && npm run content:validate`, run the tests, then ask before pushing. Content updates need no app release.

`publish.mjs` refuses videos. The validator refuses a published clip that:
- has a missing or untrue check;
- comes from an unknown source or channel;
- is an excerpt;
- has a length outside the limits.

## Enforcement in the app
`HayatiExplore.videoAllowed` (js/explore-engine.js) runs inside `isContentPublishable` in both discover and direct mode, so it covers every path:
- Explore sets and the Videos tab, the viewer, search and related items;
- Today (the shortcut uses the approved count in the featured index, so Today still loads no package), Now and the calm round;
- saved links, old cached packages and last-known-good copies (3.1 clips have no review fields, so they never pass).

Other parts:
- The engine's sources, channels and checks must equal the policy file; the validator compares them.
- Saved records of removed clips stay in the Library data and are not shown as playable.
- **The owner's own clips** (Pause settings) follow the same policy:
  - Adding a clip needs four required boxes covering the seven checks.
  - Clips added before this change are listed as "waiting for your review" and play nowhere until reviewed.
- **Speaker filter** in the Videos tab: الكل, الشيخ أمجد سمير, ياسر الحزيمي, بودكاست فاهم (plus مقاطعي when own clips exist). The viewer follows it.

## Provider-controlled elements (not fully controllable)
- **End screens and pause overlays.** YouTube may show its own suggestions at the end or on pause. With `rel=0` they come from the same channel, but they still appear and can be tapped.
- **Ads.** youtube-nocookie.com reduces tracking, not ads. A monetised video can show ads chosen by YouTube. The app cannot block them without breaking YouTube's terms.
- **Changes after review.** A channel can change a thumbnail or title after the review. `npm run content:media` archives clips that disappear, move off an approved channel or change length, but it cannot detect a new thumbnail. Re-review periodically.
- **Watching outside the app.** Tapping the YouTube logo inside the player opens YouTube itself, with its full recommendations.
- **Poster images** come from i.ytimg.com when a tile is on screen.

## Tests
tests/e2e/videos.js, 10 tests:
1. Engine: every check null, missing, false or not boolean; pending, rejected, old-style, other source, wrong channel, excerpt, no reviewer, length limits, own clips.
2. Every path shows approved clips only.
3. Honest empty states with no approved clips (the state before the owner's approval, and after any future removal).
4. Today decides through the featured count without loading a package.
5. The speaker filter, and the viewer following it.
6. Last-known-good fallback to the old catalog shows no clip.
7. Saved records of removed clips.
8. Own clips: hidden until reviewed, and the required checklist.
9. The validator.
10. The review page → export → apply → validate, end to end, on a temporary copy, including a tampered export and a re-upload being refused.
