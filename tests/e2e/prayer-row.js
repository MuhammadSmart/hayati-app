// #175: the prayer row gives its space back. A logged prayer becomes a chip, the row gets shorter as the day is logged,
// a full day becomes one quiet banner, and nothing inside the prayer card makes it taller when something is logged
// (the status picker, the adhkar and sunnah summaries). Phone 390x844, Arabic and English, light and dark, synthetic data.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const DAY = '2026-12-13', MORNING = DAY + 'T05:30:00Z', AFTERNOON = DAY + 'T14:00:00Z', NIGHT = DAY + 'T19:30:00Z';   /* 07:30, 16:00, 21:30 Cairo */
  /* the card on main at 390 with nothing logged (measured on 99fe39a, the numbers in #175): the new row may not make it taller */
  const MAIN_HERO = { ar: 267.9, en: 317.1 };
  const LOG = { 0: {}, 1: { fajr: 'ontime' }, 2: { fajr: 'ontime', dhuhr: 'mosque' }, 3: { fajr: 'ontime', dhuhr: 'mosque', asr: 'late' },
    4: { fajr: 'ontime', dhuhr: 'mosque', asr: 'late', maghrib: 'ontime' }, 5: { fajr: 'ontime', dhuhr: 'mosque', asr: 'late', maghrib: 'ontime', isha: 'missed' } };
  const open = async (lang, theme, iso, prayers = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block', colorScheme: theme });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated(DAY); d.days[DAY].prayers = prayers; d.settings.lang = lang;
    await ctx.route('**/api.open-meteo.com/**', r => r.abort());
    await ctx.addInitScript(([x, l]) => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); localStorage.setItem('hayati-lang', l); }, [JSON.stringify(d), lang]);
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|open-meteo/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#today'); await settle(p, 3000);
    eq(await p.evaluate(() => document.documentElement.lang), lang, 'the app is in ' + lang);
    return p;
  };
  /* sets today's prayers (and optionally the adhkar and sunnah) and reads the card */
  const read = (p, prayers, extra = {}) => p.evaluate(([ps, ex]) => {
    const d = state.days[state.day]; d.prayers = ps; if (ex.full) { d.adhkar = { morning: true, evening: true, sleep: true }; d.sunnah = Object.fromEntries(SUNNAH.map(x => [x.k, true])); }
    else { d.adhkar = {}; d.sunnah = {}; }
    state.openPrayer = ex.open || null; render();
    const h = s => { const e = document.querySelector(s); return e ? +e.getBoundingClientRect().height.toFixed(1) : null; };
    const shown = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const tiles = [...document.querySelectorAll('#hero .ptile')].filter(shown).map(t => ({ p: t.dataset.p, chip: t.classList.contains('chip'), next: t.classList.contains('next'),
      h: +t.getBoundingClientRect().height.toFixed(1), name: [...t.querySelectorAll('.ar,.en')].some(shown), tm: shown(t.querySelector('.tm')), check: !!t.querySelector('.ck') && shown(t.querySelector('.ck')),
      tmText: t.querySelector('.tm').textContent.trim(), stText: t.querySelector('.st').textContent.trim() }));
    const mm = document.querySelector('#hero .hero-mores'), row = document.querySelector('#hero .prayers');
    return { hero: h('#hero'), row: row && shown(row) ? h('#hero .prayers') : null, banner: h('#hero .prayer-done'), tiles, inDom: document.querySelectorAll('#hero .ptile').length,
      moresOver: mm.scrollWidth - mm.clientWidth, moresH: h('#hero .hero-mores') };
  }, [prayers, extra]);

  for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) {
    const at = lang + '/' + theme;

    await test(`${at}: with nothing logged the morning card is no taller than on main`, async () => {
      const p = await open(lang, theme, MORNING);
      const r = await read(p, {});
      ok(r.hero <= MAIN_HERO[lang] + 0.5, `${at}: #hero is ${r.hero}px at 0 logged, main was ${MAIN_HERO[lang]}px`);
      eq(r.tiles.filter(t => t.chip).length, 0, 'nothing logged, no chip');
      eq(r.tiles.length, 5, 'five full prayer tiles');
      eq(p.errs, []); await p.ctx.close();
    });

    await test(`${at}: each logged prayer becomes a chip, the row gets shorter, the next prayer keeps its card, the card never grows`, async () => {
      const p = await open(lang, theme, AFTERNOON);
      const s = {}; for (const n of [0, 1, 2, 3, 4, 5]) s[n] = await read(p, LOG[n]);
      ok(s[0].row > s[1].row && s[1].row > s[3].row, `${at}: the row shrinks at 0, 1 and 3 logged: ${[s[0].row, s[1].row, s[3].row]}`);
      for (const n of [1, 2, 3, 4, 5]) ok(s[n].hero <= s[n - 1].hero, `${at}: logging prayer ${n} does not make the card taller: ${s[n - 1].hero} -> ${s[n].hero}`);
      for (const n of [1, 2, 3, 4]) {
        const chips = s[n].tiles.filter(t => t.chip);
        eq(chips.map(t => t.p), Object.keys(LOG[n]), `${at}: the ${n} logged prayers are the chips`);
        for (const c of chips) { ok(c.name && c.check, `${at}: a chip shows its name and a check: ${JSON.stringify(c)}`); ok(!c.tm, `${at}: a chip shows no time`); }
        /* at 16:00 the next prayer is Maghrib; at 4 logged Maghrib is logged early, so the one left to log is Isha */
        const next = s[n].tiles.find(t => t.p === (n < 4 ? 'maghrib' : 'isha'));
        if (n < 4) ok(next && next.next, `${at}: Maghrib is the next prayer at 16:00`);
        ok(next && !next.chip && next.name && next.tm, `${at}: at ${n} logged the next prayer is a full tile with its name and time: ${JSON.stringify(next)}`);
        ok(next.h >= Math.max(...s[n].tiles.map(t => t.h)) - 0.5, `${at}: and it is the tallest thing in the row`);
      }
      const rows = await p.evaluate(() => [...document.querySelectorAll('#hero .ptile')].length);
      eq(rows, 0, `${at}: at 5 logged no prayer tile is left in the card`);
      ok(s[5].banner && s[5].row === null, `${at}: at 5 logged the banner replaces the row: ${JSON.stringify(s[5])}`);
      eq(p.errs, []); await p.ctx.close();
    });

    await test(`${at}: the completed day is one banner in the Arabic face with a moon and stars; «تعديل» brings the chips back; axe finds nothing serious`, async () => {
      const p = await open(lang, theme, NIGHT, LOG[5]);
      const b = await p.evaluate(() => { const ar = document.querySelector('#hero .pd-ar'), root = getComputedStyle(document.documentElement).getPropertyValue('--ar').split(',')[0].trim().replace(/["']/g, '');
        return { text: ar.textContent.trim(), font: getComputedStyle(ar).fontFamily.split(',')[0].trim().replace(/["']/g, ''), root, moon: !!document.querySelector('#hero .prayer-done .pd-moon'),
          stars: document.querySelectorAll('#hero .prayer-done .pd-stars circle').length, edit: document.querySelector('#hero [data-act="prayer-edit"]').getAttribute('aria-expanded') }; });
      ok(b.text.length > 0, 'the banner has its line');
      eq(b.font, b.root, `${at}: the line is set in the app's Arabic face`);
      ok(b.moon && b.stars >= 3, `${at}: a moon and a few stars sit behind it`);
      eq(b.edit, 'false', 'the edit control starts closed');
      await p.evaluate(axeSrc);
      const v = await p.evaluate(async () => (await axe.run(document.querySelector('#hero'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations
        .filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ':' + x.nodes.length));
      eq(v, [], `${at}: axe on the banner`);
      await p.click('#hero [data-act="prayer-edit"]'); await settle(p, 400);
      const e = await p.evaluate(() => ({ chips: [...document.querySelectorAll('#hero .ptile')].filter(t => t.getBoundingClientRect().width > 2).length, banner: !!document.querySelector('#hero .prayer-done'),
        exp: document.querySelector('#hero [data-act="prayer-edit"]').getAttribute('aria-expanded') }));
      eq(e, { chips: 5, banner: true, exp: 'true' }, `${at}: «تعديل» shows the five prayers again under the banner`);
      eq(p.errs, []); await p.ctx.close();
    });

    await test(`${at}: opening the status picker and filling the adhkar and sunnah do not change the card's height`, async () => {
      const p = await open(lang, theme, AFTERNOON);
      for (const n of [0, 1, 3]) {
        const base = await read(p, LOG[n]);
        const tile = n ? 'fajr' : 'maghrib';
        const opened = await read(p, LOG[n], { open: tile });
        eq(opened.hero, base.hero, `${at}: at ${n} logged, opening the picker on ${tile} keeps #hero at ${base.hero}`);
        const opened2 = await read(p, LOG[n], { open: 'isha' });
        eq(opened2.hero, base.hero, `${at}: at ${n} logged, opening the picker on isha keeps #hero at ${base.hero}`);
        const full = await read(p, LOG[n], { full: true });
        eq(full.hero, base.hero, `${at}: at ${n} logged, all adhkar and sunnah recorded keeps #hero at ${base.hero}`);
        eq(full.moresH, base.moresH, `${at}: the adhkar and sunnah row stays one line`);
        ok(full.moresOver <= 0 && base.moresOver <= 0, `${at}: and nothing in it runs past the card: ${full.moresOver}`);
      }
      eq(p.errs, []); await p.ctx.close();
    });

    await test(`${at}: tapping still logs, and undo puts the row back`, async () => {
      const p = await open(lang, theme, AFTERNOON, LOG[3]);
      const before = await read(p, LOG[3]);
      await p.click('#hero .ptile[data-p="maghrib"]'); await settle(p, 400);
      await p.click('#hero .popts [data-act="prayer-set"][data-s="ontime"]'); await settle(p, 800);
      const after = await p.evaluate(() => ({ rec: state.days[state.day].prayers.maghrib || null, chip: document.querySelector('#hero .ptile[data-p="maghrib"]').classList.contains('chip'),
        row: +document.querySelector('#hero .prayers').getBoundingClientRect().height.toFixed(1), hero: +document.querySelector('#hero').getBoundingClientRect().height.toFixed(1) }));
      eq([after.rec, after.chip], ['ontime', true], `${at}: the tap logged Maghrib and it became a chip`);
      ok(after.hero <= before.hero, `${at}: the card did not grow: ${before.hero} -> ${after.hero}`);
      ok(await p.locator('[data-act="hui-undo"]').count() === 1, 'an Undo button is offered');
      await p.click('[data-act="hui-undo"]'); await settle(p, 800);
      const back = await p.evaluate(() => ({ rec: (state.days[state.day].prayers || {}).maghrib || null, chip: document.querySelector('#hero .ptile[data-p="maghrib"]').classList.contains('chip'),
        hero: +document.querySelector('#hero').getBoundingClientRect().height.toFixed(1) }));
      eq(back, { rec: null, chip: false, hero: before.hero }, `${at}: undo removed the record and the row is as it was`);
      /* the fifth log turns the row into the banner, and undo brings the row back */
      await p.click('#hero .ptile[data-p="maghrib"]'); await settle(p, 400);
      await p.click('#hero .popts [data-act="prayer-set"][data-s="ontime"]'); await settle(p, 800);
      await p.click('#hero .ptile[data-p="isha"]'); await settle(p, 400);
      await p.click('#hero .popts [data-act="prayer-set"][data-s="mosque"]'); await settle(p, 800);
      eq(await p.evaluate(() => !!document.querySelector('#hero .prayer-done') && !document.querySelector('#hero .ptile')), true, `${at}: the fifth log shows the banner`);
      await p.click('[data-act="hui-undo"]'); await settle(p, 800);
      eq(await p.evaluate(() => ({ banner: !!document.querySelector('#hero .prayer-done'), isha: (state.days[state.day].prayers || {}).isha || null })), { banner: false, isha: null }, `${at}: undo takes the banner away again`);
      eq(p.errs, []); await p.ctx.close();
    });
  }

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
