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
    eq([...used].sort(), ['accumulate', 'annotate', 'beforeAfter', 'causeEffect', 'choose', 'dialogue', 'flow', 'scene'], 'every pattern is shown, including the illustrated scene and the spelling choice');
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

  const s = summary(); console.log(`\nlearn-visuals: ${s.pass} pass, ${s.fail} fail`); process.exit(s.fail ? 1 : 0);
})();
