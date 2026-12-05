# Known limitations (3.2)

## Semantic anti-repetition
- **Detection is lexical, not understanding.**
  - The publishing check uses TF-IDF cosine within a language (threshold 0.35, or 0.20 for a lesson and its check).
  - Two items that say the same thing in different words can pass unflagged.
  - Short items (one-line facts, flashcards) give it little to work with.
  - Every flagged pair was resolved by reading both items (61 pairs: 46 share a knowledge id, 15 declared distinct). Pairs the check never flagged were not reviewed one by one.
- **Across languages**, only a shared first source, or at least three shared numbers or Latin names, is caught. An Arabic and an English item on the same finding with different sources and no shared figures will not be linked.
- **Videos have no text** in the catalog (title and channel only), so a clip that repeats an article cannot be detected. Clips are de-duplicated by YouTube id and by re-upload rules only.
- **Knowledge ids cover 123 of 552 published items**: the ones in a flagged pair, plus the new family and career items. Every other item counts as its own piece of knowledge. This is safe (it never hides an item wrongly), but it cannot catch repetition the check did not flag.
- **"Seen" counts as consumed only for items shown whole on their card**: hadith, dhikr, ayah, and a fact of one paragraph up to 420 characters. A longer item only scrolled past stays available in browse lists (Videos, New), but sets skip it.
- **History is per device.** There is no sync. A restored backup brings the history with it, but two devices do not share one.

## Scope decisions
- **The calm round's Quran, hadith and dhikr cards** are a worship space the person opens on purpose. They are not filtered by interests. Only the calm round's clip goes through the pipeline.
- **Today's two picks are pinned for the day**, so they stay on Today after being opened. The next day's picks exclude them.
- **The daily corner** (general information, Q&A, stories, words) shows a section only when its topic is among the interests. When a section is used up, it says so and offers "start again"; it never restarts by itself.
- **The weekly role review lives on the Roles page.** There is no link to it from the Reflect page yet.
- **Role tags** on older items come from the topic (for example career → worker) when an item has none. They are marked as derived and give half the ranking nudge.
- **Role content uses the role as a hard filter**, after interests. A role whose topics are all outside the interests shows an empty state with "add this topic" chips, never out-of-interest items.

## Loading on demand
- **js/roles.js** loads after boot, and only when a role is stored or `#roles` is opened.
  - For a profile with roles, the first screen waits for it: 29 ms in the warm-start measurement, from the shell cache.
  - If it cannot load, the app draws without roles and the Roles page offers "Try again".
  - A request that hangs is skipped after 8 s.
- **js/widgets.js** loads when an interactive item is drawn. That card shows its title and summary until the widget arrives (a few milliseconds from the cache).
- **Everyday Explore still loads every content package**, as before 3.2. Only the interest picker (no topic chosen) skips them, and even then the service worker precaches them in the background after install, for offline use. Loading only the packages of the chosen topics would save more, but was outside this release.

## Content
- The 40 new items (family 20, career 15, personal growth 5) are AI-written and published as `editorial-unreviewed` with their sources named. No person has checked them against the sources yet. Every card says so.

## Pre-existing, not changed in 3.2
- **Saving is debounced by 500 ms, with no flush on `pagehide`.** A change made less than half a second before the tab is closed can be lost. Found while writing the roles tests (they wait 700 ms before reloading). Reported here rather than changed, because the save path is shared by every screen and was outside this release's scope.
- **Number formatting is mixed.** Some counts use Arabic-Indic digits and others Western digits, as before 3.2.
