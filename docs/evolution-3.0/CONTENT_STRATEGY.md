# Content strategy

## Two sources, never mixed
1. **On-device dataset items** (Islamic): built at run time from the verified files that ship with the app, never typed:
   - ayah cards (the FEED_AYAHS list plus the person's favourite ayahs), with al-Muyassar tafsir on tap
   - 40 Riyad as-Salihin hadith a day (≤ 420 characters, with their references)
   - adhkar from the Hisn al-Muslim categories used by the calm round
   - 14 Quran questions a day: which surah is this ayah from, how many ayahs in this surah, complete the ayah

   The pool rotates by day. Each item can be rebuilt from its id (`islamicById`), so saves and reviews work on any day.
2. **Editorial packs** (everything else): original Hayati text in `content/packs/*.json`, with a named source, CC BY 4.0, and an honest verification status (CONTENT_VERIFICATION.md).

Videos are a third, small source: the curated lecture shorts already in 2.2 (AMGAD_SHORTS) and the person's own clips. They load only after a tap and need internet.

## Coverage at release (validator output, 2026-12-05)
| Category | Items | Formats used |
|---|---:|---|
| programming (C, data structures, debugging) | 48 | article, fact, quiz, code, flashcard, true/false |
| arabic (nahw, sarf, imla', balagha, vocabulary) | 40 | article, fact, quiz, flashcard, true/false |
| science | 28 | fact, article, quiz, true/false, flashcard |
| logic (puzzles, reasoning) | 26 | puzzle, quiz, true/false |
| personal growth | 23 | article, fact, quiz |
| general knowledge | 22 | fact, quiz, true/false, flashcard |
| finance (money literacy, no product advice) | 18 | article, fact, quiz |
| history | 16 | fact, article, true/false, flashcard |
| health (public guidance only) | 12 | fact, true/false, flashcard |
| language (English) | 12 | flashcard, quiz |
| geography | 12 | fact, quiz, flashcard |
| tech (security, the web) | 9 | fact, quiz, flashcard |
| **total** | **266** | 8 formats, 5 learning paths |

Paths: C pointers (c-pointers), data-structure basics (ds-basics), money basics (money-basics), nahw basics (nahw-basics), the solar system (solar-system).

## Freshness and sustainability
- **Within a session**: everything shown is excluded from later sets.
- **Across days**: items seen in the last 3 days lose 2 points, in the last 14 days 1 point; finished items sink further. The on-device Islamic pool and Today's two discoveries change daily.
- **Over months**: 266 editorial items will not last a daily heavy user forever. Packs are designed to be added without code changes: write a pack, validate, regenerate the manifest, commit (workflow in CONTENT_ARCHITECTURE.md). Target: one new pack or path a month. Packs are cached by the service worker, so new ones arrive with the next release and then work offline.
- **Quality over volume**: no generated filler, no scraped text. A smaller verified pool beats a large unverified one; `needs-review` items are hidden, not shipped.

## What is deliberately not included
Hadith or Quran text inside editorial packs; fatwa-style rulings; medical or financial advice for a person; news or anything that dates quickly; third-party feeds.
