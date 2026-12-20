// The prayer card: #78 one time for the next prayer, #79 the name's approved size and a readable status line, #80 the
// weather block's three states, #81 one primary action for recording a prayer. Phone 390x844 throughout: the app is a
// phone app, so a desktop width is not measured here. Synthetic data only, network blocked where weather is involved.
const { serve, launch, settle, test, eq, ok, summary, unfold } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const INTERESTS = ['islam', 'video', 'family', 'personal', 'science'];
  const ctxAt = async (iso, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.width || 390, height: opts.height || 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.explore = { interests: INTERESTS };
    if (opts.lang) d.settings.lang = opts.lang;
    if (opts.edit) opts.edit(d);
    await ctx.route('**/api.open-meteo.com/**', r => r.abort());
    await ctx.addInitScript(([x, l]) => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); if (l) localStorage.setItem('hayati-lang', l); }, [JSON.stringify(d), opts.lang || '']);
    return ctx;
  };
  const open = async (ctx, route = 'today') => {
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|open-meteo/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + route); await settle(p, 3000); if (route === 'today') await unfold(p); return p;
  };
  const cardIds = p => p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));

  /* ---------- #78: one computed time per prayer per day, printed the same by the line and the tile ---------- */
  await test('#78: the next-prayer line and its tile print one time, on every day of a year and every calculation method', async () => {
    const METHODS = ['egypt', 'mwl', 'isna', 'karachi', 'ummalqura'];
    const DAYS = [];
    for (let m = 0; m < 12; m++) DAYS.push(`2026-${String(m + 1).padStart(2, '0')}-${String(3 + m).padStart(2, '0')}`);
    let checked = 0, tomorrows = 0;
    for (const method of METHODS) {
      const ctx = await ctxAt('2026-01-01T09:00:00+02:00', { edit: d => { d.settings.prayer = { city: 'giza', method }; } });
      const p = await open(ctx);
      for (const day of DAYS) for (const hour of ['02:30', '20:45']) {   /* before Fajr, and after Isha */
        await ctx.clock.setFixedTime(new Date(`${day}T${hour}:00+02:00`));
        const r = await p.evaluate(() => {
          state.day = todayKey(); state.openPrayer = null; render();
          const np = nextPrayer(), nameEl = document.querySelector('#np-name'), inEl = document.querySelector('#np-in');
          const lineName = nameEl ? nameEl.textContent.trim() : '';
          const lineTime = inEl ? inEl.textContent.split('\u00b7').pop().trim() : '';
          const tiles = [...document.querySelectorAll('#hero .ptile')].map(b => ({ ar: b.querySelector('.ar').textContent.trim(), tm: b.querySelector('.tm').textContent.trim(), st: b.querySelector('.st').textContent.trim() }));
          const when = document.getElementById('np-when');
          return { day: state.day, npName: pName(np.p), npDay: np.day,
            lineName, lineTime, want: fmtTime(np.at), independent: fmtTime(prayerTimes(np.day)[np.p.k]),
            tile: tiles.find(t => t.ar === pName(np.p)) || null, when: when ? when.textContent.trim() : null,
            tomorrowWord: L('بكرة', 'Tomorrow') };
        });
        const at = `${method} ${day} ${hour}`;
        eq(r.lineName, r.npName, at + ': the line names the next prayer');
        eq(r.lineTime, r.want, at + ': the line prints the time of the day it counts down to');
        eq(r.lineTime, r.independent, at + ': and that time is the one an independent recomputation gives');
        ok(r.tile, at + ': the tile for that prayer is on the card');
        eq(r.tile.tm, r.lineTime, at + ': the tile prints the same string as the line');
        if (r.npDay !== r.day) {
          tomorrows++;
          ok(r.when, at + ': the line says the prayer is tomorrow');
          eq(r.tile.st, r.tomorrowWord, at + ': and its tile says tomorrow instead of a record state');
        } else {
          eq(r.when, null, at + ': no tomorrow marker when the prayer is today');
          ok(r.tile.st !== r.tomorrowWord, at + ': and the tile keeps its record state');
        }
        checked++;
      }
      eq(p.errs, []); await ctx.close();
    }
    ok(tomorrows > 0, 'the after-Isha case was actually covered: ' + tomorrows);
    console.log(`      #78: ${checked} day/method/hour combinations checked, ${tomorrows} of them after Isha`);
  });

  /* ---------- #79: the approved name size, and a status line that passes 4.5:1 ---------- */
  await test('#79: the prayer name is at its approved size and the status line passes 4.5:1, in both languages and both themes', async () => {
    for (const lang of ['ar', 'en']) for (const theme of ['light', 'dark']) {
      const ctx = await ctxAt('2026-12-06T09:10:00Z', { lang });
      const p = await open(ctx);
      await p.evaluate(t => { document.documentElement.setAttribute('data-theme', t); render(); }, theme);
      await settle(p, 500);
      eq(await p.evaluate(() => document.documentElement.lang), lang, lang + '/' + theme + ': the app is in that language');
      const r = await p.evaluate(() => {
        const px = s => parseFloat(s), num = s => (s.match(/[\d.]+/g) || []).map(Number);
        const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
        const over = (fg, bg) => { const a = fg.length > 3 ? fg[3] : 1; return [0, 1, 2].map(i => Math.round(fg[i] * a + bg[i] * (1 - a))); };
        const hcs = getComputedStyle(document.querySelector('#hero'));
        const hex = h => { h = h.trim().replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
        const night = hex(hcs.getPropertyValue('--night')), night2 = hex(hcs.getPropertyValue('--night-2'));
        const lighter = lum(night) > lum(night2) ? night : night2;   /* the worst end of the card's own gradient for light text */
        const name = document.querySelector('#np-name');
        const statuses = [...document.querySelectorAll('#hero .ptile')].map(t => {
          const st = t.querySelector('.st'), cs = getComputedStyle(st), raw = getComputedStyle(t).backgroundColor;
          const bg = raw.startsWith('rgb(') ? num(raw).slice(0, 3) : over(num(raw), lighter);
          return { text: st.textContent.trim(), size: px(cs.fontSize), opacity: +cs.opacity, contrast: ratio(num(cs.color).slice(0, 3), bg) };
        });
        return { name: px(getComputedStyle(name).fontSize), arabic: name.classList.contains('arf'), statuses };
      });
      const at = lang + '/' + theme;
      if (r.arabic) ok(r.name >= 44, at + ': the Arabic name is at the approved 44px, got ' + r.name);
      else ok(r.name >= 32, at + ': the Latin name is at its size, got ' + r.name);
      for (const s of r.statuses) {
        eq(s.opacity, 1, at + ': the status text is not faded: ' + s.text);
        ok(s.size >= 12, at + ': the status text is at least 12px, got ' + s.size + ' (' + s.text + ')');
        ok(s.contrast >= 4.5, at + `: the status text measures ${s.contrast.toFixed(2)}:1, under 4.5:1 ("${s.text}")`);
      }
      eq(p.errs, []); await ctx.close();
    }
  });

  /* ---------- #80: the weather block, with its decided rules ---------- */
  await test('#80: cold, warm and missing render at the same card height, the chip is the only temperature, and 10 degrees decides', async () => {
    const ctx = await ctxAt('2026-12-06T09:10:00Z', { edit: d => { d.settings.prayer = Object.assign({}, d.settings.prayer, { city: 'giza' }); d.settings.weatherCityPicked = true; } });
    const p = await open(ctx);
    const read = async rec => {
      await p.evaluate(r => { if (r) localStorage.setItem('hayati-weather-v1', JSON.stringify(r)); else localStorage.removeItem('hayati-weather-v1'); render(); }, rec);
      await settle(p, 500);
      return p.evaluate(() => { const hero = document.querySelector('#hero'), wx = document.querySelector('#hero .wx');
        return { h: Math.round(hero.getBoundingClientRect().height), wx: wx ? wx.innerText.replace(/\s+/g, ' ').trim() : null,
          deg: [...hero.querySelectorAll('*')].filter(e => e.children.length === 0 && /\u00b0/.test(e.textContent)).length,
          warmLine: !!document.querySelector('#hero .wx-line') }; });
    };
    const now = await p.evaluate(() => Date.now());
    const cold = await read({ city: 'giza', at: now, t: 9, feels: 8, code: 0 });
    const boundary = await read({ city: 'giza', at: now, t: 10, feels: 10, code: 0 });
    const warm = await read({ city: 'giza', at: now, t: 22, feels: 21, code: 0 });
    const missing = await read(null);
    eq([boundary.h, warm.h, missing.h], [cold.h, cold.h, cold.h], 'the prayer card keeps one height in the cold, at the threshold, warm and missing states: ' + JSON.stringify([cold.h, boundary.h, warm.h, missing.h]));
    ok(cold.deg === 1 && cold.wx, 'the cold state shows one temperature in the chip: ' + JSON.stringify(cold));
    eq(cold.warmLine, true, 'feels-like 8 is cold: the warm line is there');
    eq(boundary.warmLine, true, 'feels-like 10 is still cold: the threshold is 10, inclusive');
    eq(warm.warmLine, false, 'feels-like 21 is warm: no warm line');
    eq([warm.deg, missing.deg], [1, 0], 'the temperature appears once when there is a reading and not at all when there is none');
    eq(missing.wx, null, 'no placeholder, no dash and no prompt when there is no reading');
    /* the city picker is what the block reads: the reading is for Giza, so a move to Alexandria hides it until one arrives */
    await p.evaluate(() => { location.hash = '#settings'; }); await settle(p, 1200);
    await p.selectOption('#p-city', 'alex'); await settle(p, 800);
    await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 1200);
    const moved = await p.evaluate(() => ({ city: HayatiWeather.city().key, chip: !!document.querySelector('#hero .wx') }));
    eq(moved.city, 'alex', 'the picker sets the city the block reads');
    eq(moved.chip, false, 'a reading from the old city is not shown for the new one');
    await p.evaluate(() => { localStorage.setItem('hayati-weather-v1', JSON.stringify({ city: 'alex', at: Date.now(), t: 18, feels: 17, code: 0 })); render(); });
    await settle(p, 500);
    const back = await p.evaluate(() => { const wx = document.querySelector('#hero .wx'); return wx ? wx.innerText.replace(/\s+/g, ' ') : null; });
    ok(back && /18\u00b0/.test(back), 'the reading for the chosen city is the one the chip shows: ' + back);
    eq(p.errs, []); await ctx.close();
  });

  /* ---------- #81: one primary action, the rest secondary, the destructive one separated and confirmed ---------- */
  await test('#81, #115: only a recorded status is primary, and the recorded status tapped again clears it', async () => {
    const ctx = await ctxAt('2026-12-06T09:10:00Z');
    const p = await open(ctx);
    const status = p_ => p_.evaluate(() => document.querySelector('#hero .ptile[data-p="maghrib"] .st').innerText.trim());
    const readPopts = () => p.evaluate(() => {
      const box = document.querySelector('.popts'), hint = document.querySelector('.popts-hint');
      return { open: !!box, hint: hint ? hint.innerText.replace(/\s+/g, ' ').trim() : null,
        btns: box ? [...box.querySelectorAll('.btn')].map(b => { const r = b.getBoundingClientRect();
          return { t: b.innerText.trim(), primary: b.classList.contains('primary'), act: b.dataset.act, s: b.dataset.s, pressed: b.getAttribute('aria-pressed'),
            top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
            /* the label's own width against the space inside the button: a Range measures the text, not the box */
            textW: Math.round((() => { const g = document.createRange(); g.selectNodeContents(b); return g.getBoundingClientRect().width; })()),
            inner: Math.round(b.clientWidth - parseFloat(getComputedStyle(b).paddingLeft) - parseFloat(getComputedStyle(b).paddingRight)) }; }) : [],
        clearAnywhere: !!document.querySelector('[data-act="prayer-clear"]') };
    });
    const unrecorded = await status(p);
    await p.click('[data-act="prayer-open"][data-p="maghrib"]'); await settle(p, 400);
    let s = await readPopts();
    const ordinary = s.btns[0].t;
    eq(s.btns.length, 4, 'four statuses and nothing else: ' + JSON.stringify(s.btns.map(b => b.t)));
    /* #115: nothing is recorded, so nothing may look chosen: no filled button and none pressed, «في وقتها» still first */
    eq(s.btns.filter(b => b.primary).length, 0, 'no primary while nothing is recorded: ' + JSON.stringify(s.btns.filter(b => b.primary).map(b => b.t)));
    eq(s.btns.map(b => b.pressed), ['false', 'false', 'false', 'false'], 'no status is pressed while nothing is recorded');
    eq(s.btns[0].s, 'ontime', 'the ordinary case still comes first');
    eq(await p.evaluate(() => ((state.days[state.day] || {}).prayers || {}).maghrib || null), null, 'opening the sheet records nothing');
    eq(s.btns.every(b => b.act === 'prayer-set'), true, 'every button is a status, there is no other action');
    eq(new Set(s.btns.map(b => b.top)).size, 1, 'all four statuses sit on one row: tops ' + JSON.stringify(s.btns.map(b => b.top)));
    for (const b of s.btns) { ok(b.h >= 44, `${b.t} is ${b.h}px tall`); ok(b.w >= 60, `${b.t} is ${b.w}px wide`); ok(b.textW <= b.inner + 1, `${b.t} fits its button: text ${b.textW}px in ${b.inner}px`); }
    eq(s.clearAnywhere, false, 'no clear-record control anywhere');
    eq(s.hint, null, 'no undo line while nothing is recorded');
    await p.click('[data-act="prayer-set"][data-p="maghrib"][data-s="mosque"]'); await settle(p, 500);
    const recorded = await status(p);
    ok(recorded !== unrecorded, 'the tile shows the recorded state without opening anything: ' + recorded);
    await p.click('[data-act="prayer-open"][data-p="maghrib"]'); await settle(p, 400);
    s = await readPopts();
    eq(s.btns.length, 4, 'still four statuses, nothing below them');
    eq(new Set(s.btns.map(b => b.top)).size, 1, 'still one row once a state is recorded: tops ' + JSON.stringify(s.btns.map(b => b.top)));
    for (const b of s.btns) { ok(b.h >= 44, `${b.t} is ${b.h}px tall`); ok(b.w >= 60, `${b.t} is ${b.w}px wide`); ok(b.textW <= b.inner + 1, `${b.t} fits its button: text ${b.textW}px in ${b.inner}px`); }
    eq(s.btns.filter(b => b.primary).length, 1, 'exactly one primary once a state is recorded');
    const marked = s.btns.find(b => b.primary).t;
    eq(marked, recorded, 'the primary is the recorded state, and its fill is what marks it');
    eq(s.btns.filter(b => b.pressed === 'true').map(b => b.t), [recorded], 'only the recorded status is pressed');
    ok(s.hint && /\u0645\u0633\u062d/.test(s.hint), 'one quiet line says the same status tapped again clears it: ' + s.hint);
    /* a different status replaces the record rather than clearing it */
    await p.click('[data-act="prayer-set"][data-p="maghrib"][data-s="late"]'); await settle(p, 400);
    ok((await status(p)) !== unrecorded, 'another status replaces the record');
    /* the recorded status tapped again is the undo, and the tile visibly goes back */
    await p.click('[data-act="prayer-open"][data-p="maghrib"]'); await settle(p, 400);
    await p.click('[data-act="prayer-set"][data-p="maghrib"][data-s="late"]'); await settle(p, 500);
    eq(await status(p), unrecorded, 'tapping the recorded status again clears the record and the tile says so');
    await p.click('[data-act="prayer-open"][data-p="maghrib"]'); await settle(p, 400);
    s = await readPopts();
    eq(s.hint, null, 'the undo line goes away with the record');
    eq(s.btns.filter(b => b.primary).length, 0, 'no primary once the record is cleared');
    eq(s.btns[0].t, ordinary, 'the order is back to the ordinary case first');
    eq(p.errs, []); await ctx.close();
  });

  /* ---------- #141: the Friday sunan line under the prayer card, on Fridays only ---------- */
  await test('#141: a Friday shows the five sunan under the prayer card, another day shows nothing, and the card stays put', async () => {
    const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
    /* #141 compares where the prayer card sits on two days. The header above it (.home-head) is still 50 px tall when
       settle(p, 500) returns and drops to 27 px about 800 ms in, which moves the card up 23 px: a slow shard read the card
       at 182.59 while the other page had settled at 159.59, and the comparison failed with nothing wrong in the app. Read
       the card's own box until it has held still for 600 ms and at least 1200 ms have passed, so both pages are measured
       after that settle, and never mid-move. */
    const still = p => p.evaluate(() => new Promise(resolve => {
      const h = document.getElementById('hero'); if (!h) return resolve(null);
      const start = performance.now(); let last = null, since = start;
      const tick = () => {
        const v = Math.round(h.getBoundingClientRect().top * 100) / 100;
        if (v !== last){ last = v; since = performance.now(); }
        else if (performance.now() - since >= 600 && performance.now() - start >= 1200) return resolve(v);
        if (performance.now() - start >= 4000) return resolve(last);
        requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }));
    const look = p => p.evaluate(() => {
      const row = document.getElementById('fri-row'), hero = document.getElementById('hero');
      return { row: !!row, rows: document.querySelectorAll('.fri-row').length, heroTop: hero.getBoundingClientRect().top, heroFirst: document.querySelector('#main section.card') === hero,
        after: row ? row.previousElementSibling === hero : null, cards: [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean),
        items: row ? [...row.children].filter(c => c.tagName === 'SPAN').map(c => ({ emojiHidden: c.firstElementChild && c.firstElementChild.getAttribute('aria-hidden') === 'true', label: c.textContent.replace(c.firstElementChild ? c.firstElementChild.textContent : '', '').trim() })) : [],
        want: FRIDAY.map(x => L(x.sa, x.se)), controls: row ? row.querySelectorAll('button, a, input').length : 0,
        hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    });
    for (const theme of ['light', 'dark']) {
      /* Thursday 10 Dec and Friday 11 Dec 2026, 10:00 in Cairo */
      const thu = await ctxAt('2026-12-10T08:00:00Z'), pt = await open(thu);
      await pt.evaluate(t => { document.documentElement.setAttribute('data-theme', t); render(); }, theme); await settle(pt, 500); await still(pt);
      const a = await look(pt);
      eq(a.rows, 0, theme + ': Thursday: no Friday line and nothing left in its place');
      const fri = await ctxAt('2026-12-11T08:00:00Z'), pf = await open(fri);
      await pf.evaluate(t => { document.documentElement.setAttribute('data-theme', t); render(); }, theme); await settle(pf, 500); await still(pf);
      const b = await look(pf);
      ok(b.row, theme + ': Friday: the line is there');
      ok(b.heroFirst && b.after, theme + ': the prayer card is still the first card and the line sits right under it');
      eq(b.heroTop, a.heroTop, theme + ': the prayer card has not moved');
      eq(b.cards, a.cards, theme + ': the cards and their order are the same as on Thursday');
      eq(b.items.map(i => i.label), b.want, theme + ': the five sunan of the app\'s own Friday set, each with its text label');
      ok(b.items.every(i => i.emojiHidden), theme + ': every emoji is hidden from screen readers, so the label carries it');
      eq(b.controls, 0, theme + ': a reminder, nothing to tap');
      ok(!b.hscroll && !a.hscroll, theme + ': no horizontal scroll at 390');
      await pf.addScriptTag({ content: axeSrc });
      const v = await pf.evaluate(async () => (await axe.run({ include: [['#fri-row']] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id));
      eq(v, [], theme + ': axe finds nothing critical or serious on the line');
      if (theme === 'light') await pf.screenshot({ path: require('path').join(require('os').tmpdir(), 'hayati-141-friday-390.png') });
      eq(pt.errs, []); eq(pf.errs, []); await thu.close(); await fri.close();
    }
  });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
