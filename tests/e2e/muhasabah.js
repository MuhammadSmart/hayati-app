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
    eq(await p.evaluate(() => [...document.querySelectorAll('section.card')].filter(s => /محاسبة|Muhasabah|يومك كان إزاي|How was your day/.test(s.querySelector('h2') ? s.querySelector('h2').textContent : '')).length), 1, 'exactly one Muhasabah card');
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
    eq(await p.locator('#muhasabah-card [data-act="wakfa-open"]').count(), 1, 'the saved note stays one tap away, in the guided pause');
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
    await p.evaluate(() => { const el = document.querySelector('#main input[type="text"], #main textarea'); if (el){ el.focus(); el.value = 'كنت صابر النهارده'; el.dispatchEvent(new Event('input', { bubbles: true })); } });
    await p.ctx.clock.setFixedTime(new Date('2026-12-06T20:00:30Z')); await settle(p, 2500);
    eq(await p.evaluate(() => { const el = document.querySelector('#main input[type="text"], #main textarea'); return el ? el.value : null; }), 'كنت صابر النهارده', 'what was being typed survives the boundary');
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); await settle(p, 1500);
    await p.evaluate(() => { render(); }); await settle(p, 900);
    ok(await mh(p).count() === 1 || await p.evaluate(() => isNight()), 'the card arrives once the field is left and the page renders');
    eq(p.errs, []); await p.ctx.close(); });

  await test('English and a desktop width: the same card, the same place', async () => {
    const ctx = await ctxAt('2026-12-06T20:10:00Z', d => { d.settings.lang = 'en'; }, { width: 1280, height: 900 });
    const p = await open(ctx); eq(await mh(p).count(), 1, 'shown on a wide screen');
    const txt = await mh(p).innerText(); ok(/A pause before sleep|pause/i.test(txt) || /محاسبة/.test(txt), 'copy renders: ' + txt.slice(0, 60));
    eq(p.errs, []); await p.ctx.close(); });


  /* the two defects the owner found at 376893c: the card described one day and opened another, and a boundary that passed
     under the user's typing was consumed without ever rendering the card */
  await test('across midnight the card opens the day it describes, and manual reflection still opens today', async () => {
    const edit = d => { d.settings.sleepAt = '00:30'; d.settings.wakfaIntro = 1; };
    const c = await ctxAt('2026-12-07T22:10:00Z', edit), p = await open(c);   // 00:10 on the 8th
    eq(await mh(p).count(), 1, 'the card is there in the last half hour before bed');
    await p.click('#muhasabah-card [data-act="wakfa-open"]'); await settle(p, 1000);
    eq(await p.evaluate(() => WF.k), '2026-12-07', 'the pause opens the day that ended, the day the card describes');
    /* drive the pause the way a person does: answer, next, answer, next, choose, next, save */
    const clickIf = async (sel) => { const l = p.locator('.sheet ' + sel + ':not([disabled])'); if (await l.count()){ await l.first().click(); await settle(p, 350); return true; } return false; };
    await clickIf('[data-act="wf-mood"]');
    await clickIf('[data-act="wf-next-step"]');
    if (!(await clickIf('[data-act="wf-moment"]'))) await clickIf('[data-act="wf-skip"]');
    await clickIf('[data-act="wf-next-step"]');
    await clickIf('[data-act="wf-next"]');
    await clickIf('[data-act="wf-next-step"]');
    ok(await p.locator('[data-act="wf-save"]').count() > 0, 'the pause reaches its save button');
    await p.click('[data-act="wf-save"]'); await settle(p, 600);
    const where = await p.evaluate(() => ({ ended: ((state.days['2026-12-07'] || {}).reflect || {}).feel || null, started: ((state.days['2026-12-08'] || {}).reflect || {}).feel || null }));
    ok(where.ended, 'the reflection is saved on the day that ended, got ' + JSON.stringify(where));
    eq(where.started, null, 'and nothing is written to the new calendar day');
    eq(p.errs, []); await p.ctx.close();
    /* and a manual reflection, opened in the ordinary way at noon, still belongs to the day the page shows */
    const c2 = await ctxAt('2026-12-06T10:00:00Z', edit), p2 = await open(c2);   // 12:00 on the 6th
    eq(await mh(p2).count(), 0, 'no evening card at noon');
    await p2.evaluate(() => { saveSettings({ todayHidden: [] }); render(); }); await settle(p2, 600);
    await p2.click('#main [data-act="wakfa-open"]'); await settle(p2, 1000);
    eq(await p2.evaluate(() => WF.k), '2026-12-06', 'the manual pause opens today');
    eq(p2.errs, []); await p2.ctx.close();
    eq(p.errs, []); await p.ctx.close();
  });

  await test('a window that opens while the person is typing arrives when the field is left, with no other render needed', async () => {
    const c = await ctxAt('2026-12-06T19:59:00Z'), p = await open(c);   // 21:59, bedtime 23:00: the window is still closed
    eq(await p.evaluate(() => document.querySelectorAll('#muhasabah-card').length), 0, 'nothing is promoted yet');
    ok(await p.evaluate(() => { const t = document.querySelector('#main textarea, #main input[type="text"], #main input'); if (!t) return false; t.focus(); return document.activeElement === t; }), 'a field on Today holds the focus');
    const mid = await p.evaluate(() => { state.settings.sleepAt = '22:00'; lastEvening = false; pendingEvening = false; tick(); return { on: eveningWindow().on, pending: pendingEvening, cards: document.querySelectorAll('#muhasabah-card').length }; });
    ok(mid.on, 'the window is open now');
    eq(mid.cards, 0, 'and the card did not replace the field under the user');
    eq(mid.pending, true, 'the boundary is kept as pending, not consumed');
    await p.evaluate(() => document.activeElement.blur()); await settle(p, 1000);
    eq(await mh(p).count(), 1, 'leaving the field renders the card');
    eq(await p.evaluate(() => pendingEvening), false, 'and the pending refresh is cleared');
    eq(p.errs, []); await p.ctx.close();
  });


  /* if the guided pause cannot load, the short form takes over; it must still write the day the card was describing */
  await test('the fallback reflection form after midnight saves the ending day, not the new calendar day', async () => {
    const edit = d => { d.settings.sleepAt = '00:30'; };
    const c = await ctxAt('2026-12-07T22:10:00Z', edit), p = await open(c);   // 00:10 on the 8th
    eq(await mh(p).count(), 1, 'the card is there');
    await p.evaluate(() => { wakfaLoad = () => Promise.resolve(false); });
    await p.click('#muhasabah-card [data-act="wakfa-open"]'); await settle(p, 900);
    const st = await p.evaluate(() => ({ fallback: !!(recState && recState.fallback), day: recState && recState.day, form: !!document.querySelector('form[data-form="rec-save"][data-type="reflect"]') }));
    eq(st, { fallback: true, day: '2026-12-07', form: true }, 'the short form opens and keeps the requested day');
    await p.check('input[name="mood"][value="4"]');
    await p.fill('textarea[name="good"]', 'Synthetic line after midnight');
    await p.evaluate(() => document.querySelector('form[data-form="rec-save"]').requestSubmit()); await settle(p, 800);
    const where = await p.evaluate(() => ({ ended: ((state.days['2026-12-07'] || {}).reflect || {}).good || null, started: ((state.days['2026-12-08'] || {}).reflect || {}).good || null }));
    eq(where, { ended: 'Synthetic line after midnight', started: null }, 'the fallback writes the ending day, and nothing on the new calendar day');
    eq(p.errs, []); await p.ctx.close();
  });

  const s = summary(); console.log(`\nmuhasabah: ${s.pass} pass, ${s.fail} fail`); await browser.close(); server.close(); process.exit(s.fail ? 1 : 0);
})();
