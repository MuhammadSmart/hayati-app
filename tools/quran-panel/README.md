# The ayah panel's data

Everything the ayah panel shows offline is built here. Nothing in this folder ships to the browser; the script writes
the files under `quran/`, which the service worker precaches.

## What it builds

| file | holds | source |
| --- | --- | --- |
| `quran/ayah-boxes.json` | 604 pages; for every ayah on a page, the rectangles its words occupy, as `[x0, y0, x1, y1]` in the 1024x1656 print | KFGQPC 1405H Madinah print word and ayah geometry, `ayahinfo_1024.db` from the Quran for Android / quran.com-images pipeline, `https://files.quran.app/hafs/madani/databases/ayahinfo/ayahinfo_1024.zip` (md5 062a7b52fc8d66db4115c9e8c5fc45b6) |
| `quran/irab/NN.json` | i'rab per juz, keyed `"s:a"` | Quranpedia dump `e3rab-book-318.json.gz` - النحاس, d. 338 AH |
| `quran/tadabbur/NN.json` | reflections per juz, keyed `"s:a"` | Quranpedia dump `notes.json.gz` (وقفات) |
| `quran/asbab.json` | the occasion of revelation for 564 ayat | Quranpedia dump `asbab-book-2919.json.gz` - الواحدي, d. 468 AH |

Every file carries `src`, `ver` and the book's own metadata, so a screen can print where a line came from without
hard-coding it. The app prints that line under every tab: the i'rab tab names النحاس with its edition, the asbab tab
names الواحدي, the tadabbur tab names the author of the passage.

The tafsir tab is not built here: it reads الميسر from the app's own Quran data.

## The coordinate map

`quran/ayah-boxes.json` is the tap target. A tap on the leaf is scaled into the print's own pixel space, and the ayah
whose rectangle contains that point is the one the sheet opens. No line grid, no guessing at a share of the line.

Built by `tools/quran-panel/build-boxes.py` from the KFGQPC ayahinfo database:

```
node tools/quran-panel/build-boxes.py --db <dir>/ayahinfo_1024.db --out quran/ayah-boxes.json --width 1024 \
  --src "KFGQPC 1405H Madinah print, ayahinfo_1024.db, md5 062a7b52fc8d66db4115c9e8c5fc45b6"
```

The file records what the conversion did: 87,932 rectangles over 6,236 ayat on 604 pages, 2,190 rectangles whose
`max_x` sat below `min_x` swapped back the right way round, 314 zero-area rectangles dropped, and every corner clamped
into the print. `scale` is 1.0 because the source already is 1024 wide.

Two limits worth knowing. The database's `position` column is not a word index, so the map claims which ayah a point
belongs to and never which word. And a rectangle is the box the source print gives the words, so a tap on the
decorated ayah rosette opens that ayah too.

## Licences and credits

- **Quranpedia dumps** (`https://quranpedia.net/dumps`): their terms allow use inside apps, websites and research
  tools with no attribution required, and ask for a link. We credit Quranpedia, name the book and its author on screen,
  and keep the dump's `src`/`ver` in every file. Keep both if you reuse these files.
- **KFGQPC Madinah print**: the leaf artwork is the King Fahd Complex print, and the word and ayah rectangles come from
  that print's own geometry database, both distributed through the Quran for Android project and the quran.com-images
  pipeline. The app credits the Complex for the artwork and the project for the geometry on the mushaf screen.
  No licence or terms covering this geometry database are stated at its source, so permission to redistribute it is
  unresolved and being checked; nothing here should be read as a grant.
- **Quran.com QDC API**: no longer used. It used to supply line numbers for the old line map; the coordinate map
  replaced it. No Quran text is copied from it either way: the ayat come from the app's own Quran data, Tanzil's text
  under CC-BY 3.0 (verbatim only).
- The leaf images ship as they are. Nothing here redraws or overlays them.

## Rebuild

```
node tools/quran-panel/build.mjs --raw <dir> --out . [--fetch]
```

- `--raw` folder holding the three Quranpedia dumps (downloaded on demand with `--fetch`).
- `--fetch` downloads anything missing into that folder first. Without it the script works from what is there.
- `--out` where `quran/` is written. Default is the repo root.

The coordinate map is built separately, by `build-boxes.py` above. Both are deterministic: same inputs, same bytes, so
a rebuild shows up as no diff.

## Rules that matter

- Never retype, reorder or paraphrase an ayah to make a line map fit. If a page's word data is missing, the page keeps
  its image and the tap finds nothing - it does not guess.
- The asbab file is honest about gaps: an ayah with no reported occasion shows an empty state, never a guess.
- The tadabbur text is quoted and attributed to its author, with no other notice attached to it.
