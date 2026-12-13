// SCRATCH probe 2 (not for main): full axe incl. experimental, symbol-only names, and clips CLS x3 with packing in rAF.
const { serve, launch } = require('./lib'); const fs = require('fs'); const path = require('path');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { populated } = require('../fixtures/populated');
const PNG = fs.readFileSync(path.join(__dirname, '../../icons/icon-512.png'));
const ROUTES = ['today', 'clips', 'prayers', 'quran', 'gym', 'work', 'people', 'reflect', 'adhkar', 'deen-courses', 'work-courses', 'pause', 'feed', 'explore', 'learn', 'library', 'watch', 'games', 'life', 'hadith', 'settings', 'mushaf', 'help', 'personalize', 'priorities', 'sources'];
(async () => { const { server, url } = await serve(); const b = await launch();
  const mk = async (lang, scheme, w = 390) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await c.clock.setFixedTime(new Date('2026-12-05T09:00:00Z'));
    const d = populated('2026-12-05'); d.settings.lang = lang; d.settings.explore = { interests: ['islam', 'science', 'video'] }; d.settings.khatmaTarget = '2027-01-20';
    d.ygoals = { y1: { id: 'y1', title: 'Read 12 books', metric: 'manual', target: 12, val: 3 } }; d.courses = { c1: { id: 'c1', kind: 'deen', title: 'Seerah', status: 'doing', total: 10, done: 2 } }; d.contacts = { p1: { id: 'p1', name: 'Ali', every: 7 } };
    await c.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await c.route(/i\.ytimg\.com/, async r => { await new Promise(z => setTimeout(z, 400 + Math.random() * 600)); r.fulfill({ contentType: 'image/png', body: PNG }); });
    await c.route(/youtube/, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>p</title>' }));
    return c; };
  const seen = new Set();
  const scan = async (p, tag) => { await p.evaluate(axeSrc);
    const res = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice', 'experimental'] })).violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ t: n.target.join(' '), h: n.html.slice(0, 160) })) })));
    for (const v of res) for (const n of v.nodes) { const k = v.id + n.t; if (seen.has(k)) continue; seen.add(k); console.log('AXE', tag, v.id, '|', n.t, '|', n.h.replace(/\s+/g, ' ')); }
    const sym = await p.evaluate(() => [...document.querySelectorAll('button,a[href],[role=button]')].filter(e => e.offsetParent).map(e => { const lb = e.getAttribute('aria-labelledby'); const n = (e.getAttribute('aria-label') || (lb ? lb.split(' ').map(i => (document.getElementById(i) || {}).textContent || '').join(' ') : '') || e.innerText || e.title || '').trim(); return [n, e.outerHTML.slice(0, 160)]; }).filter(([n]) => !/[\p{L}\p{N}]/u.test(n) || /^[+−-]\d*$/.test(n)));
    for (const [n, h] of sym) { const k = 'SYM' + h; if (seen.has(k)) continue; seen.add(k); console.log('SYM', tag, JSON.stringify(n), '|', h.replace(/\s+/g, ' ')); } };
  for (const lang of ['ar', 'en']) for (const r of ROUTES) { const c = await mk(lang, 'light'); const p = await c.newPage(); await p.goto(url + '#' + r); await p.waitForTimeout(1500); await scan(p, lang + ' ' + r);
    // arm the first delete-like button and scan again
    const armed = await p.evaluate(() => { const e = [...document.querySelectorAll('button[data-act]')].find(x => /del|cancel|clear/.test(x.dataset.act) && x.offsetParent); if (e) { e.click(); return e.dataset.act; } return ''; });
    if (armed) { await p.waitForTimeout(500); await scan(p, lang + ' ' + r + ' armed:' + armed); }
    await c.close(); }
  for (const lang of ['ar', 'en']) { const c = await mk(lang, 'light'); const p = await c.newPage(); await p.goto(url + '#today'); await p.waitForTimeout(1500);
    await p.click('.bnav button[data-id="add"]').catch(e => console.log('noadd', e.message)); await p.waitForTimeout(800); await scan(p, lang + ' today sheet'); await c.close(); }
  for (let i = 0; i < 3; i++) for (const lang of ['ar', 'en']) { const c = await mk(lang, 'light'); const p = await c.newPage();
    await p.addInitScript(() => { window.__ls = []; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__ls.push({ v: e.value, t: Math.round(e.startTime), s: (e.sources || []).map(s => { const n = s.node; return n && n.nodeType === 1 ? (n.tagName + '.' + n.className).slice(0, 40) + ' ' + JSON.stringify([s.previousRect.y, s.currentRect.y, s.previousRect.height, s.currentRect.height].map(Math.round)) : String(n && n.nodeName); }) }); })).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(url + '#clips'); await p.waitForTimeout(4000);
    const ls = await p.evaluate(() => window.__ls); console.log('CLS', i, lang, ls.reduce((a, e) => a + e.v, 0).toFixed(3)); ls.filter(e => e.v > 0.005).forEach(e => console.log('  LS', e.v.toFixed(3), e.t, e.s.slice(0, 4).join(' ; ')));
    await c.close(); }
  await b.close(); server.close(); process.exit(1); })();
