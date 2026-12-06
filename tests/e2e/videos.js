// Video policy v2: only fully reviewed clips from the three approved sources (or the owner's own reviewed clips) can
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
    ok(pass(A) && pass(Y) && pass(F), 'approved clips from the three sources pass');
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

  await test('speaker filter: All plus the three sources; each shows only its clips; an empty source says so', async () => {
    const p = await mk({ items: [A, V.approved(7, 'amjad-samir'), Y] });
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(300);
    const labels = await p.locator('[data-act=ex-vid-spk]').allInnerTexts();
    ok(labels[0].includes('الكل') && labels.some(t => t.includes('الشيخ أمجد سمير')) && labels.some(t => t.includes('ياسر الحزيمي')) && labels.some(t => t.includes('بودكاست فاهم')), 'chips: ' + labels.join(' | '));
    await p.click('[data-act=ex-vid-spk][data-k="amjad-samir"]'); await p.waitForTimeout(200); eq(await p.locator('.ex-vtile').count(), 2, 'Amjad Samir: 2');
    await p.click('[data-act=ex-vid-spk][data-k="fahem-podcast"]'); await p.waitForTimeout(200); eq(await p.locator('.ex-vtile').count(), 0);
    ok(/بودكاست فاهم/.test(await p.locator('.ex-sec .empty').innerText()), 'empty message names the source');
    await p.click('[data-act=ex-vid-spk][data-k="yasser-alhazimi"]'); await p.waitForTimeout(200); await p.click('.ex-vtile >> nth=0'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => state.watch.ids.map(id => exGet(id).video.speaker)), ['yasser-alhazimi'], 'the viewer follows the speaker filter');
    ok(/ياسر الحزيمي/.test(await p.locator('.watch-meta').innerText()) && /@ybh_1000/.test(await p.locator('.watch-meta').innerText()), 'viewer shows speaker and source channel');
    eq(p.errs, []); await p.ctx.close(); });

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

  await test("the owner's own clips: unreviewed ones are hidden everywhere; adding needs every box; reviewing makes it playable", async () => {
    const p = await mk({ route: 'deen-courses', settings: { videos: [{ v: 'OwnClip0001', t: 'مقطع قديم من غير مراجعة' }] } });
    eq(await p.evaluate(() => exAll().filter(x => x.id === 'vid-OwnClip0001').length), 0, 'an old own clip without review is hidden');
    eq(await p.evaluate(() => exGet('vid-OwnClip0001', 'direct')), null, 'not even from a link');
    eq(await p.evaluate(() => videoPool().mine.length), 0, 'not in the calm round');
    ok(await p.locator('form[data-form=vid-approve]').count() === 1, 'listed as waiting for review');
    await p.fill('#vid-url', 'https://youtube.com/shorts/OwnClip0002'); await p.click('form[data-form=vid-add] button.primary'); await p.waitForTimeout(200);
    eq(await p.evaluate(() => (S().videos || []).some(x => x.v === 'OwnClip0002')), false, 'not added without the checklist');
    for (const k of ['watched', 'music', 'women', 'good']) await p.check(`form[data-form=vid-add] input[name=${k}]`);
    await p.click('form[data-form=vid-add] button.primary'); await p.waitForTimeout(300);
    const added = await p.evaluate(() => (S().videos || []).find(x => x.v === 'OwnClip0002')); ok(added && added.rv && V_CHECKS_OK(added.rv), 'added with the review record');
    eq(await p.evaluate(() => !!exGet('vid-OwnClip0002')), true, 'the reviewed own clip plays');
    await p.click('details.vid-rv summary'); await p.waitForTimeout(100);
    for (const k of ['watched', 'music', 'women', 'good']) await p.check(`form[data-form=vid-approve] input[name=${k}]`);
    await p.click('form[data-form=vid-approve] button'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => !!exGet('vid-OwnClip0001')), true, 'after the owner reviews it, the old clip plays');
    eq(p.errs, []); await p.ctx.close();
    function V_CHECKS_OK(rv){ return V.CHECKS.every(k => rv[k] === true); } });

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
    ok(pkg.items.every(it => E.isContentPublishable(it, { mode: 'discover' })), 'and the app accepts every published clip');
    const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/review/videos.json'), 'utf8'));
    ok(q.every(it => it.video.reviewStatus !== 'approved' && !E.isContentPublishable(it, { mode: 'direct' })), 'nothing in the review queue can play'); });

  await test('owner review workflow: the review page exports decisions; the apply script publishes only full approvals, keeps rejections, and the result validates', async () => {
    /* runs on a temporary copy of content/ and tools/, never on the repository's own files */
    const os = require('os'), { execFileSync } = require('child_process'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hayati-vr-'));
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

  const s = summary(); console.log(`
${s.pass} passed, ${s.fail} failed`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
