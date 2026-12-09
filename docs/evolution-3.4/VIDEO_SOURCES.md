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
| `tools/content/collect-videos.mjs` | `--per-speaker N` (a first queue a person can review), `--source id` (one source per run), a thumbnail check, and the channel-grid fallback. |
| `tools/content/validate.mjs` | a source needs a channel with evidence and both speaker names; a channel cannot sit under two sources; the engine's policy version, speakers, channels and pairs must match the file. |
| `tools/review/videos.html` | a source with an `attribution` note shows it above the clip, so a reviewer never attributes a clip to the wrong scholar from the channel alone; and for the three sources the owner trusted it offers the trusted approval with the automated checklist instead of the viewing one. |
| `content/video-policy.json` `approval.trustedSource` | the owner's authorization: who, when, exactly which three sources, what it asserts and what it does not. |
| `tools/content/apply-video-review.mjs` | a `trusted` decision publishes a clip with the trusted record, refuses any other source, refuses a record that claims a viewing, and refuses a missing automated check. |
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

## The owner's trusted authorization (2026-12-09)

In writing on 2026-12-09 the owner authorized a source-based approval for three sources: Dr Ahmad Abdel Moneim, Sheikh
Ahmad Al-Nufais and Dr Abdulrahman Thaker Al-Hashimi. He trusts these sources about the absence of music and of women's
appearances and does not require manual viewing of every individual video. That supersedes the per-video viewing
requirement for those three sources only.

What a trusted record says, in the policy and in every published item:

- `reviewMethod: "trusted"`, `reviewedBy` naming the owner's authorization, `reviewedAt` the approval date.
- `trustedSourceApproval`: `authorizedBy`, `authorizedAt` (the owner's date), `basis` (his decision), the automated checks
  that were actually run (`sourceVerified`, `speakerVerified`, `durationChecked`, `titleChecked`, `topicChecked`,
  `duplicateChecked`, `editorialScopeChecked`), `viewingPerformed: false`, and the note that justifies the clip.
- Every viewing check stays `null`: `fullClipWatched`, `musicFree`, `noFemaleAppearance`, `thumbnailChecked`,
  `beneficial`, `titleAccurate`, `contextIntact`. The app refuses a trusted record that claims any of them.
- `availability: "listing"`, `playback: "unverified"`.

Every other source keeps the per-video review unchanged: all seven checks recorded true by the person who watched it, on
the review page, with the clip played to its end.

## What the 24 candidates became

| Outcome | Count | Detail |
|---|---:|---|
| Published under the trusted authorization | 13 | 11 from Sheikh Ahmad Al-Nufais (Quran recitations and Friday khutbahs), 2 talks from Dr Ahmad Abdel Moneim (both titled with his name), 1 explainer from مكاني that names Dr Abdulrahman Thaker Al-Hashimi in its title |
| Rejected, with the reason recorded in the queue | 10 | a football-tournament opener; three summer camps and one summer activity; a farewell tribute; four parts of a specialised series on the psychology of detainees, outside the approved subjects |
| Held, still pending | 1 | «غيث» from مكاني: nothing in its title identifies the speaker, so it cannot be attributed and was not approved |

**Attribution rule applied to مكاني.** It is a centre's channel, not one person's, so a clip is attributed to
Dr Abdulrahman Thaker Al-Hashimi only where its own **title** names him; a clip whose title names nobody is held for
attribution, never dropped silently. The rule is code, not a reading of a list: `attributionOf` and `attributionRefusal`
in `tools/content/lib.mjs`, called by the validator. If a description ever becomes available without an extra request per
clip, the rule widens there.

