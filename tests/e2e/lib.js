// Shared helpers: static server for the repo root + browser launcher. Uses system Chrome (CHROME_PATH or common paths).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
function serve(port = 0, root = ROOT, failPaths = []) {
  root = path.resolve(root); // on Windows, path.join turns "/tmp/old" into "\tmp\old", so compare normalized paths
  return new Promise(res => { const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    if (failPaths.includes(p)) { r.writeHead(500); return r.end(); }
    const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => res({ server: s, url: `http://127.0.0.1:${s.address().port}/` })); });
}
/* settle(): wait until the page has finished what the last step started, instead of a fixed sleep. Every page gets a small
   tracker (installed by launch() below) that counts fetches in flight, script files still loading and short timers
   (<= 1.5 s, set by the app's own scripts: the 500 ms save, the 1.2 s seen-mark, a render on the next tick). settle() returns once none is pending and
   the DOM has not changed for `quiet` ms. `max` is the old fixed wait: it never waits longer than that, so it is never
   slower than the sleep it replaces. Timers longer than 1.5 s (toasts, watchdogs) are not waited for: a test about one of
   those keeps its fixed wait. */
const TRACKER = `(() => { if (window.__settle) return;
  const T = window.__settle = { fetches: 0, scripts: 0, timers: new Map(), st: window.setTimeout.bind(window), now: performance.now.bind(performance) };
  const of = window.fetch;
  if (of) window.fetch = function (...a) { T.fetches++; let r; try { r = of.apply(this, a); } catch (e) { T.fetches--; throw e; } return r.finally(() => { T.fetches--; }); };
  /* wrap whatever setTimeout is current. Playwright's clock (ctx.clock.*) replaces it after this script, so settle() wraps
     again on top of it; and each timer carries its due time, so one cleared behind our back drops out by itself */
  T.wrap = () => { const set = window.setTimeout, clear = window.clearTimeout;
    T.mine = function (fn, ms, ...rest) { ms = +ms || 0;
      /* only the app's own timers count: the fake clock calls an older wrapper for its internal loop, which is not app work */
      if (typeof fn !== 'function' || ms > 1500 || !((new Error().stack || '').split(String.fromCharCode(10))[2] || '').includes(location.origin)) return set.call(this, fn, ms, ...rest);
      const id = set.call(this, function () { T.timers.delete(id); return fn.apply(this, arguments); }, ms, ...rest); T.timers.set(id, T.now() + ms + 50); return id; };
    window.setTimeout = T.mine; window.clearTimeout = function (id) { T.timers.delete(id); return clear.call(this, id); }; };
  T.wrap();
  T.busy = () => { const n = T.now(); for (const [id, due] of T.timers) if (due < n) T.timers.delete(id); return T.fetches > 0 || T.scripts > 0 || T.timers.size > 0; };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.tagName === 'SCRIPT' && n.src && !n.__seen) {
    n.__seen = 1; T.scripts++; const done = () => { T.scripts--; n.removeEventListener('load', done); n.removeEventListener('error', done); };
    n.addEventListener('load', done); n.addEventListener('error', done); } }).observe(document, { childList: true, subtree: true });
})();`;
/* tempDir(): a fresh folder in the system temp folder, deleted when the suite exits (pass or fail), so runs leave nothing
   behind. phase8 unpacks a whole old release into one, so leftovers used to pile up at tens of MB per run. */
const TEMPS = []; process.on('exit', () => { for (const d of TEMPS) try { fs.rmSync(d, { recursive: true, force: true }); } catch {} });
function tempDir(name) { const d = fs.mkdtempSync(path.join(require('os').tmpdir(), `hayati-${name}-`)); TEMPS.push(d); return d; }
const SETTLE = { n: 0, max: 0, took: 0, capped: 0 }; // SETTLE_STATS=1 prints how much time settle() saved, per suite
if (process.env.SETTLE_STATS) process.on('exit', () => console.log(`settle: ${SETTLE.n} waits, ${(SETTLE.took / 1000).toFixed(1)}s spent of ${(SETTLE.max / 1000).toFixed(1)}s fixed, ${SETTLE.capped} hit the cap`));
async function settle(page, max = 1500, quiet = 120) {
  const t0 = Date.now(); try { return await settleIn(page, max, quiet); } finally { const d = Date.now() - t0; SETTLE.n++; SETTLE.max += max; SETTLE.took += d; if (d >= max - 5) SETTLE.capped++; }
}
async function settleIn(page, max, quiet) {
  try {
    await page.evaluate(([max, quiet]) => new Promise(res => {
      const T = window.__settle; if (!T) { setTimeout(res, max); return; } // no tracker on this page: behave like the old sleep
      if (window.setTimeout !== T.mine) T.wrap(); // a fake clock replaced it since: track its timers too
      const t0 = performance.now(); let last = t0;
      const mo = new MutationObserver(() => { last = performance.now(); });
      mo.observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
      const tick = () => { const now = performance.now();
        if (T.busy()) last = now;
        if (now - last >= quiet || now - t0 >= max) { mo.disconnect(); return res(); }
        requestAnimationFrame(() => T.st(tick, 16)); };
      T.st(tick, 16);
    }), [max, quiet]);
  } catch (e) { if (process.env.SETTLE_STATS && SETTLE.n < 3) console.log('settle fell back:', String(e.message).split(String.fromCharCode(10))[0].slice(0, 200)); await page.waitForTimeout(max); } // the page navigated or reloaded mid-wait: fall back to the old sleep
}
/* The suites describe the app before the looks, so they run in the old look ("off"); a setting in a test's own data still wins.
   looks.js passes {look: true} to meet the app as a new person does. */
async function launch({ look = false } = {}) {
  const cands = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
  const executablePath = cands.find(p => fs.existsSync(p));
  const b = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
  const newContext = b.newContext.bind(b);
  b.newContext = async (...a) => { const c = await newContext(...a); await c.addInitScript(TRACKER);
    if (!look) await c.addInitScript(() => { try { if (!localStorage.getItem('hayati-look')) localStorage.setItem('hayati-look', 'off'); } catch (e) {} }); return c; };
  b.newPage = async (...a) => { const c = await b.newContext(...a); const p = await c.newPage(); p.once('close', () => c.close().catch(() => {})); return p; };
  return b;
}
let pass = 0, fail = 0; const results = [];
/* the prayer card on today shows only the next prayer until it is opened (owner, 16 Dec); tests that read or log the five open it first */
async function unfold(page) { if (await page.locator('#hero.folded').count()) { await page.click('#hero [data-act="prayers-toggle"]'); await settle(page, 400); } }
async function test(name, fn) { try { await fn(); pass++; results.push(['PASS', name]); console.log('PASS', name); } catch (e) { fail++; results.push(['FAIL', name, e.message]); console.log('FAIL', name, '-', e.message); } }
/* String(): JSON.stringify(undefined) is undefined, and the message must still show it (#207) */
function eq(a, b, msg) { const j = v => String(JSON.stringify(v)).slice(0, 200); if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + j(a) + ' vs ' + j(b)); }
function ok(v, msg) { if (!v) throw new Error(msg || 'assertion failed'); }
const summary = () => ({ pass, fail, results });
module.exports = { serve, launch, settle, tempDir, test, eq, ok, summary, unfold };
