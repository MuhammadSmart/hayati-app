# Test report (3.0)

All results below come from runs on 2026-12-05. The setup:
- Windows 11, Node 24, playwright-core with system Chrome (`CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`).
- Synthetic fixtures only (tests/fixtures/), never the owner's data.
- Clock fixed at 2026-12-05 15:10 Cairo time unless a test sets it.

## Full run (after the version bump to 2026-12-05.6 / v20)
| Suite | Result | Covers |
|---|---|---|
| run.js | 12 passed | storage, legacy v1, corrupt data, newer schema, backups and import (merge, undo, hostile input) |
| phase2.js | 8 passed | prayer times unchanged, prayer settings, service worker offline and update, hostile text never executed |
| phase3.js | 6 passed | plan adherence (unrecorded is not missed, rest days), plan card |
| phase3b.js | 6 passed | bottom nav (now Today · Explore · Add · Worship · More), More sheet, focus |
| phase4.js | 5 passed | Today customization and presets, first-run setup, timeline, prayer minute adjustment |
| phase5.js | 9 passed | quick record in place, historical days, reorder, desktop layout, both languages |
| phase6.js | 13 passed | Now engine and card |
| phase7.js | 5 passed | date helpers (DST, Cairo midnight), read-only history, future days, legacy restore |
| phase8.js | 1 passed | release version and shell cache |
| phase9.js | 3 passed | undo, rollback of failed saves, cross-tab updates |
| keyboard.js | 2 passed | keyboard reorder and navigation |
| fonts.js | 1 passed | fonts served |
| explore.js | 16 passed | see below |
| axe.js | 0 critical/serious | 13 routes × light/dark at 390 px, now including explore, learn, library. One minor finding, empty-table-header, already present in 2.2 |
| tools/content/validate.mjs | content OK | 266 items, 5 paths, manifest 2026-12-05.3 |

Copy and CSS changed after that run started: the Arabic minute plurals, the compact discover row, and `align-items:start` on desktop sets. So explore, phase6, phase4, phase3b and axe were run again on the final code. Their results are below.

## tests/e2e/explore.js (16 tests)
1. Content packs validate (schema, ids, duplicates, paths, no religious text, manifest in sync), with at least 150 items.
2. Engine: deterministic, varied (no two neighbours share a topic), fits the time, respects not-interested, hidden topics and needs-review.
3. Scenario A, bored: Today order is hero, discover, Now; today's discoveries are right under Now; Now is on the first screen at 390x844; six ways in; one tap reaches Explore with real content.
4. First visit asks for interests (not all on), then shows a finite set with a stopping point.
5. Scenario C, thirty minutes: ten items per set, no repeats across three sets, at least 5 topics and 5 formats.
6. Answering gives feedback, stores the answer, schedules a review; on the due day the review is in Learn and contains the same question.
7. Save, library tabs, not interested, hide topic (stays hidden over three new sets), reset in two taps.
8. The topic filter shows only that topic; a new interest becomes a topic chip.
9. Reader: opening is not finishing; progress, explicit finish and a note are stored.
10. Learn: a path continues where it stopped, across reloads and from Today.
11. Now offers free-time content only when nothing more important is due (ranked after worship and commitments).
12. The calm round has no daily cap and no night lock by default (40 rounds at 21:30); the optional lock works.
13. Videos never load before a tap and drop out offline.
14. Content that fails to load: Explore still works with the on-device Quran, hadith and adhkar items, and says so.
15. The library is in backups; a backup without it (older version) still restores.
16. English and dark, tablet (820) and desktop (1366): Explore, Learn and Library render with no errors; Arabic content stays right-to-left; no sideways scroll.

## History of the new suite
- First run: 9 passed, 7 failed. Causes: the manifest was out of date; the fill pass ignored the neighbour rule; Islamic items could not be found on a later day, which broke reviews; the settings panel folded on re-render; paths had not loaded yet; the phone controls overflowed the page.
- After the fixes: 15 passed, 1 failed (the overflow; its cause was found with a layout probe).
- Then: 16 passed.

## Not tested
- Real devices (iOS Safari, Android Chrome), TalkBack and VoiceOver.
- Lighthouse: not installed, and installing it needs the owner's approval. See PERFORMANCE_REPORT.md.
- Long-term use: content exhaustion over weeks, and behaviour change.
