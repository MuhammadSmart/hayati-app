# Explore design

## Screen (top to bottom)
1. Header: "استكشف" with links to Learn and My library.
2. If the optional night lock is on and it is night: a calm block with a one-tap unlock for tonight.
3. First visit only: the interests picker. Fourteen topics, five suggested (islam, science, arabic, general, logic), not everything on. Save, or close with the suggestions.
4. Controls: three chip rows. **Time**: 1, 5, 10, 15, 30 minutes, any. **Mood**: surprise me, learn, relax, interesting, read, watch, challenge. **Topic**: all, then the person's interests, then "✎ Interests". On phones each row scrolls sideways inside itself; the page never does.
5. Search (title, summary, tags).
6. The set: 2 to 10 cards depending on the time chosen, one column on phones and two from 900 px (articles and the stopping card span both).
7. Stopping card: "That's the set". Another set, a different topic, or back to your day, all the same size. When nothing new is left: "You've seen everything new here" with start fresh / all topics.
8. Continue: the last article in progress, and paths in progress.
9. Collections: puzzles, Quran questions (or hifz revision when the person tracks hifz), long reads, clips, five-minute lessons, your courses.
10. Explore settings (folded): level, session reminder, calm mode, night lock, reset recommendations (two taps).

## Card anatomy
Kicker (topic label in its colour, format, duration, "online only" for video, "done" when finished) → body by type → source line (with "editorial, not yet reviewed" when true) → actions: ☆ save, more like this, ⋯ (less like this, not interested, hide this topic), why this?

| Type | Interaction |
|---|---|
| fact | read; long facts fold with "read the rest" |
| article | summary card → reader with progress bar, related items, notes, explicit "finished" |
| quiz, code | options → immediate right/wrong with the explanation; schedules a review |
| truefalse | ✓ / ✗ → explanation |
| flashcard | flip → "did you know it?" yes / not yet → review box |
| puzzle | hint (optional) → reveal answer with the reasoning |
| video | poster → nocookie player only after a tap; offline message instead of a broken frame |
| ayah | Uthmani text with ayah numbers, reference; tafsir on tap; open in the mushaf |
| hadith, dhikr | text with the book reference |
| Quran question | options from quran.json; answer shows surah and ayah, open in the mushaf |

## Visual language
Each type has its own surface so a set reads like a magazine page, not a list (hayati-visual-design skill, 3.0 section). Colour marks the topic only on the small label; the card surfaces stay within the 2.1 identity palette. Arabic content keeps `dir="rtl"` in the English UI.

## Today's discover card
Title "Got some time? Make it count"; six buttons (read, watch, learn, challenge, surprise, continue); two of today's discoveries rendered as real cards; links to all of Explore and to a calm minute.
