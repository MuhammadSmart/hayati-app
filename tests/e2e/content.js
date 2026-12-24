// Hayati 3.1: the content system and the engine fixes. Synthetic data only.
// Eligibility on every path, direct links, time budgets, honest history, retry, manifest updates, invalid content,
// rollback to the last good copy, saved content kept, offline, and upgrading from 3.0 storage.
const path = require('path'), fs = require('fs');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROOT = path.resolve(__dirname, '../..');
const readJ = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z', ready = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming'] };
  const manifest = readJ('content/manifest.json');
  /* opts.route(page) installs request interception before the first load */
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: opts.sw ? 'allow' : 'block' });
    await ctx.clock.setFixedTime(new Date(opts.time || T));
    const d = opts.data || populated('2026-12-05'); d.settings.explore = Object.assign({}, ready, opts.explore || {});
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    if (opts.init) await ctx.addInitScript(opts.init[0], opts.init[1]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    if (opts.intercept) await opts.intercept(p);
    await p.goto(url + '#' + (opts.route || 'explore')); await settle(p, opts.wait || 1800); return p;
  };
  /* a package served with one item changed to the given status (the manifest hash is recomputed so it verifies) */
  const crypto = require('crypto'); const h16 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
  const withItems = (pkgId, edit) => { const e = manifest.packages.find(x => x.id === pkgId), pkg = readJ(e.file); edit(pkg.items); const raw = JSON.stringify(pkg); return { file: e.file, raw, sha: h16(raw) }; };
  const serveVariant = async (p, variants, manifestEdit) => {
    const m = JSON.parse(JSON.stringify(manifest)); for (const v of variants){ const e = m.packages.find(x => x.file === v.file); e.sha256 = v.badHash ? '0000000000000000' : v.sha; }
    if (manifestEdit) manifestEdit(m);
    await p.route('**/content/manifest.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(m) }));
    for (const v of variants) await p.route(`**/${v.file}?*`, r => r.fulfill({ contentType: 'application/json', body: v.raw }));
  };

  await test('one eligibility rule: a draft, review or rejected item never appears in sets, search, Today, related items or direct links', async () => {
    const target = readJ('content/packages/science.json').items.find(x => x.type === 'fact');
    for (const status of ['draft', 'review', 'rejected']){
      const v = withItems('science', items => { const it = items.find(x => x.id === target.id); it.publicationStatus = status; });
      const p = await mk({ intercept: pp => serveVariant(pp, [v]), explore: { only: null } });
      const r = await p.evaluate(id => ({ loaded: CONTENT.items.length, inItems: CONTENT.items.some(x => x.id === id), get: !!exGet(id), all: exAll().some(x => x.id === id) }), target.id);
      ok(r.loaded > 200, 'library loaded: ' + r.loaded); eq([r.inItems, r.get, r.all], [false, false, false], status + ' hidden everywhere');
      await p.fill('.ex-search input', target.title.split(' ').slice(0, 3).join(' ')); await p.press('.ex-search input', 'Enter'); await settle(p, 200);
      eq(await p.locator(`.ex-row[data-id="${target.id}"]`).count(), 0, status + ' not in search');
      await p.goto(url + '#item/' + encodeURIComponent(target.id)); await settle(p, 600);
      ok(/مش متاح|isn't available/.test(await p.locator('#main').innerText()), status + ': a direct link says it is not available'); eq(p.errs, []); await p.ctx.close();
    } });

  await test('archived items: never discovered, still open from a save or a link', async () => {
    const target = readJ('content/packages/general.json').items[0];
    const v = withItems('general', items => { items[0].publicationStatus = 'archived'; });
    const d = populated('2026-12-05'); d.library = { [target.id]: { s: true, st: 'opened', f: 1, l: 2, v: 1, t: target.title } };
    const p = await mk({ data: d, intercept: pp => serveVariant(pp, [v]) });
    eq(await p.evaluate(id => [exAll().some(x => x.id === id), !!exGet(id)], target.id), [false, true]);
    await p.goto(url + '#library'); await settle(p, 600); eq(await p.locator(`.ex-row[data-id="${target.id}"]`).count(), 1, 'the saved archived item is still in the library');
    await p.goto(url + '#item/' + target.id); await settle(p, 600); eq(await p.locator(`#ex-${target.id}`).count(), 1, 'and opens from a link'); eq(p.errs, []); await p.ctx.close(); });

  await test('direct link #item/<id> opens a published item; copy link builds it', async () => {
    const id = readJ('content/packages/logic.json').items[0].id;
    const p = await mk({ route: 'item/' + id }); eq(await p.locator(`#ex-${id}`).count(), 1, 'item shown'); eq(await p.evaluate(() => state.view), 'explore');
    eq(await p.evaluate(id => exLink(id).endsWith('#item/' + id), id), true); await p.click('[data-act=ex-unshow]'); await settle(p, 200);
    ok(await p.locator('.ex-tabs').count() === 1, 'back to Explore'); eq(p.errs, []); await p.ctx.close(); });

  await test('time budget is cumulative in the app: every choice fits its total, unknown lengths stay out', async () => {
    const p = await mk();
    const r = await p.evaluate(() => [1, 5, 10, 15, 30].map(m => { state.exTime = m; exNewSet(); const its = state.exSet.ids.map(id => exGet(id)); return { m, n: its.length, tot: its.reduce((a, x) => a + x.estimatedDuration, 0), unknown: its.filter(x => !(x.estimatedDuration > 0)).length }; }));
    for (const x of r){ ok(x.tot <= x.m * 60 * 1.1, JSON.stringify(x)); ok(x.tot >= Math.min(x.m * 60 * 0.6, 60) && x.n >= 1, 'uses the time: ' + JSON.stringify(x)); eq(x.unknown, 0); }
    eq(p.errs, []); await p.ctx.close(); });

  await test('history is honest: building a set marks nothing; a card is "seen" only after it was on screen; opened and started need a tap', async () => {
    const p = await mk({ wait: 400 });
    const ids = await p.evaluate(() => state.exSet.ids); ok(ids.length >= 2);
    const early = await p.evaluate(ids => ids.filter(id => state.library[id]).length, ids); eq(early, 0, 'nothing recorded at render time');
    await p.evaluate(() => document.querySelector('.ex-set').scrollIntoView()); // the pick of the day, shown in full, stands above the set
    await settle(p, 2400);
    const after = await p.evaluate(ids => ids.map(id => { const el = document.querySelector(`[data-seen="${CSS.escape(id)}"]`), b = el && el.getBoundingClientRect(); return { id, st: (state.library[id] || {}).st || null, onScreen: !!b && b.top < innerHeight && b.bottom > 0 && Math.min(b.bottom, innerHeight) - Math.max(b.top, 0) >= Math.min(b.height * 0.6, innerHeight * 0.6) }; }), ids);
    ok(after.filter(x => x.onScreen).every(x => x.st === 'seen'), 'cards on screen became seen: ' + JSON.stringify(after));
    ok(after.filter(x => !x.onScreen).every(x => x.st === null), 'cards never scrolled to stay unrecorded: ' + JSON.stringify(after));
    const seenId = (after.find(x => x.st === 'seen') || {}).id;
    if (seenId){ const why = await p.evaluate(id => HayatiExplore.explain(exGet(id), exProfile(), exCtx()).map(x => x.en).join(' | '), seenId);
      ok(/in a list before/.test(why) && !/opened/i.test(why), '"why this?" says seen, not opened: ' + why); }
    const flash = await p.evaluate(() => { const it = exAll().find(x => x.type === 'flashcard'); return it && it.id; });
    if (flash){ await p.evaluate(id => ACT['ex-open']({ dataset: { id } }), flash); eq(await p.evaluate(id => state.library[id].st, flash), 'started', 'flipping a card = started'); }
    eq(p.errs, []); await p.ctx.close(); });

  await test('load failure: an error banner with a working retry; back online retries by itself', async () => {
    let fail = true; const p = await mk({ intercept: pp => pp.route('**/content/**', r => fail ? r.abort() : r.continue()), wait: 1500 });
    eq(await p.evaluate(() => CONTENT.status), 'error'); ok(await p.locator('.ex-retry [data-act=ex-retry]').count() === 1, 'retry offered');
    fail = false; await p.click('.ex-retry [data-act=ex-retry]'); await settle(p, 1500);
    eq(await p.evaluate(() => [CONTENT.status, CONTENT.items.length > 200]), ['ready', true]); eq(await p.locator('.ex-retry').count(), 0, 'banner gone');
    fail = true; await p.evaluate(() => contentRetry()); await settle(p, 800); eq(await p.evaluate(() => CONTENT.status), 'error');
    fail = false; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await settle(p, 1500); eq(await p.evaluate(() => CONTENT.status), 'ready', 'online event retried'); await p.ctx.close(); });

  await test('partial content: one broken package leaves the rest working and says so', async () => {
    const p = await mk({ intercept: pp => pp.route('**/content/packages/logic.json*', r => r.abort()) });
    const r = await p.evaluate(() => ({ st: CONTENT.status, failed: CONTENT.failed, n: CONTENT.items.length, logic: CONTENT.items.filter(x => x.category === 'logic').length }));
    eq([r.st, r.failed, r.logic], ['partial', ['logic'], 0]); ok(r.n > 200, 'others loaded'); ok(await p.locator('.ex-retry').count() === 1, 'partial note'); eq(p.errs, []); await p.ctx.close(); });

  await test('manifest update: a new package version is picked up with no app update; the verified manifest becomes last-known-good', async () => {
    const v = withItems('general', items => { items[0].title = items[0].title + ' (v2)'; });
    const p = await mk({ intercept: pp => serveVariant(pp, [v], m => { m.contentVersion = '2099-01-01.1'; }) });
    const r = await p.evaluate(id => ({ t: CONTENT.byId[id].title, v: CONTENT.version, lkg: JSON.parse(localStorage.getItem('hayati-content-lkg')).contentVersion }), readJ('content/packages/general.json').items[0].id);
    ok(r.t.endsWith('(v2)'), 'new text'); eq([r.v, r.lkg], ['2099-01-01.1', '2099-01-01.1']); eq(p.errs, []); await p.ctx.close(); });

  await test('invalid content is rejected and rolled back: a package whose bytes do not match falls back to the last good copy', async () => {
    const good = readJ('content/packages/general.json'), id = good.items[0].id;
    const bad = withItems('general', items => { items[0].title = 'TAMPERED'; }); bad.badHash = true;   // manifest says one hash, bytes say another
    const lkg = JSON.parse(JSON.stringify(manifest));
    const p = await mk({ init: [m => localStorage.setItem('hayati-content-lkg', m), JSON.stringify(lkg)], intercept: async pp => {
      await serveVariant(pp, [bad], m => { m.contentVersion = '2099-02-02.1'; });
      await pp.route(`**/content/packages/general.json?v=${manifest.packages.find(x => x.id === 'general').sha256}`, r => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(path.join(ROOT, 'content/packages/general.json'), 'utf8') })); } });
    const r = await p.evaluate(id => ({ t: CONTENT.byId[id] && CONTENT.byId[id].title, fb: CONTENT.fallback, st: CONTENT.status, lkg: JSON.parse(localStorage.getItem('hayati-content-lkg')).contentVersion }), id);
    eq(r.t, good.items[0].title, 'old, verified text served'); eq(r.fb, ['general']); eq(r.st, 'ready'); ok(r.lkg !== '2099-02-02.1', 'a manifest with a failed package never becomes last-known-good'); eq(p.errs, []); await p.ctx.close(); });

  await test('a newer content schema than the app reads is not used; the last good manifest is', async () => {
    const lkg = JSON.parse(JSON.stringify(manifest));
    const p = await mk({ init: [m => localStorage.setItem('hayati-content-lkg', m), JSON.stringify(lkg)], intercept: pp => pp.route('**/content/manifest.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(Object.assign({}, manifest, { schemaVersion: 99, packages: [] })) })) });
    eq(await p.evaluate(() => [CONTENT.source, CONTENT.items.length > 200]), ['last-good', true]); await p.ctx.close(); });

  await test('saved items, notes and progress survive content updates and removals', async () => {
    const d = populated('2026-12-05'); d.library = { 'gone-forever-item': { s: true, n: 'synthetic note', st: 'done', f: 1, l: 2, v: 3, t: 'Old title' } };
    const p = await mk({ data: d }); await p.evaluate(async () => { await saveNow(); });
    eq(await p.evaluate(() => state.library['gone-forever-item']), { s: true, n: 'synthetic note', st: 'done', f: 1, l: 2, v: 3, t: 'Old title' }, 'record untouched');
    await p.goto(url + '#library'); await settle(p, 600); ok(/1/.test(await p.locator('#main').innerText()), 'library still counts it'); eq(p.errs, []); await p.ctx.close(); });

  await test('Today reads the small featured index, never the whole library', async () => {
    const p = await mk({ route: 'today', wait: 1800 });
    const r = await p.evaluate(() => ({ lib: CONTENT.status, feat: FEATURED.status, res: performance.getEntriesByType('resource').map(e => e.name).filter(n => /content\//.test(n)).map(n => n.replace(/^.*content\//, '').replace(/\?.*$/, '')) }));
    eq(r.lib, 'idle', 'library not loaded'); eq(r.feat, 'ready'); ok(!r.res.some(n => n.startsWith('packages/')), 'no package requested: ' + r.res);
    ok(await p.locator('#picks .dc-pick').count() >= 1, 'discoveries shown from the index'); eq(p.errs, []); await p.ctx.close(); });

  await test('the action menu: save visible, the rest behind ⋯; report keeps it on the device and removes it from sets', async () => {
    const p = await mk(); const id = await p.evaluate(() => state.exSet.ids[0]);
    eq(await p.locator(`#ex-${CSS_ESC(id)} [data-act=ex-fb]`).count(), 0, 'no feedback buttons until ⋯');
    await p.click(`#ex-${CSS_ESC(id)} [data-act=ex-menu]`); ok(await p.locator(`#ex-${CSS_ESC(id)} .ex-menu [data-act=ex-report]`).count() === 1);
    await p.click(`#ex-${CSS_ESC(id)} [data-act=ex-report]`); await settle(p, 200);
    eq(await p.evaluate(id => [state.library[id].x, state.exSet.ids.includes(id), state.settings.explore.no.includes(id)], id), [1, false, true]); eq(p.errs, []); await p.ctx.close(); });

  await test('offline with the service worker: content cached in its own cache survives an app (shell) update', async () => {
    const p = await mk({ sw: true, route: 'explore', wait: 2500 });
    await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await settle(p, 2500);
    const keys = await p.evaluate(async () => (await caches.keys()));
    ok(keys.includes('hayati-content'), 'content cache: ' + keys); ok(keys.some(k => k.startsWith('hayati-shell-')), 'shell cache');
    const n = await p.evaluate(async () => (await (await caches.open('hayati-content')).keys()).length); ok(n >= 10, 'packages cached: ' + n);
    await p.ctx.setOffline(true); await p.reload(); await settle(p, 2500);
    eq(await p.evaluate(() => [CONTENT.status, CONTENT.items.length > 200]), ['ready', true], 'library works offline');
    await p.ctx.setOffline(false); await p.ctx.close(); });

  await test('upgrade from 3.0 storage: old library records (no title, old statuses) load and keep working', async () => {
    const d = populated('2026-12-05'); const id = readJ('content/packages/science.json').items[0].id;
    d.library = { [id]: { s: true, st: 'progress', p: 40, f: 1, l: 2, v: 2 }, 'isl-ayah-1-1': { st: 'seen', v: 0, f: 1, l: 1 } };
    const p = await mk({ data: d }); eq(await p.evaluate(id => [state.library[id].st, !!exGet(id)], id), ['progress', true]);
    await p.evaluate(id => libTouch(id, 'opened'), id); eq(await p.evaluate(id => [state.library[id].st, state.library[id].v, !!state.library[id].t], id), ['progress', 3, true], 'status never goes back; title added');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
function CSS_ESC(id){ return String(id).replace(/([^\w-])/g, '\\$1'); }
