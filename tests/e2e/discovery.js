// Hayati 3.2 discovery: strict interest filtering, semantic anti-repetition, role-based ranking, the pipeline order
// (publication → interests → filters → history → roles → context), honest empty states, explicit access that stays open,
// the daily corner, and the publishing-time duplicate check. Synthetic profiles; the shipped content packages are read as is.
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const E = require('../../js/explore-engine.js');
const ROOT = path.resolve(__dirname, '../..');
const PKG = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages', id + '.json'), 'utf8')).items;
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z', TODAY = '2026-12-05';
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(opts.time || T));
    const d = populated(TODAY); d.settings.explore = opts.explore === undefined ? { interests: ['family', 'career'] } : opts.explore;
    if (opts.settings) Object.assign(d.settings, opts.settings); if (opts.library) d.library = opts.library; if (opts.roles) d.roles = opts.roles;
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + (opts.route || 'explore')); await p.waitForTimeout(opts.wait || 1800); return p;
  };
  const S = (p, fn, arg) => p.evaluate(fn, arg);
  /* synthetic items for the engine */
  const it = (id, category, o = {}) => Object.assign({ id, type: 'fact', title: id, category, tags: [], language: 'ar', difficulty: 1, estimatedDuration: 60, source: 'test', publicationStatus: 'published', verificationStatus: 'editorial-unreviewed' }, o);
  const POOL = [it('p-1', 'programming', { roleTags: ['worker'] }), it('p-2', 'programming'), it('t-1', 'tech', { tags: ['programming'], roleTags: ['worker'] }), it('g-1', 'general', { tags: ['programming'] }),
    it('f-1', 'family', { roleTags: ['parent'] }), it('f-2', 'family', { roleTags: ['spouse'] }), it('f-3', 'family'), it('f-4', 'family', { type: 'quiz', quiz: {} }), it('s-1', 'science'), it('s-2', 'science', { type: 'puzzle' }), it('l-1', 'logic', { type: 'puzzle' })];

  await test('strict interests in the engine: outside topics never come back, whatever roles, tags, intent, seed or variety say', async () => {
    const prof = { interests: ['family', 'science'] };
    for (let seed = 1; seed <= 40; seed++) for (const intent of [null, 'relax', 'learn', 'play', 'read']) for (const roles of [[], [{ tag: 'worker', w: 1, name: 'مهندس' }]]){
      const out = E.collection(POOL, prof, { seed, intent, roles, minutes: 0, history: {}, now: 0 }, 6);
      ok(out.every(x => ['family', 'science'].includes(x.category)), `seed ${seed} ${intent}: ${out.map(x => x.id)}`); }
    eq(E.blocked(POOL[2], prof, {}), 'outside-interests', 'a secondary tag ("programming" on a tech item) never bypasses the category');
    eq(E.blocked(POOL[3], prof, {}), 'outside-interests', 'nor on a general item');
    eq(E.collection(POOL, { interests: [] }, { minutes: 0 }).length, 0, 'no interests: nothing automatic');
    eq(E.blocked(POOL[4], { interests: [] }, {}), 'no-interests'); eq(E.blocked(POOL[4], {}, {}), 'no-interests', 'a missing list is not "everything"');
    const e = E.eligibility(POOL, prof, {}); eq([e.ok, e['outside-interests'], e['question-form']], [4, 4, 3], 'honest counts per reason, and the question-form items counted as such'); });

  await test('the pipeline order: publication, then interests, then filters, then history; roles and context only rank', async () => {
    const prof = { interests: ['family'] }, hist = { 'f-1': { st: 'done', c: 1 } };
    eq(E.blocked(it('x', 'programming', { publicationStatus: 'draft' }), prof, {}), 'not-published', 'publication first');
    eq(E.blocked(it('x', 'programming'), prof, { only: 'family', history: { x: { st: 'done' } } }), 'outside-interests', 'interests before filters and history');
    eq(E.blocked(POOL[4], prof, { only: 'science', history: hist }), 'filter', 'filters before history');
    eq(E.blocked(POOL[4], prof, { role: ['spouse'], history: hist }), 'role-filter', 'the role filter is a user filter');
    eq(E.blocked(POOL[4], prof, { history: hist }), 'consumed', 'history last');
    eq(E.blocked(POOL[4], prof, { roles: [{ tag: 'worker', w: 1 }] }), null, 'roles never exclude'); });

  await test('role relevance ranks within the interests, is bounded, and steps aside when relaxing', async () => {
    const prof = { interests: ['family', 'science', 'logic'] }, role = [{ tag: 'parent', w: 1, name: 'أب' }];
    let withR = 0, without = 0;
    for (let seed = 1; seed <= 60; seed++){ const a = E.collection(POOL, prof, { seed, roles: role, minutes: 0 }, 3), b = E.collection(POOL, prof, { seed, minutes: 0 }, 3);
      withR += a.some(x => x.id === 'f-1') ? 1 : 0; without += b.some(x => x.id === 'f-1') ? 1 : 0; }
    ok(withR > without, `the parent item is picked more often with the role (${withR} vs ${without} of 60)`);
    ok(without > 0, 'and it is not invisible without it');
    for (let seed = 1; seed <= 20; seed++) eq(E.collection(POOL, prof, { seed, intent: 'relax', roles: role, minutes: 0 }, 3).map(x => x.id), E.collection(POOL, prof, { seed, intent: 'relax', minutes: 0 }, 3).map(x => x.id), 'relax: roles do not push work or duties');
    const why = E.explain(POOL[4], prof, { roles: role }).map(x => x.en).join(' | '); ok(/Fits your role: أب/.test(why), '"why this?" names the role: ' + why);
    eq(E.roleTagsOf(it('x', 'career')), { tags: ['worker'], derived: true }, 'a category gives a cautious default role tag'); });

  await test('anti-repetition: consumed never returns; recommended or prefetched is not consumed; known information is skipped, deeper items still show', async () => {
    eq(E.isConsumed(null, it('a', 'family', { type: 'article' })), false, 'never shown: not consumed');
    eq(E.isConsumed({}, it('a', 'family', { type: 'article' })), false, 'recommended in a set (no status): not consumed');
    eq(E.isConsumed({ st: 'seen' }, it('a', 'family', { type: 'article' })), false, 'an article only scrolled past: not consumed');
    eq(E.isConsumed({ st: 'seen' }, { id: 'h', type: 'hadith' }), true, 'a hadith seen whole on its card: consumed');
    eq(E.isConsumed({ st: 'seen' }, it('a', 'family', { body: 'short' })), true, 'a one-paragraph fact seen whole: consumed');
    eq([E.isConsumed({ st: 'opened' }), E.isConsumed({ a: 0 }), E.isConsumed({ c: 5 }), E.isConsumed({ st: 'seen', c: 5 })], [false, true, false, true], 'opening is not consuming; answering is; a bare counter is not trusted, a seen item with it is');
    const prof = { interests: ['family'] };
    /* the specialist gate holds a family article back until a person has reviewed it, so the fixture is reviewed:
       without that the gate answers "not-published" before the history stage this test is about */
    const art = it('f-art', 'family', { type: 'article', body: 'x'.repeat(500), verificationStatus: 'editorial-checked', review: { by: 'test', date: '2026-12-01' } });
    eq(E.blocked(art, prof, { history: { 'f-art': { st: 'seen' } }, mode: 'set' }), 'already-seen', 'sets skip what was on screen');
    eq(E.blocked(art, prof, { history: { 'f-art': { st: 'seen' } }, mode: 'browse' }), null, 'browsing lists keep it until it is consumed');
    eq(E.blocked(POOL[4], prof, { history: { 'f-1': { st: 'seen' } }, mode: 'browse' }), 'consumed', 'a short fact seen whole is consumed even in browsing lists');
    const horse = PKG('family').find(x => x.id === 'fam-four-horsemen'), quiz = PKG('family').find(x => x.id === 'fam-contempt-quiz');
    eq(E.blocked(quiz, prof, { known: new Set(E.knowledgeOf(horse)), asked: true }), 'known-information', 'after the fact card, the quiz on the same point is skipped (same knowledge, another format)');
    eq(E.blocked(horse, prof, { known: new Set(E.knowledgeOf(quiz)), asked: true }), null, 'after the quiz, the fact card still shows: it adds knowledge the quiz did not have');
    eq(E.knowledgeOf(it('z', 'family')), ['z'], 'an item without knowledge ids is its own knowledge');
    for (let seed = 1; seed <= 30; seed++){ const set = E.collection(PKG('family'), prof, { seed, only: 'family' }, 8), ks = set.flatMap(x => E.knowledgeOf(x));
      eq(ks.length, new Set(ks).size, 'one set never holds two items that teach the same thing (seed ' + seed + ')');
      ok(!(set.includes(horse) && set.includes(quiz)), 'the lesson and its own quiz are not in the same set'); } });

  await test('one history across sections: consuming an item removes it from new sets, role content and Today; it stays in history, search and replay', async () => {
    const p = await mk({ roles: { r1: { name: 'أب', tpl: 'father', tag: 'parent', order: 1, status: 'active', links: [], notes: [], created: 1 } } });
    await S(p, () => { needContent(); }); await p.waitForTimeout(800);
    await p.goto(url + '#item/fam-bids'); await p.waitForTimeout(800); await S(p, () => ACT['ex-open']({ dataset: { id: 'fam-bids' } })); await p.waitForTimeout(200);
    const rec = await S(p, () => state.library['fam-bids']); ok(rec && rec.c && rec.st === 'opened', 'opening records consumption: ' + JSON.stringify(rec)); eq(rec.k, ['gottman-bids'], 'with its knowledge ids');
    const known = await S(p, () => [...exKnown()]); ok(known.includes('gottman-bids'), 'known information is shared by every section');
    for (let i = 0; i < 6; i++){ const ids = await S(p, () => { exNewSet(); return state.exSession.ids; }); ok(!ids.includes('fam-bids'), 'never in a new set'); }
    await S(p, () => { state.roleRecs = null; }); await p.goto(url + '#roles'); await S(p, () => { state.roleOpen = 'r1'; render(); }); await p.waitForTimeout(300);
    ok(!(await S(p, () => state.roleRecs.r1)).includes('fam-bids'), 'not in role content');
    const today = await S(p, () => todayDiscoveries().map(x => x.id)); ok(!today.includes('fam-bids'), 'not in Today\'s picks');
    await p.goto(url + '#library'); await S(p, () => { state.libTab = 'history'; render(); }); await p.waitForTimeout(200);
    ok((await p.locator('#main').innerText()).includes(await S(p, () => exGet('fam-bids').title)), 'listed in the history');
    await p.goto(url + '#explore'); await S(p, () => { state.exShow = null; state.exRead = null; state.exTab = 'for'; render(); }); await p.waitForTimeout(300); await p.fill('[data-form=ex-search] input[name=q]', 'طلبات التواصل'); await p.click('[data-form=ex-search] button'); await p.waitForTimeout(300);
    ok(await p.locator('.ex-list [data-act=ex-show][data-id=fam-bids]').count() === 1, 'found by search');
    await p.goto(url + '#item/fam-bids'); await p.waitForTimeout(400); ok((await p.locator('#main').innerText()).includes(await S(p, () => exGet('fam-bids').title)), 'replayed when asked for');
    eq(p.errs, []); await p.ctx.close(); });

  await test('prefetching and showing a list record nothing; only real use does', async () => {
    const p = await mk({ route: 'today' });
    await S(p, () => needContent()); await p.waitForTimeout(1200);
    const before = await S(p, () => Object.keys(state.library || {}).length);
    await S(p, () => { exNewSet(); }); await p.waitForTimeout(200);
    eq(await S(p, () => Object.values(state.library || {}).filter(r => r.c).length), 0, 'loading the library and building a set consume nothing');
    ok(await S(p, () => Object.keys(state.library || {}).length) >= before, 'at most "seen" records for cards really on screen');
    eq(p.errs, []); await p.ctx.close(); });

  await test('an exhausted pool says so honestly and never recycles', async () => {
    const lib = {}; PKG('family').forEach(x => { lib[x.id] = { st: 'done', v: 1, f: 1, l: 1, c: 1, k: x.knowledge || [x.id] }; });
    const p = await mk({ explore: { interests: ['family'] }, library: lib });
    await S(p, () => { needContent(); }); await p.waitForTimeout(800); await S(p, () => { exNewSet(); render(); }); await p.waitForTimeout(300);
    eq(await p.locator('.ex-set .ex-card').count(), 0, 'no card is reused'); ok(await p.locator('.ex-empty').isVisible(), 'an honest empty state');
    /* the empty state names what is left and opens every door (owner decision, 2026-12-10: «أنا عايز دي متكونش بتخلص») */
    const emptyTxt = await p.locator('.ex-empty').innerText();
    ok(/جوه التطبيق/.test(emptyTxt), 'it says the corpus is inside the app, not that the content ended: ' + emptyTxt.slice(0, 120));
    ok(await p.locator('.ex-empty [data-act=ex-browse]').count() === 2, 'offers everything and the history');
    ok(await p.locator('.ex-empty [data-act=ex-grow]').count() === 1, 'offers the rest of the corpus');
    ok(await p.locator('.ex-empty [data-act=ex-interests]').count() === 1 && await p.locator('.ex-empty a[href="#library"]').count() === 1, 'offers more interests and the library');
    await p.goto(url + '#today'); await p.waitForTimeout(500);
    ok((await p.locator('#picks').innerText()).includes('ومش هنكرر'), 'Today\'s picks say the same instead of repeating');
    eq(p.errs, []); await p.ctx.close(); });

  await test('no interests: every automatic screen asks; changes apply at once; explicit paths, saved items and direct links stay open', async () => {
    let p = await mk({ explore: { interests: [] }, route: 'today', library: { 'prog-ptr-what': { st: 'opened', s: 1, v: 1, f: 1, l: 1, c: 1, t: 'Saved pointer lesson' } } });
    ok((await p.locator('#picks').innerText()).includes('اختار اهتماماتك'), 'Today asks for interests'); eq(await p.locator('#picks .dc-pick').count(), 0, 'and suggests nothing');
    await p.goto(url + '#explore'); await p.waitForTimeout(500); ok(await p.locator('#ex-interests').count() === 1 || await p.locator('.ex-empty').count() === 1, 'Explore asks first');
    await S(p, () => { state.exTab = 'videos'; render(); }); await p.waitForTimeout(200); ok(await p.locator('#ex-interests').count() === 1 || await p.locator('[data-act=ex-add-interest][data-c=video]').count() >= 1, 'the Videos tab asks too');
    await p.goto(url + '#item/prog-ptr-what'); await p.waitForTimeout(800); ok((await p.locator('#main').innerText()).includes('المؤشرات'), 'a direct link opens content outside the interests');
    await S(p, () => { state.exPath = 'c-pointers'; location.hash = '#learn'; }); await p.waitForTimeout(700);
    eq(await S(p, () => document.querySelectorAll('#main [data-act=ex-lesson], #main .lesson, #main [data-lesson]').length > 0 || /7/.test(document.querySelector('#main').innerText)), true, 'an explicitly chosen path lists its lessons');
    await p.goto(url + '#library'); await p.waitForTimeout(300); ok((await p.locator('#main').innerText()).includes('Saved pointer lesson') || (await p.locator('#main').innerText()).includes('المؤشرات'), 'saved items stay in the library');
    eq(p.errs, []); await p.ctx.close();
    { const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' }); await ctx.clock.setFixedTime(new Date(T));
      const q = await ctx.newPage(); const pk = []; q.on('request', r => { if (/\/content\/(packages|manifest)/.test(r.url())) pk.push(r.url()); });
      await q.goto(url + '#explore'); await q.waitForTimeout(1200); ok(await q.locator('#ex-interests').isVisible(), 'a first visit (empty storage) shows the picker');
      eq(pk, [], 'and downloads no content: with no interests nothing can be suggested');
      await q.click('[data-act=ex-pick][data-c=science]'); await q.click('[data-act=ex-pick-save]'); await q.waitForTimeout(1500);
      ok(pk.some(u => /packages\/science\.json/.test(u)), 'choosing a topic loads the content'); ok(await q.locator('.ex-set .ex-card').count() >= 2, 'and shows a set'); await ctx.close(); }
    p = await mk({ explore: { interests: ['science'] } }); await S(p, () => needContent()); await p.waitForTimeout(800);
    const cats = async () => S(p, () => { exNewSet(); return state.exSet.ids.map(id => exGet(id).category); });
    ok((await cats()).every(c => c === 'science'), 'science only');
    await S(p, () => { saveExPrefs({ interests: ['family'] }); }); await p.waitForTimeout(100);
    const c2 = await cats(); ok(c2.length && c2.every(c => c === 'family'), 'switched at once, no reload: ' + c2);
    await S(p, () => { localStorage.setItem('hayati-daily', JSON.stringify({ d: '2026-12-05', sig: 'science', s: { picks: ['sci-card-light-speed'] } })); });
    ok((await S(p, () => todayDiscoveries().map(x => x.category))).every(c => c === 'family'), 'a pick pinned under old interests is dropped at once');
    eq(p.errs, []); await p.ctx.close(); });

  await test('daily corner: sections follow the interests, each built-in item shows once, the end is honest, replay only on request', async () => {
    let p = await mk({ route: 'today', explore: { interests: ['general'] }, settings: { todayHidden: [] } });
    const secs = await S(p, () => dailySections().map(x => x[0])); eq(secs, ['info', 'qa'], 'only the sections of chosen topics');
    await p.waitForTimeout(300); const s1 = await S(p, () => state.settings.dailySeen); ok(s1 && s1.info && s1.info.length === 1, 'today\'s item is recorded: ' + JSON.stringify(s1));
    const pinned = await S(p, () => state.settings.dailyPick.info); await S(p, () => render()); await p.waitForTimeout(200);
    eq(await S(p, () => state.settings.dailyPick.info), pinned, 'the same item all day');
    await S(p, () => saveSettings({ dailySeen: { info: Array.from({ length: 30 }, (_, i) => i) }, dailyPick: {} })); await p.waitForTimeout(200);
    const end = await S(p, () => dailyCard()); ok(end.includes('ومش هنكررها') && end.includes('data-act="daily-replay"'), 'all seen: says so instead of starting over');
    await S(p, () => ACT['daily-replay']({ dataset: { v: 'info' } })); await S(p, () => dailyCard()); await p.waitForTimeout(300);
    eq(await S(p, () => (state.settings.dailySeen.info || []).length), 1, 'replay restarts only when asked'); eq(p.errs, []); await p.ctx.close();
    p = await mk({ route: 'today', explore: { interests: ['science'] }, settings: { todayHidden: [] } });
    ok((await S(p, () => dailyCard())).includes('ركن اليوم من'), 'no matching interest: the corner explains instead of showing content'); eq(p.errs, []); await p.ctx.close(); });

  await test('publishing workflow: role tags, knowledge ids and semantic duplicates are checked before anything ships', async () => {
    const lib = await import(pathToFileURL(path.join(ROOT, 'tools/content/lib.mjs')).href), V = await import(pathToFileURL(path.join(ROOT, 'tools/content/validate.mjs')).href);
    const base = PKG('family').find(x => x.id === 'fam-soft-startup'), errs = [], chk = o => { const e = []; lib.checkItem(Object.assign({}, base, o), 'test', m => e.push(m)); return e; };
    eq(chk({}), [], 'a real item passes');
    ok(chk({ roleTags: ['boss'] }).some(m => /roleTags/.test(m)), 'unknown role tag refused'); ok(chk({ roleTags: [] }).some(m => /roleTags/.test(m)), 'empty role tags refused');
    ok(chk({ knowledge: ['Has Spaces'] }).some(m => /knowledge/.test(m)), 'malformed knowledge id refused'); ok(chk({ knowledge: ['a1', 'a1'] }).some(m => /knowledge/.test(m)), 'repeated knowledge id refused');
    ok(chk({ category: 'family' }).length === 0 && chk({ category: 'career' }).length === 0, 'the new categories exist');
    const a = it('x-a', 'family', { body: 'وجد الباحث أن الأزواج الذين يبدؤون النقاش بهدوء ويصفون الموقف لا الشخص ينهون خلافاتهم بسلام أكثر، وأن الدقائق الأولى تتنبأ بمسار النقاش كله.', summary: 'البداية الهادئة للنقاش.' });
    const b = it('x-b', 'family', { type: 'quiz', quiz: { q: 'ماذا وجد الباحث عن الأزواج الذين يبدؤون النقاش بهدوء ويصفون الموقف لا الشخص؟', options: ['ينهون خلافاتهم بسلام أكثر', 'لا فرق'], answer: 0, explain: 'الدقائق الأولى من النقاش تتنبأ بمساره كله.' } });
    const c = it('x-c', 'science', { body: 'المشتري أكبر الكواكب وأسرعها دورانًا حول نفسه، وفيه البقعة الحمراء العظيمة.' });
    let pairs = lib.semanticPairs([a, b, c]); eq(pairs.map(x => [x.a.id, x.b.id, x.resolved]), [['x-a', 'x-b', false]], 'the same point reworded as a quiz is flagged, unrelated items are not');
    pairs = lib.semanticPairs([Object.assign({}, a, { knowledge: ['k1', 'k2'] }), Object.assign({}, b, { knowledge: ['k1'] }), c]); eq(pairs[0].resolved && pairs[0].shared, true, 'resolved by a shared knowledge id');
    pairs = lib.semanticPairs([Object.assign({}, a, { distinctFrom: ['x-b'] }), b, c]); eq(pairs[0].resolved && pairs[0].declared, true, 'or by declaring them distinct');
    const en = it('x-en', 'family', { language: 'en', body: 'Couples who start calmly end conflicts better.', source: 'Carrère & Gottman, Family Process 38(3) (1999)' });
    pairs = lib.semanticPairs([Object.assign({}, a, { source: 'Carrère & Gottman, Family Process 38(3) (1999); other' }), en]); eq(pairs.map(x => x.why), ['same source in two languages'], 'a translation citing the same source is flagged');
    eq(lib.engineRoleTags(), lib.ROLE_TAGS, 'the app and the validator share one role vocabulary');
    const r = V.validate(); eq(r.errors, [], 'the shipped content passes'); ok(r.semantic.length > 40 && r.semantic.every(x => x.resolved), `every flagged pair in the shipped content is resolved (${r.semantic.length})`);
    const pub = r.items.filter(x => x.publicationStatus === 'published');
    ok(pub.filter(x => x.category === 'family').length >= 20 && pub.filter(x => x.category === 'career').length >= 15, 'role content for family and work exists');
    ok(pub.filter(x => ['family', 'career'].includes(x.category)).every(x => x.verificationStatus === 'editorial-unreviewed' && Array.isArray(x.roleTags) && Array.isArray(x.knowledge) && x.source.length > 10), 'new items are labelled unreviewed, tagged and sourced');
    ok(pub.filter(x => x.type !== 'video').every(x => !lib.RELIGIOUS.some(re => re.test(lib.textOf(x)))), 'no religious text in editorial content'); });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
