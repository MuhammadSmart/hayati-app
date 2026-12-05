# Release, migration and rollback (3.0)

## Migration
None needed. SCHEMA_VERSION stays 2.
- New collection `library` and new `settings.explore` are added on first use; existing data is not touched.
- Today: a saved card order gets the new cards automatically (discover on top, today's discoveries right after Now); a saved hidden-card list keeps hiding what it hid and shows the new cards. The "pause" card still exists for anyone who had it on.
- Calm round: the stored daily feed count (`days[*].feed`) is kept but no longer limits anything.
- Backups from 3.0 include `library`; backups from older versions restore with an empty library (test "library is in backups…").

## Deploy (only with the owner's explicit OK)
1. All suites green: `run, phase2–phase9, keyboard, fonts, explore, axe` and `node tools/content/validate.mjs` → `content OK`.
2. APP_VERSION `2026-12-05.6` (js/app.js) and SHELL_CACHE `hayati-shell-v20` (sw.js) are bumped together.
3. Commit and push to `main`: `git push origin main`. GitHub Pages publishes main.
4. Confirm: `https://muhammadsmart.github.io/hayati-app/js/app.js?nc=<random>` contains `2026-12-05.6`, and `sw.js` contains `hayati-shell-v20`. Open the site; the new service worker installs, caches the content packs, and takes over on the next load.

## Updating content later
Edit or add a pack → `node tools/content/validate.mjs --write` → `node tests/e2e/explore.js` → bump APP_VERSION and SHELL_CACHE (so the service worker re-caches the packs) → commit → push with OK.

## Rollback
The previous release is `dc44b8c` (2026-12-05.5, cache v19).
1. `git revert --no-edit <3.0 commit>` (preferred, keeps history), or restore the 2.2 files: `git checkout dc44b8c -- index.html sw.js js css` and remove `content/`, `tools/content/`, `js/explore*.js`, `css/explore.css` from the shell.
2. Bump SHELL_CACHE to a new value above v20 (for example `hayati-shell-v21`) and APP_VERSION, so browsers drop the 3.0 cache.
3. Push with the owner's OK.

User data survives a rollback: 2.2 reads the same `hayati-v1` store, ignores `library` and `settings.explore`, and keeps them in place, so going forward again restores the library. One visible difference after rolling back: the old feed cap and night lock return.
