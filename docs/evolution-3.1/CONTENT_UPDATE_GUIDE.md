# Content update guide

How to add, fix, retire or roll back content without releasing a new app version. Commands run from the repository root.

## Add new items
1. Write them in `content/drafts/<name>.json` (an array of items, `publicationStatus: "draft"`). Use the fields in
   `content/schemas/item.schema.json`. Ids are new, kebab-case, with a topic prefix (`sci-`, `prog-`, `ar-`...). Videos use
   `vid-<youtube id>`. Never reuse an id that ever existed.
2. When the text is ready for a reader, move the file to `content/review/` and set `publicationStatus: "review"`.
3. A human reader checks every claim against the named source. For each item they accept:
   `"publicationStatus": "approved"`, and if they checked everything, `"verificationStatus": "editorial-checked"` with
   `"review": {"by": "...", "date": "YYYY-MM-DD", "evidence": "what was checked against what"}`.
4. `node tools/content/publish.mjs content/review/<name>.json <package-id>` moves approved items into the package as
   published. Everything else stays in the review file.
5. `npm run content:build` then `npm run content:validate` (must print `content OK`).
6. Commit `content/`. After the owner's OK, push. GitHub Pages serves the new manifest; open apps pick it up on their next
   load. `SHELL_CACHE` and `APP_VERSION` stay as they are.

Religious, medical, financial and educational text written by an AI is never published straight from a draft: it goes
through review. Quran, hadith and sayings of the Prophet ﷺ or the Companions never go in a package at all.

## Knowledge ids, distinct items and role tags (3.2)
- **`knowledge`**: 1 to 12 stable keys (`gottman-contempt-predictor`) for what an item teaches.
  - Two items that teach the same thing share a key.
  - A deeper item keeps the shared key and adds one of its own, so it still shows after the shorter one.
  - A question that only checks a lesson gets a subset of the lesson's keys, so it is skipped once the lesson was read.
  - Without the field, an item is its own piece of knowledge.
  - Never rename a key that is in use: people's histories store it (`library/<id>.k`).
- **`distinctFrom`**: ids of items that look alike but teach different things (same topic words, different finding).
- **Semantic check.** `validate.mjs` fails on any similar published pair that neither shares a key nor declares `distinctFrom`. Similar means:
  - TF-IDF cosine ≥ 0.35 in the same language;
  - ≥ 0.20 for a lesson and its check (related or adjacent in a path);
  - across languages, the same first source or three shared numbers or Latin names.
  - Fix a flagged pair by reading both items, then pick one:
    - give the pair a shared key (same knowledge);
    - add a key of the deeper item's own;
    - declare `distinctFrom`;
    - retire the repeat.
  - `report.mjs` counts the pairs checked.
- **`roleTags`**: roles the item helps with, from `self, worshipper, spouse, parent, child, family, friend, worker, learner, community` (the engine's `ROLE_TAGS`; the validator checks they match). Without it, the topic gives a cautious default. Tags only rank: they never show an item outside the person's interests.
- **New topics:** `family` (family and relationships) and `career` (work and career growth).

## Add videos (video policy v2)
Only the sources and channels in `content/video-policy.json`. Never write a clip into a package by hand, and never set a check yourself.
1. `node tools/content/collect-videos.mjs` (or `--ids file` for specific clips) adds clips from the policy channels to
   `content/review/videos.json` as pending, with their real length and suggested topics.
2. The owner reviews them on `tools/review/videos.html` (serve the repo locally) and exports `video-review-YYYY-MM-DD.json`.
3. `node tools/content/apply-video-review.mjs <export>` moves approved clips into `content/packages/videos.json` and keeps
   rejected ones in the queue. Then `npm run content:measure-frames && npm run content:build && npm run content:validate` and the tests.
4. `npm run content:media` re-checks published clips: still online, still on an approved channel, same length.
   `node tools/content/verify-media.mjs --write` archives clips that fail.
Full policy and workflow: docs/evolution-3.1/VIDEO_POLICY.md.

## Fix an item
Edit it in its package (same id), set `updatedAt`, run build and validate. Saves, notes and review progress keep working
because they point at the id.

## Retire an item
Set `"publicationStatus": "archived"` and `updatedAt`. It stops appearing anywhere new, but anyone who saved it can still
open it. Do not delete it from the package.

## Roll back a bad content release
- If a package is corrupt or fails its hash, the app already serves the last good copy by itself.
- To undo a content change on purpose: `git revert <commit>` (or restore the previous package file), run
  `npm run content:build`, validate, commit, and push after the owner's OK. Package versions only move forward; the
  restored package gets a new version and hash, so every device fetches it.

## Check what is there
`npm run content:report` prints the inventory (by topic, format, language, status, package, video topic and channel).
