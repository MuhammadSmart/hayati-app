// Reels (3.3): the clip viewer from the owner's brief of 2026-12-05. One clip fills the frame, scroll-snap and the
// keyboard move between clips, the clip in view owns the only player, and nothing is recycled when the clips run out.
// Synthetic clips only (tests/fixtures/videos.js); every YouTube request is answered locally by blockYouTube().
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const V = require('../fixtures/videos');
const LABELS = ['اتراجع', 'لم يُراجع بعد', 'تمت مراجعته بالكامل', 'معتمد من صاحب التطبيق', 'وافق عليه صاحب التطبيق', 'بانتظار المراجعة', 'Fully reviewed', 'Approved by the app'];
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const A = V.approved(1, 'amjad-samir'), Y = V.approved(2, 'yasser-alhazimi'), F = V.approved(3, 'fahem-podcast');
  const P = V.pending(4), OLD = V.oldStyle(6);
  const items = [A, Y, F, P, OLD];
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG', serviceWorkers: 'block', colorScheme: opts.scheme || 'light' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05');
    /* the fixtures' clips carry subjects (islam, family, personal growth): since the follow-up brief a clip also needs its
       own subject among the interests, not only the video format */
    d.settings.explore = { interests: opts.interests || ['islam', 'science', 'video', 'family', 'personal'] };
    if (opts.lang) d.settings.lang = opts.lang; // the app takes its language from the saved settings, not only from localStorage
    await ctx.addInitScript(x => { if (x[1]) localStorage.setItem('hayati-lang', x[1]); if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x[0]); }, [JSON.stringify(d), opts.lang || 'ar']);
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await V.blockYouTube(p); await V.serveVideos(p, opts.items || items);
    await p.goto(url + '#' + (opts.route || 'watch')); await p.waitForTimeout(opts.wait || 1500);
    return p;
  };
  const st = p => p.evaluate(() => ({ i: REEL.i, queue: reelPool().length, iframes: document.querySelectorAll('.reel iframe').length, active: document.querySelectorAll('.reel.active').length }));
  /* a snap scroll, without the smooth animation: the tests check where a scroll lands, not how long it takes */
  const scrollTo = async (p, i) => { await p.evaluate(i => { const t = document.getElementById('reels-track'); t.style.scrollBehavior = 'auto'; t.scrollTop = i * t.clientHeight; }, i); await p.waitForTimeout(350); };

  await test('one slide per eligible clip plus an honest end slide; the clip in view owns the only player', async () => {
    const p = await mk();
    eq(await p.locator('.reel').count(), 4, 'three clips and the end slide');
    const s = await st(p); eq([s.i, s.iframes, s.active], [0, 1, 1], 'clip 0 active with one player');
    eq(await p.locator('.reel.active').getAttribute('data-id'), A.id);
    ok(/١ من ٣/.test(await p.locator('.reels-count').innerText()), 'counter');
    ok(!(await p.evaluate(ids => reelPool().some(x => ids.includes(x.id)), [P.id, OLD.id])), 'pending and old-style clips never enter the queue');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('scroll snapping moves to the next clip, keeps exactly one player, and the previous slide goes back to its poster', async () => {
    const p = await mk();
    await scrollTo(p, 1);
    const s = await st(p); eq([s.i, s.iframes, s.active], [1, 1, 1], 'clip 1 active, one player');
    eq(await p.locator('.reel[data-i="0"] iframe').count(), 0, 'the first slide released its player');
    eq(await p.locator('.reel[data-i="0"] .reel-poster').count(), 1, 'poster is back');
    ok(/٢ من ٣/.test(await p.locator('.reels-count').innerText()), 'counter follows');
    await scrollTo(p, 0);
    eq((await st(p)).i, 0, 'scrolling back works');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('keyboard: arrows move between clips, space pauses and resumes, m mutes', async () => {
    const p = await mk();
    await p.locator('#reels-track').focus();
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600); eq((await st(p)).i, 1, 'ArrowDown');
    await p.keyboard.press('ArrowUp'); await p.waitForTimeout(600); eq((await st(p)).i, 0, 'ArrowUp');
    const play = p.locator('.reel.active [data-act=reel-toggle]');
    eq(await play.getAttribute('aria-pressed'), 'true', 'playing');
    await p.keyboard.press(' '); await p.waitForTimeout(200);
    eq(await play.getAttribute('aria-pressed'), 'false', 'space pauses');
    eq(await p.evaluate(() => REEL.playing), false);
    await p.keyboard.press(' '); await p.waitForTimeout(200);
    eq(await play.getAttribute('aria-pressed'), 'true', 'space resumes');
    await p.keyboard.press('m'); await p.waitForTimeout(200);
    eq(await p.locator('.reel.active [data-act=reel-mute]').getAttribute('aria-pressed'), 'true', 'm mutes');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('mouse wheel over the track moves to the next clip', async () => {
    const p = await mk({ viewport: { width: 1280, height: 900 } });
    const box = await p.locator('#reels-track').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.wheel(0, 800); await p.waitForTimeout(700);
    eq((await st(p)).i, 1, 'wheel scrolled one clip');
    eq((await st(p)).iframes, 1, 'still one player');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('the next and previous buttons move, and a control acts on the live player without rebuilding the view', async () => {
    const p = await mk();
    await p.locator('[data-act=reel-next]').click(); await p.waitForTimeout(700); eq((await st(p)).i, 1, 'next button');
    await p.locator('[data-act=reel-prev]').click(); await p.waitForTimeout(700); eq((await st(p)).i, 0, 'previous button');
    await p.evaluate(() => { const f = document.querySelector('.reel.active iframe'); f.dataset.mark = 'kept'; });
    await p.locator('.reel.active [data-act=reel-mute]').click(); await p.waitForTimeout(150);
    eq(await p.evaluate(() => document.querySelector('.reel.active iframe').dataset.mark), 'kept', 'the same player, not a new one');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('backgrounding pauses the clip and keeps the position for the return', async () => {
    const p = await mk();
    await p.evaluate(() => { REEL.t = 12; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(150);
    eq(await p.evaluate(() => REEL.playing), false, 'paused in the background');
    eq(await p.locator('.reel.active [data-act=reel-toggle]').getAttribute('aria-pressed'), 'false', 'the button says paused');
    ok(await p.evaluate(id => REEL.pos[id] >= 10, A.id), 'position kept');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('bookmark saves the clip and leaves the player alone; less-like-this drops it and moves on', async () => {
    const p = await mk();
    await p.locator('.reel.active [data-act=ex-save]').click(); await p.waitForTimeout(300);
    eq(await p.evaluate(id => (libOf(id) || {}).s, A.id), true, 'saved');
    eq(await p.locator('.reel.active [data-act=ex-save]').getAttribute('aria-pressed'), 'true', 'the button shows it');
    eq((await st(p)).iframes, 1, 'the clip kept playing');
    await p.locator('.reel.active [data-act=reel-less]').click(); await p.waitForTimeout(500);
    ok(!(await p.evaluate(id => reelPool().some(x => x.id === id), A.id)), 'the clip left the queue');
    eq((await st(p)).iframes, 1, 'the next clip is playing');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('the end of the queue is honest: no player, no recycled clip, and a way back', async () => {
    const p = await mk();
    const before = await p.evaluate(() => reelPool().length);
    await scrollTo(p, 3);
    eq(await p.evaluate(() => document.querySelectorAll('.reel iframe').length), 0, 'no player at the end');
    const end = await p.locator('.reel-end').innerText();
    ok(/خلصت المقاطع المتاحة|every clip available/.test(end), 'the end card says so: ' + end.slice(0, 60));
    ok(/مش بنكرر|Nothing you watched is repeated/.test(end), 'and says nothing is recycled');
    eq(await p.evaluate(() => reelPool().length), before, 'the queue did not grow');
    eq(await p.locator('.reel-end a[href="#explore"]').count(), 1, 'a way back to the clips tab');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a clip resumes where it stopped, and the embed stays a whole video (no start/end parameter)', async () => {
    const p = await mk();
    await p.evaluate(id => { REEL.pos[id] = 41; }, A.id);
    await scrollTo(p, 1); await scrollTo(p, 0);
    eq(await p.evaluate(() => REEL.seek), 41, 'the player is told to seek');
    const src = await p.locator('.reel.active iframe').getAttribute('src');
    ok(!/[?&](start|end)=/.test(src), 'no excerpt parameter in the embed: ' + src);
    ok(/youtube-nocookie\.com\/embed\//.test(src), 'privacy-friendly embed');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('an interest change rebuilds the queue; without the clips interest the viewer asks for it instead', async () => {
    const p = await mk();
    const before = await p.evaluate(() => reelPool().length);
    await p.evaluate(() => { saveExPrefs({ interests: ['islam', 'science'] }); render(); });
    await p.waitForTimeout(400);
    eq(await p.evaluate(() => reelPool().length), 0, 'no clips without the interest');
    ok(/المقاطع مش من اهتماماتك|aren't among your interests/.test(await p.locator('main').innerText()), 'the viewer says why');
    await p.evaluate(() => { saveExPrefs({ interests: ['islam', 'science', 'video', 'family', 'personal'] }); render(); });
    await p.waitForTimeout(500);
    eq(await p.evaluate(() => reelPool().length), before, 'back when the interest is back');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('no review labels anywhere in the viewer, the clips tab or the clips card (brief, section 7)', async () => {
    const p = await mk();
    const viewer = await p.locator('main').innerText();
    for (const l of LABELS) ok(!viewer.includes(l), 'viewer shows ' + l);
    await p.goto(url + '#explore'); await p.waitForTimeout(400);
    await p.click('[data-act=ex-tab][data-k=videos]'); await p.waitForTimeout(400);
    const tab = await p.locator('main').innerText();
    for (const l of LABELS) ok(!tab.includes(l), 'clips tab shows ' + l);
    await p.goto(url + '#pause'); await p.waitForTimeout(700);
    const pause = await p.locator('main').innerText();
    for (const l of LABELS) ok(!pause.includes(l), 'clips card shows ' + l);
    eq(p.errs, []); await p.ctx.close();
  });

  /* the offline app loads from its own cache, which these tests block, so the connection drops after the app is open:
     the person opens the clips tab with no connection and the viewer says so instead of showing a dead player */
  await test('offline: the viewer says clips need internet and starts no player', async () => {
    const p = await mk({ route: 'today' });
    await p.ctx.setOffline(true);
    await p.evaluate(() => { location.hash = '#watch'; }); await p.waitForTimeout(800);
    eq(await p.locator('.watch-off').count(), 1, 'offline note');
    eq(await p.locator('.reel iframe').count(), 0, 'no player');
    await p.ctx.setOffline(false); await p.ctx.close();
  });

  await test('autoplay refused: the slide offers a real tap-to-play instead of a dead frame', async () => {
    const p = await mk({ wait: 3300 });
    eq(await p.locator('.reel.active .reel-tap').isVisible(), true, 'tap overlay after the player stays silent');
    await p.locator('.reel.active .reel-tap').click(); await p.waitForTimeout(300);
    eq(await p.evaluate(() => REEL.playing), true, 'the tap starts it');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('desktop: the viewer is centred at a phone-like width, not stretched', async () => {
    const p = await mk({ viewport: { width: 1440, height: 900 } });
    const box = await p.locator('#reels-track').boundingBox();
    const main = await p.locator('#main').boundingBox();
    ok(box.width <= 500, 'track width ' + box.width);
    const off = Math.abs((box.x + box.width / 2) - (main.x + main.width / 2));
    ok(off < 20, 'centred in the page column, off by ' + Math.round(off));
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(600); eq((await st(p)).i, 1, 'keyboard works on desktop');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('English and dark mode render the same viewer with no errors', async () => {
    const p = await mk({ lang: 'en', scheme: 'dark' });
    const t = await p.locator('main').innerText();
    ok(/1 of 3/.test(t), 'English counter: ' + t.split('\n').slice(0, 4).join(' | '));
    eq(await p.evaluate(() => document.documentElement.dir), 'ltr');
    eq((await st(p)).iframes, 1, 'one player');
    eq(await p.locator('.reel.active [data-act=reel-toggle]').count(), 1, 'controls are there');
    eq(p.errs, []); await p.ctx.close();
  });

  console.log(`\n${summary().pass} passed, ${summary().fail} failed`);
  server.close(); await browser.close(); process.exit(summary().fail ? 1 : 0);
})();
