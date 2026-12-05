# Performance report (3.1)

## Method
- **Tool:** Lighthouse 13.7.0 CLI (installed with the owner's approval as a dev dependency), mobile preset, simulated throttling (slow 4G, 4x CPU), headless Chrome.
- **Runs:** three per route, median reported. Performance and accessibility categories only.
- **Server:** `python -m http.server` on 127.0.0.1.
  - 3.0 was measured from a `git archive` copy of d215bde, 3.1 from the working tree.
  - **This server does not gzip**, so every transfer size below is uncompressed. GitHub Pages compresses JS, CSS and JSON, so real transfers are smaller. Both versions were measured the same way, so they compare with each other.
- **State:** every Lighthouse run is a first visit: empty storage, no service worker, no content cache. On Explore, that means the interest picker. Repeat visits are served from the shell and content caches and are not measured here.
- **Raw files:** the session scratchpad (lh-*.json), not the repository. Script: lh2.js (label, base URL, routes, output).
- **When:** 2026-12-05, on the same Windows 11 machine for both versions.

## Results (median of 3)
| Route | Version | Perf | LCP | FCP | TBT | CLS | Transfer |
|---|---|---:|---:|---:|---:|---:|---:|
| #today | 3.0 | 66 | 7683 ms | 3884 ms | 81 ms | 0.008 | 1074 KB |
| | **3.1** | **77** | **5867 ms** | **1514 ms** | 75 ms | 0.010 | **813 KB** |
| #explore | 3.0 | 75 | 18305 ms | 1229 ms | 20 ms | 0.019 | 3107 KB |
| | **3.1** | 74 | **9794 ms** | 1518 ms | 8 ms | 0.004 | **1418 KB** |
| #learn | 3.0 | 73 | 14964 ms | 1237 ms | 8 ms | 0.091 | 2489 KB |
| | **3.1** | 73 | **9653 ms** | 1513 ms | 10 ms | 0.091 | **1418 KB** |
| #library | 3.0 | 75 | 18282 ms | 1293 ms | 21 ms | 0.004 | 3107 KB |
| | **3.1** | 75 | **9787 ms** | 1521 ms | 17 ms | 0.004 | **1418 KB** |
| #watch (new) | 3.1 | 79 | 5756 ms | 1512 ms | 23 ms | 0.004 | 1437 KB |
| #games (new) | 3.1 | 79 | 5554 ms | 1514 ms | 31 ms | 0.004 | 750 KB |

Accessibility was 100 on every route in both versions.

## What changed and why
- **Today: LCP −1.8 s, FCP −2.4 s, −261 KB.**
  - In 3.0 Today fetched every content pack to show two discoveries.
  - In 3.1 it reads only `content/featured.json` (66 KB uncompressed), checked by content.js "Today reads the small featured index".
- **Explore (first visit), Learn and Library (empty profile): LCP about −5 to −8.5 s, transfer −1.1 to −1.7 MB.**
  - In 3.0 these routes downloaded quran.json (1.4 MB), hadith.json (515 KB) and adhkar.json (103 KB) on arrival.
  - In 3.1 they load them only when the screen needs them:
    - Explore: not for the interest picker or the night lock, not on the Games and Saved tabs. Every other tab still loads them, because sets mix in on-device ayat, hadith and adhkar.
    - Learn: only with hifz revision or a Quran question due.
    - Library: only when it holds an on-device item.
  - **Caveat:** Lighthouse's Explore run is a first visit, so it measures the interest picker, the same screen 3.0 showed on a first visit. An everyday Explore visit with interests set still needs the three files. After the first time they come from the service worker cache, but that warm case was not measured.
  - Learn and Library were also measured with an empty profile: no hifz, nothing saved. With on-device items in use they load the same files.
  - The intermediate 3.1 build, before this deferral, measured Explore at 20.0 s LCP and 3442 KB, worse than 3.0. Pass 5 in IMPROVEMENT_PASSES.md covers it.
- **The viewer** first measured 9.3 s and 2843 KB because it also loaded quran.json. That call was removed: now 5.8 s and 1437 KB.

## What got worse, and what is still slow
- **FCP on Explore, Learn and Library is about 0.3 s later** (1.2 s to 1.5 s). The shell now has three more scripts (content-store.js, games.js, widgets.js) and two more style sheets, all render-blocking in the no-build design. Today's FCP improved overall because it no longer waits on content.
- **Explore's first-visit LCP is still about 9.8 s** under this throttling.
  - The LCP element is the interest picker's text (`#ex-interests p.small`). It is painted early, then painted again when the 17 content files (667 KB uncompressed) arrive and the view re-renders. Lighthouse counts the later paint.
  - Not loading content until after the picker would improve the number for this one-time screen. It would also make the first real set wait after the picker, so it was not done.
  - With gzip, the 667 KB should be roughly a quarter of that over the wire (estimated, not measured).
- **The Performance score barely moved** on Explore, Learn and Library (74–75). The score weighs LCP on a curve on which 9.8 s and 18 s both score poorly. The large drop in LCP and transfer is the meaningful change.
- **TBT stays low (8–75 ms) and CLS stays at or under 0.01,** except Learn's 0.091, unchanged from 3.0.

## Not measured
- Real devices (a mid-range Android phone, iOS Safari).
- Repeat visits with warm caches, which is the normal case for a PWA used daily.
- Compressed transfer as served by GitHub Pages.
