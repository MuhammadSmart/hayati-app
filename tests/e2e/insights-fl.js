// Phase 3B.3: the Learning («تعلّمي») dashboard. The engine's learning() model and its words (js/insights-engine.js), and the
// Insights mode of both course pages in the browser (js/insights.js, css/insights.css). The Finance dashboard went with the money
// page (2026-12-11.58). Synthetic data only (tests/fixtures/insights.js and the small snapshots below).
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..');
const D = require('../../js/projections.js'), K = require('../../js/insights-engine.js'), C = require('../../js/charts.js');
const F = require('../fixtures/insights.js');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TODAY = '2026-12-07', NOW = new Date('2026-12-07T15:30:00Z'); // a Monday; the week runs Saturday 5 to Friday 11 December
const add = F.add;
const cs = (courses, ygoals = {}) => ({ schemaVersion: 2, settings: {}, courses, ygoals, days: {} });
const course = (o = {}) => Object.assign({ cat: 'deen', title: 'Course', by: '', url: '', total: 0, done: 0, weekly: 0, status: 'active', log: [] }, o);
const LRN = (s, o = {}) => K.learning(s, Object.assign({ kind: 'week', today: TODAY }, o));
const FULL = (lang = 'ar') => F.full(TODAY, lang);
const snapOf = d => ({ days: d.days, courses: d.courses, settings: d.settings, ygoals: d.ygoals });
/* the numbers written in a sentence: "EGP 4,905.15", "Friday 27 Nov", "38 lessons" → 4905.15, 27, 38 */
const nums = t => (t.match(/\d[\d,]*(\.\d+)?/g) || []).map(x => +x.replace(/,/g, ''));

/* every number a learning fact may contain, taken from the model it was written from */
function allowed(id, m) {
  const p = m.period, out = [+p.start.slice(8), +p.end.slice(8), +p.start.slice(0, 4)], day = k => +k.slice(8);
  const c = (m.courses || [])[0];
  ({
    'milestone': () => out.push(m.milestone.n, day(m.milestone.date)), 'days-up': () => out.push(m.compare.diff), 'lessons-up': () => out.push(m.compare.diff),
    'top-course': () => out.push(c.inPeriod), 'lessons': () => out.push(m.lessons, m.courseCount), 'days': () => out.push(m.recordedDays), 'days-act': () => out.push(m.recordedDays),
    'best-day': () => out.push(day(m.best.date), m.best.n), 'goal': () => out.push(m.goal.done, m.goal.perWeek), 'weeks': () => out.push(m.goal.weeksReached, m.goal.perWeek)
  }[id] || (() => { throw new Error('unknown fact ' + id); }))();
  return out;
}

(async () => {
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
  await test('Insights: every number in a learning fact is a number of the model, over weeks, months and the year, in both languages', () => {
    const s = snapOf(FULL()), lab = k => ({ ar: k, en: k }); let n = 0;
    for (let i = 0; i < 16; i++) for (const [kind, step] of [['week', 7], ['month', 31]]) {
      const anchor = add(TODAY, -i * step); if (anchor < '2026-08-29') continue;
      for (const m of [LRN(s, { kind, anchor })]) {
        const ins = K.insights(m, { catLabel: lab }), msgs = ins.hero.concat(Object.values(ins.sections).filter(x => x && x.type === 'fact'));
        msgs.forEach(f => { const al = allowed(f.id, m); for (const lang of ['ar', 'en']) nums(f[lang]).forEach(v => { n++; ok(al.some(a => Math.abs(a - v) < 0.005), `${m.area} ${kind} ${anchor} ${f.id} ${lang}: ${v} in "${f[lang]}" (allowed ${al})`); }); });
        if (ins.spotlight) ok([m.lessons, m.goal && m.goal.done].includes(ins.spotlight.value), m.area + ' spotlight ' + ins.spotlight.id);
      }
    }
    for (const m of [LRN(s, { kind: 'year' })]) K.insights(m).hero.forEach(f => nums(f.en).forEach(v => { n++; ok(allowed(f.id, m).some(a => Math.abs(a - v) < 0.005), f.en); }));
    ok(n > 100, 'enough numbers checked: ' + n);
  });
  await test('Encouragement: at least 20 distinct wordings for lessons, covering a first record, a return, limited history, an empty period, goals and the rest', () => {
    const pool = p => Object.keys(K.LIB).filter(k => new RegExp(`^${p}[A-Z]`).test(k) && K.LIB[k].every(x => typeof x === 'object' && x.ar && x.en));
    for (const [p, area] of [['l', 'learning']]) {
      const keys = pool(p), words = keys.flatMap(k => K.LIB[k]);
      ok(words.length >= 20, area + ' ' + words.length); eq(new Set(words.map(w => w.ar)).size, words.length, area + ' all different (ar)'); eq(new Set(words.map(w => w.en)).size, words.length, area + ' (en)');
      ['First', 'Back', 'Limited', 'Empty', 'Small', 'Steady', 'Goal', 'Milestone', 'Progress', 'General'].forEach(s => ok(keys.includes(p + s), area + ' ' + s));
      Object.values(K.ENC[area]).forEach(k => ok(K.LIB[k], area + ' ' + k));
    }
    /* each situation reached from records */
    const lm = log => LRN(cs({ a: course({ log, total: 30, done: log.length + 2 }) }));
    eq(K.situation(lm(['2026-12-06'])), 'first'); eq(K.situation(lm(['2026-12-01', '2026-12-06'])), 'limited');
    eq(K.situation(K.learning(cs({ a: course({ log: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-07'], total: 30, done: 7, weekly: 2 }) }), { kind: 'week', today: TODAY })), 'goal');
    const s = snapOf(FULL()); eq(K.insights(LRN(s)).encourage, K.insights(LRN(s)).encourage, 'the same records, the same words');
  });
  await test('Wording: no judgment of amounts or of the person, no advice, no guilt or streaks, no made-up minutes or mastery, in any lesson message', () => {
    const bad = /(overspen|wasted|waste|frugal|spendthrift|irresponsib|careless|bad with|good with money|save more|cut back|you should|invest|stock|crypto|loan|interest rate|credit card|streak|lazy|failed|behind|shame|mastery|level up|minutes? of study|expert|مسرف|إسراف|تبذير|بخيل|لازم توفر|استثمر|قرض|فايدة|سلسلة|فشلت|مقصّر|متأخر عن|اتقنت|مستوى)/i;
    const all = ['l', 'lesson', 'topCourse'].flatMap(p => Object.keys(K.LIB).filter(k => k.startsWith(p)).flatMap(k => K.LIB[k]));
    const sample = new Proxy({}, { get: (o, k) => (k === 'pct' ? 1 : k === 'name' || k === 'title' ? 'x' : { ar: 'س', en: 'x', toString: () => '1' }) }); // any field a sentence asks for
    const texts = all.map(x => (typeof x === 'function' ? x(sample) : x)); ok(texts.length > 30, String(texts.length));
    texts.forEach(t => { ok(!bad.test(t.ar) && !bad.test(t.en), t.en + ' | ' + t.ar); });
  });

  // ---------- charts ----------
  await test('Charts: the donut takes a size class; the paired bars went with the money page; still version 3', () => {
    eq(C.pairs, undefined, 'no paired bars');
    ok(C.donut({ id: 'x', label: 'x', parts: [{ key: 'k', label: 'k', value: 1, text: '1' }], center: { value: '34,631.65', label: 'EGP', cls: 'is-xs' } }).includes('class="ix-dc is-xs"'));
    eq(C.version, 3);
  });

  await test('Offline and versioning: no new file to cache, the dashboards are still on demand, and the version and the cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'), idx = read('index.html');
    ['css/insights.css', 'js/insights-engine.js', 'js/charts.js', 'js/insights.js', 'js/projections.js'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(!/insights|charts\.js/.test(idx), 'nothing of the dashboards in index.html');
    ok(+(sw.match(/SHELL_CACHE = "hayati-shell-v(\d+)"/) || [])[1] >= 46, 'cache v46 or later'); ok(((app.match(/APP_VERSION = "([^"]+)"/) || [])[1] || '') >= '2026-12-07.32', 'version .32 or later');
  });


  // ---------- review of PR #18: reserved names, the weekly goal's scope ----------
  await test('Reserved names: course ids such as constructor, toString and __proto__ are added up exactly (imported and legacy data)', () => {
    /* JSON, as a backup or a legacy save gives it: "__proto__" here is an own key, not the prototype */
    const s = JSON.parse(`{"schemaVersion":2,"days":{},"settings":{},
      "courses":{"constructor":{"cat":"deen","title":"A","total":10,"done":3,"weekly":2,"status":"active","log":["2026-12-06","2026-12-06","2026-12-07"]},
        "__proto__":{"cat":"work","title":"B","total":0,"done":1,"weekly":1,"status":"active","log":["2026-12-06"]},
        "toString":{"cat":"work","title":"C","total":0,"done":1,"weekly":0,"status":"done","log":["2026-12-07"]}}}`);
    ok(Object.prototype.hasOwnProperty.call(s.courses, '__proto__') && Object.getPrototypeOf(s.courses) === Object.prototype, 'the fixture really holds an own "__proto__" key');
    const l = LRN(s); eq([l.lessons, l.courseCount], [5, 3]);
    eq(l.buckets.find(x => x.key === '2026-12-06').courses, [{ id: 'constructor', n: 2 }, { id: '__proto__', n: 1 }]);
    eq(l.buckets.find(x => x.key === '2026-12-07').courses.map(c => c.id).sort(), ['constructor', 'toString']);
    eq([l.goal.perWeek, l.goal.done, l.goal.other], [3, 5, 1], 'the weekly goal: constructor 2 + __proto__ 1; toString (finished) still counts');
  });
  await test('The weekly goal is one target for all lessons: active courses make the target, every lesson counts (finished, planned, no target); no past target is made up', () => {
    const s = cs({
      a: course({ title: 'Active 3', weekly: 3, log: ['2026-12-05', '2026-12-06'] }),
      b: course({ title: 'Active, no target', weekly: 0, log: ['2026-12-06'] }),
      c: course({ title: 'Finished', weekly: 4, status: 'done', log: ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-05', '2026-12-07'] }),
      d: course({ title: 'Planned', weekly: 2, status: 'plan' }),
      e: course({ title: 'Active 2', weekly: 2 }) });
    const w = LRN(s).goal;
    eq([w.perWeek, w.scope, w.from.map(c => [c.id, c.weekly]).sort(), w.done, w.other], [5, 'all-lessons', [['a', 3], ['e', 2]], 5, 3], 'this week: target 3 + 2, all five lessons, three outside the target courses');
    const prev = LRN(s, { anchor: '2026-11-30' }).goal;
    eq([prev.perWeek, prev.done, prev.other], [5, 3, 3], 'last week: lessons of the course finished since are kept, against the current target only');
    eq(LRN(s, { anchor: '2026-11-30' }).period.status, 'complete');
    s.courses.c.status = 'active'; eq(LRN(s).goal.perWeek, 9, 'the target follows today\'s settings'); s.courses.c.status = 'done';
    const month = LRN(s, { kind: 'month' }).goal; eq([month.done, month.other], [null, null], 'a month has no single week to count');
    const i = K.insights(LRN(s)); eq(i.spotlight.id, 'goal', 'five lessons against a target of five'); ok(/5/.test(i.spotlight.label.en) || i.spotlight.value === 5);
    delete s.courses.a; delete s.courses.e; eq(LRN(s).goal, null, 'no active course with a target: no weekly goal');
  });

  // ---------- follow-up review of PR #18: exact thresholds ----------
  await test('Exact thresholds: a percentage of a target reads 100 only once it is reached (199 of 200); ticks and fills follow the exact amounts', () => {
    const s = cs({ a: course({ title: 'A', total: 200, done: 199 }), b: course({ title: 'B', total: 200, done: 200 }), c: course({ title: 'C', total: 200, done: 149 }),
      d: course({ title: 'D', total: 200, done: 150 }), e: course({ title: 'E', total: 3, done: 2 }), f: course({ title: 'F', total: 200, done: 1 }) });
    const lm = LRN(s), by = id => lm.courses.find(c => c.id === id);
    eq(['a', 'b', 'c', 'd', 'e', 'f'].map(id => by(id).pct), [99, 100, 75, 75, 67, 1], 'rounded as before, but 100 only when every lesson is done');
    eq(['a', 'b', 'c'].map(id => [by(id).done, by(id).total, by(id).next]), [[199, 200, 200], [200, 200, null], [149, 200, 150]], 'the counts are unchanged');
    const pb = (v, max) => C.progress({ label: 'x', value: v, max, text: 't', ticks: [25, 50, 75] }), on = h => (h.match(/ix-tk is-on/g) || []).length;
    eq([pb(49, 200), pb(50, 200), pb(149, 200), pb(150, 200), pb(1499, 2000), pb(200, 200)].map(on), [0, 1, 2, 3, 2, 3], 'a tick is reached on the exact counts (1,499 of 2,000 is short of 75%)');
    ok(/--v:99\.9%/.test(pb(1999, 2000)) && /--v:100%/.test(pb(2000, 2000)), 'a bar is drawn full only at its target');
    const off = h => +(h.match(/--off:([\d.]+)/) || [])[1];
    ok(off(C.ring({ value: 9999, max: 10000, text: '99%', label: 'x' })) > 0 && off(C.ring({ value: 1, max: 1, text: '100%', label: 'x' })) === 0, 'a ring closes only at its target');
  });

  // ---------- the dashboards (browser) ----------
  const browser = await launch(); const srv = await serve();
  const mk = async (opts = {}, data = FULL(), hash = '#deen-courses', prefs = null) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }, opts)); await ctx.clock.setFixedTime(NOW);
    if (data) await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', typeof d === 'string' ? d : JSON.stringify(d)); if (pr) localStorage.setItem('hayati-insights', JSON.stringify(pr)); } }, [data, prefs]);
    const p = await ctx.newPage(); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => p.reqs.push(new URL(r.url()).pathname)); p.ctx = ctx;
    await p.goto(srv.url + hash); await settle(p, 1500); return p; };
  const INS = (kind) => ({ learning: Object.assign({ mode: 'insights' }, kind ? { kind } : {}) });
  const prefs = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-insights') || 'null'));
  const txt = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
  const click = async (p, sel) => { await p.click(sel); await settle(p, 700); };
  const dashFiles = p => p.reqs.filter(u => /\/(js\/(insights|insights-engine|charts)\.js|css\/insights\.css)$/.test(u));
  const model = (p, area, kind = 'month') => p.evaluate(([a, k]) => HayatiInsights[a]({ days: state.days, courses: state.courses, settings: S(), ygoals: state.ygoals }, { kind: k, today: todayKey() }), [area, kind]);

  await test('Track stays the default on the course page: the switch is there, no dashboard file loads, recording works as before; Today is untouched', async () => {
    const p = await mk({}, FULL());
    for (const h of ['#deen-courses']) { await p.goto(srv.url + h); await settle(p, 800); ok(await p.$('.ins-switch [data-id="learning"][data-d="track"][aria-pressed="true"]'), h); ok(await p.$('[data-form="course-add"]'), h + ' adds courses as before'); }
    await p.goto(srv.url + '#today'); await settle(p, 800); ok(!(await p.$('#main .ins-switch, #main .ix-page')), 'nothing of it on Today');
    eq(dashFiles(p), [], 'no dashboard file requested'); eq(p.errs, []); await p.ctx.close(); });

  await test('One Learning dashboard for the course page: the mode is remembered, deep links open it, the address bar keeps the usual route, and the removed field-courses links open Today', async () => {
    const p = await mk({}, FULL(), '#deen-courses'); await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="learning"]');
    await p.goto(srv.url + '#deen-courses'); await p.waitForSelector('.ix-page[data-area="learning"]'); eq((await prefs(p)).learning.mode, 'insights');
    await p.goto(srv.url + '#deen-courses/track'); await settle(p, 800); ok(!(await p.$('.ix-page'))); eq(await p.evaluate(() => location.hash), '#deen-courses');
    for (const old of ['#work-courses', '#work-courses/track']) { await p.goto(srv.url + old); await settle(p, 800); eq(await p.evaluate(() => location.hash), '#today', old + ' opens Today'); }
    await p.goto(srv.url + '#deen-courses'); await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await click(p, '.ix-area[href="#deen-courses/track"]'); ok(!(await p.$('.ix-page')) && await p.$('[data-form="course-add"][data-cat="deen"]'), 'an area opens its course page');
    ok(!(await p.$('a[href^="#work-courses"]')), 'no link to the removed page');
    eq(await prefs(p), { learning: { mode: 'track' } }); eq(p.errs, []); await p.ctx.close(); });

  await test('Learning on screen: a month calendar marks each lesson of a day, the day\'s detail lists its courses, unknown totals have no percentage, "Lesson done" records one', async () => {
    const d = FULL('en'), p = await mk({}, d, '#deen-courses', INS('month')); await p.waitForSelector('.ix-page[data-area="learning"]');
    const m = await model(p, 'learning'), two = m.buckets.find(b => b.n >= 2);
    eq(await p.$$eval(`[data-chart="l-act"] [data-d="${two.key}"] .l-on`, x => x.length), Math.min(4, two.n));
    await click(p, `[data-chart="l-act"] [data-d="${two.key}"]`); const det = await txt(p, '#ixd-l-act'); ok(det.includes(`${two.n} lessons`), det);
    ok(/total number of lessons isn't set/.test(await txt(p, '.ix-courses')), 'the Seerah has no total'); ok(!/The Seerah[^·]*%/.test(await txt(p, '.ix-courses')));
    ok(await p.$('.ix-courses a[href="https://example.com/tajweed"][target="_blank"][rel="noopener"]'), 'Continue opens the course link');
    const before = m.lessons; await click(p, '.ix-courses [data-act="course-lesson"][data-id="taj"]');
    eq(await p.evaluate(() => state.courses.taj.log.filter(k => k === todayKey()).length), d.courses.taj.log.filter(k => k === TODAY).length + 1, 'saved where it always was');
    eq((await model(p, 'learning')).lessons, before + 1); await p.waitForSelector('.ix-page[data-area="learning"]'); ok((await txt(p, '.ix-hero .ix-spot-n b')) === String(before + 1), 'and shown');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Choosing a point: touch or click updates the detail in place, arrow keys follow each chart (bars run left to right, the Arabic calendar right to left), Home and End jump', async () => {
    const p = await mk({}, FULL('en'), '#deen-courses', INS('week')); await p.waitForSelector('[data-chart="l-act"]');
    await p.evaluate(() => { document.querySelector('.ix-page').__keep = 1; });
    await p.focus('[data-chart="l-act"] [data-d="2026-12-06"]'); await p.keyboard.press('ArrowRight'); await settle(p, 300);
    eq(await p.evaluate(() => [document.activeElement.dataset.d, document.activeElement.getAttribute('aria-pressed')]), ['2026-12-07', 'true']);
    await p.keyboard.press('Home'); await settle(p, 300); eq(await p.evaluate(() => document.activeElement.dataset.d), '2026-12-05'); ok(/Saturday 5 December/.test(await txt(p, '#ixd-l-act')));
    await p.keyboard.press('End'); await settle(p, 300); ok(/Still to come/.test(await txt(p, '#ixd-l-act')), 'a day to come says so');
    eq(await p.evaluate(() => document.querySelector('.ix-page').__keep), 1, 'choosing never re-renders the page');
    /* time runs left to right in both languages on bars (the app's chart convention), so the left arrow is the earlier day; a calendar follows the reading direction */
    const a = await mk({}, FULL(), '#deen-courses', INS('week')); await a.waitForSelector('[data-chart="l-act"]');
    await a.focus('[data-chart="l-act"] [data-d="2026-12-06"]'); await a.keyboard.press('ArrowLeft'); await settle(a, 300);
    eq(await a.evaluate(() => document.activeElement.dataset.d), '2026-12-05', 'Arabic bars: left is the earlier day');
    await click(a, '[data-act="ins-kind"][data-d="month"]'); await a.waitForSelector('[data-chart="l-act"] .l-on');
    await a.focus('[data-chart="l-act"] [data-d="2026-12-06"]'); await a.keyboard.press('ArrowLeft'); await settle(a, 300);
    eq(await a.evaluate(() => document.activeElement.dataset.d), '2026-12-07', 'the Arabic calendar: left is the next day');
    eq(p.errs.concat(a.errs), []); await p.ctx.close(); await a.ctx.close(); });

  await test('First use and empty periods: no lessons yet leads to the lessons page; an empty period says so in its own words', async () => {
    const l = FULL(); l.courses = {}; const q = await mk({}, l, '#deen-courses', INS()); await q.waitForSelector('.ix-first');
    ok(await q.$('.ix-first a[href="#deen-courses/track"]') && !(await q.$('.ix-first a[href^="#work-courses"]'))); await q.ctx.close();
    const old = FULL('en'); Object.values(old.courses).forEach(c => { c.log = c.log.filter(k => k < '2026-12-01'); });
    const r = await mk({}, old, '#deen-courses', INS('week')); await r.waitForSelector('.ix-empty');
    const e = await txt(r, '.ix-empty'); ok(K.LIB.lEmpty.some(w => e.includes(w.en)), 'the learning words for an empty period: ' + e); ok(await r.$('.ix-courses'), 'the courses are still there to continue');
    eq(r.errs, []); await r.ctx.close(); });

  await test('Offline: once the app is cached, Learning opens with the network off', async () => {
    const p = await mk({ reducedMotion: 'no-preference' }, FULL()); await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-')).sort().pop(); if (!n) return false; const c = await caches.open(n); return !!(await c.match('js/insights.js')) && !!(await c.match('js/charts.js')); }, null, { timeout: 15000 });
    await p.ctx.setOffline(true); await p.reload(); await settle(p, 1000);
    await click(p, '.ins-switch [data-id="learning"][data-d="insights"]'); await p.waitForSelector('.ix-page[data-area="learning"]', { timeout: 8000 });
    eq(p.errs, []); await p.ctx.setOffline(false); await p.ctx.close(); });

  await test('Accessibility and layout: no serious axe finding and nothing wider than the screen, Arabic and English, light and dark, 360 px to desktop', async () => {
    for (const [w, lang, scheme] of [[390, 'ar', 'light'], [390, 'en', 'dark'], [360, 'ar', 'dark'], [820, 'en', 'light'], [1280, 'ar', 'light']]) for (const area of ['learning']) for (const kind of ['week', 'month', 'year']) {
      if (w !== 390 && kind === 'year') continue;
      const p = await mk({ viewport: { width: w, height: 900 }, colorScheme: scheme }, FULL(lang), '#deen-courses', INS(kind)); await p.waitForSelector('.ix-page');
      await p.evaluate(() => document.querySelectorAll('.ix-page details').forEach(d => { d.open = true; })); await p.evaluate(axeSrc);
      const v = await p.evaluate(async () => (await axe.run(document.getElementById('main'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes[0].target.join(' ')));
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => (e.className.baseVal ?? e.className) + ''));
      const tag = `${w} ${lang} ${scheme} ${area} ${kind}`; eq(v, [], tag); eq(wide, [], tag + ' overflow'); eq(await p.evaluate(() => document.documentElement.dir), lang === 'ar' ? 'rtl' : 'ltr', tag);
      eq(p.errs, [], tag); await p.ctx.close(); }
  });

  await test('Layout before the web font arrives: with a wide fallback font, nothing is wider than a 320 px screen', async () => {
    for (const lang of ['ar', 'en']) for (const area of ['learning']) for (const kind of ['week', 'month', 'year']) {
      const ctx = await browser.newContext({ viewport: { width: 320, height: 900 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce' }); await ctx.clock.setFixedTime(NOW);
      await ctx.route('**/css/fonts.css', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await ctx.addInitScript(([d, pr]) => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); localStorage.setItem('hayati-insights', JSON.stringify(pr)); }
        document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = 'html body, html body * { font-family: Verdana, Tahoma, "DejaVu Sans", sans-serif !important }'; document.head.appendChild(st); }); }, [FULL(lang), INS(kind)]);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(srv.url + '#deen-courses'); await p.waitForSelector('.ix-page'); await settle(p, 1000);
      const wide = await p.evaluate(() => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.ix-tw'); }).slice(0, 3).map(e => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' in .' + (e.parentElement.className.baseVal ?? e.parentElement.className)));
      eq(wide, [], `${lang} ${area} ${kind}`); eq(errs, []); await ctx.close(); }
  });

  await test('Motion: the page and its bars grow when motion is welcome; with reduced motion nothing moves', async () => {
    const m = await mk({ reducedMotion: 'no-preference' }, FULL(), '#deen-courses', INS('week')); await m.waitForSelector('.ix-page');
    await m.click('[data-act="ins-kind"][data-d="month"]'); await m.waitForSelector('.ix-page.ix-enter'); ok(await m.evaluate(() => document.getAnimations().length > 0), 'something moves');
    const r = await mk({}, FULL(), '#deen-courses', INS('week')); await r.waitForSelector('.ix-page'); await r.click('[data-act="ins-kind"][data-d="month"]'); await settle(r, 600);
    ok(!(await r.$('.ix-page.ix-enter'))); eq(await r.evaluate(() => document.getAnimations().map(a => a.animationName || a.constructor.name)), [], 'no animation runs');
    ok(!(await r.$('.ix-from')), 'no fill waits on a transition'); eq(m.errs.concat(r.errs), []); await m.ctx.close(); await r.ctx.close(); });

  await test('Backups: the Learning preferences travel in a backup and come back cleaned, an old Finance one dropped; the records are never written by the dashboards', async () => {
    const p = await mk({}, FULL(), '#deen-courses', INS('year')); await p.waitForSelector('.ix-page');
    const before = await p.evaluate(() => localStorage.getItem('hayati-v1'));
    await click(p, '[data-act="ins-kind"][data-d="week"]'); await click(p, '[data-chart="l-act"] .ix-bar'); await p.goto(srv.url + '#today'); await settle(p, 800);
    eq(await p.evaluate(() => localStorage.getItem('hayati-v1')), before, 'the records are untouched');
    eq(JSON.parse(await p.evaluate(async () => (await buildBackup()).prefs['hayati-insights'])).learning, { mode: 'insights', kind: 'week' });
    const v = await p.evaluate(() => validateBackup({ format: 'hayati-backup', schemaVersion: 2, days: {}, settings: {}, prefs: { 'hayati-insights': JSON.stringify({ finance: { mode: 'insights', kind: 'decade', ex: 'x', sel: { a: 1 } }, learning: { mode: 'nope', kind: 'month', metric: 'top' } }) } }).clean.prefs['hayati-insights']);
    eq(JSON.parse(v), { learning: { kind: 'month' } }, 'the old Finance preference is dropped'); eq(p.errs, []); await p.ctx.close(); });

  await test('Learning goals on first use: a weekly and a yearly goal show before any lesson, saying nothing is recorded yet (no empty bars)', async () => {
    const d = FULL('en'); Object.values(d.courses).forEach(c => { c.log = []; });
    const p = await mk({}, d, '#deen-courses', INS('month')); await p.waitForSelector('.ix-first');
    ok(await p.$('.ix-lgoals'), 'the goals card is there'); const g = await txt(p, '.ix-lgoals');
    const per = Object.values(d.courses).filter(c => c.status === 'active').reduce((a, c) => a + (+c.weekly || 0), 0);
    ok(g.includes(`Your current weekly goal: ${per} lessons`) && /No lessons recorded yet, so there is no progress to count/.test(g), g);
    ok(/No lessons recorded this year yet/.test(g) && /Target 150/.test(g), 'the year goal and its target'); ok(!(await p.$('.ix-lgoals [role="progressbar"]')), 'no progress bar without a lesson');
    ok(/Every lesson you record counts, even in a finished course/.test(g), 'what counts toward the goal');
    const n = FULL('en'); Object.values(n.courses).forEach(c => { c.log = []; c.weekly = 0; }); n.ygoals = {};
    const q = await mk({}, n, '#deen-courses', INS('month')); await q.waitForSelector('.ix-first'); ok(!(await q.$('.ix-lgoals')), 'no goal set: no goals card on first use');
    eq(p.errs.concat(q.errs), []); await p.ctx.close(); await q.ctx.close(); });

  await test('The weekly goal on screen names what it is made of and what counts, and a week with lessons outside it says how many', async () => {
    const p = await mk({}, FULL('en'), '#deen-courses', INS('week')); await p.waitForSelector('.ix-lgoals');
    const g = await txt(p, '.ix-lgoals'), m = await model(p, 'learning', 'week');
    ok(g.includes(`(${m.goal.from.map(c => `${c.title} ${c.weekly}`).join(' + ')})`), 'the courses that make the target: ' + g);
    ok(/even in a finished course/.test(g), 'finished courses still count');
    if (m.goal.other) ok(new RegExp(`Of these, ${m.goal.other} lessons? (is|are) in courses that aren't part of the goal now`).test(g), g);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Less repetition, clearer pictures: no fact twice on a page, course milestones', async () => {
    for (const [hash, area, kinds] of [['#deen-courses', 'learning', ['week', 'month', 'year']]]) for (const kind of kinds) for (const lang of ['ar', 'en']) {
      const p = await mk({}, FULL(lang), hash, INS(kind)); await p.waitForSelector(`.ix-page[data-area="${area}"]`);
      const facts = await p.$$eval('.ix-page .ix-fact', x => x.map(e => e.textContent.trim()));
      eq(facts.length, new Set(facts).size, `${area} ${kind} ${lang}: no fact repeated: ${facts.join(' | ')}`);
      ok(!(await p.$('.ix-hero .ix-metric.is-now')), 'no snapshot chip in the hero (the snapshots have their own cards)'); await p.ctx.close(); }
    const l = await mk({}, FULL('en'), '#deen-courses', INS('month')); await l.waitForSelector('.ix-courses');
    ok((await l.$$eval('.ix-courses .ix-pbar.has-tk .ix-tk', x => x.length)) >= 3, 'quarter ticks on course bars');
    const lm = await model(l, 'learning'), taj = lm.courses.find(c => c.id === 'taj'); ok(new RegExp(`Now: ${taj.pct >= 75 ? 'Past three quarters' : taj.pct >= 50 ? 'Past halfway' : 'Past a quarter'}`).test(await txt(l, '.ix-courses')), 'the last quarter reached, said as now');
    ok(!(await l.$('.ix-lact .ix-ch-n')), 'the lesson count is said once (the spotlight)');
    eq(l.errs, []); await l.ctx.close(); });

  await test('Exact thresholds on screen: 199 of 200 lessons reads 99% and "past three quarters", 149 of 200 "past halfway"', async () => {
    const d = FULL('en'); d.courses = { a: course({ title: 'Almost', total: 200, done: 199, log: ['2026-12-06'] }), b: course({ title: 'Below', total: 200, done: 149, log: ['2026-12-05'] }),
      c: course({ title: 'Whole', total: 200, done: 200, log: ['2026-12-04'] }) };
    const l = await mk({}, d, '#deen-courses', INS('month')); await l.waitForSelector('.ix-courses');
    const card = t => l.$$eval('.ix-course', (x, t) => { const e = x.find(c => c.querySelector('.ix-prog-h span').textContent.trim() === t); return e ? { t: e.textContent.replace(/\s+/g, ' '), on: e.querySelectorAll('.ix-tk.is-on').length } : null; }, t);
    const a = await card('Almost'), b = await card('Below'), c = await card('Whole');
    ok(/199 \/ 200 · 99%/.test(a.t) && /Now: Past three quarters/.test(a.t) && !/All its lessons done|100%/.test(a.t), '199 of 200: ' + a.t);
    ok(/149 \/ 200 · 75%/.test(b.t) && /Now: Past halfway/.test(b.t) && !/three quarters/.test(b.t) && b.on === 2, '149 of 200 has not passed three quarters: ' + b.t);
    ok(/200 \/ 200 · 100%/.test(c.t) && /Now: All its lessons done/.test(c.t) && c.on === 3, 'every lesson done: ' + c.t);
    eq(l.errs, []); await l.ctx.close(); });

  await test('Worship and Fitness are unchanged by money and courses in the same data, and Today keeps its cards', async () => {
    const d = FULL(), p = await mk({}, d, '#prayers', { worship: { mode: 'insights' }, fitness: { mode: 'insights' } }); await p.waitForSelector('.ix-page[data-area="worship"]');
    const w = await p.evaluate(() => HayatiInsights.worship({ days: state.days, settings: S(), money: state.money, courses: state.courses }, { kind: 'week', today: todayKey() }).prayers.performed);
    eq(w, K.worship({ days: d.days, settings: d.settings }, { kind: 'week', today: TODAY, passedToday: ['fajr', 'dhuhr', 'asr', 'maghrib'] }).prayers.performed);
    await p.goto(srv.url + '#gym'); await p.waitForSelector('.ix-page[data-area="fitness"]'); await p.goto(srv.url + '#today'); await settle(p, 900);
    ok(!(await p.$('#main .ix-page')), 'no dashboard on Today'); eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); srv.server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
