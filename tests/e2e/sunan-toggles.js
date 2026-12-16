// #125: the sunnah toggles under the prayer card, on the owner's Android phone (360 px wide, 2026-12-10). He sent a
// screenshot of the سجل السنن fold with the labels sitting on top of each other, and said a recorded one "turns green"
// and is not clearly readable. Two properties are held here, at 320, 360, 390 and 900 px, in both themes and in both
// states: no two toggles overlap, and the label colour clears 4.5:1 against what is painted behind it. The overlap was
// never reproduced in Chrome at those widths, so this holds the property rather than reproducing the screenshot. The ratios below are computed from the colours the page uses; the painted pixels were measured separately
// and are in docs/fixes/sunan-toggles/README.md.
const { serve, launch, settle, test, eq, ok, summary, unfold } = require('./lib');

/* WCAG relative luminance and contrast for a pair of [r, g, b] triples */
const RATIO = `((fg, bg) => { const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); })`;
const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
/* the night card's two documented stops: a translucent toggle background is composited over whichever is under it */
const NIGHT = [[11, 68, 55], [15, 95, 77]];
const over = (fg, bg) => { const a = fg[3] === undefined ? 1 : fg[3]; return [0, 1, 2].map(i => fg[i] * a + bg[i] * (1 - a)); };
const ratio = (fg, bg) => { const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (width, colorScheme) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, locale: 'ar-EG', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('hayati-lang', 'ar'); } catch (e) {} });
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#today'); await settle(p, 3000); await unfold(p);
    await p.click('#sun-details > summary'); await settle(p, 1500);
    return p;
  };
  /* what every toggle looks like: its box, its label, and where the label colour comes from */
  const read = p => p.evaluate((RATIO_SRC) => {
    const RATIO = eval(RATIO_SRC);
    const card = document.querySelector('#hero').getBoundingClientRect();
    const box = document.querySelector('#sun-details .toggles');
    return {
      card: { x: card.x, right: card.x + card.width },
      btns: [...box.querySelectorAll('.btn')].map(b => {
        const r = b.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(b);
        const t = rg.getBoundingClientRect(); const s = getComputedStyle(b);
        return { label: b.textContent.trim(), on: b.classList.contains('on'), x: r.x, right: r.x + r.width, w: r.width, h: r.height,
          y: r.y, bottom: r.y + r.height,
          textW: t.width, clipped: b.scrollWidth > b.clientWidth + 1, color: s.color, background: s.backgroundColor };
      }),
    };
  }, RATIO);

  const check = (r, where) => {
    for (const b of r.btns) {
      ok(!b.clipped, `${where}: "${b.label}" is clipped inside its own toggle (${b.textW} px label)`);
      ok(b.x >= r.card.x + 14 && b.right <= r.card.right - 14, `${where}: "${b.label}" leaves the card`);
      /* the label plus its 8 px padding each side and the 1 px border has to fit inside the box */
      ok(b.textW + 18 <= b.w, `${where}: "${b.label}" needs ${Math.round(b.textW + 18)} px, its toggle is ${Math.round(b.w)} px`);
    }
    for (let i = 0; i < r.btns.length; i++) for (let j = i + 1; j < r.btns.length; j++) {
      const a = r.btns[i], b = r.btns[j];
      /* two boxes overlap only when they intersect on both axes, so both are compared; a row of toggles that wraps puts
         them on different lines, which is not an overlap */
      const sideBySide = a.right <= b.x + 0.5 || b.right <= a.x + 0.5;
      const stacked = a.bottom <= b.y + 0.5 || b.bottom <= a.y + 0.5;
      ok(sideBySide || stacked, `${where}: "${a.label}" and "${b.label}" overlap`);
    }
  };
  const contrast = (btns, where) => {
    for (const b of btns) {
      const fg = rgb(b.color), bg = rgb(b.background);
      let worst;
      if (b.on) worst = ratio(fg, bg); // a recorded toggle paints an opaque pair, so the ratio is exact
      else worst = Math.min(...NIGHT.map(stop => ratio(fg, over(bg, stop))));
      ok(worst >= 4.5, `${where}: "${b.label}" ${b.on ? 'recorded' : 'not recorded'} is ${worst.toFixed(2)}:1`);
    }
  };

  for (const width of [320, 360, 390, 900]) {
    for (const theme of ['light', 'dark']) {
      await test(`the sunnah toggles fit their labels at ${width} px, ${theme}`, async () => {
        const p = await open(width, theme);
        const plain = await read(p);
        eq(plain.btns.length, 8, 'eight sunnah toggles');
        check(plain, `${width} ${theme} unlogged`);
        await p.click('[data-act="sunnah"][data-k="maghrib"]'); await settle(p, 1000);
        await p.click('[data-act="sunnah"][data-k="fajr"]'); await settle(p, 1000);
        const logged = await read(p);
        check(logged, `${width} ${theme} logged`);
        eq(logged.btns.filter(b => b.on).length, 2, 'two recorded');
        contrast(plain.btns, `${width} ${theme} unlogged`);
        contrast(logged.btns, `${width} ${theme} logged`);
        eq(p.errs, []); await p.ctx.close();
      });
    }
  }

  await test('a recorded sunnah keeps the pale green the prayer tiles wear, so a later rule cannot take its background again', async () => {
    const p = await open(360, 'light');
    await p.click('[data-act="sunnah"][data-k="maghrib"]'); await settle(p, 1000);
    const r = await p.evaluate(() => { const b = document.querySelector('#sun-details .toggles .btn.on'); const s = getComputedStyle(b);
      const tile = getComputedStyle(document.querySelector('#hero .ptile.mosque, #hero .ptile.ontime') || document.querySelector('#hero .ptile'));
      return { bg: s.backgroundColor, color: s.color, border: s.borderColor, tileBg: tile.backgroundColor }; });
    eq(r.bg, 'rgb(234, 244, 236)', 'recorded background'); eq(r.color, 'rgb(14, 63, 51)', 'recorded label'); eq(r.border, 'rgb(234, 244, 236)', 'recorded border');
    await p.ctx.close();
  });

  await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
