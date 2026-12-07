// Synthetic profiles for the Phase 3B dashboards (js/insights-engine.js, js/insights.js). No real user data.
// Deterministic: the same `today` always gives the same records (a seeded generator, no Math.random).
const add = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const base = days => ({ schemaVersion: 2, settings: { lang: 'ar', quranGoal: 4, gymGoal: 4, setupDone: true, readingPage: 212, khatmas: 1 }, days, tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {} });

/* ~100 days of worship and training ending on `today`, with every case the dashboards must keep apart:
   unrecorded prayers, recorded "missed", a Quran day stored as 0, days with no Quran record, adhkar on some days,
   workouts with and without minutes, explicit rest days, a bodyweight exercise (reps only), a 10-day gap in training,
   and today's evening prayers still to come. */
function rich(today, lang = 'ar') {
  const r = rng(7), days = {};
  const N = lang === 'en' ? { bench: 'Bench press', ohp: 'Overhead press', pull: 'Pull-up', dead: 'Deadlift', squat: 'Squat', leg: 'Leg press', tread: 'Treadmill' }
    : { bench: 'بنش برس', ohp: 'ضغط أكتاف', pull: 'عقلة', dead: 'ديدليفت', squat: 'سكوات', leg: 'ليج برس', tread: 'مشاية' };
  const plan = ['Push', 'Pull', 'Legs'];
  let bench = 50, squat = 60, dead = 80, ohp = 30, pull = 6, w = 0;
  for (let i = 100; i >= 0; i--) {
    const k = add(today, -i), d = { date: k }, x = r();
    if (i > 0) { // a past day
      d.prayers = {}; P.forEach((p, j) => { const y = r(); if (y < 0.86) d.prayers[p] = y < 0.18 ? 'mosque' : y < 0.74 ? 'ontime' : 'late'; else if (y < 0.89) d.prayers[p] = 'missed'; });
      if (x < 0.78) d.quran = { read: i % 17 === 0 ? 0 : 2 + Math.floor(r() * 8), rev: Math.floor(r() * 3), newA: r() < 0.2 ? 3 : 0 };
      if (r() < 0.7) d.adhkar = { morning: r() < 0.85, evening: r() < 0.7 };
      if (r() < 0.25) d.sunnah = { witr: true, fajr: r() < 0.5 };
      if (i % 13 === 0) d.fast = 'sunnah';
    } else { // today: Fajr to Asr recorded, Maghrib and Isha not yet due
      d.prayers = { fajr: 'mosque', dhuhr: 'ontime', asr: 'ontime' }; d.quran = { read: 2, rev: 0, newA: 0 }; d.adhkar = { morning: true };
    }
    const gap = i >= 40 && i <= 49; // ten days with no training records at all
    const dow = new Date(k + 'T12:00:00Z').getUTCDay();
    if (!gap && i > 0 && [6, 1, 3, 4].includes(dow)) {
      const t = plan[w++ % 3], ex = [];
      if (t === 'Push') { bench += r() < 0.6 ? 2.5 : 0; ohp += r() < 0.4 ? 1.25 : 0; ex.push({ n: N.bench, s: [[bench, 8], [bench, 8], [bench, 6]] }, { n: N.ohp, s: [[ohp, 10], [ohp, 8]] }); }
      if (t === 'Pull') { pull += r() < 0.5 ? 1 : 0; dead += r() < 0.5 ? 5 : 0; ex.push({ n: N.pull, s: [[0, pull], [0, pull - 1], [0, pull - 2]] }, { n: N.dead, s: [[dead, 5], [dead, 5]] }); }
      if (t === 'Legs') { squat += r() < 0.6 ? 2.5 : 0; ex.push({ n: N.squat, s: [[squat, 6], [squat, 6], [squat, 5]] }, { n: N.leg, s: [[120, 12], [130, 10]] }); }
      d.workout = { name: t, ex }; if (r() < 0.8) d.workout.min = 40 + Math.floor(r() * 30);
    } else if (!gap && i > 0 && dow === 5 && r() < 0.8) d.rest = true;
    if (i === 3) d.workout = { name: 'Cardio', min: 30, ex: [{ n: N.tread, s: [[0, 0]] }] }; // a set with nothing typed: no exercise session
    days[k] = d;
  }
  const o = base(days); o.settings.lang = lang;
  o.ygoals = { yg1: { id: 'yg1', title: 'A synthetic reading goal', metric: 'pages', target: 1500, year: +today.slice(0, 4), steps: [] }, yg2: { id: 'yg2', title: 'A synthetic hifz goal', metric: 'hifz', target: 300, year: +today.slice(0, 4), steps: [] } };
  o.settings.hifz = { 67: 30, 78: 40, 112: 4 };
  /* the daily Quran goal changed twice, as setQuranGoal() in js/app.js records it: 2 pages at first, 3 from three weeks ago,
     4 (the current setting) from six days ago, so a month and a week each hold more than one goal */
  o.settings.quranGoalHistory = [{ from: '0000-01-01', goal: 2 }, { from: add(today, -21), goal: 3 }, { from: add(today, -6), goal: 4 }];
  return o;
}
/* nothing recorded yet */
const empty = () => base({});
/* the very first record, today */
function firstDay(today) { return base({ [today]: { date: today, prayers: { fajr: 'ontime' }, quran: { read: 2 }, workout: { name: 'Push', min: 35, ex: [{ n: 'Bench press', s: [[40, 10]] }] } } }); }
module.exports = { rich, empty, firstDay, add };
