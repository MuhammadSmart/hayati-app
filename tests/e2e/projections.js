// Phase 3A data foundation (js/projections.js): read-only projections over the stored records. Pure node tests, no browser.
// Synthetic data only.
const { test, eq, ok, summary } = require('./lib');
const D = require('../../js/projections.js');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..');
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
  /* 2026-12-11.58: the money page is gone, so a stored transaction is not read at all; it stays in storage and backups. */
  await test('No double counting: stable ids, repeated calls give the same events; a stored transaction is not read at all any more', () => {
    const tx = { id: 'x1', t: 'exp', amt: 50, cat: 'Food', date: '2026-12-06' };
    const snap = { courses: { c: { log: ['2026-12-06', '2026-12-06'] } }, money: { '2026-12': { month: '2026-12', tx: [tx, { id: 'x2', t: 'inc', amt: 1000, cat: 'Salary', date: '2026-12-01' }] } } };
    const a = D.events(snap), b = D.events(snap); eq(ids(a), ids(b)); eq(ids(a), ['lesson:c:2026-12-06:1', 'lesson:c:2026-12-06:2'], 'no transaction among the events');
    const s = D.summarize(a.concat(a)); ok(!s.recorded.expense && !s.recorded.income, 'no expense or income summed'); eq(D.dayFacts(snap, '2026-12-06').expenses, undefined);
    eq(new Set(ids(a)).size, a.length, 'ids are unique');
  });
  /* 2026-12-10.51 (issue #130): roles are gone, so a stored role record is not read at all. Check-ins still count once a day. */
  await test('No double counting: a check-in counts once a day; a stored role record is not read at all any more', () => {
    const snap = { goals: { g1: { id: 'g1', circle: 'self', checkins: ['2026-12-06', '2026-12-06', '2026-12-07'] }, g2: { id: 'g2', circle: 'family', checkins: ['2026-12-06'] } },
      roles: { r1: { id: 'r1', tag: 'worker', goals: ['g1'], notes: [{ d: '2026-12-06', t: 'A synthetic note' }] } } };
    const e = D.events(snap); eq(e.filter(x => x.kind === 'commitment').length, 0, 'roles no longer make commitments');
    eq(e.filter(x => x.kind === 'relationship').length, 3, 'each check-in day is one relationship event');
    eq(e.filter(x => x.kind === 'role-note').length, 0, 'a stored role note produces nothing');
    eq(e.filter(x => x.src === 'roles').length, 0, 'nothing is read from the roles collection');
    eq(D.dayFacts(snap, '2026-12-06').checkins, 2, 'two goals checked in that day: two check-ins, not four');
    eq(D.dayFacts(snap, '2026-12-06').commitments, undefined, 'the commitment count left dayFacts with the roles');
  });
  await test('Exposure vs consumption: a preview seen on Today is an exposure, an opened item is started, only a finished item is consumed', () => {
    const k = '2026-12-06', t = ts(k);
    const snap = { library: { seen: { st: 'seen', e: 1, f: t, l: t }, preview: { st: 'seen', e: 1, f: t, c: t }, opened: { st: 'opened', f: t, l: t, c: t }, done: { st: 'done', f: t, l: t, c: t }, answered: { a: 2, f: t, l: t } } };
    const e = D.events(snap); const kind = id => e.find(x => x.ref === 'library/' + id).kind;
    eq([kind('seen'), kind('preview'), kind('opened'), kind('done'), kind('answered')], ['explore-exposure', 'explore-exposure', 'explore-started', 'explore-consumed', 'explore-consumed']);
    const f = D.dayFacts(snap, k); eq([f.exploreConsumed, f.exploreStarted, f.exploreExposures], [2, 1, 2]);
    const s = D.summarize(e); eq(s.exposures, 2); eq(s.recorded['explore-consumed'].count, 2); ok(!s.recorded['explore-exposure'], 'exposures are never in the recorded totals');
  });
  await test('Exposure vs consumption: without the items, the projection reads every record like Explore does (HayatiExplore.libraryState)', () => {
    const E = require('../../js/explore-engine.js'), t = ts('2026-12-06');
    const recs = [{ st: 'seen', c: t, f: t }, { st: 'seen', e: 1, c: t, f: t }, { st: 'seen', f: t }, { st: 'opened', c: t, f: t }, { st: 'progress', p: 90, f: t }, { st: 'progress', p: 40, f: t },
      { st: 'started', f: t }, { st: 'done', e: 1, f: t }, { a: 0, f: t }, { f: t, c: t }, { e: 1, f: t }];
    const lib = {}; recs.forEach((r, i) => { lib['i' + i] = r; }); const e = D.events({ library: lib });
    const K = { consumed: 'explore-consumed', started: 'explore-started', exposure: 'explore-exposure' };
    recs.forEach((r, i) => eq((e.find(x => x.ref === 'library/i' + i) || {}).kind || null, K[E.libraryState(r, null)] || null, 'record ' + JSON.stringify(r)));
    eq(recs.filter(r => E.libraryState(r, null) === 'consumed').length, recs.filter(r => E.isConsumed(r)).length, 'without items, the same records count as consumed as before');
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
    const snap = { days: { '2026-12-06': { date: '2026-12-06', quran: { read: 4 } } } };
    eq(D.dayFacts(snap, '2026-12-06').quranPages, 4); snap.days['2026-12-06'].quran.read = 10; eq(D.dayFacts(snap, '2026-12-06').quranPages, 10);
    delete snap.days['2026-12-06']; eq(D.dayFacts(snap, '2026-12-06').quranPages, null);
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
  await test('Year goals: a manual goal keeps its own number, steps are counted', () => {
    const r = D.goalProgress({ ygoals: { y1: { title: 'Synthetic goal', year: 2026, metric: 'manual', target: 12, val: 5, steps: [{ t: 'a', done: true }, { t: 'b' }] }, y2: { year: 2025 } } }, 2026);
    eq(r, [{ id: 'y1', ref: 'ygoals/y1', title: 'Synthetic goal', metric: 'manual', auto: false, target: 12, value: 5, stepsDone: 1, steps: 2 }]);
    const s = D.goalProgress({ ygoals: { a: { year: 2026, metric: 'manual', target: 3, val: '2' }, b: { year: 2026, metric: 'manual', target: 3 }, c: { year: 2026, target: 3, val: 4 }, d: { year: 2026, metric: 'later-kind', target: 3, val: 1 } } }, 2026);
    eq(s.map(g => g.value), [2, 0, 4, 1], 'like goalValue: +val || 0, also with no metric or a metric this build does not know');
  });
  /* Regression (review of PR #15): goalProgress returned g.val for every goal, so automatic goals showed 0 or a stale number.
     Every metric must give the number js/app.js goalValue() shows on the Goals card. */
  await test('Year goals: automatic metrics give the same numbers as the app (pages, khatmas, memorised ayahs, lessons, fasts)', () => {
    const AYAHS = JSON.parse(fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8').match(/const AYAHS = (\[[\d,]+\]);/)[1]);
    const days = {}; for (let i = 0; i < 40; i++) { const k = D.addDays('2026-11-20', i); days[k] = { date: k, quran: { read: 20 + (i % 5), rev: 2 } }; if (i % 9 === 0) days[k].fast = i % 2 ? 'monday' : 'qada'; }
    days['2025-12-30'] = { date: '2025-12-30', quran: { read: 50 }, fast: 'ashura' };           // the year before: never counted for 2026
    days['2026-02-01'] = { date: '2026-02-01', quran: {} };                                   // a Quran record without pages
    const pages2026 = Object.keys(days).filter(k => k.startsWith('2026')).reduce((a, k) => a + (days[k].quran.read || 0), 0);
    const fasts2026 = Object.keys(days).filter(k => k.startsWith('2026') && days[k].fast).length;
    const courses = { c1: { title: 'Synthetic course', log: ['2026-03-01', '2026-03-01', '2026-11-02', '2025-12-31'] }, c2: { log: ['2026-12-01'] }, c3: {} };
    const settings = { hifz: { 1: 10, 2: 20, 114: 6, 113: 99 } };                                // 1 has 7 ayahs and 113 has 5: clamped like hifzTotal
    const ygoals = { p: { title: 'Pages', year: 2026, metric: 'pages', target: 2000, val: 3 }, k: { title: 'Khatma', year: 2026, metric: 'khatma', target: 2 },
      h: { title: 'Hifz', year: 2026, metric: 'hifz', target: 300 }, l: { title: 'Lessons', year: 2026, metric: 'lessons', target: 50 }, f: { title: 'Fasts', year: 2026, metric: 'fasts', target: 30 } };
    const snap = { days, courses, settings, ygoals }, by = r => Object.fromEntries(r.map(g => [g.id, g]));
    const r = by(D.goalProgress(snap, 2026, { ayahs: AYAHS }));
    ok(pages2026 >= 604, 'the fixture reaches one khatma');
    eq([r.p.value, r.k.value, r.h.value, r.l.value, r.f.value], [pages2026, Math.floor(pages2026 / 604), 7 + 20 + 6 + 5, 4, fasts2026]);
    ok(['p', 'k', 'h', 'l', 'f'].every(id => r[id].auto === true), 'automatic goals say so');
    eq(by(D.goalProgress(snap, 2025, { ayahs: AYAHS })), {}, 'no 2025 goals');
    eq(D.goalProgress({ days, ygoals: { p: { year: 2025, metric: 'pages', target: 1 }, f: { year: 2025, metric: 'fasts', target: 1 } } }, 2025).map(g => g.value), [50, 1], 'the year of the goal decides');
    eq(by(D.goalProgress(snap, 2026)).h.value, null, 'without the ayah table memorisation is unknown, never a wrong total');
    eq(by(D.goalProgress({ ygoals }, 2026, { ayahs: AYAHS })).p.value, 0, 'an old backup without days: 0 pages, like the app');
  });
  /* Regression (review of PR #15): the projection kept its own copy of the consumption rule and judged records without their
     item, so a video watched to the end was "started", an article scrolled through in seconds was "consumed" and a short fact
     seen whole was an "exposure". It must give exactly what Explore decides (HayatiExplore.libraryState), item types included. */
  await test('Exposure vs consumption: real items and the records the app writes for them, legacy records included', () => {
    const E = require('../../js/explore-engine.js'), t = ts('2026-12-06'), items = {};
    for (const f of fs.readdirSync(path.join(ROOT, 'content/packages')).sort()) JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages', f), 'utf8')).items.forEach(it => { items[it.id] = it; });
    const all = Object.values(items), pick = fn => all.find(fn);
    const short = it => String(it.body || '').split(/\n\n+/).length <= 1 && String(it.body || '').length <= 420;
    const art = pick(it => it.type === 'article' && it.estimatedDuration > 60), vid = pick(it => it.type === 'video' && (it.estimatedDuration || (it.video || {}).durationSeconds) > 10);
    const fShort = pick(it => it.type === 'fact' && short(it)), fLong = pick(it => it.type === 'fact' && !short(it)), quiz = pick(it => it.type === 'quiz'), card = pick(it => it.type === 'flashcard'), tf = pick(it => it.type === 'truefalse');
    ok(art && vid && fShort && fLong && quiz && card && tf, 'the content has every type this test needs');
    const est = art.estimatedDuration, dur = vid.estimatedDuration || vid.video.durationSeconds, base = { f: t, l: t, v: 1 };
    const hadith = { id: 'isl-hadith-15', type: 'hadith', category: 'islam' }; items[hadith.id] = hadith;  // the shape js/explore.js islHadith gives
    /* [id, record as js/explore.js writes it, expected] */
    const cases = [
      [art.id, Object.assign({ st: 'opened', t: 'x' }, base), 'explore-started'],                                   // opened: not consumed
      [art.id, Object.assign({ st: 'progress', p: 92, w: Math.floor(est * 0.1) }, base), 'explore-started'],       // scrolled to the end in seconds
      [art.id, Object.assign({ st: 'progress', p: 92, w: Math.ceil(est * 0.5), c: t, cv: 2 }, base), 'explore-consumed'],
      [art.id, Object.assign({ st: 'opened', c: t }, base), 'explore-started'],                                     // legacy: c written on opening
      [art.id, Object.assign({ st: 'done', p: 100, c: t, cv: 2 }, base), 'explore-consumed'],
      [vid.id, Object.assign({ st: 'started' }, base), 'explore-started'],
      [vid.id, Object.assign({ st: 'progress', w: Math.floor(dur * 0.3) }, base), 'explore-started'],
      [vid.id, Object.assign({ st: 'progress', w: Math.ceil(dur * 0.85), c: t, cv: 2 }, base), 'explore-consumed'], // watched to the end
      [fShort.id, Object.assign({ st: 'opened', c: t, cv: 2 }, base), 'explore-consumed'],
      [fShort.id, { st: 'seen', v: 0, f: t, l: t, c: t }, 'explore-consumed'],                                      // a whole card really seen
      [fShort.id, { st: 'seen', v: 0, f: t, l: t }, 'explore-consumed'],                                            // legacy sighting, before c was written
      [fShort.id, { st: 'seen', v: 0, f: t, l: t, e: 1 }, 'explore-exposure'],                                     // a Today preview
      [fLong.id, { st: 'seen', v: 0, f: t, l: t, c: t }, 'explore-exposure'],                                       // legacy c on a long fact: not trusted
      [fLong.id, Object.assign({ st: 'opened' }, base), 'explore-consumed'],
      [quiz.id, Object.assign({ st: 'opened' }, base), 'explore-started'],
      [quiz.id, Object.assign({ st: 'done', a: 1, c: t, cv: 2 }, base), 'explore-consumed'],
      [card.id, Object.assign({ st: 'started' }, base), 'explore-started'],                                         // a hint is not an answer
      [tf.id, Object.assign({ st: 'done', a: 0 }, base), 'explore-consumed'],                                       // a wrong answer is still an answer
      [hadith.id, { st: 'seen', v: 0, f: t, l: t }, 'explore-consumed'],
      ['gone-item', Object.assign({ st: 'opened', c: t, cv: 2 }, base), 'explore-consumed'],                        // item no longer in the content: c by 3.2 rules is trusted
      ['gone-item', Object.assign({ st: 'opened', c: t }, base), 'explore-started'],                                // legacy c alone is not
      ['gone-item', { st: 'seen', v: 0, f: t, l: t, c: t }, 'explore-consumed'],
      ['gone-item', { s: true, f: t, l: t }, null]                                                                   // saved only: nothing happened yet
    ];
    const lookup = id => items[id] || null;
    cases.forEach(([id, rec, want], i) => {
      const e = D.events({ library: { [id]: rec } }, { items: lookup }), got = e.length ? e[0].kind : null, label = `${i}: ${id} ${JSON.stringify(rec)}`;
      eq(got, want, label);
      eq(got, { consumed: 'explore-consumed', started: 'explore-started', exposure: 'explore-exposure' }[E.libraryState(rec, lookup(id))] || null, 'same as Explore: ' + label);
    });
    const lib = {}; cases.forEach(([id, rec], i) => { lib[id + '~' + i] = rec; });
    const f = D.dayFacts({ library: Object.fromEntries(cases.map(([id, rec], i) => [i + ':' + id, rec])) }, '2026-12-06', { items: id => lookup(id.split(':')[1]) });
    eq([f.exploreConsumed, f.exploreStarted, f.exploreExposures], [cases.filter(c => c[2] === 'explore-consumed').length, cases.filter(c => c[2] === 'explore-started').length, cases.filter(c => c[2] === 'explore-exposure').length], 'dayFacts reads with the items too');
  });
  await test('Populated fixture: the projection gives the numbers stored in the records, day by day', () => {
    const { populated } = require('../fixtures/populated'), TODAY = '2026-12-07', P = populated(TODAY);
    for (const k of Object.keys(P.days)) {
      const d = P.days[k], f = D.dayFacts(P, k), pr = Object.values(d.prayers || {});
      eq(f.quranPages, d.quran.read, k + ' pages'); eq(f.prayers, pr.length ? { recorded: pr.length, missed: pr.filter(x => x === 'missed').length } : null, k + ' prayers');
      eq(f.workout, d.workout ? { minutes: d.workout.min, name: d.workout.name } : null, k + ' workout');
      eq(f.tasksDone, Object.values(P.tasks).filter(t => t.status === 'done' && t.doneAt === k).length || null, k + ' tasks');
      eq(f.prioritiesDone, (d.top3 || []).filter(x => x.done).length || null, k + ' priorities');
    }
    const e = D.events(P), s = D.summarize(e);
    eq(s.recorded['quran-read'].total, Object.values(P.days).reduce((a, d) => a + d.quran.read, 0), 'pages in all');
    eq(s.planned['task-planned'].count, Object.values(P.tasks).filter(t => t.status !== 'done').length, 'open tasks are plans');
    eq(s.recorded.workout.count, Object.values(P.days).filter(d => d.workout).length);
    eq(e.filter(x => x.src === 'money'), [], 'the stored transactions are not events any more');
  });
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
