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
          panel: (document.querySelector('.atlas-detail .atlas-d-row b') || {}).textContent || "" };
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
    ok(a.meta === "49/286" && a.panel.includes("49"), `stepper down: the cell and the open panel both read 49 (${a.meta}, panel ${a.panel})`);
    const b2 = await run('+5', '.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    ok(b2.meta === "54/286" && b2.panel.includes("54"), `+5: the cell and the panel both read 54 (${b2.meta}, panel ${b2.panel})`);
    const c = await run('whole surah', '.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="286"]', 'render');
    await p.evaluate(() => { const root = document.querySelector('.atlas'); window.__probe = { root, juz: document.querySelector('.atlas-juz-head[data-j="1"]'), cells: [...document.querySelectorAll('.atlas-cell')] }; root.dataset.probe = 'root'; window.__probe.juz.dataset.probe = 'juz'; });
    ok(c.meta === "286/286", `whole surah: the cell reads 286/286 (${c.meta})`);
    const d = await run('reset', '.atlas-detail [data-act="hifz-set"][data-n="2"][data-v="0"]', 'render');
    ok(d.meta === "0/286" && d.panel.includes("0"), `reset: the cell and the panel both read 0 (${d.meta}, panel ${d.panel})`);
    await p.evaluate(() => { const root = document.querySelector('.atlas'); window.__probe = { root, juz: document.querySelector('.atlas-juz-head[data-j="1"]'), cells: [...document.querySelectorAll('.atlas-cell')] }; root.dataset.probe = 'root'; window.__probe.juz.dataset.probe = 'juz'; });
    const d2 = await run('+5 again, once the map has settled', '.atlas-detail [data-act="hifz-add"][data-n="2"][data-d="5"]');
    ok(d2.meta === "5/286" && d2.panel.includes("5"), `+5 again: the cell and the panel both read 5 (${d2.meta}, panel ${d2.panel})`);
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
