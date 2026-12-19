// Browser coverage for the Quran journey, using synthetic saved state only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async ({ seed = SEED, hash = '#quran', routeBounds, ...opts } = {}) => {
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
    return { p, ctx, errors };
  };

  await test('the Quran journey leads with one illustrated page for memorisation, revision and the map', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('.atlas-journey h1').textContent(), 'رحلتي مع القرآن', 'the journey has the reference heading');
    ok(await p.locator('.atlas-journey-head').evaluate(async head => {
      const art = getComputedStyle(head, '::before').backgroundImage;
      const url = art.match(/^url\("(.+)"\)$/)?.[1];
      return url && (await fetch(url)).ok;
    }), 'the header illustration loads from the app');
    eq(await p.locator('.atlas-tab').count(), 0, 'the journey does not hide its sections behind tabs');
    eq(await p.$$eval('.atlas-journey > :is(.atlas-journey-head,.atlas-hero,.atlas-rev-mini,.atlas-map)', sections =>
      sections.map(section => section.classList[0])),
      ['atlas-journey-head', 'atlas-hero', 'atlas-rev-mini', 'atlas-map'], 'the page follows the reference order');
    await ctx.close();
  });

  await test('the journey shortcuts move keyboard focus between sections without losing the map search', async () => {
    const { p, ctx } = await open({ reducedMotion: 'reduce' });
    const links = p.locator('.atlas-journey-links');
    const search = p.locator('#hifz-search');
    await search.fill('الناس');
    for (const [section, focusTarget] of [
      ['revision', '#atlas-revision'],
      ['hifz', '#atlas-hifz'],
      ['reading', '#atlas-reading .atlas-disclosure-head']
    ]) {
      await links.locator(`[data-act="atlas-view"][data-v="${section}"]`).press('Enter');
      ok(await p.locator(focusTarget).evaluate(target => document.activeElement === target), `keyboard focus reaches ${section}`);
      eq(await p.evaluate(() => location.hash), '#quran', 'the user stays on the journey');
      eq(await search.inputValue(), 'الناس', 'the map query survives the jump');
    }
    eq(await p.locator('#atlas-reading .atlas-disclosure-head').getAttribute('aria-expanded'), 'true', 'the reading shortcut opens the bookmark');
    eq(await p.locator('.atlas-cell[data-n="114"]').count(), 1, 'the selected search result is still present');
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

  await test('the three numbers and 30-juz overview follow the main journey', async () => {
    const { p, ctx } = await open();
    const order = await p.evaluate(() => { const names = [['atlas-hero','atlas-hero'],['atlas-summary','atlas-summary'],['atlas-rev-mini','atlas-rev-mini'],['atlas-overview','atlas-overview'],['atlas-map','atlas-map']];
      return [...document.querySelectorAll('.atlas-hero, .atlas-summary, .atlas-rev-mini, .atlas-overview, .atlas-map')]
        .map(e => (names.find(([sel]) => e.classList.contains(sel)) || ['?'])[0]); });
    eq(order, ['atlas-hero', 'atlas-rev-mini', 'atlas-map', 'atlas-summary', 'atlas-overview'], "the map leads into the supplemental progress controls");
    eq(await p.$$eval('.atlas-metric', e => e.length), 3, "three numbers");
    ok(/مراجعة اليوم/.test(await p.$eval('.atlas-rev-mini', e => e.textContent)), "the revision row names itself");
    eq(await p.$$eval('.atlas-ribbon-cell', e => e.length), 30, "one ribbon cell per juz");
    ok(await p.$eval('.atlas-ribbon-cell.is-current', e => !!e), "and the current juz is the tall one");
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
    await p.waitForSelector('.atlas-overview', { state: 'attached' });
    eq(await search.inputValue(), 'الناس', 'the query survives when the grouped map returns');
    await ctx.close();
  });

  await test('the reading view is the bookmark and opens the Musshaf; the revision view lists the units and the daily flag', async () => {
    const { p, ctx } = await open();
    await p.click('[data-act="atlas-disclosure"][data-v="reading"]');
    await settle(p, 700);
    const read = await p.$eval('.atlas-view-card', e => e.textContent.replace(/\s+/g, ' '));
    ok(/علامة المصحف/.test(read) && /صفحة 1 من 604/.test(read), `the reading bookmark, unchanged (${read.slice(0, 60)})`);
    ok(await p.$('.atlas-read-actions [data-act="open-mushaf"]') !== null, "and the way into the Musshaf");
    await settle(p, 700);
    const rev = await p.$eval('#atlas-revision', e => e.textContent.replace(/\s+/g, ' '));
    ok(/مراجعة اليوم/.test(rev) && /مجدولة|scheduled/.test(rev), "the revision view lists what today's plan assigns");
    ok(!/القراءة|خريطة المحفوظ/.test(rev), "with the map out of the way");
    await ctx.close();
  });

  await test('the bookmark opens the numbered page of the Musshaf without selecting an ayah', async () => {
    const { p, ctx } = await open({ seed: { ...SEED, settings: { ...SEED.settings, readingPage: 41 } } });
    await p.click('[data-act="atlas-disclosure"][data-v="reading"]');
    await p.click('[data-act="atlas-read"][data-d="1"]');
    await p.waitForFunction(() => document.querySelector('.atlas-read-line')?.textContent.includes('42'));
    await p.click('.atlas-read-actions .primary');
    await p.waitForFunction(() => state.view === 'mushaf' && !state.mushafLink);
    const landed = await p.evaluate(() => ({ page: state.mushafPage, ayah: state.selAya, hash: location.hash }));
    eq(landed, { page: 42, ayah: null, hash: '#mushaf' }, 'opens the updated bookmark as a page');
    await ctx.close();
  });

  await test('the Khatma is on Today, not on the Quran section, and nothing was deleted', async () => {
    const { p, ctx } = await open();
    const quran = await p.$eval('#main', e => e.textContent);
    ok(!/الختمة/.test(quran), "the Khatma card is no longer in the Quran section");
    ok(!/الصفحات المقروءة/.test(quran), "nor the read chart");
    ok(!/آياتي المفضلة/.test(quran), "nor the saved ayahs");
    await p.evaluate(() => { location.hash = '#today'; });
    await settle(p, 2000);
    const today = await p.$eval('#main', e => e.textContent);
    ok(/الختمة/.test(today), "the Khatma is on Today");
    ok(!/الصفحات المقروءة/.test(today), "the 30-day chart is gone");
    eq(await p.locator('#main :is(#q-page, #q-goal, #k-target)').count(), 0, "Today shows the Khatma without its settings");
    await ctx.close();
  });

  await test('the Khatma settings live in Settings, and the Today card shows one line from them', async () => {
    const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const line = async (p) => { await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 1200);
      return p.locator('#main .card', { hasText: 'الختمة' }).last().locator('.small').last(); };
    // 604 pages over about 400 days is 2 a day: a goal of 4 is enough, a goal of 1 is not
    for (const [goal, want, warn] of [[4, 'وردك 4 صفحات يوميًا · الختمة يوم', false], [1, 'محتاج 2 صفحة يوميًا، ووردك 1', true]]) {
      const seed = { ...SEED, settings: { ...SEED.settings, quranGoal: goal, readingPage: 1, khatmaTarget: day(400) } };
      const { p, ctx, errors } = await open({ seed, hash: '#today' });
      const l = await line(p);
      ok((await l.textContent()).includes(want), `goal ${goal}: ${want}`);
      eq(await l.evaluate(e => e.style.color.includes('warn')), warn, `goal ${goal}: warn colour ${warn}`);
      if (warn) {
        await p.evaluate(() => { location.hash = '#settings'; }); await settle(p, 900);
        eq(await p.locator('#life-s-khatma :is(#q-goal, #k-target, #q-page)').count(), 3, 'Settings has the goal, the date and the page');
        await p.click('#life-s-khatma [data-act="khatma-target-clear"]'); await settle(p, 500);
        await p.waitForFunction(() => !JSON.parse(localStorage.getItem('hayati-v1')).settings.khatmaTarget, null, { timeout: 5000 }); // clearing the date in Settings saves it
        eq((await (await line(p)).textContent()).trim(), 'وردك صفحة واحدة يوميًا', 'with no date, Today shows the goal alone');
      }
      eq(errors, [], 'no page errors');
      await ctx.close();
    }
  });

  await test('an expired Khatma target points to the date control in Settings in Arabic and English', async () => {
    for (const [lang, hint] of [['ar', 'اختار تاريخ جديد من الإعدادات'], ['en', 'Pick a new one in Settings']]) {
      const seed = { ...SEED, settings: { ...SEED.settings, lang, khatmaTarget: '2020-01-01' } };
      const { p, ctx } = await open({ seed });
      await p.click('[data-act="atlas-disclosure"][data-v="reading"]');
      ok((await p.locator('#quran-card').textContent()).includes(hint), `the ${lang} guidance names Settings`);
      await p.evaluate(() => { location.hash = '#settings'; }); await settle(p, 900);
      eq(await p.locator('#k-target').inputValue(), '2020-01-01', 'Settings contains the date control');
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
    const chips = await p.$$eval('.atlas-journey-links button', bs => bs.map(b => ({ v: b.dataset.v, on: b.classList.contains('is-on'), h: b.getBoundingClientRect().height,
      icon: getComputedStyle(b.querySelector('.atlas-link-ic')).display !== 'none', fits: b.scrollWidth <= b.clientWidth })));
    eq(chips.map(c => c.v), ['revision', 'hifz', 'mem', 'reading'], 'the night theme keeps the four shortcuts');
    ok(chips.every(c => c.icon && c.h >= 44 && c.fits), `each is an icon chip, a 44px target, with its label inside: ${JSON.stringify(chips)}`);
    eq(chips.filter(c => c.on).map(c => c.v), ['revision'], 'one chip is marked, revision first');
    await p.click('.atlas-journey-links [data-v="hifz"]'); await settle(p, 300);
    eq(await p.$$eval('.atlas-journey-links .is-on', bs => bs.map(b => b.dataset.v)), ['hifz'], 'the mark moves to the shortcut just used');
    await ctx.close();
  });

  /* ---- the المراجعة view: the surahs today's plan assigns, from the app's own scheduler ---- */
  const REV_SEED = { schemaVersion: 4, settings: { hifz: { 2: 10, 3: 10, 4: 10, 5: 10 }, hifzCurrent: 2, theme: "light", revDays: 2 }, days: {} };

  await test('the revision view lists exactly the surahs the scheduler assigns today, with what each is due for', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const shown = await p.$$eval('.atlas-due', els => els.map(e => ({ name: e.querySelector('.atlas-due-name').textContent.trim(),
      what: e.querySelector('.atlas-due-what').textContent.trim(), state: e.querySelector('.atlas-due-state').textContent.trim() })));
    const plan = await p.evaluate(() => { const t = revisionFor(todayKey()); return (t ? t.units : []).map(u => ({ n: u.n, m: u.m, full: u.full, parts: u.parts })); });
    eq(shown.length, plan.length, `one row per assigned surah (${shown.length} rows, ${plan.length} assigned)`);
    eq(shown.length, 2, "this seed puts exactly two surahs in today's group");
    ok(shown.every((r, i) => r.what.length > 0), "every row says what it is due for: " + JSON.stringify(shown));
    ok(shown.every(r => r.state === 'مجدولة'), "and keeps the app's scheduled state, never a per-surah claim of completion");
    eq(await p.locator('[data-act="atlas-view"][data-v="schedule"]').count(), 1, 'the revision schedule is reachable');
    await ctx.close();
  });

  await test('a day with nothing recorded shows an empty state and does not offer a revision that cannot run', async () => {
    const { p, ctx } = await open({ seed: { schemaVersion: 4, settings: { hifz: {}, hifzCurrent: null, theme: 'light' }, days: {} } });
    await p.click('[data-act="qsetup-skip"]');
    await p.waitForSelector('.atlas');
    eq(await p.$$eval('.atlas-due', e => e.length), 0, "no surahs are listed");
    eq(await p.$$eval('[data-act="hifz-rev"]', e => e.length), 0, "and no mark to record");
    ok(await p.$eval('#atlas-revision', e => e.textContent.includes('مفيش حاجة مسجلة')), "the empty state says why: nothing is recorded yet");
    ok(await p.$('[data-act="atlas-view"][data-v="hifz"]') !== null, "and it offers the way to start, not a dead end");
    await ctx.close();
  });

  await test('«ابدأ المراجعة» opens the due surahs in order, and «أكملت المراجعة» ticks each one green', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const units = await p.evaluate(() => revisionFor(todayKey()).units.map(u => ({ n: u.n, a: (u.parts && u.parts.length ? u.parts[0][0] : 1) })));
    ok(units.length >= 2, `the seed assigns at least two surahs today (${units.length})`);
    const base = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas }));
    for (const [i, u] of units.slice(0, 2).entries()){
      await p.click('.atlas-start-rev');
      await p.waitForFunction(h => location.hash === h, `#mushaf/review/${u.n}/${u.a}`);
      ok(true, `start ${i + 1} opens the next due surah in order (${u.n}:${u.a})`);
      await p.locator('[data-act="m-revise-surah"]').waitFor();
      eq(await p.locator('.mpn-read').textContent(), 'أكملت المراجعة ✓', 'the primary action finishes the surah');
      await p.click('[data-act="m-revise-surah"]');
      await p.waitForFunction(() => location.hash === '#quran');
      await p.locator(`#atlas-revision .atlas-due-tick.is-done[data-n="${u.n}"]`).waitFor();
      /* the app moves focus one frame after the hash changes (requestAnimationFrame in js/shell.js), so wait for it (#207) */
      await p.waitForFunction(n => document.activeElement?.dataset?.n === n, String(u.n), { timeout: 3000 }).catch(() => {});
      eq(await p.evaluate(() => document.activeElement?.dataset?.n), String(u.n), 'back on the list with focus on the green tick');
      eq(await p.evaluate(n => revisionDone(todayKey()).includes(n), u.n), true, 'the surah is recorded as revised');
    }
    const after = await p.evaluate(() => ({ q: quranOf(todayKey()), bookmark: S().readingPage, khatmas: S().khatmas }));
    ok(after.q.rev > base.q.rev, 'its pages count in today\'s revision');
    eq([after.q.read, after.bookmark, after.khatmas], [base.q.read, base.bookmark, base.khatmas], 'the reading goal and the khatma stay unchanged');
    await p.click(`#atlas-revision .atlas-due[data-n="${units[0].n}"]`);
    await p.locator('[data-act="m-revise-surah"]').waitFor();
    await p.click('[data-act="m-revise-surah"]');
    await p.waitForFunction(() => location.hash === '#quran');
    eq(await p.evaluate(n => revisionDone(todayKey()).includes(n), units[0].n), true, 'a surah opened from the list and finished again stays revised');
    await ctx.close();
  });

  /* reviewer at 190496a: text mode, reload, one save, and another tab's same-day fields */
  const startGuided = async p => {
    const u = await p.evaluate(() => { const x = revisionFor(todayKey()).units[0]; return { n: x.n, a: (x.parts && x.parts.length ? x.parts[0][0] : 1) }; });
    await p.click('.atlas-start-rev');
    await p.locator('[data-act="m-revise-surah"]').first().waitFor();
    return u;
  };

  await test('in text mode the selected first ayah still offers «أكملت المراجعة»', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    await p.evaluate(() => { state.mushafMode = 'text'; });
    const u = await startGuided(p);
    ok(await p.locator('.aya.sel').count() > 0, 'the route selects the first due ayah');
    await p.locator('.mfoot [data-act="m-revise-surah"]').click();
    await p.waitForFunction(() => location.hash === '#quran');
    await p.locator(`#atlas-revision .atlas-due-tick.is-done[data-n="${u.n}"]`).waitFor();
    eq(await p.evaluate(n => revisionDone(todayKey()).includes(n), u.n), true, 'finishing from text mode ticks the surah');
    await ctx.close();
  });

  await test('a reload keeps the surah being revised, and leaving the reader ends it', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const u = await startGuided(p);
    await p.reload();
    await p.locator('[data-act="m-revise-surah"]').first().waitFor();
    eq(await p.evaluate(() => state.reviewSurah), u.n, 'the reader still finishes the same surah after a reload');
    await p.click('[data-act="m-back"]');
    await p.waitForFunction(() => location.hash === '#quran');
    await p.click('.atlas-hero [data-act="atlas-mushaf"]');
    await p.locator('[data-act="m-read"]').waitFor();
    eq(await p.evaluate(() => [state.reviewSurah, sessionStorage.getItem('hayati-rev-surah')]), [null, null], 'ordinary reading carries no surah review');
    await ctx.close();
  });

  await test('finishing a surah is one save: when it fails, neither the pages nor the tick stay', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const u = await startGuided(p);
    const before = await p.evaluate(() => quranOf(todayKey()).rev);
    await p.evaluate(() => { const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v){ if (k === 'hayati-v1') throw new Error('quota'); return set.call(this, k, v); }; });
    await p.click('[data-act="m-revise-surah"]');
    await p.waitForFunction(() => location.hash === '#quran');
    await settle(p, 400);
    ok(/ما اتحفظش/.test(await p.$eval('#toast', e => e.textContent)), 'the failure message is on screen');
    eq(await p.evaluate(n => [quranOf(todayKey()).rev, revisionDone(todayKey()).includes(n)], u.n), [before, false], 'no pages and no tick are kept');
    eq(await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('hayati-v1')).days[todayKey()] || {}; return [(d.quran || {}).rev || 0, !!d.hifzRevDone]; }), [before, false], 'and storage holds neither');
    await ctx.close();
  });

  await test('finishing a surah keeps a same-day field another tab saved', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const u = await startGuided(p);
    await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('hayati-v1')), k = todayKey(); o.days[k] = Object.assign({ date: k }, o.days[k], { prayers: { fajr: 'ontime' } }); localStorage.setItem('hayati-v1', JSON.stringify(o)); });
    await p.click('[data-act="m-revise-surah"]');
    await p.waitForFunction(() => location.hash === '#quran');
    await settle(p, 300);
    const d = await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-v1')).days[todayKey()]);
    eq((d.prayers || {}).fajr, 'ontime', "the other tab's prayer is still stored");
    ok((d.hifzRevDone || []).includes(u.n) && d.quran.rev > 0, 'next to the tick and the pages');
    await ctx.close();
  });

  await test('in database mode, finishing a surah merges into the stored day instead of replacing it', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const u = await startGuided(p);
    /* a synthetic database: the stored day already holds a prayer that another tab saved after this tab's snapshot */
    await p.evaluate(() => {
      const deep = (a, b) => { const o = Object.assign({}, a); for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? deep(o[k], v) : v; return o; };
      const k = todayKey(); window.__remote = { ['days/' + k]: { date: k, prayers: { fajr: 'ontime' } } }; window.__sets = [];
      db = { doc: path => ({ set: async (d, opt) => { window.__sets.push({ path, merge: !!(opt && opt.merge) }); window.__remote[path] = opt && opt.merge ? deep(window.__remote[path] || {}, d) : d; }, delete: async () => { delete window.__remote[path]; } }) };
    });
    await p.click('[data-act="m-revise-surah"]');
    await p.waitForFunction(() => location.hash === '#quran');
    await p.waitForFunction(() => window.__sets.length > 0);
    const r = await p.evaluate(() => { const k = todayKey(); return { sets: window.__sets, day: window.__remote['days/' + k] }; });
    eq(r.sets.filter(x => x.path.startsWith('days/')).map(x => x.merge), [true], 'the day is written once, as a merge');
    eq((r.day.prayers || {}).fajr, 'ontime', "the other tab's prayer is still stored");
    ok((r.day.hifzRevDone || []).includes(u.n) && r.day.quran.rev > 0, 'next to the tick and the pages');
    await p.evaluate(() => { db = null; });
    await ctx.close();
  });

  await test('a review page link records revision pages without touching the reading goal', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    await p.evaluate(() => { location.hash = '#mushaf/review/page/' + SURAH_START[revisionFor(todayKey()).units[0].n]; });
    await p.locator('[data-act="m-revise"]').waitFor();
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
    ok((await p.locator('#atlas-revision .atlas-rev-pages').textContent()).includes('راجعت 1 صفحة اليوم') && !(await p.locator('#atlas-revision-flag').getAttribute('class')).includes('is-done'), 'the revision card shows page progress without claiming the day is complete');
    await p.click('.atlas-hero [data-act="atlas-mushaf"]');
    await p.locator('[data-act="m-read"]').waitFor();
    eq(await p.evaluate(() => state.mushafReview), false, 'ordinary Mushaf entry returns to reading mode');
    await ctx.close();
  });

  await test('review mode records both leaves of a desktop spread and still works in text mode', async () => {
    const { p, ctx } = await open({ seed: REV_SEED, viewport: { width: 1280, height: 900 } });
    await p.evaluate(() => { location.hash = '#mushaf/review/page/' + SURAH_START[revisionFor(todayKey()).units[0].n]; });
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

  await test("today's revision opens the schedule and its rotation control stays live", async () => {
    const { p, ctx } = await open();
    await p.click('#atlas-revision [data-v="schedule"]');
    const schedule = p.locator('#atlas-schedule');
    ok((await schedule.textContent()).includes('جدول مراجعة الحفظ'), 'the rotation table is reachable from today’s revision');
    ok((await schedule.textContent()).includes('أيام متتالية'), 'the streak stays with the schedule');
    ok(await schedule.locator('.list .item').count() > 0, 'the rotation has weekday rows');
    await p.evaluate(() => {
      const days = document.getElementById('rev-days');
      days.value = '3';
      days.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForFunction(() => S().revDays === 3);
    eq(await schedule.locator('[aria-expanded]').getAttribute('aria-expanded'), 'true', 'the schedule remains open');
    await ctx.close();
  });

  await test('today’s revision can be marked and undone from its card without opening the schedule', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    const mark = p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]');
    const schedule = p.locator('#atlas-schedule');
    const scheduleHead = schedule.locator('.atlas-disclosure-head');
    eq(await scheduleHead.getAttribute('aria-expanded'), 'false', 'the schedule starts closed');
    eq(await mark.count(), 1, 'the revision card has a direct completion control');
    eq(await mark.getAttribute('data-k'), await p.evaluate(() => todayKey()), 'the control records today');
    await mark.press('Enter');
    await p.waitForFunction(() => document.querySelector('#atlas-revision .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !!state.days[todayKey()]?.hifzRev), 'the daily flag is set');
    ok(await mark.evaluate(button => document.activeElement === button), 'the control keeps keyboard focus when the status changes');
    eq(await scheduleHead.getAttribute('aria-expanded'), 'false', 'recording did not open the schedule');
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('#atlas-revision .atlas-rev-flag.is-done');
    ok(await p.evaluate(() => !!state.days[todayKey()]?.hifzRev), 'the daily mark survives a reload');
    await mark.press('Enter');
    await p.waitForFunction(() => !document.querySelector('#atlas-revision .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !state.days[todayKey()]?.hifzRev), 'the same control can undo the daily mark');
    await p.click('#atlas-revision [data-v="schedule"]');
    eq(await scheduleHead.getAttribute('aria-expanded'), 'true', 'the schedule can still be opened');
    eq(await schedule.locator('[data-act="hifz-rev"]').count(), 0, 'the schedule does not duplicate the completion control');
    await ctx.close();
  });

  await test('the revision, map and memorised cards open and close, and the page remembers which', async () => {
    const { p, ctx, errors } = await open({ reducedMotion: 'reduce' });
    const head = k => p.locator(`.atlas-fold-head[data-v="${k}"]`);
    const shown = k => p.locator(`#atlas-${k}-body`).isVisible();
    eq(await head('revision').getAttribute('aria-expanded'), 'true', "today's revision starts open");
    eq(await head('hifz').getAttribute('aria-expanded'), 'true', 'the map starts open');
    eq(await head('mem').getAttribute('aria-expanded'), 'false', 'the memorised numbers start closed');
    ok(!(await shown('mem')), 'so the numbers and the 30 ajza are out of sight');
    ok(/آية محفوظة/.test(await head('mem').textContent()), 'a closed card still says what it holds in one line');
    const box = await head('mem').boundingBox();
    ok(box.height >= 44, `the head is a 44px tap target (${box.height})`);
    await head('mem').click(); await settle(p, 300);
    eq(await head('mem').getAttribute('aria-expanded'), 'true', 'a tap opens it');
    ok(await shown('mem'), 'and shows the numbers');
    await head('hifz').click(); await settle(p, 300);
    eq(await head('hifz').getAttribute('aria-expanded'), 'false', 'the map closes the same way');
    ok(!(await shown('hifz')), 'and its surahs are out of sight');
    eq(await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-atlas-fold'))), { revision: true, hifz: false, mem: true }, 'the choice is kept on this device');
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.atlas'); await settle(p, 800);
    eq(await head('hifz').getAttribute('aria-expanded'), 'false', 'the map stays closed after a reload');
    await p.locator('.atlas-journey-links [data-v="hifz"]').click(); await settle(p, 300);
    eq(await head('hifz').getAttribute('aria-expanded'), 'true', 'the «الحفظ» shortcut opens the map');
    ok(await p.locator('#atlas-hifz').evaluate(e => document.activeElement === e), 'and moves focus to it');
    eq(errors, [], 'no page errors');
    await ctx.close();
  });

  await test('opening a card moves only that card, without replaying the arrival rise', async () => {
    const { p, ctx } = await open();
    await p.locator('.atlas-fold-head[data-v="mem"]').click(); await settle(p, 300);
    eq(await p.locator('.atlas-journey.is-enter').count(), 0, 'opening a card redraws without the rise');
    eq(await p.locator('#atlas-mem-body.is-opening').count(), 1, 'only the card just opened moves');
    await ctx.close();
  });

  await test('nothing throws while all of this happens', async () => {
    const { p, ctx, errors } = await open();
    await p.click('[data-act="atlas-disclosure"][data-v="reading"]');
    await p.click('#atlas-revision [data-v="schedule"]');
    await p.click('[data-act="atlas-chooser"]'); await settle(p, 500);
    await p.click('.atlas-juz-pick[data-j="2"]'); await settle(p, 700);
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
