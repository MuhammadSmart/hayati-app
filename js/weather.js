/* Weather for the prayer card (frame seven, 2026-12-09).
   One reading, kept on the device, and nothing else. Three rules decide everything here:
   1. Nothing is asked on the home. The block exists only after the person has actually switched it on, on the Worship
      page next to the city, so a defaulted city never puts weather on the page for a place nobody chose.
   2. Offline first. The reading is cached in localStorage and only shown while it is fresh; when it is missing, stale or
      from another city, the block draws nothing at all: no placeholder, no spinner, no dash.
   3. The block can never grow the prayer card. It is a small chip next to the prayer name, shorter than the name block,
      so a reading appearing or disappearing cannot move anything on the page. */
(function(){
  const KEY = "hayati-weather-v1";
  const FRESH_MS = 60 * 60 * 1000;   /* a reading older than an hour is not shown at all */
  const COLD_C = 10;                 /* feels-like at or below this gets the warm line; adjustable on the Worship page */
  const GLYPH = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style="flex:0 0 auto">'
    + '<path d="M13.4 2.4a7.3 7.3 0 0 0 8.3 8.8 7.7 7.7 0 0 1-8.3-8.8z" fill="rgba(255,255,255,.6)"/>'
    + '<path d="M7 20.6a4.7 4.7 0 0 1-.5-9.36 6.2 6.2 0 0 1 11.9 1.22 4 4 0 0 1-.62 8.14H7z" fill="#fff"/></svg>';

  function city(){
    const p = (state.settings && state.settings.prayer) || {};
    const row = PRAYER_CITIES.find(x => x[0] === p.city) || PRAYER_CITIES[0];
    /* "picked" is its own flag, not a comparison against the default: a fresh install resolves to Giza without anyone choosing it */
    return {key: row[0], ar: row[1], en: row[2], lat: row[3], lng: row[4], picked: !!(state.settings && state.settings.weatherCityPicked)};
  }
  function read(){
    try { const o = JSON.parse(localStorage.getItem(KEY) || "null"); return o && typeof o === "object" ? o : null; } catch (e){ return null; }
  }
  /* the one reading the card is allowed to draw, or null */
  function now(){
    const c = city(); if (!c.picked) return null;
    const o = read(); if (!o || o.city !== c.key) return null;
    if (!Number.isFinite(o.at) || Date.now() - o.at > FRESH_MS) return null;
    if (!Number.isFinite(o.t)) return null;
    return {t: o.t, feels: Number.isFinite(o.feels) ? o.feels : o.t, code: o.code || 0, at: o.at};
  }
  const threshold = () => Number.isFinite(+((state.settings || {}).weatherCold)) ? +state.settings.weatherCold : COLD_C;
  const cold = w => !!w && w.feels <= threshold();
  let busy = false;
  /* network only when the saved reading is missing or stale; a failed fetch leaves the page exactly as it was */
  async function refresh(){
    const c = city(); if (!c.picked || busy || !navigator.onLine) return false;
    const o = read(); if (o && o.city === c.key && Number.isFinite(o.at) && Date.now() - o.at < FRESH_MS) return false;
    busy = true;
    try {
      const url = "https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lng
        + "&current=temperature_2m,apparent_temperature,weather_code&timezone=auto";
      const r = await fetch(url, {cache: "no-store"});
      if (!r.ok) return false;
      const j = await r.json(), cur = j && j.current;
      if (!cur) return false;
      const t = Math.round(+cur.temperature_2m), feels = Math.round(+cur.apparent_temperature);
      if (!Number.isFinite(t)) return false;
      const rec = {city: c.key, at: Date.now(), t: t, feels: Number.isFinite(feels) ? feels : t, code: +cur.weather_code || 0};
      try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e){}
      /* the row on the Worship page says whether a reading exists, so the page is redrawn whatever view we are on,
         not only when the home is the one showing the chip */
      if (typeof scheduleRender === "function") scheduleRender();
      return true;
    } catch (e){ return false; } finally { busy = false; }
  }
  /* the chip itself. Empty string when there is nothing fresh to show. */
  function chip(){
    const w = now(); if (!w) return "";
    return '<div class="wx">'
      + '<span class="wx-chip">' + GLYPH + '<b>' + w.t + '°</b></span>'
      + (cold(w) ? '<span class="wx-line">' + L("البس تقيل", "Dress warm") + '</span>' : "")
      + '</div>';
  }
  /* the settings line: says what the block will do, and why it is not showing */
  function settingsRow(){
    const c = city(), w = now(), th = threshold();
    const state_txt = !c.picked ? L("مش بيظهر لحد ما تشغّله", "Not shown until you switch it on")
      : w ? L(`${w.t}° دلوقتي في ${c.ar}`, `${w.t}° in ${c.en} right now`)
      : L("مفيش قراءة حديثة، فالكارت مش بيعرض حاجة", "No fresh reading, so the card shows nothing");
    /* The switch is the consent, and it names the city it will show. It cannot be the city select: a native select
       fires no change event when someone re-chooses the option already selected, so a person who keeps the city they
       have (a fresh install already reads Giza) could never turn the chip on. */
    const toggle = '<button type="button" class="btn sm" data-act="weather-pick">'
      + (c.picked ? L("شيله من الكارت", "Hide it from the card") : L(`بيّن الطقس في ${c.ar}`, `Show the weather for ${c.en}`))
      + '</button>';
    return '<div class="row small" style="gap:8px;flex-wrap:wrap;margin-top:10px">'
      + '<span>' + L("الطقس في كارت الصلاة", "Weather on the prayer card") + ': <b>' + state_txt + '</b></span>'
      + toggle
      + '<span class="spacer"></span>'
      + '<label class="row small" style="gap:6px">' + L("البس تقيل عند", "Dress warm at") + ' <select data-change="weather-cold" aria-label="' + L("حد البرد", "Cold threshold") + '">'
      + [6, 8, 10, 12, 14, 16].map(v => '<option value="' + v + '"' + (v === th ? " selected" : "") + '>' + v + '°</option>').join("")
      + '</select></label></div>';
  }
  window.HayatiWeather = {city: city, now: now, cold: cold, refresh: refresh, chip: chip, settingsRow: settingsRow, FRESH_MS: FRESH_MS, COLD_C: COLD_C};
})();
