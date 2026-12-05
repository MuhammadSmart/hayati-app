# Visual review

Screenshots were taken with the synthetic populated profile (tests/fixtures/populated.js, no real data) on 2026-12-05 at 16:10 Cairo time.
- Sizes: 390x844 phone, 820x1180 tablet, 1366x900 desktop.
- Arabic and English; light, plus dark on the phone.
- `before/`: 2.2, 40 images (today, feed, pause, deen-courses, quick).
- `after/`: 3.0, 48 images (today, explore, learn, library, feed, pause).

Full-page captures turn off `content-visibility:auto`, so cards below the fold are drawn. In real use those cards render as they scroll into view.

On full-page phone captures the fixed bottom bar shows up in the middle of the page. That comes from the capture method; on a real screen the bar sits at the bottom.

## What changed, screen by screen
| Screen | Before | After |
|---|---|---|
| Today (phone) | hero → Now → Pause card → priorities | hero → "Got time?" (one row of entries that scrolls sideways) → Now → today's discoveries (a question and a fact, as real cards) → priorities |
| Today (desktop) | two lanes | same lanes; the discoveries sit at the top of the second lane, beside the hero |
| Explore | did not exist (the feed was 10 swipe cards) | controls, then a set of cards. Each type has its own surface: magazine article, dark puzzle, paper Quran question, calm hadith/dhikr, code on dark. Then a stopping card, continue, coloured collections and folded settings |
| Learn | did not exist | path cards with a coloured top edge by topic, progress bars, then due review and hifz |
| Library | did not exist | tabs (saved, in progress, finished, notes, history) and an empty state that says what to do |
| Feed | "healthy feed" with a cap and a night lock | "calm round", the same deck without the cap message |
| Navigation | Today · Worship · Add · Progress · More | Today · Explore · Add · Worship · More; the desktop sidebar is grouped into Daily life and Discover |

## Problems found in review and fixed
1. **Controls widened the phone page** (English, 390 px): the page scrolled sideways to 670 px. Cause: column flex rows with `flex-wrap:wrap`, so each line took the width of its widest content. Fix: `flex-wrap:nowrap` on the phone rows, `minmax(0,1fr)` on the grid, `min-width:0` on the chip rows. A test now checks this.
2. **Now pushed below the fold on Today**: the discover card had six large buttons and two full cards inside it, so Now started at about 1,870 px on a phone. Fix: the discoveries became their own card under Now, and the entries became one compact row on phones. Now starts at 706 px at 390x844, which a test checks.
3. **Stretched puzzle card on desktop**: in the two-column set the dark puzzle card stretched to match the quiz beside it, leaving a large empty dark block. Fix: `align-items:start`. Dense grid packing was rejected because it moves cards out of reading order.
4. **Arabic minute counts**: "7 دقيقة" and "15 دقايق" were wrong. A helper now gives دقيقة / دقيقتين / 3–10 دقايق / 11+ دقيقة in Learn, the stopping card, the reminder options, Now and "why this?".

## Still not ideal
- The phone hero is tall, so Today's first screen holds only the hero, "Got time?" and the top of Now.
- The library screenshots show the empty state, because the fixture has no saved items. The filled states are covered by tests, not screenshots.
- On wide screens a set with an odd number of single-column cards leaves one half-row empty.
