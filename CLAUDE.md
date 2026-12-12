# CLAUDE.md

Guide for Claude Code in this repository. AGENTS.md is the shared agent guide and its rules apply in full; this file adds
what Claude needs on top. Overview of the product: docs/PROJECT_OVERVIEW.md.

## What this is
Hayati (حياتي): a calm, local-first Islamic life dashboard and a worthwhile place to spend free time (Explore, Learn,
Library, Play). Static PWA on GitHub Pages, Arabic first with an English toggle, no build step, no framework, no server,
one owner and no accounts. All user data stays in the browser (localStorage `hayati-v1`, IndexedDB `hayati-photos`).

## Before you change anything
1. Read AGENTS.md (layout, load order, rules 1 to 9). Never break those rules to finish a task.
2. Know what was already red before you change anything: the latest `e2e` run on main in GitHub Actions, or `npm test` locally (see Commands).
3. Pick the matching skill in `.agents/skills/` (list in AGENTS.md) and follow it.
4. Re-read a file right before editing it. Other agents or the owner may have changed it.

## Risk-Based Verification and Execution Efficiency
Applies to every task and every PR review iteration. It decides how much to verify, never what must hold: AGENTS.md
rules 1 to 9, the data-integrity requirements (a stored-shape change needs a migration, a bumped `SCHEMA_VERSION`, a legacy
fixture and a test; `esc()`; `validateBackup`; synthetic data only) and the content-review rules apply in full in every class.

1. **Classify before implementing**, by scope and regression risk, and state the class in one line.
   - **Small:** a fix or copy change inside one feature, with no storage, routing, service-worker or shared-contract change.
     Locally run only the suites that cover the changed files (`node tools/test-all.mjs <suites>` or `npm run test:changed`).
   - **Shared:** a change to a module or stylesheet that other features use (for example js/charts.js,
     js/insights-engine.js, helpers in js/app.js, css/app.css). Locally run the changed suites plus every consumer's suites.
   - **Architectural or cross-cutting:** stored shape, migrations, backup/restore, sw.js caching or its CRITICAL list, load
     order, routing, content eligibility or publishing, religious data, a refactor across features. Run `npm test` locally
     before pushing.
2. **Regression tests.** A bug fix comes with a test that fails without it. Write it first and see it fail when practical;
   don't re-run old commits only to prove it.
3. **CI runs the full suite.** Every push runs all suites (.github/workflows/e2e.yml). AGENTS.md's "all must pass before
   any change is called done" and the release checklist's "all suites pass" are met by the full CI run on that head, not by
   a local full run.
4. **Don't repeat work.** No second run of a suite, screenshot pass or visual review without a relevant code change since
   it last passed. Regenerate screenshots only when the drawn output changes meaningfully; the skills that ask for
   screenshots apply to such changes.
5. **Stay in scope.** No unsolicited refactoring, redesign or documentation beyond what the change makes untrue. Mention
   other problems you find instead of fixing them unasked. The release checklist's version bump and CHANGELOG entry still
   apply to shipped code changes.
6. **Push when done.** Push the feature branch as soon as the implementation and the required local tests pass. Pushing to
   main, merging and deploying still need the owner's explicit OK.
7. **Failing tests.** Never skip, weaken or delete a test to get green, and never call a change done while a relevant test
   fails. Rerun an unrelated failing suite alone; if it still fails, compare with the base commit, and call it pre-existing
   or flaky only with that evidence.
8. **Report concisely:** the changed files, what ran and its result, the commit SHA, the CI status if checked, and the
   remaining risks.

## Commands
```sh
python -m http.server 8790 --bind 127.0.0.1          # serve, then http://127.0.0.1:8790/
npm install                                           # playwright-core, axe-core, lighthouse (dev only)
npm run test:changed                                  # edit loop: only the suites that cover the files changed vs origin/main, in parallel
npm test                                              # every suite in parallel + content:validate (CI runs this on every push)
node tools/test-all.mjs explore videos                # just these suites; --list shows the pick, -j N sets how many run at once
CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node tests/e2e/explore.js   # one suite on its own
npm run content:validate                              # must print "content OK"
npm run content:build                                 # bump package versions, write featured.json + manifest
npm run content:report                                # inventory in Markdown
npm run content:media                                 # re-check published clips: online, approved channel, same length (network)
node tools/content/collect-videos.mjs                 # add candidates from the approved channels to the review queue (pending)
node tools/content/apply-video-review.mjs <export>    # publish what the owner approved on tools/review/videos.html
node tools/games/verify.mjs                           # chess puzzles legal + unique Sudoku solutions
```

## Content (3.1)
- Packages: `content/packages/<id>.json`, paths: `content/paths/*.json`, today index: `content/featured.json`,
  all listed with hashes in `content/manifest.json`. Docs: docs/evolution-3.1/CONTENT_ARCHITECTURE.md and
  CONTENT_UPDATE_GUIDE.md.
- Lifecycle: `draft` → `review` → `approved` → `published` → `archived` (or `rejected`). Only `published` and
  `archived` ship in packages. Drafts live in `content/drafts/`, review files in `content/review/`.
- One eligibility function decides what can be shown: `HayatiExplore.isContentPublishable(item, {mode})`
  (js/explore-engine.js). `discover` mode = published only (sets, search, Today, related, Learn). `direct` mode also
  opens archived items (saves, history, links). Never add a path that shows content without it.
- Publishing content never needs an app release: run `npm run content:build`, commit, push. The client verifies every
  package hash and falls back to the last-known-good copy. Change `SHELL_CACHE` only when code or shell assets change.
- Never reuse or rename an item id. Never auto-publish AI-generated religious, medical, financial or educational content:
  it goes to `content/drafts/` and is published only after a human review (`editorial-checked` needs a review record).
  Exception (owner, 2026-12-12): a quick fact (tag `quick-fact`, no religious text) publishes without that review because
  an automatic source gate stands in its place: `node tools/content/source-gate.mjs` (rules in
  `content/source-class.json`, explained in `docs/content-source-class.md`) rejects Wikipedia in every language and any
  publisher outside the trusted class, and content:validate fails on a shipped fact that fails it.
- Durations are measured or left `null`. Never invent a video length, a source or a test result.
- Videos (policy v3: per-clip review-page approval with endedSeen; batch statements never publish; content/video-policy.json): only Sheikh Amjad Samir, Yasser Al-Hazimi and Fahem Podcast on their
  verified channels; a clip is published only after the owner watched all of it (no music, no women, also in the
  thumbnail) and recorded it on tools/review/videos.html. Never mark a video check true yourself. Whole videos only.

## Release checklist
1. All suites pass, `content OK`, axe has no critical or serious nodes.
2. Bump `APP_VERSION` (js/app.js) and `SHELL_CACHE` (sw.js) together when code changed; add a CHANGELOG entry.
3. Commit locally. **Never push to main, merge or deploy without the owner's explicit OK in chat, asked right before.**
   Feature branches are pushed without asking (see Risk-Based Verification and Execution Efficiency).
4. After an approved push, confirm GitHub Pages serves the new `js/app.js` and `sw.js`.

## Privacy
The repository is public. Never commit personal data, backups (`hayati-backup-*.json`), exports, or `package-lock.json`.
Test only with the synthetic fixtures in `tests/fixtures/`.
