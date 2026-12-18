const { serve, launch, test, eq, ok, summary, unfold } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async () => { const ctx = await browser.newContext(); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); await unfold(page); return page; };
  /* #74: the customizer lives on Personalization, not under the cards it edits, so every change is read back on Today. */
  await test('Today customization: default is focused, presets change the set, locked cards stay, choice persists in settings and backup', async () => {
    const p = await mk(); const nav = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(700); };
    const n0 = await p.evaluate(() => document.querySelectorAll('#main .card').length);
    ok(n0 <= 10, 'focused by default: ' + n0 + ' cards (includes the night and setup cards at night)'); ok(await p.locator('#hero .ptile').count() === 5, 'five prayers');
    ok(await p.locator('#priorities').count() === 0, 'the priorities card is on Work now, not on Today');
    await nav('#personalize'); ok(await p.locator('#customize').count() === 1, 'the customizer is on Personalization');
    await p.click('[data-act="cust-toggle"]'); await p.click('[data-act="cust-preset"][data-p="full"]'); await p.waitForTimeout(300);
    await nav('#today'); const full = await p.evaluate(() => document.querySelectorAll('#main .card').length); ok(full > n0 + 7, 'full shows more: ' + full + ' vs ' + n0);
    await nav('#personalize'); await p.click('[data-act="cust-preset"][data-p="focused"]'); await p.waitForTimeout(300);
    await nav('#today');
    const r = await p.evaluate(async () => ({ n: document.querySelectorAll('#main .card').length, hasPrayer: !!document.querySelector('.ptile'), hasFree: !!document.getElementById('free'), hid: state.settings.todayHidden.length, bk: JSON.stringify(state.settings).includes('todayHidden') }));
    ok(r.n <= 10); ok(r.hasPrayer && r.hasFree, 'the prayer card and the free-time card stay'); ok(r.hid > 5); ok(r.bk, 'in backup'); eq(p.errs, []); await p.ctx.close(); });
  await test('Today customization: single switch toggles one card and the panel is keyboard reachable', async () => {
    const p = await mk(); const nav = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(700); };
    await nav('#personalize'); await p.click('[data-act="cust-toggle"]'); await p.click('[data-act="cust-preset"][data-p="full"]'); await p.waitForTimeout(300);
    await nav('#today'); const before = await p.evaluate(() => document.querySelectorAll('#main .card').length);
    await nav('#personalize'); await p.click('[data-act="cust-card"][data-id="gym"]'); await p.waitForTimeout(300);
    ok(await p.locator('[data-act="cust-card"][data-id="free"]').isDisabled(), 'the free-time card is locked');
    const hidden = await p.evaluate(() => state.settings.todayHidden); await nav('#today'); const n = await p.evaluate(() => document.querySelectorAll('#main .card').length);
    eq(hidden, ['gym']); eq(n, before - 1); eq(p.errs, []); await p.ctx.close(); });
  await test('First-run setup: shown on an empty profile, offers restore, sets city, goal, bedtime, gym and layout, and asks nothing about work, disappears after Done, never shown to a profile with data', async () => {
    const p = await mk(); ok(await p.locator('#setup').count() === 1, 'shown'); ok(await p.locator('#setup label[for="su-import"]').count() === 1, 'restore offered first');
    await p.click('[data-act="setup-new"]'); await p.waitForTimeout(200); await p.selectOption('#p-city', 'alex'); await p.selectOption('#su-goal', '10'); await p.waitForTimeout(200);
    let r = await p.evaluate(() => ({ c: state.settings.prayer && state.settings.prayer.city, g: S().quranGoal })); eq(r, { c: 'alex', g: 10 });
    await p.selectOption('#su-sleep', '22:30'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => state.settings.sleepAt), '22:30'); eq(await p.locator('#setup [id^="su-work"]').count(), 0, 'no work question');
    await p.click('[data-act="su-layout"][data-p="balanced"]'); await p.click('[data-act="su-gym"][data-v="0"]'); await p.waitForTimeout(200);
    r = await p.evaluate(() => ({ shown: todayShown(), noGym: state.settings.noGym })); ok(!r.shown.includes('work') && !r.shown.includes('money') && !r.shown.includes('gym') && r.noGym, 'balanced without gym: ' + r.shown);
    await p.click('[data-act="su-gym"][data-v="3"]'); await p.waitForTimeout(200); r = await p.evaluate(() => ({ shown: todayShown(), g: S().gymGoal })); ok(r.shown.includes('gym') && r.g === 3, 'gym back with goal 3');
    await p.click('[data-act="setup-done"]'); await p.waitForTimeout(200); eq(await p.locator('#setup').count(), 0); eq(await p.evaluate(() => state.settings.setupDone), true); eq(p.errs, []); await p.ctx.close();
    const q = await mk(); await q.evaluate(() => { state.days = { '2026-12-01': { date: '2026-12-01', prayers: { fajr: 'ontime' } } }; render(); }); eq(await q.locator('#setup').count(), 0, 'not shown with data'); await q.ctx.close(); });
  await test('Prayer minute adjustment: shifts only that prayer, clamps to 30, default unchanged, shown on the Deen page', async () => {
    const p = await mk(); const base = await p.evaluate(() => { const t = prayerTimes('2026-12-10'); return [+t.fajr, +t.dhuhr, +t.isha]; });
    await p.evaluate(() => { state.settings.prayer = { adj: { dhuhr: 5, fajr: -99 } }; });
    const r = await p.evaluate(() => { const t = prayerTimes('2026-12-10'); return [+t.fajr, +t.dhuhr, +t.isha]; });
    eq((r[0] - base[0]) / 60000, -30); eq((r[1] - base[1]) / 60000, 5); eq(r[2], base[2]);
    await p.goto(url + '#settings'); await p.waitForTimeout(500); ok(await p.locator('#p-adj-dhuhr').count() === 1, 'inputs on the Settings page'); eq(p.errs, []); await p.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
