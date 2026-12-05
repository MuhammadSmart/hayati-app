# Deployment guide (3.1)

Hayati is a static site on GitHub Pages (https://muhammadsmart.github.io/hayati-app/), deployed by pushing `main`.
Nothing is pushed or deployed without the owner's explicit OK in chat, asked right before the push (AGENTS.md rule 6).

## App release (code or shell changed) — this is what 3.1 is
1. All suites pass (TEST_REPORT.md lists them), `npm run content:validate` prints `content OK`,
   `node tools/games/verify.mjs` prints `games OK`, axe reports no critical or serious nodes.
2. `APP_VERSION` (js/app.js) and `SHELL_CACHE` (sw.js) bumped together: 2026-12-05.7 and hayati-shell-v21.
3. New scripts and styles are listed in both index.html and sw.js `CRITICAL`, in the same order
   (3.1 adds js/content-store.js, js/games.js, js/widgets.js, css/widgets.css, css/games.css).
4. CHANGELOG entry written. Commit locally without `package-lock.json`.
5. Owner says yes → `git push origin main`.
6. Confirm Pages serves it: `curl -s https://muhammadsmart.github.io/hayati-app/js/app.js?nc=$RANDOM | grep APP_VERSION`
   and the same for `sw.js` (`SHELL_CACHE`). Pages usually updates within a few minutes.
7. On the phone: open the app once online; the new service worker installs, the page reloads into the new version. User
   data (localStorage, IndexedDB) is untouched by the update; old shell caches are removed, the content, Mushaf and font
   caches are kept.

## Content-only release
Follow CONTENT_UPDATE_GUIDE.md. Do not bump `SHELL_CACHE` or `APP_VERSION`. The GitHub Actions workflow validates the
content on push; it never deploys anything by itself.

## What 3.1 changes on a device
- New storage collection `games` (additive, in backups). No schema migration needed; `schemaVersion` stays 2.
- Library records gain `t` (title) and the `started` status as they are touched. Old records keep working (tested).
- New cache `hayati-content`; the old pack files from 3.0 are no longer requested.
- New localStorage key `hayati-content-lkg` (a copy of the last verified content manifest; no personal data).
