/* Today in البلكونة (owner, 23 Dec 2026): a drawn balcony with four things on it, the chosen one on the table under it.
   What shows only at its time (setup, welcome, the night cards, the evening pause) follows the table, and everything else
   Today has waits in one closed row, «باقي يومك», in the person's own order. Another day opens the usual page.
   The four drawings are icons/look-balcony-home-*.svg; css/looks.css picks one by data-time (applyTheme, js/app.js). */
const BALCONY = [["pray", "الصلاة", "Prayer", 37, 32], ["read", "اقرأ", "Read", 57, 64.5], ["watch", "اتفرّج", "Watch", 24, 60.5], ["play", "العب", "Play", 86.5, 79]]; /* x and y in % of the drawing, which is never mirrored */
/* the one hadith of the approved design; other ones need the owner's choice */
const BALCONY_HADITH = 1314;
function balconyTable(k){
  if (k === "pray") return heroCard() + fridayRow();
  if (k === "play") return gamesTodayTile();
  if (k === "watch"){
    needContent(); // the featured index carries only how many clips there are
    const vids = todayPool().items.filter(x => x.type === "video" && exOk(x)), v = vids[gDayNum() % vids.length];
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
    <div class="balcony-table" id="balcony-table">${balconyTable(on)}</div>${now ? `<div class="flow">${now}</div>` : ""}
    <details class="balcony-rest" id="balcony-rest" ${state.balconyRest ? "open" : ""}><summary>${L("باقي يومك", "The rest of your day")}</summary><div class="flow">${rest}</div></details>`;
}
ACT.balcony = el => { state.balcony = el.dataset.k; render(); };
document.addEventListener("toggle", e => { if (e.target.id === "balcony-rest") state.balconyRest = e.target.open; }, true);

/* Explore in البلكونة: the same finite set stands on shelves, to read, to watch and to play. A tap opens what it opened
   before (the item's card, the reader, the viewer, the game), so its source, save and share are there.
   [picture in icons/look-pics.svg, or "" until the designer draws one; cover colour, white reads on all of them] */
const LOOK_ART = {all: ["sun", "#2B4C9B"], quran: ["quran", "#1F7A53"], islam: ["faith", "#B3125E"], character: ["morals", "#A85A08"], family: ["family", "#1D6A78"], self: ["self", "#4A3A8C"],
  ayah: ["quran", "#1F7A53"], hadith: ["garden", "#1D6A78"], dhikr: ["faith", "#4A3A8C"], personal: ["self", "#4A3A8C"], general: ["sun", "#2B4C9B"], programming: ["code", "#7A3B8F"], tech: ["code", "#2B4C9B"], logic: ["riddle", "#C0392B"],
  arabic: ["", "#1F7A53"], science: ["", "#1D6A78"], health: ["", "#C0392B"], history: ["", "#A85A08"], geography: ["", "#1D6A78"], career: ["", "#4A3A8C"], finance: ["", "#1F7A53"], language: ["", "#2B4C9B"]};
const LOOK_GAME = {chess: ["chess", "#FFC62E"], sudoku: ["sudoku", "#8FDCEF"], logic: ["riddle", "#FF9FC4"]};
const lookOn = () => lookOf(state.settings) === "balcony";
const lookPic = (a, word) => `<span class="pc" aria-hidden="true">${a[0] ? `<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice"><use href="icons/look-pics.svg#${a[0]}"/></svg>` : `<b>${esc(word)}</b>`}</span>`;
/* the picture of a clip category on Videos; nothing in the other looks */
const lookCat = t => lookOn() ? lookPic(LOOK_ART[t || "all"] || LOOK_ART.all, "") : "";
const lookCatStyle = t => lookOn() ? ` style="--cb:${(LOOK_ART[t || "all"] || LOOK_ART.all)[1]}"` : "";
function lookShelf(k, title, tiles){
  const rows = []; for (let i = 0; i < tiles.length; i += 3) rows.push(tiles.slice(i, i + 3));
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
