/* Today in البلكونة (owner, 23 Dec 2026): a drawn balcony with four things on it, the chosen one on the table under it.
   What shows only at its time (setup, welcome, the night cards, the evening pause) follows the table, and everything else
   Today has waits in one closed row, «باقي يومك», in the person's own order. Another day opens the usual page.
   The four drawings are icons/look-balcony-home-*.svg; css/looks.css picks one by data-time (applyTheme, js/app.js). */
const BALCONY = [["pray", "الصلاة", "Prayer", 37, 32], ["read", "اقرأ", "Read", 57, 64.5], ["watch", "اتفرّج", "Watch", 24, 60.5], ["play", "العب", "Play", 86.5, 79]]; /* x and y in % of the drawing, which is never mirrored */
/* the one hadith of the approved design; other ones need the owner's choice */
const BALCONY_HADITH = 1314;
function lookClip(){
  needContent(); // the featured index carries only how many clips there are
  const vids = todayPool().items.filter(x => x.type === "video" && exOk(x)); return vids[gDayNum() % vids.length];
}
const lookRest = (rest, now) => `${now ? `<div class="flow">${now}</div>` : ""}
    <details class="balcony-rest" id="balcony-rest" ${state.balconyRest ? "open" : ""}><summary>${L("باقي يومك", "The rest of your day")}</summary><div class="flow">${rest}</div></details>`;
function balconyTable(k){
  if (k === "pray") return heroCard() + fridayRow();
  if (k === "play") return gamesTodayTile();
  if (k === "watch"){
    const v = lookClip();
    return `<section class="card"><h2>${v ? esc(v.title) : L("مقطع مفيد", "A good clip")}</h2>${v ? `<p>${exDur(v.estimatedDuration)}</p>` : CONTENT.status === "loading" ? `<p role="status">${L("بنجيب مقطع النهارده…", "Getting today's clip…")}</p>` : ""}
      <div class="row">${v ? `<button type="button" class="btn primary" data-act="watch-open" data-id="${esc(v.id)}">${L("شوف المقطع", "Watch the clip")}</button>` : ""}<a class="btn${v ? "" : " primary"}" href="#watch">${L("كل المقاطع", "All clips")}</a></div></section>`; }
  need("hadith"); const h = DATA.hadith && DATA.hadith.h.find(x => x[0] === BALCONY_HADITH), page = S().readingPage || 1;
  return `<section class="card"><h2>${L("على الترابيزة", "On the table")}</h2>${h ? `<p class="fc-hadith" dir="rtl" lang="ar">${esc(h[2].replace(/^الثالث: /, ""))}</p><p class="fc-ref">${L(`رياض الصالحين (${h[0]}) · ${h[3]}`, `Riyad as-Salihin ${h[0]} · ${h[3]}`)}</p>` : ""}
    <div class="row"><button type="button" class="btn primary" data-act="open-mushaf">${page > 1 ? L(`كمّل المصحف من صفحة ${page}`, `Continue the Mushaf at page ${page}`) : L("افتح المصحف", "Open the Mushaf")}</button></div></section>`;
}
function balconyHome(now, rest){
  needFeatured();
  const tags = BALCONY.filter(([k]) => k !== "watch" || hasVideos()), on = tags.some(x => x[0] === state.balcony) ? state.balcony : "read";
  return `<div class="home-head balcony"><div class="balcony-art">${dayBar(null, "", true)}
      <div role="group" aria-label="${L("اللي في البلكونة", "On the balcony")}">${tags.map(([k, a, e, x, y]) => `<button type="button" class="balcony-tag" data-act="balcony" data-k="${k}" aria-pressed="${k === on}" style="left:${x}%;top:${y}%">${L(a, e)}</button>`).join("")}</div></div></div>
    <div class="balcony-table" id="balcony-table">${balconyTable(on)}</div>${lookRest(rest, now)}`;
}
ACT.balcony = el => { state.balcony = el.dataset.k; render(); };
document.addEventListener("toggle", e => { if (e.target.id === "balcony-rest") state.balconyRest = e.target.open; }, true);

/* Today in أفعال (owner, 23 Dec 2026): five verbs in bands of flat colour, one of them open with the one thing to do now. The
   prayer card is on العبادات, one tap away, and heads «باقي يومك» with the rest of the day. */
const verbArt = k => lookOf(state.settings) === "verbs" ? `<svg class="verb-art" viewBox="0 0 160 160" aria-hidden="true"><use href="icons/look-verbs-2.svg#${k}"/></svg>` : "";
function verbsHome(now, rest){
  needFeatured(); if (state.balcony === "learn") needContent();
  const np = nextPrayer(), at = `${pName(np.p)} ${fmtTime(np.at)}`, page = S().readingPage || 1, on = state.balcony === "watch" && !hasVideos() ? "read" : state.balcony || "read", v = on === "watch" ? lookClip() : null, g = gToday(), path = learnPaths().find(p => p.done > 0 && p.done < p.items.length);
  const go = (attrs, text) => `<button type="button" class="btn" ${attrs}>${text}</button>`, link = (h, text) => `<a class="btn" href="#${h}">${text}</a>`;
  const bands = [["pray", L("صلّي", "Pray"), at, L(`الصلاة الجاية ${at}`, `Next prayer: ${at}`), link("prayers", L("صفحة الصلاة", "Prayer page"))],
    ["read", L("اقرأ", "Read"), page > 1 ? L(`صفحة ${page}`, `Page ${page}`) : L("المصحف", "The Mushaf"), page > 1 ? L(`المصحف، صفحة ${page}`, `The Mushaf, page ${page}`) : L("المصحف من أول صفحة", "The Mushaf from its first page"), go(`data-act="open-mushaf"`, page > 1 ? L("كمّل", "Continue") : L("ابدأ", "Start"))],
    ["watch", L("اتفرّج", "Watch"), L("مقطع النهارده", "Today's clip"), v ? esc(v.title) : CONTENT.status === "loading" ? L("بنجيب مقطع النهارده…", "Getting today's clip…") : L("مقاطع مفيدة", "Good clips"), v ? go(`data-act="watch-open" data-id="${esc(v.id)}"`, L("شوف المقطع", "Watch the clip")) : link("watch", L("كل المقاطع", "All clips"))],
    ["learn", L("اتعلّم", "Learn"), L("درس قصير", "A short lesson"), path ? `${esc(path.title)} · ${path.done}/${path.items.length}` : L("دروس قصيرة بالترتيب، خمس دقايق كفاية", "Short lessons in order, five minutes is enough"), link("learn", path ? L("كمّل الدرس", "Continue the lesson") : L("اختار مسار", "Choose a path"))],
    ["play", L("العب", "Play"), L("لعبة النهارده", "Today's game"), g.title, go(`data-act="g-go" ${g.act}`, g.go)]].filter(b => b[0] !== "watch" || hasVideos());
  return `<div class="home-head">${dayBar(null, "", true)}</div>
    <div class="verbs">${bands.map(([k, verb, short, text, act]) => `<section class="verb verb-${k}"><h2><button type="button" data-act="balcony" data-k="${k}" aria-expanded="${k === on}"><b>${verb}</b>${k === on ? "" : `<span>${short}</span>`}</button></h2>${k === on ? `${verbArt(k)}<p${k === "watch" ? ` role="status"` : ""}>${text}</p>${act}` : ""}</section>`).join("")}</div>
    ${lookRest(heroCard() + fridayRow() + rest, now)}`;
}

/* Today in قعدة (owner, 23 Dec 2026): how long do you have, and a sitting that fits it and ends. The road shows its stops; #explore/sit
   walks them, each as the item's usual card. Nothing of the sitting is stored; an item keeps its own history as anywhere in Explore. */
const SIT = {5: ["fact", "riddle"], 10: ["fact", "clip", "riddle"], 20: ["read", "fact", "clip", "riddle"]};
/* words, the types that serve it, colour, petals and depth of the paper, icon */
const SIT_KIND = {fact: ["معلومة", "A fact", ["fact"], "coral", 5, .12, "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.1.9 1.8h5.2c0-.7.3-1.3.9-1.8A6 6 0 0 0 12 3z"], clip: ["مقطع قصير", "A short clip", ["video"], "sky", 9, .07, "M8 5v14l11-7z"],
  riddle: ["لغز", "A puzzle", ["puzzle"], "pink", 4, .16, "M4 4h16v16H4zM4 12h16M12 4v16"], read: ["قراية", "A read", ["article"], "leaf", 7, .1, "M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14"]};
const SIT_AT = {1: [[288,70]], 2: [[288,70],[78,166]], 3: [[288,66],[74,146],[284,226]], 4: [[290,62],[72,132],[288,202],[72,272]]}, SIT_END = {1: [96,150], 2: [262,256], 3: [96,306], 4: [262,342]};
const sitMins = () => state.sitMins || 10;
/* cut paper: a wavy circle, and any shape with its own soft shadow */
function sitCut(x, y, r, k, a, rot = 0){ let p = ""; for (let i = 0; i <= 120; i++){ const t = i / 60 * Math.PI, q = r * (1 - a + a * Math.cos(k * t + rot)); p += (i ? "L" : "M") + (x + q * Math.cos(t)).toFixed(1) + " " + (y + q * Math.sin(t)).toFixed(1); } return p + "Z"; }
const sitPaper = (d, c, o = .2) => `<path d="${d}" transform="translate(2 5)" fill="#251B45" opacity="${o}"/><path d="${d}" fill="var(--q-${c})"/>`;
/* the plan: the first of each kind Explore would offer this person now, as long as they all fit. The riddle is a question asked on
   purpose (ctx.asked). The clip is chosen last, the longest of the best twelve that fits the time left. null until the library is here. */
function sitPlan(){
  if (!contentUsable()) return null;
  const mins = sitMins(); if (state.sit && state.sit.mins === mins) return state.sit;
  state.exAns = state.exAns || {}; let left = mins * 60; const got = {}, pool = exAll(), ctx = exCtx({seed: +todayKey().replace(/-/g, ""), minutes: 0, intent: null, only: null, exclude: [], asked: true});
  for (const k of ["fact", "riddle", "read", "clip"].filter(k => SIT[mins].includes(k))){
    const best = HayatiExplore.rank(pool.filter(x => SIT_KIND[k][2].includes(x.type) && x.estimatedDuration > 0 && x.estimatedDuration <= left), exProfile(), ctx).slice(0, k === "clip" ? 12 : 1).map(x => x.it);
    if (best.length){ const it = best.reduce((a, b) => b.estimatedDuration > a.estimatedDuration ? b : a); got[k] = it.id; left -= it.estimatedDuration; } }
  return state.sit = {mins, step: 0, secs: mins * 60 - left, stops: SIT[mins].filter(k => got[k]).map(k => [k, got[k]])};
}
function sitRoad(plan){
  const stops = plan ? plan.stops : SIT[sitMins()].map(k => [k]), pt = SIT_AT[stops.length], end = SIT_END[stops.length], all = pt.concat([end]), H = end[1] + 64, [ex, ey] = end;
  const d = all.slice(1).reduce((s, [x, y], i) => { const [a, b] = all[i]; return s + ` C${a} ${(b + y) / 2 + 20} ${x} ${(b + y) / 2 - 20} ${x} ${y}`; }, "M" + all[0].join(" ")), word = k => L(SIT_KIND[k][0], SIT_KIND[k][1]);
  const line = (w, c, more = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${more}/>`;
  return `<svg class="sit-road" viewBox="0 0 360 ${H}" role="img" aria-label="${stops.map(([k]) => word(k)).join(L("، ", ", "))}${L("، وبعدها خلصت", ", and then it is done")}">
    ${sitPaper(`M-2e3 ${H*.36}H-20C60 ${H*.24} 120 ${H*.44} 200 ${H*.36}S330 ${H*.26} 380 ${H*.34}H2e3V${H+20}H-2e3Z`, "hill1", .12)}${sitPaper(`M-2e3 ${H*.66}H-20C50 ${H*.54} 140 ${H*.74} 220 ${H*.62}S340 ${H*.56} 380 ${H*.62}H2e3V${H+20}H-2e3Z`, "hill2", .14)}${sitPaper(`M-2e3 ${H*.9}H-20C70 ${H*.8} 150 ${H*.96} 230 ${H*.86}S340 ${H*.84} 380 ${H*.86}H2e3V${H+20}H-2e3Z`, "hill3", .16)}
    ${line(22, "#251B45", ` stroke-opacity=".2" transform="translate(2 5)"`)}${line(20, "#FFFAF0")}${line(2.5, "#251B45", ` stroke-dasharray="1 9"`)}
    ${stops.map(([k, id], i) => { const [x, y] = pt[i], [, , , c, n, a, ico] = SIT_KIND[k], s = x > 177 ? -1 : 1, tx = x + s * 112, sh = sitCut(x, y, 48, n, a, i), it = id && exGet(id), box = `x="${tx-62}" y="${y-27}" width="124" height="52" rx="12"`;
      return `<path d="${sh}" transform="translate(3 6)" fill="#251B45" opacity=".25"/><path d="${sh}" fill="#FFFAF0"/><path d="${sitCut(x, y, 42, n, a, i)}" fill="var(--q-${c})"/><path d="${ico}" transform="translate(${x-17} ${y-17}) scale(1.42)" fill="none" stroke="${c === "leaf" ? "#FFF" : "#251B45"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <rect ${box} fill="#251B45" opacity=".18" transform="translate(2 4) rotate(${s*2} ${tx} ${y})"/><rect ${box} fill="#FFFAF0" transform="rotate(${s*2} ${tx} ${y})"/><text x="${tx}" y="${it ? y - 3 : y + 6}" class="sit-w">${word(k)}</text>${it ? `<text x="${tx}" y="${y+16}" class="sit-t">${exDur(it.estimatedDuration)}</text>` : ""}`; }).join("")}
    ${sitPaper(sitCut(ex, ey, 40, 12, .06), "coral", .25)}<path d="${sitCut(ex, ey, 30, 12, .05)}" fill="#FFFAF0"/><path d="M${ex-13} ${ey+1}l9 9 17-20" fill="none" stroke="#17805B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><text x="${ex + (ex > 180 ? -88 : 88)}" y="${ey+9}" class="sit-w sit-done">${L("خلصت", "Done")}</text></svg>`;
}
function sitHome(now, rest){
  needFeatured();
  const m = sitMins(), plan = sitPlan(), np = nextPrayer(), page = S().readingPage || 1, unit = x => x > 10 ? L("دقيقة", "min") : L("دقايق", "min"), empty = plan && !plan.stops.length;
  return `<div class="home-head">${dayBar(null, "", true)}</div>
    <section class="sit-top"><svg viewBox="0 0 390 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${sitPaper("M26 112c4-18 28-18 32-4 14-8 28 4 24 16H16c-2-7 3-12 10-12z", "cloud", .12)}${sitPaper("M-2e3 236H-10C60 206 140 250 220 228S340 222 400 236H2e3V280H-2e3Z", "sun", .14)}</svg>
      <h2 id="sit-ask">${L("معاك قد إيه؟", "How long do you have?")}</h2><div class="sit-mins" role="group" aria-labelledby="sit-ask">${[[5, "pink", 8, .08], [10, "sun", 12, .07], [20, "sky", 6, .09]].map(([v, c, k, a]) => `<button type="button" data-act="sit-mins" data-v="${v}" aria-pressed="${v === m}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${sitCut(52, 54, 47, k, a)}" fill="#251B45" opacity=".22"/><path class="sh" d="${sitCut(50, 50, 48, k, a)}" fill="#FFFAF0"/><path d="${sitCut(50, 50, 42, k, a)}" fill="var(--q-${c})"/></svg><b>${v}</b><span>${unit(v)}</span></button>`).join("")}</div></section>
    <section class="sit-plan"><h2>${L(`قعدة الـ${m} ${unit(m)}`, `The ${m} minute sitting`)}</h2><p>${empty ? L("مفيش حاجة جديدة من موضوعاتك دلوقتي.", "There is nothing new in your topics right now.") : L("ليها أول وآخر. تخلص، وتقوم تكمّل يومك.", "It has a start and an end. Then you get on with your day.") + (plan ? ` <span>${L(`مدتها ${exDur(plan.secs)}.`, `It takes ${exDur(plan.secs)}.`)}</span>` : "")}</p>${empty ? "" : sitRoad(plan)}<a class="btn" href="${empty ? "#explore" : "#explore/sit"}">${empty ? L("استكشف", "Explore") : plan && plan.step ? L("كمّل القعدة", "Continue the sitting") : L("يلا نبدأ", "Let's start")}</a></section>
    <div class="sit-rows"><a href="#prayers"><b>${pName(np.p)} ${fmtTime(np.at)}</b><span>${L("الصلاة الجاية", "Next prayer")}</span></a><button type="button" data-act="open-mushaf"><b>${L("المصحف", "The Mushaf")}</b><span>${page > 1 ? L(`صفحة ${page}`, `Page ${page}`) : L("ابدأ من أول صفحة", "Start at the first page")}</span></button></div>
    ${lookRest(heroCard() + fridayRow() + rest, now)}`;
}
/* one stop at a time; Explore draws it after the night lock and the topics, and an article opens in place (state.exRead) */
function viewSit(){
  const plan = sitPlan(), h = t => `<h1 class="sr" id="sit-h" tabindex="-1">${t}</h1>`;
  if (!plan) return h(L("قعدة", "A sitting")) + (exLoadNote() || `<div class="empty loading" role="status">${L("بنجهّز القعدة…", "Getting your sitting…")}</div>`);
  const n = plan.stops.length, i = plan.step, stop = plan.stops[i], it = stop && exGet(stop[1]), out = `<a class="sit-x" href="#today" aria-label="${L("اخرج من القعدة", "Leave the sitting")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a>`;
  const art = it ? LOOK_ART[it.type === "video" ? vTopic(it) : it.category] || LOOK_ART.all : LOOK_ART.self;
  return `<div class="sit">${h(stop ? L(`قعدة الـ${plan.mins}: ${i + 1} من ${n}`, `The ${plan.mins} minute sitting: ${i + 1} of ${n}`) : L("خلصت القعدة", "The sitting is done"))}
    <div class="sit-bar">${out}<span class="sit-steps" aria-hidden="true">${plan.stops.map((x, j) => `<i${j <= i ? ` class="on"` : ""}></i>`).join("")}</span></div>
    <svg class="sit-pic" style="--i1:${art[1]}" viewBox="0 0 240 240" aria-hidden="true"><path d="${sitCut(124, 128, 112, 11, .05)}" opacity=".18"/><path d="${sitCut(120, 120, 112, 11, .05)}" fill="#FFFAF0"/><clipPath id="sit-c"><path d="${sitCut(120, 120, 100, 11, .05)}"/></clipPath><g clip-path="url(#sit-c)"><path d="M0 0h240v240H0z" fill="var(--i1)"/><svg x="16" y="16" width="208" height="208" viewBox="0 0 120 120" overflow="visible"><use href="icons/look-pics-2.svg#${art[0]}"/></svg></g></svg>
    ${stop ? `${it ? exCard(it) : ""}<button type="button" class="btn" data-act="sit-next">${i === n - 1 ? L("خلصت", "Done") : L("اللي بعدها", "Next")}</button>`
      : `<p class="sit-over"><b>${L("خلصت القعدة", "The sitting is done")}</b>${L("اقفل التطبيق وكمّل يومك.", "Close the app and get on with your day.")}</p><button type="button" class="btn" data-act="sit-end">${L("تمام", "OK")}</button>`}</div>`;
}
Object.assign(ACT, {
  "sit-mins": el => { state.sitMins = +el.dataset.v; render(); },
  "sit-next": () => { state.sit.step++; render(); window.scrollTo(0, 0); const h = document.getElementById("sit-h"); if (h) h.focus({preventScroll: true}); },
  "sit-end": () => { state.sit = null; location.hash = "#today"; }
});

/* Explore in البلكونة: the same finite set stands on shelves, to read, to watch and to play. A tap opens what it opened
   before (the item's card, the reader, the viewer, the game), so its source, save and share are there.
   [picture in icons/look-pics-2.svg; cover colour, white reads on all of them] */
const LOOK_ART = {all: ["sun", "#2B4C9B"], quran: ["quran", "#1F7A53"], islam: ["faith", "#B3125E"], character: ["morals", "#A85A08"], family: ["family", "#1D6A78"], self: ["self", "#4A3A8C"],
  ayah: ["quran", "#1F7A53"], hadith: ["garden", "#1D6A78"], dhikr: ["faith", "#4A3A8C"], personal: ["self", "#4A3A8C"], general: ["sun", "#2B4C9B"], programming: ["code", "#7A3B8F"], tech: ["code", "#2B4C9B"], logic: ["riddle", "#C0392B"],
  arabic: ["arabic", "#1F7A53"], science: ["science", "#1D6A78"], health: ["health", "#C0392B"], history: ["history", "#A85A08"], geography: ["geography", "#1D6A78"], career: ["career", "#4A3A8C"], finance: ["finance", "#1F7A53"], language: ["language", "#2B4C9B"]};
const LOOK_GAME = {chess: ["chess", "#FFC62E"], sudoku: ["sudoku", "#8FDCEF"], logic: ["riddle", "#FF9FC4"]};
const lookOn = () => !!lookOf(state.settings);
const lookPic = (a, word) => `<span class="pc" aria-hidden="true">${a[0] ? `<svg viewBox="0 0 120 120"><use href="icons/look-pics-2.svg#${a[0]}"/></svg>` : `<b>${esc(word)}</b>`}</span>`;
/* the picture of a clip category on Videos; nothing in the other looks */
const lookCat = t => lookOn() ? lookPic(LOOK_ART[t || "all"] || LOOK_ART.all, "") : "";
const lookCatStyle = t => lookOn() ? ` style="--cb:${(LOOK_ART[t || "all"] || LOOK_ART.all)[1]}"` : "";
function lookShelf(k, title, tiles){
  const rows = []; for (let i = 0, n; i < tiles.length; i += n){ n = tiles.length - i === 4 ? 2 : 3; rows.push(tiles.slice(i, i + n)); } /* the last shelf is not left with one */
  return rows.length ? `<section class="shelf shelf-${k}"><h2>${title}</h2>${rows.map(r => `<div class="shelf-row">${r.join("")}</div>`).join("")}</section>` : "";
}
function lookGames(list){
  return lookShelf("game", L("تلعبه", "To play"), list.map((g, i) => { const a = LOOK_GAME[g.id] || ["", Object.values(LOOK_GAME)[i % 3][1]], c = gContinue(g.id);
    return `<button type="button" class="shelf-it" data-act="g-go" data-k="${esc(g.id)}" style="--cb:${a[1]}">${lookPic(a, G_ICONS[g.id])}<span class="tx">${esc(L(g.ar, g.en))}</span>${c ? `<span class="s">${esc(c)}</span>` : ""}</button>`; }));
}
function lookShelves(items, feat){
  const all = (feat ? [feat] : []).concat(items), kind = it => L(EX_TYPE[it.type][0], EX_TYPE[it.type][1]);
  const tile = (it, i, act) => { const a = LOOK_ART[it.type === "video" ? vTopic(it) : it.type] || LOOK_ART[it.category] || LOOK_ART.all, day = it === feat ? L("اختيار النهارده", "Today's pick") : "", meta = `${kind(it)} · ${exDur(it.estimatedDuration || 60)}`;
    return `<button type="button" class="shelf-it" data-act="${act}" data-id="${esc(it.id)}" style="--cb:${a[1]};--h:${[14, 0, 8, 18][i % 4]}px" aria-label="${esc([it.title, day, meta].filter(Boolean).join(" · "))}">${lookPic(a, exCatL(it.category))}${day ? `<span class="day">${day}</span>` : ""}<span class="tx" ${exDir(it)}>${esc(it.title)}</span><span class="s">${meta}</span></button>`; };
  return lookShelf("read", L("تقراه", "To read"), all.filter(it => it.type !== "video").map((it, i) => tile(it, i, "ex-show")))
    + lookShelf("clip", L("تتفرّج عليه", "To watch"), all.filter(it => it.type === "video").map((it, i) => tile(it, i, "watch-open")));
}

/* حياتي in البلكونة starts with what to go back to; the rows under it are the usual ones */
function lookMine(group, rowLink, rowAct){
  const page = S().readingPage || 1;
  return group("mine", "كمّل", "Continue", "اللي وقفت عنده واللي حفظته", "Where you stopped, and what you saved", [
    page > 1 ? rowAct("open-mushaf", `المصحف من صفحة ${page}`, `The Mushaf at page ${page}`) : rowAct("open-mushaf", "افتح المصحف", "Open the Mushaf"),
    rowLink("#library", "محفوظاتك", "Saved")]);
}
/* the record sheet in البلكونة: one tap records the last prayer that has come, pages or adhkar for the day on screen, with Undo
   in the toast (recDone). The usual forms stay under it, for another prayer, another number, a workout or a reflection. */
function lookLog(){
  if (!lookOn()) return "";
  const k = state.day, d = state.days[k] || {}, p = PRAYERS.find(x => x.k === recDefaultPrayer()), came = k !== todayKey() || prayerTimes(k)[p.k] <= new Date();
  const set = (t, title, list) => `<h3 class="look-h">${title}</h3><div class="opts look-log" role="group" aria-label="${title}">${list.map(([v, text, on]) => `<button type="button" data-act="look-log" data-t="${t}" data-v="${v}"${t === "prayer" ? ` data-p="${p.k}"` : ""}>${text}${on ? " ✓" : ""}</button>`).join("")}</div>`;
  return (came ? set("prayer", L(`صلاة ${pName(p)}`, pName(p)), ["mosque", "ontime", "late"].map(s => [s, psL(s), (d.prayers || {})[p.k] === s])) : "")
    + set("quran", L("قرآن", "Quran"), [[1, L("صفحة", "1 page")], [2, L("صفحتين", "2 pages")], [4, L("4 صفحات", "4 pages")]])
    + set("adhkar", L("أذكار", "Adhkar"), [["morning", L("الصباح", "Morning")], ["evening", L("المساء", "Evening")], ["sleep", L("النوم", "Before sleep")]].map(x => x.concat(!!(d.adhkar || {})[x[0]])))
    + `<p class="rec-err small" role="alert" id="rec-err" hidden></p><h3 class="look-h">${L("بالتفصيل", "In detail")}</h3>`;
}
ACT["look-log"] = async el => {
  if (recBusy) return; recBusy = true;
  const {t, v, p} = el.dataset, k = state.day, day = getDay(k), said = `${el.parentNode.getAttribute("aria-label")} · ${el.textContent.replace(" ✓", "")}`;
  const ok = await persistChange(t === "quran" ? ["days/" + k, "life/settings"] : ["days/" + k], () => {
    if (t === "quran") return setQuran("read", +v);
    if (t === "prayer") day.prayers = Object.assign({}, day.prayers, {[p]: v}); else day.adhkar = Object.assign({}, day.adhkar, {[v]: true});
    saveDay(k, day); }).finally(() => { recBusy = false; });
  if (ok) recDone(t, said); else recNotSaved(document.querySelector("#sheet-bg .sheet"));
};
