// .24 bug fixes: the undo message hides again, and a render no longer moves the page under your finger.
const { serve, launch, test, eq, ok, summary, unfold } = require('./lib');
const { populated } = require('../fixtures/populated');
const T = '2026-12-05T13:10:00Z';
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(opts.time || T));
    const d = populated('2026-12-05');
    if (opts.full) d.settings.todayHidden = [];
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    p.ctx = ctx; await p.goto(url + '#' + (opts.route || 'today')); await p.waitForTimeout(1400); if (!opts.route || opts.route === 'today') await unfold(p); return p;
  };
  const toastHidden = p => p.evaluate(() => { const t = document.getElementById('toast'); return !t || t.hidden; });

  await test('the undo message hides itself on the first action after a reload (7.5 s)', async () => {
    const p = await mk();
    /* nothing has shown a toast yet: this is the first action of the session */
    eq(await toastHidden(p), true, 'no message on load');
    await p.click('[data-act="prayer-open"][data-p="fajr"]'); await p.waitForTimeout(300);
    await p.click('[data-act="prayer-set"][data-p="fajr"][data-s="ontime"]'); await p.waitForTimeout(400);
    eq(await toastHidden(p), false, 'the undo message is up');
    ok(await p.locator('[data-act="hui-undo"]').count() === 1, 'with an Undo button');
    await p.waitForTimeout(7500);
    eq(await toastHidden(p), true, 'hidden within 7.5 s');
    eq(p.errs, []); await p.ctx.close(); });

  await test('tapping Undo replaces it with «Undone.» and that hides too (4 s)', async () => {
    const p = await mk();
    await p.click('[data-act="prayer-open"][data-p="fajr"]'); await p.waitForTimeout(300);
    await p.click('[data-act="prayer-set"][data-p="fajr"][data-s="ontime"]'); await p.waitForTimeout(400);
    await p.click('[data-act="hui-undo"]'); await p.waitForTimeout(600);
    eq(await toastHidden(p), false, 'the confirmation is up');
    eq(await p.evaluate(() => document.getElementById('toast').textContent.trim()), 'اترجع.', 'it says Undone.');
    await p.waitForTimeout(4200);
    eq(await toastHidden(p), true, 'hidden within 4 s');
    eq(p.errs, []); await p.ctx.close(); });

  const tapStable = async (p, sel, label) => {
    const top = () => p.evaluate(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : null; }, sel);
    await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel);
    await p.waitForTimeout(400);
    let prev = await top(); ok(prev !== null, label + ': the counter is on screen');
    const moves = [];
    for (let i = 0; i < 4; i++){
      await p.evaluate(s => document.querySelector(s).click(), sel);
      await p.waitForTimeout(350);
      const now = await top(); moves.push(Math.round(Math.abs(now - prev) * 10) / 10); prev = now;
    }
    ok(moves.every(m => m <= 1), label + ': the button stayed put, moved ' + JSON.stringify(moves) + ' px');
  };

  await test('tapping the tasbih +1 on Today does not move the card (full layout)', async () => {
    const p = await mk({ full: true });
    ok(await p.locator('[data-act="tz"][data-d="1"]').count() >= 1, 'the tasbih card is on Today');
    await tapStable(p, '[data-act="tz"][data-d="1"]', 'Today');
    eq(p.errs, []); await p.ctx.close(); });

  await test('tapping the tasbih +1 in #adhkar does not move the card', async () => {
    const p = await mk({ route: 'adhkar', full: true });
    ok(await p.locator('[data-act="tz"][data-d="1"]').count() >= 1, 'the tasbih card is on Adhkar');
    await tapStable(p, '[data-act="tz"][data-d="1"]', 'Adhkar');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\ntoast-scroll: ${s.pass} passed, ${s.fail} failed`);
  await browser.close(); server.close(); if (s.fail) process.exit(1);
})();
