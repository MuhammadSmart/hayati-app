# Personalization review (3.1)

## Signals (all stored on the device only; no telemetry)
| Signal | Source | Effect |
|---|---|---|
| Interests | picker, first visit | which topics are eligible |
| More / less like this | ⋯ menu | topic and tag affinity (bounded −3..3) |
| Not interested | ⋯ menu | item never shown again |
| Hide topic | ⋯ menu | topic leaves every set until restored |
| Report a problem | ⋯ menu (3.1) | item removed from sets, listed under Library › Reported |
| Seen (3.1: only after the card was really on screen) | visibility check | novelty: fresh items first; recently seen items pushed back |
| Opened / started / progress / done | taps | done items ranked lower; reading progress kept |
| Time budget, mood, level, evening calm | filter sheet and settings | which formats and lengths fit |
| Video channel | viewer | consecutive clips from different channels |

## What 3.1 fixed
- **Freshness used fake history.** In 3.0 everything generated counted as seen, so unseen items looked stale. Now only
  real views count. The test "history is honest" checks that cards never scrolled to stay unrecorded.
- **"Not interested" and reporting reach every path**, because removal happens in the set, the viewer list and the prefs.
- **Explainable.** "Why this?" remains in the ⋯ menu. It explains interest match, mood, time fit, novelty and calm mode.

## Limits
- **No learning across devices.** There are no accounts, by design.
- **The ranking is a hand-tuned score, not a trained model.** With one user and no telemetry, nothing else is honest.
- **The pick of the day ignores history on purpose,** so it stays the same all day.
