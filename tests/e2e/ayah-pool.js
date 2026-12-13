// Explore's ayah share. For one commit (2026-12-13, Stage 6) Explore drew its ayahs from a hand-picked list of 90 in
// js/explore-ayat.js, so ayahs were 5% of every set against 1,335 hadith and 267 adhkar, and the owner asked for the old
// proportion back. The pool is the whole Quran; the weaving in islCorpusIds() was never the problem.
//
// What these tests hold down, so neither can come back silently:
//   - the pool is every ayah of the Quran, including ayahs no hand-picked list would carry;
//   - the ring's share is about 80% ayahs / 17% hadith / 3% adhkar, and the first 600-item batch keeps it;
//   - every id in the ring builds a card, so a bigger pool is not a pool of dead ids;
//   - no hand-picked list is referenced again.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROOT = path.resolve(__dirname, '../..');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light' });
    await ctx.clock.setFixedTime(new Date('2026-12-13T11:10:00Z'));
    const d = populated('2026-12-13'); d.settings.explore = { interests: ['islam', 'general', 'science'] };
    await ctx.addInitScript(x => { localStorage.setItem('hayati-v1', x); localStorage.setItem('hayati-lang', 'ar'); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#explore'); await settle(p, 2000);
    await p.evaluate(() => { need('quran'); need('hadith'); need('adhkar'); });
    await p.waitForFunction(() => !!(DATA.quran && DATA.hadith && DATA.adhkar), null, { timeout: 20000 });
    return p;
  };

  await test('the pool is the whole Quran, not a hand-picked list', async () => {
    const p = await mk();
    const r = await p.evaluate(() => { const ids = islCorpusIds();
      const ay = ids.filter(i => /^isl-ayah-/.test(i)).map(i => i.replace('isl-ayah-', ''));
      return { total: QURAN_TOTAL(), ayahs: ay.length, has: ['2-1', '114-6', '55-1', '18-10'].map(k => ay.includes(k)),
        first: ids[0], last: ids[ids.length - 1] }; });
    eq(r.ayahs, r.total, 'every ayah of the Quran is in the ring');
    eq(r.total, 6236, 'and the Quran is 6,236 ayahs');
    ok(r.has.every(Boolean), 'ayahs outside any short-ayah list are in it: ' + JSON.stringify(r.has));
    eq(p.errs, []); await p.ctx.close(); });

  await test('the share is about 80% ayahs / 17% hadith / 3% adhkar, and the first batch keeps it', async () => {
    const p = await mk();
    const r = await p.evaluate(() => {
      const count = ids => ({ ayah: ids.filter(i => /^isl-ayah-/.test(i)).length, hadith: ids.filter(i => /^isl-hadith-/.test(i)).length, dhikr: ids.filter(i => /^isl-dhikr-/.test(i)).length });
      const ring = islCorpusIds(), rc = count(ring), batch = count(islamicItems().map(x => x.id));
      const pct = (n, t) => Math.round(n / t * 100) / 100;
      return { n: ring.length, rc, ringPct: { ayah: pct(rc.ayah, ring.length), hadith: pct(rc.hadith, ring.length), dhikr: pct(rc.dhikr, ring.length) },
        batchN: batch.ayah + batch.hadith + batch.dhikr, bc: batch, batchPct: { ayah: pct(batch.ayah, batch.ayah + batch.hadith + batch.dhikr) } }; });
    eq(r.n, 7838, 'the ring is 6,236 ayahs + 1,335 hadith + 267 adhkar');
    ok(r.ringPct.ayah >= 0.75 && r.ringPct.ayah <= 0.85, 'ayahs are about 80% of the ring: ' + r.ringPct.ayah);
    ok(r.ringPct.hadith >= 0.12 && r.ringPct.hadith <= 0.20, 'hadith keep their share: ' + r.ringPct.hadith);
    ok(r.ringPct.dhikr >= 0.01 && r.ringPct.dhikr <= 0.08, 'adhkar keep their share: ' + r.ringPct.dhikr);
    eq(r.batchN, 600, 'the first batch is 600');
    ok(r.batchPct.ayah >= 0.60, 'and it carries ayahs from the first set, not hadith alone: ' + r.batchPct.ayah);
    eq(p.errs, []); await p.ctx.close(); });

  await test('every id in the ring builds a card', async () => {
    const p = await mk();
    const r = await p.evaluate(() => { const ids = islCorpusIds();
      const sample = ids.filter((_, i) => i % 97 === 0).concat([ids[0], ids[ids.length - 1]]);
      const bad = sample.filter(id => !islamicById(id));
      return { checked: sample.length, bad: bad.slice(0, 5) }; });
    ok(r.checked > 70, 'the sample is wide: ' + r.checked);
    eq(r.bad, [], 'no dead ids in the ring');
    eq(p.errs, []); await p.ctx.close(); });

  await test('no hand-picked ayah list is referenced again', async () => {
    const list = path.join(ROOT, 'js/explore-ayat.js');
    eq(fs.existsSync(list), false, 'js/explore-ayat.js is gone');
    const hits = [];
    for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(n => n.endsWith('.js'))){
      fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').split('\n').forEach((line, i) => { if (/EX_AYAT|explore-ayat/.test(line)) hits.push('js/' + f + ':' + (i + 1)); });
    }
    eq(hits, [], 'no source line draws ayahs from a hand-picked list');
  });

  summary();
  await browser.close(); server.close();
})();
