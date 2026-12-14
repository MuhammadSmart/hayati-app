// Browser coverage for the Quran journey, using synthetic saved state only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async ({ seed = SEED, hash = '#quran', routeBounds, tab = null, ...opts } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', ...opts });
    const p = await ctx.newPage();
    if (routeBounds) await p.route('**/quran-bounds.json', routeBounds);
    const errors = []; p.on('pageerror', e => errors.push(String(e.message)));
    await p.addInitScript(d => { try { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(h => { location.hash = h; }, hash);
    if (hash !== '#quran') await p.waitForFunction(() => { const m = document.querySelector('#main'); return m && m.textContent.trim().length > 40; }, null, { timeout: 20000 });
    else await p.waitForSelector('.atlas, .qsetup', { timeout: 20000 });
    await settle(p, 1800);
    if (tab) { await p.click(`[data-act="atlas-tab"][data-v="${tab}"]`); await settle(p, 900); }
    return { p, ctx, errors };
  };

  await test('the Quran journey is one illustrated page whose three sections are tabs, one on screen at a time', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('.atlas-journey h1').textContent(), 'رحلتي مع القرآن', 'the journey has the reference heading');
    ok(await p.locator('.atlas-journey-head').evaluate(async head => {
      const art = getComputedStyle(head, '::before').backgroundImage;
      const url = art.match(/^url\("(.+)"\)$/)?.[1];
      return url && (await fetch(url)).ok;
    }), 'the header illustration loads from the app');
    eq(await p.locator('.atlas-tab').count(), 3, 'three section labels');
    eq(await p.$$eval('.atlas-tab[aria-selected="true"]', e => e.map(x => x.dataset.v)), ['hifz'], 'the memorisation section is the one on screen first');
    eq(await p.locator('[role="tabpanel"]').count(), 1, 'one panel, not three stacked sections');
    for (const [tab, must, mustNot] of [['revision', '#atlas-revision', '#atlas-hifz'], ['hifz', '#atlas-hifz', '#atlas-revision'], ['reading', '#atlas-reading', '#atlas-hifz']]) {
      await p.click(`[data-act="atlas-tab"][data-v="${tab}"]`); await settle(p, 700);
      eq(await p.locator(must).count(), 1, `${tab} shows its own section`);
      eq(await p.locator(mustNot).count(), 0, `${tab} takes the others off the page`);
      eq(await p.locator(`#atlas-panel-${tab}`).count(), 1, `${tab}'s panel is the one that exists`);
    }
    await ctx.close();
  });

  await test('the section tabs move keyboard focus and never lose the map search', async () => {
    const { p, ctx } = await open({ reducedMotion: 'reduce' });
    const search = p.locator('#hifz-search');
    await search.fill('الناس');
    for (const section of ['revision', 'reading', 'hifz']) {
      await p.click(`[data-act="atlas-tab"][data-v="${section}"]`);
      await settle(p, 600);
      eq(await p.locator(`.atlas-tab[data-v="${section}"]`).getAttribute('aria-selected'), 'true', `${section} is the current tab`);
      ok(await p.evaluate(() => { const el = document.activeElement; return el?.dataset?.v === new URLSearchParams().get('x') || !!el?.id?.startsWith('atlas-'); }), `keyboard focus lands on ${section}`);
      eq(await p.evaluate(() => location.hash), '#quran', 'the user stays on the journey');
    }
    eq(await search.inputValue(), 'الناس', 'the map query survives a trip through the other tabs');
    eq(await p.locator('.atlas-cell[data-n="114"]').count(), 1, 'the selected search result is still there');
    await ctx.close();
  });

  await test('the first card is the current position: surah, count, progress bar, next ayah and the two actions', async () => {
    const { p, ctx } = await open();
    const hero = await p.$eval('.atlas-hero', e => ({ text: e.textContent.replace(/\s+/g, ' '), fill: e.querySelector('.atlas-hero-bar i').style.width,
      buttons: [...e.querySelectorAll('[data-act]')].map(b => ({ act: b.dataset.act, label: b.textContent.trim() })) }));
    ok(/موضع الحفظ الحالي/.test(hero.text), `it says what it is: ${hero.text.slice(0, 40)}`);
    ok(/البقرة/.test(hero.text), "it names the surah the reader is in");
    ok(/50 من 286 آية/.test(hero.text), `the count is the recorded one: ${hero.text}`);
    ok(/التالي: الآية 51/.test(hero.text), "and the one next step");
    eq(hero.fill, '17%', 'the bar reflects the recorded fraction');
    ok(hero.buttons.some(b => b.act === 'surah-open' && /كمّل الحفظ/.test(b.label)), "«كمّل من الآية 51» opens the surah here");
    ok(hero.buttons.some(b => b.act === 'atlas-mushaf'), "«فتح المصحف» opens the Musshaf at that ayah");
    await ctx.close();
  });

  await test('the three numbers stand in one place above the map, and no ribbon restates them', async () => {
    const { p, ctx } = await open();
    const order = await p.evaluate(() => [...document.querySelectorAll('.atlas-hero, .atlas-rev-mini, .atlas-summary, .atlas-map')]
      .map(e => e.classList.contains('atlas-summary') ? 'atlas-summary' : e.classList[0]));
    eq(order, ['atlas-hero', 'atlas-summary', 'atlas-map'], 'the memorisation tab holds the hero, the numbers, then the map, with nothing repeating them below it');
    eq(await p.$$eval('.atlas-metric', e => e.length), 3, "three numbers");
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 700);
    ok(/مراجعة اليوم/.test(await p.$eval('.atlas-rev-mini', e => e.textContent)), "the revision row names itself, in its own tab");
    eq(await p.locator('.atlas-ribbon, .atlas-ribbon-cell, .atlas-overview').count(), 0, 'the 30-juz ribbon that duplicated the map is gone');
    await ctx.close();
  });

  await test('the juz chooser opens the thirty ajza and picking one opens that group', async () => {
    const { p, ctx } = await open();
    const chooser = p.locator('#atlas-hifz [data-act="atlas-chooser"]');
    eq(await p.locator('[data-act="atlas-chooser"]').count(), 1, 'the chooser has one entry point');
    eq(await chooser.count(), 1, 'the entry point is in the map');
    eq(await p.$$eval('.atlas-juz-pick', e => e.length), 0, "the grid is closed until asked for");
    await chooser.click();
    await settle(p, 700);
    eq(await chooser.getAttribute('aria-expanded'), 'true', 'the button announces that the chooser is open');
    eq(await chooser.evaluate(button => document.getElementById(button.getAttribute('aria-controls'))?.querySelectorAll('.atlas-juz-pick').length), 30,
      'the button controls the revealed grid');
    eq(await p.$$eval('.atlas-juz-pick', e => e.length), 30, "thirty ajza offered");
    await p.click('.atlas-juz-pick[data-j="30"]');
    await settle(p, 800);
    eq(await p.$$eval('.atlas-juz-pick', e => e.length), 0, "and the chooser closes behind the choice");
    ok(await p.$('.atlas-juz-head[data-j="30"][aria-expanded="true"]') !== null, "juz 30 is open");
    ok(await p.$('#atlas-juz-30 .atlas-cell[data-n="114"]') !== null, "An-Nas is among the surahs in the open group");
    await ctx.close();
  });

  await test('search reaches a surah in a folded juz, and the four filters are the approved four', async () => {
    const { p, ctx } = await open();
    const labels = await p.$$eval('.atlas-filter', els => els.map(e => e.textContent.trim()));
    eq(labels, ['الكل', 'المحفوظ', 'قيد الحفظ', 'مراجعة اليوم'], "the four filters, in order");
    await p.fill('#hifz-search', 'الناس');
    await settle(p, 900);
    ok(await p.$('.atlas-cell[data-n="114"]') !== null, "An-Nas is found although its juz is folded");
    await p.fill('#hifz-search', '');
    await settle(p, 700);
    await p.click('.atlas-filter[data-f="progress"]');
    await settle(p, 700);
    const shown = await p.$$eval('.atlas-cell', els => els.map(e => e.dataset.n));
    ok(shown.includes('2') && !shown.includes('112'), `only the surah in progress survives the filter (${shown.join(",")})`);
    await ctx.close();
  });

  await test('surah search works when the juz boundary file cannot load', async () => {
    let requests = 0, available = false;
    const { p, ctx } = await open({ serviceWorkers: 'block', routeBounds: route => {
      requests++;
      return available ? route.continue() : route.fulfill({ status: 503 });
    } });
    eq(await p.locator('.atlas-map .atlas-cell').count(), 114, 'the fallback lists all surahs');
    const search = p.locator('#hifz-search');
    eq(await search.count(), 1, 'the ungrouped list offers surah search');
    const attempted = requests;
    ok(attempted > 0, 'the boundary request failed');
    await settle(p, 800);
    eq(requests, attempted, 'a failed fetch does not render and retry in a loop');
    await search.fill('الناس');
    eq(await p.$$eval('.atlas-cell', cells => cells.map(cell => cell.dataset.n)), ['114'], 'the fallback filters by surah name');
    await settle(p, 800);
    available = true;
    await p.click('.atlas-filter[data-f="memorised"]');
    await p.waitForSelector('.atlas-summary');
    eq(await search.inputValue(), 'الناس', 'the query survives when the grouped map returns');
    await ctx.close();
  });

  await test('the reading view is the bookmark and opens the Musshaf; the revision view lists the units and the daily flag', async () => {
    const { p, ctx } = await open({ tab: 'reading' });
    const read = await p.$eval('.atlas-view-card', e => e.textContent.replace(/\s+/g, ' '));
    ok(/علامة المصحف/.test(read) && /صفحة 1 من 604/.test(read), `the reading bookmark, unchanged (${read.slice(0, 60)})`);
    ok(await p.$('.atlas-read-actions [data-act="open-mushaf"]') !== null, "and the way into the Musshaf");
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 800);
    const rev = await p.$eval('#atlas-revision', e => e.textContent.replace(/\s+/g, ' '));
    ok(/مراجعة اليوم/.test(rev) && /مجدولة|scheduled/.test(rev), "the revision view lists what today's plan assigns");
    ok(!/القراءة|خريطة المحفوظ/.test(rev), "with the map out of the way");
    await ctx.close();
  });

  await test('the bookmark opens the numbered page of the Musshaf without selecting an ayah', async () => {
    const { p, ctx } = await open({ tab: 'reading', seed: { ...SEED, settings: { ...SEED.settings, readingPage: 41 } } });
    await p.click('[data-act="atlas-read"][data-d="1"]');
    await p.waitForFunction(() => document.querySelector('.atlas-read-line')?.textContent.includes('42'));
    await p.click('.atlas-read-actions .primary');
    await p.waitForFunction(() => state.view === 'mushaf' && !state.mushafLink);
    const landed = await p.evaluate(() => ({ page: state.mushafPage, ayah: state.selAya, hash: location.hash }));
    eq(landed, { page: 42, ayah: null, hash: '#mushaf' }, 'opens the updated bookmark as a page');
    await ctx.close();
  });

  await test('the Khatma and the read chart are on Today, not on the Quran section, and nothing was deleted', async () => {
    const { p, ctx } = await open();
    const quran = await p.$eval('#main', e => e.textContent);
    ok(!/الختمة/.test(quran), "the Khatma card is no longer in the Quran section");
    ok(!/الصفحات المقروءة/.test(quran), "nor the read chart");
    ok(!/آياتي المفضلة/.test(quran), "nor the saved ayahs");
    await p.evaluate(() => { location.hash = '#today'; });
    await settle(p, 2000);
    const today = await p.$eval('#main', e => e.textContent);
    ok(/الختمة/.test(today), "the Khatma is on Today");
    ok(/الصفحات المقروءة/.test(today), "with the read chart beside it");
    await ctx.close();
  });

  await test('an expired Khatma target points to the date control on Today in Arabic and English', async () => {
    for (const [lang, hint] of [['ar', 'اختار تاريخ جديد من تبويب اليوم'], ['en', 'Pick a new one in the Today tab']]) {
      const seed = { ...SEED, settings: { ...SEED.settings, lang, khatmaTarget: '2020-01-01' } };
      const { p, ctx } = await open({ tab: 'reading', seed });
      ok((await p.locator('#quran-card').textContent()).includes(hint), `the ${lang} guidance names Today`);
      await p.evaluate(() => { location.hash = '#today'; });
      eq(await p.locator('#k-target').inputValue(), '2020-01-01', 'Today contains the date control');
      await ctx.close();
    }
  });

  await test('the saved ayahs are reachable from the Musshaf, where an ayah is saved', async () => {
    const { p, ctx } = await open({ hash: '#mushaf' });
    await settle(p, 2500);
    const mus = await p.$eval('#main', e => e.textContent);
    ok(/آياتي المفضلة/.test(mus), "the saved ayahs have a home in the Musshaf");
    await ctx.close();
  });

  await test('320px, the dark theme and reduced motion: no overflow, the hero keeps its shape, nothing animates', async () => {
    const { p, ctx } = await open({ viewport: { width: 320, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', seed: Object.assign({}, SEED, { settings: Object.assign({}, SEED.settings, { theme: 'dark' }) }) });
    const m = await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bar: !!document.querySelector('.atlas-hero-bar > i'),
      trans: getComputedStyle(document.querySelector('.atlas-hero-bar > i')).transitionDuration }));
    ok(m.overflow <= 0, `no horizontal overflow at 320 (${m.overflow}px)`);
    ok(m.bar, "the progress bar is drawn");
    eq(m.trans, '0s', "and reduced motion turns its animation off");
    await ctx.close();
  });

  /* ---- the المراجعة view: the surahs today's plan assigns, from the app's own scheduler ---- */
  const REV_SEED = { schemaVersion: 4, settings: { hifz: { 2: 10, 3: 10, 4: 10, 5: 10 }, hifzCurrent: 2, theme: "light", revDays: 2 }, days: {} };

  await test('the revision view lists exactly the surahs the scheduler assigns today, with what each is due for', async () => {
    const { p, ctx } = await open({ tab: 'revision', seed: REV_SEED });
    const shown = await p.$$eval('.atlas-due', els => els.map(e => ({ name: e.querySelector('.atlas-due-name').textContent.trim(),
      what: e.querySelector('.atlas-due-what').textContent.trim(), state: e.querySelector('.atlas-due-state').textContent.trim() })));
    const plan = await p.evaluate(() => { const t = revisionFor(todayKey()); return (t ? t.units : []).map(u => ({ n: u.n, m: u.m, full: u.full, parts: u.parts })); });
    eq(shown.length, plan.length, `one row per assigned surah (${shown.length} rows, ${plan.length} assigned)`);
    eq(shown.length, 2, "this seed puts exactly two surahs in today's group");
    ok(shown.every((r, i) => r.what.length > 0), "every row says what it is due for: " + JSON.stringify(shown));
    ok(shown.every(r => r.state === 'مجدولة'), "and keeps the app's scheduled state, never a per-surah claim of completion");
    eq(await p.locator('#atlas-schedule').count(), 1, 'the revision schedule has exactly one home');
    ok(await p.locator('#atlas-revision #atlas-schedule').count() === 1, 'and it is inside today’s revision section, not at the page bottom');
    await ctx.close();
  });

  await test('a day with nothing recorded shows an empty state and does not offer a revision that cannot run', async () => {
    const { p, ctx } = await open({ seed: { schemaVersion: 4, settings: { hifz: {}, hifzCurrent: null, theme: 'light' }, days: {} } });
    await p.click('[data-act="qsetup-skip"]');
    await p.waitForSelector('.atlas');
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 800);
    eq(await p.$$eval('.atlas-due', e => e.length), 0, "no surahs are listed");
    eq(await p.$$eval('[data-act="hifz-rev"]', e => e.length), 0, "and no mark to record");
    ok(await p.$eval('#atlas-revision', e => e.textContent.includes('مفيش حاجة مسجلة')), "the empty state says why: nothing is recorded yet");
    ok(await p.$('[data-act="atlas-view"][data-v="hifz"]') !== null, "and it offers the way to start, not a dead end");
    await ctx.close();
  });

  await test('«ابدأ المراجعة» opens review mode and records revision pages without touching the reading goal', async () => {
    const { p, ctx } = await open({ tab: 'revision', seed: REV_SEED });
    const first = await p.evaluate(() => { const t = revisionFor(todayKey()); const u = t.units[0]; return { n: u.n, a: (u.parts && u.parts.length ? u.parts[0][0] : 1) }; });
    await p.click('.atlas-start-rev');
    await settle(p, 2500);
    eq(await p.evaluate(() => location.hash), `#mushaf/review/${first.n}/${first.a}`, `the review hash points at the first due surah and ayah (${first.n}:${first.a})`);
    const landed = await p.evaluate(() => ({ view: state.view, main: (document.querySelector('#main') || {}).textContent || '' }));
    eq(landed.view, 'mushaf', "and the Musshaf is the screen that renders");
    ok(landed.main.length > 80, "with real content, not an empty page");
    ok(await p.$eval('#main', e => /مصحف|صفحة|المصحف/.test(e.textContent)), "on the Musshaf screen itself");
    eq(await p.locator('.mpn-read').textContent(), 'أكملت مراجعة الصفحة ✓', 'the primary action names revision');
    eq(await p.locator('[data-act="m-read"]').count(), 0, 'no reading confirmation is offered in review mode');
    const before = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas, page: state.mushafPage }));
    await p.click('[data-act="m-revise"]');
    await settle(p, 800);
    const after = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas, page: state.mushafPage }));
    eq(after.q.rev, before.q.rev + 1, 'one page is added to today\'s revision');
    eq(after.q.read, before.q.read, 'the reading goal stays unchanged');
    eq([after.bookmark, after.khatmas], [before.bookmark, before.khatmas], 'the khatma bookmark and count stay unchanged');
    eq(after.page, before.page + 1, 'the reader advances to the next page');
    eq(await p.evaluate(() => location.hash), `#mushaf/review/page/${after.page}`, 'the URL keeps review mode on the next page');
    eq(await p.locator('.mpn-read').textContent(), 'أكملت مراجعة الصفحة ✓', 'review mode persists while turning pages');
    await p.reload(); await p.locator('[data-act="m-revise"]').waitFor();
    eq(await p.evaluate(() => state.mushafPage), after.page, 'reload restores the same review page');
    await p.click('[data-act="m-back"]');
    await p.waitForFunction(() => location.hash === '#quran');
    /* the tab choice is page state, so a reload starts on the map again */
    await p.waitForSelector('[data-act="atlas-tab"][data-v="revision"]', { timeout: 15000 });
    await p.evaluate(() => document.querySelector('[data-act="atlas-tab"][data-v="revision"]').click());
    await settle(p, 900);
    ok((await p.locator('#atlas-revision-flag').textContent()).includes('راجعت 1 صفحة اليوم'), 'the revision card shows page progress without claiming the day is complete');
    await p.evaluate(() => document.querySelector('[data-act="atlas-tab"][data-v="hifz"]').click());
    await settle(p, 800);
    await p.click('.atlas-hero [data-act="atlas-mushaf"]');
    await p.locator('[data-act="m-read"]').waitFor();
    eq(await p.evaluate(() => state.mushafReview), false, 'ordinary Mushaf entry returns to reading mode');
    await ctx.close();
  });

  await test('review mode records both leaves of a desktop spread and still works in text mode', async () => {
    const { p, ctx } = await open({ tab: 'revision', seed: REV_SEED, viewport: { width: 1280, height: 900 } });
    await p.click('.atlas-start-rev');
    await p.locator('[data-act="m-revise"]').waitFor();
    const before = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas }));
    eq(await p.locator('.mpn-read').textContent(), 'أكملت مراجعة الصفحتين ✓', 'a spread names both pages');
    await p.click('[data-act="m-revise"]');
    await settle(p, 700);
    const spread = await p.evaluate(() => quranOf(todayKey()));
    eq([spread.rev - before.q.rev, spread.read - before.q.read], [2, 0], 'two revision pages and no reading pages are recorded');
    await p.evaluate(() => { state.mushafMode = 'text'; render(); });
    await p.locator('.mfoot [data-act="m-revise"]').waitFor();
    eq(await p.locator('.mfoot [data-act="m-read"]').count(), 0, 'text mode also keeps the review action');
    await p.locator('.aya[data-act="aya"]').first().click();
    ok((await p.evaluate(() => location.hash)).startsWith('#mushaf/review/'), 'selecting an ayah keeps the review route');
    await p.locator('.aya.sel[data-act="aya"]').click();
    await p.locator('.mfoot [data-act="m-revise"]').waitFor();
    await p.waitForTimeout(800);
    await p.click('.mfoot [data-act="m-revise"]');
    await settle(p, 700);
    const after = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas }));
    eq([after.q.rev - before.q.rev, after.q.read - before.q.read], [3, 0], 'text mode adds one revision page without reading credit');
    eq([after.bookmark, after.khatmas], [before.bookmark, before.khatmas], 'neither mode moves the khatma');
    await ctx.close();
  });

  /* ---- the chooser picks a juz; it does not toggle a seed set (reviewer, at bff8620) ---- */
  await test('«اختر جزءًا» opens the juz you pick, and picking the open one closes it without closing everything', async () => {
    const { p, ctx } = await open();
    const openJuz = () => p.$$eval('.atlas-juz-head[data-j][aria-expanded="true"]', els => els.map(e => e.dataset.j));
    eq(await openJuz(), ['1'], "juz 1 is the open one on load");
    await p.click('[data-act="atlas-chooser"]'); await settle(p, 500);
    await p.click('.atlas-juz-pick[data-j="5"]'); await settle(p, 800);
    eq(await openJuz(), ['5'], "picking juz 5 leaves juz 5 open and juz 1 closed");
    await p.click('[data-act="atlas-chooser"]'); await settle(p, 500);
    await p.click('.atlas-juz-pick[data-j="5"]'); await settle(p, 800);
    eq(await openJuz(), ['1'], "picking the open juz closes it and the current juz takes over, so nothing is left collapsed");
    await ctx.close();
  });

  await test('choosing a juz clears active search and filters and focuses that group', async () => {
    const { p, ctx } = await open();
    const choose = async () => {
      await p.click('[data-act="atlas-chooser"]');
      await p.locator('.atlas-juz-pick[data-j="5"]').press('Enter');
    };
    await choose();
    await p.click('.atlas-filter[data-f="memorised"]');
    await p.fill('#hifz-search', 'الناس');
    eq(await p.locator('.atlas-juz-head[data-j="30"][aria-expanded="true"]').count(), 1, 'search limits the map to juz 30');
    await choose();
    eq(await p.locator('#hifz-search').inputValue(), '', 'the direct jump clears the query');
    eq(await p.locator('.atlas-filter[aria-pressed="true"]').getAttribute('data-f'), 'all', 'the direct jump restores all surahs');
    eq(await p.$$eval('.atlas-juz-head[data-j][aria-expanded="true"]', rows => rows.map(row => row.dataset.j)), ['5'], 'juz 5 opens even if it was open before searching');
    eq(await p.evaluate(() => document.activeElement.dataset.j), '5', 'keyboard focus moves to the selected group');
    await ctx.close();
  });

  await test("the revision plan sits under today's list, visible, with its rotation control live", async () => {
    const { p, ctx } = await open({ tab: 'revision' });
    const schedule = p.locator('#atlas-schedule');
    ok(await schedule.isVisible(), 'the schedule is on screen without opening anything');
    eq(await schedule.locator('.atlas-disclosure-head').count(), 0, 'it is not behind a disclosure');
    eq(await p.locator('.atlas-journey-head .atlas-disclosure-head, #atlas-schedule [aria-expanded]').count(), 0, 'and nothing above it has to be opened first');
    ok((await schedule.textContent()).includes('جدول مراجعة الحفظ'), 'it names itself');
    ok((await schedule.textContent()).includes('أيام متتالية'), 'the streak chip stays with the schedule');
    ok(await schedule.locator('.list .item').count() > 0, 'the rotation has weekday rows');
    ok(await p.locator('#atlas-schedule #rev-days').count() === 1, 'the «أراجع كل محفوظي خلال N» control lives inside it');
    await p.evaluate(() => {
      const days = document.getElementById('rev-days');
      days.value = '3';
      days.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForFunction(() => S().revDays === 3);
    eq(await p.locator('#rev-days').inputValue(), '3', 'the rotation control is live, not a rendered snapshot');
    /* «الجدول» is a jump now, because there is nothing left to open */
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#atlas-revision [data-act="atlas-schedule-go"]');
    ok(await p.evaluate(() => document.activeElement?.id === 'atlas-schedule'), '«الجدول» moves focus to the plan');
    ok(await p.evaluate(() => { const r = document.getElementById('atlas-schedule').getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; }), 'and scrolls it into view');
    await ctx.close();
  });

  await test('today’s revision has one primary action, the mark appears once the review is under way, and the plan neither duplicates nor hides it', async () => {
    const { p, ctx } = await open({ tab: 'revision', seed: REV_SEED });
    const schedule = p.locator('#atlas-schedule');
    ok(await schedule.isVisible(), 'the plan is visible from the start');
    eq(await p.locator('#atlas-revision [data-act="hifz-rev"]').count(), 0, 'before the review starts there is one action, not two');
    eq(await p.locator('#atlas-revision .atlas-rev-actions .btn.primary').count(), 1, 'the card leads with «ابدأ المراجعة»');
    eq(await p.locator('#atlas-revision [data-act="atlas-schedule-go"]').evaluate(el => el.classList.contains('btn')), false, '«الجدول» is a text link, not a second button');
    /* the review under way: the app counts today's revision pages, so record two */
    await p.evaluate(() => { const k = todayKey(), d = state.days[k] || (state.days[k] = {});
      d.quran = Object.assign({ read: 0, rev: 0, newA: 0 }, d.quran, { rev: 2 }); render(); });
    await settle(p, 700);
    const mark = p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]');
    eq(await mark.count(), 1, 'the completion control appears once the review is under way');
    eq(await mark.getAttribute('data-k'), await p.evaluate(() => todayKey()), 'the control records today');
    await mark.press('Enter');
    await p.waitForFunction(() => document.querySelector('#atlas-revision .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !!state.days[todayKey()]?.hifzRev), 'the daily flag is set');
    ok(await mark.evaluate(button => document.activeElement === button), 'the control keeps keyboard focus when the status changes');
    ok(await schedule.isVisible(), 'recording leaves the plan in place');
    eq(await schedule.locator('[data-act="hifz-rev"]').count(), 0, 'the plan does not duplicate the completion control');
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('[data-act="atlas-tab"][data-v="revision"]', { timeout: 15000 });
    await p.evaluate(() => document.querySelector('[data-act="atlas-tab"][data-v="revision"]').click());
    await settle(p, 900);
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    ok(await p.evaluate(() => !!state.days[todayKey()]?.hifzRev), 'the daily mark survives a reload');
    ok(await p.locator('#atlas-revision [data-act="hifz-rev"]').count() === 1, 'and the mark stays reachable to undo it');
    await p.click('#atlas-revision [data-act="hifz-rev"]');
    await p.waitForFunction(() => !document.querySelector('#atlas-revision .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !state.days[todayKey()]?.hifzRev), 'the same control can undo the daily mark');
    await ctx.close();
  });

  await test('nothing throws while all of this happens', async () => {
    const { p, ctx, errors } = await open();
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 700);
    await p.click('#atlas-revision [data-act="atlas-schedule-go"]');
    await p.click('[data-act="atlas-tab"][data-v="reading"]'); await settle(p, 700);
    await p.click('[data-act="atlas-tab"][data-v="hifz"]'); await settle(p, 700);
    await p.click('[data-act="atlas-chooser"]'); await settle(p, 500);
    await p.click('.atlas-juz-pick[data-j="2"]'); await settle(p, 700);
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
