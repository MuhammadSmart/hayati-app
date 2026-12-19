const { serve, launch, test, eq, ok, summary } = require('./lib');
const { PNG, legacyV1 } = require('../fixtures/synthetic');
const fs = require('fs');
(async () => {
  const { server, url } = await serve(); const browser = await launch();
  const fresh = async (init) => { const ctx = await browser.newContext({ acceptDownloads: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    if (init) await page.addInitScript(init); await page.goto(url + '#today'); await page.waitForTimeout(600); page.errs = errs; page.ctx = ctx; return page; };

  /* issue #207: JSON.stringify(undefined) is undefined, so the failure message used to throw a TypeError and hide the diff */
  await test('eq() reports the difference when one side is undefined', async () => {
    let msg = ''; try { eq(undefined, '2', 'focus'); } catch (e) { msg = e.message; }
    eq(msg, 'focus: undefined vs "2"');
  });

  await test('fresh profile loads with no page errors', async () => { const p = await fresh(); eq(p.errs, []); await p.ctx.close(); });

  await test('legacy v1 data loads intact, is backed up once, and is saved at the current schema (3 since Quran Journey A)', async () => {
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(legacyV1))});`);
    eq(await p.evaluate(() => Object.keys(state.days)), Object.keys(legacyV1.days));
    eq(await p.evaluate(() => localStorage.getItem('hayati-v1.pre-v2')), JSON.stringify(legacyV1), 'pre-v2 copy');
    await p.evaluate(() => { state.tasks.t2 = { id: 't2', title: 'x' }; return saveLocal(); });
    const saved = JSON.parse(await p.evaluate(() => localStorage.getItem('hayati-v1')));
    eq(saved.schemaVersion, 4); eq(saved.days, legacyV1.days); eq(Object.keys(saved.tasks), ['t1', 't2']);
    eq(await p.evaluate(() => localStorage.getItem('hayati-v1.pre-v2')), JSON.stringify(legacyV1), 'pre-v2 copy untouched'); await p.ctx.close(); });

  await test('corrupt data is kept as a copy, banner shown, nothing deleted', async () => {
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', '{"days": {broken');`);
    eq(await p.evaluate(() => state.recovery), 'corrupt');
    const copies = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('hayati-v1.corrupt-')).map(k => localStorage.getItem(k)));
    eq(copies, ['{"days": {broken']); ok((await p.textContent('#banner')).includes('Download copy') || (await p.textContent('#banner')).includes('نزّل'), 'banner'); await p.ctx.close(); });

  await test('data from a newer schema is never overwritten', async () => {
    const newer = JSON.stringify({ schemaVersion: 99, days: { '2026-12-01': { date: '2026-12-01' } }, settings: {} });
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(newer)});`);
    eq(await p.evaluate(() => saveLocal()), false); eq(await p.evaluate(() => localStorage.getItem('hayati-v1')), newer); await p.ctx.close(); });

  await test('backup includes photos, dhikr counters and prefs; round-trips into a clean profile', async () => {
    const a = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(legacyV1))});localStorage.setItem('hayati-dhikr-2026-12-01','{"0":33}');localStorage.setItem('hayati-qsize','30');`);
    await a.evaluate(async (png) => { await idbWrite({ '2026-12-01': png }); }, PNG);
    const bk = await a.evaluate(async () => await buildBackup());
    eq(bk.photos, { '2026-12-01': PNG }); eq(bk.dhikr, { 'hayati-dhikr-2026-12-01': { 0: 33 } }); eq(bk.prefs['hayati-qsize'], '30'); eq(bk.schemaVersion, 4); eq(bk.format, 'hayati-backup');
    const b = await fresh();
    const res = await b.evaluate(async (bk) => { const v = validateBackup(JSON.parse(JSON.stringify(bk))); if (!v.ok) return { err: v.errors }; state.importData = v; await applyImport('replace'); return { days: state.days, tasks: state.tasks, money: state.money, photos: await idbAll(), dhikr: localStorage.getItem('hayati-dhikr-2026-12-01'), q: localStorage.getItem('hayati-qsize'), ls: JSON.parse(localStorage.getItem('hayati-v1')).schemaVersion }; }, bk);
    eq(res.days, legacyV1.days); eq(res.tasks, legacyV1.tasks); eq(res.money, legacyV1.money); eq(res.photos, { '2026-12-01': PNG }); eq(res.dhikr, '{"0":33}'); eq(res.q, '30'); eq(res.ls, 4);
    await a.ctx.close(); await b.ctx.close(); });

  await test('old backup files (no format/version/photos) still import', async () => {
    const p = await fresh(); const r = await p.evaluate((l) => { const v = validateBackup(JSON.parse(JSON.stringify(Object.assign({ exported: '2026-11-01T00:00:00Z' }, l)))); return { ok: v.ok, s: v.summary }; }, legacyV1);
    eq(r.ok, true); eq(r.s.days, 2); eq(r.s.photos, 0); await p.ctx.close(); });

  await test('validation rejects or sanitizes hostile and malformed input', async () => {
    const p = await fresh();
    const r = await p.evaluate(() => {
      const out = {};
      out.notObj = validateBackup([1, 2]).ok; out.wrongFormat = validateBackup({ format: 'other', days: {} }).ok; out.noData = validateBackup({ format: 'hayati-backup' }).ok;
      out.newer = validateBackup({ schemaVersion: 5, days: {} }).errors; out.badCol = validateBackup({ days: [] }).ok; out.badVer = validateBackup({ schemaVersion: 'x', days: {} }).ok;
      const v = validateBackup(JSON.parse('{"days":{"2026-12-01":{"__proto__":{"polluted":1},"a":1},"not-a-date":{}},"tasks":{"__proto__":{"x":1}},"photos":{"2026-12-01":"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=","2026-12-02":"data:image/png;base64,iVBORw0KGgo=","bad":"data:image/png;base64,AAAA","2026-12-03":"javascript:alert(1)"},"dhikr":{"evil":{"a":1},"hayati-dhikr-2026-12-01":{"0":"x"}},"prefs":{"hayati-lang":"fr","hayati-reciter":"../x","other":"1"}}'));
      out.days = Object.keys(v.clean.days); out.polluted = ({}).polluted; out.dayHasProto = Object.prototype.hasOwnProperty.call(v.clean.days['2026-12-01'], '__proto__'); out.tasks = Object.keys(v.clean.tasks);
      out.photos = Object.keys(v.clean.photos); out.dhikr = Object.keys(v.clean.dhikr); out.prefs = Object.keys(v.clean.prefs); out.warn = v.warnings; return out; });
    eq([r.notObj, r.wrongFormat, r.noData, r.badCol, r.badVer], [false, false, false, false, false]); eq(r.newer, ['newer-version']);
    eq(r.days, ['2026-12-01']); eq(r.polluted, undefined); eq(r.dayHasProto, false); eq(r.tasks, []); eq(r.photos, ['2026-12-02']); eq(r.dhikr, []); eq(r.prefs, []); await p.ctx.close(); });

  await test('merge keeps existing values and adds missing ones; undo restores the pre-import data', async () => {
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(legacyV1))});`);
    const r = await p.evaluate(async () => {
      const imp = { days: { '2026-12-01': { date: '2026-12-01', prayers: { fajr: 'missed', asr: 'ontime' }, extra: 1 }, '2026-12-02': { date: '2026-12-02' } }, tasks: { t1: { id: 't1', title: 'CHANGED' }, t9: { id: 't9', title: 'new' } }, settings: { quranGoal: 9, newSetting: 1 } };
      state.importData = validateBackup(imp); await applyImport('merge'); const after = { d1: state.days['2026-12-01'], d2: !!state.days['2026-12-02'], t: state.tasks, s: state.settings };
      await undoImport(); return { after, undone: { days: state.days, tasks: state.tasks, s: state.settings } }; });
    eq(r.after.d1.prayers, { fajr: 'mosque', asr: 'ontime' }, 'existing wins, missing added'); eq(r.after.d1.extra, 1); eq(r.after.d2, true);
    eq(r.after.t.t1.title, 'Synthetic task'); eq(r.after.t.t9.title, 'new'); eq(r.after.s.quranGoal, 2); eq(r.after.s.newSetting, 1);
    eq(r.undone.days, legacyV1.days); eq(Object.keys(r.undone.tasks), ['t1']); eq(r.undone.s, legacyV1.settings); await p.ctx.close(); });

  await test('failed save during import rolls back and leaves data unchanged', async () => {
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(legacyV1))});`);
    const r = await p.evaluate(async () => {
      state.importData = validateBackup({ days: { '2026-12-05': { date: '2026-12-05' } }, tasks: {} }); const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'hayati-v1') throw new Error('quota'); return real.call(this, k, v); };
      await applyImport('replace'); Storage.prototype.setItem = real; return { days: Object.keys(state.days), stored: Object.keys(JSON.parse(localStorage.getItem('hayati-v1')).days) }; });
    eq(r.days, Object.keys(legacyV1.days)); eq(r.stored, Object.keys(legacyV1.days)); await p.ctx.close(); });

  await test('import is cancelled when the safety copy cannot be saved', async () => {
    const p = await fresh(`if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(legacyV1))});`);
    const r = await p.evaluate(async () => { state.importData = validateBackup({ days: { '2026-12-05': {} } }); const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'hayati-v1.pre-import') throw new Error('quota'); return real.call(this, k, v); };
      await applyImport('replace'); Storage.prototype.setItem = real; return Object.keys(state.days); });
    eq(r, Object.keys(legacyV1.days)); await p.ctx.close(); });

  await test('UI: pick a backup file, see the preview, merge, and the safety file is downloaded', async () => {
    const p = await fresh(); const bk = { format: 'hayati-backup', schemaVersion: 2, exported: '2026-12-01T10:00:00Z', ...legacyV1, photos: { '2026-12-01': PNG } };
    const bkFile = require('path').join(require('os').tmpdir(), 'hayati-ui-backup.json'); fs.writeFileSync(bkFile, JSON.stringify(bk));
    await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(700); await p.setInputFiles('#life-import', bkFile); await p.waitForSelector('#banner [data-act="import-merge"]');
    const txt = await p.textContent('#banner'); ok(/1 photos|1 صورة/.test(txt) && /2 days|2 يوم/.test(txt), 'preview counts: ' + txt.slice(0, 160));
    const dl = p.waitForEvent('download'); await p.click('[data-act="import-merge"]'); const d = await dl; ok(/hayati-before-import/.test(d.suggestedFilename()));
    await p.waitForTimeout(500); eq(await p.evaluate(() => Object.keys(state.days)), Object.keys(legacyV1.days)); eq(Object.keys(await p.evaluate(() => idbAll())), ['2026-12-01']); await p.ctx.close(); });

  await test('UI: hostile file shows an error toast and changes nothing', async () => {
    const p = await fresh(); const badFile = require('path').join(require('os').tmpdir(), 'hayati-bad.json'); fs.writeFileSync(badFile, '{"days": [1,2,3]}'); await p.evaluate(() => { location.hash = '#settings'; }); await p.waitForTimeout(700); await p.setInputFiles('#life-import', badFile); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !state.importData), 'no pending import'); ok((await p.textContent('#toast')).length > 5, 'toast'); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
