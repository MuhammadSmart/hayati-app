# Quran geometry: what is restricted, what is affected, and the remediation plan

Issue #39b / PR #49. This file is the compliance record: it states the restriction, lists every place the geometry exists,
and sets out what has to happen in which order. It is a plan, not an execution log; nothing here has been done beyond the
branch it sits on.

## 1. The restriction

The owner asked Quran Foundation whether the per-ayah geometry could ship in this project. Their answer (2026-12-09) is that
the ayah geometry may not be published in a public repository, and may not be shipped as a ready-made database file, even
for a personal project. The owner's own record of the exchange, the reply and the message that was sent to it, is the
authoritative text and stays in his keeping; this document does not restate it in his words.

The public terms that answer sits under are the Quran Foundation developer terms, "Storage and offline copies":
<https://api-docs.quran.foundation/legal/developer-terms/#storage-and-offline-copies>.

## 2. What exists today, and where

| Artifact | State on `main` | In this PR |
|---|---|---|
| `quran/ayah-boxes.json` (1,703,582 bytes, 87,932 rectangles over 6,236 ayat on 604 pages) | tracked, blob `a811198`, added in `fe497bb` | deleted |
| `tests/fixtures/ayah-rects.json` (geometry of pages 1, 2, 233 …) | tracked, blob `b01b863` | deleted |
| The tap on the paper page that resolved a finger to an ayah | in `js/app.js` | removed; a tap now opens nothing and turns no page |
| The highlight bands drawn over the text from the same geometry | in `js/app.js` | removed |
| `tools/quran-panel/build-boxes.py`, `make-fixture.py` and their README section | tracked | retired |
| `NOTICE.md`, sections 1 and 2 | describe the shipped map | rewritten |
| A small hand-written rectangle set for the panel's own layout tests | — | added as `tests/fixtures/ayah-rects-synthetic.json`, synthetic only, no derived coordinates |
| The database the map was built from | never committed | nothing to remove |

The public Pages deployment still serves the file: `https://muhammadsmart.github.io/hayati-app/quran/ayah-boxes.json`
answers 200 with 1,703,582 bytes (last modified 2026-12-08 22:21). That is the live exposure and it ends only when a build
from a branch without the file is deployed.

## 3. Remediation plan, in order

1. **Merge #49 and deploy it.** This removes the file from the served tree, from the service worker's optional cache list,
   and from the app's own code paths. It is the only step that stops the file being served to anyone new, so it should not
   wait behind the history rewrite.
2. **History rewrite, after the seven PRs are merged** (the owner's sequencing decision). `quran/ayah-boxes.json` is reachable
   from `main` through `fe497bb`, and so is `tests/fixtures/ayah-rects.json`. A rewrite has to cover both paths, all branches
   and tags, and be followed by a force-push and a fresh clone check. GitHub's own guidance is the reference:
   <https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository>.
   A rewrite does not reach existing clones, forks, pull-request refs or caches; those are out of our control and are stated
   as a residual risk rather than a solved problem.
3. **Caches.** On `main`, `sw.js` lists `quran/ayah-boxes.json` in its `OPTIONAL` array, so every browser that has installed
   the app may hold a copy. #49 removes it from that list and raises `SHELL_CACHE`, which makes the next visit fetch a new
   shell. A copy a browser already stored cannot be recalled by us; the cache bump only stops it being served again.
4. **Derived artifacts.** No build step regenerates the map; the converters are retired in #49, so nothing can recreate it by
   accident. The synthetic fixture is hand-written and is the only rectangle data left in the tree.
5. **New artifacts.** Nothing in #49, and nothing after it, may put the geometry into a screenshot, a fixture, an archive or a
   generated file. The screenshots in `docs/evolution-3.4/ayah-map-removal/` show the reader with the map gone.

## 4. Keeping the reader, without the geometry

What stays: the Mushaf appearance, page turning, reading confirmation, zoom, and the ayah panel with its five tabs (tafsir,
i'rab, asbab al-nuzul, tadabbur, and that ayah's own recitation).

How the panel opens now: from the reader's own entry points on a named ayah, a search result, a saved reflection, and the
panel's own next and previous. It no longer opens by tapping the leaf.

Alternatives considered, and why each is not in this PR:

- **Deriving ayah bounds from the text layer the app already ships.** Only lawful if that layer's own licence permits
  deriving geometry from it; it would still be a derived artifact of the same kind, so it needs the owner's decision first.
- **The Quran Foundation API at request time.** Their own documentation says the credential must stay on a backend, and this
  project is static on Pages with a zero-cost constraint, so it needs a server the owner has not authorised.
- **Asking the person to select the words.** Honest and lawful, but it is a new interaction to design, not a fix.

What is not done, and must not be: inventing, estimating or interpolating coordinates.

## 5. Residual risk, stated plainly

While `main` still contains the file and Pages still serves it, the restricted geometry continues to be distributed to anyone
who asks for it. The rewrite closes the history path; the deploy closes the serving path; neither reaches copies already
downloaded. If the owner wants the exposure to end sooner, deploying #49 before the rest of the backlog is the single step
that does it.
