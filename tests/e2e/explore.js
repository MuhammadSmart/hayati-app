// Hayati 3.0: Explore, Learn, Library, content packs and the free-time journeys. Synthetic data only.
const path = require('path'), { execFileSync } = require('child_process');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const { legacyV1 } = require('../fixtures/synthetic');
const V = require('../fixtures/videos');
const E = require('../../js/explore-engine.js');
const PJ = require('../../js/projections.js');
const ROOT = path.resolve(__dirname, '../..');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z';
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: opts.dark ? 'dark' : 'light' });
    await ctx.clock.setFixedTime(new Date(opts.time || T));
    if (opts.data !== null){ const d = opts.data || populated('2026-12-05'); if (opts.explore) d.settings.explore = opts.explore; await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d)); }
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('hayati-lang', l), opts.lang);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); }); p.ctx = ctx;
    if (opts.block) await p.route('**/content/**', r => r.abort());
    if (opts.pre) await opts.pre(p);
    await p.goto(url + '#' + (opts.route || 'today')); await settle(p, opts.wait || 1300); return p;
  };
  const ready = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming'] };

  await test('content packs validate (schema, ids, duplicates, paths, no religious text in editorial packs, manifest in sync)', async () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/content/validate.mjs')], { encoding: 'utf8' }); ok(/content OK/.test(out), out.slice(-400));
    const n = +out.match(/items (\d+)/)[1]; ok(n >= 150, 'at least 150 editorial items: ' + n); });

  await test('engine: deterministic, varied, fits the time budget, respects not-interested, hidden topics and publication status', async () => {
    const base = { source: 'synthetic', publicationStatus: 'published' };
    const items = []; const cats = ['science', 'arabic', 'logic', 'programming']; for (let i = 0; i < 40; i++) items.push(Object.assign({ id: `x-${i}`, title: 'T' + i, type: ['fact', 'interactive', 'code', 'article'][i % 4], category: cats[i % 4], tags: ['t' + (i % 5)], difficulty: 1 + (i % 3), estimatedDuration: i % 4 === 3 ? 400 : 60 }, base));
    items.push(Object.assign({ id: 'x-bad', title: 'B', type: 'fact', category: 'science', tags: [], difficulty: 1, estimatedDuration: 30, verificationStatus: 'needs-review' }, base));
    items.push(Object.assign({ id: 'x-draft', title: 'D', type: 'fact', category: 'science', tags: [], difficulty: 1, estimatedDuration: 30 }, base, { publicationStatus: 'draft' }));
    items.push(Object.assign({ id: 'x-nolen', title: 'N', type: 'fact', category: 'science', tags: [], difficulty: 1, estimatedDuration: null }, base));
    const prof = { interests: cats, no: ['x-0'], hidden: ['logic'] }, ctx = { seed: 9, minutes: 5, now: 0, history: {} };
    const a = E.collection(items, prof, ctx).map(x => x.id), b = E.collection(items, prof, ctx).map(x => x.id); eq(a, b, 'same input, same set');
    const set = E.collection(items, prof, ctx), tot = set.reduce((t, x) => t + x.estimatedDuration, 0);
    ok(tot <= 300 * 1.1 && tot >= 240, 'the whole set fits five minutes: ' + tot + ' s'); ok(!a.includes('x-draft') && !a.includes('x-nolen'), 'drafts and unknown lengths stay out of a timed set');
    for (const m of [1, 10, 15, 30]){ const t = E.collection(items, prof, Object.assign({}, ctx, { minutes: m })).reduce((s2, x) => s2 + x.estimatedDuration, 0); ok(t <= m * 60 * 1.1, m + ' min budget: ' + t + ' s'); }
    eq(E.isContentPublishable({ id: 'z', title: 'z', type: 'fact', category: 'science', source: 's', publicationStatus: 'archived' }, { mode: 'discover' }), false, 'archived is not discoverable');
    eq(E.isContentPublishable({ id: 'z', title: 'z', type: 'fact', category: 'science', source: 's', publicationStatus: 'archived' }, { mode: 'direct' }), true, 'archived still opens from a save or a link'); ok(!a.includes('x-0') && !a.includes('x-bad'), 'not-interested and needs-review excluded');
    ok(set.every(x => x.category !== 'logic'), 'hidden topic excluded'); ok(set.every((x, i) => !i || set[i - 1].category !== x.category), 'no two neighbours share a topic');
    const seen = Object.fromEntries(a.map(id => [id, { st: 'seen', l: 0 }])); const next = E.collection(items, prof, Object.assign({}, ctx, { history: seen, now: 3600e3 })).map(x => x.id); ok(next.filter(id => a.includes(id)).length === 0, 'fresh items come before seen ones');
    eq(E.review(null, true), { box: 1, days: 1 }); eq(E.review({ box: 2 }, true), { box: 3, days: 7 }); eq(E.review({ box: 4 }, false), { box: 1, days: 1 });
    const fb = E.feedback({}, items[1], 'more'); eq(fb.cats.arabic, 1); eq(E.feedback(fb, items[1], 'hide').hidden, ['arabic']); });

  await test('bored: Today offers worthwhile things first, and one tap reaches real content', async () => {
    const p = await mk({ explore: ready }); const order = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));
    eq(order.slice(0, 3), ['hero', 'free', 'context'], 'the way into free time right under the prayer card, then the contextual card'); const ways = await p.locator('#free #discover .dc-go').count(), vids = await p.evaluate(() => hasVideos()); ok(ways >= (vids ? 6 : 5), 'six ways in (five while no clip is approved): ' + ways);
    ok(await p.locator('#picks .dc-pick').count() >= 1, "today's discoveries are on Today itself"); ok(await p.evaluate(() => { const c = document.querySelector('#context'); if (!c) return false; const ids = [...c.querySelectorAll('.ctx-b')].map(x => x.id); return ids.includes('now') && ids.includes('picks') && ids.indexOf('now') < ids.indexOf('picks') && !c.querySelector('#discover'); }), 'Now first, then the discoveries, inside the one card; the ways in are not repeated there');
    ok(await p.evaluate(() => [...document.querySelectorAll('#free .dc-go')].every(t => { const r = t.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - 60; })), 'every way in is on the first screen');
    await p.click('#discover .dc-go[data-intent="read"]'); await settle(p, 1500); eq(await p.evaluate(() => location.hash), '#explore');
    const n = await p.locator('.ex-set .ex-card').count(); ok(n >= 2, 'a set of real items after one tap: ' + n); eq(p.errs, []); await p.ctx.close(); });

  await test('review 1: the merged card can be switched off from the customizer, and it stays off', async () => {
    const p = await mk();
    /* #74: the customizer is on Personalization, so the switch is thrown there and read back on Today */
    await p.evaluate(() => { location.hash = '#personalize'; }); await settle(p, 800);
    await p.evaluate(() => { state.custToday = true; render(); });
    await settle(p, 300);
    await p.click('[data-act="cust-card"][data-id="context"]');
    await settle(p, 400);
    eq(await p.evaluate(() => (state.settings.todayHidden || []).includes('context')), true, 'the choice is saved');
    await p.goto(url + '#today'); await settle(p, 900);
    eq(await p.evaluate(() => !!document.querySelector('#context')), false, 'unchecking it removes the card, and it is still off after a reload');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 2: a saved list that hid one old block keeps that block out, and the others still show', async () => {
    const withNow = populated('2026-12-05'); withNow.settings.todayHidden = ['now'];
    const p = await mk({ data: withNow });
    const ids = await p.evaluate(() => [...document.querySelectorAll('#context .ctx-b')].map(x => x.id));
    eq(ids.includes('now'), false, 'the block that was hidden stays hidden');
    ok(ids.includes('picks'), 'the discoveries are still there: ' + JSON.stringify(ids)); ok(await p.evaluate(() => !!document.querySelector('#free #discover')), 'and the ways in, in their own card since .26');
    const allHidden = populated('2026-12-05'); allHidden.settings.todayHidden = ['discover', 'now', 'picks'];
    const all = await mk({ data: allHidden });
    eq(await all.evaluate(() => !!document.querySelector('#context')), false, 'hiding all three hides the merged card');
    eq(p.errs, []); await p.ctx.close(); await all.ctx.close(); });

  await test('review: a legacy partial hide survives an unrelated customization, and the context card toggle brings the blocks back', async () => {
    const d = populated('2026-12-05'); d.settings.todayHidden = ['now', 'gym'];
    const p = await mk({ data: d });
    ok(!(await p.evaluate(() => !!document.querySelector('#context #now'))), 'Now starts hidden');
    /* #74: the customizer is on Personalization; play is the unrelated card to toggle (quran moved to its own page) */
    await p.evaluate(() => { location.hash = '#personalize'; }); await settle(p, 800);
    await p.evaluate(() => { state.custToday = true; render(); }); await settle(p, 300);
    await p.click('[data-act="cust-card"][data-id="play"]'); await settle(p, 400);
    ok(await p.evaluate(() => state.settings.todayHidden.includes('now')), '"now" is still saved');
    await p.click('[data-act="cust-card"][data-id="context"]'); await settle(p, 400);
    await p.click('[data-act="cust-card"][data-id="context"]'); await settle(p, 400);
    await p.goto(url + '#today'); await settle(p, 900);
    const ids = await p.evaluate(() => [...document.querySelectorAll('#context .ctx-b')].map(x => x.id));
    ok(ids.includes('now') && ids.includes('picks'), 'both show after off and on: ' + JSON.stringify(ids)); ok(await p.evaluate(() => !!document.querySelector('#free #discover')), 'the ways in stay in their own card');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 10: the personalization link lands on the customizer, not at the top of the page', async () => {
    const p = await mk({ route: 'personalize' });
    await p.click('[data-act="cust-open"]');
    await settle(p, 900);
    const m = await p.evaluate(() => { const el = document.getElementById('customize');
      return { there: !!el, top: el ? Math.round(el.getBoundingClientRect().top) : null,
        focused: document.activeElement ? (document.activeElement.dataset.act || document.activeElement.tagName) : null }; });
    ok(m.there, 'the customizer is on the screen');
    ok(m.top !== null && m.top < 400, 'and it was scrolled to, not left 2000px down: ' + m.top);
    eq(m.focused, 'cust-card', 'focus moved to its first control');
    eq(p.errs, []); await p.ctx.close(); });

  await test('2A: a saved Today order that names discover, now and picks migrates to the one contextual card', async () => {
    const d = populated('2026-12-05');
    d.settings = Object.assign({}, d.settings, { explore: ready, todayOrder: ['priorities', 'discover', 'now', 'picks', 'quran'], todayHidden: ['timeline'] });
    const p = await mk({ data: d });
    const ids = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));
    ok(ids.includes('context'), 'the merged card is drawn');
    /* priorities moved to the Work page (#74), so the position is read from the pinned card that is still here */
    eq(ids[ids.indexOf('free') + 1], 'context', 'it keeps the first position the old blocks had');
    eq(new Set(ids).size, ids.length, 'no card is drawn twice');
    ok(await p.evaluate(() => !!document.querySelector('#free #discover .dc-go')), 'the ways in sit in their own card above it (.26)');
    eq(p.errs, []); await p.ctx.close(); });

  await test('first visit asks for interests (not everything on), then shows a finite set with a stopping point', async () => {
    const p = await mk({ route: 'explore' }); ok(await p.locator('#ex-interests').isVisible(), 'interest picker first');
    await p.evaluate(() => { needContent(); }); await settle(p, 1200);
    const on = await p.locator('#ex-interests [aria-pressed=true]').count(); ok(on < 14, 'not everything preselected (the picker starts empty since 3.1): ' + on);
    await p.click('[data-act=ex-pick][data-c=programming]'); await p.click('[data-act=ex-pick-save]'); await settle(p, 800);
    eq(await p.evaluate(() => state.settings.explore.interests.includes('programming')), true);
    const ids1 = await p.evaluate(() => state.exSet.ids), tot = await p.evaluate(ids => ids.reduce((t, id) => t + exGet(id).estimatedDuration, 0), ids1);
    ok(ids1.length >= 2 && tot <= 330, '5 minutes in total: ' + ids1.length + ' items, ' + tot + ' s'); ok(await p.locator('.ex-end [data-act=ex-next]').isVisible(), 'stopping point with a choice');
    await p.click('.ex-end [data-act=ex-next]'); await settle(p, 300); const ids2 = await p.evaluate(() => state.exSet.ids);
    ok(ids2.length && ids2.every(id => !ids1.includes(id)), 'next set has nothing repeated from this session'); eq(p.errs, []); await p.ctx.close(); });

  await test('thirty minutes: ten varied items, several topics and formats, no repeats across three sets', async () => {
    const p = await mk({ route: 'explore', explore: ready }); await p.click('#ex-filters summary'); await p.click('[data-act=ex-time][data-v="30"]'); await settle(p, 300);
    const all = []; for (let k = 0; k < 3; k++){ const ids = await p.evaluate(() => state.exSet.ids); all.push(...ids); if (k < 2){ await p.click('.ex-end [data-act=ex-next]'); await settle(p, 250); } }
    eq(new Set(all).size, all.length, 'no repeats'); ok(all.length >= 28, 'about ten per set: ' + all.length);
    const mix = await p.evaluate(ids => ({ cats: new Set(ids.map(id => exGet(id).category)).size, types: new Set(ids.map(id => exGet(id).type)).size }), all); ok(mix.cats >= 5 && mix.types >= 5, JSON.stringify(mix)); await p.ctx.close(); });

  await test('answering a question gives feedback, stores it and schedules a review; it comes back on the due day in Learn', async () => {
    // «تحدّي» no longer reweights «لك» (it opens Challenges), so the question is opened directly
    const p = await mk({ route: 'explore', explore: ready });
    await p.evaluate(() => { state.exShow = exAll().find(x => x.type === 'code').id; render(); }); await settle(p, 300);
    const q = p.locator('.ex-card:has(.ex-opt)').first(); const id = (await q.getAttribute('id')).slice(3);
    await q.locator('.ex-opt').first().click(); await settle(p, 200); ok(await q.locator('.ex-fb').isVisible(), 'feedback shown');
    const rec = await p.evaluate(id => state.library[id], id); eq(rec.st, 'done'); ok(rec.due > '2026-12-05' && rec.box >= 1, JSON.stringify(rec));
    await p.evaluate(async () => { await saveNow(); }); await p.ctx.clock.setFixedTime(new Date('2026-12-06T13:10:00Z')); await p.goto(url + '#learn'); await settle(p, 1200);
    if (rec.due === '2026-12-06'){ ok(await p.locator('.learn-due').isVisible(), 'review is due'); await p.click('[data-act=ex-review]'); await settle(p, 300); ok(await p.locator(`#ex-${id}`).count() === 1, 'the same question is in the review'); }
    eq(p.errs, []); await p.ctx.close(); });

  await test('save, library tabs, not interested, hide topic, reset', async () => {
    const p = await mk({ route: 'explore', explore: ready }); const first = await p.evaluate(() => state.exSet.ids[0]);
    await p.click(`#ex-${first} [data-act=ex-save]`); await settle(p, 200); eq(await p.evaluate(id => state.library[id].s, first), true);
    await p.goto(url + '#library'); await settle(p, 900); ok(await p.locator(`.ex-row[data-id="${first}"]`).count() === 1, 'saved item in the library');
    await p.goto(url + '#explore'); await settle(p, 900); const two = await p.evaluate(() => state.exSet.ids[1]);
    await p.click(`#ex-${two} [data-act=ex-menu]`); await p.click(`#ex-${two} [data-act=ex-fb][data-k=no]`); await settle(p, 200);
    eq(await p.evaluate(id => [state.exSet.ids.includes(id), state.settings.explore.no.includes(id)], two), [false, true]);
    const cat = await p.evaluate(() => exGet(state.exSet.ids[0]).category), three = await p.evaluate(() => state.exSet.ids[0]);
    await p.click(`#ex-${three} [data-act=ex-menu]`); await p.click(`#ex-${three} [data-act=ex-fb][data-k=hide]`); await settle(p, 200);
    for (let k = 0; k < 3; k++){ await p.evaluate(() => { exNewSet(); render(); }); ok(await p.evaluate(c => state.exSet.ids.every(id => exGet(id).category !== c), cat), 'hidden topic stays hidden'); }
    await p.click('.ex-settings summary'); await p.click('[data-act=ex-reset]'); await p.click('[data-act=ex-reset]'); await settle(p, 200);
    eq(await p.evaluate(() => [state.settings.explore.hidden.length, state.settings.explore.no.length]), [0, 0]); eq(p.errs, []); await p.ctx.close(); });

  /* .29: a bookmark is not a sighting. Before .29 the ☆ button also wrote st "seen", so a saved short fact counted as read and
     its knowledge as known before it was ever on screen, and a saved item could never come back as a recommendation. Every
     save below goes through the real button. */
  await test('bookmarks (.29): the save button writes only the bookmark (no status, no exposure, nothing known); seeing the item later upgrades the same record', async () => {
    const p = await mk({ route: 'explore', explore: ready });
    /* how the app reads one record: the shared rule, Explore's known and met sets, its in-progress list, the pipeline compared
       with the same history without this record, and the save buttons on screen */
    await p.evaluate(() => { window.__bm = id => { const E = HayatiExplore, it = exLookup(id), r = state.library[id], prof = exProfile(), c = exCtx({ exclude: [], minutes: 0 });
      const h = Object.assign({}, c.history); delete h[id]; const c0 = Object.assign({}, c, { history: h }), keys = E.knowledgeOf(it);
      return { rec: r ? JSON.parse(JSON.stringify(r)) : null, it: JSON.parse(JSON.stringify(it)), whole: E.wholeOnCard(it), state: E.libraryState(r, it), known: keys.some(k => exKnown().has(k)), met: keys.some(k => exExposedKeys().has(k)), going: exGoing(id, r || {}),
        pipeline: [E.blocked(it, prof, c) === E.blocked(it, prof, c0), E.score(it, prof, c) === E.score(it, prof, c0), JSON.stringify(E.explain(it, prof, c)) === JSON.stringify(E.explain(it, prof, c0))],
        pressed: [...document.querySelectorAll(`[data-act="ex-save"][data-id="${CSS.escape(id)}"]`)].map(b => b.getAttribute('aria-pressed')) }; }; });
    const look = id => p.evaluate(x => __bm(x), id), seen = (id, f = 'st') => p.waitForFunction(([x, k]) => !!(state.library[x] || {})[k], [id, f], { timeout: 6000 })
      .catch(async () => { throw new Error(`no sighting of ${id} (${f}): ` + JSON.stringify(await p.evaluate(x => [location.hash, state.library[x] || null, !!document.querySelector(`[data-seen="${x}"]`)], id))); });
    const save = async id => { await p.click(`[id="ex-${id}"] [data-act=ex-save]`); return look(id); };   // read at once: the 1.2 s sighting has not run yet
    const proj = s => PJ.events({ library: { [s.it.id]: s.rec } }, { items: () => s.it }).filter(e => e.src === 'library').map(e => e.kind);
    const onlySaved = (s, what) => {
      eq(['st', 'e', 'c', 'k', 'sn'].filter(k => k in s.rec), [], what + ': the save wrote the bookmark and nothing else ' + JSON.stringify(s.rec)); eq(s.rec.s, true, what + ': saved');
      eq(s.state, null, what + ': not exposure, not started, not consumed'); eq([s.known, s.met, s.going], [false, false, false], what + ': its knowledge is neither known nor met, and it is not in progress');
      eq(s.pipeline, [true, true, true], what + ': recommendations, ranking and "why this?" treat it as never seen'); eq(proj(s), [], what + ': no event in the pause\'s projection'); };
    const ids = await p.evaluate(() => state.exSet.ids.slice()), near = ids[0], far = ids[ids.length - 1];
    await p.locator(`[id="ex-${near}"]`).scrollIntoViewIfNeeded(); await seen(near); eq(await p.evaluate(id => state.library[id] || null, far), null, 'the last card of the set has not been on screen');

    /* 1. a card saved before it was seen, then left on screen */
    let s = await save(far); onlySaved(s, 'saved before it was seen'); eq(s.pressed, ['true'], 'the button shows it is saved');
    const f0 = s.rec.f; await seen(far); s = await look(far);
    eq([s.rec.st, typeof s.rec.sn, s.rec.s, s.rec.f], ['seen', 'number', true, f0], 'once the card was on screen the same record is upgraded: seen, with the time of the sighting');
    eq(s.state, s.whole ? 'consumed' : 'exposure', 'and it now counts like any sighting'); eq(proj(s), [s.whole ? 'explore-consumed' : 'explore-exposure']);
    s = await save(far); eq([s.rec.s, s.rec.st, s.state], [false, 'seen', s.whole ? 'consumed' : 'exposure'], 'unsaving keeps the sighting');

    /* 2. a card seen first, then saved: the save never hides the sighting */
    const before = await look(near); ok(before.rec.st === 'seen' && !('s' in before.rec), 'seen and not saved: ' + JSON.stringify(before.rec));
    s = await save(near); eq([s.rec.s, s.rec.st, s.rec.sn, s.state], [true, 'seen', before.rec.f, before.state], 'saving an item that was seen keeps it seen (sn = when it was seen)');

    /* 3. a hadith, which shows whole on its card (the case that counted as read and known), opened by its direct link */
    const facts = await p.evaluate(() => { const prof = exProfile(), c = exCtx({ exclude: [], minutes: 0, history: {}, known: null });
      return Object.values(ISL.byId).filter(it => it.type === 'hadith' && HayatiExplore.wholeOnCard(it) && !state.library[it.id] && !HayatiExplore.blocked(it, prof, c)).slice(0, 2).map(it => it.id); });
    eq(facts.length, 2, 'two hadith that show whole on their card and could be recommended');
    await p.evaluate(id => { location.hash = 'item/' + id; }, facts[0]); await p.waitForSelector(`[id="ex-${facts[0]}"] [data-act=ex-save]`);
    s = await save(facts[0]); onlySaved(s, 'a hadith saved before it was read');
    await seen(facts[0]); s = await look(facts[0]);
    eq([s.rec.s, typeof s.rec.sn, typeof s.rec.c, s.state, s.known], [true, 'number', 'number', 'consumed', true], 'read on screen afterwards: consumed and known');

    /* 4. a bookmark written by an older build (st "seen" came with the save) reads as only saved, and a sighting upgrades it */
    s = await p.evaluate(id => { const now = Date.now(); put('library/' + id, { s: true, st: 'seen', v: 0, f: now, l: now }); return __bm(id); }, facts[1]);
    eq([s.state, s.known, s.met], [null, false, false], 'an older bookmark is not read or known'); eq(s.pipeline, [true, true, true], 'and it can be recommended');
    eq(await p.evaluate(id => { const keep = state.library; state.library = { [id]: keep[id] }; state.libVer = (state.libVer || 0) + 1; const html = learnLevels(learnPaths()); state.library = keep; state.libVer++; return html; }, facts[1]), '', 'Learn does not count it as seen');
    await p.evaluate(id => { location.hash = 'item/' + id; }, facts[1]); await seen(facts[1], 'sn'); s = await look(facts[1]);
    eq([s.rec.s, s.rec.st, typeof s.rec.c, s.state, s.known], [true, 'seen', 'number', 'consumed', true], 'seeing it upgrades the old record');
    eq(await p.evaluate(async id => typeof validateBackup(JSON.parse(JSON.stringify(await buildBackup()))).clean.library[id].sn, facts[1]), 'number', 'the sighting time is kept in backups');

    /* 5. one of Today's discoveries, saved from its link and not looked at: Today still shows it, and its preview is an exposure */
    const pick = await p.evaluate(() => (todayDiscoveries().find(it => !state.library[it.id]) || {}).id || null); ok(pick, 'a discovery that was never seen');
    await p.evaluate(id => { location.hash = 'item/' + id; }, pick); await p.waitForSelector(`[id="ex-${pick}"] [data-act=ex-save]`);
    s = await save(pick); onlySaved(s, 'a discovery saved from its link'); await p.evaluate(() => { location.hash = 'today'; });
    await p.waitForSelector('#picks'); eq(await p.locator(`#picks [data-seen="${pick}"]`).count(), 1, 'Today does not treat a saved discovery as seen');
    await p.locator(`#picks [data-seen="${pick}"]`).scrollIntoViewIfNeeded(); await seen(pick); s = await look(pick); eq([s.rec.s, s.rec.e, typeof s.rec.sn, s.state], [true, 1, 'number', 'exposure'], 'its preview counts as an exposure, never as read');
    eq(p.errs, []); await p.ctx.close(); });

  await test('bookmarks (.29), engine: a record that is only a bookmark (from this build or an older one) is never exposure, consumption or knowledge; evidence of a sighting is kept', () => {
    const base = { source: 'synthetic', publicationStatus: 'published', category: 'science', tags: [], difficulty: 2, estimatedDuration: 30 };
    const fact = Object.assign({ id: 'b-fact', title: 'F', type: 'fact', body: 'One short line.', knowledge: ['k-b'] }, base), art = Object.assign({}, base, { id: 'b-art', title: 'A', type: 'article', estimatedDuration: 300 });
    ok(E.wholeOnCard(fact) && !E.wholeOnCard(art), 'the fixture fact shows whole on its card, the article does not');
    const T = Date.UTC(2026, 11, 1, 10), T2 = T + 2 * 864e5, prof = { interests: ['science'] }, day = ms => new Date(ms + 2 * 3600e3).toISOString().slice(0, 10);
    const rows = [   // record, reading with the fact, reading with the article, what it is
      [{ s: true, f: T, l: T, v: 0 }, null, null, 'saved (.29)'],
      [{ s: false, f: T, l: T2, v: 0 }, null, null, 'saved and unsaved (.29)'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T }, null, null, 'saved by an older build'],
      [{ s: false, st: 'seen', v: 0, f: T, l: T2 }, null, null, 'saved and unsaved by an older build'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, sn: T2, c: T2, k: ['k-b'] }, 'consumed', 'exposure', 'saved, then seen (.29)'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, sn: T2, e: 1 }, 'exposure', 'exposure', 'saved, then seen as a Today preview (.29)'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, sn: T }, 'consumed', 'exposure', 'seen, then saved (.29)'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, c: T, k: ['k-b'] }, 'consumed', 'exposure', 'seen whole, then saved by an older build'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, e: 1 }, 'exposure', 'exposure', 'seen as a preview, then saved by an older build'],
      [{ s: true, st: 'seen', v: 0, f: T, l: T2, x: 1 }, 'consumed', 'exposure', 'saved and reported (a report is made while looking at it)'],
      [{ s: true, st: 'opened', v: 1, f: T, l: T2 }, 'consumed', 'started', 'saved and opened (an opened fact is read)'],
      [{ s: true, st: 'done', a: 1, v: 1, f: T, l: T2 }, 'consumed', 'consumed', 'saved and answered'],
      [{ st: 'seen', v: 0, f: T, l: T }, 'consumed', 'exposure', 'seen, never saved (unchanged)'] ];
    for (const [r, wf, wa, what] of rows){
      eq([E.libraryState(r, fact), E.libraryState(r, art)], [wf, wa], what); eq(E.bookmarkOnly(r), wf === null, what + ': only a bookmark');
      if (wf !== null) continue;
      eq([E.isConsumed(r, fact), E.isConsumed(r, art), E.libraryState(r, null)], [false, false, null], what + ': not consumed, with or without the item');
      for (const it of [fact, art]){ const c = { mode: 'set', seed: 3, history: { [it.id]: r } }, c0 = { mode: 'set', seed: 3, history: {} };
        eq([E.blocked(it, prof, c), E.score(it, prof, c), E.explain(it, prof, c)], [E.blocked(it, prof, c0), E.score(it, prof, c0), E.explain(it, prof, c0)], what + ': the pipeline treats ' + it.type + ' as never seen'); }
      eq(PJ.events({ library: { [fact.id]: r } }, { items: () => fact }).length, 0, what + ': no event in the projection'); }
    /* the projection dates a sighting when it happened, not when the item was saved */
    const ev = (r, it) => PJ.events({ library: { [it.id]: r } }, { items: () => it }).map(e => [e.kind, e.date]);
    eq(ev(rows[4][0], art), [['explore-exposure', day(T2)]], 'saved on one day, seen two days later: the exposure is on the day it was seen');
    eq(ev(rows[4][0], fact), [['explore-consumed', day(T2)]], 'and the fact was read that day too');
  });

  await test('topic filter and interests change what is shown', async () => {
    const p = await mk({ route: 'explore', explore: ready }); await p.click('#ex-filters summary'); await p.click('[data-act=ex-only][data-c=science]'); await settle(p, 250);
    ok(await p.evaluate(() => state.exSet.ids.length > 0 && state.exSet.ids.every(id => exGet(id).category === 'science' && !['quiz', 'truefalse', 'flashcard', 'puzzle'].includes(exGet(id).type))), 'only the chosen topic, and never a question in discovery');
    await p.click('[data-act=ex-interests]'); await p.click('[data-act=ex-pick][data-c=finance]'); await p.click('[data-act=ex-pick-save]'); await settle(p, 250);
    await p.click('#ex-filters summary').catch(() => {}); ok(await p.locator('[data-act=ex-only][data-c=finance]').count() === 1, 'new interest becomes a topic chip'); await p.ctx.close(); });

  await test('reader: opening is not finishing; progress, explicit finish and a note are stored', async () => {
    const p = await mk({ route: 'explore', explore: Object.assign({}, ready, { intent: 'read', time: 0 }) });
    const art = await p.evaluate(() => CONTENT.items.find(x => x.type === 'article').id); await p.evaluate(id => { state.exRead = id; libTouch(id, 'opened'); render(); }, art); await settle(p, 200);
    eq(await p.evaluate(id => state.library[id].st, art), 'opened', 'opened, not done');
    await p.fill('#ex-note', 'synthetic note'); await p.dispatchEvent('#ex-note', 'change'); await p.click('#reader [data-act=ex-done]'); await settle(p, 200);
    eq(await p.evaluate(id => [state.library[id].st, state.library[id].n], art), ['done', 'synthetic note']);
    await p.click('#reader [data-act=ex-close]'); eq(await p.locator('#reader').count(), 0); eq(p.errs, []); await p.ctx.close(); });

  await test('learn: a path continues where it stopped, across reloads and from Today', async () => {
    const p = await mk({ route: 'learn', explore: ready }); ok(await p.locator('.path-card').count() >= 4, 'paths listed');
    const pid = await p.evaluate(() => CONTENT.paths.find(x => x.id === 'c-pointers') ? 'c-pointers' : CONTENT.paths[0].id); await p.click(`.path-card[data-p="${pid}"]`); await settle(p, 300);
    const first = await p.evaluate(pid => CONTENT.paths.find(x => x.id === pid).items[0], pid); await p.evaluate(id => libTouch(id, 'done'), first); await p.evaluate(async () => { await saveNow(); });
    await p.reload(); await settle(p, 1200); await p.goto(url + '#today'); await settle(p, 1200);
    ok(await p.locator(`#discover .dc-cont[data-p="${pid}"]`).count() === 1, 'Today offers to continue the path');
    await p.click('#discover .dc-cont'); await settle(p, 500); eq(await p.evaluate(() => location.hash), '#learn');
    const cur = await p.locator('.path-step.cur').innerText(); ok(/2/.test(cur), 'opens at lesson 2: ' + cur); eq(p.errs, []); await p.ctx.close(); });

  await test('Now offers free-time content only when nothing more important is due', async () => {
    const p = await mk({ explore: ready, time: '2026-12-05T15:40:00Z' });
    const r = await p.evaluate(() => { const c = nowContext(); return { ids: HayatiContext.rank(c, nowStore(), []).map(x => x.id), d: c.discover }; });
    ok(r.d && r.ids.some(id => id.startsWith('discover:')), 'a discover suggestion exists: ' + r.ids);
    const pos = r.ids.findIndex(id => id.startsWith('discover:')); ok(r.ids.slice(0, pos).every(id => !id.startsWith('discover:')), 'ranked after worship and commitments'); await p.ctx.close(); });

  await test('the calm round has no daily cap and no night lock by default; the lock is optional', async () => {
    const d = populated('2026-12-05'); d.days['2026-12-05'].feed = 40; d.settings.explore = ready;
    let p = await mk({ data: d, route: 'feed', wait: 2200, time: '2026-12-05T21:30:00Z' }); ok(await p.locator('#feed .fcard').count() > 3, 'deck after 40 rounds, at night');
    ok(!(await p.locator('#feed').innerText()).includes('كده كفاية'), 'no guilt message'); await p.ctx.close();
    const d2 = populated('2026-12-05'); d2.settings.explore = Object.assign({}, ready, { nightLock: true });
    p = await mk({ data: d2, route: 'feed', wait: 2200, time: '2026-12-05T21:30:00Z' }); ok((await p.locator('#main').innerText()).includes('الفيد نايم'), 'optional lock works'); await p.ctx.close(); });

  await test('videos: real lengths, nothing loads in the grid, one player in the viewer, varied channels, offline label', async () => {
    /* the published catalog starts empty under video policy v2, so the viewer is exercised with synthetic approved clips */
    const clips = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => V.approved(n, ['amjad-samir', 'yasser-alhazimi', 'fahem-podcast'][n % 3]));
    /* a clip needs its own subject as well as the video format (follow-up brief, section 2): the fixtures cover islam,
       family and personal growth */
    const p = await mk({ route: 'explore', explore: Object.assign({}, ready, { interests: ready.interests.concat(['video', 'family', 'personal']) }), wait: 2000, pre: async p => { await V.serveVideos(p, clips); await V.blockYouTube(p); } }); await p.click('[data-act=ex-tab][data-k=videos]'); await settle(p, 300);
    ok(await p.locator('.ex-vtile').count() >= 6, 'a finite grid of clips'); eq(await p.locator('iframe').count(), 0, 'no player in the grid');
    const lens = await p.evaluate(() => exAll().filter(x => x.type === 'video').map(x => x.estimatedDuration)); ok(lens.length === 12 && lens.every(d => d === null || d > 0), 'lengths measured or unknown, never made up');
    const firstId = await p.locator('.ex-vtile').first().getAttribute('data-id');
    await p.click('.ex-vtile >> nth=0'); await settle(p, 600); eq(await p.evaluate(() => location.hash), '#watch');
    /* 3.3: the viewer plays the clip in view. The owner's brief overrides the no-autoplay rule on this screen only.
       The clip in view is the one that was tapped, wherever it sits in the queue (grid-tap fix, 2026-12-06): this used
       to assert REEL.i === 0, which was only true while the stray scroll reset the viewer to the first slide. */
    eq(await p.evaluate(() => [document.querySelectorAll('.reel iframe').length, document.querySelectorAll('.reel.active').length, document.querySelector('.reel.active').getAttribute('data-id')]), [1, 1, firstId], 'the clip in view plays, one player');
    const chans = await p.evaluate(() => state.watch.ids.slice(0, 12).map(id => exGet(id).video.channel)); ok(chans.every((c, i) => !i || c !== chans[i - 1]), 'no two clips in a row from one channel');
    ok(/youtube-nocookie.com/.test(await p.locator('.reel.active iframe').getAttribute('src')), 'privacy-enhanced embed');
    await p.evaluate(() => { document.querySelector('.reel.active iframe').dataset.mark = 'kept'; });
    await p.locator('.reel.active [data-act=reel-mute]').click(); await settle(p, 200);
    eq(await p.evaluate(() => document.querySelector('.reel.active iframe').dataset.mark), 'kept', 'a control acts on the live player, not a rebuild');
    const i0 = await p.evaluate(() => REEL.i);
    await p.locator('[data-act=reel-next]').click(); await settle(p, 800);
    eq(await p.evaluate(k => [document.querySelectorAll('.reel iframe').length, document.querySelectorAll(`.reel[data-i="${k}"] iframe`).length, REEL.i], i0), [1, 0, i0 + 1], 'moving on keeps one player and releases the last');
    await p.goto(url + '#today'); await settle(p, 300); eq(await p.locator('iframe').count(), 0, 'leaving removes it');
    eq(E.collection([{ id: 'v-1', title: 'v', source: 's', publicationStatus: 'published', type: 'video', category: 'video', tags: [], difficulty: 1, estimatedDuration: 60 }], { interests: ['video'] }, { online: false }).length, 0, 'offline: no clips in sets');
    await p.ctx.setOffline(true); await p.goto(url + '#watch'); await settle(p, 800); ok(await p.locator('.watch-off').count() === 1, 'offline viewer says so'); await p.ctx.setOffline(false);
    eq(p.errs.filter(e => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); await p.ctx.close(); });

  await test('content that fails to load: Explore still works with the on-device Quran, hadith and adhkar items', async () => {
    const p = await mk({ route: 'explore', explore: ready, block: true, wait: 2500 }); ok(await p.locator('.ex-set .ex-card').count() >= 2, 'dataset items shown'); ok(await p.locator('.banner').count() >= 1, 'honest note');
    eq(p.errs.filter(e => !/Failed to load resource/.test(e)), []); await p.ctx.close(); });

  await test('library is in backups; a backup without it (older version) still restores', async () => {
    const p = await mk({ route: 'explore', explore: ready }); const id = await p.evaluate(() => state.exSet.ids[0]); await p.click(`#ex-${id} [data-act=ex-save]`);
    const b = await p.evaluate(async () => { const o = await buildBackup(); return { has: !!(o.library && Object.keys(o.library).length), v: validateBackup(JSON.parse(JSON.stringify(o))).ok }; }); eq(b, { has: true, v: true });
    const old = await p.evaluate(l => { const r = validateBackup(JSON.parse(JSON.stringify(l))); return { ok: r.ok, lib: r.clean && r.clean.library }; }, legacyV1); eq(old, { ok: true, lib: {} }); eq(p.errs, []); await p.ctx.close(); });

  await test('English, dark, tablet and desktop: Explore, Learn and Library render with no errors; Arabic content stays right-to-left', async () => {
    for (const o of [{ lang: 'en', dark: true }, { w: 820 }, { w: 1366, lang: 'en' }]){
      const p = await mk(Object.assign({ route: 'explore', explore: ready }, o)); ok(await p.locator('.ex-set .ex-card').count() >= 2);
      const dir = await p.evaluate(() => { const t = document.querySelector('.ex-set .ex-t[dir], .ex-set .ex-q[dir], .ex-set .ex-quran'); return t && t.getAttribute('dir'); }); eq(dir, 'rtl');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
      for (const r of ['learn', 'library']){ await p.goto(url + '#' + r); await settle(p, 700); ok((await p.locator('#main').innerText()).length > 60, r); }
      eq(p.errs, []); await p.ctx.close(); } });

  const focusAt = page => page.evaluate(() => { const e = document.activeElement; return { tag: e ? e.tagName : null, act: e && e.dataset ? (e.dataset.act || null) : null, k: e && e.dataset ? (e.dataset.k || null) : null, pressed: e && e.getAttribute ? e.getAttribute('aria-pressed') : null, ring: e && e.matches ? e.matches(':focus-visible') : null }; });

  await test('tab chips keep focus on the chip that was pressed, ring only from the keyboard; the challenge presets land on the Challenges tab', async () => {
    const p = await mk({ route: 'explore', explore: ready });
    for (const k of ['knowledge', 'videos', 'challenge', 'for']){
      await p.focus(`[data-act=ex-tab][data-k="${k}"]`); await p.keyboard.press('Enter'); await settle(p, 400);
      eq(await focusAt(p), { tag: 'BUTTON', act: 'ex-tab', k, pressed: 'true', ring: true }, 'keyboard keeps focus on ' + k + ' with a visible ring');
    }
    for (const k of ['videos', 'knowledge', 'challenge']){
      await p.click(`[data-act=ex-tab][data-k="${k}"]`); await settle(p, 400);
      eq(await focusAt(p), { tag: 'BUTTON', act: 'ex-tab', k, pressed: 'true', ring: false }, 'a click lands on ' + k + ' without a ring');
    }
    eq(p.errs, []); await p.ctx.close();
    for (const [route, name] of [['today', 'Today'], ['learn', 'Learn']]){
      const q = await mk({ route, explore: ready }); const sel = '[data-act="ex-preset"][data-intent="challenge"]';
      ok(await q.locator(sel).count() >= 1, name + ': the preset button is on the page');
      await q.focus(sel); await q.keyboard.press('Enter'); await settle(q, 900);
      eq(await focusAt(q), { tag: 'BUTTON', act: 'ex-tab', k: 'challenge', pressed: 'true', ring: true }, name + ': focus ends on the Challenges tab, not <body>');
      eq(q.errs, []); await q.ctx.close();
    }
  });

  await test('a puzzle challenge finishes once every answer is shown (it used to stay at "0 of 5" forever)', async () => {
    const p = await mk({ route: 'explore', explore: ready });
    await p.click('[data-act=ex-tab][data-k="challenge"]'); await settle(p, 400);
    await p.click('[data-act=ex-challenge][data-k="logic"]'); await settle(p, 400);
    const n = await p.locator('[data-act=ex-reveal]').count(); ok(n >= 1, 'puzzles to reveal: ' + n);
    for (let i = 0; i < n; i++){ await p.locator('[data-act=ex-reveal]').first().click(); await settle(p, 200); }
    eq(await p.locator('.ex-end').count(), 1, 'the end card shows after the last answer');
    ok(/خلصت التحدي/.test(await p.locator('.ex-end').innerText()), 'it says the challenge is done');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('new challenge tiles: a matching typed answer is right, a wrong one opens the options, and the options are one press away', async () => {
    const R = Object.fromEntries(require('../../content/packages/logic.json').items.filter(x => x.type === 'quiz' && (x.tags || []).includes('riddle')).map(x => [x.id, x.quiz]));
    const p = await mk({ route: 'explore', explore: ready });
    await p.click('[data-act=ex-tab][data-k="challenge"]');
    for (const k of ['math', 'reason', 'words', 'riddle']) await p.waitForSelector(`button[data-act=ex-challenge][data-k="${k}"]`, { timeout: 5000 });
    await p.click('[data-act=ex-challenge][data-k="riddle"]'); await settle(p, 400);
    const form = () => p.locator('form[data-form="ex-type"]').first(); ok(await p.locator('form[data-form="ex-type"]').count() >= 3, 'typed boxes');
    const id0 = await form().getAttribute('data-id'), q0 = R[id0];
    await form().locator('input').fill(' ' + q0.options[q0.answer] + '! '); await form().locator('input').press('Enter'); await settle(p, 300);
    eq(await p.locator(`#ex-${id0} .ex-fb.ok`).count(), 1, 'a matching typed answer (extra spaces and punctuation) is right');
    eq(await p.evaluate(() => [exNorm('-5') === exNorm('5'), exNorm('+5') === exNorm('5'), exNorm('1/2') === exNorm('1 2'), exNorm('٣٫٥!') === exNorm('3.5')]), [false, false, false, true], 'a sign and a fraction slash count; punctuation and Arabic digits do not');
    const id1 = await form().getAttribute('data-id');
    await form().locator('input').fill('زززز'); await form().locator('input').press('Enter'); await settle(p, 300);
    eq(await p.locator(`#ex-${id1} [data-act=ex-ans]`).count(), R[id1].options.length, 'a wrong typed answer opens the options');
    ok(/مش مطابقة/.test(await p.locator(`#ex-${id1}`).innerText()), 'and says the answer did not match');
    eq(await p.evaluate(id => { const a = document.activeElement; return a && a.dataset.act === 'ex-ans' && a.dataset.id === id; }, id1), true, 'focus stays on the same question after a miss');
    const id2 = await form().getAttribute('data-id');
    await p.focus(`#ex-${id2} [data-act=ex-opts]`); await p.keyboard.press('Enter'); await settle(p, 300);
    eq(await p.evaluate(id => { const a = document.activeElement; return a && a.dataset.act === 'ex-ans' && a.dataset.id === id; }, id2), true, 'focus moves to the same question\'s options, not the next card');
    await p.click(`#ex-${id2} [data-act=ex-ans][data-i="${R[id2].answer}"]`); await settle(p, 300);
    eq(await p.locator(`#ex-${id2} .ex-fb.ok`).count(), 1, 'the options button shows the options and the right one counts');
    eq(p.errs, []); await p.ctx.close();
  });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
