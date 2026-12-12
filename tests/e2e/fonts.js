// The app must load its fonts from its own origin and make no request to third-party hosts on first load of Today.
// The Mushaf view keeps its pre-rebrand font and colours (rebrand PR 1, owner, 12 Dec 2026).
const { serve, launch, test, ok, eq, summary } = require('./lib');
(async () => { const { server, url } = await serve(); const b = await launch();
  await test('fonts load locally and no third-party host is contacted on Today and Prayers', async () => {
    const c = await b.newContext(); const p = await c.newPage(); const hosts = new Set(), fonts = [];
    p.on('request', r => { const u = new URL(r.url()); hosts.add(u.host); if (u.pathname.endsWith('.woff2')) fonts.push(u.pathname); });
    await p.goto(url + '#today'); await p.waitForTimeout(1200); await p.evaluate(() => { location.hash = '#prayers'; }); await p.waitForTimeout(600);
    eq([...hosts], [new URL(url).host]); ok(fonts.length > 0, 'woff2 requested'); const f = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(x => x.status === 'loaded').map(x => x.family); });
    ok(f.some(x => /Readex Pro/.test(x)), 'Readex Pro loaded: ' + f.join()); await c.close(); });
  await test('the Mushaf view keeps its pre-rebrand UI font and colours', async () => {
    const c = await b.newContext(); const p = await c.newPage(); await p.goto(url + '#mushaf'); await p.waitForSelector('.mp-load', { state: 'attached' });
    const m = await p.evaluate(() => { const cs = getComputedStyle(document.getElementById('main'));
      return { font: cs.fontFamily, accent: cs.getPropertyValue('--accent').trim(), load: getComputedStyle(document.querySelector('.mp-load')).color,
        today: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }; });
    ok(/^"IBM Plex Sans Arabic"/.test(m.font), 'Mushaf UI font: ' + m.font); eq(m.accent, '#0F6552'); eq(m.load, 'rgb(244, 238, 221)');
    ok(m.today !== '#0F6552', 'the rest of the app has the new accent: ' + m.today);
    await p.evaluate(() => openAyaSheet(1, 1)); await p.waitForSelector('.sheet.asheet');
    const a = await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('.sheet.asheet')); return { font: cs.fontFamily, accent: cs.getPropertyValue('--accent').trim() }; });
    ok(/^"IBM Plex Sans Arabic"/.test(a.font), 'ayah panel UI font: ' + a.font); eq(a.accent, '#0F6552'); await c.close(); });
  await b.close(); server.close(); const s = summary(); console.log(`${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0); })();
