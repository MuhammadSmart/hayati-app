// Four problems found on the live app (2026-12-06.24) and fixed in .25: a page you switch to opens at the top; clips as the
// only interest explains itself and offers the clips' topics instead of claiming everything was seen; a tapped clip opens
// first in the viewer; (own clips without a checklist are covered in videos.js). Synthetic data only.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const V = require('../fixtures/videos');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = { interests: opts.interests || ['islam', 'video', 'family', 'personal'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await V.blockYouTube(p); if (opts.items) await V.serveVideos(p, opts.items);
    await p.goto(url + '#' + (opts.route || 'today')); await p.waitForTimeout(opts.wait || 1500); return p;
  };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(700); };
  const y = p => p.evaluate(() => Math.round(scrollY));
  const clips = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => V.approved(n, ['amjad-samir', 'yasser-alhazimi', 'fahem-podcast'][n % 3]));

  await test('a page you switch to opens at the top; coming back puts you where you were', async () => {
    const p = await mk();
    /* a fixed offset rather than the bottom: the home is three cards since #74/#75, so its maximum scroll is smaller
       than the page used to be and a remembered bottom offset could not be restored exactly */
    await p.evaluate(() => window.scrollTo(0, 250)); await p.waitForTimeout(300);
    const y0 = await y(p); ok(y0 > 200, 'Today scrolled down: ' + y0);
    await go(p, '#life'); eq(await y(p), 0, 'My Life opens at the top, not at the old position');
    await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(300); const yl = await y(p);
    await go(p, '#today'); ok(Math.abs(await y(p) - y0) < 40, `back on Today at the old place (${await y(p)} vs ${y0})`);
    await go(p, '#life'); ok(Math.abs(await y(p) - yl) < 40, `back on My Life at its place (${await y(p)} vs ${yl})`);
    await go(p, '#prayers'); eq(await y(p), 0, 'a page never opened before starts at the top');
    eq(p.errs, []); await p.ctx.close(); });

  await test('clips as the only interest: the empty states name the clips\' topics and offer them; nothing claims you saw everything', async () => {
    const p = await mk({ route: 'explore', interests: ['video'], items: clips, wait: 2000 });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(400);
    eq(await p.locator('.ex-vtile').count(), 0, 'no clip without its topic');
    const chips = await p.locator('main [data-act=ex-add-interest]').evaluateAll(b => b.map(x => x.dataset.c));
    ok(chips.length >= 2 && chips.every(c => ['islam', 'family', 'personal'].includes(c)), 'chips for the clips\' topics: ' + chips);
    const txt = await p.locator('main').innerText(); ok(!/اتفرجت عليها|شفت كل|watched|seen everything/i.test(txt), 'no "you watched / saw everything" on a fresh profile');
    await p.click('[data-act=ex-tab][data-k=for]'); await p.waitForTimeout(400);
    const forTxt = await p.locator('main').innerText();
    ok(/المقاطع محتاجة موضوع/.test(forTxt) && !/خلص الجديد|شفت كل الجديد/.test(forTxt), 'For you explains the topic gap: ' + forTxt.slice(0, 160));
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    await p.click('main [data-act=ex-add-interest][data-c=family]'); await p.waitForTimeout(600);
    eq(await p.evaluate(() => S().explore.interests), ['video', 'family'], 'the chip adds that topic');
    ok(await p.locator('.ex-vtile').count() > 0, 'and its clips appear');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a tapped clip opens first in the viewer, and the queue goes on after it', async () => {
    const p = await mk({ route: 'explore', items: clips, wait: 2000 });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(400);
    for (const nth of [0, 3]){
      const id = await p.locator('.ex-vtile').nth(nth).getAttribute('data-id');
      await p.locator('.ex-vtile').nth(nth).click(); await p.waitForTimeout(700);
      const w = await p.evaluate(() => ({ i: state.watch.i, first: state.watch.ids[0], n: state.watch.ids.length, active: document.querySelector('.reel.active') && document.querySelector('.reel.active').dataset.id, counter: document.querySelector('.reels [aria-live=polite]') ? document.querySelector('.reels [aria-live=polite]').textContent : '' }));
      eq([w.i, w.first, w.active], [0, id, id], `tile ${nth + 1}: the tapped clip is the first slide and the one in view`);
      ok(w.n > 1 && /^١ من/.test(w.counter.trim()), 'counter starts at 1: ' + w.counter);
      const chans = await p.evaluate(() => state.watch.ids.map(x => exGet(x).video.channel)); ok(chans.every((c, i) => !i || c !== chans[i - 1]), 'still no two clips in a row from one channel');
      await go(p, '#explore'); await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    }
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`
${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
