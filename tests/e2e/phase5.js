const { serve, launch, test, eq, ok, summary, unfold } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts)); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); await unfold(page); return page; };
  const rec = async (p, type) => { await p.click('#bnav [data-id=add]'); await p.click(`.sheet [data-act=rec-type][data-t=${type}]`); };
  const save = async p => { await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400); };
  await test('Quick record: prayer, Quran, workout and reflection save in place (hash unchanged, sheet closes, data stored)', async () => {
    const p = await mk(); const k = await p.evaluate(() => todayKey());
    await rec(p, 'prayer'); await p.selectOption('.sheet select[name=p]', 'dhuhr'); await p.check('.sheet input[name=s][value=mosque]'); await save(p);
    await rec(p, 'quran'); await p.check('.sheet input[name=n][value="2"]'); await save(p);
    await rec(p, 'workout'); await p.check('.sheet input[name=name][value=Legs]'); await p.click('.sheet .stepper [data-d="1"]'); await save(p);   // + starts at the example, 45
    /* Phase 3A: «تأمل» opens «وقفة النهارده» (tests/e2e/reflect.js covers it in depth) */
    await rec(p, 'reflect'); await p.waitForSelector('.sheet.wf'); await p.click('[data-act="wf-start"]'); await p.click('[data-act="wf-mood"][data-v="calm"]'); await p.click('[data-act="wf-next-step"]');
    await p.click('[data-act="wf-skip"]'); await p.click('[data-act="wf-skip"]'); await p.click('[data-act="wf-save"]'); await p.waitForSelector('.wf-s-done'); await p.click('[data-act="wf-home"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(k => { const d = state.days[k]; return { hash: location.hash, sheet: document.getElementById('sheet-bg').classList.contains('open'), pr: d.prayers.dhuhr, q: d.quran.read, w: d.workout.name + ':' + d.workout.min + ':' + d.workout.ex.length, feel: d.reflect.feel }; }, k);
    eq(r, { hash: '#today', sheet: false, pr: 'mosque', q: 2, w: 'Legs:45:1', feel: 'calm' }); eq(p.errs, []); await p.ctx.close(); });
  await test('Quick record works when the related Today cards are hidden (every form now opens with a choice already made)', async () => {
    const p = await mk(); await p.evaluate(() => { saveSettings({ todayHidden: ['gym', 'reflect', 'quran'] }); render(); });
    ok(await p.locator('#quran-card').count() === 0, 'quran hidden'); await rec(p, 'workout'); await save(p); await rec(p, 'quran'); await p.check('.sheet input[name=n][value="2"]'); await save(p);
    const r = await p.evaluate(() => ({ w: !!state.days[todayKey()].workout, q: state.days[todayKey()].quran.read })); eq(r, { w: true, q: 2 });
    ok((await p.textContent('#toast')).length > 5, 'toast'); eq(p.errs, []); await p.ctx.close(); });
  await test('Quick record on a past day records for that day', async () => {
    const p = await mk(); const [k, y] = await p.evaluate(() => [todayKey(), addDays(todayKey(), -1)]);
    await p.evaluate(y => { state.day = y; render(); }, y); await rec(p, 'prayer'); await p.check('.sheet input[name=s][value=late]'); await save(p);
    const r = await p.evaluate(([k, y]) => ({ late: Object.values(state.days[y].prayers).includes('late'), today: !!(state.days[k] && state.days[k].prayers && Object.keys(state.days[k].prayers).length) }), [k, y]);
    eq(r, { late: true, today: false }); eq(p.errs, []); await p.ctx.close(); });
  await test('Prayer method label follows the chosen method (not hardcoded)', async () => {
    const p = await mk(); const a = await p.textContent('#hero .hero-meta'); await p.evaluate(() => { saveSettings({ prayer: Object.assign({}, state.settings.prayer, { method: 'mwl' }) }); render(); });
    const b = await p.evaluate(() => ({ t: document.querySelector('#hero .hero-meta').textContent, k: prayerCfg().mk, name: PRAYER_METHODS[prayerCfg().mk].ar }));
    ok(a.includes('الهيئة المصرية'), 'default is the Egyptian authority'); ok(b.t.includes(b.name) && !b.t.includes('الهيئة المصرية'), 'label changed: ' + JSON.stringify(b)); eq(p.errs, []); await p.ctx.close(); });
  await test('Reorder: keyboard arrows move a card, focus stays on the control, order saved in settings and survives reload; hidden cards keep their place', async () => {
    /* .26: the free-time card is pinned first and has no arrows, so this moves the first two cards that can move */
    /* #74: the customizer is on Personalization */
    const p = await mk(); await p.evaluate(() => { location.hash = '#personalize'; }); await p.waitForTimeout(800); await p.click('[data-act="cust-toggle"]'); eq(await p.evaluate(() => todayOrder()[0]), 'free'); const first = await p.evaluate(() => todayOrder()[1]); const second = await p.evaluate(() => todayOrder()[2]);
    await p.focus(`[data-act="cust-move"][data-id="${first}"][data-d="1"]`); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const r = await p.evaluate(([a, b]) => ({ o: todayOrder().slice(0, 2), saved: state.settings.todayOrder.slice(0, 2), foc: document.activeElement.dataset.id + ':' + document.activeElement.dataset.act, live: document.getElementById('live').textContent }), [first, second]);
    eq(r.o, ['free', second]); eq(r.saved, ['free', second]); eq(r.foc, first + ':cust-move'); ok(r.live.length > 5, 'announced');
    eq(await p.evaluate(() => todayOrder().slice(1, 3)), [second, first], 'the two cards swapped under the pinned one');
    ok(await p.locator(`[data-act="cust-move"][data-id="${second}"][data-d="-1"]`).isDisabled(), 'first cannot move up');
    await p.evaluate(() => saveNow()); await p.reload(); await p.waitForTimeout(500); eq(await p.evaluate(() => todayOrder().slice(0, 3)), ['free', second, first]); eq(p.errs, []); await p.ctx.close(); });
  await test('Desktop layout: one balanced two-column flow in DOM order (no HTML-length guess); phone uses one column in the saved order', async () => {
    /* frame seven (approved): the home is one column at every width, so there is no two-column flow to balance */
    const d = await mk({ viewport: { width: 1280, height: 800 } }); await d.evaluate(() => { saveSettings({ todayHidden: [] }); render(); });
    const r = await d.evaluate(() => { const f = document.querySelector('#main .flow'), kids = f ? [...f.children] : [], xs = kids.map(k => Math.round(k.getBoundingClientRect().left));
      return { cols: document.querySelectorAll('#main .cols').length, n: new Set(xs).size, first: kids[0] && kids[0].id, cards: document.querySelectorAll('#main .card').length }; });
    eq(r.cols, 0, 'no two-column container'); eq(r.n, 1, 'one column at desktop width too'); eq(r.first, 'hero'); ok(r.cards >= 3, 'the cards are all there: ' + r.cards); await d.ctx.close();
    const m = await mk(); eq(await m.locator('.cols').count(), 0); ok(await m.locator('.flow #hero').count() === 1); eq(m.errs, []); await m.ctx.close(); });
  await test('English and Arabic both render the new Today with no errors, hero shows next prayer', async () => {
    const p = await mk(); for (const lang of ['en', 'ar']) { await p.evaluate(l => { LANG = l; applyLang(); render(); }, lang); await p.waitForTimeout(200); ok((await p.textContent('#hero')).length > 30); ok(await p.locator('#np-name').count() === 1, 'next prayer'); }
    eq(p.errs, []); await p.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
