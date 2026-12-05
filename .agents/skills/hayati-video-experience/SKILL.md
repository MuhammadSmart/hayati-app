---
name: hayati-video-experience
description: Use when changing how clips are found, verified or watched: the videos package (content/packages/videos.json), video candidates in content/drafts, tools/content/verify-media.mjs, the Videos tab in Explore, the vertical viewer (#watch, viewWatch in js/explore.js) and the inline clip card. Covers source selection and diversity, real durations, attribution, removed videos, privacy-friendly embeds, no autoplay and one player at a time.
---
# Hayati video experience
**Activate when** a video is added or removed, a channel is considered, or the viewer or the Videos tab changes.

**Inputs** docs/evolution-3.1/VIDEO_EXPERIENCE.md, content/drafts/videos-channels.md (the owner reviews channel choices), `npm run content:media` output.

## Rules
1. Sources: well-known, official channels; religious clips only from recognised scholars and official recitation or tafsir channels, and the owner reviews the channel list. No music-driven or sensational content, no clickbait titles.
2. Every published clip has a real `estimatedDuration` (measured by verify-media) or `null`, a `topic`, `video.channel`, `source`, and a `checkedAt` date. A clip that stopped embedding is archived, never silently kept.
3. Nothing plays by itself: poster first, the player loads only on a tap, from youtube-nocookie.com, one player at a time, paused when the page is hidden and removed when leaving the viewer.
4. The list is finite and ordered so consecutive clips come from different channels when possible. The end of the list says so; there is no "up next" countdown.
5. Online-only is labelled on every clip; offline shows an honest message and other content.

## Verification
tests/e2e/explore.js and tests/e2e/watch.js (no iframe before a tap, one player, pause on hidden, offline label, removed clip skipped), `npm run content:media` before publishing new clips.

## Common failures
A made-up duration ("75 s"); one speaker dominating the list; autoplay flags on the first load; thumbnails or players requested before the person opened the Videos tab.
