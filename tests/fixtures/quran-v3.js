// Synthetic data only. No real user data.
// A store saved by the app after Quran Journey A and before B (schema 3): the canonical inventory with its legacy record and
// undo list, two dated session records (one partial, one done, one tied to a plan id that does not exist), and the legacy day
// records (hifzRev flags, day totals) that must stay exactly as they are. There is no qplans collection.
const quranV3 = {
  schemaVersion: 3,
  settings: {
    lang: 'ar', setupDone: true, quranGoal: 4, readingPage: 77, khatmas: 1, hifzCurrent: 67, revDays: 7,
    hifz: { 2: 20, 67: 12 },
    quran: { v: 1, mem: [[8, 27], [5242, 5253], [5673, 6236]], at: '2026-12-05T08:00:00.000Z',
      legacy: { from: 'settings.hifz', precision: 'surah-prefix-count', at: '2026-12-05T08:00:00.000Z' }, undo: [{ at: '2026-12-05T07:00:00.000Z', mem: [[8, 27], [5242, 5253]] }] },
    favAyahs: [[2, 255]]
  },
  days: {
    '2026-12-04': { date: '2026-12-04', quran: { read: 3, rev: 1, newA: 0 }, hifzRev: true },
    '2026-12-05': { date: '2026-12-05', hifzRev: true }
  },
  qsessions: {
    'qs-a': { v: 1, id: 'qs-a', day: '2026-12-05', kind: 'revise', ranges: [[5242, 5271]], done: [[5242, 5250]], status: 'partial', fb: 'firm-up', at: 1764921600000, l: 1764921600000 },
    'qs-b': { v: 1, id: 'qs-b', day: '2026-12-06', kind: 'new', ranges: [[5254, 5258]], done: [[5254, 5258]], status: 'done', plan: 'old-plan', at: 1765008000000, l: 1765008000000 }
  },
  tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {}, library: {}, games: {}, roles: {}
};
module.exports = { quranV3 };
