// Ayah panel: the panel opens on a named ayah and shows tafsir, i'rab, asbab al-nuzul, tadabbur and that ayah's own
// recitation, all from data that ships with the app. The panel used to be reached by tapping the paper page; that tap
// needed a per-ayah coordinate map which was removed on licence grounds. The panel is now reached from the ayah's own
// element in the text reading mode: one test here walks that path, and another holds the reader to it, a tap on the
// leaf opens nothing.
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
    await page.waitForFunction(p => { const i = document.querySelector('.mpaper .mp-frame img[data-pg="' + p + '"]'); return i && i.complete && i.naturalWidth; }, PAGE, { timeout: 20000 });
    await settle(page);
    return page;
  };
  /* a point on the leaf itself, for the tests about the gesture and the ghost layer; no ayah is asked for */
  const leafPoint = page => page.evaluate(() => {
    const i = document.querySelector('.mpaper .mp-frame img[data-pg]'), r = i.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  /* the panel opens on a named ayah: the reader's own entry points (a search result, a reflection, the panel's next and
     previous) call openAyaSheet, which is what this calls */
  const openAt = async (page, s, a) => {
    if (await page.evaluate(() => state.mChrome === false)) await page.evaluate(() => setMChrome(true));
    await page.evaluate(([s, a]) => openAyaSheet(s, a, 'tafsir', 'page'), [s, a]); await settle(page);
  };
  const panel = page => page.evaluate(() => state.ayaPanel ? { s: state.ayaPanel.s, a: state.ayaPanel.a, tab: state.ayaPanel.tab } : null);
  const pgNow = page => page.evaluate(() => state.mushafPage);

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

  /* the reader lost the tap when the coordinate map went, and this is the behaviour that replaced it: the leaf is a
     page, not a set of targets. A tap on it opens nothing and turns nothing. */
  await test('A tap on the leaf opens nothing and turns no page', async () => {
    const page = await mk();
    const before = await pgNow(page);
    const p = await leafPoint(page);
    await page.mouse.click(p.x, p.y); await settle(page);
    eq(await panel(page), null, 'nothing opened');
    eq(await pgNow(page), before, 'the page did not move');
    eq(await page.evaluate(() => document.querySelectorAll('#mpaper .mhit').length), 0, 'and nothing is painted over the leaf');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel closes on Escape and on a tap outside, and gives focus back to the page', async () => {
    const page = await mk();
    await openAt(page, 11, 104);
    ok(!!(await panel(page)), 'open');
    await page.keyboard.press('Escape'); await settle(page);
    eq(await panel(page), null, 'Escape closed it');
    ok(await page.evaluate(() => !!document.querySelector('#mpaper .book') && document.activeElement === document.querySelector('#mpaper .book')), 'focus is back on the page');
    await openAt(page, 11, 104);
    ok(!!(await panel(page)), 'open again');
    await page.mouse.click(20, 120); await settle(page);   // above the sheet, on the page
    eq(await panel(page), null, 'a tap outside closed it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The five tabs carry real text, each with the source it came from', async () => {
    const page = await mk();
    await openAt(page, 11, 105);           // 11:105
    const read = async t => { await page.click('.asheet-chip[data-t="' + t + '"]'); await settle(page);
      return page.evaluate(() => { const b = document.querySelector('.asheet-body'); const s = document.querySelector('.asheet-src');
        return { body: b ? b.textContent.trim() : '', src: s ? s.textContent.trim() : '' }; }); };
    const tafsir = await read('tafsir');
    ok(tafsir.body.length > 60 && /QuranEnc\.com/.test(tafsir.src) && /1\.0\.1/.test(tafsir.src) && /مجمع الملك فهد/.test(tafsir.src),
      'tafsir text, and a source line naming the publisher, QuranEnc.com and the version: ' + tafsir.src);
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
    await openAt(page, 11, 104);            // 11:104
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
    await openAt(page, 11, 105);
    const out = {};
    for (const t of ['tafsir', 'irab', 'tadabbur', 'play']) {
      await page.click('.asheet-chip[data-t="' + t + '"]'); await settle(page);
      out[t] = await page.evaluate(() => { const b = document.querySelector('.asheet-body'); return b ? b.textContent.trim().length : 0; });
    }
    ok(out.tafsir > 60 && out.irab > 60 && out.tadabbur > 40, 'all offline: ' + JSON.stringify(out));
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The panel does not dim the leaf: its backdrop is a tap target and nothing more', async () => {
    const page = await mk();
    await openAt(page, 11, 104);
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

  await test('The leaf never hands a long press to the browser', async () => {
    const page = await mk();
    const p = await leafPoint(page);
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
    await openAt(page, 11, 104);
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
    /* the panel needs the Quran data, which the app loads on first use; openAyaSheet asks for it itself, so the only
       thing to do here is wait for it to arrive before the assertions read the panel */
    await page.evaluate(([s, a]) => { need("quran"); openAyaSheet(s, a, "tafsir", "page"); }, [s, a]);
    await page.waitForFunction(() => { const b = document.querySelector('#sheet-bg .asheet-body'); return b && b.textContent.trim().length > 20; }, { timeout: 20000 }).catch(() => {});
    await settle(page);
    return page.evaluate(([s, a]) => (DATA.quran && DATA.quran.s[s-1]) ? DATA.quran.s[s-1].p[a-1] : 0, [s, a]);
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
    const p = await leafPoint(page);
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
    const p = await leafPoint(page);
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

  await test('The reader reaches the panel from an ayah it selected, so the removed tap costs nothing', async () => {
    const page = await mk();
    await page.evaluate(() => { state.mushafMode = "text"; render(); }); await settle(page, 800);
    const n = await page.evaluate(() => document.querySelectorAll(".aya[data-act=aya]").length);
    ok(n > 0, "the text mode lists the page's ayat as their own elements: " + n);
    await page.evaluate(() => document.querySelector(".aya[data-s='11'][data-a='98']").click()); await settle(page, 500);
    const bar = await page.evaluate(() => (document.querySelector(".mbar") || {}).innerText || "");
    ok(/تفسير/.test(bar), "the selected ayah's bar offers tafsir: " + bar.slice(0, 80));
    await page.click(".mbar [data-act=aya-open]"); await settle(page, 1500);
    const P = await page.evaluate(() => state.ayaPanel ? { s: state.ayaPanel.s, a: state.ayaPanel.a, from: state.ayaPanel.from } : null);
    eq(P, { s: 11, a: 98, from: "text" }, "and the panel opens on exactly that ayah");
    eq(page.errs, []); await page.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
