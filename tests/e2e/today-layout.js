// Today's layout, fixed in .26 after the owner's four notes: the prayer card was half the screen, the Today card had a brown
// side bar and was a screen tall, today's discoveries came back, and the way into free time ("got time?", "picking up your
// phone?") sat a screen and a half down with four of its six options off screen. Phone size 390x844, synthetic data only.
const { serve, launch, settle, test, eq, ok, summary, unfold } = require('./lib');
const { populated } = require('../fixtures/populated');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const INTERESTS = ['islam', 'video', 'family', 'personal', 'science'];
  const ctxAt = async (iso, edit, width = 390, height = 844) => {
    const ctx = await browser.newContext({ viewport: { width, height }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(new Date(iso));
    const d = populated('2026-12-06'); d.settings.explore = { interests: INTERESTS }; if (edit) edit(d);
    await ctx.addInitScript(x => { if (location.protocol === 'about:') return; if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', x); }, JSON.stringify(d));
    return ctx;
  };
  const open = async (ctx, route = 'today') => {
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx; p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(url + '#' + route); await settle(p, 3000); return p;
  };
  /* the area above the fixed bottom bar */
  const visibleBottom = p => p.evaluate(() => { const bars = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().top > innerHeight / 2 && e.getBoundingClientRect().width > innerWidth * 0.8); return bars.length ? Math.min(...bars.map(e => e.getBoundingClientRect().top)) : innerHeight; });

  await test('the prayer card is about a quarter of the screen, and everything it held is one tap away', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    /* frame seven (owner-approved): the card carries the weather chip and the larger prayer name, so the quarter-of-the-screen bound moves to a third */
    const h = await p.evaluate(() => Math.round(document.querySelector('#hero').getBoundingClientRect().height)); ok(h <= 285, 'prayer card height ' + h + ' px (was 368 before .26)');
    eq(await p.locator('#hero .ptile').count(), 0, 'the next prayer only until it is opened'); await unfold(p);
    eq(await p.locator('#hero .ptile').count(), 5, 'five prayers');
    /* frame seven: the name owns the row and the countdown sits directly under it, in the same column */
    ok(await p.evaluate(() => { const n = document.querySelector('#np-name').getBoundingClientRect(), t = document.querySelector('#np-in').getBoundingClientRect();
      return t.top >= n.bottom - 6 && t.top - n.bottom < 40 && Math.abs(t.right - n.right) < 24; }), 'the countdown sits under the prayer name, in its column');
    ok(!(await p.locator('#hero .hero-meta').isVisible()), 'sunrise and method folded');
    await p.click('#meta-details summary'); ok(await p.locator('#hero .hero-meta').isVisible(), 'one tap shows sunrise and the method');
    for (const id of ['adh-details', 'sun-details']) ok(await p.locator(`#${id} summary`).isVisible(), id + ' is one tap away');
    eq(p.errs, []); await p.ctx.close(); });

  await test('the Today card: no coloured side bar, a short Now block, and no prayer suggestion that repeats the prayer card', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const r = await p.evaluate(() => ({
      bars: [...document.querySelectorAll('#context, #context *')].filter(e => parseFloat(getComputedStyle(e).borderInlineStartWidth) > 1.5 && getComputedStyle(e).borderInlineStartColor !== getComputedStyle(e).borderInlineEndColor).map(e => e.className),
      now: document.querySelector('#now') ? Math.round(document.querySelector('#now').getBoundingClientRect().height) : 0,
      prayerIds: [...document.querySelectorAll('#now [data-id]')].map(b => b.dataset.id).filter(id => /^prayer-/.test(id)) }));
    eq(r.bars, [], 'no element in the Today card has a coloured side bar'); ok(r.now > 0 && r.now <= 120, 'Now block ' + r.now + ' px (was 219)'); eq(r.prayerIds, [], 'no prayer suggestion in Now');
    /* 15 minutes before a prayer the engine's top suggestion is that prayer; Today shows the next one down, or nothing */
    const q = await open(await ctxAt('2026-12-06T14:45:00Z'));
    const s = await q.evaluate(() => ({ top: HayatiContext.pick(nowContext(), nowStore(), []).id, shown: [...document.querySelectorAll('#now [data-act=now-go]')].map(b => b.dataset.id) }));
    ok(/^prayer-soon:/.test(s.top), 'the engine still ranks the prayer first: ' + s.top); ok(!s.shown.some(id => /^prayer-/.test(id)), 'but Today does not repeat it: ' + JSON.stringify(s.shown));
    eq(await q.locator('#now [data-act=now-off]').count() <= 1, true); eq(p.errs.concat(q.errs), []); await p.ctx.close(); await q.ctx.close(); });

  /* 2026-12-16.05 (owner): the Quran tile is the grid's first tile and the card grew a row, so the first screen holds the
     prayer card and every tile; the calm row is still on the card but may sit just below the first screen. */
  await test('picking up the phone: the free-time card is right under the prayer card, the prayer card and every tile, the Quran tile first, are on the first screen, and the calm row is still there', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const order = await p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean)); eq(order.slice(0, 3), ['hero', 'free', 'context']);
    const bottom = await visibleBottom(p);
    const r = await p.evaluate(b => ({ tiles: [...document.querySelectorAll('#free .dc-go, #free .free-quick a')].map(t => { const x = t.getBoundingClientRect(); return { t: t.innerText.replace(/\s+/g, ' ').trim(), grid: t.classList.contains('dc-go'), ok: x.top >= 0 && x.bottom <= b && x.left >= 0 && x.right <= innerWidth }; }),
      hero: (() => { const x = document.querySelector('#hero').getBoundingClientRect(); return x.top >= 0 && x.bottom <= b; })(), first: document.querySelector('#free .dc-grid > .dc-go').classList.contains('dc-quran'),
      sideways: (() => { const g = document.querySelector('#free .dc-grid'); return g.scrollWidth > g.clientWidth + 1; })(), oldPause: !!document.querySelector('.pz-entry') }), bottom);
    const grid = r.tiles.filter(t => t.grid); eq(grid.filter(t => t.ok).length, grid.length, 'tiles off screen: ' + JSON.stringify(grid.filter(t => !t.ok).map(t => t.t)));
    ok(r.hero, 'the prayer card is on the first screen'); ok(r.first, 'the Quran tile is the first tile in the grid');
    ok(r.tiles.length >= 9, 'seven ways in plus the calm minute and the feed: ' + r.tiles.length); ok(!r.sideways, 'nothing to swipe sideways'); ok(!r.oldPause, 'the old pause card is gone');
    ok(r.tiles.some(t => /دقيقة هدوء/.test(t.t)) && r.tiles.some(t => /الفيد الصحي/.test(t.t)), 'calm minute and the healthy feed');
    ok(r.tiles.some(t => /احفظ وراجع القرآن/.test(t.t)), 'and the Quran memorisation and revision tile (.05)');
    /* 2026-12-10.26: #quick is removed, so the card no longer carries a «عندي 5 دقايق» door to it */
    ok(!r.tiles.some(t => /عندي 5 دقايق/.test(t.t)), 'no five-minutes door once the quick screen is gone');
    await p.click('#free .free-quick a[href="#pause"]'); await settle(p, 800); eq(await p.evaluate(() => location.hash), '#pause');
    /* at night the feed is not offered */
    const n = await open(await ctxAt('2026-12-06T21:30:00Z'));
    eq(await n.locator('#free a[href="#feed"]').count(), 0, 'no feed at night'); ok(await n.locator('#free a[href="#pause"]').count() === 1, 'the calm minute stays');
    eq(p.errs.concat(n.errs), []); await p.ctx.close(); await n.ctx.close(); });

  /* 2026-12-10.26: the quick screen is removed. The pause flow used to offer «عندي 5 دقايق», which logged a resist and
     then opened #quick. The choice is gone with the screen, and this proves what is left: no offered choice asks for the
     quick route, and every choice that is still offered opens something (a route change or the done card) after its
     resist is logged. It fails on the code before the change, where «عندي 5 دقايق» was one of the five choices. */
  await test('the pause choices no longer offer the quick screen, and every choice that logs a resist still opens something', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'), 'pause');
    const offered = await p.evaluate(() => { const out = {}; const trigs = [null].concat(TRIGGERS.map(t => t[0]));
      for (const t of trigs){ state.pz = { step: 'choose', trig: t }; out[t || 'none'] = pauseOptions().map(o => o.k); } return out; });
    ok(!Object.values(offered).some(ks => ks.includes('quick')), 'no choice asks for the quick route: ' + JSON.stringify(offered));
    const rows = [];
    for (const k of offered.none) {
      await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 300);
      await p.evaluate(() => { location.hash = '#pause'; }); await settle(p, 900);
      await p.evaluate(() => { if (state.pz){ state.pz.step = 'choose'; state.pz.trig = null; } render(); }); await settle(p, 200);
      const before = await p.evaluate(() => urgeOf(todayKey()).ok || 0);
      await p.evaluate(k => { const b = [...document.querySelectorAll('[data-act="pz-do"]')].find(x => x.dataset.k === k); if (b) b.click(); }, k);
      await settle(p, 700);
      const after = await p.evaluate(() => ({ hash: location.hash, ok: urgeOf(todayKey()).ok || 0, step: state.pz && state.pz.step }));
      const opened = after.hash !== '#pause' || after.step === 'done';
      rows.push({ k, hash: after.hash, step: after.step, resist: after.ok - before });
      ok(opened, 'choice ' + k + ' opens something: ' + JSON.stringify(after));
      ok(!(after.ok > before) || opened, 'a resist is only logged by a choice that opens something: ' + k);
    }
    ok(rows.length >= 3, 'choices exercised: ' + JSON.stringify(rows));
    eq(p.errs, []); await p.ctx.close(); });

  const cardOrder = p => p.evaluate(() => [...document.querySelectorAll('#main section.card')].map(s => s.id).filter(Boolean));
  await test('the free-time card is pinned under the prayer card: no preset, saved order or hidden list moves or hides it, and every other card stays customizable', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z', d => { d.settings.todayOrder = ['priorities', 'quran', 'free', 'context']; d.settings.todayHidden = ['free', 'pause', 'gym']; }));
    eq((await cardOrder(p)).slice(0, 2), ['hero', 'free'], 'a saved order and a hidden list that name it do not move or hide it');
    /* #74: the customizer is on Personalization now */
    await p.evaluate(() => { location.hash = '#personalize'; }); await settle(p, 800);
    await p.evaluate(() => { state.custToday = true; render(); }); await settle(p, 300);
    const row = await p.evaluate(() => { const box = document.querySelector('[data-act="cust-card"][data-id="free"]'), li = box.closest('li'), next = li.nextElementSibling;
      return { checked: box.checked, disabled: box.disabled, moves: li.querySelectorAll('[data-act="cust-move"]').length, nextUp: next.querySelector('[data-act="cust-move"][data-d="-1"]').disabled }; });
    eq(row, { checked: true, disabled: true, moves: 0, nextUp: true }, 'in the customizer it is shown as fixed: no switch, no arrows, and nothing can move above it');
    eq(await p.evaluate(() => [moveTodayCard('free', 1), moveTodayCard(todayOrder()[1], -1)]), [null, null], 'moves that would displace it are refused');
    for (const preset of ['full', 'balanced', 'focused']) {
      await p.click(`[data-act="cust-preset"][data-p="${preset}"]`); await settle(p, 400);
      eq(await p.evaluate(() => todayOrder()[0]), 'free', preset + ' keeps it first');
    }
    /* the other cards: hide one, move one, and it all survives a reload */
    /* a card that is in the customizer and currently shown: play */
    await p.click('[data-act="cust-preset"][data-p="full"]'); await settle(p, 400);
    await p.click('[data-act="cust-card"][data-id="play"]'); await settle(p, 400);
    ok(!(await p.evaluate(() => todayShown())).includes('play'), 'another card can still be hidden');
    const before = await p.evaluate(() => todayOrder()); await p.click('[data-act="cust-move"][data-id="context"][data-d="1"]'); await settle(p, 400);
    const after = await p.evaluate(() => todayOrder()); ok(after.indexOf('context') === before.indexOf('context') + 1, 'another card can still be moved: ' + JSON.stringify(after.slice(0, 4)));
    await p.reload(); await settle(p, 2000);
    await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 1200);
    const o = await cardOrder(p); eq(o.slice(0, 2), ['hero', 'free'], 'after a reload'); ok(!(await p.evaluate(() => todayShown())).includes('play'), 'the hidden card stays hidden');
    ok(!(await p.evaluate(() => state.settings.todayHidden.includes('free'))), 'it is never saved as hidden'); eq(p.errs, []); await p.ctx.close(); });

  await test('in-app navigation: a discovery seen on Today is not drawn again after another page and back, without a reload; a redraw in the same visit keeps it', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const drawn = () => p.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen));
    const ids = await drawn(); ok(ids.length >= 1, 'discoveries on the first visit'); await p.evaluate(() => { window.__sameDocument = 1; });
    await p.evaluate(() => document.querySelector('#picks').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
    await p.evaluate(() => render()); await settle(p, 300); eq(await drawn(), ids, 'a redraw in the same visit does not pull them from under you');
    for (const route of ['explore', 'prayers', 'life']) {
      await p.evaluate(r => { location.hash = '#' + r; }, route); await settle(p, 1500);
      await p.evaluate(() => { location.hash = '#today'; }); await settle(p, 1500);
      eq(await drawn(), [], `back from #${route}: nothing seen is drawn again`); ok(/شفت اكتشافات النهارده/.test(await p.locator('#picks').innerText()), 'the short line instead');
    }
    eq(await p.evaluate(() => window.__sameDocument), 1, 'all of it without a reload');
    /* an item that was drawn but never on screen is not lost by leaving: it is still offered on the next visit */
    const q = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const unseen = await q.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen));
    await q.evaluate(() => { location.hash = '#explore'; }); await settle(q, 1500); await q.evaluate(() => { location.hash = '#today'; }); await settle(q, 1500);
    eq(await q.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen)), unseen, 'never-seen picks come back until they are seen');
    eq(p.errs.concat(q.errs), []); await p.ctx.close(); await q.ctx.close(); });

  await test('exposure is not consumption: a Today glance is recorded as seen-as-preview, never as consumed or known; a full sighting in Explore still counts', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z'));
    const ids = await p.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen));
    await p.evaluate(() => document.querySelector('#picks').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
    const r = await p.evaluate(ids => ids.map(id => { const rec = state.library[id], it = exLookup(id);
      return { st: rec && rec.st, e: rec && rec.e, c: !!(rec && rec.c), k: !!(rec && rec.k), consumed: HayatiExplore.isConsumed(rec, it), known: HayatiExplore.knowledgeOf(it).some(k => exKnown().has(k)) }; }), ids);
    for (const x of r) eq(x, { st: 'seen', e: 1, c: false, k: false, consumed: false, known: false }, 'a preview sighting');
    /* an item that fits whole on a card (synthetic, added to the in-page index): seen only as a preview it stays
       unconsumed; seen whole, it is consumed and its knowledge known */
    const up = await p.evaluate(() => { const it = { id: 'test-whole-hadith', type: 'hadith', title: 'synthetic', knowledge: ['test-k-whole'] }; FEATURED.byId[it.id] = it;
      libSeenQuiet([it.id], new Set([it.id])); const a = Object.assign({}, state.library[it.id]), ca = HayatiExplore.isConsumed(a, it);
      libSeenQuiet([it.id]); const b = Object.assign({}, state.library[it.id]);
      return { a: { e: a.e, c: !!a.c, consumed: ca }, b: { e: b.e, c: !!b.c, consumed: HayatiExplore.isConsumed(b, it), known: HayatiExplore.knowledgeOf(it).every(k => exKnown().has(k)) } }; });
    eq(up.a, { e: 1, c: false, consumed: false }, 'preview only'); eq(up.b, { e: undefined, c: true, consumed: true, known: true }, 'then seen whole');
    /* opening a preview-only item moves it on: the preview mark goes */
    eq(await p.evaluate(id => { libTouch(id, 'opened'); return state.library[id].e; }, ids[0]), undefined, 'opened is past a preview');
    eq(p.errs, []); await p.ctx.close(); });

  await test("today's discoveries never come back: a glance counts, the same day shows a short line instead, and the next days bring new ones", async () => {
    const ctx = await ctxAt('2026-12-06T06:00:00Z'); const p = await open(ctx); const seen = new Set(), met = new Set();
    const know = ids => p.evaluate(ids => ids.flatMap(id => HayatiExplore.knowledgeOf(exLookup(id) || { id })), ids);
    for (let day = 0; day < 6; day++) {
      const ds = new Date(Date.UTC(2026, 11, 6 + day)).toISOString().slice(0, 10);
      for (const hour of ['06', '18']) {
        await ctx.clock.setFixedTime(new Date(`${ds}T${hour}:00:00Z`)); await p.goto('about:blank'); await p.goto(url + '#today'); await settle(p, 3000);
        const ids = await p.evaluate(() => [...document.querySelectorAll('#picks [data-seen]')].map(a => a.dataset.seen));
        if (hour === '06') { ok(ids.length >= 1, `${ds}: new discoveries in the morning`); for (const k of await know(ids)) ok(!met.has(k), `${ds}: ${k} was already met in another form`); }
        else { eq(ids, [], `${ds} evening: nothing seen this morning is drawn again`); ok(/شفت اكتشافات النهارده/.test(await p.locator('#picks').innerText()), 'a short line says so'); }
        for (const id of ids) ok(!seen.has(id), `${ds} ${hour}h: ${id} was already seen`);
        if (ids.length) {
          /* a glance: in view for 0.4 s, then away */
          await p.evaluate(() => document.querySelector('#picks').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
          const rec = await p.evaluate(ids => ids.map(id => ((state.library || {})[id] || {}).e === 1), ids); eq(rec, ids.map(() => true), 'a glance was recorded, as a preview sighting');
          ids.forEach(id => seen.add(id)); (await know(ids)).forEach(k => met.add(k));
        }
      }
    }
    /* discovery no longer offers question-form items (Issue #38), so a day's picks come from a smaller pool */
    ok(seen.size >= 6, 'new items every day: ' + seen.size); eq(p.errs, []); await ctx.close(); });

  await test('the evening review has exactly one entry on the home, in the evening and at night (#73)', async () => {
    /* #73 removed the extra review entry points from the home, so the count is the thing to assert, not a single button */
    const p = await open(await ctxAt('2026-12-06T20:40:00Z', d => { d.settings.sleepAt = '23:00'; }));
    eq(await p.evaluate(() => eveningWindow().on), true, 'the evening window is open');
    eq(await p.evaluate(() => document.querySelectorAll('#main [data-act="wakfa-open"]').length), 1, 'exactly one way into the evening review');
    eq(await p.evaluate(() => document.querySelectorAll('#main #muhasabah-card').length), 1, 'and it is the promoted card');
    const n = await open(await ctxAt('2026-12-06T21:30:00Z', d => { d.settings.sleepAt = '23:00'; }));
    eq(await n.evaluate(() => document.querySelectorAll('#main [data-act="wakfa-open"]').length), 1, 'the night layout has exactly one too, not two');
    eq(p.errs, []); eq(n.errs, []);
    await p.ctx.close(); await n.ctx.close(); });

  await test('a Now suggestion that points at a card the home no longer has takes the person to the page that owns it', async () => {
    const p = await open(await ctxAt('2026-12-06T09:00:00Z'));
    await p.evaluate(() => { HayatiContext.rank = () => [{ id: 'hifz', ar: { title: 'راجع حفظك', why: 'حفظ', cta: 'افتح الحفظ' }, en: { title: 'Your hifz', why: 'hifz', cta: 'Open hifz' }, explain: { ar: 'حفظ', en: 'hifz' }, action: { type: 'scroll', target: 'hifz-search', view: 'quran' } }]; render(); });
    await settle(p, 400);
    eq(await p.locator('#now [data-act="now-go"]').count(), 1, 'the suggestion offers its action');
    await p.click('#now [data-act="now-go"]'); await settle(p, 900);
    /* the scroll is smooth and settle() returns once the page is quiet, which can be mid-scroll: wait for the card to arrive */
    await p.waitForFunction(() => { const e = document.getElementById('hifz-search') || document.querySelector('.qsetup'); if (!e) return false; const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 3000 }).catch(() => {});
    eq(await p.evaluate(() => location.hash), '#quran', 'it goes to the page that owns the card');
    ok(await p.evaluate(() => !!(document.getElementById('hifz-search') || document.querySelector('.qsetup'))), 'the Quran destination is there');
    ok(await p.evaluate(() => { const e = (document.getElementById('hifz-search') || document.querySelector('.qsetup')).getBoundingClientRect(); return e.top < innerHeight && e.bottom > 0; }), 'and it is scrolled into view');
    eq(p.errs, []); await p.ctx.close(); });

  /* 2026-12-16.05: «احفظ وراجع القرآن» on the free-time card. With surahs due it opens the guided revision of #195 on the
     first one still due (the same action as «ابدأ المراجعة»); with none due it says so and opens the Quran journey. */
  const REV = d => { d.settings.hifz = { 2: 10, 3: 10, 4: 10, 5: 10 }; d.settings.hifzCurrent = 2; d.settings.revDays = 2; };
  await test('the Quran tile says how many surahs are due today and opens the guided revision on the first one', async () => {
    const p = await open(await ctxAt('2026-12-06T14:20:00Z', REV)), t = p.locator('#free .dc-quran');
    eq(await t.count(), 1, 'one Quran tile on the card');
    const r = await p.evaluate(() => { const u = revisionFor(todayKey()).units; return { n: u.length, first: u[0].n, a: u[0].parts && u[0].parts.length ? u[0].parts[0][0] : 1, text: document.querySelector('#free .dc-quran').innerText.replace(/\s+/g, ' ').trim() }; });
    eq(r.n, 2, "the seed puts two surahs in today's group"); ok(r.text.includes('احفظ وراجع القرآن') && r.text.includes('سورتين للمراجعة النهارده'), 'label and due line: ' + r.text);
    await t.click(); await p.waitForFunction(h => location.hash === h, `#mushaf/review/${r.first}/${r.a}`);
    await p.locator('[data-act="m-revise-surah"]').waitFor(); eq(await p.locator('.mpn-read').textContent(), 'أكملت المراجعة ✓', 'it lands on the guided revision of the first due surah');
    eq(p.errs, []); await p.ctx.close(); });

  /* review of #196: in English the due line read "undefined". English titles wrap to two lines, so the last tile can sit
     under the bottom bar at 390x844; the owner's first-screen rule is the prayer card and the Quran tile. */
  await test('in English the Quran tile shows the due count, and every tile is above the bottom bar', async () => {
    const c = await ctxAt('2026-12-06T14:20:00Z', d => { REV(d); d.settings.lang = 'en'; }); await c.addInitScript(() => { if (location.protocol !== 'about:') localStorage.setItem('hayati-lang', 'en'); });
    const p = await open(c);
    eq(await p.evaluate(() => document.documentElement.dir), 'ltr', 'English, left to right');
    const tx = (await p.locator('#free .dc-quran').innerText()).replace(/\s+/g, ' ').trim(); ok(tx.includes('2 surahs due today') && !tx.includes('undefined'), 'due line: ' + tx);
    const b = await visibleBottom(p);
    const seen = await p.evaluate(b => ['#hero', '#free .dc-quran'].map(q => { const x = document.querySelector(q).getBoundingClientRect(); return x.top >= 0 && x.bottom <= b; }), b);
    eq(seen, [true, true], 'the prayer card and the Quran tile are above the bottom bar');
    /* the owner chose shorter English titles so that, as in the review, every tile sits above the bottom bar */
    await p.evaluate(() => scrollTo(0, 0));
    const tiles = await p.evaluate(() => [...document.querySelectorAll('#free .dc-go')].map(e => { const r = e.getBoundingClientRect(); return [e.querySelector('b').innerText, Math.round(r.top), Math.round(r.bottom), Math.round(e.querySelector('b').getBoundingClientRect().height)]; }));
    ok(tiles.length >= 7, 'every tile is on the card');
    eq(tiles.filter(t => t[2] > b), [], `every tile is above the bottom bar at ${b}: ` + JSON.stringify(tiles));
    eq(p.errs, []); await p.ctx.close(); });

  /* review of #196 at bf56696 (owner, 17 Dec): on a 320x844 phone the fourth grid row put «فاجئني» 47 px (Arabic) and
     «Surprise me» 54 px (English) under the fixed bottom bar on the first screen. Every tile must sit fully above the bar there.
     Review of #196 at b936bd1 (17 Dec): at 360x800 «فاجئني» sat 6.4 px and «Surprise me» 28.8 px under the bar, so 360 is checked too. */
  await test('on a 320 px and a 360 px phone every tile of the free-time card is above the bottom bar, in Arabic and in English', async () => {
    for (const [W, H] of [[320, 844], [360, 800]]) for (const lang of ['ar', 'en']) {
      const c = await ctxAt('2026-12-06T14:20:00Z', d => { REV(d); d.settings.lang = lang; }, W, H);
      await c.addInitScript(l => { if (location.protocol !== 'about:') localStorage.setItem('hayati-lang', l); }, lang);
      const p = await open(c); const b = await visibleBottom(p);
      const r = await p.evaluate(() => { const R = q => { const e = document.querySelector(q); if (!e) return null; const x = e.getBoundingClientRect(); return [Math.round(x.top * 10) / 10, Math.round(x.bottom * 10) / 10]; };
        return { sx: scrollY, w: document.documentElement.scrollWidth, hero: R('#hero'), free: R('#free'), h2: R('#free h2'), sub: R('#free .free-sub'), grid: R('#free .dc-grid'),
          tiles: [...document.querySelectorAll('#free .dc-go')].map(e => { const x = e.getBoundingClientRect(); return [e.querySelector('b').innerText, Math.round(x.top * 10) / 10, Math.round(x.bottom * 10) / 10]; }) }; });
      console.log(`  ${W}x${H} ${lang}: bar at ${b}, lowest tile ends at ${Math.max(...r.tiles.map(t => t[2]))}`);
      const over = r.tiles.map(t => [t[0], Math.max(0, Math.round((t[2] - b) * 10) / 10)]).filter(t => t[1] > 0);
      eq(r.sx, 0, `${W} ${lang}: the first screen, not scrolled`); ok(r.w <= W, `${W} ${lang}: nothing wider than the screen: ` + r.w);
      ok(r.tiles.length >= 7, `${W} ${lang}: every tile is on the card`);
      eq(over, [], `${W} ${lang}: px under the bottom bar at ${b} ` + JSON.stringify({ hero: r.hero, free: r.free, h2: r.h2, sub: r.sub, grid: r.grid, tiles: r.tiles }));
      eq(p.errs, []); await p.ctx.close();
    }
  });

  await test('with no surah due the Quran tile says so and still opens the revision card', async () => {
    const done = await open(await ctxAt('2026-12-06T14:20:00Z', d => { REV(d); d.days['2026-12-06'] = Object.assign({}, d.days['2026-12-06'], { hifzRev: true }); }));
    const t = done.locator('#free .dc-quran'); ok((await t.innerText()).includes('خلّصت مراجعة النهارده'), 'all revised today: the line says so');
    await t.click(); await done.waitForFunction(() => location.hash === '#quran'); await done.locator('#atlas-revision').waitFor(); ok(true, 'it opens the journey with the revision card');
    const none = await open(await ctxAt('2026-12-06T14:20:00Z'));
    ok((await none.locator('#free .dc-quran').innerText()).includes('مفيش مراجعة النهارده'), 'nothing memorised: no revision today');
    await none.click('#free .dc-quran'); await none.waitForFunction(() => location.hash === '#quran'); ok(true, 'and the tile still opens the Quran journey');
    eq(done.errs.concat(none.errs), []); await done.ctx.close(); await none.ctx.close(); });

  await browser.close(); server.close(); const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
