// Sharing an ayah from Explore (#91, ayah surface only).
//
// One mechanism: the same shareText() the pause cards use, so the fallback chain (Web Share, clipboard, wa.me) is not
// written twice. The ayah is the point of the share, so its text travels with the link; the link is the
// #mushaf/<surah>/<ayah> form from #92, which opens the ayah itself. The tafsir is not included, since it would bury the
// ayah. Nothing claims the sender watched or read anything.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();

  await test('The ayah share carries the ayah, its reference and a link that opens that ayah', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#explore'); await settle(p, 1600);
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    const t = await p.evaluate(() => exShareText({ id: 'x', type: 'ayah', s: 2, a: 255, b: 255 }));
    ok(t.startsWith('﴿') && t.includes('﴾'), 'the ayah is not wrapped in the Quranic brackets: ' + t.slice(0, 40));
    ok(/البقرة/.test(t), 'the surah is not named in the shared text');
    ok(/٢٥٥/.test(t), 'the ayah number is not in the shared text');
    ok(t.includes('#mushaf/2/255'), 'the link does not open the ayah: ' + t);
    ok(!/التفسير/.test(t), 'the tafsir is in the share, which would bury the ayah');
    eq(p.errs, []); await ctx.close(); });

  await test('In English the reference is written in English', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today');
    await p.evaluate(() => localStorage.setItem('hayati-lang', 'en'));
    await p.goto(url + '#explore'); await settle(p, 1600);
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    const t = await p.evaluate(() => exShareText({ id: 'x', type: 'ayah', s: 2, a: 255, b: 255 }));
    ok(/Al-Baqarah 2:255/.test(t), 'the English reference is missing: ' + t);
    eq(p.errs, []); await ctx.close(); });

  await test('The ayah card carries a share control with its own label, next to the mushaf action', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#explore'); await settle(p, 1600);
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    /* open the first ayah item the app offers, the way a person would meet it */
    const id = await p.evaluate(() => { const it = exAll().find(x => x.type === 'ayah'); return it ? it.id : null; });
    ok(id, 'the app offered no ayah item, so this proves nothing');
    await p.evaluate(i => { state.exShow = i; render(); }, id);
    await settle(p, 900);
    const btn = await p.evaluate(() => { const b = document.querySelector('[data-act="ex-share"]'); return b ? { label: b.getAttribute('aria-label'), text: b.textContent.trim(), w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height } : null; });
    ok(btn, 'the ayah card has no share control');
    ok(btn.label && /شارك|Share/.test(btn.label), 'the share control has no accessible label');
    ok(btn.w >= 44 || btn.h >= 44, 'the share control is under the 44px target: ' + btn.w + 'x' + btn.h);
    eq(p.errs, []); await ctx.close(); });

  server.close(); await browser.close(); summary();
})();
