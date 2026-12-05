# Hayati (حياتي): project overview

A personal, local-first PWA in Arabic (with an English toggle) for a Muslim's day and free time. Static files on GitHub Pages, no build step, no server, no accounts, no tracking. Data lives in the browser (localStorage `hayati-v1`, IndexedDB for photos) and moves only through backup files the owner downloads.

## What it does
- **Daily life** (since 1.x): prayer times with logging (Egyptian General Authority method by default, city setting), Quran reading goal and mushaf, adhkar, priorities and tasks, work hours, gym, money, people, album, Deen and work courses, weekly review.
- **Now** (2.2): a pure rule engine (js/context-engine.js) suggesting the one most useful next thing.
- **Free time** (3.0): Explore (finite, varied sets for the time you have), Learn (paths, quizzes, spaced review, hifz revision), Library (saved, in progress, finished, notes, history), Pause and the calm round.
- **Content and engagement** (3.1): one publication rule for every path (`HayatiExplore.isContentPublishable`), versioned content packages with hash checks, last-known-good fallback and their own cache, a content-first Explore with tabs and a filter sheet, a vertical clip viewer (#watch), five offline games (#games), step-through interactive explainers, and four learning levels (seen, practised, understood, done).

## Structure
```text
index.html  manifest.webmanifest  sw.js
css/      app.css, today.css, explore.css, widgets.css, games.css, fonts.css
js/       context-engine.js, explore-engine.js, app.js, pause.js, shell.js, record.js, today.js,
          content-store.js, explore.js, games.js, widgets.js, boot.js        (load order)
content/  manifest.json, featured.json, packages/*.json, paths/*.json        (published, hashed)
          games/, schemas/, review/, drafts/, archive/                       (not served to the app)
quran.json tafsir.json hadith.json adhkar.json mushaf/ fonts/ icons/   (datasets and assets)
tools/content/  validate, build, report, publish, verify-media     tools/games/verify.mjs
.github/workflows/content-validation.yml
tests/e2e/*.js  tests/fixtures/
docs/     evolution-2.2/, evolution-3.0/, audit/, DESIGN_SYSTEM.md, ROLLBACK.md, …
.agents/skills/   project skills (see AGENTS.md)
```

## Run, test, release
- Serve locally: `python3 -m http.server 8790 --bind 127.0.0.1`, open http://127.0.0.1:8790/
- Tests: `npm install`, then each file in tests/e2e/ with `CHROME_PATH` pointing at Chrome; `npm run content:validate`; `node tools/games/verify.mjs`.
- Content: edit in content/drafts or content/review, `npm run content:build` (re-hashes the manifest), `npm run content:validate`. Content can ship without a shell release. Guide: docs/evolution-3.1/CONTENT_UPDATE_GUIDE.md.
- Release: bump APP_VERSION (js/app.js) and SHELL_CACHE (sw.js), update CHANGELOG.md, all tests green, owner's OK, push to main (GitHub Pages serves main). Details: docs/evolution-3.1/DEPLOYMENT_GUIDE.md and ROLLBACK_GUIDE.md.

## Documentation map
3.1 (content system, Explore, viewer, games, learning levels, measurements, evaluation): docs/evolution-3.1/. Product and design for 3.0: docs/evolution-3.0/ (vision, audit, journeys, IA, content strategy and architecture, Explore, learning, personalization, verification, well-being, implementation, visual review, tests, performance, evaluation, limitations). Agent rules: AGENTS.md and CLAUDE.md.
