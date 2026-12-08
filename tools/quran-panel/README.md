# The ayah panel's data

Everything the ayah panel shows offline is built here. Nothing in this folder ships to the browser; the script writes
the files under `quran/`, which the service worker precaches.

## What it builds

| file | holds | source |
| --- | --- | --- |
| `quran/lines.json` | 604 pages x 15 lines. Each line is a list of `[surah, ayah, right%, width%]` runs in visual right-to-left order, plus the page grid the reader maps a tap through | line numbers per word from the Quran.com QDC API, `GET /api/qdc/verses/by_page/{page}?words=true&word_fields=line_number`; each run's span is measured from the bundled leaf: the words are found as ink and the cut between two ayat is placed in the whitespace between their words |
| `quran/irab/NN.json` | i'rab per juz, keyed `"s:a"` | Quranpedia dump `e3rab-book-318.json.gz` - النحاس, d. 338 AH |
| `quran/tadabbur/NN.json` | reflections per juz, keyed `"s:a"` | Quranpedia dump `notes.json.gz` (وقفات) |
| `quran/asbab.json` | the occasion of revelation for 564 ayat | Quranpedia dump `asbab-book-2919.json.gz` - الواحدي, d. 468 AH |

Every file carries `src`, `ver` and the book's own metadata, so a screen can print where a line came from without
hard-coding it. The app prints that line under every tab: the i'rab tab names النحاس with its edition, the asbab tab
names الواحدي, the tadabbur tab names the author of the passage.

The tafsir tab is not built here: it reads الميسر from the app's own Quran data.

## Licences and credits

- **Quranpedia dumps** (`https://quranpedia.net/dumps`): their terms allow use inside apps, websites and research
  tools with no attribution required, and ask for a link. We credit Quranpedia, name the book and its author on screen,
  and keep the dump's `src`/`ver` in every file. Keep both if you reuse these files.
- **Quran.com QDC API**: used only to learn which words sit on which line of a page. No Quran text is copied from it;
  the ayat themselves come from the app's existing Quran data, which is Tanzil's text under CC-BY 3.0 (verbatim only).
- The leaf images are the project's own scans. Nothing here redraws or overlays them.

## Rebuild

```
node tools/quran-panel/build.mjs --raw <dir> --qdc <dir> --out . [--fetch]
```

- `--raw` folder holding the three Quranpedia dumps (downloaded on demand with `--fetch`).
- `--qdc` folder of cached `p{page}.json` responses, one per page, 1..604.
- `--fetch` downloads anything missing into those folders first. Without it the script works from what is there.
- `--out` where `quran/` is written. Default is the repo root.
- `--leaves` folder holding the page images. Default is `mushaf/`. The builder decodes them itself (palette PNG, 4 bits
  per pixel, no dependencies) to find where each word sits, so a cut between two ayat lands in a gap and not inside a
  word. Character counts alone cannot do that: an ayah marker adds characters but little width.

It is deterministic: same inputs, same bytes, so a rebuild shows up as no diff. Output is 61 MB raw and about 10.4 MB
gzipped over the wire, which is why the files are precached once with the shell rather than fetched per ayah.

## Rules that matter

- Never retype, reorder or paraphrase an ayah to make a line map fit. If a page's word data is missing, the page keeps
  its image and the tap finds nothing - it does not guess.
- The asbab file is honest about gaps: an ayah with no reported occasion shows an empty state, never a guess.
- The tadabbur text is quoted and attributed to its author, with no other notice attached to it.
