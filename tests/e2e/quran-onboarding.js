// First-visit Quran setup uses only synthetic local data.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
const Q = require('../../js/quran-core.js');
(async () => {
  const browser = await launch(), { server, url } = await serve(0);
  const open = async (seed = {schemaVersion:4, settings:{hifz:{}, theme:'light'}, days:{}}) => {
    const ctx = await browser.newContext({viewport:{width:320,height:700}, serviceWorkers:'block'});
    const p = await ctx.newPage();
    await p.addInitScript(data => { if (!localStorage.getItem('hayati-v1')) localStorage.setItem('hayati-v1', JSON.stringify(data)); }, seed);
    await p.goto(url + '#quran');
    await p.waitForSelector('#qsetup-title');
    return {p,ctx};
  };
  await test('first visit asks for memorised ajza, surahs, partial ayahs and revision cycle', async () => {
    const {p,ctx} = await open();
    eq(await p.locator('#qsetup-title').textContent(), 'ابدأ رحلتك مع القرآن');
    await p.click('.qsetup-juz[data-j="1"]');
    await p.selectOption('#qsetup-surah', '112'); await p.click('[data-act="qsetup-surah"]');
    await p.selectOption('#qsetup-part-surah', '3'); await p.locator('#qsetup-ayah').fill('12'); await p.click('[data-act="qsetup-part"]');
    await p.selectOption('#qsetup-days', '7');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'setup fits a 320px phone');
    await p.click('[data-act="qsetup-save"]');
    await p.waitForSelector('.atlas-journey'); await settle(p, 800);
    const expected = Q.union(Q.juz(1), Q.surah(112), Q.range(3,1,3,12));
    eq(await p.evaluate(() => quranMem()), expected, 'setup records exact non-duplicated passages');
    eq(await p.evaluate(() => S().revDays), 7, 'the chosen revision cycle is saved');
    eq(await p.evaluate(() => revisionPlan().groups.length), 7, 'the schedule has seven daily portions');
    await p.evaluate(() => document.querySelector('[data-act="atlas-tab"][data-v="revision"]').click()); await p.waitForTimeout(600);
    ok(await p.locator('#atlas-revision .atlas-due').count() > 0, 'today has an assigned revision portion');
    await p.reload(); await p.waitForSelector('.atlas-journey');
    eq(await p.locator('.qsetup').count(), 0, 'existing memorisation skips setup after reload');
    await ctx.close();
  });
  await test('one partial surah is split across the chosen review days', async () => {
    const {p,ctx} = await open();
    await p.selectOption('#qsetup-part-surah', '2'); await p.locator('#qsetup-ayah').fill('14'); await p.click('[data-act="qsetup-part"]');
    await p.selectOption('#qsetup-days', '7'); await p.click('[data-act="qsetup-save"]');
    eq(await p.evaluate(() => revisionPlan().groups.map(g => g.reduce((sum,u) => sum+u.m,0))), [2,2,2,2,2,2,2], 'fourteen ayahs become two per day');
    await ctx.close();
  });
  await test('a new reader can browse without recording memorisation', async () => {
    const {p,ctx} = await open(); await p.click('[data-act="qsetup-skip"]');
    await p.waitForSelector('.atlas-journey'); eq(await p.evaluate(() => quranMem()), [], 'skipping records nothing');
    await ctx.close();
  });
  const result = summary(); await browser.close(); server.close();
  console.log(`${result.pass} passed, ${result.fail} failed`); process.exitCode = result.fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
