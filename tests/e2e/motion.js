// Motion (owner, 12 Dec 2026): the changed item pulses, bars grow from the old width to what render() drew, a completing tap
// gets a calm line and a check mark, and none of it touches the Mushaf or runs under reduced motion. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const T = '2026-12-05T13:10:00Z', K = '2026-12-05';
const PRAY_AR = 'الحمد لله، الصلوات الخمس متسجلة النهارده';
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: !!opts.touch, timezoneId: 'Africa/Cairo', colorScheme: 'light', serviceWorkers: 'block', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(opts.at || T));
    if (opts.hang) await ctx.route(opts.hang, () => {});      /* a request that never answers keeps its loading line on screen */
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
    eq(t.toast.replace('تراجع', '').trim(), PRAY_AR, 'the line alone, not «line · item»'); ok(!t.toast.includes(' · '), 'no « · » in it');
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
    eq(await p.evaluate(() => { closeSheet(); return document.querySelectorAll('.hui-ghost').length; }), 0, 'closing the tools sheet leaves no ghost');
    await p.waitForTimeout(400);
    await p.evaluate(() => { if (state.mChrome === false) setMChrome(true); openAyaSheet(2, 255, 'tafsir', 'page'); }); await p.waitForTimeout(900);
    ok(await p.evaluate(() => !!document.querySelector('#sheet-bg .asheet')), 'the ayah panel is open');
    eq(await still(), { anims: [], hui: 0, press: 0 }, 'the ayah panel');
    eq(await p.evaluate(() => { closeSheet(); return document.querySelectorAll('.hui-ghost').length; }), 0, 'closing the ayah panel leaves no ghost');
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

  /* round two */
  await test('the toast rises in, and its hidden flag flips at the same moment as before', async () => {
    const p = await mk();
    eq(await p.evaluate(() => { toast('x'); return document.getElementById('toast').getAnimations().map(a => a.animationName); }), ['hui-toast-in'], 'it animates in');
    await settle(p, 400);
    await p.evaluate(() => HUI.toastUndo('y', null, 200)); await p.waitForTimeout(260);
    eq(await p.evaluate(() => document.getElementById('toast').hidden), true, 'toastUndo still hides it on its own timer');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a closing record sheet: the real sheet closes and focus returns at once, an empty ghost slides down and is gone', async () => {
    const p = await mk();
    const r = await p.evaluate(() => {
      const b = document.querySelector('[data-act="prayer-open"]'); b.focus(); openRecord('task');
      const opened = document.getElementById('sheet-bg').classList.contains('open');
      closeSheet();
      const g = document.querySelector('.hui-ghost');
      return { opened, open: document.getElementById('sheet-bg').classList.contains('open'), focus: document.activeElement === b, ghost: !!g,
        text: g ? g.textContent : null, ids: g ? g.querySelectorAll('[id]').length + (g.id ? 1 : 0) : null, acts: g ? g.querySelectorAll('[data-act]').length : null,
        cls: g ? [...g.querySelectorAll('*')].map(e => e.className) : null, hidden: g ? g.getAttribute('aria-hidden') : null, inert: g ? g.inert : null,
        anims: g ? g.getAnimations({ subtree: true }).map(a => a.animationName).sort() : null };
    });
    eq(r, { opened: true, open: false, focus: true, ghost: true, text: '', ids: 0, acts: 0, cls: ['hui-ghost-panel'], hidden: 'true', inert: true, anims: ['hui-fade-out', 'hui-sheet-out'] });
    eq(await p.evaluate(() => document.querySelectorAll('.sheet, .sheet-bg.open').length), 0, 'nothing that looks for the sheet finds it');
    await p.waitForTimeout(300);
    eq(await p.evaluate(() => document.querySelectorAll('.hui-ghost').length), 0, 'the ghost is gone after 300 ms');
    eq(p.errs, []); await p.ctx.close(); });

  const npCheck = () => { const i = document.querySelector('#np-in + .hui-np > i'); if (!i) return null;
    const np = nextPrayer(), k = todayKey(), t = prayerTimes(k), j = PRAYERS.findIndex(x => x.k === np.p.k);
    const prev = np.day !== k ? t.isha : j ? t[PRAYERS[j - 1].k] : prayerTimes(addDays(k, -1)).isha;
    return { w: parseFloat(i.style.width), want: (Date.now() - prev) / (np.at - prev) * 100, next: np.p.k, tomorrow: np.day !== k, prevIsIsha: +prev === +t.isha,
      aria: i.parentElement.getAttribute('aria-hidden') }; };
  await test('the next-prayer line: between Dhuhr and Asr it is part full and matches the share of the wait that has passed', async () => {
    const p = await mk({ at: '2026-12-05T11:00:00Z' });            /* 13:00 in Cairo */
    const r = await p.evaluate(npCheck);
    eq([r.next, r.tomorrow, r.aria], ['asr', false, 'true'], 'it counts down to Asr');
    ok(r.w > 0 && r.w < 100, 'part full: ' + r.w); ok(Math.abs(r.w - r.want) < 0.05, `width ${r.w} matches ${r.want}`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('the next-prayer line: after Isha it measures from Isha to tomorrow\'s Fajr', async () => {
    const p = await mk({ at: '2026-12-05T19:00:00Z' });            /* 21:00 in Cairo */
    const r = await p.evaluate(npCheck);
    eq([r.next, r.tomorrow, r.prevIsIsha], ['fajr', true, true]);
    ok(r.w > 0 && r.w < 100 && Math.abs(r.w - r.want) < 0.05, `width ${r.w} matches ${r.want}`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('a loading line breathes; the Mushaf loading line does not get the class', async () => {
    const p = await mk({ route: 'hadith', hang: '**/hadith.json' });
    const r = await p.evaluate(() => { const e = document.querySelector('#main .empty.loading'); return e && { anims: document.getAnimations().filter(a => a.animationName === 'hui-breathe').length }; });
    ok(r, 'the hadith loading line has .empty.loading'); eq(r && r.anims, 1, 'and its dot breathes');
    eq(await p.evaluate(() => [/\bloading\b/.test(loadingCard('quran')), /\bloading\b/.test(loadingCard('adhkar'))]), [false, true], 'Loading the mushaf has no loading class');
    eq(p.errs, []); await p.ctx.close();
    const e = await mk({ route: 'item/motion-test-item', hang: '**/content/manifest.json' });   /* an Explore item while the content is still loading */
    eq(await e.evaluate(() => [state.view, !!document.querySelector('#main .empty.loading'), document.getAnimations().filter(a => a.animationName === 'hui-breathe').length]), ['explore', true, 1], 'the Explore loading line breathes');
    eq(e.errs, []); await e.ctx.close(); });

  await test('reduced motion: none of the four animate and everything behaves the same', async () => {
    const p = await mk({ reduce: true, route: 'today', at: '2026-12-05T11:00:00Z' });
    const r = await p.evaluate(() => {
      toast('x'); const b = document.querySelector('[data-act="prayer-open"]'); b.focus(); openRecord('task'); closeSheet();
      return { anims: document.getAnimations().length, ghost: document.querySelectorAll('.hui-ghost').length, focus: document.activeElement === b,
        open: document.getElementById('sheet-bg').classList.contains('open'), np: !!document.querySelector('#np-in + .hui-np > i[style*="width"]'),
        tr: getComputedStyle(document.querySelector('.hui-np > i')).transitionDuration };
    });
    eq(r, { anims: 0, ghost: 0, focus: true, open: false, np: true, tr: '0s' });
    eq(p.errs, []); await p.ctx.close();
    for (const [route, hang] of [['hadith', '**/hadith.json'], ['item/motion-test-item', '**/content/manifest.json']]) {
      const q = await mk({ reduce: true, route, hang });
      eq(await q.evaluate(() => [!!document.querySelector('#main .empty.loading'), document.getAnimations().length]), [true, 0], `#${route}: a loading line is there and stays still`);
      eq(q.errs, []); await q.ctx.close(); } });

  /* the toast is a bar: wide, wrapped inside, Undo on the same row */
  const toastBox = p => p.evaluate(() => {
    const t = document.getElementById('toast'), n = [...t.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()), r = document.createRange();
    r.selectNodeContents(n); const tops = [];
    [...r.getClientRects()].forEach(c => { if (!tops.some(y => Math.abs(y - c.top) < 8)) tops.push(c.top); });
    const b = t.querySelector('.toast-undo'), bb = b && b.getBoundingClientRect(), tb = t.getBoundingClientRect();
    return { w: tb.width, lines: tops.length, undoInside: !b || (bb.top >= tb.top && bb.bottom <= tb.bottom + 1) };
  });
  await test('a long toast is a wide bar of at most two lines at 390 and 320 wide, with Undo inside it', async () => {
    const p = await mk();
    for (const w of [390, 320]) {
      await p.setViewportSize({ width: w, height: 844 }); await settle(p, 200);
      await p.evaluate(l => HUI.toastUndo(l, () => true), PRAY_AR); await p.waitForTimeout(400);
      const a = await toastBox(p);
      ok(a.w >= 280, `${w}: with Undo it is ${a.w}px wide`); ok(a.lines <= 2, `${w}: ${a.lines} lines`); ok(a.undoInside, `${w}: Undo sits inside the bar`);
      await p.evaluate(l => toast(l + ' · الظهر · في وقتها'), PRAY_AR); await p.waitForTimeout(400);
      const b = await toastBox(p);
      ok(b.w >= 280, `${w}: a plain long message is ${b.w}px wide`); ok(b.lines <= 2, `${w}: ${b.lines} lines`);
    }
    eq(p.errs, []); await p.ctx.close(); });

  await test('an Undo toast hides after about 5 s, and stays while the pointer is over it or Undo has focus', async () => {
    const p = await mk();
    const up = () => p.evaluate(() => !document.getElementById('toast').hidden);
    await p.mouse.move(5, 5);
    await p.evaluate(() => HUI.toastUndo('رسالة', () => true));
    await p.waitForTimeout(4500); eq(await up(), true, 'still up at 4.5 s');
    await p.waitForTimeout(900); eq(await up(), false, 'hidden by 5.4 s');
    await p.evaluate(() => HUI.toastUndo('رسالة', () => true)); await p.hover('#toast');
    await p.waitForTimeout(6000); eq(await up(), true, 'held while hovered (6 s)');
    await p.mouse.move(5, 5); await p.waitForTimeout(4500); eq(await up(), true, 'the time starts again when the pointer leaves');
    await p.waitForTimeout(900); eq(await up(), false, 'and it hides 5 s after leaving');
    await p.evaluate(() => { HUI.toastUndo('رسالة', () => true); document.querySelector('#toast .toast-undo').focus(); });
    await p.waitForTimeout(6000); eq(await up(), true, 'held while Undo has focus (6 s)');
    await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(5400); eq(await up(), false, 'hidden 5 s after focus leaves');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the record sheet\'s save message with Undo also hides after about 5 s', async () => {
    const p = await mk();
    await p.evaluate(() => { lastChange = { synthetic: true }; recDone('task', 'اتضافت'); });   /* recDone only needs a pending change to offer Undo */
    ok(await p.evaluate(() => !!document.querySelector('#toast [data-act="rec-undo"]')), 'it offers Undo');
    await p.waitForTimeout(4500); eq(await p.evaluate(() => document.getElementById('toast').hidden), false, 'still up at 4.5 s');
    await p.waitForTimeout(900); eq(await p.evaluate(() => document.getElementById('toast').hidden), true, 'hidden by 5.4 s');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a tap on an Undo toast\'s text does not hold it: it still hides after about 5 s', async () => {
    const p = await mk({ touch: true });
    await p.evaluate(l => HUI.toastUndo(l, () => true), PRAY_AR); await p.waitForTimeout(300);
    const c = await p.evaluate(() => { const n = [...document.getElementById('toast').childNodes].find(x => x.nodeType === 3 && x.textContent.trim()), r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await p.touchscreen.tap(c.x, c.y);
    await p.waitForTimeout(5400); eq(await p.evaluate(() => document.getElementById('toast').hidden), true, 'hidden about 5 s after the tap');
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\nmotion: ${s.pass} passed, ${s.fail} failed`);
  await browser.close(); server.close(); if (s.fail) process.exit(1);
})();
