// The looks (css/looks.css): البلكونة is the first one, Settings chooses between the three and the old look, and #look/<id> and #look/off do too. The Mushaf keeps its own colours, no page overflows, and the text has enough contrast.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, ok, eq, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const css = fs.readFileSync(path.join(__dirname, '../../css/looks.css'), 'utf8');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TOKENS = [...new Set([...css.matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]))].filter(t => !['--heading', '--sky', '--scene', '--home', '--wall', '--wall2', '--wood', '--wood2', '--frame'].includes(t) && !/^--(bar|k\d|kt|q-)/.test(t)); // the ones the app had before the looks
const PAGES = ['today', 'explore', 'prayers', 'quran', 'adhkar', 'hadith', 'games', 'library', 'gym', 'people', 'reflect', 'life', 'settings', 'personalize'];
(async () => {
  const browser = await launch({ look: true }); const { server, url } = await serve();
  const mk = async ({ settings = {}, scheme = 'light', hash = '#settings', width = 390, at = '12:30' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(`2026-12-05T${at}:00+02:00`)); // the look changes with the hour
    const d = populated('2026-12-05'); Object.assign(d.settings, { look: 'off' }, settings);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    await ctx.addInitScript(() => { let down, y; const top = e => Math.round(e.getBoundingClientRect().top * 10) / 10, name = e => e && (e.closest('[data-act],summary') || e).outerHTML.slice(0, 24);
      addEventListener('pointerdown', e => { down = e.target; y = top(down); const n = document.getAnimations().length; window.__tap = name(down) + ' pressed' + (n ? ` during ${n} animations` : ''); }, true); addEventListener('pointerup', () => { if (down && !down.isConnected) window.__tap += ', replaced before release'; else if (down && top(down) !== y) window.__tap += `, moved ${Math.round((top(down) - y) * 10) / 10} px before release`; }, true); addEventListener('click', e => { window.__tap += ', click on ' + (e.target === down ? 'it' : name(e.target)); }, true); });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx;
    p.fonts = new Set(); p.on('request', r => { const m = r.url().match(/PlaypenSansArabic-700-(\w+)/); if (m) p.fonts.add(m[1]); });
    await p.goto(url + hash); await p.waitForTimeout(1000); return p;
  };
  /* a tap that stops says which one, why, and what became of the tap before it, on a line of its own: tools/test-all.mjs keeps 200 characters
     of each FAIL line and nothing else once a retry passes. It waits for the page to settle and for
     a card that is opening (heroGrow, js/today.js, 340 ms) to finish: a button that moves between press and release loses the tap. */
  const tap = async (p, s) => { await settle(p); await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.playState === 'running' && Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished.catch(() => {})))); const before = await p.evaluate(() => window.__tap || 'none');
    try { await p.click(s, { timeout: 15000 }); } catch (e) { const why = e.message.replace(/\x1b\[\d+m/g, '').split('\n').map(x => x.trim().replace(/^- /, '')).filter(x => /intercepts|waiting for|detached|not visible|not stable|not enabled|outside/.test(x));
      console.log(`FAIL tap ${s.slice(0, 50)}: ${[...new Set(why)].slice(-2).join('; ').slice(0, 40)}; before: ${before}`); throw new Error('a tap stopped, see its own line'); } };
  const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(500); };
  const now = p => p.evaluate(() => ({ look: document.documentElement.dataset.look || '', theme: document.documentElement.dataset.theme || '',
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), hash: location.hash }));
  const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).settings);

  await test('#look/balcony puts the look on, keeps every other setting and stays after a reload; #look/off takes it off', async () => {
    const p = await mk({ hash: '#look/balcony' });
    eq(await now(p), { look: 'balcony', theme: '', accent: '#B3125E', hash: '#settings' });
    const s = await stored(p); eq([s.look, s.quranGoal, s.gymGoal, s.setupDone], ['balcony', 4, 4, true]);
    await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body);
    eq(await p.evaluate(() => document.documentElement.dataset.look), 'balcony'); // before the app's scripts have run
    await p.waitForTimeout(1000); eq((await now(p)).look, 'balcony');
    await go(p, '#look/off'); await p.waitForTimeout(500);
    eq(await now(p), { look: '', theme: '', accent: '#173C43', hash: '#settings' });
    eq((await stored(p)).look, 'off'); eq(await p.evaluate(() => localStorage.getItem('hayati-look')), 'off');
    await go(p, '#look/verbs'); eq([(await now(p)).look, (await stored(p)).look], ['verbs', 'verbs']); await go(p, '#look/off');
    eq(p.errs, []); await p.ctx.close(); });

  await test('With no choice البلكونة is the look, from the first paint; Settings lists the three looks and the old one, and an unknown look counts as no choice', async () => {
    for (const look of [undefined, null, 'constructor', 'radio']){
      const p = await mk({ settings: { look } }); eq((await now(p)).look, 'balcony');
      eq(await p.$$eval('[data-act="look-set"]', bs => bs.map(b => [b.dataset.v, b.getAttribute('aria-pressed')])), [['balcony', 'true'], ['verbs', 'false'], ['sitting', 'false'], ['off', 'false']]);
      eq(await p.locator('[data-act="prayer-pos"]').count(), 0, 'the prayer card has its own place in a look'); eq(p.errs, []); await p.ctx.close(); }
    const p = await mk({ settings: { look: undefined } }); await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body); eq(await p.evaluate(() => document.documentElement.dataset.look), 'balcony');
    await p.waitForTimeout(1000); await tap(p, '[data-act="look-set"][data-v="off"]'); await p.waitForTimeout(300); eq((await now(p)).look, ''); eq(await p.locator('[data-act="prayer-pos"]').count(), 2);
    await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body); eq(await p.evaluate(() => document.documentElement.dataset.look || ''), '', 'the old look does not flash the new one'); await p.waitForTimeout(1000); eq((await now(p)).look, '');
    await tap(p, '[data-act="look-set"][data-v="balcony"]'); await p.waitForTimeout(300); eq((await now(p)).look, 'balcony'); eq(p.errs, []); await p.ctx.close(); });

  await test('Settings switches between all four and the choice stays after a reload, in Arabic and English, day and night; no other setting changes', async () => {
    for (const lang of ['ar', 'en']) for (const scheme of ['light', 'dark']){ const p = await mk({ settings: { look: undefined, lang }, scheme, width: 360 }), rest = async () => { const s = await stored(p); delete s.look; return s; }, was = await rest();
      for (const look of ['verbs', 'sitting', 'off', 'balcony']){ const want = look === 'off' ? '' : look; await tap(p, `[data-act="look-set"][data-v="${look}"]`); await p.waitForTimeout(200); eq([lang, scheme, (await now(p)).look, (await stored(p)).look], [lang, scheme, want, look]);
        await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.body); eq(await p.evaluate(() => document.documentElement.dataset.look || ''), want, 'from the first paint'); await p.waitForSelector('[data-act="look-set"]'); await p.waitForTimeout(500);
        eq(await p.evaluate(() => [document.documentElement.dataset.look || '', document.querySelector('[data-act="look-set"][aria-pressed="true"]').dataset.v, document.documentElement.lang, document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('[data-act="look-set"]')].every(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().height < 60)]), [want, look, lang, true, true]); }
      eq(await rest(), was); eq(p.errs, []); await p.ctx.close(); } });
  await test('The look follows the device at night; a fixed light or dark and the night button keep the look', async () => {
    const p = await mk({ settings: { look: 'balcony' }, scheme: 'dark' });
    eq((await now(p)).accent, '#FFB84D');
    await p.click('[data-act="app-look"][data-v="light"]'); await p.waitForTimeout(300);
    eq(await now(p), { look: 'balcony', theme: 'light', accent: '#B3125E', hash: '#settings' });
    await p.evaluate(() => ACT['m-night']()); await p.waitForTimeout(300);
    eq(await now(p), { look: 'balcony', theme: 'dark', accent: '#FFB84D', hash: '#settings' });
    eq(p.errs, []); await p.ctx.close(); });

  await test('The Mushaf page and its sheets have the same colours with and without the look, day and night', async () => {
    for (const [look, scheme] of [['balcony', 'light'], ['balcony', 'dark'], ['verbs', 'light'], ['verbs', 'dark'], ['sitting', 'light'], ['sitting', 'dark']]){
      const p = await mk({ hash: '#mushaf', scheme, settings: { look: 'off', ...(scheme === 'dark' ? { theme: 'dark' } : {}) } });
      const read = () => p.evaluate(ts => { const out = {}; for (const [k, el] of [['page', document.getElementById('main')], ['sheet', document.querySelector('.sheet.asheet')]]){
        const c = getComputedStyle(el); out[k] = [...ts.map(t => c.getPropertyValue(t).trim()), c.fontFamily, c.color]; } return out; }, TOKENS);
      const pressed = () => p.evaluate(() => { document.body.classList.add('m-full'); return ['[data-act="m-night"]', '[data-act="m-mark"]', '.mpaper-aya'].map(a => { const b = document.querySelector('#mpaper ' + a); if (b.dataset.act) b.setAttribute('aria-pressed', 'true'); const c = getComputedStyle(b); return [c.backgroundColor, c.color]; }); });
      const light = [['rgb(243, 230, 201)', 'rgb(74, 53, 16)'], ['rgb(243, 230, 201)', 'rgb(58, 42, 12)'], ['rgb(243, 230, 201)', 'rgb(74, 53, 16)']];
      await p.evaluate(() => { state.selAya = [1, 1]; render(); });
      eq(await pressed(), light, 'in the old look a pressed button and the linked ayah\'s name are light under their dark ink, at night too');
      await p.evaluate(() => openAyaSheet(1, 1, 'play')); await p.waitForSelector('.sheet.asheet'); const before = await read();
      eq(await p.evaluate(() => ['.asheet-chip[aria-selected="true"]', '.asheet-pbtn'].map(s => { const c = getComputedStyle(document.querySelector(s)); return [c.backgroundColor, c.color]; })), Array(2).fill(scheme === 'dark' ? ['rgb(70, 195, 166)', 'rgb(6, 35, 28)'] : ['rgb(15, 101, 82)', 'rgb(255, 255, 255)']), 'the picked tab and the listen button are dark on the light green at night');
      await p.evaluate(l => { document.documentElement.dataset.look = l; }, look); eq(await read(), before);
      eq(await pressed(), light, 'and in a look');
      await p.ctx.close(); } });

  await test('The Hijri date reads day, month, year from the right, in English too', async () => {
    for (const [look, lang] of [['off', 'ar'], ['off', 'en'], ['balcony', 'en'], ['verbs', 'en'], ['sitting', 'en']]){
      const p = await mk({ settings: { look, lang }, hash: '#today' });
      eq([look, lang, await p.evaluate(() => { const t = document.querySelector('#main .daybar .hijri').firstChild, x = re => { const m = t.data.match(re), r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); return r.getBoundingClientRect(); };
        return [document.documentElement.lang, x(/^\d+/).left > x(/\d{4}/).right]; })], [look, lang, [lang, true]]); await p.ctx.close(); } });

  await test('An Arabic page loads only the Arabic heading font; English loads the Latin one', async () => {
    for (const [lang, want] of [['ar', ['arabic']], ['en', ['latin']]]){
      const p = await mk({ settings: { look: 'balcony', lang }, hash: '#prayers' });
      for (let i = 0; i < 40 && !p.fonts.has(want[0]); i++) await p.waitForTimeout(250); // the fonts start 1.5 s after the page has loaded
      await p.waitForTimeout(500); eq([...p.fonts].filter(x => x === want[0] || lang === 'ar'), want); await p.ctx.close(); } });

  await test('On a phone every titled page opens on the Nile without the wordmark; Today and the Mushaf keep their header; the language is in Settings', async () => {
    for (const [scheme, file, sky] of [['light', 'day', 'rgb(255, 202, 133)'], ['dark', 'night', 'rgb(13, 18, 51)']]){
      const p = await mk({ settings: { look: 'balcony' }, scheme, hash: '#today' });
      const read = () => p.evaluate(() => { const t = document.querySelector(':is(#main > .daybar, #main > .ex-head, #main > .g-wrap > .daybar):first-child'), h = document.querySelector('header.top'), r = t && t.getBoundingClientRect();
        return { art: t ? (getComputedStyle(t).backgroundImage.match(/look-balcony-\w+/) || [''])[0] : '', full: !!r && r.left === 0 && r.top === 0 && r.width === document.documentElement.clientWidth, header: h.offsetHeight > 0,
          bar: document.querySelector('meta[name="theme-color"]').content, hdr: getComputedStyle(document.documentElement).getPropertyValue('--hdr') === h.offsetHeight + 'px' }; });
      const wrong = [];
      for (const r of PAGES.filter(x => x !== 'today')){ await go(p, '#' + r); const got = await read(); if (JSON.stringify(got) !== JSON.stringify({ art: 'look-balcony-' + file, full: true, header: false, bar: sky, hdr: true })) wrong.push([r, got]); }
      eq(wrong, []);
      for (const r of ['today', 'mushaf']){ await go(p, '#' + r); await p.evaluate(() => document.body.classList.remove('m-full')); /* the Mushaf hides the header itself */ const x = await read(); eq([r, x.art, x.header, x.bar === sky], [r, '', true, false]); }
      await go(p, '#settings'); ok(await p.locator('#main [data-act="lang"]').isVisible(), 'the language is in Settings');
      ok(!(await p.locator('#langbtn').isVisible()), 'and not in the header'); eq(p.errs, []); await p.ctx.close(); }
    for (const width of [430, 500, 700]){ const p = await mk({ settings: { look: 'balcony', lang: 'en' }, width }); // the moon and the minarets are drawn up to a fifth of the width
      for (const r of ['settings', 'life', 'explore']){ await go(p, '#' + r); eq([width, r, await p.evaluate(() => { const h = document.querySelector('#main > :is(.daybar, .ex-head)'), b = h.getBoundingClientRect(); return Math.max(...[...h.children].map(x => x.getBoundingClientRect().bottom)) <= b.bottom - b.width * .198; })], [width, r, true]); }
      await p.ctx.close(); }
    const p = await mk({}); eq(await p.evaluate(() => [document.querySelector('header.top').offsetHeight > 0, getComputedStyle(document.querySelector('#main > .daybar')).backgroundImage, document.querySelector('meta[name="theme-color"]').content]), [true, 'none', '#173C43']);
    await p.ctx.close(); });

  await test('A link, Back and the bottom bar each move the page their own way, a redraw does not, and nothing moves without the look or with reduced motion', async () => {
    const cls = p => p.evaluate(() => document.getElementById('main').className.split(' ').filter(c => c.startsWith('look-')).join());
    const p = await mk({ settings: { look: 'balcony' }, hash: '#life' }); eq(await cls(p), '');
    await go(p, '#settings'); eq(await cls(p), 'look-go');
    await p.evaluate(() => { window.__n = 0; document.getElementById('main').addEventListener('animationstart', e => { if (e.target.id === 'main') window.__n++; }); render(); }); await p.waitForTimeout(400); eq(await p.evaluate(() => window.__n), 0);
    await p.goBack(); await p.waitForTimeout(500); eq(await cls(p), 'look-back');
    await p.click('#bnav [data-id="worship"]'); await p.waitForTimeout(500); eq(await cls(p), 'look-tab');
    eq(await p.evaluate(() => getComputedStyle(document.getElementById('main')).transform), 'none');
    await p.emulateMedia({ reducedMotion: 'reduce' }); eq(await p.evaluate(() => getComputedStyle(document.getElementById('main')).animationName), 'none'); await p.ctx.close();
    const q = await mk({}); await go(q, '#life'); eq(await cls(q), ''); await q.ctx.close(); });

  await test('The drawings follow the prayer times; after Isha the page is dark, a fixed light stays light and a dark phone stays night', async () => {
    for (const [at, theme, scheme, want] of [['05:45', null, 'light', 'dawn'], ['12:30', null, 'light', 'noon'], ['15:45', null, 'light', 'sunset'], ['19:30', null, 'light', 'night'], ['03:00', null, 'light', 'night'], ['19:30', 'light', 'light', 'noon'], ['12:30', null, 'dark', 'night'], ['12:30', 'dark', 'light', 'night']]){
      const p = await mk({ settings: { look: 'balcony', theme }, scheme, at, hash: '#today' });
      const got = await p.evaluate(() => [(getComputedStyle(document.querySelector('.balcony-art')).backgroundImage.match(/look-balcony-home-(\w+)/) || [])[1], getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()]);
      eq([at, theme, scheme, ...got], [at, theme, scheme, want, want === 'night' ? '#FFEEDE' : '#3B2140']);
      await go(p, '#life'); eq(await p.evaluate(() => getComputedStyle(document.querySelector('#main > .daybar')).backgroundImage.match(/look-balcony-(\w+)/)[1]), want === 'noon' ? 'day' : want);
      eq((await stored(p)).theme || null, theme); eq(p.errs, []); await p.ctx.close(); }
    const p = await mk({ settings: { look: 'balcony' }, at: '14:00', hash: '#today' }); // the hour turns while the page is open
    await p.ctx.clock.setFixedTime(new Date('2026-12-05T15:45:00+02:00')); await p.evaluate(() => tick()); eq(await p.evaluate(() => document.documentElement.dataset.time), 'sunset'); await p.ctx.close(); });

  await test('Today in the look: each thing on the balcony opens on the table, a prayer can be logged, and nothing Today had is lost', async () => {
    const ids = p => p.evaluate(() => [...document.querySelectorAll('#main section[id], #main [id="motive"], #main .free-quick a')].map(x => x.id || x.getAttribute('href')).filter(Boolean));
    const a = await mk({ hash: '#today' }); await a.waitForTimeout(1500); const had = await ids(a); await a.ctx.close();
    const p = await mk({ settings: { look: 'balcony' }, hash: '#today' }); await p.waitForTimeout(1500);
    const tag = k => tap(p, `.balcony-tag[data-k="${k}"]`).then(() => p.waitForTimeout(300)), has = [];
    eq(await p.evaluate(() => [document.querySelector('.balcony-tag[aria-pressed="true"]').dataset.k, document.querySelectorAll('.balcony-tag').length, document.getElementById('balcony-rest').open]), ['read', await p.evaluate(() => hasVideos() ? 4 : 3), false]);
    const text = JSON.parse(fs.readFileSync(path.join(__dirname, '../../hadith.json'), 'utf8')).h.find(x => x[0] === 1314)[2];
    ok(text.endsWith(await p.textContent('.balcony-table .fc-hadith')), 'the hadith is the dataset text');
    for (const k of ['pray', 'play']){ await tag(k); eq(await p.evaluate(() => document.activeElement.dataset.k), k); eq(await p.locator('[id="g-today"]').count(), k === 'play' ? 1 : had.includes('g-today') ? 1 : 0); has.push(...await ids(p)); }
    eq(had.filter(x => !has.includes(x)), []);
    await tag('pray'); await tap(p, '#hero [data-act="prayers-toggle"]'); await tap(p, '#hero [data-act="prayer-open"][data-p="asr"]'); await tap(p, '#hero [data-act="prayer-set"][data-s="ontime"]'); await p.waitForTimeout(400);
    eq(await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).days['2026-12-05'].prayers.asr), 'ontime');
    await tap(p, '#balcony-rest > summary'); await p.waitForFunction(() => state.balconyRest === true); await p.evaluate(() => render()); ok(await p.locator('#free').isVisible(), 'the row stays open after a redraw');
    ok(!(await p.locator('#langbtn').isVisible()), 'the language is in Settings');
    const hit = q => q.evaluate(() => { scrollTo(0, 0); const at = s => { const e = document.querySelector(s), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e.contains(t); }; return [at('#day-pick'), [...document.querySelectorAll('#banner button')].every(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2)); })]; });
    eq(await hit(p), [true, true], 'a tap on the date reaches it, not the wordmark over the drawing');
    await p.evaluate(() => { state.undo = {label: 'x'}; render(); }); ok(await p.locator('#banner button').count() > 0, 'a banner'); eq(await hit(p), [true, true], 'a banner on the page keeps its buttons'); await p.evaluate(() => { state.undo = null; render(); });
    const first = await mk({ settings: { look: 'balcony' }, width: 360, hash: '#today' }); await first.evaluate(() => { state.days = {}; state.settings.setupDone = false; render(); });
    ok(await first.evaluate(() => { const a = document.getElementById('langbtn').getBoundingClientRect(), b = document.querySelector('.balcony-art .daybar').getBoundingClientRect(); return a.height >= 44 && (a.left >= b.right || a.top >= b.bottom); }), 'a first visit has the language button on Today, clear of the date');
    eq(await hit(first), [true, true]); await tap(first, '#langbtn'); eq(await first.evaluate(() => LANG), 'en'); eq(first.errs, []); await first.ctx.close();
    { const i = await mk({ settings: { look: 'balcony' }, hash: '#today' }); await i.evaluate(() => { state.introReplay = true; render(); }); await tap(i, '[data-act="intro-skip"]'); await i.waitForTimeout(500); ok(await i.evaluate(() => !!document.activeElement.closest('.balcony-table')), 'after the tour the keyboard is on the table'); await i.ctx.close(); }
    /* a fresh start holds only the featured index, which has no clips in it: the tap fetches them */
    const w = await mk({ settings: { look: 'balcony', explore: { interests: ['video', 'islam', 'personal'] } }, hash: '#today' }); await w.waitForSelector('.balcony-tag[data-k="watch"]'); eq(await w.evaluate(() => contentUsable()), false);
    await tap(w, '.balcony-tag[data-k="watch"]'); await w.waitForSelector('.balcony-table [data-act="watch-open"]', { timeout: 15000 });
    eq(await w.evaluate(() => document.querySelector('.balcony-table h2').textContent === exGet(document.querySelector('.balcony-table [data-act="watch-open"]').dataset.id).title), true, 'the clip of the day, by its title'); eq(w.errs, []); await w.ctx.close();
    await p.evaluate(() => { state.day = '2026-12-04'; render(); }); eq(await p.locator('.balcony').count(), 0); ok(await p.locator('#hero').isVisible(), 'another day opens the usual page');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Explore in the look: the whole set is on the page as cards, the games stand on a shelf and the clip categories have pictures', async () => {
    const explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming', 'video', 'family', 'personal'] };
    const p = await mk({ settings: { look: 'balcony', explore }, hash: '#explore', width: 360 });
    await p.waitForFunction(() => document.querySelector('.ex-set') && state.exSet.lib && document.querySelector('.shelf-it use').getBBox().width > 0, null, { timeout: 15000 });
    const CARDS = '.ex-feat .ex-card, .ex-set .ex-card', ids = sel => p.evaluate(x => [...document.querySelectorAll(x)].map(e => e.dataset.seen || e.dataset.id || e.dataset.k).sort(), sel);
    const want = await p.evaluate(() => { const f = exFeatured(); return [...new Set((f ? [f.id] : []).concat(state.exSet.ids))].sort(); });
    ok(want.length >= 5, 'a set: ' + want.length); eq(await ids(CARDS), want);
    eq(await p.evaluate(() => Object.values(LOOK_ART).concat(Object.values(LOOK_GAME)).filter(a => !a[0]).length), 0, 'every subject has a picture');
    eq(await p.evaluate(() => [document.querySelectorAll('.ex-end').length, document.querySelectorAll('.shelf').length, document.querySelectorAll('.shelf-game .shelf-it').length]), [1, 1, 3]);
    eq(await p.evaluate(() => [1, 3, 4, 6, 7].map(n => (lookShelf('game', '', Array(n).fill('<i></i>')).match(/shelf-row">(<i><.i>)+/g) || []).map(r => r.match(/<i>/g).length).join())), ['1', '3', '2,2', '3,3', '3,2,2'], 'no game is alone on the last shelf');
    eq(await p.evaluate(() => { const set = state.exSet, st = CONTENT.status, n = () => document.querySelectorAll('.ex-set').length; state.exSet = null; CONTENT.status = 'loading'; render(); const a = n(); state.exSet = set; render(); const b = n() > 0; CONTENT.status = st; render(); return [a, b]; }), [0, true], 'the set waits for the library, and a set that stands stays');
    await p.evaluate(axeSrc); const faults = () => p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | '))); eq(await faults(), []);
    await tap(p, '.ex-end [data-act="ex-next"]'); await p.waitForTimeout(300); eq(await p.evaluate(() => Math.abs(Math.round(document.querySelector('.ex-set').getBoundingClientRect().top)) <= 80), true, 'a new set brings the person to its first card'); ok(JSON.stringify(await ids(CARDS)) !== JSON.stringify(want), 'and it is a new set');
    await tap(p, '[data-act="ex-tab"][data-k="challenge"]'); eq(await ids('.shelf-game .shelf-it'), await p.evaluate(() => GAMES_LIST.map(g => g.id).sort()));
    await tap(p, '[data-act="ex-tab"][data-k="videos"]'); await p.waitForSelector('.ex-cats'); eq(await p.evaluate(() => [...document.querySelectorAll('.ex-cats .ex-chip')].filter(x => !(x.querySelector('use').getBBox().width > 0)).map(x => x.dataset.k)), []);
    eq(await p.evaluate(() => [...document.querySelectorAll('.ex-cats .pc > svg')].filter(x => { const a = x.getBoundingClientRect(), b = x.parentNode.getBoundingClientRect(), m = x.getScreenCTM(); return m.a * 120 > a.width + 1 || m.d * 120 > b.height + 1 || a.top < b.top - 1; }).length), 0, 'no drawing is cut by its frame');
    for (const t of ['light', 'dark']) ok(await p.evaluate(x => { document.documentElement.dataset.theme = x; const i = document.querySelector('.ex-search input'), l = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(y => (y /= 255) <= .03928 ? y / 12.92 : ((y + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; },
      a = l(getComputedStyle(i, '::placeholder').color), b = l(getComputedStyle(i).backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5; }, t), 'the search hint can be read, ' + t); await p.evaluate(() => applyTheme(state.settings));
    await tap(p, '.ex-cats [data-k="family"]'); eq(await p.evaluate(() => [state.exVidTopic, document.querySelector('.ex-cats [data-k="family"]').getAttribute('aria-pressed')]), ['family', 'true']); eq(await faults(), []);
    eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await tap(p, '[data-act="ex-tab"][data-k="challenge"]'); await tap(p, '.shelf-game [data-k="chess"]'); await p.waitForTimeout(500); eq(await p.evaluate(() => location.hash), '#games');
    eq(p.errs, []); await p.ctx.close();
    const q = await mk({ settings: { explore }, hash: '#explore' }); await q.waitForFunction(() => document.querySelector('.ex-card') && state.exSet.lib); eq(await q.locator('.shelf, .pc').count(), 0, 'the current look keeps its cards'); await q.ctx.close(); });

  await test('Explore in every look: the ayah, the hadith, the whole fact and the pick of the day are read without a tap, the tafsir waits behind its button, a clip is its poster; every kind of card can be read, day and night, in Arabic and English', async () => {
    const explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'programming', 'video', 'family', 'personal'] };
    for (const look of ['balcony', 'verbs', 'sitting']) for (const [scheme, lang] of [['light', 'ar'], ['dark', 'ar'], ['light', 'en'], ['dark', 'en']]){ const at = [look, scheme, lang], p = await mk({ settings: { look, lang, explore }, scheme, hash: '#explore', width: 360 });
      await p.waitForFunction(() => document.querySelector('.ex-set .ex-card') && state.exSet.lib && DATA.hadith && DATA.adhkar, null, { timeout: 15000 }); await p.evaluate(axeSrc);
      const types = await p.evaluate(() => { const one = {}; exAll().forEach(x => { one[x.type] = one[x.type] || x.id; }); const all = exAll(), longest = (t, not) => all.filter(x => x.type === t && x.id !== not && exInterests().includes(x.category)).reduce((a, b) => b.body.length > a.body.length ? b : a).id;
        one.fact = longest('fact'); localStorage.setItem('hayati-daily', JSON.stringify({ d: todayKey(), sig: exInterests().slice().sort().join(','), s: { feat: [longest('article', one.article)] } })); state.exSet.ids = Object.values(one); render(); return Object.keys(one); });
      for (const t of ['ayah', 'hadith', 'fact', 'video', 'article', 'puzzle']) ok(types.includes(t), t); await settle(p);
      eq([...at, await p.evaluate(() => { const card = t => document.querySelector('.ex-set .ex-card.t-' + t), item = t => exGet(card(t).dataset.seen), plain = x => x.replace(/\s+/g, ' ').trim(), has = (t, x) => { const e = card(t); return e.checkVisibility() && plain(e.innerText).includes(plain(x)); }, a = item('ayah'), day = document.querySelector('.ex-feat .ex-card'), art = exGet(day.dataset.seen), end = x => plain(exPlain(x.body)).slice(-25);
        return [has('ayah', DATA.quran.s[a.s - 1].a[a.a - 1]), has('hadith', item('hadith').t.replace(/^وعن /, 'عن ')), has('fact', end(item('fact'))), !card('fact').querySelector('[data-act="ex-open"]'), art.type === 'article' && plain(day.innerText).includes(end(art)), day.querySelector('.ex-kick b').textContent === L('اختيار النهارده', "Today's pick"), !!day.querySelector('[data-act="ex-done"]'), !document.querySelector(`.ex-set [id="ex-${art.id}"]`), document.querySelectorAll('.fc-tafsir').length, !!card('video').querySelector('img[src*="i.ytimg.com"]'), document.querySelectorAll('.shelf-it').length, document.documentElement.scrollWidth <= innerWidth]; })], [...at, [true, true, true, true, true, true, true, true, 0, true, 3, true]]);
      eq([...at, await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')))], [...at, []]);
      if (scheme === 'light' && lang === 'ar'){ const long = await p.evaluate(() => { const f = document.querySelector('.ex-set .t-fact'); f.scrollIntoView(); return [f.dataset.seen, document.querySelector('.ex-feat .ex-card').dataset.seen]; });
        await p.waitForFunction(id => (state.library[id] || {}).st === 'seen', long[0], { timeout: 8000 }); await p.evaluate(() => document.querySelector('.ex-feat').scrollIntoView()); await p.waitForFunction(id => (state.library[id] || {}).st === 'seen', long[1], { timeout: 8000 });
        await tap(p, '.ex-card.t-ayah [data-act="ex-open"]'); await p.waitForSelector('.ex-card.t-ayah .fc-tafsir', { timeout: 15000 }); await tap(p, '.ex-card.t-video [data-act="watch-open"]'); await p.waitForSelector('.reels-back'); }
      eq(p.errs, []); await p.ctx.close(); } });

  await test('Worship, Quran, حياتي and the record sheet in the look: the five prayers are on their page, one tap records and Undo takes it back', async () => {
    const day = q => q.evaluate(() => { const x = JSON.parse(localStorage.getItem('hayati-v1')), d = x.days['2026-12-05']; return [d.prayers, d.quran.read, !!(d.adhkar || {}).morning, x.settings.readingPage]; });
    const p = await mk({ settings: { look: 'balcony', readingPage: 124 }, hash: '#prayers', width: 360 });
    eq(await p.evaluate(() => [document.querySelectorAll('#hero .ptile').length, document.querySelectorAll('#hero [data-act="prayers-toggle"]').length, document.querySelector('#main h1').textContent]), [5, 0, 'العبادات']);
    await tap(p, '#hero [data-act="prayer-open"][data-p="asr"]'); ok(await p.evaluate(() => !!document.activeElement.closest('.popts')), 'the keyboard goes to the choices'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); eq(await p.evaluate(() => document.activeElement.dataset.p), 'asr', 'and back to the prayer');
    await tap(p, '#hero [data-act="prayer-open"][data-p="asr"]'); await tap(p, '#hero [data-act="prayer-set"][data-s="late"]'); await p.waitForTimeout(400); eq((await day(p))[0].asr, 'late');
    await tap(p, '#hero [data-act="prayer-open"][data-p="asr"]'); await tap(p, '#hero [data-act="prayer-set"][data-s="late"]'); await p.waitForTimeout(400); const was = await day(p); eq(was[0].asr, undefined);
    const rec = async (t, v) => { await p.evaluate(() => openRecord()); await tap(p, `.look-log [data-t="${t}"][data-v="${v}"]`); await p.waitForSelector('#toast [data-act="rec-undo"]'); return day(p); };
    await p.evaluate(() => openRecord()); eq(await p.evaluate(() => [document.querySelectorAll('.look-log button').length, document.querySelectorAll('.rec-types [data-act="rec-type"]').length, document.querySelector('.look-log').getAttribute('aria-label'), document.querySelector('.look-log [data-v="ontime"]').textContent]), [9, 4, 'صلاة الظهر', 'في وقتها ✓'], 'the last prayer that has come, and the usual forms');
    await p.evaluate(axeSrc); eq(await p.evaluate(async () => (await axe.run('#sheet-bg', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id)), []);
    for (const [t, v, want] of [['prayer', 'mosque', [Object.assign({}, was[0], { dhuhr: 'mosque' }), was[1], was[2], 124]], ['quran', '2', [was[0], was[1] + 2, was[2], 126]], ['adhkar', 'morning', [was[0], was[1], true, 124]]]){
      eq(await rec(t, v), want); await tap(p, '#toast [data-act="rec-undo"]'); await p.waitForTimeout(400); eq(await day(p), was, 'Undo: ' + t); }
    await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function(k){ if (k === 'hayati-v1') throw new DOMException('full', 'QuotaExceededError'); return window.__set.apply(this, arguments); }; openRecord(); }); await tap(p, '.look-log [data-t="quran"][data-v="1"]'); await p.waitForSelector('#rec-err:not([hidden])'); await p.evaluate(() => { Storage.prototype.setItem = window.__set; closeSheet(); }); eq([await day(p), await p.evaluate(() => quranOf('2026-12-05').read)], [was, was[1]], 'a save that fails says so and keeps nothing');
    await go(p, '#quran'); eq(await p.evaluate(() => [...document.querySelectorAll('#main h1, #qsetup-title')].map(x => x.tagName)), ['H1', 'H2'], 'the setup is under the page title'); await tap(p, '[data-act="qsetup-skip"]'); await p.waitForSelector('.atlas');
    eq(await p.evaluate(() => [document.querySelectorAll('#main h1').length, document.querySelector('.atlas-journey-head').offsetHeight < 110]), [1, true]);
    await go(p, '#life'); ok((await p.textContent('#life-mine')).includes('124'), 'the page he stopped at'); eq(await p.evaluate(() => [...new Set([...document.querySelectorAll('.life-row')].map(x => getComputedStyle(x).borderRadius))]), ['0px'], 'rows of one list'); await tap(p, '#life-mine a[href="#library"]'); await p.waitForTimeout(300); eq(await p.evaluate(() => location.hash), '#library'); eq(p.errs, []); await p.ctx.close();
    const n = await mk({ settings: { look: 'balcony' }, hash: '#life', at: '03:00' }); await n.evaluate(() => openRecord()); eq(await n.evaluate(() => [...document.querySelectorAll('.look-log')].map(x => x.children.length)), [3, 3], 'before Fajr there is no prayer to record yet'); await n.ctx.close();
    const q = await mk({ hash: '#prayers' }); await q.evaluate(() => openRecord()); eq(await q.evaluate(() => [document.querySelectorAll('.look-log, #hero').length, document.querySelectorAll('.rec-types button').length]), [0, 4], 'the current look keeps its pages'); await q.ctx.close(); });

  await test('أفعال: each verb opens its band with one thing to do, its shape is never under the words, the rest of the day is one tap away, and its pages keep what they had', async () => {
    const explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'video', 'family', 'personal'] };
    const p = await mk({ settings: { look: 'verbs', readingPage: 124, explore }, hash: '#today', width: 360 }); await p.waitForTimeout(1500); await p.evaluate(axeSrc);
    eq(await p.evaluate(() => [...document.querySelectorAll('.verb [data-k]')].map(b => [b.dataset.k, b.getAttribute('aria-expanded')].join())), ['pray,false', 'read,true', 'watch,false', 'learn,false', 'play,false']); eq(await p.locator('.balcony').count(), 0);
    const faults = () => p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')));
    for (const k of ['pray', 'read', 'watch', 'learn', 'play']){ await tap(p, `.verb [data-k="${k}"][data-act="balcony"]`); await p.waitForFunction(x => { const v = document.querySelector('.verb-' + x), a = v.querySelector('.verb-art use'); return a && a.getBBox().width > 0 && v.querySelector('.btn') && (x !== 'watch' || v.querySelector('[data-act="watch-open"]')); }, k, { timeout: 15000 });
      eq(await p.evaluate(() => document.activeElement.dataset.k), k); eq([k, await p.locator('.verb-art').count(), await p.locator('.verb .btn').count()], [k, 1, 1]);
      eq([k, await p.evaluate(() => { const v = document.querySelector('.verb:has(.verb-art)'), a = v.querySelector('.verb-art').getBoundingClientRect(), r = document.createRange(); return [...v.querySelectorAll('b,p,.btn')].filter(e => { r.selectNodeContents(e); return [...r.getClientRects()].some(b => b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top); }).map(e => e.tagName); })], [k, []]); eq([k, await faults()], [k, []]); }
    await tap(p, '#balcony-rest > summary'); await p.waitForFunction(() => state.balconyRest === true); for (const id of ['hero', 'free']) ok(await p.locator('#' + id).isVisible(), id + ' is in the rest of the day');
    await tap(p, '.verb [data-k="read"]'); await tap(p, '.verb [data-act="open-mushaf"]'); await p.waitForTimeout(500); eq(await p.evaluate(() => [location.hash, state.mpage || S().readingPage]), ['#mushaf', 124]);
    for (const [r, k] of [['prayers', 'pray'], ['quran', 'read']]){ await go(p, '#' + r); eq([r, await p.evaluate(() => { const h = document.querySelector('#main > .daybar:first-child'), a = h.querySelector('.verb-art'), b = a.getBoundingClientRect(), t = h.getBoundingClientRect(); return [a.querySelector('use').getAttribute('href').split('#')[1], b.top >= t.top && b.bottom <= t.bottom, getComputedStyle(h).backgroundColor]; })], [r, [k, true, 'rgb(244, 105, 122)']]); }
    await go(p, '#explore'); await p.waitForFunction(() => document.querySelector('.ex-set .ex-card') && state.exSet.lib && document.querySelector('.shelf-it use').getBBox().width > 0, null, { timeout: 15000 }); eq(await faults(), []);
    eq(await p.evaluate(() => [...document.querySelectorAll('.shelf-it')].filter(e => { const a = e.querySelector('.pc').getBoundingClientRect(), t = e.querySelector('.tx').getBoundingClientRect(); return a.width !== 52 || a.height !== 52 || a.right > t.left + 1; }).length), 0, 'a row is its words, then its picture');
    await tap(p, '[data-act="ex-tab"][data-k="videos"]'); await p.waitForSelector('.ex-cats .pc'); eq(await p.evaluate(() => getComputedStyle(document.querySelector('.ex-cats')).gridTemplateColumns.split(' ').length), 2); eq(await faults(), []);
    eq(p.errs, []); await p.ctx.close();
    const n = await mk({ settings: { look: 'verbs', explore: { interests: ['islam'] } }, hash: '#today' }); await n.evaluate(() => { state.balcony = 'watch'; render(); }); eq(await n.evaluate(() => [...document.querySelectorAll('.verb h2 button')].map(b => b.dataset.k + b.getAttribute('aria-expanded'))), ['prayfalse', 'readtrue', 'learnfalse', 'playfalse'], 'no clips, no «اتفرّج»'); await n.ctx.close(); });

  /* axe leaves out a text that has the colour of its own ground, so the buttons a look colours are measured here */
  const faint = (p, sel) => p.evaluate(s => { const L = c => c.match(/[\d.]+/g).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
    const all = [...document.querySelectorAll(s)]; return all.length ? all.map(e => { const c = getComputedStyle(e), [a, b] = [L(c.color), L(c.backgroundColor)].sort((x, y) => y - x); return [e.textContent.trim(), +((a + .05) / (b + .05)).toFixed(1)]; }).filter(x => x[1] < 4.5) : ['no button']; }, sel);
  await test('أفعال: every button in the bands can be read, day and night, with a clip and a path and without; after the tour the keyboard is on the verbs', async () => {
    for (const scheme of ['light', 'dark']){ const p = await mk({ settings: { look: 'verbs' }, scheme, hash: '#today' });
      for (const none of [false, true]){ if (none) await p.evaluate(() => { lookClip = () => undefined; learnPaths = () => []; });
        for (const k of ['pray', 'read', 'watch', 'learn', 'play']){ await p.evaluate(x => { state.balcony = x; render(); }, k); if (await p.locator('.verb-' + k).count()) eq([scheme, none, k, await faint(p, '.verb .btn')], [scheme, none, k, []]); } }
      await p.evaluate(() => { state.introFocusHero = 1; render(); }); ok(await p.evaluate(() => !!document.activeElement.closest('.verbs')), 'the keyboard is on the verbs'); eq(p.errs, []); await p.ctx.close(); } });
  await test('The card after the last clip, and after the clip of a sitting: its links can be read in every look and in the old one, day and night', async () => {
    const p = await mk({ hash: '#today' });
    for (const look of ['off', 'balcony', 'verbs', 'sitting']) for (const theme of ['light', 'dark']) for (const sit of [false, true]){
      await p.evaluate(([look, theme, sit]) => { applyTheme(Object.assign({}, state.settings, { look, theme })); state.watch = { ids: [], i: 0, sit }; document.getElementById('main').innerHTML = `<section class="watch reels"><div class="reels-track">${reelEnd()}</div></section>`; }, [look, theme, sit]);
      eq(await p.locator('.reel-end a.btn').count(), sit ? 1 : 2); eq([look, theme, sit, await faint(p, '.reel-end .btn')], [look, theme, sit, []]); }
    eq(p.errs, []); await p.ctx.close(); });
  await test('قعدة: the sitting fits the time asked for, walks its stops one by one and ends; a clip comes back to it, the night lock holds and nothing of it is stored', async () => {
    const explore = { interests: ['islam', 'science', 'arabic', 'general', 'logic', 'video', 'family', 'personal'] };
    const p = await mk({ settings: { look: 'sitting', explore }, hash: '#today', width: 360 }); await p.waitForTimeout(1500); await p.evaluate(axeSrc);
    const faults = () => p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')));
    eq(await p.evaluate(() => [...document.querySelectorAll('.sit-mins button')].map(b => b.dataset.v + b.getAttribute('aria-pressed'))), ['5false', '10true', '20false']); eq(await p.getAttribute('.sit-road', 'aria-label'), 'معلومة، مقطع قصير، لغز، وبعدها خلصت');
    await tap(p, '.sit-mins [data-v="20"]'); eq(await p.evaluate(() => document.activeElement.dataset.v), '20'); const before = await stored(p);
    await tap(p, '.sit-plan .btn'); await p.waitForSelector('.sit .ex-card', { timeout: 15000 }); eq(await p.evaluate(() => location.hash), '#explore/sit');
    for (const m of [5, 10, 20]) eq(await p.evaluate(m => { const was = [state.sit, state.sitMins]; state.sitMins = m; const s = sitPlan(), t = s.stops.reduce((a, x) => a + exGet(x[1]).estimatedDuration, 0); [state.sit, state.sitMins] = was; return [s.stops.map(x => x[0]), t > 0 && t <= m * 60, new Set(s.stops.map(x => x[1])).size === s.stops.length]; }, m), [{ 5: ['fact', 'riddle'], 10: ['fact', 'clip', 'riddle'], 20: ['read', 'fact', 'clip', 'riddle'] }[m], true, true]);
    for (const [i, type] of ['article', 'fact', 'video', 'puzzle'].entries()){
      eq(await p.evaluate(() => [document.querySelectorAll('.sit .ex-card').length, document.querySelectorAll('.sit-steps .on').length, exGet(state.sit.stops[state.sit.step][1]).type]), [1, i + 1, type]); await p.waitForTimeout(400) /* the page has arrived */; eq([type, await faint(p, '.sit .ex-card')], [type, []]); eq([type, await faults()], [type, []]);
      if (type === 'article'){ await tap(p, '.sit [data-act="ex-read"]'); await tap(p, '#reader [data-act="ex-close"]'); ok(await p.locator('.sit .ex-card').isVisible(), 'the article closes on the sitting'); }
      if (type === 'video'){ await tap(p, '.sit [data-act="watch-open"]'); await p.waitForSelector('.reels-back'); eq(await p.evaluate(() => [location.hash, state.watch.ids.length]), ['#watch', 1], 'one clip and no queue'); await p.evaluate(() => document.querySelector('.reels-back').click()); await p.waitForSelector('.sit .ex-card'); eq(await p.evaluate(() => state.sit.step), 2, 'back at the same stop'); }
      if (type === 'puzzle') await tap(p, '.sit [data-act="ex-reveal"]');
      await tap(p, '.sit [data-act="sit-next"]'); eq(await p.evaluate(() => document.activeElement.id), 'sit-h'); }
    ok((await p.textContent('.sit')).includes('خلصت القعدة'), 'it ends'); eq(await faults(), []); const s = await stored(p); eq(Object.keys(s).filter(k => !(k in before)), ['vSeen'], 'only the clip, as every clip that was opened');
    await tap(p, '[data-act="sit-end"]'); await p.waitForSelector('.sit-plan'); eq(await p.evaluate(() => [location.hash, state.sit.step]), ['#today', 0], 'a new sitting, not begun');
    await go(p, '#life'); await tap(p, '#main a[href="#watch"]'); await p.waitForSelector('.reels-back'); eq(await p.evaluate(() => [state.watch.ids.length > 1, !!state.watch.sit, document.querySelector('.reels-back').getAttribute('href')]), [true, false, '#explore'], 'the clips page has all its clips again'); await go(p, '#today');
    await tap(p, '#balcony-rest > summary'); await p.waitForFunction(() => state.balconyRest === true); for (const id of ['hero', 'free']) ok(await p.locator('#' + id).isVisible(), id + ' is in the rest of the day');
    await go(p, '#explore'); await p.waitForFunction(() => document.querySelector('.shelf-it use') && state.exSet.lib, null, { timeout: 15000 }); eq(await p.locator('.sit').count(), 0); eq(await faults(), []); await tap(p, '[data-act="ex-tab"][data-k="videos"]'); await p.waitForSelector('.ex-cats .pc'); eq(await faults(), []);
    eq(p.errs, []); await p.ctx.close();
    for (const width of [390, 480, 1280]){ const w = await mk({ settings: { look: 'sitting' }, hash: '#today', width });
      eq(await w.evaluate(() => { const box = e => e.getBoundingClientRect(), a = [...document.querySelectorAll('.sit-top, .sit-plan')].flatMap(s => { const b = box(s); return [...s.querySelectorAll('svg > path[fill^="var(--q-hill"], .sit-top > svg > path[fill="var(--q-sun)"]')].map(p => box(p).left <= b.left && box(p).right >= b.right); }), t = box(document.querySelector('.sit-top')), c = box(document.querySelector('.sit-top path[fill="var(--q-cloud)"]'));
        return [a, c.top >= t.top && c.left >= t.left && c.right <= t.right, document.documentElement.scrollWidth <= innerWidth]; }), [[true, true, true, true], true, true], 'the hills reach the edges and the cloud is whole at ' + width); await w.ctx.close(); }
    for (const scheme of ['light', 'dark']){ const q = await mk({ settings: { look: 'sitting' }, scheme, hash: '#today' }); eq([scheme, await faint(q, '.sit-plan .btn')], [scheme, []]); await q.evaluate(() => { state.introFocusHero = 1; render(); }); ok(await q.evaluate(() => !!document.activeElement.closest('.sit-top')), 'after the tour'); await q.ctx.close(); }
    const n = await mk({ settings: { look: 'sitting', explore: Object.assign({ nightLock: true }, explore) }, hash: '#explore/sit', at: '03:00' }); eq(await n.locator('.sit').count(), 0); ok(await n.locator('[data-act="ex-unlock"]').isVisible(), 'the night lock holds'); await n.ctx.close();
    const o = await mk({ hash: '#explore/sit' }); eq(await o.locator('.sit').count(), 0, 'no sitting without the look'); eq(o.errs, []); await o.ctx.close(); });

  await test('No page is wider than a 360 px phone in the look, in Arabic and in English', async () => {
    for (const [look, lang] of [['balcony', 'ar'], ['balcony', 'en'], ['verbs', 'ar'], ['verbs', 'en'], ['sitting', 'ar'], ['sitting', 'en']]){ const p = await mk({ settings: { look, lang }, hash: '#today', width: 360 }); await p.waitForTimeout(1500);
      for (const r of PAGES){ await go(p, '#' + r); const w = await p.evaluate(() => document.documentElement.scrollWidth); ok(w <= 360, `${look} ${lang} #${r} is ${w} px wide`); }
      eq(p.errs, []); await p.ctx.close(); } });

  await test('Every page in the look has no serious accessibility fault, contrast included, day and night', async () => {
    const bad = [];
    for (const [look, scheme] of [['balcony', 'light'], ['balcony', 'dark'], ['verbs', 'light'], ['verbs', 'dark'], ['sitting', 'light'], ['sitting', 'dark']]){ const p = await mk({ settings: { look }, scheme, hash: '#today' }); await p.evaluate(axeSrc);
      for (const r of PAGES){ await go(p, '#' + r);
        for (const v of await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'serious' || x.impact === 'critical')
          .map(x => x.id + ' ' + x.nodes.slice(0, 3).map(n => n.target.join(' ') + ' ' + ((n.any[0] || {}).message || '').slice(0, 150)).join(' | ')))) bad.push(`${look} ${scheme} #${r}: ${v}`); }
      await p.ctx.close(); }
    eq(bad, []); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
