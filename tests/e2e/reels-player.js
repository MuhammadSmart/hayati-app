// Reels player state (2026-12-06.16): three bugs found by a live playback check on the .15 build.
// 1. The app's play/pause button paused but could not resume, and its icon and label stopped following the player.
// 2. Scrolling the track (wheel, drag, trackpad) moved the cards without switching the player, the counter or the active id.
// 3. Autoplay never set the button or the label, and the end of a clip still read "playing".
// Synthetic clips only (tests/fixtures/videos.js); every YouTube request is answered locally by blockYouTube().
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const V = require('../fixtures/videos');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'));
    const d = populated('2026-12-06');
    d.settings.explore = { interests: ['islam', 'video'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p._ctx = ctx; p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await V.blockYouTube(p); await V.serveVideos(p, opts.items || []);
    await p.goto(url + '#watch'); await p.waitForTimeout(1200);
    /* the player answers through the iframe API; the tests send exactly what it sends */
    await p.evaluate(() => {
      clearTimeout(REEL.watchdog); clearTimeout(REEL.stateT); REEL.stateT = 0; REEL.ready = true;
      window.__cmds = [];
      const orig = reelCommand; reelCommand = (f, a) => { window.__cmds.push(f); return orig(f, a); };
      window.__send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
      window.__send({}, 'onReady');
    });
    return p;
  };
  const ui = p => p.evaluate(() => ({
    id: REEL.id, i: REEL.i, playing: REEL.playing, state: REEL.state, seek: REEL.seek,
    pressed: document.querySelector('.reel.active [data-act=reel-toggle]').getAttribute('aria-pressed'),
    icon: document.querySelector('.reel.active [data-act=reel-toggle] span').textContent,
    say: (document.querySelector('.reel.active .reel-say') || {}).textContent || '',
    counter: (document.querySelector('.reels-count') || {}).textContent || '',
    activeId: (document.querySelector('.reel.active') || {}).getAttribute ? document.querySelector('.reel.active').getAttribute('data-id') : null,
    iframes: document.querySelectorAll('.reel iframe').length
  }));

  await test('the play button resumes a paused clip and its icon and label follow the player', async () => {
    const A = V.approved(81, 'amjad-samir', { topics: ['islam'] });
    const B = V.approved(82, 'yasser-alhazimi', { topics: ['islam'] });
    const p = await mk({ items: [A, B] });
    await p.evaluate(() => window.__send({ playerState: 1, currentTime: 9.58, duration: 120 }));
    let s = await ui(p);
    eq([s.playing, s.pressed, s.icon, s.say], [true, 'true', '❚❚', 'شغّال'], 'autoplay shows as playing before any click');
    await p.click('.reel.active [data-act=reel-toggle]'); await p.waitForTimeout(150);
    s = await ui(p);
    eq(await p.evaluate(() => window.__cmds.slice(-1)[0]), 'pauseVideo', 'the button asks the player to pause');
    eq([s.pressed, s.icon, s.say], ['false', '▶', 'واقف'], 'the button and the label say paused');
    await p.evaluate(() => window.__send({ playerState: 2, currentTime: 9.58, duration: 120 }));
    await p.click('.reel.active [data-act=reel-toggle]'); await p.waitForTimeout(150);
    eq(await p.evaluate(() => window.__cmds.slice(-1)[0]), 'playVideo', 'the button asks the player to play again');
    await p.evaluate(() => window.__send({ playerState: 1, currentTime: 10.1, duration: 120 }));
    s = await ui(p);
    eq([s.playing, s.pressed, s.say], [true, 'true', 'شغّال'], 'the player confirmed it is playing');
    /* the player ignores playVideo on some builds: the clip is rebuilt at the same second instead */
    await p.evaluate(() => { window.__send({ playerState: 2, currentTime: 12.85, duration: 120 }); REEL.t = 12.85; });
    await p.click('.reel.active [data-act=reel-toggle]');
    await p.waitForTimeout(1200);
    s = await ui(p);
    eq(s.seek, 13, 'the fallback resumes from the second it stopped at');
    ok(/autoplay=1/.test(await p.evaluate(() => REEL.iframe.src)), 'and rebuilds the player that may play');
    eq(p.errs, []); await p._ctx.close();
  });

  await test('scrolling the track switches the player, the counter and the active clip, and survives a re-render', async () => {
    const A = V.approved(91, 'amjad-samir', { topics: ['islam'] });
    const B = V.approved(92, 'yasser-alhazimi', { topics: ['islam'] });
    const C = V.approved(93, 'fahem-podcast', { topics: ['islam'] });
    const p = await mk({ items: [A, B, C] });
    const ids = await p.evaluate(() => state.watch.ids.slice());
    let s = await ui(p);
    eq([s.activeId, s.id, s.i], [ids[0], ids[0], 0], 'the first clip is in view and owns the player');
    ok(/١ من ٣/.test(s.counter), 'counter before: ' + s.counter);
    const scrollTo = async (k) => p.evaluate(k => {
      const tr = document.getElementById('reels-track');
      tr.style.scrollBehavior = 'auto'; tr.scrollTop = k * tr.clientHeight;
      tr.dispatchEvent(new Event('scroll')); tr.dispatchEvent(new Event('scrollend'));
    }, k);
    await scrollTo(1); await p.waitForTimeout(500);
    s = await ui(p);
    eq([s.activeId, s.id, s.i], [ids[1], ids[1], 1], 'the card in view owns the player after a scroll');
    ok(/٢ من ٣/.test(s.counter), 'counter after the scroll: ' + s.counter);
    eq(s.iframes, 1, 'still exactly one player');
    /* leaving the view and coming back builds a new track element: the handler has to be bound on that one too */
    await p.evaluate(() => { location.hash = '#explore'; }); await p.waitForTimeout(700);
    await p.evaluate(() => { location.hash = '#watch'; }); await p.waitForTimeout(1400);
    await p.evaluate(() => {
      clearTimeout(REEL.watchdog); clearTimeout(REEL.stateT); REEL.stateT = 0; REEL.ready = true;
      window.__send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
    });
    await scrollTo(2); await p.waitForTimeout(500);
    s = await ui(p);
    eq([s.activeId, s.id, s.i], [ids[2], ids[2], 2], 'a scroll on the rebuilt track still switches the player');
    ok(/٣ من ٣/.test(s.counter), 'counter on the rebuilt track: ' + s.counter);
    eq(p.errs, []); await p._ctx.close();
  });

  await test('a clip that starts by itself shows as playing, and the end of a clip says so', async () => {
    const A = V.approved(95, 'amjad-samir', { topics: ['islam'] });
    const p = await mk({ items: [A] });
    await p.evaluate(() => window.__send({ playerState: 1, currentTime: 2.4, duration: 60 }));
    let s = await ui(p);
    eq([s.pressed, s.icon, s.say], ['true', '❚❚', 'شغّال'], 'autoplay reaches the button and the label');
    await p.evaluate(() => window.__send({ playerState: 0, currentTime: 60, duration: 60 }));
    s = await ui(p);
    eq([s.pressed, s.icon, s.say], ['false', '▶', 'خلص المقطع'], 'the end of the clip says it ended');
    eq(p.errs, []); await p._ctx.close();
  });

  /* live check 2026-12-06: a clip tapped in the grid opened clip 1 of the queue, and coming back to the reels landed on
     clip 1 too. The track scrolls smoothly, so the placement after a render animated from 0 and the first scroll events
     activated slide 0 over the clip the person chose. */
  await test('a clip chosen in the grid opens that clip, and coming back to the reels keeps it', async () => {
    const items = [V.approved(101, 'amjad-samir', { topics: ['islam'] }), V.approved(102, 'yasser-alhazimi', { topics: ['islam'] }), V.approved(103, 'fahem-podcast', { topics: ['islam'] })];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'));
    const d = populated('2026-12-06');
    d.settings.explore = { interests: ['islam', 'science', 'video', 'family', 'personal'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p._ctx = ctx; p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await V.blockYouTube(p); await V.serveVideos(p, items);
    await p.goto(url + '#explore'); await p.waitForTimeout(1600);
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(600);
    const tiles = p.locator('.ex-vtile');
    eq(await tiles.count(), 3, 'three clips in the grid');
    const wantId = await tiles.nth(2).getAttribute('data-id');
    await tiles.nth(2).click(); await p.waitForTimeout(1500);
    let s = await ui(p);
    eq(s.i, 0, 'the tapped clip opens as slide 1 (since .25; before, it opened at its place in the ranked queue)');
    eq(s.activeId, wantId, 'the active slide is the clip that was tapped');
    const ar = await p.evaluate(n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), s.i + 1);
    ok(s.counter.includes(ar), `the counter shows the tapped clip (${s.counter})`);
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(800);
    const left = await ui(p); eq(left.i, 1, 'moved on to the next clip before leaving');
    await p.evaluate(() => { location.hash = '#explore'; }); await p.waitForTimeout(900);
    await p.evaluate(() => { location.hash = '#watch'; }); await p.waitForTimeout(1600);
    s = await ui(p);
    eq(s.activeId, left.activeId, 'coming back to the reels keeps the clip the person left');
    ok(s.i > 0, 'and it is not clip 1');
    eq(p.errs, []); await p._ctx.close();
  });

  /* live check 2026-12-06 on .17, cold profile, direct load of #watch: Chrome refused unmuted autoplay, the player answered
     onReady and then never reported a state. The button read play, the label was empty and the tap overlay stayed hidden,
     so the only way in was YouTube's own play button. */
  await test('a player that is ready but never reports a state shows the tap and says what is true', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'));
    const d = populated('2026-12-06');
    d.settings.explore = { interests: ['islam', 'science', 'video', 'family', 'personal'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p._ctx = ctx; p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await V.blockYouTube(p); await V.serveVideos(p, [V.approved(201, 'amjad-samir', { topics: ['islam'] })]);
    await p.goto(url + '#watch'); await p.waitForTimeout(1200);
    await p.evaluate(() => {
      clearTimeout(REEL.watchdog); REEL.ready = true;
      window.__send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
      window.__send({}, 'onReady');
    });
    let s = await ui(p);
    eq(s.state, null, 'the player is ready and has said nothing about its state');
    eq([s.pressed, s.say], ['true', ''], 'before the grace period the app still believes it is playing');
    await p.waitForTimeout(2500);
    s = await ui(p);
    eq(await p.locator('.reel.active .reel-tap').isVisible(), true, 'the tap overlay appears when the player stays silent');
    eq(s.say, 'اضغط للتشغيل', 'and the label says what is true');
    eq(s.pressed, 'false', 'the button no longer claims it is playing');
    eq(p.errs, []); await p._ctx.close();
  });

  /* live check 2026-12-06 on .18: a cold profile's first clip reports playerState -1 (unstarted, autoplay refused) inside
     the first second, which used to cancel the silent-player timer and slip past its guard, so no tap and no label. */
  await test('playerState -1 still shows the tap and a true label', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-06T10:00:00Z'));
    const d = populated('2026-12-06');
    d.settings.explore = { interests: ['islam', 'science', 'video', 'family', 'personal'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p._ctx = ctx; p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await V.blockYouTube(p); await V.serveVideos(p, [V.approved(301, 'amjad-samir', { topics: ['islam'] })]);
    await p.goto(url + '#watch'); await p.waitForTimeout(1200);
    await p.evaluate(() => {
      clearTimeout(REEL.watchdog); REEL.ready = true;
      window.__send = (info, event) => { const ev = new MessageEvent('message', { data: { event: event || 'infoDelivery', info } });
        Object.defineProperty(ev, 'source', { value: REEL.iframe.contentWindow }); window.dispatchEvent(ev); };
      window.__send({}, 'onReady');
      window.__send({ playerState: -1, currentTime: 0.4, duration: 60 });
    });
    let s = await ui(p);
    eq(s.state, -1, 'YouTube reports unstarted');
    eq(s.say, '', 'nothing true has been said yet');
    await p.waitForTimeout(2500);
    s = await ui(p);
    eq(await p.locator('.reel.active .reel-tap').isVisible(), true, 'the tap overlay appears even though the player reported -1');
    eq(s.say, 'اضغط للتشغيل', 'and the label says what is true');
    eq(s.pressed, 'false', 'the button does not claim it is playing');
    eq(p.errs, []); await p._ctx.close();
  });

  console.log(`\n${summary().pass} passed, ${summary().fail} failed`);
  server.close(); await browser.close(); process.exit(summary().fail ? 1 : 0);
})();
