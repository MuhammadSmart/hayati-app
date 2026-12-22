// The radio look (Settings › شكل التطبيق): a light look with wood colours and the Lalezar heading font, kept across a
// reload, unaffected by a dark device, and undone by «تلقائي» or the Mushaf's night button.
const { serve, launch, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const T = '2026-12-05T13:10:00Z';
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (scheme = 'light', route = 'settings', reduce = false, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: scheme, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' });
    await ctx.clock.setFixedTime(new Date(T));
    const d = populated('2026-12-05');
    d.settings = Object.assign({}, d.settings, extra);
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.ctx = ctx; await p.goto(url + '#' + route); await p.waitForTimeout(1000); return p;
  };
  const look = p => p.evaluate(() => ({ theme: document.documentElement.dataset.theme || '', look: document.documentElement.dataset.look || '',
    bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
    pressed: [...document.querySelectorAll('[data-act="app-look"][aria-pressed="true"]')].map(b => b.dataset.v) }));

  await test('Settings offers four looks and «راديو» switches to the wood colours and Lalezar, kept after a reload', async () => {
    const p = await mk();
    eq(await p.$$eval('[data-act="app-look"]', bs => bs.map(b => b.dataset.v)), ['auto', 'light', 'dark', 'radio']);
    eq((await look(p)).pressed, ['auto']);
    await p.click('[data-act="app-look"][data-v="radio"]'); await p.waitForTimeout(300);
    let s = await look(p); eq([s.theme, s.look, s.bg.toUpperCase()], ['light', 'radio', '#F1E6CF']);
    const head = await p.evaluate(async () => { await document.fonts.load('400 30px Lalezar', 'حياتنا'); return [getComputedStyle(document.querySelector('.daybar h1')).fontFamily, document.fonts.check('400 30px Lalezar', 'حياتنا')]; });
    ok(/Lalezar/.test(head[0]) && head[1], 'the page title is set in Lalezar from the app\'s own files: ' + head.join(' '));
    await p.reload(); await p.waitForTimeout(1000);
    s = await look(p); eq([s.look, s.pressed], ['radio', ['radio']]);
    eq(p.errs, []); await p.ctx.close(); });

  await test('On a dark device the radio look stays light, and «تلقائي» goes back to the device', async () => {
    const p = await mk('dark');
    await p.click('[data-act="app-look"][data-v="radio"]'); await p.waitForTimeout(300);
    let s = await look(p); eq([s.theme, s.bg.toUpperCase()], ['light', '#F1E6CF']);
    await p.click('[data-act="app-look"][data-v="auto"]'); await p.waitForTimeout(300);
    s = await look(p); eq([s.theme, s.look, s.pressed], ['', '', ['auto']]);
    eq(p.errs, []); await p.ctx.close(); });

  await test('«غامق» from the picker sets the dark look and leaves radio', async () => {
    const p = await mk();
    await p.click('[data-act="app-look"][data-v="radio"]'); await p.waitForTimeout(200);
    await p.click('[data-act="app-look"][data-v="dark"]'); await p.waitForTimeout(300);
    const s = await look(p); eq([s.theme, s.look, s.pressed], ['dark', '', ['dark']]);
    eq(p.errs, []); await p.ctx.close(); });

  const pick = async (p, v) => { await p.goto(p.url().split('#')[0] + '#settings'); await p.waitForTimeout(600); await p.click(`[data-act="app-look"][data-v="${v}"]`); await p.waitForTimeout(200); };
  const dial = p => p.evaluate(() => { const d = document.getElementById('rh-dial'); return d ? { on: [...d.querySelectorAll('.rh-st')].findIndex(b => b.getAttribute('aria-pressed') === 'true'), href: d.querySelector('.rh-now').getAttribute('href') } : null; });

  await test('Today shows the radio home only in the radio look: seven keys to pages the app has, and a dial that stops after one pass', async () => {
    const p = await mk();
    await p.goto(p.url().split('#')[0] + '#today'); await p.waitForTimeout(800);
    eq(await p.$$('.rh'), []);
    await pick(p, 'radio'); await p.goto(p.url().split('#')[0] + '#today'); await p.waitForTimeout(800);
    eq(await p.$$eval('.rh-k', as => as.map(a => a.getAttribute('href'))), ['#prayers', '#quran', '#hadith', '#clips', '#explore', '#games', '#games']);
    const first = await p.evaluate(() => { const r = document.querySelector('.rh'), h = document.getElementById('hero'); return !h || !!(r.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING); });
    ok(first, 'the radio home sits above the prayer card');
    eq(await dial(p), { on: 0, href: '#prayers' });
    await p.waitForTimeout(4300); eq((await dial(p)).on, 1);
    await p.waitForTimeout(12500); eq(await dial(p), { on: 4, href: '#mushaf' });
    await p.waitForTimeout(4300); eq((await dial(p)).on, 4);
    await p.click('.rh-st[data-n="2"]'); await p.waitForTimeout(200); eq(await dial(p), { on: 2, href: '#hadith' });
    eq(p.errs, []); await p.ctx.close(); });

  await test('With reduced motion the dial never moves by itself', async () => {
    const p = await mk('light', 'settings', true);
    await pick(p, 'radio'); await p.goto(p.url().split('#')[0] + '#today'); await p.waitForTimeout(4600);
    eq((await dial(p)).on, 0);
    eq(p.errs, []); await p.ctx.close(); });

  await test('The radio details reach other pages (Settings here): the dark station bar, keys that press in, card titles in Lalezar', async () => {
    const p = await mk();
    const look2 = () => p.evaluate(() => { const bn = document.querySelector('.bnav'), cur = bn.querySelector('[aria-current="page"]'), b = document.querySelector('#main .btn'), h = document.querySelector('#main .card h2');
      return { bar: getComputedStyle(bn).backgroundColor, cur: cur ? getComputedStyle(cur).backgroundColor : '', key: b ? getComputedStyle(b).borderBottomWidth : '', h2: h ? getComputedStyle(h).fontFamily : '' }; });
    await p.goto(p.url().split('#')[0] + '#settings'); await p.waitForTimeout(800);
    const before = await look2();
    ok(before.bar !== 'rgb(42, 29, 20)' && !/Lalezar/.test(before.h2), 'the default look is unchanged: ' + JSON.stringify(before));
    await pick(p, 'radio'); await p.goto(p.url().split('#')[0] + '#settings'); await p.waitForTimeout(800);
    const after = await look2();
    eq([after.bar, after.cur, after.key], ['rgb(42, 29, 20)', 'rgb(233, 162, 59)', '4px']);
    ok(/Lalezar/.test(after.h2), 'card titles use Lalezar: ' + after.h2);
    eq(p.errs, []); await p.ctx.close(); });

  await test('At 360 px the radio home fits the screen with no sideways scroll', async () => {
    const p = await mk(); await p.setViewportSize({ width: 360, height: 800 });
    await pick(p, 'radio'); await p.goto(p.url().split('#')[0] + '#today'); await p.waitForTimeout(800);
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('.rh-k, .rh-st, .rh-now')].map(e => Math.round(e.getBoundingClientRect().right))]);
    ok(w[0] <= 360 && w.slice(1).every(r => r <= 360), 'nothing wider than the screen: ' + w.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('Worship in the radio look follows the mock-up: plate, prayer times with the next one lit, three occasions, two keys', async () => {
    const p0 = await mk('light', 'prayers');
    eq(await p0.$$('.wr-grille, .wr-panel, .wr-dark'), []); await p0.ctx.close();
    const p = await mk('light', 'prayers', false, { look: 'radio' }); await p.waitForTimeout(600);
    const v = await p.evaluate(() => ({ plate: document.querySelector('.wr-plate')?.textContent, rows: document.querySelectorAll('.wr-panel .wr-row').length, on: document.querySelectorAll('.wr-row.on').length,
      ev: document.querySelectorAll('.wr-dark > .wr-ev').length, keys: [...document.querySelectorAll('.wr-key')].map(k => k.getAttribute('href') || k.dataset.act), sun: !!document.getElementById('wr-sunnah') }));
    eq(v, { plate: 'العبادات', rows: 5, on: 1, ev: 3, keys: ['wr-sunnah', '#settings/prayer'], sun: false });
    eq(await p.evaluate(() => [/الفجر [0-9.]+° · العشاء .* · العصر /.test(document.querySelector('.wr-panel .wr-meta').textContent), !!document.querySelector('.wr-dark .wr-note'), document.querySelectorAll('.wr-dark > .wr-ev small').length]), [true, true, 3]);
    await p.click('.wr-key[data-act="wr-sunnah"]'); await p.waitForTimeout(300);
    eq(await p.evaluate(() => [!!document.querySelector('#wr-sunnah section.card'), document.querySelector('.wr-key[data-act="wr-sunnah"]').getAttribute('aria-expanded')]), [true, 'true']);
    const w = await p.evaluate(() => document.documentElement.scrollWidth); ok(w <= 390, 'no sideways scroll: ' + w);
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
