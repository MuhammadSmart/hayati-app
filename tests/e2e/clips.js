// Issue #36: the clip catalog. Every clip the video policy allows, grouped by the subject its own title gave it, and
// nothing else - a clip waiting on a check cannot reach this page by a link, a search or a stale cache, because the
// engine filters before the page sees anything.
const fs = require('fs'), path = require('path');
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const ROOT = path.resolve(__dirname, '../..');
const E = require('../../js/explore-engine.js');
const VIDEOS = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/packages/videos.json'), 'utf8')).items;
const CATALOG = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/clip-catalog.json'), 'utf8'));
const POLICY = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/video-policy.json'), 'utf8'));

/* a real published clip, copied so a test can change one field and nothing else */
const realClip = () => JSON.parse(JSON.stringify(VIDEOS.find(v => v.publicationStatus === 'published' && v.video && v.video.youtube)));
const CHANNEL = { 'eyad-qunaibi': 'UCahYlNszeMy_PHffYvgAOHg', 'ahmad-alsayed': 'UC7AbKZa30XPMInZIsViiBOQ' };
const screened = (speaker, screen) => { const c = realClip(); c.id = 'vid-screened-' + speaker; c.video.speaker = speaker;
  if (CHANNEL[speaker]) c.video.channelId = CHANNEL[speaker];
  c.video.durationSeconds = 120; c.estimatedDuration = 120;
  c.video.reviewMethod = 'screened'; c.video.screen = screen; delete c.video.fullClipWatched; delete c.video.beneficial;
  delete c.video.titleAccurate; delete c.video.contextIntact; delete c.video.musicFree; delete c.video.noFemaleAppearance; delete c.video.thumbnailChecked;
  c.video.reviewedAt = '2026-12-10'; c.video.reviewedBy = 'owner'; return c; };
const GOOD_SCREEN = { at: '2026-12-10', framesChecked: 12, womanSeen: false,
  method: '12 frames, one every 5 s, seeked in the player and screenshotted, then each one looked at' };

(async () => {
  await test('the catalog groups only clips the policy allows, and every group counts what it holds', async () => {
    const items = VIDEOS.filter(v => v.publicationStatus === 'published');
    const allowed = items.filter(v => v.type === 'video' && E.videoAllowed(v));
    const groups = E.clipsByTopic(items);
    eq(groups.reduce((a, g) => a + g.count, 0), allowed.length, 'the groups hold exactly the allowed clips');
    eq(groups.reduce((a, g) => a + g.clips.length, 0), allowed.length, 'no clip is in two groups');
    ok(groups.length > 1, 'more than one subject: ' + groups.map(g => g.topic + ':' + g.count).join(', '));
    eq(groups.map(g => g.count), groups.map(g => g.count).slice().sort((a, b) => b - a), 'the biggest subject comes first');
    groups.forEach(g => ok(g.clips.every(c => E.videoAllowed(c) && (E.clipCategory(c) || 'other') === g.topic), g.topic + ' holds only its own category'));
    eq(groups.map(g => g.topic).filter(k => k !== 'other' && !E.CLIP_CATEGORIES.includes(k)), [], 'only the five categories, and one group for the clips whose title does not say');
    eq(['responsibility', 'parenting', 'emotions', 'communication', 'meaning', 'quran'].map(topic => E.clipCategory({ video: { topic } })), ['character', 'family', 'self', 'self', '', 'quran'], 'the narrower topics fold into the five');
    const sorted = items.filter(v => v.video && v.video.category);
    ok(sorted.length > 100 && sorted.every(v => E.CLIP_CATEGORIES.includes(v.video.category) && E.clipCategory(v) === v.video.category), 'a clip sorted by hand carries one of the five: ' + sorted.length);
    ok(sorted.every(v => E.videoSubject(v) === E.videoSubject({ ...v, video: { ...v.video, category: undefined } })), 'and still follows the interest it had before it was sorted, so nobody sees fewer clips');
    eq(E.clipsByTopic([]), [], 'nothing in, nothing out');
  });

  await test('a clip waiting on the screen check never reaches the catalog, and one that passed it does', async () => {
    const passed = screened('eyad-qunaibi', GOOD_SCREEN);
    ok(E.videoAllowed(passed), 'a screened clip with a full screen record plays');
    ok(E.clipsByTopic([passed]).some(g => g.clips.some(c => c.id === passed.id)), 'and it is in the catalog, under its subject');
    /* the audio is not screened and does not need to be: the owner decided on 2026-12-11 that clean frames are enough, so a
       record that says what was heard neither helps nor hurts - the frames decide */
    ok(E.videoAllowed(screened('eyad-qunaibi', Object.assign({}, GOOD_SCREEN, { musicDetected: true }))), 'music in the record is not the test: the frames are');
    ok(E.videoAllowed(screened('eyad-qunaibi', Object.assign({}, GOOD_SCREEN, { audio: 'not screened' }))), 'and an unscreened audio neither helps nor blocks');
    for (const [why, screen] of [['no record at all', null], ['no frame result', Object.assign({}, GOOD_SCREEN, { womanSeen: undefined })],
      ['a woman in the frames', Object.assign({}, GOOD_SCREEN, { womanSeen: true })],
      ['too few frames', Object.assign({}, GOOD_SCREEN, { framesChecked: 3 })], ['no method', Object.assign({}, GOOD_SCREEN, { method: '' })]]) {
      const bad = screened('eyad-qunaibi', screen);
      eq(E.videoAllowed(bad), false, 'refused with ' + why);
      eq(E.clipsByTopic([bad]), [], 'and absent from the catalog with ' + why);
    }
    eq(E.clipsByTopic([screened('amjad-samir', GOOD_SCREEN)]), [], 'a scholar the owner did not name cannot take this route at all');
    /* nothing on this route was viewed, so the engine refuses a viewing claim, as tools/content/lib.mjs checkItem does at build time */
    for (const k of E.VIDEO_POLICY.checks){ const c = screened('eyad-qunaibi', GOOD_SCREEN); c.video[k] = true; eq(E.videoAllowed(c), false, 'a screened clip claiming ' + k + ' is refused'); }
  });

  await test('the catalog page shows the same clips the engine allows, under their subjects', async () => {
    const browser = await launch(); const { server, url } = await serve();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '#clips'); await p.waitForSelector('[data-clips-total]', { timeout: 15000 }).catch(() => {}); await settle(p);
    const seen = await p.evaluate(() => { const t = document.querySelector('[data-clips-total]');
      return { total: t ? +t.getAttribute('data-clips-total') : null, tiles: document.querySelectorAll('.ex-vtile').length,
        topics: [...document.querySelectorAll('[data-clips-topic]')].map(s => ({ topic: s.getAttribute('data-clips-topic'), tiles: s.querySelectorAll('.ex-vtile').length })),
        headings: [...document.querySelectorAll('[data-clips-topic] h2')].map(h => h.textContent.trim()),
        rawKeys: [...document.querySelectorAll('[data-clips-topic] h2')].filter(h => /^(meaning|family|self|emotions|character|communication|parenting|responsibility|quran|islam)$/.test(h.textContent.trim())).length }; });
    /* the page opens on 1 to 10 minutes (owner, 2026-12-11); the policy's own bounds are wider, and «كل الأطوال» shows them */
    const allowed = await p.evaluate(() => exAll().filter(v => v.type === 'video' && HayatiExplore.videoAllowed(v)));
    const inView = allowed.filter(v => v.video.speaker === 'mine' || (v.video.durationSeconds >= 60 && v.video.durationSeconds <= 600)).length;
    ok(seen.total != null, 'the page rendered the catalog');
    ok(inView > 0 && inView < allowed.length, `the default range is a real subset: ${inView} of ${allowed.length}`);
    eq(seen.total, inView, 'by default the page holds exactly the allowed clips of 1 to 10 minutes');
    eq(seen.tiles, inView, 'every one of them has a tile');
    eq(seen.topics.reduce((a, t) => a + t.tiles, 0), inView, 'the subjects add up to the whole default view');
    eq(seen.rawKeys, 0, 'every subject has a name in both languages, not the raw key: ' + seen.headings.join(' | '));
    /* the names the page renders, as CLIP_CATALOG.md gives them (a dead duplicate in VID_TOPICS once let these drift) */
    const NAMES = ['قرآن', 'إيمان وعبادة', 'أخلاق', 'أسرة وتربية', 'نفسك', 'موضوعات تانية'];
    const named = seen.headings.map(h => h.replace(/\s*[٠-٩0-9]+$/, ''));
    ok(named.length > 1 && named.every(n => NAMES.includes(n)), 'every heading is one of the Arabic subject names the doc gives: ' + named.join(' | '));
    const chips = () => p.evaluate(() => { const r = document.querySelector('[data-clips-range]');
      return { range: r && r.getAttribute('data-clips-range'), pressed: [...document.querySelectorAll('[data-act="clip-len"][aria-pressed="true"]')].map(b => ({ k: b.dataset.k, n: (b.querySelector('.muted') || {}).textContent || '' })),
        numbered: document.querySelectorAll('[data-act="clip-len"] .muted').length, total: +(document.querySelector('[data-clips-total]') || { getAttribute: () => 0 }).getAttribute('data-clips-total'),
        tiles: document.querySelectorAll('.ex-vtile').length, h: [...document.querySelectorAll('[data-act="clip-len"]')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; }) }; });
    const def = await chips();
    eq(def.range, '60-600', 'the range in force is on the page'); eq(def.pressed.length, 1, 'one length chip is pressed'); eq(def.pressed[0].k, '', 'and it is 1 to 10 minutes');
    ok(def.h.length === 2 && def.h.every(([w, h]) => w >= 44 && h >= 44), 'both length chips are 44px or more each way at 390 wide: ' + def.h.map(x => x.join('x')).join(', '));
    eq(def.numbered, 1, 'only the chip in force carries a number'); eq(def.pressed[0].n, String(inView), 'and its number is the default count');
    await p.click('[data-act="clip-len"][data-k="all"]'); await settle(p);
    const wide = await chips();
    eq(wide.range, 'all', 'widened'); eq(wide.pressed[0].k, 'all', 'the wide chip is now the pressed one'); eq(wide.numbered, 1, 'still one number');
    eq(wide.total, allowed.length, 'widened, the page holds every clip the policy allows'); eq(wide.tiles, allowed.length, 'with a tile each');
    eq(wide.pressed[0].n, String(allowed.length), 'and the number is the widened count');
    ok(allowed.every(v => E.videoAllowed(v)), 'widening shows nothing the policy refuses');
    eq(errs, [], 'no page errors');
    await ctx.close(); await browser.close(); server.close();
  });

  await test('screen-check judges a frame by its bytes, and every kept record passes it', async () => {
    const { imageProblem } = await import(require('url').pathToFileURL(path.join(ROOT, 'tools/content/screen-check.mjs')).href);
    const frame = fs.readFileSync(path.join(ROOT, 'docs/evolution-3.4/clip-screen/nfNri00S49g/frame-0005.jpg'));
    eq(imageProblem(frame), '', 'a kept frame is a real picture');
    ok(/cut short/.test(imageProblem(frame.subarray(0, frame.length - 100))), 'a truncated JPEG is refused');
    ok(/not a JPEG or PNG/.test(imageProblem(Buffer.alloc(9000, 0x41))), 'nine thousand bytes of text are refused, whatever their size');
    const png = Buffer.alloc(33); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(0x0d0a1a0a, 4); png.write('IHDR', 12, 'latin1'); png.writeUInt32BE(10, 16); png.writeUInt32BE(10, 20);
    ok(/too small/.test(imageProblem(png)), 'a 10x10 PNG is refused');
  });

  await test('a screened clip of a named scholar renders with the scholar\'s name', async () => {
    const browser = await launch(); const { server, url } = await serve();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url + '#clips'); await p.waitForSelector('[data-clips-total]', { timeout: 15000 }).catch(() => {}); await settle(p);
    for (const [sp, name] of [['eyad-qunaibi', 'د. إياد قنيبي'], ['ahmad-alsayed', 'أحمد السيد']]){
      const clip = screened(sp, GOOD_SCREEN);
      const shown = await p.evaluate(c => { const keep = exAll; exAll = () => [c]; const html = viewClips(); exAll = keep;
        const d = document.createElement('div'); d.innerHTML = html; const t = d.querySelector(`.ex-vtile[data-id="${c.id}"]`);
        return t ? (t.querySelector('.small') || {}).textContent || '' : null; }, clip);
      ok(shown !== null, sp + ': the clip has a tile');
      ok((shown || '').trim().startsWith(name), sp + ': the tile names the scholar, not an empty label or another channel: ' + shown);
    }
    eq(errs, [], 'no page errors');
    await ctx.close(); await browser.close(); server.close();
  });

  await test('an empty catalog says so in the file\'s own words', async () => {
    const browser = await launch(); const { server, url } = await serve();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    await p.goto(url + '#clips'); await p.waitForSelector('[data-clips-total]', { timeout: 15000 }).catch(() => {}); await settle(p);
    const shown = await p.evaluate(() => { const keep = exAll; exAll = () => []; const html = viewClips(); exAll = keep;
      const d = document.createElement('div'); d.innerHTML = html; return { empty: !!d.querySelector('[data-clips-empty]'), text: (d.querySelector('[data-clips-empty]') || {}).textContent || '' }; });
    ok(shown.empty, 'with no admissible clip the page shows the empty line, not an empty grid');
    ok(shown.text.includes(CATALOG.appEmptyState.ar) || shown.text.includes(CATALOG.appEmptyState.en), 'and the words are the file\'s: ' + shown.text.slice(0, 80));
    eq(CATALOG.notIncluded.map(n => n.source).sort(), ['ahmad-alsayed', 'eyad-qunaibi'], 'the file names the two scholars whose other clips are held back');
    CATALOG.notIncluded.forEach(n => ok(POLICY.sources.some(s => s.id === n.source), n.source + ' is a source the policy really has'));
    ok(/clip-screen/.test(CATALOG.screenEvidence), 'and it points at where a screen keeps its frames');
    await ctx.close(); await browser.close(); server.close();
  });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
