// js/weather.js: the four rules the chip lives by, and the switch that turns it on.
// No network is used: every reading is seeded into localStorage, and fetch is stubbed where a call would happen.
const { serve, launch, settle, test, eq, ok, summary } = require('./lib');
(async () => {
  const browser = await launch(); const { server, url } = await serve();
  const ctx = async (hash = 'today') => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Cairo', serviceWorkers: 'block' });
    await c.clock.setFixedTime(new Date('2026-12-06T09:00:00Z'));
    const p = await c.newPage(); const errs = [], hits = [];
    p.on('pageerror', e => errs.push(String(e)));
    p.on('request', r => { if (/open-meteo/.test(r.url())) hits.push(r.url()); });
    await p.goto(url + '#' + hash); await settle(p, 500);
    /* every test starts with no network: a test that wants a reading stubs a successful fetch itself */
    await p.evaluate(() => { window.fetch = () => Promise.reject(new Error('offline in this test')); });
    return { c, p, errs, hits };
  };
  const seed = (p, o) => p.evaluate(x => { if (x === null) localStorage.removeItem('hayati-weather-v1'); else localStorage.setItem('hayati-weather-v1', JSON.stringify(x)); }, o);
  /* at is stamped inside the page: the context clock is fixed, so a node-side Date.now() is not the page's now */
  const forCity = (p, patch) => p.evaluate(x => { const k = HayatiWeather.city().key; const o = Object.assign({ city: k, at: Date.now(), t: 24, feels: 24, code: 1 }, x); if (x && x.stale) o.at = Date.now() - 3600000 - 1000; delete o.stale; localStorage.setItem('hayati-weather-v1', JSON.stringify(o)); return o; }, patch || {});
  const offline = p => p.evaluate(() => { window.fetch = () => Promise.reject(new Error('offline in this test')); });

  await test('A fresh install draws no chip, and nothing is asked of Open-Meteo', async () => {
    const { c, p, errs, hits } = await ctx();
    const r = await p.evaluate(async () => ({ chip: HayatiWeather.chip(), picked: HayatiWeather.city().picked, asked: await HayatiWeather.refresh() }));
    eq(r.chip, '', 'no chip on a defaulted city'); eq(r.picked, false, 'and it is not marked as picked'); eq(r.asked, false, 'refresh refuses to call');
    eq(hits.length, 0, 'no request left the page'); eq(errs, []); await c.close(); });

  await test('The switch is in the weather row, it names the city, and it says nothing shows yet', async () => {
    const { c, p, errs } = await ctx('settings');
    eq(await p.locator('[data-act="weather-pick"]').count(), 1, 'one switch in the row');
    const t = await p.locator('[data-act="weather-pick"]').innerText();
    ok(/Giza|الجيزة/.test(t), 'the switch names the city it will show: ' + t);
    ok(/Not shown until|مش بيظهر لحد ما/.test(await p.locator('#main').innerText()), 'and the row says it is not showing');
    eq(await p.evaluate(() => HayatiWeather.chip()), '', 'no chip before it is used'); eq(errs, []); await c.close(); });

  await test('Re-choosing the city already selected never turns the chip on', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.evaluate(() => { const s = document.getElementById('p-city'); s.value = s.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await settle(p, 300);
    eq(await p.evaluate(() => !!state.settings.weatherCityPicked), false, 'a city change is not consent');
    await forCity(p); eq(await p.evaluate(() => HayatiWeather.chip()), '', 'a reading alone draws nothing while the switch is off');
    eq(errs, []); await c.close(); });

  await test('The switch is the consent: it turns the chip on for the city already selected', async () => {
    const { c, p, errs } = await ctx('settings');
    await offline(p);
    await forCity(p, { t: 24, feels: 24 });
    eq(await p.evaluate(() => HayatiWeather.chip()), '', 'nothing while it is off');
    await p.click('[data-act="weather-pick"]'); await settle(p, 400);
    eq(await p.evaluate(() => !!state.settings.weatherCityPicked), true, 'the switch set the flag');
    ok(/24°/.test(await p.evaluate(() => HayatiWeather.chip())), 'and the chip draws the reading for that city');
    ok(/Hide it|شيله/.test(await p.locator('[data-act="weather-pick"]').innerText()), 'the switch now offers to hide it');
    eq(errs, []); await c.close(); });

  await test('A missing, stale or other-city reading draws nothing at all', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.click('[data-act="weather-pick"]'); await settle(p, 300);
    await offline(p);
    await seed(p, null); eq(await p.evaluate(() => HayatiWeather.chip()), '', 'no reading, no chip');
    await seed(p, { city: 'alex', at: Date.now(), t: 30, feels: 30, code: 0 }); eq(await p.evaluate(() => HayatiWeather.chip()), '', 'another city, no chip');
    await forCity(p, { stale: true });
    eq(await p.evaluate(() => HayatiWeather.chip()), '', 'a reading older than an hour, no chip');
    ok(/No fresh reading|مفيش قراءة حديثة/.test(await p.locator('#main').innerText()), 'and the row says why nothing shows');
    eq(errs, []); await c.close(); });

  await test('A failed fetch leaves the page exactly as it was', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.click('[data-act="weather-pick"]'); await settle(p, 300);
    await seed(p, null);
    await offline(p);
    const before = await p.evaluate(() => ({ html: document.querySelector('#main').innerHTML, key: localStorage.getItem('hayati-weather-v1'), chip: HayatiWeather.chip() }));
    const did = await p.evaluate(() => HayatiWeather.refresh()); await settle(p, 300);
    const after = await p.evaluate(() => ({ html: document.querySelector('#main').innerHTML, key: localStorage.getItem('hayati-weather-v1'), chip: HayatiWeather.chip() }));
    eq(did, false, 'the refresh reports failure'); eq(after.key, before.key, 'nothing was stored'); eq(after.chip, before.chip, 'nothing was drawn'); eq(after.html, before.html, 'and the page is byte for byte the same');
    eq(errs, []); await c.close(); });

  await test('The cold line appears at or below the threshold and not above it', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.click('[data-act="weather-pick"]'); await settle(p, 300);
    await offline(p);
    const warm = () => p.evaluate(() => /البس تقيل|Dress warm/.test(HayatiWeather.chip()));
    await forCity(p, { feels: 10 }); eq(await warm(), true, 'at the threshold (10°) the warm line shows');
    await forCity(p, { feels: 11 }); eq(await warm(), false, 'one degree above it, it does not');
    await p.evaluate(() => { saveSettings({ weatherCold: 16 }); render(); }); await settle(p, 200);
    await forCity(p, { feels: 15 }); eq(await warm(), true, 'the threshold the person set is the one used');
    eq(errs, []); await c.close(); });

  await test('The switch turns it off again: the flag clears, the chip goes and the label comes back', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.click('[data-act="weather-pick"]'); await settle(p, 300);
    await offline(p);
    await forCity(p, { t: 24, feels: 24 });
    ok(/24°/.test(await p.evaluate(() => HayatiWeather.chip())), 'on, and drawing the reading');
    await p.click('[data-act="weather-pick"]'); await settle(p, 400);
    eq(await p.evaluate(() => !!state.settings.weatherCityPicked), false, 'the flag is cleared');
    eq(await p.evaluate(() => HayatiWeather.chip()), '', 'the chip is gone');
    ok(/Show the weather|بيّن الطقس/.test(await p.locator('[data-act="weather-pick"]').innerText()), 'and the switch offers to show it again');
    eq(errs, []); await c.close(); });

  await test('Changing city while it is on fetches the new city and draws its reading', async () => {
    const { c, p, errs } = await ctx('settings');
    await p.click('[data-act="weather-pick"]'); await settle(p, 300);
    /* a real fetch resolves after a moment: resolving at once would hide a page that never re-renders */
    await p.evaluate(() => { window.__hits = []; window.fetch = u => { window.__hits.push(String(u)); return new Promise(res => setTimeout(() => res({ ok: true, json: () => Promise.resolve({ current: { temperature_2m: 21.4, apparent_temperature: 20.6, weather_code: 2 } }) }), 120)); }; });
    const next = await p.evaluate(() => { const other = PRAYER_CITIES[1]; const s = document.getElementById('p-city'); s.value = other[0]; s.dispatchEvent(new Event('change', { bubbles: true })); return { key: other[0], lat: other[3] }; });
    await settle(p, 500);
    const hits = await p.evaluate(() => window.__hits);
    eq(hits.length, 1, 'one call for the new city');
    ok(hits[0].includes('latitude=' + next.lat), 'and it is the new city coordinates: ' + hits[0].slice(0, 90));
    eq(await p.evaluate(() => JSON.parse(localStorage.getItem('hayati-weather-v1')).city), next.key, 'the reading is stored for the new city');
    ok(/21°/.test(await p.evaluate(() => HayatiWeather.chip())), 'and the chip draws it');
    eq(errs, []); await c.close(); });

  await test('The row updates when the reading arrives, on the Worship page where it is shown', async () => {
    const { c, p, errs } = await ctx('settings');
    /* the same shape as a real call: it lands after the tap, so only a render that waits for it can show the row */
    await p.evaluate(() => { window.fetch = () => new Promise(res => setTimeout(() => res({ ok: true, json: () => Promise.resolve({ current: { temperature_2m: 19.2, apparent_temperature: 18.4, weather_code: 3 } }) }), 120)); });
    ok(/Not shown until|مش بيظهر لحد ما/.test(await p.locator('#main').innerText()), 'before the tap the row says it is not showing');
    await p.click('[data-act="weather-pick"]'); await settle(p, 900);
    const row = await p.locator('#main').innerText();
    ok(/19°/.test(row), 'after the reading arrives the row shows it: ' + row.slice(0, 160));
    ok(!/No fresh reading|مفيش قراءة حديثة/.test(row), 'and the state line agrees with the button beside it');
    eq(errs, []); await c.close(); });

  await browser.close(); server.close();
  const s = summary(); console.log(`\nweather: ${s.pass} pass, ${s.fail} fail`); process.exit(s.fail ? 1 : 0);
})();
