# Content architecture (Hayati 3.0)

Explore and Learn read two kinds of content:

1. **Dataset content, generated on the device** from the verified files that already ship with the app: `quran.json` (Tanzil Madinah text), `tafsir.json` (al-Muyassar, King Fahd Complex), `hadith.json` (Riyad as-Salihin with its references), `adhkar.json` (Hisn al-Muslim). Ayah cards, hadith cards, dhikr cards and Quran questions ("which surah is this ayah from", "how many ayahs does this surah have", "complete the ayah") are built from those files at run time and are never typed by hand. `verificationStatus` for these is `dataset`.
2. **Editorial packs** in `content/packs/*.json`: original Hayati text on programming, Arabic language, science, history, geography, health, personal growth, money, logic and general knowledge. Editorial packs never contain religious text (Quran, hadith, sayings attributed to the Prophet ﷺ or the Companions). The validator rejects any pack item that contains a Quran bracket, "قال الله تعالى", "صلى الله عليه وسلم", "قال رسول الله", "رضي الله عنه" and similar markers.

```text
content/
├── manifest.json        generated: version, item counts, per-file hashes
├── packs/<pack>.json     one array of items per pack (programming.json, arabic.json, ...)
└── paths/<pack>.json     learning paths that belong to that pack
tools/content/validate.mjs
```

## Item schema

Every item is one JSON object. Shared fields:

| field | rule |
|---|---|
| `id` | stable, kebab-case, starts with a category prefix: `prog-`, `tech-`, `ar-`, `sci-`, `health-`, `hist-`, `geo-`, `gen-`, `pers-`, `fin-`, `logic-`, `lang-`. Never reuse or rename an id: progress, saves and history point at it. |
| `type` | `fact` (short read), `article` (deep read), `quiz` (multiple choice), `truefalse`, `flashcard`, `puzzle` (question with a revealable answer), `code` (snippet plus a multiple-choice question), `video` |
| `title` | 3–120 characters |
| `summary` | one sentence, 10–260 characters, shown on cards and in search |
| `body` | required for `fact` (40–1600 chars) and `article` (40–9000 chars, at least 3 paragraphs separated by a blank line). Optional elsewhere (shown after answering). Plain text: no HTML, no Markdown, except that a line starting with `- ` renders as a list item and text between backticks renders as code. |
| `category` | `programming`, `tech`, `arabic`, `science`, `health`, `history`, `geography`, `general`, `personal`, `finance`, `logic`, `language`, `video` |
| `tags` | 1+ short lowercase strings, used by "more like this" / "less like this" |
| `language` | `ar` or `en` |
| `difficulty` | 1 (anyone), 2 (some background), 3 (advanced) |
| `estimatedDuration` | whole seconds, 10–1500: an honest reading or solving time |
| `source` | where a reader can check the claim: a standard, a textbook, an encyclopedia entry, an official body. Specific (`ISO/IEC 9899:2018 §6.5.3.2`, `NASA Solar System Exploration: Mars`), never "the internet". |
| `author` | `تحرير حياتي` for original Hayati text |
| `license` | `CC BY 4.0 (original Hayati text)` for original text. Nothing copied from books, sites or courses. |
| `verificationStatus` | `editorial-unreviewed` (written, not yet checked by a second reader), `editorial-checked` (a second reader checked every claim against the source), `dataset`, `needs-review` (kept out of recommendations) |
| `publishedAt`, `updatedAt` | `YYYY-MM-DD` |
| `relatedItems` | ids of related items in any pack (may be empty) |
| `offlineAvailable` | `true` for text, `false` for video |
| `path` | optional `{ "id": "<path id>", "order": 1 }` when the item is a lesson in a learning path |

Type-specific fields:

- `quiz`: `{"q": "...", "options": ["...", "..."], "answer": 0, "explain": "..."}` (2–5 options, `answer` is the index of the correct option, options never repeat, `explain` says why the answer is right).
- `truefalse`: `{"tf": {"statement": "...", "answer": true, "explain": "..."}}`
- `flashcard`: `{"card": {"front": "...", "back": "..."}}`
- `puzzle`: `{"puzzle": {"q": "...", "hint": "...", "answer": "...", "explain": "..."}}` (`hint` optional)
- `code`: `{"code": {"lang": "c", "snippet": "...", "q": "...", "options": [...], "answer": 1, "explain": "..."}}`
- `video`: `{"video": {"youtube": "<11-char id>", "channel": "..."}}`, `offlineAvailable: false`

## Learning paths (`content/paths/<pack>.json`)

```json
[{ "id": "c-pointers", "title": "...", "summary": "...", "category": "programming", "level": 2,
   "items": ["prog-ptr-what", "prog-ptr-address", "..."] }]
```

Each listed item must exist and carry `"path": {"id": "c-pointers", "order": n}` matching its position (1-based). A lesson is normally an `article` or `fact` followed by `quiz`/`code` checks. Paths have 5–8 items.

## Validation and updates

`node tools/content/validate.mjs` checks every item and path: required fields, types, ranges, unique ids, valid `relatedItems`, path order, duplicate titles, near-duplicate text (3-word shingle Jaccard > 0.6), and religious quotations in editorial packs. It fails when `content/manifest.json` does not match the packs.

To update content: edit or add a pack file, run `node tools/content/validate.mjs --write` (rewrites the manifest with new counts, hashes and a new version), run the tests, commit. The app reads the manifest, loads the packs it lists, and skips any pack that fails to load or parse, so one broken file never hides the rest. At install the service worker fetches `content/manifest.json` and caches every file it lists (a file that fails is reported and skipped), so packs work offline after the first visit. Bump `SHELL_CACHE` with every content change so the new files are cached.
