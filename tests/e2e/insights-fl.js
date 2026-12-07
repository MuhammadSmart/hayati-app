// Phase 3B.3: the Finance («مالي») and Learning («تعلّمي») dashboards. The engine's finance() and learning() models and their
// words (js/insights-engine.js), the paired bars (js/charts.js), and the Insights mode of #money and of both course pages in
// the browser (js/insights.js, css/insights.css). Synthetic data only (tests/fixtures/insights.js and the small snapshots below).
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..');
const D = require('../../js/projections.js'), K = require('../../js/insights-engine.js'), C = require('../../js/charts.js');
const F = require('../fixtures/insights.js');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TODAY = '2026-12-07', NOW = new Date('2026-12-07T15:30:00Z'); // a Monday; the week runs Saturday 5 to Friday 11 December
const add = F.add, pia = v => Math.round(v * 100);
/* a snapshot with transactions filed by month, as js/app.js files them */
const ms = (tx, settings = {}) => { const money = {}; tx.forEach(t => { const m = t.date.slice(0, 7); (money[m] = money[m] || { month: m, tx: [] }).tx.push(t); }); return { schemaVersion: 2, settings, money, days: {} }; };
const cs = (courses, ygoals = {}) => ({ schemaVersion: 2, settings: {}, courses, ygoals, days: {} });
const course = (o = {}) => Object.assign({ cat: 'deen', title: 'Course', by: '', url: '', total: 0, done: 0, weekly: 0, status: 'active', log: [] }, o);
const FIN = (s, o = {}) => K.finance(s, Object.assign({ kind: 'week', today: TODAY }, o));
const LRN = (s, o = {}) => K.learning(s, Object.assign({ kind: 'week', today: TODAY }, o));
const FULL = (lang = 'ar') => F.full(TODAY, lang);
const snapOf = d => ({ days: d.days, money: d.money, courses: d.courses, settings: d.settings, ygoals: d.ygoals });
/* the numbers written in a sentence: "EGP 4,905.15", "Friday 27 Nov", "38 lessons" → 4905.15, 27, 38 */
const nums = t => (t.match(/\d[\d,]*(\.\d+)?/g) || []).map(x => +x.replace(/,/g, ''));

/* every number a finance or learning fact may contain, taken from the model it was written from */
function allowed(id, m) {
  const p = m.period, out = [+p.start.slice(8), +p.end.slice(8), +p.start.slice(0, 4)], E = pi => Math.abs(pi) / 100, day = k => +k.slice(8), c0 = (m.cats || [])[0];
  const sv = (m.savings || []), open = sv.filter(g => !g.reached && g.saved > 0).sort((a, b) => b.pct - a.pct || a.remaining - b.remaining)[0], done = sv.find(g => g.reached);
  const c = (m.courses || [])[0];
  ({
    'milestone': () => out.push(m.milestone.n, day(m.milestone.date)), 'days-up': () => out.push(m.compare.diff), 'lessons-up': () => out.push(m.compare.diff),
    'top-cat': () => out.push(E(c0.amount), E(m.expense), c0.pct), 'one-cat': () => 0,
    'tx': () => out.push(m.txCount, m.recordedDays), 'tx-rec': () => out.push(m.txCount, m.recordedDays),
    'net': () => out.push(E(m.income), E(m.expense), E(m.net)), 'net-flow': () => out.push(E(m.income), E(m.expense), E(m.net)),
    'exp': () => out.push(E(m.expense), m.expCount), 'inc': () => out.push(E(m.income), m.incCount),
    'goal-done': () => out.push(E(done.target)), 'goal-left': () => out.push(E(open.remaining), open.pct, E(open.saved), E(open.target)),
    'top-course': () => out.push(c.inPeriod), 'lessons': () => out.push(m.lessons, m.courseCount), 'days': () => out.push(m.recordedDays), 'days-act': () => out.push(m.recordedDays),
    'best-day': () => out.push(day(m.best.date), m.best.n), 'goal': () => out.push(m.goal.done, m.goal.perWeek), 'weeks': () => out.push(m.goal.weeksReached, m.goal.perWeek)
  }[id] || (() => { throw new Error('unknown fact ' + id); }))();
  return out;
}

(async () => {
  // ---------- money: arithmetic, records, categories ----------
  await test('Money: income, expenses and the net are added in piastres (0.10 + 0.20 is 0.30), a negative net keeps its sign, EGP / ج.م', () => {
    const m = FIN(ms([{ id: 'a', t: 'exp', amt: 0.1, cat: 'Groceries', date: '2026-12-06' }, { id: 'b', t: 'exp', amt: 0.2, cat: 'Groceries', date: '2026-12-06' },
      { id: 'c', t: 'inc', amt: 1000.55, cat: 'Salary', date: '2026-12-05' }, { id: 'd', t: 'exp', amt: 1234.5, cat: 'Home', date: '2026-12-07' }]));
    eq([m.income, m.expense, m.net, m.incCount, m.expCount, m.txCount, m.recordedDays], [100055, 123480, -23425, 1, 3, 4, 3]);
    eq(m.cats.map(c => [c.key, c.amount, c.count]), [['Home', 123450, 1], ['Groceries', 30, 2]], '0.1 + 0.2 is exactly 30 piastres');
    eq(K.egp(m.net), { ar: '−234.25 ج.م', en: '−EGP 234.25' }); eq(K.egp(123480), { ar: '1,234.8 ج.م', en: 'EGP 1,234.8' });
    const i = K.insights(m); eq(i.spotlight.id, 'tx', 'a negative net is never the headline'); ok(/−234\.25 ج\.م/.test(i.sections.flow.ar) && /−EGP 234\.25/.test(i.sections.flow.en), i.sections.flow.en);
    /* only income: no expense card figures, no net, nothing called saved */
    const o = FIN(ms([{ id: 'x', t: 'inc', amt: 500, cat: 'Clients', date: '2026-12-06' }])), oi = K.insights(o);
    eq([o.expense, o.expCount, o.cats, o.sources.map(c => c.key)], [0, 0, [], ['Clients']], 'income never in the spending categories');
    eq([oi.spotlight.id, oi.sections.dist], ['tx', null]); ok(/Recorded income/.test(oi.sections.flow.en), oi.sections.flow.en);
  });
  await test('Money days: a day without a record is unknown (null, "none"), never zero; days to come are "future"; before the first record is "before"', () => {
    const m = FIN(ms([{ id: 'a', t: 'exp', amt: 40, cat: 'Transport', date: '2026-12-06' }, { id: 'b', t: 'inc', amt: 900, cat: 'Salary', date: '2026-12-01' }]));
    eq(m.buckets.map(b => [b.key.slice(8), b.state, b.inc, b.exp]), [['05', 'none', null, null], ['06', 'rec', null, 4000], ['07', 'none', null, null], ['08', 'future', null, null],
      ['09', 'future', null, null], ['10', 'future', null, null], ['11', 'future', null, null]]);
    const y = FIN(ms([{ id: 'a', t: 'exp', amt: 40, cat: 'Transport', date: '2026-11-06' }]), { kind: 'year' });
    eq(y.buckets.map(b => b.state).join(' '), 'before before before before before before before before before before rec none', 'the year by month');
  });
  await test('Records: a transaction in two month documents counts once, two real transactions of the same amount on one day count twice, edits and deletions show at once', () => {
    const t1 = { id: 'same', t: 'exp', amt: 50, cat: 'Fun', date: '2026-11-20' };
    const s = ms([t1, { id: 'r1', t: 'exp', amt: 25, cat: 'Eating out', date: '2026-12-06' }, { id: 'r2', t: 'exp', amt: 25, cat: 'Eating out', date: '2026-12-06' }]);
    s.money['2026-12'].tx.push(Object.assign({}, t1)); // the same record copied into another month's document
    const y = FIN(s, { kind: 'year' }); eq([y.txCount, y.expense], [3, 10000]); eq(y.cats.find(c => c.key === 'Eating out').count, 2, 'two lunches of 25 are two records');
    s.money['2026-12'].tx[0].amt = 30; eq(FIN(s).expense, 5500, 'an edited amount'); s.money['2026-12'].tx = s.money['2026-12'].tx.filter(t => t.id !== 'r2'); eq(FIN(s).expense, 3000, 'a deleted one');
  });
  await test('Records dated after today are left out everywhere: totals, categories, budgets, milestones and the first-record date', () => {
    const s = ms([{ id: 'a', t: 'exp', amt: 40, cat: 'Fun', date: '2026-12-06' }, { id: 'f', t: 'exp', amt: 999, cat: 'Fun', date: '2026-12-09' }, { id: 'g', t: 'inc', amt: 5, cat: 'Gift', date: '2026-12-20' }], { budgets: { Fun: 100 } });
    const m = FIN(s, { kind: 'month' }); eq([m.expense, m.income, m.txCount, m.cats[0].count, m.budgets.rows[0].spent], [4000, 0, 1, 1, 4000]);
    eq(FIN(ms([{ id: 'f', t: 'exp', amt: 9, cat: 'Fun', date: '2026-12-09' }])).since, null, 'only a future record: no history yet');
  });
  await test('Categories: the stored names as they are (custom and legacy included), exact totals and percentages against an independent count, income apart', () => {
    const d = FULL(), s = snapOf(d);
    for (const [kind, anchor] of [['week', TODAY], ['month', TODAY], ['month', '2026-10-10'], ['year', TODAY]]) {
      const m = FIN(s, { kind, anchor }), p = m.period, seen = new Set(), exp = {}, inc = {};
      Object.values(d.money).forEach(doc => doc.tx.forEach(t => { if (seen.has(t.id)) return; seen.add(t.id); if (t.date < p.start || t.date > p.end || t.date > TODAY) return;
        const o = t.t === 'inc' ? inc : exp; o[t.cat] = (o[t.cat] || 0) + pia(t.amt); }));
      const tag = kind + ' ' + p.start;
      const sorted = o => Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      eq(sorted(Object.fromEntries(m.cats.map(c => [c.key, c.amount]))), sorted(exp), tag + ' expenses'); eq(sorted(Object.fromEntries(m.sources.map(c => [c.key, c.amount]))), sorted(inc), tag + ' income');
      eq(m.expense, Object.values(exp).reduce((a, v) => a + v, 0), tag); m.cats.forEach(c => { eq(c.tx.reduce((a, t) => a + t.amount, 0), c.amount, c.key); eq(c.tx.length, c.count, c.key); eq(c.pct, Math.round(c.amount * 100 / m.expense)); });
      ok(m.cats.every((c, i) => !i || m.cats[i - 1].amount >= c.amount), tag + ' largest first');
    }
    ok(FIN(s, { kind: 'year' }).cats.some(c => c.key === 'Coffee'), 'a category the app no longer offers is kept');
    eq(FIN(ms([{ id: 'a', t: 'exp', amt: 5, date: '2026-12-06' }])).cats[0].key, 'Other', 'no category: "Other"');
    const one = K.insights(FIN(ms([{ id: 'a', t: 'exp', amt: 5, cat: 'Health', date: '2026-12-06' }, { id: 'b', t: 'exp', amt: 7, cat: 'Health', date: '2026-12-07' }])));
    ok(/one category: Health/.test(one.sections.dist.en), one.sections.dist.en);
  });
  await test('Budgets: today\'s monthly amounts against one month\'s spending, never scaled; a past month is compared with today\'s budgets and marked so', () => {
    const d = FULL(), s = snapOf(d), wk = FIN(s), mo = FIN(s, { kind: 'month' }), yr = FIN(s, { kind: 'year' }), nov = FIN(s, { kind: 'month', anchor: '2026-11-10' });
    for (const m of [wk, mo, yr]) { eq([m.budgets.month, m.budgets.current, m.budgets.from, m.budgets.to], ['2026-12', true, '2026-12-01', TODAY]); eq(m.budgets.rows.find(r => r.cat === 'Groceries').budget, 300000, 'never divided or multiplied'); }
    eq([nov.budgets.month, nov.budgets.current, nov.budgets.to], ['2026-11', false, '2026-11-30']); eq(nov.budgets.total, mo.budgets.total, 'the same budgets: there is no history of them');
    const r = mo.budgets.rows.find(x => x.cat === 'Eating out'); eq([r.spent - r.budget, r.over, r.remaining], [r.over, r.over, 0]); ok(r.over > 0, 'the fixture exceeds one budget');
    const spentDec = {}; const seen = new Set(); Object.values(d.money).forEach(doc => doc.tx.forEach(t => { if (seen.has(t.id)) return; seen.add(t.id); if (t.t === 'exp' && t.date >= '2026-12-01' && t.date <= TODAY) spentDec[t.cat] = (spentDec[t.cat] || 0) + pia(t.amt); }));
    eq(Object.fromEntries(mo.budgets.unset.map(u => [u.cat, u.spent])), Object.fromEntries(Object.entries(spentDec).filter(([c]) => !(c in d.settings.budgets))), 'spending without a budget, listed apart');
    eq(FIN(ms([{ id: 'a', t: 'exp', amt: 5, cat: 'Fun', date: '2026-12-06' }], { budgets: { Fun: 0, Home: 'x', Health: -4 } })).budgets.rows, [], 'zero, negative and invalid amounts are no budget');
  });
  await test('Savings goals: today\'s amounts, the same whatever period is on screen, rounded like the Money page; cash flow is never savings', () => {
    const goals = [{ id: 's1', name: 'Umrah', target: 1000, saved: 333.33 }, { id: 's2', name: 'Camera', target: 500, saved: 500 }, { id: 's3', name: 'Broken', target: 0, saved: 5 }];
    const s = ms([{ id: 'i', t: 'inc', amt: 9000, cat: 'Salary', date: '2026-12-01' }, { id: 'e', t: 'exp', amt: 10, cat: 'Fun', date: '2026-12-06' }], { savings: goals });
    const all = [FIN(s), FIN(s, { kind: 'month' }), FIN(s, { kind: 'year' }), FIN(s, { kind: 'month', anchor: '2026-03-01' })].map(m => m.savings);
    all.forEach(x => eq(x, all[0])); eq(all[0].map(g => [g.id, g.saved, g.target, g.remaining, g.pct, g.reached]), [['s1', 33333, 100000, 66667, 33, false], ['s2', 50000, 50000, 0, 100, true]]);
    eq(all[0][0].pct, Math.round(333.33 / 1000 * 100), 'as pct() on the Money page');
    const i = K.insights(FIN(s, { kind: 'month' })); ok(/“Camera” has reached/.test(i.sections.savings.en), i.sections.savings.en);
    const none = K.insights(FIN(ms([{ id: 'i', t: 'inc', amt: 9000, cat: 'Salary', date: '2026-12-01' }, { id: 'e', t: 'exp', amt: 10, cat: 'Fun', date: '2026-12-06' }]), { kind: 'month' }));
    eq([none.sections.savings, none.sections.savingsEnc], [null, null], 'a positive net with no goal says nothing about saving');
    [none, i].forEach(x => { const t = JSON.stringify(x); ok(!/you saved|you've saved|saved EGP|وفّرت|وفرت|ادّخرت|ادخرت/i.test(t), 'no "you saved" from cash flow: ' + t.slice(0, 200)); });
  });

  // ---------- lessons ----------
  await test('Lessons: two lessons on one day are two, the done counter never makes up a date, undo and deletion take a lesson away, later dates are left out', () => {
    const s = cs({ a: course({ title: 'Tajweed', log: ['2026-12-06', '2026-12-06', '2026-12-06', '2026-12-07', '2026-12-09'], done: 40, total: 60, weekly: 3 }) });
    let m = LRN(s); eq([m.lessons, m.recordedDays, m.courseCount, m.best], [4, 2, 1, { date: '2026-12-06', n: 3 }]);
    eq(m.buckets.map(b => b.n).join(','), '0,3,1,0,0,0,0'); eq(m.buckets[1].courses, [{ id: 'a', n: 3 }]); eq([m.courses[0].done, m.courses[0].logged, m.courses[0].next], [40, 4, 41]);
    s.courses.a.done = 55; eq(LRN(s).lessons, 4, 'editing the counter changes no lesson'); s.courses.a.log.splice(3, 1); eq(LRN(s).lessons, 3, 'undo');
    delete s.courses.a; m = LRN(s); eq([m.lessons, m.since, m.courses], [0, null, []], 'a deleted course leaves nothing behind');
  });
  await test('Courses: a total that is not set gives no percentage, done above the total is capped, progress and status are today\'s in every period', () => {
    const s = cs({ n: course({ title: 'No total', done: 9, log: ['2026-12-06'] }), o: course({ title: 'Over', total: 10, done: 12, log: ['2026-10-02'] }),
      f: course({ cat: 'work', title: 'Finished', total: 4, done: 4, status: 'done', log: ['2026-10-01', '2026-10-08'] }), z: course({ cat: 'other', title: 'Odd', status: 'zzz' }) });
    const dec = LRN(s, { kind: 'month' }), oct = LRN(s, { kind: 'month', anchor: '2026-10-15' }), by = (m, id) => m.courses.find(c => c.id === id);
    eq([by(dec, 'n').total, by(dec, 'n').pct, by(dec, 'n').next], [null, null, 10]); eq([by(dec, 'o').pct, by(dec, 'o').next], [100, null]);
    eq([by(dec, 'f').status, by(dec, 'f').inPeriod, by(oct, 'f').status, by(oct, 'f').inPeriod], ['done', 0, 'done', 2], 'October\'s lessons, today\'s status');
    eq(by(oct, 'f').pct, by(dec, 'f').pct, 'the same current progress in every period'); eq([by(dec, 'z').status, by(dec, 'z').cat], ['active', 'other']);
  });
  await test('Areas: religious lessons and courses in the field are added up apart, with today\'s counts of courses in progress and finished', () => {
    const d = FULL(), m = LRN(snapOf(d), { kind: 'year' });
    const want = k => Object.values(d.courses).filter(c => c.cat === k).reduce((a, c) => a + c.log.filter(x => x >= '2026-01-01' && x <= TODAY).length, 0);
    eq(m.areas.map(a => [a.key, a.lessons]), [['deen', want('deen')], ['work', want('work')]]); eq(m.lessons, want('deen') + want('work'));
    eq(m.areas.map(a => [a.active, a.finished, a.all]), [[2, 0, 2], [1, 1, 3]]);
  });
  await test('Goals: the weekly goal is the courses in progress now, added up; weeks at it count whole weeks; year lesson goals come from that year\'s dated lessons', () => {
    const log = []; for (let i = 0; i < 40; i++) { const k = add('2026-11-01', i); if (k <= TODAY && [0, 2, 4].includes(new Date(k + 'T12:00:00Z').getUTCDay())) log.push(k, k); }
    const s = cs({ a: course({ weekly: 4, log }), p: course({ weekly: 9, status: 'plan' }), f: course({ weekly: 5, status: 'done' }), y: course({ log: ['2025-05-05', '2025-05-06', '2026-12-25'] }) },
      { g1: { id: 'g1', title: 'Lessons', metric: 'lessons', target: 100, year: 2026, steps: [] }, g0: { id: 'g0', title: 'Old', metric: 'lessons', target: 10, year: 2025, steps: [] } });
    const w = LRN(s); eq([w.goal.perWeek, w.goal.done], [4, log.filter(k => k >= '2026-12-05').length], 'plan and finished courses add nothing');
    const nov = LRN(s, { kind: 'month', anchor: '2026-11-15' }); eq(nov.goal.done, null); ok(nov.goal.weeksReached >= 3 && nov.goal.weeksReached <= nov.goal.weeksWhole, JSON.stringify(nov.goal));
    eq(w.goals.map(g => [g.id, g.value]), [['g1', log.length]], 'this year, up to today: the lesson of 25 December is not counted');
    const y25 = LRN(s, { kind: 'year', anchor: '2025-06-01' }); eq([y25.goalsYear, y25.goalsAsOf, y25.goals.map(g => g.value)], [2025, '2025-12-31', [2]], 'a past year: its own lessons');
  });
  await test('Explore stays Explore\'s: reading, watching, bookmarks and started items are never lessons, and nothing is counted twice', () => {
    const s = cs({ a: course({ log: ['2026-12-06'] }) }), ts = Date.parse('2026-12-06T10:00:00Z');
    s.library = { done1: { cv: 2, c: ts }, done2: { cv: 2, c: ts + 3600e3 }, open: { st: 'started', f: ts, l: ts }, mark: { b: 1, f: ts } };
    const ev = D.events(s, { to: TODAY }), lib = ev.filter(e => e.src === 'library');
    ok(lib.some(e => e.kind === 'explore-consumed' && e.area === 'learning'), 'the fixture holds finished Explore items: ' + lib.map(e => e.kind).join(','));
    const m = LRN(s); eq([m.lessons, m.recordedDays, m.buckets[1].n], [1, 1, 1]); eq(LRN(cs({ a: course({ log: ['2026-12-06'] }) })).lessons, 1);
  });

  // ---------- words ----------
  await test('Insights: every number in a finance or learning fact is a number of the model, over weeks, months and the year, in both languages', () => {
    const s = snapOf(FULL()), lab = k => ({ ar: k, en: k }); let n = 0;
    for (let i = 0; i < 16; i++) for (const [kind, step] of [['week', 7], ['month', 31]]) {
      const anchor = add(TODAY, -i * step); if (anchor < '2026-08-29') continue;
      for (const m of [FIN(s, { kind, anchor }), LRN(s, { kind, anchor })]) {
        const ins = K.insights(m, { catLabel: lab }), msgs = ins.hero.concat(Object.values(ins.sections).filter(x => x && x.type === 'fact'));
        msgs.forEach(f => { const al = allowed(f.id, m); for (const lang of ['ar', 'en']) nums(f[lang]).forEach(v => { n++; ok(al.some(a => Math.abs(a - v) < 0.005), `${m.area} ${kind} ${anchor} ${f.id} ${lang}: ${v} in "${f[lang]}" (allowed ${al})`); }); });
        if (ins.spotlight) ok([m.net, m.txCount, m.lessons, m.goal && m.goal.done].includes(ins.spotlight.value), m.area + ' spotlight ' + ins.spotlight.id);
      }
    }
    for (const m of [FIN(s, { kind: 'year' }), LRN(s, { kind: 'year' })]) K.insights(m).hero.forEach(f => nums(f.en).forEach(v => { n++; ok(allowed(f.id, m).some(a => Math.abs(a - v) < 0.005), f.en); }));
    ok(n > 100, 'enough numbers checked: ' + n);
  });
  await test('Encouragement: at least 20 distinct wordings each for money and lessons, covering a first record, a return, limited history, an empty period, goals and the rest', () => {
    const pool = p => Object.keys(K.LIB).filter(k => new RegExp(`^${p}[A-Z]`).test(k) && K.LIB[k].every(x => typeof x === 'object' && x.ar && x.en));
    for (const [p, area] of [['m', 'finance'], ['l', 'learning']]) {
      const keys = pool(p), words = keys.flatMap(k => K.LIB[k]);
      ok(words.length >= 20, area + ' ' + words.length); eq(new Set(words.map(w => w.ar)).size, words.length, area + ' all different (ar)'); eq(new Set(words.map(w => w.en)).size, words.length, area + ' (en)');
      ['First', 'Back', 'Limited', 'Empty', 'Small', 'Steady', 'Goal', 'Milestone', 'Progress', 'General'].forEach(s => ok(keys.includes(p + s), area + ' ' + s));
      Object.values(K.ENC[area]).forEach(k => ok(K.LIB[k], area + ' ' + k));
    }
    /* each situation reached from records */
    const fm = tx => FIN(ms(tx)), lm = log => LRN(cs({ a: course({ log, total: 30, done: log.length + 2 }) }));
    eq(K.situation(fm([{ id: 'a', t: 'exp', amt: 4, cat: 'Fun', date: '2026-12-06' }])), 'first');
    eq(K.situation(fm([{ id: 'a', t: 'exp', amt: 4, cat: 'Fun', date: '2026-10-01' }, { id: 'b', t: 'exp', amt: 4, cat: 'Fun', date: '2026-10-02' }, { id: 'c', t: 'exp', amt: 4, cat: 'Fun', date: '2026-10-03' }, { id: 'd', t: 'exp', amt: 4, cat: 'Fun', date: '2026-12-07' }])), 'back');
    eq(K.situation(fm([{ id: 'a', t: 'exp', amt: 4, cat: 'Fun', date: '2026-11-01' }])), 'empty');
    eq(K.situation(lm(['2026-12-06'])), 'first'); eq(K.situation(lm(['2026-12-01', '2026-12-06'])), 'limited');
    eq(K.situation(K.learning(cs({ a: course({ log: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-07'], total: 30, done: 7, weekly: 2 }) }), { kind: 'week', today: TODAY })), 'goal');
    const s = snapOf(FULL()); eq(K.insights(FIN(s)).encourage, K.insights(FIN(s)).encourage, 'the same records, the same words');
  });
  await test('Wording: no judgment of amounts or of the person, no advice, no guilt or streaks, no made-up minutes or mastery, in any money or lesson message', () => {
    const bad = /(overspen|wasted|waste|frugal|spendthrift|irresponsib|careless|bad with|good with money|save more|cut back|you should|invest|stock|crypto|loan|interest rate|credit card|streak|lazy|failed|behind|shame|mastery|level up|minutes? of study|expert|مسرف|إسراف|تبذير|بخيل|لازم توفر|استثمر|قرض|فايدة|سلسلة|فشلت|مقصّر|متأخر عن|اتقنت|مستوى)/i;
    const all = ['m', 'l', 'fin', 'lesson', 'top', 'lBest', 'lGoal', 'lWeeks'].flatMap(p => Object.keys(K.LIB).filter(k => k.startsWith(p)).flatMap(k => K.LIB[k]));
    const sample = new Proxy({}, { get: (o, k) => (k === 'pct' ? 1 : k === 'name' || k === 'title' ? 'x' : { ar: 'س', en: 'x', toString: () => '1' }) }); // any field a sentence asks for
    const texts = all.map(x => (typeof x === 'function' ? x(sample) : x)); ok(texts.length > 60, String(texts.length));
    texts.forEach(t => { ok(!bad.test(t.ar) && !bad.test(t.en), t.en + ' | ' + t.ar); });
  });

  // ---------- charts ----------
  await test('Paired bars: two amounts per point on one axis, "not recorded" without a fill, other states drawn once, labels escaped, the chosen point marked', () => {
    const h = C.pairs({ id: 'm-flow', label: 'I&E', sel: 'b', scale: v => 'top ' + v, items: [{ key: 'a', x: '<1>', a: 100, b: null, state: 'rec', aria: 'A <x>' }, { key: 'b', x: '2', a: 50, b: 25, state: 'rec', aria: 'B' },
      { key: 'c', x: '3', a: null, b: null, state: 'none', aria: 'C' }, { key: 'd', x: '4', a: null, b: null, state: 'future', aria: 'D' }] });
    ok(h.includes('aria-label="A &lt;x&gt;"') && h.includes('&lt;1&gt;') && h.includes('aria-label="I&amp;E"'), 'escaped');
    eq((h.match(/class="ix-bf is-a"/g) || []).length, 2); eq((h.match(/is-b is-nil/g) || []).length, 1, 'the missing expense of day a'); ok(/is-a" style="--v:100%"/.test(h) && /is-b" style="--v:25%"/.test(h), 'one axis');
    eq((h.match(/data-d="c"[^>]*>\s*<span class="ix-bf"><\/span>/g) || []).length, 1, 'no record: one outline, not two bars');
    ok(/data-d="b" aria-pressed="true" tabindex="0"/.test(h) && /data-d="a" aria-pressed="false" tabindex="-1"/.test(h), 'roving focus'); ok(h.includes('top 100'), 'the axis top');
    ok(C.donut({ id: 'x', label: 'x', parts: [{ key: 'k', label: 'k', value: 1, text: '1' }], center: { value: '34,631.65', label: 'EGP', cls: 'is-xs' } }).includes('class="ix-dc is-xs"'));
    eq(C.version, 3);
  });

  await test('Offline and versioning: no new file to cache, the dashboards are still on demand, and the version and the cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'), idx = read('index.html');
    ['css/insights.css', 'js/insights-engine.js', 'js/charts.js', 'js/insights.js', 'js/projections.js'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(!/insights|charts\.js/.test(idx), 'nothing of the dashboards in index.html');
    ok(+(sw.match(/SHELL_CACHE = "hayati-shell-v(\d+)"/) || [])[1] >= 46, 'cache v46 or later'); ok(((app.match(/APP_VERSION = "([^"]+)"/) || [])[1] || '') >= '2026-12-07.32', 'version .32 or later');
  });

  // ---------- the dashboards (browser) ----------
  const browser = await launch(); const srv = await serve();
  const mk = async (opts = {}, data = FULL(), hash = '#money', prefs = null) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }, opts)); await ctx.clock.setFixedTime(NOW);
    if (data) await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); if (pr) localStorage.setItem('hayati-insights', JSON.stringify(pr)); } }, [data, prefs]);
    const p = await ctx.newPage(); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => p.reqs.push(new URL(r.url()).pathname)); p.ctx = ctx;
    await p.goto(srv.url + hash); await settle(p, 1500); return p; };
  const INS = (kind) => ({ finance: Object.assign({ mode: 'insights' }, kind ? { kind } : {}), learning: Object.assign({ mode: 'insights' }, kind ? { kind } : {}) });
  const prefs = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-insights') || 'null'));
  const txt = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
  const click = async (p, sel) => { await p.click(sel); await settle(p, 700); };
  const dashFiles = p => p.reqs.filter(u => /\/(js\/(insights|insights-engine|charts)\.js|css\/insights\.css)$/.test(u));
  const model = (p, area, kind = 'month') => p.evaluate(([a, k]) => HayatiInsights[a]({ days: state.days, money: state.money, courses: state.courses, settings: S(), ygoals: state.ygoals }, { kind: k, today: todayKey() }), [area, kind]);

  await test('Track stays the default on Money and both course pages: the switch is there, no dashboard file loads, recording works as before; Today is untouched', async () => {
    const p = await mk({}, FULL(), '#money');
    ok(await p.$('.ins-switch [data-id="finance"][data-d="track"][aria-pressed="true"]'), 'Money'); ok(await p.$('[data-form="tx-add"]'), 'the expense form is still there');
    for (const h of ['#deen-courses', '#work-courses']) { await p.goto(srv.url + h); await settle(p, 800); ok(await p.$('.ins-switch [data-id="learning"][data-d="track"][aria-pressed="true"]'), h); ok(await p.$('[data-form="course-add"]'), h + ' adds courses as before'); }
    await p.goto(srv.url + '#today'); await settle(p, 800); ok(!(await p.$('#main .ins-switch, #main .ix-page')), 'nothing of it on Today');
    eq(dashFiles(p), [], 'no dashboard file requested'); eq(p.errs, []); await p.ctx.close(); });

  await test('One Learning dashboard for both course pages: the mode is shared, deep links open it, and the address bar keeps the usual route', async () => {
    const p = await mk({}, FULL(), '#deen-courses'); await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="learning"]');
    await p.goto(srv.url + '#work-courses'); await p.waitForSelector('.ix-page[data-area="learning"]'); eq((await prefs(p)).learning.mode, 'insights');
    await p.goto(srv.url + '#money/insights'); await p.waitForSelector('.ix-page[data-area="finance"]'); eq(await p.evaluate(() => location.hash), '#money');
    await p.goto(srv.url + '#work-courses/track'); await settle(p, 800); ok(!(await p.$('.ix-page'))); eq(await p.evaluate(() => location.hash), '#work-courses');
    await p.goto(srv.url + '#deen-courses'); await settle(p, 800); ok(!(await p.$('.ix-page')), 'the course pages share one mode');
    await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await click(p, '.ix-area[href="#work-courses/track"]'); ok(!(await p.$('.ix-page')) && await p.$('[data-form="course-add"][data-cat="work"]'), 'an area opens its course page');
    eq(await prefs(p), { finance: { mode: 'insights' }, learning: { mode: 'track' } }); eq(p.errs, []); await p.ctx.close(); });

  await test('Finance on screen: the hero, the chart, its detail and its table say the same numbers as the model; the net needs both sides; nothing called a balance', async () => {
    const p = await mk({}, FULL('en'), '#money', INS('month')); await p.waitForSelector('.ix-page[data-area="finance"]');
    const m = await model(p, 'finance'), E = pi => (pi / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const hero = await txt(p, '.ix-hero'); [E(m.income), E(m.expense), E(m.net)].forEach(v => ok(hero.includes(v), v + ' in ' + hero));
    ok(/not a balance or savings/.test(hero), 'the net says what it is not');
    const b = m.buckets.find(x => x.inc !== null && x.exp !== null);
    if (b) { await click(p, `[data-chart="m-flow"] [data-d="${b.key}"]`); const det = await txt(p, '#ixd-m-flow'); ok(det.includes(E(b.inc)) && det.includes(E(b.exp)) && det.includes(E(b.inc - b.exp)), det); }
    const one = m.buckets.find(x => x.state === 'rec' && (x.inc === null) !== (x.exp === null));
    await click(p, `[data-chart="m-flow"] [data-d="${one.key}"]`); const d1 = await txt(p, '#ixd-m-flow'); ok(/not recorded/.test(d1) && !/Net recorded/.test(d1), d1);
    const none = m.buckets.find(x => x.state === 'none'); if (none) { await click(p, `[data-chart="m-flow"] [data-d="${none.key}"]`); ok(/Nothing recorded/.test(await txt(p, '#ixd-m-flow'))); }
    const rows = await p.$$eval('.ix-flowc .ix-table tbody tr', r => r.length); eq(rows, m.buckets.length);
    const cats = await p.$$eval('.ix-spend .ix-table tbody tr', r => r.map(x => [...x.children].map(c => c.textContent.trim())));
    eq(cats.map(r => r[1]), m.cats.map(c => 'EGP ' + E(c.amount))); eq(cats.map(r => r[3]), m.cats.map(c => String(c.count)));
    ok(!/balance:|your balance|you saved/i.test(await txt(p, '.ix-page')), 'no balance, no "you saved"'); eq(p.errs, []); await p.ctx.close(); });

  await test('Spending categories: six colours at most, the rest grouped with every one still listed in its detail and the table; one category and zero expenses handled', async () => {
    const many = FULL('en'); many.money = { '2026-12': { month: '2026-12', tx: ['Groceries', 'Eating out', 'Transport', 'Bills and rent', 'Home', 'Family', 'Health', 'Clothes', 'Coffee'].map((c, i) => ({ id: 'm' + i, t: 'exp', amt: 900 - i * 80, cat: c, date: '2026-12-0' + (1 + i % 6) })) } };
    const p = await mk({}, many, '#money', INS('month')); await p.waitForSelector('.ix-spend');
    eq(await p.$$eval('[data-chart="m-cat"] .ix-leg', l => l.length), 6); await click(p, '[data-chart="m-cat"] [data-d="__more"]');
    const det = await txt(p, '#ixd-m-cat'); ['Health', 'Clothes', 'Coffee', 'Family'].forEach(c => ok(det.includes(c), c + ' in ' + det));
    eq(await p.$$eval('.ix-spend .ix-table tbody tr', r => r.length), 9, 'all nine in the table'); await p.ctx.close();
    const inc = FULL('en'); inc.money = { '2026-12': { month: '2026-12', tx: [{ id: 'i', t: 'inc', amt: 100, cat: 'Gift', date: '2026-12-06' }] } };
    const q = await mk({}, inc, '#money', INS('month')); await q.waitForSelector('.ix-spend');
    ok(/No expenses recorded/.test(await txt(q, '.ix-spend')) && !(await q.$('[data-chart="m-cat"]')), 'no ring of income'); ok(/—/.test(await txt(q, '.ix-hero .ix-metric.is-exp')), 'expenses not recorded: a dash, not 0');
    eq(q.errs.concat(p.errs), []); await q.ctx.close(); });

  await test('Snapshots on screen: budgets and savings goals are marked "today", a past month says it uses today\'s budgets, the savings card is the same in every period', async () => {
    const p = await mk({}, FULL('en'), '#money', INS('month')); await p.waitForSelector('.ix-budget');
    ok(/Today/.test(await txt(p, '.ix-budget .ix-asof')) && /Today/.test(await txt(p, '.ix-savings .ix-asof')), 'marked as today');
    ok(/above the budget/.test(await txt(p, '.ix-budget')) && await p.$('.ix-bud.is-over'), 'over a budget, said in words');
    const sv1 = await txt(p, '.ix-savings .ix-nowg'); await click(p, '[data-act="ins-step"][data-d="-1"]');
    ok(/against your current budgets/.test(await txt(p, '.ix-budget')) && await p.$('.ix-budget.is-then'), 'November against today\'s budgets');
    eq(await txt(p, '.ix-savings .ix-nowg'), sv1, 'savings do not change with the period'); await click(p, '[data-act="ins-kind"][data-d="year"]');
    ok(/current month up to today/.test(await txt(p, '.ix-budget')), 'a year view says the budgets are this month\'s'); eq(p.errs, []); await p.ctx.close(); });

  await test('Learning on screen: a month calendar marks each lesson of a day, the day\'s detail lists its courses, unknown totals have no percentage, "Lesson done" records one', async () => {
    const d = FULL('en'), p = await mk({}, d, '#deen-courses', INS('month')); await p.waitForSelector('.ix-page[data-area="learning"]');
    const m = await model(p, 'learning'), two = m.buckets.find(b => b.n >= 2);
    eq(await p.$$eval(`[data-chart="l-act"] [data-d="${two.key}"] .l-on`, x => x.length), Math.min(4, two.n));
    await click(p, `[data-chart="l-act"] [data-d="${two.key}"]`); const det = await txt(p, '#ixd-l-act'); ok(det.includes(`${two.n} lessons`), det);
    ok(/total number of lessons isn't set/.test(await txt(p, '.ix-courses')), 'the Seerah has no total'); ok(!/The Seerah[^·]*%/.test(await txt(p, '.ix-courses')));
    ok(await p.$('.ix-courses a[href="https://example.com/tajweed"][target="_blank"][rel="noopener"]'), 'Continue opens the course link');
    const before = m.lessons; await click(p, '.ix-courses [data-act="course-lesson"][data-id="taj"]');
    eq(await p.evaluate(() => state.courses.taj.log.filter(k => k === todayKey()).length), d.courses.taj.log.filter(k => k === TODAY).length + 1, 'saved where it always was');
    eq((await model(p, 'learning')).lessons, before + 1); await p.waitForSelector('.ix-page[data-area="learning"]'); ok((await txt(p, '.ix-lact .ix-ch-n')) === String(before + 1), 'and shown');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Choosing a point: touch or click updates the detail in place, arrow keys follow each chart (bars run left to right, the Arabic calendar right to left), Home and End jump', async () => {
    const p = await mk({}, FULL('en'), '#money', INS('week')); await p.waitForSelector('[data-chart="m-flow"]');
    await p.evaluate(() => { document.querySelector('.ix-page').__keep = 1; });
    await p.focus('[data-chart="m-flow"] [data-d="2026-12-06"]'); await p.keyboard.press('ArrowRight'); await settle(p, 300);
    eq(await p.evaluate(() => [document.activeElement.dataset.d, document.activeElement.getAttribute('aria-pressed')]), ['2026-12-07', 'true']);
    await p.keyboard.press('Home'); await settle(p, 300); eq(await p.evaluate(() => document.activeElement.dataset.d), '2026-12-05'); ok(/Saturday 5 December/.test(await txt(p, '#ixd-m-flow')));
    await p.keyboard.press('End'); await settle(p, 300); ok(/Still to come/.test(await txt(p, '#ixd-m-flow')), 'a day to come says so');
    eq(await p.evaluate(() => document.querySelector('.ix-page').__keep), 1, 'choosing never re-renders the page');
    /* time runs left to right in both languages on bars (the app's chart convention), so the left arrow is the earlier day; a calendar follows the reading direction */
    const a = await mk({}, FULL(), '#money', { finance: { mode: 'insights', kind: 'week' }, learning: { mode: 'insights', kind: 'month' } }); await a.waitForSelector('[data-chart="m-flow"]');
    await a.focus('[data-chart="m-flow"] [data-d="2026-12-06"]'); await a.keyboard.press('ArrowLeft'); await settle(a, 300);
    eq(await a.evaluate(() => document.activeElement.dataset.d), '2026-12-05', 'Arabic bars: left is the earlier day');
    await a.goto(srv.url + '#deen-courses'); await a.waitForSelector('[data-chart="l-act"]').catch(() => 0);
    await a.focus('[data-chart="l-act"] [data-d="2026-12-06"]'); await a.keyboard.press('ArrowLeft'); await settle(a, 300);
    eq(await a.evaluate(() => document.activeElement.dataset.d), '2026-12-07', 'the Arabic calendar: left is the next day');
    eq(p.errs.concat(a.errs), []); await p.ctx.close(); await a.ctx.close(); });

  await test('First use and empty periods: no money yet offers the first expense; no lessons yet leads to both course pages; an empty period says so in its own words', async () => {
    const f = FULL(); f.money = {}; const p = await mk({}, f, '#money', INS()); await p.waitForSelector('.ix-first');
    ok(!(await p.$('.ix-hero')) && !(await p.$('.ix-period')), 'no hero of zeros, nothing to walk'); ok(await p.$('.ix-savings') && !(await p.$('.ix-budget')), 'savings goals still show; budgets wait for the first expense');
    await click(p, '[data-act="ins-record"][data-d="expense"]'); ok(await p.$('.sheet-bg.open'), 'the expense sheet opens'); await p.ctx.close();
    const l = FULL(); l.courses = {}; const q = await mk({}, l, '#work-courses', INS()); await q.waitForSelector('.ix-first');
    ok(await q.$('.ix-first a[href="#deen-courses/track"]') && await q.$('.ix-first a[href="#work-courses/track"]')); await q.ctx.close();
    const old = FULL('en'); Object.values(old.courses).forEach(c => { c.log = c.log.filter(k => k < '2026-12-01'); });
    const r = await mk({}, old, '#deen-courses', INS('week')); await r.waitForSelector('.ix-empty');
    const e = await txt(r, '.ix-empty'); ok(K.LIB.lEmpty.some(w => e.includes(w.en)), 'the learning words for an empty period: ' + e); ok(await r.$('.ix-courses'), 'the courses are still there to continue');
    eq(r.errs, []); await r.ctx.close(); });

  await test('Offline: once the app is cached, Finance and Learning open with the network off', async () => {
    const p = await mk({ reducedMotion: 'no-preference' }, FULL(), '#money'); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-')).sort().pop(); if (!n) return false; const c = await caches.open(n); return !!(await c.match('js/insights.js')) && !!(await c.match('js/charts.js')); }, null, { timeout: 15000 });
    await p.ctx.setOffline(true); await p.reload(); await settle(p, 1000);
    await click(p, '.ins-switch [data-id="finance"][data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="finance"]', { timeout: 8000 });
    await p.goto(srv.url + '#deen-courses'); await settle(p, 800); await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="learning"]');
    eq(p.errs, []); await p.ctx.setOffline(false); await p.ctx.close(); });

  await test('Accessibility and layout: no serious axe finding and nothing wider than the screen, Arabic and English, light and dark, 360 px to desktop', async () => {
    for (const [w, lang, scheme] of [[390, 'ar', 'light'], [390, 'en', 'dark'], [360, 'ar', 'dark'], [820, 'en', 'light'], [1280, 'ar', 'light']]) for (const area of ['finance', 'learning']) for (const kind of ['week', 'month', 'year']) {
      if (w !== 390 && kind === 'year') continue;
      const p = await mk({ viewport: { width: w, height: 900 }, colorScheme: scheme }, FULL(lang), area === 'finance' ? '#money' : '#deen-courses', INS(kind)); await p.waitForSelector('.ix-page');
      await p.evaluate(() => document.querySelectorAll('.ix-page details').forEach(d => { d.open = true; })); await p.evaluate(axeSrc);
      const v = await p.evaluate(async () => (await axe.run(document.getElementById('main'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes[0].target.join(' ')));
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => (e.className.baseVal ?? e.className) + ''));
      const tag = `${w} ${lang} ${scheme} ${area} ${kind}`; eq(v, [], tag); eq(wide, [], tag + ' overflow'); eq(await p.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr', tag);
      eq(p.errs, [], tag); await p.ctx.close(); }
  });

  await test('Layout before the web font arrives: with a wide fallback font, nothing is wider than a 320 px screen', async () => {
    for (const lang of ['ar', 'en']) for (const area of ['finance', 'learning']) for (const kind of ['week', 'month', 'year']) {
      const ctx = await browser.newContext({ viewport: { width: 320, height: 900 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }); await ctx.clock.setFixedTime(NOW);
      await ctx.route('**/css/fonts.css', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); localStorage.setItem('hayati-insights', JSON.stringify(pr)); }
        document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = 'html body, html body * { font-family: Verdana, Tahoma, "DejaVu Sans", sans-serif !important }'; document.head.appendChild(st); }); }, [FULL(lang), INS(kind)]);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(srv.url + (area === 'finance' ? '#money' : '#deen-courses')); await p.waitForSelector('.ix-page'); await settle(p, 1000);
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' in .' + (e.parentElement.className.baseVal ?? e.parentElement.className)));
      eq(wide, [], `${lang} ${area} ${kind}`); eq(errs, []); await ctx.close(); }
  });

  await test('Motion: the paired bars grow when motion is welcome; with reduced motion nothing moves', async () => {
    const m = await mk({ reducedMotion: 'no-preference' }, FULL(), '#money', INS('week')); await m.waitForSelector('.ix-page');
    await m.click('[data-act="ins-kind"][data-d="month"]'); await m.waitForSelector('.ix-page.ix-enter'); ok(await m.evaluate(() => document.getAnimations().length > 0), 'something moves');
    const r = await mk({}, FULL(), '#money', INS('week')); await r.waitForSelector('.ix-page'); await r.click('[data-act="ins-kind"][data-d="month"]'); await settle(r, 600);
    ok(!(await r.$('.ix-page.ix-enter'))); eq(await r.evaluate(() => document.getAnimations().map(a => a.animationName || a.constructor.name)), [], 'no animation runs');
    ok(!(await r.$('.ix-pair .ix-bf.ix-from')), 'no fill waits on a transition'); eq(m.errs.concat(r.errs), []); await m.ctx.close(); await r.ctx.close(); });

  await test('Backups: the Finance and Learning preferences travel in a backup and come back cleaned; the records are never written by the dashboards', async () => {
    const p = await mk({}, FULL(), '#money', INS('year')); await p.waitForSelector('.ix-page');
    const before = await p.evaluate(() => localStorage.getItem('hayati-v1'));
    await click(p, '[data-act="ins-kind"][data-d="week"]'); await click(p, '[data-chart="m-flow"] .ix-bar'); await p.goto(srv.url + '#deen-courses'); await settle(p, 800);
    eq(await p.evaluate(() => localStorage.getItem('hayati-v1')), before, 'the records are untouched');
    eq(JSON.parse(await p.evaluate(async () => (await buildBackup()).prefs['hayati-insights'])), { finance: { mode: 'insights', kind: 'week' }, learning: { mode: 'insights', kind: 'year' } });
    const v = await p.evaluate(() => validateBackup({ format: 'hayati-backup', schemaVersion: 2, days: {}, settings: {}, prefs: { 'hayati-insights': JSON.stringify({ finance: { mode: 'insights', kind: 'decade', ex: 'x', sel: { a: 1 } }, learning: { mode: 'nope', kind: 'month', metric: 'top' } }) } }).clean.prefs['hayati-insights']);
    eq(JSON.parse(v), { finance: { mode: 'insights' }, learning: { kind: 'month' } }); eq(p.errs, []); await p.ctx.close(); });

  await test('Worship and Fitness are unchanged by money and courses in the same data, and Today keeps its cards', async () => {
    const d = FULL(), p = await mk({}, d, '#prayers', { worship: { mode: 'insights' }, fitness: { mode: 'insights' } }); await p.waitForSelector('.ix-page[data-area="worship"]');
    const w = await p.evaluate(() => HayatiInsights.worship({ days: state.days, settings: S(), money: state.money, courses: state.courses }, { kind: 'week', today: todayKey() }).prayers.performed);
    eq(w, K.worship({ days: d.days, settings: d.settings }, { kind: 'week', today: TODAY, passedToday: ['fajr', 'dhuhr', 'asr', 'maghrib'] }).prayers.performed);
    await p.goto(srv.url + '#gym'); await p.waitForSelector('.ix-page[data-area="fitness"]'); await p.goto(srv.url + '#today'); await settle(p, 900);
    ok(!(await p.$('#main .ix-page')), 'no dashboard on Today'); eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); srv.server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
