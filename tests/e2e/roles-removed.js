// 2026-12-10.30 — the roles surface is gone (issue #126; owner, 2026-12-10: «مش عايز أي حاجة ليها علاقة بالأدواااااااار»).
// The first assertions bite on the code before the change: the route exists, the desktop sidebar has the tab, حياتي →
// التخصيص has the row, Today has the card, Explore has the role filter. The storage checks are the promise the change
// makes: nothing is deleted from a device, and the backup still carries what was there.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ROLES = {
    r1: { name: 'أب', tpl: 'father', tag: 'parent', vision: 'أسمعهم قبل ما أتكلم', order: 1, status: 'active', links: [], notes: [{ d: '2026-12-04', t: 'قعدت معاهم نص ساعة' }], created: 1, updated: 1 },
    r2: { name: 'مهندس', tpl: 'engineer', tag: 'worker', vision: 'أتعلّم كل شهر حاجة', order: 2, status: 'active', links: [], notes: [], created: 2, updated: 2 }
  };
  const mk = async (hash = 'today', opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: opts.h || 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05');
    /* every card off except the free-time card and the contextual one: the roles card used to sit right after them, so
       this is the Today that showed it before the change and must not show it now */
    d.settings = Object.assign({}, d.settings, { lang: 'ar', setupDone: true,
      todayHidden: ['play', 'plan', 'daily', 'garden', 'deen', 'gym', 'challenge', 'work', 'people', 'money', 'courses', 'upcoming', 'reflect', 'body'] });
    d.roles = JSON.parse(JSON.stringify(opts.roles === undefined ? ROLES : opts.roles));
    if (opts.data) opts.data(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + hash); await settle(p, 1600); return p;
  };

  await test('no roles route: an old #roles link lands on اليوم, and nothing defines the page', async () => {
    const p = await mk('roles');
    eq(await p.evaluate(() => Object.keys(VIEWS).includes('roles')), false, 'no roles route');
    eq(await p.evaluate(() => state.view), 'today', 'an old #roles link lands on Today');
    eq(await p.evaluate(() => [typeof viewRoles, typeof rolesTodayCard, typeof needRoles, typeof hasRoles].join(',')),
      'undefined,undefined,undefined,undefined', 'the page, its Today card and its lazy loader are gone');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('no door to roles on any screen: اليوم, حياتي, التخصيص, الإعدادات, المساعدة, استكشف, the sidebar, the bottom bar', async () => {
    const p = await mk('today');
    const doors = [];
    for (const h of ['today', 'life', 'personalize', 'settings', 'help', 'explore', 'library', 'learn', 'reflect', 'prayers', 'work', 'people', 'money', 'gym', 'pause', 'feed']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await settle(p, 700);
      const n = await p.evaluate(() => {
        const link = document.querySelectorAll('#main a[href="#roles"]').length;
        const act = document.querySelectorAll('#main [data-act^="role-"]').length;
        const words = /أدوار|My roles|Role settings/i.test(document.querySelector('#main').innerText || '');
        return { link, act, words };
      });
      if (n.link || n.act || n.words) doors.push(h + ':' + JSON.stringify(n));
    }
    eq(doors, [], 'no screen offers a way into roles and none names them');
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs a')].map(a => a.getAttribute('href')));
    ok(!tabs.includes('#roles'), 'the desktop sidebar has no أدواري tab: ' + JSON.stringify(tabs));
    const bnav = await p.evaluate(() => [...document.querySelectorAll('#bnav [data-act=bnav]')].map(b => b.dataset.id));
    ok(!bnav.includes('roles'), 'and neither does the bottom bar: ' + JSON.stringify(bnav));
    eq(p.errs, []); await p.ctx.close();
  });

  await test('اليوم has no roles card, and the customizer does not offer one', async () => {
    const p = await mk('today');
    eq(await p.locator('#roles-today').count(), 0, 'no roles card');
    eq(await p.evaluate(() => TODAY_CARDS.map(c => c[0]).includes('roles')), false, 'and it is not in the card list any more');
    await p.evaluate(() => { location.hash = '#personalize'; }); await settle(p, 800);
    await p.click('[data-act="cust-toggle"]'); await settle(p, 400);
    eq(await p.evaluate(() => document.querySelectorAll('#cust-panel [data-act="cust-card"][data-id="roles"]').length), 0, 'the customizer offers no roles card');
    ok(!/أدواري/.test(await p.locator('#main').innerText()), 'and does not name it');
    /* a saved order or hidden list that still names roles is simply dropped, not left to break the screen */
    eq(await p.evaluate(() => todayOrder().includes('roles')), false, 'a saved order that names roles drops it');
    eq(await p.evaluate(() => todayShown().includes('roles')), false, 'a saved hidden list that names roles drops it');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('استكشف has no role filter', async () => {
    const p = await mk('explore');
    eq(await p.evaluate(() => document.querySelectorAll('[data-act="ex-role"]').length), 0, 'no role chips');
    ok(!/لدور من أدوارك/.test(await p.locator('#main').innerText()), 'and the filter is not named');
    ok(!/أدوار/.test(await p.locator('#main').innerText()), 'nothing on the screen names roles');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('role data already on the device is untouched, and the backup still carries it', async () => {
    const p = await mk('today');
    const kept = await p.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('hayati-v1'));
      return { inStore: raw.roles && raw.roles.r1 && raw.roles.r1.vision, inState: (state.roles.r1 || {}).vision,
        notes: ((state.roles.r1 || {}).notes || []).length, count: Object.keys(state.roles || {}).length,
        inCols: COLS.includes('roles') };
    });
    eq(kept.inStore, 'أسمعهم قبل ما أتكلم', 'the stored record is unchanged');
    eq(kept.inState, 'أسمعهم قبل ما أتكلم', 'and the app still loads it');
    eq(kept.count, 2, 'both roles are there');
    eq(kept.notes, 1, 'with their notes');
    ok(kept.inCols, 'and roles is still a stored collection, so nothing is dropped on the next save');
    const backup = await p.evaluate(() => buildBackup());
    eq(backup.roles && backup.roles.r1 && backup.roles.r1.vision, 'أسمعهم قبل ما أتكلم', 'the backup carries the role');
    await p.reload(); await settle(p, 1500);
    eq(await p.evaluate(() => (state.roles.r1 || {}).vision), 'أسمعهم قبل ما أتكلم', 'and it survives a reload');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a profile with stored roles renders every screen with no page error', async () => {
    const p = await mk('today');
    for (const h of ['today', 'life', 'personalize', 'settings', 'help', 'explore', 'library', 'learn', 'reflect', 'work', 'people', 'money', 'gym', 'pause', 'feed', 'quran', 'mushaf', 'adhkar', 'deen-courses', 'work-courses']) {
      await p.goto(url + '#' + h); await settle(p, 600);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar, #main section')), 'renders ' + h);
    }
    eq(p.errs, [], 'no page error on any of them');
    await p.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\nroles-removed: ${s.pass} pass, ${s.fail} fail`);
  if (s.fail) process.exitCode = 1;
})();
