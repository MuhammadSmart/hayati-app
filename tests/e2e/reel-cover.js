// The clip surfaces and the share card (#93 share card).
//
// A clip's poster is YouTube's own frame, as it always was: the grid tile, the clip card and the viewer poster all ask
// i.ytimg.com for it. The one thing the app makes itself is the card a share leaves behind: a portrait still built on the
// clip's own thumbnail, carrying the app's name, the clip's topic, its title, who it is by, how long it is and the real
// youtu.be link, with the link in the caption as well so a receiver can open the clip even without the image.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (lang) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); } catch (e) {} }, lang);
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#explore'); await settle(p, 1500); return p; };
  const CLIP = `{ id: 'vid-x9sQ2BSqSVk', type: 'video', category: 'video', language: 'ar', title: 'لا أجد مصلحاً لقلبي كالقرآن', summary: '', estimatedDuration: 289, video: { youtube: 'x9sQ2BSqSVk', channel: 'بودكاست فاهم', speaker: 'x', topic: 'quran', reviewStatus: 'approved' } }`;

  await test('The clips grid shows each clip\'s own YouTube frame, and nothing is drawn', async () => {
    const p = await open();
    const r = await p.evaluate(async () => {
      needContent(); for (let i = 0; i < 60 && !contentUsable(); i++) await new Promise(r => setTimeout(r, 200));
      saveExPrefs({ interests: ['video', 'islam', 'personal', 'family'] });
      state.exTab = 'videos'; state.exVidTopic = ''; state.exVidN = 40; render();
      const imgs = [...document.querySelectorAll('.ex-vtile img')].map(i => i.getAttribute('src'));
      return { count: imgs.length, yt: imgs.filter(s => /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\//.test(s)).length, drawn: imgs.filter(s => /^data:/.test(s)).length, sample: imgs[0] };
    });
    ok(r.count >= 20, 'the grid did not fill, so this proves nothing: ' + r.count + ' tiles');
    eq(r.yt, r.count, 'a grid tile does not show the clip\'s own YouTube frame: ' + r.sample);
    eq(r.drawn, 0, 'a grid tile still shows an image the app drew');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The grid re-packs when the window gets wider, so the new column is not left empty', async () => {
    const p = await open();
    await p.evaluate(async () => {
      needContent(); for (let i = 0; i < 60 && !contentUsable(); i++) await new Promise(r => setTimeout(r, 200));
      saveExPrefs({ interests: ['video', 'islam', 'personal', 'family'] });
      state.exTab = 'videos'; state.exVidTopic = ''; state.exVidN = 40; render();
    });
    await settle(p, 1200);
    const narrow = await p.evaluate(() => [...document.querySelectorAll('.ex-vtile')].filter(t => t.style.gridColumn).length);
    await p.setViewportSize({ width: 900, height: 844 });
    await settle(p, 900);
    const wide = await p.evaluate(() => {
      const tiles = [...document.querySelectorAll('.ex-vtile')];
      return { tiles: tiles.length, placed: tiles.filter(t => t.style.gridColumn).length,
        cols: [...new Set(tiles.map(t => t.style.gridColumn))].filter(Boolean).sort() };
    });
    ok(narrow > 0, 'the grid was not packed at phone width, so this proves nothing');
    eq(wide.placed, wide.tiles, 'a tile was left unplaced after the resize');
    ok(wide.cols.includes('3'), 'the third column is empty after the resize: columns in use ' + wide.cols.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('The viewer poster and the clip card show the clip\'s own frame', async () => {
    const p = await open();
    const r = await p.evaluate((src) => { const it = eval('(' + src + ')'); return { slide: reelSlide(it, 0), card: exCard(it) }; }, CLIP);
    ok(/i\.ytimg\.com\/vi\/x9sQ2BSqSVk\/hqdefault\.jpg/.test(r.slide), 'the clip viewer does not show the clip\'s own frame');
    ok(/i\.ytimg\.com\/vi\/x9sQ2BSqSVk\/mqdefault\.jpg/.test(r.card), 'the clip card does not show the clip\'s own frame');
    ok(!/data:image\//.test(r.slide + r.card), 'a clip surface still shows an image the app drew');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The share card is a portrait image that carries the real link', async () => {
    const p = await open();
    const r = await p.evaluate(async (src) => {
      const it = eval('(' + src + ')');
      const blob = await clipCardBlob(it, null);
      const cv = clipCardCanvas(it, null);
      return { type: blob && blob.type, size: blob && blob.size, w: cv.width, h: cv.height, link: reelLink(it), thumb: clipThumb(it, 'hqdefault') };
    }, CLIP);
    eq(r.type, 'image/jpeg', 'the share card is not an image');
    ok(r.size > 5000, 'the share card is too small to carry anything: ' + r.size);
    ok(r.w > 800 && r.h > r.w, 'the share card is not a portrait card: ' + r.w + 'x' + r.h);
    eq(r.link, 'https://youtu.be/x9sQ2BSqSVk', 'the card link is not the real clip link');
    eq(r.thumb, 'https://i.ytimg.com/vi/x9sQ2BSqSVk/hqdefault.jpg', 'the card does not build on the clip\'s own thumbnail');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The card puts the clip\'s title above the topic, and the topic appears once', async () => {
    const p = await open();
    const r = await p.evaluate((src) => { const it = eval('(' + src + ')'); clipCardCanvas(it, null); return CLIPCARD.last; }, CLIP);
    ok(r.sizes.title > r.sizes.topic, 'the topic is bigger than the clip title on the card: ' + r.sizes.title + ' vs ' + r.sizes.topic);
    ok(r.sizes.title > r.sizes.app, 'the clip title is not the largest thing on the card');
    eq(r.meta.indexOf(r.topic), -1, 'the topic is printed a second time under the title: ' + r.meta);
    ok(r.meta.length > 0, 'the card does not carry the speaker and the length');
    ok(r.lines.join(' ').length > 0, 'the card carries no title lines');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The card draws the clip\'s thumbnail when it loads, and still leaves a card without it', async () => {
    const p = await open();
    const r = await p.evaluate(async (src) => {
      const it = eval('(' + src + ')');
      const src2 = document.createElement('canvas'); src2.width = 480; src2.height = 360;
      const g2 = src2.getContext('2d'); g2.fillStyle = '#C81E1E'; g2.fillRect(0, 0, 480, 360);
      const img = new Image(); await new Promise(res => { img.onload = res; img.src = src2.toDataURL('image/png'); });
      const withImg = clipCardCanvas(it, img), photo = CLIPCARD.last.hasPhoto;
      const px = withImg.getContext('2d').getImageData(Math.round(withImg.width / 2), Math.round(withImg.height * 0.18), 1, 1).data;
      const without = clipCardCanvas(it, null), noPhoto = CLIPCARD.last.hasPhoto;
      const blank = without.getContext('2d').getImageData(Math.round(without.width / 2), Math.round(without.height * 0.18), 1, 1).data;
      return { photo, noPhoto, px: [px[0], px[1], px[2]], blank: [blank[0], blank[1], blank[2]] };
    }, CLIP);
    ok(r.photo, 'the card did not draw the thumbnail it was given');
    ok(r.px[0] > 120 && r.px[1] < 90, 'the thumbnail is not on the card: ' + r.px.join(','));
    ok(!r.noPhoto, 'a card with no thumbnail claims it drew one');
    ok(r.blank[0] < 60 && r.blank[1] < 90, 'the card with no thumbnail is not the deep field: ' + r.blank.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('A portrait frame is found, and its edges are dissolved rather than cut', async () => {
    const p = await open();
    const r = await p.evaluate((src) => {
      const it = eval('(' + src + ')');
      const mk = (sides, mid) => { const c = document.createElement("canvas"); c.width = 480; c.height = 360;
        const g = c.getContext("2d"); g.fillStyle = sides; g.fillRect(0, 0, 480, 360);
        g.fillStyle = mid; g.fillRect(132, 0, 208, 360); return c; };
      const shot = mk("#20262a", "#c8b48a");   /* a portrait picture with a blurred fill either side */
      const flat = mk("#7a7a7a", "#7a7a7a");   /* an ordinary landscape frame, no edge to find */
      const a = clipFrameBox(shot), b = clipFrameBox(flat);
      const cv = clipCardCanvas(it, shot);
      /* the band must change gradually across the boundary rather than jump: sample a row just above the fade */
      const g2 = cv.getContext("2d"), y = Math.round(cv.height * 0.18), row = [];
      for (let x = 300; x <= 400; x += 4) row.push(g2.getImageData(x, y, 1, 1).data[0]);
      let jump = 0; for (let i = 1; i < row.length; i++) jump = Math.max(jump, Math.abs(row[i] - row[i - 1]));
      return { sharp: a.sharp, x: a.sharpX, w: a.sharpW, flat: b.sharp, jump: jump, row: row };
    }, CLIP);
    ok(r.sharp, 'the portrait frame was not found inside the landscape thumbnail');
    ok(Math.abs(r.x - 132) <= 6 && Math.abs(r.w - 208) <= 8, 'the sharp picture was measured wrong: ' + r.x + '+' + r.w);
    ok(!r.flat, 'a frame with no sharp edge was read as a portrait picture');
    ok(r.jump < 90, 'the boundary still jumps instead of dissolving: ' + r.jump + ' across 4px, row ' + r.row.join(','));
    eq(p.errs, []); await p.ctx.close(); });

  await test('Sharing a clip sends the card as an image with the link in the caption', async () => {
    const p = await open();
    const got = await p.evaluate(async (src) => {
      const it = eval('(' + src + ')');
      window.__share = null;
      Object.defineProperty(navigator, 'share', { value: async d => { window.__share = d; }, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      await reelShare(it);
      const s = window.__share;
      return s ? { files: (s.files || []).map(f => ({ type: f.type, size: f.size, name: f.name })), text: s.text } : null;
    }, CLIP);
    ok(got, 'the share sheet was not used');
    eq(got.files.length, 1, 'the share did not carry exactly one image');
    eq(got.files[0].type, 'image/jpeg', 'the shared file is not the card image');
    ok(got.files[0].size > 5000, 'the shared card is too small to carry anything: ' + got.files[0].size);
    ok(got.text.includes('https://youtu.be/x9sQ2BSqSVk'), 'the caption does not carry the real link: ' + got.text);
    ok(got.text.includes('قرآن'), 'the caption does not name the topic: ' + got.text);
    eq(p.errs, []); await p.ctx.close(); });

  await test('With no share sheet the caption, link included, still leaves through the same chain', async () => {
    const p = await open();
    const got = await p.evaluate(async (src) => {
      const it = eval('(' + src + ')');
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      window.__copied = null;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
      await reelShare(it);
      return window.__copied;
    }, CLIP);
    ok(got && got.includes('https://youtu.be/x9sQ2BSqSVk'), 'the fallback lost the link: ' + got);
    eq(p.errs, []); await p.ctx.close(); });

  await test('In English the card and the caption follow the language', async () => {
    const p = await open('en');
    const r = await p.evaluate((src) => { const it = eval('(' + src + ')'); clipCardCanvas(it, null); return CLIPCARD.last; }, CLIP);
    eq(r.topic, 'Quran', 'the card topic is not in the app language');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The viewer share button shares the clip rather than copying a link', async () => {
    const p = await open();
    const r = await p.evaluate((src) => {
      const it = eval('(' + src + ')');
      const html = reelSlide(it, 0);
      const m = html.match(/<button[^>]*data-act="reel-share"[^>]*>/);
      return m ? m[0] : null;
    }, CLIP);
    ok(r, 'the viewer has no share button');
    ok(/شارك المقطع/.test(r), 'the share button still says it copies a link: ' + r);
    eq(p.errs, []); await p.ctx.close(); });

  server.close(); await browser.close();
  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`);
  process.exit(s.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
