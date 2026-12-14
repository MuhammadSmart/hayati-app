// The three review-page fixes, measured on the rendered page: the filter chips must be fully readable, the revision
// plan must be on screen without opening anything, and the header labels must be legible on the illustration in both
// themes with a real tap target. Synthetic saved state only.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const SEED = { schemaVersion: 4, settings: { hifz: { 2: 50, 78: 40, 112: 4, 114: 6 }, hifzCurrent: 2, theme: "light" }, days: {} };
const darkSeed = JSON.parse(JSON.stringify(SEED));
darkSeed.settings.theme = "dark";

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
    const fg = parse(s.color), bg = parse(s.backgroundColor);
    if (!fg || !bg) return 0;
    const a = lum(fg), b = lum(bg);
    return +(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2));
  };
};

(async () => {
  const b = await launch();
  const { server, url } = await serve(0);
  const open = async ({ seed = SEED, width = 390, colorScheme = 'light', ...opts } = {}) => {
    const ctx = await b.newContext({ viewport: { width, height: 844 }, colorScheme, ...opts });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e.message)));
    await p.addInitScript(d => { try { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(d)); } catch (e) {} }, seed);
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(() => { location.hash = '#quran'; });
    await p.waitForSelector('.atlas, .qsetup', { timeout: 20000 });
    await settle(p, 1800);
    return { p, ctx, errors };
  };

  /* ---- 1. the four chips are whole at both widths, and still 44px tall ---- */
  for (const width of [390, 320]) {
    await test(`all four filter chips are fully readable at ${width}px, with their 44px targets`, async () => {
      const { p, ctx } = await open({ width });
      const labels = await p.$$eval('.atlas-filter', els => els.map(e => e.textContent.trim()));
      eq(labels, ['الكل', 'المحفوظ', 'قيد الحفظ', 'مراجعة اليوم'], 'the four filters, in order');
      const measured = await p.$$eval('.atlas-filter', els => els.map(el => {
        const row = el.closest('.atlas-filters');
        const box = el.getBoundingClientRect(), rowBox = row.getBoundingClientRect();
        return { text: el.textContent.trim(), h: Math.round(box.height), w: Math.round(box.width),
          right: Math.round(box.right), rowRight: Math.round(rowBox.right), rowLeft: Math.round(rowBox.left),
          labelFits: el.scrollWidth <= el.clientWidth + 1,
          rowOverflow: row.scrollWidth - row.clientWidth };
      }));
      for (const chip of measured) {
        ok(chip.h >= 44, `«${chip.text}» keeps a 44px tap target (${chip.h}px)`);
        ok(chip.labelFits, `«${chip.text}» is not clipped inside its own box`);
        ok(chip.right <= chip.rowRight + 1 && chip.right > chip.rowLeft,
          `«${chip.text}» ends inside the row (${chip.right} <= ${chip.rowRight})`);
      }
      eq(measured.at(-1).rowOverflow <= 1, true, 'the filter row does not scroll sideways');
      /* the last chip is the one main cut in half: prove it has its full width */
      ok(measured.at(-1).w >= 70, `«مراجعة اليوم» is drawn at full width (${measured.at(-1).w}px)`);
      await ctx.close();
    });
  }

  /* ---- 2. the plan is under today's list, one home, nothing to open ---- */
  await test("the revision plan sits under today's list, visible, and there is only one of it", async () => {
    const { p, ctx } = await open();
    const plan = p.locator('#atlas-schedule');
    eq(await plan.count(), 1, 'exactly one schedule on the page');
    eq(await p.locator('#atlas-revision #atlas-schedule').count(), 1, 'and it is inside today’s revision section');
    ok(await plan.isVisible(), 'it is visible without opening anything');
    eq(await plan.locator('.atlas-disclosure-head').count(), 0, 'it is not a disclosure');
    eq(await p.locator('.atlas-disclosure', { hasText: 'جدول مراجعة الحفظ' }).count(), 0, 'no collapsed copy of it survives at the bottom');
    const headings = await p.$$eval('#atlas-schedule .atlas-schedule-title, .atlas-disclosure-head', els =>
      els.filter(e => /جدول مراجعة الحفظ/.test(e.textContent)).length);
    eq(headings, 1, 'the plan is named once');
    ok((await plan.textContent()).includes('أيام متتالية'), 'the streak chip is inside it');
    eq(await plan.locator('#rev-days').count(), 1, 'the «أراجع كل محفوظي خلال N» control is inside it');
    /* it comes after today's list, not before it */
    ok(await p.evaluate(() => {
      const list = document.querySelector('#atlas-revision .atlas-due-list');
      const plan = document.getElementById('atlas-schedule');
      return !!(list && plan) && (list.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }), 'it follows the due list');
    await ctx.close();
  });

  /* ---- 3. the header labels: order, contrast, target, in both themes ---- */
  for (const [theme, seed, scheme] of [['light', SEED, 'light'], ['dark', darkSeed, 'dark']]) {
    await test(`the header labels read المراجعة · الحفظ · القراءة and stay legible in ${theme}`, async () => {
      const { p, ctx } = await open({ seed, colorScheme: scheme });
      /* the night control lives in settings, so the dark run sets the same attribute it sets; the tokens under test are
         the ones keyed on it */
      if (theme === 'dark') {
        await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await settle(p, 300);
      }
      eq(await p.evaluate(() => document.documentElement.dataset.theme || 'light'), theme, `the page is in ${theme} theme`);
      const nav = p.locator('.atlas-journey-links');
      eq(await nav.locator('button').allTextContents(), ['المراجعة', 'الحفظ', 'القراءة'], 'the labels, in the approved order');
      eq(await nav.locator('button[data-v="hifz"]').textContent(), 'الحفظ', 'the middle label is الحفظ, not الخريطة');
      const measured = await nav.locator('button').evaluateAll((els, contrastSrc) => {
        const contrast = eval(`(${contrastSrc})`)();
        return els.map(el => { const s = getComputedStyle(el), box = el.getBoundingClientRect();
          return { text: el.textContent.trim(), h: Math.round(box.height), w: Math.round(box.width),
            size: parseFloat(s.fontSize), contrast: contrast(el), bg: s.backgroundColor, target: el.dataset.v }; });
      }, CONTRAST.toString());
      for (const label of measured) {
        ok(label.h >= 44 && label.w >= 44, `«${label.text}» has a real tap target (${label.w}x${label.h})`);
        ok(label.size >= 14, `«${label.text}» is set at ${label.size}px, not micro-type`);
        ok(label.contrast >= 4.5, `«${label.text}» clears 4.5:1 against its own background (${label.contrast}:1)`);
        ok(!/rgba\(0, 0, 0, 0\)|transparent/.test(label.bg), `«${label.text}» sits on a solid chip, not the illustration (${label.bg})`);
      }
      /* the middle label still does what it says: it lands on the memorisation map */
      await nav.locator('button[data-v="hifz"]').press('Enter');
      ok(await p.locator('#atlas-hifz').evaluate(el => document.activeElement === el), 'الحفظ moves focus to the memorisation map');
      await ctx.close();
    });
  }

  /* ---- 4. the emblem: the app's own thin-line mark, monochrome, with the labels ---- */
  await test('the section carries its own emblem, drawn thin and monochrome, beside the header labels', async () => {
    const { p, ctx } = await open();
    const emblem = p.locator('.atlas-journey-head svg.atlas-emblem');
    eq(await emblem.count(), 1, 'one emblem in the header, with the labels');
    ok(await emblem.isVisible(), 'and it is actually drawn');
    const facts = await emblem.evaluate(el => {
      const s = getComputedStyle(el);
      return { hidden: el.getAttribute('aria-hidden'), stroke: el.getAttribute('stroke'), fill: el.getAttribute('fill'),
        color: s.color, box: Math.round(el.getBoundingClientRect().width),
        paints: [...el.querySelectorAll('path')].map(p => p.getAttribute('fill')),
        sw: +el.getAttribute('stroke-width') };
    });
    eq(facts.hidden, 'true', 'it is decoration, so it is hidden from assistive tech');
    eq(facts.stroke, 'currentColor', 'it takes the theme’s ink, so it works in light and dark');
    eq(facts.fill, 'none', 'it is a line drawing, not a filled glyph');
    ok(facts.paints.every(f => f === null || f === 'none'), 'no filled shape inside it');
    ok(facts.sw <= 1.6, `the stroke is thin (${facts.sw})`);
    ok(facts.box >= 20 && facts.box <= 32, `it is a small mark, not a badge (${facts.box}px)`);
    eq(await p.locator('.atlas-journey-nav img, .atlas-journey-nav picture').count(), 0, 'no photograph or bitmap icon');
    await ctx.close();
  });

  /* ---- 5-9: the decluttering pass, measured on the page ---- */
  await test('the juz ribbon is gone and the closed ajza share one row, with every juz still reachable', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('.atlas-ribbon, .atlas-ribbon-cell, .atlas-overview').count(), 0, 'the ribbon that duplicated the map is gone');
    eq(await p.locator('#atlas-hifz .atlas-rest').count(), 1, 'the ajza holding nothing share exactly one row');
    const own = await p.$$eval('.atlas-groups > .atlas-juz:not(.atlas-rest)', els => els.length);
    eq(own, 2, 'only the juz the reader is in and the juz holding memorisation get their own rows');
    eq(await p.locator('.atlas-juz-head.is-quiet').count(), 0, 'no quiet row repeats the same sentence');
    await p.click('.atlas-juz-head.is-rest');
    await settle(p, 600);
    eq(await p.locator('.atlas-groups .atlas-juz-head[data-j]').count(), 30, 'opening the group still reaches all thirty ajza');
    eq(await p.locator('[data-act="atlas-chooser"]').count(), 1, 'and «اختر جزءًا» is still there');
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
      return [...document.querySelectorAll('.atlas-journey > section')].filter(s => (map.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)
        .map(s => s.className).filter(c => /summary|overview|metric/.test(c));
    });
    eq(below, [], 'nothing after the map restates them');
    await ctx.close();
  });

  await test('the revision card leads with one action, the mark waits for the review, and «الجدول» is a link', async () => {
    const { p, ctx } = await open();
    eq(await p.locator('#atlas-revision .atlas-rev-actions .btn.primary').count(), 1, 'one primary action');
    eq(await p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]').count(), 0, 'the completion control is not offered before the review starts');
    eq(await p.locator('#atlas-revision .atlas-rev-actions [data-act="atlas-schedule-go"]').evaluate(el => el.tagName + ':' + el.classList.contains('btn')), 'BUTTON:false', '«الجدول» is a text link');
    ok(await p.locator('#atlas-revision [data-act="atlas-schedule-go"]').evaluate(el => el.getBoundingClientRect().height >= 44), 'and keeps a 44px touch target');
    await p.evaluate(() => { const k = todayKey(), d = state.days[k] || (state.days[k] = {});
      d.quran = Object.assign({ read: 0, rev: 0, newA: 0 }, d.quran, { rev: 3 }); render(); });
    await settle(p, 600);
    eq(await p.locator('#atlas-revision .atlas-rev-actions [data-act="hifz-rev"]').count(), 1, 'once the review is under way the mark appears');
    await ctx.close();
  });

  await test('the illustration gives back vertical space, so the hero is reachable sooner', async () => {
    const { p, ctx } = await open();
    const head = await p.locator('.atlas-journey-head').evaluate(el => Math.round(el.getBoundingClientRect().height));
    const heroTop = await p.locator('.atlas-hero').evaluate(el => Math.round(el.getBoundingClientRect().top));
    ok(head <= 150, `the header is ${head}px tall`);
    ok(heroTop < 240, `the hero card starts at ${heroTop}px, inside the first screen`);
    ok(await p.locator('.atlas-journey-head .atlas-emblem').count() === 1, 'and the emblem still carries the identity');
    await ctx.close();
  });

  await test('nothing else on the section moved: hero, map, mushaf entry and the four chips are all still there', async () => {
    const { p, ctx, errors } = await open();
    eq(await p.$$eval('.atlas-journey > :is(.atlas-journey-head,.atlas-hero,.atlas-rev-mini,.atlas-map)', s => s.map(x => x.classList[0])),
      ['atlas-journey-head', 'atlas-hero', 'atlas-rev-mini', 'atlas-map'], 'the page order is unchanged');
    eq(await p.locator('.atlas-hero [data-act="atlas-mushaf"], .atlas-hero [data-act="open-mushaf"]').count() > 0, true, 'the mushaf entry is intact');
    eq(await p.locator('.atlas-cell').count() > 0, true, 'the map is intact');
    eq(await p.locator('.atlas-filter').count(), 4, 'still four filters');
    eq(errors, [], 'no page errors');
    await ctx.close();
  });

  await b.close(); server.close();
  const r = summary(); console.log(`\n${r.pass} passed, ${r.fail} failed`); process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
