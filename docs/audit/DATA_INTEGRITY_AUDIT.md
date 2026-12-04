# Data integrity audit (baseline)

Persistence map
- localStorage: key LS_KEY (settings + collections `COLS`), `hayati-lang`, `hayati-mmode`, `hayati-qsize`, `hayati-reciter`, per-day dhikr counters (key from `dhikrKey()`).
- IndexedDB: `hayati-photos` v1 (photos only).
- Cache Storage: shell, mushaf pages, fonts (rebuildable).

Findings: D1 to D5 in INITIAL_AUDIT.md. Additional notes:
- Dhikr counters are stored outside the backup blob (separate localStorage keys). Whether the backup includes them is unverified; the export code lists only settings and COLS, so they probably are not (H).
- The reading prefs keys (`hayati-*`) are also not in the backup (H, low impact).
- Past days use current settings for goals (S1), so editing a goal rewrites history.

Required before any storage change: fixtures for the legacy format, a pre-migration copy kept until verified, and an interrupted-write test.
