// Hayati 3.0: Explore, Learn, Library, content packs and the free-time journeys. Synthetic data only.
const path = require('path'), { execFileSync } = require('child_process');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const { legacyV1 } = require('../fixtures/synthetic');
const V = require('../fixtures/videos');
const E = require('../../js/explore-engine.js');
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
    await p.goto(url + '#' + (opts.route || 'today')); await p.waitForTimeout(opts.wait || 1300); return p;
  };
  const ready = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming'] };

  await test('content packs validate (schema, ids, duplicates, paths, no religious text in editorial packs, manifest in sync)', async () => {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/content/validate.mjs')], { encoding: 'utf8' }); ok(/content OK/.test(out), out.slice(-400));
    const n = +out.match(/items (\d+)/)[1]; ok(n >= 150, 'at least 150 editorial items: ' + n); });

  await test('engine: deterministic, varied, fits the time budget, respects not-interested, hidden topics and publication status', async () => {
    const base = { source: 'synthetic', publicationStatus: 'published' };
    const items = []; const cats = ['science', 'arabic', 'logic', 'programming']; for (let i = 0; i < 40; i++) items.push(Object.assign({ id: `x-${i}`, title: 'T' + i, type: ['fact', 'quiz', 'puzzle', 'article'][i % 4], category: cats[i % 4], tags: ['t' + (i % 5)], difficulty: 1 + (i % 3), estimatedDuration: i % 4 === 3 ? 400 : 60 }, base));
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
    eq(order.slice(0, 2), ['hero', 'context'], 'one contextual card right under the prayer card'); const ways = await p.locator('#discover .dc-go').count(), vids = await p.evaluate(() => hasVideos()); ok(ways >= (vids ? 6 : 5), 'six ways in (five while no clip is approved): ' + ways);
    ok(await p.locator('#picks .dc-pick').count() >= 1, "today's discoveries are on Today itself"); ok(await p.evaluate(() => { const c = document.querySelector('#context'); if (!c) return false; const ids = [...c.querySelectorAll('.ctx-b')].map(x => x.id); return ids.includes('now') && ids.includes('discover') && ids.includes('picks') && ids.indexOf('now') < ids.indexOf('picks') && ids.indexOf('picks') < ids.indexOf('discover'); }), 'Now first, then the ways in, then the discoveries, inside the one card');
    ok(await p.evaluate(() => { const n = document.querySelector('#now, .now'); return !!n && n.getBoundingClientRect().top < innerHeight - 60; }), 'the next action is on the first screen');
    await p.click('#discover .dc-go >> nth=0'); await p.waitForTimeout(1500); eq(await p.evaluate(() => location.hash), '#explore');
    const n = await p.locator('.ex-set .ex-card').count(); ok(n >= 2, 'a set of real items after one tap: ' + n); eq(p.errs, []); await p.ctx.close(); });

  await test('review 1: the merged card can be switched off from the customizer, and it stays off', async () => {
    const p = await mk();
    await p.evaluate(() => { state.custToday = true; render(); });
    await p.waitForTimeout(300);
    await p.click('[data-act="cust-card"][data-id="context"]');
    await p.waitForTimeout(400);
    eq(await p.evaluate(() => !!document.querySelector('#context')), false, 'unchecking it removes the card');
    eq(await p.evaluate(() => (state.settings.todayHidden || []).includes('context')), true, 'and the choice is saved');
    await p.goto(url + '#today'); await p.waitForTimeout(900);
    eq(await p.evaluate(() => !!document.querySelector('#context')), false, 'still off after a reload');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 2: a saved list that hid one old block keeps that block out, and the other two still show', async () => {
    const withNow = populated('2026-12-05'); withNow.settings.todayHidden = ['now'];
    const p = await mk({ data: withNow });
    const ids = await p.evaluate(() => [...document.querySelectorAll('#context .ctx-b')].map(x => x.id));
    eq(ids.includes('now'), false, 'the block that was hidden stays hidden');
    ok(ids.includes('picks') && ids.includes('discover'), 'the other two are still there: ' + JSON.stringify(ids));
    const allHidden = populated('2026-12-05'); allHidden.settings.todayHidden = ['discover', 'now', 'picks'];
    const all = await mk({ data: allHidden });
    eq(await all.evaluate(() => !!document.querySelector('#context')), false, 'hiding all three hides the merged card');
    eq(p.errs, []); await p.ctx.close(); await all.ctx.close(); });

  await test('review: a legacy partial hide survives an unrelated customization, and the context card toggle brings the blocks back', async () => {
    const d = populated('2026-12-05'); d.settings.todayHidden = ['now', 'gym'];
    const p = await mk({ data: d });
    ok(!(await p.evaluate(() => !!document.querySelector('#context #now'))), 'Now starts hidden');
    await p.evaluate(() => { state.custToday = true; render(); }); await p.waitForTimeout(300);
    await p.click('[data-act="cust-card"][data-id="quran"]'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => state.settings.todayHidden.includes('now')), '"now" is still saved');
    ok(!(await p.evaluate(() => !!document.querySelector('#context #now'))), 'and Now stays hidden');
    await p.click('[data-act="cust-card"][data-id="context"]'); await p.waitForTimeout(400);
    await p.click('[data-act="cust-card"][data-id="context"]'); await p.waitForTimeout(400);
    const ids = await p.evaluate(() => [...document.querySelectorAll('#context .ctx-b')].map(x => x.id));
    ok(ids.includes('now') && ids.includes('picks') && ids.includes('discover'), 'all three show after off and on: ' + JSON.stringify(ids));
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 10: the personalization link lands on the customizer, not at the top of the page', async () => {
    const p = await mk({ route: 'personalize' });
    await p.click('[data-act="cust-open"]');
    await p.waitForTimeout(900);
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
    eq(ids[ids.indexOf('priorities') + 1], 'context', 'it keeps the first position the old blocks had');
    eq(new Set(ids).size, ids.length, 'no card is drawn twice');
    ok(await p.evaluate(() => !!document.querySelector('#context #discover .dc-go')), 'the ways in are inside it');
    eq(p.errs, []); await p.ctx.close(); });

  await test('first visit asks for interests (not everything on), then shows a finite set with a stopping point', async () => {
    const p = await mk({ route: 'explore' }); ok(await p.locator('#ex-interests').isVisible(), 'interest picker first');
    const on = await p.locator('#ex-interests [aria-pressed=true]').count(); ok(on < 14, 'not everything preselected (the picker starts empty since 3.1): ' + on);
    await p.click('[data-act=ex-pick][data-c=programming]'); await p.click('[data-act=ex-pick-save]'); await p.waitForTimeout(800);
    eq(await p.evaluate(() => state.settings.explore.interests.includes('programming')), true);
    const ids1 = await p.evaluate(() => state.exSet.ids), tot = await p.evaluate(ids => ids.reduce((t, id) => t + exGet(id).estimatedDuration, 0), ids1);
    ok(ids1.length >= 2 && tot <= 330, '5 minutes in total: ' + ids1.length + ' items, ' + tot + ' s'); ok(await p.locator('.ex-end [data-act=ex-next]').isVisible(), 'stopping point with a choice');
    await p.click('.ex-end [data-act=ex-next]'); await p.waitForTimeout(300); const ids2 = await p.evaluate(() => state.exSet.ids);
    ok(ids2.length && ids2.every(id => !ids1.includes(id)), 'next set has nothing repeated from this session'); eq(p.errs, []); await p.ctx.close(); });

  await test('thirty minutes: ten varied items, several topics and formats, no repeats across three sets', async () => {
    const p = await mk({ route: 'explore', explore: ready }); await p.click('#ex-filters summary'); await p.click('[data-act=ex-time][data-v="30"]'); await p.waitForTimeout(300);
    const all = []; for (let k = 0; k < 3; k++){ const ids = await p.evaluate(() => state.exSet.ids); all.push(...ids); if (k < 2){ await p.click('.ex-end [data-act=ex-next]'); await p.waitForTimeout(250); } }
    eq(new Set(all).size, all.length, 'no repeats'); ok(all.length >= 28, 'about ten per set: ' + all.length);
    const mix = await p.evaluate(ids => ({ cats: new Set(ids.map(id => exGet(id).category)).size, types: new Set(ids.map(id => exGet(id).type)).size }), all); ok(mix.cats >= 5 && mix.types >= 5, JSON.stringify(mix)); await p.ctx.close(); });

  await test('answering a question gives feedback, stores it and schedules a review; it comes back on the due day in Learn', async () => {
    const p = await mk({ route: 'explore', explore: Object.assign({}, ready, { intent: 'challenge' }) });
    const q = p.locator('.ex-set .ex-card:has(.ex-opt)').first(); const id = (await q.getAttribute('id')).slice(3);
    await q.locator('.ex-opt').first().click(); await p.waitForTimeout(200); ok(await q.locator('.ex-fb').isVisible(), 'feedback shown');
    const rec = await p.evaluate(id => state.library[id], id); eq(rec.st, 'done'); ok(rec.due > '2026-12-05' && rec.box >= 1, JSON.stringify(rec));
    await p.evaluate(async () => { await saveNow(); }); await p.ctx.clock.setFixedTime(new Date('2026-12-06T13:10:00Z')); await p.goto(url + '#learn'); await p.waitForTimeout(1200);
    if (rec.due === '2026-12-06'){ ok(await p.locator('.learn-due').isVisible(), 'review is due'); await p.click('[data-act=ex-review]'); await p.waitForTimeout(300); ok(await p.locator(`#ex-${id}`).count() === 1, 'the same question is in the review'); }
    eq(p.errs, []); await p.ctx.close(); });

  await test('save, library tabs, not interested, hide topic, reset', async () => {
    const p = await mk({ route: 'explore', explore: ready }); const first = await p.evaluate(() => state.exSet.ids[0]);
    await p.click(`#ex-${first} [data-act=ex-save]`); await p.waitForTimeout(200); eq(await p.evaluate(id => state.library[id].s, first), true);
    await p.goto(url + '#library'); await p.waitForTimeout(900); ok(await p.locator(`.ex-row[data-id="${first}"]`).count() === 1, 'saved item in the library');
    await p.goto(url + '#explore'); await p.waitForTimeout(900); const two = await p.evaluate(() => state.exSet.ids[1]);
    await p.click(`#ex-${two} [data-act=ex-menu]`); await p.click(`#ex-${two} [data-act=ex-fb][data-k=no]`); await p.waitForTimeout(200);
    eq(await p.evaluate(id => [state.exSet.ids.includes(id), state.settings.explore.no.includes(id)], two), [false, true]);
    const cat = await p.evaluate(() => exGet(state.exSet.ids[0]).category), three = await p.evaluate(() => state.exSet.ids[0]);
    await p.click(`#ex-${three} [data-act=ex-menu]`); await p.click(`#ex-${three} [data-act=ex-fb][data-k=hide]`); await p.waitForTimeout(200);
    for (let k = 0; k < 3; k++){ await p.evaluate(() => { exNewSet(); render(); }); ok(await p.evaluate(c => state.exSet.ids.every(id => exGet(id).category !== c), cat), 'hidden topic stays hidden'); }
    await p.click('.ex-settings summary'); await p.click('[data-act=ex-reset]'); await p.click('[data-act=ex-reset]'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => [state.settings.explore.hidden.length, state.settings.explore.no.length]), [0, 0]); eq(p.errs, []); await p.ctx.close(); });

  await test('topic filter and interests change what is shown', async () => {
    const p = await mk({ route: 'explore', explore: ready }); await p.click('#ex-filters summary'); await p.click('[data-act=ex-only][data-c=logic]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => state.exSet.ids.length > 0 && state.exSet.ids.every(id => exGet(id).category === 'logic')), 'only puzzles');
    await p.click('[data-act=ex-interests]'); await p.click('[data-act=ex-pick][data-c=finance]'); await p.click('[data-act=ex-pick-save]'); await p.waitForTimeout(250);
    await p.click('#ex-filters summary').catch(() => {}); ok(await p.locator('[data-act=ex-only][data-c=finance]').count() === 1, 'new interest becomes a topic chip'); await p.ctx.close(); });

  await test('reader: opening is not finishing; progress, explicit finish and a note are stored', async () => {
    const p = await mk({ route: 'explore', explore: Object.assign({}, ready, { intent: 'read', time: 0 }) });
    const art = await p.evaluate(() => CONTENT.items.find(x => x.type === 'article').id); await p.evaluate(id => { state.exRead = id; libTouch(id, 'opened'); render(); }, art); await p.waitForTimeout(200);
    eq(await p.evaluate(id => state.library[id].st, art), 'opened', 'opened, not done');
    await p.fill('#ex-note', 'synthetic note'); await p.dispatchEvent('#ex-note', 'change'); await p.click('#reader [data-act=ex-done]'); await p.waitForTimeout(200);
    eq(await p.evaluate(id => [state.library[id].st, state.library[id].n], art), ['done', 'synthetic note']);
    await p.click('#reader [data-act=ex-close]'); eq(await p.locator('#reader').count(), 0); eq(p.errs, []); await p.ctx.close(); });

  await test('learn: a path continues where it stopped, across reloads and from Today', async () => {
    const p = await mk({ route: 'learn', explore: ready }); ok(await p.locator('.path-card').count() >= 4, 'paths listed');
    const pid = await p.evaluate(() => CONTENT.paths.find(x => x.id === 'c-pointers') ? 'c-pointers' : CONTENT.paths[0].id); await p.click(`.path-card[data-p="${pid}"]`); await p.waitForTimeout(300);
    const first = await p.evaluate(pid => CONTENT.paths.find(x => x.id === pid).items[0], pid); await p.evaluate(id => libTouch(id, 'done'), first); await p.evaluate(async () => { await saveNow(); });
    await p.reload(); await p.waitForTimeout(1200); await p.goto(url + '#today'); await p.waitForTimeout(1200);
    ok(await p.locator(`#discover .dc-cont[data-p="${pid}"]`).count() === 1, 'Today offers to continue the path');
    await p.click('#discover .dc-cont'); await p.waitForTimeout(500); eq(await p.evaluate(() => location.hash), '#learn');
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
    const p = await mk({ route: 'explore', explore: Object.assign({}, ready, { interests: ready.interests.concat(['video', 'family', 'personal']) }), wait: 2000, pre: async p => { await V.serveVideos(p, clips); await V.blockYouTube(p); } }); await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    ok(await p.locator('.ex-vtile').count() >= 6, 'a finite grid of clips'); eq(await p.locator('iframe').count(), 0, 'no player in the grid');
    const lens = await p.evaluate(() => exAll().filter(x => x.type === 'video').map(x => x.estimatedDuration)); ok(lens.length === 12 && lens.every(d => d === null || d > 0), 'lengths measured or unknown, never made up');
    const firstId = await p.locator('.ex-vtile').first().getAttribute('data-id');
    await p.click('.ex-vtile >> nth=0'); await p.waitForTimeout(600); eq(await p.evaluate(() => location.hash), '#watch');
    /* 3.3: the viewer plays the clip in view. The owner's brief overrides the no-autoplay rule on this screen only.
       The clip in view is the one that was tapped, wherever it sits in the queue (grid-tap fix, 2026-12-06): this used
       to assert REEL.i === 0, which was only true while the stray scroll reset the viewer to the first slide. */
    eq(await p.evaluate(() => [document.querySelectorAll('.reel iframe').length, document.querySelectorAll('.reel.active').length, document.querySelector('.reel.active').getAttribute('data-id')]), [1, 1, firstId], 'the clip in view plays, one player');
    const chans = await p.evaluate(() => state.watch.ids.slice(0, 12).map(id => exGet(id).video.channel)); ok(chans.every((c, i) => !i || c !== chans[i - 1]), 'no two clips in a row from one channel');
    ok(/youtube-nocookie.com/.test(await p.locator('.reel.active iframe').getAttribute('src')), 'privacy-enhanced embed');
    await p.evaluate(() => { document.querySelector('.reel.active iframe').dataset.mark = 'kept'; });
    await p.locator('.reel.active [data-act=reel-mute]').click(); await p.waitForTimeout(200);
    eq(await p.evaluate(() => document.querySelector('.reel.active iframe').dataset.mark), 'kept', 'a control acts on the live player, not a rebuild');
    const i0 = await p.evaluate(() => REEL.i);
    await p.locator('[data-act=reel-next]').click(); await p.waitForTimeout(800);
    eq(await p.evaluate(k => [document.querySelectorAll('.reel iframe').length, document.querySelectorAll(`.reel[data-i="${k}"] iframe`).length, REEL.i], i0), [1, 0, i0 + 1], 'moving on keeps one player and releases the last');
    await p.goto(url + '#today'); await p.waitForTimeout(300); eq(await p.locator('iframe').count(), 0, 'leaving removes it');
    eq(E.collection([{ id: 'v-1', title: 'v', source: 's', publicationStatus: 'published', type: 'video', category: 'video', tags: [], difficulty: 1, estimatedDuration: 60 }], { interests: ['video'] }, { online: false }).length, 0, 'offline: no clips in sets');
    await p.ctx.setOffline(true); await p.goto(url + '#watch'); await p.waitForTimeout(800); ok(await p.locator('.watch-off').count() === 1, 'offline viewer says so'); await p.ctx.setOffline(false);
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
      for (const r of ['learn', 'library']){ await p.goto(url + '#' + r); await p.waitForTimeout(700); ok((await p.locator('#main').innerText()).length > 60, r); }
      eq(p.errs, []); await p.ctx.close(); } });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
