// The app must load its fonts from its own origin and make no request to third-party hosts on first load of Today.
const { serve, launch, test, ok, eq, summary } = require('./lib');
(async () => { const { server, url } = await serve(); const b = await launch();
  await test('fonts load locally and no third-party host is contacted on Today and Prayers', async () => {
    const c = await b.newContext(); const p = await c.newPage(); const hosts = new Set(), fonts = [];
    p.on('request', r => { const u = new URL(r.url()); hosts.add(u.host); if (u.pathname.endsWith('.woff2')) fonts.push(u.pathname); });
    await p.goto(url + '#today'); await p.waitForTimeout(1200); await p.evaluate(() => { location.hash = '#prayers'; }); await p.waitForTimeout(600);
    eq([...hosts], [new URL(url).host]); ok(fonts.length > 0, 'woff2 requested'); const f = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(x => x.status === 'loaded').map(x => x.family); });
    ok(f.some(x => /IBM Plex Sans Arabic/.test(x)), 'IBM Plex loaded: ' + f.join()); await c.close(); });
  await b.close(); server.close(); const s = summary(); console.log(`${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0); })();
