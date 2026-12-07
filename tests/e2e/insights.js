// Phase 3B dashboards: the shared aggregation layer and the local insight engine (js/insights-engine.js), the chart builders
// (js/charts.js), and the Insights mode of «عباداتي» and «رياضتي» in the browser (js/insights.js, css/insights.css).
// Synthetic data only (tests/fixtures/insights.js and the small snapshots below).
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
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
    'quran-small': () => out.push(q.today), 'quran-up': () => out.push(q.compare.diff), 'quran-total': () => out.push(q.total), 'quran-goal': () => out.push(q.goal, q.goalDays),
    'quran-best': () => out.push(q.best.pages, dayN(q.best.date)), 'adhkar': () => out.push(m.adhkar.anyDays), 'adhkar-both': () => out.push(m.adhkar.bothDays),
    'adhkar-one': () => out.push(m.adhkar.morningDays, m.adhkar.eveningDays),
    'gain': () => out.push(m.gain.diff, m.gain.from, m.gain.to), 'gain-ex': () => out.push(m.progression.delta.diff, m.progression.delta.from, m.progression.delta.to),
    'workouts-up': () => out.push(m.compare.diff), 'goal': () => out.push(m.goal.done), 'workouts': () => out.push(m.workouts), 'rest': () => out.push(m.rest), 'rest-cal': () => out.push(m.rest),
    'weeks': () => out.push(m.goal.weeksReached), 'minutes': () => out.push(m.minutes.total, m.minutes.known), 'pb': () => out.push(m.progression.pb.top.value, dayN(m.progression.pb.top.date)),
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
    eq([m.prayers.performed, m.prayers.missed, m.prayers.mosque, m.prayers.allFive, m.prayers.none], [9, 1, 1, 1, 4]);
    eq(m.prayers.by.maghrib, { performed: 1, missed: 1, none: 1 });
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
    eq(ins.encourage.id, 'rest-enc', 'a week of rest gets the rest encouragement');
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
        [ins.encourage, ins.sections.quranEnc, ins.sections.restEnc].filter(Boolean).forEach(e => { eq(e.type, 'encourage'); ok(!/\d/.test(e.en + e.ar), 'encouragement carries no numbers: ' + e.en); });
      }
    }
    ok(n > 60 && ids.size >= 10, `facts checked: ${n}, kinds: ${[...ids].join(',')}`);
  });
  await test('Insights: the same records give the same words, other periods may word it differently', () => {
    const s = F.rich(TODAY); eq(K.insights(W(s, { kind: 'month' })), K.insights(W(JSON.parse(JSON.stringify(s)), { kind: 'month' })));
    const seen = new Set(); for (let i = 0; i < 14; i++) { const e = K.insights(W(s, { anchor: K.shift('week', TODAY, -i) })).encourage; if (e) seen.add(e.en); }
    ok(seen.size >= 2, 'more than one wording across 14 weeks: ' + [...seen].join(' | '));
  });
  await test('Insights: a first record, a return after a gap, limited history and an empty period each get their own words', () => {
    eq(K.insights(W(F.firstDay(TODAY))).encourage.id, 'first'); eq(K.insights(Fi(F.firstDay(TODAY))).encourage.id, 'first');
    const back = F.rich(TODAY); for (let i = 1; i <= 9; i++) delete back.days[add(TODAY, -i)]; back.days[TODAY].workout = { name: 'Push', ex: [{ n: 'Push' }] };
    const wb = W(back); eq([wb.returning && wb.returning.gap, K.insights(wb).encourage.id, K.insights(Fi(back)).encourage.id], [9, 'back', 'back']);
    const stale = F.rich(TODAY); for (let i = 0; i <= 9; i++) delete stale.days[add(TODAY, -i)];
    const ws = W(stale); ok(ws.empty); eq([K.insights(ws).encourage.id, K.insights(ws).hero], ['empty', []]);
    eq(K.insights(W(snap({ '2026-11-25': { quran: { read: 3 } }, '2026-12-01': { quran: { read: 1 } } }), { anchor: '2026-12-01' })).encourage.id, 'limited');
  });
  await test('Wording: no guilt, streaks, scores, health or faith claims, no comparison with other people, in any message', () => {
    const BAD = /streak|lost|fail|should|must|behind|lazy|guilt|score|percent|health|burn|calorie|faith|reward|other people|سلسلة|خسرت|فشل|لازم|قصّرت|كسل|إيمان|أجر|ثواب|صحت|جسمك|حرق|غيرك|الناس|نسبة/i;
    const t2 = { ar: 'س', en: 's' }, sample = { pages: t2, when: t2, num: '3', diff: t2, prev: t2, goal: t2, days: t2, day: t2, n: t2, prayer: t2, set: t2, ex: 'X', from: t2, to: t2, min: t2, of: t2, v: t2, type: t2 };
    let n = 0; for (const [k, list] of Object.entries(K.LIB)) list.forEach((x, i) => { n++; const t = typeof x === 'function' ? x(sample) : x; ok(!BAD.test(t.ar + ' ' + t.en), `${k}[${i}]: ${t.ar} / ${t.en}`); });
    ok(n > 40, 'messages checked: ' + n);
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
  });
  await test('The engine and the charts are pure: no storage, network, DOM, timers or randomness, and the records are never changed', () => {
    const src = read('js/insights-engine.js') + read('js/charts.js'); ok(!/localStorage|fetch\(|XMLHttpRequest|document\.|setTimeout|Math\.random/.test(src));
    const s = F.rich(TODAY), before = JSON.stringify(s); W(s, { kind: 'year' }); Fi(s, { kind: 'year' }); K.insights(W(s)); K.insights(Fi(s)); eq(JSON.stringify(s), before);
  });
  await test('Offline and versioning: the dashboard files are in the shell cache, are not loaded at startup, and the version and cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'), idx = read('index.html');
    ['css/insights.css', 'js/insights-engine.js', 'js/charts.js', 'js/insights.js', 'js/projections.js'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(!/insights|charts\.js/.test(idx), 'nothing of the dashboards in index.html');
    ok(+(sw.match(/SHELL_CACHE = "hayati-shell-v(\d+)"/) || [])[1] >= 44, 'cache v44 or later'); ok(((app.match(/APP_VERSION = "([^"]+)"/) || [])[1] || '') >= '2026-12-07.30', 'version .30 or later');
  });

  // ---------- the dashboards (browser) ----------
  const browser = await launch(); const srv = await serve(); const bad = await serve(0, undefined, ['/js/insights.js']);
  const mk = async (opts = {}, data = F.rich(TODAY), hash = '#prayers', prefs = null, base = srv.url) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }, opts)); await ctx.clock.setFixedTime(NOW);
    if (data) await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); if (pr) localStorage.setItem('hayati-insights', JSON.stringify(pr)); } }, [data, prefs]);
    const p = await ctx.newPage(); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => p.reqs.push(new URL(r.url()).pathname)); p.ctx = ctx;
    await p.goto(base + hash); await settle(p, 1500); return p; };
  const INS = { worship: { mode: 'insights' }, fitness: { mode: 'insights' } };
  const ins = (kind = 'week', extra = {}) => ({ worship: { mode: 'insights', kind }, fitness: Object.assign({ mode: 'insights', kind }, extra) });
  const prefs = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-insights') || 'null'));
  const txt = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
  const click = async (p, sel) => { await p.click(sel); await settle(p, 700); };
  const dashFiles = p => p.reqs.filter(u => /\/(js\/(insights|insights-engine|charts)\.js|css\/insights\.css)$/.test(u));

  await test('Track stays the default: the tracking pages show the switch and load no dashboard file; Today is untouched', async () => {
    const p = await mk({}, F.rich(TODAY), '#prayers');
    ok(await p.$('.ins-switch [data-d="track"][aria-pressed="true"]'), 'Track is pressed on Worship'); ok(!(await p.$('.ix-page')));
    await p.goto(srv.url + '#gym'); await settle(p, 800); ok(await p.$('.ins-switch [data-id="fitness"][data-d="track"][aria-pressed="true"]'), 'and on Fitness');
    await p.goto(srv.url + '#today'); await settle(p, 800); ok(!(await p.$('#main .ins-switch, #main .ix-page')), 'nothing of it on Today');
    eq(dashFiles(p), [], 'no dashboard file requested'); eq(p.errs, []); await p.ctx.close(); });

  await test('Switching to Insights loads the dashboard files once, remembers the mode across a reload, and switches back', async () => {
    const p = await mk(); await click(p, '.ins-switch [data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="worship"]');
    eq(dashFiles(p).sort(), ['/css/insights.css', '/js/charts.js', '/js/insights-engine.js', '/js/insights.js'], 'the four files, js/projections.js already there or loaded with them');
    eq((await prefs(p)).worship.mode, 'insights'); ok((await txt(p, '#live')).length > 0, 'the change is announced');
    await p.reload(); await p.waitForSelector('.ix-page[data-area="worship"]'); ok(await p.$('.ins-switch [data-d="insights"][aria-pressed="true"]'));
    await click(p, '.ins-switch [data-d="track"]'); ok(!(await p.$('.ix-page'))); eq((await prefs(p)).worship.mode, 'track'); eq(p.errs, []); await p.ctx.close(); });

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
    await p.goto(srv.url + '#today'); await settle(p, 800); await click(p, '[data-act="prayer-open"][data-p="maghrib"]'); await click(p, '[data-act="prayer-set"][data-p="maghrib"][data-s="ontime"]');
    eq(await p.evaluate(() => state.days[todayKey()].prayers.maghrib), 'ontime', 'saved where it always was');
    await p.goto(srv.url + '#prayers'); await p.waitForSelector('.ix-page'); ok(await p.$('[data-chart="w-pr"] [data-d="2026-12-07|maghrib"].is-ontime'));
    eq(await p.evaluate(() => HayatiInsights.worship({ days: state.days, settings: S() }, { kind: 'week', today: todayKey() }).prayers.performed), before + 1);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Offline: once the app is cached, Insights opens with the network off', async () => {
    const p = await mk({ reducedMotion: 'no-preference' }); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-')).sort().pop(); if (!n) return false; const c = await caches.open(n); return !!(await c.match('js/insights.js')) && !!(await c.match('css/insights.css')); }, null, { timeout: 15000 });
    await p.ctx.setOffline(true); await p.reload(); await settle(p, 1000);
    await click(p, '.ins-switch [data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="worship"]', { timeout: 8000 });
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
