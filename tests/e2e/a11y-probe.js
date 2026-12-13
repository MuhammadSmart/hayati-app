// scratch: screenshots for a visual check, printed as base64 (not for merge)
const { serve, launch } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const shots = [
    ['today', '#day-pick', '.dpick', true], ['quran', '#k-target', '.dpick', true], ['work', null, '.item', false], ['work', null, '.wh', false],
    ['work', null, '.pr-foot', false], ['reflect', null, '.wkdays', false], ['reflect', null, 'h2:has(> a.right.small)', false], ['clips', null, '.ex-chips', false]];
  for (const w of [390, 320]) for (const lang of ['ar', 'en']) for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block', deviceScaleFactor: 1 });
    await ctx.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    const d = populated('2026-12-06'); d.settings.lang = lang; d.settings.khatmaTarget = '2027-01-20'; d.settings.explore = { interests: ['islam', 'science', 'video'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await ctx.route(/ytimg|youtube/, r => r.abort());
    const p = await ctx.newPage(); let cur = '';
    for (const [route, focus, sel] of shots) {
      if (route !== cur) { await p.goto(url + '#' + route); await p.waitForTimeout(1500); cur = route; }
      if (focus) { await p.keyboard.press('Tab'); await p.focus(focus); }
      const el = focus ? await p.$(focus + '') : await p.$(sel);
      const box = el && await p.evaluate((e, s) => { const t = s ? e.closest(s) || e : e; const r = t.getBoundingClientRect(); const pr = t.parentElement.getBoundingClientRect(); return [0, Math.max(0, r.y - 20), innerWidth, Math.min(r.height + 40, 260)]; }, el, focus ? sel : null);
      if (!box) { console.log('SHOT', w, lang, scheme, route, sel, 'MISSING'); continue; }
      if (focus) await p.evaluate(b => scrollTo(0, 0), box);
      const buf = await p.screenshot({ type: 'jpeg', quality: 60, clip: { x: box[0], y: box[1], width: box[2], height: box[3] } });
      console.log('SHOT', w, lang, scheme, route, sel.replace(/\s/g, '_'), buf.toString('base64'));
      if (focus) await p.evaluate(() => document.activeElement.blur());
    }
    await ctx.close();
  }
  await browser.close(); server.close(); console.log('\n0 passed, 1 failed'); process.exit(1);
})();
