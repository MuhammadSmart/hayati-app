// Hayati 2.2: undo, rollback on every save path, cross-tab merge. Synthetic data only.
const { serve, launch, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mkc = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }); await ctx.clock.setFixedTime(new Date('2026-12-04T11:30:00Z')); return ctx; };
  const open = async ctx => { const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(url + '#today'); await p.waitForTimeout(500); return p; };
  const rec = async (p, type) => { await p.click('#bnav [data-id=add]'); await p.click(`.sheet [data-act=rec-type][data-t=${type}]`); };
  await test('Undo: reverses a saved record and stores the reversal; refuses when the data changed after', async () => {
    const ctx = await mkc(), p = await open(ctx), read = () => p.evaluate(() => [((state.days[todayKey()] || {}).quran || {}).read || 0, (((JSON.parse(localStorage.getItem('hayati-v1')).days || {})[todayKey()] || {}).quran || {}).read || 0]);
    await rec(p, 'quran'); await p.check('.sheet input[name=n][value="2"]'); await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400);
    ok(await p.locator('#toast .toast-undo').count() === 1, 'undo offered'); await p.click('#toast .toast-undo'); await p.waitForTimeout(500);
    eq(await read(), [0, 0], 'reversed on screen and in storage');
    await rec(p, 'quran'); await p.check('.sheet input[name=n][value="2"]'); await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400);
    await p.evaluate(() => setQuran('read', 1)); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('#toast .toast-undo') && document.querySelector('#toast .toast-undo').click()); await p.waitForTimeout(500);
    eq(await p.evaluate(() => state.days[todayKey()].quran.read), 3); ok(/فمش هينفع|can't be undone/.test(await p.textContent('#toast')), 'refused'); eq(p.errs, []); await ctx.close(); });
  await test('Rollback: a failed save on any path (task toggle, stepper, setting) is undone on screen and in memory, with a message', async () => {
    const ctx = await mkc(), p = await open(ctx); await p.evaluate(async () => { put('tasks/t1', { id: 't1', title: 'Synthetic roll', status: 'todo', prio: 'high', due: todayKey(), created: 1 }); await saveNow(); });
    await p.evaluate(() => { window.__o = Storage.prototype.setItem; Storage.prototype.setItem = function(k){ if (k === 'hayati-v1') throw new DOMException('full', 'QuotaExceededError'); return window.__o.apply(this, arguments); }; });
    await p.evaluate(() => { setQuran('read', 3); put('tasks/t1', Object.assign({}, state.tasks.t1, { status: 'done', doneAt: todayKey() })); saveSettings({ quranGoal: 9 }); }); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ q: (state.days[todayKey()] || {}).quran, st: state.tasks.t1.status, g: state.settings.quranGoal, toast: document.getElementById('toast').textContent })); eq(r.q, undefined); eq(r.st, 'todo'); ok(r.g !== 9, 'goal restored'); ok(/اتلغى|undone/.test(r.toast), r.toast);
    await p.evaluate(() => { Storage.prototype.setItem = window.__o; }); eq(p.errs, []); await ctx.close(); });
  await test('Cross-tab: an idle tab adopts another tab\'s save; a stale tab merges instead of overwriting the other tab\'s documents', async () => {
    const ctx = await mkc(), a = await open(ctx), b = await open(ctx);
    await a.evaluate(async () => { put('tasks/ta', { id: 'ta', title: 'Synthetic from A', status: 'todo', prio: 'high', due: todayKey(), created: 1 }); await saveNow(); }); await b.waitForTimeout(600);
    ok(await b.evaluate(() => !!state.tasks.ta), 'idle B adopted A');
    await b.evaluate(() => { flushing = true; }); // B is busy and ignores the other tab's event, so it goes stale
    await a.evaluate(async () => { put('tasks/ta2', { id: 'ta2', title: 'Synthetic A second', status: 'todo', prio: 'normal', due: todayKey(), created: 2 }); await saveNow(); }); await b.waitForTimeout(400);
    ok(await b.evaluate(() => !state.tasks.ta2), 'B is stale now'); await b.evaluate(() => { flushing = false; });
    await b.evaluate(async () => { put('tasks/tb', { id: 'tb', title: 'Synthetic from B', status: 'todo', prio: 'normal', due: todayKey(), created: 3 }); await saveNow(); });
    const stored = await b.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('hayati-v1')).tasks).sort()); eq(stored, ['ta', 'ta2', 'tb']); eq(await b.evaluate(() => Object.keys(state.tasks).sort()), ['ta', 'ta2', 'tb']);
    eq(a.errs.concat(b.errs), []); await ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
