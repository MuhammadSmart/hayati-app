# NOTICE

This repository ships several things that are not ours: the page artwork of the Madinah mushaf, and the i'rab, occasions
of revelation, reflections and tafsir the panel shows. It used to ship a coordinate map of where each ayah sits on those
pages; that map has been removed, and section 1 records why.
This file is the single record of what each one is, where it came from, and what is and is not settled about using it.
Nothing else in the repository restates it. Last updated 2026-12-09.

## 1. The ayah coordinate map: removed

This repository used to ship `quran/ayah-boxes.json`: for each of the 604 pages, every ayah's own rectangles in the
1024x1656 pixel space of the print, 87,932 rectangles over 6,236 ayat. A converter produced it from `ayahinfo_1024.db`,
a file downloaded from <https://files.quran.app/hafs/madani/databases/ayahinfo/ayahinfo_1024.zip>
(md5 062a7b52fc8d66db4115c9e8c5fc45b6).

Quran Foundation answered the licence question on 9 December 2026: `ayahinfo_1024.db` and the per-ayah rectangles
derived from it are Quran Foundation Content under their Developer Terms. They may not be bundled as a prepackaged
database, and may not sit in a public source repository, even for a personal non-commercial project. The route they
support is Content Sync for the mushafs group, which needs a backend holding the credentials; this app is static, so it
does not use it.

The map and the converter that built it are therefore gone, and so is what read them: a tap on a page no longer opens
an ayah, and the ayah highlight bands are gone. The page images, the page turn, zoom, and the panel's tafsir, i'rab,
occasions and reflections are untouched, because none of them read the map. The tap rule itself stays in the code as a
pure function held to a hand-written fixture, so that a licensed geometry source could feed it later.

What this does not do: the file is still in this repository's history, and it is still served by the GitHub Pages
deployment until that is redeployed. Removing it from history is a separate step, taken once the open pull requests are
merged. Until that is done this section records the exposure; it does not claim the exposure is undone.

## 2. The artwork

The page images in `mushaf/` are of the Madinah mushaf as printed by the King Fahd Complex for the Printing of the Holy
Quran (مجمع الملك فهد لطباعة المصحف الشريف), and the rights in that artwork are theirs.

Where this digital copy came from is not recorded in the repository or its history: the 604 files arrived in commit
`4c67e1d` on 2 December 2026 with no script and no URL. The edition is identified by the print it reproduces; the
provenance of this particular digital copy is unverified, and nothing here claims that redistribution is confirmed.

The Complex publishes a usage statement, «حقوق الاستخدام», on its own site at
<https://qurancomplex.gov.sa/mushaf-printing>. Its operative wording, quoted from that page:

> ويمكن استخدام النسخة المذكورة مجانا في المجالات الشخصية والأعمال الفردية كافة، وأعمال الجهات الحكومية والجهات
> والمؤسسات الخاصة والأهلية، وأعمال الطباعة الورقية، والنشر المكتبي والإعلامي، ومواقع الإنترنت والبرامج الحاسوبية
> وغيرها، وذلك داخل المملكة العربية السعودية وخارجها.

and, on printing:

> أعمال طباعة المصاحف داخل المملكة واستيرادها من الخارج لغرض البيع التجاري تخضع للأمر السامي الكريم ذي الرقم 136 / 8
> المؤرخ في 1 / 2 / 1406هـ، وأكد على ذلك الأمر السامي الكريم رقم 9 / ب / 46356 بتاريخ 28 / 9 / 1424هـ، والذي وجه بمنع
> طباعة المصاحف في الداخل في غير المجمع، وكذلك منع استيرادها من الخارج لغرض البيع التجاري.

In English, as a translation and not as the operative text: the Complex makes a complete digital copy of the Madinah
mushaf printed at the Complex available free of charge, for personal and individual work of every kind, for the work of
government bodies and of private and civil institutions, and for paper printing, desktop and media publishing,
websites, computer programs and the like, inside the Kingdom of Saudi Arabia and outside it. And the printing of
mushafs inside the Kingdom, and their import from abroad for the purpose of commercial sale, is subject to Royal Order
No. 136/8 of 1/2/1406 AH, reaffirmed by Royal Order No. 9/B/46356 of 28/9/1424 AH, which directs that mushafs not be
printed inside the Kingdom other than at the Complex, and not imported from abroad for the purpose of commercial sale.

Quran Foundation's reply of 9 December 2026 also covers the page images and the fonts: they may be bundled with credit,
with an active Developer Console account. What this file records is a summary of that reply and its conditions, not the
correspondence itself, which is not reproduced here. Whether that account exists is the repository owner's to confirm;
this file records what was reported and does not assume it.

## 3. The pipeline, and the Quran text

The rectangles reach this repository through the Quran for Android project and the quran.com-images pipeline, which
distribute the print's own geometry. The credit for that work is theirs.

The Quran text the app displays is Tanzil's, verbatim, used under Tanzil's own terms: <https://tanzil.net>.

## 4. The panel's other data

- `quran/irab/NN.json`, `quran/asbab.json` and `quran/tadabbur/NN.json` are built from the Quranpedia dumps at
  <https://quranpedia.net/dumps>. Their terms allow use inside apps, websites and research tools with no attribution
  required and ask for a link; the app names the book and its author on screen, and every file keeps the dump's `src`
  and `ver`.
- The tafsir tab reads الميسر (Tafsir al-Muyassar, King Fahd Complex) from the app's own Quran data, which is Tanzil's.

## 5. The fonts

The twenty WOFF2 files in `fonts/` are three families, all under the SIL Open Font License 1.1, and all identical byte
for byte to the builds Google Fonts served on 2026-12-09:

| family | files | version read from the name table | upstream |
|---|---|---|---|
| Amiri | 6, weights 400 and 700 | 1.002 | Google Fonts amiri/v30, the Amiri Project Authors |
| Amiri Quran | 2, weight 400 | 1.003 | Google Fonts amiriquran/v19, the Amiri Project Authors |
| IBM Plex Sans Arabic | 12, weights 400 to 700 | 1.101 | Google Fonts ibmplexsansarabic/v15, IBM Corp. |

The versions are read from the font files themselves, not from the family counters Google uses, and the two Amiri
families come from two different upstream releases (1.002 and 1.003).

Two conditions follow from the licence and are met here. The copyright line travels with the fonts, and so does the
licence text: `fonts/OFL-Amiri.txt` carries "Copyright 2010-2022 The Amiri Project Authors
(https://github.com/aliftype/amiri)" and `fonts/OFL-IBMPlexSansArabic.txt` carries "Copyright (c) 2017 IBM Corp. with
Reserved Font Name Plex". The reserved name means a modified build may not keep it; these files are unmodified, so the
name stays as it is.

The font files carry no licence text of their own: name IDs 8, 11 and 13 are empty in all twenty, which is why the two
licence files are shipped beside them rather than relied on inside the fonts.

## 6. Corrections and takedown

If you hold rights in the artwork, the geometry or the panel data and want something corrected, credited differently
or removed, open an issue at <https://github.com/MuhammadSmart/hayati-app/issues>.
