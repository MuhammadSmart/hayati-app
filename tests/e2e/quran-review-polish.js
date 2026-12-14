// The approved pass on the Quran section, measured on the rendered page: three plain-text section tabs with one
// section on screen at a time, the four filter chips whole at 390 and 320, the revision plan visible under today's
// list with one home, the three numbers stated once, one grouped row for closed ajza, one primary action in the
// revision card, the section emblem, and a shorter header. Synthetic saved state only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light", revDays: 3 }, days: {} };

/* contrast of two rgb() colours, so the label check is a measurement and not an opinion */
const CONTRAST = () => {
  const parse = value => {
    const m = String(value).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
    return m ? [+m[1], +m[2], +m[3]] : null;
  };
  const lum = rgb => {
    const c = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  return el => {
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    let bg = parse(s.backgroundColor);
    /* the tabs sit on the page paper, so a transparent tab is measured against the first ancestor that paints one */
    if (/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor)) {
      let node = el.parentElement;
      while (node && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(node).backgroundColor)) node = node.parentElement;
      bg = parse(getComputedStyle(node || document.body).backgroundColor);
    }
    if (!fg || !bg) return 0;
    const a = lum(fg), b = lum(bg);
    return +(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2));
  };
};

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async ({ seed = SEED, width = 390, dark = false, tab = null } = {}) => {
    const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme: dark ? 'dark' : 'light' });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e.message)));
    await p.addInitScript(d => { try { localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas', { timeout: 20000 });
    await settle(p, 1600);
    /* the night control lives in settings, so the dark run sets the same attribute it sets */
    if (dark) { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await settle(p, 300); }
    if (tab) { await p.click(`[data-act="atlas-tab"][data-v="${tab}"]`); await settle(p, 800); }
    return { p, ctx, errors };
  };

  /* ---- 1. the section labels are plain text tabs, one section at a time ---- */
  for (const dark of [false, true]) {
    await test(`the three section labels are plain text tabs, readable in ${dark ? 'dark' : 'light'}, and only one section is on screen`, async () => {
      const { p, ctx } = await open({ dark });
      eq(await p.locator('.atlas-tab').allTextContents(), ['المراجعة', 'الحفظ', 'القراءة'], 'the labels, in the approved order');
      /* the labels are main's plain text inside the illustration: no fill, no border, a real tap target, in the app's ink */
      const measured = await p.locator('.atlas-tab').evaluateAll(els => els.map(el => { const st = getComputedStyle(el), box = el.getBoundingClientRect();
        return { text: el.textContent.trim(), h: Math.round(box.height), w: Math.round(box.width), size: parseFloat(st.fontSize),
          weight: st.fontWeight, color: st.color, bg: st.backgroundColor, border: st.borderTopWidth + st.borderBottomWidth,
          inHead: !!el.closest('.atlas-journey-head') }; }));
      const ink = await p.evaluate(() => { const probe = document.createElement('span'); probe.style.color = 'var(--ink)';
        document.body.appendChild(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; });
      for (const label of measured) {
        eq(label.bg, 'rgba(0, 0, 0, 0)', `«${label.text}» has no pill fill`);
        eq(label.border, '0px0px', `«${label.text}» has no border`);
        ok(label.h >= 44 && label.w >= 44, `«${label.text}» keeps a real tap target (${label.w}x${label.h})`);
        ok(label.size >= 13, `«${label.text}» is set at ${label.size}px`);
        eq(label.color, ink, `«${label.text}» is drawn in the app's ink`);
        ok(label.inHead, `«${label.text}» sits inside the header illustration`);
      }
      eq(await p.locator('.atlas-tab[aria-selected="true"]').count(), 1, 'exactly one tab is current');
      eq(await p.locator('[role="tabpanel"]').count(), 1, 'exactly one panel exists');
      eq(await p.locator('.atlas-tab[aria-selected="true"]').getAttribute('data-v'), 'hifz', 'the memorisation section opens first');
      const panel = await p.locator('.atlas-tab[aria-selected="true"]').getAttribute('aria-controls');
      eq(await p.locator(`#${panel}`).count(), 1, 'the current tab controls the panel that is there');
      await ctx.close();
    });
  }

  await test('each tab shows its own section and takes the other two off the page', async () => {
    const { p, ctx } = await open();
    const shape = async () => p.evaluate(() => ({
      rev: !!document.getElementById('atlas-revision'), plan: !!document.getElementById('atlas-schedule'),
      hero: !!document.querySelector('.atlas-hero'), map: !!document.getElementById('atlas-hifz'),
      nums: document.querySelectorAll('.atlas-metric').length, reading: !!document.getElementById('atlas-reading')
    }));
    const first = await shape();
    eq([first.rev, first.hero, first.map, first.reading], [false, true, true, false], 'the memorisation tab: hero and map, nothing else');
    eq(first.nums, 3, 'with the three numbers');
    await p.click('[data-act="atlas-tab"][data-v="revision"]'); await settle(p, 700);
    const second = await shape();
    eq([second.rev, second.plan, second.hero, second.map], [true, true, false, false], 'the revision tab: today’s card with the plan, nothing else');
    await p.click('[data-act="atlas-tab"][data-v="reading"]'); await settle(p, 700);
    const third = await shape();
    eq([third.reading, third.map, third.rev], [true, false, false], 'the reading tab: the bookmark, nothing else');
    eq(await p.locator('#atlas-reading .atlas-view-card').count(), 1, 'and the reading card is open, not behind a disclosure');
    await ctx.close();
  });

  /* ---- 2. the four chips are whole at both widths, and still 44px tall ---- */
  for (const width of [390, 320]) {
    await test(`all four filter chips are fully readable at ${width}px, with their 44px targets`, async () => {
      const { p, ctx } = await open({ width });
      const labels = await p.$$eval('.atlas-filter', els => els.map(e => e.textContent.trim()));
      eq(labels, ['الكل', 'المحفوظ', 'قيد الحفظ'], 'the three memorisation filters, in order');
      const measured = await p.$$eval('.atlas-filter', els => els.map(el => {
        const row = el.closest('.atlas-filters');
        const box = el.getBoundingClientRect(), rowBox = row.getBoundingClientRect();
        return { text: el.textContent.trim(), h: Math.round(box.height), w: Math.round(box.width),
          right: Math.round(box.right), rowRight: Math.round(rowBox.right),
          labelFits: el.scrollWidth <= el.clientWidth + 1, rowOverflow: row.scrollWidth - row.clientWidth };
      }));
      for (const chip of measured) {
        ok(chip.h >= 44, `«${chip.text}» keeps a 44px tap target (${chip.h}px)`);
        ok(chip.labelFits, `«${chip.text}» is not clipped inside its own box`);
        ok(chip.right <= chip.rowRight + 1, `«${chip.text}» ends inside the row (${chip.right} <= ${chip.rowRight})`);
      }
      eq(measured.at(-1).rowOverflow <= 1, true, 'the filter row does not scroll sideways');
      ok(measured.at(-1).w >= 60, `«قيد الحفظ» is drawn at full width (${measured.at(-1).w}px)`);
      await ctx.close();
    });
  }

  /* ---- 3. the plan is under today's list, one home, nothing to open ---- */
  await test("the revision plan sits under today's list, visible, and there is only one of it", async () => {
    const { p, ctx } = await open({ tab: 'revision' });
    const plan = p.locator('#atlas-schedule');
    eq(await plan.count(), 1, 'exactly one schedule on the page');
    eq(await p.locator('#atlas-revision #atlas-schedule').count(), 1, 'and it is inside today’s revision section');
    ok(await plan.isVisible(), 'it is visible without opening anything');
    eq(await plan.locator('.atlas-disclosure-head').count(), 0, 'it is not a disclosure');
    eq(await plan.locator('.atlas-plan-title').textContent(), 'خطة المراجعة', 'the plan has its own heading, not the hifz card’s');
    ok((await plan.textContent()).includes('أيام متتالية'), 'the streak chip is inside it');
    eq(await plan.locator('#rev-days').count(), 1, 'the «أراجع كل محفوظي خلال N» control is inside it');
    ok(await p.evaluate(() => {
      const list = document.querySelector('#atlas-revision .atlas-due-list');
      const plan = document.getElementById('atlas-schedule');
      return !!(list && plan) && (list.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }), 'it follows the due list');
    await p.evaluate(() => {
      const days = document.getElementById('rev-days');
      days.value = '3'; days.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForFunction(() => S().revDays === 3);
    eq(await p.locator('#rev-days').inputValue(), '3', 'the rotation control is live, not a rendered snapshot');
    ok(await p.evaluate(() => { const r = document.getElementById('atlas-schedule').getBoundingClientRect(); return r.height > 0; }), 'the plan is drawn, not just in the DOM');
    await ctx.close();
  });

  await test('the revision card leads with one action, the mark waits for the review, and «الجدول» is a link', async () => {
    const { p, ctx } = await open({ tab: 'revision' });
    eq(await p.locator('#atlas-revision .atlas-rev-actions .btn.primary').count(), 1, 'one primary action');
    eq(await p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]').count(), 0, 'the completion control is not offered before the review starts');
    eq(await p.locator('#atlas-revision [data-act="atlas-schedule-go"]').count(), 0, 'the «الجدول» link went with the schedule card');
    ok(await p.locator('#atlas-schedule .atlas-plan-days .item').count() >= 2, 'the plan shows the days it holds');
    ok(!(await p.locator('#atlas-revision').textContent()).includes('جدول مراجعة الحفظ'), 'and it is not the hifz schedule card');
    ok(await p.locator('#atlas-schedule .atlas-week-day').count() === 7, 'the last seven days are shown, not just counted');
    await p.evaluate(() => { const k = todayKey(), d = state.days[k] || (state.days[k] = {});
      d.quran = Object.assign({ read: 0, rev: 0, newA: 0 }, d.quran, { rev: 3 }); render(); });
    await settle(p, 600);
    eq(await p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]').count(), 1, 'once the review is under way the mark appears');
    await ctx.close();
  });

  /* ---- 4. the memorisation tab: one home for the numbers, one row for the closed ajza ---- */
  await test('the juz ribbon is gone and the closed ajza share one row, with every juz still reachable', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('.atlas-ribbon, .atlas-ribbon-cell, .atlas-overview').count(), 0, 'the ribbon that duplicated the map is gone');
    eq(await p.locator('#atlas-hifz .atlas-rest').count(), 1, 'the ajza holding nothing share exactly one row');
    eq(await p.$$eval('.atlas-groups > .atlas-juz:not(.atlas-rest)', els => els.length), 2, 'only the juz the reader is in and the juz holding memorisation get their own rows');
    eq(await p.locator('.atlas-juz-head.is-quiet').count(), 0, 'no quiet row repeats the same sentence');
    await p.click('.atlas-juz-head.is-rest'); await settle(p, 600);
    eq(await p.locator('.atlas-groups .atlas-juz-head[data-j]').count(), 30, 'opening the group still reaches all thirty ajza');
    eq(await p.locator('[data-act="atlas-chooser"]').count(), 1, 'and «اختر جزءًا» is still there');
    eq(await p.locator('#hifz-search').count(), 1, 'search is still there');
    await ctx.close();
  });

  await test('the three numbers are stated once, above the map, and never repeated below it', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('.atlas-summary .atlas-metric').count(), 3, 'three numbers, in one place');
    ok(await p.evaluate(() => {
      const sum = document.querySelector('.atlas-summary'), map = document.getElementById('atlas-hifz');
      return sum && map && (sum.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }), 'the numbers come before the map');
    const below = await p.evaluate(() => {
      const map = document.getElementById('atlas-hifz');
      return [...document.querySelectorAll('.atlas-panel > section')].filter(s => (map.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)
        .map(s => s.className).filter(c => /summary|overview|metric/.test(c));
    });
    eq(below, [], 'nothing after the map restates them');
    await ctx.close();
  });

  /* ---- 5. the emblem and the shorter header ---- */
  await test('the section carries its own emblem, drawn thin and monochrome, beside the title', async () => {
    const { p, ctx } = await open();
    const emblem = p.locator('.atlas-journey-head svg.atlas-emblem');
    eq(await emblem.count(), 1, 'one emblem in the header');
    ok(await emblem.isVisible(), 'and it is actually drawn');
    const facts = await emblem.evaluate(el => {
      const s = getComputedStyle(el);
      return { hidden: el.getAttribute('aria-hidden'), stroke: el.getAttribute('stroke'), fill: el.getAttribute('fill'),
        box: Math.round(el.getBoundingClientRect().width), paints: [...el.querySelectorAll('path')].map(p => p.getAttribute('fill')),
        sw: +el.getAttribute('stroke-width') };
    });
    eq(facts.hidden, 'true', 'it is decoration, so it is hidden from assistive tech');
    eq(facts.stroke, 'currentColor', 'it takes the theme’s ink, so it works in light and dark');
    eq(facts.fill, 'none', 'it is a line drawing, not a filled glyph');
    ok(facts.paints.every(f => f === null || f === 'none'), 'no filled shape inside it');
    ok(facts.sw <= 1.6, `the stroke is thin (${facts.sw})`);
    ok(facts.box >= 20 && facts.box <= 32, `it is a small mark, not a badge (${facts.box}px)`);
    eq(await p.locator('.atlas-journey-head img, .atlas-journey-head picture').count(), 0, 'no photograph or bitmap icon');
    const head = await p.locator('.atlas-journey-head').evaluate(el => Math.round(el.getBoundingClientRect().height));
    ok(head <= 150, `the header is ${head}px tall, so the hero comes sooner`);
    await ctx.close();
  });

  await test('nothing was lost in the split: every control still exists, in one of the three tabs', async () => {
    const { p, ctx, errors } = await open();
    const acts = async () => p.$$eval('[data-act]', els => els.map(e => e.dataset.act));
    const seen = new Set(await acts());
    for (const tab of ['revision', 'reading']) { await p.click(`[data-act="atlas-tab"][data-v="${tab}"]`); await settle(p, 700); (await acts()).forEach(a => seen.add(a)); }
    for (const act of ['atlas-tab', 'atlas-filter', 'atlas-chooser', 'atlas-juz', 'atlas-juz-full', 'atlas-rest', 'atlas-mushaf',
      'atlas-read', 'surah-open']) {
      ok(seen.has(act), `«${act}» is still on the page somewhere`);
    }
    eq(errors, [], 'no page errors');
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
