// Ayah panel: a tap on a line of the paper page resolves the ayah under the finger and opens tafsir, i'rab,
// asbab al-nuzul, tadabbur and the ayah's own recitation, all from data that ships with the app.
// Synthetic profile; the Quran data files are the real ones in the repo.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const PAGE = 233;                                  // Hud 11:98 to 11:108, eleven ayat over the fifteen lines
  const GRID = { y0: 67, pitch: 107, h: 1656 };      // the page grid the app ships in quran/lines.json

  const mk = async (opts = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' }, opts));
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'page'); localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await page.goto(url + '#mushaf'); await settle(page);
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    await page.evaluate(p => goMushaf(p), PAGE);
    await page.waitForFunction(() => typeof PANEL !== 'undefined' && !!PANEL.lines, { timeout: 20000 });
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, PAGE, { timeout: 20000 });
    await settle(page);
    return page;
  };
  const pt = (page, line, fromRight) => page.evaluate(([line, fromRight, G, p]) => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'), r = i.getBoundingClientRect();
    return { x: fromRight ? r.right - r.width * 0.15 : r.left + r.width * 0.15, y: r.top + ((G.y0 + (line - 1) * G.pitch) / G.h) * r.height };
  }, [line, fromRight, GRID, PAGE]);
  const tap = async (page, p) => {
    if (await page.evaluate(() => state.mChrome === false)) await page.evaluate(() => setMChrome(true));
    await page.mouse.click(p.x, p.y); await settle(page);
  };
  const panel = page => page.evaluate(() => state.ayaPanel ? { s: state.ayaPanel.s, a: state.ayaPanel.a, tab: state.ayaPanel.tab } : null);
  const pgNow = page => page.evaluate(() => state.mushafPage);

  await test('A tap on a line shared by two ayat resolves the ayah under the finger, not the whole line', async () => {
    const page = await mk();
    await tap(page, await pt(page, 10, true));
    eq(await panel(page), { s: 11, a: 104, tab: 'tafsir' }, 'the right end of line 10 belongs to 11:104');
    await page.keyboard.press('Escape'); await settle(page);
    await tap(page, await pt(page, 10, false));
    eq(await panel(page), { s: 11, a: 105, tab: 'tafsir' }, 'the left end of the same line belongs to 11:105');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap opens the panel and never turns the page', async () => {
    const page = await mk();
    const before = await pgNow(page);
    await tap(page, await pt(page, 10, true));   /* line 10 carries verified 11:104: an unverified line opens nothing */
    ok(!!(await panel(page)), 'the panel opened');
    eq(await pgNow(page), before, 'the page did not move');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A horizontal drag still turns the page and never opens the panel', async () => {
    const page = await mk();
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await page.mouse.move(cx + 60, cy); await page.mouse.down();
    await page.mouse.move(cx - 90, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
    eq(await pgNow(page), PAGE + 1, 'the drag turned the page');
    eq(await panel(page), null, 'no panel from a drag');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel closes on Escape and on a tap outside, and gives focus back to the page', async () => {
    const page = await mk();
    await tap(page, await pt(page, 10, true));
    ok(!!(await panel(page)), 'open');
    await page.keyboard.press('Escape'); await settle(page);
    eq(await panel(page), null, 'Escape closed it');
    ok(await page.evaluate(() => !!document.querySelector('#mpaper .book') && document.activeElement === document.querySelector('#mpaper .book')), 'focus is back on the page');
    await tap(page, await pt(page, 10, true));
    ok(!!(await panel(page)), 'open again');
    await page.mouse.click(20, 120); await settle(page);   // above the sheet, on the page
    eq(await panel(page), null, 'a tap outside closed it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The five tabs carry real text, each with the source it came from', async () => {
    const page = await mk();
    await tap(page, await pt(page, 10, false));           // 11:105
    const read = async t => { await page.click('.asheet-chip[data-t="' + t + '"]'); await settle(page);
      return page.evaluate(() => { const b = document.querySelector('.asheet-body'); const s = document.querySelector('.asheet-src');
        return { body: b ? b.textContent.trim() : '', src: s ? s.textContent.trim() : '' }; }); };
    const tafsir = await read('tafsir');
    ok(tafsir.body.length > 60 && /tanzil/.test(tafsir.src), 'tafsir text and its source line');
    const irab = await read('irab');
    ok(irab.body.length > 60 && /Quranpedia/.test(irab.src) && /النحاس|أحمد/.test(irab.src), 'i\'rab text, author and edition');
    const asbab = await read('asbab');
    ok(/مفيش سبب نزول/.test(asbab.body), 'no reported occasion for this ayah, said plainly');
    ok(/الواحدي/.test(asbab.src), 'the book is still named on the empty state');
    const tada = await read('tadabbur');
    ok(tada.body.length > 60 && /Quranpedia/.test(tada.src), 'reflection text with its source');
    ok(!/مش وحي|not revelation/i.test(tada.body + tada.src), 'no disclaimer line under the reflection');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Play asks for that ayah\'s own file, not the page', async () => {
    const page = await mk();
    const asked = [];
    await page.route('https://everyayah.com/**', route => { asked.push(route.request().url()); route.fulfill({ status: 200, contentType: 'audio/mpeg', body: Buffer.alloc(256) }); });
    await tap(page, await pt(page, 10, true));            // 11:104
    await page.click('.asheet-chip[data-t="play"]'); await settle(page);
    await page.click('[data-act="aya-play"]'); await settle(page);
    await page.waitForTimeout(400);
    ok(asked.some(u => /011104\.mp3$/.test(u)), 'requested the file for 11:104: ' + asked.join(' '));
    ok(!asked.some(u => /011098\.mp3$/.test(u)), 'did not ask for another ayah on the page');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Every tab still fills with the network off: the panel data ships with the app', async () => {
    const page = await mk();
    await page.route('**', route => { const u = new URL(route.request().url()); return (u.hostname === '127.0.0.1' || u.hostname === 'localhost') ? route.continue() : route.abort(); });
    await tap(page, await pt(page, 10, false));
    const out = {};
    for (const t of ['tafsir', 'irab', 'tadabbur', 'play']) {
      await page.click('.asheet-chip[data-t="' + t + '"]'); await settle(page);
      out[t] = await page.evaluate(() => { const b = document.querySelector('.asheet-body'); return b ? b.textContent.trim().length : 0; });
    }
    ok(out.tafsir > 60 && out.irab > 60 && out.tadabbur > 40, 'all offline: ' + JSON.stringify(out));
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
