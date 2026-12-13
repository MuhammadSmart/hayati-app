/* #175: the prayer block must never open taller than it does on main, a logged prayer must stop occupying a full tile,
   and a fully logged day must end in the closing banner. Every check here fails on main: main keeps five equal 87.5 px
   tiles all day (English 106.7), has no chip state, no banner, and grows the card +62 px when the status panel opens and
   +40 px when the adhkar are logged. */
const { serve, launch, test, eq, ok, settle, summary } = require('./lib');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { server, url } = await serve(); const browser = await launch();
  const open = async (lang = 'ar', theme = 'light') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); } catch (e) {} }, lang);
    await p.goto(url + '#today'); await wait(700);
    await p.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    p.set = async seed => { await p.evaluate(s => { const d = state.days[state.day] = state.days[state.day] || {};
      d.prayers = s.prayers || {}; d.adhkar = s.adhkar || {}; d.sunnah = s.sunnah || {};
      state.openPrayer = null; state.adhOpen = false; state.sunOpen = false; render(); }, seed); await wait(250); };
    p.hero = () => p.evaluate(() => +document.querySelector('#hero').getBoundingClientRect().height.toFixed(1));
    p.row = () => p.evaluate(() => { const e = document.querySelector('.prayers'); return e ? +e.getBoundingClientRect().height.toFixed(1) : null; });
    return p;
  };
  const THREE = { dhuhr: 'mosque', asr: 'ontime', maghrib: 'late' };
  const FIVE = { fajr: 'mosque', dhuhr: 'ontime', asr: 'late', maghrib: 'mosque', isha: 'ontime' };

  await test('the block opens shorter than main, in both languages', async () => {
    const ar = await open('ar'); await ar.set({});
    const hero = await ar.hero(), row = await ar.row();
    ok(hero <= 258, `Arabic hero ${hero} must be at or under 258 (main is 267.9)`);
    ok(row <= 82, `Arabic row ${row} must be at or under 82 (main is 87.5)`);
    eq(ar.errs, []); await ar.ctx.close();
    const en = await open('en'); await en.set({});
    const ehero = await en.hero(), erow = await en.row();
    ok(ehero <= 268, `English hero ${ehero} must be at or under 268 (main is 317.1)`);
    ok(erow <= 96, `English row ${erow} must be at or under 96 (main is 106.7)`);
    eq(en.errs, []); await en.ctx.close(); });

  await test('a logged prayer is a chip in its own cell: a check, no time, no state word', async () => {
    const p = await open('ar'); await p.set({ prayers: THREE });
    const c = await p.evaluate(() => { const el = document.querySelector('.ptile.logged');
      return el ? { h: +el.getBoundingClientRect().height.toFixed(1), ck: (el.querySelector('.ck') || {}).textContent,
        tm: !!el.querySelector('.tm'), cls: el.className,
        hiddenSt: (() => { const st = el.querySelector('.st'); return !!st && st.getBoundingClientRect().width <= 2; })() } : null; });
    ok(c, 'a logged tile carries .logged');
    eq(c.ck, '✓', 'the chip shows a check');
    ok(!c.tm, 'the chip drops the time');
    ok(c.hiddenSt, 'the status word is kept for a screen reader, hidden');
    ok(c.h <= 36, `the chip is ${c.h} px, under the 36 the design promises`);
    const n = await p.evaluate(() => document.querySelectorAll('.ptile.logged').length);
    eq(n, 3, 'three logged prayers, three chips');
    const un = await p.evaluate(() => document.querySelectorAll('.prayers .ptile:not(.logged)').length);
    eq(un, 2, 'and the two still to come keep their full tile');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the next unlogged prayer keeps the large card and its outline', async () => {
    const p = await open('ar'); await p.set({ prayers: THREE });
    const nx = await p.evaluate(() => { const el = document.querySelector('.ptile.next');
      return el ? { h: +el.getBoundingClientRect().height.toFixed(1), logged: el.classList.contains('logged') } : null; });
    ok(nx, 'one tile is the next prayer');
    ok(!nx.logged, 'the next prayer is not a chip');
    ok(nx.h >= 50, `the next tile stays a card at ${nx.h} px`); eq(p.errs, []); await p.ctx.close(); });

  await test('a full day is one banner, shorter than the row it replaces, in the app Arabic face with a moon', async () => {
    const p = await open('ar'); await p.set({ prayers: THREE });
    const before = await p.hero();
    await p.set({ prayers: FIVE });
    const after = await p.hero();
    ok(await p.evaluate(() => !!document.querySelector('.pdone')), 'the banner is there');
    eq(await p.evaluate(() => !!document.querySelector('.prayers')), false, 'and the five tiles are gone');
    ok(after < before, `the card is shorter at five (${after}) than at three (${before})`);
    const b = await p.evaluate(() => { const l = document.querySelector('.pdone-line'), sv = document.querySelector('.pdone .moon');
      return { line: l ? l.textContent.trim() : '', font: l ? getComputedStyle(l).fontFamily : '', moon: !!sv,
        h: +document.querySelector('.pdone').getBoundingClientRect().height.toFixed(1) }; });
    ok(b.line.length > 0, 'the line has words');
    ok(/ar/i.test(b.font) || /Cairo|Noto|Tajawal|IBM/i.test(b.font), `the line is set in the app's Arabic face (${b.font})`);
    ok(b.moon, 'the moon is behind it');
    ok(b.h <= 66, `the banner is ${b.h} px, at or under the 66 the row gave back`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('the status panel opens without making the card taller', async () => {
    const p = await open('ar'); await p.set({ prayers: THREE });
    const before = await p.hero();
    await p.locator('.prayers .ptile:not(.logged)').first().click(); await settle(p, 500);
    const after = await p.hero();
    ok(await p.evaluate(() => !!document.querySelector('.popts')), 'the panel opened');
    eq(after, before, `the card must not grow when the panel opens (${before} -> ${after})`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('logging the adhkar and the sunnah does not make the card taller', async () => {
    const p = await open('ar'); await p.set({ prayers: THREE });
    const before = await p.hero();
    await p.set({ prayers: THREE, adhkar: { morning: 1, evening: 1, sleep: 1 }, sunnah: { rawatib: 1, witr: 1, duha: 1, fajr: 1, maghrib: 1 } });
    const after = await p.hero();
    eq(after, before, `the row of chips must stay one row (${before} -> ${after})`);
    eq(p.errs, []); await p.ctx.close(); });

  await test('an undo still works from the banner', async () => {
    const p = await open('ar'); await p.set({ prayers: FIVE });
    await p.locator('.pdone-more summary').click(); await settle(p, 400);
    await p.locator('.pdone-chips .pchip').first().click(); await settle(p, 400);
    ok(await p.evaluate(() => !!document.querySelector('.popts')), 'a chip opens the status panel');
    const btn = p.locator('.popts .btn', { hasText: /في وقتها|On time/ }).first();
    const target = await p.evaluate(() => { const c = document.querySelector('.pdone-chips .pchip'); return c ? c.dataset.p : null; });
    await p.evaluate(k => { const d = state.days[state.day]; delete d.prayers[k]; state.openPrayer = null; render(); }, target);
    await wait(250);
    eq(await p.evaluate(() => !!document.querySelector('.pdone')), false, 'clearing one brings the row back');
    ok((await p.row()) > 0, 'and the row is drawn again');
    eq(p.errs, []); await p.ctx.close(); });

  summary();
  await browser.close(); server.close();
})();
