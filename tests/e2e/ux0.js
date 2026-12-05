// UX consolidation, phase 0: data persistence, accessibility, content integrity and confirmed UI defects
// from the independent audit (H-xx ids). Synthetic data only.
const { serve, launch, test, eq, ok } = require('./lib');
const { populated } = require('../fixtures/populated');
const TODAY = '2026-12-05', NOON = new Date('2026-12-05T10:30:00Z');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}, data, hash = '#today', time = NOON) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG' }, opts));
    await ctx.clock.setFixedTime(time);
    if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); }, data);
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.goto(url + hash); await page.waitForTimeout(600); return page;
  };
  const stored = page => page.evaluate(() => localStorage.getItem('hayati-v1') || '');
  const addPriority = async (page, text) => { await page.locator('#today-task').fill(text); await page.locator('#today-task').press('Enter'); };

  // ---- H-29: an edit made just before the page is hidden or closed must not be lost ----
  await test('H-29: an edit is written to storage as soon as the page is hidden, inside the save delay', async () => {
    const page = await mk({}, populated(TODAY));
    await addPriority(page, 'Synthetic hidden edit');
    const saved = await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      return localStorage.getItem('hayati-v1') || '';
    });
    ok(saved.includes('Synthetic hidden edit'), 'edit not in storage right after visibilitychange: hidden');
    eq(page.errs, []); await page.ctx.close();
  });
  await test('H-29: an edit is written on pagehide too', async () => {
    const page = await mk({}, populated(TODAY));
    await addPriority(page, 'Synthetic pagehide edit');
    const saved = await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); return localStorage.getItem('hayati-v1') || ''; });
    ok(saved.includes('Synthetic pagehide edit'), 'edit not in storage right after pagehide');
    eq(page.errs, []); await page.ctx.close();
  });
  await test('H-29: closing the tab right after an edit keeps the edit', async () => {
    const page = await mk({}, populated(TODAY)); const ctx = page.ctx;
    await addPriority(page, 'Synthetic closed-tab edit');
    await page.close({ runBeforeUnload: true });
    const again = await ctx.newPage(); await again.goto(url + '#today'); await again.waitForTimeout(400);
    ok((await stored(again)).includes('Synthetic closed-tab edit'), 'edit lost when the tab closed within the save delay');
    await ctx.close();
  });

  console.log(`\n${require('./lib').summary().pass} passed, ${require('./lib').summary().fail} failed`);
  server.close(); await browser.close(); process.exit(require('./lib').summary().fail ? 1 : 0);
})();
