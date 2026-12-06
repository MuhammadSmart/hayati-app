# Baseline audit (released 3.0, before 3.1)

## Revision
- `main` at d215bde: 3.0 (03f5bbe), plus the doc fix.
- APP_VERSION 2026-12-05.6, SHELL_CACHE hayati-shell-v20.
- Live on GitHub Pages.
- Measurements ran on a `git archive` copy of that revision.

## Tests at baseline
Every suite passed:

| Suite | Result |
|---|---|
| run | 12 |
| phase2 | 8 |
| phase3 | 6 |
| phase3b | 6 |
| phase4 | 5 |
| phase5 | 9 |
| phase6 | 13 |
| phase7 | 5 |
| phase8 | 1 |
| phase9 | 3 |
| keyboard | 2 |
| fonts | 1 |
| explore | 16 |
| axe | 0 critical or serious nodes |

`content OK`.

## Performance at baseline
Lighthouse 13 CLI, mobile preset, simulated throttling, median of 3 runs, local static server. Raw runs are in the session scratchpad, not the repository.

| Route | Perf score | LCP | FCP | TBT | CLS | Transfer |
|---|---:|---:|---:|---:|---:|---:|
| #today | 66 | 7683 ms | 3884 ms | 81 ms | 0.008 | 1074 KB |
| #explore | 75 | 18305 ms | 1229 ms | 20 ms | 0.019 | 3107 KB |
| #learn | 73 | 14964 ms | 1237 ms | 8 ms | 0.091 | 2489 KB |

The CDP measurement from the 3.0 report, on an unthrottled desktop run:
- 2.2 Today: LCP 1444 ms, 355 ms blocking, 772 KB.
- 3.0 Today: 1572 ms, 473 ms, 1337 KB.
- 3.0 Explore: 1236 ms, 430 ms, 2067 KB.

Lighthouse and CDP numbers measure different things and are not comparable with each other.

## Screenshots
- `screenshots/before/`: 40 shots of the released 3.0 (Today, Explore, Learn, Library).
  - Six viewports (360x800, 390x844, 412x915, 768x1024, 1280x800, 1440x900) in Arabic light.
  - English light and Arabic dark at 390 and 1280.
- Horizontal overflow found at 768 px on every route: +18 px on Today, +12 px on the others.

## Confirmed defects (each read in the 3.0 code, then reproduced)
1. **Eligibility was not central.**
   - `exAll()` filtered out needs-review items.
   - `exGet()` did not: it served saved items, related items, the reader, Today's continue and Library rows.
   - Search (`exSearchResults`) read `CONTENT.items` directly.
   - So a needs-review item was reachable through search or a save.
   - There was no publication state at all, only `verificationStatus`.
2. **The time choice was not a budget.** It capped each item's length and the item count (SET_SIZE), not the total. A "5 minutes" set could add up to more or less than 5 minutes.
3. **Video lengths were made up.** Every clip had `estimatedDuration: 75` (videoItems()).
4. **One speaker for every default clip.** AMGAD_SHORTS (90 shorts, js/pause.js) was the only built-in list.
5. **History was inflated.** `exNewSet()` marked every generated item "seen" in a `setTimeout`, whether or not it was ever on screen.
6. **No recovery from a load failure.** `needContent()` set status "error" and never retried; there was no retry control.
7. **Today loaded the whole library.** Today's discover and picks cards called `needContent()`, which fetched every pack (about 490 KB) to show two items.
8. **No direct link to an item.** No share link and no way to report a content problem.
9. **Content shipped with the shell.** sw.js pre-cached packs in the shell cache, so a content-only update needed a SHELL_CACHE bump to reach offline devices. Nothing verified file integrity.
10. **Controls before content.** Explore's first screen on a phone showed the time, mood and topic rows; content started below.
11. **Inline video.** Clips played inside a set card with no way to move between them.
12. **Tablet header overflow.** At 761–1000 px the header tabs could not shrink and pushed the language button off the page.
13. **No CLAUDE.md, no games, no interactive explainers, no content lifecycle or update tooling** beyond validation.

## Unverified assumptions (not treated as facts)
- Whether the editorial facts are correct: no human has checked any item. AI review only.
- How the app behaves on the owner's real phone. All runs here are emulated Chrome on Windows.
- Whether the owner uses Explore at all. There is no telemetry, by design.
- Whether every built-in Amgad Samir short still plays. They were checked only when 3.1's verify-media ran (all 15 selected ones did).

## Baseline score, recomputed with the 3.0 weights
The 3.0 report's 6.8 (and the older 68.3/100 under the 2.x framework) is historical. Rescored with the defects above in view:

| Category | Weight | Score | Why |
|---|---:|---:|---|
| Social-media replacement potential | 20% | 5.5 | one speaker for all video, made-up lengths, no games, controls before content |
| Content quality and diversity | 15% | 6.0 | 266 items, but needs-review reachable by search and saves, no lifecycle, fake durations |
| Content discovery and engagement | 15% | 6.0 | budget not cumulative, history marks unseen items, no direct links |
| Learning experience | 10% | 6.5 | paths and spaced review work; exposure and understanding not distinguished |
| Daily life management | 10% | 8.0 | unchanged and fully tested |
| UI/UX and visual quality | 10% | 6.5 | tablet overflow, controls-first Explore, inline video |
| Personalization and digital well-being | 10% | 7.0 | controls are good; inaccurate history skews freshness |
| Performance, accessibility, reliability | 10% | 6.5 | axe clean; Today loads the whole library; no retry; Lighthouse Today 66 |
| **Weighted total** | | **6.4 / 10** | 0.2×5.5 + 0.15×6.0 + 0.15×6.0 + 0.1×6.5 + 0.1×8.0 + 0.1×6.5 + 0.1×7.0 + 0.1×6.5 = 6.35 |

> Screenshots: removed from the repo on 2026-12-06 to keep it small (200 images, 13 MB across 3.0 to 3.2). They are in git history: `git checkout 1c18890 -- docs/evolution-3.1/screenshots`.
