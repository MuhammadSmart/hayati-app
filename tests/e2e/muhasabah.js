// #40: the evening Muhasabah card. Exact minutes from the configured bedtime, one calm card right under the prayer hero,
// no duplicate with the night layout, no false completion, and no lost typing when the window opens under the user.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ctxAt = async (iso, edit, vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.sleepAt = '23:00'; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    return ctx;
  };
  const open = async (ctx) => { const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#today'); await settle(p, 2500); return p; };
  const mh = p => p.locator('#muhasabah-card');

  await test('daytime: no evening card, and the manual entry is still in Today', async () => {
    const p = await open(await ctxAt('2026-12-06T12:20:00Z'));
    eq(await mh(p).count(), 0, 'no promoted card at noon');
    ok(await p.evaluate(() => typeof eveningWindow === 'function' && !eveningWindow().on), 'the window is closed');
    eq(p.errs, []); await p.ctx.close(); });

  await test('exact boundary: closed at 21:59, open at 22:00 for a 23:00 bedtime, and the card sits right under the prayer hero', async () => {
    const c1 = await ctxAt('2026-12-06T19:59:00Z'), p1 = await open(c1);   // 21:59 Cairo
    eq(await mh(p1).count(), 0, '21:59 is still outside the hour');
    await p1.ctx.close();
    const c2 = await ctxAt('2026-12-06T20:00:00Z'), p2 = await open(c2);   // 22:00 Cairo
    eq(await mh(p2).count(), 1, '22:00 opens it');
    const place = await p2.evaluate(() => { const c = document.querySelector('#muhasabah-card'), h = document.querySelector('#hero'), cards = [...document.querySelectorAll('.flow .card')];
      return { afterHero: h && c ? c.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_PRECEDING : false, first: cards.indexOf(c) }; });
    ok(place.afterHero, 'it comes after the prayer hero');
    eq(await p2.evaluate(() => { const c = document.querySelector('#muhasabah-card'), s = document.querySelector('#setup-card, .setup-card'); return s && c ? c.getBoundingClientRect().top < s.getBoundingClientRect().top : true; }), true, 'and above the setup card');
    ok((await p2.evaluate(() => eveningWindow())).on, 'the window reports open');
    eq(p2.errs, []); await p2.ctx.close(); });

  await test('a bedtime after midnight: the window is 23:30 to 00:30 and the reflection day does not roll at midnight', async () => {
    const edit = d => { d.settings.sleepAt = '00:30'; };
    const c1 = await ctxAt('2026-12-06T20:29:00Z', edit), p1 = await open(c1);  // 22:29
    ok(!(await p1.evaluate(() => eveningWindow().on)), '22:29 is outside the window');
    const c2 = await ctxAt('2026-12-06T21:30:00Z', edit), p2 = await open(c2);  // 23:30
    const w = await p2.evaluate(() => { const e = eveningWindow(); return { on: e.on, day: e.day, start: e.start, bed: e.bedtime }; });
    ok(w.on, '23:30 is inside the window'); eq(w.start, 1410, 'the window starts at 23:30'); eq(w.bed, 30, 'bedtime is 00:30');
    eq(w.day, '2026-12-06', 'the reflection day is the day that is ending');
    const c3 = await ctxAt('2026-12-07T22:10:00Z', edit), p3 = await open(c3);  // 00:10 on the 8th, after midnight
    eq(await p3.evaluate(() => eveningWindow().day), '2026-12-07', 'after midnight it still asks about the day before');
    /* the window runs to 00:30, so at 00:10 it is still open and the night layout has not started: the card must be there */
    ok(!(await p3.evaluate(() => isNight())), '00:10 is before the 00:30 bedtime, so it is not night yet');
    eq(await p3.evaluate(() => document.querySelectorAll('#muhasabah-card').length), 1, 'the card is still shown in the last half hour before a bedtime after midnight');
    eq(await p3.evaluate(() => muhasabahState(eveningWindow().day)), 'none', 'and it asks about the day that ended, still unanswered');
    const c4 = await ctxAt('2026-12-07T22:35:00Z', edit), p4 = await open(c4);  // 00:35, past the bedtime
    ok(await p4.evaluate(() => isNight()), '00:35 is past the 00:30 bedtime');
    eq(await p4.evaluate(() => document.querySelectorAll('#muhasabah-card').length), 0, 'and then the night layout owns it, with no duplicate');
    for (const p of [p1, p2, p3, p4]){ eq(p.errs, []); await p.ctx.close(); } });

  await test('no duplicate at night: one Muhasabah entry, the night layout keeps it, and the promoted card steps aside', async () => {
    const p = await open(await ctxAt('2026-12-06T21:05:00Z'));   // 23:05, past a 23:00 bedtime
    eq(await mh(p).count(), 0, 'the promoted card is gone');
    ok(await p.evaluate(() => isNight()), 'it is night');
    eq(await p.evaluate(() => [...document.querySelectorAll('section.card')].filter(s => /محاسبة|Muhasabah/.test(s.querySelector('h2') ? s.querySelector('h2').textContent : '')).length), 1, 'exactly one Muhasabah card');
    eq(p.errs, []); await p.ctx.close(); });

  await test('later tonight: the card goes and stays gone for that evening only', async () => {
    const p = await open(await ctxAt('2026-12-06T20:10:00Z'));   // 22:10
    eq(await mh(p).count(), 1, 'shown');
    await p.click('#muhasabah-card [data-act="mh-later"]'); await settle(p, 800);
    eq(await mh(p).count(), 0, 'hidden after «لاحقًا»');
    await p.reload(); await settle(p, 2000);
    eq(await mh(p).count(), 0, 'and it stays hidden on the same evening');
    eq(await p.evaluate(() => (state.settings.muhasabahDismissed || {}).day), '2026-12-06', 'the dismissal names the evening, in settings');
    eq(await p.evaluate(() => localStorage.getItem('hayati-muhasabah-dismiss')), null, 'and not in a stray localStorage key');
    eq(p.errs, []); await p.ctx.close(); });

  /* settings are what a backup carries, so a dismissal has to arrive from one: seeded the way a restored backup arrives */
  await test('a dismissal carried in settings, as a backup brings it, hides the card for that evening only', async () => {
    const p = await open(await ctxAt('2026-12-06T20:10:00Z', d => { d.settings.muhasabahDismissed = { day: '2026-12-06' }; }));
    eq(await mh(p).count(), 0, 'the restored dismissal hides the card');
    await p.evaluate(() => { state.settings.muhasabahDismissed = { day: '2026-12-05' }; saveSettings({ muhasabahDismissed: { day: '2026-12-05' } }); render(); });
    await settle(p, 600);
    eq(await mh(p).count(), 1, 'and yesterday\'s dismissal does not hide tonight');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a draft is offered as «كمّل» and the card never claims completion on its own', async () => {
    const p = await open(await ctxAt('2026-12-06T20:10:00Z'));
    await p.evaluate(() => localStorage.setItem('hayati-wakfa-draft', JSON.stringify({ d: { '2026-12-06': { a: { feel: 'x' } } } })));
    await p.reload(); await settle(p, 2000);
    const txt = await mh(p).innerText(); ok(/كمّل|Continue/.test(txt), 'the draft reads «كمّل»: ' + txt.slice(0, 80));
    ok(!/وقفتك محفوظة/.test(txt), 'a draft is not presented as saved');
    eq(p.errs, []); await p.ctx.close(); });

  await test('a saved legacy note collapses the card and keeps the notes reachable', async () => {
    const p = await open(await ctxAt('2026-12-06T20:10:00Z', d => { d.days = d.days || {}; d.settings.todayHidden = []; }));
    await p.evaluate(() => { const k = todayKey(); const day = Object.assign({}, state.days[k], { reflect: { mood: 4, good: 'ساعدت أخويا' } }); state.days[k] = day; saveDay(k, day); render(); });
    await settle(p, 600);
    const txt = await mh(p).innerText(); ok(/ملاحظة محفوظة/.test(txt), 'it says a note is already saved');
    ok(!/ابدأ المحاسبة/.test(txt), 'and it does not ask again');
    eq(await p.locator('#rf-good').count(), 1, 'the notes themselves are still on the page');
    eq(p.errs, []); await p.ctx.close(); });

  await test('opt-out and a historical day: no live card', async () => {
    const p = await open(await ctxAt('2026-12-06T20:10:00Z'));
    await p.evaluate(() => { saveSettings({ muhasabahLeadMins: 0 }); render(); }); await settle(p, 600);
    eq(await mh(p).count(), 0, 'lead time 0 turns it off');
    await p.evaluate(() => { saveSettings({ muhasabahLeadMins: 60 }); state.day = addDays(todayKey(), -1); render(); }); await settle(p, 600);
    eq(await mh(p).count(), 0, 'a past day never shows a live evening card');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the window opens while Today is open: typing is not lost and the card arrives once the field is left', async () => {
    const p = await open(await ctxAt('2026-12-06T19:59:30Z', d => { d.settings.todayHidden = []; }));   // 21:59:30, half a minute before the hour
    await p.evaluate(() => { const el = document.getElementById('rf-good'); if (el){ el.focus(); el.value = 'كنت صابر النهارده'; el.dispatchEvent(new Event('input', { bubbles: true })); } });
    await p.ctx.clock.setFixedTime(new Date('2026-12-06T20:00:30Z')); await settle(p, 2500);
    eq(await p.evaluate(() => { const el = document.getElementById('rf-good'); return el ? el.value : null; }), 'كنت صابر النهارده', 'the typed note survives the boundary');
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); await settle(p, 1500);
    ok(await mh(p).count() === 1 || await p.evaluate(() => isNight()), 'the card arrives after the field is left');
    eq(p.errs, []); await p.ctx.close(); });

  await test('English and a desktop width: the same card, the same place', async () => {
    const ctx = await ctxAt('2026-12-06T20:10:00Z', d => { d.settings.lang = 'en'; }, { width: 1280, height: 900 });
    const p = await open(ctx); eq(await mh(p).count(), 1, 'shown on a wide screen');
    const txt = await mh(p).innerText(); ok(/A pause before sleep|pause/i.test(txt) || /محاسبة/.test(txt), 'copy renders: ' + txt.slice(0, 60));
    eq(p.errs, []); await p.ctx.close(); });

  const s = summary(); console.log(`\nmuhasabah: ${s.pass} pass, ${s.fail} fail`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
