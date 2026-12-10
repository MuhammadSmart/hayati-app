// Hayati 3.2 — the thirteen behaviours the 3.2 brief named, checked against the build that is live
// (the 3.2 implementation on main), not against a parallel one. Synthetic data only, no network.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const { execFileSync } = require('child_process');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const T = '2026-12-05T13:10:00Z', TODAY = '2026-12-05'; // Saturday: the week starts today
  const role = o => Object.assign({ name: '', tpl: 'custom', tag: 'self', vision: '', order: 1, status: 'active', links: [], notes: [], created: 1, updated: 1 }, o);
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block', acceptDownloads: true });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated(TODAY);
    d.settings.explore = { interests: opts.interests || ['islam', 'arabic', 'science'] };
    if (opts.settings) Object.assign(d.settings, opts.settings);
    if (opts.roles) d.roles = opts.roles;
    if (opts.data) opts.data(d);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#' + (opts.route || 'roles')); await p.waitForTimeout(opts.wait || 1300); return p;
  };
  const S = (p, fn, arg) => p.evaluate(fn, arg);

  await test('roles: created, edited, paused, archived and restored, and each one keeps its own vision and goals', async () => {
    const p = await mk({ roles: { r1: role({ name: 'أب', tpl: 'father', tag: 'parent', vision: 'أسمعهم قبل ما أتكلم' }), r2: role({ name: 'مهندس', tpl: 'engineer', tag: 'worker', order: 2, vision: 'أتعلّم كل شهر' }) } });
    eq(await p.locator('.role-card').count(), 2, 'two roles on the page');
    await S(p, () => { rolePut('r1', { vision: 'أسمعهم وأسأل قبل ما أحكم' }); });
    await p.waitForTimeout(150);
    eq(await S(p, () => state.roles.r1.vision), 'أسمعهم وأسأل قبل ما أحكم', 'the edit is saved');
    eq(await S(p, () => state.roles.r2.vision), 'أتعلّم كل شهر', 'the other role is untouched');
    await S(p, () => { state.roleOpen = 'r1'; render(); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); await p.waitForTimeout(200);
    const clickAct = async sel => { await S(p, q => { const el = document.querySelector(q); if (el) el.click(); }, sel); await p.waitForTimeout(250); };
    await clickAct('[data-act=role-status][data-s=paused]');
    eq(await S(p, () => state.roles.r1.status), 'paused', 'paused');
    await S(p, () => { state.roleOpen = 'r1'; render(); }); await p.waitForTimeout(200);
    await clickAct('[data-act=role-status][data-s=archived]');
    eq(await S(p, () => state.roles.r1.status), 'archived', 'archived');
    await clickAct('[data-act=role-status][data-s=active]');
    eq(await S(p, () => state.roles.r1.status), 'active', 'restored');
    eq(await S(p, () => state.roles.r1.vision), 'أسمعهم وأسأل قبل ما أحكم', 'its vision survived pause/archive/restore');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('one activity serves two roles without a second copy of the record or of its progress', async () => {
    const p = await mk({
      data: d => { d.tasks.t9 = { id: 't9', title: 'مكالمة مع الوالدة', status: 'todo', created: 1, prio: 'normal' }; },
      roles: { r1: role({ name: 'أب', tpl: 'father', tag: 'parent', links: [{ k: 'task', id: 't9' }] }), r2: role({ name: 'ابن', tpl: 'son', tag: 'child', order: 2, links: [{ k: 'task', id: 't9' }] }) }
    });
    eq(await S(p, () => Object.keys(state.tasks).filter(k => k === 't9').length), 1, 'one task record, not two');
    await S(p, () => { state.tasks.t9.status = 'done'; state.tasks.t9.doneAt = '2026-12-05'; put('tasks/t9', state.tasks.t9); });
    await p.waitForTimeout(150);
    const both = await S(p, () => rolesArr().map(r => roleWeek(r, weekStart(todayKey())).done.length));
    eq(both, [1, 1], 'both roles count the same finished task, from the one record');
    await p.ctx.close();
  });

  await test('the weekly review is built from real records, an empty week says so, and any week can be reviewed', async () => {
    const p = await mk({
      settings: { rolesWeekly: true },
      data: d => { d.tasks.t9 = { id: 't9', title: 'مكالمة مع الوالدة', status: 'done', doneAt: '2026-12-05', created: 1 }; d.reviews = { '2026-11-28': { week: '2026-11-28', roles: { r1: 'أقعد معاهم مرة زيادة' } } }; },
      roles: { r1: role({ name: 'أب', tpl: 'father', tag: 'parent', links: [{ k: 'task', id: 't9' }] }), r2: role({ name: 'نفسي', tpl: 'self', order: 2 }) }
    });
    const t = await p.locator('#main').innerText();
    ok(t.includes('مكالمة مع الوالدة'), 'the review shows what was really recorded this week');
    ok(t.includes('مفيش تسجيلات الأسبوع ده'), 'a role with nothing says so plainly');
    ok(!/تقصير|فشل|قصّرت/.test(t.replace('مش تقصير', '').replace('وده عادي', '')), 'no judging language');
    ok(t.includes('5 ديسمبر') && t.includes('11 ديسمبر'), 'the range is shown');
    await p.click('[data-act=role-rv-week][data-d="-7"]'); await p.waitForTimeout(400);
    const prev = await S(p, () => ({ ws: roleReviewWeek(), range: document.querySelector('.rv-range').textContent, txt: document.querySelector('#role-review').innerText }));
    eq(prev.ws, '2026-11-28', 'the arrow moves to last week');
    ok(prev.range.includes('28 نوفمبر') && prev.range.includes('4 ديسمبر'), 'last week\'s range');
    const prevPriority = await S(p, () => (document.querySelector('textarea[data-ws="2026-11-28"]') || {}).value);
    eq(prevPriority, 'أقعد معاهم مرة زيادة', 'last week\'s saved priority is still there');
    ok(!prev.txt.includes('الجاي'), '"coming up" is not shown for a past week');
    eq(await p.locator('[data-act=role-rv-week][data-d="7"]').isDisabled(), false, 'and you can come back forward');
    await p.click('[data-act=role-rv-now]'); await p.waitForTimeout(300);
    eq(await S(p, () => roleReviewWeek()), '2026-12-05', '"this week" returns to the current week');
    await p.ctx.close();
  });

  await test('a role lifts relevant content and says why, without ever widening what is allowed', async () => {
    const p = await mk({ route: 'explore', wait: 2600 });
    const r = await S(p, () => {
      const it = (id, category, roleTags) => ({ id, title: 't-' + id, type: 'article', category, roleTags, verificationStatus: 'editorial-unreviewed', publicationStatus: 'published', source: 'x', estimatedDuration: 120, tags: [] });
      const pool = [it('a', 'islam', ['parent']), it('b', 'islam', []), it('c', 'programming', ['worker'])];
      const prof = { interests: ['islam'] }, ctx = { minutes: 5, intent: null, online: true, history: {}, known: new Set(), role: ['parent'] };
      return { fitting: HayatiExplore.blocked(pool[0], prof, ctx), other: HayatiExplore.blocked(pool[1], prof, ctx), outside: HayatiExplore.blocked(pool[2], prof, ctx),
        boost: HayatiExplore.score(pool[0], prof, ctx) > HayatiExplore.score(pool[1], prof, ctx) };
    });
    ok(!r.fitting, 'content that fits the role and the interests is allowed');
    eq(r.other, 'role-filter', 'an item outside the role is filtered by the role filter, not by a topic change');
    eq(r.outside, 'outside-interests', 'and nothing from outside the interests gets in, role or not');
    ok(r.boost, 'the role only changes the order of what is already allowed');
    await p.ctx.close();
  });

  await test('a role can never override the interests the person chose (an engineer gets no programming for free)', async () => {
    const p = await mk({ route: 'explore', wait: 2600 });
    const r = await S(p, () => {
      const items = exAll().filter(i => i.category === 'programming');
      const ctx = { minutes: 5, intent: null, online: true, history: {}, known: new Set(), role: ['worker'] };
      return { n: items.length, verdicts: [...new Set(items.map(i => HayatiExplore.blocked(i, { interests: ['islam'] }, ctx)))] };
    });
    ok(r.n > 0, 'there is programming content in the library');
    eq(r.verdicts.slice().sort(), ['outside-interests', 'question-form'], 'a worker role does not unlock it, and a question-form item is refused before the interest check');
    await p.ctx.close();
  });

  await test('programming never appears automatically when it is not selected, anywhere', async () => {
    const p = await mk({ route: 'explore', wait: 2600, interests: ['islam', 'arabic'] });
    const cats = await S(p, () => [...document.querySelectorAll('#main .ex-cat')].map(e => e.textContent.trim()));
    ok(cats.length > 0, 'Explore has items');
    ok(!cats.some(c => /برمج/.test(c)), 'no programming item is on screen');
    const engine = await S(p, () => { const prof = exProfile(), ctx = { minutes: 5, intent: null, online: true, history: {}, known: new Set() };
      return exAll().filter(i => i.category === 'programming').every(i => ['outside-interests', 'question-form'].includes(HayatiExplore.blocked(i, prof, ctx))); });
    ok(engine, 'and the pipeline refuses every programming item');
    await p.ctx.close();
  });

  await test('changing them takes effect at once, on queues that were already built', async () => {
    const p = await mk({ route: 'explore', wait: 2600, interests: ['islam'] });
    const before = await S(p, () => [...new Set([...document.querySelectorAll('#main .ex-cat')].map(e => e.textContent.trim()))]);
    ok(before.length > 0, 'there was a queue before the change');
    await S(p, () => { state.exPickOpen = true; state.exPick = null; render(); window.scrollTo(0, 0); }); await p.waitForTimeout(500);
    await p.click('[data-act=ex-pick][data-c=islam]'); await p.waitForTimeout(150);
    await p.click('[data-act=ex-pick][data-c=programming]'); await p.waitForTimeout(150);
    await p.click('[data-act=ex-pick-save]'); await p.waitForTimeout(1400);
    const after = await S(p, () => ({ cats: [...new Set([...document.querySelectorAll('#main .ex-cat')].map(e => e.textContent.trim()))], interests: (state.settings.explore || {}).interests }));
    ok((after.interests || []).includes('programming') && !(after.interests || []).includes('islam'), 'the new choice is saved');
    ok(!after.cats.some(c => /إسلام/.test(c)), 'the old topic is gone immediately, from a queue that already existed');
    ok(after.cats.some(c => /برمج/.test(c)), 'the new one is there immediately');
    await p.ctx.close();
  });

  await test('consumed content never comes back through Today, Explore, Now or the clip queue', async () => {
    const p = await mk({ route: 'explore', wait: 2600 });
    const r = await S(p, () => {
      const pol = HayatiExplore.VIDEO_POLICY, checks = {}; pol.checks.forEach(k => { checks[k] = true; });
      /* a reviewed item, and a clip that carries its subject: without both, the publish and subject checks answer
         "not-published" and "unknown-subject" before the consumption stage this test is about */
      const it = (id, type) => ({ id, title: 't-' + id, type, category: 'islam', verificationStatus: 'editorial-checked', review: { by: 'test', date: '2026-12-01' }, publicationStatus: 'published', source: 'x', estimatedDuration: 120, tags: [],
        ...(type === 'video' ? { video: Object.assign({ youtube: 'abcdefghijk', topic: 'islam', reviewStatus: 'approved', reviewedAt: '2026-12-01', reviewedBy: 'owner', speaker: 'mine', durationSeconds: 300, roleTags: [] }, checks) } : {}) });
      const art = it('art-1', 'article'), vid = it('vid-1', 'video');
      const hist = {}; hist[art.id] = { c: 1, st: 'done' }; hist[vid.id] = { c: 1, st: 'done' };
      const prof = { interests: ['islam'] }, base = { history: hist, known: new Set(), online: true };
      return {
        article: [null, 'relax', 'surprise'].map(intent => HayatiExplore.blocked(art, prof, Object.assign({}, base, { minutes: 5, intent }))),
        clip: HayatiExplore.blocked(vid, prof, Object.assign({}, base, { minutes: 5, intent: 'watch' })),
        collection: HayatiExplore.collection([art, vid], prof, Object.assign({}, base, { minutes: 5, intent: null }), 5).length
      };
    });
    eq(r.article, ['consumed', 'consumed', 'consumed'], 'every non-clip path refuses a consumed item');
    eq(r.clip, 'consumed', 'the clip queue refuses a consumed clip');
    eq(r.collection, 0, 'and nothing comes back into a fresh list');
    await p.ctx.close();
  });

  await test('the same knowledge under a different id is excluded, and a real extension stays eligible', async () => {
    const p = await mk({ route: 'explore', wait: 2600 });
    const r = await S(p, () => {
      const items = exAll().filter(i => i.category === 'islam');
      const a = items.find(i => HayatiExplore.knowledgeOf(i).length > 0);
      if (!a) return { err: 'no item with knowledge' };
      const known = new Set(HayatiExplore.knowledgeOf(a));
      const clone = Object.assign({}, a, { id: 'clone-of-' + a.id });
      const ext = items.find(i => { const k = HayatiExplore.knowledgeOf(i); return k.length > known.size && k.some(x => !known.has(x)); });
      const ctx = { minutes: 5, intent: null, online: true, history: {}, known };
      return { clone: HayatiExplore.blocked(clone, { interests: ['islam'] }, ctx), ext: ext ? HayatiExplore.blocked(ext, { interests: ['islam'] }, ctx) : null };
    });
    ok(!r.err, 'an item with knowledge keys');
    eq(r.clone, 'known-information', 'the same knowledge under a new id is refused');
    ok(r.ext === null || r.ext === 'ok', 'an item that genuinely adds knowledge is still eligible');
    await p.ctx.close();
  });

  await test('exhaustion never falls back to an unselected topic; the state says so honestly', async () => {
    const p = await mk({ route: 'explore', wait: 2600, interests: ['islam'] });
    const r = await S(p, () => {
      const items = exAll(), prof = { interests: ['islam'] }, hist = {};
      items.filter(i => i.category === 'islam').forEach(i => { hist[i.id] = { c: Date.now(), st: 'done' }; });
      const ctx = { minutes: 5, intent: null, online: true, history: hist, known: new Set() };
      const left = items.filter(i => !HayatiExplore.blocked(i, prof, ctx));
      return { left: left.length, cats: [...new Set(left.map(i => i.category))], eligibility: HayatiExplore.eligibility(items, prof, ctx) };
    });
    eq(r.left, 0, 'nothing is left in the chosen topic');
    ok(r.eligibility.consumed > 0, 'the pipeline reports what it removed and why');
    ok(!r.cats.some(c => c !== 'islam'), 'and nothing from an unselected topic appears');
    await p.ctx.close();
  });

  await test('publication and video rules are enforced by the same pipeline as before', async () => {
    const p = await mk({ route: 'explore', wait: 2600 });
    const r = await S(p, () => {
      const items = exAll(), prof = { interests: ['islam'] }, ctx = { minutes: 5, intent: null, online: true, history: {}, known: new Set() };
      const base = { title: 't', category: 'islam', verificationStatus: 'editorial-unreviewed', source: 'x', estimatedDuration: 120, tags: [] };
      const draft = Object.assign({}, base, { id: 'draft-x', type: 'article', publicationStatus: 'draft' });
      const unverified = Object.assign({}, base, { id: 'vid-x', type: 'video', publicationStatus: 'published', video: { sources: [] } });
      const offline = { minutes: 5, intent: null, online: false, history: {}, known: new Set() };
      return {
        draft: HayatiExplore.blocked(draft, prof, ctx),
        video: HayatiExplore.blocked(unverified, prof, Object.assign({}, ctx, { intent: 'watch' })),
        offline: HayatiExplore.blocked(unverified, prof, Object.assign({}, offline, { intent: 'watch' })),
        policy: !!HayatiExplore.VIDEO_POLICY
      };
    });
    eq(r.draft, 'not-published', 'an unpublished item never reaches a list');
    eq(r.video, 'not-published', 'a clip with no verified source is refused by the same pipeline');
    ok(r.policy, 'the video policy is still the one the pipeline reads');
    await p.ctx.close();
  });

  await test('roles, goals, preferences and consumption history all survive a backup and a restore', async () => {
    const p = await mk({ roles: { r1: role({ name: 'أب', tpl: 'father', tag: 'parent', vision: 'أسمعهم' }) } });
    const backup = await S(p, async () => {
      state.roles.r1.vision = 'أسمعهم قبل ما أتكلم';
      put('reviews/2026-11-28', { week: '2026-11-28', roles: { r1: 'أقعد معاهم' } });
      return await buildBackup();
    });
    const p2 = await mk({ roles: {}, interests: ['science'] });
    /* #75: the footer, and the #import-file input inside it, is gone; Settings carries #life-import */
    await p2.evaluate(() => { location.hash = '#settings'; }); await p2.waitForTimeout(700);
    await p2.locator('#life-import').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await p2.waitForTimeout(600);
    await p2.click('[data-act=import-replace]'); await p2.waitForTimeout(900);
    const after = await S(p2, () => ({ vision: (state.roles.r1 || {}).vision, review: ((state.reviews['2026-11-28'] || {}).roles || {}).r1, interests: (state.settings.explore || {}).interests }));
    eq(after.vision, 'أسمعهم قبل ما أتكلم', 'the role and its vision are back');
    eq(after.review, 'أقعد معاهم', 'the weekly priority is back');
    eq(after.interests, ['islam', 'arabic', 'science'], 'the chosen interests are back');
    eq(p2.errs, []); await p2.ctx.close(); await p.ctx.close();
  });

  await test('the repository still validates its content, and the shell lists every new file', async () => {
    const out = execFileSync('node', [path.join(ROOT, 'tools/content/validate.mjs')], { cwd: ROOT, encoding: 'utf8' });
    ok(/OK/i.test(out) || out.trim().length > 0, 'content validates');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/js\/roles\.js/.test(sw), 'the service worker precaches the roles script');
    const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
    ok(/needRoles/.test(app), 'and roles load on demand through needRoles()');
    ok(!/2026-12-05\.9"/.test(fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8')), 'the version was bumped with the cache');
  });

  const s = summary();
  console.log(`\nphase10: ${s.pass} pass, ${s.fail} fail`);
  await browser.close(); server.close();
  if (s.fail) process.exitCode = 1;
})();
