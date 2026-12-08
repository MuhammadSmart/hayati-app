# The ayah panel's data

Everything the ayah panel shows offline is built here. Nothing in this folder ships to the browser; the script writes
the files under `quran/`, which the service worker precaches.

## What it builds

| file | holds | source |
| --- | --- | --- |
| `quran/ayah-boxes.json` | 604 pages; for every ayah on a page, the rectangles its words occupy, as `[x0, y0, x1, y1]` in the 1024x1656 print | generated from the print's own geometry database; provenance, licence status and the converter's counts are in `NOTICE.md` |
| `quran/irab/NN.json` | i'rab per juz, keyed `"s:a"` | Quranpedia dump `e3rab-book-318.json.gz` - النحاس, d. 338 AH |
| `quran/tadabbur/NN.json` | reflections per juz, keyed `"s:a"` | Quranpedia dump `notes.json.gz` (وقفات) |
| `quran/asbab.json` | the occasion of revelation for 564 ayat | Quranpedia dump `asbab-book-2919.json.gz` - الواحدي, d. 468 AH |

Every file carries `src`, `ver` and the book's own metadata, so a screen can print where a line came from without
hard-coding it. The app prints that line under every tab: the i'rab tab names النحاس with its edition, the asbab tab
names الواحدي, the tadabbur tab names the author of the passage.

The tafsir tab is not built here: it reads الميسر from the app's own Quran data.

## The coordinate map

`quran/ayah-boxes.json` is the tap target: a tap on the leaf is scaled into the print's own pixel space, and the ayah
whose rectangle contains that point opens. Built by

```
python3 tools/quran-panel/build-boxes.py --db <dir>/ayahinfo_1024.db --out . --width 1024 --src "<line>"
```

`--out` is a directory, the same one `build.mjs` takes: the script writes `<out>/quran/ayah-boxes.json`, so `--out .`
from the repository root is the run that produced the file that ships.

What the file is, where the database came from, what its licence status is, and the one limit worth knowing (the
source's `position` column is not a word index, so the map names the ayah and never the word): `NOTICE.md`.

## Licences and credits

Provenance, licences and credits for everything under `quran/` and `mushaf/` are recorded once, in `NOTICE.md` at the
repository root.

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
