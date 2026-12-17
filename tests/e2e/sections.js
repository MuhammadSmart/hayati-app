// The four sections of Explore (owner, 2026-12-11: «مكنتش عايز يبقى في توهان»): a mix for you, knowledge, videos only, and
// challenges with the games. Riyad al-Salihin in order lives on its own page under worship; the feed has one name.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const E = require('../../js/explore-engine.js');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (route, explore) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = explore || { interests: ['islam', 'science', 'video'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + route); await settle(p, 1400); return p;
  };

  await test('Explore has four tabs, and a tab that no longer exists falls back to «لك»', async () => {
    const p = await mk('explore');
    eq(await p.$$eval('.ex-tab', b => b.map(x => x.dataset.k + ':' + x.textContent.trim())), ['for:لك', 'knowledge:معرفة', 'videos:فيديوهات', 'challenge:تحديات']);
    await p.evaluate(() => { state.exTab = 'corpus'; render(); }); await settle(p, 300);
    eq(await p.$eval('.ex-tab[aria-pressed=true]', b => b.dataset.k), 'for', 'an old saved tab opens «لك»');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the games are inside Challenges and open the game', async () => {
    const p = await mk('explore');
    await p.click('[data-act=ex-tab][data-k=challenge]'); await settle(p, 400);
    ok(await p.locator('[data-act=g-go]').count() >= 1, 'the games are listed under Challenges');
    await p.locator('[data-act=g-go]').first().click(); await settle(p, 400);
    eq(await p.evaluate(() => location.hash), '#games', 'a game opens on the games page');
    eq(p.errs, []); await p.ctx.close(); });

  await test('«تحدّي» under «عايز إيه؟» opens Challenges, where the questions are', async () => {
    const p = await mk('explore');
    await p.evaluate(() => { state.exFiltOpen = true; render(); }); await settle(p, 300);
    await p.focus('[data-act=ex-intent][data-v=challenge]'); await p.keyboard.press('Enter'); await settle(p, 400);
    eq(await p.$eval('.ex-tab[aria-pressed=true]', b => b.dataset.k), 'challenge', 'the challenges tab is open');
    eq(await p.evaluate(() => document.activeElement.matches('.ex-tab[aria-pressed=true]')), true, 'keyboard focus moves to the open Challenges tab');
    ok(await p.locator('[data-act=ex-challenge]').count() >= 1, 'the challenges are listed');
    await p.click('[data-act=ex-tab][data-k=for]'); await settle(p, 400);
    eq(await p.$eval('[data-act=ex-intent][aria-pressed=true]', b => b.dataset.v), 'surprise', 'back in «لك», «تحدّي» is not left picked');
    eq(await p.evaluate(() => { saveExPrefs({ intent: 'challenge' }); return exPrefs().intent; }), 'surprise', 'an old saved «تحدّي» reads as no mood');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the clip catalog goes back to the Videos tab', async () => {
    const p = await mk('clips');
    await p.click('[data-act=ex-go-videos]'); await settle(p, 400);
    eq(await p.evaluate(() => [location.hash, state.exTab]), ['#explore', 'videos']);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Riyad al-Salihin is a page under worship, and the feed has one name', async () => {
    const p = await mk('hadith');
    await p.waitForFunction(() => !!DATA.hadith, null, { timeout: 20000 }); await settle(p, 300);
    eq(await p.$eval('.subnav a[aria-current=page]', a => a.getAttribute('href')), '#hadith', 'the worship sub tabs show the hadith page');
    eq(await p.$eval('[data-act=bnav][aria-current=page]', b => b.dataset.id), 'worship', 'the bottom bar lights worship');
    ok(/من 1335/.test(await p.locator('#main').innerText()), 'the whole book, in order');
    /* #72: the feed row left My Life, so the name is checked where the feed lives, and the hub no longer repeats it */
    await p.goto(url + '#explore'); await settle(p, 900);
    const ex = await p.locator('#main').innerText();
    ok(ex.includes('الفيد الصحي') && !ex.includes('الجولة الهادية'), 'one name for the feed');
    await p.goto(url + '#life'); await settle(p, 600);
    const life = await p.locator('#main').innerText();
    ok(!life.includes('الفيد الصحي'), 'and My Life carries no second door to it');
    eq(p.errs, []); await p.ctx.close(); });

  await test('«لك» keeps the per-subject cap to the end of the set: two of six with no time, one per subject at five minutes', async () => {
    const it = (id, category) => ({ id, type: 'fact', title: id, category, tags: [], language: 'ar', difficulty: 1, estimatedDuration: 60, source: 'test', publicationStatus: 'published', verificationStatus: 'editorial-unreviewed' });
    const pool = [...Array(20)].map((_, i) => it('i-' + i, 'islam')).concat([it('s-1', 'science'), it('h-1', 'health')]);
    const prof = { interests: ['islam', 'science', 'health'] }, count = set => set.filter(x => x.category === 'islam').length;
    for (let seed = 1; seed <= 20; seed++){
      eq(count(E.collection(pool, prof, { seed, minutes: 0, history: {}, now: 0, mix: true })), 2, `seed ${seed}: two of six from one subject`);
      ok(count(E.collection(pool, prof, { seed, minutes: 0, history: {}, now: 0 })) > 2, `seed ${seed}: other sets still fill up`); }
    const two = pool.filter(x => x.category !== 'health');
    eq(E.collection(two, { interests: ['islam', 'science'] }, { seed: 1, minutes: 0, history: {}, now: 0, mix: true }).length, 6, 'two subjects: the set still fills');
    const short = pool.map(x => Object.assign({}, x, { estimatedDuration: x.category === 'islam' ? 30 : 120 }));
    eq(E.collection(short, prof, { seed: 1, minutes: 1, history: {}, now: 0, mix: true }).length, 2, 'a minute chosen and only one subject short enough: the minute is still used');
    /* the app's default, five minutes (owner, 2026-12-11: «أقصر»): one item per subject, so the set is shorter; past the
       cap only when the capped set used under 60% of the time */
    const timed = d => ['islam', 'science', 'video'].flatMap(k => [...Array(10)].map((_, i) => Object.assign(it(`t-${k}-${i}`, k), { estimatedDuration: d })));
    const five = { interests: ['islam', 'science', 'video'] }, top = set => Math.max(...['islam', 'science', 'video'].map(k => set.filter(x => x.category === k).length));
    for (let seed = 1; seed <= 20; seed++){
      const capped = E.collection(timed(100), five, { seed, minutes: 5, history: {}, now: 0, mix: true });
      eq([capped.length, top(capped)], [3, 1], `seed ${seed}: 300 of 300 seconds in three cards, one per subject`);
      ok(E.collection(timed(100), five, { seed, minutes: 5, history: {}, now: 0 }).length === 3, `seed ${seed}: the time is full either way`);
      const under = E.collection(timed(40), five, { seed, minutes: 5, history: {}, now: 0, mix: true });
      ok(under.length > 3 && top(under) > 1, `seed ${seed}: three cards would use 120 of 300 seconds, so the set fills past the cap: ${under.length} cards`); }
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
