// Phase 3A: «وقفة النهارده» (js/reflect.js, reflection.json, css/reflect.css). Content checks in node, then the whole flow in the
// browser: welcome and direct entry, moods and their responses, rotation, adaptive questions, skip/back/edit/notes, drafts,
// saving and failed saves, editing a saved pause, the fallback form, keyboard, screen reader, reduced motion, axe, overflow.
// Synthetic data only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TODAY = '2026-12-07', NOW = new Date('2026-12-07T15:30:00Z'); // 17:30 Cairo, a Monday
const MOODS = ['joy', 'calm', 'ordinary', 'tired', 'hard', 'excited'];
(async () => {
  // ---------- content (node) ----------
  const C = JSON.parse(read('reflection.json')), Q = JSON.parse(read('quran.json')), H = JSON.parse(read('hadith.json'));
  const ART = Object.keys(eval('({' + read('js/reflect.js').match(/const WF_ART = \{([\s\S]*?)\n\};/)[1] + '})'));
  await test('Content: six moods, at least 20 responses each in Arabic and English, unique ids, known themes and pictures', () => {
    eq(C.moods.map(m => m.id), MOODS); const ids = new Set();
    for (const m of MOODS) { const list = C.messages.filter(x => x.mood === m); ok(list.length >= 20, `${m}: ${list.length} responses`); }
    ok(C.messages.length >= 120, 'at least 120 in all');
    for (const x of C.messages) {
      ok(!ids.has(x.id), 'duplicate id ' + x.id); ids.add(x.id); ok(new RegExp(`^${x.mood}-\\d{2}$`).test(x.id), 'id names its mood: ' + x.id);
      ok(C.themes.includes(x.theme), x.id + ' theme ' + x.theme); ok(ART.includes(x.illus), x.id + ' picture ' + x.illus);
      for (const f of ['title', 'body']) for (const l of ['ar', 'en']) ok(typeof x[f][l] === 'string' && x[f][l].trim().length > 3 && x[f][l].length <= 220, `${x.id} ${f}.${l}`);
    }
  });
  await test('Content: no invented quotations; every reference resolves to the Quran or an authentic hadith in the app\'s own datasets', () => {
    const ATTR = /قال (الله|تعالى|رسول|النبي)|يقول (الله|النبي|رسول)|ﷺ|صلى الله عليه|رضي الله|عليه السلام|[«»﴿﴾"]|\bAllah (says|said)\b|\bthe Prophet\b.{0,20}\b(said|says)\b|\bhadith\b/i;
    let refs = 0;
    for (const x of C.messages) {
      for (const f of ['title', 'body']) for (const l of ['ar', 'en']) ok(!ATTR.test(x[f][l]), `${x.id} ${f}.${l} quotes or attributes in its own words`);
      if (!x.ref) continue; refs++;
      if (x.ref.t === 'quran') { const s = Q.s[x.ref.s - 1]; ok(s && x.ref.a[0] >= 1 && x.ref.a[1] >= x.ref.a[0] && x.ref.a[1] <= s.a.length, x.id + ' ayah range'); }
      else if (x.ref.t === 'hadith') { const h = H.h.find(r => +r[0] === +x.ref.n); ok(h, x.id + ' hadith ' + x.ref.n); ok(/متفق عليه|رواه البخاري|رواه مسلم|صحيح|حسن/.test(h[3]), x.id + ' grade: ' + h[3]); }
      else ok(false, x.id + ' unknown reference type');
    }
    ok(refs >= 12, 'references: ' + refs);
  });
  await test('Content: every mood has a moment question and an intention question; options carry an emoji and both languages', () => {
    for (const m of MOODS.concat([''])) { ok(C.moment.questions.some(q => q.moods.includes(m)), 'moment q for ' + m); ok(C.next.questions.some(q => q.moods.includes(m)), 'next q for ' + m); }
    const all = [...C.moment.options, C.moment.other, C.moment.none, ...C.next.options, C.next.undecided, ...C.moment.questions, ...C.next.questions];
    all.forEach(o => ok(o.ar && o.en, 'labels ' + o.id)); [...C.moment.options, ...C.next.options].forEach(o => ok(o.emoji, 'emoji ' + o.id));
    eq(C.moment.none.ar, 'مش فاكر حاجة معينة'); eq(C.next.undecided.ar, 'لسه مش محدد');
  });
  await test('Offline: the four new files are in the shell cache and the version and cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'); ['css/reflect.css', 'js/projections.js', 'js/reflect.js', 'reflection.json'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(/SHELL_CACHE = "hayati-shell-v41"/.test(sw), 'cache v41'); ok(/APP_VERSION = "2026-12-07\.27"/.test(app), 'version .27');
  });

  // ---------- the flow (browser) ----------
  const browser = await launch(); const srv = await serve(); const bad = await serve(0, undefined, ['/js/reflect.js']);
  const mk = async (opts = {}, data = populated(TODAY), base = srv.url) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo' }, opts)); await ctx.clock.setFixedTime(NOW);
    if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); }, data);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.ctx = ctx; await p.goto(base + '#today'); await settle(p, 1500); return p; };
  const open = async p => { await p.evaluate(() => openRecord('reflect')); await p.waitForSelector('.sheet.wf', { timeout: 8000 }); await settle(p, 800); };
  const act = async (p, a, v) => { await p.click(`.sheet.wf [data-act="${a}"]${v ? `[data-v="${v}"]` : ''}`); await settle(p, 600); };
  const step = p => p.evaluate(() => (document.querySelector('.sheet.wf') || { className: '' }).className.match(/wf-s-(\w+)/)?.[1] || null);
  const saved = p => p.evaluate(() => JSON.parse(JSON.stringify((state.days[todayKey()] || {}).reflect || null)));
  const msg = p => p.evaluate(() => (document.querySelector('.wf-resp') || {}).dataset?.msg || null);
  const failStorage = p => p.evaluate(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'hayati-v1') throw new DOMException('full', 'QuotaExceededError'); return window.__orig.apply(this, arguments); }; });
  const okStorage = p => p.evaluate(() => { Storage.prototype.setItem = window.__orig; });

  await test('Entry: the Muhasabah card opens the pause; a first visit starts with the welcome; «لاحقًا» closes without saving anything', async () => {
    const p = await mk(); await p.evaluate(() => { saveSettings({ todayHidden: [] }); render(); });
    const entry = p.locator('#main [data-act="wakfa-open"]'); eq(await entry.count(), 1, 'one entry row'); ok((await entry.textContent()).includes('وقفة النهارده'));
    await entry.click(); await p.waitForSelector('.sheet.wf'); await settle(p, 800); eq(await step(p), 'welcome');
    const t = await p.textContent('.sheet.wf'); ['وقفة النهارده', 'خُد دقيقة بسيطة لنفسك، تراجع فيها يومك، وتفتكر لحظاته، وتختار خطوة بسيطة لبكرة.', 'تفهم يومك بشكل أفضل', 'تقدّر اللحظات الجميلة', 'تختار خطوة بسيطة لبكرة', 'ابدأ الوقفة', 'لاحقًا', 'حوالي دقيقة'].forEach(s => ok(t.includes(s), 'welcome has ' + s));
    ok(!/\d+:\d\d|ثانية متبقية|seconds left/.test(t), 'no timer'); eq(await p.locator('.sheet.wf .wf-prog').count(), 0, 'no progress on the welcome');
    await act(p, 'wf-later'); eq(await p.locator('#sheet-bg.open').count(), 0); eq(await saved(p), null, 'nothing saved');
    eq(await p.evaluate(() => localStorage.getItem('hayati-wakfa-draft')), null, 'no draft'); eq(await p.evaluate(() => !!S().wakfaIntro), false);
    await open(p); eq(await step(p), 'welcome', 'still the welcome next time'); eq(p.errs, []); await p.ctx.close(); });

  await test('Mood: six equal choices, none chosen by default, 44 px targets; each mood answers with its own response at once', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); eq(await step(p), 'mood');
    const moods = await p.$$eval('.wf-mood', b => b.map(x => ({ v: x.dataset.v, on: x.getAttribute('aria-pressed'), w: x.getBoundingClientRect().width, h: x.getBoundingClientRect().height, t: x.querySelector('.wf-memo').textContent + ' ' + x.querySelector('.wf-ml').textContent })));
    eq(moods.map(m => m.v), MOODS); ok(moods.every(m => m.on === 'false'), 'no default'); ok(moods.every(m => m.w >= 44 && m.h >= 44), 'targets');
    eq(moods.map(m => m.t), ['😄 جميل', '😌 هادي', '😐 عادي', '😴 مرهق', '😟 صعب', '😊 متحمس']);
    ok((await p.textContent('.sheet.wf')).includes('كان يومك عامل إزاي؟') && (await p.textContent('.sheet.wf')).includes('اختار الإحساس الأقرب ليك دلوقتي.'));
    eq(await p.locator('.wf-resp').count(), 0, 'no response before a choice'); ok(await p.locator('.wf-info').isVisible(), 'neutral note first');
    const seen = {};
    for (const m of MOODS) { await act(p, 'wf-mood', m); const id = await msg(p); ok(id && id.startsWith(m + '-'), m + ' response ' + id); ok(await p.locator(`.wf-resp.v-${m}`).isVisible(), m + ' themed card'); seen[m] = id;
      eq(await p.$$eval('.wf-mood[aria-pressed="true"]', b => b.map(x => x.dataset.v)), [m], 'one selected'); }
    for (const m of ['calm', 'hard']) { await act(p, 'wf-mood', m); eq(await msg(p), seen[m], 'going back to a mood shows the same response'); }
    await act(p, 'wf-mood', 'hard'); eq(await msg(p), seen.hard, 'tapping the chosen mood again never draws a new one');
    ok(await p.locator('.wf-foot [data-act="wf-next-step"]').isVisible() && await p.locator('.wf-foot [data-act="wf-skip"]').isVisible(), 'Next and Skip stay visible');
    const hist = await p.evaluate(() => S().reflectSeen); MOODS.forEach(m => { eq(hist[m].ids, [seen[m]], m + ' history has no duplicates'); });
    eq(await step(p), 'mood', 'never auto-advances'); eq(p.errs, []); await p.ctx.close(); });

  await test('Responses stay the same on Back and on reopening the pause, and rotate across days without repeats', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'calm'); const a = await msg(p);
    await act(p, 'wf-next-step'); await act(p, 'wf-back'); eq(await msg(p), a, 'after Back');
    await p.keyboard.press('Escape'); await settle(p, 500); await open(p); eq(await step(p), 'mood', 'reopens on the question'); eq(await msg(p), a, 'after reopening');
    const r = await p.evaluate(() => { const ms = DATA.reflection.messages; let h; const got = []; for (let i = 0; i < 22; i++) { const x = HayatiReflect.pickMessage(ms, 'calm', h); got.push(x.id); h = x.hist; }
      const pool = ms.filter(m => m.mood === 'calm').length; return { pool, first: new Set(got.slice(0, pool)).size, next: got[pool], last: got[pool - 1], again: JSON.stringify(HayatiReflect.pickMessage(ms, 'calm', undefined)) === JSON.stringify(HayatiReflect.pickMessage(ms, 'calm', undefined)) }; });
    eq(r.first, r.pool, 'every response once before any repeats'); ok(r.next !== r.last, 'a new cycle never starts with the last one'); ok(r.again, 'deterministic');
    await act(p, 'wf-next-step'); await act(p, 'wf-skip'); await act(p, 'wf-skip'); await act(p, 'wf-save'); eq(await step(p), 'done'); eq((await saved(p)).msg, a, 'the response shown is the one stored');
    await act(p, 'wf-home'); await p.evaluate(() => { state.day = addDays(todayKey(), -1); render(); }); await open(p); eq(await step(p), 'mood', 'returning: straight to the questions');
    await act(p, 'wf-mood', 'calm'); const b = await msg(p); ok(b !== a, `another day, another response (${a} / ${b})`); eq(p.errs, []); await p.ctx.close(); });

  await test('Adaptive questions: deterministic, follow the mood, rank what was recorded first, respect "no work", work with no data', async () => {
    const p = await mk(); await open(p);
    const r = await p.evaluate(() => { const c = DATA.reflection, Q = ctx => HayatiReflect.questions(c, ctx), ids = x => x.options.map(o => o.id);
      const base = { date: '2026-12-07', feel: 'hard', facts: {}, roles: [], interests: [], history: [] };
      const a = Q(base), b = Q(base), quran = Q(Object.assign({}, base, { feel: 'joy', facts: { quranPages: 10 } })), work = Q(Object.assign({}, base, { feel: 'joy', facts: { tasksDone: 2 } }));
      const nowork = Q(Object.assign({}, base, { feel: 'joy', noWork: true })), empty = Q({ date: '2026-12-07' }), y = Q(Object.assign({}, base, { history: [{ date: '2026-12-06', mq: a.moment.q.id }] }));
      return { same: JSON.stringify(a) === JSON.stringify(b), hardQ: a.moment.q.moods.includes('hard') && a.next.q.moods.includes('hard'), restFirst: a.next.options[0].id, quranFirst: ids(quran.moment)[0], workFirst: ids(work.moment)[0],
        noWorkHasWork: ids(nowork.moment).slice(0, 6).includes('work'), emptyOk: empty.moment.options.length === 7 && empty.next.options.length === 7, emptyQ: empty.moment.q.moods.includes(''),
        lastMoment: ids(a.moment).pop(), lastNext: ids(a.next).pop(), yest: y.moment.q.id !== a.moment.q.id }; });
    ok(r.same, 'same day, same answers'); ok(r.hardQ, 'questions written for a hard day'); eq(r.restFirst, 'rest', 'rest offered first after a hard day');
    eq(r.quranFirst, 'quran', 'recorded Quran first'); eq(r.workFirst, 'work', 'finished tasks first'); eq(r.noWorkHasWork, false, 'no work option for someone without work hours');
    ok(r.emptyOk && r.emptyQ, 'works with no data'); eq(r.lastMoment, 'other'); eq(r.lastNext, 'undecided'); ok(r.yest, 'not yesterday\'s question again');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Moments: factual lines only from real records; multi-select, "nothing in particular" is exclusive; the note opens and is kept', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'joy'); await act(p, 'wf-next-step'); eq(await step(p), 'moment');
    const facts = await p.$$eval('.wf-fact', x => x.map(e => e.textContent.trim())); eq(facts, ['سجلت قراءة صفحتين من القرآن النهارده', 'سجلت صلاتين النهارده']);
    const first = await p.$$eval('[data-act="wf-moment"]', b => b.map(x => x.dataset.v)); eq(first[0], 'quran', 'the recorded Quran comes first'); ok(first.includes('none') && first.includes('other'));
    await act(p, 'wf-moment', 'quran'); await act(p, 'wf-moment', 'family'); eq(await p.$$eval('[data-act="wf-moment"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['quran', 'family']);
    await act(p, 'wf-moment', 'none'); eq(await p.$$eval('[data-act="wf-moment"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['none'], 'none clears the rest');
    await act(p, 'wf-moment', 'quran'); eq(await p.$$eval('[data-act="wf-moment"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['quran'], 'a moment clears none');
    await p.click('#wf-note-box summary'); await p.fill('#wf-note', '<img src=x onerror="window.__x=1">Synthetic note'); await settle(p, 300);
    await act(p, 'wf-next-step'); await act(p, 'wf-back'); eq(await p.inputValue('#wf-note'), '<img src=x onerror="window.__x=1">Synthetic note', 'note kept on Back');
    const empty = await mk({}, { schemaVersion: 2, settings: { lang: 'ar', setupDone: true, wakfaIntro: 1 }, days: {} }); await open(empty); eq(await step(empty), 'mood');
    await act(empty, 'wf-next-step'); eq(await empty.locator('.wf-facts').count(), 0, 'no records, no factual lines'); await empty.ctx.close();
    eq(p.errs, []); await p.ctx.close(); });

  await test('Intention: one choice, "لسه مش محدد" included; never creates a task, a goal or a reminder', async () => {
    const p = await mk(); const before = await p.evaluate(() => JSON.stringify([state.tasks, state.goals, state.events, state.ygoals])); await open(p); await act(p, 'wf-start'); await act(p, 'wf-skip'); await act(p, 'wf-skip'); eq(await step(p), 'next');
    const opts = await p.$$eval('[data-act="wf-next"]', b => b.map(x => x.dataset.v)); eq(opts.length, 7); eq(opts[6], 'undecided');
    await act(p, 'wf-next', 'learn'); await act(p, 'wf-next', 'family'); eq(await p.$$eval('[data-act="wf-next"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['family']);
    await act(p, 'wf-next-step'); await act(p, 'wf-save'); eq((await saved(p)).next, 'family');
    eq(await p.evaluate(() => JSON.stringify([state.tasks, state.goals, state.events, state.ygoals])), before, 'nothing else created'); eq(p.errs, []); await p.ctx.close(); });

  await test('Review: only answered rows, each with an edit action; skipping everything saves nothing and says so', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-skip'); await act(p, 'wf-skip'); await act(p, 'wf-skip'); eq(await step(p), 'review');
    eq(await p.locator('.wf-row').count(), 0); eq(await p.locator('[data-act="wf-save"]').count(), 0, 'no save button when there is nothing'); ok((await p.textContent('.sheet.wf')).includes('مفيش حاجة هتتحفظ'));
    await p.click('.wf-foot [data-act="wf-goto"][data-s="mood"]'); await settle(p, 500); eq(await step(p), 'mood');
    await act(p, 'wf-mood', 'tired'); await act(p, 'wf-next-step'); await act(p, 'wf-skip'); await act(p, 'wf-next', 'rest'); await act(p, 'wf-next-step');
    const rows = await p.$$eval('.wf-row', r => r.map(x => [x.querySelector('.wf-rl').textContent, x.querySelector('b').textContent, x.querySelector('.wf-edit').dataset.s]));
    eq(rows, [['إحساس اليوم', 'مرهق', 'mood'], ['خطوتك لبكرة', 'أرتاح شوية', 'next']], 'skipped moment not shown');
    await p.click('.wf-row .wf-edit[data-s="next"]'); await settle(p, 500); eq(await step(p), 'next', 'edit goes to that step'); eq(await p.$$eval('[data-act="wf-next"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['rest'], 'answer kept');
    eq(await saved(p), null, 'nothing saved before «احفظ الوقفة»'); eq(p.errs, []); await p.ctx.close(); });

  await test('Save: explicit, stored with the day, survives a reload, completion only after it is stored; Today and the journal show it', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'calm'); const m = await msg(p); await act(p, 'wf-next-step');
    await act(p, 'wf-moment', 'quran'); await act(p, 'wf-moment', 'rest'); await p.click('#wf-note-box summary'); await p.fill('#wf-note', '<b>Synthetic</b> line'); await act(p, 'wf-next-step');
    await act(p, 'wf-next', 'quran'); await act(p, 'wf-next-step'); ok((await p.textContent('.wf-foot')).includes('احفظ الوقفة'));
    await act(p, 'wf-save'); eq(await step(p), 'done'); const t = await p.textContent('.sheet.wf');
    ok(t.includes('تم حفظ وقفتك 🌿') && t.includes('خدت لحظة لنفسك النهارده، وده في حد ذاته شيء يستحق التقدير.') && t.includes('ارجع لليوم') && t.includes('استكشف حاجة مفيدة'));
    ok(!/نقطة|نقاط|سلسلة|streak|points|🎉/.test(t), 'no points, streaks or confetti');
    const r = await saved(p); eq([r.feel, r.moments, r.next, r.note, r.msg], ['calm', ['quran', 'rest'], 'quran', '<b>Synthetic</b> line', m]); ok(r.mq && r.nq && r.at, 'question ids and time kept');
    eq(await p.evaluate(() => localStorage.getItem('hayati-wakfa-draft')), null, 'draft dropped after saving');
    await act(p, 'wf-home'); await p.reload(); await settle(p, 1500); eq((await saved(p)).feel, 'calm', 'after reload');
    await p.evaluate(() => { saveSettings({ todayHidden: [] }); render(); }); const e = await p.textContent('#main [data-act="wakfa-open"]'); ok(e.includes('هادي') && e.includes('عدّل'), 'Today shows the saved pause: ' + e);
    await p.goto(srv.url + '#reflect'); await settle(p, 1500); const j = await p.textContent('#main'); ok(j.includes('😌 هادي') && j.includes('قراءة القرآن') && j.includes('نية بكرة'), 'journal');
    eq(await p.locator('#main b:text("Synthetic")').count(), 0, 'note escaped'); ok(j.includes('<b>Synthetic</b> line'));
    const b = await p.evaluate(async () => JSON.stringify(await buildBackup())); ok(b.includes('"feel":"calm"'), 'in the backup'); ok(!b.includes('hayati-wakfa-draft'), 'drafts stay on the device');
    const v = await p.evaluate(b => { const r = validateBackup(JSON.parse(b)); return { ok: r.ok, rf: r.clean.days[todayKey()].reflect, seen: !!r.clean.settings.reflectSeen }; }, b);
    ok(v.ok && v.rf.feel === 'calm' && v.rf.next === 'quran' && v.seen, 'the backup validates and keeps the pause and its history');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Saved pause: reopening shows it for editing; changes update the same record and keep the older Muhasabah fields', async () => {
    const data = populated(TODAY); data.days[TODAY].reflect = { mood: 4, good: 'Synthetic old line', feel: 'joy', moments: ['family'], next: 'rest', msg: 'joy-01', mq: 'm-best', nq: 'n-step' }; data.settings.wakfaIntro = 1;
    const p = await mk({}, data); await open(p); eq(await step(p), 'review', 'opens the saved pause'); ok((await p.textContent('.wf-foot')).includes('احفظ التعديلات'));
    await p.click('.wf-row .wf-edit[data-s="mood"]'); await settle(p, 500); eq(await msg(p), 'joy-01', 'the response shown when it was saved');
    await act(p, 'wf-mood', 'excited'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-save'); eq(await step(p), 'done');
    const r = await saved(p); eq([r.feel, r.moments, r.next, r.mood, r.good], ['excited', ['family'], 'rest', 4, 'Synthetic old line']); ok(r.msg.startsWith('excited-'));
    eq(await p.evaluate(() => Object.keys(state.days).filter(k => k === todayKey()).length), 1, 'one record for the day'); eq(p.errs, []); await p.ctx.close(); });

  await test('Drafts: closing keeps the answers on the device and says so; Today offers to continue; reopening resumes', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'ordinary'); await act(p, 'wf-next-step'); await act(p, 'wf-moment', 'work');
    await p.keyboard.press('Escape'); await settle(p, 500); ok((await p.textContent('#toast')).includes('مسودة'), 'draft toast'); eq(await saved(p), null, 'not saved');
    await p.evaluate(() => { saveSettings({ todayHidden: [] }); render(); }); ok((await p.textContent('#main [data-act="wakfa-open"]')).includes('كمّل'), 'continue');
    await p.reload(); await settle(p, 1500); await open(p); eq(await step(p), 'moment', 'resumes on the same step after a reload');
    eq(await p.$$eval('[data-act="wf-moment"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['work']); await act(p, 'wf-back'); eq(await p.$$eval('.wf-mood[aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['ordinary']);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Failed save: the answers stay, an error is shown, no completion and nothing half-written; retry works', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'hard'); await act(p, 'wf-next-step'); await act(p, 'wf-moment', 'helped'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step');
    await failStorage(p); await act(p, 'wf-save'); eq(await step(p), 'review', 'stays on review'); ok(await p.locator('#wf-err').isVisible(), 'error shown');
    ok((await p.textContent('#wf-err')).includes('ما اتحفظتش'), 'says it was not saved'); eq(await saved(p), null, 'memory rolled back'); eq(await p.locator('.wf-row').count(), 2, 'answers still there');
    ok(!(await p.evaluate(() => (localStorage.getItem('hayati-v1') || '').includes('"feel"'))), 'nothing stored');
    await okStorage(p); await act(p, 'wf-save'); eq(await step(p), 'done'); eq((await saved(p)).feel, 'hard'); eq(p.errs, []); await p.ctx.close(); });

  await test('Fallback: if the pause cannot load, the short reflection form still records the day', async () => {
    const p = await mk({}, undefined, bad.url); await p.evaluate(() => openRecord('reflect')); await p.waitForSelector('.sheet form.rec-form[data-type="reflect"]', { timeout: 9000 });
    await p.check('.sheet input[name=mood][value="4"]'); await p.fill('.sheet textarea[name=good]', 'Synthetic fallback'); await p.click('.sheet button[type=submit]'); await settle(p, 600);
    eq(await p.evaluate(() => state.days[todayKey()].reflect.good), 'Synthetic fallback'); eq(p.errs, []); await p.ctx.close(); });

  await test('Keyboard and screen reader: focus moves to each question, Tab stays in the dialog, steps and responses are announced, Esc closes', async () => {
    const p = await mk(); await p.evaluate(() => { saveSettings({ todayHidden: [] }); render(); }); await p.focus('#main [data-act="wakfa-open"]'); await p.keyboard.press('Enter'); await p.waitForSelector('.sheet.wf'); await settle(p, 800);
    eq(await p.evaluate(() => document.activeElement.id), 'wf-h'); ok(await p.evaluate(() => document.querySelector('.sheet.wf').getAttribute('role') === 'dialog' && document.querySelector('.sheet.wf').getAttribute('aria-modal') === 'true'));
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    ok(await p.evaluate(() => !!document.activeElement.closest('.sheet.wf')), 'focus stays in the dialog');
    await p.focus('[data-act="wf-start"]'); await p.keyboard.press('Enter'); await settle(p, 600); eq(await p.evaluate(() => document.activeElement.id), 'wf-h', 'focus on the question');
    eq(await p.textContent('#wf-live'), 'السؤال ١ من ٣'); eq(await p.getAttribute('.wf-dots', 'role'), 'progressbar'); eq(await p.getAttribute('.wf-dots', 'aria-valuenow'), '1');
    await p.focus('.wf-mood[data-v="joy"]'); await p.keyboard.press('Space'); await settle(p, 400); ok((await p.textContent('#wf-live')).length > 10, 'the response is read out');
    eq(await p.getAttribute('.wf-mood[data-v="joy"]', 'aria-pressed'), 'true'); await p.keyboard.press('Escape'); await settle(p, 500); eq(await p.locator('#sheet-bg.open').count(), 0);
    ok(await p.evaluate(() => !!document.activeElement.closest('#main')), 'focus returns to the page'); eq(p.errs, []); await p.ctx.close(); });

  await test('Motion: steps animate gently and nothing moves with reduced motion', async () => {
    const p = await mk(); await open(p); const on = await p.evaluate(() => getComputedStyle(document.querySelector('.wf-in')).animationName); ok(on !== 'none', 'animated: ' + on); await p.ctx.close();
    const q = await mk({ reducedMotion: 'reduce' }); await open(q); await q.click('[data-act="wf-start"]'); await settle(q, 400); await q.click('[data-act="wf-mood"][data-v="calm"]'); await settle(q, 400);
    const r = await q.evaluate(() => [...document.querySelectorAll('.sheet.wf *')].filter(e => { const s = getComputedStyle(e); return s.animationName !== 'none' || parseFloat(s.transitionDuration) > 0; }).length); eq(r, 0, 'no animation or transition'); eq(q.errs, []); await q.ctx.close(); });

  await test('Layout and accessibility: every step in Arabic and English, light and dark, at 360 px: no overflow and no serious axe issue', async () => {
    const issues = [];
    for (const [lang, scheme] of [['ar', 'light'], ['ar', 'dark'], ['en', 'light'], ['en', 'dark']]) {
      const data = populated(TODAY); data.settings.lang = lang; const p = await mk({ viewport: { width: 360, height: 740 }, colorScheme: scheme }, data); await open(p); await p.evaluate(axeSrc);
      /* parts of a picture cropped inside its own svg are not overflow; axe runs once the step's entrance animation has ended */
      const check = async name => { await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
        const o = await p.evaluate(() => { const s = document.querySelector('.wf-scroll'), w = innerWidth; return s.scrollWidth > s.clientWidth + 1 || [...document.querySelectorAll('.sheet.wf *')].some(e => { if (e instanceof SVGElement && e.tagName !== 'svg') return false; const b = e.getBoundingClientRect(); return b.width && (b.right > w + 1 || b.left < -1); }); });
        if (o) issues.push(`${lang}/${scheme}/${name}: overflow`);
        const v = await p.evaluate(async () => (await axe.run(document.querySelector('.sheet.wf'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id + ' ' + x.nodes[0].target.join(' ')));
        v.forEach(x => issues.push(`${lang}/${scheme}/${name}: ${x}`)); };
      await check('welcome'); await act(p, 'wf-start'); await check('mood'); await act(p, 'wf-mood', 'tired'); await check('response'); await act(p, 'wf-next-step'); await act(p, 'wf-moment', 'rest'); await check('moment');
      await act(p, 'wf-next-step'); await act(p, 'wf-next', 'rest'); await check('next'); await act(p, 'wf-next-step'); await check('review'); await act(p, 'wf-save'); await check('done');
      if (p.errs.length) issues.push(lang + '/' + scheme + ': ' + p.errs.join(' | ')); await p.ctx.close(); }
    eq(issues, []); });

  await test('Offline: once loaded, the pause opens and saves with no network', async () => {
    const p = await mk(); await open(p); await p.keyboard.press('Escape'); await settle(p, 400); await p.ctx.setOffline(true);
    await open(p); await act(p, 'wf-start'); await act(p, 'wf-mood', 'joy'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-save');
    eq(await step(p), 'done'); eq((await saved(p)).feel, 'joy'); eq(p.errs, []); await p.ctx.setOffline(false); await p.ctx.close(); });

  await test('Day facts used by the questions match the app\'s own numbers', async () => {
    const p = await mk(); await open(p);
    const r = await p.evaluate(() => { const k = todayKey(), f = HayatiData.dayFacts(wfSnapshot(), k); return { q: [f.quranPages, quranOf(k).read], pr: [f.prayers.recorded, PRAYERS.filter(x => (state.days[k].prayers || {})[x.k]).length], pri: f.prioritiesDone }; });
    eq(r.q[0], r.q[1]); eq(r.pr[0], r.pr[1]); eq(r.pri, 1); eq(p.errs, []); await p.ctx.close(); });

  await browser.close(); srv.server.close(); bad.server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
