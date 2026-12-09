// The tap rule: a point on a page resolves to the ayah whose rectangle holds it, and a point inside more than one ayah
// resolves to nothing. The app no longer ships a coordinate map (see NOTICE.md section 1), so the rule is held to a
// hand-written fixture, and the last test here holds the repository to shipping no map at all.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { serve, launch, settle, test, eq, ok, summary, tempDir } = require('./lib');
const FIX = require('../fixtures/ayah-rects-synthetic.json');
const ROOT = path.resolve(__dirname, '../..');

/* ---------- the restricted-asset scan, as a function so the tests at the end can aim it at a tree they wrote ----------
   The map Quran Foundation's terms do not allow was removed in 5b60c0b. Keeping it out is a rule about the whole tree,
   so it is checked three ways: the exact bytes (a digest catches a copy under another name), the shape (a reformatted
   map is still a map), and the name (code that reaches for one). */
const POLICY = require('../../tools/mobile/restricted.json'); // the one place the policy is written down
const RESTRICTED = {
  paths: POLICY.paths,
  /* the SHA-256 of the two removed blobs, taken from 5b60c0b^ (1,703,582 and 43,423 bytes). A digest is not the content:
     it is what lets this test, and the packager, recognise the content anywhere it reappears. */
  digests: POLICY.digests,
  tokens: new RegExp(POLICY.tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')),
  shape: POLICY.shape // the real map has 604 pages and 87,932 rectangles; a hand-written fixture has one page
};
const PROSE = /^(docs\/|CHANGELOG\.md$|NOTICE\.md$|tools\/quran-panel\/README\.md$)/; // these explain the removal
const SELF = 'tests/e2e/ayah-boxes.js'; // this file names what it forbids, so it is not a reference
const SYNTHETIC = 'tests/fixtures/ayah-rects-synthetic.json'; // hand-written, one page, three rectangles
const ALLOWLIST = 'tools/mobile/allowlist.json'; // names the map only to refuse it; checked structurally below
const POLICY_JSON = 'tools/mobile/restricted.json'; // the denial list itself; checked structurally below
const SKIP = new Set(['.git', 'node_modules', 'downloads', 'dist']);
const TEXT = /\.(js|json|html|css|mjs|webmanifest)$/;

function looksLikeMap(o, shape = RESTRICTED.shape) {
  const pages = o && (o.pages || o.p);
  if (!Array.isArray(pages)) return false;
  let rects = 0;
  for (const pg of pages) {
    const ayat = pg && (pg.ayat || pg.a);
    if (!Array.isArray(ayat)) continue;
    for (const e of ayat) { const boxes = e && (e[2] || e[1]); if (Array.isArray(boxes)) rects += boxes.length; }
  }
  return pages.length >= shape.pages || rects >= shape.rects;
}

/* The allowlist may name the removed files in one place only: its excluded list, marked "restricted". Anywhere else is a
   hit, because a path that is not excluded could be staged, and this file is not prose. */
function checkAllowlist(list, restricted) {
  const hits = [];
  const named = p => restricted.paths.includes(p) || restricted.tokens.test(String(p));
  for (const e of list.entries || []) if (e && named(e.path)) hits.push('the allowlist lists ' + e.path + ' as a file to stage');
  for (const x of list.excluded || []) if (x && named(x.path) && x.status !== 'restricted') hits.push('the allowlist excludes ' + x.path + ' as "' + x.status + '", not "restricted"');
  const rest = JSON.stringify({ entries: list.entries || [], excluded: (list.excluded || []).filter(x => !x || !named(x.path)) });
  if (restricted.tokens.test(rest)) hits.push('the allowlist names the map outside its excluded entry');
  return hits;
}

/* The restricted list is a denial list, so it has to name the thing it forbids. It may carry nothing else: exactly the
   two paths, exactly the two digests, the two tokens, and a shape threshold no smaller than the real map. Anything more
   would be a place to hide content behind an exemption. */
function checkPolicy(o, restricted) {
  const hits = [];
  const want = ['quran/ayah-boxes.json', 'tests/fixtures/ayah-rects.json'];
  if (JSON.stringify(o.paths) !== JSON.stringify(want)) hits.push('the restricted list must name exactly the two removed files');
  const digests = Object.keys(o.digests || {});
  if (digests.length !== 2 || digests.some(d => !/^[0-9a-f]{64}$/.test(d))) hits.push('the restricted list must carry exactly the two digests');
  const extra = Object.keys(o).filter(k => !['note', 'paths', 'digests', 'tokens', 'shape'].includes(k));
  if (extra.length) hits.push('the restricted list carries keys it should not: ' + extra.join(', '));
  if ((o.tokens || []).some(t => !restricted.tokens.test(t))) hits.push('the restricted list names something outside the two tokens');
  if (!(o.shape && o.shape.pages >= 50 && o.shape.rects >= 500)) hits.push('the shape threshold is lower than the real map, so a map could pass');
  return hits;
}

function scanTree(root, opts = {}) {
  const restricted = opts.restricted || RESTRICTED;
  const hits = [], files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else files.push(path.relative(root, p).split(path.sep).join('/'));
  } };
  walk(root);
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(root, rel));
    const digest = crypto.createHash('sha256').update(buf).digest('hex');
    if (restricted.digests[digest]) { hits.push('restricted bytes under the name ' + rel + ' (' + restricted.digests[digest] + ')'); continue; }
    if (rel === ALLOWLIST) { try { hits.push(...checkAllowlist(JSON.parse(buf.toString('utf8')), restricted)); } catch (e) { hits.push(rel + ' is not valid JSON: ' + e.message); } continue; }
    if (rel === POLICY_JSON) { try { hits.push(...checkPolicy(JSON.parse(buf.toString('utf8')), restricted)); } catch (e) { hits.push(rel + ' is not valid JSON: ' + e.message); } continue; }
    if (rel === SELF || PROSE.test(rel) || !TEXT.test(rel)) continue;
    const text = buf.toString('utf8');
    if (restricted.tokens.test(text)) hits.push('reference in ' + rel);
    if (rel.endsWith('.json') && rel !== SYNTHETIC && /"(pages|ayat)"\s*:/.test(text)) {
      try { if (looksLikeMap(JSON.parse(text), restricted.shape)) hits.push('geometry in ' + rel); } catch (e) {}
    }
  }
  return { hits, files };
}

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
    const { hits, files } = scanTree(ROOT);
    eq(hits, [], 'nothing in the tree carries the geometry or reaches for it (' + files.length + ' files scanned)');
    ok(!fs.existsSync(path.join(ROOT, 'quran/ayah-boxes.json')), 'the coordinate map is gone from the tree');
    ok(!fs.existsSync(path.join(ROOT, 'tests/fixtures/ayah-rects.json')), 'the measured fixture is gone');
    ok(!fs.existsSync(path.join(ROOT, 'tools/quran-panel/build-boxes.py')), 'and no converter for one');
  });

  await test('The scan is aimed at trees that are wrong, so a green result above means something', async () => {
    const list = (extra = {}) => ({ version: 1, entries: [{ path: 'js/app.js', class: 'A', licence: 'project', noticeRef: 'project: x' }], excluded: [], ...extra });
    const tree = (name, files) => {
      const d = tempDir('ayah-scan-' + name);
      for (const [rel, body] of Object.entries(files)) {
        const p = path.join(d, rel);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body));
      }
      return d;
    };
    const hits = (name, files, opts) => scanTree(tree(name, files), opts).hits;

    eq(hits('clean', { 'js/app.js': 'console.log(1)', [ALLOWLIST]: list({ excluded: [{ path: 'quran/ayah-boxes.json', status: 'restricted', reason: 'not shipped' }] }) }), [],
      'a tree with no geometry, and an allowlist that only refuses the map, passes');

    ok(hits('fetch', { 'js/boot.js': 'fetch("quran/ayah-boxes.json")' }).some(h => /reference in js\/boot\.js/.test(h)),
      'code that reaches for the map is a hit');
    ok(hits('entry', { [ALLOWLIST]: list({ entries: [{ path: 'quran/ayah-boxes.json', class: 'B', licence: 'project', noticeRef: 'project: x' }] }) }).some(h => /as a file to stage/.test(h)),
      'an allowlist entry for the map is a hit, because that path could be staged');
    ok(hits('status', { [ALLOWLIST]: list({ excluded: [{ path: 'quran/ayah-boxes.json', status: 'documented', reason: 'x' }] }) }).some(h => /not "restricted"/.test(h)),
      'excluding the map under any other status is a hit');
    ok(hits('note', { [ALLOWLIST]: list({ excluded: [{ path: 'x.json', status: 'authoring', reason: 'see quran/ayah-boxes.json' }] }) }).some(h => /outside its excluded entry/.test(h)),
      'naming the map in an unrelated note is a hit');

    /* a synthetic blob stands in for the removed file: the rule is the digest, and no real byte is needed to test it */
    const blob = '{"pages":[{"p":1,"ayat":[[1,1,[[0,0,10,10]]]]}]}';
    const digest = crypto.createHash('sha256').update(blob).digest('hex');
    const renamed = { ...RESTRICTED, digests: { [digest]: 'a synthetic stand-in for the map' } };
    ok(hits('renamed', { 'assets/notes.json': blob }, { restricted: renamed }).some(h => /restricted bytes under the name assets\/notes\.json/.test(h)),
      'the same bytes under another name are a hit, whatever the file is called');
    ok(hits('renamed-clean', { 'js/app.js': 'x' }, { restricted: renamed }).length === 0,
      'and a tree without them is still clean, so the digest rule is not simply failing everything');
    ok(hits('policy-extra', { [POLICY_JSON]: { ...POLICY, extra: 'a place to hide things' } }).some(h => /keys it should not/.test(h)),
      'a restricted list carrying anything beyond the policy is a hit');
    ok(hits('policy-short', { [POLICY_JSON]: { ...POLICY, paths: ['quran/ayah-boxes.json'] } }).some(h => /exactly the two removed files/.test(h)),
      'a restricted list that has quietly dropped one of the two files is a hit');

    const map = { v: 1, w: 1024, h: 1656, pages: Array.from({ length: 60 }, (_, i) => ({ p: i + 1, ayat: [[1, 1, [[0, 0, 10, 10]]]] })) };
    ok(hits('reshaped', { 'data/geometry.json': map }).some(h => /geometry in data\/geometry\.json/.test(h)),
      'a map re-serialised under a new name and shape is still a hit');
    ok(looksLikeMap(require('../fixtures/ayah-rects-synthetic.json')) === false,
      'and the hand-written fixture is not mistaken for one, which is why it can stay');
  });

  eq(page.errs, []);
  await ctx.close(); await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
