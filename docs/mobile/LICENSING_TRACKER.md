# Licensing tracker

One row per asset or dataset the app ships or wants to ship. This file is the record of what has actually been asked,
answered and granted. Nothing here counts as permission without a reply from the rights holder, and a reply only counts
for what it says in its own words. A plan to ask is not a permission. A licence text we read ourselves is not a reply.

Last updated 2026-12-12. Seeded from the per-asset inventory produced 2026-12-09; the hashes and versions are the ones
read from the files in this tree. Changed on 2026-12-12: row 4 carries Quran Foundation's reply of 10 December, which
says its permission covers only images served from its APIs and documented URLs and does not cover these pages; row 11
is new and records the QCF font grant the owner approved on 10 December; the Submissions table and the list of what is
still owed are brought up to date with both.

**Standing risk, unresolved.** The 604 mushaf page images and the font files currently sit in a public repository, and
Quran Foundation treats its content in a public repository as redistribution. The owner has been asked about this and has
not answered. Nothing in the repository layout changes until he does.

Fields: asset and dataset, exact source, rights holder, verified recipient, request date, response, granted permissions,
attribution requirements, restrictions and conditions, remaining blockers, alternative resolution paths.

Status words used below: **granted** (a reply gives it), **stated terms** (the rights holder publishes terms we can read
and meet), **requested** (sent, no reply), **not requested**, **blocked**.

---

## 1. Amiri and Amiri Quran fonts, 3 WOFF2

- Source: Google Fonts, families amiri (v30) and amiriquran (v19), byte-identical to `fonts.gstatic.com` on 2026-12-09.
- Rights holder: The Amiri Project Authors, SIL OFL 1.1.
- Verified recipient: none needed.
- Request date: none.
- Response: none needed; the licence is published.
- Granted: **stated terms**. OFL 1.1 permits bundling, including in a distributed application.
- Attribution: the copyright line and the licence text must travel with the fonts.
- Restrictions: the fonts must not be sold on their own; a modified version must not use the reserved name.
- Blockers: none. `fonts/OFL-Amiri.txt` ships the licence text and the copyright line.
- Alternatives: none needed.

## 2. IBM Plex Sans Arabic, 4 WOFF2

- Source: Google Fonts, family ibmplexsansarabic (v15), byte-identical to `fonts.gstatic.com` on 2026-12-09.
- Rights holder: IBM Corp., SIL OFL 1.1 with Reserved Font Name "Plex".
- Granted: **stated terms**.
- Attribution: copyright 2017 IBM Corp., licence text shipped with the fonts.
- Restrictions: reserved font name; no renaming of a modified build.
- Blockers: none. `fonts/OFL-IBMPlexSansArabic.txt` ships the licence text and the copyright line.
- Alternatives: none needed.

## 3. Quran text, 6236 ayahs (`quran.json`)

- Source: Tanzil Quran Text (Uthmani) via `api.alquran.cloud`. Compared on 2026-12-09: 6123 of 6236 ayahs identical to the
  API, and the 113 that differ differ only by the basmala prefix on surah-opening ayahs, which the app stores separately.
- Rights holder: Tanzil Project.
- Verified recipient: the contact route on tanzil.net.
- Request date: not requested; the published terms may make a request unnecessary.
- Granted: **stated terms**. Verbatim copies may be copied and distributed, the text may not be changed, and an
  application using it must name the Tanzil Project as the source and link to tanzil.net.
- Attribution: source named, link to tanzil.net.
- Restrictions: no modification of the text.
- Blockers: the app names tanzil.net as plain text and links nothing. That is a code change, not a permission gap.
- Alternatives: obtain the text from Quran Foundation through Content Sync, which brings its own terms and a backend.

## 4. Mushaf artwork, 604 PNG pages (`mushaf/`)

- Source: the Complex's own published vector edition of the 1441 print,
  <https://qurancomplex.gov.sa/files/downloads/1441-mushaf-hafs-ai.zip>, offered on
  <https://qurancomplex.gov.sa/mushaf-printing>, 443,825,492 bytes, public, no registration. Downloaded 2026-12-09 and
  recorded in NOTICE §2 with the archive's SHA-256. The 604 shipped pages are rasterised from it by
  `tools/mushaf/render-pages.py`, and `mushaf/pages.sha256` lists every one of them. The 604 files that arrived in commit
  `4c67e1d` on 2026-12-02 with no script and no URL were replaced, and their provenance is recorded in NOTICE §2 as
  unverified. `tools/mushaf/render-pages.py`, `mushaf/pages.sha256`, the replacement files and the §2 text that quotes the
  Complex's usage statement are all in this tree.
- Rights holder: the King Fahd Complex for the Printing of the Holy Quran publishes the artwork and its usage statement.
  Quran Foundation's reply of 2026-12-09 does not say the page images are their Content: it
  says that `ayahinfo_1024.db` and the per-ayah rectangles derived from it are Quran Foundation Content, and that bundling
  that file as a prepackaged database, or including it in a public source-code repository, is not allowed, personal
  non-commercial projects included. That prohibition is explicit and is recorded here as such.
- Verified recipient: the address the Developer Terms publish, for the CDN question; the Complex's published contact
  route for the artwork question.
- Request date: 2026-12-09, to the Developer Terms address and the Complex's published contact route (see Submissions).
- Granted: **stated terms**, from the Complex's own published usage statement, «حقوق الاستخدام», which NOTICE §2 quotes in
  full: the digital copy may be used free of charge in personal and individual work of every kind, in the work of
  government bodies and of private and civil institutions, in paper printing, desktop and media publishing, websites and
  computer programs, inside the Kingdom of Saudi Arabia and outside it. That is a published statement and not a reply to
  us, and it does not mention derivatives: nothing in the record says a cropped, greyscale rasterisation of it may be
  shipped inside an application, so that one point is unconfirmed. Quran Foundation has since replied (2026-12-10), and
  its reply does not cover these pages; the Complex replied on 2026-12-10 as well, asking for a formal letter rather than
  answering the derivative question (see the blockers below). Silence would not be permission for anything the statement
  does not say, and neither reply supplies that point.
- Attribution: Quran Foundation requires a credit in a reasonably accessible place; the Complex's statement does not
  specify a credit line.
- Restrictions: two things, kept apart. **Prohibited**: the `ayahinfo_1024.db` geometry and the rectangles derived from it,
  as a prepackaged database or in a public repository, personal projects included. **Permitted route, in their words**:
  images served from Quran Foundation's APIs and the URLs its documentation names, and the QCF fonts under the grant in
  row 11; the supported layout route is Content Sync, the mushafs group with page, line and word positions, synced at
  least every 7 days and kept out of the repository. Its reply of 10 December 2026 is narrower than the 9 December one
  was read to be: it does not cover the 1024x1656 pages this repository ships, which are rasterised from the Complex's
  own vector edition rather than served by Quran Foundation. So the page images have **no confirmed right**, and nothing
  here should be read as one.
- Blockers: the Quran Foundation clause does not cover these pages, and their reply of 10 December 2026 says so in terms:
  the permission covers only images served from their APIs and the URLs their documentation names, and these pages come
  from qurancomplex.gov.sa. No Quran Foundation permission is claimed for them. What the artwork rests on is the Complex's
  own usage statement, quoted in NOTICE §2, and what that statement does not address is the derivative this app ships. The
  Complex replied on 2026-12-10, asking for a formal letter to the Secretary General; the letter was sent and delivered
  that day, and no answer to it has arrived. So the derivative question is still unanswered, and this row does not treat
  the request for a letter as an answer.
- Alternatives: re-obtain the pages from a documented QF URL once they name one; or rely on the Complex's own statement
  if the Complex confirms it covers a distributed application.

## 5. Tafsir al-Muyassar (`tafsir.json`)

- Source: QuranEnc's `arabic_moyassar` dataset, version 1.0.1, obtained 2026-12-09 from
  `https://quranenc.com/api/v1/translation/sura/arabic_moyassar/{sura}`, and shown unmodified (NOTICE §6). The previous
  file was Tanzil's copy of the same book, still in this repository's history at `d980910`. This row describes the tree
  once #70 has merged; on this branch's own tree `tafsir.json` is still Tanzil's copy, which is why the credit line and
  the source record it names are not here yet.
- Rights holder: the King Fahd Complex, whose encyclopedia QuranEnc publishes the text. QuranEnc's terms say tafsirs may
  be accessed, copied and republished by all bodies and individuals through all electronic means, and they ask for the
  publisher, QuranEnc.com and the version to be named. That is a published statement rather than a reply to us, and the
  owner approved this source on its terms on 2026-12-09 (NOTICE §4 and §6). Tanzil's own terms cover the Quran text and
  say nothing about the tafsir editions they host, so nothing in this row rests on them.
- Verified recipient: QuranEnc's published contact route; the Complex's contact route.
- Request date: 2026-12-09, through the tanzil.net contact form and the King Fahd Complex's published contact route (see
  Submissions). No request has gone to QuranEnc: what the source rests on is their published terms, not a reply to us.
- Granted: **stated terms**, approved by the owner on 2026-12-09. The app shows the text unmodified and the credit names
  the publisher, QuranEnc.com and the version, which is what the terms ask for. No reply has arrived from QuranEnc or from
  the Complex, and this row does not claim one.
- Attribution: the app names al-Muyassar, the Complex, and QuranEnc as the source of the text.
- Restrictions: the text may not be modified, and the publisher, QuranEnc.com and the version must be named. Both are met
  on #70's tree.
- Blockers: none against the source as it stands. What is not covered: no reply from the Complex, whose name the credit
  carries as the rights holder, and no reply from QuranEnc beyond the published terms.
- Alternatives: a tafsir with published terms; or Quran Foundation's tafsir resource through Content Sync.

## 6. Riyad al-Salihin hadith (`hadith.json`)

- **2026-12-10: owner-accepted.** sunnah.com never replied. The owner was shown this position and the Play distribution
  risk and decided the file ships: «مش هنستناه يرد رجعهم تاني». Allowlist licence `owner-accepted`, notice NOTICE.md §9.

- Source: `sunnah.com`, through a hadith-json mirror that carries no licence file.
- Rights holder: sunnah.com for their edition and numbering; the underlying work is classical.
- Verified recipient: sunnah.com's published contact route. Its about page has a section on reproduction, copying and
  scraping that renders client side and could not be read from here.
- Request date: 2026-12-09, through the sunnah.com contact form (see Submissions).
- Granted: **blocked**. No reply, silence is not permission.
- Attribution: the app names Riyad as-Salihin and sunnah.com.
- Restrictions: unknown.
- Blockers: no terms read, no reply.
- Alternatives: Quran Foundation's hadith references through Content Sync; or a hadith source with published terms.

## 7. Hisn al-Muslim adhkar (`adhkar.json`)

- **2026-12-10: owner-accepted.** The rights holder is still unidentified. The owner was shown this position and the Play
  distribution risk and decided the file ships: «مش هنستناه يرد رجعهم تاني». Allowlist licence `owner-accepted`, notice
  NOTICE.md §9.

- Source: `github.com/rn0x/Adhkar-json`, which has no licence file and is archived.
- Rights holder: the compiler, Sa'id ibn Ali ibn Wahf al-Qahtani, and the publisher of the printed edition. Not established.
- Verified recipient: none yet; the publisher has to be identified first.
- Request date: not sent. Held until the owner names the rights holder (see Submissions).
- Granted: **blocked**. No reply, silence is not permission.
- Attribution: the app names the book and its author.
- Restrictions: unknown.
- Blockers: no address for the rights holder, no terms, no reply.
- Alternatives: a compilation with published terms; or ask the publisher once identified.

## 8. I'rab, asbab al-nuzul, tadabbur (Quranpedia)

- Source: Quranpedia.net, versions 2026-08-10 for i'rab and asbab, 2026-12-05 for tadabbur.
- Rights holder: the Quranpedia team (OsoulCenter) for the digitisation and structuring.
- Granted: **stated terms**, licence dated 2026-11-24: free to use inside apps, websites, bots and research tools with no
  attribution required, a link appreciated; republishing the data itself as a downloadable dataset requires credit and
  the dump version.
- Attribution: already shown in the panels; not required.
- Restrictions: the licence puts the duty to keep copies current on the distributor and points at a changes endpoint. If
  the data is republished in the repository, the licence requires credit, a link and the dump version. Current dump
  2026-12-01, and no checksum is published for it.
- Related assets, recorded separately: Quranic Arabic Corpus morphology is GPL with required credit; the Quranic Treebank
  i'rab syntax is MIT.
- Blockers: none for rights. The i'rab and asbab copies are dated 2026-08-10 and are due a refresh.
- Alternatives: none needed.

## 9. Recitation audio (streamed from everyayah.com)

- Source: `everyayah.com`, at runtime, nothing bundled.
- Rights holder: not established; per-reciter rights vary.
- Granted: **blocked** for any offline download; streaming today is a live network call.
- Attribution: Quran Foundation's terms would require crediting the reciter if their recordings were used.
- Blockers: no terms read, no reply, and the feature does not work offline as built.
- Alternatives: Quran Foundation audio through Content Sync, which carries its own recitation records and conditions.

## 10. Weather (Open-Meteo, called at runtime)

- Source: `api.open-meteo.com`, at runtime, nothing bundled.
- Rights holder: Open-Meteo.
- Granted: CC BY 4.0 (`https://open-meteo.com/en/license`), which requires attribution, a link to the licence and
  a link next to the location shown.
- Attribution: on the Sources screen (`#sources` in `js/life.js`), with the licence link; also in `NOTICE.md` §8.
- Blockers: none for rights. The chip itself does not link, so the "next to the location" condition rests on the
  Sources entry.
- Alternatives: none needed; the call is optional and the chip simply does not draw if it fails.

## 11. QCF V2 fonts (Quran Foundation)

- Source: the QCF V2 font route Quran Foundation documents, for rendering the Quran in its own typeface. The files live
  inside app builds only.
- Rights holder: Quran Foundation.
- Verified recipient: the address the Developer Terms publish; the grant came in their reply of 2026-12-10.
- Request date: 2026-12-09, with the rest of the Quran Foundation questions (see Submissions).
- Response: 2026-12-10, a grant for the fonts.
- Granted: **granted**, with conditions, and approved by the owner on 2026-12-10.
- Conditions, in their terms: an active Developer Console account; the credit «Quran fonts provided by Quran Foundation»
  linking to <https://quran.foundation>; and distribution only inside your app builds, which is what makes the Play,
  GitHub Release and public-web permission hold: the font files ship only inside the app build and never sit in the
  public repository. Where their data is used through Content Sync, the `mushafs:1` and `quran_core:1` resources are
  synced at least every 7 days when online, with the data kept out of the repository.
- Attribution: the credit line above, as an accessible link.
- Restrictions: an active Developer Console account has to be kept; files only inside builds, never in the public repo;
  the sync condition above.
- Blockers: the credit line is not in the app yet, which is a code change and not a permission gap. The font files are
  not in this repository, and they must not be added to it. The account condition is the owner's to keep active.
- Alternatives: none needed for the fonts.

---

## Submissions

One row per email actually sent. A row exists only when a send is confirmed; nothing here is filled in advance.
Columns: organisation, rights area, contact route, how the route was verified, date sent, status, response, conditions.
Addresses, mailbox names and times of day are deliberately left out: this file ships inside a public package, and what the
record needs is who was contacted, the date and the delivery state.

Two of the four submissions below went from the project's assistant mailbox, signed as the owner, Developer of Hayati, with
a sentence stating that replies reach him: Quran Foundation and the King Fahd Complex. The other two went through the
site's own contact form, and the status column records only what the form confirmed on screen.

| organisation | rights area | contact route | how the route was verified | date sent | status | response | conditions |
|---|---|---|---|---|---|---|---|
| Sunnah.com | Riyad al-Salihin Arabic text, offline bundling and distribution | sunnah.com/contact web form | the site publishes no email address | 2026-12-09 | submitted, form confirmed on screen (Your message has been sent) | none yet | none yet |
| Tanzil | Tafsir al-Muyassar and Tanzil text terms | contact form opened from the Contact link on tanzil.net | the old docs contact page is deleted | 2026-12-09 | submitted, form confirmed on screen, plus an automatic acknowledgment from the service | none yet | none yet |
| Quran Foundation | 1024x1656 Madinah mushaf page images, QCF fonts, verse highlighting method, attribution | the address published in the Developer Terms | named in the Developer Terms notices clause | 2026-12-09 | replied | 2026-12-09: the `ayahinfo_1024.db` geometry is their Content and may not be bundled or sit in a public repository. 2026-12-10: the permission covers only images served from their APIs and the URLs they document, so these pages are not covered; the QCF fonts are granted (row 11) | fonts: builds only, never the public repo, credit «Quran fonts provided by Quran Foundation» linking to quran.foundation, `mushafs:1` and `quran_core:1` synced at least every 7 days with the data out of the repo. Page images: no confirmed right |
| King Fahd Complex | Madinah mushaf page images and Tafsir al-Muyassar rights | the contact route listed on qurancomplex.gov.sa/mushaf-printing | listed on qurancomplex.gov.sa/mushaf-printing | 2026-12-09 | sent, delivered | none yet | none yet |
| Hisn al-Muslim rights holder | text, categories, repetition counts, references | no verified recipient | none | not sent | held, waiting on the owner to name the rights holder | none | none |

Status words for this table: **sent**, **bounced**, **replied**, **no reply after 14 days**, **declined**, **granted**.
A reply is recorded in the asset row above as well, and only in the rights holder's own words.

## What is still owed before anything ships publicly

1. A reply from sunnah.com, tanzil.net and the adhkar publisher, and an answer to the letter the Complex asked for on
   2026-12-10. Quran Foundation has replied: the geometry is theirs and prohibited, the fonts are granted with conditions,
   and the page images are not covered.
2. The credit line for Quran Foundation in the app, in their own words: «Quran fonts provided by Quran Foundation» linking
   to quran.foundation. It does not exist yet.
3. A documented Quran Foundation URL for mushaf images, or the Complex's word on a distributed derivative: the page images
   have no confirmed right as things stand.
4. The Tanzil link, which is a code change.
5. ~~Provenance for the 604 pages, or re-obtaining them from a documented URL.~~ Done in NOTICE §2.
6. ~~The OFL texts and copyright lines in the package.~~ Done: `fonts/OFL-Amiri.txt` and `fonts/OFL-IBMPlexSansArabic.txt`
   ship with the fonts and each carries its copyright line.
