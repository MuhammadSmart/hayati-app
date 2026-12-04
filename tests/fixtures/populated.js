// Synthetic populated profile, relative to a given Cairo day key. No real user data.
function populated(today) {
  const add = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const days = {}, P = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], S = ['mosque', 'ontime', 'ontime', 'late', 'ontime'];
  for (let i = 1; i <= 20; i++) {
    const k = add(today, -i), d = { date: k, prayers: {}, quran: { read: i % 3 ? 4 : 0, rev: i % 2, newA: 0 } };
    P.forEach((p, j) => { if ((i + j) % 7) d.prayers[p] = S[(i + j) % 5]; });
    if (i % 3 === 0) d.workout = { name: 'push', min: 55, ex: [{ n: 'Bench press', s: [[60, 8], [60, 8], [62.5, 6]] }, { n: 'Overhead press', s: [[35, 8], [35, 8]] }] };
    days[k] = d;
  }
  days[today] = { date: today, prayers: { fajr: 'mosque', dhuhr: 'ontime' }, quran: { read: 2, rev: 1, newA: 2 }, top3: [{ t: 'Finish the report draft', done: true }, { t: 'Call the bank', done: false }, { t: 'Walk 30 minutes', done: false }], water: 3 };
  const tasks = {
    t1: { id: 't1', title: 'Finish the report draft', status: 'done', prio: 'high', due: today, doneAt: today, created: 1 },
    t2: { id: 't2', title: 'Reply to the landlord', status: 'doing', prio: 'high', due: today, created: 2 },
    t3: { id: 't3', title: 'Renew the car licence', status: 'todo', prio: 'normal', due: add(today, -2), created: 3 },
    t4: { id: 't4', title: 'Plan next week', status: 'todo', prio: 'normal', due: add(today, 3), created: 4 }
  };
  const money = {}; money[today.slice(0, 7)] = { month: today.slice(0, 7), tx: [{ id: 'x1', t: 'exp', amt: 120, cat: 'Groceries', date: today, created: 1 }, { id: 'x2', t: 'exp', amt: 45, cat: 'Transport', date: add(today, -1), created: 2 }, { id: 'x3', t: 'inc', amt: 9000, cat: 'Salary', date: add(today, -3), created: 3 }] };
  const events = { e1: { id: 'e1', kind: 'bill', title: 'Internet bill', amount: 350, repeat: 'monthly', day: +add(today, 2).slice(8) }, e2: { id: 'e2', kind: 'occ', title: 'Family lunch', repeat: 'once', date: add(today, 1) } };
  const goals = { g1: { id: 'g1', title: 'Visit my parents', circle: 'family', cadence: 'weekly', created: 1 } };
  return { schemaVersion: 1, settings: { lang: 'ar', quranGoal: 4, gymGoal: 4, setupDone: true }, days, tasks, wins: {}, goals, money, reviews: {}, courses: {}, contacts: {}, events, debts: {}, ygoals: {} };
}
module.exports = { populated };
