# Final evaluation (3.0)

The scores below are estimates. They come from walking through the running app, the screenshots and the automated tests. No real use was observed (Hayati has no telemetry), so the most important question, whether the person actually chooses Hayati over social media and enjoys it, is **not measured**. Scores under the 2.x productivity framework are not reused here.

## Scores
| Category | Weight | Score /10 | Evidence | Verified? |
|---|---:|---:|---|---|
| Social-media replacement potential | 20% | 6.0 | content is one tap from Today; sets fit 1–30 minutes; no cap, guilt or night lock; calm evenings (scenarios A–F in USER_JOURNEYS.md, tests "bored", "thirty minutes", "calm round"). Against it: no social layer, little video, Arabic only, a finite pool. | estimated: journeys walked, behaviour not measured |
| Content quality and diversity | 15% | 6.5 | 266 original items in 12 topics and 8 formats, plus daily Quran, hadith, adhkar and Quran questions from the datasets. Validator OK; two automated fact-check passes made 12 fixes. Against it: no item is human-checked yet. | partly: validator and AI review yes, human review no |
| Content discovery and engagement | 15% | 7.0 | time, mood and topic controls; search; collections; "why this?"; continue; today's discoveries; Now's free-time suggestion; no repeats across sets in a session (tests) | yes, by tests and screenshots |
| Learning experience | 10% | 6.5 | 5 paths with lessons and checks; instant explanations; Leitner review that comes back on the due day (test); hifz revision. Against it: short paths, no placement test. | yes, by tests |
| Daily life management | 10% | 8.0 | every 2.2 feature unchanged; all 2.x suites pass. Now starts at 706 px instead of 537 px on a 390x844 phone (still on the first screen). | yes |
| UI/UX and visual quality | 10% | 7.0 | a distinct surface per card type, two columns on desktop, grouped nav. Four problems found in review and fixed (VISUAL_REVIEW.md). The phone hero is still tall. | yes, by screenshots at 3 widths × 2 languages (+dark) |
| Personalization and digital well-being | 10% | 7.5 | interests start partly on; more, less, not interested, hide, reset, why; limits are opt-in; calm mode; no counters or streaks (tests "engine", "save… reset", "calm round") | yes for the mechanics; effect on well-being not measured |
| Performance, accessibility and reliability | 10% | 7.0 | all 14 suites pass; axe 0 critical/serious on 13 routes in light and dark; offline shell and packs with failure-tolerant loading; additive data, so a rollback is safe. Against it: Today costs +128 ms LCP, +118 ms blocking and about 565 KB more (uncompressed) than 2.2 (PERFORMANCE_REPORT.md); no Lighthouse run and no real-device run. | yes, by a CDP measurement (not Lighthouse) |
| **Weighted total** | 100% | **6.8 / 10** (0.2×6.0 + 0.15×6.5 + 0.15×7.0 + 0.1×6.5 + 0.1×8.0 + 0.1×7.0 + 0.1×7.5 + 0.1×7.0 = 6.83) | | |

## The key question
**Would someone choose Hayati over social media in their free time, and enjoy it?**

Sometimes, for the right moments. When they want something worth their time (a puzzle, a short read, a question about the Quran, a lesson they started), Hayati now offers it in one tap and ends politely. When the urge is for people, news or endless video, Hayati does not compete, by design.

The honest estimate is that it can replace part of the idle scrolling for someone who already wants to, not all of it. Using it for two weeks and noting where social media still wins would turn this estimate into evidence.

## What would raise the score most
1. A human check of the editorial packs (status `editorial-checked`), starting with the flagged sources.
2. More packs and longer paths, one a month (CONTENT_STRATEGY.md).
3. More worthwhile video, if the owner approves more channels.
4. Real-device testing on the owner's phone.
