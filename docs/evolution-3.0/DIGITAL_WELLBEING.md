# Digital well-being

## Decisions
| 2.2 | 3.0 | Why |
|---|---|---|
| Feed capped at 10 rounds a day, one fewer every week down to 3 | no daily cap | a shrinking allowance treats free time as a vice; finite sets with stopping points do the job without shame |
| Feed hidden and locked at night | calm mode after Isha; night lock optional, off by default | evening is when people want to relax; the person decides whether to lock |
| End card "كده كفاية… قوم" | "That's the set": another set, another topic, back to your day, equal weight | no guilt, real choice |
| No session awareness | optional session reminder (`settings.explore.limit`, minutes) | a limit the person sets is respected; one imposed is resented |
| — | Now's free-time rule sits below worship and commitments | leisure never displaces what matters |

## Built-in stopping points
Every set ends; "another set" is a deliberate tap; the stopping card always offers going back to the day; Today never shows an Explore counter or badge; there are no notifications.

## Things Hayati refuses to measure or show
Time spent, sessions per day as a score, streaks, rank, "you've been away". The library history is for the person (clearable in one place), never a performance graph.

## Night
`isNight()` (bedtime to Fajr) and after-Isha calm: calm content is favoured, hard items avoided, with a visible "calm mode" note and a one-tap "turn off". With the night lock on, Explore and the calm round show a short calm block with a one-tap unlock for tonight.

## Verified by
tests/e2e/explore.js: "the calm round has no daily cap and no night lock by default; the lock is optional", "first visit … finite set with a stopping point", "Now offers free-time content only when nothing more important is due". Real-world effect on the person's social-media use is **not measured**.
