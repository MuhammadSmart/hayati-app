---
name: hayati-learning-experience
description: Use when changing Learn (#learn), learning paths (content/paths), quizzes, flashcards, code questions, puzzles, spaced repetition (HayatiExplore.review, library box/due), hifz revision, or the link to Deen courses. Covers microlearning, interactive content, retention, challenges and course continuation. Also the interactive-learning skill (3.1): visual widgets (pointer, stack, sort, binary, irab, timeline) and the exposure/practice/understanding/completion distinction.
---
# Hayati learning experience
**Activate when** a change touches viewLearn, pathView, exAnswer, the review queue (dueItems), hifzSet, path files or quiz-type items.

**Inputs** docs/evolution-3.0/LEARNING_EXPERIENCE.md, the path list (`content/paths/*.json`), and the library records of a synthetic profile.

## Rules
1. Learning is active: every lesson of a path is followed by a check (quiz, code, true/false or flashcard). A path has 5 to 8 items, each carrying `path: {id, order}`.
2. Feedback is immediate and explains why the right answer is right (`explain` is required for quiz and code items).
3. Spaced repetition is Leitner: right answer moves the card up a box, wrong goes back to box 1; boxes are [1, 3, 7, 16, 35] days. The due date is stored in `library/<id>.due`; Learn shows "N to review today" when due.
4. Progress is honest: a path step is done only after its lesson is finished or its question answered; "continue" opens the first step not done (also from Today).
5. Dataset questions (which surah, how many ayahs, complete the ayah) are built from quran.json, never typed, and are rebuilt from their id so reviews work on later days.
6. No grades of the person, no leaderboards, no streak loss. A wrong answer is information, not failure.

## Workflow
1. Add or change items in a package, add the path to `content/paths/<topic>.json`, run `npm run content:build` and `npm run content:validate`.
2. Walk the path at 390 px: lesson, check, explanation, next step, leave and come back (reload), continue from Today.
3. Answer a question, move the clock to the due day, confirm it appears in the review (test "answering a question…").

## Acceptance
tests/e2e/explore.js "learn" and "answering" tests pass; every path validates; a reload keeps the position.

## Verification
`node tools/content/validate.mjs`, `node tests/e2e/explore.js`; a manual walk through one path in Arabic and English.

## Common failures
Passive "courses" that are only text; quizzes without explanations; answer index off by one; review items that disappear because their id cannot be rebuilt; counting an opened lesson as finished; a path order that does not match the `items` list.

## Project constraints
Deen courses (#deen-courses) stay as they are (external courses the person tracks); Learn links to them rather than replacing them. Learn has no bottom-nav tab (five-tab limit): it is reached from Explore, More, Today and the desktop sidebar.

## 3.1: interactive learning (this skill is also "hayati-interactive-learning")
- Interactive items (`type: "interactive"`, rendered by js/widgets.js) show a concept step by step in SVG/CSS: memory and pointers, a stack, a sorting pass, binary numbers, i'rab of a sentence, a timeline. Every step has a text description for screen readers; motion respects prefers-reduced-motion; the learner moves the steps, nothing animates on its own.
- Four levels, never mixed up in the UI or the data: exposure (seen), practice (answered or stepped through), understanding (answered right again after a spaced gap: box 2 or higher), completion (a path's items all done). A path shows completion; the review queue builds understanding.
- Explore and Learn are one system: an item answered in Explore enters the same review queue, and Learn's paths appear in Explore's Learning tab.

## 3.4: discovery explains, practice asks (Issue #38)

`HayatiExplore.blocked` refuses quiz, truefalse, flashcard and puzzle in normal discovery (`question-form`), because a
question the person cannot answer teaches nothing when it arrives unasked. Every automatic surface goes through it:
Explore's set and pick of the day, Today's discoveries, Now's free-time item, the calm round, related recommendations and
role suggestions. Question-form items stay exactly where they are asked for: explicit practice, the review queue, a path,
and any list the person opened (`mode: "browse"`, e.g. Newest, the Videos tab, the library). Do not add a new automatic
surface that bypasses `blocked`, and do not lower this to a ranking weight. When everything left in a topic is
question-form, say so plainly and point at Learn and review; never widen interests to fill the screen. Do not reveal an
answer on a card that the person will later be asked.

## Visual lesson standard (Issue #39, prototype approved for iteration)

A lesson that teaches a mechanism is drawn, not described. The figure carries the explanation and the paragraphs support it.

- One idea per lesson, one figure that shows it. If the figure could be replaced by a sentence, it is decoration: rewrite it.
- The drawing is built from data (`pattern: "scene"` in `js/learn-visuals.js`): the lesson names products, quantities, prices and
  step captions. Content never supplies markup.
- Static first: every step's caption is in the page's list, the last step is a still image, and the player only moves between
  captions that already exist. `prefers-reduced-motion` removes the transitions and leaves the figure whole.
- No emoji as illustration, no card grid where a drawing belongs, no animation that only fades text in.
- Numbers that teach must be labelled honestly: an example is marked hypothetical, a percentage names its base, and a claim
  about purchasing power is not turned into a precise figure the example does not support.
- The lesson lives in the preview at `prototype/` until the owner approves the visual standard; it is never linked from the app
  and never enters `content/packages`.
