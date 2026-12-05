# Release and rollback
Version 2026-12-05.1, cache hayati-shell-v15. New file js/context-engine.js (listed in index.html and sw.js). Upload order: new files first (js/context-engine.js, then css/today.css, js/today.js, js/record.js), then js/app.js, index.html, sw.js last, docs and tests after. The v14 mixed-build guard in index.html stays.
Rollback: before pushing create a branch from main (currently 428201b), e.g. rollback-before-v2.2-428201b. To roll back, restore those files from that branch (sw.js and index.html last) and bump SHELL_CACHE so phones refetch. User data is not touched by either direction (phase8 tests the update path).
Status: NOT pushed. Needs his explicit approval.
