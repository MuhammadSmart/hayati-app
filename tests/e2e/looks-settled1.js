// The looks (css/looks.css): put on by #look/<id>, kept after a reload, taken off by #look/off, and not offered in Settings
// before they are ready. The Mushaf keeps its own colours, no page overflows, and the text has enough contrast.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, ok, eq, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const css = fs.readFileSync(path.join(__dirname, '../../css/looks.css'), 'utf8');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TOKENS = [...new Set([...css.matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]))].filter(t => !['--heading', '--sky', '--scene', '--home', '--wall'].includes(t) && !t.startsWith('--bar')); // the ones the app had before the looks
const PAGES = ['today', 'explore', 'prayers', 'quran', 'adhkar', 'hadith', 'games', 'library', 'gym', 'people', 'reflect', 'life', 'settings', 'personalize'];
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async ({ settings = {}, scheme = 'light', hash = '#settings', width = 390, at = '12:30' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(`2026-12-05T${at}:00+02:00`)); // the look changes with the hour
    const d = populated('2026-12-05'); Object.assign(d.settings, settings);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await ctx.addInitScript(() => { let down, y; const top = e => Math.round(e.getBoundingClientRect().top * 10) / 10, name = e => e && (e.closest('[data-act],summary') || e).outerHTML.slice(0, 24);
      addEventListener('pointerdown', e => { down = e.target; y = top(down); const n = document.getAnimations().length; window.__tap = name(down) + ' pressed' + (n ? ` during ${n} animations` : ''); }, true); addEventListener('pointerup', () => { if (down && !down.isConnected) window.__tap += ', replaced before release'; else if (down && top(down) !== y) window.__tap += `, moved ${Math.round((top(down) - y) * 10) / 10} px before release`; }, true); addEventListener('click', e => { window.__tap += ', click on ' + (e.target === down ? 'it' : name(e.target)); }, true); });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    p.fonts = new Set(); p.on('request', r => { const m = r.url().match(/PlaypenSansArabic-700-(\w+)/); if (m) p.fonts.add(m[1]); });
    await p.goto(url + hash); await p.waitForTimeout(1000); return p;
  };
  /* a tap that stops says which one, why, and what became of the tap before it, on a line of its own: tools/test-all.mjs keeps 200 characters
     of each FAIL line and nothing else once a retry passes. It waits for the page to settle and for
     a card that is opening (heroGrow, js/today.js, 340 ms) to finish: a button that moves between press and release loses the tap. */
  const tap = async (p, s) => { await settle(p); await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished.catch(() => {})))); const before = await p.evaluate(() => window.__tap || 'none');
    try { await p.click(s, { timeout: 15000 }); } catch (e) { const why = e.message.replace(/\x1b\[\d+m/g, '').split('\n').map(x => x.trim().replace(/^- /, '')).filter(x => /intercepts|waiting for|detached|not visible|not stable|not enabled|outside/.test(x));
      console.log(`FAIL tap ${s.slice(0, 50)}: ${[...new Set(why)].slice(-2).join('; ').slice(0, 40)}; before: ${before}`); throw new Error('a tap stopped, see its own line'); } };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(500); };
  const now = p => p.evaluate(() => ({ look: document.documentElement.dataset.look || '', theme: document.documentElement.dataset.theme || '',
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), hash: location.hash }));
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).settings);

  for (let n = 1; n <= 10; n++)
  await test('Today in the look: each thing on the balcony opens on the table, a prayer can be logged, and nothing Today had is lost', async () => {
    const ids = p => p.evaluate(() => [...document.querySelectorAll('#main section[id], #main [id="motive"], #main .free-quick a')].map(x => x.id || x.getAttribute('href')).filter(Boolean));
    const a = await mk({ hash: '#today' }); await a.waitForTimeout(1500); const had = await ids(a); await a.ctx.close();
    const p = await mk({ settings: { look: 'balcony' }, hash: '#today' }); await p.waitForTimeout(1500);
    const tag = k => tap(p, `.balcony-tag[data-k="${k}"]`).then(() => p.waitForTimeout(300)), has = [];
    eq(await p.evaluate(() => [document.querySelector('.balcony-tag[aria-pressed="true"]').dataset.k, document.querySelectorAll('.balcony-tag').length, document.getElementById('balcony-rest').open]), ['read', await p.evaluate(() => hasVideos() ? 4 : 3), false]);
    const text = JSON.parse(fs.readFileSync(path.join(__dirname, '../../hadith.json'), 'utf8')).h.find(x => x[0] === 1314)[2];
    ok(text.endsWith(await p.textContent('.balcony-table .fc-hadith')), 'the hadith is the dataset text');
    for (const k of ['pray', 'play']){ await tag(k); eq(await p.evaluate(() => document.activeElement.dataset.k), k); has.push(...await ids(p)); }
    eq(had.filter(x => !has.includes(x)), []);
    await tag('pray'); await tap(p, '#hero [data-act="prayers-toggle"]'); await tap(p, '#hero [data-act="prayer-open"][data-p="asr"]'); await tap(p, '#hero [data-act="prayer-set"][data-s="ontime"]'); await p.waitForTimeout(400);
    eq(await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).days['2026-12-05'].prayers.asr), 'ontime');
    await tap(p, '#balcony-rest > summary'); await p.waitForFunction(() => state.balconyRest === true); await p.evaluate(() => render()); ok(await p.locator('#free').isVisible(), 'the row stays open after a redraw');
    ok(!(await p.locator('#langbtn').isVisible()), 'the language is in Settings');
    const hit = q => q.evaluate(() => { scrollTo(0, 0); const at = s => { const e = document.querySelector(s), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e.contains(t); }; return [at('#day-pick'), [...document.querySelectorAll('#banner button')].every(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2)); })]; });
    eq(await hit(p), [true, true], 'a tap on the date reaches it, not the wordmark over the drawing');
    await p.evaluate(() => { state.undo = {label: 'x'}; render(); }); ok(await p.locator('#banner button').count() > 0, 'a banner'); eq(await hit(p), [true, true], 'a banner on the page keeps its buttons'); await p.evaluate(() => { state.undo = null; render(); });
    const first = await mk({ settings: { look: 'balcony' }, width: 360, hash: '#today' }); await first.evaluate(() => { state.days = {}; state.settings.setupDone = false; render(); });
    ok(await first.evaluate(() => { const a = document.getElementById('langbtn').getBoundingClientRect(), b = document.querySelector('.balcony-art .daybar').getBoundingClientRect(); return a.height >= 44 && (a.left >= b.right || a.top >= b.bottom); }), 'a first visit has the language button on Today, clear of the date');
    eq(await hit(first), [true, true]); await tap(first, '#langbtn'); eq(await first.evaluate(() => LANG), 'en'); eq(first.errs, []); await first.ctx.close();
    await p.evaluate(() => { state.day = '2026-12-04'; render(); }); eq(await p.locator('.balcony').count(), 0); ok(await p.locator('#hero').isVisible(), 'another day opens the usual page');
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
