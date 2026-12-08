// Real browser screenshots of the Batch C prototypes.
// node docs/quran-journey/c-design/tools/shot.js <outDir> "<query>@<W>x<H>[:full][:name]" ...  [--axe] [--quality=80]
//   <query> is the prototype's URL query, e.g. c=A&s=wird&f=multi&t=dark&l=ar   (bar=0 is added: the prototype bar is hidden)
// It waits for the prototype's render, the fonts (document.fonts.ready and a loaded IBM Plex Sans Arabic face) and quran.json,
// then saves a JPEG. It prints page errors, horizontal overflow, controls smaller than 44 px and, with --axe, axe-core's
// serious and critical violations. Clock fixed to the fixture day (2026-12-08, Cairo).
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const { serve, launch } = require(path.join(ROOT, 'tests/e2e/lib'));
(async () => {
  const args = process.argv.slice(2), out = args[0], specs = args.slice(1).filter(a => !a.startsWith('--'));
  const axe = args.includes('--axe'), quality = +((args.find(a => a.startsWith('--quality=')) || '=80').split('=')[1]);
  fs.mkdirSync(out, { recursive: true });
  const browser = await launch(); const { server, url } = await serve(0, ROOT);
  const axeSrc = axe ? fs.readFileSync(path.join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8') : null;
  for (const spec of specs) {
    const [q, rest] = spec.split('@'); const [wh, ...flags] = (rest || '390x844').split(':');
    const [w, h] = wh.split('x').map(Number), full = flags.includes('full'), named = flags.find(f => f.startsWith('name='));
    const p = new URLSearchParams(q); p.set('bar', '0');
    const scheme = p.get('t') === 'dark' ? 'dark' : 'light';
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, timezoneId: 'Africa/Cairo', locale: p.get('l') === 'en' ? 'en-GB' : 'ar-EG', reducedMotion: 'reduce' });
    await ctx.clock.setFixedTime(new Date('2026-12-08T07:30:00Z'));
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url().replace(url, '/')); });
    await page.goto(url + 'docs/quran-journey/c-design/index.html?' + p.toString());
    await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 });
    await page.evaluate(async () => { await document.fonts.ready; await document.fonts.load('16px "IBM Plex Sans Arabic"', 'بسم'); await document.fonts.load('24px "Amiri Quran"', 'بسم'); await document.fonts.load('24px Amiri', 'بسم'); await document.fonts.ready; });
    if (flags.includes('act')) {} // reserved
    const pre = flags.find(f => f.startsWith('click='));
    if (pre) for (const sel of decodeURIComponent(pre.slice(6)).split('|')) { await page.click(sel); await page.waitForTimeout(150); }
    await page.waitForTimeout(250);
    const name = (named ? named.slice(5) : [p.get('c'), p.get('s'), p.get('f'), p.get('l'), p.get('t'), w].filter(Boolean).join('-')) + '.jpg';
    await page.screenshot({ path: path.join(out, name), fullPage: full, type: 'jpeg', quality });
    const facts = await page.evaluate(() => {
      const de = document.documentElement, over = de.scrollWidth > de.clientWidth + 1;
      const small = [...document.querySelectorAll('#app button, #app a[href], #app [role=button], #app input, #app select, #app [tabindex="0"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.qs-side,.qs-bnav,.qs-top'); })
        .slice(0, 6).map(e => `${e.tagName.toLowerCase()}${e.dataset.act ? '[' + e.dataset.act + ']' : ''}${e.dataset.go ? '[go=' + e.dataset.go + ']' : ''} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
      return { over, sw: de.scrollWidth, height: de.scrollHeight, small };
    });
    let ax = '';
    if (axe) { await page.addScriptTag({ content: axeSrc }); const r = await page.evaluate(async () => (await axe.run('#app', { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}(${v.nodes.length}): ${v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')}`)); ax = r.length ? ' AXE ' + r.join(' ; ') : ' axe ok'; }
    console.log(`${name} h=${facts.height}${facts.over ? ' OVERFLOW ' + facts.sw : ''}${facts.small.length ? ' SMALL ' + facts.small.join(', ') : ''}${errs.length ? ' ERR ' + errs.slice(0, 2).join(' | ') : ''}${ax}`);
    await ctx.close();
  }
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
