# Current product audit (Hayati 2.2, release 2026-12-05.5, before 3.0)

Audited on the running app (local server, synthetic populated profile, 390x844, 820x1180, 1366x900, Arabic and English, light and dark). Screenshots: `screenshots/before/` (40 images: today, feed, pause, deen-courses and quick at three widths, two languages, plus phone dark mode).

## What 2.2 does well
- Day management is complete and calm: next prayer, priorities (top 3), timeline, Quran goal, Now suggestions (js/context-engine.js, priority-ranked, dismissible), record-in-place sheets, past days as records.
- Reliable data: versioned storage (`hayati-v1`, schemaVersion 2), migrations, backups with validation, recovery copies; 70+ end-to-end checks; axe 0 critical/serious.
- Religious content is sourced: Tanzil Quran text, al-Muyassar tafsir, Riyad as-Salihin with references, Hisn al-Muslim.

## Free-time experience in 2.2 (the gap)
| Area | What existed | Problem for free time |
|---|---|---|
| Entry point | The Pause card on Today (2nd in the focused preset) with "One calm minute", "I have 5 minutes" (#quick) and "Healthy feed" (#feed) | Free time was framed as a break from productivity, not as something to enjoy. No entry in the bottom nav (Today, Worship, Add, Progress, More). |
| Healthy feed (#feed, js/pause.js) | 10 swipe cards: ayat from a fixed list (FEED_AYAHS, 47 refs), Riyad as-Salihin hadith up to 300 chars, adhkar from 8 categories, Amgad shorts clips, the person's clips | Daily rounds capped at 10, dropping by one a week to 3 (FEED_MAX/FEED_MIN, feedWeeks); hidden and locked at night ("الفيد نايم"); end card said "كده كفاية… قوم" (that's enough, get up). Same small pool, no topics beyond Islamic text and clips, no personalization. |
| Quick (#quick) | A handful of five-minute activities | Not content: suggestions to do something else. |
| Learning | Deen courses and work courses pages: external courses tracked by hand | No in-app lessons, quizzes, review or paths. |
| Library | Favourite ayahs and clips in their own pages | No unified saved list, no history, no reading progress, no notes. |
| Now | Worship and commitment rules only | Nothing to suggest once the day's plan was done (scenario E). |

## Code findings
- js/pause.js mixed Pause, the feed and night logic; feed limits were hard-coded and guilt-framed.
- js/today.js had no card for free time; TODAY_PRESETS focused = now, pause, priorities, timeline, quran.
- js/shell.js routing and nav had no place for a discovery area; Progress held a bottom-nav slot although it is a weekly destination.
- sw.js cached the shell and datasets; there was no notion of updatable content packs.
- No content schema, validator or manifest; all non-religious content would have had to be hard-coded.

## Scenario summary (details in USER_JOURNEYS.md)
| Scenario | 2.2 taps to first real content | Verdict |
|---|---:|---|
| A boredom | 2 (scroll to Pause card, tap feed) | weak: framed as a break, small pool |
| B five minutes | 2–3 | weak: #quick suggests activities, not content |
| C thirty minutes | not possible | feed capped at 10 cards per round and shrinking weekly |
| D evening | blocked | feed locked at night |
| E all done | 2 | Now goes quiet; nothing new to discover |
| F repeated opens | 2 | the same small pool repeats |

> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.0/screenshots`.
