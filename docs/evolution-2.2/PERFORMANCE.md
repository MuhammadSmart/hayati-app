# Performance (measured here, lab only)
Tool: Lighthouse 13.7.0, headless Chrome, Lighthouse default mobile preset (4x CPU slowdown, 1.6 Mbps, 150 ms RTT), run on this sandbox against a local node server with gzip (like GitHub Pages) and `max-age=600`. Cold profile each run. These are sandbox lab numbers, not field data and not comparable to earlier reports made elsewhere. No INP/field data exists.
| Build | n | Scores | Median score | Median LCP | Median TBT | CLS |
|---|---|---|---|---|---|---|
| Baseline 428201b | 5 | 93,94,94,95,95 (earlier run of 5: 94) | 94 | 2.1 s | 244-251 ms | 0.004 |
| 2.2 (now.js separate file) | 5 | 88,88,94,92,92 | 92 | 2.33 s | 300 ms | 0.004 |
| 2.2 (now.js folded into today.js) | 7 | 88,95,90,91,88,90,94 | 90 | 2.26 s | 354 ms | 0.004 |
| 2.2 with the Now card disabled (control) | 6 | 93,93,92,96,92,92 | 92.5 | 2.10 s | 264 ms | n/a |
Reading: 2.2 is about 2-4 points lower than baseline with wide run-to-run spread (88-95). Rendering cost of the Now card is tiny (0.08 ms per render measured in page), and the card-disabled control is close to baseline, so the cost is extra script and DOM at startup, not logic. LCP stays under the 2.5 s target. TBT is above the 200 ms target in the baseline too, and above it in 2.2. The 95+ target is NOT met. Not optimised further in this pass.
Without gzip (plain python http.server) all builds score about 86-87 with LCP about 3.9 s; that is a test-server artefact.

Where the time goes (one profiled run, 2.2): Style & Layout 1.4 s, script evaluation 0.6 s, first render in boot.js ~0.57 s, pause.js evaluation ~0.5 s and shell.js ~0.3 s (all under the 4x CPU slowdown). Cutting this needs lazy-loading Pause feed data and trimming first-render DOM; not done.
