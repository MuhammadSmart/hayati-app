# Known limitations (3.0)

## Content
1. **No editorial item is human-checked yet.** All 266 are `editorial-unreviewed`; two automated second-read passes fixed 12 errors, but that is not a human check against the sources. Cards say so. See CONTENT_VERIFICATION.md for the sources flagged for a human reader.
2. **Arabic only.** Editorial content is Arabic; the English UI shows it right-to-left. There are no English translations.
3. **Finite pool.** 266 items. A daily user who does several 30-minute sessions will start meeting older items within a few weeks (they rank lower, but they come back). New packs need a release.
4. **Video is thin.** Only the curated lecture shorts from 2.2 and the person's own clips; they need internet; YouTube may show its own suggestions inside the player after a clip.
5. **Five paths, short.** 5–8 steps each; no placement test; level is set by hand.
6. **Search is simple** (substring on title, summary and tags; no Arabic stemming or diacritic folding beyond what the text already has).

## Product
7. **No measured behaviour.** Whether the person actually opens Hayati instead of social media is not measured, by design (no telemetry). FINAL_EVALUATION.md scores are estimates from walkthroughs and tests.
8. **Next action and the fold.** At 390x844 the Now card starts at about 706 px (visible above the bottom bar); on smaller phones (360x740) it starts just below the fold because the discover card sits above it. In 2.2 Now started at about 540 px.
9. **Today fetches the content packs** (about 490 KB uncompressed, much less with GitHub Pages' gzip) after the first paint to show today's discoveries; on a slow connection the discoveries appear a moment later. Offline after the first visit (service worker).
10. **Learn has no tab** (five-tab limit); it is reached from Explore, More, Today and the desktop sidebar.
11. The session reminder is a gentle note inside Explore, not a system notification (there are none).

## Testing
12. Lighthouse was not run for 3.0 (it is not installed and installing it needs the owner's download approval). Performance numbers come from a CDP measurement script with throttling (PERFORMANCE_REPORT.md), which is comparable between 2.2 and 3.0 but not with the Lighthouse scores in earlier reports.
13. Tests run in desktop Chrome with phone viewports; no real-device run (iOS Safari, Android Chrome) was done.
14. Screen-reader behaviour was checked only through axe and the accessibility tree, not with TalkBack or VoiceOver.
