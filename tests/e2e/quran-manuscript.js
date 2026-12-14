// The approved Manuscript Atlas (owner, 2026-12-14): the Quran section is memorisation and revision only, opens on the
// الحفظ view, and its first card is the current position with its segment ribbon and the one next step. Reading and
// revision are views of the same section; the Khatma and the read chart moved to Today; the saved ayahs moved to the
// Musshaf. Real app, seeded through localStorage only.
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
    await p.addInitScript(d => { try { localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(h => { location.hash = h; }, hash);
    if (hash !== '#quran') await p.waitForFunction(() => { const m = document.querySelector('#main'); return m && m.textContent.trim().length > 40; }, null, { timeout: 20000 });
    else await p.waitForSelector('.atlas', { timeout: 20000 });
    await settle(p, 1800);
    return { p, ctx, errors };
  };

  await test('the section opens on the memorisation view, with the three views at the top and الحفظ pressed', async () => {
    const { p, ctx } = await open();
    const tabs = await p.$$eval('.atlas-tab', els => els.map(e => ({ t: e.textContent.trim(), on: e.getAttribute('aria-pressed') })));
    eq(tabs.length, 3, "three views");
    eq(tabs.map(t => t.t), ['القراءة', 'الحفظ', 'المراجعة'], "القراءة / الحفظ / المراجعة, in that order");
    eq(tabs.map(t => t.on), ['false', 'true', 'false'], "and الحفظ is the one selected on load");
    eq(await p.$eval('.atlas', e => e.dataset.view), 'hifz', "the section itself is on the memorisation view");
    await ctx.close();
  });

  await test('the first card is the current position: surah, count, segment ribbon, next ayah and the two actions', async () => {
    const { p, ctx } = await open();
    const hero = await p.$eval('.atlas-hero', e => ({ text: e.textContent.replace(/\s+/g, ' '), marks: e.querySelectorAll('.atlas-mark').length,
      buttons: [...e.querySelectorAll('[data-act]')].map(b => ({ act: b.dataset.act, label: b.textContent.trim() })) }));
    ok(/موضع الحفظ الحالي/.test(hero.text), `it says what it is: ${hero.text.slice(0, 40)}`);
    ok(/البقرة/.test(hero.text), "it names the surah the reader is in");
    ok(/50 \/ 286 آية/.test(hero.text), `the count is the recorded one: ${hero.text}`);
    ok(/التالي: الآية 51/.test(hero.text), "and the one next step");
    ok(hero.marks > 0, `the segment ribbon is drawn (${hero.marks} marks)`);
    ok(hero.buttons.some(b => b.act === 'surah-open' && /كمّل من الآية 51/.test(b.label)), "«كمّل من الآية 51» opens the surah here");
    ok(hero.buttons.some(b => b.act === 'atlas-mushaf'), "«فتح المصحف» opens the Musshaf at that ayah");
    await ctx.close();
  });

  await test('the three numbers, the مراجعة النهاردة row and the 30-juz ribbon sit between the hero and the map', async () => {
    const { p, ctx } = await open();
    const order = await p.evaluate(() => { const names = [['atlas-hero','atlas-hero'],['atlas-summary','atlas-summary'],['atlas-rev-mini','atlas-rev-mini'],['atlas-overview','atlas-overview'],['atlas-map','atlas-map']];
      return [...document.querySelectorAll('.atlas-hero, .atlas-summary, .atlas-rev-mini, .atlas-overview, .atlas-map')]
        .map(e => (names.find(([sel]) => e.classList.contains(sel)) || ['?'])[0]); });
    eq(order, ['atlas-hero', 'atlas-summary', 'atlas-rev-mini', 'atlas-overview', 'atlas-map'], "hero, numbers, today's revision, the ajza, the map");
    eq(await p.$$eval('.atlas-metric', e => e.length), 3, "three numbers");
    ok(/مراجعة النهاردة/.test(await p.$eval('.atlas-rev-mini', e => e.textContent)), "the revision row names itself");
    eq(await p.$$eval('.atlas-ribbon-cell', e => e.length), 30, "one ribbon cell per juz");
    ok(await p.$eval('.atlas-ribbon-cell.is-current', e => !!e), "and the current juz is the tall one");
    await ctx.close();
  });

  await test('the juz chooser opens the thirty ajza and picking one opens that group', async () => {
    const { p, ctx } = await open();
    eq(await p.$$eval('.atlas-juz-pick', e => e.length), 0, "the grid is closed until asked for");
    await p.click('[data-act="atlas-chooser"]');
    await settle(p, 700);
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
    await p.waitForSelector('.atlas-overview');
    eq(await search.inputValue(), 'الناس', 'the query survives when the grouped map returns');
    await ctx.close();
  });

  await test('the reading view is the bookmark and opens the Musshaf; the revision view lists the units and the daily flag', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-tab[data-v="reading"]');
    await settle(p, 700);
    const read = await p.$eval('.atlas-view-card', e => e.textContent.replace(/\s+/g, ' '));
    ok(/علامة المصحف/.test(read) && /صفحة 1 من 604/.test(read), `the reading bookmark, unchanged (${read.slice(0, 60)})`);
    ok(await p.$('.atlas-read-actions [data-act="open-mushaf"]') !== null, "and the way into the Musshaf");
    await p.click('.atlas-tab[data-v="revision"]');
    await settle(p, 700);
    const rev = await p.$eval('.atlas-view-card', e => e.textContent.replace(/\s+/g, ' '));
    ok(/مراجعة اليوم/.test(rev) && /مجدولة|scheduled/.test(rev), "the revision view lists what today's plan assigns");
    ok(/التسجيل يومي/.test(rev), "and says the mark is daily, not per surah");
    ok(!/القراءة|خريطة المحفوظ/.test(rev), "with the map out of the way");
    await ctx.close();
  });

  await test('the bookmark opens the numbered page of the Musshaf without selecting an ayah', async () => {
    const { p, ctx } = await open({ seed: { ...SEED, settings: { ...SEED.settings, readingPage: 41 } } });
    await p.click('.atlas-tab[data-v="reading"]');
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
      const { p, ctx } = await open({ seed });
      await p.click('.atlas-tab[data-v="reading"]');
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
      marks: document.querySelectorAll('.atlas-mark').length,
      trans: getComputedStyle(document.querySelector('.atlas-mark > i')).transitionDuration }));
    ok(m.overflow <= 0, `no horizontal overflow at 320 (${m.overflow}px)`);
    ok(m.marks > 0, "the ribbon is still drawn");
    eq(m.trans, '0s', "and reduced motion turns its animation off");
    await ctx.close();
  });

  /* ---- the المراجعة view: the surahs today's plan assigns, from the app's own scheduler ---- */
  const REV_SEED = { schemaVersion: 4, settings: { hifz: { 2: 10, 3: 10, 4: 10, 5: 10 }, hifzCurrent: 2, theme: "light", revDays: 2 }, days: {} };

  await test('the revision view lists exactly the surahs the scheduler assigns today, with what each is due for', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    await p.click('.atlas-tab[data-v="revision"]'); await settle(p, 800);
    const shown = await p.$$eval('.atlas-due', els => els.map(e => ({ name: e.querySelector('.atlas-due-name').textContent.trim(),
      what: e.querySelector('.atlas-due-what').textContent.trim(), state: e.querySelector('.atlas-due-state').textContent.trim() })));
    const plan = await p.evaluate(() => { const t = revisionFor(todayKey()); return (t ? t.units : []).map(u => ({ n: u.n, m: u.m, full: u.full, parts: u.parts })); });
    eq(shown.length, plan.length, `one row per assigned surah (${shown.length} rows, ${plan.length} assigned)`);
    eq(shown.length, 2, "this seed puts exactly two surahs in today's group");
    ok(shown.every((r, i) => r.what.length > 0), "every row says what it is due for: " + JSON.stringify(shown));
    ok(shown.every(r => r.state === 'مجدولة'), "and keeps the app's scheduled state, never a per-surah claim of completion");
    ok(await p.$eval('.atlas-view-card', e => e.textContent.includes('التسجيل يومي')), "the daily-flag explanation is there");
    await ctx.close();
  });

  await test('a day with nothing recorded shows an empty state and does not offer a revision that cannot run', async () => {
    const { p, ctx } = await open({ seed: { schemaVersion: 4, settings: { hifz: {}, hifzCurrent: null, theme: 'light' }, days: {} } });
    await p.click('.atlas-tab[data-v="revision"]'); await settle(p, 800);
    eq(await p.$$eval('.atlas-due', e => e.length), 0, "no surahs are listed");
    eq(await p.$$eval('[data-act="hifz-rev"]', e => e.length), 0, "and no mark to record");
    ok(await p.$eval('.atlas-view-card', e => e.textContent.includes('مفيش حاجة مسجلة')), "the empty state says why: nothing is recorded yet");
    ok(await p.$('[data-act="atlas-view"][data-v="hifz"]') !== null, "and it offers the way to start, not a dead end");
    await ctx.close();
  });

  await test('«ابدأ المراجعة» opens the first assigned surah in the Musshaf, the app\'s own revision flow', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    await p.click('.atlas-tab[data-v="revision"]'); await settle(p, 800);
    const first = await p.evaluate(() => { const t = revisionFor(todayKey()); const u = t.units[0]; return { n: u.n, a: (u.parts && u.parts.length ? u.parts[0][0] : 1) }; });
    await p.click('.atlas-start-rev');
    await settle(p, 2500);
    eq(await p.evaluate(() => location.hash), `#mushaf/${first.n}/${first.a}`, `the hash points at the first due surah and ayah (${first.n}:${first.a})`);
    const landed = await p.evaluate(() => ({ view: state.view, main: (document.querySelector('#main') || {}).textContent || '' }));
    eq(landed.view, 'mushaf', "and the Musshaf is the screen that renders");
    ok(landed.main.length > 80, "with real content, not an empty page");
    ok(await p.$eval('#main', e => /مصحف|صفحة|المصحف/.test(e.textContent)), "on the Musshaf screen itself");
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

  /* ---- the rotation table has a home again: under today's list in the revision view ---- */
  await test('the rotation table, its «أراجع كل محفوظي خلال N» control and the streak chip live under today\'s list', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-tab[data-v="revision"]'); await settle(p, 800);
    const card = await p.$('.atlas-view-card');
    ok(card !== null, "the revision view is there");
    const inside = await p.evaluate(() => { const v = document.querySelector('.atlas-view-card');
      const list = v.querySelector('.atlas-due-list'), sched = [...v.querySelectorAll('.card')].find(c => /جدول مراجعة الحفظ/.test(c.textContent));
      return { hasSchedule: !!sched, afterList: !!(list && sched && (list.compareDocumentPosition(sched) & Node.DOCUMENT_POSITION_FOLLOWING)),
        days: !!v.querySelector('#rev-days'), streak: /أيام متتالية|days in a row/.test(v.textContent), rows: v.querySelectorAll('.list .item').length }; });
    ok(inside.hasSchedule, "the rotation table «جدول مراجعة الحفظ» is rendered");
    ok(inside.afterList, "below today's list, where the plan comes from");
    ok(inside.days, "and the «أراجع كل محفوظي خلال N» control is rendered");
    ok(inside.streak, "with the streak chip");
    ok(inside.rows >= 1, `the weekday rows are there (${inside.rows})`);
    /* the control is live: it still writes revDays, which the scheduler reads */
    await p.evaluate(() => { const i = document.querySelector('#rev-days'); i.value = '3'; i.dispatchEvent(new Event('change', { bubbles: true })); });
    await settle(p, 900);
    eq(await p.evaluate(() => S().revDays), 3, "changing it still saves the rotation length");
    await ctx.close();
  });

  await test('the revision view has one completion control for today that can set and undo the daily flag', async () => {
    const { p, ctx } = await open({ seed: REV_SEED });
    await p.click('.atlas-tab[data-v="revision"]');
    const mark = p.locator('.atlas-view-card [data-act="hifz-rev"]');
    eq(await mark.count(), 1, 'the list and rotation table share one daily control');
    eq(await mark.getAttribute('data-k'), await p.evaluate(() => todayKey()), 'the control records today');
    await mark.click();
    await p.waitForFunction(() => document.querySelector('.atlas-view-card .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !!state.days[todayKey()]?.hifzRev), 'the daily flag is set');
    await mark.click();
    await p.waitForFunction(() => !document.querySelector('.atlas-view-card .atlas-rev-flag.is-done'));
    ok(await p.evaluate(() => !state.days[todayKey()]?.hifzRev), 'the same control can undo the daily mark');
    await ctx.close();
  });

  await test('nothing throws while all of this happens', async () => {
    const { p, ctx, errors } = await open();
    for (const v of ['reading', 'revision', 'hifz']) { await p.click(`.atlas-tab[data-v="${v}"]`); await settle(p, 600); }
    await p.click('[data-act="atlas-chooser"]'); await settle(p, 500);
    await p.click('.atlas-juz-pick[data-j="2"]'); await settle(p, 700);
    eq(errors, [], "no page errors");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
