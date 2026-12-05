# Improvement passes (3.1)

Each pass followed the same loop: look at screenshots or measurements, name what is wrong, fix it, re-run the tests that cover it. No pass added a feature.

## Pass 1: empty sets and a repeated pick
- **Found:** a test with the Quran file blocked showed an empty For-you set. The set had been built before any content arrived and was never rebuilt. The pick of the day could also appear again inside the set below it.
- **Fixed:**
  - A set is rebuilt only when it is untouched (nothing answered or opened) and was either empty while more content has since arrived, or built before the library loaded. Content never changes under the reader.
  - The featured item is excluded when the set is built.
- **Checked by:** content.js "partial content" and "retry", explore.js set tests.

## Pass 2: tablet header overflow
- **Found:** at 768 px every route scrolled sideways (+18 px on Today, +12 px elsewhere). It was already present in 3.0. The header tabs could not shrink.
- **Fixed:** css/app.css, 761–1000 px only: the header gap is smaller, and `nav.tabs` gets `min-width:0` and its own horizontal scroll.
- **Checked by:** a script that measures `scrollWidth - clientWidth` on every route at 768x1024. It reads 0 after the fix (was 18 or 12).

## Pass 3: video inside sets
- **Found:** a clip inside a set was a 9:16 block about 600 px tall on a phone, with its source written twice (title area and source line). It took over the set.
- **Fixed:**
  - A clip in a set is a 16:9 poster (max 560 px wide) with a length badge. Tapping it opens the viewer at that clip.
  - The duplicate source line is hidden for clips.
  - A clip no longer spans two columns.
- **Checked by:** explore.js video test (the poster opens #watch; no player exists until Play is tapped; moving on removes the player). Poster images do come from YouTube's image server (i.ytimg.com).

## Pass 4: Today previews
- **Found:** Today's "discoveries" rendered whole cards. A C code question was about 700 px tall on a phone, which pushed the day's own cards down.
- **Fixed:** two compact tiles (type, title, length) that link to `#item/<id>`.
- **Checked by:** explore.js `#picks .dc-pick`, content.js "Today featured-only" (Today fetches only featured.json, never a package).

## Pass 5: accessibility, honesty of explanations, load cost
- **Found:**
  - axe reported "page-has-heading-one" on the viewer.
  - "Why this?" said "you opened this before" for items that had only been on screen.
  - Lighthouse showed Explore's LCP at 20 s: the first-visit picker was waiting behind the 1.4 MB quran.json, plus hadith and adhkar, which Explore did not need yet.
- **Fixed:**
  - The clip title is the page's h1.
  - The explanation now says "you saw it before but didn't open it" for seen-only items.
  - Explore loads the Quran, hadith and adhkar files only for the tabs and items that use them (not games, not saved, not the picker). Learn loads the Quran only when there is hifz revision or a Quran question due. The viewer and the Library no longer load them at all, unless the Library holds an on-device item.
- **Checked by:** axe.js (watch and games routes added), content.js "history is honest" (asserts the seen-only wording), Lighthouse before and after (PERFORMANCE_REPORT.md): Explore's first visit 3442 KB to 1418 KB, LCP 20.0 s to 9.8 s.

## Not addressed in these passes
- Explore's first-visit LCP is still about 9.8 s under simulated mobile throttling (see PERFORMANCE_REPORT.md for why).
- The phone hero on Today is still tall (a 3.0 note).
