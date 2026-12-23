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
