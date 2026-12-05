# Test results (executed on this build, system Chrome via playwright-core)
Command: `CHROME_PATH=/usr/bin/google-chrome node tests/e2e/<file>.js`
| File | Result |
|---|---|
| run.js (data protection, backup/restore, legacy) | 12 passed |
| phase2.js | 8 passed |
| phase3.js | 6 passed |
| phase3b.js (every route renders on phone) | 6 passed |
| phase4.js | 5 passed |
| phase5.js (layout test rewritten for the column flow) | 9 passed |
| phase6.js (new: 8 engine unit tests, 5 browser tests) | 13 passed |
| axe.js | 0 critical/serious (scanned views only); minor empty-table-header remains |
| keyboard.js | 2 passed |
| phase8.js (new: install 2.1 worker, update to 2.2, data kept, old cache replaced, offline launch) | 1 passed |
| phase9.js (new: undo, rollback on every save path, cross-tab merge) | 3 passed |
| fonts.js | FAIL, pre-existing: fonts/ folder is not in the repo yet (needs his upload) |
| phase7.js (new: dates, DST, read-only history, future day, legacy backup) | 5 passed |
Baseline before changes: the same files minus phase6 passed (12+8+6+6+5+9 = 46, plus 2 keyboard; fonts failing).
New assertions: failed storage rolls back all six forms with no phantom data and no success toast; recovery after storage returns; double submit once; reload and backup contain the record; historical goal stays 4 after changing to 10; Now dismissal survives reload; disable/enable; none on past day; Arabic and English.
Not run: IndexedDB transaction-failure simulation, screen reader, physical device. Lighthouse: see PERFORMANCE.md.
