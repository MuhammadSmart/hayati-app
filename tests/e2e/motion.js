// Motion (owner, 12 Dec 2026): the changed item pulses, bars grow from the old width to what render() drew, a completing tap
// gets a calm line and a check mark, and none of it touches the Mushaf or runs under reduced motion. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const T = '2026-12-05T13:10:00Z', K = '2026-12-05';
const PRAY_AR = 'الحمد لله، الصلوات الخمس متسجلة النهارده';
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light', serviceWorkers: 'block', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated(K); d.settings.todayHidden = [];
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); localStorage.setItem('hayati-lang', 'ar'); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    p.ctx = ctx; await p.goto(url + '#' + (opts.route || 'today')); await settle(p); return p;
  };
  const logPrayer = async (p, k, s) => {
    await p.click(`[data-act="prayer-open"][data-p="${k}"]`); await settle(p, 600);
    await p.click(`[data-act="prayer-set"][data-p="${k}"][data-s="${s}"]`);
  };
  const saved = (p, k) => p.evaluate(([day, k]) => ((JSON.parse(localStorage.getItem('hayati-v1')).days || {})[day] || {}).prayers?.[k] || null, [K, k]);

  await test('Fajr > On time saves at once and its tile pulses once', async () => {
    const p = await mk();
    await logPrayer(p, 'fajr', 'ontime'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => document.querySelector('.ptile[data-p="fajr"]').classList.contains('hui-pulse')), 'the fajr tile has hui-pulse');
    eq(await p.evaluate(() => state.days['2026-12-05'].prayers.fajr), 'ontime', 'state holds ontime');
    eq(await saved(p, 'fajr'), 'ontime', 'and it is saved');
    eq(await p.evaluate(() => document.querySelectorAll('.hui-pulse').length), 1, 'only that one item pulses');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the fifth prayer gets the calm line in the undo toast, in #live and a check mark; clearing one removes it quietly', async () => {
    const p = await mk();
    await logPrayer(p, 'asr', 'ontime'); await settle(p, 500);
    eq(await p.evaluate(() => document.querySelectorAll('#hero .hui-check').length), 0, 'no check mark at three of five');
    await logPrayer(p, 'maghrib', 'late'); await settle(p, 500);
    await logPrayer(p, 'isha', 'missed'); await settle(p, 800);
    await p.evaluate(() => closeSheet()); await settle(p, 400);        /* a missed prayer asks about qada first */
    ok(!(await p.evaluate(() => document.getElementById('toast').textContent)).includes(PRAY_AR), 'a missed fifth prayer does not complete the day');
    eq(await p.evaluate(() => document.querySelectorAll('#hero .hui-check').length), 0, 'and shows no check mark');
    await logPrayer(p, 'isha', 'ontime'); await settle(p, 800);
    const t = await p.evaluate(() => ({ toast: document.getElementById('toast').textContent, undo: !!document.querySelector('#toast [data-act="hui-undo"]'), live: document.getElementById('live').textContent,
      mark: document.querySelectorAll('#hero .hero-k .hui-check').length, draw: !!document.querySelector('#hero .hui-check.hui-draw') }));
    ok(t.toast.startsWith(PRAY_AR), 'the toast starts with the line: ' + t.toast);
    ok(t.undo, 'and keeps its Undo button'); eq(t.live, PRAY_AR, '#live holds the line');
    eq(t.mark, 1, 'one check mark beside the hero heading'); ok(t.draw, 'and it draws itself after the tap');
    await p.evaluate(() => { document.getElementById('live').textContent = ''; });
    await logPrayer(p, 'isha', 'ontime'); await settle(p, 800);       /* the same status again clears it */
    eq(await saved(p, 'isha'), null, 'isha cleared');
    eq(await p.evaluate(() => document.querySelectorAll('.hui-check').length), 0, 'the check mark is gone');
    ok(!(await p.evaluate(() => document.getElementById('toast').textContent)).includes(PRAY_AR), 'no new line in the toast');
    eq(await p.evaluate(() => document.getElementById('live').textContent), '', 'nor in #live');
    await p.click('[data-act="hui-undo"]'); await settle(p, 800);       /* Undo brings it back from the data, with no line */
    eq(await saved(p, 'isha'), 'ontime', 'Undo restored isha');
    eq(await p.evaluate(() => [document.querySelectorAll('#hero .hui-check').length, document.querySelectorAll('.hui-check.hui-draw').length]), [1, 0], 'the check mark is back, without the drawing');
    eq(await p.evaluate(() => document.getElementById('live').textContent), '', 'and no line');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the top 3 line comes when the third one is done (the card lives on Work)', async () => {
    const p = await mk({ route: 'work' });
    await p.click('[data-act="top3-done"][data-i="1"]'); await settle(p, 500);
    eq(await p.evaluate(() => document.querySelectorAll('#priorities .hui-check').length), 0, 'two of three: no mark');
    await p.click('[data-act="top3-done"][data-i="2"]'); await settle(p, 800);
    const t = await p.evaluate(() => ({ toast: document.getElementById('toast').textContent, live: document.getElementById('live').textContent, mark: document.querySelectorAll('#priorities > h2 .hui-check').length }));
    ok(t.toast.startsWith('خلّصت أهم ٣ حاجات النهارده'), 'the line leads the toast: ' + t.toast);
    eq(t.live, 'خلّصت أهم ٣ حاجات النهارده'); eq(t.mark, 1, 'check mark beside «أهم 3 حاجات»');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a progress bar grows from its old width and ends exactly on what render() drew', async () => {
    const p = await mk();
    const sel = '.bar[aria-label="الصلوات"] > i';
    const w0 = await p.evaluate(s => document.querySelector(s).style.width, sel);
    await logPrayer(p, 'asr', 'ontime'); await p.waitForTimeout(60);
    const mid = await p.evaluate(s => { const i = document.querySelector(s); return { tr: i.style.transition, anims: i.getAnimations().map(a => a.transitionProperty) }; }, sel);
    ok(mid.anims.includes('width'), 'a width transition runs: ' + JSON.stringify(mid));
    await p.waitForTimeout(600);
    const end = await p.evaluate(s => { const i = document.querySelector(s); return { w: i.style.width, tr: i.style.transition }; }, sel);
    await p.evaluate(() => render());
    const drawn = await p.evaluate(s => document.querySelector(s).style.width, sel);
    ok(end.w !== w0, `the bar changed (${w0} -> ${end.w})`); eq(end.w, drawn, 'the final width is what render() draws'); eq(end.tr, '', 'the inline transition is cleared');
    eq(p.errs, []); await p.ctx.close(); });

  await test('finishing an Adhkar chapter says «خلّصت <chapter>» and marks it; each tap pulses its card', async () => {
    const p = await mk({ route: 'adhkar' });
    await p.waitForFunction(() => typeof DATA !== 'undefined' && DATA.adhkar, null, { timeout: 15000 });
    const ci = await p.evaluate(() => { const c = DATA.adhkar.cats; let best = 0, n = 1e9; c.forEach((x, i) => { const s = x.i.reduce((a, it) => a + it.n, 0); if (s < n){ n = s; best = i; } }); return best; });
    await p.evaluate(i => { state.duaCat = i; render(); }, ci); await settle(p, 500);
    const name = await p.evaluate(i => DATA.adhkar.cats[i].c, ci);
    const plan = await p.evaluate(i => DATA.adhkar.cats[i].i.map((it, j) => [j, it.n]), ci);
    let first = true;
    for (const [j, n] of plan) for (let c = 0; c < n; c++){
      await p.click(`[data-act="dhikr"][data-k="${ci}-${j}"] .tx`); await p.waitForTimeout(40);
      if (first){ ok(await p.evaluate(s => document.querySelector(s).classList.contains('hui-pulse'), `[data-act="dhikr"][data-k="${ci}-${j}"]`), 'the tapped dhikr pulses'); first = false; }
    }
    await settle(p, 400);
    const t = await p.evaluate(() => ({ toast: document.getElementById('toast').textContent, live: document.getElementById('live').textContent, mark: document.querySelectorAll('.hui-check[data-k="adhkar"]').length }));
    eq(t.toast, 'خلّصت ' + name); eq(t.live, 'خلّصت ' + name); eq(t.mark, 1, 'the chapter heading has its check mark');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the Mushaf, its tools sheet and an ayah panel stay still: no animation, no hui-* class, no press transition', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light', serviceWorkers: 'block', reducedMotion: 'no-preference' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('hayati-mmode', 'page'); localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    await p.goto(url + '#mushaf'); await settle(p);
    await p.waitForFunction(() => { const f = document.querySelector('.mp-frame'); return f && /\b(ok|err)\b/.test(f.className); }, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(600);
    const still = () => p.evaluate(() => ({ anims: document.getAnimations().map(a => a.animationName || a.transitionProperty), hui: document.querySelectorAll('[class*="hui-"]').length,
      press: [...document.querySelectorAll('#main .iconbtn, #main .stepper button, #sheet-bg .iconbtn, #sheet-bg .stepper button')].filter(e => /transform/.test(getComputedStyle(e).transitionProperty)).length }));
    eq(await still(), { anims: [], hui: 0, press: 0 }, 'the page');
    await p.click('[data-act="m-tools"]'); await p.waitForTimeout(700);
    ok(await p.evaluate(() => !!document.querySelector('#sheet-bg .msheet')), 'the tools sheet is open');
    eq(await still(), { anims: [], hui: 0, press: 0 }, 'the tools sheet');
    await p.evaluate(() => closeSheet()); await p.waitForTimeout(400);
    await p.evaluate(() => { if (state.mChrome === false) setMChrome(true); openAyaSheet(2, 255, 'tafsir', 'page'); }); await p.waitForTimeout(900);
    ok(await p.evaluate(() => !!document.querySelector('#sheet-bg .asheet')), 'the ayah panel is open');
    eq(await still(), { anims: [], hui: 0, press: 0 }, 'the ayah panel');
    eq(errs, []); await ctx.close(); });

  await test('Insights stays as it was: its period step buttons get no press motion or overlay', async () => {
    const F = require('../fixtures/insights.js');
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block', reducedMotion: 'no-preference' });
    await ctx.clock.setFixedTime(new Date('2026-12-07T15:30:00Z'));
    await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) { localStorage.setItem('hayati-v1', d); localStorage.setItem('hayati-insights', JSON.stringify({ worship: { mode: 'insights' } })); } }, JSON.stringify(F.rich('2026-12-07')));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '#prayers'); await settle(p, 1500);
    const b = await p.waitForSelector('.ix-step .iconbtn:not(:disabled)'), bb = await b.boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(200);
    const st = await b.evaluate(e => { const c = getComputedStyle(e); return { tr: /transform/.test(c.transitionProperty), tf: c.transform, bg: c.backgroundImage }; });
    await p.mouse.up();
    eq(st, { tr: false, tf: 'none', bg: 'none' }, 'a pressed step button looks as before');
    eq(errs, []); await ctx.close(); });

  await test('reduced motion: the same taps save the same records and nothing animates', async () => {
    const p = await mk({ reduce: true });
    await logPrayer(p, 'asr', 'ontime'); await p.waitForTimeout(60);
    eq(await p.evaluate(() => document.getAnimations().length), 0, 'no animation right after the tap');
    eq(await p.evaluate(() => document.querySelector('.bar[aria-label="الصلوات"] > i').style.transition), '', 'no inline bar transition');
    eq(await saved(p, 'asr'), 'ontime', 'saved');
    await logPrayer(p, 'maghrib', 'ontime'); await settle(p, 400); await logPrayer(p, 'isha', 'ontime'); await p.waitForTimeout(60);
    eq(await p.evaluate(() => document.getAnimations().length), 0, 'still none when the day completes');
    eq(await p.evaluate(() => document.querySelectorAll('#hero .hui-check').length), 1, 'the check mark just appears');
    ok((await p.evaluate(() => document.getElementById('toast').textContent)).startsWith(PRAY_AR), 'and the line is there');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\nmotion: ${s.pass} passed, ${s.fail} failed`);
  await browser.close(); server.close(); if (s.fail) process.exit(1);
})();
