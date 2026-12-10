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
    /* the pref has to be in place before the app boots: setting it and then changing only the hash is a same-document
       navigation, so the app never re-reads it and the reader stays on the page it started in */
    await ctx.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'text'); } catch (e) {} });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 2200);
    eq(await p.evaluate(() => state.mushafMode), 'text', 'the profile is not in text mode, so this proves nothing about text mode');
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

  await test('After a link visit, a plain #mushaf no longer names the ayah the link named', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 1800);
    ok(await p.evaluate(() => !!document.querySelector('.mpaper-aya')), 'the link named no ayah, so this proves nothing');
    await p.evaluate(() => { location.hash = '#mushaf'; }); await settle(p, 1200);
    eq(await p.evaluate(() => !!document.querySelector('.mpaper-aya')), false, 'plain #mushaf still names the ayah the link named');
    eq(p.errs, []); await ctx.close(); });

  await test('An ayah opened from inside the app keeps its name on the plain #mushaf route', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 900);
    /* this is the path behind «افتحها في المصحف»: the ayah is named in memory, then plain #mushaf is written */
    await p.evaluate(() => goMushaf(42, [2, 255])); await settle(p, 1800);
    eq(await p.evaluate(() => location.hash), '#mushaf', 'the in-app open did not write the plain route');
    ok(await p.evaluate(() => !!document.querySelector('.mpaper-aya')), 'the ayah an in-app open named was dropped on the way to the reader');
    eq(p.errs, []); await ctx.close(); });

  await test('Opening an ayah from inside the reader moves the address bar to that ayah', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'text'); } catch (e) {} });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 2200);
    /* a tap on another ayah in the text: the reader shows it, so the address has to name it too */
    const tapped = await p.evaluate(() => { const el = [...document.querySelectorAll('.aya')].find(x => x.dataset.s === '2' && x.dataset.a === '256'); if (!el) return null; el.click(); return { s: el.dataset.s, a: el.dataset.a }; });
    ok(tapped, 'the text the reader is showing carries no ayah to tap, so this proves nothing');
    await settle(p, 900);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/256', 'the address still names the ayah that was there before the tap');
    /* and an in-app open of another ayah while the reader is already open moves it too */
    await p.evaluate(() => goMushaf(42, [2, 255])); await settle(p, 1400);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/255', 'the address kept the old ayah after an in-app open');
    eq(p.errs, []); await ctx.close(); });

  await test('#101: the address falls back to plain #mushaf when the reader leaves the named ayah', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'text'); } catch (e) {} });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#mushaf/2/255'); await settle(p, 2200);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/255', 'the named ayah is in the address to start with');
    /* turning the page with the arrow: the reader now shows another page, so the address may not keep naming that ayah */
    await p.keyboard.press('ArrowLeft'); await settle(p, 900);
    eq(await p.evaluate(() => location.hash), '#mushaf', 'the address still names an ayah that is not on screen after a page turn');
    eq(await p.evaluate(() => !!state.selAya), false, 'an ayah is still selected after the page turn');
    /* the same through the page field, from a named ayah again */
    await p.evaluate(() => goMushaf(2, [2, 255])); await settle(p, 1200);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/255', 'the named ayah is back in the address');
    /* the surah picker, the juz picker and the page field all call goMushaf(p) with no ayah; this is that call */
    await p.evaluate(() => goMushaf(50)); await settle(p, 900);
    eq(await p.evaluate(() => location.hash), '#mushaf', 'the address still names an ayah after a jump that names no ayah');
    /* and the named ayah still names itself while the reader stays on it */
    await p.evaluate(() => goMushaf(2, [2, 255])); await settle(p, 1200);
    eq(await p.evaluate(() => location.hash), '#mushaf/2/255', 'a named ayah that is on screen must stay named');
    eq(p.errs, []); await ctx.close(); });

  server.close(); await browser.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`);
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
