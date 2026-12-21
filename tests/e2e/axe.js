// Runs axe-core on key routes (phone, light, dark and the radio look). Prints violations; exit 1 on critical/serious unless AXE_REPORT_ONLY=1.
// today@sun: Today with the clock fixed between Fajr and sunrise (Cairo), so the sunrise row carries the "next" chip on every run.
const { serve, launch } = require('./lib'); const fs = require('fs'); const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => { const { server, url } = await serve(); const b = await launch(); const out = {}; let bad = 0;
  for (const scheme of ['light', 'dark', 'radio']) for (const r of ['today', 'prayers', 'quran', 'gym', 'work', 'people', 'reflect', 'adhkar', 'pause', 'explore', 'learn', 'library', 'watch', 'games', 'today@sun']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme === 'dark' ? 'dark' : 'light', timezoneId: 'Africa/Cairo' });
    /* radio: the radio look (Settings › شكل التطبيق) on an otherwise empty app */
    if (scheme === 'radio') await c.addInitScript(() => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify({ schemaVersion: 1, settings: { lang: 'ar', setupDone: true, look: 'radio' } })); });
    const p = await c.newPage(); if (r === 'today@sun') await p.clock.setFixedTime(new Date('2026-12-08T03:47:00Z')); await p.goto(url + '#' + r.split('@')[0]); await p.waitForTimeout(500); await p.evaluate(axeSrc);
    const res = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0].target.join(' ').slice(0, 80) })));
    out[scheme + ':' + r] = res; res.forEach(v => { if (v.impact === 'critical' || v.impact === 'serious') bad += v.nodes; }); await c.close(); }
  fs.writeFileSync(require('path').join(require('os').tmpdir(), 'hayati-axe-result.json'), JSON.stringify(out, null, 1)); const agg = {}; for (const [k, v] of Object.entries(out)) for (const x of v) { const a = agg[x.id] || (agg[x.id] = { impact: x.impact, nodes: 0, where: new Set(), sample: x.sample }); a.nodes += x.nodes; a.where.add(k); }
  for (const [id, a] of Object.entries(agg)) console.log(a.impact, id, 'nodes', a.nodes, 'screens', a.where.size, 'e.g.', a.sample); console.log('critical+serious nodes:', bad);
  await b.close(); server.close(); process.exit(bad && !process.env.AXE_REPORT_ONLY ? 1 : 0); })();
