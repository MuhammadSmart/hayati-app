// «أكمل القراءة» means reading, so it must open the reader. The Now suggestion on Today (js/context-engine.js, id
// "quran-left") carried `action: {type: "record", form: "quran"}`, and js/today.js's now-go turns a record action into
// openRecord("quran") — so the CTA opened the quick-record sheet («صفحات قرأتها الآن», 1/2/4/5/10, حفظ) instead of the
// Mushaf. The owner hit it on his phone, 2026-12-13.
//
// What these tests hold down:
//   - the Now card's CTA is «أكمل القراءة» and it lands on #mushaf, with no sheet open;
//   - it opens at the remembered page, not page 1;
//   - recording pages keeps its own door on the Record tab, so the fix removed no way to record;
//   - the other doors that open the reader still open it.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light' });
    await ctx.clock.setFixedTime(new Date('2026-12-13T11:10:00Z')); // 13:10 in Cairo, after Dhuhr
    const d = populated('2026-12-13');
    d.days['2026-12-13'].quran = { read: 0, rev: 0, newA: 0 }; // his state: 0 of 4 read
    d.settings.quranGoal = 4;
    Object.assign(d.settings, extra.settings || {});
    if (extra.lang) d.settings.lang = extra.lang;
    await ctx.addInitScript(a => { localStorage.setItem('hayati-v1', a.d); localStorage.setItem('hayati-lang', a.lang); }, { d: JSON.stringify(d), lang: extra.lang || 'ar' });
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    return p;
  };
  const nowCard = () => { const n = document.getElementById('now'); if (!n) return null;
    const b = n.querySelector('[data-act="now-go"]');
    return { title: n.querySelector('.now-t') ? n.querySelector('.now-t').textContent.trim() : '', cta: b ? b.textContent.trim() : '', id: b ? b.dataset.id : null }; };

  await test('«أكمل القراءة» on Today opens the Mushaf, not the record sheet', async () => {
    const p = await mk();
    await p.goto(url + '#today'); await settle(p, 1800);
    const card = await p.evaluate(nowCard);
    ok(card, 'the Now card is on Today');
    eq(card.id, 'quran-left', 'it is the Quran suggestion');
    eq(card.cta, 'أكمل القراءة', 'its call to action says continue reading');
    await p.evaluate(() => document.querySelector('#now [data-act="now-go"]').click()); await settle(p, 1200);
    const r = await p.evaluate(() => ({ hash: location.hash, view: state.view, sheet: !!document.querySelector('#sheet-bg.open'),
      reader: !!document.querySelector('[data-act="m-read"]') || !!document.querySelector('.mpage'),
      sheetText: document.querySelector('#sheet-bg.open') ? document.querySelector('#sheet-bg').textContent.slice(0, 40) : '' }));
    eq(r.hash, '#mushaf', 'it goes to the Mushaf');
    eq(r.view, 'mushaf', 'and the reader is the screen');
    ok(!r.sheet, 'no record sheet opens: ' + r.sheetText);
    ok(r.reader, 'the reader itself is on screen');
    eq(p.errs, []); await p.ctx.close(); });

  await test('and it opens at the remembered page, not page 1', async () => {
    const p = await mk({ settings: { readingPage: 42 } });
    await p.goto(url + '#today'); await settle(p, 1800);
    await p.evaluate(() => document.querySelector('#now [data-act="now-go"]').click()); await settle(p, 1400);
    const r = await p.evaluate(() => ({ page: state.mushafPage, remembered: S().readingPage, hash: location.hash,
      bar: (document.querySelector('.mpn, .mpage-bar, .mp-bar') || {}).textContent || '' }));
    eq(r.page, 42, 'the reader opened at the remembered page');
    eq(r.remembered, 42, 'and did not move the remembered page');
    eq(r.hash, '#mushaf', 'the route is plain #mushaf');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the English call to action opens the reader too', async () => {
    const p = await mk({ lang: 'en' });
    await p.goto(url + '#today'); await settle(p, 1800);
    const card = await p.evaluate(nowCard);
    ok(card, 'the Now card is on Today');
    eq(card.id, 'quran-left', 'it is the Quran suggestion');
    eq(card.cta, 'Continue reading', 'the English CTA says continue reading');
    await p.evaluate(() => document.querySelector('#now [data-act="now-go"]').click()); await settle(p, 1200);
    const r = await p.evaluate(() => ({ hash: location.hash, view: state.view, sheet: !!document.querySelector('#sheet-bg.open'),
      reader: !!document.querySelector('[data-act="m-read"]') || !!document.querySelector('.mpage') }));
    eq(r.hash, '#mushaf', 'it goes to the Mushaf');
    eq(r.view, 'mushaf', 'and the reader is the screen');
    ok(!r.sheet, 'no record sheet opens');
    ok(r.reader, 'the reader itself is on screen');
    eq(p.errs, []); await p.ctx.close(); });

  await test('recording pages keeps its own door on the Record tab', async () => {
    const p = await mk();
    await p.goto(url + '#today'); await settle(p, 1500);
    /* the bottom bar's تسجيل button is the sheet's door (js/shell.js bnav "add" -> openSheet("add") -> openRecord()) */
    await p.evaluate(() => document.querySelector('[data-act="bnav"][data-id="add"]').click()); await settle(p, 900);
    await p.evaluate(() => { const b = document.querySelector('[data-act="rec-type"][data-t="quran"]'); if (b) b.click(); }); await settle(p, 900);
    const r = await p.evaluate(() => ({ sheet: !!document.querySelector('#sheet-bg.open'), form: !!document.querySelector('#sheet-bg form[data-type="quran"]'), text: document.querySelector('#sheet-bg').textContent }));
    ok(r.sheet, 'the record sheet opens from its own door');
    ok(r.form, 'and it is the pages sheet (the quran record form)');
    ok(r.text.includes('صفحات قريتها دلوقتي'), 'and it shows the pages label');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the other doors that open the reader still open it, at the remembered page', async () => {
    const p = await mk({ settings: { readingPage: 42 } });
    await p.goto(url + '#life'); await settle(p, 1500);
    await p.evaluate(() => { const a = [...document.querySelectorAll('.life-row')].find(x => x.textContent.trim() === 'المصحف'); a.click(); }); await settle(p, 1200);
    const r = await p.evaluate(() => ({ hash: location.hash, view: state.view, page: state.mushafPage, remembered: S().readingPage }));
    eq(r.hash, '#mushaf', 'My Life’s المصحف row opens the reader');
    eq(r.view, 'mushaf', 'and it is the screen');
    eq(r.page, 42, 'at the remembered page, not page 1');
    eq(r.remembered, 42, 'and it does not move the remembered page');
    eq(p.errs, []); await p.ctx.close(); });

  summary();
  await browser.close(); server.close();
})();
