// Sharing from Explore: the ayah, the clip, the quiz and the fact (#91).
//
// One mechanism: the same shareText() the pause cards use, so the fallback chain (Web Share, clipboard, wa.me) is not
// written twice. Each type builds its own text. The ayah is the point of its share, so its text travels with the link; the
// clip carries only what the owner approved; the quiz carries no answer until the person has answered it themselves; the
// fact carries the text and the source line the card already shows. Nothing claims the sender watched or read anything.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (lang) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    /* the language has to be in place before the app boots: setting it and then changing only the hash is a
       same-document navigation, so the app never re-reads it */
    if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); } catch (e) {} }, lang);
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#explore'); await settle(p, 1600); return p; };

  await test('The ayah share carries the ayah, its reference and a link that opens that ayah', async () => {
    const p = await open();
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    const t = await p.evaluate(() => exShareText({ id: 'x', type: 'ayah', s: 2, a: 255, b: 255 }));
    ok(t.startsWith('﴿') && t.includes('﴾'), 'the ayah is not wrapped in the Quranic brackets: ' + t.slice(0, 40));
    ok(/البقرة/.test(t), 'the surah is not named in the shared text');
    ok(/٢٥٥/.test(t), 'the ayah number is not in the shared text');
    ok(t.includes('#mushaf/2/255'), 'the link does not open the ayah: ' + t);
    ok(!/التفسير/.test(t), 'the tafsir is in the share, which would bury the ayah');
    eq(p.errs, []); await p.ctx.close(); });

  await test('In English the ayah reference is written in English', async () => {
    const p = await open('en');
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    const t = await p.evaluate(() => exShareText({ id: 'x', type: 'ayah', s: 2, a: 255, b: 255 }));
    ok(/Al-Baqarah 2:255/.test(t), 'the English reference is missing: ' + t);
    eq(p.errs, []); await p.ctx.close(); });

  await test('The clip share carries the title, who it is by, the duration and the way back, and claims nothing', async () => {
    const p = await open();
    const t = await p.evaluate(() => exShareText({ id: 'vid-abcdefghijk', type: 'video', title: 'كيف تحفظ القرآن', estimatedDuration: 420, video: { channel: 'د. أحمد', youtube: 'abcdefghijk' } }));
    ok(t.includes('كيف تحفظ القرآن'), 'the approved title is missing: ' + t);
    ok(t.includes('د. أحمد'), 'the speaker is missing from the clip share');
    ok(/\d+ د/.test(t), 'the duration is missing from the clip share: ' + t);
    ok(t.includes('#item/vid-abcdefghijk'), 'the link back to the clip is missing: ' + t);
    ok(!/اتفرجت|شاهدت|I watched|I saw/i.test(t), 'the share claims the sender watched it: ' + t);
    eq(p.errs, []); await p.ctx.close(); });

  await test('The quiz share carries the question and its options, and no answer until it has been answered here', async () => {
    const p = await open();
    const before = await p.evaluate(() => exShareText({ id: 'q1', type: 'quiz', quiz: { q: 'كم عدد الصلوات؟', options: ['ثلاث', 'خمس', 'سبع'], answer: 1, explain: 'خمس صلوات في اليوم.' } }));
    ok(before.includes('كم عدد الصلوات؟'), 'the question is missing: ' + before);
    ok(before.includes('خمس') && before.includes('سبع'), 'the options are missing from the quiz share');
    ok(!/الإجابة:/.test(before) && !/خمس صلوات في اليوم/.test(before), 'the quiz share spoils the answer: ' + before);
    ok(before.includes('#item/q1'), 'the link back to the question is missing: ' + before);
    const after = await p.evaluate(() => { state.exAns['q1'] = 1; return exShareText({ id: 'q1', type: 'quiz', quiz: { q: 'كم عدد الصلوات؟', options: ['ثلاث', 'خمس', 'سبع'], answer: 1, explain: 'خمس صلوات في اليوم.' } }); });
    ok(/الإجابة: خمس/.test(after), 'an answered question does not carry its answer: ' + after);
    ok(/خمس صلوات في اليوم/.test(after), 'the explanation an answered question shows is not carried');
    eq(p.errs, []); await p.ctx.close(); });

  /* #102: the card shows «المصدر: ...» for a quiz the same way it does for a fact, so the share carries it too, and a quiz
     that has no source adds no empty label */
  await test('#102: the quiz share carries the source line its card carries, and nothing when there is none', async () => {
    const p = await open();
    const withSrc = await p.evaluate(() => exShareText({ id: 'q3', type: 'quiz', source: 'صحيح البخاري', quiz: { q: 'كم عدد الصلوات؟', options: ['ثلاث', 'خمس'], answer: 1 } }));
    ok(/المصدر: صحيح البخاري/.test(withSrc), 'the source line is missing from the quiz share: ' + withSrc);
    const noSrc = await p.evaluate(() => exShareText({ id: 'q4', type: 'quiz', quiz: { q: 'كم عدد الصلوات؟', options: ['ثلاث', 'خمس'], answer: 1 } }));
    ok(!/المصدر/.test(noSrc), 'a quiz with no source grew an empty label: ' + noSrc);
    eq(p.errs, []); await p.ctx.close(); });

  await test('A hadith share carries the hadith, its book and its number, and a dhikr share its category', async () => {
    const p = await open();
    await p.evaluate(() => { need("hadith"); need("adhkar"); });
    await p.waitForFunction(() => !!(DATA.hadith && DATA.adhkar), null, { timeout: 15000 });
    const h = await p.evaluate(() => { const it = islamicById('isl-hadith-1'); return { t: exShareText(it), src: it.source, txt: it.t }; });
    ok(h.t.includes(h.txt), 'the hadith text travels with the share');
    ok(/رياض الصالحين \(١\)/.test(h.t), 'its number is in the share: ' + h.t.slice(-80));
    ok(/متفق عليه|رواه/.test(h.t), 'its reference (who narrated it) is in the share: ' + h.t.slice(-80));
    ok(h.t.includes('#item/isl-hadith-1'), 'and the link back to it');
    ok(!/اتفرجت|شاهدت|I watched/i.test(h.t), 'the share claims nothing about the sender');
    const d = await p.evaluate(() => { const it = islamicById('isl-dhikr-0-0'); return { t: exShareText(it), c: it.c }; });
    ok(d.t.includes(d.c) && d.t.includes('#item/isl-dhikr-0-0'), 'a dhikr carries its category and its link: ' + d.t.slice(-90));
    eq(p.errs, []); await p.ctx.close(); });

  await test('A question generated from the corpus shares its options and its source, and no answer until it is answered', async () => {
    const p = await open();
    await p.evaluate(() => { need("quran"); need("hadith"); });
    await p.waitForFunction(() => !!(DATA.quran && DATA.hadith), null, { timeout: 20000 });
    const r = await p.evaluate(() => {
      const w = islWhich(2, 255), b = islHadithComplete(DATA.hadith.h.filter(x => qWords(x[2]).length >= 10)[0][0]);
      const before = exShareText(w), ans = w.quiz.options[w.quiz.answer];
      state.exAns[w.id] = 0; const after = exShareText(w);
      return { before, ans, after, book: exShareText(b), bookTxt: String(b.quiz.q || "").slice(0, 40), bookSource: b.source };
    });
    ok(r.before.includes(r.ans) === false || r.before.indexOf("الإجابة") === -1, 'the answer is not spoiled before it is answered');
    ok(/المصدر: /.test(r.before), 'the source line is on the share: ' + r.before.slice(-120));
    ok(r.after.includes("الإجابة: " + r.ans), 'once answered here, the answer travels with it: ' + r.after.slice(-140));
    ok(r.book.includes(r.bookTxt), 'a hadith question carries the hadith it asks about');
    ok(r.book.includes(r.bookSource), 'and its source');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The fact share carries the text as the card shows it and the source line it already carries', async () => {
    const p = await open();
    const t = await p.evaluate(() => exShareText({ id: 'f1', type: 'fact', title: 'النوم والذاكرة', body: 'النوم العميق يثبّت ما تعلمته.', source: 'Nature Reviews' }));
    ok(t.includes('النوم العميق يثبّت ما تعلمته.'), 'the fact text is missing: ' + t);
    ok(/المصدر: Nature Reviews/.test(t), 'the source line is missing from the fact share: ' + t);
    ok(t.includes('#item/f1'), 'the link back to the fact is missing: ' + t);
    ok(!/اكتشف|مذهل|Discover|Amazing/i.test(t), 'the share adds framing the item does not carry: ' + t);
    eq(p.errs, []); await p.ctx.close(); });

  await test('In English the words around the item follow the language', async () => {
    const p = await open('en');
    const f = await p.evaluate(() => exShareText({ id: 'f1', type: 'fact', title: 'Sleep', body: 'Deep sleep consolidates what you learned.', source: 'Nature Reviews' }));
    ok(/Source: Nature Reviews/.test(f), 'the English source label is missing: ' + f);
    const q = await p.evaluate(() => { state.exAns['q2'] = 0; return exShareText({ id: 'q2', type: 'quiz', quiz: { q: 'How many prayers?', options: ['Three', 'Five'], answer: 1 } }); });
    ok(/Answer: Five/.test(q), 'the English answer label is missing: ' + q);
    eq(p.errs, []); await p.ctx.close(); });

  await test('All four surfaces carry a share control in the card action row, each with its own label and a 44px target', async () => {
    const p = await open();
    await p.evaluate(() => need("quran"));
    await p.waitForFunction(() => !!DATA.quran, null, { timeout: 15000 });
    /* every card goes through the same exCard() and the same action row, so each surface is drawn from the item shape the
       app itself builds for it and measured where a person would tap it */
    const seen = await p.evaluate(() => {
      const items = {
        ayah: { id: 'sh-ayah', type: 'ayah', category: 'quran', language: 'ar', title: 'آية', summary: '', estimatedDuration: 60, s: 2, a: 255, b: 255 },
        video: { id: 'sh-video', type: 'video', category: 'video', language: 'ar', title: 'مقطع للتجربة', summary: '', estimatedDuration: 300,
          video: { youtube: 'zzzzzzzzzzz', channel: 'د. أحمد', speaker: 'x', topic: 'x', reviewStatus: 'approved' } },
        quiz: { id: 'sh-quiz', type: 'quiz', category: 'general', language: 'ar', title: 'سؤال', summary: '', estimatedDuration: 60,
          quiz: { q: 'كم عدد الصلوات؟', options: ['ثلاث', 'خمس', 'سبع'], answer: 1 } },
        fact: { id: 'sh-fact', type: 'fact', category: 'general', language: 'ar', title: 'معلومة', summary: '', estimatedDuration: 60, body: 'نص المعلومة.', source: 'Nature' },
      };
      const out = {};
      const holder = document.createElement('div'); document.body.appendChild(holder);
      for (const [type, it] of Object.entries(items)){
        holder.innerHTML = exCard(it);
        const b = holder.querySelector('[data-act="ex-share"]');
        if (!b){ out[type] = null; continue; }
        const r = b.getBoundingClientRect();
        out[type] = { label: b.getAttribute('aria-label'), w: r.width, h: r.height, primary: b.classList.contains('primary'), inActs: !!b.closest('.ex-acts') };
      }
      holder.remove();
      return out;
    });
    for (const type of ['ayah', 'video', 'quiz', 'fact']){
      ok(seen[type], 'the ' + type + ' card has no share control');
      ok(seen[type].inActs, 'the ' + type + ' share is not in the card action row, so its placement is not the same as the others');
      ok(seen[type].label && seen[type].label.length > 3, 'the ' + type + ' share control has no accessible label');
      ok(seen[type].w >= 44 || seen[type].h >= 44, 'the ' + type + ' share control is under the 44px target: ' + seen[type].w + 'x' + seen[type].h);
      ok(!seen[type].primary, 'the share is the primary action of the ' + type + ' card');
    }
    eq(p.errs, []); await p.ctx.close(); });

  await test('With no share sheet, the text goes to the clipboard unchanged', async () => {
    const p = await open();
    const got = await p.evaluate(async () => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      window.__copied = null;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
      await shareText('نص للتجربة #mushaf/2/255');
      return window.__copied;
    });
    eq(got, 'نص للتجربة #mushaf/2/255', 'the clipboard did not receive the share text');
    eq(p.errs, []); await p.ctx.close(); });

  await test('With no share sheet and a blocked clipboard, the text still leaves through wa.me', async () => {
    const p = await open();
    const got = await p.evaluate(async () => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) }, configurable: true });
      window.__opened = null; window.open = u => { window.__opened = u; return null; };
      await shareText('آية ٢:٢٥٥ #mushaf/2/255');
      return window.__opened;
    });
    ok(got && got.startsWith('https://wa.me/?text='), 'wa.me was not opened as the last fallback: ' + got);
    ok(decodeURIComponent(got.split('=')[1]).includes('#mushaf/2/255'), 'the wa.me link does not carry the share text');
    eq(p.errs, []); await p.ctx.close(); });

  server.close(); await browser.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`);
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
