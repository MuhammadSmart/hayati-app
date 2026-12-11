// #85: the first run must not download the ayah panel's i'rab, tadabbur and asbab (63 MB). They arrive per juz when the
// panel first opens, stay usable offline from then on, and an install from before #85 keeps the ones it already held.
// Synthetic profile; the Quran data files are the real ones in the repo.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

const PANEL = /\/quran\/((irab|tadabbur)\/\d\d|asbab)\.json$/;

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG' });
    await ctx.addInitScript(() => {
      window.__warmed = null;
      try { localStorage.setItem('hayati-lang', 'ar'); } catch (e) {}
      const listen = () => navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => {
        if (e.data && e.data.type === 'hayati-data-cache') window.__warmed = e.data.failed; });
      if (document.readyState !== 'loading') listen(); else addEventListener('DOMContentLoaded', listen);
    });
    const page = await ctx.newPage(); page.ctx = ctx; page.errs = []; page.asked = [];
    page.on('pageerror', e => page.errs.push(e.message));
    ctx.on('request', r => { const p = new URL(r.url()).pathname; if (PANEL.test(p)) page.asked.push(p); });
    return page;
  };
  const warmDone = page => page.waitForFunction(() => Array.isArray(window.__warmed), null, { timeout: 60000 });
  const shellHas = page => page.evaluate(async () => {
    const out = [];
    for (const k of (await caches.keys()).filter(k => k.startsWith('hayati-shell-')))
      for (const r of await (await caches.open(k)).keys()) if (/\/quran\/(irab|tadabbur|asbab)/.test(r.url)) out.push(r.url);
    return out;
  });

  await test('The first run downloads no i\'rab, tadabbur or asbab', async () => {
    const page = await mk();
    await page.goto(url + '#today'); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await settle(page);          // now controlled, so the page asks the worker to warm
    await warmDone(page);
    eq(page.asked, [], 'the first run fetched panel data nobody opened');
    eq(await shellHas(page), [], 'panel data sits in the shell cache');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Opening the panel fetches that juz only, and it then works offline', async () => {
    const page = await mk();
    await page.goto(url + '#mushaf'); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await settle(page);
    await warmDone(page);
    await page.evaluate(() => openAyaSheet(11, 105, 'irab', 'page'));          // Hud 11:105 is in juz 12
    await page.waitForFunction(() => PANEL.irab[12] && PANEL.tada[12] && PANEL.asbab, null, { timeout: 20000 });
    eq([...new Set(page.asked)].sort(), ['/quran/asbab.json', '/quran/irab/12.json', '/quran/tadabbur/12.json'].map(p => new URL(url).pathname.replace(/\/$/, '') + p).sort(),
      'the panel asked for more than its own juz');
    await page.waitForTimeout(500);
    await page.ctx.setOffline(true);
    const off = await page.evaluate(async () => Promise.all(['quran/irab/12.json', 'quran/tadabbur/12.json', 'quran/asbab.json']
      .map(u => fetch(u).then(r => r.ok ? r.json().then(j => Object.keys(j.a).length) : 0).catch(() => 0))));
    ok(off.every(n => n > 0), 'offline, the opened juz did not come back from the device: ' + JSON.stringify(off));
    eq(page.errs, []); await page.ctx.close();
  });

  await test('An install from before #85 keeps the panel data it already held', async () => {
    const page = await mk();
    await page.goto(url + '#today'); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    const u = await page.evaluate(async () => {
      const u = new URL('quran/irab/01.json', location.href).href;
      await (await caches.open('hayati-shell-v1')).put(u, new Response('{"v":1,"a":{"1:1":"kept"}}', { headers: { 'content-type': 'application/json' } }));
      const r = await navigator.serviceWorker.getRegistration(); if (r) await r.unregister();
      return u;
    });
    await page.reload(); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(500);
    const kept = await page.evaluate(async u => { const r = await (await caches.open('hayati-quran-panel')).match(u); return r ? r.text() : null; }, u);
    ok(kept && kept.includes('kept'), 'the juz the old install held was dropped on update: ' + kept);
    eq(page.errs, []); await page.ctx.close();
  });

  const s = summary();
  await browser.close(); server.close();
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
