// Phase 2A: the My Life hub replaces the flat More sheet. Synthetic data only.
const { serve, launch, test, eq, ok, summary } = require('./lib');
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
    await p.goto(url + '#' + hash); await p.waitForTimeout(1200); return p;
  };

  await test('bottom navigation: five destinations, and My Life takes the place of More', async () => {
    const p = await mk();
    eq(await p.evaluate(() => [...document.querySelectorAll('[data-act="bnav"]')].map(e => e.dataset.id)), ['today', 'explore', 'add', 'worship', 'life']);
    eq(await p.evaluate(() => document.querySelector('[data-act="bnav"][data-id="life"] span').textContent), 'حياتي');
    eq(await p.evaluate(() => document.querySelectorAll('[data-act="bnav"][data-id="more"]').length), 0, 'no More tab left');
    await p.click('[data-act="bnav"][data-id="life"]'); await p.waitForTimeout(500);
    eq(await p.evaluate(() => location.hash), '#life');
    eq(p.errs, []); await p.ctx.close(); });

  await test('My Life is four groups, and every row is a destination that exists', async () => {
    const p = await mk('life');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-plan', 'life-track', 'life-reflect', 'life-app']);
    const bad = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')]
      .map(a => a.getAttribute('href').slice(1)).filter(h => !VIEWS[h]));
    eq(bad, [], 'every linked row points at a real view');
    ok(await p.evaluate(() => document.querySelectorAll('.life-group .life-row').length) >= 12, 'enough rows to cover the old sheet');
    eq(p.errs, []); await p.ctx.close(); });

  await test('every row opens its screen', async () => {
    const p = await mk('life');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.life-group a.life-row')].map(a => a.getAttribute('href')));
    for (const h of hrefs) {
      await p.goto(url + '#life'); await p.waitForTimeout(250);
      await p.click(`.life-group a.life-row[href="${h}"]`); await p.waitForTimeout(450);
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
    await p.click('[data-act="bnav"][data-id="life"]'); await p.waitForTimeout(400);
    await p.click('.life-group a.life-row[href="#settings"]'); await p.waitForTimeout(500);
    eq(await p.evaluate(() => location.hash), '#settings');
    ok(await p.evaluate(() => !!document.querySelector('#life-s-lang') && !!document.querySelector('#life-s-data') && !!document.querySelector('#life-s-about')), 'language, data and about are here');
    ok(await p.evaluate(() => !!document.querySelector('#main [data-act="backup"]')), 'backup stays one tap away');
    ok(await p.evaluate(() => /2026-12-0/.test(document.querySelector('#life-s-about').textContent)), 'the version is shown');
    eq(p.errs, []); await p.ctx.close(); });

  await test('2B: the personalization centre gathers subjects, Today cards, roles and language', async () => {
    const p = await mk('personalize');
    eq(await p.evaluate(() => [...document.querySelectorAll('.life-group')].map(g => g.id)), ['life-p-subjects', 'life-p-today', 'life-p-roles', 'life-p-lang']);
    await p.click('#main [data-act="cust-open"]'); await p.waitForTimeout(700);
    eq(await p.evaluate(() => location.hash), '#today');
    ok(await p.evaluate(() => { const c = document.getElementById('cust-panel'); return !!c && !c.hasAttribute('hidden'); }), 'the Today customizer opens from here');
    await p.goto(url + '#settings'); await p.waitForTimeout(700);
    ok(await p.evaluate(() => !!document.querySelector('#main a[href="#personalize"]')), 'Settings links to the personalization centre');
    eq(p.errs, []); await p.ctx.close(); });

  await test('2B: a new profile sees the introduction card on Today, can skip it, and existing users never do', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' });
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', err => p.errs.push(err.message));
    await p.goto(url + '#today'); await p.waitForTimeout(1400);
    ok(await p.evaluate(() => !!document.querySelector('#welcome-card')), 'the introduction is on Today');
    eq(await p.evaluate(() => location.hash), '#today', 'and Today is still the screen');
    await p.click('[data-act="intro-next"]'); await p.waitForTimeout(300);
    await p.click('[data-act="intro-skip"]'); await p.waitForTimeout(600);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'skip removes it');
    eq(await p.evaluate(() => state.settings.introSeen), true, 'and it does not come back');
    await p.goto(url + '#today'); await p.waitForTimeout(900);
    eq(await p.evaluate(() => !!document.querySelector('#welcome-card')), false, 'gone on the next visit');
    eq(p.errs, []); await ctx.close();
    const q = await mk('today');
    eq(await q.evaluate(() => !!document.querySelector('#welcome-card')), false, 'existing data never shows it');
    eq(q.errs, []); await q.ctx.close(); });

  await test('Help answers the basics and links back', async () => {
    const p = await mk('help');
    ok(await p.evaluate(() => document.querySelectorAll('#main section.card').length) >= 4, 'four short answers');
    await p.click('#main a[href="#life"]'); await p.waitForTimeout(450);
    eq(await p.evaluate(() => location.hash), '#life');
    eq(p.errs, []); await p.ctx.close(); });

  await test('nothing regressed on the screens the hub links to', async () => {
    const p = await mk();
    for (const h of ['today', 'explore', 'life', 'settings', 'help', 'roles', 'gym', 'money', 'album', 'reflect', 'work', 'people', 'library', 'feed', 'quick', 'pause']) {
      await p.goto(url + '#' + h); await p.waitForTimeout(700);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar, #main section')), 'renders ' + h);
    }
    eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
