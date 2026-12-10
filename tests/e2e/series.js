// Issue #36, Phase B: the curated catalogue of complete ordered lecture series (أساسيات المسلم).
// What it holds to: nothing appears before the owner approved that exact series, nothing plays inside the app (every
// lesson is an external link), the completeness label is the one the source earns, and the editorial boundary is
// refused at the build. Synthetic data only (tests/fixtures/series.js).
const path = require('path');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const S = require('../fixtures/series');
const E = require('../../js/explore-engine.js');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date('2026-12-10T13:10:00Z'));
    const d = populated('2026-12-10'); d.settings.explore = Object.assign({}, d.settings.explore, { interests: ['islam', 'personal', 'general', 'video'] });
    await ctx.addInitScript(x => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    if (opts.items) await S.serveSeries(p, opts.items);
    await p.goto(url + '#' + (opts.route || 'deen-series')); await settle(p, opts.wait || 2200); return p;
  };

  await test('engine: a series shows only after the owner approved that exact series, and never in a set, Today or a search', async () => {
    const A = S.published(1), P = S.pending(2);
    ok(E.isContentPublishable(A, { mode: 'direct' }), 'an approved series opens from its own page');
    ok(!E.isContentPublishable(A, { mode: 'discover' }), 'and is never offered in automatic discovery');
    ok(!E.isContentPublishable(P, { mode: 'direct' }) && !E.isContentPublishable(P, { mode: 'discover' }), 'a pending series never shows, not even from a link');
    for (const k of S.CHECKS){ const it = S.published(3); it.series.ownerApproval.checks[k] = false; ok(!E.isContentPublishable(it, { mode: 'direct' }), `owner approval without ${k} is refused`); }
    const noBy = S.published(4); noBy.series.ownerApproval.by = ''; ok(!E.isContentPublishable(noBy, { mode: 'direct' }), 'an approval without the owner named is refused');
    const noDate = S.published(5); noDate.series.ownerApproval.at = null; ok(!E.isContentPublishable(noDate, { mode: 'direct' }), 'an approval without a date is refused');
    const noLessons = S.published(6); noLessons.series.lessons = []; noLessons.series.lessonCount = 0; ok(!E.isContentPublishable(noLessons, { mode: 'direct' }), 'a series without lessons is refused');
    const embed = S.published(7); embed.series.lessons[0].watchUrl = 'https://www.youtube.com/embed/x'; ok(!E.isContentPublishable(embed, { mode: 'direct' }), 'a lesson that is not a link to the channel page is refused');
    const badTrack = S.published(8); badTrack.series.track = 'aqidah'; ok(!E.isContentPublishable(badTrack, { mode: 'direct' }), 'a track outside the policy is refused');
  });

  await test('the page is reachable from Learn and tells the truth when no series is approved yet', async () => {
    const p = await mk({ route: 'learn' });
    eq(await p.locator('a[href="#deen-series"]').count(), 1, 'Learn carries one door to أساسيات المسلم');
    await p.click('a[href="#deen-series"]'); await settle(p, 1500);
    eq(p.url().endsWith('#deen-series'), true, 'the door opens the catalogue');
    const txt = await p.locator('main').innerText();
    ok(/السلاسل لسه تحت المراجعة|still under review/.test(txt), 'an empty catalogue says the series are still under review, it does not invent one');
    ok(/مفيش سلسلة بتظهر هنا قبل|No series appears here before/.test(txt), 'and says plainly that nothing shows before the owner approves it');
    ok(!/سلسلة تجريبية|series-test/.test(txt), 'no unapproved title leaks into the page');
    eq(await p.locator('.series-card').count(), 0, 'no series card');
    eq(await p.locator('main iframe').count(), 0, 'and no player of any kind');
    eq(p.errs.length, 0, 'no page errors: ' + p.errs.join(' | '));
  });

  await test('an approved series is listed under its track, in order, as external links, and never leaks into a set', async () => {
    const A = S.published(11, { track: 'character', title: 'سلسلة الغضب التجريبية', count: 4 });
    const B = S.published(12, { track: 'quran', completeness: 'ongoing', title: 'سلسلة القرآن التجريبية', count: 2 });
    const P = S.pending(13, { title: 'سلسلة لسه ما اتراجعتش' });
    const p = await mk({ items: [A, B, P] });
    eq(await p.locator('.series-card').count(), 2, 'only the two approved series are listed');
    const txt = await p.locator('main').innerText();
    ok(!/لسه ما اتراجعتش/.test(txt), 'the pending one is not on the page');
    ok(/القلب والسلوك/.test(txt) && /القرآن/.test(txt), 'each series sits under its own track');
    ok(/مكتملة|Complete/.test(txt) && /مستمرة|Ongoing/.test(txt), 'the completeness label is the one the source earns');
    /* the tracks follow the policy order, so pick the card by its title rather than by position */
    const card = p.locator('.series-card', { hasText: A.title });
    await card.locator('summary').click(); await settle(p, 500);
    const links = card.locator('.series-lessons a');
    eq(await links.count(), 4, 'every lesson is listed');
    const order = await card.locator('.series-lessons a').evaluateAll(as => as.map(a => a.getAttribute('href')));
    eq(order, A.series.lessons.map(l => l.watchUrl), 'in the order the source published them');
    for (const i of [0, 1, 2, 3]){
      const l = links.nth(i);
      eq(await l.getAttribute('target'), '_blank', 'a lesson opens outside the app');
      eq(await l.getAttribute('rel'), 'noopener noreferrer', 'and cannot reach back into it');
    }
    eq(await p.locator('main iframe').count(), 0, 'nothing is embedded: no player on the page');
    /* the same item in a set, in Today and in search: a series is a catalogue the person opens by hand */
    const seen = await p.evaluate(id => ({ inItems: CONTENT.items.some(x => x.id === id), all: exAll().some(x => x.id === id),
      set: HayatiExplore.collection(CONTENT.items, exProfile(), { minutes: 0, seed: 3 }).some(x => x.id === id) }), A.id);
    eq(seen.inItems, false, 'a series is not part of the discovery pool');
    eq(seen.all, false, 'exAll does not offer it');
    eq(seen.set, false, 'a set cannot pick it');
    ok(await p.evaluate(id => !!exGet(id), A.id), 'but its own page can read it (that is how the catalogue lists it)');
    await p.evaluate(t => { state.exQ = t; render(); }, 'السلسلة');
    await settle(p, 400);
    eq(await p.locator(`[data-id="${A.id}"]`).count(), 0, 'search does not return it');
    eq(p.errs.length, 0, 'no page errors: ' + p.errs.join(' | '));
  });

  await test('English interface, narrow phone, and the count/duration lines stay honest', async () => {
    const A = S.published(21, { count: 3, title: 'A test series' });
    const p = await mk({ items: [A], w: 320 });
    await p.evaluate(() => { state.settings.lang = 'en'; render(); });
    await settle(p, 600);
    const txt = await p.locator('main').innerText();
    ok(/Islamic foundations/.test(txt), 'the English heading');
    ok(/3 lessons/.test(txt), 'the lesson count is shown, in English');
    ok(/about \d+ min/.test(txt), 'and the length it can vouch for');
    const wide = await p.evaluate(() => { const m = document.querySelector('main'); return { sw: m.scrollWidth, cw: m.clientWidth }; });
    ok(wide.sw <= wide.cw + 2, `no sideways scroll at 320 px (${wide.sw} > ${wide.cw})`);
    eq(p.errs.length, 0, 'no page errors: ' + p.errs.join(' | '));
  });

  await test('the review page the owner uses lists the candidates with their lessons and refuses a half approval', async () => {
    const p = await mk({ route: '' , wait: 800 });
    await p.goto(url + 'tools/review/series.html'); await settle(p, 1200);
    const txt = await p.locator('body').innerText();
    ok(/مراجعة السلاسل/.test(txt), 'the page opens');
    ok(/مفيش درس اتشاف|الموافقة هنا/.test(txt), 'and says the approval is course level, with no lesson watched');
    ok((await p.locator('section[data-id]').count()) >= 1, 'it lists the candidates from content/review/series.json');
    const first = p.locator('section[data-id]').first();
    await first.locator('[data-act=approve]').click(); await settle(p, 300);
    let msg = null; p.once('dialog', async d => { msg = d.message(); await d.dismiss(); });
    await first.locator('[data-act=approve]').click(); await p.waitForTimeout(300);
    ok(msg && /اسم المراجِع|الملاحظة|الشروط/.test(msg), 'approval without a reviewer and the checks is refused in the page: ' + msg);
    const pending = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('hayati-series-review') || '{"d":{}}').d).length);
    eq(pending, 0, 'and nothing is recorded');
    const hrefs = await p.locator('section[data-id] a[target=_blank]').evaluateAll(as => as.map(a => a.getAttribute('rel')));
    ok(hrefs.length > 0 && hrefs.every(r => r === 'noopener'), 'every lesson link on the review page opens safely');
  });

  console.log(summary());
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
