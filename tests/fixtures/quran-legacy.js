// Synthetic data only. No real user data.
// A store saved by the app before Quran Journey A (schema 2): memorization is settings.hifz {surah: N}, read as ayahs 1..N.
// The values cover what real stores can hold: a whole surah (78), an over-long count (113 has 5 ayahs), a number stored as a
// string (114), a zero (36), and day records with the legacy revision flag and day totals that must stay exactly as they are.
const legacyQuranV2 = {
  schemaVersion: 2,
  settings: {
    lang: 'ar', setupDone: true, quranGoal: 4, readingPage: 123, khatmas: 2, khatmaTarget: '2027-03-01', hifzCurrent: 67, revDays: 5,
    hifz: { 1: 7, 2: 20, 67: 12, 78: 40, 113: 99, 114: '6', 36: 0 },
    favAyahs: [[2, 255], [67, 1]]
  },
  days: {
    '2026-12-01': { date: '2026-12-01', quran: { read: 5, rev: 2, newA: 3 }, hifzRev: true },
    '2026-12-02': { date: '2026-12-02', quran: { read: 4, rev: 0, newA: 0 } },
    '2026-12-03': { date: '2026-12-03', hifzRev: true }
  },
  tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {},
  ygoals: { h: { id: 'h', title: 'Synthetic hifz goal', metric: 'hifz', target: 300, year: 2026, steps: [] } }
};
// the old hifzTotal of that record: 7 + 20 + 12 + 40 + 5 (capped) + 6
const legacyQuranTotal = 90;
module.exports = { legacyQuranV2, legacyQuranTotal };
