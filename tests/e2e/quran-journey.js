// Quran Journey A in the app (docs/quran-journey/A-SPEC.md). It covers:
// - the legacy migration (schema 2 -> 3), on load, reload, another tab's save and an interrupted save;
// - the one writer behind the existing hifz controls, and undo;
// - the readers of passages that do not start at ayah 1;
// - backup and import of ranges and sessions.
// Synthetic data only.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { legacyQuranV2, legacyQuranTotal } = require('../fixtures/quran-legacy');
const Q = require('../../js/quran-core.js');
(async () => {
  const { server, url } = await serve(); const browser = await launch();
  const seed = d => `if(!localStorage.getItem('hayati-v1')){ localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(d))}); localStorage.setItem('hayati-reciter', 'ar.husary'); }`;
  const open = async (init, hash = '#today') => {
    const ctx = await browser.newContext({ acceptDownloads: true }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    if (init) await p.addInitScript(init);
    await p.goto(url + hash); await p.waitForFunction(() => typeof state !== 'undefined' && state.mode !== 'loading'); await p.waitForTimeout(300); p.ctx = ctx; return p;
  };
  const expected = Q.fromLegacy(legacyQuranV2.settings.hifz);
  const counts = { 1: 7, 2: 20, 67: 12, 78: 40, 113: 5, 114: 6 };

  await test('A legacy store (schema 2) loads as schema 4 (through 3): exact ayah ranges, settings.hifz and every other Quran record kept as they were', async () => {
    const p = await open(seed(legacyQuranV2));
    const r = await p.evaluate(() => ({ q: state.settings.quran, hifz: state.settings.hifz, counts: S().hifz, total: hifzTotal(S().hifz),
      read: state.settings.readingPage, kh: state.settings.khatmas, target: state.settings.khatmaTarget, fav: state.settings.favAyahs, days: state.days, rec: localStorage.getItem('hayati-reciter') }));
    eq(r.q.mem, expected); eq([r.q.v, r.q.legacy.from, r.q.legacy.precision, r.q.undo], [1, 'settings.hifz', 'surah-prefix-count', []]);
    eq(r.hifz, legacyQuranV2.settings.hifz, 'the legacy record is kept verbatim'); eq(r.counts, counts, 'S().hifz: the old counts, capped at the surah length');
    eq([r.total, Q.count(r.q.mem)], [legacyQuranTotal, legacyQuranTotal], 'no loss, no inflation: the same total everywhere');
    eq([r.read, r.kh, r.target, r.fav, r.rec], [123, 2, '2027-03-01', [[2, 255], [67, 1]], 'ar.husary'], 'reading position, khatmas, favourites and the reciter');
    eq(r.days, legacyQuranV2.days, 'day totals and hifzRev flags are untouched, and no session is invented from them'); eq(await p.evaluate(() => quranSessionList()), []);
    await p.evaluate(async () => { saveSettings({ quranGoal: 5 }); await saveNow(); });
    const stored = JSON.parse(await p.evaluate(() => localStorage.getItem('hayati-v1')));
    eq([stored.schemaVersion, stored.settings.hifz, stored.settings.quran.mem, stored.days], [5, legacyQuranV2.settings.hifz, expected, legacyQuranV2.days], 'saved as the current schema with the legacy record kept');
    /* the same figure on screen: the Quran page and Today's Quran card */
    await p.evaluate(() => { location.hash = '#quran'; }); await p.waitForSelector('#hifz-search');
    eq(await p.evaluate(() => [...document.querySelectorAll('#main .metric')].filter(m => m.textContent.includes('آيات محفوظة')).map(m => m.querySelector('.big').textContent)), [String(legacyQuranTotal)], 'the Quran page shows the same total');
    /* #74: the Quran card is on the Quran page, not on the home, so the same figure is read there */
    ok((await p.textContent('#main')).includes('12/30'), 'the Quran page shows the current surah at 12/30');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Idempotent: reloads, another tab\'s save and the migration run again on old text all give the same ranges', async () => {
    const p = await open(seed(legacyQuranV2));
    const v2 = await p.evaluate(() => localStorage.getItem('hayati-v1'));
    await p.evaluate(async () => { saveSettings({ quranGoal: 6 }); await saveNow(); });
    const at = await p.evaluate(() => state.settings.quran.at);
    for (let i = 0; i < 2; i++) { await p.reload(); await p.waitForFunction(() => typeof state !== 'undefined' && state.mode !== 'loading'); }
    eq(await p.evaluate(() => [state.settings.quran.mem, state.settings.quran.at, state.settings.hifz]), [expected, at, legacyQuranV2.settings.hifz], 'schema 3 data is never converted again');
    const again = await p.evaluate(v2 => { const a = adoptText(v2) && clone(state.settings.quran.mem), b = adoptText(v2) && clone(state.settings.quran.mem); return [a, b, state.settings.hifz]; }, v2);
    eq(again, [expected, expected, legacyQuranV2.settings.hifz], 'old text adopted twice (another tab): the same ranges each time');
    const m = await p.evaluate(() => { const raw = { schemaVersion: 3, settings: { hifz: { 2: 5 }, quran: { v: 1, mem: [[100, 110]], undo: [] } } }; return migrateData(raw).settings.quran.mem; });
    eq(m, [[100, 110]], 'a stored inventory is never replaced by the legacy record');
    eq(p.errs, []); await p.ctx.close(); });

  /* Local mode writes synchronously (put() flushes at once when there is no database), so the contract is: a change is
     in storage before the caller can tell the user it was saved, and a write that fails is undone before the change
     returns, with storage still holding what was there and the failure said out loud. The old 500 ms debounce is what
     these two tests pin: a record acknowledged at once used to be stored up to half a second later. */
  await test('A change is in storage before the caller can tell the user it was saved', async () => {
    const p = await open(seed(legacyQuranV2));
    const r = await p.evaluate(() => {
      quranStep(2, 1);
      const stored = JSON.parse(localStorage.getItem('hayati-v1'));
      return { live: state.settings.quran.mem, stored: stored.settings.quran.mem, version: stored.schemaVersion, count: S().hifz[2] };
    });
    eq(r.count, 21, 'the step took effect');
    eq([r.version, r.stored], [5, r.live], 'the record is already in storage, without waiting for a timer');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('An interrupted save loses nothing: the failed write is undone, storage keeps the old data, and the failure is said', async () => {
    const p = await open(seed(legacyQuranV2));
    const r = await p.evaluate(async () => {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'hayati-v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
      quranStep(2, 1);
      const during = S().hifz[2];
      const storedDuring = JSON.parse(localStorage.getItem('hayati-v1')).schemaVersion;
      await saveNow();
      Storage.prototype.setItem = real;
      const t = document.getElementById('toast');
      return { during, storedDuring, after: S().hifz[2], mem: state.settings.quran.mem, stored: JSON.parse(localStorage.getItem('hayati-v1')).schemaVersion, toast: t && !t.hidden ? t.textContent : '' };
    });
    eq([r.during, r.after], [20, 20], 'the write happens inside the change, so a failure is undone before it returns');
    eq([r.mem, r.stored], [expected, 2], 'storage still holds the old data, unconverted');
    ok(/اتلغى|wasn.t saved|undone/i.test(r.toast), 'the failure is acknowledged rather than passed off as saved: ' + JSON.stringify(r.toast));
    await p.reload(); await p.waitForFunction(() => typeof state !== 'undefined' && state.mode !== 'loading');
    eq(await p.evaluate(() => [state.settings.quran.mem, state.settings.hifz]), [expected, legacyQuranV2.settings.hifz], 'the next load converts the kept legacy record the same way');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('The existing controls write only settings.quran, keep their meaning for ayahs 1..N, and can be undone', async () => {
    const p = await open(seed(legacyQuranV2), '#quran'); await p.waitForSelector('#hifz-search');
    const cnt = n => p.evaluate(n => S().hifz[n] || 0, n);
    /* the map opens the current juz (67 is the seeded current surah, juz 29), so reach al-Baqara through its own juz */
    await p.click('[data-act=atlas-juz][data-j="1"]'); await p.waitForSelector('[data-act=surah-open][data-n="2"]');
    await p.click('[data-act=surah-open][data-n="2"]'); await p.waitForSelector('[data-act=hifz][data-n="2"][data-d="1"]');
    await p.click('[data-act=hifz][data-n="2"][data-d="1"]'); eq(await cnt(2), 21, 'stepper +1');
    await p.click('[data-act=hifz-add][data-n="2"]'); eq(await cnt(2), 26, '+5');
    await p.click('[data-act=hifz][data-n="2"][data-d="-1"]'); eq(await cnt(2), 25, 'stepper -1');
    eq(await p.evaluate(() => HayatiQuran.surahParts(state.settings.quran.mem, 2)), [[1, 25]]);
    await p.click('[data-act=hifz-set][data-n="2"][data-v="286"]'); eq(await cnt(2), 286, 'whole surah');
    await p.click('[data-act=hifz-set][data-n="2"][data-v="0"]'); eq(await cnt(2), 0, 'reset');
    eq(await p.evaluate(() => state.settings.quran.undo.length), 5, 'each change is one undo step');
    eq(await p.evaluate(() => { quranUndo(); return S().hifz[2]; }), 286, 'undo brings the surah back'); eq(await p.evaluate(() => state.settings.quran.undo.length), 4);
    /* the Mushaf's "Memorized up to here": the surah becomes exactly ayahs 1..a, also downwards, as before */
    eq(await p.evaluate(() => { state.selAya = [67, 20]; ACT['aya-hifz'](); const up = S().hifz[67]; state.selAya = [67, 5]; ACT['aya-hifz'](); return [up, S().hifz[67]]; }), [20, 5]);
    eq(await p.evaluate(() => { const before = state.settings.quran.undo.length; ACT['hifz']({ dataset: { n: '67', d: '-1' } }); ACT['hifz']({ dataset: { n: '67', d: '1' } }); return state.settings.quran.undo.length - before; }), 2);
    eq(await p.evaluate(() => { const u = state.settings.quran.undo.length; setHifz(67, 5); return state.settings.quran.undo.length - u; }), 0, 'an unchanged set writes nothing');
    eq(await p.evaluate(() => state.settings.hifz), legacyQuranV2.settings.hifz, 'the legacy record is never written');
    eq(await p.evaluate(() => { for (let i = 0; i < 15; i++) quranStep(1, i % 2 ? 1 : -1); return state.settings.quran.undo.length; }), 10, 'the undo list keeps the last 10');
    eq(p.errs, []); await p.ctx.close(); });

  await test('New ayahs from Today go to the next ayahs of the current surah with the day total; minus takes the last ones back', async () => {
    const p = await open(seed(legacyQuranV2));
    const r = await p.evaluate(() => {
      const k = todayKey(), out = [];
      ACT['q-new']({ dataset: { d: '1' } }); out.push([quranOf(k).newA, S().hifz[67]]);
      ACT['q-new']({ dataset: { d: '1' } }); ACT['q-new']({ dataset: { d: '-1' } }); out.push([quranOf(k).newA, S().hifz[67]]);
      quranWrite(m => HayatiQuran.union(m, HayatiQuran.range(67, 15)));                     // 67:1-13 and 67:15
      ACT['q-new']({ dataset: { d: '1' } }); out.push(HayatiQuran.surahParts(state.settings.quran.mem, 67));
      saveSettings({ hifzCurrent: null }); ACT['q-new']({ dataset: { d: '1' } }); out.push([quranOf(k).newA, S().hifz[67]]);
      return out; });
    eq(r, [[1, 13], [1, 13], [[1, 15]], [3, 15]], 'the gap is filled first; with no current surah only the day total moves');
    eq(p.errs, []); await p.ctx.close(); });

  /* 2026-12-10.26: the «عندي ٥ دقايق» screen is gone, so its Quick Add half of this check went with it; the pause deck
     and the Explore hifz cards are the two surfaces left that pick ayahs. */
  await test('Passages that do not start at ayah 1: Pause and Explore use only ayahs actually held; the revision schedule names the parts', async () => {
    const p = await open(null);
    await p.evaluate(() => { quranWrite(() => HayatiQuran.union(HayatiQuran.range(2, 255, 2, 257), HayatiQuran.range(67, 1, 67, 5), HayatiQuran.range(67, 7))); saveSettings({ hifzCurrent: 67 }); need('quran'); need('adhkar'); need('hadith'); });
    await p.waitForFunction(() => DATA.quran && DATA.adhkar && DATA.hadith, null, { timeout: 30000 });
    const held = { 2: [255, 256, 257], 67: [1, 2, 3, 4, 5, 7] };
    const r = await p.evaluate(() => {
      const picks = [];
      for (let i = 0; i < 20; i++) buildDeck().cards.filter(c => c.type === 'hifz').forEach(c => picks.push([c.s, c.a]));
      for (let i = 0; i < 10; i++) hifzSet().forEach(x => picks.push([x.s, x.a]));
      const plan = revisionPlan();
      return { picks, next: quranNext(67), counts: S().hifz, rev: revisionCard(), units: plan.groups.flat().map(unitLabel),
        parts: plan.groups.flat().flatMap(u => u.parts.map(([a,b]) => [u.n,a,b])) };
    });
    ok(r.picks.length > 40, 'enough picks: ' + r.picks.length); eq(r.picks.filter(([s, a]) => !(held[s] || []).includes(a)), [], 'every picked ayah is one actually held');
    ok(r.picks.some(([s]) => s === 2) && r.picks.some(([s]) => s === 67), 'both surahs are picked');
    eq([r.next, r.counts], [6, { 2: 3, 67: 6 }], 'the next ayah to memorize is the first one missing');
    eq(Q.union(...r.parts.map(([n,a,b]) => Q.range(n,a,n,b))),
      Q.union(Q.range(2,255,2,257), Q.range(67,1,67,5), Q.range(67,7)), 'the schedule covers exactly the held ayahs');
    ok(r.units.some(x => x.includes('البقرة')) && r.units.some(x => x.includes('الملك')), 'both surahs appear in the rotation');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Backup and import: ranges and sessions round-trip; old backups are converted; merge is per surah; undo import; hostile input is dropped', async () => {
    const a = await open(null);
    const made = await a.evaluate(() => {
      quranWrite(() => HayatiQuran.union(HayatiQuran.range(2, 255, 2, 257), HayatiQuran.juz(30)));
      quranSessionSave({ day: '2026-12-06', kind: 'revise', ranges: HayatiQuran.surah(67), done: HayatiQuran.range(67, 1, 67, 12), status: 'partial' });
      const s2 = quranSessionSave({ day: '2026-12-07', kind: 'new', ranges: HayatiQuran.range(2, 255, 2, 257), status: 'done', fb: 'firm-up', by: 'teacher',
        marks: [{ r: HayatiQuran.range(2, 256), tag: 'similar', t: 'a note' }] });
      quranSessionSave(Object.assign({}, s2, { note: 'edited' }));                     // the same id: edited, not duplicated
      return { list: quranSessionList(), mem: state.settings.quran.mem, s2 };
    });
    eq(made.list.length, 2); eq(made.list[1].note, 'edited'); eq([made.list[0].status, made.list[1].id], ['partial', made.s2.id]); ok(made.list[1].l >= made.list[1].at, 'creation time kept');
    const bk = await a.evaluate(async () => { await saveNow(); return await buildBackup(); });
    eq([bk.schemaVersion, bk.settings.quran.mem, Object.keys(bk.qsessions).length], [5, made.mem, 2]);
    const b = await open(null);
    const rb = await b.evaluate(async bk => { const v = validateBackup(JSON.parse(JSON.stringify(bk))); state.importData = v; await applyImport('replace'); return { ok: v.ok, w: v.warnings, mem: state.settings.quran.mem, list: quranSessionList(), ls: JSON.parse(localStorage.getItem('hayati-v1')).schemaVersion }; }, bk);
    eq([rb.ok, rb.w, rb.mem, rb.list, rb.ls], [true, [], made.mem, made.list, 5], 'replace: identical ranges and sessions');
    /* an old backup (schema 2, legacy hifz only) */
    const c = await open(null);
    const rc = await c.evaluate(async bk => { const v = validateBackup(bk); const conv = v.clean.settings.quran.mem; state.importData = v; await applyImport('replace'); return { conv, mem: state.settings.quran.mem, hifz: state.settings.hifz, days: state.days }; },
      Object.assign({ format: 'hayati-backup' }, legacyQuranV2));
    eq([rc.conv, rc.mem, rc.hifz, rc.days], [expected, expected, legacyQuranV2.settings.hifz, legacyQuranV2.days], 'converted on the way in, legacy record and days kept');
    /* merge: a surah this device has keeps its passages; a surah it lacks comes from the backup; undo import restores */
    const rd = await c.evaluate(async () => {
      quranWrite(() => HayatiQuran.union(HayatiQuran.range(2, 1, 2, 10), HayatiQuran.range(3, 1, 3, 3)));
      const before = clone(state.settings.quran.mem);
      const imp = { schemaVersion: 3, settings: { quran: { v: 1, mem: HayatiQuran.union(HayatiQuran.range(2, 1, 2, 20), HayatiQuran.range(3, 1, 3, 5), HayatiQuran.range(18, 1, 18, 10)), undo: [] } },
        qsessions: { x1: { day: '2026-12-05', kind: 'read', ranges: HayatiQuran.page(3), status: 'done' } } };
      const v = validateBackup(imp); state.importData = v; await applyImport('merge');
      const merged = { counts: S().hifz, sessions: quranSessionList().map(s => s.id) };
      await undoImport(); return { merged, undone: [state.settings.quran.mem, before], sessionsAfterUndo: quranSessionList().length };
    });
    eq(rd.merged, { counts: { 2: 10, 3: 3, 18: 10 }, sessions: ['x1'] }); eq(rd.undone[0], rd.undone[1], 'undo import restores the earlier inventory'); eq(rd.sessionsAfterUndo, 0);
    /* hostile ranges, inventories and sessions */
    const rh = await c.evaluate(() => {
      const v = validateBackup(JSON.parse('{"settings":{"quran":{"v":1,"mem":[[1,5],[0,3],[5,2],"x",[6,99999],[7,9]],"undo":[{"mem":[[1,2]]},7]}},"qsessions":{"ok":{"day":"2026-12-01","kind":"revise","ranges":[[1,7]],"status":"done"},"bad":{"day":"x","kind":"revise","ranges":[[1,7]]},"empty":{"day":"2026-12-01","kind":"new","ranges":[]},"__proto__":{"day":"2026-12-01","kind":"new","ranges":[[1,1]]}}}'));
      const w = validateBackup({ settings: { quran: 'x', hifz: { 2: 5 } } });
      return { ok: v.ok, mem: v.clean.settings.quran.mem, warn: v.warnings, sess: Object.keys(v.clean.qsessions), polluted: ({}).day, w: w.warnings, wq: w.clean.settings.quran.mem };
    });
    eq([rh.ok, rh.mem, rh.sess, rh.polluted], [true, [[1, 5], [7, 9]], ["ok"], undefined]); eq(rh.warn, ['skipped-ranges:5', 'skipped-sessions:2']);
    eq([rh.w, rh.wq], [['skipped-quran'], Q.range(2, 1, 2, 5)], 'an unusable inventory is dropped and the legacy record converted instead');
    eq([a.errs, b.errs, c.errs], [[], [], []]); await a.ctx.close(); await b.ctx.close(); await c.ctx.close(); });

  await test('Data integrity: a broken undo snapshot never replaces memorization; a stored "done" never confirms unconfirmed passages; impossible days are dropped', async () => {
    const p = await open(null); await p.addScriptTag({ url: url + 'js/projections.js' });   // loaded on demand in the app
    const r = await p.evaluate(async () => {
      const Q = HayatiQuran, inv = Q.union(Q.juz(26), Q.juz(27), Q.juz(28), Q.juz(29), Q.juz(30));
      const ses = (day, extra) => Object.assign({ day, kind: 'revise', ranges: Q.range(2, 1, 2, 20) }, extra);
      const imp = async bk => { const v = validateBackup(bk); state.importData = v; await applyImport('replace'); return v.warnings; };
      /* a corrupt undo snapshot: on import, and in a stored inventory */
      const w1 = await imp({ schemaVersion: 3, settings: { quran: { v: 1, mem: inv, undo: [{ mem: 'broken' }] } } });
      const u1 = quranUndo(), m1 = clone(state.settings.quran.mem);
      state.settings.quran = { v: 1, mem: inv, at: null, undo: [{ mem: [[1, 5], [0, 3]] }] }; const u2 = quranUndo(), m2 = clone(state.settings.quran.mem);
      const w3 = await imp({ schemaVersion: 3, settings: { quran: { v: 1, mem: inv, undo: [{ mem: [[1, 5], 'x'] }, { at: 't', mem: [] }, { mem: null }] } } });
      const kept = clone(state.settings.quran.undo), u3 = quranUndo(), m3 = clone(state.settings.quran.mem);
      /* contradictory and impossible sessions: on import, in stored records, and in the projection */
      const w4 = await imp({ schemaVersion: 3, settings: {}, qsessions: { five: ses('2026-12-03', { done: Q.range(2, 1, 2, 5), status: 'done' }), none: ses('2026-12-04', { done: [], status: 'done' }),
        feb: ses('2026-02-31'), c100: ses('2100-02-29'), apr: ses('2026-04-31'), m13: ses('2026-13-01'), leap: ses('2028-02-29') } });
      const imported = quranSessionList().map(s => [s.id, s.status, Q.count(s.done)]);
      state.qsessions.raw = ses('2026-12-05', { done: Q.range(2, 1, 2, 5), status: 'done' }); state.qsessions.rawfeb = ses('2026-02-30', { status: 'done' });
      const listed = quranSessionList().filter(s => s.id.startsWith('raw')).map(s => [s.id, s.status, Q.count(s.done)]);
      const projected = HayatiData.quranSessions({ qsessions: state.qsessions }).filter(s => s.id.startsWith('raw')).map(s => [s.id, s.status, Q.count(s.done)]);
      /* the trusted write: status "done" without a list confirms the whole session; an explicit empty list does not */
      const all = quranSessionSave(ses('2026-12-06', { status: 'done' })), empty = quranSessionSave(ses('2026-12-06', { status: 'done', done: [] }));
      return { w1, u1, m1, u2, m2, w3, kept, u3, m3, inv, w4, imported, listed, projected, all: [all.status, Q.count(all.done)], empty: [empty.status, Q.count(empty.done)] };
    });
    eq([r.w1, r.u1, r.m1], [['skipped-ranges:1'], false, r.inv], 'imported: the broken snapshot is dropped and counted; undo has nothing to restore; the 1726 ayahs stay');
    eq([r.u2, r.m2], [false, r.inv], 'stored: undo refuses a snapshot that is not whole');
    eq([r.w3, r.kept, r.u3, r.m3], [['skipped-ranges:2'], [{ at: 't', mem: [] }], true, []], 'an explicitly empty snapshot is a real earlier state and can be restored');
    eq(r.w4, ['skipped-sessions:4']); eq(r.imported, [['five', 'partial', 5], ['none', 'planned', 0], ['leap', 'planned', 0]], 'imported sessions keep only what was confirmed');
    eq([r.listed, r.projected], [[['raw', 'partial', 5]], [['raw', 'partial', 5]]], 'stored records are read the same way, in the app and in the projection');
    eq([r.all, r.empty], [['done', 20], ['planned', 0]]);
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
