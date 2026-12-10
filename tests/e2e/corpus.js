// The corpus: the whole Quran, the hadith and the adhkar inside the app, browsable in order, shareable, and the source of
// the challenge questions. Owner decision, 2026-12-10: «أنا عايز دي متكونش بتخلص» · «عايز أزود مثلا 5000 معلومة أو أكتر».
//
// What these tests hold down:
//   - the corpus is all of it (6,236 ayahs, 1,335 hadith, 267 adhkar), in a fixed order, every item carrying its source;
//   - the order is real: position 8 is 2:1, the surah and juz jumps land on the first ayah of what they name;
//   - a generated question is never handed to someone who cannot answer it: it is out of discovery, and every question
//     in a challenge has its options, its answer index, its explanation and its source;
//   - the pool grows instead of ending, and the end of a set says what is left and opens a door;
//   - a hadith question shows the hadith it asks about and opens it.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = opts.explore || { interests: ['islam'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('hayati-lang', l), opts.lang);
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + (opts.route || 'explore')); await settle(p, 1400);
    return p;
  };
  const load = async p => {
    await p.evaluate(() => { need("quran"); need("hadith"); need("adhkar"); });
    await p.waitForFunction(() => !!(DATA.quran && DATA.hadith && DATA.adhkar), null, { timeout: 20000 });
    await settle(p, 300);
  };

  await test('the corpus is all of it, in one fixed order, and every item carries its source', async () => {
    const p = await mk(); await load(p);
    const r = await p.evaluate(() => {
      const counts = { quran: corpusCount("quran"), hadith: corpusCount("hadith"), adhkar: corpusCount("adhkar") };
      const first = [corpusItem("quran", 0), corpusItem("quran", 7), corpusItem("quran", 6235), corpusItem("hadith", 0), corpusItem("hadith", 1334), corpusItem("adhkar", 0), corpusItem("adhkar", 266)];
      const ids = new Set(); let missingSource = 0, missingText = 0, nulls = 0;
      for (const sec of ["quran", "hadith", "adhkar"]) for (let i = 0; i < corpusCount(sec); i++){
        const it = corpusItem(sec, i); if (!it){ nulls++; continue; }
        ids.add(it.id); if (!it.source) missingSource++; if (!String(it.t || it.summary || "").trim()) missingText++;
      }
      return { lastNo: DATA.hadith.h[DATA.hadith.h.length - 1][0], counts, first: first.map(x => x && { id: x.id, s: x.s, a: x.a, n: x.n, c: x.c, source: x.source }), uniq: ids.size, missingSource, missingText, nulls,
        again: corpusItem("quran", 7).id === first[1].id };
    });
    eq(r.counts, { quran: 6236, hadith: 1335, adhkar: 267 }, 'the whole corpus is counted, not a sample');
    eq([r.first[0].id, r.first[0].s, r.first[0].a], ['isl-ayah-1-1', 1, 1], 'position 1 is 1:1');
    eq([r.first[1].s, r.first[1].a], [2, 1], 'position 8 is 2:1: the order is the mushaf order, not a shuffle');
    eq([r.first[2].s, r.first[2].a], [114, 6], 'the last position is 114:6');
    eq(r.first[3].id, 'isl-hadith-1', 'the hadith start at 1');
    eq(r.first[4].id, 'isl-hadith-' + r.lastNo, 'and end at the file\'s last hadith number (' + r.lastNo + ': Riyad numbering is not contiguous)');
    eq(r.first[5].id, 'isl-dhikr-0-0', 'the adhkar start at the first dhikr of the first category');
    ok(r.first[6].c && r.first[6].c.length > 1, 'every dhikr keeps its category: ' + (r.first[6].c || ''));
    eq([r.uniq, r.nulls, r.missingSource, r.missingText], [7838, 0, 0, 0], 'all 7,838 items, unique ids, each with its text and its source');
    ok(r.again, 'the order does not move between calls');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the surah and juz jumps land on the first ayah of what they name', async () => {
    const p = await mk(); await load(p);
    const r = await p.evaluate(() => ({ juz2: HayatiQuran.JUZ_START[1] - 1, surah18: AYAHS.slice(0, 17).reduce((a, b) => a + b, 0),
      at8: corpusWhere("quran", 7), atJuz2: corpusWhere("quran", HayatiQuran.JUZ_START[1] - 1), atSurah18: corpusWhere("quran", AYAHS.slice(0, 17).reduce((a, b) => a + b, 0)), last: corpusWhere("quran", 6235) }));
    eq(r.juz2, 148, 'juz 2 is the 149th ayah of the mushaf');
    ok(/البقرة · ١ · الجزء ١/.test(r.at8), 'position 8 reads as Al-Baqarah 1, juz 1: ' + r.at8);
    ok(/البقرة · ١٤٢ · الجزء ٢/.test(r.atJuz2), 'position 149 reads as Al-Baqarah 142, juz 2: ' + r.atJuz2);
    ok(/الكهف · ١ ·/.test(r.atSurah18), 'surah 18 starts at position 235: ' + r.atSurah18);
    ok(/الناس · ٦ · الجزء ٣٠/.test(r.last), 'the last position reads as An-Nas 6, juz 30: ' + r.last);
    /* the jump itself, through the control the person taps */
    await p.evaluate(() => { state.exTab = "corpus"; state.exCorpusSec = "quran"; state.exCorpusOff = 0; render(); });
    await settle(p, 300);
    await p.selectOption('[data-change=ex-corpus-surah]', '18');
    await settle(p, 400);
    const after = await p.evaluate(() => ({ off: state.exCorpusOff, first: document.querySelector('.ex-set .ex-card').innerText.replace(/\n/g, ' | ') }));
    eq(after.off, r.surah18, 'surah 18 opens at its own first ayah');
    ok(/الكهف/.test(after.first), 'and the card on top is Al-Kahf: ' + after.first.slice(0, 90));
    await p.evaluate(() => { state.exCorpusOff = 0; render(); }); await settle(p, 200);
    await p.selectOption('[data-change=ex-corpus-juz]', '2'); await settle(p, 400);
    ok(await p.evaluate(() => state.exCorpusOff === HayatiQuran.JUZ_START[1] - 1), 'and juz 2 opens on 2:142');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a generated question never reaches discovery, and every challenge question is answerable', async () => {
    const p = await mk(); await load(p);
    const r = await p.evaluate(() => {
      const all = exAll(), qq = all.filter(x => x.type === "qquiz").length;
      const direct = exGet("isl-ayah-2-255") ? "opens" : "missing";
      const sample = { n: 0, badOptions: 0, badAnswer: 0, noExplain: 0, noSource: 0, noQ: 0, bookNoText: 0 };
      for (let i = 0; i < questionIndex().total; i += 37){
        const it = questionAt(i); if (!it) continue; sample.n++;
        const o = it.quiz || {};
        if (!Array.isArray(o.options) || o.options.length < 2 || o.options.length > 4) sample.badOptions++;
        if (!(o.answer >= 0 && o.answer < (o.options || []).length)) sample.badAnswer++;
        /* the card builds the line that says where the answer is from this same data: a hadith question carries it on the
           item, the Quran ones carry the surah and ayah number it is written from */
        if (!o.explain && !(it.s && (it.a || it.qk === "count"))) sample.noExplain++; if (!it.source) sample.noSource++; if (!o.q) sample.noQ++;
        if (it.qk === "book" && !String(it.t || "").trim()) sample.bookNoText++;
      }
      const kinds = { quran: challengeIds("quran", 10), hadith: challengeIds("hadith", 10), logic: challengeIds("logic", 10) };
      return { qq, direct, sample, total: questionIndex().total, kinds,
        opens: Object.fromEntries(Object.entries(kinds).map(([k, ids]) => [k, ids.filter(id => exGet(id)).length])),
        logicTypes: kinds.logic.map(id => (exGet(id) || {}).type) };
    });
    eq(r.qq, 0, 'no generated question is in the recommendation pool: the person is never handed a question they cannot answer');
    eq(r.direct, 'opens', 'a generated question still opens when asked for by name');
    ok(r.total >= 12368, 'the question index holds the whole corpus: ' + r.total);
    eq([r.sample.badOptions, r.sample.badAnswer, r.sample.noExplain, r.sample.noSource, r.sample.noQ, r.sample.bookNoText], [0, 0, 0, 0, 0, 0],
      'every sampled question has its options, a valid answer, an explanation and a source (' + r.sample.n + ' checked)');
    eq([r.kinds.quran.length, r.kinds.hadith.length, r.kinds.logic.length], [10, 10, 10], 'ten questions a challenge');
    eq(r.kinds.quran.filter((x, i) => r.kinds.quran.indexOf(x) !== i).length, 0, 'no repeats inside one challenge');
    eq(r.opens, { quran: 10, hadith: 10, logic: 10 }, 'every id a challenge hands out opens');
    ok(r.logicTypes.every(t => t === 'puzzle'), 'the logic challenge draws only puzzles, so it needs no religious knowledge: ' + r.logicTypes.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('the pool grows instead of ending: 600, then another 600, and the door says how much is left', async () => {
    const p = await mk(); await load(p);
    const r = await p.evaluate(() => {
      const a = { pool: islamicItems().length, left: islLeft() };
      const grew = islGrow(); const b = { pool: islamicItems().length, left: islLeft() };
      let guard = 0; while (islLeft() && guard++ < 20) islGrow();
      return { a, grew, b, all: islamicItems().length, leftAtEnd: islLeft(), grewPastEnd: islGrow() };
    });
    eq(r.a, { pool: 600, left: 7238 }, 'the first batch is 600 of the 7,838, and it says what is left');
    eq([r.grew, r.b.pool, r.b.left], [true, 1200, 6638], 'the door opens another batch');
    eq([r.all, r.leftAtEnd, r.grewPastEnd], [7838, 0, false], 'walking it to the end reaches the whole corpus and then stops honestly');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a finished set is never a dead end: it says what is left and every door on it works', async () => {
    const p = await mk(); await load(p);
    const seen = await p.evaluate(() => {
      islamicItems().forEach(it => { state.library[it.id] = { st: 'done', a: 1, c: Date.now(), k: HayatiExplore.knowledgeOf(it) }; });
      state.libVer = (state.libVer || 0) + 1; exNewSet(); render();
      return document.querySelectorAll('.ex-set .ex-card').length;
    });
    await settle(p, 400);
    eq(seen, 0, 'nothing is recycled');
    const doors = await p.evaluate(() => Array.from(document.querySelectorAll('.ex-empty .btn')).map(x => x.textContent.trim()));
    ok(doors.some(t => /من المصحف والحديث/.test(t)), 'the first door is the rest of the corpus: ' + doors.join(' · '));
    eq([await p.locator('.ex-empty [data-act=ex-browse]').count(), await p.locator('.ex-empty a[href="#library"]').count()], [2, 1], 'everything, the history, and the library');
    await p.click('.ex-empty [data-act=ex-browse][data-k="seen"]'); await settle(p, 400);
    ok(await p.locator('.ex-row').count() >= 1 && /شفتها قبل كده/.test(await p.locator('#main').innerText()), 'the history opens');
    await p.click('[data-act=ex-browse-close]'); await settle(p, 400);
    await p.click('.ex-empty [data-act=ex-grow]'); await settle(p, 500);
    eq(await p.evaluate(() => islamicItems().length), 1200, 'the corpus door opens another batch');
    ok(await p.locator('.ex-set .ex-card').count() >= 1, 'and there is something to read after it');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a hadith question shows the hadith it asks about, and opens it when asked', async () => {
    const p = await mk(); await load(p);
    await p.evaluate(() => { state.exTab = 'challenge'; render(); }); await settle(p, 400);
    const tiles = await p.evaluate(() => Array.from(document.querySelectorAll('.ex-tile')).map(x => [x.dataset.k, x.innerText.replace(/\n/g, ' | ')]));
    eq(tiles.map(t => t[0]), ['quran', 'hadith', 'logic'], 'three kinds of challenge');
    ok(/١١٠٣٣|11033/.test(tiles[0][1]), 'the Quran tile counts the real questions: ' + tiles[0][1]);
    ok(/١٣٣٥/.test(tiles[1][1]), 'the hadith tile counts the real questions: ' + tiles[1][1]);
    await p.click('.ex-tile[data-k=hadith]'); await settle(p, 500);
    const first = await p.evaluate(() => { const c = document.querySelector('.ex-set .ex-card'); return { txt: c.innerText, id: state.exChallenge.ids[0], q: c.querySelector('[data-act=ex-ans]') ? 1 : 0, opts: c.querySelectorAll('[data-act=ex-ans]').length }; });
    ok(/رياض الصالحين/.test(first.txt), 'the hadith, its book and its reference are on the card: ' + first.txt.replace(/\n/g, ' | ').slice(0, 160));
    ok(/الحديث ده من أي كتاب/.test(first.txt), 'and the question it asks');
    ok(first.opts >= 2, 'the options are there: ' + first.opts);
    await p.click('.ex-set .ex-card [data-act=ex-ans] >> nth=0'); await settle(p, 400);
    const after = await p.evaluate(() => { const c = document.querySelector('.ex-set .ex-card'); return { txt: c.innerText, show: c.querySelector('[data-act=ex-show]') ? c.querySelector('[data-act=ex-show]').dataset.id : "" }; });
    ok(/الإجابة|صح|غلط/.test(after.txt), 'answering shows the verdict and the source: ' + after.txt.replace(/\n/g, ' | ').slice(-160));
    ok(/^isl-hadith-\d+$/.test(after.show), 'the hadith itself is one tap away: ' + after.show);
    await p.click(`.ex-set .ex-card [data-act=ex-show][data-id="${after.show}"]`); await settle(p, 700);
    eq(await p.evaluate(() => state.exShow), after.show, 'opening it shows the hadith itself');
    ok(/رياض الصالحين/.test(await p.locator('#main').innerText()), 'and the hadith page names its book');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the corpus browser pages in order and says where you are', async () => {
    const p = await mk(); await load(p);
    await p.evaluate(() => { state.exTab = 'corpus'; state.exCorpusSec = 'quran'; state.exCorpusOff = 0; render(); }); await settle(p, 400);
    const p1 = await p.evaluate(() => ({ n: document.querySelectorAll('.ex-set .ex-card').length, where: (document.body.innerText.match(/[٠-٩]+–[٠-٩]+ من [٠-٩]+/) || [])[0] }));
    eq(p1.n, 12, 'twelve a page');
    ok(/١–١٢ من ٦٢٣٦/.test(p1.where || ''), 'and it says which of how many: ' + p1.where);
    await p.click('[data-act=ex-corpus-page][data-d="1"]'); await settle(p, 400);
    const p2 = await p.evaluate(() => ({ off: state.exCorpusOff, where: (document.body.innerText.match(/[٠-٩]+–[٠-٩]+ من [٠-٩]+/) || [])[0], first: document.querySelector('.ex-set .ex-card').id, want: 'ex-' + corpusItem("quran", 12).id }));
    eq(p2.off, 12, 'next moves by one page');
    ok(/١٣–٢٤/.test(p2.where || ''), 'the count follows: ' + p2.where);
    eq(p2.first, p2.want, 'and the page carries on where the last one stopped');
    await p.click('.ex-chip[data-k=hadith]'); await settle(p, 400);
    ok(/من ١٣٣٥/.test(await p.evaluate(() => document.body.innerText)), 'switching to the hadith restarts its own count');
    eq(p.errs, []); await p.ctx.close(); });

  summary();
  await browser.close(); server.close();
})();
