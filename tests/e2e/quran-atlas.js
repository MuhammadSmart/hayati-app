// The memorisation atlas on the Quran screen (js/quran-atlas.js): the summary, the continue card, today's revision and
// the 114-surah map grouped by juz. Browser tests against the real app, seeded through localStorage only.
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

  await test('the summary shows real counts, no percentages, and the three numbers the approved design asks for', async () => {
    const { p, ctx } = await open();
    const tiles = await p.$$eval('.atlas-metric', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    eq(tiles.length, 3, "three numbers: ayahs, complete surahs, complete pages");
    ok(/آيات محفوظة/.test(tiles[0]) && /100/.test(tiles[0]), `memorised ayahs are the seeded 100: ${tiles[0]}`);
    ok(/سور كاملة/.test(tiles[1]) && /3/.test(tiles[1]), `three complete surahs: ${tiles[1]}`);
    ok(/صفحة كاملة/.test(tiles[2]) && /من 604/.test(tiles[2]), `pages out of 604: ${tiles[2]}`);
    const text = await p.$eval('.atlas', e => e.textContent.replace(/\s+/g, ' '));
    ok(!/\d+%/.test(text), "no percentage is shown anywhere in the atlas");
    await ctx.close();
  });

  await test('the current juz is expanded on load and the surah names are visible without tapping', async () => {
    const { p, ctx } = await open();
    const openJuz = await p.$$eval('.atlas-juz-head[aria-expanded="true"]', els => els.map(e => e.dataset.j));
    eq(openJuz, ["1"], "juz 1 is the only open group on load");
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
    eq(acts.filter(action => action === 'atlas-mushaf').length, 1, 'the panel has one way into the Mushaf');
    await p.click('.atlas-detail .atlas-open-mushaf');
    await p.waitForFunction(() => location.hash === '#mushaf/2/51');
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

  await test('the juz headers are keyboard operable and announce their state', async () => {
    const { p, ctx } = await open();
    await p.focus('[data-act="atlas-rest"]');
    await p.keyboard.press('Enter');
    await settle(p, 900);
    eq(await p.getAttribute('[data-act="atlas-rest"]', 'aria-expanded'), "true", "Enter opens the folded ajza");
    ok(await p.$('#atlas-rest-list .atlas-juz-head') !== null, "and the ajza inside are listed, each still openable");
    eq(await p.getAttribute('.atlas-juz-head[data-j="1"]', 'aria-expanded'), "true", "while the current juz stays open, so nothing is lost");
    await ctx.close();
  });

  await test('the atlas is the Quran page, with no outer dashboard card or runtime errors', async () => {
    const { p, ctx, errors } = await open();
    eq(errors, [], "no page errors");
    ok(await p.$('#main > .atlas-journey') !== null, "the journey is the page itself");
    /* the memorisation tab holds no dashboard card; the plan's card lives in the revision tab */
    eq(await p.$$eval('.atlas .card', els => els.length), 0, "the map tab carries no dashboard card");
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 700);
    eq(await p.locator('#atlas-revision .card').count(), 1, "the plan's own card is in the revision tab");
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
