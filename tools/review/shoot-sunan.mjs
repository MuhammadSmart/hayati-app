// Evidence shots for the sunnah toggles (issue #125): the panel at phone widths, logged and unlogged, both themes.
// Writes PNGs plus a rects JSON the Python step uses to measure the painted colours.
//   node tools/review/shoot-sunan.mjs OUTDIR
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const serve = () => new Promise(res => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1', () => res({ server: s, url: `http://127.0.0.1:${s.address().port}/` }));
});

const out = process.argv[2];
if (!out) { console.error('usage: shoot-sunan.mjs OUTDIR'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const { server, url } = await serve();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const DPR = 1.5; // his phone: 360 CSS px wide, the 540 px screenshot he sent
const cases = [];
for (const width of [320, 360, 390, 900]) for (const theme of ['dark', 'light']) for (const state of ['unlogged', 'logged']) cases.push({ width, theme, state });

const summary = [];
for (const c of cases) {
  const ctx = await browser.newContext({ viewport: { width: c.width, height: 800 }, deviceScaleFactor: DPR, isMobile: c.width < 900, hasTouch: c.width < 900, locale: 'ar-EG', colorScheme: c.theme });
  const page = await ctx.newPage();
  await page.addInitScript(`try{localStorage.setItem('hayati-lang','ar')}catch(e){}`);
  await page.goto(url + '#today');
  await page.waitForTimeout(1200);
  await page.click('#sun-details > summary');
  await page.waitForTimeout(300);
  if (c.state === 'logged') {
    for (const k of ['maghrib', 'fajr']) { await page.click(`[data-act="sunnah"][data-k="${k}"]`); await page.waitForTimeout(250); }
  }
  await page.waitForTimeout(400);
  const hero = await page.locator('#hero').boundingBox();
  const clip = { x: Math.floor(hero.x), y: Math.floor(hero.y), width: Math.ceil(hero.width), height: Math.ceil(hero.height) };
  const name = `sunan-${c.width}-${c.theme}-${c.state}`;
  await page.screenshot({ path: path.join(out, name + '.png'), clip });
  const geo = await page.evaluate(() => {
    const box = document.querySelector('#sun-details .toggles');
    const heroEl = document.querySelector('#hero');
    const card = heroEl.getBoundingClientRect();
    return {
      card: { x: card.x, y: card.y, width: card.width, height: card.height },
      toggles: (({ x, y, width, height }) => ({ x, y, width, height }))(box.getBoundingClientRect()),
      btns: [...box.querySelectorAll('.btn')].map(b => {
        const r = b.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(b);
        const tr = rg.getBoundingClientRect();
        return { label: b.textContent.trim(), on: b.classList.contains('on'), x: r.x, y: r.y, w: r.width, h: r.height, textW: tr.width, scrollW: b.scrollWidth, clientW: b.clientWidth, color: getComputedStyle(b).color };
      }),
    };
  });
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ clip, dpr: DPR, ...geo }, null, 1));
  const overlaps = geo.btns.filter(b => b.scrollW > b.clientW + 1).map(b => b.label);
  const offCard = geo.btns.filter(b => b.x < geo.card.x + 15 || b.x + b.w > geo.card.x + geo.card.width - 15).map(b => b.label);
  const maxOverflow = Math.max(...geo.btns.map(b => +(b.scrollW - b.clientW).toFixed(1)));
  summary.push({ ...c, overflowing: overlaps, offCard, maxOverflow, rows: new Set(geo.btns.map(b => Math.round(b.y))).size });
  await ctx.close();
}
console.log(summary.map(s => `${s.width} ${s.theme} ${s.state}: rows=${s.rows} clipped=[${s.overflowing.join(', ')}] off-card=[${s.offCard.join(', ')}] worst scrollW-clientW=${s.maxOverflow}`).join('\n'));
await browser.close(); server.close();
