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

  /* open one named ayah: the page comes from the shipped word map, and the tap lands on a point inside exactly one
     ayah's rectangles, so the panel that opens is the one asked for */
  const openAyah = async (page, s, a) => {
    const pg = await page.evaluate(([s, a]) => PANEL.boxes.pages.findIndex(p => (p.ayat || []).some(e => e[0] === s && e[1] === a)) + 1, [s, a]);
    ok(pg > 0, 'the map holds ' + s + ':' + a);
    await page.evaluate(p => goMushaf(p), pg);
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, pg, { timeout: 20000 });
    await settle(page);
    const p = await page.evaluate(([s, a, pg]) => {
      const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + pg + '"]'), r = i.getBoundingClientRect();
      const e = PANEL.boxes.pages[pg - 1].ayat.find(x => x[0] === s && x[1] === a);
      for (const b of e[2]) { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        if (window.AYA_HITS(pg, cx, cy).length === 1) return { x: r.left + cx / PANEL.boxes.w * r.width, y: r.top + cy / PANEL.boxes.h * r.height }; }
      return null;
    }, [s, a, pg]);
    ok(p, 'a point inside exactly one ayah on page ' + pg);
    await page.mouse.click(p.x, p.y); await settle(page);
    return pg;
  };
  /* what a steady leaf is: one page, no neighbour layer */
  const leafState = page => page.evaluate(() => {
    const leaf = document.querySelector('#mpaper .mp-frame img[data-pg]'), lr = leaf && leaf.getBoundingClientRect();
    const over = lr ? [...document.querySelectorAll('.mp-ghost-wrap .mp-ghost')].filter(sd => {
      const r = sd.getBoundingClientRect();
      return Math.min(r.right, lr.right) - Math.max(r.left, lr.left) > 1 && Math.min(r.bottom, lr.bottom) - Math.max(r.top, lr.top) > 1;
    }).length : 0;
    return { over, wraps: document.querySelectorAll('.mp-ghost-wrap').length,
      mps: document.querySelectorAll('#mpaper .book > .mp').length,
      imgs: document.querySelectorAll('#mpaper .book img[data-pg]').length };
  });

  /* Issue #33. The ghost layer is the neighbouring leaf painted under the finger while a turn is in flight, and it may
     exist only then. It used to be attached with no transform, so both neighbours sat on top of the page the moment a
     finger landed, and a tap that answered without a re-render (the tap that only brings the bars back) left them there
     for good: that is two pages of Quran on one leaf, the owner's screenshot on page 6. */
  await test('No neighbour page is painted over the leaf, while the finger is held or at rest', async () => {
    const page = await mk();
    await page.evaluate(() => setMChrome(false)); await page.waitForTimeout(450);
    const p = await pt(page, 11, 104);
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(300);
    const held = await leafState(page);
    eq(held.over, 0, 'no neighbour layer covers the leaf while the finger is held (' + held.wraps + ' layer(s), ' + held.imgs + ' image(s))');
    await page.mouse.up(); await settle(page); await page.waitForTimeout(400);
    const rest = await leafState(page);
    eq(rest.wraps, 0, 'the ghost layer is gone once the gesture is over');
    eq(rest.mps, 1, 'exactly one leaf is in the book');
    eq(rest.imgs, 1, 'exactly one page image is in the book');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A turn leaves one page and no ghost layer behind it', async () => {
    const page = await mk();
    const before = await pgNow(page);
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await page.mouse.move(cx - 60, cy); await page.mouse.down();
    await page.mouse.move(cx + 90, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
    eq(await pgNow(page), before + 1, 'one page forward, the way the owner set it');
    const after = await leafState(page);
    eq(after.wraps, 0, 'no ghost layer after the turn');
    eq(after.imgs, 1, 'one page image after the turn');
    eq(after.over, 0, 'nothing of a neighbour is painted');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A gesture cut short by the app going to the background leaves nothing painted', async () => {
    const page = await mk();
    const p = await pt(page, 11, 104);
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(120);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(150);
    const st = await leafState(page);
    eq(st.wraps, 0, 'the layer is dropped when the app is hidden mid-gesture');
    eq(st.imgs, 1, 'one page image');
    await page.mouse.up(); await settle(page);
    eq(page.errs, []); await page.ctx.close();
  });

  /* A gesture that was cut short schedules its cleanup; a drag that starts inside that window owns a new layer, and the
     old cleanup must not take it away. */
  await test('A cancelled swipe followed at once by a drag keeps its own ghost layer', async () => {
    const page = await mk();
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + 15, cy, { steps: 3 }); await page.mouse.up();   /* too short to turn: it schedules a cleanup */
    await page.waitForTimeout(60);
    await page.mouse.move(cx - 45, cy); await page.mouse.down();               /* a real drag inside that window */
    await page.mouse.move(cx + 45, cy, { steps: 6 });
    await page.waitForTimeout(260);                                            /* the first gesture's cleanup fires here */
    const mid = await page.evaluate(() => {
      const bk = document.querySelector('#mpaper .book'), g = document.querySelector('.mp-ghost-wrap');
      const nx = g && g.querySelector('[data-side="next"]');
      const m = nx && /translate3d\((-?[\d.]+)px/.exec(nx.style.transform);
      return { layers: document.querySelectorAll('.mp-ghost-wrap').length, W: bk.clientWidth, nextX: m ? +m[1] : null };
    });
    eq(mid.layers, 1, 'the drag still owns a layer (' + JSON.stringify(mid) + ')');
    ok(mid.nextX !== null && Math.abs(mid.nextX + mid.W) > 5, 'the neighbour follows the finger rather than sitting parked (' + JSON.stringify(mid) + ')');
    await page.mouse.up(); await settle(page);
    eq(await pgNow(page), 234, 'the drag still turned one page');
    eq(await page.evaluate(() => document.querySelectorAll('.mp-ghost-wrap').length), 0, 'and left no layer behind');
    eq(page.errs, []); await page.ctx.close();
  });

  /* A landing is a turn in flight: the app going to the background cancels it and puts the leaf back, instead of leaving
     a half-landed page and a stale layer. */
  await test('The app going to the background during a landing cancels it and restores the leaf', async () => {
    const page = await mk();
    const before = await pgNow(page);
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await page.mouse.move(cx - 80, cy); await page.mouse.down();
    await page.mouse.move(cx + 80, cy, { steps: 8 }); await page.mouse.up();    /* the turn is settling now */
    await page.waitForTimeout(40);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(320);
    const st = await page.evaluate(() => ({ pg: state.mushafPage, layers: document.querySelectorAll('.mp-ghost-wrap').length,
      transforms: [...document.querySelectorAll('#mpaper .book > .mp')].map(m => m.style.transform || '') }));
    eq(st.pg, before, 'the settling turn was cancelled instead of landing');
    eq(st.layers, 0, 'no layer left behind');
    eq(st.transforms.filter(Boolean), [], 'the leaf is back in its place');
    eq(page.errs, []); await page.ctx.close();
  });

  /* the tint: one band per run of the ayah's own words on a line, and a band may never cover a word of another ayah
     beyond what this ayah's own rectangles already cover. The tap rule is untouched: a tap reads the word rectangles,
     never these bands. */
  const tintState = (page, pg, s, a) => page.evaluate(([pg, s, a]) => {
    const area = (c, o) => Math.max(0, Math.min(c.r, o[2]) - Math.max(c.l, o[0])) * Math.max(0, Math.min(c.b, o[3]) - Math.max(c.t, o[1]));
    const hit = document.querySelector('#mpaper .mhit'), kids = hit ? [...hit.children] : [];
    const W = PANEL.boxes.w, H = PANEL.boxes.h, pgd = PANEL.boxes.pages[pg - 1];
    const entry = pgd.ayat.find(x => x[0] === s && x[1] === a);
    const others = []; pgd.ayat.forEach(e => { if (!(e[0] === s && e[1] === a)) for (const b of e[2]) others.push(b); });
    const bands = kids.map(k => { const l = parseFloat(k.style.left) * W / 100, t = parseFloat(k.style.top) * H / 100;
      return { l, t, r: l + parseFloat(k.style.width) * W / 100, b: t + parseFloat(k.style.height) * H / 100 }; });
    /* how much of another ayah's rectangle each band covers that this ayah's own rectangles do not already cover */
    const covered = others.map(o => entry[2].reduce((t, m) => t + area({ l: m[0], t: m[1], r: m[2], b: m[3] }, o), 0));
    const added = bands.map(bd => others.reduce((acc, o, i) => { const got = area(bd, o); return got ? acc + Math.max(0, got - covered[i]) : acc; }, 0));
    const byTop = bands.slice().sort((x, y) => x.t - y.t);
    const sharedLine = byTop.some((bd, i) => i && bd.t < byTop[i - 1].b - 1);
    return { words: entry[2].length, bands: bands.length, worst: Math.max(0, ...added), added, sharedLine, panel: !!state.ayaPanel };
  }, [pg, s, a]);

  await test('The tint is one band per run of the ayah\'s own words, not one box per word', async () => {
    const page = await mk();
    const pg = await openAyah(page, 2, 33);
    const r = await tintState(page, pg, 2, 33);
    ok(r.panel, 'the panel opened on 2:33');
    ok(r.bands < r.words, 'not one box per word: ' + r.bands + ' bands for ' + r.words + ' words');
    ok(r.worst < 1, 'no band covers another ayah\'s word beyond the ayah\'s own rectangles (worst ' + r.worst + ' source px², read back from the painted percentages)');
    ok(r.added.every(a => a < 1), 'every band stays inside this ayah\'s own coverage');
    eq(page.errs, []); await page.ctx.close();
  });

  /* the review's exact case: page 330, 21:92, where a merge used to add 910 square source pixels over 21:93 */
  await test('A band never adds coverage of another ayah: page 330, 21:92', async () => {
    const page = await mk();
    const pg = await openAyah(page, 21, 92);
    const r = await tintState(page, pg, 21, 92);
    ok(r.panel, 'the panel opened on 21:92');
    ok(r.bands < r.words, 'the words are still merged into bands (' + r.bands + ' bands for ' + r.words + ' words)');
    ok(r.worst < 1, 'no band adds any coverage of another ayah\'s rectangle (worst band: ' + r.worst + ' source px², read back from the painted percentages)');
    eq(page.errs, []); await page.ctx.close();
  });

  /* and the same invariant over the whole shipped word map, which is what a per-ayah test cannot see */
  await test('Over the whole shipped file, no band adds coverage of another ayah', async () => {
    const page = await mk();
    const r = await page.evaluate(() => {
      const area = (c, o) => Math.max(0, Math.min(c.r, o[2]) - Math.max(c.l, o[0])) * Math.max(0, Math.min(c.b, o[3]) - Math.max(c.t, o[1]));
      let ayat = 0, bands = 0, bad = 0, worst = 0, worstAt = '';
      for (const pgd of PANEL.boxes.pages) for (const entry of (pgd.ayat || [])) {
        ayat++;
        const others = []; pgd.ayat.forEach(e => { if (!(e[0] === entry[0] && e[1] === entry[1])) for (const b of e[2]) others.push(b); });
        const covered = others.map(o => entry[2].reduce((t, m) => t + area({ l: m[0], t: m[1], r: m[2], b: m[3] }, o), 0));
        for (const bd of window.AYA_BANDS(pgd, entry)) {
          bands++;
          const added = others.reduce((acc, o, i) => { const got = area(bd, o); return got ? acc + Math.max(0, got - covered[i]) : acc; }, 0);
          if (added > 0){ bad++; if (added > worst){ worst = added; worstAt = entry[0] + ':' + entry[1]; } }
        }
      }
      return { pages: PANEL.boxes.pages.length, ayat, bands, bad, worst, worstAt };
    });
    ok(r.pages === 604 && r.ayat > 6000, 'the whole file was walked (' + r.pages + ' pages, ' + r.ayat + ' ayat)');
    eq(r.bad, 0, 'no band in the file adds coverage (worst ' + r.worst + ' px² at ' + r.worstAt + ', ' + r.bands + ' bands, in the data itself)');
    eq(page.errs, []); await page.ctx.close();
  });


  /* the panel: the whole ayah, wrapped, and the tafsir keeps its own room */
  const panelState = page => page.evaluate(() => {
    const aya = document.querySelector('#sheet-bg .asheet-aya'), sheet = document.querySelector('#sheet-bg .asheet');
    const tabs = document.querySelector('#sheet-bg .asheet-tabs'), x = document.querySelector('#sheet-bg .asheet-x'), body = document.querySelector('#sheet-bg .asheet-body');
    if (!aya || !sheet || !tabs || !x || !body) return null;
    const ar = aya.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
    return { whiteSpace: getComputedStyle(aya).whiteSpace, clientW: aya.clientWidth, scrollW: aya.scrollWidth,
      ayaH: Math.round(ar.height), chars: aya.textContent.trim().length,
      top: Math.round(sr.top), bottom: Math.round(sr.bottom), vh: innerHeight,
      tabsBottom: Math.round(tabs.getBoundingClientRect().bottom), xBottom: Math.round(x.getBoundingClientRect().bottom),
      bodyH: Math.round(body.getBoundingClientRect().height), bodyOverflow: getComputedStyle(body).overflowY,
      bodyScrollable: body.scrollHeight > body.clientHeight + 1 };
  });

  await test('The panel shows the whole ayah, wrapped, and the tafsir keeps its room', async () => {
    const page = await mk();
    await openAyah(page, 2, 33);
    const m = await panelState(page);
    ok(m, 'the panel is open');
    ok(m.whiteSpace !== 'nowrap', 'the ayah wraps instead of being cut (white-space: ' + m.whiteSpace + ')');
    ok(m.scrollW <= m.clientW + 1, 'nothing is hidden sideways (' + m.scrollW + ' inside ' + m.clientW + ')');
    ok(m.ayaH > 70, 'a 216-character ayah takes more than one line (' + m.ayaH + 'px)');
    ok(m.top >= 0 && m.bottom <= m.vh, 'the panel stays inside the screen (' + m.top + '..' + m.bottom + ' of ' + m.vh + ')');
    ok(m.tabsBottom <= m.vh, 'the tabs stay reachable');
    ok(m.xBottom <= m.vh, 'the close button stays reachable');
    ok(m.bodyH >= 90, 'the tafsir keeps its room (' + m.bodyH + 'px)');
    eq(m.bodyOverflow, 'auto', 'the tafsir body still scrolls');
    eq(page.errs, []); await page.ctx.close();
  });

  /* the longest ayah in the book, in the dark theme the owner was in: the cap holds and nothing is pushed off screen */
  await test('The longest ayah keeps the panel capped with its tabs, close button and tafsir in reach', async () => {
    const page = await mk({ colorScheme: 'dark' });
    await openAyah(page, 2, 282);
    const m = await panelState(page);
    ok(m, 'the panel is open');
    ok(m.whiteSpace !== 'nowrap', 'the ayah wraps');
    ok(m.scrollW <= m.clientW + 1, 'nothing is hidden sideways (' + m.scrollW + ' inside ' + m.clientW + ')');
    ok(m.top >= 0 && m.bottom <= m.vh, 'the panel stays inside the screen (' + m.top + '..' + m.bottom + ' of ' + m.vh + ')');
    ok(m.tabsBottom <= m.vh, 'the tabs stay reachable');
    ok(m.xBottom <= m.vh, 'the close button stays reachable');
    ok(m.bodyH >= 90, 'the tafsir keeps its room (' + m.bodyH + 'px)');
    eq(m.bodyOverflow, 'auto', 'the tafsir body still scrolls');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
