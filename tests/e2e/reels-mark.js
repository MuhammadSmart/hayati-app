// The in-app mark: two 1px gold rules, 3px apart, in the outer 5px of a clip's own frame - on the tiles and on the player.
// On the player the frame is the clip's frame and not the stage box, so a portrait clip is framed 9/16 and a wide one 16/9,
// and the poster before playback fills the same box rather than leaving the rules around black bands.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const GOLD = 'rgb(232, 199, 126)';

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const interests = () => p.evaluate(() => { saveSettings({ explore: Object.assign({}, S().explore || {}, { interests: ['video', 'islam', 'personal', 'family', 'quran'] }) }); state.exTab = 'videos'; state.exVidN = 300 /* every tile: the first page can hold no wide clip */; render(); });
  await p.goto(url + '#explore'); await settle(p); await interests(); await settle(p); await p.waitForTimeout(800);

  await test('every clip tile carries the two gold rules, and the second one is 4px inside the first', async () => {
    const tiles = await p.evaluate(() => [...document.querySelectorAll('.ex-vthumb')].slice(0, 12).map(el => {
      const b = getComputedStyle(el, '::before'), a = getComputedStyle(el, '::after');
      return { w: b.borderTopWidth, c: b.borderTopColor, aw: a.borderTopWidth, ac: a.borderTopColor, inset: a.top, pe: b.pointerEvents }; }));
    ok(tiles.length >= 6, 'tiles on the page: ' + tiles.length);
    tiles.forEach(t => { eq(t.w, '1px', 'outer rule is one pixel'); eq(t.c, GOLD, 'outer rule is the app gold');
      eq(t.aw, '1px', 'inner rule is one pixel'); eq(t.ac, GOLD, 'inner rule is the app gold'); eq(t.inset, '4px', 'the second rule sits 4px in, so the pair is 5px deep'); eq(t.pe, 'none', 'the mark never takes a tap'); });
  });

  await test('the player frames the clip, not the stage: 9/16 for a portrait clip and 16/9 for a wide one', async () => {
    const open = async fit => { await p.goto(url + '#explore'); await settle(p); await interests(); await settle(p); await p.waitForTimeout(700);
      const id = await p.evaluate(f => { const t = [...document.querySelectorAll('.ex-vtile')].find(b => b.querySelector(`.ex-vthumb[data-fit="${f}"]`));
        if (!t) return null; t.scrollIntoView({ block: 'center' }); t.click(); return t.getAttribute('data-id'); }, fit);
      await p.waitForSelector('.reel-mark', { timeout: 8000 }).catch(() => {}); await settle(p); await p.waitForTimeout(900); return id; };
    for (const [fit, ratio] of [['fill', 9 / 16], ['whole', 16 / 9]]){
      const id = await open(fit); ok(id, 'a ' + fit + ' clip to open');
      const g = await p.evaluate(() => { const m = document.querySelector('.reel-mark'), s = document.querySelector('.reel-stage'), post = document.querySelector('.reel-poster');
        const r = m.getBoundingClientRect(), rs = s.getBoundingClientRect(), rp = post.getBoundingClientRect();
        const b = getComputedStyle(m, '::before'), a = getComputedStyle(m, '::after');
        return { fit: s.getAttribute('data-fit'), w: r.width, h: r.height, stageW: rs.width, stageH: rs.height,
          posterW: Math.round(rp.width), posterH: Math.round(rp.height), border: b.borderTopColor, inset: a.top,
          hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).className }; });
      eq(g.fit, fit, 'the stage carries the clip\'s own frame');
      ok(Math.abs(g.w / g.h - ratio) < 0.02, `${fit}: the frame is ${g.w.toFixed(0)}x${g.h.toFixed(0)}, which is ${(g.w / g.h).toFixed(3)} against ${ratio.toFixed(3)}`);
      ok(g.w <= g.stageW + 1 && g.h <= g.stageH + 1, 'the frame stays inside the stage');
      ok(g.w < g.stageW - 1 || g.h < g.stageH - 1, 'and is not simply the stage box: it is the picture');
      eq([Math.round(g.w), Math.round(g.h)], [g.posterW, g.posterH], 'the poster before playback fills the same box, so the rules never sit around black bands');
      eq(g.border, GOLD, 'the player rule is the app gold');
      eq(g.inset, '4px', 'and the pair is the same 5px deep');
      ok(!/reel-mark/.test(g.hit || ''), 'a tap at the centre of the frame reaches the picture, not the mark: ' + g.hit);
    }
    eq(errs, [], 'no page errors');
  });

  await ctx.close(); await browser.close(); server.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
