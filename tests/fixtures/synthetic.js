// Synthetic data only. No real user data.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const legacyV1 = {
  settings: { quranGoal: 2, lang: 'ar' },
  days: { '2026-11-30': { date: '2026-11-30', prayers: { fajr: 'ontime', dhuhr: 'late' } }, '2026-12-01': { date: '2026-12-01', prayers: { fajr: 'mosque' }, rest: true } },
  tasks: { t1: { id: 't1', title: 'Synthetic task' } }, wins: {}, goals: {}, money: { m1: { id: 'm1', amount: 50, kind: 'expense' } },
  reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {}
};
module.exports = { PNG, legacyV1 };
