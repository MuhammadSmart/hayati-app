// Reading confirmation in the reader: the primary action of the bottom bar records the page the reader is looking at,
// moves the khatma bookmark and turns the page. Browsing (a swipe, a bookmark move, opening the mushaf, selecting an
// ayah) never counts as reading. Synthetic profile only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const P = require('../fixtures/populated.js');

const TODAY = '2026-12-07', NOW = new Date('2026-12-07T15:30:00Z');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', reducedMotion: 'reduce', locale: 'en-GB', serviceWorkers: 'block' }, opts));
    await ctx.clock.setFixedTime(NOW);
    const data = P.populated(TODAY); data.settings.lang = 'en';
    await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', JSON.stringify(d)); localStorage.setItem('hayati-lang', 'en'); localStorage.setItem('hayati-mmode', 'page'); } }, data);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    await p.goto(url + '#mushaf'); await settle(p);
    await p.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => setMChrome(true)); await settle(p, 400);
    return p;
  };
  const st = p => p.evaluate(() => ({ page: state.mushafPage, read: ((state.days[todayKey()] || {}).quran || {}).read || 0, mark: (state.settings || {}).readingPage, khatmas: (state.settings || {}).khatmas || 0 }));
  const bar = p => p.evaluate(() => { const n = document.querySelector('.mpaper-nav'); return n ? { h: Math.round(n.getBoundingClientRect().height), off: document.querySelector('#mpaper').classList.contains('mchrome-off'), btns: [...n.querySelectorAll('button')].map(b => (b.getAttribute('aria-label') || b.textContent || '').trim()) } : null; });

  await test('One confirmation records the page on screen, moves the bookmark and turns the page', async () => {
    const p = await mk(); const b = await st(p);
    const label = await p.$eval('.mpn-read', e => e.textContent.trim());
    eq(label, 'I read this page ✓', 'the bar carries the confirmation as its primary action');
    await p.click('[data-act="m-read"]'); await settle(p, 600);
    const a = await st(p);
    eq([a.read - b.read, a.page - b.page, a.mark], [1, 1, b.page + 1], 'one page recorded, bookmark and view moved on');
    await p.ctx.close();
  });

  await test('A desktop spread confirms both leaves, and says so', async () => {
    const p = await mk({ viewport: { width: 1280, height: 900 } }); const b = await st(p);
    const label = await p.$eval('.mpn-read', e => e.textContent.trim());
    eq(label, 'I read both pages ✓', 'the spread asks for both pages by name');
    await p.click('[data-act="m-read"]'); await settle(p, 600);
    const a = await st(p);
    eq([a.read - b.read, a.page - b.page], [2, 2], 'two pages recorded, two pages turned');
    await p.ctx.close();
  });

  await test('A double tap is one confirmation, not two', async () => {
    const p = await mk(); const b = await st(p);
    await p.evaluate(() => { const el = document.querySelector('[data-act="m-read"]'); el.click(); el.click(); });
    await settle(p, 700);
    const a = await st(p);
    eq([a.read - b.read, a.page - b.page], [1, 1], 'the same page is never recorded twice from one intent');
    await p.ctx.close();
  });

  await test('Page 604 rolls the khatma over and starts again at page 1', async () => {
    const p = await mk(); const b = await st(p);
    await p.evaluate(() => goMushaf(604)); await settle(p, 900);
    await p.evaluate(() => setMChrome(true)); await settle(p, 300);
    await p.click('[data-act="m-read"]'); await settle(p, 700);
    const a = await st(p);
    eq([a.read - b.read, a.page, a.khatmas - b.khatmas], [1, 1, 1], 'one page, one khatma, back to the first page');
    await p.ctx.close();
  });

  await test('Browsing is not reading: a swipe, a bookmark move and opening the mushaf record nothing', async () => {
    const p = await mk(); const b = await st(p);
    const box = await p.locator('#mpaper .book').boundingBox();
    const cy = box.y + box.height / 2, cx = box.x + box.width / 2;
    await p.mouse.move(cx - 60, cy); await p.mouse.down(); await p.mouse.move(cx + 90, cy, { steps: 8 }); await p.mouse.up();
    await settle(p, 900);
    const afterSwipe = await st(p);
    eq(afterSwipe.read, b.read, 'a swipe turned the page without recording a page');
    ok(afterSwipe.page > b.page, 'the swipe did turn a page');
    await p.evaluate(() => setMChrome(true)); await settle(p, 300);
    await p.click('[data-act="m-mark"]'); await settle(p, 600);
    const afterMark = await st(p);
    eq(afterMark.read, b.read, 'moving the bookmark is not reading');
    eq(afterMark.mark, afterMark.page, 'the bookmark did move');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('The bar hides while reading and comes back, and the leaf keeps room for it', async () => {
    const p = await mk();
    const shown = await bar(p);
    ok(shown && shown.h >= 44, 'the bar is on screen at rest: ' + JSON.stringify(shown));
    ok(shown.btns.some(t => /read this page/i.test(t)), 'with the confirmation in it');
    const room = await p.evaluate(() => { const bk = document.querySelector('#mpaper .book'), cs = getComputedStyle(bk); return parseFloat(cs.paddingBottom); });
    ok(room >= shown.h, `the leaf reserves the bar's height, so the last line is reachable (${room} >= ${shown.h})`);
    await p.evaluate(() => setMChrome(false)); await settle(p, 400);
    const off = await bar(p);
    ok(off.off, 'the bar is hidden for uninterrupted reading');
    await p.evaluate(() => setMChrome(true)); await settle(p, 400);
    const back = await bar(p);
    ok(!back.off && back.h >= 44, 'and it comes back');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('The confirmation is not in the settings sheet any more', async () => {
    const p = await mk();
    const inSheet = await p.evaluate(() => { const t = window.MUSHAF_TOOLS || ''; return /m-read/.test(t); });
    ok(!inSheet, 'the page-mode sheet no longer repeats the confirmation');
    await p.ctx.close();
  });

  await summary();
  await browser.close(); server.close();
})();
