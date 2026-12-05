// Shared helpers: static server for the repo root + browser launcher. Uses system Chrome (CHROME_PATH or common paths).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
function serve(port = 0, root = ROOT, failPaths = []) {
  root = path.resolve(root); // on Windows, path.join turns "/tmp/old" into "\tmp\old", so compare normalized paths
  return new Promise(res => { const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (failPaths.includes(p)) { r.writeHead(500); return r.end(); }
    const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => res({ server: s, url: `http://127.0.0.1:${s.address().port}/` })); });
}
async function launch() {
  const cands = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
  const executablePath = cands.find(p => fs.existsSync(p));
  return chromium.launch({ executablePath, args: ['--no-sandbox'] });
}
let pass = 0, fail = 0; const results = [];
async function test(name, fn) { try { await fn(); pass++; results.push(['PASS', name]); console.log('PASS', name); } catch (e) { fail++; results.push(['FAIL', name, e.message]); console.log('FAIL', name, '-', e.message); } }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + JSON.stringify(a).slice(0, 200) + ' vs ' + JSON.stringify(b).slice(0, 200)); }
function ok(v, msg) { if (!v) throw new Error(msg || 'assertion failed'); }
const summary = () => ({ pass, fail, results });
module.exports = { serve, launch, test, eq, ok, summary };
