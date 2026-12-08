// Quran Journey B (js/quran-plan.js): the planner. Pure node tests, no browser. Synthetic data only.
// Covers exact coverage, large surahs, complete cycles, non-contiguous memorization, overlaps, partial completion, missed and
// rest days, confirmation-only advance, replanning without touching history, consolidation, feedback, planning by duration
// and time, impossible constraints, record cleaning and date boundaries.
const { test, eq, ok, summary } = require('./lib');
const Q = require('../../js/quran-core.js');
const P = require('../../js/quran-plan.js');

const D0 = '2026-12-07', ALL = [0, 1, 2, 3, 4, 5, 6];
const mk = (o, id = 'qp-t') => P.cleanPlan(Object.assign({ track: 'manzil', mem: Q.surah(2), unit: 'ayah', amount: 20, days: ALL, start: D0, repeat: false, at: 1 }, o), id);
const cx = o => Object.assign({ today: D0, sessions: [], inv: [] }, o);
/* a session record as the app would store it after confirming `done` */
const conf = (s, done, extra) => Q.cleanSession(Object.assign({ v: 1, kind: 'revise', status: 'planned', at: 1 }, s, { done }, extra || {}), s.id);
const fc = (p, c, o) => P.forecast(p, c || cx(), Object.assign({ days: 3700, limit: 5000 }, o));
const sa = g => Q.sa(g).join(':');
const label = set => set.map(([a, b]) => sa(a) + '-' + sa(b)).join(',');
/* the portions cover the set exactly, each ayah once */
const covers = (portions, set) => Q.equals(Q.union(...portions), set) && portions.reduce((n, r) => n + Q.count(r), 0) === Q.count(set);
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const wd = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay();

(async () => {
  await test('Large surahs: al-Baqarah at 20 ayahs a session gives 15 sessions, the last one 2:281-286; stable ids; deterministic; inputs never changed', () => {
    const p = freeze(mk({})), c = freeze(cx()), out = fc(p, c);
    eq(out.length, 15); ok(out.slice(0, 14).every(s => Q.count(s.ranges) === 20), 'sessions 1 to 14 hold 20 ayahs each');
    eq(label(out[14].ranges), '2:281-2:286'); eq(label(out[0].ranges), '2:1-2:20'); ok(covers(out.map(s => s.ranges), Q.surah(2)), 'every ayah once');
    eq(out.map(s => s.id).slice(0, 2), ['qp-t-20261207', 'qp-t-20261208']); eq(out[14].day, '2026-12-21');
    eq(JSON.stringify(fc(p, c)), JSON.stringify(out), 'the same input gives the same plan');
    const two = mk({ mem: Q.union(Q.surah(2), Q.range(3, 1, 3, 10)) });
    eq(label(fc(two)[14].ranges), '2:281-3:10', 'without a surah break the 15th session runs on into Al Imran');
    const brk = fc(mk({ mem: Q.union(Q.surah(2), Q.range(3, 1, 3, 10)), brk: true }));
    eq([brk.length, label(brk[14].ranges), label(brk[15].ranges)], [16, '2:281-2:286', '3:1-3:10'], 'with brk a portion ends with its surah');
    eq([P.sessionsFor(Q.surah(18), 'ayah', 5), P.sessionsFor(Q.surah(2), 'ayah', 20)], [22, 15], 'al-Kahf at 5 a day: 22 sessions');
  });

  await test('Exact coverage: every unit and both orders cover a mixed selection exactly, in whole units', () => {
    const sel = Q.select([{ t: 'juz', n: 30 }, { t: 'surah', n: 18 }, { t: 'pages', from: 1, to: 3 }, { t: 'hizb', n: 5 }, { t: 'rub', n: 100 }, { t: 'ayahs', s: 2, a: 255, a2: 257 }]);
    const cases = [['ayah', 7], ['page', 2], ['rub', 1], ['hizb', 1], ['juz', 1], ['surah', 1], ['cut', 1]];
    for (const order of ['forward', 'reverse']) for (const [unit, amount] of cases) {
      const out = fc(mk({ mem: sel, unit, amount, order, cuts: unit === 'cut' ? P.weeklyCuts() : undefined }));
      ok(covers(out.map(s => s.ranges), sel), `${unit} ${order}: covered exactly`);
      if (unit !== 'ayah') ok(out.every((s, i) => P.units(s.ranges, unit, P.weeklyCuts()) === amount || i === out.length - 1 || order === 'reverse'), `${unit} ${order}: whole units`);
    }
    const pg = fc(mk({ mem: sel, unit: 'page', amount: 2 }));
    ok(pg.slice(0, -1).every(s => P.units(s.ranges, 'page') === 2), 'two distinct pages a session, the last may hold fewer');
    eq(label(fc(mk({ mem: Q.juz(30), unit: 'surah', amount: 1, order: 'reverse' }))[0].ranges), '114:1-114:6', 'reverse starts at an-Nas');
  });

  await test('Complete Quran cycles: 30 juz sessions then the next cycle; the seven weekly portions; 5 juz a day finishes in 6 days', () => {
    const out = fc(mk({ mem: Q.all(), unit: 'juz', amount: 1, repeat: true }), cx(), { days: 61 });
    for (let k = 0; k < 30; k++) { eq(out[k].ranges, Q.juz(k + 1), 'juz ' + (k + 1)); eq(out[k].cyc, 1); }
    eq([out[30].ranges, out[30].cyc, out[60].cyc], [Q.juz(1), 2, 3]); ok(covers(out.slice(0, 30).map(s => s.ranges), Q.all()), 'cycle 1 is the whole Quran once');
    const wk = fc(mk({ mem: Q.all(), unit: 'cut', cuts: P.weeklyCuts(), amount: 1 }));
    eq(wk.map(s => label(s.ranges)), ['1:1-4:176', '5:1-9:129', '10:1-16:128', '17:1-25:77', '26:1-36:83', '37:1-49:18', '50:1-114:6'], 'fami bi-shawq');
    eq(fc(mk({ mem: Q.all(), unit: 'juz', amount: 5 })).length, 6, 'al-Qasim\'s perfecting phase: the Quran every six days');
    eq(P.qasimManzil(Q.select([{ t: 'juz', n: 30 }])), { unit: 'hizb', amount: 1, juz: 0.5 }, 'juz 30 held: half a juz a day');
    eq(P.qasimManzil(Q.range(29, 1, 114, 6)).juz, 1); eq(P.qasimManzil(Q.range(18, 1, 114, 6)).juz, 1.5); eq(P.qasimManzil(Q.range(9, 1, 114, 6)).juz, 2);
    eq(P.qasimManzil(Q.range(5, 1, 114, 6)).juz, 2.5); eq(P.qasimManzil(Q.all()).juz, 3); eq(P.qasimManzil(Q.surah(2)), null, 'not counted backwards from an-Nas');
    eq(P.qasimManzil(Q.range(28, 5, 114, 6)).juz, 1, 'a surah only partly held does not count as reached');
  });

  await test('Non-contiguous memorization: revision covers only the passages held; new memorization skips them', () => {
    const inv = Q.union(Q.range(2, 1, 2, 20), Q.range(2, 255, 2, 257), Q.surah(67), Q.range(78, 1, 80, 42));
    const m = mk({ mem: Q.all(), inv: true, unit: 'ayah', amount: 10 }), out = fc(m, cx({ inv }));
    ok(covers(out.map(s => s.ranges), inv), 'exactly the inventory'); eq(label(out[0].ranges), '2:1-2:10'); eq(label(out[2].ranges), '2:255-2:257,67:1-67:7', 'gaps are skipped, nothing unheld');
    const s = mk({ track: 'sabaq', mem: Q.surah(2), amount: 10 }), so = fc(s, cx({ inv }));
    ok(covers(so.map(x => x.ranges), Q.subtract(Q.surah(2), inv)), 'new memorization: the surah minus what is held');
    eq(P.check(s, cx({ inv })).warnings.find(w => w.code === 'held-excluded').n, 23);
    eq(P.check(mk({ mem: Q.juz(30) }), cx({ inv })).warnings.find(w => w.code === 'not-held').n, 564 - (40 + 46 + 42), 'revising passages not declared is flagged, not blocked');
  });

  await test('Several plans: overlaps are found and classed; the combined load adds up each day', () => {
    const a = mk({ track: 'sabaq', mem: Q.juz(30), unit: 'page', amount: 1 }, 'a'), b = mk({ mem: Q.juz(30), unit: 'page', amount: 4, repeat: true }, 'b');
    const c = mk({ mem: Q.union(Q.juz(29), Q.juz(30)), unit: 'juz', amount: 1, repeat: true }, 'c');
    const d = P.cleanPlan({ track: 'sabqi', unit: 'page', amount: 2, days: ALL, start: D0, gaps: [1, 1], queue: [{ r: Q.surah(78), since: D0 }] }, 'd');
    const ov = P.overlaps([a, b, c, d], []), kind = (x, y) => ov.find(o => [o.a, o.b].sort().join() === [x, y].sort().join());
    eq([kind('b', 'c').kind, kind('b', 'c').ayahs], ['same', Q.count(Q.juz(30))]); eq(kind('b', 'd').kind, 'intended'); eq(kind('a', 'b').kind, 'mixed');
    eq(P.overlaps([a, mk({ mem: Q.juz(1) }, 'e')], []), [], 'no overlap, nothing reported');
    const ld = P.load([a, b, d], cx(), { days: 3 });
    for (const e of ld) eq(e.ayahs, e.plans.reduce((n, x) => n + x.ayahs, 0), e.day + ': the sum of its sessions');
    eq(ld[0].plans.map(x => x.id).sort(), ['a', 'b']); eq(ld[1].plans.map(x => x.id).sort(), ['a', 'b', 'd'], 'the consolidation item is due the next day');
    ok(P.check(c, cx(), [a, b, d]).warnings.some(w => w.code === 'overlap-same' && w.with === 'b'), 'the same track twice is a warning the app makes the person accept');
  });

  await test('Partial completion: only confirmed ayahs count; the day continues where it stopped; the next day resumes the first unfinished ayah', () => {
    const p = mk({}), s0 = P.materialize(p, cx(), D0, { now: 5 });
    eq([s0.id, label(s0.ranges), s0.status, s0.plan, s0.kind, s0.cyc], ['qp-t-20261207', '2:1-2:20', 'planned', 'qp-t', 'revise', 1]);
    const part = conf(s0, Q.range(2, 1, 2, 12)); eq(part.status, 'partial');
    eq(P.materialize(p, cx({ sessions: [part] }), D0).id, s0.id, 'the open session is resumed, not doubled');
    eq(label(fc(p, cx({ sessions: [part] }))[1].ranges), '2:21-2:40', 'today: the rest of today\'s session is still today\'s');
    const next = fc(p, cx({ today: '2026-12-08', sessions: [part] }));
    eq(label(next[0].ranges), '2:13-2:32', 'the next day: from the first unfinished ayah, same amount');
    eq(P.status(p, cx({ today: '2026-12-08', sessions: [part] })).covered, 12);
  });

  await test('Missed and rest days: nothing moves without confirmation, nothing piles up; weekdays and days off are respected', () => {
    const p = mk({ days: [6, 0, 1, 2, 3], off: ['2026-12-23'] }), today = '2026-12-21';
    const out = fc(p, cx({ today }), { days: 14 });
    eq(label(out[0].ranges), '2:1-2:20', 'two weeks missed: still the first portion'); ok(out.every(s => Q.count(s.ranges) <= 20), 'never more than one portion a day');
    ok(out.every(s => [6, 0, 1, 2, 3].includes(wd(s.day))), 'only the chosen weekdays'); ok(!out.some(s => s.day === '2026-12-23'), 'the day off is skipped');
    let exp = 0; for (let d = D0; d < today; d = P.addDays(d, 1)) if ([6, 0, 1, 2, 3].includes(wd(d)) && d !== '2026-12-23') exp++;
    eq(P.status(p, cx({ today })).missed, exp, 'planned days without a confirmed passage, as a fact');
    eq([P.addDays('2026-12-31', 1), P.addDays('2028-02-28', 1), P.addDays('2100-02-28', 1), P.addDays('2027-01-01', -1), P.between('2028-02-01', '2028-03-01')],
      ['2027-01-01', '2028-02-29', '2100-03-01', '2026-12-31', 29]);
    ['2026-12-31', '2027-01-01', '2028-02-29', '2100-03-01', '2024-12-31'].forEach(d => eq(P.weekday(d), wd(d), d));
    eq(fc(mk({ start: '2026-12-30' }), cx({ today: '2026-12-30' }), { days: 3 }).map(s => s.day), ['2026-12-30', '2026-12-31', '2027-01-01'], 'across the year end');
    eq(fc(mk({ start: '2028-02-28' }), cx({ today: '2028-02-28' }), { days: 3 }).map(s => s.day), ['2028-02-28', '2028-02-29', '2028-03-01'], 'a leap day');
    eq(fc(mk({ start: '2026-12-10' }), cx(), { days: 5 })[0].day, '2026-12-10', 'nothing before the start date');
  });

  await test('Cycles advance only on confirmed completion, never with elapsed days; a completed cycle stays completed', () => {
    const p = mk({ mem: Q.select([{ t: 'surah', n: 112 }, { t: 'surah', n: 113 }, { t: 'surah', n: 114 }]), unit: 'surah', amount: 1, repeat: true });
    eq([P.status(p, cx({ today: '2027-03-01' })).cycle, P.status(p, cx({ today: '2027-03-01' })).remaining], [1, 15], 'months without a confirmed session: still cycle 1');
    const [x, y, z] = fc(p, cx()).map(s => Object.assign({ plan: p.id }, s)), done = [conf(x, x.ranges), conf(y, y.ranges)];
    eq(done.map(s => s.cyc), [1, 1]); eq(P.afterConfirm(p, cx({ sessions: done })), null, 'two of three: no advance');
    const all = done.concat([conf(z, z.ranges)]), up = P.afterConfirm(p, cx({ sessions: all }), 9);
    eq([up.cycle, up.l], [2, 9]); eq(P.progress(up, cx({ sessions: all })).covered, [], 'cycle 2 starts empty: cycle 1 sessions stay cycle 1');
    const grown = Object.assign({}, up, { mem: Q.union(up.mem, Q.surah(111)) });
    eq(P.progress(grown, cx({ sessions: all })).cycle, 2, 'adding material later does not reopen the completed cycle');
    eq(P.afterConfirm(mk({ mem: Q.surah(114), unit: 'surah', amount: 1 }), cx()), null, 'a single pass (repeat false) never counts cycles');
  });

  await test('Replanning: confirmed and past sessions are kept as they are; today\'s empty session is planned again; the preview says what changes', () => {
    const p = mk({ end: '2027-01-31' }), d1 = '2026-12-08', d2 = '2026-12-09';
    const s0 = conf({ id: 'qp-t-20261207', day: D0, ranges: Q.range(2, 1, 2, 20), plan: 'qp-t', cyc: 1 }, Q.range(2, 1, 2, 20));
    const s1 = conf({ id: 'qp-t-20261208', day: d1, ranges: Q.range(2, 21, 2, 40), plan: 'qp-t', cyc: 1 }, Q.range(2, 21, 2, 30));
    const s2 = conf({ id: 'qp-t-20261209', day: d2, ranges: Q.range(2, 31, 2, 50), plan: 'qp-t', cyc: 1 }, []);
    const sessions = freeze([s0, s1, s2]), before = JSON.stringify(sessions), c = cx({ today: d2, sessions });
    const pv = P.preview(p, Object.assign({}, p, { amount: 10 }), c);
    eq([pv.keep, pv.drop], [['qp-t-20261207', 'qp-t-20261208'], ['qp-t-20261209']]); eq(JSON.stringify(sessions), before, 'history untouched');
    eq([pv.before.sessions, pv.after.sessions, label(pv.after.first.ranges)], [13, 26, '2:31-2:40']); eq(pv.outside, 0);
    eq(P.preview(p, Object.assign({}, p, { mem: Q.range(2, 50, 2, 286) }), c).outside, 30, 'confirmed work outside the new material is reported (and kept)');
    eq(P.preview(p, Object.assign({}, p, { amount: 20 }), c).drop, [], 'the same portion: the session stays');
    eq(P.preview(p, Object.assign({}, p, { state: 'paused' }), c).drop, ['qp-t-20261209'], 'pausing removes only today\'s empty session');
    eq(P.preview(null, p, cx()).keep, [], 'a new plan has no history');
  });

  await test('Consolidation: each passage is reviewed on its schedule from its last confirmed review; missed days never pile up; partial reviews resume; it then graduates', () => {
    const q = P.cleanPlan({ track: 'sabqi', unit: 'ayah', amount: 10, days: ALL, start: D0, gaps: P.METHOD.sabqi.gaps,
      queue: [{ r: Q.range(2, 1, 2, 10), since: D0 }, { r: Q.range(2, 11, 2, 20), since: '2026-12-08' }] }, 'qs');
    eq(P.METHOD.sabqi.gaps, [1, 1, 1, 1, 1]); eq(P.gaps({ days: 30, every: 3 }), [3, 3, 3, 3, 3, 3, 3, 3, 3, 3]); eq(P.gaps({ days: 5 }), [1, 1, 1, 1, 1]);
    const out = fc(q, cx(), { days: 20 });
    eq(out.map(s => [s.day, label(s.ranges)]).slice(0, 3), [['2026-12-08', '2:1-2:10'], ['2026-12-09', '2:1-2:10'], ['2026-12-10', '2:11-2:20']],
      'the cap is 10 ayahs: one item a day, the one waiting longest first');
    eq(out.reduce((n, s) => n + s.items.length, 0), 10, 'five reviews each, then nothing more');
    const late = fc(q, cx({ today: '2026-12-20' }), { days: 3 });
    ok(late.every(s => Q.count(s.ranges) <= 10), 'ten days missed: still one item a day'); eq(late[0].items[0].n, 1, 'and still the first review');
    const h = { id: 'qs-20261208', day: '2026-12-08', ranges: Q.range(2, 1, 2, 10), plan: 'qs', kind: 'consolidate' };
    const half = conf(h, Q.range(2, 1, 2, 5)), st = P.progress(q, cx({ today: '2026-12-09', sessions: [half] })).items[0];
    eq([st.n, label(st.open)], [0, '2:6-2:10'], 'half a review is not a review; the rest is what is open');
    const rest = conf({ id: 'qs-20261209', day: '2026-12-09', ranges: Q.range(2, 6, 2, 10), plan: 'qs', kind: 'consolidate' }, Q.range(2, 6, 2, 10));
    const st2 = P.progress(q, cx({ today: '2026-12-10', sessions: [half, rest] })).items[0]; eq([st2.n, st2.last, st2.due], [1, '2026-12-09', '2026-12-10']);
    const five = Array.from({ length: 5 }, (_, k) => conf({ id: 'qs-' + k, day: P.addDays(D0, k + 1), ranges: Q.range(2, 1, 2, 10), plan: 'qs', kind: 'consolidate' }, Q.range(2, 1, 2, 10)));
    const fin = P.progress(q, cx({ today: '2026-12-13', sessions: five })).items[0]; eq([fin.n, fin.done, fin.due], [5, true, null]);
    eq(P.status(q, cx({ today: '2026-12-13', sessions: five })).open, 1, 'one item left in consolidation');
    const own = P.cleanPlan(Object.assign({}, q, { queue: [{ r: Q.surah(103), since: D0, g: [2, 5] }] }), 'qs'); eq(P.progress(own, cx()).items[0].due, '2026-12-09', 'an item can carry its own gaps');
  });

  await test('Feedback suggests extra consolidation only: no score, nothing applied by itself, nothing suggested twice', () => {
    const q = P.cleanPlan({ track: 'sabqi', unit: 'page', amount: 2, days: ALL, start: D0, gaps: [1, 1, 1], queue: [{ r: Q.surah(112), since: D0 }] }, 'qs');
    const ss = [conf({ id: 'a', day: D0, ranges: Q.surah(67), kind: 'new' }, Q.surah(67), { fb: 'again' }),
      conf({ id: 'b', day: D0, ranges: Q.surah(78), kind: 'revise' }, Q.range(78, 1, 78, 10), { fb: 'firm-up' }),
      conf({ id: 'c', day: D0, ranges: Q.surah(79), kind: 'revise' }, Q.surah(79), { fb: 'solid', marks: [{ r: Q.range(79, 5), tag: 'forgot' }, { r: Q.range(79, 6), tag: 'link' }] }),
      conf({ id: 'd', day: D0, ranges: Q.surah(112), kind: 'revise' }, Q.surah(112), { fb: 'again' })];
    const sg = P.suggest(cx({ sessions: ss }), q);
    eq(sg.map(s => [label(s.r), s.reason, s.g]), [['67:1-67:30', 'again', [1, 1, 1]], ['78:1-78:10', 'firm-up', [1, 2, 4]], ['79:5-79:5', 'forgot', [1, 2, 4]]]);
    ok(sg.every(s => Object.keys(s).sort().join() === 'day,g,r,reason,session'), 'only the passage, the reason and a schedule');
    eq(P.suggest(cx({ today: '2027-01-30', sessions: ss }), q), [], 'only recent feedback');
    const res = P.enqueue(q, sg.map(s => ({ r: s.r, since: s.day, g: s.g })), cx({ sessions: ss })), up = res.plan;
    eq([res.added, up.queue.length], [3, 4]); const again = P.enqueue(up, [{ r: Q.surah(67), since: D0 }], cx());
    eq([again.plan === up, again.waiting], [true, 1], 'already waiting: not added again');
    eq(q.queue.length, 1, 'enqueue returns a new plan');
  });

  await test('Planning by duration and by time: the smallest daily amount that fits; estimates are labelled; impossible and unrealistic plans are caught', () => {
    eq(P.byDuration(Q.surah(2), { unit: 'ayah', start: D0, end: '2026-12-21' }), { amount: 20, unit: 'ayah', sessions: 15, end: '2026-12-21', planned: 15 });
    const wk = P.byDuration(Q.juz(30), { unit: 'page', start: D0, end: '2027-01-03', days: [6, 0, 1, 2, 3] });
    ok(wk.sessions <= wk.planned && wk.amount === Math.ceil(P.units(Q.juz(30), 'page') / wk.planned), 'five days a week: ' + JSON.stringify(wk));
    eq([P.byDuration(Q.surah(2), { start: D0, end: '2026-12-01' }).error, P.byDuration(Q.surah(2), { start: D0, end: '2026-12-08', days: [5], off: [] }).error, P.byDuration([], { start: D0, end: D0 }).error],
      ['end-before-start', 'no-planned-days', 'no-material']);
    const r0 = P.byTime(30, 'manzil', cx(), Q.juz(30)); eq([r0.unit, r0.amount, r0.rate.basis, r0.rate.estimate], ['page', 10, 'default', true]);
    const timed = Array.from({ length: 5 }, (_, k) => conf({ id: 't' + k, day: D0, ranges: Q.page(600 - k), kind: 'revise' }, Q.page(600 - k), { min: 6 }));
    const r1 = P.byTime(30, 'manzil', cx({ sessions: timed })); eq([r1.rate.basis, r1.rate.min, r1.rate.n, r1.amount], ['personal', 6, 5, 5]);
    eq(P.byTime(30, 'manzil', cx({ sessions: timed.slice(0, 4) })).rate.basis, 'default', 'four timed sessions are not enough');
    const small = P.byTime(10, 'sabaq', cx(), Q.surah(2)); eq([small.unit, small.rate.basis], ['ayah', 'default']); ok(small.amount >= 1);
    const len = Array.from({ length: Q.TOTAL }, (_, i) => (i + 1 === Q.PAGE_START[1] ? 1000 : 10));
    ok(P.pages([[Q.PAGE_START[1], Q.PAGE_START[1]]], len) > P.pages([[Q.PAGE_START[1], Q.PAGE_START[1]]]), 'with ayah lengths a long ayah weighs more than its count');
    const codes = r => r.warnings.map(w => w.code);
    ok(codes(P.check(mk({ track: 'sabaq', mem: Q.juz(29), unit: 'page', amount: 3 }), cx())).includes('sabaq-over-max'), 'more than two new pages a day');
    ok(codes(P.check(mk({ mem: Q.all(), unit: 'juz', amount: 6 }), cx())).includes('manzil-over-max'), 'more than five juz of revision a day');
    ok(codes(P.check(mk({ mem: Q.all(), unit: 'juz', amount: 6 }), cx())).includes('heavy-day'), 'a heavy combined day');
    ok(codes(P.check(mk({ amount: 1, end: '2026-12-20' }), cx())).includes('end-not-met'), 'one ayah a day cannot finish al-Baqarah in two weeks');
    eq(P.check(mk({ track: 'sabaq', mem: Q.surah(1) }), cx({ inv: Q.surah(1) })).errors, [{ code: 'all-held' }]);
    eq(P.check(mk({ inv: true }), cx()).errors, [{ code: 'none-held' }]);
    eq(P.check(mk({ end: '2026-12-01', start: '2026-11-01' }), cx()).errors.map(e => e.code), ['end-passed']);
    eq(P.check(mk({ days: [5], end: '2026-12-10' }), cx()).errors.map(e => e.code), ['no-planned-days']);
    ok(codes(P.check(mk({ track: 'sabaq', mem: Q.all(), amount: 1 }), cx())).includes('very-long'), 'one ayah a day for the whole Quran');
  });

  await test('Plan records: hostile or broken input is cleaned or dropped; cleaning is stable', () => {
    const good = { track: 'manzil', mem: [[1, 7]], unit: 'page', amount: 1, days: [1, 1, 9, 3], start: D0 };
    const bad = [null, 'x', [], Object.assign({}, good, { track: 'x' }), Object.assign({}, good, { start: '2026-02-30' }), Object.assign({}, good, { start: '1800-01-01' }),
      Object.assign({}, good, { unit: 'line' }), Object.assign({}, good, { amount: 0 }), Object.assign({}, good, { amount: 1.5 }), Object.assign({}, good, { days: [7] }),
      Object.assign({}, good, { mem: [[0, 3]] }), Object.assign({}, good, { unit: 'cut' }), { track: 'sabqi', unit: 'page', amount: 1, days: [1], start: D0 }];
    eq(bad.map(r => P.cleanPlan(r, 'qp')), bad.map(() => null)); eq(P.cleanPlan(good, '../x'), null); eq(P.cleanPlan(good, 'a'.repeat(41)), null);
    const r = P.cleanPlan(Object.assign({}, good, { title: ' t '.repeat(60), off: Array.from({ length: 500 }, (_, i) => P.addDays(D0, i)).concat(['2026-02-31']), end: '2026-11-01',
      lite: { from: D0, to: '2026-12-01', amount: 1 }, extra: '<script>', __proto__: { polluted: 1 }, cycle: -1, repeat: 'no', inv: 1, rev: 0, min: 9999 }), 'qp');
    eq([r.days, r.title.length, r.off.length, r.end, r.lite, r.extra, r.cycle, r.repeat, r.inv, r.rev, r.min], [[1, 3], 79, 400, undefined, undefined, undefined, 1, undefined, undefined, 1, undefined], 'cut to 80, then trimmed');
    eq(P.cleanPlan(r, 'qp'), r, 'a cleaned plan cleans to itself'); eq(({}).polluted, undefined);
    const q = P.cleanPlan({ track: 'sabqi', unit: 'ayah', amount: 5, days: [0], start: D0, gaps: [1, 0, 400, 2], queue: [{ r: [[1, 3]], since: D0, g: ['x'] }, { r: [], since: D0 }, { r: [[4, 5]], since: 'x' }, 7] }, 'q');
    eq([q.gaps, q.queue, q.mem], [[1, 2], [{ r: [[1, 3]], since: D0 }], []]);
    eq(Q.cleanSession({ day: D0, kind: 'revise', ranges: [[1, 2]], cyc: 3 }, 's').cyc, 3); eq(Q.cleanSession({ day: D0, kind: 'revise', ranges: [[1, 2]], cyc: 0 }, 's').cyc, undefined);
  });

  await test('Pausing, lighter days, extra sessions and recovery: today\'s work across plans, revision first', () => {
    const s = mk({ track: 'sabaq', mem: Q.juz(30), unit: 'page', amount: 1, order: 'reverse' }, 'sb'), m = mk({ mem: Q.juz(29), unit: 'page', amount: 2, repeat: true }, 'mz');
    const q = P.cleanPlan({ track: 'sabqi', unit: 'page', amount: 2, days: ALL, start: D0, gaps: [1], queue: [{ r: Q.surah(103), since: '2026-12-06' }] }, 'qs');
    eq(P.day([s, m, q], cx()).map(x => x.track), ['sabqi', 'manzil', 'sabaq'], 'consolidation and revision before new memorization');
    const paused = Object.assign({}, s, { state: 'paused' });
    eq(P.day([paused, m, q], cx()).map(x => x.track), ['sabqi', 'manzil'], 'new memorization paused, the rest goes on');
    eq([fc(paused).length, P.materialize(paused, cx(), D0)], [0, null]);
    eq(P.day([m], cx(), '2026-12-09')[0].ranges, fc(m, cx(), { days: 3 })[2].ranges, 'a later day is simulated from today');
    const lite = P.materialize(m, cx(), D0, { amount: 1 }); eq(P.units(lite.ranges, 'page'), 1, 'a lighter day');
    const fin = conf(P.materialize(m, cx(), D0), P.materialize(m, cx(), D0).ranges);
    eq(P.materialize(m, cx({ sessions: [fin] }), D0), null, 'the day is done');
    const ex = P.materialize(m, cx({ sessions: [fin] }), D0, { extra: true }); eq([ex.id, Q.overlaps(ex.ranges, fin.ranges)], ['mz-20261207-2', false], 'an extra session takes the next portion');
    const wkend = mk({ days: [1, 2, 3, 4, 5] }), sun = '2026-12-13';
    eq([P.materialize(wkend, cx({ today: sun }), sun), label(P.materialize(wkend, cx({ today: sun }), sun, { force: true }).ranges)], [null, '2:1-2:20'], 'a day off only when asked');
    const late = mk({ end: '2026-12-21' }), c = cx({ today: '2026-12-14' });
    eq(P.recover(late, c, 'continue'), late); eq(P.recover(late, c, 'redistribute').amount, 30, 'never more than 1.5 times the amount');
    eq(P.recover(late, c, 'lighten', { days: 3 }).lite, { from: '2026-12-14', to: '2026-12-16', amount: 10 }); eq(P.recover(late, c, 'pause').state, 'paused');
    eq(P.recover(late, c, 'reschedule', { start: '2026-12-20' }).end, '2026-12-27', 'the end moves with the start');
    eq(P.recover(mk({ end: '2027-03-01' }), c, 'redistribute').amount, 20, 'enough time: the amount stays');
  });

  /* ---------- review of 085fbe8 (PR #23): the reported cases ---------- */
  await test('One allocation rule: an empty future session never takes today\'s passages; it is replanned; the next day resumes; cycle tags agree', () => {
    const p = mk({}), d1 = '2026-12-08';
    const fut = conf({ id: 'qp-t-20261208', day: d1, ranges: Q.range(2, 1, 2, 20), plan: 'qp-t', cyc: 1 }, []);
    const m = P.materialize(p, cx({ sessions: [fut] }), D0);
    eq([label(fc(p, cx({ sessions: [fut] }), { days: 1 })[0].ranges), label(m.ranges)], ['2:1-2:20', '2:1-2:20'], 'the forecast and the session made agree: the first unfinished ayah');
    eq(P.stale(p, cx({ sessions: [fut, m] }), { any: true }), ['qp-t-20261208'], 'the future session that would repeat today\'s passage is replanned');
    const t = P.materialize(p, cx({ sessions: [m] }), d1);
    eq([t.id, label(t.ranges), label(fc(p, cx({ sessions: [m] }), { days: 2 })[1].ranges)], ['qp-t-20261208', '2:21-2:40', '2:21-2:40'], 'a session made ahead is the forecast\'s');
    eq(P.stale(p, cx({ sessions: [m, t] }), { any: true }), [], 'sessions that agree are kept');
    const part = conf(m, Q.range(2, 1, 2, 12)), c2 = cx({ today: d1, sessions: [part, t] });
    eq(label(fc(p, c2, { days: 1 })[0].ranges), '2:13-2:32', 'the next day resumes at the first unfinished ayah');
    const t2 = P.materialize(p, c2, d1); eq([t2.id, label(t2.ranges), t2.at], [t.id, '2:13-2:32', t.at], 'the session made ahead is replanned on its day, same id');
    const mz = mk({ mem: Q.union(Q.surah(113), Q.surah(114)), unit: 'surah', amount: 1, repeat: true }, 'mz');
    const futA = conf({ id: 'mz-20261208', day: d1, ranges: Q.surah(113), plan: 'mz', cyc: 1 }, []);
    const a = P.materialize(mz, cx({ sessions: [futA] }), D0); eq([label(a.ranges), a.cyc], ['113:1-113:5', 1]);
    eq(P.stale(mz, cx({ sessions: [futA, a] }), { any: true }), ['mz-20261208']);
    const aDone = conf(a, a.ranges), b = P.materialize(mz, cx({ sessions: [aDone] }), d1); eq([label(b.ranges), b.cyc], ['114:1-114:6', 1]);
    const both = [aDone, conf(b, b.ranges)], up = P.afterConfirm(mz, cx({ today: d1, sessions: both }));
    const n = P.materialize(up, cx({ today: d1, sessions: both }), '2026-12-09'); eq([up.cycle, label(n.ranges), n.cyc], [2, '113:1-113:5', 2]);
    eq(fc(up, cx({ today: d1, sessions: both }), { days: 3 }).filter(s => !s.rec).map(s => [s.day, s.cyc]), [['2026-12-09', 2], ['2026-12-10', 2]], 'the forecast tags the same cycle');
  });

  await test('The consolidation queue never drops unfinished items: a full queue refuses explicitly; graduated items make room; an import is never cut short', () => {
    const items = Array.from({ length: 500 }, (_, k) => ({ r: [[k + 1, k + 1]], since: D0 }));
    const q = P.cleanPlan({ track: 'sabqi', unit: 'ayah', amount: 5, days: ALL, start: D0, gaps: [1], queue: items }, 'qs');
    const res = P.enqueue(q, [{ r: [[600, 600]], since: D0 }], cx());
    eq([res.added, res.full.length, res.plan.queue.length, res.plan.queue[0].r, res.plan === q], [0, 1, 500, [[1, 1]], true], 'the 501st is refused and returned; the first pending item stays');
    const done = conf({ id: 'qs-x', day: '2026-12-08', ranges: [[1, 3]], plan: 'qs', kind: 'consolidate' }, [[1, 3]]);
    const r2 = P.enqueue(q, [{ r: [[600, 600]], since: D0 }, { r: [[601, 601]], since: D0 }], cx({ today: '2026-12-08', sessions: [done] }));
    eq([r2.added, r2.pruned, r2.full.length, r2.plan.queue.length, r2.plan.queue[0].r, r2.plan.queue[499].r], [2, 2, 0, 500, [[3, 3]], [[601, 601]]], 'two graduated items, the oldest, make room');
    eq(P.cleanPlan(Object.assign({}, q, { queue: items.concat([{ r: [[700, 700]], since: D0 }]) }), 'qs'), null, '501 valid items: the plan is refused (counted on import), never cut to 500');
    eq(P.enqueue(q, [{ r: [[5, 5]], since: D0 }], cx()).waiting, 1, 'already waiting');
  });

  await test('Consolidation keeps to its amount and intervals: a large item is split over days; a partial review resumes within the amount; early and same-day practice is not a review', () => {
    const q = P.cleanPlan({ track: 'sabqi', unit: 'ayah', amount: 5, days: ALL, start: D0, gaps: [1, 2, 4], queue: [{ r: Q.range(2, 1, 2, 20), since: D0 }] }, 'qs');
    const f = fc(q, cx(), { days: 12 });
    eq(f.slice(0, 5).map(s => [s.day, label(s.ranges)]), [['2026-12-08', '2:1-2:5'], ['2026-12-09', '2:6-2:10'], ['2026-12-10', '2:11-2:15'], ['2026-12-11', '2:16-2:20'], ['2026-12-13', '2:1-2:5']],
      'five ayahs a day; the review completes on the fourth day; the next one is due two days later');
    ok(f.every(s => Q.count(s.ranges) <= 5), 'never more than the amount');
    eq(label(P.materialize(q, cx({ today: '2026-12-08' }), '2026-12-08').ranges), '2:1-2:5', 'the session made agrees');
    const part = conf({ id: 'qs-20261208', day: '2026-12-08', ranges: Q.range(2, 1, 2, 20), plan: 'qs', kind: 'consolidate' }, Q.range(2, 1, 2, 5));
    eq([label(P.materialize(q, cx({ today: '2026-12-09', sessions: [part] }), '2026-12-09').ranges), P.progress(q, cx({ sessions: [part] })).items[0].n], ['2:6-2:10', 0], 'five confirmed of twenty: the next five, not fifteen');
    const small = conf({ id: 'qs-20261208', day: '2026-12-08', ranges: Q.range(2, 1, 2, 3), plan: 'qs', kind: 'consolidate' }, Q.range(2, 1, 2, 1));
    eq(fc(q, cx({ today: '2026-12-08', sessions: [small] }), { days: 3 }).map(s => [s.day, label(s.ranges)]), [['2026-12-08', '2:1-2:3'], ['2026-12-09', '2:4-2:8'], ['2026-12-10', '2:9-2:13']],
      'an existing session counts for what it holds, not for the whole item');
    const q2 = P.cleanPlan({ track: 'sabqi', unit: 'page', amount: 5, days: ALL, start: D0, gaps: [1, 2, 4], queue: [{ r: Q.surah(103), since: D0 }] }, 'q2');
    const ses = (id, day) => conf({ id, day, ranges: Q.surah(103), plan: 'q2', kind: 'consolidate' }, Q.surah(103));
    const st = P.progress(q2, cx({ sessions: [ses('a', D0), ses('b', '2026-12-08'), ses('c', '2026-12-08')] })).items[0];
    eq([st.n, st.due, st.extra], [1, '2026-12-10', 2], 'the day it was queued and a second session that day are practice, not scheduled reviews');
    const spaced = P.progress(q2, cx({ sessions: [ses('a', '2026-12-08'), ses('b', '2026-12-09'), ses('c', '2026-12-10'), ses('d', '2026-12-14')] })).items[0];
    eq([spaced.n, spaced.done, spaced.extra], [3, true, 1], 'the review on Dec 9 was early; Dec 10 and Dec 14 keep the 2 and 4 day gaps');
    eq(fc(q, cx({ today: '2026-12-20' }), { days: 3 }).map(s => label(s.ranges)), ['2:1-2:5', '2:6-2:10', '2:11-2:15'], 'missed days: still five a day');
  });

  await test('Planning by duration: a target that no amount can meet is reported as not fitting, with the earliest end; normal targets unchanged', () => {
    const two = Q.union(Q.surah(113), Q.surah(114));
    eq(P.byDuration(two, { unit: 'ayah', start: '2026-12-08', end: '2026-12-08', brk: true }), { error: 'does-not-fit', amount: 6, unit: 'ayah', sessions: 2, planned: 1, end: '2026-12-09' },
      'one planned day, one session per surah: it does not fit');
    eq(P.byDuration(two, { unit: 'ayah', start: '2026-12-08', end: '2026-12-09', brk: true }), { amount: 6, unit: 'ayah', sessions: 2, end: '2026-12-09', planned: 2 });
    eq(P.byDuration(two, { unit: 'ayah', start: '2026-12-08', end: '2026-12-08' }), { amount: 11, unit: 'ayah', sessions: 1, end: '2026-12-08', planned: 1 }, 'without brk one session fits');
    const late = mk({ mem: two, brk: true, amount: 1, end: '2026-12-08' });
    eq(P.recover(late, cx({ today: '2026-12-08' }), 'redistribute').amount, 1, 'redistribution keeps the amount when nothing fits');
  });

  await test('A correction takes back cycle credit: a completed cycle reopens when a confirmed passage is taken back; inventory changes never reopen it; history stays', () => {
    const p = mk({ mem: Q.union(Q.surah(113), Q.surah(114)), unit: 'surah', amount: 1, repeat: true }), d1 = '2026-12-08';
    const a = conf({ id: 'qp-t-20261207', day: D0, ranges: Q.surah(113), plan: 'qp-t', cyc: 1 }, Q.surah(113));
    const b = conf({ id: 'qp-t-20261208', day: d1, ranges: Q.surah(114), plan: 'qp-t', cyc: 1 }, Q.surah(114));
    const up = P.afterConfirm(p, cx({ today: d1, sessions: [a, b] })); eq(up.cycle, 2);
    const b2 = conf(b, Q.range(114, 1, 114, 3)), c2 = cx({ today: d1, sessions: [a, b2] });
    const back = P.afterCorrect(up, c2, 1, Q.range(114, 4, 114, 6), 7);
    eq([back.cycle, back.l, label(P.progress(back, c2).remaining)], [1, 7, '114:4-114:6'], 'cycle 1 is open again for exactly what was taken back');
    eq(label(P.materialize(back, cx({ today: '2026-12-09', sessions: [a, b2] }), '2026-12-09').ranges), '114:4-114:6');
    const twice = conf({ id: 'qp-t-20261208-2', day: d1, ranges: Q.surah(114), plan: 'qp-t', cyc: 1 }, Q.surah(114));
    eq(P.afterCorrect(up, cx({ today: d1, sessions: [a, b2, twice] }), 1, Q.range(114, 4, 114, 6)), null, 'still confirmed by another session of the cycle: nothing reopens');
    eq(P.afterCorrect(up, c2, 2, Q.range(114, 4, 114, 6)), null, 'a correction in the current cycle: progress is derived, nothing stored changes');
    const pi = mk({ mem: Q.union(Q.surah(113), Q.surah(114)), inv: true, unit: 'surah', amount: 1, repeat: true });
    const ui = P.afterConfirm(pi, cx({ today: d1, sessions: [a, b], inv: pi.mem }));
    eq([ui.cycle, P.progress(ui, cx({ sessions: [a, b], inv: Q.surah(113) })).cycle], [2, 2], 'an inventory change later never reopens a cycle');
    const fix = conf({ id: 'qp-t-20261209', day: '2026-12-09', ranges: Q.range(114, 4, 114, 6), plan: 'qp-t', cyc: 1 }, Q.range(114, 4, 114, 6));
    eq(P.afterConfirm(back, cx({ today: '2026-12-09', sessions: [a, b2, fix] })).cycle, 2, 'confirmed again: the cycle completes again');
  });

  /* ---------- review of dd40a59 (PR #23): a lighter day ---------- */
  await test('A day\'s amount chosen on purpose is kept: the session records it; the forecast, stale, cleanup and a resume honour it; a moved portion is replanned at that amount; the next day is standard', () => {
    const p = mk({ track: 'sabaq', order: 'forward' }), d1 = '2026-12-08';
    const s = P.materialize(p, cx(), D0, { amount: 10, now: 5 });
    eq([s.id, label(s.ranges), s.amt], ['qp-t-20261207', '2:1-2:10', { n: 10, unit: 'ayah' }], 'a lighter day: 10 ayahs, and the session says so');
    eq(Q.cleanSession(s, s.id).amt, { n: 10, unit: 'ayah' }, 'the stored record keeps it');
    const c = cx({ sessions: [Q.cleanSession(s, s.id)] });
    eq([P.stale(p, c, { any: true }), P.tidy(p, c, { any: true, now: 9 })], [[], { drop: [], put: [] }], 'not stale: it holds what the plan gives that day at its amount');
    const f = fc(p, c, { days: 2 });
    eq([f[0].id, f[0].rec, label(f[0].ranges), f[1].rec, label(f[1].ranges)], [s.id, true, '2:1-2:10', false, '2:11-2:30'], 'the forecast shows the session; the next day is 20 again');
    eq([P.status(p, c).next.id, P.materialize(p, c, D0)], [s.id, c.sessions[0]], 'resumed without an amount: the same record, unchanged');
    const std = P.materialize(p, c, D0, { amount: 20, now: 6 });
    eq([std.id, label(std.ranges), std.amt, std.at], [s.id, '2:1-2:20', undefined, s.at], 'the plan\'s own amount chosen again: the override is cleared, same session');
    const heavy = P.materialize(p, c, D0, { amount: 30, now: 6 }); eq([heavy.id, label(heavy.ranges), heavy.amt.n], [s.id, '2:1-2:30', 30], 'a heavier day, same session');
    /* confirmed: it holds what it holds; the next day is the plan's amount */
    const done = conf(s, s.ranges, { kind: 'new' }), c2 = cx({ today: d1, sessions: [done] }), next = P.materialize(p, c2, d1);
    eq([done.status, done.amt, label(next.ranges), next.amt], ['done', { n: 10, unit: 'ayah' }, '2:11-2:30', undefined], 'after confirming, the next day is 20 from 2:11');
    /* an extra session on purpose, at its own amount, is kept by the cleanup */
    const ex = P.materialize(p, cx({ sessions: [done] }), D0, { extra: true, amount: 5, now: 7 });
    eq([ex.id, label(ex.ranges), ex.amt.n], ['qp-t-20261207-2', '2:11-2:15', 5], 'an extra session of 5 ayahs');
    eq(P.tidy(p, cx({ sessions: [done, ex] }), { any: true, now: 9 }), { drop: [], put: [] }, 'the cleanup keeps it');
    eq(label(P.materialize(p, cx({ sessions: [done] }), D0, { extra: true }).ranges), '2:11-2:30', 'an extra session without an amount: the plan\'s');
    /* the allocation moved under it (a correction of an earlier day): replanned at its amount under its id, never dropped */
    const y = conf({ id: 'qp-t-20261206', day: '2026-12-06', ranges: Q.range(2, 1, 2, 20), plan: 'qp-t', kind: 'new' }, Q.range(2, 1, 2, 20));
    const lt = P.materialize(p, cx({ sessions: [y] }), D0, { amount: 10, now: 5 }); eq(label(lt.ranges), '2:21-2:30');
    const yc = conf(y, Q.range(2, 1, 2, 15)), c3 = cx({ sessions: [yc, lt] }), t = P.tidy(p, c3, { any: true, now: 9 });
    eq([P.stale(p, c3, { any: true }), t.drop, t.put.map(r => [r.id, label(r.ranges), r.amt.n, r.at, r.l])], [[lt.id], [], [[lt.id, '2:16-2:25', 10, 5, 9]]], 'replanned at 10 ayahs from 2:16, same id');
    eq(label(fc(p, c3, { days: 1 })[0].ranges), '2:16-2:25', 'the forecast already uses its amount');
    const plain = Object.assign({}, lt); delete plain.amt;
    eq(P.tidy(p, cx({ sessions: [yc, plain] }), { any: true, now: 9 }), { drop: [lt.id], put: [] }, 'a plain proposal that moved is still removed');
    /* the override is in the plan's unit: after the plan changes unit it no longer applies */
    const pg = Object.assign({}, p, { unit: 'page', amount: 1 });
    eq(P.tidy(pg, c, { any: true, now: 9 }), { drop: [s.id], put: [] }, 'another unit: an ordinary proposal again');
    eq([Q.cleanSession(Object.assign({}, s, { amt: { n: 0, unit: 'ayah' } }), s.id).amt, Q.cleanSession(Object.assign({}, s, { amt: 10 }), s.id).amt], [undefined, undefined], 'a broken amount is dropped');
  });

  /* ---------- review of 5c587a8 (PR #23): an open extra session ---------- */
  await test('An open extra session is in the forecast: shown on its day, simulated as completed for the next day, resumed, never duplicated; for every track', () => {
    const p = mk({ track: 'sabaq', order: 'forward' }), d1 = '2026-12-08', kinds = { kind: 'new' };
    const s = P.materialize(p, cx(), D0, { amount: 10, now: 5 }), done = conf(s, s.ranges, kinds);
    const ex = Q.cleanSession(P.materialize(p, cx({ sessions: [done] }), D0, { extra: true, amount: 5, now: 6 }), 'qp-t-20261207-2');
    const c = cx({ sessions: [done, ex] }), f = fc(p, c, { days: 2 });
    eq(f.map(x => [x.id, x.rec, label(x.ranges), label(x.open || [])]), [['qp-t-20261207', true, '2:1-2:10', ''], [ex.id, true, '2:11-2:15', '2:11-2:15'], ['qp-t-20261208', false, '2:16-2:35', '']],
      'today: the finished session and the open extra; tomorrow starts after the extra, as if it were completed');
    eq([P.status(p, c).next.id, P.day([p], c).map(x => x.id), P.load([p], c, { days: 2 }).map(x => x.ayahs)], [ex.id, ['qp-t-20261207', ex.id], [5, 20]], 'status, day and load see it');
    eq([P.materialize(p, c, D0), P.materialize(p, c, D0, { extra: true }), P.tidy(p, c, { any: true, now: 9 })], [ex, ex, { drop: [], put: [] }], 'resumed, with or without extra: the same session; nothing to tidy');
    const ahead = P.materialize(p, cx({ sessions: [done, ex] }), d1);
    eq([ahead.id, label(ahead.ranges)], ['qp-t-20261208', '2:16-2:35'], 'a session made for tomorrow agrees with the forecast');
    const old = conf({ id: 'qp-t-20261208', day: d1, ranges: Q.range(2, 11, 2, 30), plan: 'qp-t', kind: 'new' }, []);
    eq(P.tidy(p, cx({ sessions: [done, ex, old] }), { any: true, now: 9 }).drop, [old.id], 'a session for tomorrow that would repeat the extra is removed');
    eq(fc(p, cx({ sessions: [done, conf(ex, ex.ranges, kinds)] }), { days: 2 }).map(x => label(x.ranges)), ['2:1-2:10', '2:11-2:15', '2:16-2:35'], 'confirmed: the same days, nothing counted twice');
    const plain = Q.cleanSession(P.materialize(p, cx({ sessions: [done] }), D0, { extra: true, now: 6 }), 'qp-t-20261207-2');
    eq(fc(p, cx({ sessions: [done, plain] }), { days: 2 }).map(x => label(x.ranges)), ['2:1-2:10', '2:11-2:30', '2:31-2:50'], 'an extra at the plan\'s amount');
    /* an extra that no longer holds the rule's portion and was not made at a chosen amount is not counted: the cleanup removes it */
    const moved = Object.assign({}, plain, { ranges: Q.range(2, 41, 2, 60) }), cm = cx({ sessions: [done, moved] });
    eq([fc(p, cm, { days: 2 }).map(x => label(x.ranges)), P.tidy(p, cm, { any: true, now: 9 }).drop], [['2:1-2:10', '2:11-2:30'], [moved.id]], 'a stale plain extra is not shown');
    /* revision: the extra takes the cycle it is in; the next day follows it */
    const mz = mk({ mem: Q.union(Q.surah(113), Q.surah(114)), unit: 'surah', amount: 1, repeat: true }, 'mz');
    const a = conf(P.materialize(mz, cx(), D0), Q.surah(113)), b = Q.cleanSession(P.materialize(mz, cx({ sessions: [a] }), D0, { extra: true, now: 6 }), 'mz-20261207-2');
    eq(fc(mz, cx({ sessions: [a, b] }), { days: 2 }).map(x => [x.id, label(x.ranges), x.cyc]), [['mz-20261207', '113:1-113:5', 1], [b.id, '114:1-114:6', 1], ['mz-20261208', '113:1-113:5', 2]], 'the extra finishes cycle 1; tomorrow starts cycle 2');
    eq([label(P.materialize(mz, cx({ sessions: [a, b] }), d1).ranges), P.materialize(mz, cx({ sessions: [a, b] }), d1).cyc], ['113:1-113:5', 2]);
    /* consolidation: the extra takes the next part of what is due, within the amount */
    const q = P.cleanPlan({ track: 'sabqi', unit: 'ayah', amount: 5, days: ALL, start: D0, gaps: [1, 1], queue: [{ r: Q.range(2, 1, 2, 20), since: '2026-12-06' }] }, 'qs');
    const q1 = conf(P.materialize(q, cx(), D0), Q.range(2, 1, 2, 5), { kind: 'consolidate' }), q2 = Q.cleanSession(P.materialize(q, cx({ sessions: [q1] }), D0, { extra: true, now: 6 }), 'qs-20261207-2');
    const fq = fc(q, cx({ sessions: [q1, q2] }), { days: 2 });
    eq([label(q2.ranges), fq.map(x => [x.id, label(x.ranges)])], ['2:6-2:10', [['qs-20261207', '2:1-2:5'], [q2.id, '2:6-2:10'], ['qs-20261208', '2:11-2:15']]], 'the extra and the next day continue the item');
    eq(label(P.materialize(q, cx({ sessions: [q1, q2] }), d1).ranges), '2:11-2:15');
  });

  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})();
