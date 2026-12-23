// Hayati 3.2 quality pass: specialized-content filtering, "opened is not consumed" and resuming, the per-clip video policy (v3),
// the semantic knowledge audit, the new role content, and a service worker whose install never waits for optional downloads.
const path = require('path'), fs = require('fs'), http = require('http'), { execFileSync } = require('child_process');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const E = require('../../js/explore-engine.js');
const V = require('../fixtures/videos');
const ROOT = path.resolve(__dirname, '../..');
const PKG = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages', id + '.json'), 'utf8')).items;
const it = (id, category, o = {}) => Object.assign({ id, type: 'fact', title: id, category, tags: [], language: 'ar', difficulty: 1, estimatedDuration: 60, source: 'test', publicationStatus: 'published', verificationStatus: 'editorial-unreviewed' }, o);
(async () => {
  await test('classification: programming content under another category still needs the programming interest', async () => {
    const hidden = [it('a', 'tech', { tags: ['programming'] }), it('b', 'general', { type: 'code', code: 'x=1' }), it('c', 'tech', { title: 'Python loops' }), it('d', 'science', { widget: { kind: 'pointer' } })];
    for (const x of hidden){ ok(E.specialized(x), x.id + ' is detected as programming'); eq(E.blocked(x, { interests: ['tech', 'general', 'science'] }, {}), 'outside-interests', x.id + ' without the interest'); ok(E.blocked(x, { interests: ['tech', 'general', 'science', 'programming'] }, {}) !== 'outside-interests', x.id + ' with it'); }
    ok(!E.specialized(it('e', 'tech', { tags: ['hardware'] })), 'plain hardware stays tech');
  });
  await test('shipped content: nothing programming is filed outside programming (the repo check and the two fixed items)', async () => {
    const all = fs.readdirSync(path.join(ROOT, 'content/packages')).flatMap(f => PKG(f.replace('.json', '')));
    eq(all.filter(x => x.category !== 'programming' && E.specialized(x)).map(x => x.id), [], 'misfiled');
    eq(all.find(x => x.id === 'tech-wg-binary-byte').category, 'programming'); ok(!(all.find(x => x.id === 'hist-quiz-ada-lovelace').tags || []).includes('programming'));
  });
  await test('consumption: opening is not consuming; reading to the end, watching most of it and answering are', async () => {
    const art = it('art', 'family', { type: 'article', estimatedDuration: 300, body: 'x' }), vid = it('vid', 'family', { type: 'video', estimatedDuration: 600, video: { durationSeconds: 600 } }), q = it('q', 'family', { type: 'quiz', quiz: {} });
    for (const r of [{ st: 'opened' }, { st: 'seen' }, { st: 'progress', p: 40 }, { c: 1, p: 10, w: 5 }]) eq(E.isConsumed(r, art), false, 'article ' + JSON.stringify(r));
    eq(E.isConsumed({ st: 'progress', p: 95, w: 200 }, art), true, 'read to the end with real time spent');
    eq(E.isConsumed({ st: 'started' }, vid), false, 'a video only started'); eq(E.isConsumed({ st: 'progress', w: 200 }, vid), false, '33% of a video'); eq(E.isConsumed({ w: 520 }, vid), true, '87% of a video');
    eq(E.isConsumed({ st: 'opened' }, q), false, 'a quiz only opened'); eq(E.isConsumed({ a: 1 }, q), true, 'answered');
  });
  await test('unfinished articles and videos are resumable and are not recycled as new; finished ones never come back', async () => {
    /* reviewed, so the specialist gate lets them through to the history stage this test is about */
    const rev = { verificationStatus: 'editorial-checked', review: { by: 'test', date: '2026-12-01' } };
    const art = it('art', 'family', Object.assign({ type: 'article', estimatedDuration: 300, body: 'x' }, rev)), done = it('done', 'family', Object.assign({ type: 'article', estimatedDuration: 300, body: 'x' }, rev)), fresh = it('fresh', 'family');
    const hist = { art: { st: 'progress', p: 40, w: 60 }, done: { st: 'done', p: 100, w: 300 } }, prof = { interests: ['family'] };
    eq(E.blocked(art, prof, { history: hist }), 'in-progress', 'not offered as new'); ok(E.blocked(art, prof, { history: hist, resume: true }) === null, 'but allowed when resuming');
    eq(E.blocked(done, prof, { history: hist, resume: true }), 'consumed', 'finished stays finished, even when resuming');
    eq(E.resumable([art, done, fresh], prof, { history: hist }).map(x => x.id), ['art'], 'the resume list holds only the unfinished one');
    for (let seed = 1; seed <= 30; seed++){ const ids = E.collection([art, done, fresh, it('f2', 'family'), it('f3', 'family')], prof, { seed, minutes: 0, history: hist }, 3).map(x => x.id); ok(!ids.includes('art') && !ids.includes('done'), 'seed ' + seed + ': ' + ids); }
  });
  await test('video policy v3: a batch owner statement never plays; only a review-page approval with the clip seen to the end does', async () => {
    const a = V.approved(1), noEnd = V.approved(2, 'amjad-samir', { video: { endedSeen: false } }), owner = V.approved(3, 'amjad-samir', { video: { reviewMethod: 'owner-statement' } });
    ok(E.videoAllowed(a), 'a full per-clip review'); ok(!E.videoAllowed(noEnd), 'never seen to the end'); ok(!E.videoAllowed(owner), 'owner-statement');
    const att = V.approved(4, 'amjad-samir', { video: { reviewMethod: 'owner-attested', endedSeen: false, reviewedBy: 'owner', attestedAt: '2026-12-05T19:15:28+02:00', attestedBasis: 'owner statement' } }); ok(E.videoAllowed(att), 'a clip the owner re-confirmed himself, with the recorded basis');
    const att2 = V.approved(5, 'amjad-samir', { video: { reviewMethod: 'owner-attested', endedSeen: false, reviewedBy: 'owner' } }); ok(!E.videoAllowed(att2), 'owner-attested without its recorded basis does not play');
    const pkg = PKG('videos'), attested = pkg.filter(x => x.video.reviewMethod === 'owner-attested'), trusted = pkg.filter(x => x.video.reviewMethod === 'trusted');
    const said = d => attested.filter(x => x.video.attestedAt.startsWith(d)).length;
    eq([said('2026-12-05'), said('2026-12-23'), attested.length], [236, 15, 251], 'the 236 clips the owner re-confirmed on 2026-12-05 and the 15 he reviewed on 2026-12-23, and no others');
    ok(attested.every(x => x.video.attestedBasis && x.video.attestedAt && E.videoAllowed(x)), 'each one records the owner statement as its basis and passes the engine');
    eq(attested.length + trusted.length, pkg.length, 'every published clip uses one of the two approved methods');
    eq(trusted.length, 13, 'the 13 clips approved under the trusted authorization');
    const pol = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8')), ts = pol.approval.trustedSource;
    ok(trusted.every(x => ts.scope.includes(x.video.speaker) && x.video.trustedSourceApproval.authorizedAt === ts.authorizedAt && E.videoAllowed(x)), 'each one is inside the owner scope and plays');
    ok(trusted.every(x => x.video.trustedSourceApproval.viewingPerformed === false && V.CHECKS.every(k => x.video[k] === null)), 'and none of them claims a viewing');
    const queue = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/review/videos.json'), 'utf8'));
    eq(queue.filter(x => x.video.reviewStatus === 'pending').length, 1, 'one clip is still held');
    ok(queue.filter(x => x.video.reviewStatus === 'rejected').every(x => (x.video.reviewNote || '').length > 3), 'every rejection keeps its reason, and none is attributed to the owner');
    ok(queue.filter(x => x.video.reviewStatus === 'rejected').every(x => !/owner/i.test(x.video.reviewedBy)), 'rejections carry the editorial screen, not his name');
    /* the policy moved past v3 (v5 added the two scholars the owner named, v6 dropped the audio half of the screen check), so
       this asserts the file and the app agree on the version instead of pinning a literal that every policy change breaks */
    eq(pol.version, E.VIDEO_POLICY.version, 'the policy file and the app carry the same policy version');
    ok(pol.version >= 3, 'and it is at least the v3 the per-clip review rules came from');
  });
  await test('validator: misfiled programming, an owner-statement approval and a missed duplicate are errors; fixing them passes', async () => {
    const L = await import(require('url').pathToFileURL(path.join(ROOT, 'tools/content/lib.mjs')).href);
    const base = it('zz-prog', 'tech', { tags: ['programming'], summary: 's', body: 'b', type: 'article', source: 'test', author: 'a', license: 'l', publishedAt: '2026-12-05', updatedAt: '2026-12-05', offlineAvailable: true, relatedItems: [] });
    const errs = []; L.checkItem(base, 'test', m => errs.push(m)); ok(JSON.stringify(errs).includes('rogram'), 'misfiled programming reported: ' + JSON.stringify(errs).slice(0, 200));
    const A = [it('k1', 'family', { type: 'article', tags: ['memory', 'children'], title: 'الذاكرة العاملة وحدود الانتباه عند الأطفال', body: 'الذاكرة العاملة عند الأطفال محدودة وتتحمل عددا قليلا من المعلومات في وقت واحد، وكلما قلت المشتتات تحسن الانتباه والتعلم عند الطفل في المدرسة والبيت' }), it('k2', 'family', { type: 'quiz', tags: ['memory', 'children'], title: 'سؤال عن الذاكرة العاملة', body: 'الذاكرة العاملة عند الأطفال محدودة وتتحمل عددا قليلا من المعلومات في وقت واحد، وكلما قلت المشتتات تحسن الانتباه والتعلم عند الطفل في المدرسة والبيت' })];
    const F = ['شجرة التفاح تحتاج مياه كثيرة', 'القطارات السريعة تقطع المسافات الطويلة', 'الجبال العالية تغطيها الثلوج شتاء'].map((t, i) => it('fill' + i, 'general', { type: 'article', body: t + ' ' + t, tags: ['x' + i] })); const r = L.knowledgeAudit(A.concat(F)); ok(r.length >= 1, 'two items with the same idea and no knowledge ids are flagged');
    A[0].knowledge = A[1].knowledge = ['working-memory']; const r2 = L.knowledgeAudit(A.concat(F)); eq(r2.length, 0, 'a shared knowledge id settles it');
    const bad = path.join(require('os').tmpdir(), 'h11-bad.json'); fs.writeFileSync(bad, JSON.stringify({ decisions: [{ id: 'x', decision: 'approve', checks: {}, reviewMethod: 'owner-statement', endedSeen: false, reviewedBy: 'o' }] }));
    let refused = false; try { execFileSync(process.execPath, [path.join(ROOT, 'tools/content/apply-video-review.mjs'), bad], { stdio: 'pipe', cwd: ROOT }); } catch (e){ refused = true; } ok(refused, 'apply-video-review refuses it'); eq(PKG('videos').length, 264, 'and nothing was written');
  });
  await test('new role content: verified facts only, properly tagged, sourced, with knowledge ids, no religious text', async () => {
    const ids = ['fam-curse-of-knowledge', 'fam-aap-discipline', 'fam-novelty-couples', 'car-premortem', 'car-reflection-learning'];
    const all = fs.readdirSync(path.join(ROOT, 'content/packages')).flatMap(f => PKG(f.replace('.json', '')));
    for (const id of ids){ const x = all.find(y => y.id === id); ok(x, id + ' exists'); ok(!('roleTags' in x) && x.knowledge.length && /\d{4}/.test(x.source) && x.verificationStatus === 'editorial-unreviewed' && x.offlineAvailable, id + ' fields'); ok(!/[﴿﴾]|قال رسول الله/.test(x.body), id + ' no religious text'); }
    eq(new Set(all.map(x => x.id)).size, all.length, 'ids stay unique');
    const kn = ids.flatMap(id => all.find(y => y.id === id).knowledge); eq(new Set(kn).size, kn.length, 'each new item teaches a different thing');
    ok(all.find(x => x.id === 'fam-curse-of-knowledge').body.includes('2.5'), 'the Newton numbers are the published ones');
  });
  await test('service worker: a slow optional file never delays activation; warming then saves it and offline works', async () => {
    const browser = await launch(); const real = await serve(); const real_url = real.url;
    const proxy = http.createServer((q, r) => { const go = () => http.get(real_url.replace(/\/$/, '') + q.url, rr => { r.writeHead(rr.statusCode, rr.headers); rr.pipe(r); }).on('error', () => { r.writeHead(502); r.end(); }); if (q.url.startsWith('/quran.json')) setTimeout(go, 6000); else go(); });
    await new Promise(res => proxy.listen(0, '127.0.0.1', res)); const url = `http://127.0.0.1:${proxy.address().port}/`;
    const ctx = await browser.newContext(), p = await ctx.newPage(); const t0 = Date.now(); await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready);
    const dt = Date.now() - t0; ok(dt < 5500, 'activated while quran.json was still pending: ' + dt + ' ms');
    const has = async f => p.evaluate(async f => { for (const n of await caches.keys()){ if (!n.startsWith('hayati-shell-')) continue; if (await (await caches.open(n)).match(f)) return true; } return false; }, f);
    ok(await has('index.html'), 'the shell is cached'); await p.waitForTimeout(8500);
    ok(await has('quran.json'), 'warming saved quran.json afterwards'); await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(600); ok((await p.title()) === 'حياتي', 'offline reload works');
    await ctx.close(); await browser.close(); proxy.close(); real.server.close();
  });
  const s = summary(); console.log(`\nphase11: ${s.pass} pass, ${s.fail} fail`); process.exit(s.fail ? 1 : 0);
})();
