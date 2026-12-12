// The doors that promise the interests picker must open it. «اختار مواضيعك واهتماماتك» on Personalization and
// «اختار اهتماماتك» on Today's daily corner were both bare `href="#explore"` links: with a profile that already has
// interests, Explore draws its ordinary screen (`first` and `none` are both false at js/explore.js), nothing set
// state.exPickOpen, and the tap did nothing but change the route. The owner hit it on his phone, 2026-12-12.
//
// What these tests hold down:
//   - the Personalization row is an action, not a link, and it opens the picker with the chosen subjects marked;
//   - Today's daily-corner door opens the same picker;
//   - saving from that door keeps what was picked and closes the picker;
//   - cancel closes the picker and leaves Explore usable.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const { populated } = require('../fixtures/populated');
const ROW = 'اختار مواضيعك واهتماماتك';

(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const mk = async (interests, extra) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', colorScheme: 'light' });
    await ctx.clock.setFixedTime(new Date('2026-12-12T10:00:00Z'));
    const d = populated('2026-12-12');
    if (interests) d.settings.explore = { interests };
    if (extra) Object.assign(d.settings, extra);
    await ctx.addInitScript(x => { localStorage.setItem('hayati-v1', x); localStorage.setItem('hayati-lang', 'ar'); }, JSON.stringify(d));
    const p = await ctx.newPage(); p.errs = []; p.ctx = ctx;
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_/.test(m.text())) p.errs.push(m.text()); });
    return p;
  };
  const tapRow = p => p.evaluate(t => [...document.querySelectorAll('#life-p-subjects .life-row')].find(x => x.textContent.includes(t)).click(), ROW);

  await test('Personalization: the row is an action and it opens the picker, with interests already chosen', async () => {
    const p = await mk(['islam', 'science', 'general']);
    await p.goto(url + '#personalize'); await settle(p, 1400);
    const row = await p.evaluate(t => { const a = [...document.querySelectorAll('#life-p-subjects .life-row')].find(x => x.textContent.includes(t));
      return a && { tag: a.tagName, act: a.getAttribute('data-act'), href: a.getAttribute('href') }; }, ROW);
    ok(row, 'the row is on Personalization');
    eq(row.act, 'ex-pick-open', 'the row fires the picker action');
    eq(row.href, null, 'and it is not a plain #explore link');
    await tapRow(p); await settle(p, 1000);
    const r = await p.evaluate(() => ({ hash: location.hash, view: state.view, open: !!state.exPickOpen,
      picker: !!document.querySelector('#ex-interests'), chips: document.querySelectorAll('#ex-interests [data-act="ex-pick"]').length,
      chosen: document.querySelectorAll('#ex-interests [data-act="ex-pick"][aria-pressed="true"]').length }));
    eq(r.hash, '#explore', 'it goes to Explore');
    ok(r.open, 'the picker is open');
    ok(r.picker, 'the picker is on screen, not Explore’s ordinary screen');
    eq(r.chips, 16, 'every subject is offered');
    ok(r.chosen >= 1, 'his chosen subjects are marked as chosen: ' + r.chosen);
    eq(p.errs, []); await p.ctx.close(); });

  await test('Today: the daily-corner door «اختار اهتماماتك» opens the same picker', async () => {
    /* the daily card is not in the «focused» preset, so this profile shows every Today card */
    const p = await mk(['logic'], { todayHidden: [] });
    await p.goto(url + '#today'); await settle(p, 1800);
    const door = await p.evaluate(() => { const b = document.querySelector('[data-act="ex-pick-open"]'); return b && { tag: b.tagName, text: b.textContent.trim() }; });
    ok(door, 'the door is on Today');
    eq(door.tag, 'BUTTON', 'it is a button, not a link');
    await p.evaluate(() => document.querySelector('[data-act="ex-pick-open"]').click()); await settle(p, 1000);
    const r = await p.evaluate(() => ({ hash: location.hash, picker: !!document.querySelector('#ex-interests'),
      chips: document.querySelectorAll('#ex-interests [data-act="ex-pick"]').length }));
    eq(r.hash, '#explore', 'it goes to Explore');
    ok(r.picker, 'the picker is on screen');
    eq(r.chips, 16, 'every subject is offered');
    eq(p.errs, []); await p.ctx.close(); });

  await test('saving from that door keeps the pick and closes the picker', async () => {
    const p = await mk(['islam']);
    await p.goto(url + '#personalize'); await settle(p, 1400);
    await tapRow(p); await settle(p, 900);
    await p.evaluate(() => document.querySelector('#ex-interests [data-act="ex-pick"][data-c="science"]').click()); await settle(p, 400);
    await p.evaluate(() => document.querySelector('#ex-interests [data-act="ex-pick-save"]').click()); await settle(p, 1000);
    const r = await p.evaluate(() => ({ ints: (state.settings.explore && state.settings.explore.interests) || [],
      open: !!state.exPickOpen, picker: !!document.querySelector('#ex-interests'), hash: location.hash }));
    ok(r.ints.includes('science'), 'the new subject is saved: ' + r.ints.join(','));
    ok(r.ints.includes('islam'), 'and the old one is kept: ' + r.ints.join(','));
    ok(!r.open && !r.picker, 'the picker closes');
    eq(r.hash, '#explore', 'and Explore stays where it is');
    eq(p.errs, []); await p.ctx.close(); });

  await test('cancel closes the picker and leaves Explore usable', async () => {
    const p = await mk(['islam', 'general']);
    await p.goto(url + '#personalize'); await settle(p, 1400);
    await tapRow(p); await settle(p, 900);
    await p.evaluate(() => document.querySelector('#ex-interests [data-act="ex-pick-close"]').click()); await settle(p, 900);
    const r = await p.evaluate(() => ({ open: !!state.exPickOpen, picker: !!document.querySelector('#ex-interests'),
      view: state.view, head: (document.querySelector('.ex-head h1') || {}).textContent }));
    ok(!r.open && !r.picker, 'the picker is gone');
    eq(r.view, 'explore', 'and Explore is the screen');
    ok(!!r.head, 'with its own heading');
    eq(p.errs, []); await p.ctx.close(); });

  await test('no source line offers the interests picker as a bare #explore link', async () => {
    /* this is the whole defect in one check: a link to #explore that promises interests opens nothing for a profile that
       already has them. Every such door is an action (ex-pick-open or ex-interests), never an href. */
    const fs = require('fs'), path = require('path'), dir = path.resolve(__dirname, '../../js');
    const bad = [];
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))){
      fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((line, i) => {
        if (line.includes('href="#explore"') && /اهتمامات|interests/i.test(line)) bad.push(f + ':' + (i + 1));
      });
    }
    eq(bad, [], 'no bare #explore link offers the picker');
  });

  summary();
  await browser.close(); server.close();
})();
