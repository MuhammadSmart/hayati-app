// A link to an ayah opens the mushaf at that ayah (#92).
//
// The reader used to understand only a bare #mushaf: the page and the highlight lived in memory, so a link could only
// open whatever page the receiving session last remembered. The link form is #mushaf/<surah>/<ayah>, and the page is
// resolved from quran.json (s.p), which is where the ayah-to-page map lives. This covers a cold open, a session left on
// another page, text mode, back and forward, an out-of-range ayah, and the plain route that must keep working.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  await test('A cold #mushaf/2/255 link opens page 42 with the ayah named, in a profile that has never run the app', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 1800);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/255', 'the link must stay in the address bar, or it cannot be shared again');
    eq(await p.evaluate(() => state.mushafPage), 42, 'Ayat al-Kursi is on page 42 and the link did not land there');
    ok(await p.evaluate(() => !!document.querySelector('[data-pg="42"]')), 'page 42 is not the page the reader is showing');
    ok(await p.evaluate(() => { const el = document.querySelector('.mpaper-aya'); return !!el && /2:255|٢:٢٥٥|البقرة/.test(el.textContent + el.getAttribute('aria-label')); }),
      'the reader does not say which ayah the link is about');
    eq(p.errs, []); await ctx.close(); });

  await test('A session left on another page still opens the linked ayah, not the page it remembers', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf'); await settle(p, 900);
    await p.evaluate(() => { state.mushafPage = 7; render(); });
    await p.evaluate(() => { location.hash = '#mushaf/18/10'; });
    await settle(p, 1800);
    eq(await p.evaluate(() => state.mushafPage), 294, 'the remembered page won over the link');
    eq(p.errs, []); await ctx.close(); });

  await test('Text mode highlights the same ayah the link names', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today');
    await p.evaluate(() => localStorage.setItem('hayati-mmode', 'text'));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 2200);
    ok(await p.evaluate(() => !!document.querySelector('.aya.sel')), 'no ayah is highlighted in text mode');
    ok(await p.evaluate(() => { const el = document.querySelector('.aya.sel'); return !!el && el.dataset.s === '2' && el.dataset.a === '255'; }),
      'the highlighted ayah is not 2:255');
    eq(p.errs, []); await ctx.close(); });

  await test('Back leaves the ayah view and forward returns to the same ayah', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 900);
    await p.evaluate(() => { location.hash = '#mushaf/2/255'; }); await settle(p, 1800);
    eq(await p.evaluate(() => state.mushafPage), 42, 'the ayah view never opened, so back and forward prove nothing');
    await p.goBack(); await settle(p, 900);
    eq(await p.evaluate(() => state.view), 'today', 'back did not leave the reader');
    await p.goForward(); await settle(p, 1800);
    eq(await p.evaluate(() => state.mushafPage), 42, 'forward did not come back to the same ayah');
    eq(p.errs, []); await ctx.close(); });

  await test('An ayah that does not exist falls back to the reader instead of an empty screen', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/9999'); await settle(p, 1500);
    eq(await p.evaluate(() => state.view), 'mushaf', 'an out-of-range ayah left the app on another screen');
    ok(await p.evaluate(() => !!document.querySelector('#mpaper, .book')), 'the reader did not draw at all');
    eq(p.errs, []); await ctx.close(); });

  await test('A cold link to a page that cannot be fetched says so instead of showing an empty sheet', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route('**/mushaf/page294.png', r => r.abort());
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/18/10'); await settle(p, 2000);
    eq(await p.evaluate(() => state.mushafPage), 294, 'the link did not resolve to page 294, so this proves nothing about the fetch');
    ok(await p.evaluate(() => !document.querySelector('.mp-frame.ok')), 'the reader marked the page loaded while its image was refused');
    ok(await p.evaluate(() => !!document.querySelector('.mp-load') || !!document.querySelector('.mp-retry')),
      'neither a loading state nor a retry is on screen: the reader shows an empty sheet');
    eq(p.errs, []); await ctx.close(); });

  await test('The plain #mushaf route still opens the remembered page, with no ayah named', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf'); await settle(p, 1200);
    ok(await p.evaluate(() => state.mushafPage >= 1 && state.mushafPage <= 604), 'plain #mushaf did not open a page');
    eq(await p.evaluate(() => !!document.querySelector('.mpaper-aya')), false, 'plain #mushaf must not claim an ayah');
    eq(p.errs, []); await ctx.close(); });

  server.close(); await browser.close(); summary();
})();
