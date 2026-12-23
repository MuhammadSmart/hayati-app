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
