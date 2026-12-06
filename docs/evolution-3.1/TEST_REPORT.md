# Test report (3.1)

All results below are from runs on 2026-12-05, on the final code (APP_VERSION 2026-12-05.7, SHELL_CACHE hayati-shell-v21).
- **Setup:** Windows 11, Node 24, playwright-core with system Chrome (`CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`).
- **Data:** synthetic fixtures only (tests/fixtures/), never the owner's data.
- **Clock:** fixed at 2026-12-05 15:10 Cairo time unless a test sets it.

## Full run
| Suite | Result | Covers |
|---|---|---|
| run.js | 12 passed | storage, legacy data, corrupt data, newer schema, backups and import |
| phase2.js | 8 passed | prayer times, prayer settings, service worker offline and update, hostile text |
| phase3.js | 6 passed | plan adherence |
| phase3b.js | 6 passed | bottom nav, More sheet, focus |
| phase4.js | 5 passed | Today customization, first-run setup, timeline |
| phase5.js | 9 passed | quick record, historical days, reorder, desktop, both languages |
| phase6.js | 13 passed | Now engine and card |
| phase7.js | 5 passed | dates, read-only history, legacy restore |
| phase8.js | 1 passed | update from an older installed build to the current version and cache |
| phase9.js | 3 passed | undo, rollback of failed saves, cross-tab updates |
| keyboard.js | 2 passed | keyboard reorder and navigation |
| fonts.js | 1 passed | fonts served |
| explore.js | 16 passed | engine, sets, answers and review, save/hide/reset, reader, paths, Now, calm round, videos, load failure, backups, EN/dark/tablet/desktop |
| **content.js (new)** | **15 passed** | listed below |
| **games.js (new)** | **12 passed** | verify.mjs, hub, chess, sudoku, words, memory, logic, 360 px, axe, backups |
| **widgets.js (new)** | **17 passed** | six widget kinds in AR and EN, sort counts against a reference, binary values, 360 px, play/pause and reduced motion, keyboard and dark |
| axe.js | 0 critical or serious | 15 routes × light and dark at 390 px. One minor rule (empty-table-header, a 2.x table) |
| **Total** | **131 passed, 0 failed** | |
| `npm run content:validate` | content OK | 373 items, 12 packages, 5 paths, manifest 2026-12-05.4 |
| `node tools/games/verify.mjs` | games OK | perft, mate proofs, unique sudoku solutions, word data, logic answers |

content.js was run once more on its own after an assertion was added to the "history is honest" test: 15 passed.

## Video policy v2 run (APP_VERSION 2026-12-05.8, hayati-shell-v22)
Full run on 2026-12-05, after the owner's approval was applied and re-uploads were removed (236 published clips), same setup and synthetic fixtures:
- **run.js to widgets.js** (the suites above): all passed. The counts are the same, except that explore.js's "six ways in" check now expects five Today tiles while no clip is approved.
- **videos.js (new):** 10 passed. The policy engine, every path, the empty states, Today via the featured count, the speaker filter, last-known-good, saved records, own clips, the validator, and the review workflow end to end. The workflow test includes a tampered export and a re-upload, both refused.
- **axe.js:** 0 critical or serious.
- **Total:** 141 passed, 0 failed.
- **Content:** `npm run content:validate` reported content OK: 512 items, manifest 2026-12-05.6.
- **Re-run:** explore.js was run once more after the policy sentence was removed from the Videos tab: 16 passed.

The run before the approval (0 clips approved) had 140 passed and 1 failed. The failure was the "six ways in" check, which was then fixed as described above.

## tests/e2e/content.js (15 regression tests for the 3.1 fixes)
1. One eligibility rule: draft, review and rejected items never appear in sets, search, Today, related items or direct links.
2. Archived items are never discovered but still open from a save or a link.
3. Direct link `#item/<id>` opens a published item; Copy link builds it.
4. The time budget is cumulative in the app; unknown lengths stay out of budgeted sets.
5. History is honest: building a set records nothing; "seen" only after the card was on screen; opened and started need a tap; "why this?" says seen, not opened.
6. Load failure: an error banner with a working Try again; going back online retries by itself.
7. Partial content: one broken package leaves the rest working and says so.
8. Manifest update: a new package version is picked up without an app update; the verified manifest becomes last-known-good.
9. A package whose bytes do not match its hash falls back to the last good copy.
10. A content schema newer than the app reads is not used; the last good manifest is.
11. Saved items, notes and progress survive content updates and removals.
12. Today reads only the featured index, never a package.
13. Action menu: Save visible, the rest behind ⋯; Report keeps it on the device and removes it from sets.
14. Offline with the service worker: content in its own cache survives a shell update.
15. Upgrade from 3.0 storage: old library records (no title, old statuses) load and keep working.

## Viewports, languages, themes
- **Screenshots** (screenshots/after/, 60 files): today, explore, watch, games, learn and library.
  - Arabic light at 360x800, 390x844, 412x915, 768x1024, 1280x800 and 1440x900.
  - English light and Arabic dark at 390 and 1280.
- **Overflow:** the screenshot script measured horizontal overflow on every shot: none.
- **Before:** screenshots/before/ (40 files, released 3.0) showed +12 to +18 px at 768 px.
- **Offline:** covered by phase2 (shell), content.js test 14 (content cache) and explore.js (the viewer shows an offline note).

## Not covered
- Real devices (iOS Safari, Android Chrome). Every run is desktop Chrome with phone viewports.
- Screen readers (TalkBack, VoiceOver).
- In full-page screenshots the fixed bottom bar is drawn where the viewport ended. Poster images load lazily, so some clip posters are still black in the shots. Both are capture artifacts, not layout bugs.

> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.1/screenshots`.
