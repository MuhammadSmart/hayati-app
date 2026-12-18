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

  await test('My Life is four groups, and every row is a destination that exists', async () => {
    const p = await mk('life');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-plan', 'life-track', 'life-worship', 'life-reflect', 'life-app']);
    const bad = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')]
      .map(a => a.getAttribute('href').slice(1)).filter(h => !VIEWS[h]));
    eq(bad, [], 'every linked row points at a real view');
    /* #72 (owner, 2026-12-11): the hub keeps only rows with no other door. Five duplicates left it
       (adhkar, deen-courses, work-courses, games, feed). مقاطع مفيدة and التخصيص stayed: a profile with no
       content has no other door to either. The money row left with the money page (2026-12-11.58), the work row with the work page (.75): 10 rows. */
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')].map(a => a.getAttribute('href'))),
      ['#people', '#gym', '#watch', '#quran', '#mushaf', '#hadith', '#reflect', '#settings', '#personalize', '#help'], 'the hub rows, exactly');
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

  await test('review 4: Quran and the mushaf stay in My Life; adhkar and deen courses are reached from worship (#72)', async () => {
    const p = await mk('life');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')].map(a => a.getAttribute('href')));
    for (const h of ['#quran', '#mushaf']) ok(hrefs.includes(h), 'My Life links ' + h);
    for (const h of ['#adhkar', '#deen-courses', '#work-courses', '#games', '#feed']) ok(!hrefs.includes(h), 'My Life no longer repeats ' + h);
    await p.click('.life-group a.life-row[href="#mushaf"]'); await settle(p, 700);
    eq(await p.evaluate(() => location.hash), '#mushaf', 'and the mushaf opens');
    ok(await p.evaluate(() => !!document.querySelector('#main')), 'with a screen on it');
    /* #72: the worship tab owns both of the rows that left, from a cold start and through its own doors */
    await p.goto(url + '#today'); await settle(p, 500);
    await p.click('[data-act="bnav"][data-id="worship"]'); await settle(p, 900);
    for (const h of ['#adhkar', '#deen-courses']) {
      const door = await p.$(`#main a[href="${h}"]`);
      ok(!!door, 'the worship screen carries ' + h);
      if (door){ await door.click(); await settle(p, 700); eq(await p.evaluate(() => location.hash), h, 'and it opens');
        await p.click('[data-act="bnav"][data-id="worship"]'); await settle(p, 700); } }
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

  /* 2026-12-10.50: the «أدواري» group left with the roles feature (issue #126). The centre gathers what is left —
     subjects, Today's cards and the language — and this check still names them one by one, so a group that quietly
     disappears is still caught. */
  await test('2B: the personalization centre gathers subjects, Today cards and language', async () => {
    const p = await mk('personalize');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-p-subjects', 'life-p-today', 'life-p-lang']);
    eq(await p.evaluate(() => document.querySelectorAll('#main a[href="#roles"]').length), 0, 'and carries no roles row');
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
    ok(await p.evaluate(() => /أهلاً بيك في حياتي|Welcome to Hayati/.test(document.querySelector('#main').textContent)), 'the setup card is the one welcome on the screen');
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
    for (const h of ['today', 'explore', 'life', 'settings', 'help', 'gym', 'reflect', 'work', 'people', 'library', 'feed', 'pause']) {
      await p.goto(url + '#' + h); await settle(p, 700);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar, #main section')), 'renders ' + h);
    }
    eq(p.errs, []); await p.ctx.close(); });

  /* the prayer settings and the Hijri adjustment live in Settings; العبادات keeps a shortcut to each, which opens that group */
  await test('Worship: prayer settings and the Hijri adjustment open in Settings at their group, in Arabic and English, at 360px', async () => {
    const p = await mk('prayers'); await p.setViewportSize({ width: 360, height: 800 }); await settle(p, 300);
    eq(await p.locator('#main #p-city, #main [data-act="hijri-off"], #main [data-act="prayer-pos"]').count(), 0, 'no settings controls left on العبادات');
    const under = id => p.evaluate(i => { const g = document.getElementById(i).getBoundingClientRect(), h = document.querySelector('header.top').getBoundingClientRect();
      return g.top >= h.bottom - 1 && g.top < innerHeight; }, id);
    await p.click('#main a[href="#settings/prayer"]'); await settle(p, 700);
    eq(await p.evaluate(() => location.hash), '#settings', 'the address bar keeps the usual route');
    eq(await p.locator('#life-s-prayer #p-city').count(), 1, 'the city picker is in Settings');
    eq(await p.locator('#life-s-prayer [data-act="prayer-pos"]').count(), 2, 'and the card position');
    eq(await p.evaluate(() => document.activeElement === document.querySelector('#life-s-prayer h2')), true, 'focus is on the group heading');
    ok(await under('life-s-prayer'), 'the group is in view, below the header');
    await p.selectOption('#p-city', 'luxor'); await settle(p, 400); eq(await p.evaluate(() => state.settings.prayer.city), 'luxor', 'the picker still saves');
    await p.goto(url + '#prayers'); await settle(p, 700);
    await p.click('#main a[href="#settings/hijri"]'); await settle(p, 700);
    eq(await p.evaluate(() => document.activeElement === document.querySelector('#life-s-hijri h2')), true, 'focus is on the Hijri group heading');
    ok(await under('life-s-hijri'), 'the Hijri group is in view, below the header');
    await p.click('#life-s-hijri [data-act="hijri-off"][data-v="1"]'); await settle(p, 400);
    eq(await p.evaluate(() => state.settings.hijriOffset), 1, 'the adjustment still saves');
    for (const k of ['prayer', 'hijri', 'prayer']){ /* a cold open (bookmark, reload): boot() draws again after route() */
      await p.goto(url + '?cold=' + k + '#settings/' + k); await settle(p, 900);
      eq(await p.evaluate(i => document.activeElement === document.querySelector('#life-s-' + i + ' h2'), k), true, 'cold open keeps focus on the ' + k + ' heading');
      ok(await under('life-s-' + k), 'cold open shows the ' + k + ' group below the header'); }
    await p.goto(url + '#prayers'); await settle(p, 700);
    await p.locator('#langbtn').click(); await settle(p, 500);
    eq(await p.locator('#main a[href="#settings/prayer"]').getAttribute('aria-label'), 'Prayer settings');
    eq((await p.locator('#main a[href="#settings/hijri"]').innerText()).trim(), 'Adjust the Hijri date');
    await p.click('#main a[href="#settings/hijri"]'); await settle(p, 700);
    eq((await p.locator('#life-s-hijri h2').innerText()).trim(), 'Hijri date');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Qada, fasting and Friday logging are gone app-wide; their stored records stay, and the Friday sunan line stays', async () => {
    const at = async (day, w, lang) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, timezoneId: 'Africa/Cairo' });
      await ctx.clock.setFixedTime(new Date(day + 'T13:10:00Z'));
      const d = populated(day); d.settings.lang = lang;
      d.days['2026-12-01'] = Object.assign({ date: '2026-12-01' }, d.days['2026-12-01'], { fast: 'sunnah' });
      d.days[day] = Object.assign({}, d.days[day], { friday: { kahf: true } });
      Object.assign(d.settings, { qadaMissed: { '2026-12-01|isha': 1 }, qadaMadeUp: 3, fastOwedAdded: 2 });
      await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
      const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
      p.on('pageerror', e => p.errs.push(e.message));
      p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
      return p; };
    const gone = '[data-act="qada"], [data-act="fast"], [data-act="friday"], [data-act="fast-owed"], [data-act="qada-yes"], #fast-details';
    for (const [w, lang] of [[320, 'ar'], [360, 'en']]){
      const p = await at('2026-12-04', w, lang);   /* a Friday */
      for (const h of ['today', 'prayers']){
        await p.goto(url + '?w=' + w + '#' + h); await settle(p, 1000);
        eq(await p.locator(gone).count(), 0, `no Qada, fasting or Friday control on #${h} (${lang}, ${w}px)`);
        eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no sideways scroll on #${h} at ${w}px`);
        await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p, 300);
        ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#main .card')].pop(), b = document.querySelector('.bnav');
          return !c || !b || getComputedStyle(b).display === 'none' || c.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1; }), `the bottom bar does not cover the last card on #${h} at ${w}px`); }
      await p.goto(url + '?f=' + w + '#today'); await settle(p, 1000);
      eq(await p.locator('#fri-row').count(), 1, 'the Friday sunan line still shows under the prayer card on a Friday');
      eq(p.errs, []); await p.ctx.close(); }
    const p = await at('2026-12-05', 390, 'ar');
    await p.goto(url + '#today'); await settle(p, 1000);
    /* the prayer card opens folded on Today: its toggle (or «تعديل» on a full day) shows the tiles */
    if (!(await p.locator('[data-act="prayer-open"][data-p="asr"]').count())) { await p.click('[data-act="prayers-toggle"][aria-expanded="false"], [data-act="prayer-edit"]'); await settle(p, 400); }
    await p.click('[data-act="prayer-open"][data-p="asr"]'); await settle(p, 600);
    await p.click('[data-act="prayer-set"][data-p="asr"][data-s="missed"]'); await settle(p, 800);
    eq(await p.locator('#sheet-bg.open').count(), 0, 'a missed prayer no longer opens a Qada question');
    eq(await p.evaluate(() => state.days[todayKey()].prayers.asr), 'missed', 'the missed prayer is logged');
    await p.goto(url + '?r=1#prayers'); await settle(p, 1000);
    const kept = await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('hayati-v1')), s = x.settings;
      return [x.days['2026-12-01'].fast, JSON.stringify(x.days['2026-12-05'].friday), JSON.stringify(s.qadaMissed), s.qadaMadeUp, s.fastOwedAdded]; });
    eq(JSON.stringify(kept), JSON.stringify(['sunnah', '{"kahf":true}', '{"2026-12-01|isha":1}', 3, 2]), 'the old records are still stored after a reload');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Worship: the calendar comes first with the nearest three occasions, and the rest and the Sunnah rows open from the keyboard', async () => {
    for (const [w, lang] of [[320, 'ar'], [360, 'en']]){
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, timezoneId: 'Africa/Cairo' });
      await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
      const d = populated('2026-12-05'); d.settings.lang = lang;
      d.days['2026-12-05'] = Object.assign({}, d.days['2026-12-05'], { sunnah: { fajr: 1, witr: 1 } });
      await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
      const p = await ctx.newPage(); p.errs = [];
      p.on('pageerror', e => p.errs.push(e.message));
      p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
      await p.goto(url + '#prayers'); await settle(p, 1000);
      const cards = await p.evaluate(() => [...document.querySelectorAll('#main .grid > .card')].map(c => !!c.querySelector('a[href="#settings/hijri"]')));
      eq(cards[0], true, `the Islamic calendar is the first card (${lang})`);
      const cal = p.locator('#main .grid > .card').first();
      eq(await cal.locator(':scope > .list > .item').count(), 3, 'three occasions show');
      ok(!(await cal.innerText()).includes('>'), 'no stray «>» shows as text in the calendar card');
      eq(await p.evaluate(() => ['hijri-all', 'sunnah-details'].map(i => getComputedStyle(document.querySelector('#' + i + ' > summary')).display)), ['list-item', 'list-item'], 'both toggles keep the native disclosure marker');
      const more = await p.evaluate(() => { const x = document.getElementById('hijri-all'); return { open: x.open, n: x.querySelectorAll('.item').length, label: x.querySelector('summary').textContent }; });
      eq(more.open, false, 'the rest start closed');
      ok(more.n >= 1 && more.label.includes('(' + more.n + ')'), 'the toggle counts the hidden occasions: ' + more.label);
      eq(await p.evaluate(() => document.getElementById('sunnah-details').open), false, 'the Sunnah rows start closed');
      ok(await p.locator('#main .metric').count() >= 2, 'the two Sunnah numbers stay on the card');
      for (const id of ['hijri-all', 'sunnah-details']){
        await p.focus(`#${id} > summary`); await p.keyboard.press('Enter'); await settle(p, 200);
        eq(await p.evaluate(i => document.getElementById(i).open, id), true, `Enter opens #${id}`);
        await p.evaluate(() => render()); await settle(p, 300);
        eq(await p.evaluate(i => document.getElementById(i).open, id), true, `#${id} stays open after a render`);
        await p.focus(`#${id} > summary`); await p.keyboard.press(' '); await settle(p, 200);
        eq(await p.evaluate(i => document.getElementById(i).open, id), false, `Space closes #${id}`);
        await p.focus(`#${id} > summary`); await p.keyboard.press('Enter'); await settle(p, 200); }
      ok(await p.evaluate(() => document.getElementById('hijri-all').getBoundingClientRect().height > 0
        && [...document.querySelectorAll('#sunnah-details .bar')].length >= 8), 'both open with their content');
      eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no sideways scroll at ${w}px`);
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p, 300);
      ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#main .card')].pop(), b = document.querySelector('.bnav');
        return !c || !b || getComputedStyle(b).display === 'none' || c.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1; }), `the bottom bar does not cover the last card at ${w}px`);
      eq(p.errs, []); await ctx.close(); } });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
