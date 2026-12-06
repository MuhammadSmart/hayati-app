// Follow-up brief (2026-12-06), sections 1 to 4: real playback time from the player's own reports, subject-level interest
// filtering for clips, knowledge deduplication inside the Reels queue, and the specialist gate across formats.
// Synthetic clips only (tests/fixtures/videos.js); every YouTube request is answered locally by blockYouTube().
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const V = require('../fixtures/videos');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    const d = populated('2026-12-06');
    d.settings.explore = { interests: opts.interests || ['islam', 'science', 'video'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    await V.blockYouTube(p); await V.serveVideos(p, opts.items || []);
    await p.goto(url + '#' + (opts.route || 'watch')); await p.waitForTimeout(1200);
    return p;
  };

  await test('watched time comes from the player: paused, buffering, seeked and errored time never counts', async () => {
    const A = V.approved(31, 'amjad-samir', { topics: ['islam'] });
    const p = await mk({ items: [A] });
    const r = await p.evaluate(() => {
      const out = {}, id = REEL.id;
      let now = 1e12; Date.now = () => now;
      clearTimeout(REEL.watchdog); REEL.ready = true;
      const send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
      const step = (ct, st, ms) => { now += ms; send({ currentTime: ct, playerState: st, duration: 120 }); };
      watchBegin(id);
      step(0, 1, 0); step(0.5, 1, 500); step(1, 1, 500); step(1.5, 1, 500);
      out.playing = +WATCH.w.toFixed(2);
      step(1.5, 2, 5000); out.paused = +WATCH.w.toFixed(2);              // five seconds on a paused player
      step(1.5, 3, 2000); step(2, 1, 500); out.buffered = +WATCH.w.toFixed(2); // buffering adds nothing, the next 0.5s does
      step(30, 1, 500); out.seeked = +WATCH.w.toFixed(2);                // a 28s jump in half a second is a seek
      step(30.5, 1, 500); out.resumed = +WATCH.w.toFixed(2);
      send({}, 'onError'); now += 500; send({ currentTime: 40 }); out.errored = +WATCH.w.toFixed(2);
      watchEnd(); out.lib = libOf(id); return out;
    });
    eq(r.playing, 1.5, 'four half-second reports count 1.5s');
    eq(r.paused, 1.5, 'a paused player counts nothing');
    eq(r.buffered, 2, 'buffering counts nothing, the report after it counts');
    eq(r.seeked, 2, 'a forward seek is not watching');
    eq(r.resumed, 2.5, 'playback after the seek counts again');
    eq(r.errored, 2.5, 'an errored player counts nothing');
    eq([r.lib.w, r.lib.st], [2, 'progress'], 'the record keeps the confirmed seconds only');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a clip whose autoplay was blocked is not recorded as watched', async () => {
    const A = V.approved(32, 'amjad-samir', { topics: ['islam'] });
    const p = await mk({ items: [A] });
    const r = await p.evaluate(() => {
      let now = 1e12; Date.now = () => now;
      const send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
      clearTimeout(REEL.watchdog); REEL.ready = true; reelTap(true);   // the tap overlay is up: nothing plays
      for (let k = 0; k < 6; k++){ now += 1000; send({ currentTime: 0 }); }
      watchEnd(); return { w: libOf(REEL.id).w, st: libOf(REEL.id).st };
    });
    eq(r.w, undefined, 'no watched seconds written');
    eq(r.st, 'started', 'opening the slide is not consumption'); await p.ctx.close();
  });

  await test('enabling the video format does not enable every subject it holds', async () => {
    const I = V.approved(41, 'amjad-samir', { topics: ['islam'] });
    const F = V.approved(42, 'yasser-alhazimi', { topics: ['family'] });
    const M = V.approved(43, 'fahem-podcast', { topics: ['meaning'] });
    const N = V.approved(44, 'amjad-samir', { topics: ['islam'] }); N.video.topic = ''; N.video.topics = [];
    const p = await mk({ items: [I, F, M, N], interests: ['islam', 'video'] });
    const r = await p.evaluate(ids => ({
      queue: reelPool().map(x => x.id),
      family: HayatiExplore.blocked(ids.F, { interests: ['islam', 'video'], hidden: [], no: [] }, { online: true }),
      meaning: HayatiExplore.blocked(ids.M, { interests: ['islam', 'video'], hidden: [], no: [] }, { online: true }),
      subject: HayatiExplore.videoSubject(ids.F),
      publishable: HayatiExplore.isContentPublishable(ids.F, { mode: 'discover' })
    }), { F: F, M: M });
    ok(!r.queue.includes(F.id), 'a family clip never reaches an islam-only person');
    ok(!r.queue.includes(M.id), 'a meaning-of-life clip either');
    ok(r.queue.includes(I.id), 'the islam clip is there');
    ok(!r.queue.includes(N.id), 'a clip with no subject is never recommended');
    eq([r.family, r.meaning, r.subject], ['outside-subject', 'outside-subject', 'family'], 'the reason names the subject');
    eq(r.publishable, true, 'the clip itself is approved; only the interest filter keeps it out');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('the queue holds one clip per piece of knowledge, and drops what the person already knows', async () => {
    const D = V.approved(51, 'amjad-samir', { topics: ['islam'] }); D.knowledge = ['k1'];
    const E = V.approved(52, 'yasser-alhazimi', { topics: ['islam'] }); E.knowledge = ['k2'];
    const F = V.approved(53, 'fahem-podcast', { topics: ['islam'] }); F.knowledge = ['k3'];
    const T = V.approved(54, 'amjad-samir', { topics: ['islam'] }); T.knowledge = ['k3'];
    const p = await mk({ items: [D, E, F, T], interests: ['islam', 'video'] });
    const before = await p.evaluate(() => reelPool().map(x => x.id));
    eq(before.length, 3, 'the duplicate knowledge entry never enters the queue');
    const r = await p.evaluate(ids => {
      state.watch.i = Math.max(0, state.watch.ids.indexOf(ids.D));   // D is the clip being watched
      put('library/' + ids.D, { st: 'done', w: 400, c: Date.now(), cv: 2, k: ['k1', 'k3'], l: Date.now() });
      state.libVer = (state.libVer || 0) + 1;
      reelQueue();
      return { ids: state.watch.ids, known: [...exKnown()].sort() };
    }, { D: D.id });
    ok(r.known.includes('k3'), 'k3 is known now');
    ok(!r.ids.includes(F.id), 'the clip teaching k3 left the queue in the same session');
    ok(r.ids.includes(E.id), 'the clip that still has something new stays');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('the specialist gate holds across formats, and a reviewed clip still counts as reviewed', async () => {
    const p = await mk({ items: [] });
    const r = await p.evaluate(() => {
      const H = window.HayatiExplore;
      const base = { title: 't', tags: [], source: 's', verificationStatus: 'editorial-unreviewed', publicationStatus: 'published' };
      const item = (o) => Object.assign({}, base, o);
      const clip = (o) => ({ id: 'vid-clip' + o.topic, type: 'video', category: 'video', title: 'c', tags: ['video'], verificationStatus: 'curated', publicationStatus: 'published',
        estimatedDuration: 60, source: 'YouTube', video: Object.assign({ youtube: 'Abcdefghijk', channelId: 'UC_FFy2YxiElNMba-t-6VwTA', speaker: 'amjad-samir', channel: 'x', durationSeconds: 60,
          reviewStatus: 'approved', reviewedAt: '2026-12-06', reviewedBy: 'reviewer', reviewMethod: 'review-page', endedSeen: true,
          musicFree: true, noFemaleAppearance: true, thumbnailChecked: true, fullClipWatched: true, beneficial: true, titleAccurate: true, contextIntact: true }, o) });
      return {
        familyArticle: H.isContentPublishable(item({ id: 'a1', type: 'article', category: 'family' }), { mode: 'discover' }),
        healthArticle: H.isContentPublishable(item({ id: 'a2', type: 'article', category: 'health' }), { mode: 'discover' }),
        financeArticle: H.isContentPublishable(item({ id: 'a3', type: 'article', category: 'finance' }), { mode: 'discover' }),
        familyFact: H.isContentPublishable(item({ id: 'a4', type: 'fact', category: 'family' }), { mode: 'discover' }),
        taggedQuiz: H.isContentPublishable(item({ id: 'a5', type: 'quiz', category: 'health', tags: ['dosage'] }), { mode: 'discover' }),
        familyClip: H.isContentPublishable(clip({ topic: 'family' }), { mode: 'discover' }),
        islamClip: H.isContentPublishable(clip({ topic: 'islam', youtube: 'Abcdefghijl' }), { mode: 'discover' }),
        pendingFamilyClip: H.isContentPublishable(clip({ topic: 'family', youtube: 'Abcdefghijm', reviewStatus: 'pending', endedSeen: false }), { mode: 'discover' }),
        directFamilyArticle: H.isContentPublishable(item({ id: 'a1', type: 'article', category: 'family' }), { mode: 'direct' }),
        gated: H.specialistGuidance(clip({ topic: 'parenting' })),
        reviewedClip: H.humanReviewed(clip({ topic: 'family' }))
      };
    });
    eq(r.familyArticle, false, 'a family article is gated like health and finance');
    eq(r.healthArticle, false, 'a health article is gated');
    eq(r.financeArticle, false, 'a finance article is gated');
    eq(r.familyFact, true, 'a single family fact states one piece of knowledge and still flows');
    eq(r.taggedQuiz, false, 'a quiz carrying a specialist tag is gated');
    eq(r.familyClip, true, 'a reviewed parenting clip is still in the catalogue');
    eq(r.islamClip, true, 'a clip outside the specialist domains is untouched');
    eq(r.pendingFamilyClip, false, 'an unreviewed parenting clip never reaches discovery');
    eq(r.directFamilyArticle, true, 'an item the person saved still opens (mode direct)');
    eq([r.gated, r.reviewedClip], [true, true], 'a parenting clip is a specialist item, and its review counts');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a clip nobody could place is never recommended, a hidden subject is respected, and the tab still lists it', async () => {
    const I = V.approved(61, 'amjad-samir', { topics: ['islam'] });
    const N = V.approved(62, 'yasser-alhazimi', { topics: ['islam'] }); N.video.topic = ''; N.video.topics = [];
    const F = V.approved(63, 'fahem-podcast', { topics: ['family'] });
    const p = await mk({ items: [I, N, F], interests: ['islam', 'family', 'video'] });
    const r = await p.evaluate(ids => {
      const prof = { interests: ['islam', 'family', 'video'], hidden: [], no: [] };
      return {
        queue: reelPool().map(x => x.id),
        tab: exVideoPool(false, { recommend: false }).map(x => x.id),
        recommendedPool: exVideoPool(false).map(x => x.id),
        unknown: HayatiExplore.blocked(ids.N, prof, { online: true }),
        unknownLax: HayatiExplore.blocked(ids.N, prof, { online: true, recommend: false }),
        hidden: HayatiExplore.blocked(ids.I, { interests: prof.interests, hidden: ['islam'], no: [] }, { online: true }),
        hiddenOther: HayatiExplore.blocked(ids.F, { interests: prof.interests, hidden: ['islam'], no: [] }, { online: true })
      };
    }, { N: N, I: I, F: F });
    ok(!r.queue.includes(N.id), 'the unmapped clip never enters the queue');
    ok(!r.recommendedPool.includes(N.id), 'nor any automatic pool');
    ok(r.tab.includes(N.id), 'the manual Videos tab still lists it, so the catalogue is preserved');
    ok(r.queue.includes(I.id) && r.queue.includes(F.id), 'mapped clips are untouched');
    eq([r.unknown, r.unknownLax], ['unknown-subject', null], 'the reason names the missing subject, and the tab path is lax');
    eq([r.hidden, r.hiddenOther], ['hidden-subject', null], 'a hidden subject is respected, and only for that subject');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('revalidation keeps the slides, the active clip, its metadata and the indices in step with the queue', async () => {
    const A = V.approved(71, 'amjad-samir', { topics: ['islam'], title: 'مقطع أ' }); A.knowledge = ['ka'];
    const B = V.approved(72, 'yasser-alhazimi', { topics: ['islam'], title: 'مقطع ب' }); B.knowledge = ['kb'];
    const C = V.approved(73, 'fahem-podcast', { topics: ['islam'], title: 'مقطع ج' }); C.knowledge = ['kc'];
    const p = await mk({ items: [A, B, C], interests: ['islam', 'video'] });
    const snap = () => p.evaluate(() => {
      const tr = document.getElementById('reels-track');
      const slides = [...tr.querySelectorAll('.reel[data-i]:not(.reel-end)')];
      const act = tr.querySelector('.reel.active');
      return {
        ids: (state.watch.ids || []).slice(), i: state.watch.i, reelId: REEL.id, reelI: REEL.i,
        slides: slides.length,
        pairs: slides.map(el => [Number(el.getAttribute('data-i')), el.getAttribute('data-id')]),
        activeId: act && act.getAttribute('data-id'), activeIndex: act && Number(act.getAttribute('data-i')),
        activeTitle: act && act.querySelector('.reel-title').textContent.trim(),
        counter: (document.querySelector('.reels-count') || {}).textContent,
        prevDisabled: document.querySelector('.reels-nav [data-act=reel-prev]').disabled
      };
    });
    const before = await snap();
    eq([before.ids.length, before.slides, before.i, before.reelI], [3, 3, 0, 0], 'three clips, three slides, first one active');
    eq([before.activeId, before.reelId], [before.ids[0], before.ids[0]], 'the active slide and the player are the same clip');
    eq(before.pairs, before.ids.map((id, k) => [k, id]), 'every slide index matches its queue position');
    ok(/١ من ٣/.test(before.counter), 'counter before: ' + before.counter);
    ok(before.activeTitle.length > 0, 'metadata is on the active slide');
    /* finishing the clip in view teaches a key that makes the third clip redundant */
    await p.evaluate(args => {
      put('library/' + args.cur, { st: 'done', w: 400, c: Date.now(), cv: 2, k: ['ka', args.k3], l: Date.now() });
      state.libVer = (state.libVer || 0) + 1;
      reelQueue();
    }, { cur: before.ids[0], k3: C.knowledge[0] });
    await p.waitForTimeout(600);
    const after = await snap();
    eq([after.ids.length, after.slides], [2, 2], 'the redundant clip left the queue and its slide left the screen');
    const dropped = before.ids.filter(id => !after.ids.includes(id));
    eq(dropped.length, 1, 'exactly one clip left the queue');
    ok(dropped[0] !== before.activeId, 'the clip in view is never dropped while it is on screen');
    eq(after.ids, before.ids.filter(id => id !== dropped[0]), 'the queue is the old one minus that clip, in the same order');
    eq([after.activeId, after.reelId], [before.activeId, before.activeId], 'the clip in view is still the same clip, in the same player');
    eq([after.activeIndex, after.i, after.reelI], [0, 0, 0], 'the active index still points at it');
    eq(after.pairs, after.ids.map((id, k) => [k, id]), 'every remaining slide was renumbered to its new position');
    eq(after.activeTitle, before.activeTitle, 'its metadata is unchanged');
    ok(/١ من ٢/.test(after.counter), 'counter after: ' + after.counter);
    eq(after.prevDisabled, true, 'the back button follows the first slide');
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600);
    const next = await snap();
    eq([next.reelId, next.activeId, next.activeIndex], [next.ids[1], next.ids[1], 1], 'moving on lands on the right clip and slide');
    ok(/٢ من ٢/.test(next.counter), 'counter after moving: ' + next.counter);
    eq(p.errs, []); await p.ctx.close();
  });

  console.log(`\n${summary().pass} passed, ${summary().fail} failed`);
  server.close(); await browser.close(); process.exit(summary().fail ? 1 : 0);
})();
