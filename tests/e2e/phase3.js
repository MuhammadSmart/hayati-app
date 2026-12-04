const { serve, launch, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async () => { const ctx = await browser.newContext(); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx; await page.goto(url + '#today'); await page.waitForTimeout(500); return page; };
  await test('plan adherence: unrecorded past prayers are not missed; recorded missed stays missed', async () => {
    const p = await mk(); const r = await p.evaluate(() => { state.days = { '2026-12-01': { date: '2026-12-01', prayers: { fajr: 'ontime', dhuhr: 'missed', asr: 'late' } } };
      const a = planAdherence('2026-12-01', new Date('2026-12-04T12:00:00Z')).rows[0]; return { done: a.done, missed: a.missed, notrecorded: a.notrecorded, pending: a.pending, total: a.total }; });
    eq(r, { done: 2, missed: 1, notrecorded: 2, pending: 0, total: 5 }); await p.ctx.close(); });
  await test('plan adherence: today, prayers not yet due are pending, due and empty are not recorded', async () => {
    const p = await mk(); const r = await p.evaluate(() => { state.days = {}; const t = prayerTimes(todayKey()); const mid = new Date(+t.dhuhr + 60e3); const a = planAdherence(todayKey(), mid).rows[0]; return { nr: a.notrecorded, pend: a.pending }; });
    eq(r, { nr: 2, pend: 3 }); await p.ctx.close(); });
  await test('plan adherence: future days are all pending', async () => {
    const p = await mk(); const r = await p.evaluate(() => { const a = planAdherence(addDays(todayKey(), 3)); return a.rows.map(x => [x.key, x.pending, x.notrecorded]); }); eq(r, [['prayers', 5, 0], ['quran', 1, 0]]); await p.ctx.close(); });
  await test('plan adherence: rest day is not applicable, not a failure; no workout row when nothing planned', async () => {
    const p = await mk(); const r = await p.evaluate(() => { state.days = { '2026-12-01': { date: '2026-12-01', rest: true } }; const a = planAdherence('2026-12-01'); const g = a.rows.find(x => x.key === 'gym'); return { gym: g && [g.na, g.done, g.total], none: planAdherence('2026-12-02').rows.some(x => x.key === 'gym') }; });
    eq(r, { gym: [1, 0, 1], none: false }); await p.ctx.close(); });
  await test('plan adherence: Quran uses the goal of that day, zero reading on a past day is not recorded, partial is partial', async () => {
    const p = await mk(); const r = await p.evaluate(() => { state.settings = { quranGoal: 4, quranGoalHistory: [{ from: '0000-01-01', goal: 4 }, { from: '2026-12-03', goal: 10 }] };
      state.days = { '2026-12-01': { date: '2026-12-01', quran: { read: 4 } }, '2026-12-04': { date: '2026-12-04', quran: { read: 4 } }, '2026-12-02': { date: '2026-12-02' } };
      const f = k => { const q = planAdherence(k).rows[1]; return [q.done, q.partial, q.notrecorded]; }; return { old: f('2026-12-01'), neu: f('2026-12-04'), empty: f('2026-12-02') }; });
    eq(r, { old: [1, 0, 0], neu: [0, 1, 0], empty: [0, 0, 1] }); await p.ctx.close(); });
  await test('Today renders the plan card in both languages with no errors and no 100-point score text', async () => {
    const p = await mk(); await p.evaluate(() => { saveSettings({ todayHidden: [] }); render(); }); await p.waitForTimeout(200); const ar = await p.textContent('#main'); ok(ar.includes('الالتزام بخطة اليوم'), 'ar title'); ok(!ar.includes('تقييم اليوم'), 'old title gone');
    await p.evaluate(() => { LANG = 'en'; applyLang(); render(); }); await p.waitForTimeout(300); const en = await p.textContent('#main'); ok(en.includes('Daily plan'), 'en title'); eq(p.errs, []); await p.ctx.close(); });
  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
