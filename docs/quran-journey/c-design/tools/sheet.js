// A contact sheet of screenshots, for reviewing many shots at once (and for sending to a phone).
// node docs/quran-journey/c-design/tools/sheet.js <out.jpg> <title> <cols> <img1.jpg> [img2.jpg ...]
// Each tile is labelled with its file name. Images are inlined as data URLs, so no server is needed.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const { launch } = require(path.join(ROOT, 'tests/e2e/lib'));
(async () => {
  const [out, title, cols, ...imgs] = process.argv.slice(2);
  const tiles = imgs.filter(f => fs.existsSync(f)).map(f => `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"><figcaption>${path.basename(f, '.jpg')}</figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#e9e6df;font:13px system-ui,sans-serif}h1{font-size:16px;margin:0 0 12px}
    .g{display:grid;grid-template-columns:repeat(${+cols || 4},1fr);gap:12px;align-items:start}figure{margin:0;background:#fff;border:1px solid #cfc8bb;border-radius:6px;overflow:hidden}
    img{display:block;width:100%;height:auto}figcaption{padding:4px 8px;color:#444;border-top:1px solid #e3ddd2}</style><h1>${title}</h1><div class="g">${tiles}</div>`;
  const browser = await launch(); const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  await page.setContent(html); await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 72 });
  await browser.close(); console.log('sheet', out);
})().catch(e => { console.error(e); process.exit(1); });
