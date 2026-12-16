// Quran Journey B in the app (docs/quran-journey/B-SPEC.md): plans stored as qplans/<id>, written only through the plan API in
// js/app.js, sessions through quranSessionSave, the inventory only through quranWrite. It covers the schema 3 -> 4 step,
// preview-before-save, refusals, stable session ids, partial completion across a reload, confirmation into the inventory and the
// consolidation queue, cycle advance, replanning without touching history, pausing new memorization, backup and restore, and
// offline use with the service worker. Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { quranV3 } = require('../fixtures/quran-v3');
const fs = require('fs'), path = require('path');
// the cache name comes from the service worker itself, so a version bump does not break this suite
const SHELL_CACHE = (fs.readFileSync(path.join(__dirname, '..', '..', 'sw.js'), 'utf8').match(/SHELL_CACHE\s*=\s*['"]([^'"]+)['"]/) || [])[1];
const Q = require('../../js/quran-core.js');
(async () => {
  const { server, url } = await serve(); const browser = await launch();
  const seed = d => `if(!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', ${JSON.stringify(JSON.stringify(d))});`;
  const open = async (init, o = {}) => {
    const ctx = await browser.newContext({ acceptDownloads: true, serviceWorkers: o.sw ? 'allow' : 'block' }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    if (init) await p.addInitScript(init);
    await p.goto(url + '#today'); await p.waitForFunction(() => typeof state !== 'undefined' && state.mode !== 'loading'); await p.waitForTimeout(300); p.ctx = ctx; return p;
  };
  const ready = p => p.waitForFunction(() => typeof state !== 'undefined' && state.mode !== 'loading');

  await test('A schema 3 store loads as schema 4: inventory, sessions and legacy records unchanged; no plan or session invented', async () => {
    const p = await open(seed(quranV3));
    const r = await p.evaluate(() => ({ q: state.settings.quran, hifz: state.settings.hifz, days: state.days, qs: state.qsessions, plans: state.qplans, list: quranPlanList(), sess: quranSessionList().map(s => s.id) }));
    eq([r.q, r.hifz, r.days, r.qs], [quranV3.settings.quran, quranV3.settings.hifz, quranV3.days, quranV3.qsessions], 'every record as it was');
    eq([r.plans, r.list, r.sess], [{}, [], ['qs-a', 'qs-b']], 'no plan is made from old records');
    await p.evaluate(async () => { saveSettings({ quranGoal: 5 }); await saveNow(); });
    const stored = JSON.parse(await p.evaluate(() => localStorage.getItem('hayati-v1')));
    eq([stored.schemaVersion, stored.qplans, stored.settings.quran, stored.qsessions], [5, {}, quranV3.settings.quran, quranV3.qsessions], 'saved as the current schema, 5');
    const again = await p.evaluate(raw => { const a = migrateData(clone(raw)), b = migrateData(clone(a)); return [a.schemaVersion, JSON.stringify(a) === JSON.stringify(b)]; }, quranV3);
    eq(again, [5, true], 'running the step again changes nothing');
    eq(await p.evaluate(() => adoptText(JSON.stringify(Object.assign({}, JSON.parse(localStorage.getItem('hayati-v1')), { schemaVersion: 6 })))), false, 'a newer store is refused, as before');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Plans through the app: preview writes nothing; impossible or redundant plans are refused; stable session ids; partial work survives a reload', async () => {
    const p = await open(null);
    const r = await p.evaluate(() => {
      const Q = HayatiQuran, base = { track: 'manzil', mem: Q.surah(2), unit: 'ayah', amount: 20, days: [0, 1, 2, 3, 4, 5, 6], start: todayKey(), repeat: false, title: 'البقرة' };
      const pv = quranPlanPreview(base), wrote = Object.keys(state.qplans).length;
      const saved = quranPlanSave(base), id = saved.plan.id;
      quranWrite(() => Q.surah(1)); const held = quranPlanSave({ track: 'sabaq', mem: Q.surah(1), unit: 'ayah', amount: 3, days: [1], start: todayKey() });
      const dup = quranPlanSave(Object.assign({}, base, { title: 'again' })), dupOk = quranPlanSave(Object.assign({}, base, { title: 'again' }), { overlap: true });
      const s = quranPlanStart(id), c = quranPlanConfirm(s.id, Q.range(2, 1, 2, 12), { min: 9 });
      return { pv: [pv.errors, pv.after.sessions, pv.plan.rev], wrote, ok: saved.ok, id, rec: state.qplans[id], held: [held.ok, held.errors], dup: [dup.ok, dup.errors, dup.preview.warnings.map(w => w.code)], dupOk: dupOk.ok,
        s: [s.id, s.ranges, s.plan, s.kind, s.cyc], c: [c.status, c.done, c.min], today: todayKey() };
    });
    eq([r.pv, r.wrote, r.ok], [[[], 15, 1], 0, true], 'a preview: 15 sessions, nothing written');
    eq([r.rec.track, r.rec.rev, r.rec.title, r.rec.state], ['manzil', 1, 'البقرة', 'active']);
    eq(r.held, [false, [{ code: 'all-held' }]], 'new memorization of what is already held is refused');
    eq(r.dup.slice(0, 2), [false, [{ code: 'overlap-not-accepted' }]]); ok(r.dup[2].includes('overlap-same')); eq(r.dupOk, true, 'accepted explicitly: saved');
    eq(r.s, [`${r.id}-${r.today.replace(/-/g, '')}`, Q.range(2, 1, 2, 20), r.id, 'revise', 1]); eq(r.c, ['partial', Q.range(2, 1, 2, 12), 9]);
    await p.evaluate(() => saveNow()); await p.reload(); await ready(p);
    const after = await p.evaluate(id => { const s = quranPlanStart(id); return { s: [s.id, s.done], st: quranPlanStatus(id), n: quranPlanList().length }; }, r.id);
    eq([after.s, after.st.covered, after.st.remaining, after.n], [[r.s[0], Q.range(2, 1, 2, 12)], 12, 274, 2], 'after a reload: the same open session, 12 ayahs confirmed');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Confirming: the inventory changes only through its writer and only when asked; the consolidation queue; a cycle advances on its last confirmed portion', async () => {
    const p = await open(null);
    const r = await p.evaluate(() => {
      const Q = HayatiQuran, all = [0, 1, 2, 3, 4, 5, 6], t = todayKey();
      const sq = quranPlanSave({ track: 'sabqi', unit: 'page', amount: 2, days: all, start: t, gaps: HayatiPlan.METHOD.sabqi.gaps }).plan;
      const sb = quranPlanSave({ track: 'sabaq', mem: Q.select([{ t: 'surah', n: 112 }, { t: 'surah', n: 113 }, { t: 'surah', n: 114 }]), unit: 'surah', amount: 1, days: all, start: t, order: 'reverse', link: sq.id }).plan;
      const s1 = quranPlanStart(sb.id), c1 = quranPlanConfirm(s1.id, s1.ranges, { inventory: true, fb: 'firm-up' });
      const inv1 = clone(state.settings.quran.mem), undo = state.settings.quran.undo.length, qd = quranPlanQueue(sq.id, [{ r: c1.done, since: c1.day }]), queue = quranPlanGet(sq.id).queue;
      const s2 = quranPlanStart(sb.id, { extra: true }), c2 = quranPlanConfirm(s2.id, s2.ranges), inv2 = clone(state.settings.quran.mem);
      const mz = quranPlanSave({ track: 'manzil', mem: Q.select([{ t: 'surah', n: 113 }, { t: 'surah', n: 114 }]), unit: 'surah', amount: 1, days: all, start: t, repeat: true }).plan;
      const m1 = quranPlanStart(mz.id); quranPlanConfirm(m1.id, m1.ranges); const cyc1 = quranPlanGet(mz.id).cycle;
      const m2 = quranPlanStart(mz.id, { extra: true }); quranPlanConfirm(m2.id, m2.ranges); const cyc2 = quranPlanGet(mz.id).cycle;
      const m3 = quranPlanStart(mz.id, { extra: true });
      /* a correction: the second surah was not really done. Cycle 1 reopens; the empty cycle-2 session goes; history stays */
      const m1Before = JSON.stringify(state.qsessions[m1.id]);
      const fix = quranPlanConfirm(m2.id, [], { replace: true }), cycFix = quranPlanGet(mz.id).cycle, again = quranPlanStart(mz.id);
      const corr = { status: fix.status, cyc: cycFix, m3: !!state.qsessions[m3.id], m1: JSON.stringify(state.qsessions[m1.id]) === m1Before, again: [again.id, again.cyc] };
      quranPlanConfirm(m2.id, m2.ranges); corr.re = quranPlanGet(mz.id).cycle;
      return { s1: [s1.ranges, c1.status, c1.fb], inv1, undo, qd: [qd.ok, qd.added, qd.full], queue, s2: s2.ranges, inv2, cyc: [cyc1, cyc2, m1.cyc, m2.cyc, m3.cyc, m3.ranges], corr, ids: [m2.id, m3.id], sug: quranPlanSuggest(), day: quranPlanDay().map(x => x.track) };
    });
    eq([r.s1, r.inv1, r.undo], [[Q.surah(114), 'done', 'firm-up'], Q.surah(114), 1], 'an-Nas first; asked: added to the inventory, with an undo step');
    eq([r.qd, r.queue.map(i => i.r)], [[true, 1, []], [Q.surah(114)]], 'queued for consolidation as a separate, explicit step');
    eq([r.s2, r.inv2], [Q.surah(113), Q.surah(114)], 'not asked: the inventory stays as it was');
    eq(r.cyc, [1, 2, 1, 1, 2, Q.surah(113)], 'cycle 2 only after both surahs were confirmed; its first session is tagged 2');
    eq(r.corr, { status: 'planned', cyc: 1, m3: false, m1: true, again: [r.ids[0], 1], re: 2 }, 'a correction reopens cycle 1 and resumes it; confirming again completes it');
    eq(r.sug, [], 'feedback already queued is not suggested again');
    eq(await p.evaluate(() => { quranUndo(); return state.settings.quran.mem; }), [], 'undo of the inventory works as before');
    eq(p.errs, []); await p.ctx.close(); });

  await test('One allocation rule through the app: a stale empty session on a later day is removed when today starts; a session made ahead is the forecast\'s; it survives a reload', async () => {
    const p = await open(null);
    const r = await p.evaluate(async () => {
      const Q = HayatiQuran, t = todayKey(), t1 = HayatiPlan.addDays(t, 1), t2 = HayatiPlan.addDays(t, 2);
      const plan = quranPlanSave({ track: 'manzil', mem: Q.surah(2), unit: 'ayah', amount: 20, days: [0, 1, 2, 3, 4, 5, 6], start: t, repeat: false }).plan;
      const sid = d => plan.id + '-' + d.replace(/-/g, '');
      /* a later day's session that holds today's passage (as the review found it) */
      quranSessionSave({ v: 1, id: sid(t1), day: t1, kind: 'revise', ranges: Q.range(2, 1, 2, 20), done: [], status: 'planned', plan: plan.id, cyc: 1, at: 1, l: 1 });
      const fcBefore = quranPlanDay().map(x => x.ranges), s = quranPlanStart(plan.id), gone = !state.qsessions[sid(t1)];
      const ahead = quranPlanStart(plan.id, { day: t2 }), tomorrow = quranPlanDay(t1).map(x => x.ranges);
      quranPlanConfirm(s.id, Q.range(2, 1, 2, 12)); await saveNow();
      return { fcBefore, s: s.ranges, gone, ahead: [ahead.id, ahead.ranges], tomorrow, kept: !!state.qsessions[ahead.id] };
    });
    eq([r.fcBefore, r.s, r.gone], [[Q.range(2, 1, 2, 20)], Q.range(2, 1, 2, 20), true], 'today gets the first unfinished ayahs; the later session that repeated them is removed');
    eq([r.ahead[1], r.tomorrow, r.kept], [Q.range(2, 41, 2, 60), [Q.range(2, 21, 2, 40)], true], 'a session made two days ahead holds what the forecast gives that day');
    await p.reload(); await ready(p);
    eq(await p.evaluate(id => !!state.qsessions[id] && quranPlanList().length, r.ahead[0]), 1, 'after a reload');
    eq(p.errs, []); await p.ctx.close(); });

  await test('A lighter day through the app: a session started at 10 ayahs is stored, is the forecast\'s, survives a reload and a resume, and is confirmed; the next day is 20; an extra session on purpose stays', async () => {
    const p = await open(null);
    const r = await p.evaluate(async () => {
      const Q = HayatiQuran, t = todayKey(), t1 = HayatiPlan.addDays(t, 1);
      const plan = quranPlanSave({ track: 'sabaq', mem: Q.surah(2), unit: 'ayah', amount: 20, days: [0, 1, 2, 3, 4, 5, 6], start: t, order: 'forward' }).plan;
      const s = quranPlanStart(plan.id, { amount: 10 }), raw = state.qsessions[s.id], st = quranPlanStatus(plan.id);
      const out = { id: plan.id, t, s: [s.id, s.ranges, s.amt], stored: raw ? [raw.ranges, raw.amt, raw.l === s.l] : null, next: [st.next.id, st.next.rec, st.next.ranges],
        day: quranPlanDay().map(x => [x.id, x.rec, x.ranges]), tomorrow: quranPlanDay(t1).map(x => x.ranges), load: quranPlanLoad(2).map(x => x.ayahs) };
      await saveNow(); return out;
    });
    const sid = `${r.id}-${r.t.replace(/-/g, '')}`, ten = Q.range(2, 1, 2, 10), next20 = Q.range(2, 11, 2, 30);
    eq(r.s, [sid, ten, { n: 10, unit: 'ayah' }], 'started at 10 ayahs');
    eq(r.stored, [ten, { n: 10, unit: 'ayah' }, true], 'the returned session is the stored one');
    eq([r.next, r.day, r.tomorrow, r.load], [[sid, true, ten], [[sid, true, ten]], [next20], [10, 20]], 'the forecast shows the stored session; tomorrow is 20 from 2:11');
    await p.reload(); await ready(p);
    const back = await p.evaluate(async ([id, sid]) => {
      const before = clone(state.qsessions[sid]), s = quranPlanStart(id), unchanged = JSON.stringify(state.qsessions[sid]) === JSON.stringify(before);
      const c = quranPlanConfirm(sid, s.ranges, { inventory: true }), t1 = HayatiPlan.addDays(todayKey(), 1);
      const tomorrow = quranPlanDay(t1).map(x => x.ranges), n = quranPlanStart(id, { day: t1 });
      /* another session today on purpose, after the day's is done, at its own amount */
      const ex = quranPlanStart(id, { extra: true, amount: 5 }), exKept = !!state.qsessions[ex.id];
      quranPlanConfirm(ex.id, ex.ranges); const after = quranPlanDay(t1).map(x => x.ranges), aheadGone = !state.qsessions[n.id];
      await saveNow(); return { before: [before.ranges, before.amt], s: [s.id, s.ranges, unchanged], c: c && [c.status, c.done, !!state.qsessions[sid]], inv: state.settings.quran.mem,
        tomorrow, n: [n.ranges, n.amt === undefined], ex: [ex.id, ex.ranges, ex.amt, exKept], exAfter: [after, aheadGone] };
    }, [r.id, sid]);
    eq(back.before, [ten, { n: 10, unit: 'ayah' }], 'after a reload: the stored session and its amount');
    eq(back.s, [sid, ten, true], 'resumed: the same session, nothing rewritten');
    eq([back.c, back.inv], [['done', ten, true], ten], 'confirmed: the session is found and done; the inventory has its 10 ayahs');
    eq(back.tomorrow, [next20], 'the next day is the plan\'s 20 ayahs from 2:11');
    eq(back.n, [next20, true], 'tomorrow\'s session, made ahead, has no override');
    eq(back.ex, [`${sid}-2`, Q.range(2, 11, 2, 15), { n: 5, unit: 'ayah' }, true], 'an extra session of 5 ayahs is stored and kept by the cleanup');
    eq(back.exAfter, [[Q.range(2, 16, 2, 35)], true], 'once it is confirmed, tomorrow moves past it and the empty session made ahead for 2:11 is removed');
    eq(p.errs, []); await p.ctx.close(); });

  await test('An open extra session through the app: before it is confirmed the forecast, the day, the status and the load show it; tomorrow starts after it; it survives a reload and is resumed', async () => {
    const p = await open(null);
    const r = await p.evaluate(async () => {
      const Q = HayatiQuran, t = todayKey(), t1 = HayatiPlan.addDays(t, 1);
      const plan = quranPlanSave({ track: 'sabaq', mem: Q.surah(2), unit: 'ayah', amount: 20, days: [0, 1, 2, 3, 4, 5, 6], start: t, order: 'forward' }).plan;
      const s = quranPlanStart(plan.id, { amount: 10 }); quranPlanConfirm(s.id, s.ranges);
      const ahead = quranPlanStart(plan.id, { day: t1 }), aheadBefore = ahead.ranges;
      const ex = quranPlanStart(plan.id, { extra: true, amount: 5 }), st = quranPlanStatus(plan.id);
      const out = { id: plan.id, t, ex: [ex.id, ex.ranges, !!state.qsessions[ex.id]], day: quranPlanDay().map(x => [x.id, x.rec, x.ranges, x.open]), next: st.next.id,
        tomorrow: quranPlanDay(t1).map(x => x.ranges), load: quranPlanLoad(2).map(x => x.ayahs), ahead: [aheadBefore, !!state.qsessions[ahead.id]] };
      await saveNow(); return out;
    });
    const sid = `${r.id}-${r.t.replace(/-/g, '')}`, ten = Q.range(2, 1, 2, 10), five = Q.range(2, 11, 2, 15), next = Q.range(2, 16, 2, 35);
    eq(r.ex, [`${sid}-2`, five, true], 'the extra session of 5 ayahs is stored');
    eq(r.day, [[sid, true, ten, []], [`${sid}-2`, true, five, five]], 'today: the finished session and the open extra');
    eq([r.next, r.tomorrow, r.load], [`${sid}-2`, [next], [5, 20]], 'it is next; tomorrow starts at 2:16, as if it were completed; the load counts it');
    eq(r.ahead, [Q.range(2, 11, 2, 30), false], 'the session made ahead for 2:11 is removed when the extra starts, not left to repeat it');
    await p.reload(); await ready(p);
    const back = await p.evaluate(async ([id, xid]) => {
      const before = JSON.stringify(state.qsessions[xid]), a = quranPlanStart(id), b = quranPlanStart(id, { extra: true }), same = JSON.stringify(state.qsessions[xid]) === before;
      const t1 = HayatiPlan.addDays(todayKey(), 1), n = Object.keys(state.qsessions).length, c = quranPlanConfirm(xid, a.ranges);
      return { ids: [a.id, b.id], same, n, c: [c.status, c.done], day: quranPlanDay().map(x => x.id), tomorrow: quranPlanDay(t1).map(x => x.ranges) };
    }, [r.id, `${sid}-2`]);
    eq([back.ids, back.same, back.n], [[`${sid}-2`, `${sid}-2`], true, 2], 'after a reload: resumed, with or without extra, the same session; nothing rewritten or added');
    eq([back.c, back.day, back.tomorrow], [['done', five], [sid, `${sid}-2`], [next]], 'confirmed once; tomorrow is unchanged');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Replanning keeps history: confirmed sessions stay byte for byte; today\'s empty session is planned again; the revision is counted', async () => {
    const p = await open(null);
    const r = await p.evaluate(() => {
      const Q = HayatiQuran, plan = quranPlanSave({ track: 'manzil', mem: Q.surah(2), unit: 'ayah', amount: 20, days: [0, 1, 2, 3, 4, 5, 6], start: todayKey(), repeat: false }).plan;
      const s1 = quranPlanStart(plan.id); quranPlanConfirm(s1.id, s1.ranges, { note: 'kept' }); const s2 = quranPlanStart(plan.id, { extra: true });
      const before = JSON.stringify(state.qsessions[s1.id]);
      const pv = quranPlanPreview({ id: plan.id, amount: 10 }), res = quranPlanSave({ id: plan.id, amount: 10 }), gone = !state.qsessions[s2.id], s3 = quranPlanStart(plan.id, { extra: true });
      return { pv: [pv.keep, pv.drop], ids: [s1.id, s2.id], same: JSON.stringify(state.qsessions[s1.id]) === before, gone, s2: s2.ranges, s3: [s3.id, s3.ranges], rev: res.plan.rev, at: [res.plan.at === plan.at, res.plan.l >= plan.l] };
    });
    eq([r.pv[0], r.pv[1]], [[r.ids[0]], [r.ids[1]]]); eq([r.same, r.gone, r.s2], [true, true, Q.range(2, 21, 2, 40)]);
    eq(r.s3, [r.ids[1], Q.range(2, 21, 2, 30)], 'the session is made again, same id, new amount'); eq([r.rev, r.at], [2, [true, true]]);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Pause new memorization: consolidation and revision go on; resume', async () => {
    const p = await open(null);
    const r = await p.evaluate(() => {
      const Q = HayatiQuran, all = [0, 1, 2, 3, 4, 5, 6], t = todayKey();
      const sb = quranPlanSave({ track: 'sabaq', mem: Q.juz(30), unit: 'page', amount: 1, days: all, start: t }).plan;
      const mz = quranPlanSave({ track: 'manzil', mem: Q.juz(29), unit: 'page', amount: 2, days: all, start: t, repeat: true }).plan;
      const s = quranPlanStart(sb.id), before = quranPlanDay().map(x => x.track), paused = quranPlansPauseNew();
      const out = { before, paused, sb: sb.id, after: quranPlanDay().map(x => x.track), gone: !state.qsessions[s.id], start: quranPlanStart(sb.id), back: (quranPlanState(sb.id, 'active'), quranPlanDay().map(x => x.track)) };
      /* deleting a plan: its session with confirmed work stays as history, an empty one for today goes */
      const m = quranPlanStart(mz.id), kept = JSON.stringify(quranPlanConfirm(m.id, [[m.ranges[0][0], m.ranges[0][0] + 2]])), e = quranPlanStart(sb.id);
      quranPlanDelete(mz.id); quranPlanDelete(sb.id);
      out.del = [Object.keys(state.qplans).length, JSON.stringify(state.qsessions[m.id]) === kept, !!state.qsessions[e.id]];
      return out;
    });
    eq([r.before, r.paused, r.after, r.gone, r.start, r.back], [['manzil', 'sabaq'], [r.sb], ['manzil'], true, null, ['manzil', 'sabaq']]);
    eq(r.del, [0, true, false], 'delete keeps confirmed history and removes an empty session');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Backup and restore: plans round-trip with their sessions; merge keeps this device\'s plan; hostile plans are dropped and counted; undo import', async () => {
    const a = await open(null);
    const made = await a.evaluate(async () => {
      const Q = HayatiQuran, all = [0, 1, 2, 3, 4, 5, 6], t = todayKey();
      const m = quranPlanSave({ track: 'manzil', mem: Q.all(), unit: 'cut', cuts: HayatiPlan.weeklyCuts(), amount: 1, days: all, start: t, repeat: true, title: 'فمي بشوق' }).plan;
      const q = quranPlanSave({ track: 'sabqi', unit: 'ayah', amount: 10, days: all, start: t, gaps: [1, 2, 4], queue: [{ r: Q.surah(103), since: t }] }).plan;
      const s = quranPlanStart(m.id); quranPlanConfirm(s.id, Q.range(1, 1, 2, 50)); await saveNow();
      return { bk: await buildBackup(), plans: quranPlanList(), sessions: quranSessionList(), m: m.id };
    });
    eq([made.bk.schemaVersion, Object.keys(made.bk.qplans).length, Object.keys(made.bk.qsessions).length], [5, 2, 1]);
    const b = await open(null);
    const rb = await b.evaluate(async bk => { const v = validateBackup(JSON.parse(JSON.stringify(bk))); state.importData = v; await applyImport('replace'); return { w: v.warnings, plans: quranPlanList(), sessions: quranSessionList() }; }, made.bk);
    eq([rb.w, rb.plans, rb.sessions], [[], made.plans, made.sessions], 'replace: identical plans and sessions');
    const rm = await b.evaluate(async ([bk, id]) => {
      const mine = Object.assign({}, state.qplans[id], { title: 'this device' }); state.qplans[id] = mine;
      const imp = JSON.parse(JSON.stringify(bk)); imp.qplans[id].title = 'the backup';
      const v = validateBackup(imp); state.importData = v; await applyImport('merge'); const kept = quranPlanGet(id).title;
      await undoImport(); return { kept, undone: quranPlanGet(id).title };
    }, [made.bk, made.m]);
    eq(rm, { kept: 'this device', undone: 'this device' }, 'merge: this device wins; undo import restores the earlier state');
    const rh = await b.evaluate(() => {
      const v = validateBackup(JSON.parse('{"schemaVersion":4,"settings":{},"qplans":{"ok":{"track":"manzil","mem":[[1,7]],"unit":"page","amount":1,"days":[1],"start":"2026-12-07","extra":"<b>x</b>"},' +
        '"bad1":{"track":"manzil","mem":[[0,7]],"unit":"page","amount":1,"days":[1],"start":"2026-12-07"},"bad2":{"track":"sabqi","unit":"page","amount":1,"days":[1],"start":"2026-12-07"},' +
        '"bad3":{"track":"x"},"__proto__":{"track":"manzil","mem":[[1,7]],"unit":"page","amount":1,"days":[1],"start":"2026-12-07"}}}'));
      return { ok: v.ok, w: v.warnings, ids: Object.keys(v.clean.qplans), extra: v.clean.qplans.ok.extra, polluted: ({}).track };
    });
    eq([rh.ok, rh.w, rh.ids, rh.extra, rh.polluted], [true, ['skipped-plans:3'], ['ok'], undefined, undefined]);
    const big = await b.evaluate(() => {
      const item = k => ({ r: [[k + 1, k + 1]], since: '2026-12-07' }), plan = n => ({ track: 'sabqi', unit: 'ayah', amount: 5, days: [1], start: '2026-12-07', gaps: [1], queue: Array.from({ length: n }, (_, k) => item(k)) });
      const v = validateBackup({ schemaVersion: 4, settings: {}, qplans: { full: plan(500), over: plan(501) } });
      return { w: v.warnings, ids: Object.keys(v.clean.qplans), n: v.clean.qplans.full.queue.length };
    });
    eq(big, { w: ['skipped-plans:1'], ids: ['full'], n: 500 }, 'a queue over the limit is refused and counted, never cut short');
    eq([a.errs, b.errs], [[], []]); await a.ctx.close(); await b.ctx.close(); });

  await test('Offline: with the service worker, an offline reload keeps the plans and the planner keeps working', async () => {
    const p = await open(null, { sw: true });
    await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await settle(p, 2500);
    const id = await p.evaluate(async () => { const r = quranPlanSave({ track: 'manzil', mem: HayatiQuran.juz(30), unit: 'page', amount: 2, days: [0, 1, 2, 3, 4, 5, 6], start: todayKey(), repeat: true }); quranPlanStart(r.plan.id); await saveNow(); return r.plan.id; });
    const cached = await p.evaluate(async () => { const k = (await caches.keys()).find(n => n.startsWith('hayati-shell-')); return [k, !!(await (await caches.open(k)).match('js/quran-plan.js'))]; });
    eq(cached, [SHELL_CACHE, true], 'the planner is in the shell cache');
    await p.ctx.setOffline(true); await p.reload(); await ready(p); await settle(p, 500);
    const r = await p.evaluate(id => ({ plan: typeof HayatiPlan, n: quranPlanList().length, day: quranPlanDay().map(x => [x.plan, x.rec]), st: quranPlanStatus(id).remaining }), id);
    eq([r.plan, r.n, r.day, r.st], ['object', 1, [[id, true]], 564], 'offline: the plan, today\'s session and its status');
    eq(p.errs, []); await p.ctx.setOffline(false); await p.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
