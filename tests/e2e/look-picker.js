// Settings › شكل التطبيق: the device's look or a fixed light/dark one, kept after a reload. The radio look was removed in
// 2026-12-22.04, so a look stored by it leaves nothing behind.
const { serve, launch, test, eq, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    const d = populated('2026-12-05'); Object.assign(d.settings, extra);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    await p.goto(url + '#settings'); await p.waitForTimeout(1000); return p;
  };
  const look = p => p.evaluate(() => ({ theme: document.documentElement.dataset.theme || '', look: document.documentElement.dataset.look || '',
    pressed: [...document.querySelectorAll('[data-act="app-look"][aria-pressed="true"]')].map(b => b.dataset.v) }));

  await test('Settings offers three looks; «غامق» is kept after a reload and «تلقائي» goes back to the device', async () => {
    const p = await mk();
    eq(await p.$$eval('[data-act="app-look"]', bs => bs.map(b => b.dataset.v)), ['auto', 'light', 'dark']);
    await p.click('[data-act="app-look"][data-v="dark"]'); await p.waitForTimeout(300);
    eq(await look(p), { theme: 'dark', look: '', pressed: ['dark'] });
    await p.reload(); await p.waitForTimeout(1000);
    eq(await look(p), { theme: 'dark', look: '', pressed: ['dark'] });
    await p.click('[data-act="app-look"][data-v="auto"]'); await p.waitForTimeout(300);
    eq(await look(p), { theme: '', look: '', pressed: ['auto'] });
    eq(p.errs, []); await p.ctx.close(); });

  await test('A look stored by the removed radio look leaves no radio colours or radio home', async () => {
    const p = await mk({ look: 'radio', theme: 'light' });
    eq(await look(p), { theme: 'light', look: 'balcony', pressed: ['light'] }); // it counts as no choice
    await p.goto(url + '#today'); await p.waitForTimeout(800);
    eq(await p.evaluate(() => document.querySelectorAll('.rh, #rh-dial').length), 0);
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
