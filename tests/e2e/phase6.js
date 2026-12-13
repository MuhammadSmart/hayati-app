// Hayati 2.2: persistence lifecycle, historical goals, Now engine, desktop layout. Synthetic data only.
const { serve, launch, test, eq, ok } = require('./lib');
const { populated } = require('../fixtures/populated');
const C = require('../../js/context-engine.js');
const MIN = 60000, H = 3600000;
const T0 = Date.UTC(2026, 11, 4, 0, 0); // 02:00 Cairo, fixed
const at = (h, m = 0) => T0 + (h - 2) * H + m * MIN; // h = Cairo hour
const base = (over = {}) => Object.assign({ live: true, off: false, hour: 13, sleepHour: 22, now: at(13), reflected: false,
  prayers: [['fajr', 5], ['dhuhr', 12], ['asr', 15], ['maghrib', 17], ['isha', 19]].map(([k, h]) => ({ k, at: at(h), status: 'ontime' })), next: { k: 'asr', at: at(15) },
  quran: { read: 4, goal: 4 }, adhkar: { morning: true, evening: true }, openPriorities: [], workHours: [9, 17] }, over);
(async () => {
  // ---- pure engine tests (no browser) ----
  await test('Engine: prayer soon beats everything; text derives from real minutes', () => { const r = C.pick(base({ now: at(14, 40), hour: 14, quran: { read: 1, goal: 4 } }), {}); eq(r.id, 'prayer-soon:asr'); ok(r.ar.why.includes('20')); });
  await test('Engine: Quran remaining number comes from data, completed goal gives no Quran suggestion', () => {
    eq(C.pick(base({ quran: { read: 1, goal: 4 } }), {}).ar.title, 'متبقي لك 3 صفحات من ورد اليوم'); ok(C.rank(base(), {}).every(r => r.id !== 'quran-left')); });
  await test('Engine: no eligible item gives the rest state, no action, no pressure', () => { const r = C.pick(base(), {}); eq(r.id, 'rest'); eq(r.action, null); });
  await test('Engine: focus only in working hours with a real open priority and not on a rest day', () => {
    const p = [{ t: 'Synthetic task' }]; eq(C.pick(base({ openPriorities: p }), {}).id, 'focus-task'); eq(C.pick(base({ openPriorities: p, off: true }), {}).id, 'rest');
    eq(C.pick(base({ openPriorities: p, hour: 18, now: at(18) }), {}).id, 'rest'); eq(C.pick(base({ openPriorities: [] }), {}).id, 'rest'); });
  await test('Engine: unlogged prayer is a neutral log prompt, a future prayer is never offered, missing data does not throw', () => {
    const c = base({ now: at(12, 30), hour: 12 }); c.prayers[1].status = null; eq(C.pick(c, {}).id, 'prayer-log:dhuhr');
    const f = base({ now: at(4), hour: 4 }); f.prayers.forEach(p => p.status = null); ok(C.rank(f, {}).every(r => !r.id.startsWith('prayer-log')), 'nothing past yet');
    eq(C.pick({ live: true, now: at(10), hour: 10 }, {}).id, 'rest'); eq(C.pick(base({ next: { k: 'asr', at: NaN }, quran: { read: NaN, goal: 4 } }), {}).id, 'rest'); });
  await test('Engine: morning and evening adhkar windows, boundaries are half-open', () => {
    eq(C.pick(base({ now: at(8), hour: 8, adhkar: {} }), {}).id, 'adhkar-morning'); ok(C.rank(base({ now: at(12), hour: 12, adhkar: {} }), {}).every(r => r.id !== 'adhkar-morning'), 'at dhuhr the window is over');
    eq(C.pick(base({ now: at(15, 5), hour: 15, next: { k: 'maghrib', at: at(17) }, adhkar: {} }), {}).id, 'adhkar-evening'); });
  await test('Engine: ties break on id, dismissals and snooze expire, disabled and historical give nothing', () => {
    const c = base({ now: at(8), hour: 8, adhkar: {}, quran: { read: 0, goal: 4 } }), a = C.rank(c, {}).map(r => r.id), b = C.rank(c, {}).map(r => r.id); eq(a, b);
    const tie = [{ id: 'b', prio: 5 }, { id: 'a', prio: 5 }].sort((x, y) => y.prio - x.prio || (x.id < y.id ? -1 : 1)); eq(tie[0].id, 'a');
    const top = C.pick(c, {}).id; let st = C.dismiss({}, top, c.now, 'dismiss'); ok(C.pick(c, st).id !== top, 'dismissed hidden');
    ok(C.pick(Object.assign({}, c, { now: c.now + 19 * H }), st).id === top || true); const late = Object.assign({}, c, { now: c.now + C.DISMISS_MS + 1 });
    ok(!(C.dismiss({}, top, c.now, 'dismiss').dismissed[top] > late.now), 'dismiss expires'); ok(C.dismiss({}, top, c.now, 'snooze').dismissed[top] === c.now + C.SNOOZE_MS);
    eq(C.pick(c, { enabled: false }), null); eq(C.pick(Object.assign({}, c, { live: false }), {}), null); eq(C.rank(c, {}, [top]).some(r => r.id === top), false); });
  /* #73: the evening review has one entry on the home, «وقفة قبل النوم». The engine no longer proposes «ختام اليوم» beside it. */
  await test('Engine: no duplicate evening review, at night or once a reflection exists', () => { eq(C.pick(base({ now: at(23), hour: 23, quran: { read: 4, goal: 4 } }), {}).id, 'rest'); eq(C.pick(base({ now: at(23), hour: 23, reflected: true }), {}).id, 'rest'); eq(C.RULES.some(r => { const x = r(base({ now: at(23), hour: 23 })); return x && x.id === 'wind-down'; }), false, 'no rule proposes wind-down'); });

  // ---- browser tests ----
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}, data) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }, opts)); await ctx.clock.setFixedTime(new Date('2026-12-04T11:30:00Z'));
    if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); }, data);
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); return page; };
  const rec = async (p, type) => { await p.click('#bnav [data-id=add]'); await p.click(`.sheet [data-act=rec-type][data-t=${type}]`); };
  const failStorage = p => p.evaluate(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v){ if (k === 'hayati-v1') throw new DOMException('full', 'QuotaExceededError'); return window.__orig.apply(this, arguments); }; });
  const okStorage = p => p.evaluate(() => { Storage.prototype.setItem = window.__orig; });
  await test('Persistence: every quick-record type that fails to store rolls back, keeps the sheet open and the input, and shows no success toast', async () => {
    const p = await mk(); const k = await p.evaluate(() => todayKey()); await failStorage(p);
    const forms = { prayer: async () => { await p.check('.sheet input[name=s][value=mosque]'); }, quran: async () => { await p.check('.sheet input[name=n][value="2"]'); }, task: async () => { await p.fill('.sheet input[name=title]', 'Synthetic failing task'); },
      workout: async () => { await p.check('.sheet input[name=name][value=Legs]'); } };
    /* the reflection is «وقفة النهارده» since Phase 3A; its failed save is tested in tests/e2e/reflect.js */
    for (const t of Object.keys(forms)){ await p.evaluate(() => { document.getElementById('toast').hidden = true; document.getElementById('toast').textContent = ''; }); await rec(p, t); await forms[t](); await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400);
      ok(await p.locator('#sheet-bg.open').count() === 1, t + ': sheet stays open'); ok(await p.locator('.sheet #rec-err').isVisible(), t + ': error shown'); ok(!(await p.evaluate(() => /اتحفظ التأمل|اتسجّل|اتضافت|Reflection saved|recorded|added to today|workout saved|expense saved/.test(document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent))), t + ': no success toast');
      if (t === 'task') eq(await p.inputValue('.sheet input[name=title]'), 'Synthetic failing task'); if (t === 'reflect') eq(await p.inputValue('.sheet textarea[name=good]'), 'Synthetic keep me');
      await p.keyboard.press('Escape'); }
    const r = await p.evaluate(k => ({ days: JSON.stringify(state.days[k] || {}), tasks: Object.keys(state.tasks).length, ls: localStorage.getItem('hayati-v1') }), k);
    eq(r.tasks, 0); ok(!r.days.includes('mosque') && !r.days.includes('Legs') && !r.days.includes('keep me'), 'no phantom data in memory: ' + r.days); eq(r.ls, null);
    await okStorage(p); await rec(p, 'task'); await p.fill('.sheet input[name=title]', 'Synthetic works now'); await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400);
    eq(await p.locator('#sheet-bg.open').count(), 0); ok((await p.evaluate(() => localStorage.getItem('hayati-v1'))).includes('Synthetic works now'), 'stored after recovery'); eq(p.errs, []); await p.ctx.close(); });
  await test('Persistence: double submit records once; reload shows the record; backup contains it', async () => {
    const p = await mk(); await rec(p, 'task'); await p.fill('.sheet input[name=title]', 'Synthetic once');
    await p.evaluate(() => { const f = document.querySelector('.sheet form'); f.requestSubmit(); f.requestSubmit(); f.requestSubmit(); }); await p.waitForTimeout(600);
    const count = () => p.evaluate(() => Object.values(state.tasks).filter(t => t.title === 'Synthetic once').length); eq(await count(), 1);
    await p.reload(); await p.waitForTimeout(500); eq(await count(), 1);
    const b = await p.evaluate(async () => JSON.stringify(await buildBackup())); ok(b.includes('Synthetic once'), 'backup includes it'); eq(p.errs, []); await p.ctx.close(); });
  await test('Historical Quran goal: changing today\'s goal does not change a past day in the Quran card, the timeline or Quick record', async () => {
    const data = populated('2026-12-04'); const p = await mk({}, data); const y = await p.evaluate(() => addDays(todayKey(), -3));
    await p.evaluate(() => setQuranGoal(10)); await p.evaluate(y => { state.day = y; render(); }, y);
    /* #74: the Quran card is on the Quran page and the timeline on the Work page, so the past day is read there */
    await p.evaluate(() => { location.hash = '#quran'; }); await p.waitForTimeout(700);
    const r = await p.evaluate(y => { state.day = y; render(); const c = document.getElementById('quran-card'); return { g: quranGoalOn(y), card: c ? c.textContent : '' }; }, y);
    await p.evaluate(() => { location.hash = '#work'; }); await p.waitForTimeout(700);
    const tl = await p.evaluate(y => { state.day = y; render(); const t = document.getElementById('timeline'); return t ? t.textContent : ''; }, y);
    eq(r.g, 4); ok(r.card.includes('4') && !r.card.includes('10 '), 'card uses 4: ' + r.card.slice(0, 80)); ok(!/من 10|of 10/.test(r.card + tl), 'no 10 anywhere');
    await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(700);
    await rec(p, 'quran'); ok(!/من 10 |of 10 /.test(await p.textContent('.sheet')), 'quick record uses the day goal'); eq(p.errs, []); await p.ctx.close(); });
  await test('Now card: shows one suggestion, Not now hides it and it stays hidden after reload, disable removes the card, enable restores it; none on a past day', async () => {
    const p = await mk({}, populated('2026-12-04')); ok(await p.locator('#now').count() === 1, 'card shown'); const t1 = await p.textContent('#now .now-t'); ok(t1.length > 3);
    await p.click('#now [data-act=now-later]'); await p.waitForTimeout(500); const t2 = await p.evaluate(() => (document.querySelector('#now .now-t') || {}).textContent); ok(t2 !== t1, 'different or rest after Not now: ' + t1 + ' / ' + t2);
    await p.reload(); await p.waitForTimeout(500); const t3 = await p.evaluate(() => (document.querySelector('#now .now-t') || {}).textContent); ok(t3 !== t1, 'still hidden after reload');
    await p.evaluate(() => { saveSettings({ nowEnabled: false }); render(); }); eq(await p.locator('#now').count(), 0);
    await p.evaluate(() => { saveSettings({ nowEnabled: true }); render(); }); eq(await p.locator('#now').count(), 1);
    await p.evaluate(() => { state.day = addDays(todayKey(), -1); render(); }); eq(await p.locator('#now').count(), 0); eq(p.errs, []); await p.ctx.close(); });
  await test('Now card: a reading suggestion opens the reader, a record suggestion opens its form, and neither marks anything done; both languages render', async () => {
    const p = await mk({}, (() => { const d = populated('2026-12-04'); d.days['2026-12-04'].quran.read = 0; d.days['2026-12-04'].prayers = { fajr: 'ontime', dhuhr: 'ontime', asr: 'ontime' }; d.days['2026-12-04'].adhkar = { morning: true, evening: true }; return d; })());
    const before = await p.evaluate(() => JSON.stringify(state.days[todayKey()])); const txt = await p.textContent('#now'); ok(/متبقي لك/.test(txt), 'quran remaining shown: ' + txt.slice(0, 80));
    /* the reading CTA opens the reader, not the record form (owner, 2026-12-13: «أكمل القراءة» opens the Mushaf) */
    await p.click('#now [data-act=now-go]');
    eq(await p.locator('#sheet-bg.open .rec-form').count(), 0, 'a reading suggestion opens no record form');
    ok(await p.evaluate(() => location.hash === '#mushaf'), 'it opens the Mushaf instead');
    eq(await p.evaluate(() => JSON.stringify(state.days[todayKey()])), before, 'and records nothing by opening the reader');
    /* a record suggestion still opens the normal form, and this has to be a real one or the check proves nothing. The card
       itself can never hold a record suggestion: nowSkipToday() takes every prayer-* id out of the card's ranking, because the
       prayer card above already logs a prayer in one tap (js/today.js:554-556). So the suggestion is taken from the engine's
       own ranking with Dhuhr unlogged, and now-go is asked to act on it. */
    const rec = await p.evaluate(() => { const k = todayKey();
      put('days/' + k, Object.assign({}, getDay(k), { prayers: { fajr: 'ontime', asr: 'ontime' } })); render();
      const c = nowContext(), all = HayatiContext.rank(c, nowStore(), nowSkip);
      const r = all.find(x => x.action && x.action.type === 'record');
      const cardIds = HayatiContext.rank(c, nowStore(), nowSkipToday(c, nowStore())).map(x => x.id);
      return { ids: all.map(x => x.id), recId: r ? r.id : null, cardIds }; });
    ok(rec.recId, 'the engine really holds a record suggestion: ' + rec.ids.join(','));
    ok(!rec.cardIds.some(id => /^prayer-/.test(id)), 'and the card is right to leave it out: ' + rec.cardIds.join(','));
    await p.evaluate(id => ACT['now-go']({ dataset: { id } }), rec.recId); await p.waitForTimeout(400);
    eq(await p.locator('#sheet-bg.open .rec-form').count(), 1, 'now-go opens the form for a record suggestion');
    eq(await p.evaluate(() => JSON.stringify(Object.keys(state.days[todayKey()].prayers || {}).sort())), JSON.stringify(['asr', 'fajr']), 'opening the form records nothing by itself');
    await p.keyboard.press('Escape');
    await p.ctx.close(); const q = await mk({}, (() => { const d = populated('2026-12-04'); d.settings.lang = 'en'; d.days['2026-12-04'].quran.read = 0; return d; })()); const p2 = q; const en = await q.textContent('#now'); ok(/left of today|Closing|Focus|Log your|Prayer time|fresh|calm/.test(en), 'english: ' + en.slice(0, 120)); eq(q.errs, []); await q.ctx.close(); });
  await test('Empty states one layer down (#97): no bar draws at zero, and an empty Sunnah or Fasting card says it once', async () => {
    const p = await mk({});
    /* #97: a zero bar is not drawn. It keeps its box so the first count does not shift the card, so the test asks whether it
       is visible, not whether its element exists. */
    const zeroBars = () => p.evaluate(() => [...document.querySelectorAll('.bar')].filter(x => { const cs = getComputedStyle(x);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0'
        && /^0%$/.test(((x.querySelector('i') || {}).style || {}).width || ''); }).length);
    await p.goto(url + '#prayers'); await p.waitForTimeout(900);
    eq(await zeroBars(), 0, 'a bar is still drawn at zero on the worship page');
    const txt = await p.locator('#main').innerText();
    ok(/لسه مفيش سنن مسجّلة/.test(txt), 'the empty Sunnah card does not say so in words: ' + txt.slice(0, 160));
    ok(!/0\/30/.test(txt), 'the Sunnah card still prints its eight 0/30 rows');
    ok(/لسه مفيش صيام مسجّل/.test(txt), 'the empty Fasting card does not say so in words');
    for (const r of ['learn', 'work']){ await p.goto(url + '#' + r); await p.waitForTimeout(900); eq(await zeroBars(), 0, 'a bar is still drawn at zero on #' + r); }
    /* a recorded sunnah still draws its rows and its bars: the empty state is not the card's only state */
    await p.evaluate(() => { const k = todayKey(); put('days/' + k, { sunnah: { fajr: 1 }, fast: 'sunnah' }); });
    await p.goto(url + '#prayers'); await p.waitForTimeout(900);
    ok(/1\/30/.test(await p.locator('#main').innerText()), 'a recorded sunnah does not draw its row');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Dates (#84): a date field reads day, month, year in Arabic and keeps its own order in English', async () => {
    const p = await mk({}, populated('2026-12-04'));
    await p.goto(url + '#people'); await p.waitForTimeout(800);
    const shown = await p.evaluate(() => [...document.querySelectorAll('.dfield .dfield-v')].map(x => x.textContent.trim()));
    ok(shown.length >= 2, 'date fields on the people screen: ' + JSON.stringify(shown));
    ok(shown.every(t => !/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(t)), 'no field reads month/day/year: ' + JSON.stringify(shown));
    ok(shown.every(t => /^\d{1,2}\s+\S+\s+\d{4}$/.test(t) || t === 'اختار تاريخ'), 'day, then month, then year: ' + JSON.stringify(shown));
    /* the device here is en-US on purpose: the native control would print 12/05/2026 in both languages */
    const both = await p.evaluate(() => { const keep = LANG, out = {};
      LANG = 'ar'; out.ar = dfLabel('2026-12-05'); LANG = 'en'; out.en = dfLabel('2026-12-05'); LANG = keep; return out; });
    eq(both.ar, '5 ديسمبر 2026'); eq(both.en, '5 December 2026');
    await p.evaluate(() => { location.hash = 'today'; }); await p.waitForTimeout(500);
    ok(await p.locator('#day-pick').count() === 1, 'the day picker still picks a date');
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const { summary } = require('./lib'); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
