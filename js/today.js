/* Today: one next prayer and optional cards you can switch off and reorder.
   Loaded after shell.js and record.js, before boot.js. Shares the global scope with app.js. */

/* ---------- cards you can show, hide and reorder (kept in settings, so they travel with backups) ---------- */
const TODAY_CARDS = [
  /* .26: the way into free time, pinned right under the prayer card: picking up the phone should land on something
     worthwhile, not on social media. It holds the six ways in (read, watch, learn, play, a path, surprise) and the calm
     minute that used to be the separate pause card. Always shown and never moved (TODAY_PINNED); every other card stays
     yours to show, hide and reorder. */
  ["free", "عايز تمسك الموبايل؟", "Picking up your phone?", () => freeCard(), true],
  /* #73: the contextual card («النهاردة») keeps its place. Its evening entry («ختام اليوم») is gone from the
     engine, so it can no longer double the review «وقفة قبل النوم» on the same screen. */
  ["context", "النهاردة", "Today's shortlist", () => contextCard()],
  ["play", "تسلية مفيدة", "Play & Discover", () => typeof gamesTodayTile === "function" ? gamesTodayTile() : ""],
  ["plan", "الالتزام بالخطة", "Plan", () => scoreCard()], ["daily", "معلومة اليوم", "Daily fact", () => dailyCard()],
  ["garden", "الحديقة", "Garden", () => gardenCard()], ["gym", "الجيم", "Gym", () => gymCard()],
  ["challenge", "التحدي", "Challenge", () => challengeCard()],
  ["courses", "الكورسات", "Courses", () => coursesCard()],
  ["upcoming", "الجاي والتسبيح", "Upcoming and tasbih", () => { const up = upcomingCard(); return up + tasbihCard(!up, false); }],
  ["reflect", "تأمل اليوم", "Reflection", () => reflectCard()], ["body", "الجسم", "Body", () => bodyCard()]];
const TODAY_PRESETS = {
  /* .26: the free-time card (with the calm minute inside it) is in every preset, first */
  focused: ["free", "context"],
  balanced: ["free", "context", "play", "plan", "gym", "upcoming", "reflect"],
  full: TODAY_CARDS.map(c => c[0])};
const todayLocked = id => (TODAY_CARDS.find(c => c[0] === id) || [])[4] === true;
const TODAY_PINNED = "free"; /* first card under the prayer card in every preset and every saved order */
/* 2A: the three old blocks are one card now, so a saved list that names them is translated.
   The merged card is hidden only if all three were hidden. */
const TODAY_LEGACY = {discover: "context", now: "context", picks: "context"};
/* No saved choice yet means the focused set. An older saved list of hidden cards still works: everything not in it is shown. */
function todayShown(){
  const h = state.settings.todayHidden, all = TODAY_CARDS.map(c => c[0]);
  if (!Array.isArray(h)) return TODAY_PRESETS.focused;
  const hidden = new Set(h.filter(id => TODAY_LEGACY[id] !== "context"));
  /* the merged card is hidden when the saved list names it, or when it hid all three of the blocks it
     replaced. A list that hid only one of them keeps that block out of the card, not the whole card. */
  const hidAllThree = ["discover", "now", "picks"].every(id => h.includes(id));
  if (h.includes("context") || hidAllThree) hidden.add("context");
  return all.filter(id => todayLocked(id) || !hidden.has(id));
}
function todayOrder(){
  const all = TODAY_CARDS.map(c => c[0]);
  /* a saved order that still names discover/now/picks keeps its first position, translated to the merged card */
  const raw = Array.isArray(state.settings.todayOrder) ? state.settings.todayOrder : [];
  const saved = raw.map(id => TODAY_LEGACY[id] || id).filter((id, i, a) => all.includes(id) && a.indexOf(id) === i);
  const rest = all.filter(id => !saved.includes(id));
  const out = saved.concat(rest);
  /* .26: and the free-time card above everything, whatever a saved order says */
  out.splice(out.indexOf(TODAY_PINNED), 1); out.unshift(TODAY_PINNED);
  return out;
}
/* legacy ids (now, picks, discover) in a saved hidden list are kept on every save, so a partial hide survives an unrelated change.
   They are dropped only when the merged card itself is toggled or a preset is picked: that is the way to get the blocks back. */
function setTodayShown(ids, dropLegacy){
  const keep = new Set(ids), h = Array.isArray(state.settings.todayHidden) ? state.settings.todayHidden : [];
  const legacy = dropLegacy ? [] : h.filter(id => TODAY_LEGACY[id] === "context");
  saveSettings({todayHidden: TODAY_CARDS.map(c => c[0]).filter(id => !keep.has(id) && !todayLocked(id)).concat(legacy)}); render(); }
function moveTodayCard(id, d){
  /* the pinned card does not move, and nothing moves above it */
  const o = todayOrder(), i = o.indexOf(id), j = i + d; if (id === TODAY_PINNED || i < 0 || j < 1 || j >= o.length) return null;
  o.splice(i, 1); o.splice(j, 0, id); saveSettings({todayOrder: o}); return {pos: j + 1, of: o.length};
}


/* ---------- Living Sky: the prayer card's background follows the sky of the moment ----------
   The owner chose it on 13 Dec 2026 (prototype: seven scenes, no clock). The scene anchors come from prayerTimes(), so
   they follow the city and method in settings; they are visual only, and no time is made or shown. Colours are mixed by
   the browser (color-mix in oklab) and painted through CSS variables on one .ls layer behind the card's content. */
const SKY = {
  prefajr:{z:"#08171F",m:"#0F2534",h:"#22405A",g:"#5E7FA0",gi:.30,far:"#132B3B",mid:"#0E2230",near:"#0A1920",st:.75},
  fajr:   {z:"#0F2A33",m:"#1D4A51",h:"#7C8E7C",g:"#E6AE74",gi:.40,far:"#1C4048",mid:"#14323A",near:"#0E2428",st:.25},
  sunrise:{z:"#163C47",m:"#2D545A",h:"#D6A464",g:"#F3CE7C",gi:.55,far:"#3A5856",mid:"#26433F",near:"#14302F",st:0},
  dhuhr:  {z:"#18485A",m:"#285D68",h:"#9BBAAE",g:"#F5F1E7",gi:.34,far:"#2F5E62",mid:"#22484C",near:"#16363A",st:0},
  asr:    {z:"#22372F",m:"#464D31",h:"#B2844C",g:"#DDA35F",gi:.48,far:"#46482F",mid:"#333828",near:"#1E2A24",st:0},
  maghrib:{z:"#262738",m:"#6A4244",h:"#D4844F",g:"#EBA35C",gi:.60,far:"#55332F",mid:"#3B2528",near:"#22191E",st:.1},
  isha:   {z:"#0A1824",m:"#132838",h:"#273F56",g:"#C9D3DF",gi:.28,far:"#172C3D",mid:"#10232E",near:"#0A1A21",st:.9}
};
const SKY_COLS = ["z","m","h","g","far","mid","near"], SYN = 29.530589;
const cmix = (a, b, t) => `color-mix(in oklab,${a},${b} ${(t*100).toFixed(1)}%)`;
const skyDark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); };
/* the card stays on the night surface in both themes: on the paper page the far ridge is lifted a touch, on the night page
   everything is deepened a little so it does not glare */
function skyThemed(s, dark){ const o = {...s};
  for (const c of SKY_COLS) o[c] = dark ? (c === "g" ? s[c] : cmix(s[c], "#050E11", .14)) : c === "h" || c === "far" ? cmix(s[c], "#F5F1E7", .07) : c === "mid" || c === "near" ? cmix(s[c], "#173C43", .12) : s[c];
  o.gi = dark ? s.gi*.8 : s.gi; return o; }
/* where the sun or moon stands on the card: p 0 rises at one end, 1 sets at the other, and outside 0..1 it sinks.
   The horizon (.57) sits just under the far ridge (53-55% of the card), so the body comes up from behind the hill at p 0 */
const skyPos = (p, amp) => [.1 + .8*Math.max(-.1, Math.min(1.1, p)), .57 - Math.sin(Math.PI*Math.max(0, Math.min(1, p)))*amp + (p < 0 ? -p*.6 : p > 1 ? (p-1)*.6 : 0)];
/* the moon follows the Hijri day the app shows (hijri(), with the owner's offset): its age sets how much is lit, and it
   crosses the sky about age/29.5 of a day after the sun, above the horizon about 6.2 hours either side */
function skyMoon(k, now, t){
  const hd = hijri(k).d; if (!hd) return {k:0, up:false};
  const age = ((hd - .3 + (now - keyDate(k))/864e5 + .5) % SYN + SYN) % SYN, ph = 2*Math.PI*age/SYN, lit = (1 - Math.cos(ph))/2;
  const tr = +t.dhuhr + age/SYN*864e5, H = 6.2*36e5; let f = -1;
  for (const c of [tr - 894e5, tr, tr + 894e5]) if (Math.abs(now - c) < H){ f = (now - (c - H))/(2*H); break; }
  return {ph, k:lit, f, up: f >= 0 && lit > .02};
}
function skyScene(now){
  const dark = skyDark(), k = keyFmt.format(new Date(now)), y = prayerTimes(addDays(k, -1)), t = prayerTimes(k), n = prayerTimes(addDays(k, 1)), mn = 6e4;
  const A = [[+y.isha+30*mn,"isha"],[+t.fajr-50*mn,"prefajr"],[+t.fajr+10*mn,"fajr"],[+t.sunrise+15*mn,"sunrise"],[+t.dhuhr+20*mn,"dhuhr"],
    [+t.asr+30*mn,"asr"],[+t.maghrib+5*mn,"maghrib"],[+t.isha+30*mn,"isha"],[+n.fajr-50*mn,"prefajr"]];
  let i = A.findIndex(a => a[0] > now); if (i <= 0) i = i < 0 ? A.length-1 : 1;
  const [t0, a] = A[i-1], [t1, b] = A[i], v = Math.max(0, Math.min(1, (now-t0)/(t1-t0))), u = v*v*(3-2*v);
  const S0 = skyThemed(SKY[a], dark), S1 = skyThemed(SKY[b], dark), o = {};
  for (const c of SKY_COLS) o[c] = cmix(S0[c], S1[c], u);
  o.gi = S0.gi + (S1.gi-S0.gi)*u; o.st = S0.st + (S1.st-S0.st)*u;
  const day = (now - t.sunrise)/(t.maghrib - t.sunrise), [sx, sy] = skyPos(day, .4);
  o.heat = day > 0 && day < 1 ? Math.sin(Math.PI*day)**2 : 0;   /* the rays grow toward Dhuhr and fade at either end */
  const md = skyMoon(k, now, t); o.moon = md;
  if (day > -.12 && day < 1.12){ o.body = "sun"; [o.x, o.y] = [sx, sy]; o.bo = day > 0 && day < 1 ? 1 : 0; }   /* seen only between sunrise and Maghrib */
  else if (md.up){ o.body = "moon"; [o.x, o.y] = skyPos(md.f, .3); o.bo = Math.max(0, Math.min(1, Math.min(md.f, 1-md.f)*6, md.k/.08));
    /* the lit side faces the sun below the horizon: toward where it set in the evening, where it will rise at dawn */
    const m0 = +y.maghrib, nf = day > 1 ? (now - t.maghrib)/(n.sunrise - t.maghrib) : (now - m0)/(t.sunrise - m0);
    const th = Math.PI*(1 + Math.max(0, Math.min(1, nf)));
    o.lit = Math.atan2(250*(.5 - .3*Math.sin(th)) - o.y*250, 390*(.1 + .8*(1 - Math.cos(th))/2) - o.x*390); }
  else { o.body = "none"; o.x = o.y = .5; o.bo = 0; }
  if (day > -.3 && day < 1.3) [o.gx, o.gy] = [sx, sy];
  else if (o.body === "moon"){ [o.gx, o.gy] = [o.x, o.y]; o.gi *= .3 + .7*md.k; }
  else { [o.gx, o.gy] = [.5, .62]; o.gi *= .15; }
  return o;
}
const SKY_RAYS = (() => { let r = ""; for (let i = 0; i < 12; i++){ const a = i*Math.PI/6, L = i % 2 ? 19 : 27, w = i % 2 ? 1.1 : 1.7, c = Math.cos(a), s = Math.sin(a);
  const p = (rr, ww) => `${(30 + rr*c - ww*s).toFixed(2)},${(30 + rr*s + ww*c).toFixed(2)}`; r += `<polygon points="${p(10.5, w)} ${p(L, 0)} ${p(10.5, -w)}"/>`; }
  return `<svg width="60" height="60" viewBox="0 0 60 60"><g class="ls-rays">${r}</g></svg>`; })();
function skyBody(o, rtl){
  if (o.body === "sun") return SKY_RAYS;
  if (o.body !== "moon") return "";
  const rx = (10*Math.abs(Math.cos(o.moon.ph))).toFixed(2), deg = ((rtl ? Math.PI - o.lit : o.lit)*180/Math.PI).toFixed(1);
  return `<svg class="ls-moon" width="16" height="16" viewBox="0 0 24 24" style="transform:translate(-50%,-50%) rotate(${deg}deg)"><circle cx="12" cy="12" r="10" opacity=".1"/><path d="M12 2A10 10 0 0 1 12 22A${rx} 10 0 0 ${o.moon.k < .5 ? 0 : 1} 12 2Z"/></svg>`;
}
/* the sun or moon and its halo dim to 55% under the name and countdown block (start side, top), so the text stays on top */
const skyUnder = (x, y) => 1 - .45*Math.max(0, Math.min(1, (.58-x)/.08))*Math.max(0, Math.min(1, (.54-y)/.08));
function skyVars(o, rtl){
  const al = (c, a) => `color-mix(in oklab,${c},transparent ${((1 - Math.max(0, Math.min(1, a)))*100).toFixed(1)}%)`, mir = x => (rtl ? 1-x : x)*100, hu = skyUnder(o.gx, o.gy);
  return {"--z":o.z, "--m":o.m, "--h":o.h, "--f":o.far, "--mid":o.mid, "--near":o.near, "--g1":al(o.g, o.gi*.62*hu), "--g2":al(o.g, o.gi*.2*hu),
    "--hx":mir(o.gx).toFixed(1)+"%", "--hy":(o.gy*100).toFixed(1)+"%", "--st":(o.st*.85).toFixed(2), "--po":o.body === "sun" ? ".32" : ".14",
    "--bx":mir(o.x).toFixed(1)+"%", "--by":(o.y*100).toFixed(1)+"%", "--bo":(o.bo*skyUnder(o.x, o.y)).toFixed(2), "--heat":o.heat.toFixed(2), "--glow":(.2 + .4*(o.moon.k||0)).toFixed(2)};
}
const SKY_STARS = [[30,22,1],[62,48,.7],[96,16,.9],[140,38,.6],[178,12,1.1],[214,44,.7],[252,20,.8],[288,52,.6],[320,14,1],[352,40,.7],[378,24,.9],[118,64,.5],[236,70,.5],[304,82,.5]];
function skyHTML(){
  const o = skyScene(Date.now()), rtl = LANG === "ar", v = skyVars(o, rtl);
  return `<div class="ls" aria-hidden="true" style="${Object.entries(v).map(([p, x]) => `${p}:${x}`).join(";")}"><div class="ls-sky"></div><div class="ls-halo"></div>
    <svg class="ls-mirror" viewBox="0 0 400 300" preserveAspectRatio="none"><g class="ls-stars">${SKY_STARS.map(([x, y, r]) => `<path d="M${x} ${y+30}h0" stroke-width="${2*r}"/>`).join("")}</g><path class="ls-path" d="M28 166Q200 18 372 166"/></svg>
    <div class="ls-body ${o.body}">${skyBody(o, rtl)}</div>
    <svg class="ls-hills ls-mirror" viewBox="0 0 400 300" preserveAspectRatio="none"><path class="lf" d="M0 168C70 150 130 150 200 160S330 176 400 156V300H0Z"/><path class="lm" d="M0 190C90 172 170 182 240 186S350 178 400 188V300H0Z"/><path class="ln" d="M0 214C100 200 220 206 300 212S380 208 400 206V300H0Z"/><path class="lr" d="M0 168C70 150 130 150 200 160S330 176 400 156"/></svg>
    <div class="ls-veil"></div></div>`;
}
/* the minute tick repaints the same layer in place, so the change is a 1.2 s fade, not a jump */
function skyPaint(){
  const ls = document.querySelector("#hero > .ls"); if (!ls) return;
  const o = skyScene(Date.now()), rtl = LANG === "ar", v = skyVars(o, rtl), b = ls.querySelector(".ls-body");
  for (const p in v) ls.style.setProperty(p, v[p]);
  b.className = "ls-body " + o.body; b.innerHTML = skyBody(o, rtl);
}

/* ---------- the day on screen ---------- */

function heroCard(){
  const k = state.day, isToday = k === todayKey(), t = prayerTimes(k), d = state.days[k] || {}, p = d.prayers || {}, ad = d.adhkar || {};
  const np = isToday ? nextPrayer() : null, cfg = prayerCfg(), method = (PRAYER_METHODS[cfg.mk] || {});
  /* #78: one time per prayer per day, and the day it belongs to. npT is the time of the day the next prayer falls on,
     so after Isha it is tomorrow's Fajr; the line and the tile of that same prayer both print this one string, and no
     second rounding or offset sits between them. */
  const npT = np ? fmtTime(np.at) : "", npTomorrow = !!np && np.day !== k;
  /* #175: a logged prayer becomes a chip (its name and a check; the time and the status word stay for screen readers),
     and the prayers still to log share the space the chips free. The fewer there are, the fewer lines a tile needs
     (data-big: 5 = the full tiles, 3-4 = name and time, 1-2 = one line), so the row gets shorter as the day goes on.
     A next prayer that belongs to tomorrow is never a chip: it is tomorrow's, and that one is not logged yet. */
  const chip = x => !!p[x.k] && !(npTomorrow && np.p.k === x.k), big = PRAYERS.filter(x => !chip(x)).length, allDone = PRAYERS.every(x => p[x.k]);
  const tiles = PRAYERS.map(x => { const s = p[x.k], nx = !!np && np.p.k === x.k && (np.day === k || npTomorrow), c = chip(x);
    /* #78: the tile of a next prayer that belongs to tomorrow prints tomorrow's time (the same npT the line prints) and
       says «بكرة» instead of a record state, because tomorrow's prayer has not come and cannot be logged yet. */
    const tm = nx && npTomorrow ? npT : fmtTime(t[x.k]);
    const st = nx && npTomorrow ? L("بكرة", "Tomorrow") : s ? psL(s) : L("ما اتسجلتش", "Not logged");
    return `<button class="ptile ${s || ""} ${nx ? "next" : ""}${c ? " chip" : ""}" data-act="prayer-open" data-p="${x.k}" aria-expanded="${state.openPrayer === x.k}">
      <span class="ar">${x.ar}</span>${LANG === "en" ? `<span class="en">${x.en}</span>` : ""}<span class="tm">${tm}</span><span class="st">${st}</span>${c ? `<span class="ck" aria-hidden="true">✓</span>` : ""}</button>`; }).join("");
  /* #175: all five logged: one quiet line with a moon and a few stars in place of the row, until the day changes.
     «تعديل» brings the chips back to change a record. Plain words, no quoted text (the owner approves the line). */
  if (!allDone) state.prayerEdit = false;
  const openP = PRAYERS.find(x => x.k === state.openPrayer);
  /* #81: at most one primary action (the recorded state, see #115 below), the rest secondary. #115: the filled style means
     "this is what you recorded", so it goes only on a recorded status; with nothing recorded all four read the same (none
     pressed), «في وقتها» still first as the ordinary case. */
  const cur = openP ? (p[openP.k] || "") : "", first = cur || "ontime", order = [first].concat(Object.keys(PSTATUS).filter(s => s !== first));
  /* #175 (owner, 13 Dec): the picker covers nothing. Tapping a prayer swaps the row itself for the four statuses, in the
     row's own box (the tiles stay in place, hidden, so the card keeps its height), with a small ✕ (named for the prayer) as the way back.
     Escape or a status brings the tiles back. Tapping the recorded status again clears it: that is said to screen
     readers on that button instead of a visible line. */
  const opts = openP ? `<div class="popts" role="group" aria-label="${L("تسجيل صلاة", "Log")} ${esc(pName(openP))}">
      <button type="button" class="popts-x" data-act="prayer-open" data-p="${openP.k}" aria-label="${L("رجوع، ", "Back, ")}${esc(pName(openP))}"><span aria-hidden="true">✕</span></button>
      <div class="popts-main">
        ${order.map(s => `<button class="btn sm${s === cur ? " primary" : ""}" data-act="prayer-set" data-p="${openP.k}" data-s="${s}" aria-pressed="${s === cur}"${s === cur ? ` aria-describedby="popts-hint"` : ""}>${psL(s)}</button>`).join("")}
      </div>
      ${cur ? `<p class="popts-hint" id="popts-hint">${L("دوس تاني على نفس الحالة تمسحها", "Tap the same status again to clear it")}</p>` : ""}
    </div>` : "";
  const row = `<div class="prayers${opts ? " picking" : ""}" data-big="${big}"${allDone ? ` id="pd-row"` : ""}>${tiles}${opts}</div>`;
  const prow = !allDone ? row : `<div class="prayer-done">
      <svg class="pd-sky" viewBox="0 0 320 40" preserveAspectRatio="xMinYMid slice" aria-hidden="true" focusable="false"><path class="pd-moon" d="M20 9a11 11 0 1 0 10 16A9 9 0 1 1 20 9Z"/><g class="pd-stars"><circle cx="42" cy="9" r="1.4"/><circle cx="118" cy="33" r="1"/><circle cx="176" cy="7" r="1.2"/><circle cx="238" cy="33" r="1"/><circle cx="270" cy="10" r="1.4"/><circle cx="302" cy="28" r="1"/></g></svg>
      <p class="pd-line"><span class="pd-ar" dir="rtl" lang="ar">${"صلوات النهاردة كلها اتسجلت، تقبّل الله"}</span>${LANG === "en" ? `<span class="pd-en">All five logged. May Allah accept them.</span>` : ""}</p>
      <button class="pd-edit" type="button" data-act="prayer-edit" aria-expanded="${!!state.prayerEdit}"${state.prayerEdit ? ` aria-controls="pd-row"` : ""}>${L("تعديل", "Edit")}</button></div>${state.prayerEdit ? row : ""}`;
  const wx = (typeof HayatiWeather !== "undefined") ? HayatiWeather.chip() : "";
  const head = np
    ? `<div class="hero-next"><span class="hero-k">${L("الصلاة القادمة", "Next prayer")}</span><div class="hero-row"><div class="hero-line"><span class="hero-nm"><span class="hero-name ${LANG === "ar" ? "arf" : ""}" id="np-name">${pName(np.p)}</span>${npTomorrow ? `<span class="hero-when" id="np-when">${L("غدًا", "tomorrow")}</span>` : ""}</span>
        <span class="hero-in" id="np-in">${L("بعد", "in")} ${untilText(np.at - new Date())} · ${npT}</span></div>${wx}</div></div>`
    : `<div class="hero-next"><span class="hero-k">${L("صلوات يوم", "Prayers on")}</span><span class="hero-name">${esc(fmtDay(k, {weekday: "long", day: "numeric", month: "long"}))}</span></div>`;
  const adhk = [ad.morning ? L("الصباح", "Morning") : "", ad.evening ? L("المساء", "Evening") : "", ad.sleep ? L("النوم", "Before sleep") : ""].filter(Boolean);
  const sunN = Object.keys(d.sunnah || {}).length;
  /* .26: the card took half a phone screen. The name and the countdown share a line, and the sunrise line, the adhkar and
     the sunnah are one row of small toggles that open below it (the owner: "too big, make it easy on the eye") */
  /* owner, 16 Dec: on today the card shows the next prayer only; one tap opens the five, the adhkar, the sunan and sunrise.
     A picker or an edit already open keeps it open. Another day opens straight away: that page is for logging. */
  const fold = isToday && !state.prayersOpen && !state.openPrayer && !state.prayerEdit;
  const all = isToday ? (fold
    ? `<button type="button" class="hero-all hero-open" data-act="prayers-toggle" aria-expanded="false" aria-label="${L("كل الصلوات", "All prayers")}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9.5l6 6 6-6"/></svg></button>`
    : `<button type="button" class="hero-all" data-act="prayers-toggle" aria-expanded="true">${L("أقل", "Less")} <span aria-hidden="true">▴</span></button>`) : "";
  if (fold) return `<section class="card hero folded" id="hero" aria-label="${L("الصلاة", "Salah")}">${skyHTML()}${head}${all}</section>`;
  return `<section class="card hero" id="hero" aria-label="${L("الصلاة", "Salah")}">${skyHTML()}${head}${all}${prow}
    <div class="hero-mores">
    <details id="adh-details" class="hero-more" ${state.adhOpen ? "open" : ""}><summary>${L("الأذكار", "Adhkar")}${adhk.length ? ` <span class="muted small hm-s">· ${adhk.join(" · ")}</span><span class="muted small hm-k">✓</span>` : ""}</summary>
    <div class="row" style="margin-top:8px">
      <button class="btn sm ${ad.morning ? "primary" : ""}" data-act="adhkar" data-k="morning">${L("الصباح", "Morning")}</button>
      <button class="btn sm ${ad.evening ? "primary" : ""}" data-act="adhkar" data-k="evening">${L("المساء", "Evening")}</button>
      <button class="btn sm ${ad.sleep ? "primary" : ""}" data-act="adhkar" data-k="sleep">${L("النوم", "Before sleep")}</button>
      <button class="btn sm" data-act="listen-adhkar" data-n="أذكار الصباح والمساء">${L("▶ استمع", "▶ Listen")}</button>
      <button class="btn sm ghost" data-act="open-adhkar" data-n="أذكار الصباح والمساء">${L("اقرأ الأذكار ↗", "Read the adhkar ↗")}</button></div></details>
    <details id="sun-details" class="hero-more" ${state.sunOpen ? "open" : ""}><summary>${L("السنن", "Sunnah")}${sunN ? ` <span class="muted small hm-s">· ${sunN}/${SUNNAH.length}</span><span class="muted small hm-k">✓</span>` : ""}</summary><div class="toggles" style="margin-top:8px">
      ${SUNNAH.map(x => `<button class="btn sm ${(d.sunnah || {})[x.k] ? "on" : ""}" data-act="sunnah" data-k="${x.k}" aria-pressed="${!!(d.sunnah || {})[x.k]}">${L(x.ar, x.en)}</button>`).join("")}</div></details>
    <details id="meta-details" class="hero-more" ${state.metaOpen ? "open" : ""}><summary>${L("الشروق", "Sunrise")} ${fmtTime(t.sunrise)}</summary>
    <p class="hero-meta small muted">${L("الشروق", "Sunrise")} ${fmtTime(t.sunrise)} · ${esc(L(method.ar || cityName(), method.en || cityName()))} · ${esc(cityName())}</p></details></div></section>`;
}

/* owner, 17 Dec: folded, the card is a slim bar (name, countdown, a chevron); a tap anywhere on the bar opens it and «أقل»
   closes it again. render() rebuilds the card, so the open and close are animated afterwards: its height runs from the old
   size to the new one and the new content fades in. Nothing moves under prefers-reduced-motion. */
function heroBox(){ const h = document.getElementById("hero"); return h ? h.getBoundingClientRect().height : 0; }
function heroGrow(from){
  const h = document.getElementById("hero"); if (!h || !from || !h.animate) return;
  try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) { return; }
  const to = h.getBoundingClientRect().height; if (Math.abs(to - from) < 2) return;
  const ease = "cubic-bezier(.2,.7,.2,1)";
  h.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 340, easing: ease });
  h.querySelectorAll(":scope > :not(.ls)").forEach(el => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 80, easing: ease, fill: "backwards" }));
}
document.addEventListener("click", e => {
  const bar = e.target.closest && e.target.closest("#hero.folded");
  if (!bar || e.target.closest("button, a, input, select, summary, [data-act]")) return;
  const t = bar.querySelector('[data-act="prayers-toggle"]'); if (t) t.click();
});

/* ---------- first run: shown once, on an empty profile, to fit the app to the person's day ---------- */
const SLEEP_TIMES = ["21:00", "21:30", "22:00", "22:30", "23:00", "23:30", "00:00", "00:30", "01:00"];
const SETUP_LAYOUTS = [["focused", "مركّزة", "Focused", "الأهم بس", "Only the essentials"],
  ["balanced", "متوازنة", "Balanced", "+ الجيم والمحاسبة", "+ gym and muhasabah"],
  ["full", "كاملة", "Everything", "كل الكروت", "Every card"]];
/* a layout's cards: without the gym card when the person said they don't go, and with it in every layout when they said they do */
function presetIds(p){
  const ids = (TODAY_PRESETS[p] || TODAY_PRESETS.focused).filter(id => !(state.settings.noGym && id === "gym"));
  if (state.settings.noGym === false && !ids.includes("gym")) ids.push("gym");
  return ids;
}
const applySetupLayout = () => setTodayShown(presetIds(state.settings.setupLayout));
function setupCard(){
  if (state.settings.setupDone || Object.keys(state.days).length || state.mode === "private") return "";
  const head = `<h2>${L("أهلاً بيك في حياتي", "Welcome to Hayati")}</h2>
    <p class="small su-why">${L("الكارت ده بيظهر مرة واحدة بس، عشان نظبط التطبيق على مواعيدك. كل حاجة هنا تقدر تغيّرها بعدين، وبياناتك بتفضل على جهازك.", "This card shows only once, to fit the app to your day. You can change all of it later, and your data stays on your device.")}</p>`;
  const restore = `<label class="btn" for="su-import" style="cursor:pointer">${L("عندي نسخة احتياطية · استرجعها", "I have a backup · restore it")}</label><input type="file" id="su-import" accept="application/json,.json" data-change="import-file" hidden>`;
  const skip = `<button class="btn ghost sm" type="button" data-act="setup-skip">${L("تخطّي", "Skip")}</button>`;
  if (!state.setupNew) return `<section class="card c12 setup" id="setup">${head}
    <div class="row su-start"><button class="btn primary" type="button" data-act="setup-new">${L("أول مرة أستخدمه", "First time here")}</button>${restore}</div>
    <div class="su-foot">${skip}</div></section>`;
  const c = prayerCfg(), s = S(), sl = s.sleepAt || "23:00", fajr = prayerTimes(addDays(todayKey(), 1)).fajr, gym = s.noGym ? 0 : s.gymGoal, lay = s.setupLayout || "focused";
  const q = (label, ctrl, hint, forId) => `<div class="su-q">${forId ? `<label class="lbl" for="${forId}">${label}</label>` : `<span class="lbl">${label}</span>`}${ctrl}${hint ? `<span class="small muted">${hint}</span>` : ""}</div>`;
  return `<section class="card c12 setup" id="setup">${head}
    <div class="su-grid">
      ${q(L("المدينة (لمواقيت الصلاة)", "City (for prayer times)"), `<select id="p-city" data-change="p-city">${PRAYER_CITIES.map(x => `<option value="${esc(x[0])}" ${x[0] === c.city[0] ? "selected" : ""}>${esc(L(x[1], x[2]))}</option>`).join("")}</select>`,
        `${L("الفجر بكرة", "Fajr tomorrow")}: <b>${esc(fmtTime(fajr))}</b>`, "p-city")}
      ${q(L("ورد القرآن (صفحات في اليوم)", "Quran goal (pages a day)"), `<select id="su-goal" data-change="su-goal">${[1, 2, 4, 5, 10, 20].map(n => `<option value="${n}" ${n === s.quranGoal ? "selected" : ""}>${n}</option>`).join("")}</select>`, "", "su-goal")}
      ${q(L("ميعاد النوم", "Bedtime"), `<select id="su-sleep" data-change="sleep-at">${SLEEP_TIMES.map(v => `<option value="${v}" ${v === sl ? "selected" : ""}>${fmtHM(v)}</option>`).join("")}</select>`,
        (exPrefs().nightLock ? L("وقتها يظهر كارت النوم ويتقفل الاستكشاف لحد الفجر.", "Then the sleep card shows and Explore closes until Fajr.") : L("وقتها يظهر كارت النوم والاختيارات تبقى أهدى لحد الفجر. قفل الاستكشاف بالليل اختياري من إعداداته.", "Then the sleep card shows and picks get calmer until Fajr. Closing Explore at night is optional, in its settings.")), "su-sleep")}
      ${q(L("بتروح الجيم؟", "Do you go to the gym?"), `<div class="seg" role="group" aria-label="${L("مرات الجيم في الأسبوع", "Gym sessions a week")}">${[0, 2, 3, 4, 5].map(n => `<button type="button" data-act="su-gym" data-v="${n}" aria-pressed="${n === gym}">${n ? n : L("لا", "No")}</button>`).join("")}</div>`,
        L("كام مرة في الأسبوع. «لا» تشيل كارت الجيم من صفحة اليوم.", "Times a week. “No” removes the gym card from Today."))}
      ${q(L("عايز صفحة اليوم تبان إزاي؟", "How should Today look?"), `<div class="su-layouts" role="group" aria-label="${L("شكل صفحة اليوم", "Today layout")}">${SETUP_LAYOUTS.map(x => `<button type="button" class="su-lay" data-act="su-layout" data-p="${x[0]}" aria-pressed="${x[0] === lay}"><b>${L(x[1], x[2])}</b><span class="small">${L(x[3], x[4])}</span></button>`).join("")}</div>`, "")}
    </div>
    <div class="row su-foot"><button class="btn primary" type="button" data-act="setup-done">${L("احفظ إعداداتي", "Save my settings")}</button>${skip}${restore}</div></section>`;
}

/* 2A: the one contextual card: the Now suggestion (only when suggestions are on and the day is live), then today's
   discoveries. Their ids stay on the inner blocks so links, tests and habits keep working. A saved hidden list that named
   one of the old blocks keeps that block out, and the card still shows the other: hiding one thing was never meant to
   bring the others back. The ways into free time (#discover) moved to their own card at the top in .26 (freeCard). */
function contextCard(){
  const h = Array.isArray(state.settings.todayHidden) ? state.settings.todayHidden : null;
  const on = id => !h || !h.includes(id);
  const parts = [on("now") ? nowCard() : "", on("picks") ? picksCard() : ""].filter(Boolean);
  if (!parts.length) return "";
  return `<section class="card c12 ctx" id="context"><h2>${L("النهاردة", "Today's shortlist")}</h2>${parts.join("")}</section>`;
}

/* ---------- customize: switch cards on and off, and move them up or down (works with the keyboard) ---------- */
function todayCustomizer(){
  const on = new Set(todayShown()), open = !!state.custToday, order = todayOrder();
  const list = open ? order.map((id, i) => { const c = TODAY_CARDS.find(x => x[0] === id), nm = L(c[1], c[2]), lock = todayLocked(id);
    if (id === TODAY_PINNED) return `<li class="cust-row"><label class="row" style="gap:8px"><input type="checkbox" data-act="cust-card" data-id="${id}" checked disabled> <span>${nm}</span></label><span class="small muted">${L("ثابت تحت الصلاة", "Fixed under the prayer card")}</span></li>`;
    return `<li class="cust-row"><label class="row" style="gap:8px"><input type="checkbox" data-act="cust-card" data-id="${id}" ${on.has(id) ? "checked" : ""} ${lock ? "disabled" : ""}> <span>${nm}</span></label>
      <span class="cust-mv"><button class="iconbtn sm" type="button" data-act="cust-move" data-id="${id}" data-d="-1" ${i <= 1 ? "disabled" : ""} aria-label="${L(`حرّك ${nm} لفوق`, `Move ${nm} up`)}">↑</button>
      <button class="iconbtn sm" type="button" data-act="cust-move" data-id="${id}" data-d="1" ${i === order.length - 1 ? "disabled" : ""} aria-label="${L(`حرّك ${nm} لتحت`, `Move ${nm} down`)}">↓</button></span></li>`; }).join("") : "";
  return `<section class="card cust" id="customize"><h2>${L("تخصيص اليوم", "Customize Today")} <span class="right"><button class="btn sm" type="button" data-act="cust-toggle" aria-expanded="${open}" aria-controls="cust-panel">${open ? L("إغلاق", "Close") : L("تعديل", "Edit")}</button></span></h2>
    <div id="cust-panel" ${open ? "" : "hidden"}><p class="small muted" style="margin:0 0 10px">${L("الصلاة دايمًا فوق، وتحتها «عايز تمسك الموبايل؟». اختار باقي الكروت اللي تظهر ورتّبها بالأسهم. بتتحفظ مع النسخة الاحتياطية.", "The next prayer always stays on top, with “Picking up your phone?” right under it. Choose which other cards show and move them with the arrows. This is saved in your backup.")}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${[["focused", "مركّزة", "Focused"], ["balanced", "متوازنة", "Balanced"], ["full", "كاملة", "Everything"]].map(x => `<button class="btn sm" type="button" data-act="cust-preset" data-p="${x[0]}">${L(x[1], x[2])}</button>`).join("")}</div>
      <div class="row small" style="gap:8px;margin-bottom:10px"><span>${L("وقفة قبل النوم", "Evening pause")}</span><select data-change="mh-lead" aria-label="${L("وقت ظهور وقفة قبل النوم", "When the evening pause appears")}">${[[0, "مقفولة", "Off"], [30, "قبل النوم بنص ساعة", "30 min before bed"], [60, "قبل النوم بساعة", "1 hour before bed"], [90, "قبل النوم بساعة ونص", "90 min before bed"]].map(x => `<option value="${x[0]}" ${muhasabahLead() === x[0] ? "selected" : ""}>${L(x[1], x[2])}</option>`).join("")}</select></div>
      <div class="row small" style="gap:8px;margin-bottom:10px"><span>${L("توصيات «الآن»", "“Now” suggestions")}: <b>${state.settings.nowEnabled === false ? L("متوقفة", "off") : L("تعمل", "on")}</b></span>${state.settings.nowEnabled === false ? `<button class="btn sm" type="button" data-act="now-on">${L("تشغيل", "Turn on")}</button>` : `<button class="btn sm" type="button" data-act="now-off">${L("إيقاف", "Turn off")}</button>`}</div>
      <ol class="cust-list">${list}</ol></div></section>`;
}

/* ---------- Quran: today's reading first, revision and memorising folded under it ---------- */
/* Arabic counted noun: صفحة واحدة، صفحتين، 3 إلى 10 صفحات، 11 وأكتر صفحة (H-26; a general plural helper is phase 1, H-14) */
const qPagesAr = n => n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتين" : n >= 3 && n <= 10 ? `${n} صفحات` : `${n} صفحة`;
function quranCard({insideAtlas = false} = {}){
  const k = state.day, q = quranOf(k), s = S(), qg = quranGoalOn(k), cur = s.hifzCurrent, p = pct(q.read, qg);
  const curLine = cur ? `<div class="small muted">${L("بتحفظ دلوقتي سورة","Memorizing")} <b style="color:var(--ink);font-family:var(--ar);font-size:16px">${SURAH_AR[cur-1]}</b>${LANG==="en"?` (${SURAH_TR[cur-1]})`:""} · ${clamp(s.hifz[cur]||0,0,AYAHS[cur-1])}/${AYAHS[cur-1]} ${L("آية","ayahs")}</div>` : `<div class="small muted">${L("اختر سورة للحفظ من صفحة القرآن.","Pick a surah to memorize in the Quran tab.")}</div>`;
  const extra = q.rev || q.newA;
  return `<section class="card qr" id="quran-card"><h2>${insideAtlas ? L("ورد القراءة","Reading goal") : `${L("القرآن","Quran")} <span class="right muted">${L("صفحة","Page")} ${s.readingPage} · ${L("الجزء","Juz")} ${juzOf(s.readingPage)}</span>`}</h2>
    <div class="qr-main"><div class="qr-n"><b class="num">${q.read}</b><span class="muted">${L(`من ${qPagesAr(qg)}`, `of ${qg} ${qg === 1 ? "page" : "pages"}`)}</span></div><span class="spacer"></span>${stepper("q-read", q.read, "", true)}</div>
    <div class="bar gold" style="margin:10px 0 12px"><i style="width:${Math.min(100, p)}%"></i></div>
    ${insideAtlas ? "" : `<div class="row"><button class="btn sm" data-act="open-mushaf">${L(`افتح المصحف عند صفحة ${s.readingPage}`, `Open the mushaf at page ${s.readingPage}`)}</button></div>`}
    <details class="qr-more" ${extra ? "open" : ""}><summary>${L("المراجعة والحفظ", "Revision and memorising")}${extra ? ` <span class="muted small">· ${q.rev} / ${q.newA}</span>` : ""}</summary><div class="stack" style="margin-top:10px">
      <div class="row"><div class="metric"><span class="l">${L("صفحات المراجعة","Revision pages")}</span></div><span class="spacer"></span>${stepper("q-rev",q.rev)}</div>
      <div class="row"><div class="metric"><span class="l">${L("آيات حفظتها اليوم","New ayahs memorized")}</span></div><span class="spacer"></span>${stepper("q-new",q.newA)}</div>
      ${curLine}${insideAtlas ? "" : revisionTodayLine()}${khatmaLine()}</div></details></section>`;
}

/* ---------- the evening Muhasabah window (issue #40) ---------- */
/* Exact local minutes, never the rounded sleepHour: a 00:30 bedtime opens its window at 23:30 the evening before, and
   the day it asks about is the day that is ending (nightKey), so a window that crosses midnight keeps one reflection day. */
function muhasabahLead(){ const v = state.settings.muhasabahLeadMins; return v === 0 ? 0 : (Number.isFinite(+v) && +v > 0 ? +v : 60); }
/* the evening is from Maghrib until Fajr: the day's review never shows in the morning or the afternoon */
const eveningNow = (now = new Date()) => { const t = prayerTimes(todayKey()); return now >= t.maghrib || now < t.fajr; };
function eveningWindow(now = new Date()){
  const lead = muhasabahLead(), sl = sleepMins(), mins = now.getHours() * 60 + now.getMinutes(), start = (sl - lead + 1440) % 1440;
  const on = !!lead && eveningNow(now) && (start <= sl ? (mins >= start && mins < sl) : (mins >= start || mins < sl));
  return { on, start, bedtime: sl, leadMins: lead, mins, day: nightKey() };
}
/* "Later" is a setting, not a stray key: every other dismissal in this app lives in state.settings (nowDismissed through
   HayatiContext.dismiss), so it travels in the backup and comes back on another device. A localStorage key would survive a
   restore that never knew about it, and would be invisible to anything that inspects settings. */
function muhasabahDismissed(day){ const o = state.settings && state.settings.muhasabahDismissed; return !!o && o.day === day; }
function muhasabahLegacy(day){ const r = (state.days[day] || {}).reflect || {}; return !!(r.mood || r.energy || String(r.good || "").trim() || String(r.improve || "").trim() || String(r.grateful || "").trim()); }
/* Opening the card, or rating mood alone, is not completion: only the guided pause's own save counts. */
function muhasabahState(day){
  const r = (state.days[day] || {}).reflect || {};
  if (typeof wkAnswered === "function" && wkAnswered(r)) return "saved";
  if (typeof wakfaDraftOn === "function" && wakfaDraftOn(day)) return "draft";
  if (muhasabahDismissed(day)) return "dismissed";
  if (muhasabahLegacy(day)) return "legacy";
  return "none";
}
/* ---------- #90: the tap-only reflection card ----------
   The owner's ruling: it is not called «المحاسبة», nothing in it may imply he stopped to judge himself, and it must not ask
   anyone to type. Two lines, taps only, «أخرى» the single escape hatch. The mood is asked in one place only, «دقيقة مع حياتي»,
   so this card no longer asks it; a feeling saved here before stays in the day record. */
const MH_G = [["health","الصحة","Health"],["family","الأهل","Family"],["work","الشغل","Work"],["friends","أصحابي","Friends"],
  ["rizq","الرزق","Provision"],["sitr","الستر","Being covered"],["time","وقت فاضي","Free time"],["ilm","علم","Knowledge"],
  ["sleep","نوم كويس","Good sleep"],["calm","راحة البال","Peace of mind"]];
const MH_T = [["fajr","أصحى للفجر","Wake for Fajr"],["gym","أتمرن","Exercise"],["work","أخلّص شغل مؤجّل","Finish delayed work"],
  ["visit","أزور حد","Visit someone"],["read","أقرأ","Read"],["sleep","أنام بدري","Sleep early"],["save","أوفّر","Save"],
  ["tidy","أرتّب حاجة","Tidy something"],["walk","أمشي","Walk"],["call","أكلّم صاحبي","Call a friend"]];
const mhGet = day => { const m = (state.days[day] || {}).mh || {}; return { g: Array.isArray(m.g) ? m.g.slice() : [], t: Array.isArray(m.t) ? m.t.slice() : [], feel: m.feel || "", go: m.go || "", to: m.to || "" }; };
function setDayMh(day, m){
  const d = getDay(day); d.mh = { g: m.g.slice(), t: m.t.slice(), feel: m.feel, go: m.go || "", to: m.to || "" };
  saveDay(day, d); render();
}
function mhLine(day, f, label, opts, cap, m){
  const picked = m[f], full = picked.length >= cap;
  const chip = ([v, ar, en]) => `<button type="button" class="btn sm${picked.includes(v) ? " on" : ""}" data-act="mh-${f}" data-v="${v}" data-day="${day}" aria-pressed="${picked.includes(v)}"${!picked.includes(v) && full ? " disabled" : ""}>${picked.includes(v) ? "✓ " : ""}${L(ar, en)}</button>`;
  const others = picked.filter(v => v.startsWith("x:")).map(v => `<button type="button" class="btn sm on" data-act="mh-${f}" data-v="${v}" data-day="${day}" aria-pressed="true">✓ ${esc(v.slice(2))}</button>`).join("");
  const other = `<button type="button" class="btn sm ghost" data-act="mh-other" data-f="${f}" data-day="${day}" aria-expanded="${state.mhOther === f}">${L("أخرى", "Other")}</button>`;
  const input = state.mhOther === f ? `<label class="small muted" style="display:block;margin-top:8px">${L("اكتبها", "Write it")}
    <input id="mh-other-${f}" type="text" maxlength="40" data-change="mh-other-add" data-f="${f}" data-day="${day}" style="margin-top:4px"></label>` : "";
  return `<div class="mh-line"><div class="row small"><span>${label}</span><span class="spacer"></span><span class="chip${full ? " good" : ""}">${picked.length} ${L("من", "of")} ${cap}</span></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">${opts.map(chip).join("")}${others}${full ? "" : other}</div>${input}</div>`;
}
function mhTapCard(day, opts = {}){
  const m = mhGet(day);
  return `<div class="mh-tap stack">
    ${mhLine(day, "g", L("اختار 5 حاجات انت ممتن لها", "Pick 5 things you're grateful for"), MH_G, 5, m)}
    ${mhLine(day, "t", L("اختار 3 حاجات نفسك تعملها بكرة", "Pick 3 things you want to do tomorrow"), MH_T, 3, m)}
  </div>${opts.after || ""}`;
}
function muhasabahCard(){
  const ev = eveningWindow(), st = muhasabahState(ev.day), m = mhGet(ev.day);
  const later = `<button class="linkbtn" type="button" data-act="mh-later">${L("لاحقًا", "Later")}</button>`;
  const done = m.g.length || m.t.length;
  /* the guided pause is a feature that stays: it is a quiet link beside «لاحقًا», never the big button it used to be, so the
     card still leads with the three taps and the longer flow is still one tap away for anyone who wants it */
  const pause = `<button class="linkbtn" type="button" data-act="wakfa-open" data-day="${ev.day}">${wakfaDraftOn(ev.day)
    ? L("كمّل وقفتك", "Continue your pause") : L("الوقفة الكاملة", "The full pause")}</button>`;
  const legacy = muhasabahLegacy(ev.day) ? `<div class="small muted">${L("ملاحظة محفوظة", "A note is saved")}</div>` : "";
  /* the title is his words, the two halves weigh the same, and it is not called a reckoning */
  return `<section class="card c12 mh-card" id="muhasabah-card"><h2>${L("يومك كان إزاي، وبكرة عايزه إزاي؟", "How was your day, and how do you want tomorrow?")}</h2>
    ${mhTapCard(ev.day, { after: `<div class="row mh-actions" style="gap:10px;align-items:center;margin-top:10px">${done ? `<span class="small muted">${L("محفوظ", "Saved")}</span>` : ""}${pause}${later}</div>` })}
    ${legacy}
  </section>`;
}
let lastEvening = null, pendingEvening = false;
const activeEditor = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
/* #40: a window boundary that passes while the user is typing is remembered, not swallowed: the promoted card arrives as soon
   as the field is left, without waiting for an unrelated render to happen first. */
function flushEvening(){
  if (!pendingEvening) return false;
  if (typeof eveningWindow !== "function") return false;
  pendingEvening = false; lastEvening = eveningWindow().on;
  if (state.view === "today") scheduleRender();
  return true;
}
document.addEventListener("focusout", () => { setTimeout(() => { if (!activeEditor()) flushEvening(); }, 0); });
/* #175: the picker takes the row's place, so focus follows it: into the recorded (or first) status when it opens, and back
   to the prayer's tile when it closes (a status chosen, the back control, Escape). A full day has no tile left after the
   fifth status, so focus goes to «تعديل». Escape closes it; a sheet open on top keeps Escape for itself. */
let pickerWas = null;
/* the rise sits on #main, which a redraw keeps (only its contents are replaced), so the weather and content that land
   after the first paint redraw Today without cutting or restarting it; a new visit starts it again */
AFTER_RENDER.push(main => {
  if (state.view !== "today"){ main.classList.remove("home-enter"); return; }
  if (!state.homeRise) return; state.homeRise = false;
  main.classList.remove("home-enter"); void main.offsetWidth; main.classList.add("home-enter");
});
AFTER_RENDER.push(main => {
  const k = state.view === "today" ? state.openPrayer : null, was = pickerWas; pickerWas = k;
  if (k === was) return;
  const hero = main.querySelector("#hero"); if (!hero) return;
  if (k) { const b = hero.querySelector('.popts .btn[aria-pressed="true"]') || hero.querySelector(".popts .btn"); if (b) b.focus({preventScroll: true}); return; }
  const ae = document.activeElement; if (ae && ae !== document.body && !hero.contains(ae)) return;
  const t = hero.querySelector(`.ptile[data-p="${CSS.escape(was)}"]`) || hero.querySelector('[data-act="prayer-edit"]') || hero.querySelector(".hero-all"); if (t) t.focus({preventScroll: true});
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !state.openPrayer || state.view !== "today" || document.getElementById("sheet-bg")?.classList.contains("open")) return;
  e.preventDefault(); state.openPrayer = null; render();
});
Object.assign(ACT, {
  /* #175: the completed-day banner's «تعديل» shows the five chips again; a view flag, nothing is stored */
  "prayer-edit": () => { state.prayerEdit = !state.prayerEdit; render(); },
  "prayers-toggle": () => { const was = heroBox(); state.prayersOpen = !(state.prayersOpen || state.openPrayer || state.prayerEdit); if (!state.prayersOpen){ state.openPrayer = null; state.prayerEdit = false; } render(); heroGrow(was); },
  "mh-later": () => { saveSettings({ muhasabahDismissed: { day: eveningWindow().day } }); render(); },
  /* #90: every tap saves at once. There is no save button and nothing to submit. Tapping past a cap is ignored rather than
     swapping an answer out, so a full line never silently loses one. */
  "mh-g": el => { const day = el.dataset.day, v = el.dataset.v, m = mhGet(day), i = m.g.indexOf(v);
    if (i >= 0) m.g.splice(i, 1); else if (m.g.length < 5) m.g.push(v); setDayMh(day, m); },
  "mh-t": el => { const day = el.dataset.day, v = el.dataset.v, m = mhGet(day), i = m.t.indexOf(v);
    if (i >= 0) m.t.splice(i, 1); else if (m.t.length < 3) m.t.push(v); setDayMh(day, m); },
  "mh-other": el => { state.mhOther = state.mhOther === el.dataset.f ? null : el.dataset.f; render(); },
});
Object.assign(CHANGE, {
  /* «أخرى» is the one escape hatch: it opens a small field only when it is tapped, and what is written there is one more
     answer in the same line, capped the same way */
  "mh-other-add": el => { const day = el.dataset.day, f = el.dataset.f, txt = String(el.value || "").trim().slice(0, 40);
    if (!txt) { state.mhOther = null; render(); return; }
    const m = mhGet(day), cap = f === "g" ? 5 : 3, v = "x:" + txt;
    if (!m[f].includes(v) && m[f].length < cap) m[f].push(v);
    state.mhOther = null; setDayMh(day, m); },
});

/* ---------- the page ---------- */
function todayFlow(noReflect){
  const on = new Set(todayShown()), items = [];
  todayOrder().forEach(id => { if (!on.has(id) || (noReflect && id === "reflect") || (id === "reflect" && state.day === todayKey() && !eveningNow())) return; const html = TODAY_CARDS.find(c => c[0] === id)[3](); if (html) items.push({id, html}); });
  return items;
}
/* #141: on a Friday, one line under the prayer card naming the Friday sunan from the FRIDAY set the sunan log uses.
   A reminder, not a checklist: nothing to tap, and off Friday nothing at all. */
const fridayRow = () => dow(state.day) !== 5 ? "" : `<p class="fri-row" id="fri-row"><b>${L("سنن الجمعة", "Friday sunan")}</b>${FRIDAY.map(x => `<span><span aria-hidden="true">${x.e}</span> ${L(x.sa, x.se)}</span>`).join("")}</p>`;
/* owner, 16 Dec: one short line each time the app opens, to pick something useful over passive scrolling.
   The next line in the list on every launch, so it changes each open and comes round again only after all of them. */
const MOTIVES = [
  ["خمس دقايق هنا أنفع من ساعة سكرول.", "Five minutes here beat an hour of scrolling."],
  ["بدل ما تقلّب، اتعلّم حاجة صغيرة تفضل معاك.", "Instead of flicking through, learn one small thing that stays."],
  ["إنت اللي بتختار وقتك يروح فين، مش الفيد.", "You choose where your time goes, not the feed."],
  ["معلومة واحدة النهارده أحسن من مية فيديو مش فاكر منهم حاجة.", "One fact today beats a hundred clips you won't remember."],
  ["الموبايل في إيدك؟ خلّيه يفيدك دقيقتين.", "Phone in hand? Let it give you two good minutes."],
  ["السكرول بياخد ومبيدّيش. جرّب حاجة بتدّيك.", "Scrolling takes and gives nothing back. Try something that gives."],
  ["دقيقة هدوء دلوقتي هتفرق في باقي يومك.", "A calm minute now changes the rest of your day."],
  ["حل لغز صغير، وخلّي دماغك تصحى.", "Solve a small puzzle and wake your mind up."],
  ["كل يوم حاجة جديدة، وبعد شهر هتستغرب قد إيه عرفت.", "Something new each day, and in a month you'll be surprised how much you know."],
  ["مش لازم كتير. حاجة واحدة مفيدة كفاية.", "It doesn't take much. One useful thing is enough."],
  ["الفيد مش هيفتكرك. إنت اللي هتفتكر اللي اتعلمته.", "The feed won't remember you. You'll remember what you learned."],
  ["اقرا صفحة، اتفرج على مقطع مفيد، أو العب حاجة بتشغّل دماغك.", "Read a page, watch a good clip, or play something that makes you think."],
  ["وقتك أغلى من إنه يضيع في تقليب.", "Your time is worth more than endless flicking."],
  ["ابدأ بحاجة صغيرة، والباقي هييجي لوحده.", "Start small, and the rest follows."],
  ["النهارده فرصة تعرف حاجة ماكنتش تعرفها امبارح.", "Today is a chance to know something you didn't yesterday."],
  ["جرّب «فاجئني» وشوف هيطلعلك إيه.", "Try «Surprise me» and see what comes up."]
];
const MOTIVE_N = (() => { try { const n = +localStorage.getItem("hayati-motive") || 0; localStorage.setItem("hayati-motive", (n + 1) % MOTIVES.length); return n % MOTIVES.length; } catch (e) { return 0; } })();
const motiveLine = () => { const m = MOTIVES[MOTIVE_N]; return `<p class="motive" id="motive"><span class="motive-ic" aria-hidden="true">✦</span><span>${esc(L(m[0], m[1]))}</span></p>`; };
/* the radio look's home (owner's sketch, 2026-12-21): his two parts, الدين and الدنيا, as radio keys that open pages the
   app already has, and a dial over five stations from what the app already has. The dial goes through them once per visit
   and stops (rule 9: nothing endless); a tap on a station stops it there; with reduced motion it never moves by itself. */
let rhIdx = 0, rhTimer = 0, rhVisit = -1;
function rhStations(){
  const g = typeof GAMES_LIST !== "undefined" && typeof gDayNum === "function" ? GAMES_LIST[gDayNum() % GAMES_LIST.length] : null;
  let pr = null; try { pr = nextPrayer(); } catch (e){}
  return [
    {ar: "الدين", en: "Faith", href: "#prayers", t: pr ? L(`الصلاة الجاية: ${pr.p.ar} ${fmtTime(pr.at)}`, `Next prayer: ${pr.p.en} ${fmtTime(pr.at)}`) : L("مواعيد الصلاة", "Prayer times")},
    {ar: "الدنيا", en: "World", href: "#games", t: g ? L(`لعبة النهارده: ${g.ar}`, `Today's game: ${g.en}`) : L("ألعاب ذكاء", "Brain games")},
    {ar: "الدين", en: "Faith", href: "#hadith", t: L("حديث اليوم", "Hadith of the day")},
    {ar: "الدنيا", en: "World", href: "#explore", t: L("معلومة اليوم في استكشف", "Today's fact in Explore")},
    {ar: "الدين", en: "Faith", href: "#mushaf", t: L("كمّل وِردك في المصحف", "Carry on in the Mushaf")}];
}
function rhShow(i){
  const st = rhStations(), d = document.getElementById("rh-dial"); if (!d) return;
  rhIdx = (i + st.length) % st.length; const s = st[rhIdx];
  d.querySelector(".rh-needle").style.left = (10 + rhIdx * 20) + "%";
  d.querySelectorAll(".rh-st").forEach((b, n) => b.setAttribute("aria-pressed", n === rhIdx));
  const a = d.querySelector(".rh-now"); a.href = s.href; a.textContent = s.t;
}
function rhStart(){
  const v = state.visit || 0; if (rhVisit === v) return;
  rhVisit = v; rhIdx = 0; clearInterval(rhTimer); rhTimer = 0;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rhTimer = setInterval(() => { if (!document.getElementById("rh-dial") || rhIdx >= 4){ clearInterval(rhTimer); rhTimer = 0; return; } rhShow(rhIdx + 1); }, 4000);
}
function radioHome(){
  setTimeout(rhStart, 0);
  const st = rhStations(), cur = st[rhIdx] || st[0];
  const key = (href, ar, en) => `<a class="rh-k" href="${href}">${L(ar, en)}</a>`;
  return `<section class="card rh" aria-labelledby="rh-t"><h2 class="rh-title" id="rh-t">${L("حياتنا", "Our life")}</h2>
    <div class="rh-parts">
      <div class="rh-part"><h3>${L("جزء الدين", "Faith")}</h3><div class="rh-keys">${key("#prayers","صلاة","Prayer")}${key("#quran","قراءة","Reading")}${key("#hadith","حديث","Hadith")}</div></div>
      <div class="rh-part"><h3>${L("جزء الدنيا", "World")}</h3><div class="rh-keys">${key("#clips","ريلز مفيدة","Useful reels")}${key("#explore","معلومات مفيدة","Useful facts")}${key("#games","ألعاب ذكاء","Brain games")}${key("#games","ألعاب ترفيهية","Fun games")}</div></div>
    </div>
    <div class="rh-dial" id="rh-dial">
      <div class="rh-scale" dir="ltr" role="group" aria-label="${L("المحطات", "Stations")}">${st.map((x, n) => `<button type="button" class="rh-st" data-act="rh-st" data-n="${n}" aria-pressed="${n === rhIdx}">${L(x.ar, x.en)}</button>`).join("")}<span class="rh-needle" aria-hidden="true" style="left:${10 + rhIdx * 20}%"></span></div>
      <a class="rh-now" href="${cur.href}">${esc(cur.t)}</a>
    </div></section>`;
}
ACT["rh-st"] = el => { clearInterval(rhTimer); rhTimer = 0; rhShow(+el.dataset.n); };
function viewToday(){
  const f = weekFocus(), live = state.day === todayKey(), night = live && isNight();
  /* Frame seven (2026-12-09): the home is the prayer card, the free-time card, and one review card at the end.
     The evening pause is the only review entry on the page, it is always the last thing on it, and the header sits
     tight under the date: the day-arrows row is gone, because the date itself is the picker. */
  const ev = eveningWindow(), onReflectionDay = state.day === ev.day || (state.day === todayKey() && ev.day === nightKey());
  const showMh = ev.on && !night && onReflectionDay && muhasabahState(ev.day) !== "dismissed";
  /* the night layout is untouched: it owns its own pause entry, so the promoted card steps aside for it.
     The prayer card leads at night too (owner, 2026-12-09): the sleep card and the reflection come after it. */
  const top = night ? nightCard() + reflectCard() : "";
  /* owner, 16 Dec: the prayer card leads by default; Settings can move it to the end of the page */
  const pray = heroCard() + fridayRow(), low = S().prayerPos === "bottom";
  const hero = (low ? "" : pray) + setupCard() + (typeof introCard === "function" ? introCard() : "");
  const items = todayFlow(showMh && muhasabahState(ev.day) !== "legacy");
  /* the page rises in once per visit to Today, not on every redraw a tap causes; a cold start opens on Today with no
     view change, so state.visit is still unset there and counts as visit 0 */
  const v = state.visit || 0; if (state.homeVisit !== v){ state.homeVisit = v; state.homeRise = true; }
  const rh = S().look === "radio" ? radioHome() : "";
  const body = `<div class="flow">${rh}${hero}${top}${items.map(x => x.html).join("")}${low ? pray : ""}</div>`;
  const mh = showMh ? `<div class="flow home-mh" style="margin-top:14px">${muhasabahCard()}</div>` : "";
  /* the Khatma card and the 30-day read chart live here now: the Quran section is memorisation and revision only.
     Both are the same markup and the same handlers they had there, so nothing about them changes. */
  const quranCards = typeof khatmaCards === "function" ? `<div class="grid" style="margin-top:14px">${khatmaCards()}</div>` : "";
  return `<div class="home-head">${dayBar(null, "", true)}</div>` + (live ? motiveLine() : "") + (f ? `<div class="focus">${L("هدف الأسبوع ده", "This week's focus")}: <b>${esc(f)}</b></div>` : "") + body + mh + quranCards;
}
const setupFinish = () => { saveSettings({setupDone: true}); state.introFocus = true; render(); toast(L("تمام! تقدر تغيّر الحاجات دي من صفحاتها في أي وقت.", "Done! You can change any of this on its own page at any time.")); };
Object.assign(ACT, {
  "setup-new": () => { state.setupNew = true; render(); },
  "setup-done": setupFinish, "setup-skip": setupFinish,
  "su-gym": el => { const v = +el.dataset.v; saveSettings(v ? {noGym: false, gymGoal: clamp(v, 1, 14)} : {noGym: true}); applySetupLayout(); },
  "su-layout": el => { saveSettings({setupLayout: TODAY_PRESETS[el.dataset.p] ? el.dataset.p : "focused"}); applySetupLayout(); },
  "cust-toggle": () => { state.custToday = !state.custToday; render(); },
  /* 2B: the personalization centre opens the Today customizer directly */
  /* it has to land on the customizer, not at the top of a long page: scroll to it and focus its first control */
  "cust-open": () => {
    state.custToday = true;
    const land = () => { const el = document.getElementById("customize");
      if (!el) return; el.scrollIntoView({ block: "start" });
      /* the first switch you can use: the pinned card's switch is disabled (.26) */
      const first = el.querySelector('input[type="checkbox"]:not(:disabled)') || el.querySelector("input:not(:disabled), select, button:not([data-act='cust-toggle'])"); if (first) first.focus(); };
    if (location.hash !== "#personalize"){ location.hash = "#personalize"; setTimeout(() => { render(); land(); }, 60); }
    else { render(); land(); }
  },
  "cust-preset": el => setTodayShown(presetIds(el.dataset.p), true),
  "cust-card": el => { const on = new Set(todayShown()); if (el.checked) on.add(el.dataset.id); else on.delete(el.dataset.id); setTodayShown([...on], el.dataset.id === "context"); },
  "cust-move": el => {
    const id = el.dataset.id, d = +el.dataset.d, r = moveTodayCard(id, d); if (!r) return;
    const c = TODAY_CARDS.find(x => x[0] === id); render();
    const live = document.getElementById("live"); if (live) live.textContent = L(`${c[1]} في المركز ${r.pos} من ${r.of}`, `${c[2]} is now number ${r.pos} of ${r.of}`);
  }
});
window.matchMedia("(min-width:900px)").addEventListener("change", () => { if (state.view === "today") render(); });
/* الآن / Now: one calm suggestion at a time, from js/context-engine.js. This file only builds the context from stored data and draws it.
   Nothing is ever marked done from here: every action opens the normal screen or form. (Appended to today.js to save a request.) */
let nowSkip = [];
const nowStore = () => ({dismissed: state.settings.nowDismissed || {}, enabled: state.settings.nowEnabled !== false});
/* free time for Now: one worthwhile item that fits before the next prayer, and whether the day's commitments are all done */
function nowFree(now, t, pr, q, k){
  if (typeof HayatiExplore === "undefined") return {};
  needFeatured(); const tp = todayPool(); if (!tp.items.length) return {};
  const np = nextPrayer(), left = Math.round((np.at - now) / 60000), minutes = left <= 6 ? 1 : left <= 12 ? 5 : left <= 20 ? 10 : left <= 35 ? 15 : 30;
  /* never the same item as one of today's discoveries in the card right under it */
  const pool = tp.items.filter(it => exOk(it)), ctx = exCtx({seed: +k.replace(/-/g, "") + now.getHours(), minutes, intent: null, only: null, exclude: todayDiscoveries().map(x => x.id)});
  const it = HayatiExplore.collection(pool, exProfile(), ctx, 1)[0]; if (!it) return {};
  const past = PRAYERS.filter(x => +t[x.k] <= +now), allDone = past.every(x => pr[x.k]) && q.read >= quranGoalOn(k);
  const ty = EX_TYPE[it.type];
  return {allDone, discover: {id: it.id, mins: left, ar: `${ty[0]}: ${it.title}`, en: `${ty[1]}: ${it.title}`, ctaAr: ["quiz", "truefalse", "code", "puzzle"].includes(it.type) ? "جرّبه" : it.type === "video" ? "شغّله" : "اقرأه", ctaEn: ["quiz", "truefalse", "code", "puzzle"].includes(it.type) ? "Try it" : it.type === "video" ? "Play it" : "Read it"}};
}
function nowContext(now = new Date()){
  const k = todayKey(), t = prayerTimes(k), d = state.days[k] || {}, pr = d.prayers || {}, q = quranOf(k), np = nextPrayer();
  const hour = +new Intl.DateTimeFormat("en-GB", {timeZone: TZ, hour: "2-digit", hourCycle: "h23"}).format(now);
  const sl = typeof sleepMins === "function" ? sleepMins() : 22 * 60;
  return {now: +now, live: state.day === k, off: !!d.off, hour, sleepHour: Math.floor(sl / 60) >= 12 ? Math.max(20, Math.floor(sl / 60) - 1) : 22,
    prayers: PRAYERS.map(x => ({k: x.k, at: +t[x.k], status: pr[x.k] || null})), next: {k: np.p.k, at: +np.at},
    quran: {read: q.read, goal: quranGoalOn(k)}, adhkar: d.adhkar || {}, reflected: !!(d.reflect && (d.reflect.mood || d.reflect.good || wkAnswered(d.reflect))),
    ...nowFree(now, t, pr, q, k)};
}
/* .26: the prayer card right above already counts down to the next prayer and logs a prayer in one tap, so Now never
   repeats it; and with nothing worth suggesting it stays away instead of drawing a "rest" filler */
const nowSkipToday = (c, st) => nowSkip.concat(HayatiContext.rank(c, st, nowSkip).filter(r => /^prayer-/.test(r.id)).map(r => r.id));
function nowCard(){
  const st = nowStore(); if (!st.enabled || state.day !== todayKey()) return "";
  const c = nowContext(), skip = nowSkipToday(c, st), list = HayatiContext.rank(c, st, skip), rec = list[0]; if (!rec) return "";
  const tx = LANG === "en" ? rec.en : rec.ar, why = LANG === "en" ? rec.explain.en : rec.explain.ar, more = list.length > 1;
  const act = rec.action && tx.cta ? `<button class="btn primary sm" type="button" data-act="now-go" data-id="${esc(rec.id)}">${esc(tx.cta)}</button>` : "";
  /* one small row: the action, then the quiet controls as text buttons (no coloured bar, no second row of boxes).
     Dismiss and turning suggestions off sit under «ليه ده؟» with the reason. */
  const ctl = `${more ? `<button class="linkbtn" type="button" data-act="now-next" data-id="${esc(rec.id)}">${L("اقتراح آخر", "Another")}</button>` : ""}
     <button class="linkbtn" type="button" data-act="now-later" data-id="${esc(rec.id)}">${L("مش دلوقتي", "Not now")}</button>`;
  return `<section class="ctx-b now" id="now" aria-labelledby="now-h"><p class="now-t"><span class="now-k" id="now-h">${L("الآن", "Now")}</span> ${esc(tx.title)}</p><p class="small muted now-why">${esc(tx.why)}</p>
    <div class="row now-actions">${act}<span class="now-ctl small">${ctl}</span>
    <details class="now-expl"><summary class="small muted">${L("ليه ده؟", "Why this?")}</summary><p class="small muted" style="margin:0">${esc(why)} · <button type="button" class="linkbtn" data-act="now-dismiss" data-id="${esc(rec.id)}">${L("إخفاء الاقتراح ده", "Dismiss this")}</button> · <button type="button" class="linkbtn" data-act="now-off">${L("إيقاف التوصيات", "Turn suggestions off")}</button></p></details></div></section>`;
}
const nowSet = patch => { saveSettings(patch); render(); };
const nowFocus = () => { const e = document.getElementById("now") || document.getElementById("hero"); const b = e && e.querySelector("button"); if (b) b.focus(); };
Object.assign(ACT, {
  "now-go": el => {
    const c = nowContext(), r = HayatiContext.rank(c, nowStore(), nowSkip).find(x => x.id === el.dataset.id); if (!r || !r.action) return; const a = r.action;
    if (a.type === "record") openRecord(a.form);
    /* a suggestion that says «أكمل القراءة» opens the reader at the remembered page. The record sheet counts pages already
       read; it cannot open the page the person was on, so it is not the door that CTA promises. */
    else if (a.type === "mushaf") ACT["open-mushaf"]();
    else if (a.type === "explore"){ const it = exGet(a.id); if (!it) return; if (it.type === "article"){ state.exRead = it.id; libTouch(it.id, "opened"); } else state.exShow = it.id; location.hash = "#explore"; }
    else if (a.type === "adhkar"){ state.duaCatName = "أذكار الصباح والمساء"; state.duaCat = null; location.hash = "#adhkar"; }
    else if (a.type === "scroll"){
      /* #74 moved cards off the home, so a target may live on another page now. Go to the page that owns it, then
         scroll: scrolling to an element that is not on the page opened nothing. */
      const land = () => { const e = document.getElementById(a.target) || (a.view === "quran" ? document.querySelector(".qsetup") : null); if (!e) return false; e.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); const f = e.querySelector("button, input, summary"); if (f) f.focus({preventScroll: true}); return true; };
      if (!land()){
        const view = a.view || "today";
        if (location.hash !== "#" + view) location.hash = "#" + view;
        setTimeout(() => { if (!land()) setTimeout(land, 250); }, 60);
      }
    }
  },
  "now-next": el => { nowSkip.push(el.dataset.id); render(); nowFocus(); },
  "now-later": el => { nowSet({nowDismissed: HayatiContext.dismiss(nowStore(), el.dataset.id, Date.now(), "snooze").dismissed}); nowFocus(); },
  "now-dismiss": el => { nowSet({nowDismissed: HayatiContext.dismiss(nowStore(), el.dataset.id, Date.now(), "dismiss").dismissed}); nowFocus(); },
  "now-off": () => { nowSet({nowEnabled: false}); toast(L("اتوقفت التوصيات. تقدر ترجّعها من «تخصيص اليوم».", "Suggestions are off. You can turn them back on under Customize Today.")); },
  "now-on": () => { nowSkip = []; nowSet({nowEnabled: true}); }
});

