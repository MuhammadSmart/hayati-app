# Technical audit (baseline)

- Architecture: one `index.html` (398 KB) holding CSS and JS; global state object; string-template views `VIEWS[route]()` assigned to `main.innerHTML` on every render (full rerender per change). No modules, no build, no tests.
- Routing: `location.hash` read in `route()`; unknown hash falls back to today. Deep links keep working.
- Service worker: shell cache `hayati-shell-v7` with `addAll` (see P1), network-first page with a 3.5 s timeout then cache, cache-first mushaf pages, stale-while-revalidate for everything else and fonts. Old shell caches are deleted on activate; user data is not in Cache Storage.
- Manifest: ar/rtl, standalone, icons 192/512, maskable reuses the 512 image (may crop badly; unverified).
- External requests: fonts are now bundled (no Google requests). Remaining third-party hosts: everyayah.com (recitation audio), raw.githubusercontent.com (adhkar audio), YouTube (embeds, thumbnails) when the user opens those features.
- Prayer maths: see T1/T2.
- Not measured: bundle parse time, LCP, INP, CLS, long tasks. No Lighthouse available. No numbers are claimed.
- Dead or duplicate code: not analyzed yet.
