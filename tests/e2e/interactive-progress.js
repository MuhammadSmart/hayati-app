// Issue #19: interactive widgets keep their progress in the library history, record completion with the existing consumption
// model and knowledge keys, can be resumed, and never come back as a fresh recommendation once finished. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const E = require('../../js/explore-engine.js');
const ID = 'prog-wg-ptr-to-ptr', KEYS = ['c-ptr-to-ptr', 'c-ptr-deref'];
const DONE = { st: 'done', f: 1796000000000, l: 1796000000000, v: 1, c: 1796000000000, cv: 2, k: KEYS, t: 'synthetic' };
(async () => {
  /* the engine alone: an unfinished interactive item is resumable, never a fresh pick (defect 2) */
  await test('engine: an unfinished interactive item is "in progress" and resumable; finished is consumed; a bookmark is neither', async () => {
    const it = (id, o = {}) => Object.assign({ id, title: id, type: 'interactive', category: 'programming', tags: ['c'], language: 'ar', difficulty: 1, estimatedDuration: 120, source: 'test', publicationStatus: 'published', verificationStatus: 'editorial-checked', review: { by: 'test', date: '2026-12-01' }, widget: { kind: 'pointer', steps: [{}, {}, {}] } }, o);
    const a = it('a'), b = it('b'), c = it('c'), d = it('d'), prof = { interests: ['programming'] };
    const history = { a: { st: 'started', wg: { i: 1, m: 1 } }, b: { st: 'done', c: 1, cv: 2 }, c: { s: 1, f: 1 }, d: { st: 'opened' } };
    eq(E.blocked(a, prof, { history }), 'in-progress', 'started, not finished: not offered as new');
    eq(E.blocked(d, prof, { history }), 'in-progress', 'opened only: not offered as new either');
    eq(E.blocked(a, prof, { history, resume: true }), null, 'but allowed when resuming');
    eq(E.blocked(b, prof, { history, resume: true }), 'consumed', 'finished stays finished');
    eq(E.blocked(c, prof, { history }), null, 'a bookmark only is still recommendable');
    eq(E.resumable([a, b, c], prof, { history }).map(x => x.id), ['a'], 'the resume list holds the unfinished one only');
    eq([E.isConsumed(history.a, a), E.isConsumed(history.b, b), E.libraryState(history.a, a), E.libraryState(history.c, c)], [false, true, 'started', null]);
    for (let seed = 1; seed <= 20; seed++){ const ids = E.collection([a, b, c, d, it('e'), it('f')], prof, { seed, minutes: 0, history }, 3).map(x => x.id); ok(!ids.includes('a') && !ids.includes('b') && !ids.includes('d'), 'seed ' + seed + ': ' + ids); }
  });

  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-06T13:10:00Z';
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-06'); d.settings.explore = { interests: ['programming'] }; if (opts.library) d.library = opts.library;
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); }); p.ctx = ctx;
    await p.goto(url + '#' + (opts.route || 'item/' + ID)); await settle(p, 1500); return p;
  };
  const W = id => '#w-' + (id || ID);
  const at = (p, id) => p.locator(W(id) + ' .wg-count').getAttribute('data-i').then(Number);
  const rec = (p, id) => p.evaluate(id => (state.library || {})[id] || null, id || ID);
  const next = async (p, k = 1, id) => { for (let j = 0; j < k; j++){ await p.click(W(id) + ' [data-act=w-next]'); await settle(p, 120); } };
  const blockedNow = (p, id) => p.evaluate(id => HayatiExplore.blocked(exGet(id), exProfile(), exCtx({})), id || ID);
  const featured = p => p.evaluate(() => { const f = exFeatured(); return f && f.id; });
  const go = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await settle(p, 900); };

  await test('manual stepping: drawing it and one step are not completion; all six steps record done with its knowledge keys, kept after a reload', async () => {
    const p = await mk();
    eq(await p.locator(W()).getAttribute('data-n'), '6', 'the reported item has six steps'); eq(await at(p), 0);
    const r0 = await rec(p); ok(!r0 || !['started', 'progress', 'done'].includes(r0.st), 'drawing or opening records no progress: ' + JSON.stringify(r0));
    await next(p); let r = await rec(p);
    eq([r && r.st, r && r.wg && r.wg.i], ['started', 1], 'one step: started, at step 2');
    eq(await p.evaluate(id => HayatiExplore.isConsumed(state.library[id], exGet(id)), ID), false, 'one step is not consumption');
    await next(p, 3); r = await rec(p); eq(r.st, 'started', 'five of six steps: still unfinished'); ok(!r.c, 'no consumption time yet');
    await next(p); r = await rec(p);
    eq([r.st, r.cv, !!r.c, r.k], ['done', 2, true, KEYS], 'the sixth step records done through the consumption model, with the knowledge keys');
    ok(await p.locator(W()).isVisible(), 'the card stays on screen'); eq(await at(p), 5);
    await p.evaluate(() => saveNow()); await p.reload(); await settle(p, 1500);
    r = await rec(p); eq([r.st, r.cv, r.k], ['done', 2, KEYS], 'completion survives a reload');
    eq(await p.evaluate(id => HayatiExplore.libraryState(state.library[id], exGet(id)), ID), 'consumed');
    eq(await p.evaluate(keys => keys.map(k => exKnown().has(k)), KEYS), [true, true], 'its knowledge is known after the reload');
    eq(p.errs, []); await p.ctx.close(); });

  await test('fresh recommendations: the finished item never comes back; equivalent knowledge is excluded, deeper content stays eligible', async () => {
    const p = await mk();
    const pool = ['prog-ptr-to-ptr-check', 'prog-ptr-deref-check', 'prog-ptr-to-ptr', 'prog-wg-ptr-basics'];
    eq(await p.evaluate(ids => ids.filter(id => !exGet(id)), pool), [], 'the related catalogue items are published');
    const before = await p.evaluate(ids => ids.map(id => HayatiExplore.blocked(exGet(id), exProfile(), exCtx({}))), pool);
    ok(!before.includes('known-information'), 'nothing is known yet: ' + before);
    await next(p, 5); eq((await rec(p)).st, 'done');
    eq(await blockedNow(p), 'consumed', 'the finished item is blocked as consumed');
    const after = await p.evaluate(ids => ids.map(id => HayatiExplore.blocked(exGet(id), exProfile(), exCtx({}))), pool);
    eq(after.slice(0, 2), ['known-information', 'known-information'], 'items teaching only c-ptr-to-ptr or c-ptr-deref are excluded');
    eq(after.slice(2), before.slice(2), 'items that add c-argv or c-ptr-address are judged as before');
    ok(!after.slice(2).includes('known-information'), 'deeper items are not excluded as known: ' + after.slice(2));
    const sets = await p.evaluate(id => { const out = []; for (let seed = 1; seed <= 25; seed++) out.push(HayatiExplore.rank(exTabPool('for'), exProfile(), exCtx({ seed })).map(x => x.it.id).includes(id)); return out; }, ID);
    ok(!sets.includes(true), 'never ranked again for a fresh set');
    eq(p.errs, []); await p.ctx.close(); });

  await test('resume: unfinished progress survives a reload, is not offered as new, and Explore and Today reopen it where it stopped', async () => {
    const p = await mk(); await next(p, 2); eq((await rec(p)).wg.i, 2);
    await p.evaluate(() => saveNow()); await p.reload(); await settle(p, 1500);
    eq(await at(p), 2, 'the direct link reopens it at step 3');
    eq(await blockedNow(p), 'in-progress', 'unfinished: never a fresh recommendation');
    eq(await p.evaluate(id => exResumeList(3).map(x => x.id).includes(id), ID), true, 'listed under "pick up where you left off"');
    await p.click('[data-act=ex-unshow]'); await settle(p, 600);
    const row = p.locator(`.ex-sec .ex-row[data-id="${ID}"]`); eq(await row.count(), 1, 'the resume row is shown in Explore');
    ok(/[3٣] .*[6٦]/.test(await row.innerText()), 'it names the step: ' + (await row.innerText()));
    await row.click(); await settle(p, 900); eq(await at(p), 2, 'the row opens the widget where it stopped'); await next(p); eq((await rec(p)).wg.i, 3);
    await go(p, '#today'); const cont = p.locator('#discover .dc-cont'); eq(await cont.count(), 1);
    await cont.click(); await settle(p, 1200); ok(await p.locator(W()).isVisible(), 'Today\'s Continue opens the widget, not the article reader'); eq(await at(p), 3);
    eq(p.errs, []); await p.ctx.close(); });

  await test('pick of the day: a cached featured pick that was finished is dropped; during the visit it was shown in it stays put', async () => {
    /* a finished record and a cached pick of today: the cache is checked against consumption (defect 3) */
    const a = await mk({ route: 'today', library: { [ID]: DONE } });
    await a.evaluate(id => localStorage.setItem('hayati-daily', JSON.stringify({ d: '2026-12-06', sig: 'programming', s: { feat: [id] } })), ID);
    await go(a, '#explore'); ok(await featured(a) !== ID, 'a finished item is not today\'s pick');
    eq(await a.locator(`.ex-feat [data-id="${ID}"]`).count(), 0); eq(a.errs, []); await a.ctx.close();
    /* finished from the pick itself: the card stays while the person is on the page, and leaves on the next visit */
    const p = await mk({ route: 'today' });
    await p.evaluate(id => localStorage.setItem('hayati-daily', JSON.stringify({ d: '2026-12-06', sig: 'programming', s: { feat: [id] } })), ID);
    await go(p, '#explore'); eq(await featured(p), ID, 'the cached pick is shown');
    await p.click(`.ex-feat [data-act=ex-show][data-id="${ID}"]`); await settle(p, 900);
    await next(p, 2); eq(await featured(p), ID, 'still today\'s pick while it is under way in this visit');
    await next(p, 3); eq((await rec(p)).st, 'done');
    await p.click('[data-act=ex-unshow]'); await settle(p, 500);
    eq(await p.locator(`.ex-feat [data-id="${ID}"]`).count(), 1, 'back on the page in the same visit: the card has not jumped away');
    await go(p, '#today'); await go(p, '#explore');
    ok(await featured(p) !== ID, 'the next visit drops the finished pick'); eq(await p.locator(`.ex-feat [data-id="${ID}"]`).count(), 0);
    eq(p.errs, []); await p.ctx.close(); });

  await test('pick of the day: an unfinished cached pick moves to the resume list instead of staying a new recommendation', async () => {
    const p = await mk({ route: 'today', library: { [ID]: { st: 'started', f: 1796000000000, l: 1796000000000, v: 0, wg: { i: 3, m: 3 } } } });
    await p.evaluate(id => localStorage.setItem('hayati-daily', JSON.stringify({ d: '2026-12-06', sig: 'programming', s: { feat: [id] } })), ID);
    await go(p, '#explore'); ok(await featured(p) !== ID, 'not shown as today\'s pick');
    eq(await p.locator(`.ex-sec .ex-row[data-id="${ID}"]`).count(), 1, 'offered under "pick up where you left off"');
    eq(p.errs, []); await p.ctx.close(); });

  await test('autoplay: playing a sort to its last frame records done; switching algorithm starts the count again', async () => {
    const S = 'prog-wg-sort-bubble-insertion', p = await mk({ route: 'item/' + S });
    const n = +(await p.locator(W(S)).getAttribute('data-n')); ok(n > 4, 'frames: ' + n);
    await next(p, n - 2, S); eq((await rec(p, S)).st, 'started', 'one frame before the end: unfinished');
    await p.click(`${W(S)} [data-act=w-algo][data-d=insertion]`); await settle(p, 150);
    const n2 = +(await p.locator(W(S)).getAttribute('data-n')); await next(p, n2 - 3, S);
    eq((await rec(p, S)).st, 'started', 'bubble progress does not count toward insertion');
    await p.click(`${W(S)} [data-act=w-play]`); await p.waitForTimeout(2600); /* two ticks of the 700 ms play timer, with margin */
    eq(await at(p, S), n2 - 1, 'play reached the last frame'); const r = await rec(p, S);
    eq([r.st, r.cv, !!r.c], ['done', 2, true], 'autoplay completion is recorded');
    eq(p.errs, []); await p.ctx.close(); });

  await test('every kind has a real end: stack steps, binary sign bit + flip + add 1, every timeline event, every i\'rab word; one tap never completes', async () => {
    const p = await mk({ route: 'today' });
    if (!(await p.evaluate(() => typeof widgetCard === 'function'))){ await p.addStyleTag({ url: url + 'css/widgets.css' }); await p.addScriptTag({ url: url + 'js/widgets.js' }); }
    const items = await p.evaluate(() => [
      { id: 'zz-tl', title: 't', type: 'interactive', widget: { kind: 'timeline', events: [{ year: 1, label: 'a', note: 'a' }, { year: 2, label: 'b', note: 'b' }, { year: 3, label: 'c', note: 'c' }] } },
      { id: 'zz-irab', title: 'i', type: 'interactive', widget: { kind: 'irab', sentences: [{ type: 's1', words: [{ w: 'a', c: 'raf', role: { ar: 'مرفوع' } }, { w: 'b', c: 'raf', role: { ar: 'مرفوع' } }] }, { type: 's2', words: [{ w: 'c', c: 'nasb', role: { ar: 'منصوب' } }] }] } },
      { id: 'zz-bin', title: 'b', type: 'interactive', widget: { kind: 'binary', bits: 5 } },
      { id: 'zz-stack', title: 's', type: 'interactive', widget: { kind: 'stack', steps: [{ frames: [] }, { frames: [] }, { frames: [] }] } }]);
    await p.evaluate(items => { VIEWS.wtest = () => `<section class="ex-set">${items.map(it => `<article class="ex-card" id="ex-${it.id}">${widgetCard(it)}</article>`).join('')}</section>`; state.view = 'wtest'; render(); }, items);
    const st = id => rec(p, id).then(r => r ? r.st : null), tap = async (sel) => { await p.click(sel); await settle(p, 80); };
    await tap(`${W('zz-tl')} [data-act=w-ev][data-d="2"]`); eq(await st('zz-tl'), 'started', 'timeline: one event');
    await tap(`${W('zz-tl')} [data-act=w-prev]`); eq(await st('zz-tl'), 'done', 'timeline: every event shown (the first one is shown on arrival)');
    await tap(`${W('zz-irab')} [data-act=w-word][data-d="0"]`); await tap(`${W('zz-irab')} [data-act=w-word][data-d="1"]`); eq(await st('zz-irab'), 'started', 'irab: one sentence of two');
    await tap(`${W('zz-irab')} [data-act=w-sent][data-d="1"]`); await tap(`${W('zz-irab')} [data-act=w-word][data-d="0"]`); eq(await st('zz-irab'), 'done', 'irab: every word of every sentence');
    await tap(`${W('zz-bin')} [data-act=w-bit][data-d="7"]`); eq(await st('zz-bin'), 'started', 'binary: the sign bit alone');
    await tap(`${W('zz-bin')} [data-act=w-binv]`); eq(await st('zz-bin'), 'started', 'binary: and flip');
    await tap(`${W('zz-bin')} [data-act=w-binc]`); eq(await st('zz-bin'), 'done', 'binary: a negative value, flip all bits and +1');
    await tap(`${W('zz-stack')} [data-act=w-next]`); eq(await st('zz-stack'), 'started'); await tap(`${W('zz-stack')} [data-act=w-next]`); eq(await st('zz-stack'), 'done', 'stack: the last step');
    eq(await p.evaluate(() => ['zz-tl', 'zz-irab', 'zz-bin', 'zz-stack'].map(id => state.library[id].cv)), [2, 2, 2, 2], 'all through the consumption model');
    eq(p.errs, []); await p.ctx.close(); });

  await test('explicit replay: a finished item opens from the first step by direct link and search, its controls work, and it stays finished', async () => {
    const p = await mk({ library: { [ID]: Object.assign({ s: 1 }, DONE) } });
    eq(await at(p), 0, 'a finished item opens fresh, from step 1'); await next(p, 2); eq(await at(p), 2, 'and can be stepped again');
    eq(await rec(p), Object.assign({ s: 1 }, DONE), 'replaying changes nothing in the finished record');
    await p.click('[data-act=ex-unshow]'); await settle(p, 400);
    await p.fill('.ex-search input[name=q]', 'مؤشر'); await p.press('.ex-search input[name=q]', 'Enter'); await settle(p, 600);
    const hit = p.locator(`.ex-row[data-id="${ID}"]`); ok(await hit.count() >= 1, 'search still finds it');
    await hit.first().click(); await settle(p, 600); ok(await p.locator(W()).isVisible(), 'and opens it'); eq(await at(p), 2, 'where this session left it');
    eq(p.errs, []); await p.ctx.close(); });

  await test('bookmark and exposure: saving or seeing it records no progress and keeps it recommendable; progress keeps the bookmark', async () => {
    const p = await mk();
    await p.click(`[data-act=ex-save][data-id="${ID}"]`); await settle(p, 300);
    let r = await rec(p); eq(!!r.s, true, 'saved'); ok(!r.wg && !['started', 'progress', 'done'].includes(r.st), 'a save is not progress: ' + JSON.stringify(r));
    ok(!['in-progress', 'consumed'].includes(await blockedNow(p)), 'a bookmark or a sighting is not progress or consumption');
    ok([null, 'exposure'].includes(await p.evaluate(id => HayatiExplore.libraryState(state.library[id], exGet(id)), ID)), 'a bookmark or a sighting, never consumption');
    eq(await p.evaluate(keys => keys.some(k => exKnown().has(k)), KEYS), false, 'nothing known from a save or a sighting');
    await next(p); r = await rec(p); eq([r.st, !!r.s], ['started', true], 'progress keeps the bookmark');
    eq(p.errs, []); await p.ctx.close(); });

  /* the regular Explore set is kept across visits (review of PR #20): a new visit re-checks it, a visit in progress never moves it */
  const setUp = async p => {
    const pick = await p.evaluate(() => {
      const prof = exProfile(), free = Object.assign(exCtx({}), { history: {}, known: null, exclude: [] }), ok = x => !HayatiExplore.blocked(x, prof, free);
      const art = exAll().find(x => x.type === 'article' && ok(x)); /* today's pick, so the widget is not hidden as the featured item */
      const other = exAll().filter(x => ['quiz', 'code', 'puzzle'].includes(x.type) && !(x.knowledge || []).some(k => /^c-ptr/.test(k)) && ok(x)).slice(0, 2).map(x => x.id);
      localStorage.setItem('hayati-daily', JSON.stringify({ d: todayKey(), sig: 'programming', s: { feat: [art.id] } }));
      return { art: art.id, x: other[0], y: other[1] };
    });
    ok(pick.art && pick.x && pick.y, 'synthetic set members found: ' + JSON.stringify(pick)); return pick;
  };
  /* the set as exNewSet leaves it (its ids are also in this session's shown list), with chosen members */
  const setTo = (p, ids) => p.evaluate(ids => { state.exTab = 'for'; exNewSet(); state.exSet.ids = ids.slice(); state.exSession.ids.push(...ids); render(); }, ids);
  const inSet = (p, ids) => p.evaluate(ids => ids.map(id => document.querySelectorAll(`.ex-set #ex-${CSS.escape(id)}`).length), ids);

  await test('retained set: a widget finished in the set stays for the visit; next visit it and what it made redundant leave, the rest stays', async () => {
    const p = await mk({ route: 'explore' }); const { x, y } = await setUp(p);
    const ids = [ID, 'prog-ptr-to-ptr-check', 'prog-wg-ptr-basics', x, y]; await setTo(p, ids); await settle(p, 900);
    eq(await inSet(p, ids), [1, 1, 1, 1, 1], 'the widget is in the regular set, not the featured card');
    await p.evaluate(y => libSeenQuiet([y]), y);
    for (let k = 0; k < 5; k++){ await p.click(`.ex-set ${W()} [data-act=w-next]`); await settle(p, 120); }
    eq((await rec(p)).st, 'done');
    eq(await inSet(p, ids), [1, 1, 1, 1, 1], 'during the visit nothing moves');
    const at0 = await p.evaluate(() => state.exSet.at);
    await go(p, '#today'); await go(p, '#explore');
    eq(await inSet(p, ids), [0, 0, 1, 1, 1], 'next visit: the finished widget and the item teaching only c-ptr-to-ptr are gone; the deeper, the fresh and the seen item stay');
    eq(await p.evaluate(() => [state.exSet.ids, state.exSet.at]), [['prog-wg-ptr-basics', x, y], at0], 'the same finite set, trimmed, not rebuilt');
    eq(p.errs, []); await p.ctx.close(); });

  await test('retained set: a widget half done in the set leaves it next visit and waits under "pick up where you left off"', async () => {
    const p = await mk({ route: 'explore' }); const { x } = await setUp(p);
    await setTo(p, [ID, x]); await settle(p, 900); eq(await inSet(p, [ID, x]), [1, 1]);
    for (let k = 0; k < 2; k++){ await p.click(`.ex-set ${W()} [data-act=w-next]`); await settle(p, 120); }
    eq((await rec(p)).st, 'started'); eq(await inSet(p, [ID]), [1], 'still in the set during the visit');
    await go(p, '#today'); await go(p, '#explore');
    eq(await inSet(p, [ID, x]), [0, 1], 'not a recommendation any more; the other item stays');
    const row = p.locator(`.ex-sec .ex-row[data-id="${ID}"]`); eq(await row.count(), 1, 'offered to resume');
    await row.click(); await settle(p, 900); eq(await at(p), 2, 'and resumes at step 3');
    eq(p.errs, []); await p.ctx.close(); });

  await test('retained set: an item made fully redundant by a widget finished elsewhere leaves on the next visit', async () => {
    const p = await mk({ route: 'explore' }); const { x } = await setUp(p);
    const ids = ['prog-ptr-to-ptr-check', 'prog-ptr-deref-check', 'prog-wg-ptr-basics', x]; await setTo(p, ids); await settle(p, 600);
    eq(await inSet(p, ids), [1, 1, 1, 1]);
    await go(p, '#item/' + ID); await next(p, 5); eq((await rec(p)).st, 'done');
    await p.click('[data-act=ex-unshow]'); await settle(p, 500); eq(await inSet(p, ids), [1, 1, 1, 1], 'same visit: unchanged');
    await go(p, '#today'); await go(p, '#explore');
    eq(await inSet(p, ids), [0, 0, 1, 1], 'items that teach only known keys leave; c-ptr-address and the unrelated item stay');
    eq(p.errs, []); await p.ctx.close(); });

  await test('retained set: a seen item whose knowledge is now fully known leaves on the next visit; a seen item that is still new stays', async () => {
    const p = await mk({ route: 'explore' }); const { x } = await setUp(p);
    const ids = ['prog-ptr-to-ptr-check', 'prog-wg-ptr-basics', x]; await setTo(p, ids); await settle(p, 600);
    await p.evaluate(ids => libSeenQuiet(ids), ['prog-ptr-to-ptr-check', x]);
    eq(await p.evaluate(ids => ids.map(id => (state.library[id] || {}).st), ['prog-ptr-to-ptr-check', x]), ['seen', 'seen'], 'both were seen (exposure)');
    await go(p, '#item/' + ID); await next(p, 5); eq((await rec(p)).st, 'done'); await p.click('[data-act=ex-unshow]'); await settle(p, 400);
    await go(p, '#today'); await go(p, '#explore');
    eq(await inSet(p, ids), [0, 1, 1], 'seen and fully known: gone; the deeper item and the seen but still new item stay');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\ninteractive-progress: ${s.pass} pass, ${s.fail} fail`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
