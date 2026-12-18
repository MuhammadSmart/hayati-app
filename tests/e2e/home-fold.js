// Home, owner's voice brief (16 Dec 2026): the prayer card shows the next prayer until opened, Settings moves it to the
// bottom, a new line on each launch, and «فاجئني» opens a surprise in place. Phone size 390x844, synthetic data.
const { serve, launch, settle, test, eq, ok, summary, unfold } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (edit, opts = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' }, opts));
    await ctx.clock.setFixedTime(new Date('2026-12-06T10:20:00Z'));
    const d = populated('2026-12-06'); d.settings.explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming'] }; if (edit) edit(d);
    /* counts each start of the rise on #main and each time #main gains .home-enter */
    await ctx.addInitScript(() => { window.RISE = { starts: 0, adds: 0 };
      document.addEventListener('animationstart', e => { if (e.target.id === 'main' && e.animationName === 'home-up') RISE.starts++; }, true);
      /* a gain is #main going from without the class to with it between two looks */
      new MutationObserver(() => { const m = document.getElementById('main'), now = !!m && m.classList.contains('home-enter'); if (now && !RISE.had) RISE.adds++; RISE.had = now; })
        .observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 3000); return p;
  };

  await test('today shows the next prayer only; «كل الصلوات» opens the five and «أقل» folds them', async () => {
    const p = await open();
    eq(await p.locator('#hero .ptile, #hero .hero-mores').count(), 0, 'folded on load');
    ok(await p.locator('#hero #np-name').isVisible(), 'the next prayer is shown');
    const t = p.locator('#hero [data-act="prayers-toggle"]'); eq(await t.getAttribute('aria-expanded'), 'false');
    ok((await t.boundingBox()).height >= 44, 'the toggle is a full-size target');
    eq(await t.getAttribute('aria-label'), 'كل الصلوات', 'the chevron is named for screen readers');
    /* owner, 17 Dec: folded, the card is a slim bar, and a tap anywhere on it opens it */
    const bar = await p.locator('#hero').boundingBox(); ok(bar.height <= 64, `the folded card is a slim bar (${bar.height}px)`);
    await p.click('#hero #np-in'); await settle(p, 500);
    eq(await p.locator('#hero .ptile').count(), 5, 'a tap on the bar opens the five'); eq(await t.getAttribute('aria-expanded'), 'true');
    ok((await p.locator('#hero').boundingBox()).height > bar.height * 3, 'and the card grows');
    await t.click(); await settle(p, 500); eq(await p.locator('#hero.folded').count(), 1, '«أقل» folds it back to the bar');
    await unfold(p);
    eq(await p.locator('#hero .ptile').count(), 5, 'five prayers'); eq(await t.getAttribute('aria-expanded'), 'true');
    ok(await p.locator('#hero #adh-details').count() === 1, 'the adhkar come with them');
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act), 'prayers-toggle', 'focus stays on the toggle');
    await t.click(); await settle(p, 400);
    eq(await p.locator('#hero .ptile').count(), 0, 'folded again');
    await p.evaluate(() => ACT['goto-day']({ dataset: { k: '2026-12-05' } })); await settle(p, 500);
    /* 5 Dec is all logged in the fixture, so its card is the done line, not five tiles: what matters is that it is not folded */
    eq(await p.locator('#hero.folded').count(), 0, 'another day opens in full'); eq(await p.locator('#hero [data-act="prayers-toggle"]').count(), 0);
    eq(p.errs, []); await p.ctx.close(); });

  /* review on #199: folded, the bar still shows the weather and its cold warning, at every phone width, in both languages */
  await test('the folded bar keeps the weather chip and «البس تقيل» in view', async () => {
    for (const [lang, w] of [['ar', 360], ['en', 360], ['ar', 390]]) {
      const p = await open(d => { d.settings.lang = lang; d.settings.weatherCityPicked = true; }, { viewport: { width: w, height: 844 } });
      await p.evaluate(() => { localStorage.setItem('hayati-weather-v1', JSON.stringify({ city: HayatiWeather.city().key, at: Date.now(), t: 8, feels: 8, code: 1 })); render(); }); await settle(p, 400);
      eq(await p.locator('#hero.folded').count(), 1, `${lang} ${w}: folded`);
      ok(await p.locator('#hero .wx-chip').isVisible(), `${lang} ${w}: the temperature shows on the bar`);
      ok(await p.locator('#hero .wx-line').isVisible(), `${lang} ${w}: and so does the cold warning`);
      const r = await p.evaluate(() => { const h = document.getElementById('hero').getBoundingClientRect(), x = document.querySelector('#hero .wx').getBoundingClientRect(), n = document.getElementById('np-name').getBoundingClientRect();
        const c = document.getElementById('np-in');
        return { inside: x.left >= h.left && x.right <= h.right, h: h.height, apart: x.right <= n.left || x.left >= n.right, hs: document.documentElement.scrollWidth > document.documentElement.clientWidth, cut: c.scrollWidth > c.clientWidth + 1 }; });
      ok(r.inside && r.apart && !r.hs, `${lang} ${w}: inside the bar, clear of the name, no sideways scroll`); ok(!r.cut, `${lang} ${w}: the countdown is not cut`);
      /* with the weather the countdown takes a second line under the name: still well under half the open card */
      ok(r.h <= 72, `${lang} ${w}: still a slim bar (${r.h}px)`);
      eq(p.errs, []); await p.ctx.close();
    }
  });

  await test('the prayer setting moves the card to the end of Today and back', async () => {
    const p = await open();
    await p.goto(url + '#settings'); await settle(p, 800);
    await p.click('[data-act="prayer-pos"][data-v="bottom"]'); await settle(p, 500);
    eq(await p.locator('[data-act="prayer-pos"][data-v="bottom"]').getAttribute('aria-pressed'), 'true');
    await p.goto(url + '#today'); await settle(p, 800);
    eq(await p.evaluate(() => { const c = [...document.querySelectorAll('.flow > *')].filter(e => e.id); return c[c.length - 1].id; }), 'hero', 'last in the flow');
    await p.evaluate(() => saveSettings({ prayerPos: 'top' })); await settle(p, 500);
    eq(await p.evaluate(() => document.querySelector('.flow > *').id), 'hero', 'first again');
    eq(p.errs, []); await p.ctx.close(); });

  await test('each launch shows the next encouraging line', async () => {
    const p = await open();
    const a = await p.locator('#motive').innerText();
    await p.reload(); await settle(p, 2000);
    const b = await p.locator('#motive').innerText();
    ok(a && b && a !== b, `a new line after a relaunch: ${a} / ${b}`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('«فاجئني» opens one allowed item in place; «التالي» brings another and «افتحه» opens it', async () => {
    const p = await open();
    await p.click('#free [data-act="surprise-open"]'); await settle(p, 800);
    ok(await p.locator('#sheet-bg .sheet.surp[role="dialog"]').isVisible(), 'the surprise sheet is open');
    const id1 = await p.getAttribute('.surp-acts [data-act="surprise-go"]', 'data-id'); ok(id1, 'an item is shown');
    ok(await p.evaluate(id => { const it = todayPool().items.find(x => x.id === id); return !!it && !HayatiExplore.blocked(it, exProfile(), exCtx({ minutes: 10, intent: null, only: null, exclude: [] })); }, id1), 'one the discovery rules allow');
    await p.click('.surp-acts [data-act="surprise-next"]'); await settle(p, 400);
    const id2 = await p.getAttribute('.surp-acts [data-act="surprise-go"]', 'data-id'); ok(id2 && id2 !== id1, 'another one');
    await p.click('.surp-acts [data-act="surprise-go"]'); await settle(p, 800);
    eq(await p.evaluate(() => location.hash), '#item/' + encodeURIComponent(id2)); eq(await p.locator('#sheet-bg.open').count(), 0, 'the sheet closed');
    eq(p.errs, []); await p.ctx.close(); });

  await test('with no interests, «فاجئني» asks for them first', async () => {
    const p = await open(d => { d.settings.explore = { interests: [] }; });
    await p.click('#free [data-act="surprise-open"]'); await settle(p, 600);
    eq(await p.locator('.surp-acts').count(), 0); ok(/اهتمامات/.test(await p.locator('.surp-body').innerText()));
    eq(p.errs, []); await p.ctx.close(); });

  const rise = p => p.evaluate(() => { const m = document.getElementById('main');
    return { cls: m.classList.contains('home-enter'), name: getComputedStyle(m).animationName, starts: RISE.starts, adds: RISE.adds }; });

  await test('a cold start rises in on Today, and the redraws after first paint do not restart it', async () => {
    const p = await open();
    /* by now the weather and the featured content have landed and redrawn Today */
    eq(await rise(p), { cls: true, name: 'home-up', starts: 1, adds: 1 }, 'one rise on a cold start, with no navigation');
    await p.evaluate(() => render()); eq(await rise(p), { cls: true, name: 'home-up', starts: 1, adds: 1 }, 'a redraw in the same visit adds nothing');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a redraw while the rise runs carries the same animation through; a new visit rises again', async () => {
    const p = await open();
    await p.evaluate(() => { location.hash = '#explore'; }); await settle(p, 800);
    eq(await p.evaluate(() => document.getElementById('main').classList.contains('home-enter')), false, 'off on another page');
    const r = await p.evaluate(() => new Promise(done => { location.hash = '#today';
      setTimeout(() => { const m = document.getElementById('main'), a = m.getAnimations()[0], t0 = a && a.currentTime;
        render(); render();
        requestAnimationFrame(() => { const b = m.getAnimations()[0]; done({ same: !!a && a === b, running: !!b && b.playState === 'running', on: b && b.currentTime >= t0, starts: RISE.starts, adds: RISE.adds }); }); }, 120); }));
    eq(r, { same: true, running: true, on: true, starts: 2, adds: 2 }, 'the running rise is the same instance after two redraws, and the visit back started one more');
    eq(p.errs, []); await p.ctx.close(); });

  await test('nothing moves under reduced motion', async () => {
    const r = await open(null, { reducedMotion: 'reduce' });
    eq(await r.evaluate(() => [document.getElementById('main'), ...document.querySelectorAll('.flow > *, #motive, .dc-surp .dc-ic')].filter(e => getComputedStyle(e).animationName !== 'none').length), 0);
    eq(r.errs, []); await r.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
