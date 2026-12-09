# Tafsir al-Muyassar: QuranEnc's edition against the Tanzil copy that shipped before

On 9 December 2026 the app's tafsir moved from Tanzil's copy of التفسير الميسر to QuranEnc's `arabic_moyassar` dataset
(`NOTICE.md` §4 and §6). This file records how the two texts differ, so the change is reviewable rather than a silent
swap. It does not decide which edition is more correct: neither was checked against the printed book, and the app shows
QuranEnc's text unmodified because that is the source the owner approved.

## What was compared

| | Old | New |
| --- | --- | --- |
| File | `tafsir.json` at `main` `d980910` | `tafsir.json` after this change |
| Edition | Tanzil's copy of the same book, `src` naming tanzil.net | QuranEnc `arabic_moyassar`, version 1.0.1 |
| Obtained | shipped with the repository | 9 December 2026, from `https://quranenc.com/api/v1/translation/sura/arabic_moyassar/{sura}` |
| Ayat | 6,236 | 6,236 |

Method: both files are `t` as 114 arrays of one string per ayah, so verse *n* of sura *s* is compared with verse *n* of
sura *s*. Four classes, applied in order, each test being a strict superset of the one before:

1. **Identical** — the two strings are equal.
2. **Vocalisation only** — equal after removing Arabic diacritics and tatweel, folding alef and hamza forms, ta marbuta
   and alef maqsura, and reading ﷺ as «صلى الله عليه وسلم».
3. **Punctuation only** — equal after step 2 also removes everything that is not an Arabic letter or a space, and
   leaves the spaces that remain exactly where they are. Nothing collapses them: two spaces in one edition where the
   other has one, or a space where the other has none, is a difference this step does not remove, so such an ayah falls
   to class 4.
4. **Wording** — still different after all of that.

## Coverage

Every sura and every ayah is present in both editions: 114 suras, 6,236 ayat, no gaps, no duplicates, no ayah present in
one and missing from the other. The comparison is therefore about text only, never about missing verses.

## The text

| Class | Ayat | Share |
| --- | ---: | ---: |
| Identical | 1,464 | 23.5% |
| Vocalisation only | 2,344 | 37.6% |
| Punctuation only | 905 | 14.5% |
| Wording differs | 1,523 | 24.4% |
| **Total** | **6,236** | |

These counts are what the four rules above produce on the two files as they stand, and they depend on the detail step 3
now states: spaces are kept, not collapsed or dropped, so a difference in spacing alone puts an ayah in class 4. An
earlier version of this table carried 2,348 / 1,122 / 1,302, and the rule that produced those three figures could not be
reproduced from the method above; the numbers here replace them.

The largest single cause inside the vocalisation class is the honorific: the old edition writes «صلى الله عليه وسلم»
520 times and never uses the single glyph, the new one writes ﷺ 562 times and never spells it out.

Wording differences are usually a word or two, and they run in both directions. 2:5, old: «أصحاب هذه الصفات **يسيرون**
على نور من ربهم» — new: «أصحاب هذه الصفات على نور من ربهم». 2:6, old: «سواء أخوَّفتهم وحذرتهم من عذاب الله» — new:
«سواء أخوَّفتهم وحذَّرتهم **-أيها الرسول-** من عذاب الله». 1:7, old: «ولا تجعلنا **والضالين**» — new: «ولا تجعلنا **من
الضالين**».

## Where the two editions cut a shared commentary differently

التفسير الميسر explains some ayat together. The two editions put the boundary in different places, and this is the
difference a reader is most likely to notice, because it changes which ayah a paragraph appears under.

- **2:219 and 2:220.** The old file carries the same 1,048-character commentary for both ayat, so the commentary printed
  under 2:220 was 2:219's (wine, gambling, what to spend). The new file gives 2:219 its own 689 characters and 2:220 its
  own 398, on orphans.
- **96:9 to 96:19.** The old file repeats one 672-character commentary across 9, 10, 11 and 12; the new one gives 9 and 10
  a shorter text (188 characters) and puts the rest of the passage under the ayat that follow.
- Consecutive ayat repeating the previous ayah's string: 1,187 in the old file, 1,173 in the new one.
- **Al-Fatiha.** The old file carries the surah's introduction («سورة الفاتحة سميت هذه السورة بالفاتحة…») inside verse 1,
  which made 1:1 435 characters; the new file's 1:1 starts at the commentary itself and is 312. No other sura carries an
  introduction in either file.
- Five entries in the old file open with the ayah's own words in brackets before the commentary, which the new file does
  not repeat (for example 1:2 opens «(الحَمْدُ للهِ رَبِّ العَالَمِينَ) الثناء على الله…» in the old file, «الثناء على
  الله…» in the new).

## What this means for the app

Nothing about how the tafsir is shown changed: one string per ayah, read from `t`, on the same four surfaces. What a
reader sees is different in the ways above. The credit line now names the publisher, QuranEnc.com and the version, as
QuranEnc's conditions require.

## What was not checked

- Neither edition was compared with the printed Madinah text of التفسير الميسر. This file compares the two digital
  editions with each other, not either one with the book.
- The 1,523 wording differences were counted and sampled, not read one by one. No claim is made here that every one of
  them is an editorial improvement or a regression.
- QuranEnc's own browse page was used to confirm the API text: every ayah of سورة الإخلاص and the first twelve of سورة
  العلق appear on `https://quranenc.com/ar/browse/arabic_moyassar/` as the same bytes the API returned, and three ayat
  (1:1, 2:255, 114:6) were re-read through the single-ayah endpoint and matched. The rest of the 6,236 were not compared
  against the rendered page.
