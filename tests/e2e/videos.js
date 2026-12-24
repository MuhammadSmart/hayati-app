// Video policy v3: only fully reviewed clips from the approved sources in content/video-policy.json (or the owner's own reviewed clips) can
// play or be suggested anywhere. Synthetic data only (tests/fixtures/videos.js); YouTube requests are answered locally.
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const V = require('../fixtures/videos');
const E = require('../../js/explore-engine.js');
const ROOT = path.resolve(__dirname, '../..');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  /* 3.2: clips are a topic like any other, so the strict interest filter needs "video"; the follow-up brief also requires the
     clip's own subject among the interests, and the fixtures use islam, family and personal-growth subjects */
  const ready = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming', 'video', 'family', 'personal'] };
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = Object.assign({}, ready); if (opts.settings) Object.assign(d.settings, opts.settings); if (opts.library) d.library = opts.library;
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    if (opts.init) await ctx.addInitScript(opts.init[0], opts.init[1]);
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await V.blockYouTube(p); if (opts.items) await V.serveVideos(p, opts.items);
    await p.goto(url + '#' + (opts.route || 'explore')); await p.waitForTimeout(opts.wait || 1800); return p;
  };
  const A = V.approved(1, 'amjad-samir'), Y = V.approved(2, 'yasser-alhazimi'), F = V.approved(3, 'fahem-podcast');
  const P = V.pending(4), R = Object.assign(V.pending(5), { publicationStatus: 'rejected' }); R.video.reviewStatus = 'rejected';
  const OLD = V.oldStyle(6);
  const mix = [A, Y, F, P, R, OLD];

  await test('engine: approved with every check passes; unknown, false, pending, rejected, other sources and excerpts never do', async () => {
    const pass = it => E.isContentPublishable(it, { mode: 'discover' }), direct = it => E.isContentPublishable(it, { mode: 'direct' });
    ok(pass(A) && pass(Y) && pass(F), 'approved clips from approved sources pass');
    for (const k of V.CHECKS){ for (const val of [null, undefined, false, 'true']){ const it = V.approved(9); it.video[k] = val; ok(!pass(it) && !direct(it), `${k} = ${String(val)} is not approval`); } }
    ok(!pass(P) && !direct(P), 'pending never shows, not even from a saved link'); ok(!pass(R) && !direct(R), 'rejected never shows');
    ok(!pass(OLD) && !direct(OLD), 'a 3.1-style clip with no review fields never shows');
    const other = V.approved(10); other.video.speaker = 'some-channel'; ok(!pass(other), 'a source outside the policy is refused');
    const wrongCh = V.approved(11); wrongCh.video.channelId = 'UCxxxxxxxxxxxxxxxxxxxxxx'; ok(!pass(wrongCh), 'an approved speaker on an unverified channel is refused');
    const exc = V.approved(12); exc.video.start = 30; exc.video.end = 90; ok(!pass(exc), 'timestamped excerpts are refused');
    const noWho = V.approved(13); noWho.video.reviewedBy = null; ok(!pass(noWho), 'an approval without a reviewer is refused');
    const shortC = V.approved(14); shortC.video.durationSeconds = 12; ok(!pass(shortC), 'under 30 s refused'); const longC = V.approved(15); longC.video.durationSeconds = 1200; ok(!pass(longC), 'over 15 min refused');
    const mine = V.approved(16); Object.assign(mine.video, { speaker: 'mine', channelId: undefined, reviewedBy: 'owner' }); ok(pass(mine), "the owner's own reviewed clip passes");
    const mine2 = V.approved(17); Object.assign(mine2.video, { speaker: 'mine', reviewedBy: 'someone else' }); ok(!pass(mine2), 'an own clip needs the owner as reviewer');
    /* the follow-up brief also requires each clip's own subject among the interests, so the profile names the subjects the fixtures use */
    eq(E.collection(mix, { interests: ['video', 'islam', 'family', 'personal'] }, { minutes: 0, intent: 'watch', online: true, seed: 1 }).map(x => x.id).sort(), [A.id, Y.id, F.id].sort(), 'sets contain only the approved clips');
    eq(E.collection(mix, {}, { minutes: 0, intent: 'watch', online: true, seed: 1 }).length, 0, '3.2: no interests chosen means no automatic clips at all'); });

  await test('every path: Videos tab, sets, search, direct link, viewer, Today, Now and the calm round show approved clips only', async () => {
    const p = await mk({ items: mix });
    eq((await p.evaluate(() => exAll().filter(x => x.type === 'video').map(x => x.id))).sort(), [A.id, Y.id, F.id].sort(), 'exAll');
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300); eq(await p.locator('.ex-vtile').count(), 3, 'three tiles');
    for (const bad of [P, R, OLD]){
      eq(await p.evaluate(id => exGet(id), bad.id), null, `exGet(${bad.id}) refuses it`);
      eq(await p.evaluate(id => exGet(id, 'direct'), bad.id), null, 'direct mode too');
      await p.evaluate(t => { state.exQ = t; render(); }, bad.title.slice(0, 12)); await p.waitForTimeout(150);
      eq(await p.locator(`[data-id="${bad.id}"]`).count(), 0, `search does not find "${bad.title}"`);
    }
    await p.evaluate(() => { state.exQ = ''; render(); });
    await p.goto(url + '#item/' + P.id); await p.waitForTimeout(500); ok(/مش متاح|isn't available|not available/.test(await p.locator('main').innerText()), 'a direct link to a pending clip says it is not available');
    await p.goto(url + '#explore'); await p.waitForTimeout(300);
    await p.evaluate(id => ACT['watch-open']({ dataset: { id } }), P.id); await p.waitForTimeout(400);
    eq(await p.evaluate(() => (state.watch.ids || []).map(id => exGet(id)).filter(Boolean).every(it => it.video.reviewStatus === 'approved')), true, 'opening the viewer on a pending id shows approved clips only');
    ok(!(await p.locator('.watch h1').innerText()).includes('ما اتراجعش'), 'the pending clip is not on screen');
    /* 3.3: opening the viewer starts the clip in view, and a started clip leaves the calm round's pool, so the check is
       that the pool holds approved clips only rather than an exact three */
    const pool = await p.evaluate(() => videoPool().base.map(x => x.v));
    ok(pool.every(v => [A.video.youtube, Y.video.youtube, F.video.youtube].includes(v)) && pool.length >= 2, 'calm round pool: approved only, ' + pool.join(','));
    const now = await p.evaluate(() => { const r = nowFree(); return r && r.item ? r.item.id : null; }).catch(() => null);
    ok(!now || ![P.id, R.id, OLD.id].includes(now), 'Now never suggests an unapproved clip');
    await p.goto(url + '#today'); await p.waitForTimeout(800); eq(await p.locator('#discover a[href="#watch"]').count(), 1, 'Today offers the viewer when approved clips exist');
    eq(p.errs, []); await p.ctx.close(); });

  await test('with no approved clips: honest empty states, no viewer shortcut on Today, no clip in the calm round', async () => {
    const p = await mk({ items: [P, R, OLD] });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300); eq(await p.locator('.ex-vtile').count(), 0);
    /* 3.3 (brief, section 7): the empty state no longer talks about review status */
    const emptyTxt = await p.locator('main').innerText();
    ok(/مفيش مقاطع جديدة هنا|No new clips here/.test(emptyTxt), 'honest empty state: ' + emptyTxt.slice(0, 80));
    ok(!/مراجعة|review/.test(emptyTxt), 'no review wording in the empty state');
    await p.goto(url + '#watch'); await p.waitForTimeout(500); eq(await p.locator('.watch-poster, iframe').count(), 0, 'viewer has nothing to play');
    await p.goto(url + '#today'); await p.waitForTimeout(900); eq(await p.locator('#discover a[href="#watch"]').count(), 0, 'no viewer shortcut on Today');
    eq(await p.evaluate(() => videoPool().base.length + videoPool().mine.length), 0, 'calm round has no clip');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Today without the library: the featured index count decides the shortcut, and no package is fetched', async () => {
    const ctxP = await mk({ route: 'today', items: [P], wait: 1500 });
    const pk = []; ctxP.on('request', r => { if (/content\/packages\//.test(r.url())) pk.push(r.url()); });
    await ctxP.reload(); await ctxP.waitForTimeout(1500);
    eq(pk, [], 'Today read no package'); eq(await ctxP.evaluate(() => typeof FEATURED.videos === 'number'), true, 'featured index carries the approved count');
    eq(await ctxP.locator('#discover a[href="#watch"]').count(), (await ctxP.evaluate(() => FEATURED.videos)) > 0 ? 1 : 0, 'shortcut only when the count is above zero');
    eq(ctxP.errs, []); await ctxP.ctx.close(); });

  await test('speaker filter: All plus the sources that have a clip; a source with nothing to show gets no chip', async () => {
    const p = await mk({ items: [A, V.approved(7, 'amjad-samir'), Y] });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    const labels = await p.locator('[data-act=ex-vid-spk]').allInnerTexts();
    ok(labels[0].includes('الكل') && labels.some(t => t.includes('الشيخ أمجد سمير')) && labels.some(t => t.includes('ياسر الحزيمي')), 'chips: ' + labels.join(' | '));
    /* the policy holds six sources; a chip that can only say "nothing" is not offered, so this page has two */
    eq(labels.length, 3, 'All plus the two sources with a clip');
    eq(labels.some(t => t.includes('بودكاست فاهم')), false, 'no chip for a source with no clip here');
    await p.click('[data-act=ex-vid-spk][data-k="amjad-samir"]'); await p.waitForTimeout(200); eq(await p.locator('.ex-vtile').count(), 2, 'Amjad Samir: 2');
    await p.click('[data-act=ex-vid-spk][data-k="yasser-alhazimi"]'); await p.waitForTimeout(200); await p.click('.ex-vtile >> nth=0'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => state.watch.ids.map(id => exGet(id).video.speaker)), ['yasser-alhazimi'], 'the viewer follows the speaker filter');
    ok(/ياسر الحزيمي/.test(await p.locator('.watch-meta').innerText()) && /@ybh_1000/.test(await p.locator('.watch-meta').innerText()), 'viewer shows speaker and source channel');
    eq(p.errs, []); await p.ctx.close();
    /* a source appears as soon as it has a clip: the chips follow the catalogue, not a list in the code */
    const q = await mk({ items: [A, F] });
    await q.click('[data-act=ex-tab][data-k=videos]'); await q.waitForTimeout(300);
    const l2 = await q.locator('[data-act=ex-vid-spk]').allInnerTexts();
    ok(l2.some(t => t.includes('بودكاست فاهم')), 'the Fahem chip appears with a Fahem clip: ' + l2.join(' | '));
    await q.click('[data-act=ex-vid-spk][data-k="fahem-podcast"]'); await q.waitForTimeout(200); eq(await q.locator('.ex-vtile').count(), 1, 'and filters to it');
    eq(q.errs, []); await q.ctx.close(); });

  await test('the sources added on 2026-12-09: in the policy and in the app, and their clips stay out until a person reviews them', async () => {
    const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8'));
    eq(E.VIDEO_POLICY.speakers, P.sources.map(s => s.id), 'the engine lists exactly the policy sources, in order');
    eq(E.VIDEO_POLICY.channels.slice().sort(), P.sources.flatMap(s => s.channels.map(c => c.id)).sort(), 'and exactly their channels');
    eq(E.VIDEO_POLICY.pairs.slice().sort(), P.sources.flatMap(s => s.channels.map(c => s.id + ':' + c.id)).sort(), 'each channel paired with its own source');
    for (const id of ['ahmad-abdelmoneim', 'ahmad-alnufais', 'abdulrahman-thaker']){
      ok(E.VIDEO_POLICY.speakers.includes(id), `${id} is an approved source`);
      ok(E.isContentPublishable(V.approved(40, id), { mode: 'discover' }), `${id}: a clip with every check recorded plays`);
      const pend = V.pending(41, id);
      ok(!E.isContentPublishable(pend, { mode: 'discover' }) && !E.isContentPublishable(pend, { mode: 'direct' }), `${id}: an unreviewed clip never plays, not even from a link`);
      const other = V.approved(42, id), ch = P.sources.find(x => x.id !== id).channels[0].id;
      other.video.channelId = ch; ok(!E.isContentPublishable(other, { mode: 'discover' }), `${id}: another source's channel is refused`);
    } });

  await test("trusted approval: the owner's three sources publish without viewing, nothing claims a viewing, and every other source still needs the full record", async () => {
    const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8')), ts = P.approval.trustedSource;
    const trusted = (n, spk) => { const it = V.approved(n, spk), v = it.video; delete v.endedSeen;
      Object.assign(v, { reviewMethod: 'trusted', trustedSourceApproval: { authorizedAt: ts.authorizedAt, authorizedBy: 'owner', basis: ts.basis,
        checks: Object.fromEntries(ts.automatedChecks.map(k => [k, true])), viewingPerformed: false, note: 'ملاحظة كافية للاختبار هنا' } });
      V.CHECKS.forEach(k => { v[k] = null; }); return it; };
    const pass = it => E.isContentPublishable(it, { mode: 'discover' });
    ok(pass(trusted(50, 'ahmad-alnufais')), 'a trusted clip from a named source plays');
    ok(pass(trusted(51, 'abdulrahman-thaker')) && pass(trusted(52, 'ahmad-abdelmoneim')), 'all three named sources');
    ok(!pass(trusted(53, 'amjad-samir')), 'the same record on another source is refused');
    const watched = trusted(54, 'ahmad-alnufais'); watched.video.musicFree = true; ok(!pass(watched), 'a trusted clip may not claim a viewing check');
    const seen = trusted(55, 'ahmad-alnufais'); seen.video.trustedSourceApproval.viewingPerformed = true; ok(!pass(seen), 'the record has to say viewing was not performed');
    const miss = trusted(56, 'ahmad-alnufais'); miss.video.trustedSourceApproval.checks.titleChecked = false; ok(!pass(miss), 'a missing automated check is refused');
    const wrongDate = trusted(57, 'ahmad-alnufais'); wrongDate.video.trustedSourceApproval.authorizedAt = '2026-12-08'; ok(!pass(wrongDate), 'the authorization date is the owner\'s, not any date');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages/videos.json'), 'utf8')).items.filter(x => x.video.reviewMethod === 'trusted');
    ok(pkg.length > 0, 'the package holds trusted clips: ' + pkg.length);
    ok(pkg.every(x => pass(x)), 'every one of them plays');
    ok(pkg.every(x => !V.CHECKS.some(k => x.video[k] === true) && x.video.trustedSourceApproval.viewingPerformed === false), 'and none of them claims a viewing');
    const lib = await import(pathToFileURL(path.join(ROOT, 'tools/content/lib.mjs')).href), errs = it => { const e = []; lib.checkItem(it, 'test', m => e.push(m)); return e; };
    eq(errs(trusted(58, 'ahmad-alnufais')), [], 'the validator accepts a trusted record');
    ok(errs(trusted(59, 'amjad-samir')).some(m => /trusted is allowed only/.test(m)), 'and refuses it on another source');
  });

  await test('validator: a source needs a verified channel with its evidence, one channel cannot sit under two sources, and the engine version must match', async () => {
    const { execFileSync } = require('child_process'), tmp = require('./lib').tempDir('vp');
    for (const d of ['content', 'tools', 'js']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true });
    const f = path.join(tmp, 'content/video-policy.json'), base = JSON.parse(fs.readFileSync(f, 'utf8'));
    const run = () => { try { return execFileSync(process.execPath, [path.join(tmp, 'tools/content/validate.mjs')], { stdio: 'pipe' }).toString(); } catch (e){ return String(e.stdout) + String(e.stderr); } };
    ok(/content OK/.test(run()), 'the policy as it stands validates');
    const noEv = JSON.parse(JSON.stringify(base)); delete noEv.sources[3].channels[0].evidence; fs.writeFileSync(f, JSON.stringify(noEv, null, 2));
    ok(/needs the evidence/.test(run()), 'a channel without evidence that it is official is refused');
    const dup = JSON.parse(JSON.stringify(base)); dup.sources[4].channels[0].id = dup.sources[3].channels[0].id; fs.writeFileSync(f, JSON.stringify(dup, null, 2));
    ok(/listed under both/.test(run()), 'one channel under two sources is refused');
    const badId = JSON.parse(JSON.stringify(base)); badId.sources[3].channels[0].id = 'not-a-channel-id'; fs.writeFileSync(f, JSON.stringify(badId, null, 2));
    ok(/invalid channel id/.test(run()), 'a channel id that is not one is refused');
    const badVer = JSON.parse(JSON.stringify(base)); badVer.version = 9; fs.writeFileSync(f, JSON.stringify(badVer, null, 2));
    ok(/VIDEO_POLICY.version/.test(run()), 'the app policy version must match the file');
    fs.writeFileSync(f, JSON.stringify(base, null, 2)); ok(/content OK/.test(run()), 'restored, it validates again');
    fs.rmSync(tmp, { recursive: true, force: true }); });

  await test('cached and last-known-good catalogs: when the new package fails, the old 3.1 catalog from the fallback still shows no clip', async () => {
    const crypto = require('crypto'), h16 = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/manifest.json'), 'utf8')), e = man.packages.find(x => x.id === 'videos');
    const oldRaw = JSON.stringify({ id: 'videos', version: '2026-12-05.4', schemaVersion: 2, title: 'old catalog', items: [OLD, V.oldStyle(8)] }), oldSha = h16(oldRaw);
    const lkg = JSON.parse(JSON.stringify(man)); lkg.packages.find(x => x.id === 'videos').sha256 = oldSha; lkg.contentVersion = 'old';
    const net = JSON.parse(JSON.stringify(man)); net.packages.find(x => x.id === 'videos').sha256 = '0000000000000000';   // the new package does not verify
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = ready;
    await ctx.addInitScript(([x, l]) => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); localStorage.setItem('hayati-content-lkg', l); }, [JSON.stringify(d), JSON.stringify(lkg)]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', x => errs.push(x.message)); await V.blockYouTube(p);
    await p.route('**/content/manifest.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(net) }));
    await p.route(`**/${e.file}?*`, r => r.request().url().includes('v=' + oldSha) ? r.fulfill({ contentType: 'application/json', body: oldRaw }) : r.continue());
    await p.goto(url + '#explore'); await p.waitForTimeout(2000);
    eq(await p.evaluate(() => CONTENT.fallback), ['videos'], 'the old catalog was served from the last good copy');
    eq(await p.evaluate(() => Object.values(CONTENT.byId).filter(x => x.type === 'video').length), 0, 'none of its clips entered the library, not even for direct links');
    eq(errs, []); await ctx.close(); });

  await test("saved records of removed clips stay in the library but never play or come back as suggestions", async () => {
    const lib = { [OLD.id]: { s: 1, st: 'opened', f: 1, l: 2, v: 1, t: OLD.title }, [A.id]: { s: 1, st: 'seen', f: 1, l: 1, v: 0 } };
    const p = await mk({ items: [A], library: lib, route: 'library' });
    eq(await p.evaluate(id => state.library[id].s, OLD.id), 1, 'the record is kept');
    eq(await p.locator(`[data-id="${OLD.id}"]`).count(), 0, 'not rendered as playable'); ok(await p.locator(`[data-id="${A.id}"]`).count() >= 1, 'the approved saved clip is listed');
    await p.goto(url + '#watch'); await p.waitForTimeout(400); eq(await p.evaluate(id => state.watch.ids.includes(id), OLD.id), false, 'not in the viewer');
    eq(p.errs, []); await p.ctx.close(); });

  await test("the owner's own clips: adding one approves it, older entries play too, and nothing asks him to approve a clip", async () => {
    /* owner decision, 2026-12-05: he is never asked to approve clips one by one (no checklist, no waiting list) */
    const p = await mk({ route: 'deen-courses', settings: { videos: [{ v: 'OwnClip0001', t: 'مقطع قديم' }, { v: 'OwnClip0003', t: 'مقطع بالقائمة القديمة', rv: { at: '2026-12-01' } }] } });
    eq(await p.evaluate(() => ['vid-OwnClip0001', 'vid-OwnClip0003'].map(id => !!exGet(id, 'direct'))), [true, true], 'older own clips play, with or without the old checklist record');
    eq(await p.evaluate(() => videoPool().mine.length), 2, 'both are in the calm round');
    eq(await p.locator('form[data-form=vid-approve], .vid-rv, .vid-checks, form[data-form=vid-add] input[type=checkbox]').count(), 0, 'no checklist and no waiting list');
    await p.fill('#vid-url', 'https://youtube.com/shorts/OwnClip0002'); await p.click('form[data-form=vid-add] button.primary'); await p.waitForTimeout(300);
    const added = await p.evaluate(() => (S().videos || []).find(x => x.v === 'OwnClip0002')); ok(added && /^\d{4}-\d{2}-\d{2}$/.test(added.at), 'added at once, with the date');
    eq(await p.evaluate(() => !!exGet('vid-OwnClip0002', 'direct')), true, 'and it plays');
    const sec = await p.locator('form[data-form=vid-add]').locator('xpath=ancestor::section[1]').innerText();
    ok(!/موافق|راجع|مراجع|approv|review/i.test(sec), 'the clips section asks for no approval: ' + sec.slice(0, 160));
    eq(p.errs, []); await p.ctx.close(); });

  await test('validator: the published package passes; an approval with a missing check, an unknown source or an excerpt is refused', async () => {
    const lib = await import(pathToFileURL(path.join(ROOT, 'tools/content/lib.mjs')).href);
    const errs = it => { const e = []; lib.checkItem(it, 'test', m => e.push(m)); return e; };
    eq(errs(V.approved(20)), [], 'a complete approved record validates');
    const a = V.approved(21); a.video.musicFree = null; ok(errs(a).some(m => /musicFree/.test(m)), 'missing musicFree refused');
    const b = V.approved(22); b.video.speaker = 'other'; ok(errs(b).some(m => /approved sources/.test(m)), 'unknown source refused');
    const c = V.approved(23); c.video.start = 10; ok(errs(c).some(m => /excerpt/.test(m)), 'excerpt refused');
    const d = V.pending(24); ok(errs(Object.assign({}, d, { publicationStatus: 'published' })).some(m => /unknown is never approved/.test(m)), 'publishing a pending clip refused');
    const e = V.approved(25); e.video.durationSeconds = e.estimatedDuration = 420; ok(errs(e).some(m => /reviewNote/.test(m)), 'a long clip needs a reason');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages/videos.json'), 'utf8'));
    eq(pkg.items.flatMap(it => errs(it)), [], 'every published clip validates');
    ok(pkg.items.every(it => E.isContentPublishable(it, { mode: it.publicationStatus === 'archived' ? 'direct' : 'discover' })), 'and the app accepts every published clip, and opens an archived one from a save or a link');
    const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/review/videos.json'), 'utf8'));
    ok(q.every(it => it.video.reviewStatus !== 'approved' && !E.isContentPublishable(it, { mode: 'direct' })), 'nothing in the review queue can play'); });

  await test('owner review workflow: the review page exports decisions; the apply script publishes only full approvals, keeps rejections, and the result validates', async () => {
    /* runs on a temporary copy of content/ and tools/, never on the repository's own files */
    const os = require('os'), { execFileSync } = require('child_process'), tmp = require('./lib').tempDir('vr');
    for (const d of ['content', 'tools', 'js']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true });
    const q = [V.pending(30, 'amjad-samir'), V.pending(31, 'fahem-podcast'), V.pending(32, 'yasser-alhazimi')];
    q.forEach(it => { it.publicationStatus = 'review'; it.verificationStatus = 'needs-review'; it.video.suggested = true; });
    /* the third clip is a re-upload of the first (same title and length on another channel) */
    Object.assign(q[2], { title: q[0].title, estimatedDuration: q[0].estimatedDuration }); q[2].video.durationSeconds = q[0].video.durationSeconds;
    fs.writeFileSync(path.join(tmp, 'content/review/videos.json'), JSON.stringify(q, null, 2));
    const pkgFile = path.join(tmp, 'content/packages/videos.json'), empty = JSON.parse(fs.readFileSync(pkgFile, 'utf8')); empty.items = []; fs.writeFileSync(pkgFile, JSON.stringify(empty, null, 2));
    const srv = await serve(0, tmp), ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(); await V.blockYouTube(p);
    const dialogs = []; p.on('dialog', dl => { dialogs.push(dl.message()); dl.dismiss(); });
    await p.goto(srv.url + 'tools/review/videos.html'); await p.waitForTimeout(800);
    eq(await p.locator('section.card[data-id]').count(), 3, 'three pending clips listed');
    await p.fill('#who', 'Owner (test)');
    const first = p.locator(`section[data-id="${q[0].id}"]`);
    await first.locator('[data-act=approve]').click(); ok(dialogs.length === 1, 'approve without the checks is refused');
    for (const k of V.CHECKS) await first.locator(`[data-chk=${k}]`).check();
    await first.locator('[data-act=approve]').click(); await p.waitForTimeout(100);
    const second = p.locator(`section[data-id="${q[1].id}"]`); await second.locator('[data-act=reject]').click(); ok(dialogs.length === 2, 'reject without a reason is refused');
    await second.locator('[data-note]').fill('موسيقى في الخاتمة'); await second.locator('[data-act=reject]').click(); await p.waitForTimeout(100);
    await p.selectOption('#flt', 'all'); await p.waitForTimeout(100);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#export')]); const file = path.join(tmp, 'review.json'); await dl.saveAs(file);
    const exp = JSON.parse(fs.readFileSync(file, 'utf8')); eq(exp.decisions.map(d => d.decision).sort(), ['approve', 'reject']);
    /* policy v3: without "played to the end" on the review page an approval is refused; the page records it from the player's ended event, simulated here */
    const noEnd = JSON.parse(JSON.stringify(exp)); noEnd.decisions.forEach(d => { d.endedSeen = false; }); fs.writeFileSync(path.join(tmp, 'noend.json'), JSON.stringify(noEnd));
    let noEndRefused = false; try { execFileSync(process.execPath, [path.join(tmp, 'tools/content/apply-video-review.mjs'), path.join(tmp, 'noend.json')], { stdio: 'pipe' }); } catch (e){ noEndRefused = /ended|endedSeen|to the end/i.test(String(e.stdout) + String(e.stderr)); }
    ok(noEndRefused, 'an approval for a clip never played to the end is refused');
    const own = JSON.parse(JSON.stringify(exp)); own.decisions.forEach(d => { d.reviewMethod = 'owner-statement'; d.endedSeen = true; }); fs.writeFileSync(path.join(tmp, 'own.json'), JSON.stringify(own));
    exp.decisions.forEach(d => { d.endedSeen = true; }); fs.writeFileSync(file, JSON.stringify(exp));
    /* a tampered export (one check flipped) is refused as a whole */
    const bad = JSON.parse(JSON.stringify(exp)); bad.decisions.find(d => d.decision === 'approve').checks.musicFree = false; fs.writeFileSync(path.join(tmp, 'bad.json'), JSON.stringify(bad));
    let refused = false; try { execFileSync(process.execPath, [path.join(tmp, 'tools/content/apply-video-review.mjs'), path.join(tmp, 'bad.json')], { stdio: 'pipe' }); } catch (e){ refused = /musicFree/.test(String(e.stdout)); }
    ok(refused, 'an approval with a check not true is refused, nothing written');
    execFileSync(process.execPath, [path.join(tmp, 'tools/content/apply-video-review.mjs'), file], { stdio: 'pipe' });
    /* a published clip with no recorded shape is not built; content:measure-frames records it, set by hand here because it needs YouTube */
    let unframed = false; try { execFileSync(process.execPath, [path.join(tmp, 'tools/content/build.mjs')], { stdio: 'pipe' }); } catch (e){ unframed = /video\.frame/.test(String(e.stdout)); }
    ok(unframed, 'a clip with no recorded shape is refused');
    const shaped = JSON.parse(fs.readFileSync(pkgFile, 'utf8')); shaped.items.forEach(it => Object.assign(it.video, { frame: 'portrait', frameSize: 'maxresdefault' })); fs.writeFileSync(pkgFile, JSON.stringify(shaped, null, 2));
    execFileSync(process.execPath, [path.join(tmp, 'tools/content/build.mjs')], { stdio: 'pipe' });
    const out = execFileSync(process.execPath, [path.join(tmp, 'tools/content/validate.mjs')], { stdio: 'pipe' }).toString(); ok(/content OK/.test(out), 'validates after applying');
    const pkg = JSON.parse(fs.readFileSync(path.join(tmp, 'content/packages/videos.json'), 'utf8')), left = JSON.parse(fs.readFileSync(path.join(tmp, 'content/review/videos.json'), 'utf8'));
    eq(pkg.items.map(x => x.id), [q[0].id], 'only the approved clip is published');
    const v = pkg.items[0].video; ok(v.reviewStatus === 'approved' && v.reviewedBy === 'Owner (test)' && V.CHECKS.every(k => v[k] === true) && !('suggested' in v), 'with the reviewer and every check');
    ok(E.isContentPublishable(pkg.items[0], { mode: 'discover' }), 'and the app accepts it');
    eq(left.map(x => [x.id, x.video.reviewStatus]), [[q[1].id, 'rejected'], [q[2].id, 'pending']], 'rejected kept with its reason, the undecided one still pending');
    /* approving the re-upload of a published clip is refused: the same clip is approved once */
    const dup = JSON.parse(JSON.stringify(exp)); dup.decisions = [Object.assign({}, exp.decisions.find(d => d.decision === 'approve'), { id: q[2].id })]; fs.writeFileSync(path.join(tmp, 'dup.json'), JSON.stringify(dup));
    let dupRefused = false; try { execFileSync(process.execPath, [path.join(tmp, 'tools/content/apply-video-review.mjs'), path.join(tmp, 'dup.json')], { stdio: 'pipe' }); } catch (e){ dupRefused = /same clip as/.test(String(e.stdout)); }
    ok(dupRefused, 'a re-upload of an approved clip is refused');
    eq(JSON.parse(fs.readFileSync(pkgFile, 'utf8')).items.length, 1, 'nothing written');
    await ctx.close(); srv.server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

  await test('مكاني: attribution is decided from the title, and a title that names nobody is held', async () => {
    const { attributionOf, attributionRefusal } = await import('../../tools/content/lib.mjs');
    eq(attributionOf('تعريف مفصّل بمحتوى مجالس فقه النفس | عبدالرحمن ذاكر الهاشمي'), { basis: 'title', attributed: true, held: false }, 'the published explainer is attributed by its title');
    eq(attributionOf('غيث'), { basis: 'title', attributed: false, held: true }, 'a title that names nobody is held');
    ok(attributionOf('Abdulrahman Thaker — a talk').attributed, 'the Latin spelling counts too');
    ok(attributionOf('ذاكر الهاشمي: مجلس').attributed, 'and the family name alone');
    const held = { publicationStatus: 'published', title: 'غيث', video: { speaker: 'abdulrahman-thaker' } };
    ok(/hold it for attribution/.test(attributionRefusal(held) || ''), 'a published مكاني clip whose title names nobody is refused');
    eq(attributionRefusal(Object.assign({}, held, { title: 'تعريف مفصّل | عبدالرحمن ذاكر الهاشمي' })), null, 'and the one that names him is not');
    eq(attributionRefusal(Object.assign({}, held, { publicationStatus: 'review' })), null, 'a clip still in review is not refused, it is simply not published');
    eq(attributionRefusal({ publicationStatus: 'published', title: 'غيث', video: { speaker: 'amjad-samir' } }), null, 'other sources are not affected');
  });

  await test('the Videos tab opens on 1 to 10 minutes, and «كل الأطوال» widens it to what the policy allows', async () => {
    const S = V.approved(31, 'amjad-samir', { topics: ['family'] }); S.video.durationSeconds = S.estimatedDuration = 40;
    const Lg = V.approved(32, 'amjad-samir', { topics: ['family'] }); Lg.video.durationSeconds = Lg.estimatedDuration = 800;
    ok(E.videoAllowed(S) && E.videoAllowed(Lg), 'both lengths are allowed clips: the default is a view, not a rule');
    const p = await mk({ items: [A, S, Lg] });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    const look = () => p.evaluate(() => ({ range: (document.querySelector('[data-clips-range]') || {}).dataset?.clipsRange,
      ids: [...document.querySelectorAll('.ex-vtile')].map(t => t.dataset.id), num: [...document.querySelectorAll('[data-act="clip-len"] .muted')].map(m => m.textContent),
      spk: [...document.querySelectorAll('[data-act=ex-vid-spk][data-k="amjad-samir"] .muted')].map(m => m.textContent),
      h: [...document.querySelectorAll('[data-act="clip-len"]')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }) }));
    const d = await look();
    eq(d.range, '60-600', 'the range in force is on the page'); eq(d.ids, [A.id], 'only the 1 to 10 minute clip by default');
    ok(d.h.length === 2 && d.h.every(([w, h]) => w >= 44 && h >= 44), 'both length chips are 44px or more each way at 390 wide: ' + d.h.map(x => x.join('x')).join(', '));
    eq(d.num, ['1'], 'one number, on the chip in force, counting what shows'); eq(d.spk, ['1'], 'the speaker count is for the range in force too');
    await p.click('[data-act="clip-len"][data-k="all"]'); await p.waitForTimeout(300);
    const w = await look();
    eq(w.range, 'all', 'widened'); eq(w.ids.slice().sort(), [A.id, S.id, Lg.id].sort(), 'every allowed length shows'); eq(w.num, ['3'], 'and the number follows'); eq(w.spk, ['3'], 'and so does the speaker count');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`
${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
