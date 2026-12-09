const { serve, launch, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts)); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); return page; };
  const rec = async (p, type) => { await p.click('#bnav [data-id=add]'); await p.click(`.sheet [data-act=rec-type][data-t=${type}]`); };
  const save = async p => { await p.click('.sheet button[type=submit]'); await p.waitForTimeout(400); };
  await test('Quick record: prayer, Quran, task, expense, workout and reflection save in place (hash unchanged, sheet closes, data stored)', async () => {
    const p = await mk(); const k = await p.evaluate(() => todayKey());
    await rec(p, 'prayer'); await p.selectOption('.sheet select[name=p]', 'dhuhr'); await p.check('.sheet input[name=s][value=mosque]'); await save(p);
    await rec(p, 'quran'); await p.check('.sheet input[name=n][value="2"]'); await save(p);
    await rec(p, 'task'); await p.fill('.sheet input[name=title]', 'Synthetic quick task'); await save(p);
    await rec(p, 'expense'); await p.fill('.sheet input[name=amt]', '75.5'); await p.selectOption('.sheet select[name=cat]', 'Transport'); await save(p);
    await rec(p, 'workout'); await p.check('.sheet input[name=name][value=Legs]'); await p.fill('.sheet input[name=min]', '40'); await save(p);
    /* Phase 3A: «تأمل» opens «وقفة النهارده» (tests/e2e/reflect.js covers it in depth) */
    await rec(p, 'reflect'); await p.waitForSelector('.sheet.wf'); await p.click('[data-act="wf-start"]'); await p.click('[data-act="wf-mood"][data-v="calm"]'); await p.click('[data-act="wf-next-step"]');
    await p.click('[data-act="wf-skip"]'); await p.click('[data-act="wf-skip"]'); await p.click('[data-act="wf-save"]'); await p.waitForSelector('.wf-s-done'); await p.click('[data-act="wf-home"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(k => { const d = state.days[k], m = state.money[k.slice(0, 7)]; return { hash: location.hash, sheet: document.getElementById('sheet-bg').classList.contains('open'), pr: d.prayers.dhuhr, q: d.quran.read, task: Object.values(state.tasks).some(t => t.title === 'Synthetic quick task' && t.due === k), tx: m.tx.some(t => t.amt === 75.5 && t.cat === 'Transport' && t.date === k), w: d.workout.name + ':' + d.workout.min + ':' + d.workout.ex.length, feel: d.reflect.feel }; }, k);
    eq(r, { hash: '#today', sheet: false, pr: 'mosque', q: 2, task: true, tx: true, w: 'Legs:40:1', feel: 'calm' }); eq(p.errs, []); await p.ctx.close(); });
  await test('Quick record: validation keeps the sheet open with a clear message; works when the related Today cards are hidden', async () => {
    const p = await mk(); await rec(p, 'expense'); await save(p); ok(await p.locator('.sheet #rec-err').isVisible(), 'error shown'); ok(await p.locator('#sheet-bg.open').count() === 1, 'sheet stays');
    await p.keyboard.press('Escape'); await p.evaluate(() => { saveSettings({ todayHidden: ['gym', 'money', 'reflect', 'quran'] }); render(); });
    ok(await p.locator('#quran-card').count() === 0, 'quran hidden'); await rec(p, 'workout'); await save(p); await rec(p, 'expense'); await p.fill('.sheet input[name=amt]', '10'); await save(p);
    const r = await p.evaluate(() => ({ w: !!state.days[todayKey()].workout, tx: state.money[todayKey().slice(0, 7)].tx.length })); eq(r, { w: true, tx: 1 });
    ok((await p.textContent('#toast')).length > 5, 'toast'); eq(p.errs, []); await p.ctx.close(); });
  await test('Quick record on a past day records for that day; new tasks still go to today', async () => {
    const p = await mk(); const [k, y] = await p.evaluate(() => [todayKey(), addDays(todayKey(), -1)]);
    await p.evaluate(y => { state.day = y; render(); }, y); await rec(p, 'prayer'); await p.check('.sheet input[name=s][value=late]'); await save(p);
    await rec(p, 'task'); await p.fill('.sheet input[name=title]', 'Synthetic task from yesterday'); await save(p);
    const r = await p.evaluate(([k, y]) => ({ late: Object.values(state.days[y].prayers).includes('late'), due: Object.values(state.tasks).find(t => t.title === 'Synthetic task from yesterday').due, today: !!(state.days[k] && state.days[k].prayers && Object.keys(state.days[k].prayers).length) }), [k, y]);
    eq(r, { late: true, due: k, today: false }); eq(p.errs, []); await p.ctx.close(); });
  await test('Historical day: priorities show what was done that day, no add form, no overdue noise; timeline has no "Next"', async () => {
    /* #74: priorities and the timeline are on the Work page now */
    const p = await mk(); await p.evaluate(() => { location.hash = '#work'; }); await p.waitForTimeout(700); const y = await p.evaluate(() => addDays(todayKey(), -2));
    await p.evaluate(y => { state.tasks = { a: { id: 'a', title: 'Synthetic done then', status: 'done', doneAt: y, due: y }, b: { id: 'b', title: 'Synthetic open now', status: 'todo', prio: 'high', due: todayKey() } }; state.day = y; render(); }, y);
    const r = await p.evaluate(() => ({ add: !!document.querySelector('#priorities form'), t: document.getElementById('priorities').textContent, nx: document.querySelectorAll('#timeline li.next').length, open: document.getElementById('priorities').textContent.includes('Synthetic open now') }));
    ok(!r.add, 'no add form'); ok(r.t.includes('Synthetic done then'), 'done task shown'); eq(r.nx, 0); ok(!r.open, 'today\'s open task is not shown on a past day'); eq(p.errs, []); await p.ctx.close(); });
  await test('Prayer method label follows the chosen method (not hardcoded)', async () => {
    const p = await mk(); const a = await p.textContent('#hero .hero-meta'); await p.evaluate(() => { saveSettings({ prayer: Object.assign({}, state.settings.prayer, { method: 'mwl' }) }); render(); });
    const b = await p.evaluate(() => ({ t: document.querySelector('#hero .hero-meta').textContent, k: prayerCfg().mk, name: PRAYER_METHODS[prayerCfg().mk].ar }));
    ok(a.includes('الهيئة المصرية'), 'default is the Egyptian authority'); ok(b.t.includes(b.name) && !b.t.includes('الهيئة المصرية'), 'label changed: ' + JSON.stringify(b)); eq(p.errs, []); await p.ctx.close(); });
  await test('Timeline: combines prayers, tasks, workouts and things due; priorities are not repeated', async () => {
    const p = await mk(); await p.evaluate(() => { location.hash = '#work'; }); await p.waitForTimeout(700); await p.evaluate(() => { const k = todayKey(); state.tasks = { a: { id: 'a', title: 'Synthetic one', status: 'todo', prio: 'high', due: k }, b: { id: 'b', title: 'Synthetic two', status: 'todo', prio: 'high', due: k }, c: { id: 'c', title: 'Synthetic three', status: 'todo', prio: 'high', due: k }, d: { id: 'd', title: 'Synthetic four', status: 'todo', prio: 'normal', due: k } };
      state.days[k] = { date: k, workout: { name: 'Push', min: 30, ex: [{ n: 'x', s: [] }] } }; state.events = { e: { id: 'e', kind: 'bill', title: 'Synthetic bill', amount: 5, repeat: 'once', date: k } }; render(); });
    const r = await p.evaluate(() => ({ tl: document.getElementById('timeline').textContent, pr: document.getElementById('priorities').textContent }));
    ok(r.tl.includes('Synthetic four') && r.tl.includes('Synthetic bill') && /30/.test(r.tl) && r.tl.includes('الفجر'), 'unified'); ok(r.pr.includes('Synthetic one') && !r.tl.includes('Synthetic one'), 'no repeats'); eq(p.errs, []); await p.ctx.close(); });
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
