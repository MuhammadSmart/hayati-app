// Pre-existing accessibility items from the rebrand QA audit (PR #161): focus ring on the two date fields, text contrast
// on the clips length chip and Reflect's future days, tap targets of at least 24px, buttons named for what they do, and
// no layout jump on the clips catalog while its thumbnails load. Synthetic data only (tests/fixtures/populated.js).
const fs = require('fs'), path = require('path');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PNG = fs.readFileSync(path.join(__dirname, '../../icons/icon-512.png')); // a frame wider than 320, so the tile keeps it
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (route, { lang = 'ar', scheme = 'light' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    const d = populated('2026-12-06'); d.settings.lang = lang; d.settings.khatmaTarget = '2027-01-20';
    d.settings.explore = { interests: ['islam', 'science', 'video'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    // thumbnails arrive late and one by one, as they do on a phone
    await ctx.route(/i\.ytimg\.com/, async r => { await new Promise(z => setTimeout(z, 300 + Math.random() * 900)); r.fulfill({ contentType: 'image/png', body: PNG }); });
    await ctx.route(/youtube/, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
    const p = await ctx.newPage(); p.ctx = ctx;
    await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(url + '#' + route); await p.waitForTimeout(1500);
    return p;
  };
  const axeOn = async (p, include, rules) => { await p.evaluate(axeSrc);
    return p.evaluate(async ([inc, r]) => (await axe.run({ include: inc }, { runOnly: { type: 'rule', values: r } })).violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')), [include, rules]); };

  for (const scheme of ['light', 'dark']) {
    await test(`${scheme}: the two date fields draw a focus ring on their visible wrapper when focused from the keyboard`, async () => {
      for (const [route, id] of [['today', '#day-pick'], ['quran', '#k-target']]) {
        const p = await open(route, { scheme });
        const ring = () => p.evaluate(sel => { const w = document.querySelector(sel).closest('.dpick'), cs = getComputedStyle(w);
          return { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor, focus: getComputedStyle(document.documentElement).getPropertyValue('--focus').trim() }; }, id);
        eq((await ring()).style, 'none', `${route}: no ring before focus`);
        await p.keyboard.press('Tab'); await p.focus(id);
        const r = await ring(); eq([r.style, r.width], ['solid', '2px'], `${route}: ${id} focused`);
        const hex = '#' + r.color.match(/\d+/g).slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
        eq(hex, r.focus.toUpperCase(), `${route}: the ring is the --focus token`);
        await p.ctx.close();
      }
    });

    await test(`${scheme}: the clips length count and Reflect's future days meet 4.5:1`, async () => {
      let p = await open('clips', { scheme }); await p.waitForSelector('[data-clips-total]', { timeout: 15000 });
      ok(await p.$('.ex-chip[aria-pressed="true"] .muted'), 'the count is on the pressed chip');
      eq(await axeOn(p, ['.ex-chips'], ['color-contrast']), [], 'clips chips'); await p.ctx.close();
      p = await open('reflect', { scheme });
      ok((await p.$$('.wkday.fut .d')).length > 0, 'there are future days this week');
      eq(await axeOn(p, ['.wkdays'], ['color-contrast']), [], 'reflect week'); await p.ctx.close();
    });
  }

  await test('tap targets the audit listed are at least 24px each way, and the task box still looks 22px', async () => {
    for (const lang of ['ar', 'en']) {
      const p = await open('work', { lang });
      const sizes = await p.evaluate(() => ['.item > button.check', '#wk-hours-none', '.pr-foot > a'].map(s => { const e = s === '#wk-hours-none' ? document.querySelector(s).closest('label') : document.querySelector(s); if (!e) return [s, 0, 0];
        const r = e.getBoundingClientRect(); return [s, Math.round(r.width), Math.round(r.height)]; }));
      for (const [s, w, h] of sizes) ok(w >= 24 && h >= 24, `${lang} work ${s}: ${w}x${h}`);
      const box = await p.evaluate(() => { const e = document.querySelector('.item > button.check'), cs = getComputedStyle(e);
        return [e.getBoundingClientRect().width - 2 * parseFloat(cs.borderLeftWidth), cs.boxShadow.includes('inset')]; });
      eq(box, [22, true], 'the drawn box is 22px');
      eq(await axeOn(p, ['main'], ['target-size', 'button-name']), [], `${lang} work axe`); await p.ctx.close();
      const q = await open('reflect', { lang });
      const link = await q.evaluate(() => { const e = document.querySelector('h2 > a.right.small'); const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      ok(link[0] >= 24 && link[1] >= 24, `${lang} reflect heading link ${link}`);
      eq(await axeOn(q, ['main'], ['target-size', 'button-name']), [], `${lang} reflect axe`); await q.ctx.close();
    }
  });

  await test('the clips catalog does not jump while its thumbnails load (CLS under 0.1)', async () => {
    for (const lang of ['ar', 'en']) for (let i = 0; i < 3; i++) {
      const p = await open('clips', { lang }); await p.waitForSelector('[data-clips-total]', { timeout: 15000 }); await p.waitForTimeout(2500);
      const cls = await p.evaluate(() => window.__cls); ok(cls < 0.1, `${lang} run ${i + 1}: CLS ${cls.toFixed(3)}`); await p.ctx.close();
    }
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
