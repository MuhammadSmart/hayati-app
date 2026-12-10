// #90: the evening reflection is taps only. Three lines, a cap that is said out loud, «أخرى» the only place to type, and
// «حالك إيه» as the one source for the mood the review and the analytics chart read.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (iso, edit) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.sleepAt = '23:00'; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#today'); await settle(p, 2500); return p;
  };
  const card = p => p.locator('#muhasabah-card');
  const taps = (p, f) => p.locator(`#muhasabah-card [data-act="mh-${f}"]`);
  const state = p => p.evaluate(() => (state.days['2026-12-06'] || {}).mh || null);
  const reflect = p => p.evaluate(() => (state.days['2026-12-06'] || {}).reflect || null);

  await test('no 1 to 5 scales and no free-text boxes: the card asks in taps only', async () => {
    const p = await open('2026-12-06T20:10:00Z');   // 22:10 Cairo, window open
    eq(await card(p).count(), 1, 'the card is there');
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card input[type="range"], #muhasabah-card input[type="number"], #muhasabah-card textarea').length), 0,
      'nothing to rate and nothing to type');
    ok(await card(p).innerText().then(t => t.includes('اختار 5') && t.includes('اختار 3') && t.includes('حالك إيه')), 'the three lines are named');
    eq(p.errs, []); await p.ctx.close(); });

  await test('five taps fill the line, the counter says so, and a sixth tap does not swap an answer out', async () => {
    const p = await open('2026-12-06T20:10:00Z');
    const g = taps(p, 'g');
    for (let i = 0; i < 5; i++) { await g.nth(i).click(); await settle(p, 120); }
    let m = await state(p); eq(m.g.length, 5, 'five picked');
    ok(await card(p).innerText().then(t => t.includes('5 من 5')), 'the counter says 5 of 5');
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card [data-act="mh-g"]:not([disabled])').length), 5,
      'once the line is full the rest are disabled, so a tap cannot silently swap an answer out');
    await g.nth(0).click(); await settle(p, 150);
    m = await state(p); eq(m.g.length, 4, 'tapping a picked one takes it back');
    eq(p.errs, []); await p.ctx.close(); });

  await test('tomorrow stops at three, and the same tap clears', async () => {
    const p = await open('2026-12-06T20:10:00Z');
    const t = taps(p, 't');
    for (let i = 0; i < 3; i++) { await t.nth(i).click(); await settle(p, 120); }
    eq((await state(p)).t.length, 3, 'three, not four');
    ok(await card(p).innerText().then(x => x.includes('3 من 3')), 'the counter says 3 of 3');
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card [data-act="mh-t"]:not([disabled])').length), 3, 'the rest are disabled at the cap');
    await t.nth(0).click(); await settle(p, 150);
    eq((await state(p)).t.length, 2, 'tapping again clears it');
    eq(p.errs, []); await p.ctx.close(); });

  await test('حالك إيه writes the mood the charts read, on the old 1 to 5 scale, and tapping again clears it', async () => {
    const p = await open('2026-12-06T20:10:00Z');
    await p.locator('#muhasabah-card [data-act="mh-feel"][data-v="rested"]').click(); await settle(p, 200);
    eq((await reflect(p)).mood, 5, 'good is 5, the same scale the removed slider wrote');
    await p.locator('#muhasabah-card [data-act="mh-feel"][data-v="tired"]').click(); await settle(p, 200);
    eq((await reflect(p)).mood, 1, 'tired is 1');
    await p.locator('#muhasabah-card [data-act="mh-feel"][data-v="tired"]').click(); await settle(p, 200);
    eq((await reflect(p) || {}).mood, undefined, 'cleared, not left at the last answer');
    eq(p.errs, []); await p.ctx.close(); });

  await test('«أخرى» opens only when tapped, and what is written counts as one more answer', async () => {
    const p = await open('2026-12-06T20:10:00Z');
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card [data-change="mh-other-add"]').length), 0, 'no field before the tap');
    await p.locator('#muhasabah-card [data-act="mh-other"][data-f="g"]').click(); await settle(p, 250);
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card [data-change="mh-other-add"]').length), 1, 'one field after it');
    await p.fill('#muhasabah-card [data-change="mh-other-add"]', 'Synthetic own answer');
    await p.locator('#muhasabah-card [data-change="mh-other-add"]').blur(); await settle(p, 400);
    const m = await state(p); eq(m.g, ['x:Synthetic own answer'], 'kept as one answer');
    ok(await card(p).innerText().then(x => x.includes('1 من 5')), 'and it counts toward the cap');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\nreflect-tap: ${s.pass} pass, ${s.fail} fail`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
