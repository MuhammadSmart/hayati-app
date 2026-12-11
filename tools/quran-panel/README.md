# The ayah panel's data

Everything the ayah panel shows offline is built here. Nothing in this folder ships to the browser; the script writes
the files under `quran/`. The app fetches a juz's files when the panel first opens on it and keeps them offline from then on (#85).

## What it builds

| file | holds | source |
| --- | --- | --- |
| `quran/irab/NN.json` | i'rab per juz, keyed `"s:a"` | Quranpedia dump `e3rab-book-318.json.gz` - النحاس, d. 338 AH |
| `quran/tadabbur/NN.json` | reflections per juz, keyed `"s:a"` | Quranpedia dump `notes.json.gz` (وقفات) |
| `quran/asbab.json` | the occasion of revelation for 564 ayat | Quranpedia dump `asbab-book-2919.json.gz` - الواحدي, d. 468 AH |

Every file carries `src`, `ver` and the book's own metadata, so a screen can print where a line came from without
hard-coding it. The app prints that line under every tab: the i'rab tab names النحاس with its edition, the asbab tab
names الواحدي, the tadabbur tab names the author of the passage.

The tafsir tab is not built here: it reads الميسر from the app's own Quran data.

## The coordinate map: no longer built here

This folder used to build `quran/ayah-boxes.json`, the per-ayah rectangles a tap on the page was resolved against. The
geometry was derived from a database that Quran Foundation has since confirmed is their Content under their Developer
Terms, which may not be bundled or kept in a public repository, so the file and its two converters were removed. A tap
on the page no longer opens an ayah. `NOTICE.md` section 1 records the removal and what is still outstanding.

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

The build is deterministic: same inputs, same bytes, so a rebuild shows up as no diff. The coordinate map is no longer
built here at all.

## Rules that matter

- Never retype, reorder or paraphrase an ayah to make a line map fit. If a page's data is missing, the page keeps its
  image and nothing is guessed.
- The asbab file is honest about gaps: an ayah with no reported occasion shows an empty state, never a guess.
- The tadabbur text is quoted and attributed to its author, with no other notice attached to it.
