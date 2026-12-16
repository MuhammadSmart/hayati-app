/* Phase 1 regression tests: the shared interaction layer (js/interaction.js).
   Each test fails on main without the layer, so it is a real regression guard, not a smoke test. */
const { serve, launch, test, eq, ok, summary, unfold } = require('./lib');
(async () => {
  const { server, url } = await serve(); const browser = await launch();
  const open = async (init) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); page.setDefaultTimeout(4000);
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    if (init) await page.addInitScript(init);
    await page.goto(url + '#today'); await page.waitForTimeout(900);
    page.errs = errs; page.ctx = ctx; return page;
  };
  const toast = p => p.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent.trim() : ''; });

  await test('draft protection: a choice survives closing and reopening the record sheet', async () => {
    const p = await open(); eq(p.errs, []);
    await p.click('[data-act="bnav"][data-id="add"]'); await p.waitForTimeout(250);
    await p.click('[data-act="rec-type"][data-t="workout"]'); await p.waitForTimeout(250);
    await p.check('.sheet input[name="name"][value="Legs"]'); await p.click('.sheet .stepper [data-d="1"]'); await p.waitForTimeout(150);
    await p.click('[data-act="sheet-close"]'); await p.waitForTimeout(300);
    await p.click('[data-act="bnav"][data-id="add"]'); await p.waitForTimeout(250);
    await p.click('[data-act="rec-type"][data-t="workout"]'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => [document.querySelector('.sheet input[name="name"]:checked').value, document.querySelector('.sheet input[name="min"]').value]), ['Legs', '45'], 'draft kept');
    eq(await p.evaluate(() => !!(state.days[todayKey()] || {}).workout), false, 'nothing saved by reopening');
    await p.ctx.close(); });

  await test('Back closes an open sheet and leaves the route where it was', async () => {
    const p = await open();
    await p.evaluate(() => { location.hash = '#gym'; }); await p.waitForTimeout(600);
    await p.click('[data-act="bnav"][data-id="add"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.getElementById('sheet-bg').classList.contains('open')), 'sheet open');
    await p.goBack(); await p.waitForTimeout(700);
    eq(await p.evaluate(() => document.getElementById('sheet-bg').classList.contains('open')), false, 'sheet closed by Back');
    eq(await p.evaluate(() => location.hash), '#gym', 'route unchanged');
    await p.ctx.close(); });

  await test('prayer status confirms the save and Undo restores the previous record', async () => {
    const p = await open(); await unfold(p);
    await p.click('[data-act="prayer-open"][data-p="fajr"]'); await p.waitForTimeout(250);
    await p.click('[data-act="prayer-set"][data-p="fajr"][data-s="ontime"]'); await p.waitForTimeout(600);
    const t = await toast(p); ok(t.length > 0, 'a confirmation is shown'); ok(/تراجع|Undo/.test(t), 'with an undo control');
    eq(await p.evaluate(() => state.days[state.day].prayers), { fajr: 'ontime' }, 'saved');
    await p.click('[data-act="hui-undo"]'); await p.waitForTimeout(700);
    eq(await p.evaluate(() => (state.days[state.day] || {}).prayers || {}), {}, 'undo removed it again');
    await p.ctx.close(); });

  await test('touch targets: no chip or stepper control is under 44 px', async () => {
    const p = await open();
    const small = await p.evaluate(() => {
      const els = [...document.querySelectorAll('.stepper button, .btn.sm, .iconbtn, .langbtn, .dpick-in')];
      return els.filter(el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (cs.display === 'none' || r.width === 0 || r.height === 0) return false; return r.height < 44 || r.width < 44; })
        .map(el => (el.dataset.act || el.className) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
    });
    eq(small, [], 'all interactive chips and steppers are at least 44 px');
    await p.ctx.close(); });

  await test('Arabic counted nouns: one, two, few, many', async () => {
    const p = await open();
    eq(await p.evaluate(() => [1, 2, 5, 11, 100].map(n => HUI.count(n, { one: 'صفحة', two: 'صفحتين', few: 'صفحات', many: 'صفحة', other: 'صفحة', enOne: 'page', enMany: 'pages' }))),
      ['1 صفحة', '2 صفحتين', '5 صفحات', '11 صفحة', '100 صفحة']);
    await p.ctx.close(); });

  await test('fast entry: chips come from history, fill the field, and never submit', async () => {
    const p = await open();
    await p.evaluate(() => { const y = addDays(todayKey(), -1); state.days[y] = { date: y, workout: { name: 'Legs', min: 30, ex: [] } }; render(); });
    await p.click('[data-act="bnav"][data-id="add"]'); await p.waitForTimeout(250);
    await p.click('[data-act="rec-type"][data-t="workout"]'); await p.waitForTimeout(300);
    const chips = await p.evaluate(() => [...document.querySelectorAll('.hui-chips .chip')].map(c => c.textContent));
    ok(chips.length > 0, 'chips shown from history');
    await p.click('.hui-chips .chip'); await p.waitForTimeout(250);
    eq(await p.evaluate(() => document.querySelector('.sheet input[name="name"]:checked').value), 'Legs', 'the chip filled the choice');
    eq(await p.evaluate(() => !!(state.days[todayKey()] || {}).workout), false, 'chip did not record anything');
    ok(await p.evaluate(() => !!document.querySelector('.sheet form.rec-form')), 'sheet still open, field editable');
    await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`);
  process.exit(s.fail ? 1 : 0);
})();
