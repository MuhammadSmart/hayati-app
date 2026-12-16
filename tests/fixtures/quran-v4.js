// Synthetic data only. No real user data.
// A store saved before per-surah revision ticks (schema 4): days marked revised carry only the day flag hifzRev, with no
// hifzRevDone list, and must keep reading as fully revised.
const quranV4 = {
  schemaVersion: 4,
  settings: { hifz: { 2: 10, 3: 10, 4: 10, 5: 10 }, hifzCurrent: 2, theme: 'light', revDays: 2 },
  days: {
    '2026-12-04': { date: '2026-12-04', quran: { read: 3, rev: 1, newA: 0 }, hifzRev: true },
    '2026-12-05': { date: '2026-12-05', hifzRev: true }
  }
};
module.exports = { quranV4 };
