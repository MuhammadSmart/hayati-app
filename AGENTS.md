# Hayati: agent guide

Calm Islamic life dashboard. Static, local-first PWA, Arabic first (English toggle), hosted on GitHub Pages at a repository-relative path (https://muhammadsmart.github.io/hayati-app/). No build step, no framework, no server.

## Layout
- `index.html` (markup), `css/app.css`, `js/app.js`, `js/context-engine.js`. `sw.js`: service worker. `manifest.webmanifest`. Data: `quran.json`, `tafsir.json`, `hadith.json`, `adhkar.json`, `mushaf/*.png`.
- `tests/e2e/*.js`: Playwright (playwright-core, system Chrome) tests with synthetic fixtures in `tests/fixtures/`.
- `docs/`: audits, plans, design system. `.agents/skills/`: project skills (below).

## Commands
- Serve: `python3 -m http.server 8790 --bind 127.0.0.1` then open http://127.0.0.1:8790/
- Install test deps: `npm install` (playwright-core, axe-core). Chrome path: `CHROME_PATH=/usr/bin/google-chrome`.
- Tests: every file in `tests/e2e/` (run.js, phase2 to phase7, axe, keyboard). phase6 and phase7 cover persistence, Now, dates. All must pass before any change is called done.

## Rules that must not be broken
1. Never lose user data. Storage keys stay (`hayati-v1`, `hayati-dhikr-*`, `hayati-*` prefs, IndexedDB `hayati-photos`). Changes to stored shape need a migration in `MIGRATIONS`, a bumped `SCHEMA_VERSION`, a legacy fixture and a test. No destructive cleanup before success is verified.
2. Hash routes and relative asset paths must keep working (GitHub Pages).
3. User text is rendered through `esc()`. Imported values are untrusted: validate in `validateBackup`.
4. No telemetry, no accounts, no new third-party requests without approval.
5. Religious text (Quran, hadith, adhkar) is never edited by hand. Unverified religious claims are flagged, not invented.
6. Never publish or deploy without the owner's explicit OK. Test with synthetic data only, never the owner's real data.
7. Bump `APP_VERSION` (js/app.js) and `SHELL_CACHE` (sw.js) together on every release.

## Skills (`.agents/skills/`)
- `hayati-product-ux`: product design, IA, behavioral design, UX audit.
- `hayati-visual-design`: design system, tokens, typography, hierarchy, anti-"AI dashboard" review.
- `hayati-mobile-accessibility`: mobile-first, Arabic/RTL, accessibility, responsive checks.
- `hayati-data-reliability`: storage, backup/restore, migrations, privacy and security.
- `hayati-frontend-engineering`: architecture, performance, PWA/offline, automated and visual tests.
- `hayati-context-engine`: the Now recommendation rules, ranking and dismissals (js/context-engine.js).
- `hayati-islamic-content`: content verification, prayer-time accuracy, Quran text integrity, religious UX.
Usage log: docs/SKILLS_USAGE.md.
