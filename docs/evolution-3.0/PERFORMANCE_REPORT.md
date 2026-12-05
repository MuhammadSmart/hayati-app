# Performance report (3.0)

## Method
- Lighthouse is not installed here, and installing it needs the owner's download approval. Instead, a CDP script (playwright-core, system Chrome) loads each page cold:
  - phone viewport 390x844
  - service worker blocked, so every load is a first visit
  - 150 ms latency, about 8 Mbps down, CPU slowed 4×
  - synthetic populated profile
- Each figure is the median of 5 runs.
- 2.2 is commit dc44b8c. 3.0 is the working tree at release 2026-12-05.6.
- The local test server does not gzip, so the byte counts are **uncompressed**. GitHub Pages serves JSON, JS and CSS gzipped, so real transfers are much smaller.
- These numbers can be compared between 2.2 and 3.0. They cannot be compared with the Lighthouse scores in earlier reports.

| Page | LCP | Long-task blocking (TBT-like) | Bytes in the first 2.5 s |
|---|---:|---:|---:|
| 2.2 Today | 1,444 ms | 355 ms | 772 KB |
| 3.0 Today | 1,572 ms (+128) | 473 ms (+118) | 1,337 KB (+565) |
| 3.0 Explore | 1,236 ms | 430 ms | 2,067 KB (includes quran.json and hadith.json for the Islamic items) |

First Contentful Paint did not come through in this setup (the entry reported 0), so it is left out rather than guessed.

## Where the cost comes from
- **Today +565 KB, +118 ms**: Today now fetches the content manifest and all 14 pack and path files (about 500 KB of JSON) after the first paint, to choose today's two discoveries. Parsing them adds blocking time. The first paint itself is not delayed: the cards render first and the discoveries appear when the packs arrive.
- **Explore** also loads quran.json (about 1.4 MB uncompressed), hadith.json and adhkar.json, because it builds the Islamic items on the device. That is the same cost the old healthy feed had.
- js/explore.js, js/explore-engine.js and css/explore.css add about 87 KB uncompressed to the shell.

## Offline
The service worker caches the shell (now including the Explore files), the datasets, and the content manifest with every listed file, at install. A pack that fails to cache is reported and skipped. Tests cover:
- "service worker installs and the app reloads offline" (phase2)
- "content that fails to load: Explore still works…"
- "videos never load before a tap and drop out offline"

## Possible improvements (not done)
1. Load only one small "today" pack on Today, or wait until the browser is idle before fetching the packs.
2. Split packs by topic and load only the person's interests.
3. Precompute a smaller Quran index for the Quran questions, instead of parsing quran.json in Explore.
