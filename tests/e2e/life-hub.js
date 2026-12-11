// Phase 2A: the My Life hub replaces the flat More sheet. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (hash = 'today') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05');
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + hash); await settle(p, 1200); return p;
  };

  await test('bottom navigation: five destinations, and My Life takes the place of More', async () => {
    const p = await mk();
    eq(await p.evaluate(() => [...document.querySelectorAll('[data-act="bnav"]')].map(e => e.dataset.id)), ['today', 'explore', 'add', 'worship', 'life']);
    eq(await p.evaluate(() => document.querySelector('[data-act="bnav"][data-id="life"] span').textContent), 'حياتي');
    eq(await p.evaluate(() => document.querySelectorAll('[data-act="bnav"][data-id="more"]').length), 0, 'no More tab left');
    await p.click('[data-act="bnav"][data-id="life"]'); await settle(p, 500);
    eq(await p.evaluate(() => location.hash), '#life');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the app is «رأس مالي», and the life tab keeps its own name «حياتي»', async () => {
    const p = await mk();
    /* the rename is the app's name only. The tab that holds plans, tracking and settings is a feature of the app, and a
       rename of the app must never rename it: this is the assertion that fails if it ever is. */
    eq(await p.title(), 'رأس مالي');
    eq(await p.evaluate(() => document.getElementById('brand').textContent.trim()), 'رأس مالي');
    eq(await p.evaluate(() => (BNAV.find(x => x[0] === 'life') || [])[1]), 'حياتي', 'the bottom-bar life tab keeps its name');
    eq(await p.evaluate(() => (NAV.find(x => x[0] === 'life') || [])[1]), 'حياتي', 'the top tab keeps its name');
    eq(await p.evaluate(() => document.querySelector('[data-act="bnav"][data-id="life"] span').textContent), 'حياتي', 'the label on the bar keeps its name');
    await p.goto(url + '#life'); await settle(p, 500);
    eq(await p.evaluate(() => document.querySelector('#main h1').textContent), 'حياتي', 'the hub heading keeps its name');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the first-run welcome names «رأس مالي» and carries one of his lines, not all of them', async () => {
    const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    const p = await fresh.newPage(); p.errs = []; p.ctx = fresh;
    p.on('pageerror', err => p.errs.push(err.message));
    await p.goto(url + '#today'); await settle(p, 1400);
    ok(await p.evaluate(() => /أهلاً بيك في رأس مالي|Welcome to Ras Mali/.test(document.getElementById('setup').textContent)), 'the welcome names the app');
    eq(await p.evaluate(() => APP_SLOGANS.filter(x => document.getElementById('setup').textContent.includes(x[0])).length), 1, 'exactly one line, never the whole list');
    /* the one line under the name sits in About, with the name */
    await p.goto(url + '#settings'); await settle(p, 700);
    ok(await p.evaluate(() => { const e = document.getElementById('app-about-line'); return !!e && e.textContent.includes('رأس مالي') && e.textContent.includes(APP_TAGLINE[0]); }), 'About carries the name and its one line');
    eq(p.errs, []); await fresh.close(); });

  await test('My Life is four groups, and every row is a destination that exists', async () => {
    const p = await mk('life');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-plan', 'life-track', 'life-worship', 'life-reflect', 'life-app']);
    const bad = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')]
      .map(a => a.getAttribute('href').slice(1)).filter(h => !VIEWS[h]));
    eq(bad, [], 'every linked row points at a real view');
    ok(await p.evaluate(() => document.querySelectorAll('.life-group .life-row').length) >= 12, 'enough rows to cover the old sheet');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 3: My Life is reachable at desktop width, where the bottom bar is hidden', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 800 }, timezoneId: 'Africa/Cairo' });
    const d = populated('2026-12-05');
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 1200);
    eq(await p.evaluate(() => getComputedStyle(document.querySelector('.bnav')).display), 'none', 'the bottom bar is hidden here, as before');
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs a')].map(a => a.getAttribute('href')));
    ok(tabs.includes('#life'), 'the sidebar links to My Life: ' + JSON.stringify(tabs));
    await p.click('#tabs a[href="#life"]'); await settle(p, 600);
    eq(await p.evaluate(() => location.hash), '#life', 'and it opens the hub');
    eq(p.errs, []); await ctx.close(); });

  await test('review 4: Quran, the mushaf, adhkar and deen courses are reachable on a phone', async () => {
    const p = await mk('life');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')].map(a => a.getAttribute('href')));
    for (const h of ['#quran', '#mushaf', '#adhkar', '#deen-courses']) ok(hrefs.includes(h), 'My Life links ' + h);
    await p.click('.life-group a.life-row[href="#mushaf"]'); await settle(p, 700);
    eq(await p.evaluate(() => location.hash), '#mushaf', 'and the mushaf opens');
    ok(await p.evaluate(() => !!document.querySelector('#main')), 'with a screen on it');
    await p.goto(url + '#help'); await settle(p, 600);
    const help = await p.evaluate(() => document.querySelector('#main').textContent);
    ok(!/كل الصفحات موجودة في «حياتي»/.test(help), 'Help no longer claims every page is in My Life');
    ok(/خمس مجموعات/.test(help), 'it names the five groups instead');
    eq(p.errs, []); await p.ctx.close(); });

  await test('every row opens its screen', async () => {
    const p = await mk('life');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')].map(a => a.getAttribute('href')));
    for (const h of hrefs) {
      await p.goto(url + '#life'); await settle(p, 250);
      await p.click(`.life-group a.life-row[href="${h}"]`); await settle(p, 450);
      eq(await p.evaluate(() => location.hash), h, 'row opens ' + h);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar')), 'and draws a screen');
    }
    eq(p.errs, []); await p.ctx.close(); });

  await test('the old #more link still lands on My Life', async () => {
    const p = await mk('more');
    ok(await p.evaluate(() => !!document.querySelector('#life-plan')), 'My Life drawn for #more');
    eq(await p.evaluate(() => document.querySelector('#main h1').textContent), 'حياتي');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Settings is one destination, two taps from Today, and keeps backup and the version', async () => {
    const p = await mk();
    await p.click('[data-act="bnav"][data-id="life"]'); await settle(p, 400);
    await p.click('.life-group a.life-row[href="#settings"]'); await settle(p, 500);
    eq(await p.evaluate(() => location.hash), '#settings');
    ok(await p.evaluate(() => !!document.querySelector('#life-s-data') && !!document.querySelector('#life-s-about')), 'data and about are here');
    /* #22: the language card left Settings; the header button on every screen owns the language */
    ok(await p.evaluate(() => !document.querySelector('#life-s-lang')), 'no language card in Settings any more');
    ok(await p.evaluate(() => !!document.querySelector('#main [data-act="backup"]')), 'backup stays one tap away');
    /* the version shown must be the one js/app.js declares, so a release bump cannot pass unnoticed or fail a test */
    const declared = (require('fs').readFileSync(require('path').join(__dirname, '../../js/app.js'), 'utf8').match(/const APP_VERSION = "([^"]+)"/) || [])[1];
    ok(declared, 'js/app.js declares APP_VERSION');
    ok(await p.evaluate(v => document.querySelector('#life-s-about').textContent.includes(v), declared), 'the version shown is the declared one: ' + declared);
    eq(p.errs, []); await p.ctx.close(); });

  await test('2B: the personalization centre gathers subjects, Today cards, roles and language', async () => {
    const p = await mk('personalize');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-p-subjects', 'life-p-today', 'life-p-roles', 'life-p-lang']);
    await p.click('#main [data-act="cust-open"]'); await settle(p, 700);
    /* #74: the customizer is on Personalization, so opening it from here stays here instead of jumping to Today */
    eq(await p.evaluate(() => location.hash), '#personalize');
    ok(await p.evaluate(() => { const c = document.getElementById('cust-panel'); return !!c && !c.hasAttribute('hidden'); }), 'the Today customizer opens from here');
    await p.goto(url + '#settings'); await settle(p, 700);
    /* #22: Settings stopped repeating the row; حياتي is the one door to the personalization centre */
    ok(await p.evaluate(() => !document.querySelector('#main a[href="#personalize"]')), 'Settings no longer repeats the personalization row');
    await p.goto(url + '#life'); await settle(p, 700);
    ok(await p.evaluate(() => !!document.querySelector('#main a[href="#personalize"]')), 'حياتي carries that door');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 5: the intro comes after setup, never on top of it, and never while data is loading', async () => {
    const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    const p = await fresh.newPage(); p.errs = []; p.ctx = fresh;
    p.on('pageerror', err => p.errs.push(err.message));
    await p.goto(url + '#today'); await settle(p, 1400);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'a profile that has not been set up sees the setup card only');
    ok(await p.evaluate(() => /أهلاً بيك في رأس مالي|Welcome to Ras Mali/.test(document.querySelector('#main').textContent)), 'the setup card is the one welcome on the screen');
    await p.evaluate(() => { state.mode = 'loading'; render(); });
    await settle(p, 300);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'review 12: nothing is shown while the data is still loading');
    eq(p.errs, []); await fresh.close(); });

  await test('2B: after setup, a profile with nothing logged sees the intro, can skip it, and existing users never do', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.addInitScript(() => localStorage.setItem('hayati-v1', JSON.stringify({ schemaVersion: 1, settings: { lang: 'ar', setupDone: true }, days: {}, tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {} })));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', err => p.errs.push(err.message));
    await p.goto(url + '#today'); await settle(p, 1400);
    ok(await p.evaluate(() => !!document.querySelector('#welcome-card')), 'the introduction is on Today');
    eq(await p.evaluate(() => location.hash), '#today', 'and Today is still the screen');
    ok(await p.evaluate(() => /جولة سريعة|A quick tour/.test(document.querySelector('#welcome-card').textContent)), 'it has its own heading, not the setup card\'s');
    await p.click('[data-act="intro-next"]'); await settle(p, 300);
    await p.click('[data-act="intro-skip"]'); await settle(p, 600);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'skip removes it');
    eq(await p.evaluate(() => state.settings.introSeen), true, 'and it does not come back');
    await p.goto(url + '#today'); await settle(p, 900);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'gone on the next visit');
    eq(p.errs, []); await ctx.close();
    const q = await mk('today');
    eq(await q.evaluate(() => !!document.querySelector('#welcome-card')), false, 'existing data never shows it');
    eq(q.errs, []); await q.ctx.close(); });

  await test('review 6: Help replays the intro for someone who has data, and it goes away again', async () => {
    const p = await mk('help');
    ok(await p.evaluate(() => !!document.querySelector('[data-act="intro-replay"]')), 'the replay button is on Help');
    await p.click('[data-act="intro-replay"]'); await settle(p, 1000);
    eq(await p.evaluate(() => location.hash), '#today');
    ok(await p.evaluate(() => !!document.querySelector('#welcome-card')), 'the intro is shown again even though the profile has data');
    await p.click('[data-act="intro-skip"]'); await settle(p, 600);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'and skipping puts it away for good');
    eq(await p.evaluate(() => state.settings.introSeen), true);
    eq(p.errs, []); await p.ctx.close(); });

  const introCtx = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.addInitScript(() => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify({ schemaVersion: 1, settings: { lang: 'ar', setupDone: true }, days: {}, tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {} })); });
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', err => p.errs.push(err.message));
    await p.goto(url + '#today'); await settle(p, 1400); return p;
  };
  await test('review 8: focus follows the intro actions, not page load', async () => {
    const p = await introCtx();
    ok(await p.evaluate(() => { const a = document.activeElement; return !a || a === document.body; }), 'on load nothing is focused for the intro');
    await p.click('[data-act="intro-next"]'); await settle(p, 500);
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act), 'intro-next', 'after a step focus stays in the card');
    ok(await p.evaluate(() => !!document.activeElement.closest('#welcome-card')));
    eq(p.errs, []); await p.ctx.close(); });

  await test('focus: after Skip it lands in the prayer card, not on body', async () => {
    const p = await introCtx();
    await p.click('[data-act="intro-skip"]'); await settle(p, 600);
    ok(await p.evaluate(() => !!document.activeElement.closest('#hero')), 'focus is inside #hero');
    eq(p.errs, []); await p.ctx.close(); });

  await test('focus: a plain re-render with the intro showing does not move focus or scroll', async () => {
    const p = await introCtx();
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p, 200);
    const y0 = await p.evaluate(() => scrollY);
    await p.evaluate(() => render()); await settle(p, 400);
    ok(await p.evaluate(() => { const a = document.activeElement; return !a || a === document.body; }), 'focus did not jump to the card');
    ok(Math.abs(await p.evaluate(() => scrollY) - y0) < 5, 'scroll did not jump');
    eq(p.errs, []); await p.ctx.close(); });

  await test('scroll: an action that goes to the top is not pulled back by render()', async () => {
    const p = await mk('adhkar');
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p, 300);
    ok(await p.evaluate(() => scrollY) > 300, 'the page scrolled to the bottom');
    await p.evaluate(() => document.querySelector('[data-act="dua-open"]').click()); await settle(p, 700);
    eq(await p.evaluate(() => Math.round(scrollY)), 0, 'a dua category opens at the top');
    await p.evaluate(() => { render(); window.scrollTo(0, 0); }); await settle(p, 400);
    eq(await p.evaluate(() => Math.round(scrollY)), 0, 'and nothing pulls it back down afterwards');
    eq(p.errs, []); await p.ctx.close(); });

  await test('focus: a keyboard-only setup keeps focus in the intro and the last step lands in the prayer card', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    await ctx.addInitScript(() => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify({ schemaVersion: 1, settings: { lang: 'ar' }, days: {}, tasks: {}, wins: {}, goals: {}, money: {}, reviews: {}, courses: {}, contacts: {}, events: {}, debts: {}, ygoals: {} })); });
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 1400);
    ok(await p.evaluate(() => !!document.querySelector('[data-act="setup-skip"]')), 'the setup card is showing');
    await p.focus('[data-act="setup-skip"]');
    await p.keyboard.press('Enter'); await settle(p, 700);
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act), 'intro-next', 'after setup, Enter reaches the intro');
    const seen = [];
    for (let i = 0; i < 3; i++){ await p.keyboard.press('Enter'); await settle(p, 600); seen.push(await p.evaluate(() => { const c = document.querySelector('#welcome-card h2 span'); return c ? c.textContent.trim() : 'gone'; })); }
    ok(/2/.test(seen[0]) && /3/.test(seen[1]), 'the card steps 1 to 2 to 3: ' + JSON.stringify(seen));
    eq(seen[2], 'gone', 'and it is gone after the last Enter');
    ok(await p.evaluate(() => !!document.activeElement.closest('#hero')), 'focus ends inside #hero');
    eq(p.errs, []); await p.ctx.close(); });

  await test('focus: Help replay puts focus on the intro Next', async () => {
    const p = await mk('help');
    await p.focus('[data-act="intro-replay"]');
    await p.keyboard.press('Enter'); await settle(p, 900);
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.act), 'intro-next', 'focus is on Next after the replay');
    eq(p.errs, []); await p.ctx.close(); });

  await test('review 11 and minor 1: Settings only offers install when the browser offered it, and import is a real button', async () => {
    const p = await mk('settings');
    eq(await p.evaluate(() => document.querySelectorAll('[data-act="install"]').length), 0, 'no install row when there is no install prompt');
    const imp = await p.evaluate(() => { const b = document.querySelector('[data-act="import-open"]'); return b ? b.tagName + '/' + b.getAttribute('tabindex') : null; });
    eq(imp, 'BUTTON/null', 'import is a button, so Tab reaches it');
    ok(await p.evaluate(() => !!document.getElementById('life-import')), 'and it has its own file input on the page');
    eq(p.errs, []); await p.ctx.close(); });

  await test('minor 2 and 3: the personalization counts read correctly in both languages, and the language row means one thing', async () => {
    const p = await mk('personalize');
    const ar = await p.evaluate(() => [...document.querySelectorAll('.life-head p')].map(x => x.textContent.trim()));
    ok(ar.some(x => /ما اخترتش مواضيع/.test(x)), 'no subjects: it says so instead of counting zero');
    ok(ar.some(x => /كارت/.test(x)) || ar.some(x => /كروت/.test(x)), 'the card count is there');
    ok(!ar.some(x => /1 مواضيع|1 كروت/.test(x)), 'no fixed singular: ' + JSON.stringify(ar));
    await p.goto(url + '#settings'); await settle(p, 800);
    ok(await p.evaluate(() => !document.querySelector('#life-s-lang')), 'Settings carries no language row');
    const langSettings = await p.evaluate(() => { const b = document.getElementById('langbtn'); return b ? b.textContent.trim() : null; });
    await p.goto(url + '#personalize'); await settle(p, 800);
    const langPers = await p.evaluate(() => { const b = document.getElementById('langbtn'); return b ? b.textContent.trim() : null; });
    ok(langSettings, 'the header button is there');
    eq(langSettings, langPers, 'the header button names the same language on both screens');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Help answers the basics and links back', async () => {
    const p = await mk('help');
    ok(await p.evaluate(() => document.querySelectorAll('#main section.card').length) >= 4, 'four short answers');
    await p.click('#main a[href="#life"]'); await settle(p, 450);
    eq(await p.evaluate(() => location.hash), '#life');
    eq(p.errs, []); await p.ctx.close(); });

  /* 2026-12-10.25: الألبوم is removed. The screen, its row in حياتي and both ways into it from اليوم are gone, and an
     old #album link falls back to اليوم instead of drawing an empty screen. The door check fails on the code before the
     removal (حياتي carried the row); the fallback check is a guard for old links and bookmarks. */
  await test('الألبوم is gone: no route, no door, and an old #album link lands on Today', async () => {
    const p = await mk();
    eq(await p.evaluate(() => Object.keys(VIEWS).includes('album')), false, 'no album route');
    const doors = [];
    for (const h of ['today', 'life', 'explore', 'settings', 'personalize', 'help']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await settle(p, 500);
      const n = await p.evaluate(() => document.querySelectorAll('#main a[href="#album"], #main [data-act="photo-go"], #main [data-act="alb-mon"], #main [data-act="alb-now"]').length);
      if (n) doors.push(h + ':' + n);
    }
    eq(doors, [], 'nothing points at the album');
    await p.evaluate(() => { location.hash = '#album'; }); await settle(p, 700);
    eq(await p.evaluate(() => state.view), 'today', 'an old #album link lands on Today');
    eq(p.errs, []); await p.ctx.close(); });

  await test('nothing regressed on the screens the hub links to', async () => {
    const p = await mk();
    for (const h of ['today', 'explore', 'life', 'settings', 'help', 'roles', 'gym', 'money', 'reflect', 'work', 'people', 'library', 'feed', 'pause']) {
      await p.goto(url + '#' + h); await settle(p, 700);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar, #main section')), 'renders ' + h);
    }
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
