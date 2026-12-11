# رأس مالي (Ras Mali): agent guide

Calm Islamic life dashboard and, since 3.0, a meaningful place to spend free time (Explore, Learn, Library; since 3.1 also Play & Discover and a clip viewer). Claude Code also reads CLAUDE.md. Overview: docs/PROJECT_OVERVIEW.md. Static, local-first PWA, Arabic first (English toggle), hosted on GitHub Pages at a repository-relative path (https://muhammadsmart.github.io/hayati-app/). No build step, no framework, no server.

**The name.** The app's display name is «رأس مالي» (Latin: "Ras Mali"). It is the name only: the repository (`hayati-app`), the application id `com.muhammadsmart.hayati`, the storage key `hayati-v1`, the `hayati-shell-` cache prefixes, the `hayati-backup` format and the `Hayati*` module names keep the old spelling, because a new id or a new data key would be a different app with empty data for anyone who already has one installed. The life tab «حياتي» is a feature of the app, not its name, and keeps its name; `tests/e2e/life-hub.js` fails if it is renamed. The name and his lines live in one place, `APP_NAME`, `APP_TAGLINE` and `APP_SLOGANS` in `js/app.js`.

## Layout
- `index.html` (markup), `css/app.css`, `css/today.css`, `css/explore.css`, `css/widgets.css`, `css/games.css`. Scripts share one global scope, in this order: `js/context-engine.js`, `js/explore-engine.js`, `js/quran-core.js`, `js/quran-plan.js`, `js/app.js`, `js/pause.js`, `js/shell.js`, `js/record.js`, `js/today.js`, `js/content-store.js`, `js/explore.js`, `js/games.js`, `js/boot.js` (same order in sw.js CRITICAL). Two scripts are not in index.html and load on demand through `needScript()` (js/app.js), after boot: `js/roles.js` only when a role is stored or `#roles` is opened (`render()` waits for it then), and `js/widgets.js` only when an interactive item is drawn. Both are in sw.js CRITICAL so they work offline. `sw.js`: service worker. `manifest.webmanifest`. Data: `quran.json`, `tafsir.json`, `hadith.json`, `adhkar.json`, `mushaf/*.png`.
- Editorial content (3.1): `content/packages/*.json`, `content/paths/*.json`, generated `content/featured.json` and `content/manifest.json`; drafts and review files in `content/drafts/`, `content/review/` never ship. `npm run content:build` writes the manifest; content updates never need a SHELL_CACHE bump (docs/evolution-3.1/CONTENT_ARCHITECTURE.md, CONTENT_UPDATE_GUIDE.md). Game data: `content/games/`.
- `tests/e2e/*.js`: Playwright (playwright-core, system Chrome) tests with synthetic fixtures in `tests/fixtures/`.
- `docs/`: audits, plans, design system. `.agents/skills/`: project skills (below).

## Commands
- Serve: `python3 -m http.server 8790 --bind 127.0.0.1` then open http://127.0.0.1:8790/
- Install test deps: `npm install` (playwright-core, axe-core). Chrome path: `CHROME_PATH=/usr/bin/google-chrome`.
- Tests: `npm test` runs every file in `tests/e2e/` except lib.js in parallel, then content:validate (tools/test-all.mjs; CI does the same on every push, .github/workflows/e2e.yml). While editing, `npm run test:changed` runs only the suites mapped to the changed files (map in tools/test-all.mjs; a new js/ or css/ file that is not mapped runs everything). Suites (run, phase2 to phase11, keyboard, fonts, explore, content, games, widgets, videos, roles, discovery, axe). phase6 and phase7 cover persistence, Now, dates; explore.js covers Explore, Learn, Library, videos and the free-time journeys; content.js covers eligibility, budgets, history, retry, manifest updates, rollback and offline; games.js and widgets.js cover Play & Discover and the explainers; videos.js covers video policy v2 on every path and the review workflow; roles.js covers life roles (setup, links without copies, neutral progress, weekly review, Today card, storage); discovery.js covers strict interests, the pipeline order, role ranking, semantic anti-repetition and the publishing duplicate check. All must pass before any change is called done.
- Content: `npm run content:validate` must print `content OK`; games: `node tools/games/verify.mjs` must print `games OK`.

## Rules that must not be broken
1. Never lose user data. Storage keys stay (`hayati-v1`, `hayati-dhikr-*`, `hayati-*` prefs, IndexedDB `hayati-photos`). Changes to stored shape need a migration in `MIGRATIONS`, a bumped `SCHEMA_VERSION`, a legacy fixture and a test. No destructive cleanup before success is verified.
2. Hash routes and relative asset paths must keep working (GitHub Pages).
3. User text is rendered through `esc()`. Imported values are untrusted: validate in `validateBackup`.
4. No telemetry, no accounts, no new third-party requests without approval.
5. Religious text (Quran, hadith, adhkar) is never edited by hand. Unverified religious claims are flagged, not invented.
6. Never publish or deploy without the owner's explicit OK. Test with synthetic data only, never the owner's real data.
7. Bump `APP_VERSION` (js/app.js) and `SHELL_CACHE` (sw.js) together on every release.
8. Editorial packages never contain Quran, hadith or sayings of the Prophet ﷺ or the Companions; Islamic items come only from the bundled datasets. Never rename a content id (saves, progress and reviews point at it). `editorial-checked` is set only by a human reader. Every way of showing an item goes through `HayatiExplore.isContentPublishable`. AI-written religious, medical, financial or educational content is never published without human review. Videos follow video policy v2 (content/video-policy.json): only the three approved sources, and only after a person watched the whole clip and recorded every check (no music, no women, also in the thumbnail); unknown is never approval, and no tool or agent may set those checks.
9. Free time is finite and the person's own: no infinite feeds, autoplay, notifications, streak loss or guilt copy; limits are opt-in.
   - One named exception (3.3, owner's brief): the clips viewer (#watch) plays the clip in view and moves between clips by swipe, wheel or arrow key. It is a finite queue that ends on an end card, it never loops or recycles a clip, and every other screen still loads nothing until the person taps. Any further autoplay or endless feed needs the owner's decision first.

## Skills (`.agents/skills/`)
- `hayati-product-ux`: product design, IA, behavioral design, UX audit.
- `hayati-visual-design` (also "visual-audit"): design system, tokens, typography, hierarchy, anti-"AI dashboard" review.
- `hayati-mobile-accessibility`: mobile-first, Arabic/RTL, accessibility, responsive checks.
- `hayati-data-reliability`: storage, backup/restore, migrations, privacy and security.
- `hayati-frontend-engineering`: architecture, performance, PWA/offline, automated and visual tests.
- `hayati-context-engine`: the Now recommendation rules, ranking and dismissals (js/context-engine.js).
- `hayati-islamic-content`: content verification, prayer-time accuracy, Quran text integrity, religious UX.
- `hayati-meaningful-engagement` (also "engagement-design"): social-media substitution, finite sets, stopping points, digital well-being, autonomy.
- `hayati-content-experience`: Explore ranking and variety, card types, reader, personalization controls, Library.
- `hayati-learning-experience` (also "interactive-learning"): Learn, paths, quizzes, spaced repetition, hifz revision.
- `hayati-content-integrity` (also "content-quality"): content schema, sources, verification and publication status, licensing, the content audit.
- `hayati-content-engineering`: packages, manifest, build tools, content store, content cache, publishing without a release.
- `hayati-game-experience`: Play & Discover games, puzzle correctness, calm game design, game progress.
- `hayati-video-experience`: video policy v3 (approved sources, per-clip review on the review page with the clip seen to the end; a batch owner statement never publishes), the review workflow, the #watch viewer and speaker filter.
- `hayati-native-mobile`: Android and any native-capable mobile work (Capacitor, packaging, native bridges, widgets, notifications, native storage, release builds). All future mobile development follows it together with the other relevant skills above; owner decisions D-01 to D-14 are in `docs/mobile/OWNER_DECISIONS.md`.
Usage log: docs/SKILLS_USAGE.md.
