# Hayati initial audit (Phase 0)

Date: 2026-12-04. Baseline commit: e661327. Branch: audit/phase-0. No application file was changed.

## Method and limits
- Read the repository (index.html 3007 lines, sw.js, manifest, data files).
- Served it locally (python http.server, repo root) and rendered it in headless Chrome. Screenshots: `docs/audit/screenshots/before/` (Arabic, light, empty state, viewport-only, not full page).
- NOT done (tools missing or not yet run): Playwright E2E, axe-core, Lighthouse, console and network capture, offline reload test, dark mode and English screenshots, populated-state screenshots, 200% zoom, screen reader. These are listed as unverified below, not as passed.
- The live app's real data lives only in the owner's browser. It was never touched. All renders use a fresh empty profile.

## Summary
Single-file vanilla JS PWA, Arabic-first with an English toggle, 16 hash routes, local-first storage. Strong base: logical CSS properties, `esc()` escaping, reduced-motion rule, an existing Pause feature, Cairo-time date handling. Main risks are data protection (backup, import, storage versioning), service worker install fragility, hardcoded Giza prayer location, and a judgment-style daily score.

## Issue register
Status: C = confirmed in code or render, H = hypothesis needing a test.
Complexity: S/M/L. Detail per area is in the other audit files.

| ID | Sev | Status | Issue | Evidence | Fix | Cx | Verify |
|---|---|---|---|---|---|---|---|
| D1 | P0 | C | Backup omits photos (IndexedDB `hayati-photos`) | backup handler line ~2845 exports settings + COLS only; UI text line ~840 admits it | Versioned archive with media, or separate photo export | M | Round-trip test with synthetic photos |
| D2 | P0 | C | Import replaces everything, no automatic pre-import backup, shape check is only "has days or settings" | `import-yes` line ~2748, `import-file` line ~2884 | Validate schema, preview, auto-backup, merge or replace | M | Import fixtures: valid, partial, malformed, hostile |
| D3 | P1 | C | No schema version, no migrations; one localStorage blob | `saveLocal`/`startLocal` lines ~585-590 | `schemaVersion` field + migration runner, write-then-verify | M | Legacy fixture migration tests |
| D4 | P1 | H | Corrupt blob silently becomes empty state, next save overwrites original | `startLocal` try/catch with empty fallback | Keep a `.corrupt` copy, show recovery screen | S | Inject corrupt JSON, observe |
| D5 | P1 | H | `saveLocal` returns false on quota error; callers may not surface it | line 585 | Check every caller, show error, never show success before persist | S | Quota-exceeded simulation |
| P1 | P1 | C | `cache.addAll` of whole shell incl. tafsir.json 2.5 MB, quran 1.4 MB: one failure aborts install | sw.js install | Critical shell small; large data cached best-effort with states | M | Block one URL, check install |
| P2 | P2 | C | Cache and app versions hand-bumped (sw.js `hayati-shell-v7`, `APP_VERSION`) | recent commits | Single version source, check in release checklist | S | Release checklist |
| P3 | P2 | H | Updates force `location.reload()` on controllerchange | index.html line ~2995 | Offer reload when idle, avoid loops | S | Update simulation |
| T1 | P1 | C | Prayer location hardcoded: LAT 30.0131, LNG 31.2089, TZ Africa/Cairo | line 422; labels say "Giza" | City and method settings, default Giza, no auto-location | M | Compare to reference timetable per setting |
| T2 | P2 | H | Prayer maths are custom (Egyptian authority angles 19.5/17.5, Shafi Asr); not compared to a reference | `prayerTimes` line 517 | Verify against published Egyptian timetable for Giza | S | 30-day diff |
| S1 | P1 | C | Daily score fixed weights: prayer 50, Quran 20, gym 15, work 10, goals 5; unrecorded = missed; uses today's Quran goal for past days | `dayScore` line 636 | Daily Plan Adherence with six states and stored targets | L | Unit tests: zero denominator, rest day, goal change |
| X1 | P1 | H | XSS: 6 `innerHTML` sites; user text mostly through `esc()` (134 uses) but not every template reviewed | grep | Full template review, test with hostile strings | M | Hostile-string fixtures |
| X2 | P2 | C | Third-party requests: Google Fonts, everyayah.com, raw.githubusercontent.com, YouTube | grep | Self-host fonts, document audio hosts | M | Network capture |
| U1 | P1 | C | Mobile nav is an 8-tab horizontal text strip, no bottom nav, no Quick Add | render at 390 px | Bottom nav (5 items) + Quick Add sheet | M | Visual + E2E |
| U2 | P1 | C | Today is a long stack of equal-weight cards | render at 390 and 1280 | Level 1/2/3 hierarchy | L | Visual, first-screen check |
| U3 | P2 | C | Desktop Today leaves an empty column beside the prayer card | today-1280x800 | Grid fix | S | Visual |
| U4 | P2 | C | Pause card buttons render in default blue link color, not themed | today screenshots, "عندي 5 دقائق" | Style as buttons | S | Visual |
| U5 | P2 | C | Empty state shows "0%" and "0" metrics with no explanation (Gym, Deen, Work) | gym, prayers, work screenshots | Empty states that explain and offer next step | M | Visual |
| U6 | P2 | H | Date inputs show `mm/dd/yyyy` in this test browser; locale depends on device | gym, work, quran screenshots | Check on a real Arabic-locale device | S | Device test |
| A1 | P1 | H | Touch targets under 44 px likely (32 px tick buttons, small steppers) | CSS `.tick` 32px | Measure, raise to 44 on frequent controls | S | Automated size check |
| A2 | P1 | H | Contrast never measured | none | axe plus manual ratios on tokens | S | axe and calculation |
| Q1 | P2 | C | No tests, no package.json, no AGENTS.md, no docs | repo tree | Add minimal Playwright and unit stack (needs install permission) | M | CI run |

Items that were checked and are fine: no `eval`, no `console.*`, no telemetry or analytics found, CSS mostly uses logical properties (2 physical left/right hits), `prefers-reduced-motion` handled, Cairo calendar days via Intl, hash routes preserved, `.nojekyll` and relative paths present.

## Previously reported problems
The earlier hypotheses in the prompt (score weights, photos not in backup) both still exist in the current code (S1, D1).
