---
name: hayati-content-experience
description: Use when changing what Explore shows and how it is presented: ranking and variety (js/explore-engine.js), card types and the reader (js/explore.js, css/explore.css), interests and personalization controls, freshness, the Library, Today's discoveries, or the old Healthy Feed (#feed). Covers discovery, feed architecture, diversity, editorial presentation and recommendation quality.
---
# Hayati content experience
**Activate when** touching ranking, collections, card rendering, the reader, interests, feedback controls, Library, or content shown on Today.

**Inputs** the content inventory (`node tools/content/validate.mjs` prints counts per category), docs/evolution-3.0/EXPLORE_DESIGN.md and PERSONALIZATION_ENGINE.md, and screenshots of the set at 390, 820 and 1366 px.

## How Explore works (keep it this way)
- Pure engine: `HayatiExplore.rank/collection/explain/feedback/review` take items, a profile and a ctx; no DOM, storage or clock. Same input, same set (seeded hash jitter).
- Score = interest match, topic and tag affinity (bounded -3..3), intent-by-type weight, difficulty distance from the person's level, novelty (unseen +0.6; seen recently penalised), calm adjustments, a small bonus for dataset items, plus jitter.
- Variety: in a set, at most a third from one topic or one format and no two neighbours from the same topic, unless the person filtered to one topic.
- Items come from editorial packages (content/packages, loaded by js/content-store.js), on-device dataset items (Quran, tafsir, hadith, adhkar, rebuilt from their id by `islamicById`) and videos (curated list plus the person's own clips).

## Workflow
1. Write the question the change answers ("what should I see now, for the time I have?").
2. Change the engine only with a unit check in tests/e2e/explore.js ("engine" test): determinism, variety, time fit, not-interested, hidden topic, needs-review exclusion.
3. Every card type must render in Arabic RTL and inside the English UI (content stays `dir="rtl"`), in light and dark, with 44 px targets and no sideways scroll.
4. Opening is not finishing: articles store reading progress and only become done by an explicit "finished" tap (status only moves forward: seen, opened, progress, done).
5. Every card has: save, more like this, a menu (less like this, not interested, hide topic) and "why this?".
6. Check freshness: three consecutive sets in one session must not repeat; items seen in the last 3 days sink.

## Acceptance
All tests in tests/e2e/explore.js pass; set screenshots at three widths reviewed (docs/evolution-3.0/VISUAL_REVIEW.md); "why this?" gives a true reason for each item.

## Verification
`node tests/e2e/explore.js`, `node tests/e2e/axe.js` (explore, learn and library are in the route list), and a look at the reader and each card type.

## Common failures
Ranking by popularity or time spent; one topic flooding a set; explanations that are not true; marking articles done on open; a card type that breaks in English or dark mode; nested scrolling chip rows that widen the page (fixed in 3.0: rows are `flex-wrap:nowrap` in the phone layout); showing needs-review items.

## Project constraints
No third-party requests except YouTube thumbnails and the nocookie player after a tap. The `#feed` route must keep working (it is the "calm round"). Library is an additive collection: no schema bump, rollback-safe.

## 3.2: one pipeline, strict interests, no repetition, roles
- **Order, in `HayatiExplore.blocked`** (stages 1 to 4 are mandatory on every automatic surface):
  1. publication;
  2. interests and excluded topics (no interests = nothing automatic; "not interested" and hidden topics);
  3. filters (topic, role, offline, time budget);
  4. history and knowledge (in the session, consumed, seen in set mode, known information);
  5. role relevance;
  6. context, novelty and variety (`score` and `collection`).
- **Interests are hard filters.** They apply to sets, New, Videos, Today's picks, the daily corner, role content, Now and the calm round's clip. With no interests, Explore shows the picker. Search, saved items, history and learning paths are explicit access and stay unfiltered.
- **Consumed** (`isConsumed`):
  - opened, started, progress, done or answered, or `c` set;
  - "seen" only for items whole on the card (hadith, dhikr, ayah, a fact of one paragraph up to 420 characters).
  - Recommending, rendering or prefetching never consumes.
  - Set mode also skips anything that was on screen; browse lists (Videos, New) skip only consumed items.
- **Knowledge.**
  - `knowledgeOf(item)` gives the item's keys; `exKnown()` is the cached set of keys of everything consumed.
  - An item whose keys are all known is "known-information".
  - A set never holds two items that share a key.
- **Roles.** `roleBoost` is at most 0.8 and is 0 when the intent is "relax". A role filter (Explore filters, role pages) is a hard filter on `roleTagsOf`, and still runs after interests.
- **Honest empty states.** When a pool is used up, say how many were seen and offer to add a topic or open the history. Never refill with consumed items without an explicit tap ("start again" in the daily corner).
- **Tests:** tests/e2e/discovery.js (engine, order, roles, anti-repetition, shared history, prefetch, exhausted, no interests, daily corner, validator).

## 3.4: discovery explains, practice asks (Issue #38)

`HayatiExplore.blocked` refuses quiz, truefalse, flashcard and puzzle in normal discovery (`question-form`), because a
question the person cannot answer teaches nothing when it arrives unasked. Every automatic surface goes through it:
Explore's set and pick of the day, Today's discoveries, Now's free-time item, the calm round, related recommendations and
role suggestions. Question-form items stay exactly where they are asked for: explicit practice, the review queue, a path,
and any list the person opened (`mode: "browse"`, e.g. Newest, the Videos tab, the library). Do not add a new automatic
surface that bypasses `blocked`, and do not lower this to a ranking weight. When everything left in a topic is
question-form, say so plainly and point at Learn and review; never widen interests to fill the screen. Do not reveal an
answer on a card that the person will later be asked.
