// Issue #29: tapping the navigation item of the page you are already on brings that page back to the top.
// The hash does not change on a reselect, so no hashchange fires: this suite is about what happens with no route at all.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const T = '2026-12-05T13:10:00Z';
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light', serviceWorkers: 'block', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-05');
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    p.ctx = ctx; await p.goto(url + '#' + (opts.route || 'today')); await p.waitForTimeout(1200); return p;
  };
  const y = p => p.evaluate(() => Math.round(window.scrollY));
  const scrollDown = async (p, to = 700) => { const got = await p.evaluate(t => { window.scrollTo(0, t); return Math.round(window.scrollY); }, to); ok(got > 200, 'the page has room to scroll (' + got + 'px)'); return got; };
  /* a smooth scroll finishes a frame or two later: wait for the top instead of sleeping a fixed time */
  const settled = async (p, ms = 2000) => { const t0 = Date.now(); let v = await y(p); while (Date.now() - t0 < ms) { if (v === 0) return 0; await p.waitForTimeout(80); v = await y(p); } return v; };

  await test('Tapping the active bottom tab after scrolling returns the page to the top', async () => {
    const p = await mk();
    await scrollDown(p);
    const before = await p.evaluate(() => { const first = document.querySelector('#main').firstElementChild; first.dataset.probe = 'kept'; return { h: history.length, v: state.visit, hash: location.hash }; });
    await p.click('[data-act="bnav"][data-id="today"]');
    eq(await settled(p), 0, 'the page is back at the top');
    const after = await p.evaluate(() => { const first = document.querySelector('#main').firstElementChild; return { same: !!first && first.dataset.probe === 'kept', h: history.length, v: state.visit, hash: location.hash, view: state.view }; });
    eq(after.same, true, 'nothing was re-rendered');
    eq(after.h, before.h, 'no history entry was added');
    eq(after.v, before.v, 'no new visit was started');
    eq([after.hash, after.view], [before.hash, 'today'], 'still the same page');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The page keeps what was typed in it while it scrolls back', async () => {
    const p = await mk({ route: 'quran', viewport: { width: 1280, height: 720 } });
    if (await p.locator('.qsetup').count()) await p.click('[data-act="qsetup-skip"]');
    await p.fill('#hifz-search', 'الملك');
    await scrollDown(p, 700);
    await p.click('#tabs a[href="#quran"]');
    eq(await settled(p), 0, 'back at the top');
    const kept = await p.evaluate(() => { const i = document.getElementById('hifz-search'); return i ? i.value : null; });
    eq(kept, 'الملك', 'the typed search survived');
    eq(p.errs, []); await p.ctx.close(); });

  await test('A different tab still navigates and opens at the top', async () => {
    const p = await mk();
    await scrollDown(p);
    await p.click('[data-act="bnav"][data-id="worship"]');
    await p.waitForTimeout(500);
    eq(await p.evaluate(() => [location.hash, state.view]), ['#prayers', 'prayers']);
    eq(await y(p), 0, 'the destination opens at the top');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Reduced motion: the page is already at the top when the tap ends', async () => {
    const p = await mk({ reduce: true });
    await scrollDown(p);
    await p.click('[data-act="bnav"][data-id="today"]');
    eq(await y(p), 0, 'no animation, the jump is instant');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Add is still an action, not a tab: it opens the record sheet and leaves the scroll alone', async () => {
    const p = await mk();
    const was = await scrollDown(p);
    await p.click('[data-act="bnav"][data-id="add"]');
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.getElementById('sheet-bg').classList.contains('open')), 'the record sheet is open');
    const now = await y(p);
    ok(now > was - 150, 'the page did not jump to the top (' + was + ' -> ' + now + ')');
    eq(await p.evaluate(() => location.hash), '#today', 'Add is not a route');
    eq(p.errs, []); await p.ctx.close(); });

  await test('On a wide screen the current sidebar tab returns the page to the top too', async () => {
    /* #74/#75: the home is three cards now and no longer fills a 900 px screen. #72 then took five rows out of My Life,
       which left it too short to scroll at that size, so the check moved to Worship. Worship lost its Qada, fasting and
       Friday cards (Dec 18) and is too short too, so it moved again, to Reflect. The claim is the same one. */
    const p = await mk({ viewport: { width: 1280, height: 900 }, route: 'reflect' });
    await scrollDown(p, 600);
    ok((await y(p)) > 400, 'the page is still scrolled when the tab is tapped');
    await p.evaluate(() => document.querySelector('#tabs a[href="#reflect"]').click());
    eq(await settled(p), 0, 'the page is back at the top');
    eq(p.errs, []); await p.ctx.close(); });

  await test('A page sub tab scrolls its own page to the top, and a grouped destination still returns to its root', async () => {
    /* Worship folds its Sunnah rows and later occasions (Dec 18) and is too short to scroll at this size, so the sub tab
       check runs on Adhkar, a page in the same sub navigation. */
    const p = await mk({ route: 'adhkar' });
    await scrollDown(p, 600);
    ok((await y(p)) > 400, 'the page is still scrolled when the sub tab is tapped');
    await p.evaluate(() => document.querySelector('.subnav a[href="#adhkar"]').click());
    eq(await settled(p), 0, 'the sub tab scrolled the page');
    await scrollDown(p, 500);
    await p.click('[data-act="bnav"][data-id="worship"]');
    await p.waitForTimeout(500);
    eq(await p.evaluate(() => location.hash), '#prayers', 'Worship from a page inside it goes to its root as before');
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
