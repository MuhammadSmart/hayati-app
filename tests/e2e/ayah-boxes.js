// Ayah boxes: the coordinate map that ships with the app is sound, and a tap resolves to the ayah whose rect is
// under the finger. Source: KFGQPC 1405H Madinah print, ayahinfo_1024.db (see the `src` field in quran/ayah-boxes.json).
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

const DATA = require('../../quran/ayah-boxes.json');
const FIX = require('../fixtures/ayah-rects.json');   /* the same pages, read straight from the source database */

(async () => {
  const PAGE = 233;

  await test('Every rect sits inside its page and inside the 1024x1656 print', async () => {
    let rects = 0, out = 0, pages = 0;
    for (const pg of DATA.pages) {
      pages++;
      for (const e of (pg.ayat || [])) for (const b of e[2]) {
        rects++;
        const [x0, y0, x1, y1] = b;
        if (!(x0 >= 0 && y0 >= 0 && x1 <= DATA.w && y1 <= DATA.h && x0 < x1 && y0 < y1)) out++;
      }
    }
    eq(DATA.v, 1, 'map version');
    eq([DATA.w, DATA.h], [1024, 1656], 'page size in the map');
    eq(pages, 604, 'all 604 pages present');
    ok(rects > 80000, 'rects in the map: ' + rects);
    eq(out, 0, 'rects outside the page or with no area');
  });

  await test('The shipped map carries the source geometry of the fixture pages', async () => {
    for (const fp of FIX.pages) {
      const got = DATA.pages[fp.p - 1];
      eq(got.p, fp.p, 'page number');
      eq(got.ayat.map(e => [e[0], e[1], e[2]]), fp.ayat.map(e => [e[0], e[1], e[2]]), 'p' + fp.p + ': ayat and their rects');
    }
    ok(FIX.pages.some(p => p.probes.some(q => q.expect === null && /at once/.test(q.why))), 'the fixture covers a point inside two ayat');
    ok(FIX.pages.some(p => p.probes.some(q => /multi-line/.test(q.why))), 'and an ayah that runs over more than one line');
  });

  const browser = await launch(); const { server, url } = await serve();
  const mkAt = async (pg) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'page'); localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await page.goto(url + '#mushaf'); await settle(page);
    await page.evaluate(p => goMushaf(p), pg);
    await page.waitForFunction(() => typeof PANEL !== 'undefined' && !!PANEL.boxes, { timeout: 20000 });
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, pg, { timeout: 20000 });
    await settle(page);
    return page;
  };
  const mk = () => mkAt(PAGE);
  /* the centre of one of that ayah's own rectangles, straight from the map the app ships */
  const pt = (page, s, a, side) => page.evaluate(([s, a, p, side]) => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'), r = i.getBoundingClientRect();
    const e = PANEL.boxes.pages[p - 1].ayat.find(x => x[0] === s && x[1] === a);
    const b = side === 'left' ? e[2].reduce((m, c) => c[0] < m[0] ? c : m) : e[2].reduce((m, c) => c[2] > m[2] ? c : m);
    return { x: r.left + ((b[0] + b[2]) / 2) / PANEL.boxes.w * r.width, y: r.top + ((b[1] + b[3]) / 2) / PANEL.boxes.h * r.height };
  }, [s, a, PAGE, side]);
  const panel = page => page.evaluate(() => state.ayaPanel ? { s: state.ayaPanel.s, a: state.ayaPanel.a } : null);

  await test('A tap on a rect opens the ayah that rect belongs to', async () => {
    const page = await mk();
    const p = await pt(page, 11, 104, 'right');
    await page.mouse.click(p.x, p.y); await settle(page);
    eq(await panel(page), { s: 11, a: 104 }, 'the rect resolved to 11:104');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Two taps on the same line resolve to two different ayat', async () => {
    const page = await mk();
    const right = await pt(page, 11, 104, 'right'), left = await pt(page, 11, 105, 'left');
    ok(Math.abs(right.x - left.x) > 100, 'the two rects are far apart: ' + Math.round(right.x) + ' / ' + Math.round(left.x));
    await page.mouse.click(right.x, right.y); await settle(page);
    const first = await panel(page);
    await page.keyboard.press('Escape'); await settle(page);
    await page.mouse.click(left.x, left.y); await settle(page);
    const second = await panel(page);
    eq(first, { s: 11, a: 104 }, 'one side of line 10 is 11:104');
    eq(second, { s: 11, a: 105 }, 'the other side is 11:105');
    ok(first.s !== second.s || first.a !== second.a, 'the two taps differ');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap on bare paper opens nothing', async () => {
    const page = await mk();
    /* a point on the leaf that no rectangle covers: paper between two lines, found from the map itself */
    const blank = await page.evaluate(() => {
      const i = document.querySelector('.mpaper .mp-frame img[data-pg="233"]'), r = i.getBoundingClientRect();
      const rects = PANEL.boxes.pages[232].ayat.flatMap(e => e[2]);
      for (let y = 40; y < PANEL.boxes.h - 40; y += 10) for (let x = 60; x < PANEL.boxes.w - 60; x += 40)
        if (!rects.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]))
          return { x: r.left + x / PANEL.boxes.w * r.width, y: r.top + y / PANEL.boxes.h * r.height };
      return null; });
    ok(!!blank, 'found a blank point on the leaf');
    await page.mouse.click(blank.x, blank.y); await settle(page);
    eq(await panel(page), null, 'no sheet from empty paper');
    eq(page.errs, []); await page.ctx.close();
  });

  /* the fixture's points are page pixels read from the source database, so the test converts them to the screen the
     same way the app does and lets the app answer */
  const clientPt = (page, pg, x, y) => page.evaluate(([pg, x, y, W, H]) => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + pg + '"]'), r = i.getBoundingClientRect();
    return { x: r.left + x / W * r.width, y: r.top + y / H * r.height };
  }, [pg, x, y, DATA.w, DATA.h]);

  for (const fp of FIX.pages) {
    await test('Page ' + fp.p + ': every labelled point resolves the way the source geometry says', async () => {
      const page = await mkAt(fp.p);
      const hits = await page.evaluate(([pg, pts]) => pts.map(q => window.AYA_HITS(pg, q.x, q.y).map(e => [e[0], e[1]])), [fp.p, fp.probes]);
      const wrong = fp.probes.map((q, i) => ({ q: q, hits: hits[i] })).filter(x => {
        const answer = x.hits.length === 1 ? x.hits[0] : null;      /* the rule: one ayah opens, more than one opens nothing */
        return JSON.stringify(answer) !== JSON.stringify(x.q.expect);
      });
      eq(wrong.length, 0, 'points resolved differently from the fixture: ' + JSON.stringify(wrong.slice(0, 2)));
      const single = fp.probes.find(q => q.expect && /only/.test(q.why));
      const twice = fp.probes.find(q => q.expect === null && /at once/.test(q.why));
      const bare = fp.probes.find(q => q.expect === null && /bare paper/.test(q.why));
      const click = async q => { await page.evaluate(() => setMChrome(true));
        const p = await clientPt(page, fp.p, q.x, q.y); await page.mouse.click(p.x, p.y); await settle(page); return panel(page); };
      eq(await click(single), { s: single.expect[0], a: single.expect[1] }, 'a point inside one ayah opens that ayah');
      await page.keyboard.press('Escape'); await settle(page);
      if (twice) eq(await click(twice), null, 'a point inside two ayat opens nothing');
      eq(await click(bare), null, 'bare paper opens nothing');
      eq(page.errs, []); await page.ctx.close();
    });
  }

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
