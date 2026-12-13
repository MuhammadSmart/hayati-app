// SCRATCH probe (not for main): lists button-name, target-size, color-contrast and link-name nodes, and the clips CLS sources.
const { serve, launch } = require('./lib'); const fs = require('fs'); const path = require('path');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { populated } = require('../fixtures/populated');
const PNG = fs.readFileSync(path.join(__dirname, '../../icons/icon-512.png'));
const ROUTES = ['today', 'clips', 'prayers', 'quran', 'gym', 'work', 'people', 'reflect', 'adhkar', 'deen-courses', 'work-courses', 'pause', 'feed', 'explore', 'learn', 'library', 'watch', 'games', 'life', 'hadith', 'settings', 'mushaf'];
(async () => { const { server, url } = await serve(); const b = await launch();
  const mk = async (lang, scheme, w = 390) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await c.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    const d = populated('2026-12-06'); d.settings.lang = lang; d.settings.explore = { interests: ['islam', 'science', 'video'] }; d.settings.khatmaTarget = '2027-01-20';
    await c.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await c.route(/i\.ytimg\.com/, async r => { await new Promise(z => setTimeout(z, 400 + Math.random() * 600)); r.fulfill({ contentType: 'image/png', body: PNG }); });
    await c.route(/youtube/, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>p</title>' }));
    return c; };
  for (const lang of ['ar', 'en']) for (const scheme of ['light', 'dark']) for (const r of ROUTES) {
    const c = await mk(lang, scheme); const p = await c.newPage(); await p.goto(url + '#' + r); await p.waitForTimeout(1500); await p.evaluate(axeSrc);
    const res = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'rule', values: ['button-name', 'target-size', 'color-contrast', 'link-name'] } })).violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ t: n.target.join(' '), h: n.html.slice(0, 200), m: (n.any.concat(n.all, n.none)[0] || {}).message })) })));
    for (const v of res) for (const n of v.nodes) console.log('AXE', lang, scheme, r, v.id, '|', n.t, '|', n.h.replace(/\s+/g, ' '), '|', (n.m || '').slice(0, 160));
    await c.close(); }
  // element sizes and outline
  for (const lang of ['ar', 'en']) { const c = await mk(lang, 'light'); const p = await c.newPage();
    for (const [r, sel] of [['today', '.pr-foot > a'], ['today', '.item > button.check'], ['work', '.item > button.check'], ['work', '#wk-hours-none'], ['reflect', 'h2 > a.right.small'], ['pause', 'h2 > a.right.small'], ['today', '#day-pick'], ['quran', '#k-target']]) {
      await p.goto(url + '#' + r); await p.waitForTimeout(1200);
      const info = await p.evaluate(s => [...document.querySelectorAll(s)].slice(0, 3).map(e => { const b = e.getBoundingClientRect(); return `${Math.round(b.width)}x${Math.round(b.height)} ${e.outerHTML.slice(0, 120)}`; }), sel);
      console.log('SIZE', lang, r, sel, JSON.stringify(info)); }
    await c.close(); }
  // CLS on clips with thumbnails arriving late
  for (const lang of ['ar', 'en']) for (const r of ['clips', 'feed', 'explore', 'pause']) { const c = await mk(lang, 'light'); const p = await c.newPage();
    await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__ls.push({ v: e.value, t: Math.round(e.startTime), s: (e.sources || []).map(s => { const n = s.node; return n && n.nodeType === 1 ? (n.tagName + '.' + n.className).slice(0, 60) + ' ' + JSON.stringify([s.previousRect.y, s.currentRect.y, s.previousRect.height, s.currentRect.height].map(Math.round)) : String(n && n.nodeName); }) }); })).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(url + '#' + r); await p.waitForTimeout(4000);
    const ls = await p.evaluate(() => window.__ls); console.log('CLS', lang, r, ls.reduce((a, e) => a + e.v, 0).toFixed(3)); ls.slice(0, 12).forEach(e => console.log('  LS', e.v.toFixed(3), e.t, e.s.join(' ; ')));
    await c.close(); }
  await b.close(); server.close(); process.exit(1); })();
