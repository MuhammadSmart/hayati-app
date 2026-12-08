// The reader's page turn runs a ~190ms animation and commits at the end of it. Anything that moves the reader during
// that window - a second turn, a jump, a route change, a re-render - used to be overwritten when the timer fired, so the
// page landed one or two pages past where the person had gone. Each landing now carries a generation and is dropped if
// the reader moved under it. These tests pin that, plus the keyboard staying out of editable fields.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', colorScheme: 'light', reducedMotion: 'no-preference', serviceWorkers: 'block' });
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.goto(url + '#mushaf'); await settle(page);
    await page.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, { timeout: 20000 }).catch(() => {});
    return page;
  };
  const goPage = async (page, pg) => {
    await page.evaluate(p => { const r = document.querySelector('.mrange'); r.value = String(p); r.dispatchEvent(new Event('change', { bubbles: true })); }, pg);
    await settle(page); await page.waitForTimeout(300);
  };
  const at = page => page.evaluate(() => +document.querySelector('.mrange').value);

  await test('Two quick turns count twice and never a third time', async () => {
    const page = await mk(); await goPage(page, 100);
    const before = await at(page);
    await page.evaluate(() => { document.body.focus(); });
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(700);
    eq(await at(page), before + 2, 'each press moves one page and no landing fires on top');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A jump during the animation lands on the jump target and stays there', async () => {
    const page = await mk(); await goPage(page, 100);
    await page.keyboard.press('ArrowLeft');
    await page.evaluate(() => { const r = document.querySelector('.mrange'); r.value = '300'; r.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(700);
    eq(await at(page), 300, 'the jump wins and the pending turn is dropped');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('A swipe still in flight does not land after the reader has moved', async () => {
    const page = await mk(); await goPage(page, 100);
    const r = await page.evaluate(async () => {
      const book = document.querySelector('#mpaper .book'), b = book.getBoundingClientRect();
      const y = b.top + b.height * 0.5, x0 = b.left + b.width * 0.75;
      const fire = (type, x) => book.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }));
      fire('pointerdown', x0); fire('pointermove', x0 - 40); fire('pointermove', x0 - 110); fire('pointerup', x0 - 110);
      const justAfter = +document.querySelector('.mrange').value;
      location.hash = '#today';
      await new Promise(r => setTimeout(r, 500));
      location.hash = '#mushaf';
      await new Promise(r => setTimeout(r, 500));
      return { justAfter, settled: +document.querySelector('.mrange').value };
    });
    eq(r.settled, r.justAfter, 'the page is exactly where the gesture left it, with no late landing');
    eq(page.errs, []); await page.ctx.close();
  });

  await test('The arrow keys leave an editable field alone', async () => {
    const page = await mk(); await goPage(page, 100);
    const r = await page.evaluate(async () => {
      const i = document.createElement('input'); i.id = 'race-probe'; document.querySelector('#mpaper').appendChild(i);
      i.focus(); const before = +document.querySelector('.mrange').value;
      for (const k of ['ArrowLeft', 'ArrowRight']) i.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
      await new Promise(r => setTimeout(r, 500));
      const after = +document.querySelector('.mrange').value; i.remove();
      return { before, after };
    });
    eq(r.after, r.before, 'typing in a field never turns the page');
    eq(page.errs, []); await page.ctx.close();
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
