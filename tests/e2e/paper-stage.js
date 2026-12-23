// Quran Journey C, paper mushaf stage: focus mode, route cleanup, effective theme, page nav,
// loaded vs failed page state, and the touch target of the focus toggle. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  const mk = async (opts = {}, hash = '#mushaf', lang = 'ar') => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', serviceWorkers: 'block' }, opts));
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    if (lang !== 'ar') await page.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); localStorage.setItem('hayati-mmode', 'page'); } catch (e) {} }, lang);
    await page.goto(url + hash); await settle(page);
    // the leaf starts as a loading frame and becomes .ok or .err once the page image settles
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    return page;
  };
  const chrome = page => page.evaluate(() => {
    const shown = sel => { const el = document.querySelector(sel); if (!el) return 'absent'; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden'; };
    return { focus: document.body.classList.contains('m-focus'), top: shown('.top'), bnav: shown('.bnav'), leaf: shown('.mp-frame'), pressed: (document.querySelector('[data-act="m-focus"]') || {}).getAttribute && document.querySelector('[data-act="m-focus"]').getAttribute('aria-pressed') };
  });

  await test('The reader is the screen: no app chrome, a 44px bar above and a two-row 88px bar below the leaf', async () => {
    const page = await mk();
    const r = await page.evaluate(() => {
      const shown = sel => { const el = document.querySelector(sel); return el ? getComputedStyle(el).display !== 'none' : false; };
      const box = sel => { const el = document.querySelector(sel); const b = el.getBoundingClientRect(); return { t: Math.round(b.top), h: Math.round(b.height), b: Math.round(b.bottom) }; };
      return { full: document.body.classList.contains('m-full'), head: shown('.top'), tabs: shown('nav.tabs'), day: shown('.daybar'), bnav: shown('.bnav'),
        top: box('.mpaper-top'), bot: box('.mpaper-nav'), prog: box('.mpn-prog'), main: box('.mpn-main'), read: box('.mpn-read'), img: box('.mpaper .mp-frame img'), vh: window.innerHeight };
    });
    eq(r.full, true, 'the body carries the reader class');
    eq([r.head, r.tabs, r.day, r.bnav], [false, false, false, false], 'app header, tabs, day bar and bottom nav are gone');
    eq([r.top.t, r.top.h], [0, 44], 'the top bar is 44px at the top');
    eq([r.bot.b, r.bot.h], [r.vh, 92], 'the bottom bar is 92px, two rows of 44px, at the bottom');
    ok(r.prog.t >= r.bot.t && r.main.b <= r.bot.b && r.main.t >= r.prog.b - 1, `a progress row above the controls row: ${r.prog.t}-${r.prog.b}, ${r.main.t}-${r.main.b} in ${r.bot.t}-${r.bot.b}`);
    ok(r.read.h >= 44 && r.main.h >= 44, `the reading button and its row are 44px targets: ${r.read.h}, ${r.main.h}`);
    ok(r.img.t >= r.top.b && r.img.b <= r.bot.t, 'the leaf sits between the bars: ' + r.img.t + ' to ' + r.img.b);
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The bars hide when the reader is left alone, and a tap on the leaf brings them back without opening anything', async () => {
    const page = await mk();
    eq(await page.evaluate(() => state.mChrome), true, 'the bars start visible');
    await page.evaluate(() => setMChrome(false)); await page.waitForTimeout(450);
    const hidden = await page.evaluate(() => ({ cls: document.getElementById('mpaper').classList.contains('mchrome-off'), op: getComputedStyle(document.querySelector('.mpaper-top')).opacity }));
    eq(hidden.cls, true, 'the reader is in its bare state');
    eq(hidden.op, '0', 'the top bar is not painted');
    /* the leaf itself is the target now: a tap brings the bars back and nothing else happens, because the per-ayah
       coordinate map that used to answer a tap was removed (NOTICE.md section 1) */
    const p = await page.evaluate(() => { const img = document.querySelector('.mpaper .mp-frame img[data-pg]'), r = img.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(p.x, p.y); await settle(page);
    eq(await page.evaluate(() => state.mChrome), true, 'the tap brought the bars back');
    eq(await page.evaluate(() => state.ayaPanel || null), null, 'and opened nothing: the tap target went with the map');
    eq(await page.evaluate(() => document.querySelectorAll('#mpaper .mhit').length), 0, 'nothing is painted over the leaf');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Leaving the mushaf gives the app its chrome back', async () => {
    const page = await mk();
    eq(await page.evaluate(() => document.body.classList.contains('m-full')), true, 'full screen in the reader');
    await page.evaluate(() => { location.hash = '#today'; }); await settle(page);
    const after = await page.evaluate(() => ({ full: document.body.classList.contains('m-full'), top: getComputedStyle(document.querySelector('.top')).display }));
    eq(after.full, false, 'the reader class is cleared on the way out');
    ok(after.top !== 'none', 'the app header is back');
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

  await test('There are no page arrow buttons anywhere in the reader', async () => {
    const page = await mk();
    const r = await page.evaluate(() => ({
      arrows: document.querySelectorAll('[data-act="mp"]').length,
      pnav: document.querySelectorAll('.mpaper-nav .pnav').length,
      edges: document.querySelectorAll('.mpaper .edge').length,
      jump: document.querySelectorAll('.mpaper-nav .pnav-jump').length
    }));
    eq([r.arrows, r.pnav, r.edges], [0, 0, 0], 'no previous/next buttons, on the page or on the leaf edges');
    eq(r.jump, 1, 'the page position stays as the one control in the footer');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The keyboard turns the pages, forward on ArrowLeft because the mushaf runs right to left', async () => {
    const page = await mk();
    const pg = () => page.evaluate(() => { const img = document.querySelector('.mpaper .mp-frame img'); return img ? img.getAttribute('data-pg') : null; });
    eq(await pg(), '1', 'starts on page 1');
    await page.keyboard.press('ArrowLeft'); await settle(page);
    eq(await pg(), '2', 'ArrowLeft goes to the next page');
    await page.keyboard.press('ArrowRight'); await settle(page);
    eq(await pg(), '1', 'ArrowRight goes back');
    await page.keyboard.press('ArrowRight'); await settle(page);
    eq(await pg(), '1', 'the first page is a wall: it does not go below page 1');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Dragging the page horizontally turns it, a vertical drag does not', async () => {
    const page = await mk();
    const pg = () => page.evaluate(() => { const img = document.querySelector('.mpaper .mp-frame img'); return img ? img.getAttribute('data-pg') : null; });
    const box = await page.locator('#mpaper .book').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    eq(await pg(), '1', 'starts on page 1');
    // a vertical drag is a scroll gesture, not a page turn
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 130, { steps: 8 }); await page.mouse.up();
    await settle(page);
    eq(await pg(), '1', 'a vertical drag leaves the page alone');
    // a clear drag from left to right brings the next page
    await page.mouse.move(cx - 60, cy); await page.mouse.down(); await page.mouse.move(cx + 90, cy, { steps: 10 }); await page.mouse.up();
    await settle(page);
    eq(await pg(), '2', 'dragging right turns to the next page');
    // and dragging left comes back
    await page.mouse.move(cx + 60, cy); await page.mouse.down(); await page.mouse.move(cx - 90, cy, { steps: 10 }); await page.mouse.up();
    await settle(page);
    eq(await pg(), '1', 'dragging left turns back');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A loaded page shows no retry button and no loading text, and the bar buttons are 44px targets', async () => {
    const page = await mk();
    const r = await page.evaluate(() => {
      const frame = document.querySelector('.mpaper .mp-frame');
      const retry = frame.querySelector('.mp-retry'), load = frame.querySelector('.mp-load'), btn = document.querySelector('.mpaper-top [data-act="m-tools"]');
      const b = btn.getBoundingClientRect();
      return { ok: /\bok\b/.test(frame.className), retry: getComputedStyle(retry).display, load: getComputedStyle(load).display, w: b.width, h: b.height };
    });
    eq(r.ok, true, 'the frame reports a loaded page');
    eq(r.retry, 'none', 'the retry button is not painted over a loaded page');
    eq(r.load, 'none', 'the loading text is not painted over a loaded page');
    ok(r.w >= 44 && r.h >= 44, `the settings button is ${Math.round(r.w)}x${Math.round(r.h)}, expected at least 44x44`);
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The page position stays visible on a phone, and a swipe still turns the page', async () => {
    for (const w of [320, 390, 430]) {
      const page = await mk({ viewport: { width: w, height: 844 } });
      const r = await page.evaluate(() => { const n = document.querySelector('.mpaper-nav').getBoundingClientRect(); return { top: n.top, bottom: n.bottom, vh: window.innerHeight, txt: (document.querySelector('.pnav-jump') || {}).textContent || '' }; });
      ok(r.top >= 0 && r.bottom <= r.vh, `at ${w}px the page position ends at ${Math.round(r.bottom)} of ${r.vh}`);
      ok(/1\s*\/\s*604/.test(r.txt.trim()), `at ${w}px the readout reads "${r.txt.trim()}"`);
      await page.ctx.close();
    }
    const page = await mk();
    const box = await page.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2;
    await page.mouse.move(box.x + 40, cy); await page.mouse.down(); await page.mouse.move(box.x + box.width - 40, cy, { steps: 10 }); await page.mouse.up();
    await settle(page);
    eq(await page.evaluate(() => { const i = document.querySelector('.mpaper .mp-frame img'); return i ? i.getAttribute('data-pg') : null; }), '2', 'a drag still turns the page');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A two-finger pinch is not read as a page turn', async () => {
    const page = await mk();
    const pg = () => page.evaluate(() => { const i = document.querySelector('.mpaper .mp-frame img'); return i ? i.getAttribute('data-pg') : null; });
    await page.evaluate(() => {
      const book = document.querySelector('#mpaper .book'), r = book.getBoundingClientRect();
      const cy = r.y + r.height / 2, cx = r.x + r.width / 2;
      const fire = (type, id, x) => book.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: cy, isPrimary: id === 1 }));
      fire('pointerdown', 1, cx + 40); fire('pointerdown', 2, cx - 40);
      fire('pointerup', 1, cx + 40); fire('pointerup', 2, cx - 40);
    });
    await settle(page);
    eq(await pg(), '1', 'two fingers on the page leave the page where it was');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('On a wide screen one swipe moves a whole spread', async () => {
    const page = await mk({ viewport: { width: 1280, height: 900 } });
    const pages = () => page.evaluate(() => [...document.querySelectorAll('.mpaper .mp-frame img')].map(i => i.getAttribute('data-pg')));
    eq(await pages(), ['1', '2'], 'the spread starts on pages 1 and 2');
    await page.keyboard.press('ArrowLeft'); await settle(page);
    eq(await pages(), ['3', '4'], 'one turn moves both leaves to the next spread');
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

  await test('The reader keeps the page position inside the viewport, portrait and landscape', async () => {
    for (const [w, h] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
      const page = await mk({ viewport: { width: w, height: h } });
      const r = await page.evaluate(() => {
        const nav = document.querySelector('.mpaper-nav'); const b = nav.getBoundingClientRect();
        return { bottom: Math.round(b.bottom), vh: window.innerHeight, txt: nav.textContent };
      });
      ok(r.bottom <= r.vh, `at ${w}x${h} the page position ends at ${r.bottom} in a ${r.vh}px viewport`);
      ok(/604/.test(r.txt), `at ${w}x${h} the page position reads ${r.txt.trim()}`);
      eq(page.errs, []); await page.ctx.close();
    }
  });

  await test('A short landscape viewport still draws the leaf at a real size', async () => {
    const page = await mk({ viewport: { width: 932, height: 430 } });
    const r = await page.evaluate(() => { const img = document.querySelector('.mp-frame img'); const b = img.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    ok(r.w > 40 && r.h > 40, `the leaf should be drawn at a usable size, got ${r.w}x${r.h}`);
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A drag from left to right advances a page, in Arabic and in English alike', async () => {
    for (const lang of ['ar', 'en']) {
      const page = await mk({}, '#mushaf', lang);
      const pg = () => page.evaluate(() => { const i = document.querySelector('#mpaper .book > .mp .mp-frame img'); return i && i.getAttribute('data-pg'); });
      eq(await pg(), '1', `${lang}: starts on page 1`);
      const b = await page.locator('#mpaper .book').boundingBox();
      const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
      await page.mouse.move(cx - 60, cy); await page.mouse.down();
      await page.mouse.move(cx + 60, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
      eq(await pg(), '2', `${lang}: a left-to-right drag turns exactly one page`);
      await page.mouse.move(cx + 60, cy); await page.mouse.down();
      await page.mouse.move(cx - 60, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
      eq(await pg(), '1', `${lang}: the opposite drag turns back`);
      eq(page.errs, []); await page.ctx.close();
    }
  });

  await test('The neighbouring leaf enters during the drag and the page snaps on release', async () => {
    const page = await mk();
    const b = await page.locator('#mpaper .book').boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 70, cy, { steps: 6 });
    const mid = await page.evaluate(() => {
      const bk = document.querySelector('#mpaper .book'), cur = bk.querySelector(':scope > .mp');
      const g = bk.querySelector('.mp-ghost-wrap'), nx = g && g.querySelector('[data-side="next"]');
      const img = nx && nx.querySelector('img'), tx = el => el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 : null;
      return { curX: tx(cur), ghost: !!nx, nextX: tx(nx), nextPg: img ? img.getAttribute('data-pg') : null,
        nextLoaded: !!(img && img.getAttribute('src')), page: cur.querySelector('img').getAttribute('data-pg') };
    });
    ok(mid.curX > 40, `the page follows the finger: it moved ${Math.round(mid.curX)}px`);
    ok(mid.ghost, 'the next leaf exists while the finger is down');
    eq(mid.nextPg, '2', 'the leaf waiting at the edge is page 2');
    ok(mid.nextLoaded, 'and it already has its image, so it is visible during the drag');
    ok(mid.nextX < 0, `it waits on the left edge, the side the finger drags toward, at ${Math.round(mid.nextX)}px`);
    eq(mid.page, '1', 'the page has not changed yet, because the finger is still down');
    await page.mouse.up(); await settle(page);
    eq(await page.evaluate(() => document.querySelector('#mpaper .book > .mp .mp-frame img').getAttribute('data-pg')), '2', 'exactly one page after the release');
    eq(await page.evaluate(() => !!document.querySelector('.mp-ghost-wrap')), false, 'the drag track is gone after the turn');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Pages 1 and 604 are walls for the drag too', async () => {
    const page = await mk();
    const pg = () => page.evaluate(() => { const i = document.querySelector('#mpaper .book > .mp .mp-frame img'); return i && i.getAttribute('data-pg'); });
    const b = await page.locator('#mpaper .book').boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
    await page.mouse.move(cx - 40, cy); await page.mouse.down(); await page.mouse.move(cx - 160, cy, { steps: 8 }); await page.mouse.up(); await settle(page);
    eq(await pg(), '1', 'nothing before page 1');
    await page.click('[data-act="m-tools"]'); await settle(page);
    const inp = await page.$('#m-page'); await inp.fill('604'); await inp.press('Enter'); await settle(page);
    eq(await pg(), '604', 'the jump reached the last page');
    await page.mouse.move(cx - 40, cy); await page.mouse.down(); await page.mouse.move(cx + 160, cy, { steps: 8 }); await page.mouse.up(); await settle(page);
    eq(await pg(), '604', 'nothing after page 604');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('With reduced motion the drag still turns exactly one page', async () => {
    const page = await mk({ reducedMotion: 'reduce' });
    const b = await page.locator('#mpaper .book').boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
    eq(await page.evaluate(() => document.querySelector('#mpaper .book > .mp .mp-frame img').getAttribute('data-pg')), '2', 'one page with reduced motion');
    eq(await page.evaluate(() => document.querySelector('#mpaper .book').classList.contains('mp-anim')), false, 'and no animation class is left behind');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A page that fails to load offers a retry, and the retry loads it', async () => {
    const page = await mk();
    let blocked = true;
    await page.route('**/*.png', r => blocked ? r.abort() : r.continue());
    const b = await page.locator('#mpaper .book').boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy, { steps: 10 }); await page.mouse.up(); await settle(page);
    const bad = await page.evaluate(() => { const f = document.querySelector('#mpaper .mp-frame'); return { err: f.classList.contains('err'), retry: getComputedStyle(f.querySelector('.mp-retry')).display }; });
    ok(bad.err, 'a blocked image leaves the frame in the error state');
    ok(bad.retry !== 'none' && bad.retry !== '', `and the retry button is offered (display: ${bad.retry})`);
    blocked = false;
    await page.click('#mpaper .mp-retry'); await settle(page);
    const good = await page.evaluate(() => { const f = document.querySelector('#mpaper .mp-frame'); const i = f.querySelector('img'); return { ok: f.classList.contains('ok'), src: !!i.getAttribute('src') }; });
    ok(good.ok, 'the retry loads the page');
    ok(good.src, 'and the image has a source again');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Switching to Text from the tools sheet gives the app chrome back and keeps the sheet in step', async () => {
    const page = await mk();
    eq(await page.evaluate(() => document.body.classList.contains('m-full')), true, 'full screen in the reader');
    await page.click('[data-act="m-tools"]'); await settle(page);
    const sizeBefore = await page.evaluate(() => !!document.querySelector('.msheet [data-act="qsize"]'));
    eq(sizeBefore, false, 'page mode has no text-size row');
    await page.click('.msheet [data-act="m-mode"][data-v="text"]'); await settle(page);
    const after = await page.evaluate(() => ({ focus: document.body.classList.contains('m-full'),
      top: getComputedStyle(document.querySelector('.top')).display,
      sheet: document.getElementById('sheet-bg').classList.contains('open'),
      size: !!document.querySelector('.msheet [data-act="qsize"]'),
      pageStage: !!document.querySelector('#mpaper') }));
    eq(after.focus, false, 'the reader class ends when the page stage is gone');
    ok(after.top !== 'none', 'the app chrome is back');
    eq(after.pageStage, false, 'the page stage is gone in text mode');
    eq(after.sheet, true, 'the sheet stays open');
    eq(after.size, true, 'and it now carries the text-size row instead of the page-only controls');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Text has a way back to the page: after a reload, and while its data cannot load; nothing else saved changes', async () => {
    const page = await mk(), back = page.locator('#main [data-act="m-mode"][data-v="page"]');
    const at = () => page.evaluate(() => ({ mode: localStorage.getItem('hayati-mmode'), full: document.body.classList.contains('m-full'), pg: (document.querySelector('#mpaper .book > .mp .mp-frame img') || { getAttribute: () => null }).getAttribute('data-pg') }));
    const saved = () => page.evaluate(() => JSON.stringify([state.settings, Object.keys(localStorage).filter(k => k !== 'hayati-mmode').sort()]));
    eq(await back.count(), 0, 'the page view needs no way back'); const pg = (await at()).pg;
    await page.click('[data-act="m-tools"]'); await settle(page);
    await page.click('.msheet [data-act="m-mode"][data-v="text"]'); await settle(page);
    await page.reload(); await settle(page); const was = await saved();
    eq(await at(), { mode: 'text', full: false, pg: null }, 'a reload stays in the text'); ok(await back.isVisible(), 'and the way back is there');
    await page.route('**/quran.json*', r => r.abort()); await page.reload(); await settle(page);
    eq(await page.locator('.mpage').count(), 0, 'the text is not here'); ok(await back.isVisible(), 'the way back does not wait for it');
    await back.click(); await settle(page);
    eq(await at(), { mode: 'page', full: true, pg }, 'one tap opens the page view');
    await page.unroute('**/quran.json*'); await page.reload(); await settle(page);
    eq(await at(), { mode: 'page', full: true, pg }, 'and it stays after a reload'); eq(await saved(), was);
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The tools sheet follows the page it is open on, and gives focus back to its trigger', async () => {
    const page = await mk();
    await page.click('[data-act="m-tools"]'); await settle(page);
    const juzVal = await page.evaluate(() => document.querySelector('#m-juz').options[1].value);
    await page.selectOption('#m-juz', { index: 1 }); await settle(page);
    const st = await page.evaluate(() => ({ juz: document.querySelector('#m-juz') ? document.querySelector('#m-juz').value : null,
      open: document.getElementById('sheet-bg').classList.contains('open'),
      page: document.querySelector('#mpaper .book > .mp .mp-frame img').getAttribute('data-pg') }));
    eq(st.page, juzVal, 'the reader moved to the juz start page');
    eq(st.open, true, 'the sheet is still open after the jump');
    eq(st.juz, juzVal, 'and its juz select shows the juz now on screen');
    await page.click('.msheet [data-act="sheet-close"]').catch(async () => { await page.click('[data-act="sheet-close"]'); });
    await settle(page);
    eq(await page.evaluate(() => (document.activeElement && document.activeElement.dataset.act) || ''), 'm-tools', 'focus returns to the button that opened it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('Leaving the mushaf closes the tools sheet instead of leaving it over another page', async () => {
    const page = await mk();
    await page.click('[data-act="m-tools"]'); await settle(page);
    eq(await page.evaluate(() => document.getElementById('sheet-bg').classList.contains('open')), true, 'the sheet is open in the reader');
    await page.evaluate(() => { location.hash = '#today'; }); await settle(page);
    eq(await page.evaluate(() => document.getElementById('sheet-bg').classList.contains('open')), false, 'and closed after leaving it');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The bookmark survives a page turn and brings the reader back', async () => {
    const page = await mk();
    const pg = () => page.evaluate(() => document.querySelector('#mpaper .book > .mp .mp-frame img').getAttribute('data-pg'));
    await page.click('[data-act="m-tools"]'); await settle(page);
    const inp = await page.$('#m-page'); await inp.fill('5'); await inp.press('Enter'); await settle(page);
    const done = await page.$('.sheet [data-act="sheet-close"]'); if (done) await done.click();
    await settle(page);
    eq(await pg(), '5', 'on page 5');
    await page.click('[data-act="m-mark"]'); await settle(page);
    const b = await page.locator('#mpaper .book').boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + Math.min(b.height / 2, 120);
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 130, cy, { steps: 10 }); await page.mouse.up();
    await settle(page);
    eq(await pg(), '6', 'one page on from the bookmark');
    await page.click('[data-act="m-tools"]'); await settle(page);
    const row = await page.evaluate(() => { const el = document.querySelector('.msheet [data-act="m-mark-go"]'); return el ? el.textContent.trim() : null; });
    ok(row && /5/.test(row), `the sheet offers the bookmark at page 5, got "${row}"`);
    await page.click('.msheet [data-act="m-mark-go"]'); await settle(page);
    eq(await pg(), '5', 'and the bookmark takes the reader back');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
