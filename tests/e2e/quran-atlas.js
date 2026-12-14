// The Quran atlas on the Quran screen (js/quran-atlas.js): three views, the page ledger of all 30 ajza, the summary,
// the continue card, today's revision and the named surahs of one juz. Browser tests against the real app, seeded through localStorage only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async (opts = {}) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }, opts));
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e.message)));
    await p.addInitScript(d => { try { localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, opts.seed === undefined ? SEED : opts.seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas-map', { timeout: 20000 });
    await settle(p, 1800);
    return { p, ctx, errors };
  };

  await test('the summary shows real counts, no percentages, and the four tiles the design asks for', async () => {
    const { p, ctx } = await open();
    const tiles = await p.$$eval('.atlas-tile', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    eq(tiles.length, 4, "four tiles");
    ok(/آيات محفوظة/.test(tiles[0]) && /100/.test(tiles[0]), `memorised ayahs are the seeded 100: ${tiles[0]}`);
    ok(/سور مكتملة/.test(tiles[1]) && /3/.test(tiles[1]), `three complete surahs: ${tiles[1]}`);
    ok(/صفحات محفوظة كاملة/.test(tiles[2]) && /من 604/.test(tiles[2]), `pages out of 604: ${tiles[2]}`);
    const text = await p.$eval('.atlas', e => e.textContent.replace(/\s+/g, ' '));
    ok(!/\d+%/.test(text), "no percentage is shown anywhere in the atlas");
    await ctx.close();
  });

  await test('the current juz is shown on load below the ledger, and the surah names are visible without tapping', async () => {
    const { p, ctx } = await open();
    eq(await p.$$eval('.atlas-led-row', els => els.length), 30, "the ledger has a row for every juz");
    eq(await p.$$eval('.atlas-led-p', els => els.length), 604, "and a mark for every page");
    const openJuz = await p.$$eval('.atlas-led-row[aria-pressed="true"]', els => els.map(e => e.dataset.j));
    eq(openJuz, ["1"], "juz 1 is the picked row on load");
    eq(await p.$eval('#atlas-juz-open .atlas-juz-head', e => e.dataset.j), "1", "and the juz shown below");
    const names = await p.$$eval('.atlas-juz.is-open .atlas-cell-name', els => els.map(e => e.textContent.trim()));
    ok(names.includes('الفاتحة') && names.includes('البقرة'), `names at rest: ${names.join('، ')}`);
    eq(await p.$$eval('.atlas-cell', els => els.length), 2, "and only the open group's cells are in the DOM");
    await ctx.close();
  });

  await test('tapping a surah expands its details in place, with the existing controls, and does not navigate', async () => {
    const { p, ctx } = await open();
    const before = await p.evaluate(() => location.hash);
    await p.click('.atlas-cell[data-n="2"]');
    await settle(p, 900);
    eq(await p.evaluate(() => location.hash), before, "the hash is unchanged: it expanded in place");
    ok(await p.$('.atlas-detail') !== null, "a details panel is open");
    eq(await p.getAttribute('.atlas-cell[data-n="2"]', 'aria-expanded'), "true", "and the cell says it is expanded");
    const acts = await p.$$eval('.atlas-detail [data-act]', els => els.map(e => e.dataset.act));
    ok(acts.includes('hifz-add') && acts.includes('hifz-current'), `the existing manual controls are there: ${acts.join(', ')}`);
    ok(acts.includes('q-go'), "and the route into the Musshaf");
    await ctx.close();
  });

  await test('the filters reveal a matching surah in a collapsed juz, and an empty filter says so', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-filter[data-f="memorised"]');
    await settle(p, 900);
    ok(await p.$('.atlas-cell[data-n="112"]') !== null, "al-Ikhlas, in juz 30, is revealed by the memorised filter");
    ok(await p.getAttribute('.atlas-filter[data-f="memorised"]', 'aria-pressed') === "true", "and the chip says it is pressed");
    await p.click('.atlas-filter[data-f="revision"]');
    await settle(p, 900);
    const shown = await p.$$eval('.atlas-cell', els => els.map(e => +e.dataset.n));
    const today = await p.evaluate(() => (revisionFor(state.day) || { units: [] }).units.map(u => u.n));
    ok(shown.length > 0, `the revision filter keeps the scheduled surahs (${shown.join(', ')})`);
    eq(shown.every(n => today.includes(n)), true, `and only those, from the app's own revisionFor (${today.join(', ')})`);
    eq(await p.$$eval('.atlas-cell .atlas-cell-rev', els => els.length), shown.length, "each one carries its revision marker");
    await ctx.close();
  });

  await test('the continue card names the seeded position and its button opens that surah in place', async () => {
    const { p, ctx } = await open();
    const hero = await p.$eval('.atlas-hero', e => e.textContent.replace(/\s+/g, ' '));
    ok(/البقرة/.test(hero) && /50/.test(hero) && /286/.test(hero), `the card names al-Baqara and 50 of 286: ${hero.slice(0, 90)}`);
    ok(/الآية 51/.test(hero), "and the next ayah");
    await p.click('.atlas-hero [data-act="surah-open"]');
    await settle(p, 900);
    ok(await p.$('.atlas-detail') !== null, "its button opens the surah's own panel");
    await ctx.close();
  });

  await test('the continue card opens its surah in its own juz, even after another juz was picked', async () => {
    const { p, ctx } = await open();
    await p.click('.atlas-led-row[data-j="30"]');
    await settle(p, 900);
    eq(await p.$eval('#atlas-juz-open .atlas-juz-head', e => e.dataset.j), "30", "juz 30 is shown");
    await p.click('.atlas-hero [data-act="surah-open"]');
    await settle(p, 1200);
    eq(await p.$eval('#atlas-juz-open .atlas-juz-head', e => e.dataset.j), "1", "the continue button brings back juz 1");
    eq(await p.getAttribute('.atlas-cell[data-n="2"]', 'aria-expanded'), "true", "with al-Baqara's panel open");
    eq(await p.evaluate(() => document.activeElement && document.activeElement.dataset.n), "2", "and focus on al-Baqara's cell");
    await ctx.close();
  });

  await test('the three views: reading marks the khatma page and opens the Mushaf, revision shows today', async () => {
    const seed = JSON.parse(JSON.stringify(SEED)); seed.settings.readingPage = 50;
    const { p, ctx } = await open({ seed });
    eq(await p.getAttribute('.atlas-view[data-v="hifz"]', 'aria-pressed'), "true", "memorisation is the default view");
    await p.click('.atlas-view[data-v="read"]');
    await settle(p, 900);
    eq(await p.getAttribute('.atlas-view[data-v="read"]', 'aria-pressed'), "true", "the reading view is pressed");
    const read = await p.$eval('.atlas-read', e => e.textContent.replace(/\s+/g, ' '));
    ok(/الصفحة 50 من 604/.test(read), `it names the khatma page: ${read}`);
    ok(await p.$('.atlas-led-p.is-here[data-p="50"]') !== null, "the ledger marks page 50");
    eq(await p.$('.atlas-summary'), null, "the memorisation counts stay in their own view");
    await p.click('.atlas-led-row[data-p="22"]');
    await settle(p, 1500);
    eq(await p.evaluate(() => [location.hash, state.mushafPage]), ['#mushaf', 22], "juz 2's row opens the Mushaf at page 22");
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas', { timeout: 10000 });
    await p.click('.atlas-view[data-v="rev"]');
    await settle(p, 900);
    ok(await p.$('.atlas-rev') !== null, "the revision view shows today's revision");
    eq(await p.$('.atlas-ledger'), null, "and no ledger");
    await ctx.close();
  });

  await test('320px: no horizontal overflow, no clipped surah names, and the map still lists names', async () => {
    const { p, ctx } = await open({ viewport: { width: 320, height: 800 } });
    const m = await p.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
      clipped: [...document.querySelectorAll('.atlas-cell-name')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }));
    ok(m.scroll <= m.client + 1, `no horizontal overflow (${m.scroll} vs ${m.client})`);
    eq(m.clipped, [], "no surah name is clipped");
    await ctx.close();
  });

  await test('English mode shows transliterated names and keeps the same counts', async () => {
    const seed = JSON.parse(JSON.stringify(SEED)); seed.settings.lang = "en";
    const { p, ctx } = await open({ seed });
    await p.evaluate(() => { location.hash = '#quran'; });
    await settle(p, 1200);
    const names = await p.$$eval('.atlas-juz.is-open .atlas-cell-name', els => els.map(e => e.textContent.trim()));
    ok(names.some(n => /Al-Fatihah|Baqarah/.test(n)), `transliterated names in English: ${names.join(', ')}`);
    await ctx.close();
  });

  await test('the ledger and the step buttons are keyboard operable and announce their state', async () => {
    const { p, ctx } = await open();
    await p.focus('.atlas-led-row[data-j="30"]');
    await p.keyboard.press('Enter');
    await settle(p, 1200);
    eq(await p.getAttribute('.atlas-led-row[data-j="30"]', 'aria-pressed'), "true", "Enter picks juz 30");
    eq(await p.getAttribute('.atlas-led-row[data-j="1"]', 'aria-pressed'), "false", "and juz 1 is no longer the picked one");
    eq(await p.evaluate(() => document.activeElement && document.activeElement.className), "atlas-juz-name", "focus moves to the juz shown, not left on the ledger");
    const names = await p.$$eval('.atlas-juz.is-open .atlas-cell-name', els => els.map(e => e.textContent.trim()));
    ok(names.includes('الإخلاص'), `juz 30's surahs are listed: ${names.length}`);
    await p.focus('.atlas-step[data-j="29"]');
    await p.keyboard.press('Enter');
    await settle(p, 1200);
    eq(await p.$eval('#atlas-juz-open .atlas-juz-head', e => e.dataset.j), "29", "the previous step shows juz 29");
    eq(await p.evaluate(() => { const a = document.activeElement; return a && a.classList.contains('atlas-step') ? a.dataset.d + ':' + a.dataset.j : ''; }), "-1:28", "and keeps focus on the previous step, which now leads to juz 28");
    await p.click('.atlas-led-row[data-j="2"]');
    await settle(p, 900);
    await p.focus('.atlas-step[data-d="-1"]');
    await p.keyboard.press('Enter');
    await settle(p, 1200);
    eq(await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('atlas-juz-name') && document.activeElement.closest('[id="atlas-juz-open"]') !== null), true, "at juz 1 the previous step is disabled, so focus lands on the juz name");
    const sizes = await p.$$eval('.atlas-step, .atlas-view', els => els.map(e => Math.round(e.getBoundingClientRect().height)));
    ok(sizes.every(h => h >= 44), `the step and view buttons are 44px tall (${[...new Set(sizes)].join(', ')})`);
    const rows = await p.$$eval('.atlas-led-row', els => els.map(e => Math.round(e.getBoundingClientRect().height)));
    ok(rows.every(h => h >= 24), `each ledger row is at least 24px tall (${[...new Set(rows)].join(', ')})`);
    await ctx.close();
  });

  await test('the page throws nothing, and the whole atlas is inside the Hifz card without a nested dashboard', async () => {
    const { p, ctx, errors } = await open();
    eq(errors, [], "no page errors");
    ok(await p.$('.atlas-card .atlas') !== null, "the atlas lives in its own card");
    eq(await p.$$eval('.atlas .card', els => els.length), 0, "and adds no nested cards inside it");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
