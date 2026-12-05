// Hayati 2.2 phase 2 date logic and read-only history. Synthetic data only.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (iso, data) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }); await ctx.clock.setFixedTime(new Date(iso));
    if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); }, data);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx; await p.goto(url + '#today'); await p.waitForTimeout(500); return p; };
  await test('Date helpers: month, year and leap boundaries, and Cairo midnight (22:30Z is already the next Cairo day in winter)', async () => {
    const p = await mk('2026-12-31T22:30:00Z');
    eq(await p.evaluate(() => [todayKey(), addDays('2026-12-31', 1), addDays('2027-03-01', -1), addDays('2028-03-01', -1), addDays('2026-01-31', 1), diffDays('2026-12-31', '2027-01-01')]), ['2027-01-01', '2027-01-01', '2027-02-28', '2028-02-29', '2026-02-01', 1]); eq(p.errs, []); await p.ctx.close(); });
  await test('Date helpers: spring-forward day (Cairo 2027-04-30 DST start) still has 24 key-days and a valid prayer set', async () => {
    const p = await mk('2027-04-29T12:00:00Z'); const r = await p.evaluate(() => { const k = '2027-04-30', t = prayerTimes(k); return { next: addDays(k, 1), order: PRAYERS.every((x, i) => i === 0 || t[x.k] > t[PRAYERS[i - 1].k]), valid: PRAYERS.every(x => !isNaN(+t[x.k])) }; });
    eq(r.next, '2027-05-01'); ok(r.order && r.valid, JSON.stringify(r)); eq(p.errs, []); await p.ctx.close(); });
  await test('Read-only history: browsing past and future days creates no records; an unrecorded past prayer is "not logged", never "missed"', async () => {
    const p = await mk('2026-12-04T11:30:00Z', populated('2026-12-04')); const before = await p.evaluate(() => Object.keys(state.days).length + ':' + JSON.stringify(state.tasks).length);
    const r = await p.evaluate(() => { const out = []; for (const n of [-40, -3, -1, 1, 3]) { state.day = addDays(todayKey(), n); render(); out.push(document.getElementById('hero').textContent.includes('missed') || document.getElementById('hero').textContent.includes('فاتت')); } return out; });
    eq(r, [false, false, false, false, false]); eq(await p.evaluate(() => Object.keys(state.days).length + ':' + JSON.stringify(state.tasks).length), before); eq(await p.locator('#now').count(), 0, 'no Now on another day'); eq(p.errs, []); await p.ctx.close(); });
  await test('Future day: no prayer shows a status other than "not logged"; Quick record on a future day cannot create a future expense', async () => {
    const p = await mk('2026-12-04T11:30:00Z'); await p.evaluate(() => { state.day = addDays(todayKey(), 2); render(); });
    eq(await p.locator('#hero .ptile.ontime, #hero .ptile.late, #hero .ptile.missed, #hero .ptile.mosque').count(), 0);
    await p.click('#bnav [data-id=add]'); await p.click('.sheet [data-act=rec-type][data-t=expense]'); await p.fill('.sheet input[name=amt]', '9'); await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400);
    eq(await p.evaluate(() => { const t = todayKey(), f = addDays(t, 2); return Object.values(state.money).flatMap(m => m.tx).map(x => x.date).filter(d => d > t).length + ':' + Object.values(state.money).flatMap(m => m.tx).length; }), '0:1'); eq(p.errs, []); await p.ctx.close(); });
  await test('Legacy data: a v1 backup without Now keys restores, Now defaults on, and settings keys survive a round trip', async () => {
    const d = populated('2026-12-04'); delete d.schemaVersion; const p = await mk('2026-12-04T11:30:00Z', d);
    const r = await p.evaluate(async () => { const had = state.settings.nowEnabled; saveSettings({ nowEnabled: false, nowDismissed: { 'x': Date.now() + 1e6 } }); await saveNow(); const b = await buildBackup(); return { had, ver: b.schemaVersion, off: b.settings.nowEnabled, dis: Object.keys(b.settings.nowDismissed || {}) }; });
    eq(r.had, undefined); ok(r.ver >= 2); eq(r.off, false); eq(r.dis, ['x']); eq(p.errs, []); await p.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
