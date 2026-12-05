# Personalization engine

`js/explore-engine.js` (`window.HayatiExplore`, also a CommonJS module for tests). Pure and deterministic: no DOM, storage, network or clock.

## Inputs
- **item**: id, type, category, tags, difficulty 1–3, estimatedDuration (s), verificationStatus.
- **profile** (`settings.explore`): interests, cats (topic affinity −3..3), tags (−3..3), hidden topics, not-interested ids, level.
- **ctx**: seed, minutes, intent, calm, online, history (library records), now, only (topic filter), exclude (ids already shown this session).

## Exclusions (`blocked`)
needs-review · not interested · hidden topic · already shown in this session · outside the topic filter · video when offline · longer than the time budget (1 min: 75 s, 5: 300 s, 10: 600 s, 15: 900 s, 30: 1500 s) · not a video when the mood is "watch".

## Score
| Signal | Effect |
|---|---|
| interest match (unless filtered to one topic) | +1 if in interests, −1.2 if not |
| topic affinity | × 0.4 per point |
| tag affinity (sum, clamped ±3) | × 0.35 per point |
| mood | multiplies by a per-type weight (e.g. read: article 1.6, video 0.1; challenge: puzzle 1.5) |
| difficulty | −0.3 per step away from the person's level |
| novelty | unseen +0.6; seen < 3 days −2, < 14 days −1, older −0.3; done −1 more |
| calm (evening) | ayah, dhikr, hadith, fact +0.4; difficulty 3 or code −0.6 |
| quality | dataset or editorial-checked +0.15 |
| jitter | + hash(seed, id) × 0.5, stable within a session |

## Collection (variety)
Size by time (2, 4, 6, 7, 10; 6 for "any"). First pass takes the best items with at most a third of the set from one topic or one format, and never two neighbours from the same topic. If that cannot fill the set, a second pass fills the rest, placing each item where neither neighbour shares its topic when such a place exists. Filtering to one topic turns the variety rules off.

## Feedback
- More / less like this: ±1 on the topic and up to four tags, clamped to ±3.
- Not interested: id added to `no` (keeps the last 500).
- Hide topic: category added to `hidden` (can be undone by choosing it again in interests).
- Reset recommendations (two taps): clears affinities, not-interested and hidden.

## Explanations
"Why this?" lists only true reasons: one of your interests, you asked for more about these tags or this topic, fits in N minutes, matches your mood, new to you / opened before and not finished, a calm pick for the evening, from the verified sources inside the app; or "for variety" when nothing else applies.

## Tests
"engine: deterministic, varied, fits the time, respects not-interested, hidden topics and review status" in tests/e2e/explore.js, plus the journey tests that drive the engine through the UI.
