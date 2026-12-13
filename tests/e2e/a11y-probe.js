// SCRATCH probe 3 (not for main): what moves on #clips, and when.
const { serve, launch } = require('./lib'); const fs = require('fs'); const path = require('path');
const { populated } = require('../fixtures/populated');
const PNG = fs.readFileSync(path.join(__dirname, '../../icons/icon-512.png'));
(async () => { const { server, url } = await serve(); const b = await launch();
  for (let i = 0; i < 4; i++) for (const lang of ['ar', 'en']) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await c.clock.setFixedTime(new Date('2026-12-05T09:00:00Z'));
    const d = populated('2026-12-05'); d.settings.lang = lang; d.settings.explore = { interests: ['islam', 'science', 'video'] };
    await c.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await c.route(/i\.ytimg\.com/, async r => { await new Promise(z => setTimeout(z, 300 + Math.random() * 900)); r.fulfill({ contentType: 'image/png', body: PNG }); });
    const p = await c.newPage();
    await p.addInitScript(() => { const L = window.__log = []; const t = () => Math.round(performance.now());
      const st = () => { const tiles = document.querySelectorAll('.ex-vtile'); const f = tiles[0]; return `tiles=${tiles.length} packed=${[...tiles].filter(x => x.style.gridRowStart).length} first=${f ? Math.round(f.getBoundingClientRect().y) + '/' + Math.round(f.getBoundingClientRect().height) : '-'} fonts=${document.fonts.status} content=${typeof CONTENT !== 'undefined' ? CONTENT.status : '?'} view=${(document.querySelector('main h1') || {}).textContent || ''}`.slice(0, 200); };
      new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput && e.value > 0.002) L.push(`${Math.round(e.startTime)} SHIFT ${e.value.toFixed(3)} ${(e.sources || []).slice(0, 3).map(s => { const n = s.node; return n && n.nodeType === 1 ? (n.tagName + '.' + n.className + '[' + (n.dataset ? Object.keys(n.dataset).join(',') : '') + ']').slice(0, 50) + JSON.stringify([s.previousRect.y, s.currentRect.y, s.previousRect.height, s.currentRect.height].map(Math.round)) : '#'; }).join(' ; ')} || ${st()}`); })).observe({ type: 'layout-shift', buffered: true });
      const hook = () => { if (typeof render === 'function' && !render.__h) { const o = render; window.render = render = function () { L.push(`${t()} render-start ${st()}`); const r = o.apply(this, arguments); L.push(`${t()} render-end ${st()}`); return r; }; render.__h = 1; }
        if (typeof clipPackGrid === 'function' && !clipPackGrid.__h) { const o = clipPackGrid; window.clipPackGrid = clipPackGrid = function () { o.apply(this, arguments); L.push(`${t()} packed ${st()}`); }; clipPackGrid.__h = 1; } };
      document.addEventListener('DOMContentLoaded', hook); window.addEventListener('load', hook);
      document.fonts.addEventListener('loadingdone', () => L.push(`${t()} fonts-done ${st()}`));
      const raf = () => { if (t() < 3000) { const s = st(); if (s !== window.__last) { L.push(`${t()} frame ${s}`); window.__last = s; } requestAnimationFrame(raf); } }; requestAnimationFrame(raf); });
    await p.goto(url + '#clips'); await p.waitForTimeout(4000);
    const log = await p.evaluate(() => window.__log); const tot = log.filter(l => l.includes('SHIFT')).reduce((a, l) => a + +l.split(' ')[2], 0);
    console.log(`RUN ${i} ${lang} CLS~${tot.toFixed(3)}`); if (tot > 0.1 || i === 0) log.forEach(l => console.log('   ' + l));
    await c.close(); }
  await b.close(); server.close(); process.exit(1); })();
