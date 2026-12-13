const { serve, launch, test, eq, ok, summary } = require('./lib');
/* Living Sky: the hero follows the local clock (not the next prayer), with no star pattern, sun path or rays, and the
   tiles keep the same dark glass whatever the sky behind them. */
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const at = async (time, lang = 'ar') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(l => localStorage.setItem('hayati-lang', l), lang);
    await p.clock.setFixedTime(new Date(`2026-12-13T${time}:00+02:00`)); await p.goto(url); await p.waitForTimeout(600);
    const s = await p.evaluate(() => { const ls = document.querySelector('#hero > .ls'), hero = document.getElementById('hero');
      return { z: ls.style.getPropertyValue('--z'), body: ls.querySelector('.ls-body').className, hidden: ls.getAttribute('aria-hidden'),
        pattern: getComputedStyle(hero, '::before').backgroundImage, path: !!ls.querySelector('.ls-path'), rays: !!ls.querySelector('.ls-rays'),
        hills: ls.querySelectorAll('.ls-hills path').length, tile: getComputedStyle(document.querySelector('.hero .ptile')).backgroundColor }; });
    return { p, ctx, s, errs };
  };
  await test('the scene is decorative, has three ridges, and no star pattern, sun path or rays', async () => {
    const r = await at('11:30');
    eq(r.s.hidden, 'true'); eq(r.s.hills, 3); ok(r.s.pattern === 'none', 'no pattern: ' + r.s.pattern); ok(!r.s.path && !r.s.rays, 'no path, no rays');
    ok(r.s.body.includes('sun'), 'sun at noon: ' + r.s.body); eq(r.errs, []); await r.ctx.close(); });
  await test('the sky follows the clock: night, noon and Asr each get their own colours, and the tiles never change', async () => {
    const a = await at('03:00'), b = await at('11:30'), c = await at('14:50', 'en');
    ok(new Set([a.s.z, b.s.z, c.s.z]).size === 3, 'three skies'); ok(a.s.tile === b.s.tile && b.s.tile === c.s.tile, 'same tile glass: ' + [a.s.tile, b.s.tile, c.s.tile]);
    eq(a.errs.concat(b.errs, c.errs), []); for (const x of [a, b, c]) await x.ctx.close(); });
  await test('the minute tick repaints the sky from the clock, with the countdown and tiles in place', async () => {
    const r = await at('16:40'); const z0 = r.s.z, tiles = await r.p.locator('.hero .ptile').count();
    await r.p.clock.setFixedTime(new Date('2026-12-13T18:40:00+02:00')); await r.p.evaluate(() => skyPaint());
    const z1 = await r.p.evaluate(() => document.querySelector('#hero > .ls').style.getPropertyValue('--z'));
    ok(z0 !== z1, 'repainted'); eq(await r.p.locator('.hero .ptile').count(), tiles); eq(r.errs, []); await r.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
