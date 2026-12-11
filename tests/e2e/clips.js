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
  delete c.video.titleAccurate; delete c.video.contextIntact; delete c.video.musicFree; delete c.video.noFemaleAppearance;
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
    groups.forEach(g => ok(g.clips.every(c => E.videoAllowed(c) && String(c.video.topic).toLowerCase() === g.topic), g.topic + ' holds only its own subject'));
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
    const allowed = await p.evaluate(() => exAll().filter(v => v.type === 'video' && HayatiExplore.videoAllowed(v)).length);
    ok(seen.total != null, 'the page rendered the catalog');
    eq(seen.total, allowed, 'the page holds exactly the clips the policy allows');
    eq(seen.tiles, allowed, 'every allowed clip has a tile');
    eq(seen.topics.reduce((a, t) => a + t.tiles, 0), allowed, 'the subjects add up to the whole catalog');
    eq(seen.rawKeys, 0, 'every subject has a name in both languages, not the raw key: ' + seen.headings.join(' | '));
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
    eq(CATALOG.notIncluded.map(n => n.source).sort(), ['ahmad-alsayed', 'eyad-qunaibi'], 'the file names the two scholars held back');
    CATALOG.notIncluded.forEach(n => ok(POLICY.sources.some(s => s.id === n.source), n.source + ' is a source the policy really has'));
    ok(/clip-screen/.test(CATALOG.screenEvidence), 'and it points at where a screen keeps its frames');
    await ctx.close(); await browser.close(); server.close();
  });

  const s = summary(); console.log(`\n${s.pass} passed, ${s.fail} failed`); process.exit(s.fail ? 1 : 0);
})();
