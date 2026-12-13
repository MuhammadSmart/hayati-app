// Living progress (Phase 4): a memorisation change updates the atlas in place, without reloading the page, without
// losing the open group, the filter, the scroll position or the focus, and offline / after a day change it still tells
// the truth. Real app, seeded through localStorage only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async (opts = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }, opts));
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e.message)));
    await p.addInitScript(d => { try { localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, opts.seed === undefined ? SEED : opts.seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas-cell', { timeout: 20000 });
    await settle(p, 1800);
    return { p, ctx, errors };
  };
  const snapshot = p => p.evaluate(() => {
    const cell = document.querySelector('.atlas-cell[data-n="2"]');
    return { meta: cell.querySelector('.atlas-cell-meta').textContent.trim(),
      fill: cell.querySelector('.atlas-cell-fill i').style.width,
      tile: document.querySelectorAll('.atlas-tile .atlas-tile-v')[0].textContent.trim(),
      juz: document.querySelector('.atlas-juz-head[data-j="1"] .atlas-juz-sum').textContent.replace(/\s+/g, ' ').trim(),
      scroll: Math.round(window.scrollY), openGroups: [...document.querySelectorAll('.atlas-juz-head[aria-expanded="true"]')].map(e => e.dataset.j),
      filter: [...document.querySelectorAll('.atlas-filter')].find(e => e.getAttribute('aria-pressed') === "true").dataset.f };
  });

  await test('logging ayahs updates the cell, the juz row and the summary tile in place, with no reload', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => { const el = document.querySelector('.atlas-cell[data-n="2"]'); el.scrollIntoView({ block: 'center' }); el.click(); });
    await settle(p, 800);
    const before = await snapshot(p);
    const nav = await p.evaluate(() => performance.getEntriesByType('navigation').length + ':' + location.href);
    await p.click('.atlas-detail [data-act="hifz-add"][data-n="2"]');
    await settle(p, 900);
    const after = await snapshot(p);
    ok(before.meta === "50/286" && after.meta === "55/286", `the cell moves from 50/286 to 55/286 (${before.meta} -> ${after.meta})`);
    ok(before.tile === "100" && after.tile === "105", `the memorised-ayah tile follows, 100 -> 105 (${before.tile} -> ${after.tile})`);
    ok(before.juz.includes("50/148") && after.juz.includes("55/148"), `the juz row follows, 50/148 -> 55/148 (${after.juz})`);
    eq(await p.evaluate(() => performance.getEntriesByType('navigation').length + ':' + location.href), nav, "no navigation and no reload happened");
    ok(after.fill !== before.fill, `the fill changed with the count (${before.fill} -> ${after.fill})`);
    await ctx.close();
  });

  await test('the open group, the filter, the scroll position and the focus all survive the update', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-filter[data-f="progress"]');
    await settle(p, 700);
    await p.evaluate(() => { document.querySelector('.atlas-cell[data-n="2"]').scrollIntoView({ block: 'center' }); });
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 800);
    const before = await snapshot(p);
    const focused = await p.evaluate(() => { const el = document.querySelector('.atlas-detail [data-act="hifz"][data-n="2"][data-d="-1"]'); el.focus(); return document.activeElement === el; });
    ok(focused, "the stepper is focused before the change");
    await p.click('.atlas-detail [data-act="hifz"][data-n="2"][data-d="-1"]');
    await settle(p, 900);
    const after = await snapshot(p);
    eq(after.filter, before.filter, `the filter is still ${before.filter}`);
    eq(after.openGroups, before.openGroups, "the open groups are the same");
    ok(Math.abs(after.scroll - before.scroll) <= 4, `the page did not jump (${before.scroll} -> ${after.scroll})`);
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act === "hifz" && document.activeElement.dataset.n === "2"), true,
      "and the stepper the user is holding still has the focus");
    ok(after.meta === "49/286", `the count moved down with the -1 (${after.meta})`);
    await ctx.close();
  });

  await test('decreasing gives the fill back, so an undo is visible rather than silent', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    await p.click('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="0"]');
    await settle(p, 900);
    const empty = await snapshot(p);
    ok(empty.meta === "0/286", `the surah is back to 0/286 (${empty.meta})`);
    ok(empty.fill === "0%" || empty.fill === "", `and the fill is empty (${empty.fill})`);
    await p.click('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]');
    await settle(p, 900);
    const full = await snapshot(p);
    ok(full.meta === "286/286" && full.fill === "100%", `and full again at 286/286 with a full fill (${full.meta}, ${full.fill})`);
    await ctx.close();
  });

  await test('marking the day revised updates the atlas flag and keeps every surah scheduled, claiming no completion', async () => {
    const { p, ctx } = await open();
    const before = await p.$eval('.atlas-rev', e => e.textContent.replace(/\s+/g, ' '));
    ok(/لسه ما اتسجلتش|not recorded yet/.test(before), "the day starts unrecorded");
    await p.evaluate(() => document.querySelector('[data-act="hifz-rev"]').click());
    await settle(p, 1200);
    const after = await p.$eval('.atlas-rev', e => e.textContent.replace(/\s+/g, ' '));
    ok(/اتسجلت النهاردة|recorded today/.test(after), "the day reads recorded");
    ok(/مجدولة|scheduled/.test(after), "and every unit is still only scheduled: no surah is claimed as reviewed");
    await ctx.close();
  });

  await test('offline: a reload with no network still draws the whole map from the cache', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => navigator.serviceWorker.ready);
    await settle(p, 1500);
    await ctx.setOffline(true);
    await p.reload({ waitUntil: 'load' });
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas-map', { timeout: 20000 });
    await settle(p, 1500);
    const m = await p.evaluate(() => ({ cells: document.querySelectorAll('.atlas-cell').length,
      tiles: document.querySelectorAll('.atlas-tile').length, state: document.querySelector('.atlas').dataset.state }));
    ok(m.cells > 0, `the map still lists surahs offline (${m.cells} cells in the open group)`);
    eq(m.tiles, 4, "and the summary is there");
    eq(m.state, "ok", "with the boundaries available from the cache");
    await ctx.setOffline(false);
    await ctx.close();
  });

  await test('a day change on resume re-renders the revision card for the new day, keeping the memorisation counts', async () => {
    const { p, ctx } = await open();
    const memBefore = await p.$eval('.atlas-tile .atlas-tile-v', e => e.textContent.trim());
    await p.evaluate(() => { state.day = "2026-12-01"; });
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await settle(p, 1500);
    eq(await p.$eval('.atlas-tile .atlas-tile-v', e => e.textContent.trim()), memBefore, "the memorisation counts are unchanged by a day change");
    ok(await p.$('.atlas-rev') !== null, "and the revision card is still there, redrawn for the day now shown");
    await ctx.close();
  });

  await test('nothing throws while all of this happens', async () => {
    const { p, ctx, errors } = await open();
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    for (const sel of ['[data-act="hifz-add"][data-n="2"]', '[data-act="hifz"][data-n="2"][data-d="-1"]', '[data-act="hifz-current"][data-n="2"]']) {
      await p.click(`.atlas-detail ${sel}`); await settle(p, 700);
    }
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
