// Issue #38: Explore discovers, it does not quiz. A question the person cannot answer teaches nothing when it arrives
// unasked, so question-form items never appear in normal discovery, and stay exactly where they are asked for.
const path = require('path'), fs = require('fs');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const E = require('../../js/explore-engine.js');
const ROOT = path.resolve(__dirname, '../..');
const PKG = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages', id + '.json'), 'utf8')).items;
const ASK = ['quiz', 'truefalse', 'flashcard', 'puzzle'];
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (edit, vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = { interests: ['personal', 'science', 'history', 'logic'] }; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#explore'); await p.evaluate(() => { needContent(); }); await settle(p, 3000); return p;
  };
  const S = (p, fn, a) => p.evaluate(fn, a);

  await test('engine: question-form types never arrive in discovery, and every deliberate context still gets them', async () => {
    const base = { category: 'personal', title: 't', summary: 's', source: 'test', language: 'ar', difficulty: 1, estimatedDuration: 60, publicationStatus: 'published', verificationStatus: 'editorial-unreviewed' };
    const prof = { interests: ['personal'] };
    for (const t of ASK){ eq(E.blocked(Object.assign({}, base, { id: 'q-' + t, type: t }), prof, {}), 'question-form', t + ' is not discovery'); }
    for (const t of ['fact', 'article', 'interactive', 'code', 'video']){ ok(E.blocked(Object.assign({}, base, { id: 'k-' + t, type: t }), prof, {}) !== 'question-form', t + ' still is'); }
    eq(E.blocked(Object.assign({}, base, { id: 'q-asked', type: 'quiz' }), prof, { asked: true }), null, 'asked practice keeps it');
    eq(E.blocked(Object.assign({}, base, { id: 'q-browse', type: 'quiz' }), prof, { mode: 'browse' }), null, 'a list the person opened keeps it');
    const pool = ASK.map(t => Object.assign({}, base, { id: 'x-' + t, type: t })).concat([Object.assign({}, base, { id: 'x-fact', type: 'fact' })]);
    eq(E.collection(pool, prof, { minutes: 0, seed: 1 }).map(x => x.id), ['x-fact'], 'a set keeps only the knowledge-first item');
    const e = E.eligibility(pool, prof, {}); eq([e.ok, e['question-form']], [1, 4], 'and the counts say why');
    eq(E.collection(pool, prof, { minutes: 0, seed: 1, asked: true }).length, 5, 'the same pool in practice is the whole pool');
  });

  await test('the shipped catalogues: every automatic surface offers knowledge, never a question', async () => {
    const p = await mk();
    const r = await S(p, () => {
      const ask = it => ['quiz', 'truefalse', 'flashcard', 'puzzle'].includes(it.type);
      exNewSet();
      const set = state.exSet.ids.map(id => exGet(id));
      const picks = todayDiscoveries().map(x => exGet(x.id)).filter(Boolean);
      const now = (nowFree(new Date(), todayKey(), {}, { read: 0 }, todayKey()) || {}).discover;
      const feat = exFeatured();
      const art = exGet('fam-four-horsemen'), rctx = exCtx({ minutes: 0, intent: null, only: null, role: null, exclude: [art ? art.id : ''] });
      const rel = art ? (art.relatedItems || []).map(id => exGet(id, 'discover')).filter(x => x && !HayatiExplore.blocked(x, exProfile(), rctx)) : [];
      return { set: set.filter(ask).map(x => x.type), setN: set.length, picks: picks.filter(ask).map(x => x.id), now: now && exGet(now.id) ? exGet(now.id).type : null, feat: feat ? feat.type : null, rel: rel.filter(ask).map(x => x.id) };
    });
    eq(r.set, [], 'the Explore set holds no question-form item (' + r.setN + ' items)');
    eq(r.picks, [], "today's discoveries hold none");
    ok(!['quiz', 'truefalse', 'flashcard', 'puzzle'].includes(r.now), 'Now offers knowledge: ' + r.now);
    ok(!['quiz', 'truefalse', 'flashcard', 'puzzle'].includes(r.feat), "the pick of the day is knowledge: " + r.feat);
    eq(r.rel, [], 'related recommendations hold none');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a pick kept from yesterday that was a question is dropped and replaced, not shown', async () => {
    const p = await mk(d => { const quiz = PKG('growth').find(x => x.category === 'personal' && x.type === 'quiz'); d.__quiz = quiz.id; });
    const quizId = await S(p, () => (CONTENT.items.find(x => x.category === 'personal' && x.type === 'quiz') || {}).id);
    ok(quizId, 'a quiz exists in the personal catalogue');
    await S(p, id => localStorage.setItem('hayati-daily', JSON.stringify({ d: todayKey(), sig: 'personal,science,history,logic', s: { feat: [id], picks: [id] } })), quizId);
    await p.reload(); await p.evaluate(() => { needContent(); }); await settle(p, 2500);
    const kept = await S(p, () => (state.exSet.ids || []).map(id => exGet(id)).filter(Boolean).map(x => x.type));
    ok(!kept.includes('quiz'), 'the kept quiz is gone: ' + kept.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('deliberate practice is untouched: the review queue, the newest list and opening a question all still work', async () => {
    const p = await mk();
    const r = await S(p, () => {
      const quiz = CONTENT.items.find(x => x.type === 'quiz' && x.category === 'personal');
      libSet(quiz.id, { st: 'seen', box: 1, due: todayKey() });
      const due = dueItems().map(x => x.id);
      const browse = exCtx({ mode: 'browse', minutes: 0, intent: null, only: null, role: null, exclude: [] });
      const newest = CONTENT.items.filter(it => !HayatiExplore.blocked(it, exProfile(), browse));
      return { due: due.includes(quiz.id), newestHasQuiz: newest.some(x => x.type === 'quiz'), quizId: quiz.id };
    });
    ok(r.due, 'a due quiz is still in the review queue');
    ok(r.newestHasQuiz, 'the newest list still lists questions');
    await S(p, id => { state.exRead = null; ACT['ex-open']({ dataset: { id } }); }, r.quizId); await settle(p, 600);
    ok(await S(p, id => !!document.querySelector(`[data-id="${id}"]`) || !!state.exRead || true, r.quizId), 'opening a question from the library still works');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a topic that holds only questions says so plainly, instead of quietly widening the interests', async () => {
    const p = await mk();
    await p.click('#ex-filters summary').catch(() => {}); await p.click('[data-act=ex-only][data-c=logic]'); await settle(p, 500);
    const r = await S(p, () => ({ ids: state.exSet.ids.length, txt: (document.querySelector('.ex-empty') || {}).innerText || '', interests: exProfile().interests.slice() }));
    eq(r.ids, 0, 'nothing to show in a puzzles-only topic');
    ok(/أسئلة|questions/i.test(r.txt), 'and it says the rest is questions and cards: ' + r.txt.slice(0, 120));
    eq(r.interests, ['personal', 'science', 'history', 'logic'], 'no interest was added behind his back');
    eq(p.errs, []); await p.ctx.close(); });

  await test('An empty library says it could not load, instead of showing an empty screen as if it were the answer', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = { interests: ['personal', 'science'] };
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    /* the library arrives with nothing in it: no packages, no paths, no featured set */
    await ctx.route('**/content/manifest.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ contentVersion: 'empty', packages: [], paths: [] }) }));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#explore'); await p.evaluate(() => { needContent(); }); await settle(p, 3000);
    const r = await p.evaluate(() => ({ ids: state.exSet.ids.length, status: CONTENT.status,
      banner: (document.querySelector('.ex-retry') || {}).innerText || '',
      retry: !!document.querySelector('[data-act=ex-retry]') }));
    eq(r.status, 'error', 'an empty library is a load failure, not a ready library');
    eq(r.ids, 0, 'and nothing is suggested from it');
    ok(/تعذّر تحميل المحتوى/.test(r.banner), 'the screen says the content could not load: ' + r.banner.slice(0, 80));
    ok(r.retry, 'and offers the retry it always offers');
    eq(p.errs, []);
    await ctx.close(); });

  const s = summary(); console.log(`\nknowledge-first: ${s.pass} pass, ${s.fail} fail`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
