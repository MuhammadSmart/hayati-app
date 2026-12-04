const { serve, launch, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1366, height: 800 }]]) {
    await test(`keyboard: Tab reaches controls on Today (${name}), every focused element shows a focus indicator, no page errors`, async () => {
      const ctx = await browser.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(600);
      const bad = []; let n = 0, last = '';
      for (let i = 0; i < 70; i++) { await p.keyboard.press('Tab');
        const r = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e.closest('.dpick') || e); const vis = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none'; const rc = e.getBoundingClientRect(); return { tag: e.tagName + (e.id ? '#' + e.id : '') + '.' + String(e.className).slice(0, 20), vis, w: rc.width, h: rc.height }; });
        if (!r) continue; n++; if (!r.vis) bad.push(r.tag); }
      ok(n > 15, 'reached ' + n + ' controls'); eq(bad, [], 'no visible focus indicator on: ' + bad.join(', ')); eq(errs, []); await ctx.close(); });
  }
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
