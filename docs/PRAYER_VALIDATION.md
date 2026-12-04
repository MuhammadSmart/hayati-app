# Prayer time validation (Giza, Egyptian General Authority method, standard Asr)

Reference: Aladhan public API, method 5 (Egyptian General Authority of Survey, Fajr 19.5, Isha 17.5), latitude 30.0131, longitude 31.2089, timezone Africa/Cairo, fetched 2026-12-04.
URLs: https://api.aladhan.com/v1/timings/04-12-2026?latitude=30.0131&longitude=31.2089&method=5&timezonestring=Africa/Cairo (same pattern for 20-12-2026 and 15-01-2027).

| Date | Prayer | Hayati | Reference | Diff |
|---|---|---|---|---|
| 2026-12-04 | Fajr / Sunrise / Dhuhr / Asr / Maghrib / Isha | 5:03 / 6:35 / 11:46 / 14:35 / 16:55 / 18:17 | 5:04 / 6:36 / 11:45 / 14:36 / 16:55 / 18:17 | max 1 min |
| 2026-12-20 | same order | 5:13 / 6:46 / 11:53 / 14:40 / 17:00 / 18:22 | 5:13 / 6:46 / 11:53 / 14:41 / 16:59 / 18:22 | max 1 min |
| 2027-01-15 | same order | 5:20 / 6:51 / 12:05 / 14:57 / 17:18 / 18:38 | 5:21 / 6:52 / 12:04 / 14:57 / 17:17 / 18:39 | max 1 min |

Limits: the reference is another calculation, not an official local timetable, and only the default setting was compared (3 dates). Other cities, methods and Hanafi Asr are tested for direction only (tests/e2e/phase2.js), not against a reference. City coordinates are approximate city centres. Cities outside the Africa/Cairo time zone are not offered because the app's day keys are Cairo days.
