// Today's layout, fixed in .26 after the owner's four notes: the prayer card was half the screen, the Today card had a brown
// side bar and was a screen tall, today's discoveries came back, and the way into free time ("got time?", "picking up your
// phone?") sat a screen and a half down with four of its six options off screen. Phone size 390x844, synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const INTERESTS = ['islam', 'video', 'family', 'personal', 'science'];
  const ctxAt = async (iso, edit) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.explore = { interests: INTERESTS }; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    return ctx;
  };
  const open = async (ctx, route = 'today') => {
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + route); await settle(p, 3000); return p;
  };
  /* the area above the fixed bottom bar */
  const visibleBottom = p => p.evaluate(() => { const bars = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().top > innerHeight / 2 && e.getBoundingClientRect().width > innerWidth * 0.8); return bars.length ? Math.min(...bars.map(e => e.getBoundingClientRect().top)) : innerHeight; });

  await test('the prayer card is about a quarter of the screen, and everything it held is one tap away', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const h = await p.evaluate(() => Math.round(document.querySelector('#hero').getBoundingClientRect().height)); ok(h <= 220, 'prayer card height ' + h + ' px (was 368)');
    eq(await p.locator('#hero .ptile').count(), 5, 'five prayers');
    ok(await p.evaluate(() => { const n = document.querySelector('#np-name').getBoundingClientRect(), t = document.querySelector('#np-in').getBoundingClientRect(); return Math.abs(n.bottom - t.bottom) < 12; }), 'the countdown sits on the line of the prayer name');
    ok(!(await p.locator('#hero .hero-meta').isVisible()), 'sunrise and method folded');
    await p.click('#meta-details summary'); ok(await p.locator('#hero .hero-meta').isVisible(), 'one tap shows sunrise and the method');
    for (const id of ['adh-details', 'sun-details']) ok(await p.locator(`#${id} summary`).isVisible(), id + ' is one tap away');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the Today card: no coloured side bar, a short Now block, and no prayer suggestion that repeats the prayer card', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const r = await p.evaluate(() => ({
      bars: [...document.querySelectorAll('#context, #context *')].filter(e => parseFloat(getComputedStyle(e).borderInlineStartWidth) > 1.5 && getComputedStyle(e).borderInlineStartColor !== getComputedStyle(e).borderInlineEndColor).map(e => e.className),
      now: document.querySelector('#now') ? Math.round(document.querySelector('#now').getBoundingClientRect().height) : 0,
      prayerIds: [...document.querySelectorAll('#now [data-id]')].map(b => b.dataset.id).filter(id => /^prayer-/.test(id)) }));
    eq(r.bars, [], 'no element in the Today card has a coloured side bar'); ok(r.now > 0 && r.now <= 120, 'Now block ' + r.now + ' px (was 219)'); eq(r.prayerIds, [], 'no prayer suggestion in Now');
    /* 15 minutes before a prayer the engine's top suggestion is that prayer; Today shows the next one down, or nothing */
    const q = await open(await ctxAt('2026-12-06T14:45:00Z'));
    const s = await q.evaluate(() => ({ top: HayatiContext.pick(nowContext(), nowStore(), []).id, shown: [...document.querySelectorAll('#now [data-act=now-go]')].map(b => b.dataset.id) }));
    ok(/^prayer-soon:/.test(s.top), 'the engine still ranks the prayer first: ' + s.top); ok(!s.shown.some(id => /^prayer-/.test(id)), 'but Today does not repeat it: ' + JSON.stringify(s.shown));
    eq(await q.locator('#now [data-act=now-off]').count() <= 1, true); eq(p.errs.concat(q.errs), []); await p.ctx.close(); await q.ctx.close(); });

  await test('picking up the phone: the free-time card is right under the prayer card, and all six ways in and the calm minute are on the first screen', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const order = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean)); eq(order.slice(0, 3), ['hero', 'free', 'context']);
    const bottom = await visibleBottom(p);
    const r = await p.evaluate(b => ({ tiles: [...document.querySelectorAll('#free .dc-go, #free .free-quick a')].map(t => { const x = t.getBoundingClientRect(); return { t: t.innerText.replace(/\s+/g, ' ').trim(), ok: x.top >= 0 && x.bottom <= b && x.left >= 0 && x.right <= innerWidth }; }),
      sideways: (() => { const g = document.querySelector('#free .dc-grid'); return g.scrollWidth > g.clientWidth + 1; })(), oldPause: !!document.querySelector('.pz-entry') }), bottom);
    eq(r.tiles.filter(t => t.ok).length, r.tiles.length, 'off screen: ' + JSON.stringify(r.tiles.filter(t => !t.ok).map(t => t.t)));
    ok(r.tiles.length >= 9, 'six ways in plus calm minute, 5 minutes and the feed: ' + r.tiles.length); ok(!r.sideways, 'nothing to swipe sideways'); ok(!r.oldPause, 'the old pause card is gone');
    ok(r.tiles.some(t => /دقيقة هدوء/.test(t.t)) && r.tiles.some(t => /عندي 5 دقايق/.test(t.t)) && r.tiles.some(t => /الفيد الصحي/.test(t.t)), 'calm minute, 5 minutes and the healthy feed');
    await p.click('#free .free-quick a[href="#pause"]'); await settle(p, 800); eq(await p.evaluate(() => location.hash), '#pause');
    /* at night the feed is not offered */
    const n = await open(await ctxAt('2026-12-06T21:30:00Z'));
    eq(await n.locator('#free a[href="#feed"]').count(), 0, 'no feed at night'); ok(await n.locator('#free a[href="#pause"]').count() === 1, 'the calm minute stays');
    eq(p.errs.concat(n.errs), []); await p.ctx.close(); await n.ctx.close(); });

  await test('an older saved layout keeps the free-time card on top: a saved order or a hidden list that named the old pause card', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z', d => { d.settings.todayOrder = ['priorities', 'pause', 'context', 'quran']; d.settings.todayHidden = ['pause', 'gym']; }));
    const order = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));
    eq(order.slice(0, 2), ['hero', 'free'], 'free first: ' + JSON.stringify(order));
    /* moved down by hand, it stays where it was put */
    await p.evaluate(() => { state.custToday = true; render(); }); await settle(p, 300);
    await p.click('[data-act="cust-move"][data-id="free"][data-d="1"]'); await settle(p, 400); await p.reload(); await settle(p, 2000);
    const after = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));
    ok(after.indexOf('free') > 1, 'a hand-made order wins: ' + JSON.stringify(after.slice(0, 4))); eq(p.errs, []); await p.ctx.close(); });

  await test("today's discoveries never come back: a glance counts, the same day shows a short line instead, and the next days bring new ones", async () => {
    const ctx = await ctxAt('2026-12-06T06:00:00Z'); const p = await open(ctx); const seen = new Set(), met = new Set();
    const know = ids => p.evaluate(ids => ids.flatMap(id => HayatiExplore.knowledgeOf(exLookup(id) || { id })), ids);
    for (let day = 0; day < 6; day++) {
      const ds = new Date(Date.UTC(2026, 11, 6 + day)).toISOString().slice(0, 10);
      for (const hour of ['06', '18']) {
        await ctx.clock.setFixedTime(new Date(`${ds}T${hour}:00:00Z`)); await p.goto('about:blank'); await p.goto(url + '#today'); await settle(p, 3000);
        const ids = await p.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen));
        if (hour === '06') { ok(ids.length >= 1, `${ds}: new discoveries in the morning`); for (const k of await know(ids)) ok(!met.has(k), `${ds}: ${k} was already met in another form`); }
        else { eq(ids, [], `${ds} evening: nothing seen this morning is drawn again`); ok(/شفت اكتشافات النهارده/.test(await p.locator('#picks').innerText()), 'a short line says so'); }
        for (const id of ids) ok(!seen.has(id), `${ds} ${hour}h: ${id} was already seen`);
        if (ids.length) {
          /* a glance: in view for 0.4 s, then away */
          await p.evaluate(() => document.querySelector('#picks').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
          const rec = await p.evaluate(ids => ids.map(id => !!(state.library || {})[id]), ids); eq(rec, ids.map(() => true), 'a glance was recorded');
          ids.forEach(id => seen.add(id)); (await know(ids)).forEach(k => met.add(k));
        }
      }
    }
    ok(seen.size >= 8, 'new items every day: ' + seen.size); eq(p.errs, []); await ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
