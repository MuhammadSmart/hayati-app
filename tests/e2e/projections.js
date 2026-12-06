// Phase 3A data foundation (js/projections.js): read-only projections over the stored records. Pure node tests, no browser.
// Synthetic data only.
const { test, eq, ok, summary } = require('./lib');
const D = require('../../js/projections.js');
const ids = list => list.map(e => e.id);
const ts = (k, hCairo = 12) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), hCairo - 2); // December: Cairo = UTC+2
(async () => {
  await test('Calendar: weeks run Saturday to Friday, also across a month and a year boundary', () => {
    ['2026-12-05', '2026-12-06', '2026-12-08', '2026-12-11'].forEach(k => eq(D.weekStart(k), '2026-12-05', k));
    const w = D.weekRange('2026-12-11'); eq([w.start, w.end, w.days.length], ['2026-12-05', '2026-12-11', 7]);
    const y = D.weekRange('2027-01-01'); eq([y.start, y.end], ['2026-12-26', '2027-01-01'], 'the week that ends the year');
    const m = D.weekRange('2026-03-01'); eq([m.start, m.end], ['2026-02-28', '2026-03-06'], 'the week that crosses into March');
  });
  await test('Calendar: months and years know their length, leap years included', () => {
    eq(D.monthRange('2026-02-10').end, '2026-02-28'); eq(D.monthRange('2028-02-10').end, '2028-02-29'); eq(D.monthRange('2026-12-31').days.length, 31);
    eq(D.yearRange('2026-07-01'), { kind: 'year', start: '2026-01-01', end: '2026-12-31' });
    eq(D.addDays('2026-12-31', 1), '2027-01-01'); eq(D.addDays('2026-03-01', -1), '2026-02-28');
  });
  await test('Calendar: a range still running is incomplete, a past one complete, a later one future', () => {
    const w = D.weekRange('2026-12-07'); eq(D.rangeStatus(w, '2026-12-07'), 'incomplete'); eq(D.rangeStatus(w, '2026-12-12'), 'complete'); eq(D.rangeStatus(w, '2026-12-01'), 'future');
    eq(D.rangeStatus(D.monthRange('2026-12-07'), '2026-12-31'), 'incomplete', 'the last day still belongs to the month');
  });
  await test('Time zone: timestamps fall on the Cairo day, whatever the device zone (winter and summer time)', () => {
    eq(D.dayKeyOf(Date.UTC(2026, 11, 5, 21, 59)), '2026-12-05'); eq(D.dayKeyOf(Date.UTC(2026, 11, 5, 22, 0)), '2026-12-06', 'midnight Cairo in winter is 22:00 UTC');
    eq(D.dayKeyOf(Date.UTC(2026, 6, 1, 21, 30)), '2026-07-02', 'Egypt observes summer time: 21:30 UTC is 00:30 the next day');
    eq(D.dayKeyOf(NaN), null);
    const snap = { library: { a: { f: Date.UTC(2026, 11, 5, 22, 30), c: Date.UTC(2026, 11, 5, 22, 30) } } };
    eq(D.events(snap).map(e => e.date), ['2026-12-06'], 'an item finished after midnight Cairo belongs to the next day');
  });
  await test('Missing vs zero: no Quran record is unknown, 0 pages stored on purpose is zero', () => {
    const snap = { days: { '2026-12-06': { date: '2026-12-06', quran: { read: 0 } }, '2026-12-07': { date: '2026-12-07' } } };
    eq(D.dayFacts(snap, '2026-12-06').quranPages, 0); eq(D.dayFacts(snap, '2026-12-07').quranPages, null);
    eq(D.dayFacts(snap, '2026-12-07').prayers, null, 'no prayer recorded is not "0 prayed"');
    eq(D.dayFacts(snap, '2026-12-08').tasksDone, null);
    const s = D.summarize(D.events(snap)); eq(s.recorded['quran-read'], { count: 1, total: 0, unit: 'page' });
  });
  await test('No double counting: stable ids, a duplicated transaction counts once, repeated calls give the same events', () => {
    const tx = { id: 'x1', t: 'exp', amt: 50, cat: 'Food', date: '2026-12-06' };
    const snap = { money: { '2026-12': { month: '2026-12', tx: [tx, Object.assign({}, tx), { id: 'x2', t: 'inc', amt: 1000, cat: 'Salary', date: '2026-12-01' }] } } };
    const a = D.events(snap), b = D.events(snap); eq(ids(a), ids(b)); eq(ids(a), ['tx:x2', 'tx:x1']);
    const s = D.summarize(a.concat(a)); eq(s.recorded.expense, { count: 1, total: 50, unit: 'EGP' }); eq(s.recorded.income.total, 1000);
    eq(new Set(ids(a)).size, a.length, 'ids are unique');
  });
  await test('No double counting: a role links to its commitments, which count once as commitments; family check-ins are relationships', () => {
    const snap = { goals: { g1: { id: 'g1', circle: 'self', checkins: ['2026-12-06', '2026-12-06', '2026-12-07'] }, g2: { id: 'g2', circle: 'family', checkins: ['2026-12-06'] } },
      roles: { r1: { id: 'r1', tag: 'worker', goals: ['g1'], notes: [{ d: '2026-12-06', t: 'A synthetic note' }] } } };
    const e = D.events(snap); eq(e.filter(x => x.kind === 'commitment').length, 2, 'the same day twice is one check-in');
    eq(e.filter(x => x.kind === 'relationship').length, 1); eq(e.filter(x => x.kind === 'role-note').length, 1);
    eq(D.dayFacts(snap, '2026-12-06').commitments, 1); eq(D.dayFacts(snap, '2026-12-06').checkins, 1);
  });
  await test('Exposure vs consumption: a preview seen on Today is an exposure, an opened item is started, only a finished item is consumed', () => {
    const k = '2026-12-06', t = ts(k);
    const snap = { library: { seen: { st: 'seen', e: 1, f: t, l: t }, preview: { st: 'seen', e: 1, f: t, c: t }, opened: { st: 'opened', f: t, l: t, c: t }, done: { st: 'done', f: t, l: t, c: t }, answered: { a: 2, f: t, l: t } } };
    const e = D.events(snap); const kind = id => e.find(x => x.ref === 'library/' + id).kind;
    eq([kind('seen'), kind('preview'), kind('opened'), kind('done'), kind('answered')], ['explore-exposure', 'explore-exposure', 'explore-started', 'explore-consumed', 'explore-consumed']);
    const f = D.dayFacts(snap, k); eq([f.exploreConsumed, f.exploreStarted, f.exploreExposures], [2, 1, 2]);
    const s = D.summarize(e); eq(s.exposures, 2); eq(s.recorded['explore-consumed'].count, 2); ok(!s.recorded['explore-exposure'], 'exposures are never in the recorded totals');
  });
  await test('Exposure vs consumption: the projection reads every record exactly like the Explore engine does', () => {
    const E = require('../../js/explore-engine.js'), t = ts('2026-12-06');
    const recs = [{ st: 'seen', c: t, f: t }, { st: 'seen', e: 1, c: t, f: t }, { st: 'seen', f: t }, { st: 'opened', c: t, f: t }, { st: 'progress', p: 90, f: t }, { st: 'progress', p: 40, f: t },
      { st: 'started', f: t }, { st: 'done', e: 1, f: t }, { a: 0, f: t }, { f: t, c: t }, { e: 1, f: t }];
    const lib = {}; recs.forEach((r, i) => { lib['i' + i] = r; }); const e = D.events({ library: lib });
    recs.forEach((r, i) => eq(e.find(x => x.ref === 'library/i' + i).kind === 'explore-consumed', E.isConsumed(r), 'record ' + JSON.stringify(r)));
  });
  await test('Planned vs recorded: open tasks, unfinished priorities and a chosen intention are plans', () => {
    const snap = { tasks: { a: { id: 'a', status: 'done', doneAt: '2026-12-06', due: '2026-12-05' }, b: { id: 'b', status: 'todo', due: '2026-12-08' } },
      days: { '2026-12-06': { date: '2026-12-06', top3: [{ t: 'Synthetic A', done: true }, { t: 'Synthetic B', done: false }, { t: '' }], reflect: { next: 'quran' } } } };
    const e = D.events(snap), by = id => e.find(x => x.id === id);
    ok(by('task:a').recorded && by('task:a').date === '2026-12-06', 'a done task counts on the day it was done'); ok(by('task:b').planned && !by('task:b').recorded);
    ok(by('priority:2026-12-06:0').recorded); ok(by('priority:2026-12-06:1').planned); ok(!by('priority:2026-12-06:2'), 'an empty priority is nothing');
    const i = by('intention:2026-12-06'); ok(i.planned && i.date === '2026-12-07' && i.meta.chosenOn === '2026-12-06', 'the intention is a plan for the next day');
    const s = D.summarize(e); eq(s.recorded['task-done'].count, 1); eq(s.planned['task-planned'].count, 1); eq(s.planned.intention.count, 1);
  });
  await test('Feelings vs records: a chosen feeling is never an activity count', () => {
    const snap = { days: { '2026-12-06': { date: '2026-12-06', reflect: { feel: 'calm', moments: ['quran'], mood: 4 } } } };
    const s = D.summarize(D.events(snap)); eq(s.feelings, { calm: 1, 4: 1 }); ok(!s.recorded.feeling && !s.recorded['mood-scale'], 'feelings are kept apart');
    eq(s.recorded.reflection.count, 1, 'writing the reflection itself is a record'); eq(D.dayFacts(snap, '2026-12-06').feeling, 'calm');
  });
  await test('Edits and deletions show on the next call: nothing is copied into a second store', () => {
    const snap = { days: { '2026-12-06': { date: '2026-12-06', quran: { read: 4 } } }, money: { '2026-12': { tx: [{ id: 'x1', t: 'exp', amt: 20, date: '2026-12-06' }] } } };
    eq(D.dayFacts(snap, '2026-12-06').quranPages, 4); snap.days['2026-12-06'].quran.read = 10; eq(D.dayFacts(snap, '2026-12-06').quranPages, 10);
    snap.money['2026-12'].tx = []; eq(D.dayFacts(snap, '2026-12-06').expenses, null); delete snap.days['2026-12-06']; eq(D.dayFacts(snap, '2026-12-06').quranPages, null);
  });
  await test('Old backups and broken records: missing collections, nulls and bad dates are skipped, never thrown', () => {
    eq(D.events(null), []); eq(D.events({}), []); eq(D.events({ days: [] }), []);
    const snap = { days: { 'not-a-day': { quran: { read: 3 } }, '2026-12-06': null, '2026-12-07': { quran: { read: 'x', rev: -1 }, prayers: { fajr: 'weird', dhuhr: 'late' }, top3: 'no' } },
      tasks: { a: null, b: { status: 'done', doneAt: '06/12/2026' } }, money: { '2026-12': { tx: [null, { id: 'x', amt: -5, date: '2026-12-07' }, { amt: 5, date: '2026-12-07' }] } },
      goals: { g: { checkins: 'no' } }, courses: { c: { log: ['2026-12-07', 'bad', '2026-12-07'] } }, library: { z: 'str' }, reviews: { '2026-12-05': {} } };
    const e = D.events(snap); eq(ids(e), ['lesson:c:2026-12-07:1', 'lesson:c:2026-12-07:2', 'prayer:2026-12-07:dhuhr'], 'only the valid facts survive');
    eq(D.dayFacts(snap, '2026-12-07').lessons, 2, 'two lessons the same day are two lessons'); eq(D.goalProgress({}, 2026), []);
  });
  await test('Ranges and summaries: events() filters by Cairo day; an incomplete week counts only recorded days', () => {
    const days = {}; ['2026-12-05', '2026-12-06', '2026-12-09'].forEach(k => { days[k] = { date: k, prayers: { fajr: 'ontime' } }; });
    const snap = { days }, w = D.weekRange('2026-12-07'), e = D.events(snap, { from: w.start, to: '2026-12-07' });
    eq(e.map(x => x.date), ['2026-12-05', '2026-12-06']); const s = D.summarize(e); eq(s.days, ['2026-12-05', '2026-12-06']); eq(s.recorded.prayer.count, 2);
  });
  await test('Year goals: progress comes from the goal itself', () => {
    const r = D.goalProgress({ ygoals: { y1: { title: 'Synthetic goal', year: 2026, metric: 'manual', target: 12, val: 5, steps: [{ t: 'a', done: true }, { t: 'b' }] }, y2: { year: 2025 } } }, 2026);
    eq(r, [{ id: 'y1', ref: 'ygoals/y1', title: 'Synthetic goal', metric: 'manual', target: 12, value: 5, stepsDone: 1, steps: 2 }]);
  });
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
