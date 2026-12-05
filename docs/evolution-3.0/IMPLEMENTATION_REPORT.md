# Implementation report (Hayati 3.0, release 2026-12-05.6, cache v20)

Built on top of 2.2 (origin/main dc44b8c). Nothing was rewritten; every 2.2 route, card, form and stored key still works.

## New files
| File | Lines | What it does |
|---|---:|---|
| js/explore-engine.js | 104 | pure ranking engine: blocked, score, rank, collection (variety), explain, feedback, review (Leitner) |
| js/explore.js | 460 | content loading, on-device Islamic items (rebuilt from id), Explore, Learn, Library, reader, cards, Today's discover and picks cards, actions |
| css/explore.css | 164 | card surfaces per type, controls, set grid, reader, paths, Today cards, grouped desktop nav |
| content/packs/*.json | 10 files | 266 editorial items |
| content/paths/*.json | 4 files | 5 learning paths |
| content/manifest.json | generated | version 2026-12-05.3, files, counts, hashes |
| tools/content/validate.mjs | 116 | schema and integrity validator, `--write` regenerates the manifest |
| tests/e2e/explore.js | 142 | 16 end-to-end tests for 3.0 |
| .agents/skills/hayati-{meaningful-engagement,content-experience,learning-experience,content-integrity}/SKILL.md | | new skills |
| docs/evolution-3.0/* | | this documentation, before/after screenshots |

## Changed files
| File | Change |
|---|---|
| index.html | loads css/explore.css, js/explore-engine.js (before app.js), js/explore.js (before boot.js) |
| js/app.js | `library` collection (additive, in COLS and backups); NAV_DISCOVER group in the desktop nav; PARENT feed → explore; APP_VERSION 2026-12-05.6 |
| js/shell.js | bottom nav Today · Explore · Add · Worship · More; Learn, Library, Progress at the top of More; compass icon; `exLeave()` when leaving Explore; keeps the Explore settings panel open across re-renders |
| js/today.js | discover card ("Got time?") under the hero, picks card ("Today's discoveries") under Now; presets updated; new cards slot in for saved orders (discover on top, picks after Now); `nowFree()` gives Now the minutes to the next prayer and one fitting item |
| js/context-engine.js | `discover` rule, priority 40, below worship and commitments |
| js/pause.js | calm round: no daily cap, no weekly taper, no guilt end card; night lock only when the person turns it on |
| sw.js | explore files in the critical shell; content manifest and every listed file cached at install; SHELL_CACHE hayati-shell-v20 |
| tests/e2e/phase3b.js | nav test expects Explore instead of Progress |
| tests/e2e/axe.js | adds explore, learn, library |

## Stored data
- `library/<id>`: {s, st, f, l, v, p, a, box, due, n}. Additive collection, no SCHEMA_VERSION change (still 2). Included in backups; older backups restore with an empty library.
- `settings.explore`: interests, cats, tags, hidden, no, level, limit, nightLock, calm, time, intent.
- No key renamed or removed. A 2.2 build reading 3.0 data ignores both.

## Skills applied
| Skill | Where |
|---|---|
| hayati-meaningful-engagement (new) | finite sets and stopping card; feed cap, taper and guilt copy removed; optional night lock and session reminder; calm evening mode; Now's free-time rule below worship |
| hayati-content-experience (new) | engine scoring and variety, "why this?", feedback menu, reader progress, Library statuses, mobile chip rows that never widen the page |
| hayati-learning-experience (new) | paths with checks, immediate explanations, Leitner review with due dates, hifz revision, continue from Today |
| hayati-content-integrity (new) | schema and validator, no religious text in packs, dataset items rebuilt from id, honest statuses, two automated second-read passes (12 corrections) |
| hayati-product-ux | IA and nav change, Today order (next action kept on the first screen at 390x844) |
| hayati-context-engine | discover rule and its ranking test |
| hayati-islamic-content | Quran questions computed from quran.json; seeded options so a question is identical on any day |
| hayati-frontend-engineering | load order, SW content caching, failure-tolerant loading |
| hayati-data-reliability | additive library, backup and legacy-restore test |
| hayati-mobile-accessibility, hayati-visual-design | card surfaces, 44 px targets, RTL content in English UI, axe routes |

## The five improvement passes
| Pass | Found | Done |
|---|---|---|
| 1 Social-media substitution | entry was a "take a break" card; feed capped and locked | discover card under the hero, Explore tab, finite sets for 1–30 minutes, calm round uncapped |
| 2 Content and learning quality | no non-religious content; risk of factual errors | 266 items, validator, two fact-check passes (12 fixes), paths with checks, review that survives across days (Islamic items rebuilt from id) |
| 3 UI/UX and visual | the controls widened the page on phones; Today pushed Now below the fold | chip rows contained (`flex-wrap:nowrap` in the phone column layout); discover compacted to one scrolling row; picks moved under Now; Arabic minute plurals fixed |
| 4 Personalization and well-being | — | interests not all on by default, more/less/no/hide/reset/why, calm mode, opt-in limits, no counters |
| 5 Engineering and release | 7 failing new tests at first run | engine neighbour rule in the fill pass, `islamicById`, settings panel state, overflow fix; all 14 suites pass; version and cache bumped together |
