const { serve, launch, test, eq, ok, summary } = require('./lib');
const { legacyV1 } = require('../fixtures/synthetic');
const { execSync } = require('child_process'); const fs = require('fs');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (u) => { const ctx = await browser.newContext(); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(u + '#today'); await page.waitForTimeout(500); return page; };

  await test('prayer times with default settings are identical to the previous version (30 days, Giza/Egyptian/standard)', async () => {
    const OLD = require('./lib').tempDir('p2'); // the system temp folder, removed on exit (was /tmp/old, which is E:/tmp on Windows)
    fs.writeFileSync(require('path').join(OLD, 'index.html'), execSync('git show e661327:index.html', { cwd: require('path').resolve(__dirname, '../..') }));
    const o = await serve(0, OLD); const po = await mk(o.url), pn = await mk(url);
    const days = Array.from({ length: 60 }, (_, i) => { const d = new Date(Date.UTC(2026, 11, 1 + i)); return d.toISOString().slice(0, 10); });
    const f = (pg) => pg.evaluate((ds) => ds.map(k => { const t = prayerTimes(k); return Object.fromEntries(Object.entries(t).map(([a, b]) => [a, b.getTime()])); }), days);
    eq(await f(pn), await f(po)); await po.ctx.close(); await pn.ctx.close(); o.server.close(); });

  await test('changing city, method and Asr changes times in the expected direction and persists', async () => {
    const p = await mk(url); const base = await p.evaluate(() => { const t = prayerTimes('2026-12-04'); return { asr: +t.asr, fajr: +t.fajr, isha: +t.isha, dhuhr: +t.dhuhr }; });
    const get = () => p.evaluate(() => { const t = prayerTimes('2026-12-04'); return { asr: +t.asr, fajr: +t.fajr, isha: +t.isha, dhuhr: +t.dhuhr }; });
    await p.evaluate(() => { saveSettings({ prayer: { city: 'giza', method: 'mwl', asr: 'hanafi' } }); }); const m = await get();
    ok(m.asr > base.asr + 30 * 60e3, 'hanafi asr later'); ok(m.fajr > base.fajr, 'mwl fajr (18) later than egyptian (19.5)'); ok(m.isha < base.isha, 'mwl isha (17) earlier than egyptian (17.5)'); eq(m.dhuhr, base.dhuhr, 'method does not move dhuhr');
    await p.evaluate(() => { saveSettings({ prayer: { city: 'aswan', method: 'mwl', asr: 'hanafi' } }); }); const a = await get();
    ok(a.dhuhr < m.dhuhr, 'aswan is east of giza so dhuhr is earlier');
    await p.evaluate(async () => { await saveNow(); }); await p.reload(); await p.waitForTimeout(400);
    eq(await p.evaluate(() => prayerCfg().key), 'aswan|mwl|h|0,0,0,0,0'); await p.ctx.close(); });

  await test('prayer settings UI: selects exist on #prayers and update the shown city', async () => {
    const p = await mk(url); await p.evaluate(() => { location.hash = '#prayers'; }); await p.waitForSelector('#p-city');
    await p.selectOption('#p-city', 'luxor'); await p.waitForTimeout(300);
    ok((await p.textContent('#main')).includes('الأقصر'), 'city name shown'); eq(await p.evaluate(() => state.settings.prayer.city), 'luxor'); eq(p.errs, []); await p.ctx.close(); });

  await test('Quran goal change does not rewrite past days', async () => {
    const p = await mk(url);
    await p.evaluate(() => { state.settings = { quranGoal: 4 }; setQuranGoal(10); });
    const r = await p.evaluate(() => ({ past: quranGoalOn('2026-01-01'), today: quranGoalOn(todayKey()), hist: state.settings.quranGoalHistory }));
    eq(r.past, 4); eq(r.today, 10); eq(r.hist.length, 2);
    await p.evaluate(() => setQuranGoal(10)); eq(await p.evaluate(() => state.settings.quranGoalHistory.length), 2, 'same value does not add history');
    await p.evaluate(() => setQuranGoal(6)); eq(await p.evaluate(() => [quranGoalOn('2026-01-01'), quranGoalOn(todayKey()), state.settings.quranGoalHistory.length]), [4, 6, 2], 'same-day change replaces entry'); await p.ctx.close(); });

  await test('service worker installs and the app reloads offline', async () => {
    const p = await mk(url); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
    const names = await p.evaluate(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-') && k !== 'hayati-shell-v1').sort().pop(); const c = await caches.open(n); return (await c.keys()).map(r => new URL(r.url).pathname); });
    for (const x of ['/index.html', '/quran.json', '/tafsir.json', '/hadith.json', '/adhkar.json']) ok(names.includes(x), 'cached ' + x);
    await p.ctx.setOffline(true); await p.reload(); await p.waitForTimeout(800);
    ok((await p.title()) === 'رأس مالي', 'offline title'); eq(await p.evaluate(() => typeof prayerTimes), 'function'); await p.ctx.close(); });

  await test('one failing optional data file does not break service worker installation', async () => {
    const f = await serve(0, require('path').resolve(__dirname, '../..'), ['/tafsir.json']); const p = await mk(f.url);
    const ready = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; }); ok(ready, 'sw active'); await p.waitForTimeout(1200);
    const names = await p.evaluate(async () => { const n = (await caches.keys()).filter(k => k.startsWith('hayati-shell-') && k !== 'hayati-shell-v1').sort().pop(); const c = await caches.open(n); return (await c.keys()).map(r => new URL(r.url).pathname); });
    ok(names.includes('/index.html') && names.includes('/quran.json') && !names.includes('/tafsir.json'), 'partial cache: ' + names); await p.ctx.setOffline(true); await p.reload(); await p.waitForTimeout(600); ok((await p.title()) === 'رأس مالي'); await p.ctx.close(); f.server.close(); });

  await test('old shell caches and superseded mushaf editions are removed on update, fonts and user data are kept', async () => {
    const p = await mk(url); await p.evaluate(() => navigator.serviceWorker.ready);
    /* hayati-mushaf is the pre-1441 name: the worker serves this edition from its own cache, so the old one is exactly the
       stale copy activate() has to drop. hayati-fonts is not the worker's to manage and has to survive. */
    await p.evaluate(async () => { localStorage.setItem('hayati-v1', JSON.stringify({ schemaVersion: 2, days: { '2026-12-01': { date: '2026-12-01' } }, settings: {} })); await caches.open('hayati-shell-v1'); await caches.open('hayati-mushaf'); await caches.open('hayati-fonts'); });
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.unregister(); }); await p.reload(); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1200);
    const ks = await p.evaluate(() => caches.keys()); ok(!ks.includes('hayati-shell-v1') && !ks.includes('hayati-mushaf') && ks.includes('hayati-fonts') && ks.some(k => k.startsWith('hayati-shell-') && k !== 'hayati-shell-v1'), ks.join());
    ok(await p.evaluate(() => !!localStorage.getItem('hayati-v1'))); await p.ctx.close(); });

  await test('downloaded mushaf pages show offline even when no service worker is in charge of the page; a page never downloaded still says so', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block' }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '#today'); await p.waitForTimeout(500); await p.evaluate(() => { state.mushafPage = 1; location.hash = '#mushaf'; }); await p.waitForTimeout(800);
    eq(await p.evaluate(() => !!navigator.serviceWorker.controller), false, 'no worker controls the page');
    await p.click('[data-act=m-tools]'); await p.waitForTimeout(250);
    await p.click('[data-act=m-dl-juz]'); await p.waitForFunction(() => state.juzDl && (state.juzDl.err || state.juzDl.done >= state.juzDl.total), null, { timeout: 60000 });
    eq(await p.evaluate(() => [state.juzDl.err, state.juzDl.done]), [false, 21], 'juz 1 downloaded into the device cache');
    await ctx.setOffline(true);
    const frame = pg => p.evaluate(async pg => { state.mushafPage = pg; render(); const f = () => document.querySelector('.mp-frame'); for (let i = 0; i < 60 && !/\b(ok|err)\b/.test(f().className); i++) await new Promise(r => setTimeout(r, 100)); return f().className; }, pg);
    ok(/\bok\b/.test(await frame(5)), 'page 5 shows from the cache, offline');
    /* a worker that is in charge but does not deliver the image: the failed load falls back to the cache once */
    await p.evaluate(() => Object.defineProperty(navigator.serviceWorker, 'controller', { get: () => ({}) }));
    ok(/\bok\b/.test(await frame(7)), 'page 7: the failed network load is retried from the cache');
    ok(/\berr\b/.test(await frame(30)), 'page 30 was never downloaded: the retry button shows');
    eq(errs, []); await ctx.close(); });

  await test('hostile text in every stored field is never executed on any page', async () => {
    const p = await mk(url);
    const r = await p.evaluate(async () => {
      const bad = '"><img src=x onerror="window.__xss=(window.__xss||0)+1"><svg onload="window.__xss=(window.__xss||0)+1">';
      const walk = o => Array.isArray(o) ? o.map(walk) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, walk(v)])) : (typeof o === 'string' ? bad : o);
      const mkday = (k) => ({ date: k, note: bad, prayers: { fajr: 'ontime' }, gratitude: bad, workout: { ex: [{ n: bad, sets: [{ kg: 50, reps: 5 }] }] }, journal: bad, mood: 3 });
      const t = todayKey();
      state.days = { [t]: mkday(t) };
      state.tasks = { a: { id: 'a', title: bad, notes: bad, status: 'open', createdAt: t } };
      state.wins = { w: { id: 'w', title: bad, date: t, text: bad } };
      state.goals = { g: { id: 'g', title: bad, cadence: 'daily', checkins: [t], notes: bad } };
      state.money = { m: { id: 'm', kind: 'expense', amount: 5, cat: bad, note: bad, date: t, title: bad } };
      state.reviews = { r: { id: 'r', week: t, text: bad, wins: bad } }; state.courses = { c: { id: 'c', title: bad, kind: 'deen', url: bad, notes: bad } };
      state.contacts = { p: { id: 'p', name: bad, notes: bad, cadence: 'weekly' } }; state.events = { e: { id: 'e', title: bad, date: t } }; state.debts = { d: { id: 'd', who: bad, amount: 1, note: bad } }; state.ygoals = { y: { id: 'y', title: bad } };
      state.settings = { savings: [{ id: 's', name: bad, target: 10, saved: 1 }], favDuas: [bad], budgets: { [bad]: 5 } };
      const errs = []; window.addEventListener('error', e => errs.push(e.message));
      for (const v of Object.keys(VIEWS)) { location.hash = '#' + v; try { render(); } catch (e) { errs.push(v + ': ' + e.message); } await new Promise(r => setTimeout(r, 60)); }
      return { xss: window.__xss || 0, errs };
    });
    eq(r.xss, 0, 'script executed from stored text'); eq(r.errs, [], 'render errors'); await p.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
