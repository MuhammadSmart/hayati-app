// UX consolidation, phase 0: data persistence, accessibility, content integrity and confirmed UI defects
// from the independent audit (H-xx ids). Synthetic data only.
const { serve, launch, test, eq, ok, unfold } = require('./lib');
const { populated } = require('../fixtures/populated');
const TODAY = '2026-12-05', NOON = new Date('2026-12-05T10:30:00Z');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (opts = {}, data, hash = '#today', time = NOON) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', locale: 'ar-EG' }, opts));
    await ctx.clock.setFixedTime(time);
    if (data) await ctx.addInitScript(d => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); }, data);
    const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.ctx = ctx;
    await page.goto(url + hash); await page.waitForTimeout(600); return page;
  };
  const stored = page => page.evaluate(() => localStorage.getItem('hayati-v1') || '');
  /* .75: the Work page went, so the edit is a tap that adds «أمي» to the people list (the populated fixture has no one) */
  const addPerson = async page => { await page.evaluate(() => { location.hash = '#people'; }); await page.waitForTimeout(700); await page.click('[data-act="ct-pick"]'); await page.click('[data-act="ct-add"][data-r="mom"]'); };

  // ---- H-29: an edit made just before the page is hidden or closed must not be lost ----
  await test('H-29: an edit is written to storage as soon as the page is hidden, inside the save delay', async () => {
    const page = await mk({}, populated(TODAY));
    await addPerson(page);
    const saved = await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      return localStorage.getItem('hayati-v1') || '';
    });
    ok(saved.includes('"name":"أمي"'), 'edit not in storage right after visibilitychange: hidden');
    eq(page.errs, []); await page.ctx.close();
  });
  await test('H-29: an edit is written on pagehide too', async () => {
    const page = await mk({}, populated(TODAY));
    await addPerson(page);
    const saved = await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); return localStorage.getItem('hayati-v1') || ''; });
    ok(saved.includes('"name":"أمي"'), 'edit not in storage right after pagehide');
    eq(page.errs, []); await page.ctx.close();
  });
  await test('H-29: closing the tab right after an edit keeps the edit', async () => {
    const page = await mk({}, populated(TODAY)); const ctx = page.ctx;
    await addPerson(page);
    await page.close({ runBeforeUnload: true });
    const again = await ctx.newPage(); await again.goto(url + '#today'); await again.waitForTimeout(400);
    ok((await stored(again)).includes('"name":"أمي"'), 'edit lost when the tab closed within the save delay');
    await ctx.close();
  });

  // ---- helpers for contrast and size, computed the WCAG way over the element's real background stack ----
  const contrastOf = (page, sel) => page.evaluate(sel => {
    const parse = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; };
    const over = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const bgOf = el => { const layers = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e), c = parse(cs.backgroundColor);
        if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } else if (cs.backgroundImage.includes('gradient')) { const g = parse(cs.backgroundImage); if (g) { layers.push([g[0], g[1], g[2], 1]); break; } } }
      let base = [255, 255, 255, 1]; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base; };
    return [...document.querySelectorAll(sel)].map(e => { const bg = bgOf(e), fg = over(parse(getComputedStyle(e).color), bg), a = lum(fg), b = lum(bg);
      return { t: e.textContent.trim(), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), h: e.getBoundingClientRect().height }; });
  }, sel);
  const axeSrc = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const axeSerious = async (page, scope) => { await page.evaluate(axeSrc); return page.evaluate(async sc => (await axe.run(sc ? document.querySelector(sc) : document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }))
    .violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ':' + v.nodes.length), scope); };
  const openPicker = async page => { await unfold(page); await page.locator('#hero [data-act="prayer-open"][data-p="fajr"]').click(); await page.waitForTimeout(300); };

  // ---- H-01: prayer-status options readable and 44 px in both themes, logged or not ----
  for (const [scheme, data] of [['light', null], ['light', populated(TODAY)], ['dark', populated(TODAY)]]) {
    await test(`H-01: status options at least 4.5:1 and 44 px tall (${scheme}, ${data ? 'logged' : 'empty'})`, async () => {
      const page = await mk({ colorScheme: scheme }, data); await openPicker(page);
      /* #81 changed the control on purpose: the four status options sit in one row with exactly one primary, and the
         destructive «امسح التسجيل» is set apart under a rule, offered only when there is a record to clear. The check is
         the same one (readable and 44 px) over both rows, plus the shape the issue asked for. */
      const r = await contrastOf(page, '#hero .popts .btn');
      eq(r.length, 4, 'four status options, nothing else');
      /* #115: the filled style marks the recorded status only, so an unlogged prayer has none */
      eq(await page.evaluate(() => document.querySelectorAll('#hero .popts .btn.primary').length), data ? 1 : 0, data ? 'exactly one primary: the recorded status' : 'no primary while nothing is recorded');
      eq(await page.evaluate(() => document.querySelectorAll('#hero [data-act="prayer-clear"]').length), 0, 'no clear-record control');
      for (const x of r) { ok(x.ratio >= 4.5, `${x.t} is ${x.ratio.toFixed(2)}:1`); ok(x.h >= 44, `${x.t} is ${x.h}px tall`); }
      eq(await axeSerious(page, '#hero'), []); eq(page.errs, []); await page.ctx.close();
    });
  }
  // ---- H-02: the calm round's primary action is visible in dark mode ----
  await test('H-02: New round button at least 4.5:1 in dark and light', async () => {
    for (const scheme of ['dark', 'light']) { const page = await mk({ colorScheme: scheme }, populated(TODAY), '#feed');
      const [b] = await contrastOf(page, '[data-act="feed-more"]'); ok(b && b.ratio >= 4.5, `${scheme}: ${b && b.ratio.toFixed(2)}:1`);
      eq(await axeSerious(page), [], scheme); await page.ctx.close(); }
  });
  // ---- H-03: the sleep card only says closed when the optional lock is on ----
  await test('H-03: sleep card copy follows nightLock; its button turns the same setting on', async () => {
    const page = await mk({}, populated(TODAY), '#today', new Date('2026-12-05T21:30:00Z'));
    const card = page.locator('.nt-card'); ok(await card.count() === 1, 'sleep card shown at 23:30');
    ok(!(await card.innerText()).includes('مقفول'), 'no lock claim while the lock is off');
    const mh = await card.locator('[data-act="ex-night-on"]').evaluate(e => parseFloat(getComputedStyle(e).minHeight) || 0); ok(mh >= 44, 'lock button is at least 44 px tall even on one line: min-height ' + mh);
    await card.locator('[data-act="ex-night-on"]').click(); await page.waitForTimeout(300);
    eq(await page.evaluate(() => exPrefs().nightLock), true, 'setting on');
    ok((await page.locator('.nt-card').innerText()).includes('مقفول'), 'card says closed once the lock is on');
    await page.goto(url + '#explore'); await page.waitForTimeout(400); ok(await page.locator('[data-act="ex-unlock"]').count() === 1, 'Explore is closed now');
    eq(page.errs, []); await page.ctx.close();
  });
  // ---- H-04 and H-27: the More tile names its page; the close control is visible on a small phone ----
  // 2A replaced the More sheet with the My Life hub (H-04). The close-button rule (H-27) still holds,
  // so it is checked on the record sheet, which is what the bottom bar opens now.
  await test('H-04, H-27: My Life replaces More at 360x800, and the record sheet keeps a visible 44 px close button', async () => {
    const page = await mk({ viewport: { width: 360, height: 800 } }, populated(TODAY));
    await page.locator('.bnav [data-id="life"]').click(); await page.waitForTimeout(400);
    eq(await page.evaluate(() => location.hash), '#life');
    eq(await page.locator('#main .life-group').count(), 5, 'five groups: the review added Worship, which holds the pages the More sheet used to');
    ok(await page.locator('#main .life-row').count() >= 10, 'the destinations are here (10 rows: #72 took five duplicates out, the money page left in .58, the work page in .75)');
    eq(await page.locator('.bnav [data-id="more"]').count(), 0, 'no More tab');
    await page.locator('.bnav [data-id="add"]').click(); await page.waitForTimeout(400);
    const x = await page.locator('#sheet-bg .sheet-x').boundingBox(); ok(x && x.y >= 0 && x.y + x.height <= 800 && x.height >= 44 && x.width >= 44, 'close visible, 44 px');
    await page.locator('#sheet-bg .sheet-x').click(); await page.waitForTimeout(300);
    ok(!(await page.locator('#sheet-bg').getAttribute('class')).includes('open'), 'closed');
    eq(await page.evaluate(() => document.activeElement && document.activeElement.dataset.id), 'add', 'focus back on the Add button');
    eq(page.errs, []); await page.ctx.close();
  });
  // ---- H-10, H-11: equal grid columns on a phone; one name for Worship ----
  await test('H-11: العبادات in the title and the desktop tab, and the 30-day grid is not there a second time', async () => {
    const page = await mk({}, populated(TODAY), '#prayers');
    /* #21: the 30-day grid left this page. Its numbers live in المراجعة, so what this test now holds is that the page does
       not carry a second copy of them: no .heat grid and none of the four counters that duplicated «أسبوعك بالأرقام». */
    eq(await page.evaluate(() => document.querySelectorAll('.heat').length), 0, 'no 30-day grid on العبادات');
    ok(!/أيام سجّلت فيها الخمس|أي صلاة تحتاج/.test(await page.locator('#main').innerText()), 'no second copy of the numbers');
    eq((await page.locator('h1').first().innerText()).trim(), 'العبادات');
    await page.ctx.close();
    const d = await mk({ viewport: { width: 1280, height: 800 } }, populated(TODAY), '#today');
    ok((await d.locator('a[href="#prayers"]').first().innerText()).includes('العبادات'), 'desktop tab'); await d.ctx.close();
  });
  // ---- H-16: a quick-logged workout shows its Arabic label ----
  await test('H-16: a workout stored as "Push" shows دفع on the gym page and in Today', async () => {
    const data = populated(TODAY); data.days[TODAY].workout = { name: 'Push', min: 45, ex: [{ n: 'Push', s: [] }] };
    const page = await mk({}, data, '#gym'); const t = await page.locator('#main').innerText();
    ok(!/\bPush\b/.test(t), 'no English key on the page'); ok(t.includes('دفع'));
    eq(await page.evaluate(() => [...document.querySelectorAll('#prog-ex option')].some(o => o.value === 'Push' && o.textContent === 'دفع')), true, 'selector keeps the stored value');
    await page.goto(url + '#today'); await page.waitForTimeout(400); ok(!/\bPush\b/.test(await page.locator('#main').innerText()), 'Today');
    eq(page.errs, []); await page.ctx.close();
  });
  // ---- D-1, H-18: the 3.3 brief (section 7) removed the review labels; the count still matches the published set ----
  await test('D-1 (3.3): no review label is shown anywhere, and the approval record behind it stays in the content', async () => {
    const page = await mk({}, populated(TODAY), '#deen-courses'); await page.waitForTimeout(1500);
    eq(await page.evaluate(() => typeof vidApprovalL), 'undefined', 'the label helper is gone from the interface');
    const LABELS = ['اتراجع', 'لم يُراجع بعد', 'تمت مراجعته بالكامل', 'معتمد من صاحب التطبيق', 'وافق عليه صاحب التطبيق', 'بانتظار المراجعة'];
    const t = await page.evaluate(() => document.getElementById('main').innerText);
    for (const l of LABELS) ok(!t.includes(l), 'no label on the clips card: ' + l);
    const meta = await page.evaluate(() => { const v = CONTENT.items.filter(i => i.type === 'video');
      return { n: v.length, methods: [...new Set(v.map(i => (i.video || {}).reviewMethod).filter(Boolean))] }; });
    ok(meta.n > 0, 'clips in the catalogue'); ok(meta.methods.length > 0, 'how a clip was approved is still recorded: ' + JSON.stringify(meta.methods));
    eq(page.errs, []); await page.ctx.close();
  });
  await test('H-18: Deen courses counts the same published clips as Explore, after the catalogue loads', async () => {
    const page = await mk({}, populated(TODAY), '#deen-courses'); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => { const n = CONTENT.items.filter(it => it.type === 'video' && HayatiExplore.isContentPublishable(it, { mode: 'discover' })).length;
      return { n, want: String(n), t: [...document.querySelectorAll('.item')].map(e => e.innerText).find(t => t.includes('مقطع متاح')) || '' }; });
    ok(r.n > 0, 'published clips exist'); ok(r.t.includes(r.want), `count ${r.n} in: ${r.t}`);
    eq(page.errs, []); await page.ctx.close();
  });
  // ---- H-24: names include the visible digit; no serious axe findings on review and night screens ----
  await test('H-24: rating buttons are named after their visible digit; review and night screens pass axe', async () => {
    const page = await mk({}, populated(TODAY), '#reflect');
    eq(await page.evaluate(() => [...document.querySelectorAll('[data-act="rv-rate"]')].every(b => b.getAttribute('aria-label').startsWith(b.textContent.trim()))), true);
    eq(await axeSerious(page), []); await page.ctx.close();
    const night = await mk({}, populated(TODAY), '#today', new Date('2026-12-05T21:30:00Z')); eq(await axeSerious(night), []); await night.ctx.close();
  });
  // ---- H-26: the Quran card shows its number once, with the right plural ----
  await test('H-26: Quran card number shown once; من 4 صفحات', async () => {
    /* #74: the Quran card is on the Quran page, not on the home */
    const page = await mk({}, populated(TODAY), '#quran');
    /* the reading card lives in the section's القراءة view now (owner, 2026-12-14) */
    if (await page.locator('.qsetup').count()) await page.click('[data-act="qsetup-skip"]');
    await page.evaluate(() => document.querySelector('[data-act="atlas-disclosure"][data-v="reading"]').click()); await page.waitForTimeout(400);
    eq(await page.locator('#quran-card .qr-main .stepper .v').count(), 0, 'no second number');
    ok((await page.locator('#quran-card .qr-n').innerText()).includes('من 4 صفحات'));
    await page.locator('#quran-card .qr-main [data-act="q-read"][data-d="1"]').click(); await page.waitForTimeout(200);
    eq((await page.locator('#quran-card .qr-n b').innerText()).trim(), '3', 'stepper still records');
    eq(page.errs, []); await page.ctx.close();
  });

  // ---- #69 review: the sources are on a screen reachable at any time, in both themes and both languages ----
  await test('#69: Sources is reachable from Settings and names Tanzil and the Complex, in both themes and languages', async () => {
    for (const scheme of ['light', 'dark']) {
      const page = await mk({ colorScheme: scheme }, populated(TODAY), '#settings');
      const row = page.locator('#life-s-about a[href="#sources"]');
      eq(await row.count(), 1, scheme + ': no Sources row under About in Settings');
      await row.click(); await page.waitForTimeout(400);
      eq(await page.evaluate(() => location.hash), '#sources', scheme + ': the row did not navigate to the sources screen');
      const link = page.locator('#main a[href="https://tanzil.net"]');
      eq(await link.count(), 1, scheme + ': no Tanzil link on the sources screen');
      ok(await link.isVisible(), scheme + ': the Tanzil link is in the DOM but not visible');
      eq(await link.getAttribute('target'), '_blank', scheme + ': the link does not open in a new tab');
      ok(((await link.getAttribute('rel')) || '').split(/\s+/).includes('noopener'), scheme + ': rel is missing noopener');
      const [c] = await contrastOf(page, '#main a[href="https://tanzil.net"]');
      ok(c && c.ratio >= 4.5, `${scheme}: Tanzil link contrast ${c && c.ratio.toFixed(2)}:1`);
      const ar = await page.locator('#main').innerText();
      ok(/تنزيل/.test(ar), scheme + ': Arabic text does not name Tanzil');
      ok(/مجمع الملك فهد/.test(ar), scheme + ': Arabic text does not credit the Complex');
      eq(await axeSerious(page), [], scheme);
      eq(page.errs, []); await page.ctx.close();
    }
    const en = await mk({}, populated(TODAY), '#settings');
    /* #22: the language lives in the header button now, on every screen, not in a Settings card */
    await en.locator('#langbtn').click(); await en.waitForTimeout(400);
    eq(await en.evaluate(() => document.documentElement.lang), 'en', 'the language did not switch');
    await en.locator('#life-s-about a[href="#sources"]').click(); await en.waitForTimeout(400);
    const txt = await en.locator('#main').innerText();
    ok(/Tanzil/.test(txt), 'English text does not name Tanzil: ' + txt.slice(0, 160));
    ok(/King Fahd Complex/.test(txt), 'English text does not credit the Complex: ' + txt.slice(0, 160));
    const [ce] = await contrastOf(en, '#main a[href="https://tanzil.net"]');
    ok(ce && ce.ratio >= 4.5, `en: Tanzil link contrast ${ce && ce.ratio.toFixed(2)}:1`);
    eq(await axeSerious(en), [], 'en');
    eq(en.errs, []); await en.ctx.close();
  });

  console.log(`\n${require('./lib').summary().pass} passed, ${require('./lib').summary().fail} failed`);
  server.close(); await browser.close(); process.exit(require('./lib').summary().fail ? 1 : 0);
})();
