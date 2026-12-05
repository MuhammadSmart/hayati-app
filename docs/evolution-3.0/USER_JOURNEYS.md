# User journeys (scenarios A–F)

Each scenario was walked in the running app at 390x844 with a synthetic populated profile, before (2.2) and after (3.0). Tap counts start on Today with the app open. The automated test that covers each 3.0 journey is named; its result is in TEST_REPORT.md.

## A. Boredom: phone picked up with nothing to do
- **2.2**: Today opens on duties. Scroll to the Pause card, tap "Healthy feed", swipe 10 cards. 2 taps. Friction: the entry reads as "take a break", the deck is small and mostly the same ayat, adhkar and clips. Likely to leave for social media after the deck ends with "that's enough, get up".
- **3.0**: "Got time?" sits right under the hero. One tap on any of its six entries (read something good, watch a good clip, learn something new, solve a challenge, surprise me, and continue what you started) opens a set in Explore. The card also shows two of today's discoveries inline (one question or puzzle, one fact or flashcard), so zero taps reach a real item. 0–1 taps. Test: "bored: Today offers worthwhile things first, and one tap reaches real content".
- **Remaining risk**: content is text-first; someone who wants video gets only curated lecture clips and their own.

## B. Five minutes of free time
- **2.2**: Pause card → "I have 5 minutes" (#quick) → a list of activities to go and do. No content in the app. 2–3 taps.
- **3.0**: Today → any "Got time?" entry → a set of 4 items that each fit in 5 minutes (the default time; anything longer is excluded), with a stopping card. 1 tap. In Explore the time chips switch to 1, 10, 15 or 30 minutes. Now also proposes one item that fits the minutes left before the next prayer when nothing more important is due. Tests: "first visit asks for interests…", "Now offers free-time content…".
- **Friction left**: the first Explore visit asks for interests once (one extra screen, can be skipped with the defaults).

## C. Thirty minutes of free time
- **2.2**: not possible: one round of 10 cards, rounds capped per day and shrinking weekly.
- **3.0**: Explore → "30 minutes" chip → 10 items (2 taps from Today); "Another set" twice gives 30 different items over at least 5 topics and 5 formats (fact, article, quiz, true/false, flashcard, puzzle, code, ayah, hadith, dhikr, Quran question). Articles open in a reader that keeps progress. 2 taps + 1 per set. Test: "thirty minutes: ten varied items, several topics and formats, no repeats across three sets".
- **Friction left**: after many sets in one sitting the editorial pool for a narrow interest list runs low; the stopping card then says so honestly and suggests other topics.

## D. Evening relaxation
- **2.2**: the feed button disappears at night and #feed shows "the feed is asleep". Blocked.
- **3.0**: after Isha Explore switches to calm mode (ayat with tafsir, adhkar, hadith, light facts; no hard puzzles or code), with a visible note and a one-tap "turn off". The calm round (#feed) has no cap and no lock; a night lock exists only if the person turns it on. Test: "the calm round has no daily cap and no night lock by default; the lock is optional".

## E. Everything done (prayers, Quran, work, gym)
- **2.2**: Now has nothing left to say; the app offers no reason to stay.
- **3.0**: Now shows "يومك ماشي كويس. خد حاجة لنفسك" (your day is going well, take something for yourself) with one item; the discover card offers continuing a path or a saved item. Test: "Now offers free-time content…" (ranking), "learn: a path continues where it stopped, across reloads and from Today".

## F. Repeated opens through the day
- **2.2**: the same deck pool; rounds count down.
- **3.0**: sets are seeded per session and exclude everything already shown in the session; items seen in the last 3 days sink in ranking; Today's discoveries change daily; on-device ayah, hadith and Quran-question pools rotate by day; due reviews appear in Learn. Tests: "thirty minutes…" (no repeats), "answering a question… comes back on the due day in Learn".

## Abandonment reasons still open (honest list)
1. No social element (by design: no comments, no following).
2. Mostly text and quizzes; video is limited to curated clips and needs internet.
3. Editorial content is Arabic only.
4. The editorial pool (266 items) is finite; a heavy daily user will start seeing old items within weeks unless packs are added (CONTENT_STRATEGY.md has the update plan).
