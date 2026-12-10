# Offline and content architecture

What ships inside the app, what is downloaded, what is only a cache, how each one is versioned and
verified, and what the licensing position is for each. Sizes below were measured with `du` and `ls -l`
on `main` = `21224ac`, on 2026-12-09. They are the repository's own bytes, not an APK measurement.

## 1. Four asset classes

| Class | Definition | Members | Deletable by the person | Deleted by an app update |
|---|---|---|---|---|
| A. Bundled app shell | required to start at all | `index.html`, `manifest.webmanifest`, `css/*.css`, `js/*.js`, `icons/`, `fonts/` | no | replaced, not deleted |
| B. Bundled religious and editorial data | required for the core experience offline, small enough to ship | `quran.json`, `tafsir.json`, `hadith.json`, `adhkar.json`, `reflection.json`, `content/manifest.json`, `content/featured.json`, `content/packages/*.json`, `content/paths/*.json`, `content/games/*.json` | no | replaced by content update, not by app update |
| C. Downloadable content | large, optional, per-item | `mushaf/pageNNN.png` (604 files), `quran/irab/NN.json` (30), `quran/tadabbur/NN.json` (30), `quran/asbab.json`, Quran recitation audio per ayah | yes, per group | no |
| D. Disposable caches | rebuildable from A to C | `hayati-shell-*`, `hayati-fonts`, `hayati-content`, `hayati-mushaf`, `hayati-quran-audio` | yes | shell caches are deleted on activation (`sw.js`), the rest are kept |
| E. User data | never touched by any of the above | `hayati-v1`, `hayati-dhikr-*`, `hayati-*` prefs, IndexedDB `hayati-photos` | only by the person, through the app | never |

`sw.js` already states the rule: "User data is never stored in these caches, so deleting or replacing
a cache never touches user records." The mobile build must keep that true and must not add a cache
that holds records.

## 2. Measured sizes

| Path | Bytes | Files | Class |
|---|---|---|---|
| `mushaf/` | 56 MB | 604 PNG | C |
| `quran/tadabbur/` | 37 MB | 30 JSON | C |
| `quran/irab/` | 23 MB | 30 JSON | C |
| `quran/asbab.json` | 1.3 MB | 1 | C |
| `tafsir.json` | 2,530,183 | 1 | B |
| `quran.json` | 1,440,246 | 1 | B |
| `hadith.json` | 527,187 | 1 | B |
| `adhkar.json` | 105,558 | 1 | B |
| `reflection.json` | 61,645 | 1 | B |
| `content/` (published files only) | 1,769,150 | manifest, featured, 14 packages, 4 paths, 3 games files | B |
| `js/` | 1,370,977 | 27 | A |
| `fonts/` | 611,440 | 20 woff2 | A |
| `css/` | 222,330 | 11 | A |
| `icons/` | 30,009 | 3 | A |
| `index.html` + `sw.js` + manifest | 16,642 | 3 | A |
| **Total class A + B** | **8,668,717 bytes (8.27 MiB) raw** | | |
| `docs/` | 23,118,663 | 238 | excluded |
| `tests/` | 918,187 | 58 | excluded |
| `tools/` | 165,627 | 18 | excluded |
| `prototype/` | 31,060 | 2 | excluded |
| `.agents/` | 137,493 | 15 | excluded |
| whole tree, no `.git` | 148 MB | 1,108 | |

Estimate, clearly labelled as an estimate: class A + B compress in an APK to roughly 3 to 4 MB,
because the JSON compresses well and the woff2 fonts are already compressed. That number must be
replaced by a measured APK in Mobile 1. Bundling class C as well would put about 126 MB of data in the
install, which is the reason for the split.

## 3. The packaging allowlist

`tools/mobile/allowlist.txt` (Mobile 1) is the only input to staging. Proposal:

```
index.html
manifest.webmanifest
sw.js
css/app.css  css/today.css  css/explore.css  css/widgets.css  css/games.css
css/interaction.css  css/life.css  css/reflect.css  css/insights.css  css/fonts.css
js/context-engine.js  js/explore-engine.js  js/quran-core.js  js/quran-plan.js
js/app.js  js/pause.js  js/shell.js  js/record.js  js/today.js
js/content-store.js  js/explore.js  js/games.js  js/interaction.js  js/life.js
js/boot.js  js/roles.js  js/widgets.js  js/projections.js  js/insights-engine.js
js/charts.js  js/insights.js  js/reflect.js
icons/icon-192.png  icons/icon-512.png  icons/apple-touch-icon.png
fonts/*.woff2                (20 files)
quran.json
tafsir.json
hadith.json
adhkar.json
reflection.json
content/manifest.json
content/featured.json
content/packages/*.json      (14 files)
content/paths/*.json         (4 files)
content/games/*.json
```

The list is written out file by file rather than as `js/*.js` and `css/*.css` on purpose. A glob would
ship `js/learn-visuals.js` and `css/learn-visuals.css`, which nothing in the tree references at
`21224ac` (no shipped `<script>`, no `<link>`, no `sw.js` entry, no loader; only `prototype/index.html` names them). The staging tool must therefore:

1. fail when a listed file is missing;
2. print a warning when a file exists under `js/` or `css/` and is not listed, so a newly wired file is
   noticed at staging time rather than in a bug report;
3. never copy a directory, only files.

Explicitly excluded, with the reason:

| Excluded | Why |
|---|---|
| `.git/` | history, including the two geometry blobs still reachable there (`NOTICE.md` §1) |
| `.agents/` | 15 internal project skills; agent configuration |
| `docs/` | 23 MB of internal audits, screenshots and plans; some of it discusses licensing exposure |
| `tests/` | test code and fixtures |
| `tools/` | build and validation scripts |
| `prototype/` | an unreleased visual lesson prototype (`prototype/index.html`, `lessons.json`) |
| `js/learn-visuals.js`, `css/learn-visuals.css` | 22 KB that no shipped page, no worker and no loader references at (only the unshipped `prototype/index.html` does) `21224ac`. Excluded until they are wired; if they are wired, they are added to the list in the same PR |
| `content/drafts/`, `content/review/`, `content/archive/`, `content/schemas/` | editorial drafts and review-only files; `AGENTS.md` says drafts and review files never ship |
| `AGENTS.md`, `CLAUDE.md`, `NOTICE.md` | agent instructions and the licensing record. `NOTICE.md`'s attributions must appear in the app's own about/licenses screen before public distribution, but the file itself is not an asset |
| `package.json`, `.gitignore`, `.github/`, `Start Hayati.bat` | development tooling |
| `quran/irab/`, `quran/tadabbur/`, `quran/asbab.json`, `mushaf/` | class C, downloaded per item |

Two properties the staging tool must enforce, with a test each:

1. Anything in the repository that is not on the list does not appear in `dist/mobile/www/`.
2. The staged bytes are identical to the repository bytes (SHA-256 per file, compared).

The second matters because a packaging step that rewrites files would silently change what the tests
proved.


The list itself is `tools/mobile/allowlist.json`: one entry per file, with its class, its licence status and the
`NOTICE.md` line that records it. `tools/mobile/stage.mjs` copies exactly those files, `tools/mobile/validate-stage.mjs`
refuses anything else in the output, and both properties above are covered by `npm run mobile:test`. `npm run mobile:smoke`
stages the tree, serves it and runs the app from it.

Three groups stay out of a packaged build today whatever class the table gives them, because of the licence gate in
`MOBILE_1_PLAN.md` §1.4: the fonts, `hadith.json` and `adhkar.json` are `undocumented` in `NOTICE.md`, and `mushaf/` is
`conditional`. They are staged when their status changes; a `local` profile may carry a conditional asset, an uploaded
one may not.

## 4. First launch with no internet

| Screen | Works offline at first launch | Depends on |
|---|---|---|
| Today | yes | class A + B, prayer times computed locally (`prayerTimes()` `js/app.js:153`) |
| Worship, prayer log | yes | local records |
| Quran text and tafsir | yes | `quran.json`, `tafsir.json` bundled |
| Mushaf pages | no, until downloaded | class C |
| i'rab and tadabbur panel | no, until downloaded | class C |
| Adhkar with audio | text yes, audio only if downloaded (`offlineSave()` `js/app.js:1833`) | class C |
| Explore, Learn, Library | yes for the bundled packages; the manifest is network-first with a last-known-good fallback (`js/content-store.js`) | class B |
| Clips (`#watch`) | no | YouTube embed needs the network |
| Games | yes | `content/games/` bundled |

The one thing that must not happen: an empty first screen while a download is attempted. The app
already renders from local state before any network call (`boot()` `js/app.js:443` calls `startLocal()`
when there is no host bridge), so the rule is to keep that path first and never gate the first paint
on a fetch.

## 5. Content versioning and compatibility

Three numbers, three jobs:

- `content/manifest.json` `schemaVersion` (`2` today): the shape of a package. A package whose
  `schemaVersion` the app does not understand is not rendered (`js/content-store.js`).
- `contentVersion` (`2026-12-09.1` today) and per-package `version`: what the person sees in an about
  screen, and what a bug report names.
- per-package `sha256`: the cache key (`?v=<hash>`) and the integrity check.

Rules the mobile build inherits:

1. A content update never needs an app release. Content lives in its own cache with its own version
   (`sw.js` `CONTENT_CACHE`, `js/content-store.js`).
2. The app keeps the last known good manifest (`hayati-content-lkg`) so a bad manifest cannot empty
   the app.
3. An app update must not delete the content cache. `sw.js` `activate` deletes only
   `hayati-shell-*` caches.
4. A content package that is newer than the app's schema is ignored, not crashed on. The reverse (an
   older package than the app expects) must render, because a device can be offline for weeks.

## 6. Downloads, resume, integrity, storage reporting

Class C downloads today use the Cache API: `savePage()` (`js/app.js:1946`) for mushaf pages,
`offlineSave()` (`js/app.js:1833`) for adhkar audio, `qrDownload()` (`js/app.js:1662`) for Quran
recitation, with a `fetchWithRetry()` (`js/app.js:1959`) wrapper. In the app, the filesystem is a
better home for these (a plugin can report progress and survive a cache eviction), but the switch is a
Mobile 6 decision with a measurement, not an assumption.

Requirements for any download in any phase:

1. Every download has a known expected size and a checksum before it starts (the content packages
   already carry `sha256`; mushaf pages and audio need a manifest of their own, which does not exist
   today and is a Mobile 6 prerequisite).
2. An interrupted download resumes or restarts, never leaves a partial file that the app then renders.
3. A failed download says what failed and does not block anything else. The service worker's `warm()`
   already reports failures per file (`postMessage({type:"hayati-data-cache", failed})`).
4. Storage usage is reported per group (mushaf, recitation, content, other), from real sizes.
5. Deleting a group deletes only that group and never a record.

## 7. Licensing and redistribution

This is the gate that decides whether a Play Store build is possible at all, and it is not a
formality. Everything below comes from `NOTICE.md` (last updated 2026-12-09), which is the repository's
single record.

| Asset | Position recorded in `NOTICE.md` | What it means for an APK |
|---|---|---|
| `quran/ayah-boxes.json` and the derived rectangles | Quran Foundation Content under their Developer Terms; may not be bundled as a prepackaged database or kept in a public repository. Removed from the tree in PR #49 (`f982563b`, in `main`), still reachable in history (`a8111989f136e56ad39dfa25052edaaf87e2d101`) and on any device with an old shell cache | must not be in the APK. Verified absent from the tree and 404 on Pages (2026-12-09). The history removal is PR #51's procedure, prepared and not executed |
| `mushaf/*.png` (Madinah mushaf artwork, King Fahd Complex) | the Complex's usage statement permits use "in websites, computer programs and the like", inside and outside the Kingdom; Quran Foundation's 9 December 2026 reply adds that the page images and fonts may be bundled with credit, with an active Developer Console account | bundleable only after the owner confirms the Developer Console account status and the credit line is in the app |
| Quran text | Tanzil, verbatim, used under Tanzil's own terms (`https://tanzil.net`), per `NOTICE.md` §3 | attribution in the app's about screen; the text stays verbatim, which is what the repository records |
| `quran/irab/`, `quran/asbab.json`, `quran/tadabbur/` | Quranpedia dumps; terms allow use inside apps and websites with a link, attribution not required, and the app names the book and author on screen | bundleable with the existing on-screen credit |
| Tafsir (الميسر) | QuranEnc `arabic_moyassar` v1.0.1, publisher the King Fahd Complex; conditions quoted in `NOTICE.md` §4 | bundleable with the on-screen credit that names the publisher, QuranEnc.com and the version |
| Quran recitation audio (`everyayah.com`) | not recorded in `NOTICE.md` at all | **blocker for any audio download feature**: the terms of that host must be established and recorded before Mobile 6 |
| The repository's own code | there is no `LICENSE` file in the repository | an APK distributed to other people contains the owner's code without a stated licence. If the app is only ever installed by the owner, this is a non-issue; if it is published, a licence decision is needed |

**Owner decision D-03 (2026-12-09) overrides the optimistic reading below.** Do not bundle artwork, fonts or
datasets unless the redistribution permission and the attribution requirement are documented. Download on
demand is not exempt. Personal use is not assumed to settle every obligation. Measured against `NOTICE.md` at
`21224ac`:

| Asset | Documented in `NOTICE.md` | Status for the packaged app |
|---|---|---|
| Quran text (`quran.json`) | Tanzil's terms, link only (`NOTICE.md` §3); the terms page was not re-read here | documented by reference; must be re-read and the attribution and verbatim rule copied into the about screen before release |
| Tafsir (`tafsir.json`) | QuranEnc's published conditions, quoted in `NOTICE.md` §4, with the version and the response hashes pinned in `quran/tafsir-muyassar-quranenc.source.json` | documented; the credit line names the publisher, QuranEnc.com and the version |
| `quran/irab`, `quran/asbab.json`, `quran/tadabbur` | Quranpedia dump terms, summarised (`NOTICE.md` §4) | documented; not bundled or downloaded in Mobile 1 to 5 anyway |
| `mushaf/*.png` | the Complex statement, and Quran Foundation's conditional reply (`NOTICE.md` §2) | **conditional**: not packaged, not downloaded, until the Developer Console account is confirmed and the credit line exists |
| Fonts: Amiri, Amiri Quran, IBM Plex Sans Arabic (`css/fonts.css`, `fonts/`) | **not recorded**; there is no font licence file in `fonts/` | **undocumented**: the licence of each family has to be read from its publisher and recorded before a build ships them |
| `hadith.json`, `adhkar.json` | **not recorded**; the files name their sources inside (`src`: sunnah.com via the hadith-json project; Hisn al-Muslim via rn0x/Adhkar-json) | **undocumented**: terms of both projects to be read and recorded |
| `reflection.json`, `content/` | authored for the project (`AGENTS.md`); `content/video-policy.json` governs clips | project-owned; sources inside content items carry their own attribution |
| Recitation audio | not recorded | blocked, D-04 |

Mobile 1A therefore adds a licence status to every allowlist entry, and the staging tool fails a release profile
when an entry's status is not "documented". Whether the first personal debug APK may carry undocumented assets
is an open owner question (see `MOBILE_1_PLAN.md`, Open questions). Until it is answered the answer is no.

Consequences for the roadmap, as first written and now subject to the table above:

- Mobile 1 to 5 can bundle class A and B. Class B includes `tafsir.json`, `quran.json`,
  `hadith.json`, `adhkar.json` and the content packages, all of which are already publicly served by
  the same repository today, so bundling them adds no new exposure, only a new distribution channel.
- Class C (mushaf pages, i'rab, tadabbur, recitation audio) needs the two open licensing questions
  answered before it is bundled or downloaded by an app that other people install.
- Public distribution (Play) needs three things: the Developer Console account status confirmed, the
  credit lines in-app, and a licence decision for the repository's own code.

## 8. App updates without data loss

| Update kind | What changes | What must survive |
|---|---|---|
| App update, shell changed | `APP_VERSION`, `SHELL_CACHE`, staged assets | all user data, the content cache, the mushaf and audio downloads |
| Content update | `content/manifest.json` and packages | all user data, the app version, downloads |
| Content rollback | the previous manifest is still in the cache and is the fallback | nothing is lost, because a package is content, not a record |
| Schema change | `SCHEMA_VERSION` plus a `MIGRATIONS` entry | an old store is migrated on read, and a store from a newer schema is never overwritten (`startLocal()` `js/app.js:288-291`) |

The Android `versionCode` must increase with every installed build, including a build that only bumps
`SHELL_CACHE`, or the update will not install over the previous one. `RELEASE_STRATEGY.md` §4 makes
that mechanical.

## 9. Open content questions for the owner

1. Should the mushaf pages ship inside the APK (a ~56 MB download, everything works offline forever) or
   download on first use (a small install, one download the person starts)? My recommendation is
   download, because the install size is what a person sees first, and the app already downloads
   pages on demand.
2. Is the app going to be installed by anyone other than the owner? This decides the licence question
   in §7 and the whole Play path.
3. Does the owner's Quran Foundation Developer Console account exist and is it active? `NOTICE.md` §2
   records the question as open and it gates the artwork and the fonts.

## 10. What the weather chip fetches

The prayer card shows a temperature. `js/weather.js` calls `https://api.open-meteo.com/v1/forecast` with the
latitude and longitude of the city chosen on the Worship page, and draws nothing if the call fails. The reading
is kept on the device for one hour under the storage key `hayati-weather-v1` (the city key, the temperature, the
apparent temperature, the weather code and the time it was read), so offline the chip shows the last reading while it is still fresh and draws
nothing at all once it is older than that. Nothing else is cached for it, and it is only written when the person
has switched the chip on. The chosen city's coordinates are the only thing sent, and they are sent to a third
party (Open-Meteo) that is not ours. Rights and attribution: `NOTICE.md` §8.
