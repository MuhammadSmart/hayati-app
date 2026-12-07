// Quran Journey A (js/quran-core.js): the canonical passage model. Pure node tests, no browser. Synthetic data only.
// The structural tables are checked against the corpus itself (quran.json), ayah by ayah; the set operations against a brute-force
// bitmap of all 6236 ayahs on random sets; the legacy conversion against the old hifzTotal.
const { test, eq, ok, summary } = require('./lib');
const Q = require('../../js/quran-core.js');
const D = require('../../js/projections.js');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '../..');
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, 'quran.json'), 'utf8'));
const APP = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const appConst = name => JSON.parse(APP.match(new RegExp(`const ${name} = (\\[[^\\]]+\\])`))[1]);
/* a seeded generator, so a failure can be replayed */
const rng = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const bits = set => { const b = new Uint8Array(Q.TOTAL + 2); for (const [a, z] of set) for (let g = a; g <= z; g++) b[g] = 1; return b; };
const fromBits = b => { const out = []; for (let g = 1; g <= Q.TOTAL; g++) if (b[g]) { if (out.length && out[out.length - 1][1] === g - 1) out[out.length - 1][1] = g; else out.push([g, g]); } return out; };
const canonical = set => set.every(([a, b], i) => Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b <= Q.TOTAL && a <= b && (i === 0 || a > set[i - 1][1] + 1));
const randomSet = (r, n) => Array.from({ length: n }, () => { const a = 1 + Math.floor(r() * Q.TOTAL), len = Math.floor(r() * (r() < .2 ? 900 : 40)); return [a, Math.min(Q.TOTAL, a + len)]; });
/* the old hifzTotal (js/app.js) on a legacy record */
const oldTotal = h => Object.entries(h).reduce((a, [n, v]) => a + Math.min(Math.max(v, 0), Q.AYAHS[n - 1] || 0), 0);

(async () => {
  await test('Metadata: the generated tables are exactly what quran.json gives, and agree with the app\'s own constants', async () => {
    const { buildMeta, block } = await import(pathToFileURL(path.join(ROOT, 'tools/quran/build-meta.mjs')).href);
    const m = buildMeta(corpus);
    eq([Q.AYAHS, Q.PAGE_START, Q.RUB_START], [m.ayahs, m.page, m.rub]);
    ok(fs.readFileSync(path.join(ROOT, 'js/quran-core.js'), 'utf8').includes(block(m)), 'js/quran-core.js holds the generated block unchanged');
    eq([Q.TOTAL, Q.AYAHS.length, Q.PAGE_START.length, Q.JUZ_START.length, Q.HIZB_START.length, Q.RUB_START.length], [6236, 114, 604, 30, 60, 240]);
    eq(Q.AYAHS, appConst('AYAHS'), 'AYAHS in js/app.js');
    eq(Q.JUZ_START.map(g => Q.unitOf(g).page), appConst('JUZ_START'), 'the page each juz starts on, as js/app.js has it');
    eq(Q.JUZ_START.map(g => Q.sa(g).join(':')), ['1:1', '2:142', '2:253', '3:93', '4:24', '4:148', '5:82', '6:111', '7:88', '8:41', '9:93', '11:6', '12:53', '15:1', '17:1',
      '18:75', '21:1', '23:1', '25:21', '27:56', '29:46', '33:31', '36:28', '39:32', '41:47', '46:1', '51:31', '58:1', '67:1', '78:1'], 'the 30 juz starts');
  });

  await test('Metadata: every one of the 6236 ayahs gets the page, juz and rub the corpus gives it, and addresses round-trip', () => {
    let g = 0, bad = [];
    corpus.s.forEach((s, i) => s.a.forEach((_, k) => { g++; const u = Q.unitOf(g);
      if (u.s !== i + 1 || u.a !== k + 1 || u.page !== s.p[k] || u.juz !== s.j[k] || u.rub !== s.h[k] || u.hizb !== Math.ceil(s.h[k] / 4) || Q.gid(i + 1, k + 1) !== g) bad.push(`${i + 1}:${k + 1}`); }));
    eq(bad.slice(0, 5), []); eq(g, Q.TOTAL);
    eq([Q.gid(0, 1), Q.gid(115, 1), Q.gid(1, 8), Q.gid(2, 0), Q.gid(1.5, 1), Q.gid('2', 1)], [0, 0, 0, 0, 0, 0], 'invalid addresses');
    eq([Q.sa(0), Q.sa(6237), Q.sa(1.5), Q.unitOf(-1)], [null, null, null, null]);
  });

  await test('Boundaries: every kind of unit covers the Quran exactly once, in order, with its last portion included', () => {
    for (const [unit, n] of [['surah', 114], ['page', 604], ['juz', 30], ['hizb', 60], ['rub', 240]]) {
      let next = 1, sum = 0;
      for (let k = 1; k <= n; k++) { const s = Q[unit](k); eq(s.length, 1, `${unit} ${k} is one range`); eq(s[0][0], next, `${unit} ${k} starts right after ${unit} ${k - 1}`); next = s[0][1] + 1; sum += Q.count(s); }
      eq([next - 1, sum], [Q.TOTAL, Q.TOTAL], `${unit}: ends on the last ayah and counts every ayah once`);
      eq([Q[unit](0), Q[unit](n + 1), Q[unit](1.5)], [[], [], []], `${unit}: out of range is empty`);
    }
    eq(Q.page(1), Q.range(1, 1, 1, 7)); eq(Q.page(2), Q.range(2, 1, 2, 5)); eq(Q.page(604), Q.range(112, 1, 114, 6), 'the last page holds the last three surahs');
    eq(Q.juz(1), Q.range(1, 1, 2, 141)); eq(Q.juz(2), Q.range(2, 142, 2, 252)); eq(Q.juz(30), Q.range(78, 1, 114, 6));
    eq(Q.hizb(1), Q.range(1, 1, 2, 74)); eq(Q.rub(240), [[Q.RUB_START[239], 6236]]); eq(Q.surah(114), [[6231, 6236]]);
    eq(Q.pages(582, 604), Q.juz(30), 'pages 582 to 604 are exactly juz 30'); eq([Q.pages(5, 4), Q.pages(0, 3), Q.pages(600, 605)], [[], [], []]);
    eq(Q.range(2, 255, 2, 257), [[Q.gid(2, 255), Q.gid(2, 257)]]); eq(Q.range(2, 255), [[Q.gid(2, 255), Q.gid(2, 255)]]);
    eq([Q.range(2, 257, 2, 255), Q.range(2, 287), Q.range(3, 1, 2, 5)], [[], [], []], 'a backwards or impossible range is empty');
  });

  await test('Sets: union, subtraction, intersection, overlap, containment and counts match a brute-force bitmap on random sets', () => {
    const r = rng(20261207);
    for (let t = 0; t < 300; t++) {
      const A = Q.normalize(randomSet(r, 1 + Math.floor(r() * 12))), B = Q.normalize(randomSet(r, Math.floor(r() * 12))), a = bits(A), b = bits(B);
      ok(canonical(A) && canonical(B), 'normalize gives a canonical set');
      const or = new Uint8Array(a.length), minus = new Uint8Array(a.length), and = new Uint8Array(a.length);
      for (let g = 1; g <= Q.TOTAL; g++) { or[g] = a[g] | b[g]; minus[g] = a[g] & !b[g]; and[g] = a[g] & b[g]; }
      eq(Q.union(A, B), fromBits(or), 'union'); eq(Q.subtract(A, B), fromBits(minus), 'subtract'); eq(Q.intersect(A, B), fromBits(and), 'intersect');
      eq(Q.count(A), a.reduce((x, y) => x + y, 0), 'count'); eq(Q.overlaps(A, B), and.some(x => x), 'overlaps');
      eq(Q.contains(A, B), Q.subtract(B, A).length === 0); eq(Q.contains(Q.union(A, B), B), true);
      const g = 1 + Math.floor(r() * Q.TOTAL); eq(Q.has(A, g), !!a[g], 'has');
      eq(Q.count(Q.union(A, B)) + Q.count(Q.intersect(A, B)), Q.count(A) + Q.count(B), 'inclusion and exclusion');
      ok([Q.union(A, B), Q.subtract(A, B), Q.intersect(A, B)].every(canonical), 'results are canonical');
    }
    const input = [[5, 9], [1, 3]]; const copy = JSON.stringify(input); Q.union(input, [[4, 4]]); Q.subtract(input, [[2, 2]]); eq(JSON.stringify(input), copy, 'inputs are never changed');
    eq(Q.normalize([[1, 5], [6, 9], [3, 4], [20, 20], [21, 30]]), [[1, 9], [20, 30]], 'touching and overlapping pairs merge');
    eq(Q.equals([[1, 5], [6, 9]], [[1, 9]]), true);
  });

  await test('Selection: juz, hizb, rub, surahs, pages and ayah ranges resolve to exact ayahs and never count anything twice', () => {
    const last5 = Q.select([26, 27, 28, 29, 30].map(n => ({ t: 'juz', n })));
    eq(last5, [[Q.JUZ_START[25], 6236]], 'the last five juz in one operation'); eq(Q.count(last5), 6236 - Q.JUZ_START[25] + 1);
    const amma = Q.juz(30), mixed = Q.select([{ t: 'juz', n: 30 }, { t: 'surah', n: 78 }, { t: 'pages', from: 582, to: 604 }, { t: 'ayahs', s: 112, a: 1, a2: 4 }]);
    eq([mixed, Q.count(mixed)], [amma, 564], 'a juz, a surah inside it, its pages and an ayah range inside it: 564 ayahs, not more');
    const odd = Q.select([{ t: 'juz', n: 1 }, { t: 'juz', n: 5 }, { t: 'juz', n: 30 }]);
    eq(odd.length, 3, 'non-consecutive juz stay separate ranges'); eq(Q.count(odd), Q.count(Q.juz(1)) + Q.count(Q.juz(5)) + Q.count(Q.juz(30)));
    eq(Q.select([{ t: 'hizb', n: 1 }, { t: 'hizb', n: 2 }]), Q.juz(1), 'two hizb are a juz'); eq(Q.select([1, 2, 3, 4].map(n => ({ t: 'rub', n }))), Q.hizb(1), 'four rub are a hizb');
    eq(Q.select([{ t: 'all' }, { t: 'juz', n: 3 }]), [[1, 6236]]);
    eq(Q.select([{ t: 'juz', n: 31 }, { t: 'surah', n: 0 }, { t: 'pages', from: 9, to: 2 }, { t: 'nope' }, null, 'x']), [], 'unknown or impossible items select nothing');
    eq(Q.select('juz 30'), []);
  });

  await test('Coverage: a juz that splits surahs, and a surah inside a juz, are complete or partial exactly', () => {
    const j2 = Q.coverage(Q.juz(2), 'surah').filter(c => c.state !== 'none');
    eq(j2, [{ n: 2, total: 286, have: 111, state: 'partial' }], 'juz 2 is part of al-Baqarah only (2:142 to 2:252)');
    const j3 = Q.coverage(Q.juz(3), 'surah').filter(c => c.state !== 'none').map(c => [c.n, c.have, c.state]);
    eq(j3, [[2, 34, 'partial'], [3, 92, 'partial']], 'juz 3 is the end of al-Baqarah and the start of Al Imran');
    const juz = Q.coverage(Q.union(Q.juz(30), Q.surah(67), Q.range(2, 1, 2, 5)), 'juz');
    eq([juz[29].state, juz[28].state, juz[28].have, juz[0].state, juz[0].have, juz[5].state], ['full', 'partial', 30, 'partial', 5, 'none']);
    eq(Q.coverage(Q.all(), 'juz').every(c => c.state === 'full'), true); eq(Q.coverage([], 'page').every(c => c.state === 'none' && c.have === 0), true);
    eq(Q.coverage(Q.all(), 'surah').filter(c => c.state === 'full').length, 114); eq(Q.coverage(Q.all(), 'decade'), []);
  });

  await test('Passages that do not start at ayah 1: counts, parts, the next ayah to memorize and the surah-level controls', () => {
    let m = Q.union(Q.range(2, 255, 2, 257), Q.range(67, 1, 67, 5), Q.range(67, 7));
    eq(Q.perSurah(m), { 2: 3, 67: 6 }); eq(Q.surahParts(m, 2), [[255, 257]]); eq(Q.surahParts(m, 67), [[1, 5], [7, 7]]); eq(Q.surahAyahs(m, 67), [1, 2, 3, 4, 5, 7]);
    eq([Q.nextAyah(m, 2), Q.nextAyah(m, 67), Q.nextAyah(Q.surah(1), 1), Q.nextAyah(m, 0)], [1, 6, 0, 0]);
    eq(Q.surahParts(Q.addNext(m, 2, 3), 2), [[1, 3], [255, 257]], '+3 fills from the first missing ayah');
    eq(Q.surahParts(Q.addNext(m, 67, 3), 67), [[1, 9]], '+3 fills the gap first');
    eq(Q.surahParts(Q.removeLast(m, 2, 2), 2), [[255, 255]], '-2 takes the last two held');
    eq(Q.surahParts(Q.removeLast(m, 67, 2), 67), [[1, 4]]);
    eq(Q.perSurah(Q.removeLast(m, 2, 99)), { 67: 6 }); eq(Q.addNext(Q.surah(1), 1, 5), Q.surah(1), 'a complete surah takes nothing more');
    eq(Q.surahParts(Q.setPrefix(m, 67, 3), 67), [[1, 3]]); eq(Q.perSurah(Q.setPrefix(m, 2, 0)), { 67: 6 }); eq(Q.surahParts(Q.setPrefix(m, 2, 999), 2), [[1, 286]]);
    eq([Q.addNext(m, 2, 0), Q.addNext(m, 0, 3), Q.removeLast(m, 2, -1), Q.setPrefix(m, 2, 1.5)], [m, m, m, m], 'invalid arguments change nothing');
  });

  await test('Legacy conversion: ayahs 1..N per surah, no loss and no inflation, odd stored values handled like the old total', () => {
    const r = rng(7);
    for (let t = 0; t < 200; t++) {
      const h = {}; for (let k = 0; k < 12; k++) { const s = 1 + Math.floor(r() * 114); h[s] = Math.floor(r() * (Q.AYAHS[s - 1] + 30)) - 5; }
      const m = Q.fromLegacy(h); ok(canonical(m)); eq(Q.count(m), oldTotal(h), 'the unique count is the old hifzTotal');
      for (const [s, v] of Object.entries(h)) { const n = Math.max(0, Math.min(v, Q.AYAHS[s - 1])); eq(Q.surahParts(m, +s), n ? [[1, n]] : [], `surah ${s}: ayahs 1..${n}`); }
    }
    eq(Q.fromLegacy({ 113: 99, 114: '6', 36: 0, 2: -4, 3: 'abc', 4: null, 5: 2.9, 0: 5, 115: 3, x: 1, '1.5': 2 }), [[Q.gid(5, 1), Q.gid(5, 2)], [Q.gid(113, 1), 6236]],
      'capped, string number, zero, negative, not a number, null, fraction rounded down, impossible surahs');
    eq(Q.count(Q.fromLegacy({ 2: 20, '02': 10 })), 20, '"2" and "02" are the same surah: counted once');
    eq([Q.fromLegacy(null), Q.fromLegacy([5]), Q.fromLegacy('x')], [[], [], []]);
    eq(Q.PRECISION['settings.hifz'].startsWith('surah-prefix-count'), true); eq(Q.PRECISION['days.hifzRev'].startsWith('day-flag'), true);
  });

  await test('Legacy controls: on ayahs-1..N data the set operations give exactly the counts the old code gave', () => {
    const r = rng(99), clamp = (v, a, b) => Math.min(Math.max(v, a), b);
    for (let t = 0; t < 100; t++) {
      const h = { 2: 10, 67: 30, 78: 0 }; let m = Q.fromLegacy(h);
      for (let k = 0; k < 25; k++) {
        const s = [2, 67, 78][Math.floor(r() * 3)], op = r(), d = Math.floor(r() * 12) - 5;
        if (op < .6) { h[s] = clamp((h[s] || 0) + d, 0, Q.AYAHS[s - 1]); m = d > 0 ? Q.addNext(m, s, d) : Q.removeLast(m, s, -d); }         // stepper, +5, new ayahs
        else { const v = Math.floor(r() * (Q.AYAHS[s - 1] + 3)); h[s] = clamp(v, 0, Q.AYAHS[s - 1]); m = Q.setPrefix(m, s, v); }             // up to here, whole, reset
        const want = Object.fromEntries(Object.entries(h).filter(([, v]) => v > 0).map(([s, v]) => [s, v]));
        eq(Q.perSurah(m), want);
      }
    }
  });

  await test('Settings migration: converts once, returns the same object when there is nothing to do, never touches settings.hifz', () => {
    const st = { quranGoal: 4, hifz: { 1: 7, 2: 20 } }, frozen = JSON.stringify(st), m1 = Q.migrateSettings(st, '2026-12-07T10:00:00.000Z');
    eq(JSON.stringify(st), frozen, 'the input is unchanged'); ok(m1 !== st && m1.hifz === st.hifz, 'a copy that keeps the same legacy record');
    eq(m1.quran, { v: 1, mem: [[1, 27]], at: '2026-12-07T10:00:00.000Z', legacy: { from: 'settings.hifz', precision: 'surah-prefix-count', at: '2026-12-07T10:00:00.000Z' }, undo: [] });
    ok(Q.migrateSettings(m1, 'later') === m1, 'idempotent: the converted settings come back as they are');
    const none = { hifz: {} }; ok(Q.migrateSettings(none, 'x') === none && Q.migrateSettings({}, 'x').quran === undefined, 'nothing to convert');
    const own = { hifz: { 2: 5 }, quran: { v: 1, mem: [[100, 120]], undo: [] } }; ok(Q.migrateSettings(own, 'x') === own, 'a stored inventory is never replaced by the legacy record');
    eq(Q.inventory(own), [[100, 120]]); eq(Q.inventory({ hifz: { 2: 5 } }), Q.range(2, 1, 2, 5)); eq(Q.inventory({ hifz: { 2: 5 }, quran: { v: 9 } }), Q.range(2, 1, 2, 5), 'an unknown shape falls back to the legacy record');
    eq([Q.inventory(null), Q.inventory({ quran: { v: 1, mem: 'x' } })], [[], []]);
    eq(Q.migrateSettings(null, 'x'), null);
  });

  await test('Import validation: hostile or broken ranges, undo lists and inventories are cleaned and counted, never trusted', () => {
    const c = Q.cleanQuran({ v: 1, mem: [[1, 5], [0, 3], [5, 2], 'x', [6, 99999], [10, 12.5], [4, 8]], at: 'a'.repeat(100), extra: '<script>', legacy: { from: 'settings.hifz', at: 1 },
      undo: [{ at: 'u', mem: [[1, 2], [3]] }, 7, { mem: null }, ...Array.from({ length: 20 }, () => ({ mem: [] }))] });
    eq(c.q.mem, [[1, 8]]); eq(c.q.at.length, 40); eq(c.q.extra, undefined); eq(c.q.legacy, { from: 'settings.hifz', precision: 'surah-prefix-count', at: null });
    eq(c.q.undo.length, 7, 'at most 10 undo entries are read, broken ones are dropped'); eq(c.q.undo[0], { at: null, mem: [] }); eq(c.bad, 5 + 3, 'five bad pairs in mem, and three undo entries that are not whole snapshots, one each');
    eq([Q.cleanQuran('x'), Q.cleanQuran({ v: 2, mem: [] }), Q.cleanQuran({ v: 1 }), Q.cleanQuran(null)], [null, null, null, null]);
    const long = Array.from({ length: 20005 }, (_, i) => [1 + (i % 6000), 1 + (i % 6000)]); eq(Q.validate(long).bad, 5, 'an endless list is cut');
    eq(Q.validate('x'), { set: [], bad: 1 }); eq(Q.validate(undefined), { set: [], bad: 0 });
  });

  await test('Import validation: an undo snapshot that is not whole is dropped and counted, so undo never replaces a valid inventory with it', () => {
    const inv = Q.union(Q.juz(26), Q.juz(27), Q.juz(28), Q.juz(29), Q.juz(30)); eq(Q.count(inv), 1726);
    const broken = [{ mem: 'broken' }, { mem: [[1, 5], [0, 3]] }, { mem: [[1, 5], 'x'] }, { mem: null }, { mem: {} }, { at: 'no mem' }, [], 'x', 7];
    broken.forEach(u => { const c = Q.cleanQuran({ v: 1, mem: inv, undo: [u] }); eq([c.q.mem, c.q.undo, c.bad], [inv, [], 1], JSON.stringify(u)); });
    const keep = Q.cleanQuran({ v: 1, mem: inv, undo: [{ at: 'e', mem: [] }, { mem: 'broken' }, { at: 'p', mem: [[1, 7]] }] });
    eq([keep.q.undo, keep.bad], [[{ at: 'e', mem: [] }, { at: 'p', mem: [[1, 7]] }], 1], 'an explicitly empty snapshot is a real earlier state: kept, in order');
  });

  await test('Merge import: per surah, this device wins; a surah it lacks comes from the backup; two legacy stores merge as before', () => {
    const cur = { quran: { v: 1, mem: Q.union(Q.range(2, 1, 2, 10), Q.range(3, 1, 3, 3)), undo: [] } }, imp = { quran: { v: 1, mem: Q.union(Q.range(2, 1, 2, 20), Q.range(3, 1, 3, 5), Q.range(18, 1, 18, 10)), undo: [] } };
    const m = Q.mergeQuran(cur, imp, 'now'); eq(Q.perSurah(m.mem), { 2: 10, 3: 3, 18: 10 }); eq(m.undo[0].mem, cur.quran.mem, 'the earlier inventory can be undone'); eq(m.at, 'now');
    eq(Q.mergeQuran({ hifz: { 2: 10 } }, { hifz: { 2: 20 } }, 'now'), undefined, 'two legacy stores: settings.hifz merges as it always did');
    const leg = Q.mergeQuran({ hifz: { 2: 10 } }, Q.migrateSettings({ hifz: { 2: 20, 18: 10 } }, 't'), 'now');
    eq(Q.perSurah(leg.mem), { 2: 10, 18: 10 }, 'a legacy device and a converted backup: the same result as the old merge'); eq(leg.legacy.precision, 'surah-prefix-count');
    const same = Q.mergeQuran(cur, { quran: { v: 1, mem: Q.range(2, 1, 2, 4), undo: [] } }, 'now'); eq([same.mem, same.undo], [cur.quran.mem, []], 'nothing new: nothing changes');
  });

  await test('Session records: kinds, passages and completion are kept consistent; feedback and notes are bounded; ids are stable', () => {
    const base = { day: '2026-12-07', kind: 'revise', ranges: Q.range(2, 1, 2, 20), at: 5 };
    const s = r => Q.cleanSession(Object.assign({}, base, r), 'qs-1');
    eq(s({ status: 'partial', done: Q.range(2, 1, 2, 7) }).status, 'partial'); eq(s({ status: 'partial', done: Q.range(2, 1, 2, 7) }).done, Q.range(2, 1, 2, 7));
    eq(s({ status: 'partial', done: [] }).status, 'planned', 'partial with nothing confirmed is planned');
    eq(s({ status: 'partial', done: Q.range(2, 1, 2, 30) }).status, 'done', 'all confirmed is done, and done stays inside the passage');
    eq(s({ status: 'partial', done: Q.range(2, 1, 2, 30) }).done, Q.range(2, 1, 2, 20));
    eq(s({ status: 'done', done: [] }).done, []); eq(s({ status: 'skipped', done: Q.range(2, 1, 2, 5) }).done, Q.range(2, 1, 2, 5));
    eq(s({ status: 'planned', done: Q.range(2, 3, 2, 4) }).status, 'partial'); eq(s({ status: 'weird' }).status, 'planned');
    const full = s({ status: 'done', fb: 'firm-up', by: 'teacher', note: 'n'.repeat(700), plan: 'p1', min: 12.345, l: 9,
      marks: [{ r: Q.range(2, 5), tag: 'similar', t: 't'.repeat(400) }, { r: [], tag: 'forgot' }, { r: Q.range(2, 6), tag: 'praise' }, ...Array.from({ length: 60 }, () => ({ r: Q.range(2, 7), tag: 'link' }))] });
    eq([full.fb, full.by, full.note.length, full.plan, full.min, full.at, full.l, full.id, full.v], ['firm-up', 'teacher', 600, 'p1', 12.3, 5, 9, 'qs-1', 1]);
    eq([full.marks.length, full.marks[0].t.length, full.marks[0].tag], [48, 300, 'similar'], 'at most 50 marks are read; empty or unknown ones are dropped');
    eq(s({ fb: 'great', by: 'ai', plan: '../x', min: 9999 }).fb, undefined); eq(Object.keys(s({ fb: 'great', by: 'ai', plan: '../x', min: 9999 })).sort(), ['at', 'day', 'done', 'id', 'kind', 'l', 'ranges', 'status', 'v']);
    eq(Q.cleanSession(Object.assign({ id: 'other' }, base), 'qs-key').id, 'qs-key', 'the key is the id');
    eq([s({ kind: 'mastery' }), s({ day: '2026-13' }), s({ ranges: [[0, 5]] }), Q.cleanSession(base, 'bad id'), Q.cleanSession(base), Q.cleanSession('x', 'a')], [null, null, null, null, null, null]);
  });

  await test('Session records: the status comes from the confirmed passages; a stored "done" never confirms passages that were not confirmed', () => {
    const base = { day: '2026-12-07', kind: 'revise', ranges: Q.range(2, 1, 2, 20), at: 5 };
    const s = r => Q.cleanSession(Object.assign({}, base, r), 'qs-1');
    const five = s({ status: 'done', done: Q.range(2, 1, 2, 5) });
    eq([five.status, five.done, Q.count(five.done)], ['partial', Q.range(2, 1, 2, 5), 5], '20 assigned, 5 confirmed, stored as done: still 5 confirmed');
    eq([s({ status: 'done', done: [] }).status, s({ status: 'done' }).status, s({ status: 'done', done: 'x' }).status], ['planned', 'planned', 'planned'], 'an empty, missing or broken list confirms nothing');
    eq(s({ status: 'done', done: Q.range(2, 1, 2, 20) }).status, 'done');
    eq([s({ status: 'skipped' }).status, s({ status: 'skipped', done: [] }).status, s({ status: 'skipped', done: Q.range(2, 1, 2, 5) }).status], ['skipped', 'skipped', 'partial'], 'skipped only while nothing is confirmed; confirmed passages are kept');
    eq(s(five), five, 'a cleaned record cleans to itself');
  });

  await test('Session records: the day must be a real calendar day, leap years included', () => {
    const base = { kind: 'new', ranges: [[1, 7]] }, day = d => Q.cleanSession(Object.assign({ day: d }, base), 'q');
    const bad = ['2026-02-31', '2026-02-30', '2026-02-29', '2100-02-29', '1900-02-29', '2026-04-31', '2026-06-31', '2026-09-31', '2026-11-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-01-32'];
    const good = ['2028-02-29', '2024-02-29', '2000-02-29', '2026-02-28', '2026-01-31', '2026-03-31', '2026-04-30', '2026-12-31'];
    eq(bad.map(day), bad.map(() => null)); eq(good.map(d => day(d).day), good);
  });

  await test('Projections: the year goal counts a stored inventory exactly; legacy snapshots unchanged; sessions are validated and ordered', () => {
    const ygoals = { h: { title: 'Hifz', year: 2026, metric: 'hifz', target: 300 } };
    const stored = { ygoals, settings: { hifz: { 2: 286 }, quran: { v: 1, mem: Q.union(Q.range(2, 255, 2, 257), Q.juz(30)), undo: [] } } };
    eq(D.goalProgress(stored, 2026)[0].value, 567, 'the stored ranges, not the frozen legacy record, and no ayah table needed');
    eq(D.goalProgress({ ygoals, settings: { hifz: { 1: 10, 2: 20 } } }, 2026, { ayahs: Q.AYAHS })[0].value, 27, 'a legacy snapshot: as before');
    eq(D.goalProgress({ ygoals, settings: { hifz: { 1: 10 } } }, 2026)[0].value, null, 'a legacy snapshot without the table: still unknown');
    eq(D.memorized(stored), stored.settings.quran.mem); eq(D.memorized({ settings: { hifz: { 1: 3 } } }), [[1, 3]]); eq(D.memorized(null), []);
    const qsessions = { b: { day: '2026-12-02', kind: 'new', ranges: Q.range(67, 1, 67, 5), status: 'done', at: 2 }, a: { day: '2026-12-01', kind: 'revise', ranges: Q.surah(78), at: 1 },
      c: { day: '2026-12-02', kind: 'revise', ranges: Q.range(2, 1, 2, 9), at: 1 }, bad: { day: 'x', kind: 'new', ranges: [[1, 1]] } };
    eq(D.quranSessions({ qsessions }).map(r => r.id), ['a', 'c', 'b']); eq(D.quranSessions({ qsessions }, { kind: 'revise', from: '2026-12-02' }).map(r => r.id), ['c']);
    eq(D.quranSessions({}), []); ok(!D.events({ qsessions, days: {} }).length, 'sessions are not events yet (Quran Journey D)');
    const odd = { feb: { day: '2026-02-31', kind: 'new', ranges: [[1, 1]] }, leap: { day: '2100-02-29', kind: 'new', ranges: [[1, 1]] }, apr: { day: '2026-04-31', kind: 'new', ranges: [[1, 1]] },
      ok: { day: '2028-02-29', kind: 'new', ranges: [[1, 1]] }, five: { day: '2026-12-03', kind: 'revise', ranges: Q.range(2, 1, 2, 20), done: Q.range(2, 1, 2, 5), status: 'done' } };
    eq(D.quranSessions({ qsessions: odd }).map(r => [r.id, r.status, Q.count(r.done)]), [['five', 'partial', 5], ['ok', 'planned', 0]], 'impossible days are dropped; a contradictory record is not counted as complete');
  });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
