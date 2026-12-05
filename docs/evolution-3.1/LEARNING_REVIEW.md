# Learning review (3.1)

## What changed
- **Four levels shown in Learn and kept apart in the data**, instead of one "done":

| Level | Rule | Shown as |
|---|---|---|
| Exposure | the card was on screen: `seen`, from the visibility check | «شفته / Seen» |
| Practice | answered (`a` stored) or finished (`done`) | «اتمرّنت عليه / Practised» |
| Understanding | answered right again after a spaced gap: Leitner box 2 or higher | «ثبت معاك / Understood» |
| Completion | every item of a path is done | «مسارات خلصت / Paths done» |

- **Exposure is honest now.** In 3.0, every generated item was marked seen whether or not it appeared on screen. That inflated "seen" and pushed fresh items aside as if they were repeats.
- **Explore and Learn are one system.**
  - A question answered anywhere enters the same review queue.
  - Explore's Learning tab lists the paths and the review count.
  - Today offers to continue a started path, using the featured index's path list, so the library does not load.
- **Interactive explainers** are lessons you step through:
  - memory and pointers, recursion frames, bubble and insertion sort with counted comparisons and swaps, binary and two's complement;
  - i'rab and timelines are held in review.
  - Each has Next/Back, optional Play (which stops at the last step), and a text description of every step. Reduced motion is respected.
- **Flipping a flashcard** or using a hint is recorded as `started`, not `opened`, so "practice" is not claimed for a glance.

## Spaced-repetition audit
- `HayatiExplore.review(prev, correct)` uses Leitner boxes with gaps of 1, 3, 7, 16 and 35 days. A wrong answer goes back to box 1.
- The test "answering a question … comes back on the due day in Learn" proves the item is due on the right day and appears in the review.
- Limits:
  - Flashcards are self-graded.
  - There is no cap on how many reviews pile up. The review button takes 12 at a time.
  - Box 5 has no "retired" state: it keeps returning every 35 days. That is acceptable for retention, and documented here.

## Not done
- No placement test. Paths are still 5–8 items (5 paths, 32 items).
- "Understanding" is a proxy (a right answer after a gap), not a measure of comprehension.
