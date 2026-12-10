// .25 removed the album and left photoCard() behind with no caller, and the two handlers only it could reach.
// .27 removes them. The assertions that bite are the first four globals and the two action names: on the code before
// the change they all exist, so this suite fails there. The route sweep at the end is a guard, not proof: it passes
// before and after, and it is there so a photo input cannot quietly come back on a screen.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
  await ctx.clock.setFixedTime(new Date('2026-12-06T14:20:00Z'));
  const d = populated('2026-12-06'); d.settings = Object.assign({}, d.settings, { lang: 'ar', setupDone: true });
  await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url + '#today', { waitUntil: 'load' }); await settle(p, 3000);

  await test('the photo card and its two handlers are gone, and the store they sat on is still there', async () => {
    const g = await p.evaluate(() => ({
      photoCard: typeof photoCard, readPhoto: typeof readPhoto, idbPut: typeof idbPut, idbDel: typeof idbDel,
      add: typeof ACT === 'object' && 'photo-add' in ACT, del: typeof ACT === 'object' && 'photo-del' in ACT,
      store: [typeof idbWrite, typeof idbAll, typeof loadPhoto, typeof IDB].join(','),
      cache: typeof IDB === 'object' && !!IDB.cache }));
    eq([g.photoCard, g.readPhoto, g.idbPut, g.idbDel], ['undefined', 'undefined', 'undefined', 'undefined'], 'the four functions are gone');
    eq([g.add, g.del], [false, false], 'no photo-add and no photo-del action is registered');
    eq(g.store, 'function,function,function,object', 'the photo store it sat on is untouched: idbWrite, idbAll, loadPhoto, IDB');
    ok(g.cache, 'and its cache is still there, because the backup import writes into it');

    const routes = ['today', 'life', 'explore', 'roles', 'settings', 'pause', 'feed'];
    const found = [];
    for (const r of routes){
      await p.goto(url + '#' + r, { waitUntil: 'load' }); await settle(p, 900);
      const n = await p.evaluate(() => ({
        shots: document.querySelectorAll('.shot').length,
        input: document.querySelectorAll('#photo-in, [data-change="photo-add"]').length,
        words: /صورة اليوم|Photo of the day/.test(document.body.innerText) }));
      if (n.shots || n.input || n.words) found.push([r, n]);
    }
    eq(found, [], 'no screen carries a photo card, a photo input or its heading');
    eq(errs, []); await ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
