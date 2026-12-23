# NOTICE

This repository ships several things that are not ours: the page artwork of the Madinah mushaf, and the i'rab, occasions
of revelation, reflections and tafsir the panel shows. It used to ship a coordinate map of where each ayah sits on those
pages; that map has been removed, and section 1 records why.
This file is the single record of what each one is, where it came from, and what is and is not settled about using it.
Nothing else in the repository restates it. Last updated 2026-12-12.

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

Until 2026-12-09 the 604 files were a copy whose origin was not recorded in the repository or its history: they
arrived in commit `4c67e1d` on 2 December 2026 with no script and no URL, and the provenance of that copy was
unverified. Those files have been replaced. Since 2026-12-09 the 604 images are rasterised from the Complex's own
published vector edition of that print:

- source: <https://qurancomplex.gov.sa/files/downloads/1441-mushaf-hafs-ai.zip>, offered on
  <https://qurancomplex.gov.sa/mushaf-printing> as the complete digital copy of the Madinah mushaf in «AI» vector
  format; 443,825,492 bytes, public, no registration, Last-Modified 2026-11-16
- downloaded 2026-12-09; archive SHA-256
  `c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb`. The Complex publishes no checksum for this
  archive; that hash is ours, taken on download and recorded here so a later download can be compared against it
- the archive holds 604 files, `001___Hafs39__DM.ai` to `604___Hafs39__DM.ai`, one page each, none missing, no
  duplicate, 768,981,578 bytes uncompressed. Each is a PDF 1.5 container with a single 382.677 x 547.086 pt artboard
- conversion: `tools/mushaf/render-pages.py`, whose header records every step. 300 dpi rasterisation; the printed
  text area inside the ornamental frame taken whole (1062 x 1710 px at 300 dpi, 2 px clear of the frame's
  antialiased inner edge, nothing cropped off it); fitted inside a 12 px border of empty page and centred on a
  1024 x 1656 canvas; quantised to the ink greys the previous pages used, of which seven are reachable in this build
  (six greys and black: the two darkest levels land on the same black); saved as a palette PNG whose 256-entry colour
  table holds the nine colours it uses, transparent and the eight ink greys, black-padded after them. The background
  entry is transparent, so a page still takes the colour of the paper behind it, and the empty border costs nothing
  on screen. No glyph, diacritic, verse marker or descender sits on the edge of the image on any of the 604
  pages: the border guarantees it page by page rather than relying on the print's own margins, which are tight at
  the foot of some pages. Pages 1 and 2 are printed as a decorative panel rather than a full-page frame and get an
  area of the same size centred on the panel, so the text keeps one physical scale through the book
- `mushaf/pages.sha256` lists the SHA-256 of every shipped page; `python3 tools/mushaf/render-pages.py --out mushaf
  --verify mushaf/pages.sha256` re-checks all 604 against it

What that crop leaves out, and what it changes: the ornamental frame, the juz headings printed above it and the printed
page number are outside the window and do not ship. The page number the reader shows comes from the progress slider and
the header, and the app draws no frame of its own: `css/app.css` flattens `.mpaper .mp-frame` to no border. The surah
cartouches that sit inside the printed area do ship, because they are inside the window: pages 1 and 2 carry
al-Fatiha's, and page 604 carries the al-Ikhlas, al-Falaq and an-Nas cartouches. The artwork's green ornamental fills
(the ayah medallions, the surah bands, the panel on pages 1 and 2) render as greys, because the reader is monochrome.

What ships is therefore a derivative of the published copy and not the copy itself: a 300 dpi rasterisation, cropped,
resampled, requantised, with the green fills turned grey. Nothing in this repository records any statement from the
Complex, or from Quran Foundation, about derivatives. Redistribution of this derivative is not confirmed by anything the
repository holds. That is a gap in the record, not a licence, and closing it is the owner's to do.

Measured on the 604 shipped images, no ink comes within 22 px of an edge: the smallest margin on any page is 22 px on the
right and on the left, 26 px at the bottom, and 29 px at the top. The print's own margins are tight at the foot of some
pages, so the border is what guarantees that clearance rather than the print.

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

Quran Foundation's reply of 9 December 2026 was read on 9 December as covering the page images and the fonts. Its reply
of 10 December 2026 says otherwise about the images, and that later reply is the one this file records: the permission
covers only images served from its APIs and the URLs its documentation names, and the 1024x1656 pages this repository
ships are not covered by it, because they are rasterised from the Complex's own vector edition. **The page images
therefore have no confirmed right**: what they rest on is the Complex's published usage statement quoted above, which
does not address a cropped, greyscale derivative shipped inside an application. The fonts are a separate grant, recorded
in `docs/mobile/LICENSING_TRACKER.md` row 11, and its conditions are an active Developer Console account, the credit
«Quran fonts provided by Quran Foundation» linking to quran.foundation, and distribution only inside the app builds, the
font files never sitting in the public repository. Keeping that account active is the repository owner's to do, and this
file records the condition rather than assuming the account exists. What this file records is a summary of both replies
and their conditions, not the correspondence itself, which is not reproduced here.

## 3. The pipeline, and the Quran text

The rectangles reach this repository through the Quran for Android project and the quran.com-images pipeline, which
distribute the print's own geometry. The credit for that work is theirs.

The Quran text the app displays is Tanzil's, verbatim, used under Tanzil's own terms: <https://tanzil.net>.

## 4. The panel's other data

- `quran/irab/NN.json`, `quran/asbab.json` and `quran/tadabbur/NN.json` are built from the Quranpedia dumps at
  <https://quranpedia.net/dumps>. Their terms allow use inside apps, websites and research tools with no attribution
  required and ask for a link; the app names the book and its author on screen, and every file keeps the dump's `src`
  and `ver`.
- The tafsir tab, the ayah panel and the feed's tafsir card read التفسير الميسر (Tafsir al-Muyassar) from QuranEnc's
  `arabic_moyassar` dataset. Until 9 December 2026 they read Tanzil's copy of the same book; §6 records the change and
  `docs/quran/tafsir-quranenc-vs-tanzil.md` records how the two differ.
  - Publisher, in the dataset's own words: مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة (King Fahd Complex for the
    Printing of the Holy Quran, Madinah).
  - Source: <https://quranenc.com/ar/browse/arabic_moyassar/>, dataset key `arabic_moyassar`, obtained 9 December 2026
    through the documented API at <https://quranenc.com/api/v1/translation/sura/arabic_moyassar/{sura}> — no key, no
    registration, and the docs at <https://quranenc.com/en/home/api> say so. Version 1.0.1; QuranEnc's card for the
    dataset reads «09/11/2026 - V1.0.1», and because the page does not say whether that is day/month or month/day, the
    string is recorded as displayed in `quran/tafsir-muyassar-quranenc.source.json` and not converted to a date.
  - The conditions QuranEnc publishes for downloading and republishing (الشروط والسياسات, <https://quranenc.com/ar/home>),
    quoted as the operative text:

    > يتاح تنزيل محتوى التراجم وإعادة نشره، بالشروط والضوابط التالية:
    > 1. عدم التعديل أو الإضافة أو الحذف على المحتوى.
    > 2. الإشارة بوضوح للناشر وللمصدر (QuranEnc.com).
    > 3. ذكر رقم الإصدار عند إعادة نشر الترجمة.
    > 4. إبقاء معلومات نسخة الترجمة الموجودة داخل المستند.
    > 5. إفادة المصدر (QuranEnc.com) بأي ملاحظة على الترجمة.
    > 6. تطوير التراجم وفق النسخ الجديدة الصادرة من المصدر (QuranEnc.com).
    > 7. عدم تضمين إعلانات لا تليق بترجمات معاني القرآن الكريم عند العرض.

    In English, as a translation and not as the operative text: the content of the translations may be downloaded and
    republished under these terms and controls: no modification, addition or deletion of the content; clear indication
    of the publisher and of the source (QuranEnc.com); the version number stated when the translation is republished;
    the version information that sits inside the document kept; any note about the translation reported to the source
    (QuranEnc.com); translations developed in step with the new releases issued by the source (QuranEnc.com); and no
    advertising that is unfitting for translations of the meanings of the Holy Quran included when it is displayed.
  - How each one is met here. (1) `tafsir.json` is written by `tools/quran/acquire-tafsir-quranenc.mjs` straight from the
    API responses and is never edited by hand, so nothing is added, deleted or changed; the run refuses to write at all
    if any response stops matching the SHA-256 pinned in the source file. (2) The credit names the publisher and
    QuranEnc.com, and it is one string (`TAFSIR_CREDIT` in `js/app.js`) used by every surface that shows the tafsir: the
    ayah panel's source line, the mushaf panel's footer, the feed card's sources line and the Explore card's source.
    (3) and (4) The version is in that credit line and inside `tafsir.json` as `version`, and is pinned with the hashes in
    `quran/tafsir-muyassar-quranenc.source.json`; `tools/quran/tafsir.test.mjs` fails if the constant in the app and the
    version in the file ever disagree. (5) Notes go to QuranEnc through <https://quranenc.com/ar/home/contact_us>; none
    have been raised. (6) The update procedure is the one below. (7) The app carries no advertising at all.
  - Update procedure: `node tools/quran/acquire-tafsir-quranenc.mjs` refetches all 114 suras and fails if any of them no
    longer matches the pinned hashes. A deliberate update is `node tools/quran/acquire-tafsir-quranenc.mjs --record
    --version <v> --version-date <d>`, which re-pins every pinned number at once - the raw response hashes, the canonical
    per-sura text hashes, the twelve verse-level spot checks, the byte total and the field record - and reports which
    suras changed, which spot checks moved and how many ayat changed their text, so the change is reviewed rather than
    absorbed. Both files are written to a `.staged` sibling, read back and checked (114 suras, 6,236 ayat, every spot
    check and the version named in the attribution), and only then renamed into place; a run that fails a check leaves
    the files that were already there untouched. Then bump `TAFSIR_VERSION` in `js/app.js` and run
    `node tools/quran/tafsir.test.mjs`, `node tools/quran/acquire-failclosed.test.mjs` and `npm test`.
  - What this does not do: it does not make the text of the app's tafsir identical to what it showed before. §6 says what
    changed and the comparison file says where the two editions differ.

## 5. The fonts

The thirty-six WOFF2 files in `fonts/` are nine families, all under the SIL Open Font License 1.1, and all identical byte
for byte to the builds Google Fonts served on 2026-12-09 (the first three families), 2026-12-12 (Readex Pro and
Markazi Text, added for the rebrand) and 2026-12-23 (Playpen Sans Arabic, for the البلكونة look, Rubik, for the أفعال look, and Almarai and Baloo Bhaijaan 2, for the قعدة look):

| family | files | version read from the name table | upstream |
|---|---|---|---|
| Amiri | 6, weights 400 and 700 | 1.002 | Google Fonts amiri/v30, the Amiri Project Authors |
| Amiri Quran | 2, weight 400 | 1.003 | Google Fonts amiriquran/v19, the Amiri Project Authors |
| IBM Plex Sans Arabic | 12, weights 400 to 700 | 1.101 | Google Fonts ibmplexsansarabic/v15, IBM Corp. |
| Readex Pro | 3, one variable font, weights 160 to 700 | 1.205 | Google Fonts readexpro/v27, the Readex Pro Project Authors |
| Markazi Text | 3, weight 600 | 1.001 | Google Fonts markazitext/v28, the Markazi Text Project Authors |
| Playpen Sans Arabic | 2, weight 700 | 2.000 | Google Fonts playpensansarabic/v8, the Playpen Sans Project Authors |
| Rubik | 2, one variable font, weights 500 to 900 | 2.300 | Google Fonts rubik/v31, the Rubik Project Authors |
| Almarai | 4, weights 400 and 700 | 1.101 | Google Fonts almarai/v19, the Almarai Project Authors |
| Baloo Bhaijaan 2 | 2, weight 800 | 1.701 | Google Fonts baloobhaijaan2/v21, the Baloo 2 Project Authors |

The versions are read from the font files themselves, not from the family counters Google uses, and the two Amiri
families come from two different upstream releases (1.002 and 1.003).

Two conditions follow from the licence and are met here. The copyright line travels with the fonts, and so does the
licence text: `fonts/OFL-Amiri.txt` carries "Copyright 2010-2022 The Amiri Project Authors
(https://github.com/aliftype/amiri)" and `fonts/OFL-IBMPlexSansArabic.txt` carries "Copyright (c) 2017 IBM Corp. with
Reserved Font Name Plex". `fonts/OFL-ReadexPro.txt` carries "Copyright 2018 The Readex Pro Project Authors
(https://github.com/ThomasJockin/readexpro), with Reserved Font Name “RevReading Lexend”" and `fonts/OFL-MarkaziText.txt`
carries "Copyright 2017 The Markazi Text Project Authors (https://github.com/BornaIz/markazitext)", and `fonts/OFL-PlaypenSansArabic.txt` carries "Copyright 2023 The Playpen Sans
Project Authors (https://github.com/TypeTogether/Playpen-Sans)". `fonts/OFL-Rubik.txt` carries "Copyright 2015 The Rubik Project
Authors (https://github.com/googlefonts/rubik)", `fonts/OFL-Almarai.txt` "Copyright 2019 The Almarai Project Authors
(https://github.com/JuergenWillrodt/Almarai)" and `fonts/OFL-BalooBhaijaan2.txt` "Copyright 2019 The Baloo 2 Project Authors
(https://github.com/EkType/Baloo2)". A reserved name means a
modified build may not keep it; these files are unmodified, so the names stay as they are.

The font files carry no licence text of their own: name IDs 8, 11 and 13 are empty in the first twenty-eight, which is why the eight
licence files are shipped beside them rather than relied on inside the fonts.

The header wordmark حياتي (owner, 12 Dec 2026) is drawn from Playpen Sans Arabic at weight 600, version 2.000, from Google
Fonts (ofl/playpensansarabic), "Copyright 2023 The Playpen Sans Project Authors
(https://github.com/TypeTogether/Playpen-Sans)", under the SIL Open Font License 1.1. The wordmark uses no font file: the letter outlines
were converted once into SVG paths and live inside the header mask (`css/today.css`). The licence text ships since the
heading font of the البلكونة look does (the table above).

## 6. The tafsir changed source on 9 December 2026

`tafsir.json` used to be Tanzil's copy of التفسير الميسر, with `src` naming tanzil.net. It is now QuranEnc's
`arabic_moyassar` dataset, obtained the same day from the API section 4 describes, and the app shows that text.

What changed: the text of the tafsir, and the credit line that names where it comes from. What did not change: the
screens that show it, the way it is loaded and cached, and every other panel (i'rab, occasions, reflections, recitation).
The previous file is still in this repository's history at commit `d980910`.

Both editions are the same book, so they are not unrelated texts, but they are not the same text either. Of the 6,236
ayat, 1,464 read identically, 2,344 differ only in vocalisation and in how the honorific is written (the new edition
writes ﷺ where the old one wrote صلى الله عليه وسلم), 905 differ only in punctuation, and 1,523 differ in wording. The
new edition also splits a shared commentary differently: 2:220 no longer repeats the commentary of 2:219, and Al-Fatiha's
surah introduction, which the old file carried inside verse 1, is not in the new one. Counts, examples and the method
are in `docs/quran/tafsir-quranenc-vs-tanzil.md`.

## 7. Corrections and takedown

If you hold rights in the artwork, the geometry or the panel data and want something corrected, credited differently
or removed, open an issue at <https://github.com/MuhammadSmart/hayati-app/issues>.

## 8. The weather chip (Open-Meteo)

The prayer card on the home shows the current temperature. That number is not bundled: `js/weather.js` calls
<https://api.open-meteo.com/v1/forecast> at runtime, with the latitude and longitude of the city picked on the
Worship page, and nothing else about the person. The reading that comes back is kept on the device for one hour,
under the storage key `hayati-weather-v1`, so the chip can show the last reading without asking Open-Meteo again;
it holds the city key, the temperature, the apparent temperature, a weather code and the time it was read, and
nothing else about the person. It is never sent anywhere. After the hour it is stale and is not drawn.

Open-Meteo's data are licensed CC BY 4.0 (<https://open-meteo.com/en/license>), which requires attribution, a
link to the licence, and a link next to the location shown. The credit and the licence link are on the Sources
screen (`#sources`, `viewSources` in `js/life.js`), and `docs/mobile/OFFLINE_CONTENT.md` records the call as one
of the app's network dependencies. The chip itself carries no link: it is a small element inside the prayer
card, and the licence's "link next to any location" condition is the one item here that is met by a credit one
tap away rather than beside the number.

## 9. The hadith and adhkar datasets (owner-accepted, 10 December 2026)

`hadith.json` (1,335 hadith from Riyad al-Salihin) and `adhkar.json` (267 adhkar from Hisn al-Muslim) ship inside the app.
No rights holder has stated terms for either one: sunnah.com did not reply, and the publisher behind the adhkar
collection could not be identified (`docs/mobile/LICENSING_TRACKER.md` rows 6 and 7). The permission in section 3 covers
the Quran text and nothing else.

On 10 December 2026 the owner was shown that position and the distribution risk that comes with it, and he decided the
files go back into the package anyway. His words: «مش هنستناه يرد رجعهم تاني» (don't wait for a reply, put them back).
The allowlist records them under the licence `owner-accepted`, which is neither documented nor cleared: it names this
section, this date and that decision. A reply from either rights holder replaces this section with their terms, and a
request to remove them is honoured the same day: they are two entries in `tools/mobile/allowlist.json`, and nothing else
in the app depends on them.
