# Content verification status (3.1)

Plain statement first: **no item in Hayati has been checked by a human reader yet.** Every editorial and interactive item is
`editorial-unreviewed`, written with AI assistance from named sources. Each card says "محتوى تحريري لم يُراجع بعد /
Editorial, not yet reviewed". Nothing is labelled checked unless a person checked it (`editorial-checked` requires
`review {by, date, evidence}`; the validator enforces it).

## By source of content
| Content | Count | How it was verified | Status |
|---|---:|---|---|
| Quran text | on device | Tanzil (Madinah mushaf) text, bundled unchanged since 2.x; never edited by hand | dataset |
| Tafsir | on device | al-Muyassar, bundled unchanged | dataset |
| Hadith | on device | Riyad as-Salihin with references, bundled unchanged | dataset |
| Adhkar | on device | Hisn al-Muslim, bundled unchanged | dataset |
| Quran questions (which surah, ayah count, complete the ayah) | generated daily | built from the Quran text and ayah counts; options from other ayahs or surahs; the answer is the text itself | dataset |
| Editorial items | 266 | validator; two AI fact-check passes in 3.0 (12 fixes); 3.1: code executed, 14-item sample read, duplicates checked | editorial-unreviewed |
| Interactive explainers | 10 published | C programs compiled with -Werror and every step's state checked by an instrumented build; sort counts checked against a reference implementation | editorial-unreviewed |
| Interactive explainers (i'rab, timelines) | 5 | structure tests only | in review, not published |
| Videos | 97 published | oEmbed + watch page: online, embeddable, family-safe, real length (verify-media, 2026-12-05) | curated |
| Videos held back | 6 | as above, held for the owner (music, channel choice, a fiqh ruling) | in review |
| Chess, sudoku, logic games | 27 / 150 / 20 | tools/games/verify.mjs (perft, forced mate proofs, unique-solution solvers, recomputed answers) | verified by tool |
| Arabic word game | 97 | structure checks; hand-checked by the builder; a native reader is still needed | builder-checked |

## Islamic content rules held
- No Quran, hadith or saying of the Prophet ﷺ or the Companions inside any package. The validator rejects the markers;
  0 found.
- Religious video clips come only from named scholars' and official channels. The owner reviews the channel list
  (content/drafts/videos-channels.md). One fiqh clip is held because details differ between madhhabs.
- Video titles are the channels' own; only hashtags and emoji were removed from display.

## How an item becomes checked
CONTENT_UPDATE_GUIDE.md, "Add new items", steps 3–5. Suggested order: the 5 interactive items in review, then the health
and finance packages (advice-like content), then the paths.
