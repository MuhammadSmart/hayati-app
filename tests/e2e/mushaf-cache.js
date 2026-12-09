// A device that has already opened the mushaf must get the new artwork.
//
// The page images are served cache-first, so a device holding the old book would keep it for good: nothing purged
// hayati-mushaf and a ?v= query was ignored. sw.js now names the cache for the edition (hayati-mushaf-1441) and
// activate() deletes any other hayati-mushaf cache. This starts from a populated old cache, the way a previous build
// left one, and shows the new pages arriving.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../..');
const fileSha = p => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const OLD = 'hayati-mushaf', NEW = 'hayati-mushaf-1441';

  await test('An install holding the old pages is purged and served the new artwork', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(); page.ctx = ctx; page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
    await page.goto(url + '#mushaf'); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);

    await page.evaluate(async o => {
      const c = await caches.open(o);
      await c.put(new Request(new URL('mushaf/page001.png', location.href).href), new Response(new Blob(['stale page'], { type: 'image/png' })));
    }, OLD);
    eq(await page.evaluate(async o => (await caches.open(o)).match('mushaf/page001.png') ? 'present' : 'absent', OLD), 'present',
      'the old cache was not seeded, so this test would prove nothing');

    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.unregister(); });
    await page.reload(); await settle(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(500);

    const keys = await page.evaluate(() => caches.keys());
    ok(!keys.includes(OLD), 'the old mushaf cache survived the update: ' + JSON.stringify(keys));

    /* the reader asks for a page image, which is what fills the new cache */
    const served = await page.evaluate(async () => {
      const r = await fetch('mushaf/page001.png');
      const b = await r.arrayBuffer();
      const h = await crypto.subtle.digest('SHA-256', b);
      return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
    });
    eq(served, fileSha('mushaf/page001.png'), 'the page served after the update is not the shipped one');
    const after = await page.evaluate(() => caches.keys());
    ok(after.includes(NEW), 'the new edition cache is missing after a page was requested: ' + JSON.stringify(after));
    const cached = await page.evaluate(async n => { const c = await caches.open(n); const r = await c.match(new Request(new URL('mushaf/page001.png', location.href).href), { ignoreSearch: true }); return r ? 'cached' : 'missing'; }, NEW);
    eq(cached, 'cached', 'the new page was served but not put in the new cache, so it would not work offline');
    eq(page.errs, []); await page.ctx.close();
  });

  /* App mode (the Android shell) downloads pages itself instead of waiting for the worker, so the name it writes to has to
     be the name the worker serves from and purges. This is the regression the review found: three literals stayed behind. */
  await test('App mode downloads into the cache the worker serves from, and the names agree with sw.js', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(); page.ctx = ctx; page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
    /* index.html sets window.HAYATI_APP before the app runs, so nothing here needs to; savePage is called directly below,
       which is the same function the shell's download uses */
    await page.addInitScript(() => { try { localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await page.goto(url + '#mushaf'); await settle(page);
    const names = await page.evaluate(async () => {
      const sw = await (await fetch('sw.js')).text();
      const m = /const MUSHAF_CACHE = "([^"]+)"/.exec(sw);
      return { worker: m && m[1], app: typeof MUSHAF_CACHE_NAME === 'string' ? MUSHAF_CACHE_NAME : null };
    });
    ok(names.worker, 'sw.js no longer names a MUSHAF_CACHE the test can read');
    eq(names.app, names.worker, 'the app writes pages to a different cache than the worker serves from');
    const saved = await page.evaluate(async () => { await savePage(1); const keys = await caches.keys(); return keys; });
    ok(saved.includes(names.worker), 'savePage did not write into the worker cache: ' + JSON.stringify(saved));
    const hit = await page.evaluate(async n => { const c = await caches.open(n); return (await c.match(new URL('mushaf/page001.png', location.href).href)) ? 'cached' : 'missing'; }, names.worker);
    eq(hit, 'cached', 'the page app mode downloaded is not in the cache the worker reads');
    eq(page.errs, []); await page.ctx.close();
  });

  const s = summary();
  await browser.close(); server.close();
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
