// The looks (css/looks.css): put on by #look/<id>, kept after a reload, taken off by #look/off, and not offered in Settings
// before they are ready. The Mushaf keeps its own colours, no page overflows, and the text has enough contrast.
const fs = require('fs'), path = require('path');
const { serve, launch, test, ok, eq, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const css = fs.readFileSync(path.join(__dirname, '../../css/looks.css'), 'utf8');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TOKENS = [...new Set([...css.matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]))].filter(t => t !== '--heading');
const PAGES = ['today', 'explore', 'prayers', 'quran', 'adhkar', 'hadith', 'games', 'library', 'gym', 'people', 'reflect', 'life', 'settings', 'personalize'];
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async ({ settings = {}, scheme = 'light', hash = '#settings', width = 390 } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    const d = populated('2026-12-05'); Object.assign(d.settings, settings);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    await p.goto(url + hash); await p.waitForTimeout(1000); return p;
  };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(500); };
  const now = p => p.evaluate(() => ({ look: document.documentElement.dataset.look || '', theme: document.documentElement.dataset.theme || '',
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), hash: location.hash }));
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).settings);

  await test('#look/balcony puts the look on, keeps every other setting and stays after a reload; #look/off takes it off', async () => {
    const p = await mk({ hash: '#look/balcony' });
    eq(await now(p), { look: 'balcony', theme: '', accent: '#B3125E', hash: '#settings' });
    const s = await stored(p); eq([s.look, s.quranGoal, s.gymGoal, s.setupDone], ['balcony', 4, 4, true]);
    await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body);
    eq(await p.evaluate(() => document.documentElement.dataset.look), 'balcony'); // before the app's scripts have run
    await p.waitForTimeout(1000); eq((await now(p)).look, 'balcony');
    await p.click('a[href="#look/off"]'); await p.waitForTimeout(500);
    eq(await now(p), { look: '', theme: '', accent: '#173C43', hash: '#settings' });
    eq((await stored(p)).look, null); eq(await p.evaluate(() => localStorage.getItem('hayati-look')), null);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Without the link nothing changes: no look is on and Settings does not name one; an unknown look is ignored', async () => {
    for (const settings of [{}, { look: 'constructor' }, { look: 'radio' }]){
      const p = await mk({ settings }); eq((await now(p)).look, '');
      eq(await p.$$eval('[data-act="app-look"]', bs => bs.map(b => b.dataset.v)), ['auto', 'light', 'dark']);
      eq(await p.locator('text=البلكونة').count(), 0); eq(p.errs, []); await p.ctx.close(); } });

  await test('The look follows the device at night; a fixed light or dark and the night button keep the look', async () => {
    const p = await mk({ settings: { look: 'balcony' }, scheme: 'dark' });
    eq((await now(p)).accent, '#FFB84D');
    await p.click('[data-act="app-look"][data-v="light"]'); await p.waitForTimeout(300);
    eq(await now(p), { look: 'balcony', theme: 'light', accent: '#B3125E', hash: '#settings' });
    await p.evaluate(() => ACT['m-night']()); await p.waitForTimeout(300);
    eq(await now(p), { look: 'balcony', theme: 'dark', accent: '#FFB84D', hash: '#settings' });
    eq(p.errs, []); await p.ctx.close(); });

  await test('The Mushaf page and its sheets have the same colours with and without the look, day and night', async () => {
    for (const scheme of ['light', 'dark']){
      const p = await mk({ hash: '#mushaf', scheme });
      const read = () => p.evaluate(ts => { const out = {}; for (const [k, el] of [['page', document.getElementById('main')], ['sheet', document.querySelector('.sheet.asheet')]]){
        const c = getComputedStyle(el); out[k] = [...ts.map(t => c.getPropertyValue(t).trim()), c.fontFamily, c.color]; } return out; }, TOKENS);
      await p.evaluate(() => openAyaSheet(1, 1)); await p.waitForSelector('.sheet.asheet'); const before = await read();
      await p.evaluate(() => { document.documentElement.dataset.look = 'balcony'; }); eq(await read(), before);
      await p.ctx.close(); } });

  await test('An Arabic page loads only the Arabic heading font; English loads the Latin one', async () => {
    for (const [lang, want] of [['ar', ['arabic']], ['en', ['latin']]]){
      const p = await mk({ settings: { look: 'balcony', lang }, hash: '#prayers' }); await p.waitForTimeout(1500);
      const got = await p.evaluate(async () => { await document.fonts.ready; return performance.getEntriesByType('resource').map(r => (r.name.match(/PlaypenSansArabic-700-(\w+)/) || [])[1]).filter(Boolean); });
      eq([...new Set(got)].filter(x => x === want[0] || lang === 'ar'), want); await p.ctx.close(); } });

  await test('No page is wider than a 360 px phone in the look, in Arabic and in English', async () => {
    for (const lang of ['ar', 'en']){ const p = await mk({ settings: { look: 'balcony', lang }, hash: '#today', width: 360 }); await p.waitForTimeout(1500);
      for (const r of PAGES){ await go(p, '#' + r); const w = await p.evaluate(() => document.documentElement.scrollWidth); ok(w <= 360, `${lang} #${r} is ${w} px wide`); }
      eq(p.errs, []); await p.ctx.close(); } });

  await test('Every page in the look has no serious accessibility fault, contrast included, day and night', async () => {
    const bad = [];
    for (const scheme of ['light', 'dark']){ const p = await mk({ settings: { look: 'balcony' }, scheme, hash: '#today' }); await p.evaluate(axeSrc);
      for (const r of PAGES){ await go(p, '#' + r);
        for (const v of await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical')
          .map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ') + ' ' + ((n.any[0] || {}).message || '').slice(0, 150)).join(' | ')))) bad.push(`${scheme} #${r}: ${v}`); }
      await p.ctx.close(); }
    eq(bad, []); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
