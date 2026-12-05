# Content verification

## Status of every source at release (2026-12-05)
| Source | Items | Status | How it was verified |
|---|---:|---|---|
| quran.json (Tanzil, Madinah mushaf text) | on-device | `dataset` | shipped and verified in 2.x; not edited; items read it directly |
| tafsir.json (al-Muyassar, King Fahd Complex) | on-device | `dataset` | as above |
| hadith.json (Riyad as-Salihin, with references) | on-device | `dataset` | as above |
| adhkar.json (Hisn al-Muslim) | on-device | `dataset` | as above |
| Quran questions | generated | `dataset` | options and answers computed from quran.json (surah of an ayah, AYAHS counts, real ayah halves); never typed |
| Videos | curated list + the person's clips | `curated` | same list as 2.2; load only after a tap |
| Editorial packs | 266 | `editorial-unreviewed` | see below |

## Editorial packs: what was done
1. **Written** as original text with a specific source per item (standards, textbooks, encyclopedia entries, official bodies).
2. **Validated** by `tools/content/validate.mjs`: schema, ids, durations, answer indexes in range, options unique, explanations present, no duplicate titles, no near-duplicates (3-word shingle Jaccard > 0.6), path order, and no religious markers (Quran brackets, «قال الله تعالى», «صلى الله عليه وسلم», «قال رسول الله», «رضي الله عنه» …).
3. **Automated second read** (AI reviewer, every item, every answer and distractor, every code snippet run mentally against C17). 12 corrections:

| Item | Was | Now |
|---|---|---|
| tech-passwords, tech-2fa | NIST SP 800-63B section numbers without edition | "Revision 3, 2017" named (Rev. 4 renumbered sections) |
| tech-fc-dns-records | RFC 1035 §3.3 only | §3.3, §3.4.1 (A record) |
| health-card-dehydration | "dry eyes" as a sign | dry mouth, lips and tongue, sunken eyes (NHS) |
| hist-zero-numerals | «Algoritmi» said to mean "al-Khwarizmi said" | the translation opens «Dixit Algorizmi»; "algorithm" comes from the Latin form of his name |
| hist-tf-pyramid-builders | excavations "began in the 1990s" | since the late 20th century (work began in the late 1980s) |
| geo-card-koppen | group A "hot and wet all year" | hot all year, rain every month or in a season |
| ar-tf-la-siyyama | cited a chapter of مغني اللبيب that could not be confirmed | the book cited without the chapter |
| fin-saving-goals | modern SMART wording given as Doran's 1981 original | modern wording; Doran's A = assignable, R = realistic |
| fin-ponzi-tf | "pressure to recruit" listed as a Ponzi red flag (it is a pyramid-scheme flag) | difficulty withdrawing money or receiving returns (SEC list) |
| fin-inflation | "the IMF names two main causes" | "among the causes the IMF names" |
| gen-ok-origin | "the most widespread English word" | "one of the most widespread" |

No item was set to `needs-review` by the reviewers.

## Why nothing is `editorial-checked` yet
`editorial-checked` means a person checked every claim against the named source. An AI reviewer reading from memory is not that, so every editorial card still says "Editorial, not yet reviewed". Sources the writers themselves flagged for a human second reader:
- FDIC Money Smart module names; NIST Handbook 130
- Britannica entries on de Mestral (Velcro) and the Post-it Note
- the AAO source for health-tf-dim-light
- عبد العليم إبراهيم (الإملاء), عبده الراجحي (التطبيق الصرفي), ابن هشام (مغني اللبيب)
- MacTutor's page on Ibn al-Haytham

## Promoting an item
A human reader opens the source, checks every claim, sets `verificationStatus` to `editorial-checked`, updates `updatedAt`, runs `node tools/content/validate.mjs --write` and adds a row here. Doubt found: set `needs-review` (the item disappears from recommendations) and note why.
