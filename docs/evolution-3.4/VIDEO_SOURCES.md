# Three sources added, and the first queue they produced (issue #36, Phase A)

Phase A of issue #36: the owner named three speakers for the short-clips catalog. This is the source registry, the
evidence for each channel, the look-alike channels that are not used, and the first pending queue the collector produced
from them. Nothing here publishes a clip: every candidate waits for the review page.

## What changed

| File | Change |
|---|---|
| `content/video-policy.json` | three sources added (six in all), each with its verified channels, its evidence and the look-alikes that are not used; `updated` moved to 2026-12-09. The review rules are untouched: still policy v3, per-clip review, unknown is never approval. |
| `js/explore-engine.js` | `VIDEO_POLICY.speakers` and `.channels` carry the new sources, and a new `.pairs` list binds each channel to its own source. |
| `js/explore.js` | the speaker chips are the sources that have a clip, in policy order, plus the owner's own clips. Six sources with three of them empty would otherwise be three filters that can only say "nothing". |
| `tools/content/collect-videos.mjs` | `--per-speaker N` (a first queue a person can review), `--source id` (one source per run), a thumbnail check, and the channel-grid fallback described under "Limits". |
| `tools/content/validate.mjs` | a source needs a channel with evidence and both speaker names; a channel cannot sit under two sources; the engine's policy version, speakers, channels and pairs must match the file. |
| `tools/review/videos.html` | a source with an `attribution` note shows it above the clip, so a reviewer never attributes a clip to the wrong scholar from the channel alone. |
| `AGENTS.md`, `.agents/skills/hayati-video-experience/SKILL.md`, `docs/evolution-3.1/VIDEO_POLICY.md`, `content/drafts/videos-channels.md` | the "three approved sources" and "policy v2" wording is replaced by the policy file as the list, and v3 as the version. No rule is relaxed. |

## The sources, and how each channel was verified

Checked on 2026-12-09 from YouTube's own channel pages (title, badges, join date, About links) and the publisher's site.

| Source | Channel | Evidence |
|---|---|---|
| د. أحمد عبد المنعم | إنه القرآن — `UCCy0qwIz722Gi2MtjYlrQeg`, legacy `/user/itsTheQuran` | Joined 2014-11-01. About links: itsthequran.com, library.itsthequran.com, linktr.ee/itsthequran, t.me/itsTheQuraan, soundcloud.com/itsthequran, twitter.com/ItsTheQuran. itsthequran.com is the site that publishes his material and lists the same YouTube channel on its link page. |
| الشيخ أحمد النفيس | Ahmad alnufais \| أحمد النفيس — `UCTY0UNILf_OBsWF2WEv0mLQ`, `@Ahmad_Alnufais` | Ownership badge (تم إثبات الملكية) and the official-artist audio badge, 985 videos, joined 2011-10-05, About links facebook.com/alnufais, twitter.com/ahmad_alnufais, instagram.com/ahmad_alnufais and his Spotify and Apple Music artist pages. |
| د. عبد الرحمن ذاكر الهاشمي | فقه النفس/ مكاني Makany — `UC2hgUdruvEzm4-sxTWrP2zg`, `@MakanyWorld` | Joined 2017-03-08. About links: makany.co, telegram.me/makanyworld, facebook.com/makany.world, instagram.com/makany.world, soundcloud.com/makany_world. The channel description names him as the supervisor of مركز مكاني. |

**Not used** (each is also recorded in the policy file, so the next run does not re-litigate it):
- Same-name channels with no badge, no description and no link to the project: `@د.أحمد عبد المنعم`, `@الشيخ أحمد عبد المنعم`, `@أحمد عبد المنعم`. Several other people share the name (a neurologist, a physics teacher).
- A channel titled "القناة الرسمية للشيخ أحمد النفيس بث مباشر" with no ownership badge: a title is not proof. Plus the usual re-upload and fan channels, and one different person (أحمد راسم النفيس).
- "مقتطفات فقه النفس", whose own title says قناة غير رسمية; "Makany مكاني" which links to artoflife.net rather than makany.co; "دفتر فقه النفس", unverified.

**Attribution is not automatic.** إنه القرآن publishes the project's material and the same site publishes Sheikh Amr
Al-Sharqawi's lectures; مكاني is a centre's channel, not one person's. Both carry an `attribution` note in the policy file
and on the review page: the reviewer confirms who is speaking in each clip before approving it.

## The first queue: 24 pending, none published

Produced by `collect-videos.mjs --per-speaker 12`, one source at a time.

| Source | Pending candidates | What they are | What was verified for them |
|---|---:|---|---|
| الشيخ أحمد النفيس | 11 | Quran recitations and Friday khutbahs, 147–845 s | listing only: id, title and length from the channel's own video grid. Not verified: playable, embeddable, family-safe. |
| د. عبد الرحمن ذاكر الهاشمي | 11 | مجالس فقه النفس and centre talks, 276–814 s | listing only: id, title and length from the channel's own video grid. Not verified: playable, embeddable, family-safe. |
| د. أحمد عبد المنعم | 2 | two talks from an evening session, 524 s and 605 s | listing only: id, title and length from the channel's own video grid. Not verified: playable, embeddable, family-safe. |

- All 24 are `publicationStatus: review`, `reviewStatus: pending`, every check `null`. The app refuses all of them in
  both modes, so none can leak into Explore, the viewer, Today or a saved link.
- The 236 published clips are untouched, and `content/packages/videos.json` is not in this change.
- إنه القرآن produced only two: 28 of its first-page videos are longer than 900 s (its material is long lectures) and 12
  are Shorts whose length the channel page does not state. This is worth knowing before Phase B: his work is long-form.

## Limits, stated plainly

1. **Every one of the 24 is verified as a listing, not as a playable clip.** YouTube answered this machine with a captcha
   (HTTP 429) on every watch page throughout the run, so nothing in this queue was confirmed playable, embeddable or
   family-safe. What was verified, from the channel's own video grid: that the clip exists on that channel, its title, and
   its length. Each item carries `checkedHow: "channel grid"`. Nothing here may be described as playable. The review page
   plays each clip, which is where those three checks get made; a reviewer who finds a clip that will not play rejects it.
   When the rate limit clears, a run on a machine that can read watch pages re-checks them.
2. **Two of the three sources are institutions, not one voice** (see attribution above).
3. **A title-based topic is a hint.** `topicsSuggested` stays true and the reviewer corrects the topics, as before.
4. **This is not a judgment that these 24 are good clips.** Some are events (a summer camp, a football opener, a funeral
   tribute). The collector cannot tell, and the review page exists to.
