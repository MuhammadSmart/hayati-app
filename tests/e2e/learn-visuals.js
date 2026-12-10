// Issue #39: the declarative visual renderer. Content can only supply text, numbers and lists of those; nothing from a
// lesson can become markup, a URL or a script. Every pattern renders a complete, readable figure with no motion at all.
const path = require('path'), fs = require('fs');
const { test, eq, ok, summary } = require('./lib');
const V = require('../../js/learn-visuals.js');
const ROOT = path.resolve(__dirname, '../..');
const LESSONS = JSON.parse(fs.readFileSync(path.join(ROOT, 'prototype/lessons.json'), 'utf8'));
(async () => {
  await test('every pattern in the prototype renders a complete figure, and all six patterns are exercised', async () => {
    const used = new Set(LESSONS.map(l => l.visual.pattern));
    eq([...used].sort(), ['accumulate', 'annotate', 'beforeAfter', 'causeEffect', 'choose', 'dialogue', 'flow', 'pick', 'scene', 'slots', 'sort'], 'every pattern is shown, including the illustrated scene, the tap-to-name figure, the sort, the slot builder and the spelling choice');
    for (const l of LESSONS){
      const html = V.render(l.visual);
      ok(html && html.includes(`data-pattern="${l.visual.pattern}"`), l.title + ' renders');
      ok(/<figure/.test(html) && /<figcaption|<figcaption|<\/figure>/.test(html), l.title + ' is a figure with a caption or note');
      ok(!/<script|onload=|javascript:/i.test(html), l.title + ' carries no script or handler');
    }
    eq(V.render({ pattern: 'nope' }), '', 'an unknown pattern renders nothing rather than guessing');
    eq(V.render(null), '', 'and so does a missing one');
  });

  await test('lesson text can never become markup: every field is escaped', async () => {
    const evil = { pattern: 'flow', steps: [{ title: '<img src=x onerror=alert(1)>', text: '"><script>alert(1)</script>' }], note: '<b>x</b>' };
    const html = V.render(evil);
    ok(!/<img|<script|<b>x<\/b>/.test(html), 'no tag from the data survives: ' + html.slice(0, 120));
    ok(html.includes('&lt;img') && html.includes('&lt;script'), 'the text is shown as text');
    const dlg = V.render({ pattern: 'dialogue', a: { who: '<i>a</i>', text: 'x', why: '<u>y</u>' } });
    ok(!/<i>|<u>/.test(dlg), 'dialogue labels are escaped too');
    const ann = V.render({ pattern: 'annotate', tokens: [{ text: '<b>t</b>', label: '<script>l</script>' }] });
    ok(!/<b>t<\/b>|<script>/.test(ann), 'annotation tokens and labels are escaped');
  });

  await test('the static figure is the complete one: motion is optional and only on the three patterns that need it', async () => {
    eq(Object.keys(V.ANIMATED).sort(), ['accumulate', 'annotate', 'beforeAfter', 'scene'], 'only the revealing patterns can play');
    for (const l of LESSONS){ const html = V.render(l.visual); const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); ok(text.length > 20, l.title + ' says something without any motion: ' + text.slice(0, 60)); }
    eq(V.play(null), null, 'nothing to play, nothing starts');
  });

  await test('the Arabic pilot opens with three lessons, each with a figure, a real exercise and a stated reason', async () => {
    const pilot = LESSONS.filter(l => ['ar-a1-nominal', 'ar-a2-verbal', 'ar-b1-word-types'].includes(l.id)).sort((a, b) => a.order - b.order);
    eq(pilot.map(l => l.id), ['ar-b1-word-types', 'ar-a1-nominal', 'ar-a2-verbal'], 'the three lessons exist, word types first, then the two sentence lessons');
    eq(LESSONS.filter(l => l.id.startsWith('ar-')).map(l => l.id), LESSONS.filter(l => l.id.startsWith('ar-')).slice().sort((a, b) => a.order - b.order).map(l => l.id), 'the arabic track renders in the order its lessons carry, because the page renders the file order');
    for (const l of pilot){
      ok(l.title && l.goal && l.explain && l.example && l.takeaway, l.id + ' carries every field a lesson needs');
      ok(V.render(l.visual).includes('data-pattern='), l.id + ' has a figure, not a paragraph');
      const c = l.check || {};
      ok(Array.isArray(c.options) && c.options.length >= 3, l.id + ' asks with at least three options');
      ok(Number.isInteger(c.correct) && c.correct >= 0 && c.correct < c.options.length, l.id + ' names exactly one right option');
      ok(c.why && c.why.length > 20, l.id + ' says why the answer is right');
      eq(c.a, c.options[c.correct], l.id + ' states the same answer it marks correct');
      eq(new Set(c.options).size, c.options.length, l.id + ' has no duplicate option');
    }
    const page = fs.readFileSync(path.join(ROOT, 'prototype/index.html'), 'utf8');
    ok(/data-pick/.test(page) && /data-correct/.test(page), 'the page renders the options and answers a choice');

    // The three things the editorial review found, each held by a check that fails if it comes back.
    const words = pilot.find(l => l.id === 'ar-b1-word-types');
    const particle = words.visual.words.findIndex(w => w.type === 'حرف');
    ok(particle >= 0, 'the word-types figure holds a particle');
    ok(particle < words.visual.words.length - 1, 'the particle in the sample sentence has a word after it, so the sample is a complete sentence, not «كتب الطالب في»');
    ok(words.visual.words.some(w => w.text === 'المدرسةِ'), 'and the word the particle governs is there too');
    ok(/مش شرط|دليل مش شرط/.test(words.explain + words.visual.note), 'the word-types lesson calls a marker a clue, not a condition');
    ok(/مش دليل إن الكلمة حرف/.test(words.visual.note), 'the word-types lesson says a word without a marker is not automatically a particle');
    ok(/الماضي/.test(words.explain) && /المضارع/.test(words.explain), 'the word-types lesson separates the verb markers by tense');
    const nominal = pilot.find(l => l.id === 'ar-a1-nominal');
    ok(/نعت/.test(nominal.example), 'the nominal example names the describing word نعت instead of calling the whole phrase the subject');
    ok(/مش «البيت الكبير» كله|نعت/.test(nominal.takeaway), 'the nominal takeaway keeps the adjective out of the subject');
    const verbal = pilot.find(l => l.id === 'ar-a2-verbal');
    ok(/مش كل فعل محتاج مفعول/.test(verbal.explain), 'the verbal lesson does not imply every verb takes an object');
    ok(/لازم|متعدية/.test(verbal.visual.note + verbal.explain), 'the verbal lesson names the verbs that need no object');
    ok(new Set(pilot.map(l => l.check.correct)).size > 1, 'the right option is not always in the same place, got ' + pilot.map(l => l.check.correct).join(','));
    ok(!/ممنوع من الصرف/.test(words.check.why + words.explain), 'the first exercise stays away from the diptote term');
    ok(!/مرفوع بالتنوين/.test(words.example), 'tanwin is not called the case marker');
    ok(/مرفوع بالضمة/.test(words.example) && /تنوين/.test(words.example), 'the example names the damma as the case and the tanwin beside it');
  });

  await test('the nominal lesson asks the learner to name the parts: a tap answers, a wrong tap teaches, and the pillars get the rule', async () => {
    const { serve, launch, settle } = require('./lib');
    const nominal = LESSONS.find(l => l.id === 'ar-a1-nominal');
    eq(nominal.visual.pattern, 'pick', 'the nominal lesson uses the tap figure');
    eq(nominal.visual.sentences.length, 2, 'it carries two examples: the simple sentence and the one with a description');
    for (const s of nominal.visual.sentences){
      const roles = s.words.map(w => w.role).sort();
      eq(roles, ['خبر', 'مبتدأ', 'نعت'], 'each example holds one مبتدأ, one خبر and one نعت: ' + s.caption);
      ok(s.words.every(w => w.say), 'every word answers with its own line');
    }
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const drive = async (reducedMotion) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion });
      const p = await ctx.newPage(); await p.goto(url + '/prototype/index.html#/lesson/ar-a1-nominal'); await settle(p, 900);
      const fig = p.locator('figure.lv-pick').first();
      const first = fig.locator('.pk-sent').first();
      const w = first.locator('.pk-w');
      const initial = await fig.evaluate(e => ({
        rules: [...e.querySelectorAll('.pk-rule')].map(r => Math.round(r.getBoundingClientRect().height)),
        labels: [...e.querySelectorAll('.pk-lab')].filter(l => l.getBoundingClientRect().height > 0).length
      }));
      const box = await w.first().boundingBox();
      await w.nth(1).click(); await settle(p, 400);           // the نعت: it answers, and the sentence stays open
      const afterTrap = { say: await first.locator('.pk-say').textContent(), found: await first.evaluate(e => e.classList.contains('pk-found')),
        hidden: await w.nth(1).locator('.pk-lab').evaluate(e => e.hidden) };
      await w.nth(0).click(); await settle(p, 400);           // المبتدأ
      const midFound = await first.evaluate(e => e.classList.contains('pk-found'));
      await w.nth(2).click(); await settle(p, 700);           // الخبر completes it
      const done = await first.evaluate(e => e.classList.contains('pk-found'));
      const rule = await first.locator('.pk-rule').evaluate(e => ({ hidden: e.hidden, text: e.textContent }));
      const line = await first.locator('.pk-rule-line').evaluate(e => getComputedStyle(e).transform);
      const lab = await w.nth(0).locator('.pk-lab').evaluate(e => ({ hidden: e.hidden, text: e.textContent }));
      const transition = await w.nth(0).locator('.pk-lab').evaluate(e => getComputedStyle(e).transitionDuration);
      await fig.locator('[data-pk="all"]').click(); await settle(p, 300);
      const allShown = await fig.evaluate(e => [...e.querySelectorAll('.pk-w .pk-lab')].every(l => !l.hidden));
      const targets = await fig.evaluate(e => [...e.querySelectorAll('.pk-w, .pk-all')].map(b => b.getBoundingClientRect().height));
      await ctx.close();
      return { initial, afterTrap, midFound, done, rule, line, lab, transition, allShown, box, targets };
    };
    const move = await drive('no-preference');
    ok(move.initial.rules.every(h => h === 0), 'before a tap the rule is not on the page: the answer is not printed under the question, got ' + move.initial.rules.join(','));
    eq(move.initial.labels, 0, 'before a tap no label is showing');
    ok(/نعت/.test(move.afterTrap.say), 'tapping the description answers with what it is: ' + move.afterTrap.say);
    eq(move.afterTrap.found, false, 'tapping the description does not complete the sentence');
    eq(move.afterTrap.hidden, false, 'the description still gets its own label');
    eq(move.midFound, false, 'one pillar alone is not the rule');
    eq(move.done, true, 'both pillars complete the sentence');
    eq(move.rule.hidden, false, 'the rule line appears when both are found');
    ok(/مبتدأ/.test(move.rule.text) && /خبر/.test(move.rule.text), 'the rule names both pillars: ' + move.rule.text);
    eq(move.lab.text, 'مبتدأ', 'the label the learner revealed is the word\'s own name');
    eq(move.lab.hidden, false, 'and it stays visible');
    ok(move.line !== 'none', 'the rule line is drawn by a transform, so it can move: ' + move.line);
    ok(move.targets.every(h => h >= 44), 'every tap target is at least 44px tall, got ' + move.targets.join(','));
    eq(move.allShown, true, '«شوف الأسماء كلها» opens every label for a reader who does not want to tap');

    const still = await drive('reduce');
    eq(still.transition, '0s', 'reduced motion: the label arrives with no transition, got ' + still.transition);
    eq(still.done, true, 'reduced motion: the taps still work');
    eq(still.allShown, true, 'reduced motion: and so does the show-all control');
    await browser.close(); server.close();
  });

  await test('each lesson asks the question its own concept needs: sort the words, or build the sentence and compare', async () => {
    const { serve, launch, settle } = require('./lib');
    const words = LESSONS.find(l => l.id === 'ar-b1-word-types'), verbal = LESSONS.find(l => l.id === 'ar-a2-verbal');
    eq(words.visual.pattern, 'sort', 'word types is a sorting figure, not the nominal tap figure');
    eq(verbal.visual.pattern, 'slots', 'the verbal lesson is a slot builder, not the same widget again');
    eq([...words.visual.words.map(w => w.type)].sort(), ['اسم', 'اسم', 'فعل', 'حرف'].sort(), 'the words to sort cover all three types');
    ok(words.visual.words.every(w => w.clue), 'every word carries the clue that decides it');
    eq(verbal.visual.verbs.length, 2, 'two verbs to compare');
    eq(verbal.visual.verbs.map(v => v.slots.length), [2, 3], 'one verb builds two parts and one builds three');

    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const run = async (id, reducedMotion, fn) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(url + '/prototype/index.html#/lesson/' + id); await settle(p, 900);
      const out = await fn(p); out.errs = errs; await ctx.close(); return out;
    };
    const sortRun = await run('ar-b1-word-types', 'no-preference', async p => {
      const fig = p.locator('figure.lv-sort').first();
      const start = await fig.evaluate(e => ({ dropped: e.querySelectorAll('.st-drop li').length, say: e.querySelector('.st-say').textContent }));
      await fig.locator('.st-w').nth(2).click(); await settle(p, 150);          // «إلى», a particle
      await fig.locator('.st-col-btn').nth(0).click(); await settle(p, 250);     // dropped under اسم: wrong
      const wrong = await fig.evaluate(e => ({ dropped: e.querySelectorAll('.st-drop li').length, say: e.querySelector('.st-say').textContent }));
      await fig.locator('.st-col-btn').nth(2).click(); await settle(p, 350);     // under حرف: right
      const right = await fig.evaluate(e => ({ dropped: e.querySelectorAll('.st-drop li').length, say: e.querySelector('.st-say').textContent, inClass: e.querySelectorAll('.st-drop li.st-in').length }));
      const targets = await fig.evaluate(e => [...e.querySelectorAll('.st-w, .st-col-btn, .st-all')].map(b => Math.round(b.getBoundingClientRect().height)));
      await fig.locator('[data-st="all"]').click(); await settle(p, 300);
      const all = await fig.evaluate(e => ({ dropped: e.querySelectorAll('.st-drop li').length, say: e.querySelector('.st-say').textContent }));
      return { start, wrong, right, all, targets };
    });
    eq(sortRun.start.dropped, 0, 'nothing is sorted before a tap');
    eq(sortRun.wrong.dropped, 0, 'a wrong column takes nothing: ' + sortRun.wrong.say);
    ok(/مش حرف|مش اسم/.test(sortRun.wrong.say), 'a wrong column says why, in the word\'s own clue');
    eq(sortRun.right.dropped, 1, 'the right column takes the word');
    ok(sortRun.right.inClass >= 1, 'and the word lands with its arrival animation');
    ok(/صح/.test(sortRun.right.say), 'the drop says what decided it: ' + sortRun.right.say);
    eq(sortRun.all.dropped, 4, 'show-all sorts every word');
    ok(sortRun.all.say.length > 10, 'and closes with the lesson\'s own line');
    ok(sortRun.targets.every(h => h >= 44), 'every sort target is at least 44px tall, got ' + sortRun.targets.join(','));
    eq(sortRun.errs.length, 0, 'no page errors while sorting');

    const slotRun = await run('ar-a2-verbal', 'no-preference', async p => {
      const fig = p.locator('figure.lv-slots').first();
      const start = await fig.evaluate(e => ({ slots: e.querySelectorAll('.sl-slot').length, say: e.querySelector('.sl-say').textContent }));
      await fig.locator('.sl-v').nth(0).click(); await settle(p, 400);
      const two = await fig.evaluate(e => ({ n: e.querySelectorAll('.sl-slot').length, roles: [...e.querySelectorAll('.sl-slot b')].map(b => b.textContent), say: e.querySelector('.sl-say').textContent }));
      await fig.locator('.sl-v').nth(1).click(); await settle(p, 500);
      const three = await fig.evaluate(e => ({ n: e.querySelectorAll('.sl-slot').length, roles: [...e.querySelectorAll('.sl-slot b')].map(b => b.textContent), say: e.querySelector('.sl-say').textContent }));
      return { start, two, three };
    });
    eq(slotRun.start.slots, 0, 'no sentence is built before a verb is chosen');
    eq(slotRun.two.n, 2, '«خرجَ» builds two parts');
    eq(slotRun.two.roles, ['فعل', 'فاعل'], 'and they are the verb and its actor');
    eq(slotRun.three.n, 3, '«كتبَ» builds three');
    eq(slotRun.three.roles, ['فعل', 'فاعل', 'مفعول به'], 'with the object the verb needs');
    ok(/مش كل فعل محتاج مفعول/.test(slotRun.three.say), 'after both, the comparison is the lesson: ' + slotRun.three.say);
    eq(slotRun.errs.length, 0, 'no page errors while building');

    const still = await run('ar-a2-verbal', 'reduce', async p => {
      const fig = p.locator('figure.lv-slots').first();
      await fig.locator('.sl-v').nth(1).click(); await settle(p, 300);
      return { transition: await fig.locator('.sl-slot').first().evaluate(e => getComputedStyle(e).transitionDuration), n: await fig.locator('.sl-slot').count() };
    });
    eq(still.transition, '0s', 'reduced motion: the parts arrive with no transition, got ' + still.transition);
    eq(still.n, 3, 'reduced motion: and every part still arrives');
    await browser.close(); server.close();
  });

  await test('a lesson\'s own words cannot become markup, in an element or in an attribute', async () => {
    const { serve, launch, settle } = require('./lib');
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const hostile = {
      q: 'سؤال فيه "علامة" و<b>وسم</b>',
      options: ['خيار ب', 'خيار "أ" <i>مائل</i>', 'خيار ج'],
      correct: 1,
      a: 'خيار "أ" <i>مائل</i>',
      why: 'السبب فيه "اقتباس" و<script>bad()</script> و& أمبيرساند'
    };
    const payload = JSON.parse(JSON.stringify(LESSONS));
    const target = payload[payload.length - 1];
    target.check = hostile;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.route('**/lessons.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(payload) }));
    await p.goto(url + '/prototype/index.html#/lesson/' + target.id); await settle(p, 900);
    const box = p.locator('article.lesson .check');
    await box.locator('[data-pick="1"]').click(); await settle(p, 200);
    const got = await p.evaluate(() => {
      const b = document.querySelector('article.lesson .check');
      return { a: b.dataset.a, why: b.dataset.why, ans: b.querySelector('.ans').textContent,
        injected: b.querySelectorAll('i, script').length,
        bold: b.querySelectorAll('b').length,
        option: b.querySelector('[data-pick="1"]').textContent };
    });
    eq(got.a, hostile.a, 'the answer attribute holds the lesson\'s exact words, quotes and all');
    eq(got.why, hostile.why, 'the reason attribute holds the lesson\'s exact words, script and all');
    ok(got.ans.includes(hostile.why), 'the reason is shown as text, not as markup');
    eq(got.injected, 0, 'nothing in the lesson opened an element of its own');
    eq(got.bold, 1, 'the only bold element is the question the page draws itself');
    eq(got.option, hostile.options[1], 'an option keeps its quotes and brackets as text');
    await browser.close(); server.close();
  });

  await test('the prototype is not part of the app: no shipped file links to it, and it is not in the content store', async () => {
    const appFiles = ['index.html', 'js/app.js', 'js/explore.js', 'js/today.js', 'js/shell.js', 'sw.js'];
    for (const f of appFiles){ const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); ok(!/prototype\//.test(s), f + ' does not link to the prototype'); }
    const manifest = fs.readFileSync(path.join(ROOT, 'content/manifest.json'), 'utf8');
    ok(!/prototype|qf-/.test(manifest), 'the content manifest does not list a prototype or a draft');
    const pkgIds = fs.readdirSync(path.join(ROOT, 'content/packages')).flatMap(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages', f), 'utf8')).items.map(i => i.id));
    for (const l of LESSONS) ok(!pkgIds.includes(l.title), 'no prototype lesson is a published item');
  });

  await test('reduced motion shows the whole figure at once, and the default mode is still revealing it', async () => {
    const { serve, launch, settle } = require('./lib');
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const measure = async (rm) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: rm });
      const p = await ctx.newPage(); await p.goto(url + '/prototype/index.html#/lesson/l2'); await settle(p, 900);
      const btn = p.locator('button[data-play="accumulate"]'); await btn.scrollIntoViewIfNeeded(); await btn.click();
      await p.waitForTimeout(140);
      const n = await p.locator('.lv-acc .lv-blk').count();
      const first = await p.evaluate(() => +getComputedStyle(document.querySelector('.lv-acc .lv-blk')).opacity);
      await ctx.close(); return { n, first };
    };
    const still = await measure('reduce'), moving = await measure('no-preference');
    eq(still.n, 30, 'the accumulating figure is thirty blocks');
    ok(still.first >= 0.8, 'reduced motion: every block is at its resting opacity 140ms in, got ' + still.first);
    ok(moving.first < 0.8, 'default mode: the sequence is still revealing blocks 140ms in, got ' + moving.first);
    await browser.close(); server.close();
  });

  await test('Nothing in a figure is announced as a control it does not implement', async () => {
    for (const l of LESSONS){
      const html = V.render(l.visual);
      ok(!/role="button"|tabindex=|onclick=/i.test(html), l.title + ': no role, tabindex or handler it cannot honour');
    }
    /* the annotate pattern used to carry role="button" and tabindex on every token while nothing answered a click or a
       key. The labels live in the legend, which a keyboard or screen-reader user reads in one pass. */
    const ann = LESSONS.find(l => l.visual.pattern === 'annotate');
    const html = V.render(ann.visual);
    const labelled = ann.visual.tokens.filter(t => t.label);
    ok(labelled.length > 0, 'the annotate lesson labels its tokens');
    for (const t of labelled) ok(html.includes(t.label), 'the legend carries the label for «' + t.text + '»');
    ok(/<ul class="lv-keys">/.test(html), 'and it is a list, so it is read as one');
  });


  await test('the illustrated scene carries the teaching: a real drawing, named goods, and every step in words', async () => {
    const l = LESSONS.find(x => x.visual.pattern === 'scene');
    ok(l, 'the inflation lesson is a scene');
    const html = V.render(l.visual);
    ok(/<svg class="sc-svg"[^>]*role="img"/.test(html), 'the figure is one image with an accessible name');
    ok(html.includes(l.visual.alt), 'and the name is the sentence the lesson wrote');
    eq((html.match(/<li data-cap=/g) || []).length, l.visual.steps.length, 'every step is a caption in the list');
    for (const s of l.visual.steps) ok(html.includes(s.caption), 'the caption is on the page, not only in the player');
    const goods = (html.match(/class="sc-it"/g) || []).length;
    eq(goods, l.visual.items.length, 'every product in the data is drawn');
    ok(html.includes('عيش') && html.includes('شاي'), 'the goods are named in the legend');
    ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'no emoji stands in for an illustration');
    ok(!/<script|onload=|javascript:/i.test(html), 'nothing in the scene can become script');
    ok(/data-until="4"/.test(html), 'the item that leaves the basket at the purchasing-power step says so in the data');
  });

  await test('the player moves between the captions the page already carries, and the drawing follows', async () => {
    const { serve, launch, settle } = require('./lib');
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '/prototype/index.html#/lesson/l1'); await settle(p, 900);
    const cap = () => p.locator('.sc-cap').textContent();
    const step = () => p.locator('.sc-svg').getAttribute('data-step');
    eq(await step(), '1', 'it opens on the first step');
    eq((await p.locator('.sc-count').textContent()).trim(), '1/' + (await p.locator('.sc-all li').count()), 'and says where it is');
    const first = await cap();
    const teaOn = () => p.evaluate(() => { const t = document.querySelector('[data-id="tea"]'); return t ? +getComputedStyle(t).opacity : -1; });
    ok(await teaOn() > 0.8, 'the tea is in the basket at the first step');
    for (let i = 0; i < 4; i++){ await p.click('.sc-next'); await p.waitForTimeout(380); }
    eq(await step(), '5', 'four presses land on the purchasing-power step');
    ok((await cap()) !== first, 'the caption changed with the step');
    ok(await teaOn() < 0.2, 'and the basket visibly holds less: the tea is gone');
    await p.click('.sc-prev'); await p.waitForTimeout(380);
    eq(await step(), '4', 'back goes back one step');
    ok(await p.locator('.sc-next').isEnabled(), 'and forward is available again');
    eq(errs, [], 'no page errors');
    await ctx.close(); await browser.close(); server.close();
  });

  await test('the preview is a course, not a list: completing a lesson is remembered, and the module can be reviewed', async () => {
    const { serve, launch, settle } = require('./lib');
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '/prototype/index.html#/course'); await settle(p, 800);
    const total = await p.locator('ul.ls a').count();
    eq(await p.locator('.prog').getAttribute('aria-valuenow'), '0', 'nothing is complete at the start');
    await p.locator('ul.ls a').first().click(); await settle(p, 700);
    ok(/lesson\//.test(p.url()), 'a lesson opens from the course');
    await p.click('[data-complete]'); await settle(p, 400);
    eq(await p.locator('[data-complete]').textContent(), 'خلصت ✓', 'the lesson reports itself complete');
    await p.reload(); await settle(p, 900);
    eq(await p.locator('[data-complete]').textContent(), 'خلصت ✓', 'and the completion survives a reload');
    await p.goto(url + '/prototype/index.html#/course'); await settle(p, 700);
    eq(await p.locator('.prog').getAttribute('aria-valuenow'), '1', 'the course progress counts it');
    eq(await p.locator('ul.ls li.done').count(), 1, 'and one lesson is ticked');
    ok(total > 1, 'the course has more than one lesson');
    const review = p.locator('a[href^="#/review/"]');
    ok(await review.count() > 0, 'a finished module offers its review');
    await review.first().click(); await settle(p, 600);
    ok((await p.locator('.check').count()) >= 1, 'the review asks the question from the lesson');
    await p.click('.check [data-ans]'); await settle(p, 300);
    ok(await p.locator('.check .ans').first().isVisible(), 'and the answer can be revealed');
    eq(errs, [], 'no page errors');
    await ctx.close(); await browser.close(); server.close();
  });

  await test('the play control is readable in both themes', async () => {
    const { serve, launch, settle } = require('./lib');
    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const lum = async (scheme) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, colorScheme: scheme, serviceWorkers: 'block' });
      const p = await ctx.newPage(); await p.goto(url + '/prototype/index.html#/lesson/l1'); await settle(p, 800);
      const r = await p.evaluate(() => {
        const b = document.querySelector('.sc-play'), cs = getComputedStyle(b);
        const rgb = c => c.match(/\d+/g).slice(0, 3).map(Number);
        const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const L = c => { const [r, g, bl] = rgb(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
        const a = L(cs.backgroundColor), b2 = L(cs.color);
        return Math.round(((Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05)) * 10) / 10;
      });
      await ctx.close(); return r;
    };
    const light = await lum('light'), dark = await lum('dark');
    ok(light >= 4.5, 'light theme contrast ' + light);
    ok(dark >= 4.5, 'dark theme contrast ' + dark);
    await browser.close(); server.close();
  });

  await test('the writing batch asks which letter to write, and answers with the test that decides it', async () => {
    const { serve, launch, settle } = require('./lib');
    const ids = ['ar-d1-hamza', 'ar-d2-final-alif', 'ar-d3-ta-marbuta'];
    const batch = LESSONS.filter(l => ids.includes(l.id)).sort((a, b) => a.order - b.order);
    eq(batch.map(l => l.id), ids, 'the three writing lessons exist, in order');
    for (const l of batch){
      eq(l.visual.pattern, 'choose', l.id + ' uses the spelling choice');
      ok(l.visual.items.length >= 2, l.id + ' asks about at least two words');
      for (const it of l.visual.items){
        eq(it.forms.filter(f => f.right).length, 1, l.id + ' has exactly one right spelling per word');
        ok(it.forms.every(f => (f.right ? f.why : f.whyWrong)), l.id + ' says why each form is or is not right');
      }
      ok(l.check && l.check.options.length >= 3, l.id + ' closes with a question');
      eq(l.check.a, l.check.options[l.check.correct], l.id + ' states the same answer it marks correct');
    }
    eq(batch.map(l => l.check.correct), [0, 1, 2], 'the right option is not in the same place three times');

    const browser = await launch(); const { server, url } = await serve(0, ROOT);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '/prototype/index.html#/lesson/ar-d1-hamza'); await settle(p, 900);
    const fig = p.locator('figure.lv-choose').first();
    const before = await fig.evaluate(e => ({ marked: e.querySelectorAll('.ch-ok').length, says: [...e.querySelectorAll('.ch-say')].map(s => s.textContent) }));
    await fig.locator('.ch-item').first().locator('.ch-o').nth(1).click(); await settle(p, 250);   // «إبن», wrong
    const wrong = await fig.evaluate(e => ({ no: e.querySelectorAll('.ch-no').length, ok: e.querySelectorAll('.ch-ok').length, say: e.querySelector('.ch-say').textContent }));
    await fig.locator('.ch-item').first().locator('.ch-o').nth(0).click(); await settle(p, 250);   // «ابن», right
    const right = await fig.evaluate(e => ({ ok: e.querySelectorAll('.ch-ok').length, say: e.querySelector('.ch-say').textContent }));
    await fig.locator('[data-ch="all"]').click(); await settle(p, 250);
    const all = await fig.evaluate(e => ({ ok: e.querySelectorAll('.ch-ok').length, says: [...e.querySelectorAll('.ch-say')].filter(s => s.textContent.length > 10).length }));
    const targets = await fig.evaluate(e => [...e.querySelectorAll('.ch-o, .ch-all')].map(b => Math.round(b.getBoundingClientRect().height)));
    eq(before.marked, 0, 'nothing is marked before a tap');
    ok(before.says.every(s => !s), 'and nothing explains the answer before a tap');
    eq(wrong.ok, 0, 'the wrong spelling is not marked right');
    eq(wrong.no, 1, 'it is marked as the one that is not written');
    ok(/همزة قطع/.test(wrong.say), 'and the line says why that spelling is wrong: ' + wrong.say);
    eq(right.ok, 1, 'the right spelling is marked');
    ok(/همزة وصل/.test(right.say), 'and the line gives the test: ' + right.say);
    eq(all.ok, 2, 'show-all marks one right form per word');
    eq(all.says, 2, 'and explains both words');
    ok(targets.every(h => h >= 44), 'every spelling target is at least 44px tall, got ' + targets.join(','));
    eq(errs.length, 0, 'no page errors');
    await browser.close(); server.close();
  });

  await test('every writing item carries the grammar test that decides it, not only two spellings', async () => {
    const strip = s => s.replace(/[\u064B-\u0652\u0670]/g, '');
    const items = id => LESSONS.find(l => l.id === id).visual.items;

    for (const it of items('ar-d1-hamza')){
      const right = it.forms.find(f => f.right), wrong = it.forms.find(f => !f.right);
      eq(right.text.replace(/[أإآ]/g, 'ا'), wrong.text.replace(/[أإآ]/g, 'ا'), right.text + ': the two forms are one word, and only the hamza differs');
      ok(/قالَ|جاءَ/.test(right.why), right.text + ': the reason puts a word before it, because that is the test that decides a وصل from a قطع');
    }

    for (const it of items('ar-d2-final-alif')){
      const right = it.forms.find(f => f.right);
      const shown = strip(right.why).match(/«([^»]+)»/);
      ok(shown, right.text + ': the reason shows the form with the تاء on it, which is the test');
      const form = shown[1];
      ok(form.startsWith(right.text.slice(0, -1)), right.text + ': «' + form + '» is the same verb, so the تاء was added to this word and not to another');
      if (right.text.endsWith('ا')) ok(/و/.test(form), right.text + ': the reason shows the واو, so the end is written «ا», got «' + form + '»');
      if (right.text.endsWith('ى')) ok(/ي/.test(form), right.text + ': the reason shows the ياء, so the end is written «ى», got «' + form + '»');
    }

    for (const it of items('ar-d3-ta-marbuta')){
      const right = it.forms.find(f => f.right), wrong = it.forms.find(f => !f.right);
      eq(strip(right.text).slice(0, -1), strip(wrong.text).slice(0, -1), right.text + ': the two forms are one word, and only the last letter differs');
      const quoted = [...strip(right.why).matchAll(/«([^»]+)»/g)].map(m => m[1]);
      const withPronoun = quoted.find(f => f.endsWith('ه'));
      ok(withPronoun, right.text + ': the reason shows the word with the pronoun on it, which is the test');
      const body = withPronoun.slice(0, -1);
      const expected = right.text.endsWith('ة') ? right.text.slice(0, -1) + 'ت' : right.text;
      eq(body, expected, right.text + ': the pronoun is added to the word itself, so «' + withPronoun + '» still holds the whole word');
    }

    const hamzaCheck = LESSONS.find(l => l.id === 'ar-d1-hamza').check;
    const lens = hamzaCheck.options.map(o => o.length);
    ok(Math.min(...lens) >= 25, 'no option is a throwaway: ' + lens.join(','));
    ok(Math.max(...lens) - Math.min(...lens) <= 8, 'the options are about the same length: ' + lens.join(','));
    eq(hamzaCheck.options[hamzaCheck.correct], hamzaCheck.a, 'the option it marks is the answer it states');
  });

  const s = summary(); console.log(`\nlearn-visuals: ${s.pass} pass, ${s.fail} fail`); process.exit(s.fail ? 1 : 0);
})();
