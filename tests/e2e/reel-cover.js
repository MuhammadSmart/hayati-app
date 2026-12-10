// Clip covers and the share card (#93 covers).
//
// Every clip surface used to show the YouTube thumbnail: a face from the clip, fetched from YouTube, missing offline. A
// cover is now drawn in the app from the clip's own data, the way the app icon is drawn: the topic word in Amiri over the
// deep tone for that topic, inside the double gold rule and the arch. Nothing is fetched, so the cover is there offline
// and no face is shown. The share produces a still card with the app's name, the topic, the title and the real link, and
// the link always travels in the caption as well, so a receiver can open the clip even without the image.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const open = async (lang) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('hayati-lang', l); } catch (e) {} }, lang);
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(url + '#explore'); await settle(p, 1500); return p; };
  const CLIP = `{ id: 'vid-x9sQ2BSqSVk', type: 'video', category: 'video', language: 'ar', title: 'لا أجد مصلحاً لقلبي كالقرآن', summary: '', estimatedDuration: 289, video: { youtube: 'x9sQ2BSqSVk', channel: 'بودكاست فاهم', speaker: 'x', topic: 'quran', reviewStatus: 'approved' } }`;

  await test('A clip cover is drawn in the app, and no clip surface asks YouTube for a thumbnail', async () => {
    const p = await open();
    const r = await p.evaluate((src) => {
      const it = eval('(' + src + ')');
      const url = coverURL(it, 480, 270);
      const slide = reelSlide(it, 0);
      const card = exCard(it);
      return { drawn: /^data:image\/png;base64,/.test(url), size: url.length, slide, card };
    }, CLIP);
    ok(r.drawn, 'the cover is not an image the app drew itself');
    ok(r.size > 4000, 'the cover is too small to be a drawn cover: ' + r.size);
    ok(!/ytimg|youtube\.com\/vi\//.test(r.slide), 'the clip viewer still loads a YouTube thumbnail');
    ok(!/ytimg|youtube\.com\/vi\//.test(r.card), 'the clip card still loads a YouTube thumbnail');
    ok(/data:image\/png/.test(r.slide), 'the clip viewer does not use the drawn cover');
    ok(/data:image\/png/.test(r.card), 'the clip card does not use the drawn cover');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The cover carries the clip topic, and two topics do not look alike', async () => {
    const p = await open();
    const r = await p.evaluate((src) => {
      const it = eval('(' + src + ')');
      const other = { id: 'vid-b', type: 'video', category: 'video', language: 'ar', title: 'خطوة', summary: '', estimatedDuration: 60, video: { youtube: 'bbbbbbbbbbb', channel: 'ياسر الحزيمي', speaker: 'x', topic: 'practical', reviewStatus: 'approved' } };
      return { word: coverWord(it), otherWord: coverWord(other), a: coverURL(it, 480, 270), b: coverURL(other, 480, 270) };
    }, CLIP);
    eq(r.word, 'قرآن', 'the cover does not carry the clip topic');
    eq(r.otherWord, 'مهارات عملية', 'a clip of another topic does not carry its own word');
    ok(r.a !== r.b, 'two clips of different topics draw the same cover');
    eq(p.errs, []); await p.ctx.close(); });

  await test('In English the cover word and the card follow the language', async () => {
    const p = await open('en');
    const r = await p.evaluate((src) => { const it = eval('(' + src + ')'); return { word: coverWord(it) }; }, CLIP);
    eq(r.word, 'Quran', 'the cover word is not in the app language');
    eq(p.errs, []); await p.ctx.close(); });

  await test('The share card is a real image with the title, the topic and the link on it', async () => {
    const p = await open();
    const r = await p.evaluate(async (src) => {
      const it = eval('(' + src + ')');
      const blob = await coverCardBlob(it);
      const cv = coverCardCanvas(it);
      return { type: blob && blob.type, size: blob && blob.size, w: cv.width, h: cv.height, link: reelLink(it) };
    }, CLIP);
    eq(r.type, 'image/jpeg', 'the share card is not an image');
    ok(r.size > 5000, 'the share card is too small to carry anything: ' + r.size);
    ok(r.w > 800 && r.h > r.w, 'the share card is not a portrait card: ' + r.w + 'x' + r.h);
    eq(r.link, 'https://youtu.be/x9sQ2BSqSVk', 'the card link is not the real clip link');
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
      return s ? { files: (s.files || []).map(f => ({ type: f.type, size: f.size })), text: s.text } : null;
    }, CLIP);
    ok(got, 'the share sheet was not used');
    eq(got.files.length, 1, 'the share did not carry exactly one image');
    eq(got.files[0].type, 'image/jpeg', 'the shared file is not the card image');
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
