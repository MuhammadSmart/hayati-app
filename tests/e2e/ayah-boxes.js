// The tap rule: a point on a page resolves to the ayah whose rectangle holds it, and a point inside more than one ayah
// resolves to nothing. The app no longer ships a coordinate map (see NOTICE.md section 1), so the rule is held to a
// hand-written fixture, and the last test here holds the repository to shipping no map at all.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const FIX = require('../fixtures/ayah-rects-synthetic.json');
const ROOT = path.resolve(__dirname, '../..');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', serviceWorkers: 'block' });
  const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  await page.goto(url + '#today'); await settle(page);

  await test('The fixture is well formed and holds the cases the rule has to answer', async () => {
    eq([FIX.v, FIX.w, FIX.h], [1, 1024, 1656], 'version and page size');
    eq(FIX.pages.length, 1, 'one hand-written page');
    const ayat = FIX.pages[0].ayat;
    eq(ayat.map(e => [e[0], e[1]]), [[1, 1], [1, 2]], 'two ayat on the page');
    let bad = 0;
    for (const e of ayat) for (const b of e[2]) {
      const [x0, y0, x1, y1] = b;
      if (!(x0 >= 0 && y0 >= 0 && x1 <= FIX.w && y1 <= FIX.h && x0 < x1 && y0 < y1)) bad++;
    }
    eq(bad, 0, 'every rectangle has area and sits inside the page');
    ok(ayat[0][2].length > 1, 'one ayah runs over more than one rectangle');
    ok(FIX.probes.some(q => q.expect === null && /at once/.test(q.why)), 'the fixture holds a point inside two ayat');
    ok(FIX.probes.some(q => q.expect === null && /bare paper/.test(q.why)), 'and a point on bare paper');
  });

  await test('Every labelled point resolves the way the fixture says, and two ayat at once resolve to nothing', async () => {
    const got = await page.evaluate(([fx, probes]) => probes.map(q => ({
      hits: window.AYA_HITS(fx, q.pg, q.x, q.y).map(e => [e[0], e[1]]),
      at: window.AYA_AT(fx, q.pg, q.x, q.y)
    })), [FIX, FIX.probes]);
    const wrong = FIX.probes.map((q, i) => ({ q: q, got: got[i] })).filter(x => {
      const answer = x.got.hits.length === 1 ? x.got.hits[0] : null;   /* one ayah opens, more than one opens nothing */
      return JSON.stringify(answer) !== JSON.stringify(x.q.expect);
    });
    eq(wrong.length, 0, 'points resolved differently from the fixture: ' + JSON.stringify(wrong.slice(0, 2)));
    for (let i = 0; i < FIX.probes.length; i++) {
      const q = FIX.probes[i], g = got[i];
      if (q.expect) eq(g.at, { s: q.expect[0], a: q.expect[1], page: q.pg }, q.why + ': the rule answers that ayah');
      else eq(g.at, null, q.why + ': the rule answers nothing');
    }
    const overlap = got[FIX.probes.findIndex(q => /at once/.test(q.why))];
    eq(overlap.hits.length, 2, 'the overlapping point answers both ayat, which is why the rule refuses it');
  });

  await test('A page or a map the rule has never seen answers nothing instead of throwing', async () => {
    const out = await page.evaluate(fx => [
      window.AYA_HITS(fx, 9, 150, 120).length,
      window.AYA_HITS({ pages: [] }, 1, 150, 120).length,
      window.AYA_HITS({ pages: [{ p: 1 }] }, 1, 150, 120).length,
      window.AYA_HITS(null, 1, 150, 120).length,
      window.AYA_AT({ pages: [] }, 1, 150, 120)
    ], FIX);
    eq(out, [0, 0, 0, 0, null], 'no page, no ayat, or no map: nothing answers');
  });

  await test('The app ships no coordinate map, and nothing in it reaches for one', async () => {
    ok(!fs.existsSync(path.join(ROOT, 'quran/ayah-boxes.json')), 'no coordinate map in the tree');
    ok(!fs.existsSync(path.join(ROOT, 'tools/quran-panel/build-boxes.py')), 'and no converter for one');
    ok(!fs.existsSync(path.join(ROOT, 'tools/quran-panel/make-fixture.py')), 'nor the fixture reader');
    for (const f of ['js/app.js', 'sw.js', 'index.html']) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
      ok(!/ayah-boxes|ayahinfo/.test(s), f + ' does not name the removed map');
      ok(!/PANEL\.boxes/.test(s), f + ' has no code path waiting for a map');
    }
    const fx = fs.readFileSync(path.join(ROOT, 'tests/fixtures/ayah-rects-synthetic.json'), 'utf8');
    ok(!/"src"|ayahinfo/.test(fx), 'the fixture names no source database, because it was written by hand');
  });

  await test('The release ships no geometry anywhere: no measured fixture, and no reference outside the prose', async () => {
    const PROSE = /^(docs\/|CHANGELOG\.md$|NOTICE\.md$|tools\/quran-panel\/README\.md$)/;
    /* tools/mobile names the two paths only to refuse them: the allowlist lists what must never be staged, and the
       validator and its test assert that it never is. Nothing there fetches or reads them, and the checks above, which
       look at js/, sw.js and index.html, still hold. A new file under tools/mobile is not covered by this exception. */
    const REFUSAL = /^tools\/mobile\/(allowlist\.json|validate-stage\.mjs|stage\.test\.mjs)$/;
    const SELF = 'tests/e2e/ayah-boxes.js'; // this file names what it forbids, so it is not a reference
    const SKIP = new Set(['.git', 'node_modules', 'downloads']);
    const files = [];
    const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else files.push(path.relative(ROOT, p));
    } };
    walk(ROOT);
    const hits = [];
    for (const rel of files) {
      if (/^tests\/fixtures\/ayah-rects[^/]*\.json$/.test(rel) && rel !== 'tests/fixtures/ayah-rects-synthetic.json') { hits.push('geometry fixture ' + rel); continue; }
      if (rel === SELF || PROSE.test(rel) || REFUSAL.test(rel) || !/\.(js|json|html|css|mjs|webmanifest)$/.test(rel)) continue;
      if (/ayah-boxes|ayahinfo/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) hits.push('reference in ' + rel);
    }
    eq(hits, [], 'nothing in the tree carries the geometry or reaches for it');
    ok(!fs.existsSync(path.join(ROOT, 'tests/fixtures/ayah-rects.json')), 'the measured fixture is gone');
  });

  eq(page.errs, []);
  await ctx.close(); await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
