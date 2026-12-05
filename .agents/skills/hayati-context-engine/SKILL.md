---
name: hayati-context-engine
description: Use when adding or changing a "Now" recommendation rule, its ranking, dismissal behaviour, or anything in js/context-engine.js or the Now card in js/today.js.
---
# Hayati context engine (الآن / Now)
**Activate** when touching recommendations, ranking, dismissal/snooze, or the Now card.
## Rules of the engine
Pure and deterministic: `js/context-engine.js` has no DOM, storage, network or clock. All input is one `ctx` object (`now` in ms is injected). Ranking is priority then id, so output never flips. The view (`nowContext`, `nowCard` at the end of js/today.js) builds ctx from stored data and draws; actions open the normal form or screen and never mark anything done.
## Workflow for a new rule
1. State the eligibility condition in terms of real stored data. 2. Give it a stable id (with a suffix when one rule has several targets), a priority, Arabic and English text and a one-line "why". 3. Never infer emotion, health or religiosity from missing records; unlogged is "not logged yet", not missed. Never say logging earns acceptance. 4. Add engine unit tests (eligible, not eligible, boundary, missing data) in tests/e2e/phase6.js. 5. Look at the card in both languages and themes at 390px.
## Failure patterns
Fake urgency, repeating a dismissed item, suggesting a finished activity, suggesting on a past day, numbers not derived from data, a rule that throws on missing fields (the engine catches, but fix it).
## Acceptance
Engine tests pass, dismissal survives reload, disable removes the card and re-enable is reachable in Customize Today, no Now on historical days.

## 3.0: free time
The `discover` rule (prio 40, ctx "free-time") suggests one editorial item that fits the minutes left before the next prayer, or a general "Got time?" when the day's plan is done. It must stay below worship and commitment rules (test "Now offers free-time content only when nothing more important is due" in tests/e2e/explore.js). Its action `{type: "explore", id}` opens the article in the reader or the item in Explore; it never marks anything done. `nowFree()` in js/today.js builds the ctx part.

## 3.2
`nowFree()` picks its item with `HayatiExplore.collection` and the person's profile, so the discover rule obeys the same pipeline as Explore: interests are hard filters, and consumed or already-known items are never suggested. With no interests, there is no discover suggestion.
