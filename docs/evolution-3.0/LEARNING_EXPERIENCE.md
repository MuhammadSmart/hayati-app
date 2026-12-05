# Learning experience

## Learn screen (`#learn`)
1. **Due review**: "N to review today" when spaced-repetition items are due; "Start the review" shows them as a set.
2. **Continue**: paths with at least one step done and not finished, with progress.
3. **Paths**: every path as a card (title, summary, level, steps done / total).
4. **Five-minute options**: a lesson, a challenge, Quran questions.
5. **Hifz revision**: "complete the ayah" from the surahs the person memorizes (shown when hifz is tracked).
6. **Your courses**: link to Deen courses (external courses tracked by hand, unchanged).

## Paths
Five paths at release: C pointers (7 steps), data-structure basics, money basics, nahw basics, the solar system. A step is a lesson (article or fact, finished by an explicit "Lesson done ✓") or a check (quiz, code, true/false). The path view lists steps with done / current state and opens the first step not done, also after a reload and from Today ("Continue" in the discover card).

## Interaction and feedback
Every question gives feedback at once: right or not, the right answer, and why (`explain` is required by the validator for quiz and code items). After a quiz, code or true/false item with a body, the body is shown as the follow-up explanation.

## Spaced repetition
Leitner boxes with intervals of 1, 3, 7, 16 and 35 days (`HayatiExplore.review`). A right answer moves the item up one box, a wrong one sends it back to box 1. Flashcards use the person's own "did you know it?". The box and due day are stored in the item's library record. Reviewable types: quiz, true/false, flashcard, code, Quran question.

## What is not there yet
- No placement test; `level` (1–3) is set by hand in Explore settings.
- No certificates or scores (deliberate).
- Paths are short (5–8 steps); longer courses still live in Deen courses / work courses.
