// Quran Journey C, paper mushaf stage: focus mode, route cleanup, effective theme, page nav,
// loaded vs failed page state, and the touch target of the focus toggle. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  const mk = async (opts = {}, hash = '#mushaf') => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' }, opts));
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.goto(url + hash); await settle(page);
    // the leaf starts as a loading frame and becomes .ok or .err once the page image settles
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    return page;
  };
  const chrome = page => page.evaluate(() => {
    const shown = sel => { const el = document.querySelector(sel); if (!el) return 'absent'; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden'; };
    return { focus: document.body.classList.contains('m-focus'), top: shown('.top'), bnav: shown('.bnav'), leaf: shown('.mp-frame'), pressed: (document.querySelector('[data-act="m-focus"]') || {}).getAttribute && document.querySelector('[data-act="m-focus"]').getAttribute('aria-pressed') };
  });

  await test('Focus mode hides the app chrome and keeps the leaf on screen', async () => {
    const page = await mk();
    const before = await chrome(page);
    ok(before.top && before.bnav, 'the chrome should be visible before focus mode');
    await page.click('[data-act="m-focus"]'); await settle(page);
    const after = await chrome(page);
    eq(after.focus, true, 'body.m-focus after the toggle');
    eq([after.top, after.bnav], [false, false], 'top bar and bottom nav hidden in focus mode');
    eq(after.leaf, true, 'the leaf stays visible');
    eq(after.pressed, 'true', 'the toggle reports aria-pressed=true');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Escape leaves focus mode with no sheet open, and focus returns to the toggle', async () => {
    const page = await mk();
    await page.click('[data-act="m-focus"]'); await settle(page);
    eq((await chrome(page)).focus, true, 'in focus mode before Escape');
    await page.keyboard.press('Escape'); await settle(page);
    const after = await chrome(page);
    eq(after.focus, false, 'Escape left focus mode');
    ok(after.top && after.bnav, 'the chrome is back');
    eq(await page.evaluate(() => (document.activeElement && document.activeElement.dataset.act) || ''), 'm-focus', 'keyboard focus returns to the toggle');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Leaving the mushaf drops focus mode, so no other page is left with its chrome hidden', async () => {
    const page = await mk();
    await page.click('[data-act="m-focus"]'); await settle(page);
    eq((await chrome(page)).focus, true, 'in focus mode before the route change');
    await page.evaluate(() => { location.hash = '#today'; }); await settle(page);
    const after = await chrome(page);
    eq(after.focus, false, 'the body class is cleared on the way out');
    ok(after.top, 'the top bar is visible on the next page');
    await page.evaluate(() => { location.hash = '#mushaf'; }); await settle(page);
    const back = await chrome(page);
    eq(back.focus, false, 'coming back does not restore focus mode');
    ok(back.top && back.bnav, 'the chrome is visible again on the mushaf');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The app theme override decides the scan dimming in both directions', async () => {
    const filter = page => page.evaluate(() => { const img = document.querySelector('.mpaper .mp-frame img'); return img ? getComputedStyle(img).filter : 'absent'; });
    const light = await mk({ colorScheme: 'light' });
    eq(await filter(light), 'none', 'a light OS with no override keeps the scan as it is');
    await light.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    ok((await filter(light)) !== 'none', 'data-theme=dark on a light OS dims the scan');
    eq(light.errs, []); await light.ctx.close();
    const dark = await mk({ colorScheme: 'dark' });
    ok((await filter(dark)) !== 'none', 'a dark OS dims the scan by default');
    await dark.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    eq(await filter(dark), 'none', 'data-theme=light on a dark OS keeps the scan as it is');
    eq(dark.errs, []); await dark.ctx.close();
  });

  await test('The paper footer nav walks the pages and stops at the ends', async () => {
    const page = await mk();
    const state = () => page.evaluate(() => {
      const mid = document.querySelector('.mpaper-nav .pnav-mid');
      const btns = [...document.querySelectorAll('.mpaper-nav .pnav')];
      const img = document.querySelector('.mpaper .mp-frame img');
      return { mid: mid ? mid.textContent.trim() : '', prev: btns[0] ? btns[0].disabled : null, next: btns[1] ? btns[1].disabled : null, pg: img ? img.getAttribute('data-pg') : null };
    });
    const first = await state();
    eq(first.prev, true, 'previous is disabled on the first page');
    eq(first.pg, '1', 'the first leaf is page 1');
    await page.click('.mpaper-nav .pnav:last-of-type'); await settle(page);
    const second = await state();
    eq(second.pg, '2', 'next moves to page 2');
    ok(second.mid.startsWith('2'), 'the page numbers follow the leaf: ' + second.mid);
    eq(second.prev, false, 'previous is enabled on page 2');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A loaded page shows no retry button and no loading text, and the focus toggle is a 44px target', async () => {
    const page = await mk();
    const r = await page.evaluate(() => {
      const frame = document.querySelector('.mpaper .mp-frame');
      const retry = frame.querySelector('.mp-retry'), load = frame.querySelector('.mp-load'), btn = document.querySelector('[data-act="m-focus"]');
      const b = btn.getBoundingClientRect();
      return { ok: /\bok\b/.test(frame.className), retry: getComputedStyle(retry).display, load: getComputedStyle(load).display, w: b.width, h: b.height };
    });
    eq(r.ok, true, 'the frame reports a loaded page');
    eq(r.retry, 'none', 'the retry button is not painted over a loaded page');
    eq(r.load, 'none', 'the loading text is not painted over a loaded page');
    ok(r.w >= 44 && r.h >= 44, `the focus toggle is ${Math.round(r.w)}x${Math.round(r.h)}, expected at least 44x44`);
    eq(page.errs, []); await page.ctx.close();
  });

  await test('On a wide screen the stage keeps the footer nav inside the viewport', async () => {
    const page = await mk({ viewport: { width: 1280, height: 900 } });
    const r = await page.evaluate(() => {
      const nav = document.querySelector('.mpaper-nav').getBoundingClientRect();
      const img = document.querySelector('.mpaper .mp-frame img').getBoundingClientRect();
      return { navBottom: nav.bottom, imgBottom: img.bottom, vh: window.innerHeight, leaves: document.querySelectorAll('.mpaper .mp-frame').length };
    });
    eq(r.leaves, 2, 'a wide screen shows the spread');
    ok(r.navBottom <= r.vh, `the footer nav ends at ${Math.round(r.navBottom)}, viewport ${r.vh}`);
    ok(r.imgBottom <= r.navBottom, 'the leaf sits above the footer nav');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
