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
    eq([...used].sort(), ['accumulate', 'annotate', 'beforeAfter', 'causeEffect', 'dialogue', 'flow'], 'the six patterns are all shown');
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
    eq(Object.keys(V.ANIMATED).sort(), ['accumulate', 'annotate', 'beforeAfter'], 'only the three revealing patterns can play');
    for (const l of LESSONS){ const html = V.render(l.visual); const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); ok(text.length > 20, l.title + ' says something without any motion: ' + text.slice(0, 60)); }
    eq(V.play(null), null, 'nothing to play, nothing starts');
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
      const p = await ctx.newPage(); await p.goto(url + '/prototype/index.html'); await settle(p, 900);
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

  const s = summary(); console.log(`\nlearn-visuals: ${s.pass} pass, ${s.fail} fail`); process.exit(s.fail ? 1 : 0);
})();
