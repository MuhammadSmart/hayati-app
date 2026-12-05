---
name: hayati-islamic-content
description: Use when touching Quran, hadith, adhkar, tafsir text, prayer times, or religious wording and UX in Hayati.
---
# Hayati Islamic content
## Rules
1. Never retype or edit Quran, hadith or adhkar by hand; use the bundled JSON/mushaf images. Diacritics stay intact. Compare changed text byte-for-byte against the source file.
2. Do not invent verses, hadith, rulings or attributions. Mark original reflective suggestions as such; flag anything unsure for manual verification by a scholar.
3. Prayer times are calculated, not an official timetable; show method, angles, city and the "may differ by a minute or two" note. Validate against a documented reference (docs/PRAYER_VALIDATION.md) for the default and any new setting. Cities must share the app time zone unless day keys are refactored.
4. UX: no scores of faith or acceptance; no guilt wording; missed or unrecorded is not judgment; reminders gentle.
## Acceptance
Diff of content files empty unless sourced; prayer validation table updated with dates, reference URL and max difference; unverified items listed.

## 3.0: Islamic items in Explore and Learn
Ayah (with al-Muyassar tafsir on tap), hadith, dhikr and Quran questions are generated on the device from the datasets (`islamicItems`, `islamicById` in js/explore.js) and marked `dataset`. Question options are shuffled with a seed made from the id, so a saved or reviewed question is identical on any day. Editorial packs must never contain religious text; tools/content/validate.mjs enforces it. See hayati-content-integrity.
