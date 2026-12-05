---
name: hayati-content-engineering
description: Use when changing how Explore content is stored, built, shipped or loaded: content/packages, content/manifest.json, content/featured.json, the tools in tools/content/ (validate, build, report, publish, verify-media), the GitHub Actions validation workflow, js/content-store.js, or the "hayati-content" cache in sw.js. Covers schemas, versioning, hash verification, last-known-good fallback, offline caching and publishing without an app release.
---
# Hayati content engineering
**Activate when** a file under content/ or tools/content/ changes, when js/content-store.js or the content part of sw.js changes, or when someone asks "how do I add or update content".

**Inputs** docs/evolution-3.1/CONTENT_ARCHITECTURE.md and CONTENT_UPDATE_GUIDE.md, `npm run content:validate` and `npm run content:report` output.

## How it fits together (keep it this way)
- Source of truth: `content/packages/<id>.json` = `{id, version, schemaVersion, title, items}`. Paths: `content/paths/*.json`. Drafts and review files never ship.
- `npm run content:build` validates everything, bumps a package's `version` only when its items changed (itemsHash), writes `content/featured.json` (Today's small index) and `content/manifest.json` (every file with the first 16 hex chars of the SHA-256 of its exact bytes). It refuses to write when validation fails.
- Versions are independent: APP_VERSION (code), SHELL_CACHE (shell assets), manifest `schemaVersion` (format), `contentVersion` (date.N of the build), each package `version`. New content never bumps SHELL_CACHE.
- Client (js/content-store.js): manifest with `no-cache`, packages as `file?v=hash`, bytes hashed with crypto.subtle and compared, schema version checked, every item passed through `isContentPublishable`. A failed package falls back to the copy in the last-known-good manifest (`localStorage["hayati-content-lkg"]`); a manifest becomes last-known-good only when every package verified. `partial` and `error` states show a retry; the `online` event retries by itself.
- Service worker: `hayati-content` cache, never deleted on app updates. Manifest network-first; `?v=` files cache-first; entries listed by neither the current nor the previous manifest are pruned.

## Rules
1. Never reuse or rename an id. Retire with `publicationStatus: "archived"` (still opens from saves and links, never discovered).
2. Only `published` and `archived` items may sit in a package. Generation (drafts) is separate from publication (`tools/content/publish.mjs` moves approved review items in).
3. Never auto-publish AI-written religious, medical, financial or educational content. `editorial-checked` needs `review: {by, date, evidence}` from a human.
4. Videos follow video policy v2 (content/video-policy.json): candidates come only from `collect-videos.mjs` (approved channels, pending), publication only from `apply-video-review.mjs` after a full human review; `publish.mjs` refuses videos. `estimatedDuration` equals the measured `video.durationSeconds`; `verify-media.mjs --write` archives clips that are gone, moved off an approved channel or changed length.
5. Today must not load the library: use `needFeatured()` / `todayPool()`.

## Verification
`npm run content:validate` (content OK), tests/e2e/content.js (manifest update, invalid package rejected, rollback to last-known-good, saved content preserved), tests/e2e/explore.js, and an offline reload in the browser.

## Common failures
Editing a package without running build (manifest hash mismatch: the client rejects the package and serves the old one); bumping SHELL_CACHE for a content-only change; caching unverified bytes; letting Today call needContent().
