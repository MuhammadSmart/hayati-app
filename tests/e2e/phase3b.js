const { serve, launch, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (w = 390, h = 844, at) => { const ctx = await browser.newContext({ viewport: { width: w, height: h } }); if (at) await ctx.clock.setFixedTime(new Date(at)); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); return page; };
  await test('phone: bottom nav has 5 items, top tabs hidden, no horizontal overflow', async () => {
    const p = await mk(); eq(await p.locator('#bnav button').count(), 5); ok(!(await p.locator('#tabs').isVisible()), 'tabs hidden'); ok(await p.locator('#bnav').isVisible());
    eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow'); const hs = await p.locator('#bnav button').evaluateAll(b => b.map(x => x.getBoundingClientRect().height)); ok(hs.every(h => h >= 44), 'targets ' + hs); await p.ctx.close(); });
  await test('desktop: bottom nav hidden, top tabs visible', async () => { const p = await mk(1280, 800); ok(!(await p.locator('#bnav').isVisible())); ok(await p.locator('#tabs').isVisible()); await p.ctx.close(); });
  await test('nav buttons route and mark the active destination; Back/Forward work', async () => {
    const p = await mk(); await p.click('#bnav [data-id=worship]'); await p.waitForTimeout(200); eq(await p.evaluate(() => location.hash), '#prayers'); eq(await p.locator('#bnav [aria-current=page]').getAttribute('data-id'), 'worship');
    await p.click('#bnav [data-id=explore]'); await p.waitForTimeout(200); eq(await p.evaluate(() => location.hash), '#explore'); eq(await p.locator('#bnav [aria-current=page]').getAttribute('data-id'), 'explore'); await p.goBack(); await p.waitForTimeout(200); eq(await p.evaluate(() => location.hash), '#prayers'); eq(await p.locator('#bnav [aria-current=page]').getAttribute('data-id'), 'worship');
    await p.goto(url + '#gym'); await p.waitForTimeout(300); eq(await p.locator('#bnav [aria-current=page]').getAttribute('data-id'), 'life', 'deep link keeps working'); await p.ctx.close(); });
  await test('Quick Add sheet: opens, traps focus, Esc closes and restores focus, opens a real form', async () => {
    const p = await mk(); await p.focus('#bnav [data-id=add]'); await p.click('#bnav [data-id=add]'); ok(await p.locator('#sheet-bg.open [role=dialog]').isVisible());
    eq(await p.evaluate(() => document.activeElement.closest('.sheet') !== null), true, 'focus inside'); for (let i = 0; i < 12; i++) await p.keyboard.press('Tab'); eq(await p.evaluate(() => document.activeElement.closest('.sheet') !== null), true, 'trap');
    await p.keyboard.press('Escape'); eq(await p.locator('#sheet-bg.open').count(), 0); eq(await p.evaluate(() => document.activeElement.dataset.id), 'add', 'focus restored');
    await p.click('#bnav [data-id=add]'); await p.click('.sheet [data-act=rec-type][data-t=prayer]'); eq(await p.evaluate(() => document.activeElement.id), 'rec-first', 'form focused'); eq(p.errs, []); await p.ctx.close(); });
  await test('More sheet reaches every route that is not a primary destination', async () => {
    // 2A: My Life replaced the flat More sheet, so reachability is checked across the real screens:
    // every route must be linked from one of them, not only listed in a hub.
    // التخصيص is one of those screens: it carries the subjects, the Today cards and the language rows. Today is scanned
    // too, because a card on اليوم is a door as well. The roles row and card that used to be here went in 2026-12-10.50
    // (issue #126); this check is unchanged in what it proves: every route in VIEWS is reachable from a screen.
    // At a fixed midday: at night the healthy feed is hidden on purpose, so its door only shows in the day.
    const p = await mk(390, 844, '2026-12-08T10:00:00Z'); const seen = new Set();
    for (const h of ['life', 'explore', 'prayers', 'today', 'library', 'learn', 'watch', 'games', 'feed', 'pause', 'settings', 'personalize', 'help', 'gym', 'reflect', 'work', 'people', 'work-courses', 'deen-courses', 'quran', 'mushaf', 'adhkar']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await p.waitForTimeout(220);
      const links = await p.evaluate(() => [...document.querySelectorAll('#main a[href^="#"]')].map(e => (e.getAttribute('href') || '').slice(1)));
      links.forEach(l => seen.add(l));
    }
    const routes = await p.evaluate(() => Object.keys(VIEWS));
    const missing = routes.filter(r => !['today', 'prayers', 'explore', 'life'].includes(r) && !seen.has(r));
    eq(missing, [], 'every route is reachable from a screen'); eq(p.errs, []); await p.ctx.close(); });
  await test('every route renders on phone without page errors or horizontal overflow', async () => {
    const p = await mk(); const bad = []; for (const r of await p.evaluate(() => Object.keys(VIEWS))) { await p.evaluate(h => { location.hash = '#' + h; }, r); await p.waitForTimeout(250); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(r + ':' + o); } eq(p.errs, []); eq(bad, [], 'overflow routes'); await p.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
