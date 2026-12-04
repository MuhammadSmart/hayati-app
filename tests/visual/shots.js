// Real rendered screenshots: node tests/visual/shots.js <outDir> [route] [profiles] [widths]
// Matrix: empty/populated x mobile/tablet/desktop x ar/en x light/dark, at a fixed Cairo time (13:30) so runs are comparable.
const fs = require('fs'), path = require('path');
const { serve, launch } = require('../e2e/lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const out = process.argv[2] || '/tmp/shots', route = process.argv[3] || 'today';
  const profiles = (process.argv[4] || 'empty,populated').split(','), widths = (process.argv[5] || '390x844,820x1180,1280x800').split(',');
  const langs = (process.env.LANGS || 'ar,en').split(','), schemes = (process.env.SCHEMES || 'light,dark').split(',');
  fs.mkdirSync(out, { recursive: true });
  const browser = await launch(); const { server, url } = await serve();
  const todayKey = new Date(Date.UTC(2026, 11, 4)).toISOString().slice(0, 10);
  for (const prof of profiles) for (const wh of widths) for (const lang of langs) for (const scheme of schemes) {
    const [w, h] = wh.split('x').map(Number);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, timezoneId: 'Africa/Cairo', locale: lang === 'ar' ? 'ar-EG' : 'en-GB' });
    await ctx.clock.setFixedTime(new Date('2026-12-04T11:30:00Z'));
    await ctx.addInitScript(([l, data]) => { try { localStorage.setItem('hayati-lang', l); if (data) { data.settings.lang = l; localStorage.setItem('hayati-v1', JSON.stringify(data)); } } catch (e) {} }, [lang, prof === 'populated' ? populated(todayKey) : null]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(url + '#' + route); await page.waitForTimeout(900);
    const name = `${route}-${prof}-${w}-${lang}-${scheme}.png`;
    await page.screenshot({ path: path.join(out, name), fullPage: true });
    if (errs.length) console.log('ERR', name, errs[0]);
    await ctx.close();
  }
  await browser.close(); server.close(); console.log('done', out);
})();
