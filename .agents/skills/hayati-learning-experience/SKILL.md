---
name: hayati-learning-experience
description: Use when changing Learn (#learn), learning paths (content/paths), quizzes, flashcards, code questions, puzzles, spaced repetition (HayatiExplore.review, library box/due), hifz revision, or the link to Deen courses. Covers microlearning, interactive content, retention, challenges and course continuation.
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
1. Add or change items in a pack, add the path to `content/paths/<pack>.json`, run `node tools/content/validate.mjs --write`.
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
