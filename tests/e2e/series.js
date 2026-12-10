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

  await test('engine: a series shows on the owner naming its scholar, and never in a set, Today or a search', async () => {
    const A = S.published(1), P = S.pending(2);
    ok(E.isContentPublishable(A, { mode: 'direct' }), 'an approved series opens from its own page');
    ok(!E.isContentPublishable(A, { mode: 'discover' }), 'and is never offered in automatic discovery');
    ok(!E.isContentPublishable(P, { mode: 'direct' }) && !E.isContentPublishable(P, { mode: 'discover' }), 'a pending series never shows, not even from a link');
    const noBy = S.published(4); noBy.series.authorization.by = ''; ok(!E.isContentPublishable(noBy, { mode: 'direct' }), 'an authorization without the owner named is refused');
    const noDate = S.published(5); noDate.series.authorization.at = null; ok(!E.isContentPublishable(noDate, { mode: 'direct' }), 'an authorization without a date is refused');
    const noWords = S.published(9); noWords.series.authorization.words = []; ok(!E.isContentPublishable(noWords, { mode: 'direct' }), 'an authorization without his own words is refused');
    const noAuth = S.published(10); noAuth.series.authorization = null; ok(!E.isContentPublishable(noAuth, { mode: 'direct' }), 'a series with no authorization at all is refused');
    const noLessons = S.published(6); noLessons.series.lessons = []; noLessons.series.lessonCount = 0; ok(!E.isContentPublishable(noLessons, { mode: 'direct' }), 'a series without lessons is refused');
    const embed = S.published(7); embed.series.lessons[0].watchUrl = 'https://www.youtube.com/embed/x'; ok(!E.isContentPublishable(embed, { mode: 'direct' }), 'a lesson that is not a link to the channel page is refused');
    const badTrack = S.published(8); badTrack.series.track = 'aqidah'; ok(!E.isContentPublishable(badTrack, { mode: 'direct' }), 'a track outside the policy is refused');
    /* the owner's hard rule (2026-12-10): the app carries only 1-to-10-minute videos, so a series lesson may not be longer */
    const long = S.published(11); long.series.lessons[0].seconds = 601; long.series.totalSeconds = long.series.lessons.reduce((n, l) => n + l.seconds, 0); long.estimatedDuration = long.series.totalSeconds;
    ok(!E.isContentPublishable(long, { mode: 'direct' }), 'a lesson longer than 10 minutes is refused');
  });

  await test('the page is reachable from Learn, and with nothing that fits the length rule it says so', async () => {
    const p = await mk({ route: 'learn' });
    eq(await p.locator('a[href="#deen-series"]').count(), 1, 'Learn carries one door to أساسيات المسلم');
    await p.click('a[href="#deen-series"]'); await settle(p, 1500);
    eq(p.url().endsWith('#deen-series'), true, 'the door opens the catalogue');
    const txt = await p.locator('main').innerText();
    ok(/مفيش سلاسل هنا لسه|No series here yet/.test(txt), 'an empty catalogue says there is nothing here yet, it does not invent a series');
    eq(await p.locator('.series-card').count(), 0, 'no series card');
    ok(!/مكتملة|Complete\b|متحقق|verified|مراجع|review/i.test(txt), 'and claims nothing about review or completeness');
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
    ok(!/مكتملة|Complete\b/.test(txt), 'the page claims no completeness anywhere');
    /* the tracks follow the policy order, so pick the card by its title rather than by position */
    const card = p.locator('.series-card', { hasText: A.title });
    await card.locator('summary').click(); await settle(p, 500);
    const links = card.locator('.series-lessons a');
    eq(await links.count(), 4, 'every lesson is listed');
    ok(/اللستة مرقّمة/.test(await card.innerText()), 'the card shows the note about the list itself');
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

  console.log(summary());
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
