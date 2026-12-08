# NOTICE

This repository ships several things that are not ours: the page artwork of the Madinah mushaf, a coordinate map of
where each ayah sits on those pages, and the i'rab, occasions of revelation, reflections and tafsir the panel shows.
This file is the single record of what each one is, where it came from, and what is and is not settled about using it.
Nothing else in the repository restates it. Last updated 2026-12-08.

## 1. `quran/ayah-boxes.json`

A coordinate map: for each of the 604 pages, every ayah's own rectangles, as `[x0, y0, x1, y1]` in the print's
1024x1656 pixel space. 87,932 rectangles over 6,236 ayat.

It was produced by `tools/quran-panel/build-boxes.py --width 1024` from `ayahinfo_1024.db`, a file obtained from:

```
https://files.quran.app/hafs/madani/databases/ayahinfo/ayahinfo_1024.zip
md5 062a7b52fc8d66db4115c9e8c5fc45b6
```

That database's `glyphs` table holds 88,246 rows. The converter swapped 2,190 rectangles whose `max_x` sat below
`min_x`, dropped 314 zero-area rectangles, and clamped every corner into the print.

The file holds no Quran text. It holds no word indices either: the source's `position` column is not a word index, so
the map says which ayah a point belongs to and never which word.

## 2. The status of that geometry

The host that serves `ayahinfo_1024.zip` states no licence and no terms of use for it, and no licence file or notice
accompanies the file. Nothing at its source says who may redistribute it.

Permission to redistribute this geometry is therefore **unresolved**, and is being checked.

Nothing in this file, in this repository, or in its history should be read as a grant of any right in that database.

## 3. The artwork

The page images in `mushaf/` are the Madinah mushaf as printed by the King Fahd Complex for the Printing of the Holy
Quran (مجمع الملك فهد لطباعة المصحف الشريف), and the rights in that artwork are theirs.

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

## 4. The pipeline, and the Quran text

The rectangles reach this repository through the Quran for Android project and the quran.com-images pipeline, which
distribute the print's own geometry. The credit for that work is theirs.

The Quran text the app displays is Tanzil's, verbatim, used under Tanzil's own terms: <https://tanzil.net>.

## 5. The panel's other data

- `quran/irab/NN.json`, `quran/asbab.json` and `quran/tadabbur/NN.json` are built from the Quranpedia dumps at
  <https://quranpedia.net/dumps>. Their terms allow use inside apps, websites and research tools with no attribution
  required and ask for a link; the app names the book and its author on screen, and every file keeps the dump's `src`
  and `ver`.
- The tafsir tab reads الميسر (Tafsir al-Muyassar, King Fahd Complex) from the app's own Quran data, which is Tanzil's.

## 6. Corrections and takedown

If you hold rights in the artwork, the geometry or the panel data and want something corrected, credited differently
or removed, open an issue at <https://github.com/MuhammadSmart/hayati-app/issues>.

Direct contact for rights holders: (the repository maintainer will add an address here).
