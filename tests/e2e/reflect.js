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
  // Regression (review of PR #15): hard and tired days had two moment questions and one or two intention questions.
  await test('Content: enough questions for every mood, hard and tired included; cues and needs use known names', () => {
    const CUES = ['worship', 'learning', 'work', 'people', 'health', 'did', 'moments'], ids = new Set();
    for (const m of MOODS) {
      const mq = C.moment.questions.filter(q => q.moods.includes(m)), nq = C.next.questions.filter(q => q.moods.includes(m)), plain = l => l.filter(q => !(q.needs || []).length).length;
      ok(mq.length >= 5, `${m}: ${mq.length} moment questions`); ok(nq.length >= 4, `${m}: ${nq.length} intention questions`);
      ok(plain(mq) >= 3 && plain(nq) >= 3, `${m}: at least three of each need no record`);
    }
    for (const q of [...C.moment.questions, ...C.next.questions]) {
      ok(!ids.has(q.id), 'duplicate ' + q.id); ids.add(q.id); ok(q.moods.every(m => m === '' || MOODS.includes(m)), q.id + ' moods');
      (q.cues || []).concat(q.needs || []).forEach(c => ok(CUES.includes(c), q.id + ' cue ' + c)); ok(/[؟]$/.test(q.ar) && /\?$/.test(q.en), q.id + ' is a question');
    }
  });
  await test('Content: a short original closing line for every theme, in both languages, never a quotation', () => {
    const ATTR = /قال (الله|تعالى|رسول|النبي)|يقول (الله|النبي|رسول)|ﷺ|صلى الله عليه|رضي الله|عليه السلام|[«»﴿﴾"]|\bAllah (says|said)\b|\bthe Prophet\b|\bhadith\b/i;
    for (const t of C.themes) { const x = (C.taglines || {})[t]; ok(x && x.ar && x.en && x.ar.length <= 40 && x.en.length <= 48, 'closing line for ' + t); if (x) ['ar', 'en'].forEach(l => ok(!ATTR.test(x[l]), `${t}.${l} quotes or attributes`)); }
    eq(Object.keys(C.taglines || {}).sort(), C.themes.slice().sort(), 'one per theme, no others');
  });
  await test('Offline: the four new files are in the shell cache and the version and cache moved together', () => {
    const sw = read('sw.js'), app = read('js/app.js'); ['css/reflect.css', 'js/projections.js', 'js/reflect.js', 'reflection.json'].forEach(f => ok(sw.includes(`"${f}"`), f + ' in CRITICAL'));
    ok(+(sw.match(/SHELL_CACHE = "hayati-shell-v(\d+)"/) || [])[1] >= 43, 'cache v43 or later'); ok(((app.match(/APP_VERSION = "([^"]+)"/) || [])[1] || '') >= '2026-12-07.29', 'version .29 or later');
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
    ok(t.includes('وقفتك اتحفظت 🌿') && t.includes('خدت لحظة لنفسك النهارده، وده في حد ذاته شيء يستحق التقدير.') && t.includes('ارجع لليوم') && t.includes('استكشف حاجة مفيدة'));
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
    eq(await p.textContent('#wf-live'), 'السؤال 1 من 3'); eq(await p.getAttribute('.wf-dots', 'role'), 'progressbar'); eq(await p.getAttribute('.wf-dots', 'aria-valuenow'), '1');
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

  // ---------- regressions from the review of PR #15 ----------
  await test('Year goals: the projection gives every goal the number the Goals card shows (goalValue), on the populated fixture', async () => {
    const data = populated(TODAY);
    Object.keys(data.days).forEach((k, i) => { if (i % 6 === 0) data.days[k].fast = 'monday'; });
    data.courses = { c1: { title: 'Synthetic course', kind: 'course', log: [TODAY, TODAY, '2026-03-02', '2025-12-30'] } };
    data.settings.hifz = { 1: 7, 67: 30, 78: 12, 2: 300 };
    data.ygoals = { g1: { id: 'g1', title: 'Pages', year: 2026, metric: 'pages', target: 600, created: 1 }, g2: { id: 'g2', title: 'Khatma', year: 2026, metric: 'khatma', target: 1, created: 2 },
      g3: { id: 'g3', title: 'Hifz', year: 2026, metric: 'hifz', target: 600, created: 3 }, g4: { id: 'g4', title: 'Lessons', year: 2026, metric: 'lessons', target: 20, created: 4 },
      g5: { id: 'g5', title: 'Fasts', year: 2026, metric: 'fasts', target: 10, created: 5 }, g6: { id: 'g6', title: 'Manual', year: 2026, metric: 'manual', target: 10, val: 4, created: 6 } };
    const p = await mk({}, data); await open(p);
    const r = await p.evaluate(() => { const got = HayatiData.goalProgress(wfSnapshot(), 2026); return ygoalsArr().map(g => ({ id: g.id, metric: g.metric, app: goalValue(g), proj: (got.find(x => x.id === g.id) || {}).value })); });
    eq(r.length, 6); r.forEach(g => eq(g.proj, g.app, `${g.metric}: projection ${g.proj}, Goals card ${g.app}`));
    ok(r.find(g => g.metric === 'hifz').app > 0 && r.find(g => g.metric === 'fasts').app > 0 && r.find(g => g.metric === 'lessons').app === 3, 'the fixture exercises every metric');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Explore consumption in the app: the pause, Explore\'s known set and its in-progress list read real items and real records the same way', async () => {
    const p = await mk(); await p.evaluate(() => { needContent(); need('hadith'); });
    await p.waitForFunction(() => contentUsable() && !!DATA.hadith, null, { timeout: 20000 }); await open(p);
    const r = await p.evaluate(() => {
      const all = Object.values(CONTENT.byId), short = it => String(it.body || '').split(/\n\n+/).length <= 1 && String(it.body || '').length <= 420;
      const arts = all.filter(it => it.type === 'article' && it.estimatedDuration > 60), vids = all.filter(it => it.type === 'video' && it.estimatedDuration > 10);
      const fShort = all.find(it => it.type === 'fact' && short(it)), fLong = all.find(it => it.type === 'fact' && !short(it)), quiz = all.find(it => it.type === 'quiz');
      const h = DATA.hadith.h.find(x => x[2].length <= 420), hid = 'isl-hadith-' + h[0], now = Date.now(), want = {};
      /* the app's own writers, as the screens call them */
      libTouch(arts[0].id, 'opened'); readMax = 92; READ.w = 2; readSave(arts[0].id); want[arts[0].id] = 'explore-started';           // scrolled to the end in two seconds
      libTouch(arts[1].id, 'opened'); readMax = 95; READ.w = Math.ceil(arts[1].estimatedDuration * 0.5); readSave(arts[1].id); want[arts[1].id] = 'explore-consumed';
      libTouch(vids[0].id, 'opened'); libTouch(vids[0].id, 'started'); want[vids[0].id] = 'explore-started';
      put('library/' + vids[1].id, { st: 'progress', w: Math.ceil(vids[1].estimatedDuration * 0.9), p: 90, f: now, l: now, v: 1 }); want[vids[1].id] = 'explore-consumed'; // watched, from a build before "done" was set
      libTouch(quiz.id, 'opened'); want[quiz.id] = 'explore-started';
      libSeenQuiet([fShort.id], new Set()); want[fShort.id] = 'explore-consumed';                    // the whole card was on screen
      libSeenQuiet([fLong.id], new Set([fLong.id])); want[fLong.id] = 'explore-exposure';            // a Today preview
      libSeenQuiet([hid], new Set()); want[hid] = 'explore-consumed';
      put('library/' + arts[2].id, { st: 'opened', c: now, f: now, l: now, v: 1 }); want[arts[2].id] = 'explore-started';  // legacy: c written on opening
      put('library/gone-item-1', { st: 'opened', c: now, cv: 2, f: now, l: now, v: 1 }); want['gone-item-1'] = 'explore-consumed';
      put('library/gone-item-2', { st: 'opened', c: now, f: now, l: now, v: 1 }); want['gone-item-2'] = 'explore-started';
      const lib = state.library, ev = HayatiData.events(wfSnapshot(), { items: exLookup }).filter(e => e.src === 'library'), kinds = Object.fromEntries(ev.map(e => [e.ref.slice(8), e.kind]));
      const known = exKnown(), state3 = id => HayatiExplore.libraryState(lib[id], exLookup(id));
      return { want, kinds, going: Object.keys(lib).filter(id => exGoing(id, lib[id])).sort(), started: Object.keys(kinds).filter(id => kinds[id] === 'explore-started').sort(),
        engine: Object.keys(want).filter(id => ({ consumed: 'explore-consumed', started: 'explore-started', exposure: 'explore-exposure' })[state3(id)] !== kinds[id]),
        knownOk: Object.keys(want).filter(id => kinds[id] === 'explore-consumed' && exLookup(id)).every(id => HayatiExplore.knowledgeOf(exLookup(id)).every(k => known.has(k))),
        facts: wfCtx().facts, consumed: Object.values(kinds).filter(x => x === 'explore-consumed').length, startedN: Object.values(kinds).filter(x => x === 'explore-started').length };
    });
    Object.keys(r.want).forEach(id => eq(r.kinds[id], r.want[id], id));
    eq(r.engine, [], 'the projection and Explore give the same answer for every record'); eq(r.going, r.started, '"In progress" in the library = started in the projection');
    ok(r.knownOk, 'everything consumed is known to Explore'); eq([r.facts.exploreConsumed, r.facts.exploreStarted], [r.consumed, r.startedN], 'the pause uses the same reading');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Mood response: its id is stored at once, so an immediate reload shows the same mood and the very same response', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start'); await p.click('.wf-mood[data-v="tired"]');
    const shown = await msg(p); ok(shown && shown.startsWith('tired-'), 'a response is shown');
    const d = await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-wakfa-draft') || 'null'));
    const dd = d && d.d[TODAY]; eq(dd && dd.a.feel, 'tired', 'the mood is in the draft'); eq(dd && dd.msgs.tired, shown, 'the response id is in the draft as soon as it is shown');
    await p.reload(); await settle(p, 1500); await open(p); eq(await step(p), 'mood');
    eq(await p.$$eval('.wf-mood[aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['tired']); eq(await msg(p), shown, 'the same response after the reload');
    eq(await p.evaluate(() => S().reflectSeen.tired.ids.length), 1, 'the reload did not use up a second response');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Moments: answers chosen earlier stay visible and selected when the ranking has changed since', async () => {
    const p = await mk(); await p.evaluate(k => { saveSettings({ wakfaIntro: 1 }); localStorage.setItem('hayati-wakfa-draft', JSON.stringify({ v: 1, d: { [k]: { a: { feel: 'calm', moments: ['friends', 'health'] }, msgs: { calm: 'calm-02' }, step: 'moment', edit: false, at: 1 } } })); }, TODAY);
    await open(p); eq(await step(p), 'moment');
    const r = await p.evaluate(() => ({ shown: [...document.querySelectorAll('[data-act="wf-moment"]')].map(b => b.dataset.v), on: [...document.querySelectorAll('[data-act="wf-moment"][aria-pressed="true"]')].map(b => b.dataset.v),
      top: HayatiReflect.questions(DATA.reflection, Object.assign(wfCtx(), { moments: [] })).moment.options.map(o => o.id) }));
    ok(!r.top.includes('friends') && !r.top.includes('health'), 'precondition: both are outside today\'s top choices'); eq(r.on.sort(), ['friends', 'health'], 'both still shown and selected');
    await act(p, 'wf-moment', 'friends'); eq(await p.$$eval('[data-act="wf-moment"][data-v="friends"]', b => b.length), 1, 'unselecting keeps it on screen until the step is drawn again');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Saved pause: every saved answer is shown in the review and opens where it was given, under the question it answered', async () => {
    const data = populated(TODAY); data.settings.wakfaIntro = 1;
    data.days[TODAY].reflect = { feel: 'joy', moments: ['friends', 'prayer'], note: 'Synthetic saved note', next: 'connect', msg: 'joy-04', mq: 'm-thankful', nq: 'n-care', at: 1 };
    const p = await mk({}, data); await open(p); eq(await step(p), 'review');
    const C2 = C, lbl = (list, id) => list.find(o => o.id === id).ar, rows = await p.$$eval('.wf-row', x => x.map(e => e.textContent));
    eq(rows.length, 4, 'feeling, moments, note, intention'); ok(rows[0].includes('جميل') && rows[1].includes(lbl(C2.moment.options, 'friends')) && rows[1].includes(lbl(C2.moment.options, 'prayer')) && rows[2].includes('Synthetic saved note') && rows[3].includes(lbl(C2.next.options, 'connect')), rows.join(' | '));
    const free = await p.evaluate(() => { const c = wfCtx(); delete c.keep; return HayatiReflect.questions(DATA.reflection, c); });
    ok(free.moment.q.id !== 'm-thankful' || free.next.q.id !== 'n-care', 'precondition: today the engine alone would ask something else');
    await p.click('.wf-edit[data-s="moment"]'); await settle(p, 500); eq(await p.textContent('#wf-h'), lbl(C2.moment.questions, 'm-thankful'), 'the question the moments answered');
    eq((await p.$$eval('[data-act="wf-moment"][aria-pressed="true"]', b => b.map(x => x.dataset.v))).sort(), ['friends', 'prayer']);
    await act(p, 'wf-next-step'); eq(await p.textContent('#wf-h'), lbl(C2.next.questions, 'n-care')); eq(await p.$$eval('[data-act="wf-next"][aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['connect']);
    await act(p, 'wf-next-step'); await p.click('.wf-edit[data-s="note"]'); await settle(p, 500); eq(await p.inputValue('#wf-note'), 'Synthetic saved note');
    await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await p.click('.wf-edit[data-s="mood"]'); await settle(p, 500); eq(await msg(p), 'joy-04');
    eq(await p.$$eval('.wf-mood[aria-pressed="true"]', b => b.map(x => x.dataset.v)), ['joy']);
    await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-next-step'); await act(p, 'wf-save'); eq(await step(p), 'done');
    const s = await saved(p); eq([s.feel, s.moments.slice().sort(), s.note, s.next, s.msg, s.mq, s.nq], ['joy', ['friends', 'prayer'], 'Synthetic saved note', 'connect', 'joy-04', 'm-thankful', 'n-care'], 'saving again loses nothing');
    eq(p.errs, []); await p.ctx.close(); });

  await test('Adaptive questions: recorded activities and interests choose the question itself; tomorrow\'s question and choices follow the chosen moments', async () => {
    const p = await mk(); await open(p);
    const r = await p.evaluate(() => {
      const c = DATA.reflection, Q = ctx => HayatiReflect.questions(c, ctx), MOODS = HayatiReflect.MOODS, out = { miss: [], needs: [], next: [], used: {} };
      const tags = q => (q.cues || []).concat(q.needs || []), dates = Array.from({ length: 10 }, (_, i) => HayatiData.addDays('2026-12-01', i));
      const FACTS = { worship: { quranPages: 4, prayers: { recorded: 5, missed: 0 } }, learning: { lessons: 2, exploreConsumed: 1 }, work: { tasksDone: 3 }, people: { checkins: 1 }, health: { workout: { minutes: 30, name: '' } } };
      for (const feel of MOODS) for (const [cue, facts] of Object.entries(FACTS)) {
        if (!c.moment.questions.some(q => q.moods.includes(feel) && tags(q).includes(cue))) continue;
        for (const date of dates) { const q = Q({ date, feel, facts, roles: [], interests: [], history: [] }).moment.q; if (!tags(q).includes(cue)) out.miss.push(`${feel}/${cue}/${date}: ${q.id}`); out.used[q.id] = 1; }
      }
      /* interests alone (no record that day) */
      for (const feel of MOODS) { if (!c.moment.questions.some(q => q.moods.includes(feel) && tags(q).includes('worship'))) continue;
        for (const date of dates) { const q = Q({ date, feel, facts: {}, interests: ['islam'], roles: [], history: [] }).moment.q; if (!tags(q).includes('worship')) out.miss.push(`${feel}/interest islam/${date}: ${q.id}`); } }
      /* a question that needs a record never appears without it */
      for (const feel of MOODS.concat([''])) for (const date of dates) { const x = Q({ date, feel, facts: {}, roles: [], interests: [], history: [], moments: ['none'] });
        if ((x.moment.q.needs || []).length) out.needs.push('moment ' + x.moment.q.id); if ((x.next.q.needs || []).length) out.needs.push('next ' + x.next.q.id); }
      /* tomorrow follows today's moments */
      const MAP = { family: 'family', learned: 'learn', friends: 'connect', helped: 'connect', prayer: 'quran', quran: 'quran', health: 'health', rest: 'rest' };
      for (const feel of MOODS) for (const [m, n] of Object.entries(MAP)) for (const date of dates.slice(0, 3)) {
        const x = Q({ date, feel, facts: {}, roles: [], interests: [], history: [], moments: [m] });
        if (x.next.options[0].id !== n) out.next.push(`${feel}/${m}: first ${x.next.options[0].id}`);
        if (c.next.questions.some(q => q.moods.includes(feel) && tags(q).includes('moments')) && !tags(x.next.q).includes('moments')) out.next.push(`${feel}/${m}/${date}: question ${x.next.q.id}`);
      }
      const a = Q({ date: '2026-12-07', feel: 'joy', facts: {}, moments: ['family'] }), b = Q({ date: '2026-12-07', feel: 'joy', facts: {}, moments: ['family'] });
      return Object.assign(out, { same: JSON.stringify(a) === JSON.stringify(b) });
    });
    eq(r.miss, [], 'a recorded activity (or a matching interest) picks a question about it'); eq(r.needs, [], 'no question assumes a record that is not there');
    eq(r.next, [], 'tomorrow\'s question and first choice follow the chosen moment'); ok(r.same, 'deterministic'); ok(Object.keys(r.used).length >= 6, 'many different questions in use: ' + Object.keys(r.used).length);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Questions: no repeat on the next two days and real variety, for hard and tired days too, with or without records', async () => {
    const p = await mk(); await open(p);
    const r = await p.evaluate(() => {
      const c = DATA.reflection, out = {};
      for (const feel of HayatiReflect.MOODS) for (const facts of [{}, { quranPages: 3, prayers: { recorded: 5, missed: 0 } }]) {
        const run = () => { const hist = [], seq = [];
          for (let i = 0; i < 21; i++) { const date = HayatiData.addDays('2026-11-01', i), x = HayatiReflect.questions(c, { date, feel, facts, roles: [], interests: [], history: hist.slice(), moments: i % 2 ? ['family'] : [] });
            seq.push([x.moment.q.id, x.next.q.id]); hist.unshift({ date, feel, mq: x.moment.q.id, nq: x.next.q.id, moments: i % 2 ? ['family'] : [] }); }
          return seq; };
        const s = run(), key = feel + (facts.quranPages ? '+records' : '');
        out[key] = { m: new Set(s.map(x => x[0])).size, n: new Set(s.map(x => x[1])).size, repeat: s.filter((x, i) => i && (x[0] === s[i - 1][0] || (i > 1 && x[0] === s[i - 2][0]))).length,
          nrepeat: s.filter((x, i) => i && x[1] === s[i - 1][1]).length, stable: JSON.stringify(run()) === JSON.stringify(s) };
      }
      return out;
    });
    Object.entries(r).forEach(([k, v]) => { ok(v.m >= 3 && v.n >= 3, `${k}: ${v.m} moment and ${v.n} intention questions over three weeks`); eq(v.repeat, 0, k + ': moment question repeated within two days'); eq(v.nrepeat, 0, k + ': intention question repeated the next day'); ok(v.stable, k + ' deterministic'); });
    eq(p.errs, []); await p.ctx.close(); });

  // Regressions (review of PR #15, visual pass): a small side-aligned response card, empty gaps on welcome/review/done.
  await test('Response card: a centred scene leads, then a large title and readable words, closed by a short line or the reference', async () => {
    const p = await mk(); await open(p); await act(p, 'wf-start');
    for (const mood of MOODS) {
      await act(p, 'wf-mood', mood);
      const r = await p.evaluate(() => { const c = document.querySelector('.wf-resp'), cs = e => getComputedStyle(e), h = c.querySelector('h3'), b = c.querySelector('h3 + p'), a = c.querySelector('.wf-art').getBoundingClientRect(), cr = c.getBoundingClientRect();
        return { title: parseFloat(cs(h).fontSize), weight: +cs(h).fontWeight, body: parseFloat(cs(b).fontSize), lh: parseFloat(cs(b).lineHeight) / parseFloat(cs(b).fontSize), align: [cs(h).textAlign, cs(b).textAlign],
          artW: a.width, artMid: Math.abs((a.left + a.right) / 2 - (cr.left + cr.right) / 2), artTop: a.top - cr.top, titleBelowArt: h.getBoundingClientRect().top >= a.bottom - 1, close: !!c.querySelector('.wf-tag, .wf-ref') }; });
      ok(r.title >= 22 && r.weight >= 700, `${mood}: title ${r.title}px / ${r.weight}`); ok(r.body >= 16 && r.lh >= 1.8, `${mood}: words ${r.body}px, line height ${r.lh.toFixed(2)}`);
      eq(r.align, ['center', 'center'], mood + ': centred'); ok(r.artW >= 120 && r.artMid < 2 && r.artTop < 30 && r.titleBelowArt, `${mood}: a ${r.artW}px picture centred above the title`); ok(r.close, mood + ': a closing line or the reference');
    }
    eq(p.errs, []); await p.ctx.close(); });

  await test('Welcome, review and done use the screen: no empty gap above the buttons on tall phones or on desktop; done is centred and recalls the answers', async () => {
    for (const vp of [{ width: 390, height: 844 }, { width: 412, height: 915 }, { width: 1280, height: 800 }]) {
      const p = await mk({ viewport: vp }); await open(p); const tag = `${vp.width}x${vp.height}`;
      const gap = () => p.evaluate(() => { const sc = document.querySelector('.wf-scroll'), last = [...sc.querySelector('.wf-body').children].pop(), s = sc.getBoundingClientRect();
        return Math.round(s.bottom - parseFloat(getComputedStyle(sc).paddingBottom) - last.getBoundingClientRect().bottom); });
      const g1 = await gap();
      await act(p, 'wf-start'); await act(p, 'wf-mood', 'calm'); await act(p, 'wf-next-step'); await act(p, 'wf-moment', 'family'); await act(p, 'wf-next-step'); await act(p, 'wf-next', 'rest'); await act(p, 'wf-next-step');
      const g2 = await gap(); await act(p, 'wf-save'); eq(await step(p), 'done');
      const d = await p.evaluate(() => { const sc = document.querySelector('.wf-scroll').getBoundingClientRect(), k = [...document.querySelector('.wf-done').children];
        return { above: Math.round(k[0].getBoundingClientRect().top - sc.top), below: Math.round(sc.bottom - k[k.length - 1].getBoundingClientRect().bottom), kept: [...document.querySelectorAll('.wf-kept li')].map(li => li.lastElementChild.textContent.trim()) }; });
      ok(g1 <= 24, `${tag} welcome: ${g1}px empty above the buttons`); ok(g2 <= 24, `${tag} review: ${g2}px empty above the buttons`);
      ok(Math.abs(d.above - d.below) <= 48, `${tag} done centred: ${d.above}px above, ${d.below}px below`); eq(d.kept, ['إحساس اليوم: هادي', 'لحظة من يومك: وقت مع أهلي', 'خطوتك لبكرة: أرتاح شوية'], tag + ' done recalls all three answers');
      eq(p.errs, []); await p.ctx.close();
    }
  });

  await test('Small phones (320 x 568, 360 x 640): every step keeps its buttons on screen, the response comes into view, nothing is wider than the screen', async () => {
    for (const vp of [{ width: 320, height: 568 }, { width: 360, height: 640 }]) {
      const p = await mk({ viewport: vp }); await open(p); const tag = `${vp.width}x${vp.height}`;
      const check = async name => { await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => 0))));
        const r = await p.evaluate(() => { const vh = innerHeight, vw = innerWidth, f = [...document.querySelectorAll('.wf-foot .wf-btn')].map(b => b.getBoundingClientRect());
          const wide = [...document.querySelectorAll('.sheet.wf *')].filter(e => (!e.closest('svg') || e.tagName === 'svg')).filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > vw + 1 || b.left < -1); }).map(e => e.tagName + '.' + (e.getAttribute('class') || ''));
          return { foot: f.length > 0 && f.every(b => b.bottom <= vh + 0.5 && b.top >= 0 && b.height >= 44), wide: wide.slice(0, 3) }; });
        ok(r.foot, `${tag} ${name}: the buttons are on screen`); eq(r.wide, [], `${tag} ${name}: nothing wider than the screen`); };
      await check('welcome'); await act(p, 'wf-start'); await check('mood');
      await act(p, 'wf-mood', 'hard'); await settle(p, 400);
      ok(await p.evaluate(() => { const sc = document.querySelector('.wf-scroll').getBoundingClientRect(), h = document.querySelector('.wf-resp h3').getBoundingClientRect(); return h.top >= sc.top - 1 && h.bottom <= sc.bottom + 1; }), tag + ': the response title is in view after choosing');
      await check('response'); await act(p, 'wf-next-step'); await check('moment'); await act(p, 'wf-next-step'); await check('intention'); await act(p, 'wf-next-step'); await check('review'); await act(p, 'wf-save'); await check('done');
      eq(p.errs, []); await p.ctx.close();
    }
  });

  await browser.close(); srv.server.close(); bad.server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
