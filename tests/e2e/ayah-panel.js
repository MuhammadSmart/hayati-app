// Ayah panel: a tap on a line of the paper page resolves the ayah under the finger and opens tafsir, i'rab,
// asbab al-nuzul, tadabbur and the ayah's own recitation, all from data that ships with the app.
// Synthetic profile; the Quran data files are the real ones in the repo.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const PAGE = 233;                                  // Hud 11:98 to 11:108, eleven ayat over the fifteen lines

  const mk = async (opts = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' }, opts));
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'page'); localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await page.goto(url + '#mushaf'); await settle(page);
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    await page.evaluate(p => goMushaf(p), PAGE);
    await page.waitForFunction(() => typeof PANEL !== 'undefined' && !!PANEL.boxes, { timeout: 20000 });
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, PAGE, { timeout: 20000 });
    await settle(page);
    return page;
  };
  /* the centre of one of that ayah's own rectangles, straight from the source map the app ships */
  const pt = (page, s, a) => page.evaluate(([s, a, p]) => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'), r = i.getBoundingClientRect();
    const pg = PANEL.boxes.pages[p - 1], e = (pg.ayat || []).find(x => x[0] === s && x[1] === a);
    const b = e[2][e[2].length - 1];
    return { x: r.left + ((b[0] + b[2]) / 2) / PANEL.boxes.w * r.width, y: r.top + ((b[1] + b[3]) / 2) / PANEL.boxes.h * r.height };
  }, [s, a, PAGE]);
  const tap = async (page, p) => {
    if (await page.evaluate(() => state.mChrome === false)) await page.evaluate(() => setMChrome(true));
    await page.mouse.click(p.x, p.y); await settle(page);
  };
  const panel = page => page.evaluate(() => state.ayaPanel ? { s: state.ayaPanel.s, a: state.ayaPanel.a, tab: state.ayaPanel.tab } : null);
  const pgNow = page => page.evaluate(() => state.mushafPage);

  await test('A tap on a line shared by two ayat resolves the ayah under the finger, not the whole line', async () => {
    const page = await mk();
    await tap(page, await pt(page, 11, 104));
    eq(await panel(page), { s: 11, a: 104, tab: 'tafsir' }, 'the right end of line 10 belongs to 11:104');
    await page.keyboard.press('Escape'); await settle(page);
    await tap(page, await pt(page, 11, 105));
    eq(await panel(page), { s: 11, a: 105, tab: 'tafsir' }, 'the left end of the same line belongs to 11:105');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap opens the panel and never turns the page', async () => {
    const page = await mk();
    const before = await pgNow(page);
    await tap(page, await pt(page, 11, 104));   
    ok(!!(await panel(page)), 'the panel opened');
    eq(await pgNow(page), before, 'the page did not move');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A horizontal drag still turns the page and never opens the panel', async () => {
    const page = await mk();
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await page.mouse.move(cx - 60, cy); await page.mouse.down();
    await page.mouse.move(cx + 90, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
    eq(await pgNow(page), PAGE + 1, 'the drag turned the page');
    eq(await panel(page), null, 'no panel from a drag');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel closes on Escape and on a tap outside, and gives focus back to the page', async () => {
    const page = await mk();
    await tap(page, await pt(page, 11, 104));
    ok(!!(await panel(page)), 'open');
    await page.keyboard.press('Escape'); await settle(page);
    eq(await panel(page), null, 'Escape closed it');
    ok(await page.evaluate(() => !!document.querySelector('#mpaper .book') && document.activeElement === document.querySelector('#mpaper .book')), 'focus is back on the page');
    await tap(page, await pt(page, 11, 104));
    ok(!!(await panel(page)), 'open again');
    await page.mouse.click(20, 120); await settle(page);   // above the sheet, on the page
    eq(await panel(page), null, 'a tap outside closed it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The five tabs carry real text, each with the source it came from', async () => {
    const page = await mk();
    await tap(page, await pt(page, 11, 105));           // 11:105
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
    await tap(page, await pt(page, 11, 104));            // 11:104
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
    await tap(page, await pt(page, 11, 105));
    const out = {};
    for (const t of ['tafsir', 'irab', 'tadabbur', 'play']) {
      await page.click('.asheet-chip[data-t="' + t + '"]'); await settle(page);
      out[t] = await page.evaluate(() => { const b = document.querySelector('.asheet-body'); return b ? b.textContent.trim().length : 0; });
    }
    ok(out.tafsir > 60 && out.irab > 60 && out.tadabbur > 40, 'all offline: ' + JSON.stringify(out));
    eq(page.errs, []); await page.ctx.close();
  });

  /* a cold open: the map has not been asked for yet when the finger lands, so the tap itself has to wait for it.
     These three read the shipped map directly instead of going through PANEL, so they hold before it has arrived. */
  const BOXES = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'quran', 'ayah-boxes.json'), 'utf8'));
  const rectOf = (s, a, p) => { const pg = BOXES.pages[p - 1], e = ((pg && pg.ayat) || []).find(x => x[0] === s && x[1] === a); return e[2][e[2].length - 1]; };
  const ptCold = (page, s, a) => page.evaluate(([b, W, H, p]) => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'), r = i.getBoundingClientRect();
    return { x: r.left + ((b[0] + b[2]) / 2) / W * r.width, y: r.top + ((b[1] + b[3]) / 2) / H * r.height };
  }, [rectOf(s, a, PAGE), BOXES.w, BOXES.h, PAGE]);
  const mkCold = async (route) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    if (route) await route(page);
    await page.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'page'); localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await page.goto(url + '#mushaf'); await settle(page);
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    await page.evaluate(p => goMushaf(p), PAGE);
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, PAGE, { timeout: 20000 });
    await settle(page);
    return page;
  };

  await test('A tap that lands while the map is still loading opens its ayah once the map arrives', async () => {
    let asked = 0, release; const gate = new Promise(r => { release = r; });
    const page = await mkCold(p => p.route('**/quran/ayah-boxes.json', async r => { asked++; await gate; r.continue(); }));
    eq(await page.evaluate(() => [!!PANEL.boxes, !!PANEL.err.boxes]), [false, false], 'the map is still in flight');
    const p = await ptCold(page, 11, 104);
    await page.evaluate(() => setMChrome(true));
    await page.mouse.click(p.x, p.y);
    release();
    await page.waitForFunction(() => !!state.ayaPanel, { timeout: 5000 });
    eq(await panel(page), { s: 11, a: 104, tab: 'tafsir' }, 'the waiting tap opened the ayah under the finger');
    eq(asked, 1, 'the map was asked for once, not once per retry');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A map that fails leaves the tap harmless: no panel, no page turn, no error', async () => {
    const page = await mkCold(p => p.route('**/quran/ayah-boxes.json', r => r.abort()));
    const before = await pgNow(page);
    await tap(page, await ptCold(page, 11, 104));
    await page.waitForTimeout(1400);
    eq(await page.evaluate(() => !!PANEL.err.boxes), true, 'the failure was recorded');
    eq(await panel(page), null, 'nothing opened');
    eq(await pgNow(page), before, 'the page did not turn');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap still waiting for the map is dropped when the reader turns the page', async () => {
    let release; const gate = new Promise(r => { release = r; });
    const page = await mkCold(p => p.route('**/quran/ayah-boxes.json', async r => { await gate; r.continue(); }));
    const p = await ptCold(page, 11, 104);
    await page.evaluate(() => setMChrome(true));
    await page.mouse.click(p.x, p.y);
    await page.evaluate(x => goMushaf(x), PAGE + 1);
    release();
    await page.waitForTimeout(1400);
    eq(await panel(page), null, 'the tap from the page the reader left opened nothing');
    eq(await pgNow(page), PAGE + 1, 'the reader stayed where it moved to');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel does not dim the leaf: its backdrop is a tap target and nothing more', async () => {
    const page = await mk();
    await tap(page, await pt(page, 11, 104));
    ok(!!(await panel(page)), 'the panel is open');
    const bg = await page.evaluate(() => { const b = document.getElementById('sheet-bg'), cs = getComputedStyle(b), r = b.getBoundingClientRect();
      return { color: cs.backgroundColor, display: cs.display, covers: r.width >= innerWidth && r.height >= innerHeight }; });
    eq(bg.color, 'rgba(0, 0, 0, 0)', 'the backdrop paints nothing over the leaf');
    eq(bg.display, 'flex', 'but it is still there to catch a tap outside');
    eq(bg.covers, true, 'and it still covers the screen');
    await page.mouse.click(20, 120); await settle(page);
    eq(await panel(page), null, 'so a tap outside still closes the panel');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A tap with a few pixels of vertical drift still opens its ayah', async () => {
    const page = await mk();
    const press = async (p, dy) => {
      await page.evaluate(() => setMChrome(true));
      await page.mouse.move(p.x, p.y); await page.mouse.down();
      await page.mouse.move(p.x, p.y + dy, { steps: 5 });   /* a real finger drifts: this used to be thrown away as a scroll */
      await page.mouse.up(); await settle(page);
    };
    await press(await pt(page, 11, 104), 10);
    eq(await panel(page), { s: 11, a: 104, tab: 'tafsir' }, '10px of downward drift is still a tap');
    await page.keyboard.press('Escape'); await settle(page);
    await press(await pt(page, 11, 105), -9);
    eq(await panel(page), { s: 11, a: 105, tab: 'tafsir' }, 'and 9px upward is too');
    eq(page.errs, []); await page.ctx.close();
  });

  /* the bars come back on the touch that lands, and the leaf moves under the finger while it is held: the answer belongs
     to the page as it stood when the finger touched it, not to what slid under it */
  await test('A held tap that brings the bars back opens the ayah the finger landed on', async () => {
    const page = await mk();
    await page.evaluate(() => setMChrome(false)); await page.waitForTimeout(450);
    const p = await pt(page, 11, 104);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.waitForTimeout(320);              /* the bars are back and the leaf has settled 41px lower by now */
    await page.mouse.up(); await settle(page);
    eq(await page.evaluate(() => state.mChrome), true, 'the held tap brought the bars back');
    eq(await panel(page), { s: 11, a: 104, tab: 'tafsir' }, 'the ayah the finger landed on, not the one that slid under it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Reduced motion: the same tap opens the same ayah when the bars snap back at once', async () => {
    const page = await mk({ reducedMotion: 'reduce' });
    await page.evaluate(() => setMChrome(false)); await page.waitForTimeout(450);
    const p = await pt(page, 11, 105);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.waitForTimeout(120);              /* no transition here: the leaf jumps to its new place immediately */
    await page.mouse.up(); await settle(page);
    eq(await panel(page), { s: 11, a: 105, tab: 'tafsir' }, 'the instant layout change did not move the answer');
    eq(page.errs, []); await page.ctx.close();
  });

  /* A long press on the leaf is the reader's press, not the browser's: iOS answers one with its own image menu
     (Copy Image, Download image, Share image) and Android raises a context menu, and either one takes the touch away
     before the finger lifts, so the tap never opens the ayah. The leaf therefore never answers the hit test as an
     image, and a context menu inside the book is refused. */
  await test('The leaf never hands a long press to the browser', async () => {
    const page = await mk();
    const p = await pt(page, 11, 104);
    const hit = await page.evaluate(q => { const el = document.elementFromPoint(q.x, q.y); return el ? el.tagName : null; }, p);
    ok(hit !== 'IMG', 'the press lands on the leaf, not on an <img> the browser can offer to save (it landed on ' + hit + ')');
    const refused = await page.evaluate(q => {
      const el = document.elementFromPoint(q.x, q.y) || document.querySelector('#mpaper .book');
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: q.x, clientY: q.y });
      return !el.dispatchEvent(ev);        /* dispatchEvent answers false only when something called preventDefault */
    }, p);
    ok(refused, 'the browser menu is refused on the leaf');
    eq(page.errs, []); await page.ctx.close();
  });

  /* ...and the panel keeps the menu and the selection a reader needs for its own text: the refusal is scoped to the
     book, never to the ayah the panel is showing */
  await test('The panel keeps its own menu and its text stays selectable', async () => {
    const page = await mk();
    await tap(page, await pt(page, 11, 104));
    ok(!!(await panel(page)), 'the panel opened');
    const r = await page.evaluate(() => {
      const sheet = document.querySelector('#sheet-bg .asheet'); if (!sheet) return null;
      const text = sheet.querySelector('.asheet-aya') || sheet;
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      const notRefused = text.dispatchEvent(ev);
      const userSelect = getComputedStyle(text).userSelect;
      const range = document.createRange(); range.selectNodeContents(text);
      const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      return { notRefused, userSelect, selected: String(sel.toString()).trim().length };
    });
    ok(r, 'the panel is in the document');
    ok(r.notRefused, 'a context menu inside the panel is not refused');
    ok(r.userSelect !== 'none', 'the panel text is still selectable (user-select: ' + r.userSelect + ')');
    ok(r.selected > 0, 'text inside the panel can be selected (' + r.selected + ' characters)');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
