// Hayati 2.2: a phone that has the previous release (v14 worker, cached shell) opens the new release (v15). Data must survive and the new build must load.
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const _src = f => require('fs').readFileSync(require('path').resolve(__dirname, '../..', f), 'utf8');
const CUR_VERSION = _src('js/app.js').match(/APP_VERSION = "([^"]+)"/)[1], CUR_SHELL = _src('sw.js').match(/SHELL_CACHE = "([^"]+)"/)[1];
const { launch, test, eq, ok, summary } = require('./lib');
const NEW = path.resolve(__dirname, '../..'), OLD = require('./lib').tempDir('old');
cp.execSync(`git archive 428201b | tar -x -C ${OLD}`, { cwd: NEW });
let root = OLD; const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
(async () => {
  const server = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await launch();
  await test('Update from the installed 2.1 build (v14 worker) to 2.2 (v15): new build loads, stored data and settings are untouched, caches of user data are kept', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForFunction(() => window.__HAYATI_BUILD__ && typeof render === 'function'); await p.waitForTimeout(2500); // old build installs its worker and caches the shell
    ok((await p.evaluate(() => APP_VERSION)) === '2026-12-04.8', 'old build is running');
    await p.evaluate(async () => { const k = todayKey(); put('tasks/t1', { id: 't1', title: 'Synthetic survive task', status: 'todo', prio: 'high', due: k, created: 1 }); saveSettings({ nowEnabled: true, quranGoal: 7 }); await saveNow(); });
    const keys0 = await p.evaluate(() => caches.keys()); ok(keys0.some(k => k === 'hayati-shell-v14'), 'v14 cache present: ' + keys0);
    root = NEW; // the server now ships 2.2
    await p.reload(); await p.waitForTimeout(3500); await p.reload(); await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => ({ v: APP_VERSION, scripts: [...document.scripts].map(s => s.src.split('/').pop()).filter(Boolean), tasks: Object.values(state.tasks).map(t => t.title), goal: state.settings.quranGoal, caches: await caches.keys(), now: !!document.getElementById('now'), main: document.getElementById('main').textContent.length,
      /* since .26 Now stays away when there is nothing worth suggesting, which depends on the hour the test runs at */
      nowDue: (() => { const c = nowContext(), st = nowStore(); return st.enabled && HayatiContext.rank(c, st, nowSkipToday(c, st)).length > 0; })() }));
    eq(r.v, CUR_VERSION); ok(r.scripts.includes('context-engine.js'), 'new script loaded: ' + r.scripts); ok(r.tasks.includes('Synthetic survive task')); eq(r.goal, 7); ok(r.main > 200, 'page not empty'); eq(r.now, r.nowDue, 'Now card drawn exactly when the engine has a suggestion');
    ok(r.caches.includes(CUR_SHELL) && !r.caches.includes('hayati-shell-v14'), 'old shell cache replaced: ' + r.caches); ok(!errs.length, errs.join('|'));
    await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1500); ok((await p.evaluate(() => document.getElementById('main').textContent.length)) > 200, 'offline launch works on the current build'); await ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
