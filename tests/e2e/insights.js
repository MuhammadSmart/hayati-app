// Phase 3B dashboards: the shared aggregation layer and the local insight engine (js/insights-engine.js), the chart builders
// (js/charts.js), and the Insights mode of «عباداتي» and «رياضتي» in the browser (js/insights.js, css/insights.css).
// Synthetic data only (tests/fixtures/insights.js and the small snapshots below).
const { serve, launch, settle, test, eq, ok, summary, unfold } = require('./lib');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..');
const D = require('../../js/projections.js'), K = require('../../js/insights-engine.js'), C = require('../../js/charts.js');
const F = require('../fixtures/insights.js');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TODAY = '2026-12-07', NOW = new Date('2026-12-07T15:30:00Z'); // 17:30 Cairo on a Monday: Fajr to Maghrib have started, Isha has not
const add = F.add, PERF = ['mosque', 'ontime', 'late'];
const snap = (days, settings = {}) => ({ schemaVersion: 2, settings: Object.assign({ quranGoal: 4, gymGoal: 3 }, settings), days, ygoals: {} });
const W = (s, o = {}) => K.worship(s, Object.assign({ kind: 'week', today: TODAY, passedToday: ['fajr', 'dhuhr', 'asr', 'maghrib'] }, o));
const Fi = (s, o = {}) => K.fitness(s, Object.assign({ kind: 'week', today: TODAY }, o));
const keysOf = o => { const out = []; const walk = x => { if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.push(k); walk(v); } }; walk(o); return out; };
const wk = (name = 'Push', extra = {}) => ({ workout: Object.assign({ name, ex: [{ n: name }] }, extra) }); // a quick-logged workout: its type, no sets

/* the numbers a fact may contain, straight from the model it was written from */
function allowed(id, m) {
  const p = m.period, out = [], q = m.quran, pr = m.prayers;
  if (p.kind === 'week') out.push(+p.start.slice(8)); if (p.kind === 'year') out.push(+p.start.slice(0, 4));
  const dayN = k => +k.slice(8);
  ({
    'prayers': () => out.push(pr.performed), 'prayers-five': () => out.push(pr.allFive), 'prayers-one': () => out.push(...Object.values(pr.by).map(x => x.performed)),
    'quran-small': () => out.push(q.today), 'quran-up': () => out.push(q.compare.diff), 'quran-total': () => out.push(q.total), 'quran-goal': () => out.push(q.goal, q.goalDays), 'quran-goal-varied': () => out.push(q.goalDays),
    'quran-best': () => out.push(q.best.pages, dayN(q.best.date)), 'adhkar': () => out.push(m.adhkar.anyDays), 'adhkar-both': () => out.push(m.adhkar.bothDays),
    'adhkar-one': () => out.push(m.adhkar.morningDays, m.adhkar.eveningDays),
    'gain': () => out.push(m.gain.diff, m.gain.from, m.gain.to), 'gain-ex': () => out.push(m.progression.delta.diff, m.progression.delta.from, m.progression.delta.to),
    'workouts-up': () => out.push(m.compare.diff), 'goal': () => out.push(m.goal.done, m.goal.perWeek), 'workouts': () => out.push(m.workouts), 'rest': () => out.push(m.rest), 'rest-cal': () => out.push(m.rest),
    'weeks': () => out.push(m.goal.weeksReached, m.goal.perWeek), 'minutes': () => out.push(m.minutes.total, m.minutes.known), 'pb': () => out.push(m.progression.pb.top.value, dayN(m.progression.pb.top.date)),
    'pb-new': () => out.push(m.pbs[0].value, dayN(m.pbs[0].date)),
    'type': () => out.push(m.types[0].count, m.workouts)
  }[id] || (() => { throw new Error('unknown fact ' + id); }))();
  return out;
}

(async () => {
  // ---------- periods and comparison windows ----------
  await test('Periods: weeks run Saturday to Friday, months and years are calendar ones, each with its status and the last day so far', () => {
    const w = K.period('week', TODAY, TODAY); eq([w.start, w.end, w.days.length, w.status, w.last], ['2026-12-05', '2026-12-11', 7, 'incomplete', TODAY]);
    const m = K.period('month', '2026-02-10', TODAY); eq([m.start, m.end, m.days.length, m.status, m.last], ['2026-02-01', '2026-02-28', 28, 'complete', '2026-02-28']);
    const y = K.period('year', TODAY, TODAY); eq([y.buckets.length, y.buckets[1].key, y.buckets[1].days.length, y.buckets[11].end], [12, '2026-02', 28, '2026-12-31']);
    const f = K.period('week', '2026-12-14', TODAY); eq([f.status, f.last], ['future', null]);
    eq(K.period('month', '2028-02-03', '2028-03-01').days.length, 29, 'a leap February');
    eq(K.period('week', '2027-01-01', '2027-01-05').start, '2026-12-26', 'the week that crosses the year');
    eq([K.shift('month', '2026-03-31', -1), K.shift('week', '2026-12-09', -1), K.shift('year', TODAY, 1)], ['2026-02-01', '2026-11-28', '2027-01-01']);
  });
  await test('Periods: never stepping into the future, never further back than the period of the first record', () => {
    ok(!K.canStep('week', TODAY, 1, TODAY, '2026-01-01'), 'next week is the future'); ok(K.canStep('week', '2026-11-28', 1, TODAY, '2026-01-01'), 'from last week to this one');
    ok(K.canStep('month', TODAY, -1, TODAY, '2026-11-15'), 'November holds the first record'); ok(!K.canStep('month', TODAY, -1, TODAY, '2026-12-02'), 'nothing before December');
    ok(!K.canStep('week', TODAY, -1, TODAY, null), 'no records, no history to walk');
  });
  await test('Comparisons: the same calendar window of the previous period, cut to its length; a finished period against the whole one before', () => {
    eq(K.windows(K.period('week', TODAY, TODAY)), { partial: true, cur: { start: '2026-12-05', end: TODAY }, prev: { start: '2026-11-28', end: '2026-11-30' } });
    eq(K.windows(K.period('month', '2026-03-31', '2026-03-31')).prev, { start: '2026-02-01', end: '2026-02-28' }, 'the 31st against the end of February');
    eq(K.windows(K.period('year', TODAY, TODAY)).prev, { start: '2025-01-01', end: '2025-12-07' });
    eq(K.windows(K.period('week', '2026-11-28', TODAY)), { partial: false, cur: { start: '2026-11-28', end: '2026-12-04' }, prev: { start: '2026-11-21', end: '2026-11-27' } });
    eq(K.windows(K.period('week', '2026-12-14', TODAY)), null, 'a future period has nothing to compare');
    eq(K.compare(5, 7, true).dir, 'down'); eq(K.compare(5, 7, false), { valid: false });
  });

  // ---------- worship ----------
  await test('Prayers: a recorded "missed" is a record, an unrecorded prayer is unknown, later prayers are still to come, days before the first record have no history', () => {
    const s = snap({ '2026-12-05': { prayers: { fajr: 'mosque', dhuhr: 'ontime', asr: 'late', maghrib: 'missed' } }, '2026-12-06': { prayers: { fajr: 'ontime', dhuhr: 'ontime', asr: 'ontime', maghrib: 'ontime', isha: 'ontime' } }, [TODAY]: { prayers: { fajr: 'ontime' } } });
    const m = W(s);
    eq(m.prayers.days[0].cells, ['mosque', 'ontime', 'late', 'missed', 'none'], 'Saturday: Isha not recorded is unknown, not missed');
    eq(m.prayers.days[2].cells, ['ontime', 'none', 'none', 'none', 'future'], 'Monday 17:30: Isha has not started');
    eq(m.prayers.days[3].cells, Array(5).fill('future'));
    eq([m.prayers.recorded, m.prayers.performed, m.prayers.missed, m.prayers.mosque, m.prayers.allFive, m.prayers.none], [10, 9, 1, 1, 1, 4], 'recorded = prayed + recorded missed');
    eq(m.prayers.by.maghrib, { recorded: 2, performed: 1, mosque: 0, ontime: 1, late: 0, missed: 1, none: 1, future: 4 });
    ok(W(s, { anchor: '2026-11-30' }).prayers.days.every(d => d.cells.every(c => c === 'before')), 'the week before the first record');
    ok(!keysOf(m).some(k => /percent|score|^rate|streak/i.test(k)), 'no score, rate or percentage in the model');
  });
  await test('Quran: a day stored as 0 pages is zero, a day without a Quran record is unknown; totals, goal days, the fullest day, revision and memorisation', () => {
    const q = W(snap({ '2026-12-05': { quran: { read: 5 } }, '2026-12-06': { quran: { read: 0 } }, [TODAY]: { quran: { read: 2, rev: 3, newA: 4 } } })).quran;
    eq(q.days.slice(0, 4).map(d => [d.pages, d.state]), [[5, 'rec'], [0, 'zero'], [2, 'rec'], [null, 'future']]);
    eq([q.total, q.recordedDays, q.activeDays, q.zeroDays, q.goal, q.goalDays, q.best, q.today, q.memorised, q.revision], [7, 3, 2, 1, 4, 1, { date: '2026-12-05', pages: 5 }, 2, 4, 3]);
    eq(W(snap({ '2026-12-05': { quran: { read: 5 } }, [TODAY]: { prayers: { fajr: 'ontime' } } })).quran.days[1].state, 'none', 'Sunday: no record, not zero');
  });
  await test('Quran comparison: only when both windows hold reading records and history covers the previous window; a decrease is never a message', () => {
    const m = W(snap({ '2026-11-28': { quran: { read: 2 } }, '2026-12-05': { quran: { read: 3 } }, '2026-12-06': { quran: { read: 3 } } }));
    eq([m.quran.compare.valid, m.quran.compare.cur, m.quran.compare.prev, m.quran.compare.diff, m.quran.compare.dir], [true, 6, 2, 4, 'up']);
    ok(K.insights(m).hero.some(h => h.id === 'quran-up' && /\b4 pages\b/.test(h.en)), 'the increase is stated with its number');
    const d = W(snap({ '2026-11-28': { quran: { read: 9 } }, '2026-12-05': { quran: { read: 3 } } })); eq(d.quran.compare.dir, 'down');
    ok(!K.insights(d).hero.some(h => /quran-up/.test(h.id) || /\bmore\b|أكتر|زيادة/.test(h.en + h.ar)), 'nothing said about the decrease');
    eq(W(snap({ '2026-11-30': { quran: { read: 2 } }, '2026-12-05': { quran: { read: 3 } } })).quran.compare.valid, false, 'records start inside the previous window');
    eq(W(snap({ '2026-11-20': { quran: { read: 2 } }, '2026-12-05': { quran: { read: 3 } } })).quran.compare.valid, false, 'nothing read in the previous Saturday to Monday');
  });
  await test('Quran goals: the year goals and the reading place come from the shared calculations, not a second one', () => {
    const s = F.rich(TODAY), m = W(s, { ayahs: null });
    eq(m.goals, D.goalProgress(s, 2026, { ayahs: null }).filter(g => ['pages', 'khatma', 'hifz'].includes(g.metric)));
    ok(m.goals.find(g => g.metric === 'pages').value > 0); eq(m.khatma, { page: 212, khatmas: 1 });
  });
  await test('Adhkar: morning and evening days counted apart and together, and no streak anywhere', () => {
    const m = W(snap({ '2026-12-05': { adhkar: { morning: true, evening: true } }, '2026-12-06': { adhkar: { morning: true } }, [TODAY]: { adhkar: { evening: true, sleep: true } } }));
    eq([m.adhkar.morningDays, m.adhkar.eveningDays, m.adhkar.bothDays, m.adhkar.anyDays, m.adhkar.sleepDays], [2, 2, 1, 3, 1]);
    ok(!keysOf(m).some(k => /streak/i.test(k)));
  });
  await test('Exact totals against an independent count of the synthetic records, for the week, the month and the year', () => {
    const s = F.rich(TODAY), days = s.days;
    for (const kind of ['week', 'month', 'year']) {
      const p = K.period(kind, TODAY, TODAY), ks = Object.keys(days).filter(k => k >= p.start && k <= p.end && k <= TODAY), m = W(s, { kind }), f = Fi(s, { kind });
      const perf = ks.reduce((a, k) => a + Object.values(days[k].prayers || {}).filter(v => PERF.includes(v)).length, 0);
      const qk = ks.filter(k => days[k].quran && typeof days[k].quran.read === 'number'), pages = qk.reduce((a, k) => a + days[k].quran.read, 0);
      const w = ks.filter(k => days[k].workout && days[k].workout.ex && days[k].workout.ex.length), rest = ks.filter(k => days[k].rest === true && !w.includes(k)), mins = w.filter(k => days[k].workout.min > 0);
      eq([m.prayers.performed, m.quran.total, m.quran.recordedDays, f.workouts, f.rest, f.minutes.total, f.minutes.known, f.minutes.of],
        [perf, pages, qk.length, w.length, rest.length, mins.reduce((a, k) => a + days[k].workout.min, 0), mins.length, w.length], kind);
      if (kind === 'year') { eq(m.prayers.months.reduce((a, x) => a + x.performed, 0), perf, 'the months add up to the year'); eq(f.months.reduce((a, x) => a + x.workouts, 0), w.length); eq(m.quran.months.reduce((a, x) => a + x.pages, 0), pages); }
    }
  });

  // ---------- fitness ----------
  await test('No double counting: a workout and a rest mark on one day count once, as a workout; one exercise typed twice in a day is one session', () => {
    const s = snap({ '2026-12-05': { workout: { name: 'Push', min: 40, ex: [{ n: 'Bench press', s: [[50, 8]] }, { n: 'Bench press ', s: [[55, 6]] }] }, rest: true } });
    const f = Fi(s); eq([f.workouts, f.rest, f.days[0].state, f.days[0].alsoRest], [1, 0, 'workout', true]);
    const ses = D.exerciseSessions(s); eq(ses.length, 1); eq(ses[0].sets, [{ kg: 50, reps: 8 }, { kg: 55, reps: 6 }]);
    eq([f.progression.points[0].top, f.progression.points[0].volume, f.progression.points[0].sets], [55, 50 * 8 + 55 * 6, 2]);
  });
  await test('Exercise progress: one series per exact name, kilograms kept to 0.01, a point only on a real session, bodyweight work in reps and sets only', () => {
    const s = snap({
      '2026-11-28': { workout: { name: 'Push', ex: [{ n: 'Bench press', s: [[60, 8], [60, 6]] }, { n: 'Pull-up', s: [[0, 8], [0, 6]] }] } },
      '2026-12-01': { workout: { name: 'Push', ex: [{ n: 'bench press', s: [[100, 1]] }] } },
      '2026-12-05': { workout: { name: 'Push', ex: [{ n: 'Bench press', s: [[62.456, 8], [60, 0], ['x', 5], [0, 0]] }, { n: 'Pull-up', s: [[0, 9]] }] } } });
    const f = Fi(s, { kind: 'month', ex: 'Bench press', metric: 'top' }), pg = f.progression;
    eq(pg.points.map(x => [x.date, x.top, x.sets, x.reps, x.volume]), [['2026-12-05', 62.46, 3, 13, 499.68]], 'December only; the lowercase name is another series');
    eq(pg.delta, { from: 60, to: 62.46, diff: 2.46, fromDate: '2026-11-28', toDate: '2026-12-05' }); eq(pg.pb.top, { value: 62.46, date: '2026-12-05' });
    ok(f.exercises.some(e => e.name === 'bench press') && f.exercises.some(e => e.name === 'Bench press'));
    const b = Fi(s, { kind: 'month', ex: 'Pull-up', metric: 'top' }).progression;
    eq([b.metrics, b.metric, b.pb.top, b.pb.reps, b.points[0].top, b.points[0].volume], [['reps', 'sets'], 'reps', null, { value: 9, kg: 0, date: '2026-12-05' }, null, null]);
    eq(Fi(snap({ '2026-12-05': wk() })).progression, null, 'a quick-logged workout has no sets, so no progress line');
  });
  await test('Personal bests: the date a weight was first reached; for reps, the heavier set wins a tie', () => {
    const s = snap({ '2026-11-21': { workout: { name: 'Legs', ex: [{ n: 'Squat', s: [[80, 6]] }] } }, '2026-11-28': { workout: { name: 'Legs', ex: [{ n: 'Squat', s: [[80, 5], [90, 6]] }] } }, '2026-12-05': { workout: { name: 'Legs', ex: [{ n: 'Squat', s: [[90, 4]] }] } } });
    const pb = Fi(s, { kind: 'year' }).progression.pb; eq(pb.top, { value: 90, date: '2026-11-28' }); eq(pb.reps, { value: 6, kg: 90, date: '2026-11-28' });
  });
  await test('Duration: only what was typed; a workout without minutes adds nothing and is reported as not recorded', () => {
    const f = Fi(snap({ '2026-12-05': wk('Push', { min: 45 }), '2026-12-06': wk('Legs') }));
    eq(f.minutes, { total: 45, known: 1, of: 2 }); eq(f.days[1].minutes, null);
    eq(f.types.map(t => [t.key, t.count, t.minutes, t.known]), [['Push', 1, 45, 1], ['Legs', 1, 0, 0]]);
  });
  await test('Weekly goal: progress this week, and whole Saturday-to-Friday weeks that reached it, counted only from the first record', () => {
    const days = {}; ['2026-11-07', '2026-11-09', '2026-11-11', '2026-11-14', '2026-11-16', '2026-12-05', '2026-12-06'].forEach(k => { days[k] = wk(); });
    const s = snap(days, { gymGoal: 3 }); eq(Fi(s).goal, { perWeek: 3, done: 2, weeksReached: 0, weeksWhole: 0 });
    const m = Fi(s, { kind: 'month', anchor: '2026-11-15' }); eq([m.goal.weeksReached, m.goal.weeksWhole], [1, 3]);
  });
  await test('Rest days: an explicit rest is a state of its own, said plainly as part of training; a day with nothing recorded is not rest', () => {
    const f = Fi(snap({ '2026-12-04': wk(), '2026-12-05': { rest: true }, [TODAY]: { rest: true } }));
    eq(f.days.slice(0, 3).map(d => d.state), ['rest', 'none', 'rest']); eq([f.workouts, f.rest], [0, 2]);
    const ins = K.insights(f); ok(ins.sections.calendar && ins.sections.calendar.id === 'rest-cal' && /\b2 rest days\b/.test(ins.sections.calendar.en), JSON.stringify(ins.sections.calendar));
    eq(ins.encourage, null, 'a week with records gets no general encouragement (information value rule)');
    const d = Fi(snap({ '2026-11-28': wk(), '2026-11-29': wk(), '2026-12-05': wk() })); eq(d.compare.dir, 'down'); ok(!K.insights(d).hero.some(h => h.id === 'workouts-up'), 'fewer workouts: nothing said');
  });

  // ---------- insight engine ----------
  await test('Insights: every number in a fact is a number of the model, over many weeks, months and the year, in both languages', () => {
    const s = F.rich(TODAY); let n = 0; const ids = new Set();
    for (const kind of ['week', 'month', 'year']) for (let i = 0; i < (kind === 'week' ? 15 : kind === 'month' ? 4 : 1); i++) {
      const anchor = K.shift(kind, TODAY, -i);
      for (const m of [W(s, { kind, anchor }), Fi(s, { kind, anchor })]) {
        const ins = K.insights(m), facts = [...ins.hero, ...Object.values(ins.sections)].filter(x => x && x.type === 'fact');
        ok(ins.hero.length <= 2, 'two facts at most in the hero');
        for (const x of facts) { n++; ids.add(x.id); ok(x.ar && x.en, 'both languages: ' + x.id);
          const want = allowed(x.id, m), got = (x.en.match(/\d+(?:[.,]\d+)*/g) || []).map(t => +t.replace(/,/g, ''));
          ok(got.every(v => want.includes(v)), `${m.area} ${kind} ${anchor} ${x.id}: "${x.en}", allowed ${want}`); }
        [ins.encourage, ins.sections.quranEnc, ins.sections.restEnc, ins.sections.progressEnc].filter(Boolean).forEach(e => { eq(e.type, 'encourage'); ok(!/\d/.test(e.en + e.ar), 'encouragement carries no numbers: ' + e.en); });
      }
    }
    ok(n > 60 && ids.size >= 10, `facts checked: ${n}, kinds: ${[...ids].join(',')}`);
  });
  await test('Insights: the same records give the same words, and a period with records carries no general encouragement', () => {
    const s = F.rich(TODAY); eq(K.insights(W(s, { kind: 'month' })), K.insights(W(JSON.parse(JSON.stringify(s)), { kind: 'month' })));
    const seen = []; for (let i = 0; i < 14; i++) { const e = K.insights(W(s, { anchor: K.shift('week', TODAY, -i) })).encourage; if (e) seen.push(e.en); }
    eq(seen, [], 'fourteen weeks of records, no encouragement line: ' + seen.join(' | '));
  });
  await test('Insights: a first record, a return after a gap, limited history and an empty period are told apart, and only the empty period speaks', () => {
    eq([K.insights(W(F.firstDay(TODAY))).situation, K.insights(Fi(F.firstDay(TODAY))).situation], ['first', 'first']);
    const back = F.rich(TODAY); for (let i = 1; i <= 9; i++) delete back.days[add(TODAY, -i)]; back.days[TODAY].workout = { name: 'Push', ex: [{ n: 'Push' }] };
    const wb = W(back); eq([wb.returning && wb.returning.gap, K.insights(wb).situation, K.insights(Fi(back)).situation], [9, 'back', 'back']);
    const stale = F.rich(TODAY); for (let i = 0; i <= 9; i++) delete stale.days[add(TODAY, -i)];
    const ws = W(stale); ok(ws.empty); eq([K.insights(ws).encourage.id, K.insights(ws).hero], ['empty', []]);
    eq([K.insights(W(snap({ '2026-11-25': { quran: { read: 3 } }, '2026-12-01': { quran: { read: 1 } } }), { anchor: '2026-12-01' })).situation,
      K.insights(W(F.firstDay(TODAY))).encourage], ['limited', null]);
  });
  await test('Wording: no guilt, streaks, scores, health or faith claims, no comparison with other people, in any message', () => {
    const BAD = /streak|lost|fail|should|must|behind|lazy|guilt|score|percent|health|burn|calorie|faith|reward|other people|سلسلة|خسرت|فشل|لازم|قصّرت|كسل|إيمان|أجر|ثواب|صحت|جسمك|حرق|غيرك|الناس|نسبة/i;
    const t2 = { ar: 'س', en: 's' }, sample = { pages: t2, when: t2, num: '3', diff: t2, prev: t2, goal: t2, days: t2, day: t2, n: t2, prayer: t2, set: t2, ex: 'X', from: t2, to: t2, min: t2, of: t2, v: t2, type: t2, inc: t2, exp: t2, net: t2, amt: t2, tot: t2, cat: t2, pct: '3', name: 'X', left: t2, saved: t2, target: t2, title: 'X', c: t2 };
    let n = 0; for (const [k, list] of Object.entries(K.LIB)) list.forEach((x, i) => { n++; const t = typeof x === 'function' ? x(sample) : x; ok(!BAD.test(t.ar + ' ' + t.en), `${k}[${i}]: ${t.ar} / ${t.en}`); });
    ok(n > 40, 'messages checked: ' + n);
  });

  // ---------- review findings (PR #17): goal history, prayer words, annual states, now vs period, bests, encouragement ----------
  const GH = { quranGoal: 6, quranGoalHistory: [{ from: '0000-01-01', goal: 2 }, { from: '2026-12-02', goal: 4 }, { from: '2026-12-06', goal: 6 }] };
  const GD = { '2026-11-29': { quran: { read: 3 } }, '2026-12-01': { quran: { read: 2 } }, '2026-12-03': { quran: { read: 3 } }, '2026-12-05': { quran: { read: 5 } }, '2026-12-06': { quran: { read: 5 } }, [TODAY]: { quran: { read: 6 } } };
  await test('Quran goal history: each day is measured against the goal that applied that day, never against today\'s goal', () => {
    const s = snap(GD, GH), w = W(s).quran;
    eq(w.days.slice(0, 3).map(d => [d.goal, d.met]), [[4, true], [6, false], [6, true]], 'Saturday under 4, Sunday and Monday under 6');
    eq([w.goal, w.goalSteps, w.goalNow, w.goalDays], [null, [{ from: '2026-12-05', to: '2026-12-05', goal: 4 }, { from: '2026-12-06', to: TODAY, goal: 6 }], 6, 2]);
    const l = W(s, { anchor: '2026-11-28' }).quran;
    eq(l.days.filter(d => d.pages !== null).map(d => [d.date, d.goal, d.met]), [['2026-11-29', 2, true], ['2026-12-01', 2, true], ['2026-12-03', 4, false]], 'last week: 2 pages until Tuesday, 4 from Wednesday');
    eq([l.goalSteps.map(x => x.goal), l.goalDays], [[2, 4], 2]);
    eq(l.days.filter(d => d.pages !== null && d.pages >= GH.quranGoal).length, 0, 'today\'s goal of 6 would have counted none of them');
    eq(W(snap(GD, { quranGoal: 3 })).quran.days[0].goal, 3, 'no history: the current setting');
    eq(W(snap(GD, { quranGoal: 5, quranGoalHistory: [{ from: '2026-12-06', goal: 1 }, { from: 'bad' }, null] })).quran.days.slice(0, 2).map(d => d.goal), [5, 1], 'before the first entry: the setting, as quranGoalOn(); broken entries ignored');
    const y = W(s, { kind: 'year' }).quran; eq([y.months[10].goalDays, y.months[11].goalDays, y.goalDays], [1, 3, 4], 'months add their own days');
    const ins = K.insights(W(s)); eq(ins.sections.quran.id, 'quran-goal-varied'); ok(/\b2 days\b/.test(ins.sections.quran.en) && !/\(\d+ pages?\)/.test(ins.sections.quran.en), 'no single goal named when it changed: ' + ins.sections.quran.en);
    const one = K.insights(W(snap(GD, GH), { anchor: '2026-11-22' })); ok(!one.sections.quran || one.sections.quran.id !== 'quran-goal-varied', 'one goal all week: the goal is named');
    const rich = W(F.rich(TODAY), { kind: 'month', anchor: '2026-11-15' }).quran; eq(rich.goalSteps.map(x => [x.from, x.goal]), [['2026-11-01', 2], ['2026-11-16', 3]], 'the synthetic data changes goal mid-November');
  });
  await test('Prayer words: "recorded as prayed" is only mosque, on time and late; a recorded "missed" is a record, never a prayer', () => {
    const s = snap({ '2026-12-05': { prayers: { fajr: 'missed', dhuhr: 'missed' } }, '2026-12-06': { prayers: { fajr: 'missed' } }, '2026-12-01': { prayers: { fajr: 'ontime' } }, '2026-12-03': { prayers: { fajr: 'ontime' } } });
    const m = W(s); eq([m.prayers.recorded, m.prayers.performed, m.prayers.missed], [3, 0, 3]);
    const ins = K.insights(m); ok(!ins.hero.some(h => h.id === 'prayers') && ins.sections.prayers === null && (!ins.spotlight || ins.spotlight.id !== 'prayed'), 'nothing claims a prayer: ' + JSON.stringify(ins.spotlight));
    const r = K.insights(W(F.rich(TODAY), { kind: 'month', anchor: '2026-11-15' })), all = [...r.hero, r.sections.prayers].filter(x => x && /prayer|Fajr|Dhuhr|Asr|Maghrib|Isha/i.test(x.en));
    ok(all.length > 0 && all.every(x => /as prayed/.test(x.en) && /صلي/.test(x.ar)), all.map(x => x.en).join(' | '));
    const t = { ar: 'س', en: 's' }; ['prayers', 'allFive', 'onePrayer'].forEach(k => K.LIB[k].forEach(f => ok(/as prayed/.test(f({ n: t, num: '1', when: t, days: t, prayer: t }).en), k)));
    const sp = K.insights(W(F.rich(TODAY))).spotlight; ok(/as prayed/.test(sp.label.en), sp.label.en);
  });
  await test('Annual states: a missed-only month is a recorded zero, a rest-only month is recorded rest, and months to come or before the first record stay apart', () => {
    const d = { '2026-02-10': { prayers: { fajr: 'ontime' }, workout: { name: 'Push', ex: [{ n: 'Push' }] } }, '2026-03-05': { prayers: { fajr: 'missed' }, quran: { read: 0 }, rest: true }, '2026-03-12': { rest: true }, '2026-06-01': { prayers: { fajr: 'ontime' } } };
    const s = snap(d), o = { kind: 'year', today: '2026-06-15', passedToday: K.PRAYERS }, w = K.worship(s, o), f = K.fitness(s, o);
    eq(w.prayers.months.map(x => x.state), ['before', 'past', 'past', 'past', 'past', 'past', 'future', 'future', 'future', 'future', 'future', 'future']);
    eq([w.prayers.months[2].recorded, w.prayers.months[2].performed, w.prayers.months[2].missed, w.prayers.months[3].recorded], [1, 0, 1, 0], 'March: one record, no prayer; April: nothing');
    eq([w.quran.months[2].state, w.quran.months[2].pages, w.quran.months[3].state, w.quran.months[0].state, w.quran.months[8].state], ['rec', 0, 'none', 'before', 'future']);
    eq([f.months[2].workouts, f.months[2].rest, f.months[3].workouts, f.months[3].rest, f.months[7].state], [0, 2, 0, 0, 'future']);
  });
  await test('Now and the period: goals and the mushaf are a snapshot of today, marked with the day they stand at; past years keep their own goals', () => {
    const s = F.rich(TODAY), past = W(s, { anchor: '2026-11-28' }), cur = W(s);
    eq([past.goalsYear, past.goalsAsOf, past.khatma], [2026, TODAY, cur.khatma], 'a past week of this year: the same snapshot, as of today');
    eq(past.goals, cur.goals); eq(past.quran.goalNow, 4, 'the current daily portion');
    const y25 = W(s, { kind: 'year', anchor: '2025-06-01' }); eq([y25.goalsYear, y25.goalsAsOf], [2025, '2025-12-31']);
    const src = read('js/insights.js'), qi = src.indexOf('function ixQuran('), quranCard = src.slice(qi, Math.min(...['\nfunction ', '\n/*'].map(x => src.indexOf(x, qi + 1)).filter(x => x > 0)));
    ok(/function ixNowCard/.test(src) && quranCard.length > 200 && !/khatma|goalProgress|m\.goals\b/.test(quranCard), 'the Quran card holds no mushaf place and no year goals');
    ok(!/quranGoal: S\(\)\.quranGoal/.test(src), 'the dashboard passes no current goal to the engine');
  });
  /* Regression (final review of PR #17): the hifz figure is today's settings.hifz, and the app keeps no history of it, so a past
     year's hifz goal must not show it as that year's result. Goal figures shown "up to today" must leave out records dated
     after today, while the Goals card keeps counting every record of the year. */
  await test('Year goals stay historical: a past year\'s hifz goal is unavailable, never today\'s total; "up to today" leaves out records dated after today', () => {
    const AYAHS = JSON.parse(read('js/app.js').match(/const AYAHS = (\[[\d,]+\]);/)[1]);
    const s = F.rich(TODAY), sum = (y, to) => Object.keys(s.days).filter(k => k.startsWith(y) && (!to || k <= to)).reduce((a, k) => a + ((s.days[k].quran || {}).read || 0), 0);
    Object.assign(s.ygoals, { p25: { id: 'p25', title: 'A synthetic 2025 reading goal', metric: 'pages', target: 100, year: 2025, steps: [] },
      h25: { id: 'h25', title: 'A synthetic 2025 hifz goal', metric: 'hifz', target: 50, year: 2025, steps: [] },
      k26: { id: 'k26', title: 'A synthetic khatma goal', metric: 'khatma', target: 2, year: 2026, steps: [] } });
    s.days['2025-06-10'] = { date: '2025-06-10', quran: { read: 7, newA: 5 } }; s.days['2025-12-31'] = { date: '2025-12-31', quran: { read: 3 } };
    const hifzNow = D.goalProgress(s, 2026, { ayahs: AYAHS }).find(g => g.metric === 'hifz').value; eq(hifzNow, 74, 'today\'s total: 30 + 40 + 4 ayahs');
    /* a past year: its reading goal from its own records; its hifz goal has no year-end figure */
    const y25 = W(s, { kind: 'year', anchor: '2025-06-01', ayahs: AYAHS }), g25 = Object.fromEntries(y25.goals.map(g => [g.metric, g]));
    eq([g25.hifz.value, g25.hifz.unavailable, g25.hifz.target], [null, 'no-history', 50], 'a past year: hifz is marked unavailable, not given today\'s 74');
    eq([g25.pages.value, g25.pages.unavailable], [sum('2025'), undefined], 'a past year: pages from that year\'s records'); eq(sum('2025'), 10);
    eq(W(s, { kind: 'month', anchor: '2025-12-01', ayahs: AYAHS }).goals.find(g => g.metric === 'hifz').value, null, 'the same for a month of that year');
    /* this year: hifz is today's total, which is what "up to today" means */
    const cur = W(s, { ayahs: AYAHS }); eq(cur.goals.find(g => g.metric === 'hifz').value, 74); ok(!cur.goals.some(g => g.unavailable), 'nothing unavailable this year');
    /* records dated after today: kept out of "up to today", still counted by the Goals card */
    const pagesToday = sum('2026', TODAY); ok(pagesToday > 0 && (s.days[TODAY].quran || {}).read > 0, 'today has a reading, and it counts');
    s.days['2026-12-20'] = { date: '2026-12-20', quran: { read: 600 } }; s.days['2026-12-31'] = { date: '2026-12-31', quran: { read: 10 }, fast: true };
    const after = Object.fromEntries(W(s, { ayahs: AYAHS }).goals.map(g => [g.metric, g.value]));
    eq([after.pages, after.khatma, after.hifz], [pagesToday, Math.floor(pagesToday / 604), 74], 'the dashboard: up to today');
    eq(W(s, { anchor: '2026-11-28', ayahs: AYAHS }).goals.find(g => g.metric === 'pages').value, pagesToday, 'a past week of this year shows the same "up to today" figure');
    const all = Object.fromEntries(D.goalProgress(s, 2026, { ayahs: AYAHS }).map(g => [g.metric, g.value]));
    eq([all.pages, all.khatma], [pagesToday + 610, Math.floor((pagesToday + 610) / 604)], 'without "to", every record of the year counts, as on the Goals card');
    /* "to" applies to every dated metric and to nothing else */
    s.courses = { c1: { log: ['2026-12-01', TODAY, '2026-12-25'] } }; s.days[TODAY].fast = true;
    Object.assign(s.ygoals, { l26: { year: 2026, metric: 'lessons', target: 9 }, f26: { year: 2026, metric: 'fasts', target: 9 }, m26: { year: 2026, metric: 'manual', target: 9, val: 4 } });
    const cut = Object.fromEntries(D.goalProgress(s, 2026, { ayahs: AYAHS, to: TODAY }).map(g => [g.metric, g.value])), full = Object.fromEntries(D.goalProgress(s, 2026, { ayahs: AYAHS }).map(g => [g.metric, g.value]));
    eq([cut.lessons, full.lessons, cut.fasts - full.fasts, cut.manual, cut.hifz], [2, 3, -1, 4, 74], 'lessons and fasts up to today; the manual figure and hifz untouched');
    eq(D.goalProgress(s, 2026, { ayahs: AYAHS, to: 'not a day' }).find(g => g.metric === 'pages').value, all.pages, 'a malformed "to" is ignored, never a wrong cut');
  });
  await test('New bests: higher than every earlier session as it stood that day, the first session excluded, an equal value is not a best', () => {
    const sq = (kg, r = 5) => ({ workout: { name: 'Legs', ex: [{ n: 'Squat', s: [[kg, r]] }] } });
    const s = snap({ '2026-11-01': sq(80), '2026-11-08': sq(90), '2026-11-15': sq(85), '2026-12-01': sq(95, 3), '2026-12-05': sq(95, 3), '2026-11-02': { workout: { name: 'Pull', ex: [{ n: 'Pull-up', s: [[0, 8]] }] } }, '2026-11-20': { workout: { name: 'Pull', ex: [{ n: 'Pull-up', s: [[0, 10], [0, 6]] }] } }, '2026-11-27': { workout: { name: 'Pull', ex: [{ n: 'Pull-up', s: [[0, 5]] }] } } }); // 27 Nov: no gap before December, so the month reads as a best, not a return
    const nov = Fi(s, { kind: 'month', anchor: '2026-11-15' }).pbs, dec = Fi(s, { kind: 'month' }).pbs;
    eq(nov, [{ name: 'Pull-up', metric: 'reps', value: 10, prev: 8, date: '2026-11-20', trail: [8, 10] }, { name: 'Squat', metric: 'top', value: 90, prev: 80, date: '2026-11-08', trail: [80, 90] }]);
    eq(dec, [{ name: 'Squat', metric: 'top', value: 95, prev: 90, date: '2026-12-01', trail: [80, 90, 85, 95] }], '85 was never a best, the second 95 is not a new one');
    const ins = K.insights(Fi(s, { kind: 'month' })); eq([ins.spotlight.id, ins.spotlight.value, ins.hero[0].id, ins.situation], ['pb', 95, 'pb-new', 'pb']);
    ok(/95 kg/.test(ins.hero[0].en) && /(higher than any session before it|up to then)/.test(ins.hero[0].en), ins.hero[0].en);
    eq(Fi(snap({ '2026-12-05': sq(60) })).pbs, [], 'a first session is a first record, not a best');
  });
  await test('Spotlight: the most meaningful recorded accomplishment, always a number of the model', () => {
    const s = F.rich(TODAY);
    for (const kind of ['week', 'month', 'year']) for (let i = 0; i < 4; i++) { const anchor = K.shift(kind, TODAY, -i);
      const w = W(s, { kind, anchor }), f = Fi(s, { kind, anchor }), a = K.insights(w).spotlight, b = K.insights(f).spotlight;
      if (a) eq(a.value, { 'all-five': w.prayers.allFive, prayed: w.prayers.performed, pages: w.quran.total, adhkar: w.adhkar.anyDays }[a.id], `worship ${kind} ${anchor} ${a.id}`);
      if (b) eq(b.value, { pb: f.pbs.length && f.pbs[0].value, goal: f.goal && f.goal.done, weeks: f.goal && f.goal.weeksReached, workouts: f.workouts, rest: f.rest }[b.id], `fitness ${kind} ${anchor} ${b.id}`); }
    const one = W(snap({ '2026-12-05': { prayers: { fajr: 'ontime', dhuhr: 'ontime', asr: 'ontime', maghrib: 'ontime', isha: 'ontime' } } })); eq(K.insights(one).spotlight.id, 'prayed', 'a single all-five day is not singled out over the prayers themselves');
  });
  await test('Encouragement: its own words for a first record, a return, an empty period, limited history, a goal, a best, rest, steady recording, a small step and the rest', () => {
    const P1 = { prayers: { fajr: 'ontime' } }, wk2 = (n = 'Push') => ({ workout: { name: n, ex: [{ n }] } }), sit = m => K.insights(m).situation;
    const hist = { '2026-12-02': P1, '2026-12-03': P1, '2026-12-04': P1 };
    eq(sit(W(snap(Object.assign({}, hist, { '2026-11-30': P1, '2026-12-05': { quran: { read: 5 } } })))), 'goal', 'worship: a portion reached');
    eq(sit(W(snap(Object.assign({}, hist, { '2026-12-05': P1, '2026-12-06': P1, [TODAY]: P1 })))), 'steady', 'worship: every day so far');
    eq(sit(W(snap(Object.assign({}, hist, { '2026-12-06': P1 })))), 'small', 'worship: one small step');
    eq(sit(W(snap(Object.assign({}, hist, { '2026-12-06': P1 })), { kind: 'month' })), 'general', 'worship: a month with gaps');
    const fh = { '2026-12-01': wk2(), '2026-12-03': wk2() };
    eq(sit(Fi(snap(Object.assign({}, fh, { '2026-12-05': wk2(), '2026-12-06': wk2('Legs'), [TODAY]: wk2() })))), 'goal', 'fitness: the weekly goal of 3');
    eq(sit(Fi(snap(Object.assign({}, fh, { '2026-12-06': wk2() })))), 'small', 'fitness: one workout');
    eq(sit(Fi(snap(Object.assign({}, fh, { '2026-12-05': wk2(), '2026-12-06': { rest: true }, [TODAY]: wk2() })))), 'steady', 'fitness: training and rest every day');
    eq(sit(Fi(snap(Object.assign({}, fh, { '2026-12-06': wk2() })), { kind: 'month' })), 'general', 'fitness: a month with gaps');
    const LIBS = { first: ['wFirst', 'fFirst'], back: ['wBack', 'fBack'], limited: ['wLimited', 'fLimited'], goal: ['wGoal', 'fGoal'], steady: ['wSteady', 'fSteady'], small: ['wSmall', 'fSmall'], general: ['wGeneral', 'fGeneral'], pb: ['fPb'], rest: ['fRest'] };
    let n = 0; for (const [k, ls] of Object.entries(LIBS)) for (const l of ls) { const list = K.LIB[l]; ok(list.length >= 3, `${l}: ${list.length} wordings`); eq(new Set(list.map(x => x.en)).size, list.length, l + ' wordings differ'); eq(new Set(list.map(x => x.ar)).size, list.length, l + ' Arabic wordings differ'); n += list.length; }
    ok(n >= 60, 'encouragement wordings: ' + n);
    const s = F.rich(TODAY); for (const kind of ['week', 'month']) for (let i = 0; i < 8; i++) { const m = Fi(s, { kind, anchor: K.shift(kind, TODAY, -i) }), e = K.insights(m);
      if (e.situation === 'empty') eq(e.encourage.id, 'empty', `${kind} ${i}: an empty period still speaks`);
      else eq(e.encourage, null, `${kind} ${i}: ${e.situation} carries no general encouragement`); }
  });

  // ---------- chart builders ----------
  await test('Charts: bars, lines, rings, grids and tables draw only what they are given, escape every label and mark the chosen point', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const b = C.bars({ id: 'q', label: evil, items: [{ key: 'a', x: 'Sa', value: 3, state: 'rec', aria: evil, text: '3' }, { key: 'b', x: 'Su', value: null, state: 'none', aria: 'b' }, { key: 'c', x: 'Mo', value: 0, state: 'zero', aria: 'c', text: '0' }], sel: 'c', goal: { value: 4, label: 'goal' } });
    ok(!b.includes('<img'), 'escaped'); eq((b.match(/data-act="ins-sel"/g) || []).length, 3); ok(/data-d="c" aria-pressed="true" tabindex="0"/.test(b) && /data-d="a" aria-pressed="false" tabindex="-1"/.test(b), 'one tab stop, the chosen point');
    ok(/is-none/.test(b) && /is-zero/.test(b) && /bottom:80%/.test(b), 'states kept apart; the goal line at 4 on a 0–5 axis');
    const l = C.line({ id: 'l', label: 'x', points: [{ key: 'd1', t: 0, y: 54.6, aria: 'a' }, { key: 'd2', t: 1, y: 95.4, aria: 'b', mark: 'pb' }], ticks: [] });
    eq((l.match(/class="ix-pt[ "]/g) || []).length, 2); ok(/is-pb/.test(l)); ok(/<span>100<\/span><span>75<\/span><span>50<\/span>/.test(l), 'a round scale'); eq(C.line({ id: 'l', points: [] }), '');
    const d = C.donut({ id: 'd', label: 'x', parts: [{ key: 'a', label: 'A', value: 2, text: '2' }, { key: 'z', label: 'Z', value: 0, text: '0' }], center: { value: 2, label: 'w' } });
    eq((d.match(/class="ix-leg"/g) || []).length, 1, 'a zero part is not drawn'); ok(!/class="[^"]*\bc[1-6]\b/.test(d), 'no class that collides with the layout grid (.c4 spans columns)');
    const h = C.heat({ id: 'h', label: 'x', cols: [{ key: 'k1', label: 'S' }, { key: 'k2', label: 'S' }], rows: [{ key: 'r', label: 'F', cells: [{ key: 'k1|r', state: 'missed', aria: 'a' }, { key: 'k2|r', state: 'future', aria: 'b' }] }] });
    ok(/data-cols="2"/.test(h) && /is-missed/.test(h) && /is-future/.test(h));
    const cal = C.calendar({ id: 'c', label: 'x', weekdays: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], cells: [null, null, { key: 'k', day: 1, state: 'rest', aria: 'x', marks: ['rs'] }] });
    eq((cal.match(/ix-cal-pad/g) || []).length, 2);
    const t = C.table({ summary: 's', caption: evil, head: ['a', 'b'], rows: [['r', '1']] }); ok(!t.includes('<img') && /<th scope="row">r<\/th><td>1<\/td>/.test(t));
    ok(/role="progressbar"[^>]*aria-valuenow="5"/.test(C.progress({ label: 'p', value: 9, max: 5, text: '9/5' })), 'progress is capped at its maximum');
    eq([C.niceMax(7), C.niceMax(0), C.niceMax(23)], [10, 1, 25]);
    const g = C.bars({ id: 'g', label: 'x', goalTicks: true, items: [{ key: 'a', x: 'a', value: 3, state: 'rec', aria: 'a', text: '3', goal: 2 }, { key: 'b', x: 'b', value: 1, state: 'rec', aria: 'b', text: '1', goal: 4 }] });
    ok((g.match(/class="ix-gt"/g) || []).length === 2 && !/ix-goal"/.test(g) && /bottom:40%/.test(g) && /bottom:80%/.test(g), 'a tick at each bar\'s own goal on a 0–5 axis');
    ok(/is-dense/.test(C.bars({ id: 'd', label: 'x', items: Array.from({ length: 13 }, (_, i) => ({ key: 'k' + i, x: '', value: i, state: 'rec', aria: 'a', text: String(i) })) })), 'a long chart is dense');
    const one = C.line({ id: 'o', label: 'x', points: [{ key: 'd1', t: 0.5, y: 60, aria: 'a' }], single: { value: '60 kg', date: 'Mon', note: 'first' } });
    ok(/ix-single/.test(one) && (one.match(/class="ix-pt[ "]/g) || []).length === 1 && !/ix-line/.test(one) && /aria-pressed="true" tabindex="0"/.test(one), 'one session: one point, no line');
    ok(/<i class="is-last"/.test(C.spark({ values: [80, 90] })) && C.spark({ values: [] }) === '' && C.stack({ parts: [{ cls: 'a', value: 0 }] }) === '', 'small pictures draw only what they get');
  });
  await test('Contrast: a rest day\'s number on its tint is readable (4.5:1) in light and in both dark themes', () => {
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const pairs = [...read('css/insights.css').matchAll(/--ix-rest:(#[0-9A-Fa-f]{6}); *--ix-rest-soft:(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]);
    eq(pairs.length, 3, 'light, dark by system, dark by choice');
    pairs.forEach(([fg, bg]) => ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`));
  });
  await test('The engine and the charts are pure: no storage, network, DOM, timers or randomness, and the records are never changed', () => {
    const src = read('js/insights-engine.js') + read('js/charts.js'); ok(!/localStorage|fetch\(|XMLHttpRequest|document\.|setTimeout|Math\.random/.test(src));
    const s = F.rich(TODAY), before = JSON.stringify(s); W(s, { kind: 'year' }); Fi(s, { kind: 'year' }); K.insights(W(s)); K.insights(Fi(s)); eq(JSON.stringify(s), before);
  });
  await test('Offline and versioning: the dashboard files are in the shell cache, are not loaded at startup, and the version and cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'), idx = read('index.html');
    ['css/insights.css', 'js/insights-engine.js', 'js/charts.js', 'js/insights.js', 'js/projections.js'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(!/insights|charts\.js/.test(idx), 'nothing of the dashboards in index.html');
    ok(+(sw.match(/SHELL_CACHE = "hayati-shell-v(\d+)"/) || [])[1] >= 45, 'cache v45 or later'); ok(((app.match(/APP_VERSION = "([^"]+)"/) || [])[1] || '') >= '2026-12-07.31', 'version .31 or later');
  });

  // ---------- the dashboards (browser) ----------
  const browser = await launch(); const srv = await serve(); const bad = await serve(0, undefined, ['/js/insights.js']);
  const mk = async (opts = {}, data = F.rich(TODAY), hash = '#prayers', prefs = null, base = srv.url) => {
    const { now, ...o } = opts; // now: another fixed clock for this page
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }, o)); await ctx.clock.setFixedTime(now || NOW);
    if (data) await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); if (pr) localStorage.setItem('hayati-insights', JSON.stringify(pr)); } }, [data, prefs]);
    const p = await ctx.newPage(); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => p.reqs.push(new URL(r.url()).pathname)); p.ctx = ctx;
    await p.goto(base + hash); await settle(p, 1500); return p; };
  const INS = { worship: { mode: 'insights' }, fitness: { mode: 'insights' } };
  const ins = (kind = 'week', extra = {}) => ({ worship: { mode: 'insights', kind }, fitness: Object.assign({ mode: 'insights', kind }, extra) });
  const prefs = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-insights') || 'null'));
  const txt = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
  const click = async (p, sel) => { await p.click(sel); await settle(p, 700); };
  const keys = (p, card) => p.$$eval(card + ' .ix-key', k => k.map(x => x.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
  const dashFiles = p => p.reqs.filter(u => /\/(js\/(insights|insights-engine|charts)\.js|css\/insights\.css)$/.test(u));

  await test('Track stays the default: the tracking pages show the switch and load no dashboard file; Today is untouched', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers');
    /* #21: العبادات is the tracking page and carries no switch; the dashboard is reached from المراجعة */
    ok(!(await p.$('#main .ins-switch')), 'no switch on Worship any more'); ok(!(await p.$('.ix-page')));
    await p.goto(srv.url + '#reflect'); await settle(p, 900); ok(await p.$('a[href="#prayers/insights"]'), 'المراجعة carries the door to عباداتي');
    await p.goto(srv.url + '#gym'); await settle(p, 800); ok(await p.$('.ins-switch [data-id="fitness"][data-d="track"][aria-pressed="true"]'), 'and on Fitness');
    await p.goto(srv.url + '#today'); await settle(p, 800); ok(!(await p.$('#main .ins-switch, #main .ix-page')), 'nothing of it on Today');
    eq(dashFiles(p), [], 'no dashboard file requested'); eq(p.errs, []); await p.ctx.close(); });

  await test('Switching to Insights loads the dashboard files once, remembers the mode across a reload, and switches back', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers/insights'); await p.waitForSelector('.ix-page[data-area="worship"]');
    eq(dashFiles(p).sort(), ['/css/insights.css', '/js/charts.js', '/js/insights-engine.js', '/js/insights.js'], 'the four files, js/projections.js already there or loaded with them');
    eq((await prefs(p)).worship.mode, 'insights');
    await p.reload(); await p.waitForSelector('.ix-page[data-area="worship"]'); ok(await p.$('.ins-switch [data-d="insights"][aria-pressed="true"]'));
    await click(p, '.ins-switch [data-d="track"]'); ok(!(await p.$('.ix-page'))); eq((await prefs(p)).worship.mode, 'track'); ok((await txt(p, '#live')).length > 0, 'the change back to track is announced'); eq(p.errs, []); await p.ctx.close(); });

  await test('Deep links: #gym/insights and #prayers/track open that mode and leave the usual route in the address bar', async () => {
    const p = await mk({}, F.rich(TODAY), '#gym/insights'); await p.waitForSelector('.ix-page[data-area="fitness"]'); eq(await p.evaluate(() => location.hash), '#gym');
    await p.goto(srv.url + '#prayers/insights'); await p.waitForSelector('.ix-page[data-area="worship"]');
    await p.goto(srv.url + '#prayers/track'); await settle(p, 800); ok(!(await p.$('.ix-page'))); eq(await p.evaluate(() => location.hash), '#prayers');
    eq(await prefs(p), { worship: { mode: 'track' }, fitness: { mode: 'insights' } }); eq(p.errs, []); await p.ctx.close(); });

  await test('Periods: week, month and year, previous and next, a way back to now, no future, and the kind remembered', async () => {
    const p = await mk({}, F.rich(TODAY, 'en'), '#prayers', INS); await p.waitForSelector('.ix-page');
    eq(await txt(p, '.ix-range b'), '5 – 11 Dec'); ok(await p.$eval('[data-act="ins-step"][data-d="1"]', b => b.disabled), 'no next week'); ok(!(await p.$('.ix-now')));
    await click(p, '[data-act="ins-step"][data-d="-1"]'); eq(await txt(p, '.ix-range b'), '28 Nov – 4 Dec'); ok(await p.$('.ix-now'), 'a way back');
    ok(!(await p.$eval('[data-act="ins-step"][data-d="1"]', b => b.disabled)));
    await click(p, '[data-act="ins-kind"][data-d="month"]'); eq(await txt(p, '.ix-range b'), 'November 2026');
    await click(p, '.ix-now'); eq(await txt(p, '.ix-range b'), 'December 2026'); ok((await txt(p, '.ix-range')).includes('so far'));
    await click(p, '[data-act="ins-kind"][data-d="year"]'); eq(await txt(p, '.ix-range b'), '2026'); eq((await prefs(p)).worship.kind, 'year');
    await p.reload(); await p.waitForSelector('.ix-page'); eq(await txt(p, '.ix-range b'), '2026', 'the kind survives a reload');
    for (let i = 0; i < 3; i++) if (!(await p.$eval('[data-act="ins-step"][data-d="-1"]', b => b.disabled))) await click(p, '[data-act="ins-step"][data-d="-1"]');
    eq(await txt(p, '.ix-range b'), '2026', 'no year before the first record'); eq(p.errs, []); await p.ctx.close(); });

  await test('Choosing a point: touch or click updates the detail in place, arrow keys move inside the chart (mirrored in Arabic), Home and End jump', async () => {
    const p = await mk({}, F.rich(TODAY, 'en'), '#prayers', INS); await p.waitForSelector('.ix-page');
    await p.evaluate(() => { document.querySelector('.ix-page').__keep = 1; });
    await click(p, '[data-chart="w-pr"] [data-d="2026-12-06|isha"]');
    eq(await p.$eval('[data-chart="w-pr"] [data-d="2026-12-06|isha"]', b => [b.getAttribute('aria-pressed'), b.tabIndex]), ['true', 0]);
    ok(/Sunday 6 December/.test(await txt(p, '#ixd-w-pr')) && /Isha/.test(await txt(p, '#ixd-w-pr')), await txt(p, '#ixd-w-pr'));
    await p.focus('[data-chart="w-pr"] [data-d="2026-12-06|isha"]'); await p.keyboard.press('ArrowLeft'); await settle(p, 300);
    eq(await p.evaluate(() => [document.activeElement.dataset.d, document.activeElement.getAttribute('aria-pressed')]), ['2026-12-05|isha', 'true']);
    await p.keyboard.press('ArrowUp'); await settle(p, 300); eq(await p.evaluate(() => document.activeElement.dataset.d), '2026-12-05|maghrib');
    await p.keyboard.press('End'); await settle(p, 300); eq(await p.evaluate(() => document.activeElement.dataset.d), '2026-12-11|isha');
    ok(/Not due yet/.test(await txt(p, '#ixd-w-pr')), 'a future prayer says so');
    await click(p, '[data-chart="w-qr"] [data-d="2026-12-06"]'); ok(/3 pages/.test(await txt(p, '#ixd-w-qr')), await txt(p, '#ixd-w-qr'));
    eq(await p.evaluate(() => document.querySelector('.ix-page').__keep), 1, 'choosing never re-renders the page');
    const a = await mk({}, F.rich(TODAY), '#prayers', INS); await a.waitForSelector('.ix-page');
    await a.focus('[data-chart="w-pr"] [data-d="2026-12-05|fajr"]'); await a.keyboard.press('ArrowLeft'); await settle(a, 300);
    eq(await a.evaluate(() => document.activeElement.dataset.d), '2026-12-06|fajr', 'in Arabic the left arrow goes to the next day');
    eq(p.errs.concat(a.errs), []); await p.ctx.close(); await a.ctx.close(); });

  await test('Fitness: the exercise, the measure and the breakdown are remembered; bodyweight work offers reps and sets only', async () => {
    const p = await mk({}, F.rich(TODAY, 'en'), '#gym', ins('month')); await p.waitForSelector('.ix-page[data-area="fitness"]');
    await p.selectOption('#ix-ex', 'Deadlift'); await settle(p, 700); await click(p, '[data-act="ins-metric"][data-d="volume"]');
    ok(/Deadlift: Volume/.test(await p.$eval('[data-chart="f-prog"]', e => e.getAttribute('aria-label'))));
    await click(p, '[data-act="ins-dist"][data-d="min"]'); ok(/By recorded time/.test(await txt(p, '.ix-dist .ix-ct')));
    eq((await prefs(p)).fitness, { mode: 'insights', kind: 'month', ex: 'Deadlift', metric: 'volume', dist: 'min' });
    await p.reload(); await p.waitForSelector('.ix-page[data-area="fitness"]');
    eq([await p.$eval('#ix-ex', s => s.value), await p.$eval('[data-act="ins-metric"][aria-pressed="true"]', b => b.dataset.d)], ['Deadlift', 'volume']);
    await p.selectOption('#ix-ex', 'Pull-up'); await settle(p, 700);
    eq(await p.$$eval('[data-act="ins-metric"]', bs => bs.map(b => b.dataset.d)), ['reps', 'sets']);
    const pt = await p.$$eval('[data-chart="f-prog"] .ix-pt', bs => bs.length); ok(pt >= 1, 'points: ' + pt);
    eq(p.errs, []); await p.ctx.close(); });

  // ---------- review findings (PR #17), on screen ----------
  await test('Quran goal history on screen: one goal line when it held all period; a tick at each day\'s own goal, a dated note and that day\'s portion when it changed', async () => {
    const p = await mk({}, F.rich(TODAY, 'en'), '#prayers', INS); await p.waitForSelector('.ix-quran');
    eq(await p.evaluate(() => { const m = HayatiInsights.worship({ days: state.days, settings: S() }, { kind: 'year', today: todayKey() });
      return m.quran.days.filter(d => d.state !== 'future' && d.state !== 'before').filter(d => d.goal !== quranGoalOn(d.date)).map(d => d.date); }), [], 'every day of the year has the goal quranGoalOn() gives it');
    ok(await p.$('.ix-quran .ix-goal') && !(await p.$('[data-chart="w-qr"] .ix-gt')) && !(await p.$('.ix-goalchg')), 'this week: one goal of 4, one line');
    await click(p, '[data-act="ins-step"][data-d="-1"]');
    eq([await p.$$eval('[data-chart="w-qr"] .ix-gt', x => x.length), !!(await p.$('.ix-quran .ix-goal'))], [7, false], 'last week: a tick on each past day, no single line');
    const note = await txt(p, '.ix-goalchg'); ok(note.includes('3 pages (28–30 Nov)') && note.includes('4 pages (1–4 Dec)'), note);
    await click(p, '[data-chart="w-qr"] [data-d="2026-11-29"]'); ok(/that day's portion: 3 pages/.test(await txt(p, '#ixd-w-qr')), await txt(p, '#ixd-w-qr'));
    await click(p, '[data-chart="w-qr"] [data-d="2026-12-04"]'); const d4 = await txt(p, '#ixd-w-qr'); ok(/that day's portion: 4 pages/.test(d4) && !/reached/i.test(d4.replace(/not reached/i, '')), '3 pages under a portion of 4 is not reached: ' + d4);
    ok(!/\(\d+\)/.test(await txt(p, '.ix-quran .ix-stats')), 'no single goal named in the counts: ' + await txt(p, '.ix-quran .ix-stats'));
    eq(p.errs, []); await p.ctx.close(); });

  await test('Prayer words on screen: "recorded as prayed" for prayers, "records" for every status, never "Prayers recorded" for performed ones', async () => {
    for (const kind of ['week', 'month', 'year']) {
      const p = await mk({}, F.rich(TODAY, 'en'), '#prayers', ins(kind)); await p.waitForSelector('.ix-prayers');
      const all = await txt(p, '#main'), m = await p.evaluate(k => HayatiInsights.worship({ days: state.days, settings: S() }, { kind: k, today: todayKey() }).prayers, kind);
      ok(!/Prayers recorded(?! as prayed)/.test(all), kind + ': a bare "Prayers recorded"');
      ok(all.includes('recorded as prayed') || all.includes('Recorded as prayed'), kind);
      if (kind === 'year') { ok((await keys(p, '.ix-prayers')).includes('Recorded as prayed'), 'the year key');
        eq(await p.$$eval('.ix-prayers details.ix-table thead th', t => t.slice(0, 4).map(x => x.textContent.trim())), ['Month', 'Recorded as prayed', 'Recorded missed', 'Not recorded']); }
      ok(m.recorded === m.performed + m.missed, kind + ': records are prayers plus "missed"');
      eq(p.errs, [], kind); await p.ctx.close(); }
  });

  await test('Annual tables on screen: months before the first record, with nothing, with only "missed" or only rest, and months still to come each say what they are', async () => {
    const s = F.empty(); s.settings.lang = 'en';
    Object.assign(s.days, { '2026-02-10': { date: '2026-02-10', prayers: { fajr: 'ontime' }, quran: { read: 3 }, workout: { name: 'Push', ex: [{ n: 'Push-up', s: [[0, 10]] }] } },
      '2026-03-05': { date: '2026-03-05', prayers: { fajr: 'missed', dhuhr: 'missed' }, quran: { read: 0 }, rest: true }, '2026-03-12': { date: '2026-03-12', rest: true },
      '2026-06-14': { date: '2026-06-14', prayers: { fajr: 'ontime' } } });
    const p = await mk({ now: new Date('2026-06-15T09:00:00Z') }, s, '#prayers', ins('year')); await p.waitForSelector('.ix-prayers');
    await p.evaluate(() => document.querySelectorAll('details.ix-table').forEach(d => { d.open = true; }));
    const rows = sel => p.$$eval(sel + ' details.ix-table tbody tr', r => r.map(x => [...x.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())));
    const pr = await rows('.ix-prayers'); eq(pr.length, 12, 'all twelve months');
    eq([pr[0][1], pr[1][1], pr[2].slice(1, 3), pr[3][1], pr[6][1]], ['Before you started recording', '1', ['0', '2'], 'Nothing recorded', 'Still to come'], JSON.stringify(pr.slice(0, 7)));
    const qr = await rows('.ix-quran'); eq([qr.length, qr[0][1], qr[1][1], qr[2][1], qr[3][1], qr[11][1]].map(String), ['12', 'Before you started recording', '3', '0', 'No reading recorded', 'Still to come'].map(String), JSON.stringify(qr.slice(0, 4)));
    const key = await keys(p, '.ix-prayers'); ok(key.includes('Only “missed” recorded') && key.includes('Still to come') && key.includes('Before you started recording'), key);
    eq(await p.$$eval('[data-chart="w-pr"] .ix-bar', b => b.map(x => (x.className.match(/is-(rec|zero|none|future|before)/) || [])[1])), ['before', 'rec', 'zero', 'none', 'none', 'rec', 'future', 'future', 'future', 'future', 'future', 'future']);
    await p.goto(srv.url + '#gym'); await p.waitForSelector('.ix-fcal'); await p.evaluate(() => document.querySelectorAll('details.ix-table').forEach(d => { d.open = true; }));
    const fc = await rows('.ix-fcal'); eq([fc[1].slice(1, 3), fc[2].slice(1, 3), fc[3][1], fc[8][1]], [['1', '0'], ['0', '2'], 'Nothing recorded', 'Still to come'], JSON.stringify(fc.slice(0, 4)));
    ok((await txt(p, '.ix-fcal')).includes('Rest only'), 'a rest-only month has its own key');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Now and the period on screen: the mushaf, the daily portion and the year goals sit in a card marked "today", apart from the period\'s figures', async () => {
    const p = await mk({}, F.rich(TODAY, 'en'), '#prayers', INS); await p.waitForSelector('.ix-nowcard');
    const now = await txt(p, '.ix-nowcard'); ok(/Where you are now/.test(now) && /Today · 7 Dec/.test(now) && /212/.test(now) && /of 604/.test(now) && /2026 goals, up to today/.test(now), now);
    eq(await p.$eval('.ix-nowcard', e => { const r = e.querySelector('.ix-ring, [class*=ring]'); return r ? (r.getAttribute('aria-label') || r.getAttribute('title') || '') : ''; }), 'Your place in the mushaf: page 212 of 604', 'the place is still announced in full for a screen reader');
    eq((now.match(/212/g) || []).length, 1, 'the place in the mushaf is printed once in the card: ' + now);
    ok(!/4 pages/.test(now), 'the daily portion is the Quran card\'s own setting, not repeated here: ' + now);
    ok(!/not part of the period/.test(now), 'no note while viewing this week');
    await click(p, '[data-act="ins-step"][data-d="-1"]');
    ok(!(await p.$('.ix-quran .ix-prog')) && !/page 212|mushaf/i.test(await txt(p, '.ix-quran')), 'the period\'s Quran card holds no place in the mushaf');
    ok(/This is where you are today, not part of the period you're viewing/.test(await txt(p, '.ix-nowcard')), 'a past period says the card is today');
    ok(!(await p.$('.ix-ygoals')), 'no "whole year" card for this year');
    await click(p, '[data-act="ins-kind"][data-d="year"]'); ok(!(await p.$('.ix-ygoals')), 'this year: the goals are in the "now" card only');
    await p.goto(srv.url + '#gym'); await p.waitForSelector('.ix-page[data-area="fitness"]'); await click(p, '[data-act="ins-kind"][data-d="week"]'); await click(p, '[data-act="ins-step"][data-d="-1"]');
    const hero = await txt(p, '.ix-hero'); ok(!/weekly goal/.test(hero) || /current goal/.test(hero), 'a past week is measured against "your current goal": ' + hero);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Past-year goals on screen: the reading goal shows that year\'s figure, the hifz goal says it is not available, and "up to today" leaves out later records', async () => {
    const d = F.rich(TODAY, 'en');
    Object.assign(d.ygoals, { p25: { id: 'p25', title: 'A synthetic 2025 reading goal', metric: 'pages', target: 100, year: 2025, steps: [] },
      h25: { id: 'h25', title: 'A synthetic 2025 hifz goal', metric: 'hifz', target: 50, year: 2025, steps: [] } });
    d.days['2025-06-10'] = { date: '2025-06-10', quran: { read: 7 } }; d.days['2025-12-31'] = { date: '2025-12-31', quran: { read: 3 } };
    const upToToday = Object.keys(d.days).filter(k => k.startsWith('2026') && k <= TODAY).reduce((a, k) => a + ((d.days[k].quran || {}).read || 0), 0);
    d.days['2026-12-20'] = { date: '2026-12-20', quran: { read: 600 } };
    const p = await mk({}, d, '#prayers', INS); await p.waitForSelector('.ix-nowcard');
    const now = await txt(p, '.ix-nowcard');
    ok(/2026 goals, up to today/.test(now) && now.includes(`${upToToday.toLocaleString('en')} / 1,500`) && now.includes('74 / 300'), 'this year: pages up to today, hifz today: ' + now);
    await click(p, '[data-act="ins-kind"][data-d="year"]'); await click(p, '[data-act="ins-step"][data-d="-1"]'); await p.waitForSelector('.ix-ygoals');
    const card = await txt(p, '.ix-ygoals');
    ok(/2025 goals/.test(card) && /The whole year/.test(card) && /A synthetic 2025 reading goal ?10 \/ 100/.test(card), 'the reading goal: 10 of 100 in 2025: ' + card);
    ok(/A synthetic 2025 hifz goal ?Not available/.test(card) && /Target 50\. .*where it stood at the end of 2025 isn't known/.test(card), 'the hifz goal says it is not available: ' + card);
    ok(!/74/.test(card), 'today\'s hifz total never appears as a 2025 figure');
    eq(await p.$$eval('.ix-ygoals [role="progressbar"]', b => b.map(x => x.getAttribute('aria-label'))), ['A synthetic 2025 reading goal'], 'a bar for the reading goal only');
    ok(!/2026 goals|74 \/ 300/.test(await txt(p, '.ix-nowcard')), 'the "now" card shows no year goals while 2025 is viewed');
    const ar = F.rich(TODAY); Object.assign(ar.ygoals, { h25: { id: 'h25', title: 'هدف حفظ تجريبي', metric: 'hifz', target: 50, year: 2025, steps: [] } }); ar.days['2025-06-10'] = { date: '2025-06-10', quran: { read: 7 } };
    const q = await mk({}, ar, '#prayers', INS); await q.waitForSelector('.ix-nowcard'); await click(q, '[data-act="ins-kind"][data-d="year"]'); await click(q, '[data-act="ins-step"][data-d="-1"]'); await q.waitForSelector('.ix-ygoals');
    const arCard = await txt(q, '.ix-ygoals'); ok(/مش متاح/.test(arCard) && /آخر 2025/.test(arCard) && !(await q.$('.ix-ygoals [role="progressbar"]')), 'Arabic: مش متاح, no bar: ' + arCard);
    eq(p.errs, []); eq(q.errs, []); await p.ctx.close(); await q.ctx.close(); });

  await test('One session, one point: the progress chart draws a single marked point with its value and date, no line and no fake trend', async () => {
    const one = F.empty(); one.settings.lang = 'en'; one.days['2026-12-05'] = { date: '2026-12-05', workout: { name: 'Legs', min: 40, ex: [{ n: 'Squat', s: [[60, 5], [60, 5]] }] } };
    one.days['2026-12-01'] = { date: '2026-12-01', prayers: { fajr: 'ontime' } }; one.days['2026-11-20'] = { date: '2026-11-20', rest: true };
    const p = await mk({}, one, '#gym', INS); await p.waitForSelector('.ix-progc');
    ok(await p.$('.ix-progc .ix-single'), 'the one-point design'); eq(await p.$$eval('.ix-progc .ix-pt', x => x.length), 1);
    ok(!(await p.$('.ix-progc .ix-line, .ix-progc polyline, .ix-progc path.ix-ln')), 'no line through one point');
    const t = await txt(p, '.ix-progc'); ok(/60 kg/.test(t) && /5 Dec/.test(t), t);
    ok(!/(up|down|more|less) than/i.test(await txt(p, '.ix-progc .ix-single')), 'nothing compared with nothing');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Empty states: nothing recorded yet offers the first record; an empty period says so once and leads to the period before', async () => {
    const p = await mk({}, F.empty(), '#prayers', INS); await p.waitForSelector('.ix-first');
    ok(!(await p.$('.ix-period')), 'no period control with nothing to walk'); ok(!(await p.$('.ix-hero')));
    await click(p, '[data-act="ins-record"][data-d="prayer"]'); ok(await p.$('.sheet-bg.open'), 'the recording sheet opens'); await p.ctx.close();
    const stale = F.rich(TODAY); for (let i = 0; i <= 2; i++) delete stale.days[add(TODAY, -i)]; // this week (Saturday to Monday) empty, last week full
    const s = await mk({}, stale, '#gym', INS); await s.waitForSelector('.ix-empty');
    eq(await s.$$eval('.ix-hero', x => x.length), 0, 'no hero of zeros above it');
    await click(s, '.ix-empty [data-act="ins-step"]'); ok(await s.$('.ix-hero'), 'the week before has records'); eq(s.errs, []); await s.ctx.close(); });

  await test('Recording still works as before, and a prayer recorded on Today shows in Insights', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers', INS); await p.waitForSelector('.ix-page');
    ok(await p.$('[data-chart="w-pr"] [data-d="2026-12-07|maghrib"].is-none'), 'Maghrib not recorded yet');
    const before = await p.evaluate(() => HayatiInsights.worship({ days: state.days, settings: S() }, { kind: 'week', today: todayKey() }).prayers.performed);
    await p.goto(srv.url + '#today'); await settle(p, 800); await unfold(p); await click(p, '[data-act="prayer-open"][data-p="maghrib"]'); await click(p, '[data-act="prayer-set"][data-p="maghrib"][data-s="ontime"]');
    eq(await p.evaluate(() => state.days[todayKey()].prayers.maghrib), 'ontime', 'saved where it always was');
    await p.goto(srv.url + '#prayers'); await p.waitForSelector('.ix-page'); ok(await p.$('[data-chart="w-pr"] [data-d="2026-12-07|maghrib"].is-ontime'));
    eq(await p.evaluate(() => HayatiInsights.worship({ days: state.days, settings: S() }, { kind: 'week', today: todayKey() }).prayers.performed), before + 1);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Offline: once the app is cached, Insights opens with the network off', async () => {
    const p = await mk({ reducedMotion: 'no-preference' }); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-')).sort().pop(); if (!n) return false; const c = await caches.open(n); return !!(await c.match('js/insights.js')) && !!(await c.match('css/insights.css')); }, null, { timeout: 15000 });
    await p.ctx.setOffline(true); await p.reload(); await settle(p, 1000);
    await p.goto(srv.url + '#prayers/insights'); await p.waitForSelector('.ix-page[data-area="worship"]', { timeout: 8000 });
    await p.goto(srv.url + '#gym'); await p.waitForSelector('.ix-page[data-area="fitness"]').catch(() => 0); await click(p, '.ins-switch [data-id="fitness"][data-d="insights"]');
    await p.waitForSelector('.ix-page[data-area="fitness"]'); eq(p.errs, []); await p.ctx.setOffline(false); await p.ctx.close(); });

  await test('A failed load says so, keeps the data safe and leaves the way back to tracking', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers', INS, bad.url); await p.waitForFunction(() => INS_LOAD === 2, null, { timeout: 10000 }); await settle(p, 500);
    ok(/Insights didn't load|الإحصائيات ما اتحمّلتش/.test(await txt(p, '#main')), 'the failure is said'); ok(await p.$('[data-act="ins-retry"]'));
    await click(p, '#main .card [data-act="ins-mode"][data-d="track"]'); ok(!(await p.$('.ix-page')) && !(await p.$('[data-act="ins-retry"]')), 'back on the tracking page'); await p.ctx.close(); });

  await test('Accessibility and layout: no serious axe finding and nothing wider than the screen, Arabic and English, light and dark, phone to desktop', async () => {
    for (const [w, lang, scheme] of [[390, 'ar', 'light'], [390, 'en', 'dark'], [320, 'ar', 'dark'], [820, 'en', 'light'], [1280, 'ar', 'light']]) for (const area of ['worship', 'fitness']) for (const kind of ['week', 'month', 'year']) {
      if (w !== 390 && kind === 'year') continue;
      const p = await mk({ viewport: { width: w, height: 900 }, colorScheme: scheme }, F.rich(TODAY, lang), area === 'worship' ? '#prayers' : '#gym', ins(kind)); await p.waitForSelector('.ix-page');
      await p.evaluate(() => document.querySelectorAll('details.ix-table').forEach(d => { d.open = true; })); await p.evaluate(axeSrc);
      const v = await p.evaluate(async () => (await axe.run(document.getElementById('main'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes[0].target.join(' ')));
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => (e.className.baseVal ?? e.className) + ''));
      const tag = `${w} ${lang} ${scheme} ${area} ${kind}`; eq(v, [], tag); eq(wide, [], tag + ' overflow'); eq(await p.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr', tag);
      eq(p.errs, [], tag); await p.ctx.close(); }
  });

  await test('Layout before the web font arrives: with a wide fallback font (css/fonts.css loads 1.5 s after the page), nothing is wider than a 320 px screen', async () => {
    /* found by CI: Linux's fallback font is wider than Windows', and a row that does not wrap ran past the screen */
    for (const lang of ['ar', 'en']) for (const area of ['worship', 'fitness']) for (const kind of ['week', 'month', 'year']) {
      const ctx = await browser.newContext({ viewport: { width: 320, height: 900 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }); await ctx.clock.setFixedTime(NOW);
      await ctx.route('**/css/fonts.css', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await ctx.addInitScript(([d, k]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); localStorage.setItem('hayati-insights', JSON.stringify({ worship: { mode: 'insights', kind: k }, fitness: { mode: 'insights', kind: k } })); }
        document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = 'html body, html body * { font-family: Verdana, Tahoma, "DejaVu Sans", sans-serif !important }'; document.head.appendChild(st); }); }, [F.rich(TODAY, lang), kind]);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(srv.url + (area === 'worship' ? '#prayers' : '#gym')); await p.waitForSelector('.ix-page'); await settle(p, 1000);
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' in .' + (e.parentElement.className.baseVal ?? e.parentElement.className)));
      eq(wide, [], `${lang} ${area} ${kind}`); eq(errs, []); await ctx.close(); }
  });

  await test('Motion: period changes and bars animate when motion is welcome; with reduced motion nothing moves', async () => {
    const m = await mk({ reducedMotion: 'no-preference' }, F.rich(TODAY), '#gym', INS); await m.waitForSelector('.ix-page');
    await m.click('[data-act="ins-kind"][data-d="month"]'); await m.waitForSelector('.ix-page.ix-enter');
    ok(await m.evaluate(() => document.getAnimations().length > 0), 'something moves');
    const r = await mk({}, F.rich(TODAY), '#gym', INS); await r.waitForSelector('.ix-page'); await r.click('[data-act="ins-kind"][data-d="month"]'); await settle(r, 600);
    ok(!(await r.$('.ix-page.ix-enter')), 'no entrance'); eq(await r.evaluate(() => document.getAnimations().map(a => a.animationName || a.constructor.name)), [], 'no animation runs');
    eq(m.errs.concat(r.errs), []); await m.ctx.close(); await r.ctx.close(); });

  await test('Backups: the dashboard preferences travel in a backup and come back cleaned; the records are never written by the dashboards', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers', ins('month', { ex: 'سكوات', metric: 'reps' })); await p.waitForSelector('.ix-page');
    const before = await p.evaluate(() => localStorage.getItem('hayati-v1'));
    await click(p, '[data-act="ins-kind"][data-d="week"]'); await click(p, '[data-chart="w-pr"] .ix-cell'); await settle(p, 800);
    eq(await p.evaluate(() => localStorage.getItem('hayati-v1')), before, 'the records are untouched');
    const out = await p.evaluate(async () => (await buildBackup()).prefs['hayati-insights']); ok(JSON.parse(out).fitness.ex === 'سكوات', out);
    const v = await p.evaluate(() => validateBackup({ format: 'hayati-backup', schemaVersion: 2, days: {}, settings: {}, prefs: { 'hayati-insights': JSON.stringify({ worship: { mode: 'insights', kind: 'decade', x: '<b>' }, fitness: { metric: 'top', ex: 'a'.repeat(80) }, other: { mode: 'insights' } }) } }).clean.prefs['hayati-insights']);
    eq(JSON.parse(v), { worship: { mode: 'insights' }, fitness: { metric: 'top' } }); eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); srv.server.close(); bad.server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
