# Quran Journey: methodology and sources

What the planner's educational defaults (docs/quran-journey/B-SPEC.md, `METHOD` in js/quran-plan.js) rest on.

This file keeps two things apart:

- **what a source says**, with its exact reference;
- **what the app decided**, labelled "product decision".

No schedule here is presented as universally right. Every default can be changed by the person and their teacher.
The defaults taken from a source are optional starting points, not requirements, and C presents them that way.

The page references come from a local text extraction of the PDF (section 1). The independent review of B did not
authenticate those excerpts separately. Check them against the printed book before any screen quotes or attributes
them.

## 1. Sources read

### Source 1: al-Qasim, *The Easiest Way to Memorize the Noble Qur'an*

- **Author.** Dr Abdul Muhsin bin Muhammad Al-Qasim, imam and khatib of the Prophet's Mosque in Madinah.
- **Edition read.** The English translation published by Taalib al-ilm Foundation for publishing and distribution and
  distributed by IslamHouse:
  https://d1.islamhouse.com/data/en/ih_articles/single/en-the-easiest-way-to-memorize-the-noble-quran.pdf
  The author's works are listed at https://a-alqasim.com/books/. No year of publication appears in the text.
- **How it was read.** The PDF was downloaded and its text extracted locally.
  - The page numbers below are the ones printed in the book.
  - The extraction lost most Arabic letters, including some surah names inside the English text. Where a name was lost,
    this file says how it was resolved.
- **Why this source.** A complete, published method by a qualified teacher. It gives figures for every setting the
  planner needs: the daily amount, the order, the repetition, the review of recent lessons, revision while memorizing,
  and revision after completion.

What it says, by page:

| Page | Topic | What the source says (summarized) |
| --- | --- | --- |
| 37 | Principles | Memorize from one print of the mushaf. Memorize with a Shaykh, a qualified teacher, who corrects the recitation. Memorize every day, because missed days weaken resolve and memorization. Repetition is the foundation. Begin from An-Nas towards Al-Baqarah because it is easier; after completing, review from Al-Baqarah to An-Nas. If there is time for both memorizing and reviewing, give precedence to reviewing. Do not move to a new page before the previous one is perfected. Everyone loses some memorization in the first two years (the "assembly stage"); this is not a reason for sadness. |
| 38 | Daily amount | One page a day. More if memorization is strong. If one page is not possible, whatever one can. Never more than two pages a day. |
| 39–42 | Method for a page | Each verse from memory 20 times. Each verse with the previous one 10 times, to connect them. Each half page 10 times. The whole page 10 times. The worked example is Al-Jumu'ah 62:1–8. |
| 43 | Review of new lessons | Before a new lesson, review from memory what was memorized in the previous five days. |
| 44–45 | Revision while memorizing | Revise from An-Nas up to where memorization has reached, each day, by how far it has reached: An-Nas → Al-Ahqaf (46): half a juz; Al-Jathiyah (45) → Al-Ankabut (29): one juz; Al-Qasas (28) → Al-Kahf (18): one and a half; Al-Isra (17) → At-Tawbah (9): two; Al-Anfal (8) → Al-Ma'idah (5): two and a half; An-Nisa (4) → Al-Baqarah (2): three. The names of surahs 29 and 5 are lost in the extraction. They follow from the table being contiguous. |
| 48 | Importance of revision | Revision with a teacher is recommended. The page cites a hadith as Sahih al-Bukhari 5032 and Sahih Muslim 790. That citation was not checked independently (section 2), and the app does not show it. |
| 49 | Perfecting | After completing, review the whole Quran from Al-Baqarah to An-Nas, five juz a day, finishing every six days, for a whole year. |
| 50–51 | Weekly revision | After perfecting, revise the whole Quran every week in seven portions: Al-Fatiha–An-Nisa; Al-Ma'idah–At-Tawbah; Yunus–An-Nahl; Al-Isra–Al-Furqan; Ash-Shu'ara–Ya-Sin; As-Saffat–Al-Hujurat; Qaf–An-Nas. The source cites Mirqat al-Mafatih 4/1502. It names the portions by a mnemonic whose Arabic letters were lost in the extraction. Two lost names (portions 2 and 5) follow from the preceding portion's last surah. |

### The three tracks and this source

The names sabaq, sabqi and manzil come from the owner's brief (ROADMAP.md). They are not in the book that was read.
The book describes the same three activities without those names:

- the new lesson (pp.39–42);
- the review of the last five days before the new lesson (p.43);
- the revision of everything memorized at a daily rate (pp.44–45), and then of the whole Quran (pp.49–51).

The planner's three tracks map onto these. No source that uses the three names was read (section 2).

## 2. Sources tried and not read

These were looked for and could not be opened by this work, so nothing in the planner rests on them:

- two Medium articles, one on the Madinah takrar method and one on the subcontinent sabaq / sabqi / manzil process
  (HTTP 403);
- sunnah.com, to check the hadith citation on p.48 (HTTP 403);
- an article in the USIM Journal of Quran and Sunnah Studies (connection refused);
- sifatusafwa (HTTP 403).

Search-result snippets from blogs described sabqi as the last 7 to 30 days, or the current juz. They were seen only as
snippets. They were not used for any default.

A later batch can add sources here. Each one needs its exact reference and the page or section it supports.

## 3. The defaults and where each comes from

"Source" means the setting follows the figure of source 1 at the page given. "Interpretation" means the source gives
the figure and the app had to choose how to apply it. "Product decision" means the source gives no figure.

| Setting | Default | Basis |
| --- | --- | --- |
| New memorization, daily amount | 1 page | Source, p.38 |
| New memorization, warning above | 2 pages a session | Source, p.38. A warning, never a refusal. |
| New memorization, order | An-Nas towards Al-Baqarah, each surah from its first ayah | Source, p.37. Interpretation: inside a surah the order stays ayah order. "Forward" (mushaf order) is available. |
| New memorization, repetitions | 20 per verse (stored as `reps`) | Source, pp.39–42. The engine stores it and does not count repetitions; C shows it. The 10× connection and 10× page counts are recorded here for C. |
| Planned days | Every day | Source, p.37 ("memorize every day"). The person chooses rest days freely; a rest day is never a failure. |
| Consolidation schedule | Reviewed on each of the five days after it was memorized (`gaps: [1,1,1,1,1]`) | Interpretation of p.43. The source reviews "the previous five days" before each new lesson; the app turns that into five reviews of each passage, one a day. |
| Consolidation, daily cap | 5 pages | Product decision: five days of one page each. |
| Consolidation window and intervals | Configurable: `gaps({days, every})`, for example every third day for 30 days | Product decision. The source gives only the five-day review. |
| Revision while memorizing | `qasimManzil(inventory)`: ½, 1, 1½, 2, 2½ or 3 juz a day, by how far memorization reaches from An-Nas | Source, pp.44–45. Offered as a suggestion; never applied by itself. |
| Revision after completion | 5 juz a day, a cycle every 6 days | Source, p.49 |
| Weekly revision | Seven portions, `weeklyCuts()` | Source, pp.50–51 |
| Revision, warning above | 100 pages (5 juz) a session | Source-derived: p.49 is the largest daily amount the source gives |
| Revision before new memorization when time is short | The day's list puts consolidation and revision before new memorization | Source, p.37 |
| Extra round after "يحتاج تثبيت" | Reviews after 1, 2 and 4 days | Product decision |
| Missed-day redistribution | Never more than 1.5 times the plan's amount | Product decision |
| Heavy-day warning | Above 102 pages in a day | Product decision: the source's two maxima together (100 + 2) |
| Minutes per page | New 60, consolidation 4, revision 3 | Product decision. Rough, deliberately conservative estimates, always labelled as estimates. |
| Personal estimates | After 5 timed sessions of that kind, the person's own median | Product decision |
| Feedback options | متمكن من المقدار, يحتاج تثبيت, أحتاج مراجعته مرة أخرى | Owner's brief (ROADMAP.md); they only suggest extra consolidation |

## 4. What the app does not claim

- **No universal schedule.** The source itself says "whatever one can" (p.38). The defaults are a starting point.
- **The app is not a teacher.** The source requires a teacher (pp.37, 48). The app follows a teacher's assignments
  (starting mode 5), and every default can be changed.
- **No mastery score.** Feedback only suggests extra consolidation. It never becomes a score, a grade or a rank.
- **Forgetting is normal.** The source's "assembly stage" (p.37) says everyone loses some memorization in the first two
  years. C's copy should reflect this, with no guilt and no streak loss (AGENTS.md rule 9).
