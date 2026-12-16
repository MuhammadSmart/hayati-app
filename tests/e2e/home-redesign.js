// Home redesign (owner's brief, 16 Dec 2026): the greeting, the hour's tint, «كمّل اللي بدأته» only when something was
// started, and «لحظة لنفسك» from the featured index without repeating today's discoveries. Phone size 390x844, synthetic data.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (iso, edit) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming'] }; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 3000); return p;
  };

  await test('the hour sets the greeting and the tint, from today\'s prayer times', async () => {
    const p = await open('2026-12-06T06:30:00Z'); // 08:30 in Cairo, after sunrise, before Dhuhr
    eq(await p.evaluate(() => document.querySelector('.home').dataset.mood), 'morning');
    ok(/صباح الخير/.test(await p.locator('.home-head .sub').innerText()), 'morning greeting beside the city');
    eq(await p.evaluate(() => ['03:00', '05:40', '12:30', '16:40', '21:00'].map(h => homeMood(new Date(`2026-12-06T${h}:00+02:00`)))), ['night', 'dawn', 'afternoon', 'sunset', 'night']);
    eq(p.errs, []); await p.ctx.close(); });

  await test('«كمّل اللي بدأته» is absent with nothing started, and the grid still has its six ways in', async () => {
    const p = await open('2026-12-06T12:20:00Z');
    eq(await p.locator('#continue').count(), 0, 'no empty continue card');
    ok(await p.locator('#free a.dc-go[href="#learn"]').count() === 1, 'the way into a learning path stays in the grid');
    ok(await p.evaluate(() => [...document.querySelectorAll('#free .dc-ic')].every(x => x.querySelector('svg') && !/\p{Extended_Pictographic}/u.test(x.textContent))), 'line icons, no emoji');
    eq(p.errs, []); await p.ctx.close(); });

  await test('«لحظة لنفسك» is one published read, the same on a redraw, and never one of today\'s discoveries', async () => {
    const p = await open('2026-12-06T12:20:00Z');
    const a = await p.evaluate(() => { const m = document.querySelector('#moment .mo-go'); return m && decodeURIComponent(m.getAttribute('href').slice(6)); });
    ok(a, 'the moment card is drawn');
    ok(await p.evaluate(id => !todayDiscoveries().some(x => x.id === id) && HayatiExplore.isContentPublishable(todayPool().items.find(x => x.id === id), { mode: 'discover' }), a), 'published, and not a discovery');
    await p.evaluate(() => render()); await settle(p, 300);
    eq(await p.evaluate(() => decodeURIComponent(document.querySelector('#moment .mo-go').getAttribute('href').slice(6))), a, 'stays the same');
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
