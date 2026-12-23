// Living progress (Phase 4): a memorisation change updates the atlas in place, without reloading the page, without
// losing the open group, the filter, the scroll position or the focus, and offline / after a day change it still tells
// the truth. Real app, seeded through localStorage only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const Q = require('../../js/quran-core.js');
const TODAY = '2026-12-16T10:00:00Z';
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async (opts = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }, opts));
    /* today's revision rotates with the date: on 16 Dec the seed has three due surahs, which the revision tests need */
    await ctx.clock.setFixedTime(new Date(TODAY));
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
    /* the first cell of al-Baqara sits in juz 1 and counts that juz's part (review: whole surah vs juz part), so "count"
       is the juz-1 part and "whole" is the whole surah, read from the cell's own label */
    const meta = cell.querySelector('.atlas-cell-meta').textContent.replace(/\s+/g, ' ').trim();
    return { meta, count: meta.split(' ')[0], whole: (cell.getAttribute('aria-label').match(/(\d+) (?:of|من) (\d+) (?:ayahs|آية)(?!.*(?:in this juz|في الجزء))/) || []).slice(1, 3).join('/'),
      fill: cell.querySelector('.atlas-cell-fill i').style.width,
      tile: document.querySelectorAll('.atlas-metric-v')[0].textContent.trim(),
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
    ok(before.count === "50/141" && after.count === "55/141", `the juz-1 cell moves from 50/141 to 55/141 (${before.meta} -> ${after.meta})`);
    ok(before.whole === "50/286" && after.whole === "55/286", `and its label carries the whole surah, 50/286 -> 55/286 (${before.whole} -> ${after.whole})`);
    ok(before.tile === "100" && after.tile === "105", `the memorised-ayah tile follows, 100 -> 105 (${before.tile} -> ${after.tile})`);
    ok(before.juz.includes("50/148") && after.juz.includes("55/148"), `the juz row follows, 50/148 -> 55/148 (${after.juz})`);
    eq(await p.evaluate(() => performance.getEntriesByType('navigation').length + ':' + location.href), nav, "no navigation and no reload happened");
    ok(after.fill !== before.fill, `the fill changed with the count (${before.fill} -> ${after.fill})`);
    await ctx.close();
  });

  await test('quick memorisation records the first gap and undo restores the exact ranges', async () => {
    const mem = Q.union(Q.range(2, 1, 2, 2), Q.range(2, 4, 2, 8));
    const seed = { ...SEED, settings: { ...SEED.settings, quran: { v: 1, mem, at: '2026-01-01T00:00:00.000Z', undo: [] } } };
    const { p, ctx } = await open({ seed });
    const heroNext = p.locator('.atlas-hero-next');
    ok(/التالي: الآية 3/.test(await heroNext.textContent()), 'the hero points to the first unrecorded ayah');
    await p.click('.atlas-hero [data-act="surah-open"]');
    const detail = p.locator('.atlas-detail[data-n="2"]');
    const log = detail.locator('.atlas-log-next');
    eq(await log.getAttribute('data-a'), '3', 'the quick action targets the same ayah as the hero');
    eq(await detail.locator('.atlas-d-next b').textContent(), '3', 'the panel shows the first gap');

    await log.press('Enter');
    await detail.locator('.atlas-log-next[data-a="9"]').waitFor();
    eq(await p.evaluate(() => HayatiQuran.surahParts(quranMem(), 2)), [[1, 8]], 'only the missing ayah 3 is added');
    eq(await detail.locator('.atlas-d-memorised b').textContent(), '8 من 286', 'the memorisation count updates in place');
    eq(await detail.locator('.atlas-d-next b').textContent(), '9', 'the next action skips already memorised ayahs');
    ok(/التالي: الآية 9/.test(await heroNext.textContent()), 'the hero and open panel agree after the update');
    eq(await log.evaluate(button => document.activeElement === button || document.activeElement.outerHTML.slice(0, 160)), true, 'the quick action retains keyboard focus');
    eq(await p.evaluate(() => location.hash), '#quran', 'the action stays on the journey');

    await detail.locator('.atlas-log-undo').press('Enter');
    await detail.locator('.atlas-log-next[data-a="3"]').waitFor();
    eq(await p.evaluate(() => HayatiQuran.surahParts(quranMem(), 2)), [[1, 2], [4, 8]], 'undo removes the logged ayah and keeps the later range');
    eq(await detail.locator('.atlas-d-memorised b').textContent(), '7 من 286', 'the count returns to where it began');
    ok(await detail.locator('[data-act="hifz"][data-d="-1"]').isVisible(), 'the original decrease control is still available');
    await ctx.close();
  });

  await test('finishing a surah keeps Undo reachable on a narrow phone after the progress filter hides it', async () => {
    const seed = { ...SEED, settings: { ...SEED.settings, hifzCurrent: 112,
      quran: { v: 1, mem: Q.range(112, 1, 112, 3), at: '2026-01-01T00:00:00.000Z', undo: [] } } };
    const { p, ctx } = await open({ seed, viewport: { width: 320, height: 700 } });
    await p.click('.atlas-filter[data-f="progress"]');
    await p.click('.atlas-cell[data-n="112"]');
    await p.click('.atlas-detail[data-n="112"] .atlas-log-next');
    await p.locator('.atlas-map-undo .atlas-log-undo').waitFor();
    eq(await p.locator('.atlas-detail[data-n="112"]').count(), 0, 'completed surah leaves the progress filter');
    ok(await p.locator('.atlas-map-undo .atlas-log-undo').isVisible(), 'Undo remains visible above the filtered map');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the mobile layout has no horizontal overflow');
    await p.click('.atlas-map-undo .atlas-log-undo');
    await p.locator('.atlas-detail[data-n="112"] .atlas-log-next[data-a="4"]').waitFor();
    eq(await p.evaluate(() => HayatiQuran.surahParts(quranMem(), 112)), [[1, 3]], 'Undo restores the partial surah');
    await ctx.close();
  });

  await test('phone: selecting a whole juz and a whole surah records exact ranges and can be undone', async () => {
    const { p, ctx } = await open({ viewport: { width: 320, height: 700 } });
    const before = await p.evaluate(() => quranMem());
    await p.click('#atlas-juz-trigger');
    await p.click('.atlas-juz-pick[data-j="30"]');
    const juzAction = p.locator('.atlas-juz.is-open [data-act="atlas-juz-full"][data-j="30"]');
    await juzAction.click();
    await p.waitForFunction(() => HayatiQuran.contains(quranMem(), HayatiQuran.juz(30)));
    eq(await p.evaluate(() => HayatiQuran.coverage(quranMem(), 'juz')[29].state), 'full', 'the selected juz is complete');
    ok(await p.evaluate(before => HayatiQuran.contains(quranMem(), before), before), 'earlier memorisation outside the juz is preserved');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the selector fits a narrow phone');
    await p.click('[data-act="atlas-undo-bulk"]');
    eq(await p.evaluate(() => quranMem()), before, 'Undo restores the original partial ranges');
    await p.click('.atlas-juz.is-open [data-act="atlas-juz-full"][data-j="30"][data-mode="add"]');
    await p.click('.atlas-juz.is-open [data-act="atlas-juz-full"][data-j="30"][data-mode="remove"]');
    eq(await p.evaluate(() => HayatiQuran.coverage(quranMem(), 'juz')[29].state), 'none', 'deselecting clears exactly that juz');
    ok(await p.evaluate(before => HayatiQuran.contains(quranMem(), HayatiQuran.subtract(before, HayatiQuran.juz(30))), before), 'outside passages stay recorded');
    await p.click('[data-act="atlas-undo-bulk"]');
    const fullJuz = Q.union(before, Q.juz(30));
    eq(await p.evaluate(() => quranMem()), fullJuz, 'Undo restores the full juz');
    await p.click('.atlas-juz-head[data-j="1"]');
    await p.click('.atlas-cell[data-n="2"]');
    await p.click('.atlas-detail[data-n="2"] [data-act="hifz-set"][data-v="286"]');
    await p.waitForFunction(() => HayatiQuran.contains(quranMem(), HayatiQuran.surah(2)));
    eq(await p.evaluate(() => HayatiQuran.coverage(quranMem(), 'surah')[1].state), 'full', 'the whole surah action records its exact range');
    await p.click('[data-act="atlas-undo-bulk"]');
    eq(await p.evaluate(() => quranMem()), fullJuz, 'the surah action is reversible');
    await ctx.close();
  });

  await test('the open group, the filter, the scroll position and the focus all survive the update', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-filter[data-f="progress"]');
    await settle(p, 700);
    await p.evaluate(() => { document.querySelector('.atlas-cell[data-n="2"]').scrollIntoView({ block: 'center' }); });
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 800);
    await p.evaluate(() => document.querySelector('.atlas-detail [data-act="hifz"][data-n="2"][data-d="-1"]').scrollIntoView({ block: 'center' }));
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
    ok(after.count === "49/141", `the count moved down with the -1 (${after.meta})`);
    await ctx.close();
  });

  await test('decreasing gives the fill back, so an undo is visible rather than silent', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    await p.click('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="0"]');
    await settle(p, 900);
    const empty = await snapshot(p);
    ok(empty.count === "0/141", `the surah is back to 0 (${empty.meta})`);
    ok(empty.fill === "0%" || empty.fill === "", `and the fill is empty (${empty.fill})`);
    await p.click('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]');
    await settle(p, 900);
    const full = await snapshot(p);
    ok(full.count === "141/141" && full.whole === "286/286" && full.fill === "100%", `and full again, 286/286, with a full fill (${full.meta}, ${full.whole}, ${full.fill})`);
    await ctx.close();
  });

  await test('marking the day revised updates the atlas flag and marks every due surah revised', async () => {
    const { p, ctx } = await open();
    const n = await p.$$eval('#atlas-revision .atlas-due', e => e.length);
    const before = await p.$eval('#atlas-revision-flag', e => e.textContent.trim());
    eq(before, `راجعت 0 من ${n}`, "the day starts at none of N revised");
    await p.click('#atlas-revision [data-act="hifz-rev"]');
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    const inView = await p.$eval('#atlas-revision', e => e.textContent.replace(/\s+/g, ' '));
    ok(/مراجعة اليوم مكتملة/.test(inView), "the revision view reads complete");
    eq(await p.$$eval('#atlas-revision .atlas-due.is-done', e => e.length), n, "and every due card shows as revised");
    await ctx.close();
  });

  await test('each due surah has its own revised tick, and ticking them all completes the day', async () => {
    const { p, ctx, errors } = await open();
    const ticks = p.locator('#atlas-revision [data-act="hifz-rev-unit"]');
    const n = await ticks.count();
    ok(n >= 2, `the seed gives at least two due surahs (${n})`);
    eq(await p.locator('#atlas-revision .atlas-more-due').count(), 0, "six or fewer due surahs are all shown, with no collapse");
    const box = await ticks.first().boundingBox();
    ok(box.width >= 44 && box.height >= 44, `the tick is a 44px tap target (${box.width}x${box.height})`);
    eq(await p.$$eval('#atlas-revision .atlas-due.is-done, #atlas-revision .atlas-due.is-whole', e => e.length), 0, "no card is coloured before anything is revised");
    await ticks.first().click();
    await p.waitForFunction(() => /^راجعت 1 من/.test(document.querySelector('#atlas-revision-flag').textContent.trim()));
    eq(await p.$eval('#atlas-revision-flag', e => e.textContent.trim()), `راجعت 1 من ${n}`, "one tick reads one of N");
    eq(await ticks.first().getAttribute('aria-pressed'), 'true', "the tick reports itself pressed");
    eq(await p.$eval('#atlas-revision .atlas-due-item:first-child .atlas-due-state', e => e.textContent.trim()), 'تمت المراجعة', "the card's spoken state says revised");
    ok(await p.evaluate(() => !(state.days[todayKey()] || {}).hifzRev), "a partial day does not set the day flag");
    eq(await p.evaluate(() => location.hash), '#quran', "the tick does not open the Mushaf");
    for (let i = 1; i < n; i++){ await ticks.nth(i).click(); await settle(p, 300); }
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    ok(/✓ مراجعة اليوم مكتملة/.test(await p.$eval('#atlas-revision-flag', e => e.textContent)), "all ticked reads complete");
    ok(await p.evaluate(() => !!state.days[todayKey()].hifzRev), "and the day flag is set by itself");
    eq(await p.locator('#atlas-revision [data-act="hifz-rev"]').textContent(), 'إلغاء التسجيل', "the mark-all control now clears");
    await p.click('#atlas-revision [data-act="hifz-rev"]');
    await p.waitForFunction(() => /^راجعت 0 من/.test(document.querySelector('#atlas-revision-flag').textContent.trim()));
    ok(await p.evaluate(() => { const d = state.days[todayKey()] || {}; return !d.hifzRev && !d.hifzRevDone; }), "undo clears the flag and the ticks");
    eq(await p.locator('#atlas-revision [data-act="hifz-rev"]').textContent(), 'علّم الكل', "and offers to mark all again");
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await test('ticking a surah revised shows an encouraging line, a different one each time', async () => {
    const { p, ctx, errors } = await open();
    const ticks = p.locator('#atlas-revision [data-act="hifz-rev-unit"]');
    const n = await ticks.count();
    ok(n >= 2, `the seed gives at least two due surahs (${n})`);
    const lines = [];
    for (let i = 0; i < 2; i++){
      await ticks.nth(i).click();
      await p.waitForFunction(prev => { const t = document.getElementById('toast'); return !t.hidden && t.textContent.trim() !== prev; }, lines[i - 1] || '');
      lines.push(await p.$eval('#toast', e => e.textContent.trim()));
      eq(await p.$eval('#live', e => e.textContent.trim()), lines[i], 'the line is read out too');
    }
    ok(lines[0] && lines[1] && lines[0] !== lines[1], `two ticks, two different lines: ${lines.join(' | ')}`);
    const shown = await p.$eval('#toast', e => e.textContent.trim());
    await ticks.first().click(); await settle(p, 300);
    eq(await p.$eval('#toast', e => e.textContent.trim()), shown, 'untick shows no new line');
    eq(errors, [], 'no page errors');
    await ctx.close();
  });

  await test('a revision that fails to save keeps its failure message and gets no encouraging line', async () => {
    const { p, ctx, errors } = await open();
    await p.evaluate(() => { const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v){ if (k === 'hayati-v1') throw new Error('quota'); return set.call(this, k, v); }; });
    const live0 = await p.$eval('#live', e => e.textContent);
    const failed = async (control, what) => {
      await p.click(control);
      await p.waitForFunction(() => !document.getElementById('toast').hidden);
      await settle(p, 400);
      ok(/ما اتحفظش/.test(await p.$eval('#toast', e => e.textContent)), `${what}: the failure message stays on screen`);
      eq(await p.$eval('#live', e => e.textContent), live0, `${what}: nothing encouraging is read out`);
      ok(await p.evaluate(() => { const d = state.days[todayKey()] || {}; return !d.hifzRevDone && !d.hifzRev; }), `${what}: the day is back as it was`);
      eq(await p.locator('#atlas-revision .atlas-due-tick.is-done').count(), 0, `${what}: no surah shows as revised`);
      await p.evaluate(() => { document.getElementById('toast').hidden = true; });
    };
    await failed('#atlas-revision [data-act="hifz-rev-unit"] >> nth=0', 'one surah');
    await failed('#atlas-revision [data-act="hifz-rev"]', 'mark all');
    eq(errors, [], 'no page errors');
    await ctx.close();
  });

  await test('a day marked before per-surah ticks existed reads complete, here and on Today', async () => {
    const { p, ctx } = await open();
    /* the init script reseeds storage on every load, so the older day shape is written in place instead of by a reload */
    await p.evaluate(() => { const k = todayKey(), d = getDay(k); d.hifzRev = true; delete d.hifzRevDone; saveDay(k, d); render(); });
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    const n = await p.$$eval('#atlas-revision .atlas-due', e => e.length);
    eq(await p.$$eval('#atlas-revision .atlas-due.is-done', e => e.length), n, "every due surah counts as revised");
    /* the Today card that holds this row can be switched off, so the row is read from its own writer, as Today draws it */
    const row = await p.evaluate(() => { const v = state.view; state.day = todayKey(); state.view = 'today'; const h = revisionTodayLine(); state.view = v; return h; });
    ok(/راجعته ✓/.test(row), "the Today row agrees: " + row.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
    await ctx.close();
  });

  await test('a tab still on the older build, which knows only the day flag, stays in step with the ticks and keeps schema 4', async () => {
    const { p, ctx, errors } = await open();
    const r = await p.evaluate(async () => {
      const k = todayKey(), all = revisionFor(k).units.map(u => u.n), read = () => revisionDone(k).length, out = { all: all.length };
      setRevisionDone(k, all.slice(0, 1)); out.one = read();
      /* the older build marks the day: it sets hifzRev and leaves the ticks as they were */
      let d = getDay(k); d.hifzRev = true; saveDay(k, d); out.marked = read();
      setRevisionDone(k, all); out.full = [read(), !!state.days[k].hifzRev];
      /* the older build clears the day: it drops hifzRev and leaves the full list of ticks */
      d = getDay(k); delete d.hifzRev; saveDay(k, d); out.cleared = read();
      await saveNow(); out.schema = JSON.parse(localStorage.getItem('hayati-v1')).schemaVersion; return out;
    });
    ok(r.all > 1, "the day has more than one due surah: " + r.all);
    eq([r.one, r.marked, r.full, r.cleared, r.schema], [1, r.all, [r.all, true], 0, 4], "the day flag decides a whole day either way, and the store stays at schema 4");
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await test('a tab that finds a newer schema in storage, written by another tab, stops saving instead of writing over it', async () => {
    const { p, ctx } = await open();
    const r = await p.evaluate(async () => {
      const newer = JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('hayati-v1')), { schemaVersion: SCHEMA_VERSION + 1, marker: 'other tab' }));
      localStorage.setItem('hayati-v1', newer); /* the same tab gets no storage event, as when it saves before the event lands */
      saveSettings({ revDays: 3 }); await saveNow();
      return { kept: localStorage.getItem('hayati-v1') === newer, noSave: state.noSave, recovery: state.recovery };
    });
    eq(r, { kept: true, noSave: true, recovery: 'newer' }, "the newer data stays as written and this tab turns read-only");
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
      tiles: document.querySelectorAll('.atlas-metric').length, state: document.querySelector('.atlas').dataset.state }));
    ok(m.cells > 0, `the map still lists surahs offline (${m.cells} cells in the open group)`);
    eq(m.tiles, 3, "and the three numbers are there");
    eq(m.state, "ok", "with the boundaries available from the cache");
    await ctx.setOffline(false);
    await ctx.close();
  });

  await test('a day change on resume re-renders the revision card for the new day, keeping the memorisation counts', async () => {
    const { p, ctx } = await open();
    const memBefore = await p.$eval('.atlas-metric-v', e => e.textContent.trim());
    await p.evaluate(() => { state.day = "2026-12-01"; });
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await settle(p, 1500);
    eq(await p.$eval('.atlas-metric-v', e => e.textContent.trim()), memBefore, "the memorisation counts are unchanged by a day change");
    ok(await p.$('.atlas-rev-mini') !== null, "and the revision card is still there, redrawn for the day now shown");
    await ctx.close();
  });

  /* The check that would have caught the defect the reviewer found. Before the fix the live flag was cleared in the
     wrapper's finally, the deferred render never patched, and every one of these actions silently rebuilt the page.
     Asserting that the numbers moved proves nothing, because a full render moves them too. So this asserts the mechanism:
     the patch counter must advance, and the very nodes on screen (the map, its juz row, every cell) must still be the
     same nodes afterwards. If the patch stops running, both fail. */
  await test('every memorisation action patches in place: the patch runs and the nodes on screen survive it', async () => {
    const { p, ctx } = await open();
    eq(await p.evaluate(() => window.__atlasPatchCalls || 0), 0, "the first draw is a render, not a patch, so the counter starts empty");
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').scrollIntoView({ block: 'center' }));
    await settle(p, 600);
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 800);
    /* the probe goes on after the panel is open, because opening a surah is a full render and replaces the nodes */
    await p.evaluate(() => {
      const root = document.querySelector('.atlas');
      window.__probe = { root, juz: document.querySelector('.atlas-juz-head[data-j="1"]'), cells: [...document.querySelectorAll('.atlas-cell')] };
      root.dataset.probe = 'root'; window.__probe.juz.dataset.probe = 'juz';
    });
    const run = async (name, sel, how) => {
      /* centre the control first, so the scroll this measures is the app's own and not the click's own scrolling */
      await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
      await settle(p, 500);
      /* the surah the user is looking at is the anchor: what must not move is where it sits on screen, whatever the
         browser does with scrollY to keep it there when the summary above changes height */
      const before = await p.evaluate(() => ({ calls: window.__atlasPatchCalls || 0, y: Math.round(window.scrollY), top: Math.round(document.querySelector('.atlas-cell[data-n="2"]').getBoundingClientRect().top) }));
      await p.click(sel);
      await settle(p, 900);
      const after = await p.evaluate(() => {
        const root = document.querySelector('.atlas'), cell = document.querySelector('.atlas-cell[data-n="2"]');
        return { calls: window.__atlasPatchCalls || 0, y: Math.round(window.scrollY), top: Math.round(cell.getBoundingClientRect().top),
          sameNodes: root === window.__probe.root && root.dataset.probe === 'root' && root.isConnected &&
            document.querySelector('.atlas-juz-head[data-j="1"]') === window.__probe.juz && window.__probe.juz.dataset.probe === 'juz' &&
            [...document.querySelectorAll('.atlas-cell')].every(c => window.__probe.cells.includes(c)),
          cur: document.querySelectorAll('.atlas-cell-cur').length,
          meta: cell.querySelector('.atlas-cell-meta').textContent.replace(/\s+/g, ' ').trim(),
          aria: cell.getAttribute('aria-label'),
          panel: (document.querySelector('.atlas-detail .atlas-d-memorised b') || {}).textContent || "" };
      });
      if (how === 'render') {
        /* the map's shape really did change (marking a whole surah moves the "where you are" marker into another juz,
           so a juz row lights up out of the folded list), and then the documented answer is the full render */
        eq(after.calls, before.calls, `${name}: the shape changed, so the patch correctly declined and did not pretend to patch`);
        ok(!after.sameNodes, `${name}: a full render drew the new shape, rather than a patched map that could not hold it`);
      } else {
        ok(after.calls > before.calls, `${name}: the patch ran (patch calls ${before.calls} -> ${after.calls})`);
        ok(after.sameNodes, `${name}: the map, its juz row and every cell are the same nodes, not a rebuild`);
        /* the scroll guarantee belongs to the patch path: a full render redraws the page and the map can get shorter */
        eq(after.top, before.top, `${name}: the surah on screen stayed exactly where it was (its top ${before.top}px -> ${after.top}px)`);
      }
      return after;
    };
    const a = await run('stepper down', '.atlas-detail [data-act="hifz"][data-n="2"][data-d="-1"]');
    ok(a.meta.startsWith("49/141") && a.panel.includes("49"), `stepper down: the cell and the open panel both read 49 (${a.meta}, panel ${a.panel})`);
    const b2 = await run('+5', '.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    ok(b2.meta.startsWith("54/141") && b2.panel.includes("54"), `+5: the cell and the panel both read 54 (${b2.meta}, panel ${b2.panel})`);
    const c = await run('whole surah', '.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]', 'render');
    await p.evaluate(() => { const root = document.querySelector('.atlas'); window.__probe = { root, juz: document.querySelector('.atlas-juz-head[data-j="1"]'), cells: [...document.querySelectorAll('.atlas-cell')] }; root.dataset.probe = 'root'; window.__probe.juz.dataset.probe = 'juz'; });
    ok(c.meta.startsWith("141/141") && /286 (?:of|من) 286/.test(c.aria), `whole surah: the juz-1 cell is full and its label says 286 of 286 (${c.meta})`);
    const d = await run('reset', '.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="0"]', 'render');
    ok(d.meta.startsWith("0/141") && d.panel.includes("0"), `reset: the cell and the panel both read 0 (${d.meta}, panel ${d.panel})`);
    await p.evaluate(() => { const root = document.querySelector('.atlas'); window.__probe = { root, juz: document.querySelector('.atlas-juz-head[data-j="1"]'), cells: [...document.querySelectorAll('.atlas-cell')] }; root.dataset.probe = 'root'; window.__probe.juz.dataset.probe = 'juz'; });
    const d2 = await run('+5 again, once the map has settled', '.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    ok(d2.meta.startsWith("5/141") && d2.panel.includes("5"), `+5 again: the cell and the panel both read 5 (${d2.meta}, panel ${d2.panel})`);
    const e = await run('set as current', '.atlas-detail [data-act="hifz-current"][data-n="2"]');
    /* unsetting the current surah does not blank the marker: it re-derives to the first surah still unfinished, so what
       must hold is that the dot on the map is the one the model says is current */
    eq(await p.evaluate(() => { const m = hifzModel(); const cur = m.surahs.filter(x => x.current).map(x => String(x.n));
      const dots = [...document.querySelectorAll('.atlas-cell-cur')].map(d => d.closest('.atlas-cell').dataset.n);
      return JSON.stringify(dots) + '|' + JSON.stringify(cur); }), JSON.stringify(["2"]) + '|' + JSON.stringify(["2"]),
      "set as current: the dot on the map is the surah the model now calls current, patched in place");
    ok(await p.evaluate(() => document.querySelectorAll('.atlas-cell').length === window.__probe.cells.length), "every cell is still on the page");
    await ctx.close();
  });

  /* A patch is only honest if the page it leaves behind is the page a full render would have drawn. This forces the full
     render straight after a patch and diffs the whole map, so a number the patch forgets (a stale aria-label, a panel left
     behind, a juz row that did not move) shows up here even though it looks fine on its own. */
  await test('a patched map is identical to a freshly rendered one, node for node', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    await p.click('.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    await settle(p, 900);
    ok(await p.evaluate(() => (window.__atlasPatchCalls || 0) > 0), "the change was patched, not rendered");
    /* a fill set through the style property serialises as "width: 55%;", the same fill parsed from markup keeps
       "width:55%": that spacing is the only difference allowed, so both sides are normalised the same way */
    const html = () => p.evaluate(() => document.querySelector('.atlas').outerHTML.replace(/style="([^"]*)"/g, (m, a) => 'style="' + a.replace(/\s+/g, '').replace(/;$/, '') + '"'));
    const patched = await html();
    await p.evaluate(() => { render(); });
    await settle(p, 900);
    const fresh = await html();
    let i = 0; while (i < patched.length && i < fresh.length && patched[i] === fresh[i]) i++;
    const where = patched === fresh ? "" : ` | first difference at ${i}: patched "${patched.slice(Math.max(0, i - 70), i + 70)}" vs rendered "${fresh.slice(Math.max(0, i - 70), i + 70)}"`;
    ok(patched === fresh, `the patched map and the rendered map are the same HTML (${patched.length} vs ${fresh.length} chars)${where}`);
    await ctx.close();
  });

  /* Phase 5 polish: the control you pressed keeps the focus, and the chips are big enough to hit. «تصفير» and
     «السورة كاملة» are the same act on the same surah and differ only in data-v, so a restore keyed on act alone puts
     the focus on the other button; and when the control is gone the focus must land on the surah, never on the page body. */
  await test('the control you pressed keeps the focus, and the filters are big enough to hit', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    const act = async sel => {
      await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
      await settle(p, 400);
      await p.click(sel); await settle(p, 900);
      return p.evaluate(() => { const a = document.activeElement; return { tag: a.tagName, act: a.dataset.act || "", n: a.dataset.n || "", v: a.dataset.v || "" }; });
    };
    let f = await act('.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    eq([f.tag, f.act, f.n].join('|'), 'BUTTON|hifz-add|2', `+5 keeps the focus on the button that was pressed (${f.tag} ${f.act} n=${f.n})`);
    f = await act('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]');
    eq([f.tag, f.act, f.v].join('|'), 'BUTTON|hifz-set|286', `«السورة كاملة» keeps the focus on itself (${f.tag} ${f.act} v=${f.v})`);
    f = await act('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="0"]');
    eq([f.tag, f.act, f.v].join('|'), 'BUTTON|hifz-set|0', `«تصفير» keeps the focus on itself, the same way (${f.tag} ${f.act} v=${f.v})`);
    f = await act('.atlas-detail [data-act="hifz-current"][data-n="2"]');
    ok(f.tag === 'BUTTON' || f.tag === 'A', `set as current never drops the focus to the page body (${f.tag} ${f.act})`);
    const chips = await p.evaluate(() => [...document.querySelectorAll('.atlas-filter')].map(c => Math.round(c.getBoundingClientRect().height)));
    ok(chips.length > 0 && chips.every(h => h >= 44), `every filter chip is at least 44px tall (${chips.join(", ")})`);
    await ctx.close();
  });

  /* Review regressions on #182-#184. Each one failed before its fix. */
  await test('review: a surah that crosses ajza updates every one of its cells, and its panel shows once', async () => {
    const { p, ctx } = await open();
    /* 200 ayahs put al-Baqara in juz 1 and juz 2, so both groups are live and both carry its cell */
    await p.evaluate(() => { setHifz(2, 200); HayatiQuranAtlas.toggleJuz(2, 1); render(); });
    await settle(p, 900);
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    eq(await p.$$eval('.atlas-detail[data-n="2"]', e => e.length), 1, "one details panel for al-Baqara");
    await p.click('.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    await settle(p, 900);
    const cells = await p.$$eval('.atlas-cell[data-n="2"]', e => e.map(c => ({ j: c.dataset.j, meta: c.querySelector('.atlas-cell-meta').textContent.replace(/\s+/g, ' ').trim(), aria: c.getAttribute('aria-label') })));
    ok(cells.length >= 2, `al-Baqara has a cell in each open juz (${cells.map(c => c.j).join(", ")})`);
    ok(cells.every(c => /205 (?:of|من) 286/.test(c.aria)), `every one of its cells says 205 of 286 for the whole surah (${cells.map(c => c.aria).join(" | ")})`);
    const j2 = cells.find(c => c.j === "2");
    ok(j2 && j2.meta.startsWith("64/111"), `and the juz-2 cell counts its own part, 64/111 (${j2 && j2.meta})`);
    await ctx.close();
  });

  await test('review: a filter never goes stale after logging, correcting or undoing', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-filter[data-f="progress"]');
    await settle(p, 700);
    const shown = () => p.$$eval('.atlas-cell', e => [...new Set(e.map(c => c.dataset.n))].sort((a, b) => a - b).join(","));
    ok((await shown()).split(",").includes("2"), "al-Baqara is listed while in progress");
    await p.evaluate(() => document.querySelector('.atlas-cell[data-n="2"]').click());
    await settle(p, 700);
    await p.click('.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]');
    await settle(p, 1000);
    ok(!(await shown()).split(",").includes("2"), `finishing it takes it out of "in progress" at once (${await shown()})`);
    await p.evaluate(() => { quranUndo(); render(); });
    await settle(p, 1000);
    ok((await shown()).split(",").includes("2"), `undo brings it straight back (${await shown()})`);
    eq(await p.$eval('.atlas-filter[aria-pressed="true"]', e => e.dataset.f), "progress", "and the filter is still the one chosen");
    await ctx.close();
  });

  await test('review: search finds a surah in a folded juz with nothing memorised in it', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => { state.hifzSearch = "67"; render(); });
    await settle(p, 900);
    ok(await p.$('.atlas-cell[data-n="67"]') !== null, "al-Mulk (juz 29) is found by its number");
    await ctx.close();
  });

  await test('review: resume opens the Mushaf at the next ayah to memorise, not at the remembered page', async () => {
    const { p, ctx } = await open();
    const btn = await p.$('.atlas-hero [data-act="atlas-mushaf"]');
    ok(btn !== null, "the resume button is there");
    await p.evaluate(() => document.querySelector('.atlas-hero [data-act="atlas-mushaf"]').click());
    await settle(p, 900);
    ok(/^#mushaf(\/2\/51)?$/.test(await p.evaluate(() => location.hash)) && await p.evaluate(() => JSON.stringify(state.selAya)) === "[2,51]",
      `al-Baqara 51 is selected (${await p.evaluate(() => location.hash + " " + JSON.stringify(state.selAya))})`);
    await ctx.close();
  });

  await test('review: the revision card records today, even when another day is open', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => { state.day = "2026-01-01"; render(); });
    await settle(p, 800);
    await p.click('#atlas-revision [data-act="hifz-rev"]');
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    const r = await p.evaluate(() => ({ today: !!(state.days[todayKey()] || {}).hifzRev, other: !!(state.days["2026-01-01"] || {}).hifzRev,
      card: document.querySelector('#atlas-revision').textContent.replace(/\s+/g, ' ') }));
    ok(r.today && !r.other, `today is marked, the open day is not (${JSON.stringify({ today: r.today, other: r.other })})`);
    ok(/مكتملة|complete/.test(r.card), "and the row says so");
    ok(await p.evaluate(() => [...document.querySelectorAll('[data-act="hifz-rev"]')].every(b => b.dataset.k === todayKey())), "every revision button on the Quran page records today");
    await ctx.close();
  });

  await test('review: the whole Quran memorised asks for revision, never a new surah', async () => {
    const hifz = {}; for (let n = 1; n <= 114; n++) hifz[n] = 999;
    const { p, ctx } = await open({ seed: Object.assign({}, SEED, { settings: Object.assign({}, SEED.settings, { hifz, hifzCurrent: null }) }) });
    const t = await p.$eval('.atlas-hero', e => e.textContent.replace(/\s+/g, ' '));
    ok(/الـ114 كلها|All 114/.test(t), `the hero says all 114 are memorised (${t.slice(0, 90)})`);
    await p.getByRole('button', { name: /افتح المراجعة|Open revision/ }).click();
    eq(await p.evaluate(() => document.activeElement.id), 'atlas-revision', 'the hero takes focus to today’s revision');
    ok(await p.locator('.atlas-start-rev').count() === 1, 'the assigned revision is ready to start');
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
