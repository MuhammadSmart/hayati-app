# Content architecture (3.1)

Replaces docs/evolution-3.0/CONTENT_ARCHITECTURE.md. What changed: packs became versioned packages with a hash-checked
manifest, a lifecycle separates writing from publishing, the client verifies everything before using it and keeps a
last-known-good copy, and content has its own cache so new content never needs an app release.

## Files

```
content/
  manifest.json            generated: every shipped file with its hash (never edit by hand)
  featured.json            generated: Today's small index (2 "do" + 2 "read" items per topic, plus the path list)
  packages/<id>.json       the library: {id, version, schemaVersion, title {ar,en}, items: [...]}
  paths/<topic>.json       learning paths: [{id, title, summary, category, level, items: [ids in order]}]
  drafts/                  written, not reviewed. Never shipped.
  review/                  waiting for a human reader. Never shipped. (videos.json: 6 clips, interactive.json: 5 items)
  archive/                 rejected items, kept for the record
  schemas/                 item.schema.json, package.schema.json (documentation; tools/content/lib.mjs enforces)
  games/arabic-words.json  data for the word game (loaded by js/games.js, cached as an optional shell file)
```

Twelve packages ship today: arabic, finance, general, growth, health, interactive, language, logic, programming,
science, videos, world (373 published items). Islamic items are not in packages: they are built on the device from the
bundled Quran, tafsir, hadith and adhkar files, so their text is never typed by hand (AGENTS.md rules 5 and 8).

## Item lifecycle

| publicationStatus | where it lives | shown? |
|---|---|---|
| draft | content/drafts | never |
| review | content/review | never |
| approved | content/review (a human approved it) | never; publish.mjs moves it into a package |
| published | content/packages | yes (discover and direct) |
| archived | content/packages | direct only: saves, history and links still open it; never discovered |
| rejected | content/archive | never |

`verificationStatus` is a second, independent field: `editorial-unreviewed` (AI-written, not yet checked by a person,
labelled as such on the card), `editorial-checked` (a person checked every claim; requires `review {by, date, evidence}`),
`needs-review` (a problem was found; cannot be published), `curated` (third-party media chosen by name, e.g. videos),
`rejected`. On-device Islamic items use `dataset`.

## The one eligibility rule

`HayatiExplore.isContentPublishable(item, {mode})` in js/explore-engine.js is the only function that decides whether
an item may be shown. It requires an id, a title, a type, a category, an allowed verification status, a source for
editorial items, and `publicationStatus` = published (or archived in `direct` mode).

Every path goes through it:
- the content store, when a package is loaded (`take()` in js/content-store.js);
- `exAll()` (sets, tabs, the pick of the day, the videos grid and viewer), `exGet(id)` (saved items, history, reader,
  Library, `#item/<id>` links, Today continue), search, related items, Learn paths and the review queue;
- Today's featured index (`needFeatured`) and Now's free-time suggestion.

tests/e2e/content.js changes a published item to draft, review and rejected and checks it disappears from sets, search,
`exGet`, `exAll` and direct links, and that an archived item stays openable from a save and a link.

## Versions

| version | where | changes when |
|---|---|---|
| APP_VERSION | js/app.js | code changes (2026-12-05.7 for 3.1) |
| SHELL_CACHE | sw.js | shell assets change (hayati-shell-v21) |
| content schemaVersion | manifest and packages | the item format changes incompatibly (2) |
| contentVersion | manifest | every build that changed anything (date.N, now 2026-12-05.4) |
| package version | each package | its items changed (itemsHash), set by build.mjs |

The client refuses a manifest whose `schemaVersion` is newer than `CONTENT_SCHEMA` in js/content-store.js and uses the
last-known-good manifest instead, so an old app never misreads new content.

## Build and validation (tools/content/)

- `validate.mjs`: schema of every item, unique ids across packages, duplicate titles, same YouTube id twice, near-duplicate
  text (word trigrams, Jaccard over 0.6), paths point at existing items, no religious quotation in editorial items,
  manifest hashes match the files, featured.json in sync. Drafts and review files are checked leniently. Prints `content OK`.
- `build.mjs`: validates, bumps package versions whose items changed, writes featured.json and manifest.json. Writes nothing
  if validation fails.
- `publish.mjs <review file> <package>`: moves `approved` items in as `published`; anything else stays in the review file.
- `report.mjs`: Markdown inventory (used in the GitHub Actions step summary and in CONTENT_AUDIT.md).
- `verify-media.mjs [--write]`: oEmbed and the watch page for each published video; records the real length or `null`,
  archives videos that are gone. Network only; not in CI.
- `.github/workflows/content-validation.yml`: runs validate and report on every push and pull request that touches
  content/ or tools/content/. It never publishes or deploys.

## Client (js/content-store.js)

1. `fetch("content/manifest.json", {cache: "no-cache"})`. If that fails or the manifest is not one this app reads, use the
   last-known-good manifest from `localStorage["hayati-content-lkg"]`.
2. For every package: fetch `file?v=<sha256>`, hash the bytes with `crypto.subtle`, compare with the manifest, parse, check
   `id` and `schemaVersion`, run every item through `isContentPublishable`.
3. A package that fails (network, hash, shape) is replaced by the version listed in the last-known-good manifest (its URL
   is still in the cache). If that is missing too, it is listed in `CONTENT.failed`; the rest loads (status `partial`).
4. Only a manifest whose every package verified becomes the new last-known-good.
5. A cached entry whose bytes do not match its hash is deleted, so a bad copy is never served twice.
6. Status `error` or `partial` shows a banner with "Try again"; the `online` event retries without asking.
7. Today calls `needFeatured()` only: the manifest plus featured.json (67.6 KB, 18.9 KB gzipped), never the packages.

## Service worker (sw.js)

- `hayati-content` cache, separate from `hayati-shell-*`, never deleted when the shell updates.
- `content/manifest.json`: network-first; on success, cache entries listed by neither the new nor the previous manifest
  are deleted (the previous version stays as the rollback copy).
- `content/...json?v=<hash>`: cache-first (an immutable URL per version).
- Install pre-caches the manifest and every listed file into `hayati-content`, best effort.

## Offline

After one online visit every package, path file and featured.json is in `hayati-content`; tests/e2e/content.js reloads
offline and checks the whole library loads. Videos are online-only and labelled; the viewer says so offline.
