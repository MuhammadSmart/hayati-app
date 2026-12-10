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

  await test('a question is only asked about what the person has already been through, and only from its text', async () => {
    const p = await mk(); await load(p);
    const cap = await p.evaluate(() => questionCapacity());
    ok(cap.which === 6236, 'one which-surah question per ayah: ' + cap.which);
    ok(cap.complete > 4000, 'complete-the-ayah needs a surah with three long ayahs: ' + cap.complete);
    ok(cap.hcomplete > 1000, 'complete-the-hadith needs a hadith of ten words or more: ' + cap.hcomplete + ' of ' + cap.hadith);
    const r = await p.evaluate(() => {
      /* nothing seen yet: the honest fallback is the set he was just shown, never a corpus slice */
      /* the set on screen, not its composition: a hadith card is a fair source now that the pool spans the whole corpus,
         so the invariant to hold is that every question comes from a card he was shown, never from a corpus slice. */
      const onScreen = new Set(state.exSet.ids);
      const fallback = { fresh: questionSource().fresh, quran: myQuestions("quran").length, hadith: myQuestions("hadith").length,
        hadithFromSet: myQuestions("hadith").every(x => onScreen.has("isl-hadith-" + x.n)), quranFromSet: myQuestions("quran").every(x => onScreen.has("isl-ayah-" + x.s + "-" + x.a)) };
      state.exSet = { ids: [] }; state.library = {}; state.libVer = (state.libVer || 0) + 1;
      const empty = { quran: myQuestions("quran").length, hadith: myQuestions("hadith").length, ids: challengeIds("quran", 10).length };
      exNewSet();
      state.exSet = { ids: [] }; state.library = { "isl-ayah-2-255": { s: 1 } }; state.libVer = (state.libVer || 0) + 1;
      const bookmarkOnly = myQuestions("quran").length;
      const H = DATA.hadith.h, long = H.filter(x => qWords(x[2]).length >= 10).slice(0, 2).map(x => "isl-hadith-" + x[0]);
      state.library = { "isl-ayah-2-255": { st: "seen" }, "isl-ayah-1-1": { st: "opened" }, "isl-ayah-112-1": { st: "done" } };
      long.forEach(id => { state.library[id] = { st: "seen" }; });
      state.libVer = (state.libVer || 0) + 1;
      const q = myQuestions("quran"), h = myQuestions("hadith");
      const fams = [...new Set(q.concat(h).map(x => x.qk))];
      const src = new Set();
      q.forEach(x => src.add("isl-ayah-" + x.s + "-" + x.a)); h.forEach(x => src.add("isl-hadith-" + x.n));
      const bad = q.concat(h).filter(x => !Array.isArray(x.quiz.options) || x.quiz.options.length < 2 || !(x.quiz.answer >= 0 && x.quiz.answer < x.quiz.options.length) || !x.source);
      const kinds = { quran: challengeIds("quran", 10), hadith: challengeIds("hadith", 10), logic: challengeIds("logic", 10) };
      return { fallback, empty, bookmarkOnly, q: q.length, h: h.length, fams, src: [...src].sort(), bad: bad.length, long,
        kinds, opens: [kinds.quran.filter(id => exGet(id)).length, kinds.hadith.filter(id => exGet(id)).length, kinds.logic.filter(id => exGet(id)).length],
        logicTypes: kinds.logic.map(id => (exGet(id) || {}).type),
        dropped: [islamicById("isl-hq-book-1"), islamicById("isl-qq-count-2")].filter(Boolean).length,
        pool: exAll().filter(x => x.type === "qquiz").length };
    });
    ok(r.fallback.quran > 0 && r.fallback.hadithFromSet && r.fallback.quranFromSet, 'the cards on screen are what a first session can draw from, and only those: ' + JSON.stringify(r.fallback));
    eq(r.empty, { quran: 0, hadith: 0, ids: 0 }, 'with nothing seen and nothing on screen there is nothing to ask about, and no challenge starts');
    eq(r.bookmarkOnly, 0, 'a bookmark is not a sighting: saving an ayah does not unlock questions about it');
    eq(r.src, ['isl-ayah-1-1', 'isl-ayah-112-1', 'isl-ayah-2-255'].concat(r.long).sort(), 'every question comes from an item in the history, and nothing else');
    ok(r.q >= 4 && r.h >= 2, 'three ayahs and two hadith produce ' + r.q + ' Quran questions and ' + r.h + ' hadith questions');
    eq(r.fams.sort(), ['complete', 'hcomplete', 'which'], 'three families, all built from the text that was read');
    eq(r.dropped, 0, 'the book-of-Riyad and how-many-ayahs questions are gone for good');
    eq(r.bad, 0, 'every question has its options, a valid answer and a source');
    eq(r.pool, 0, 'and none of them reaches discovery');
    eq(r.opens, [r.kinds.quran.length, r.kinds.hadith.length, 10], 'every id a challenge hands out opens');
    ok(r.logicTypes.every(t => t === 'puzzle'), 'the logic challenge draws only puzzles, so it needs no religious knowledge');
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

  await test('a hadith question is about the hadith the person read, and opens it when asked', async () => {
    const p = await mk(); await load(p);
    const seed = await p.evaluate(() => {
      const x = DATA.hadith.h.filter(y => qWords(y[2]).length >= 10)[0];
      state.library = { ["isl-hadith-" + x[0]]: { st: "seen", c: 1 } }; state.libVer = (state.libVer || 0) + 1;
      state.exTab = 'challenge'; render();
      return "isl-hadith-" + x[0];
    });
    await settle(p, 400);
    const tiles = await p.evaluate(() => Array.from(document.querySelectorAll('.ex-tile')).map(x => [x.dataset.k || '', x.innerText.replace(/\n/g, ' | ')]));
    ok(tiles.some(t => t[0] === 'hadith' && /١ سؤال/.test(t[1])), 'the hadith tile counts the one hadith that was read: ' + JSON.stringify(tiles));
    ok(tiles.some(t => t[0] === 'quran' && /لسه ما شفتش آيات/.test(t[1])), 'the Quran tile says there is no ayah behind it yet');
    await p.click('.ex-tile[data-k=hadith]'); await settle(p, 500);
    const first = await p.evaluate(() => { const c = document.querySelector('.ex-set .ex-card'), it = exGet(state.exChallenge.ids[0]); return { txt: c.innerText, id: "isl-hadith-" + it.n, opts: c.querySelectorAll('[data-act=ex-ans]').length }; });
    eq(first.id, seed, 'the question is the hadith that was read');
    ok(/كمّل الحديث/.test(first.txt), 'it asks for the rest of the hadith: ' + first.txt.replace(/\n/g, ' | ').slice(0, 120));
    ok(!/من أي كتاب/.test(first.txt), 'and never which book it is from');
    ok(first.opts >= 2, 'the options are there: ' + first.opts);
    await p.click('.ex-set .ex-card [data-act=ex-ans] >> nth=0'); await settle(p, 400);
    const after = await p.evaluate(() => { const c = document.querySelector('.ex-set .ex-card'); return { txt: c.innerText, show: c.querySelector('[data-act=ex-show]') ? c.querySelector('[data-act=ex-show]').dataset.id : "" }; });
    ok(/رياض الصالحين/.test(after.txt), 'answering names the hadith and its reference: ' + after.txt.replace(/\n/g, ' | ').slice(-140));
    eq(after.show, seed, 'and the hadith itself is one tap away');
    await p.click(`.ex-set .ex-card [data-act=ex-show][data-id="${after.show}"]`); await settle(p, 700);
    eq(await p.evaluate(() => state.exShow), seed, 'opening it shows the hadith itself');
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
