# Rollback
The previous release is commit e661327 (tag it before uploading: `git tag pre-hayati-2.0 e661327`).
- Re-deploy: restore index.html, sw.js, manifest from e661327. The old service worker cache (hayati-shell-v7) is replaced on next load; user data lives in localStorage/IndexedDB and is not touched by either version.
- User data: v2 keeps the old v1 blob once as `hayati-v1.pre-v2` in localStorage. A v1 app reading v2 data works because the data shape is unchanged (v2 only adds a schemaVersion field).
- After an import, `hayati-v1.pre-import` holds the previous data, and the safety file `hayati-before-import-<date>.json` was downloaded.
