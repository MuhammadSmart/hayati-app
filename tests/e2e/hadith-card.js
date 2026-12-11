// #93, shape 3: the hadith card. Owner decisions, 2026-12-11: the videos tab and the #watch queue stay video-only; the
// hadith card stays where hadith already shows (Quran & hadith, Islam, For you) and not in Knowledge, so nothing repeats
// (his pick 2026-12-11, after «معرفة بس»: «Take it out of Knowledge»). Text, source and grading exactly
// as hadith.json carries them, with no invented text, no paraphrase and no grading the row lacks. No separate narrator
// line: the hadith's own text already opens with it.
//
// What these tests hold down:
//   - content/shapes/hadith-card.json: its worked example is row 1 of hadith.json, field for field, and its fields are the
//     schema's fields; its review record names who, when and what, and stays pending until a person fills it;
//   - no hadith shows twice: the Knowledge list takes none, the Islam tab keeps them, the #watch queue holds clips only;
//   - the card shows the row's reference string unchanged, no autoplay, and every action and menu item at 44px or more,
//     in light and dark.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROOT = path.resolve(__dirname, '../..');
const SHAPE = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/shapes/hadith-card.json'), 'utf8'));
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/schemas/hadith-card.schema.json'), 'utf8'));
const H = JSON.parse(fs.readFileSync(path.join(ROOT, 'hadith.json'), 'utf8')).h;

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: opts.dark ? 'dark' : 'light' });
    await ctx.clock.setFixedTime(new Date('2026-12-05T13:10:00Z'));
    const d = populated('2026-12-05'); d.settings.explore = { interests: ['islam', 'science', 'general'] };
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#explore'); await settle(p, 1400);
    await p.evaluate(() => { need("quran"); need("hadith"); need("adhkar"); });
    await p.waitForFunction(() => !!(DATA.quran && DATA.hadith && DATA.adhkar), null, { timeout: 20000 });
    await settle(p, 300);
    return p;
  };

  await test('the shape record: its example is row 1 of hadith.json, its fields are the schema\'s, its review is pending', async () => {
    const ex = SHAPE.example, row = H[0];
    eq([ex.n, ex.book, ex.text, ex.ref], row, 'the worked example is the dataset row, unchanged');
    eq(ex.id, 'isl-hadith-' + row[0]);
    eq(Object.keys(SCHEMA.properties).sort(), Object.keys(ex).filter(k => k !== 'rendered').sort(), 'the example carries exactly the schema\'s fields');
    ok(SCHEMA.required.every(k => ex[k] !== undefined), 'every required field is present');
    ok(SHAPE.spec.beats.length >= 4 && SHAPE.spec.beats.every(b => b.onScreen && b.source), 'every beat says what is on screen and where it comes from');
    const rv = SHAPE.review;
    ok(['reviewStatus', 'reviewedBy', 'reviewedAt', 'humanChecks', 'automatedCheck'].every(k => k in rv), 'the review record says who, when and what');
    ok(rv.reviewStatus !== 'approved' || (rv.reviewedBy && rv.reviewedAt), 'approved only with a named reviewer and a date');
    ok(rv.automatedCheck.by && rv.automatedCheck.at && rv.automatedCheck.what.length, 'the automated check names itself, its date and what it checked');
  });

  await test('no hadith shows twice: the Knowledge list takes none, and the #watch queue stays clips only', async () => {
    const p = await mk();
    const r = await p.evaluate(() => { const k = exTabPool('knowledge'); return { islam: k.filter(it => it.category === 'islam').map(it => it.type), vids: k.filter(it => it.type === 'video').length, isl: exTabPool('islam').filter(it => it.type === 'hadith').length, watch: watchIds().filter(id => !/^vid-/.test(id)) }; });
    eq(r.islam, [], 'no hadith or other religious item in Knowledge'); eq(r.vids, 0, 'and no clip');
    ok(r.isl > 0, 'the hadith card stays in the Islam tab: ' + r.isl);
    eq(r.watch, [], 'the reel queue holds clips only');
    eq(p.errs, []); await p.ctx.close(); });

  for (const dark of [false, true]) await test(`the card in ${dark ? 'dark' : 'light'}: the text, the row's reference unchanged, 44px actions and menu items, nothing plays`, async () => {
    const p = await mk({ dark });
    await p.evaluate(() => { state.exTab = 'islam'; state.exShow = 'isl-hadith-1'; render(); }); await settle(p, 400);
    const r = await p.evaluate(() => { const c = document.querySelector('#ex-isl-hadith-1');
      return c && { text: c.querySelector('.fc-hadith').textContent, ref: c.querySelector('.fc-ref').textContent,
        acts: [...c.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().height)), media: c.querySelectorAll('iframe,video,audio').length,
        ink: getComputedStyle(c.querySelector('.fc-hadith')).color, bg: getComputedStyle(c).backgroundColor }; });
    ok(r, 'the card renders');
    eq(r.text, SHAPE.example.rendered.text); eq(r.ref, SHAPE.example.rendered.source, 'the reference string exactly as the row carries it');
    ok(r.acts.length && r.acts.every(h => h >= 44), 'every action is at least 44px: ' + r.acts.join(','));
    eq(r.media, 0, 'no player on the card');
    ok(r.ink !== r.bg, 'text and card differ in colour');
    /* the menu items are only laid out once the menu is open, so open it and measure them rather than reading a style:
       «أقل من النوع ده» is an .ex-mi, not an .ex-a, which is why the button-only check above missed it */
    await p.click('#ex-isl-hadith-1 [data-act="ex-menu"]'); await settle(p, 400);
    const menu = await p.evaluate(() => { const c = document.querySelector('#ex-isl-hadith-1');
      return { open: !!c.querySelector('.ex-menu'), items: [...c.querySelectorAll('.ex-mi')].map(b => ({ t: b.textContent.trim().slice(0, 24), h: Math.round(b.getBoundingClientRect().height) })) }; });
    ok(menu.open, 'the card menu opens');
    ok(menu.items.length >= 5, 'the menu holds its items: ' + menu.items.length);
    ok(menu.items.every(i => i.h >= 44), 'every menu item is at least 44px: ' + menu.items.map(i => i.t + ' ' + i.h).join(' | '));
    eq(p.errs, []); await p.ctx.close(); });

  summary();
  await browser.close(); server.close();
})();
