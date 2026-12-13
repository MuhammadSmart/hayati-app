// 2026-12-11.58 — the money page (الفلوس) is gone: expenses, income, budgets, savings goals, bills and debts, with its
// Finance dashboard (owner, 2026-12-11: «الصفحة كلها»). The first assertions bite on the code before the change: the route
// exists, حياتي has the row, Today has the card, Quick record has «مصروف», Coming up lists a bill. The storage checks are the
// promise the change makes: nothing is deleted from a device, and the backup still carries what was there.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const TODAY = '2026-12-05';
  const mk = async (hash = 'today') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated(TODAY); // money this month, a monthly bill due in two days and a family occasion
    d.settings = Object.assign({}, d.settings, { lang: 'ar', setupDone: true, todayHidden: [], budgets: { Groceries: 3000 }, savings: [{ id: 's1', name: 'Synthetic camera', target: 5000, saved: 1200 }] });
    d.debts = { d1: { id: 'd1', who: 'Synthetic friend', amount: 200, dir: 'owed', note: '' } };
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.d = d;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + hash); await settle(p, 1600); return p;
  };

  await test('no money route: old #money and #money/insights links land on اليوم, and nothing defines the page', async () => {
    for (const h of ['money', 'money/insights', 'money/track']) {
      const p = await mk(h);
      eq(await p.evaluate(() => state.view), 'today', `an old #${h} link lands on Today`);
      eq(p.errs, [], h); await p.ctx.close();
    }
    const p = await mk('today');
    eq(await p.evaluate(() => Object.keys(VIEWS).includes('money')), false, 'no money route');
    eq(await p.evaluate(() => [typeof viewMoney, typeof moneyCard, typeof addTx, typeof billsSection, typeof debtsSection, typeof fmtMoney, typeof catLabel].join(',')),
      'undefined,undefined,undefined,undefined,undefined,undefined,undefined', 'the page, its Today card, its bills and debts and its money words are gone');
    eq(await p.evaluate(() => [Object.keys(INS_ROUTES).includes('money'), INS_AREAS.includes('finance')]), [false, false], 'no Finance dashboard');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('no door to money on any screen: اليوم, حياتي, the sidebar, the bottom bar, Quick record', async () => {
    const p = await mk('today');
    const doors = [];
    for (const h of ['today', 'life', 'personalize', 'settings', 'help', 'reflect', 'prayers', 'work', 'people', 'gym', 'deen-courses']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await settle(p, 700);
      const n = await p.evaluate(() => ({
        link: document.querySelectorAll('#main a[href^="#money"]').length,
        act: document.querySelectorAll('#main [data-act^="tx-"], #main [data-act^="bill-"], #main [data-act^="debt-"], #main [data-act^="sv-"], #main [data-form^="tx-"], #main [data-form^="bill-"], #main [data-form^="debt-"], #main [data-id="finance"]').length }));
      if (n.link || n.act) doors.push(h + ':' + JSON.stringify(n));
    }
    eq(doors, [], 'no screen offers a way into money');
    eq(await p.evaluate(() => NAV.map(n => n[0]).includes('money')), false, 'not in the sidebar list');
    eq(await p.evaluate(() => document.querySelectorAll('#tabs a[href="#money"], #bnav [data-id="money"]').length), 0, 'no tab and no bottom-bar button');
    await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 600);
    await p.click('#bnav [data-id=add]'); await settle(p, 400);
    eq(await p.locator('.sheet [data-act=rec-type][data-t=expense]').count(), 0, 'Quick record offers no expense');
    ok(await p.locator('.sheet [data-act=rec-type][data-t=workout]').count() === 1, 'and still offers the rest');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('اليوم has no money card, Coming up lists no bill, and the customizer does not offer the card', async () => {
    const p = await mk('today');
    eq(await p.evaluate(() => TODAY_CARDS.map(c => c[0]).includes('money')), false, 'not in the card list');
    eq(await p.evaluate(() => todayShown().includes('money') || todayOrder().includes('money')), false, 'a saved list that names it drops it');
    const main = await p.locator('#main').innerText();
    ok(!main.includes('Internet bill'), 'the stored bill is not shown'); ok(main.includes('Family lunch'), 'an occasion still is: ' + main.slice(0, 200));
    await p.evaluate(() => { location.hash = '#personalize'; }); await settle(p, 800);
    await p.click('[data-act="cust-toggle"]'); await settle(p, 400);
    eq(await p.evaluate(() => document.querySelectorAll('#cust-panel [data-act="cust-card"][data-id="money"]').length), 0, 'the customizer offers no money card');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('money data already on the device is untouched, and the backup still carries it', async () => {
    const p = await mk('today');
    const m = TODAY.slice(0, 7), tx = p.d.money[m].tx;
    const read = () => p.evaluate(m => {
      const raw = JSON.parse(localStorage.getItem('hayati-v1'));
      return { store: [raw.money[m].tx.length, raw.debts.d1.who, raw.events.e1.kind, raw.settings.budgets.Groceries, raw.settings.savings[0].name],
        state: [state.money[m].tx.length, state.debts.d1.who, state.events.e1.kind, state.settings.budgets.Groceries, state.settings.savings[0].name],
        cols: ['money', 'debts', 'events'].every(c => COLS.includes(c)) };
    }, m);
    const want = [tx.length, 'Synthetic friend', 'bill', 3000, 'Synthetic camera'];
    let k = await read(); eq(k.store, want, 'the stored records are unchanged'); eq(k.state, want, 'and the app still loads them'); ok(k.cols, 'money and debts are still stored collections');
    await p.evaluate(() => setQuran('read', 1)); await settle(p, 900); // a save of something else keeps them
    k = await read(); eq(k.store, want, 'a save elsewhere keeps them');
    const b = await p.evaluate(async m => { const x = await buildBackup(); return [x.money[m].tx.length, x.debts.d1.who, x.events.e1.kind, x.settings.budgets.Groceries, x.settings.savings[0].name]; }, m);
    eq(b, want, 'the backup carries them');
    await p.reload(); await settle(p, 1500); eq((await read()).state, want, 'and they survive a reload');
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a profile with stored money, bills and debts renders every screen with no page error', async () => {
    const p = await mk('today');
    for (const h of ['today', 'life', 'personalize', 'settings', 'help', 'explore', 'library', 'learn', 'reflect', 'prayers', 'work', 'people', 'gym', 'pause', 'feed', 'quran', 'adhkar', 'deen-courses', 'work-courses']) {
      await p.goto(url + '#' + h); await settle(p, 600);
      ok(await p.evaluate(() => !!document.querySelector('#main h1, #main .daybar, #main section')), 'renders ' + h);
    }
    eq(p.errs, [], 'no page error on any of them');
    await p.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\nmoney-removed: ${s.pass} pass, ${s.fail} fail`);
  if (s.fail) process.exitCode = 1;
})();
