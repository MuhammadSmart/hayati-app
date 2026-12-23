/* Render loop, router, bottom navigation, sheets and the action table. Loaded after pause.js. */
/* modules loaded later add functions here; each runs after every render with the main element (3.1: Explore's visibility history) */
const AFTER_RENDER = [];
/* deferred scripts run one by one, and a render queued meanwhile (setTimeout) can fire before the later modules exist:
   nothing renders until boot.js has run, after every module is defined */
let BOOTED = false;
/* A memorisation change updates the atlas in place: the map keeps its nodes, so the fills transition, the page does not
   jump and the control the user is holding keeps its focus. Anything the patch cannot do safely falls back to the full
   render below, which is what every other action already does.
   The write path saves, and the save queues the render (scheduleRender), so the flag has to outlive the handler that set
   it: it is a deadline the next render consumes, not something the wrapper clears on its way out. The deadline also stops
   a flag set by an action that never rendered from leaking into a later, unrelated render.
   Why 1500 ms: scheduleRender waits 500 ms after the last write, so the render that follows any single action finds the
   flag alive with a wide margin, while a stale flag still cannot outlive an interaction the user has moved on from. */
let ATLAS_LIVE = 0;
function withLiveAtlas(fn){ ATLAS_LIVE = performance.now() + 1500; try { return fn(); } finally { /* the next render consumes it */ } }
function finishAtlasAyahEdit(el, fallback, message){
  const wasFocused = el === document.activeElement;
  render();
  /* The save also queued a render. Keep that render in the atlas patch path so it
     cannot replace the focused quick-action button immediately after this update. */
  ATLAS_LIVE = performance.now() + 1500;
  if (wasFocused){
    const panel = document.querySelector(`.atlas-detail[data-n="${+el.dataset.n}"]`);
    const control = panel?.querySelector(`[data-act="${el.dataset.act}"]`) || panel?.querySelector(fallback);
    if (control && control !== document.activeElement) control.focus({preventScroll:true});
  }
  const live = document.getElementById("live");
  if (live) live.textContent = message;
}
function patchAtlas(){
  if (!ATLAS_LIVE) return false;
  if (performance.now() > ATLAS_LIVE || state.view !== "quran" || typeof HayatiQuranAtlas !== "object" || !HayatiQuranAtlas.patch) { ATLAS_LIVE = 0; return false; }
  const root = document.querySelector(".atlas");
  if (!root || typeof hifzModel !== "function") { ATLAS_LIVE = 0; return false; }
  const ok = HayatiQuranAtlas.patch(root, hifzModel(), atlasCtx());
  ATLAS_LIVE = 0;   /* one render only, patched or not */
  return ok;
}
function render(){
  if (!BOOTED) return;
  if (patchAtlas()) return;
  const main = document.getElementById("main");
  main.style.visibility = "";
  syncLangFromSettings();
  /* the stored look and a fixed light or dark are put on here, once the settings are in. A #look/ link is saved here too
     and not in route(): before the settings are in, saving one would write over all of them */
  if (state.mode === "local" && state.lookAsk !== undefined){ const l = state.lookAsk; state.lookAsk = undefined; saveSettings({look: l}); }
  if (state.mode !== "loading") applyTheme(state.settings);
  const navView = PARENT[state.view] || state.view;
  document.querySelectorAll("#tabs a").forEach(a=>a.setAttribute("aria-current", a.getAttribute("href")==="#"+navView ? "page" : "false"));
  updateBnav(state.view);
  const bn = document.getElementById("banner");
  bn.innerHTML = state.importData ? importBanner()
    : (state.undo || state.recovery) ? recoveryBanner()
    : state.mode==="local" && !APP_MODE ? `<div class="banner">${L("بنحفظ على الجهاز ده بس. افتح «حياتي» من حساب Claude عشان بياناتك تتزامن بين الموبايل والكمبيوتر.","Saving on this device only. Open Hayati from your Claude account to keep it synced between your phone and computer.")}</div>`
    : state.stale ? `<div class="banner">${L("مش قادرين نوصل لبياناتك المحفوظة دلوقتي. اللي قدامك ممكن ما يكونش آخر نسخة.","Can't reach your saved data yet. What you see may be out of date.")}</div>` : "";
  if (state.mode === "private"){ main.innerHTML = `<div class="private"><div style="font-family:var(--ar);font-size:38px;color:var(--accent)">حياتي</div><h1 style="font-size:21px">${L("اللوحة دي خاصة","This dashboard is private")}</h1><p class="muted">${L("صاحبها بس هو اللي يقدر يشوفها ويعدّلها.","Only its owner can see and change it.")}</p></div>`; document.getElementById("foot").innerHTML=""; return; }
  const ae = document.activeElement, keep = ae && ae.id && main.contains(ae) && (ae.tagName==="INPUT"||ae.tagName==="SELECT"||ae.tagName==="TEXTAREA") ? {id:ae.id, v:ae.value, s:ae.selectionStart, e:ae.selectionEnd} : null;
  /* Keyboard focus survives a re-render: a button that acts on the view keeps focus on the same control (or its nearest match).
     data-k is part of that identity: the Explore tab chips differ only by it, so without it every chip restored to the first. */
  const keepAct = !keep && ae && ae.dataset && ae.dataset.act && main.contains(ae) && ae.tagName !== "BODY" ? {act: ae.dataset.act, id: ae.dataset.id, n: ae.dataset.n, d: ae.dataset.d, v: ae.dataset.v, c: ae.dataset.c, k: ae.dataset.k} : null;
  if (feedEl0()) feedStopHidden(feedEl0(), state.view !== "feed" || document.hidden);
  /* a page you switch to starts at the top (route sets toTop); a redraw of the same page keeps your place */
  const sy = state.toTop ? 0 : window.scrollY, surahScroll = main.querySelector(".surahs")?.scrollTop, feedEl = main.querySelector("#feed"), feedKeep = feedEl ? {deck: feedEl.dataset.deck, top: feedEl.scrollTop} : null;
  if (state.view !== "feed" && state.feedDeck) state.feedDeck.cards.forEach(c => { c.play = false; });
  /* Reels (3.3): the viewer owns a live player and a scroll position, so a render triggered by a background write (a
     library record, a preference) must not rebuild it. Only an explicit change of the queue sets REEL.keep = false. */
  const reelsLive = state.view === "watch" && typeof REEL !== "undefined" && REEL.keep
    && typeof reelQueueSig === "function" && state.watch && reelQueueSig() === state.watch.sig && navigator.onLine && main.querySelector("#reels-track");
  if (!reelsLive && state.view === "watch" && typeof REEL !== "undefined" && REEL.i >= 0) reelRelease();
  if (!reelsLive) main.innerHTML = VIEWS[state.view]();
  if (keep){ const el = document.getElementById(keep.id); if (el){ el.value = keep.v; el.focus({preventScroll:true}); try { if (keep.s!=null) el.setSelectionRange(keep.s, keep.e); } catch(e){} } }
  if (keepAct){
    /* the same control, matched on its whole identity first and on less of it only as a fallback: "تصفير" and
       "السورة كاملة" are the same act on the same surah and differ only in data-v, so act alone is not enough. When the
       control really is gone the surah's own cell takes the focus, rather than the page body. */
    const q = (a, keys) => `[data-act="${a.act}"]` + keys.map(k => a[k] != null ? `[data-${k}="${CSS.escape(a[k])}"]` : "").join("");
    const cand = [q(keepAct, ["id","n","d","v","c","k"]), q(keepAct, ["n","d","v"]), q(keepAct, ["n"]), q(keepAct, ["id"])].filter(Boolean);
    let el = null; for (const s of cand){ const f = [...main.querySelectorAll(s)].find(x => !x.disabled); if (f){ el = f; break; } }
    if (!el && state.view === "quran") el = main.querySelector('.atlas-cell[aria-expanded="true"]');
    if (!el) el = [...main.querySelectorAll(`[data-act="${keepAct.act}"]`)].find(x => !x.disabled);
    if (el) el.focus({preventScroll:true});
  }
  if (surahScroll){ const sl = main.querySelector(".surahs"); if (sl) sl.scrollTop = surahScroll; }
  if (feedKeep){ const fe = main.querySelector("#feed"); if (fe && fe.dataset.deck === feedKeep.deck) fe.scrollTop = feedKeep.top; }
  setHeaderVar();
  if (state.view === "mushaf") hydrateMushaf();
  AFTER_RENDER.forEach(f => { try { f(main); } catch (e){} });
  if (state.view === "today" && typeof HayatiWeather !== "undefined"){ try { HayatiWeather.refresh(); } catch (e){} }
  window.scrollTo(0, sy);
  /* #75: no screen renders a footer. Its three actions (backup, import, install) and its status line (version and
     storage state) live in Settings, so the same three actions are not repeated under every screen's content. */
  document.getElementById("foot").innerHTML = "";
}
/* direct links: #item/<id> opens one Explore item (3.1). The item still has to pass isContentPublishable in direct mode. */
function route(){ let h = location.hash.slice(1), show = null; const prev = state.view;
  if (h === "more") h = "life"; /* 2A: the old More hub is now My Life; the link keeps working */
  /* the Work page and the field-courses page are gone: an old #work or #work-courses link lands on Today */
  if (h === "work" || h === "work-courses" || h.startsWith("work-courses/")){ h = "today"; try { history.replaceState(null, "", "#today"); } catch (e){} }
  /* #explore/sit is the sitting of the قعدة look (js/looks.js); it is part of Explore, so the night lock and the interests hold there */
  state.sitOpen = h === "explore/sit" && lookOf(state.settings) === "sitting"; if (h === "explore/sit") h = "explore";
  if (state.watch && state.watch.sit && h !== "watch" && !state.sitOpen) state.watch = null; /* its one clip is not the queue of any other page */
  if (h.startsWith("item/")){ try { show = decodeURIComponent(h.slice(5)).slice(0, 120); } catch (e){} h = "explore"; }
  /* #mushaf/<surah>/<ayah> opens the reader at that ayah (#92). The hash is left as it is, so the link stays shareable
     and Back/Forward walk the ayah views; the page itself is resolved by viewMushaf once quran.json is here, because the
     ayah-to-page map lives in the text data and not in PAGE_META. An out-of-range ayah falls through to plain #mushaf. */
  const reviewLink = h.match(/^mushaf\/review\/(\d+)\/(\d+)$/), reviewPage = h.match(/^mushaf\/review\/page\/(\d+)$/);
  const ml = reviewLink || h.match(/^mushaf\/(\d+)\/(\d+)$/);
  let ayaLink = false;
  if (h.startsWith("mushaf")) state.mushafReview = !!(reviewLink || reviewPage);
  if (reviewPage){ state.mushafPage = clamp(+reviewPage[1], 1, 604); state.mushafLink = null; h = "mushaf"; }
  if (ml){ const ms = +ml[1], ma = +ml[2];
    if (ms >= 1 && ms <= 114 && ma >= 1 && ma <= AYAHS[ms-1]){ state.mushafLink = [ms, ma]; state.mushafPage = null; state.selAya = [ms, ma]; ayaLink = true; }
    h = "mushaf";
  } else if (h.startsWith("mushaf/")){ state.mushafLink = null; h = "mushaf"; } /* any other ayah link is still a request for the reader, never a dead end */
  else if (h !== "mushaf") state.mushafLink = null;
  /* a plain #mushaf is the reader at the remembered page and names no ayah: the ayah an earlier link or tap named does not
     outlive the arrival. goMushaf() opens an ayah in memory and then writes plain #mushaf, so it says so through
     state.ayaOpen, which is consumed here. */
  if (h === "mushaf" && !ayaLink && !state.ayaOpen){ state.selAya = null; state.hitAya = null; }
  state.ayaOpen = false;
  /* 3B: #prayers/insights, #gym/track, #deen-courses/track…: open the page in that mode (remembered like a tap on the switch) */
  const im = h.match(/^(prayers|gym|deen-courses)\/(insights|track)$/); if (im){ h = im[1]; setInsPref(INS_ROUTES[im[1]], {mode: im[2]}); try { history.replaceState(null, "", "#" + h); } catch (e){} }
  /* #settings/prayer, #settings/hijri: the shortcuts on العبادات open Settings at that group */
  const sg = h.match(/^settings\/(prayer|hijri)$/); if (sg){ h = "settings"; try { history.replaceState(null, "", "#settings"); } catch (e){} }
  state.goGroup = sg ? sg[1] : null;
  /* #look/<id> and #look/off, the links of the time before Settings offered the looks */
  const lk = h.match(/^look\/(\w+)$/); if (lk){ h = "settings"; state.lookAsk = lk[1] === "off" ? "off" : lookOf({look: lk[1]}); try { history.replaceState(null, "", "#settings"); } catch (e){} }
  state.view = VIEWS[h] ? h : "today"; state.openPrayer = null; state.armed = null;
  if (state.view !== "mushaf") state.mushafReview = false;
  /* the surah opened from today's list survives a reload of the same tab, and ends when the reader leaves review */
  if (!state.mushafReview) setReviewSurah(null);
  else if (state.reviewSurah == null){ try { state.reviewSurah = +sessionStorage.getItem("hayati-rev-surah") || null; } catch (e){} }
  /* leaving the mushaf drops focus mode, so Back or a hash change cannot leave another page with its chrome hidden */
  if (state.view !== "mushaf" && state.mFocus){ state.mFocus = false; try { document.body.classList.remove("m-focus"); } catch (e){} }
  /* the tools sheet is the mushaf's: leaving the reader closes it rather than leaving it over another page */
  if (state.view !== "mushaf"){ const bg = document.getElementById("sheet-bg"); if (bg && bg.classList.contains("open") && bg.querySelector(".msheet")) closeSheet(); }
  if (state.view === "pause" && prev !== "pause") newPause();
  if (state.view === "feed" && state.feedDeck && (state.feedDeck.logged || state.feedDeck.day !== todayKey())) state.feedDeck = null;
  if (prev !== state.view && ["explore", "learn", "library", "watch"].includes(prev) && typeof exLeave === "function") exLeave();
  if (show){ state.exShow = show; state.exRead = null; }
  /* .26: each arrival on a page is a new visit (Today uses it so a discovery seen on one visit is not drawn on the next) */
  if (prev !== state.view) state.visit = (state.visit || 0) + 1;
  state.toTop = prev !== state.view; render(); state.toTop = false; if (state.view === "feed" && prev !== "feed") window.scrollTo(0, 0);
  const g = sg && document.getElementById("life-s-" + sg[1]); if (g) g.scrollIntoView({block: "start"}); }
/* Tapping the destination you are already on brings the page back to the top. The hash does not change, so no hashchange
   fires and route() never runs: nothing is re-rendered, no filter or typed value is lost, no history entry is added. */
function toViewTop(){
  const reduce = (() => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } })();
  const behavior = reduce ? "auto" : "smooth";
  try { window.scrollTo({ top: 0, behavior }); } catch (e) { window.scrollTo(0, 0); }
  /* the calm round scrolls its own pane, not the page */
  const feed = state.view === "feed" ? document.querySelector("#feed") : null;
  if (feed){ try { feed.scrollTo({ top: 0, behavior }); } catch (e) { feed.scrollTop = 0; } }
}
/* one place follows a route link: the destination you are already on is a reselect, anything else navigates */
function goHref(h){
  if (!h || h[0] !== "#") return;
  if (h === (location.hash || "#" + state.view)) toViewTop(); else location.hash = h;
}
/* the top tabs and a page's own sub tabs are route links too, and a link to the hash you are on does nothing by itself */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("#tabs a, .subnav a"); if (!a) return;
  const h = a.getAttribute("href") || "";
  if (h !== (location.hash || "#" + state.view)){
    /* the Mushaf tab opens at the khatma bookmark, not at the last page that was on screen */
    if (h === "#mushaf"){ state.mushafPage = null; state.selAya = null; state.hitAya = null; }
    return;   /* a real move: let the link navigate */
  }
  e.preventDefault(); toViewTop();
});
function setReviewSurah(n){ state.reviewSurah = n || null; try { if (n) sessionStorage.setItem("hayati-rev-surah", n); else sessionStorage.removeItem("hayati-rev-surah"); } catch (e){} }
let toastTimer = 0;
/* a different encouraging line each time a surah is marked revised: shown, and read out by a screen reader too. It waits
   for the save and for the mark to still be there, so a failed or rolled-back write keeps its own message instead. */
function cheerRevision(kept){
  saveNow().then(ok => {
    if (!ok || !kept()) return;
    let n; try { n = +localStorage.getItem("hayati-rev-cheer") || 0; localStorage.setItem("hayati-rev-cheer", n + 1); } catch (e) { n = Math.floor(Math.random() * 12); }
    const m = HayatiQuranAtlas.cheer(L, n), live = document.getElementById("live"); toast(m); if (live) live.textContent = m;
  }, () => {});
}
/* which Quran journey cards are open: a display pref under its own hayati-* key, never inside hayati-v1 */
if (typeof HayatiQuranAtlas === "object") try { Object.assign(HayatiQuranAtlas.UI.fold, JSON.parse(localStorage.getItem("hayati-atlas-fold") || "{}")); } catch (e) {}
function atlasFold(k){ HayatiQuranAtlas.toggleFold(k); try { localStorage.setItem("hayati-atlas-fold", JSON.stringify(HayatiQuranAtlas.UI.fold)); } catch (e) {} }
function toast(msg){ const t = document.getElementById("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(()=>{ t.hidden = true; }, 3500); }
let skyMin = 0;
function tick(){
  if (lookOf(state.settings)) applyTheme(state.settings);   /* the next of the four hours, without a redraw */
  /* #40: the window opens and closes while Today is open. Re-render once on the flip, and never under the user's typing. */
  const evOn = typeof eveningWindow === "function" ? eveningWindow().on : null;
  if (evOn !== null && evOn !== lastEvening){
    if (state.view === "today" && activeEditor()) pendingEvening = true;   /* keep it: flushEvening renders when the field is left */
    else { lastEvening = evOn; if (state.view === "today") scheduleRender(); }
  }
  if (state.view === "today" && Math.floor(Date.now()/6e4) !== skyMin){ skyMin = Math.floor(Date.now()/6e4); skyPaint(); }   /* Living Sky: once a minute */
  if (!["today", "prayers"].includes(state.view) || state.day !== todayKey()) return;
  const np = nextPrayer(), nameEl = document.getElementById("np-name"), inEl = document.getElementById("np-in");
  if (nameEl && nameEl.textContent !== pName(np.p)){ render(); return; }
  if (inEl) inEl.textContent = `${L("بعد","in")} ${untilText(np.at-new Date())} · ${fmtTime(np.at)}`;
}

/* ---------- actions ---------- */
function setQuran(f, delta){
  const k = state.day, day = getDay(k), q = Object.assign({read:0,rev:0,newA:0}, day.quran||{});
  const before = q[f]; q[f] = Math.max(0, q[f]+delta); const real = q[f]-before; day.quran = q; saveDay(k, day);
  if (f==="read" && real){ const s = S(); let page = s.readingPage + real, kh = s.khatmas;
    while (page > 604){ page -= 604; kh++; } if (page < 1){ if (kh>0 && real<0){ page += 604; kh--; } else page = 1; }
    saveSettings({readingPage:page, khatmas:kh}); }
  /* new ayahs of the day also go into the current surah's memorization (Quran Journey A: the next ayahs not yet held, or the last ones held) */
  if (f==="newA" && real){ const s = S(); if (s.hifzCurrent) quranStep(+s.hifzCurrent, real); }
}
/* surah n becomes exactly ayahs 1..v (v = 0 removes it): "Memorized up to here", "Whole surah", "Reset" */
function setHifz(n, v){ quranWrite(m => HayatiQuran.setPrefix(m, n, Math.round(+v || 0))); }
function editWorkout(fn){ const k = state.day, day = getDay(k); day.workout = day.workout || {name:"", ex:[]}; fn(day.workout, day); saveDay(k, day); }
function arm(key){ if (state.armed === key) return true; state.armed = key; render(); setTimeout(()=>{ if (state.armed===key){ state.armed=null; render(); } }, 3500); return false; }

const goMushaf = (p, sel) => { state.mushafPage = clamp(p,1,604); state.selAya = sel || null; state.hitAya = sel || null;
  if (state.mushafReview && state.view === "mushaf" && sel){ const h = `#mushaf/review/${sel[0]}/${sel[1]}`; if (location.hash === h) render(); else location.hash = h; return; }
  if (state.mushafReview && state.view === "mushaf" && !sel){ try { history.replaceState(null, "", `#mushaf/review/page/${state.mushafPage}`); } catch(e){} render(); return; }
  /* the address bar names the ayah the reader is showing, including when the reader is already open: otherwise a copied
     address shares whichever ayah happened to be there before */
  if (state.view !== "mushaf"){ state.ayaOpen = !!sel; location.hash = "#mushaf"; }
  else if (sel){ const h = `#mushaf/${sel[0]}/${sel[1]}`; if (location.hash === h) render(); else location.hash = h; }
  else { state.ayaOpen = false;
    /* #101: the address names what is on screen. A page turned, a surah picked or a juz jumped to is not the ayah the
       address still named, so it falls back to the plain reader rather than sharing an ayah that is not shown. Replaced,
       not pushed: turning pages should not fill the history with addresses nobody typed. */
    if (location.hash.startsWith("#mushaf/")){ try { history.replaceState(null, "", "#mushaf"); } catch (e){} }
    render(); } };
const setHeaderVar = () => { const h = document.querySelector("header.top"); if (h) document.documentElement.style.setProperty("--hdr", h.offsetHeight + "px"); };

/* ---------- bottom navigation and action sheet (Phase 3) ---------- */
const ICONS = {today:'<path d="M3 19.5h18"/><path d="M6.5 19.5a5.5 5.5 0 0 1 11 0"/><path d="M12 5.3L14.2 7.5L12 9.7L9.8 7.5Z" fill="currentColor" stroke="none"/>', worship:'<path d="M6 20.5V13c0-3.8 2.8-6.3 6-9 3.2 2.7 6 5.2 6 9v7.5"/><path d="M3.5 20.5h17"/><path d="M12 12L14.2 14.2L12 16.4L9.8 14.2Z" fill="currentColor" stroke="none"/>', add:'<path d="M12 5v14M5 12h14"/>', progress:'<path d="M3.5 20.5h17M7 17v-5M12 17V5.5M17 17v-8"/>', more:'<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>', life:'<path d="M5 20.5c.7-3.6 3.4-5.8 7-5.8s6.3 2.2 7 5.8"/><path d="M12 4.8L15.2 8L12 11.2L8.8 8Z" fill="currentColor" stroke="none"/>', explore:'<circle cx="12" cy="12" r="8.5"/><path d="M15.7 8.3L13.3 13.3L8.3 15.7L10.7 10.7Z"/><path d="M15.7 8.3L13.3 13.3L10.7 10.7Z" fill="currentColor" stroke="none"/>'};
/* Hayati 3.0: managing the day and spending free time well are both one tap away. Progress (#reflect) moved to More. */
const BNAV = [["today","اليوم","Today"],["explore","استكشف","Explore"],["add","تسجيل","Add"],["worship","العبادات","Worship"],["life","حياتي","My life"]];
const BNAV_OF = {today:"today", prayers:"worship", quran:"worship", mushaf:"worship", adhkar:"worship", hadith:"worship", "deen-courses":"worship", explore:"explore", learn:"explore", clips:"explore", library:"explore", watch:"explore", games:"explore", feed:"explore"};
let sheetReturn = null, sheetReturnAct = null;
function updateBnav(view){
  const el = document.getElementById("bnav"); if (!el) return; const cur = BNAV_OF[view] || (view ? "life" : "today");
  el.innerHTML = BNAV.map(([id,a,e]) => `<button type="button" data-act="bnav" data-id="${id}" class="${id==="add"?"add":""}" ${id===cur?'aria-current="page"':""} aria-label="${L(a,e)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg><span>${L(a,e)}</span></button>`).join("");
}
/* Sheet header: title plus a visible 44 px close button that stays in view while the sheet scrolls
   (the full-width Close at the bottom fell below the fold on small phones and outranked Save). */
function sheetHead(title){ return `<div class="sheet-head"><h2 id="sheet-t">${title}</h2><button type="button" class="sheet-x" data-act="sheet-close" aria-label="${L("إغلاق","Close")}"><span aria-hidden="true">✕</span></button></div>`; }
/* The legacy flat «المزيد» sheet and its 19-entry list are gone: حياتي's five groups hold every one of those
   destinations as a row, and nothing called this with any kind but "add" (the bottom bar's تسجيل button). What is left
   is the one job the name still has. */
function openSheet(kind){
  if (kind === "add") return openRecord();
}
/* the tools sheet belongs to the page it was opened on: after a render it is rebuilt from the new state instead of
   leaving stale controls (text-size in text mode, the right juz, a finished download), and keyboard focus stays on the
   same control when it still exists */
function syncMushafSheet(){
  const bg = document.getElementById("sheet-bg"); if (!bg || !bg.classList.contains("open")) return;
  const box = bg.querySelector(".msheet"); if (!box || !window.MUSHAF_TOOLS) return;
  if (box.innerHTML === window.MUSHAF_TOOLS) return;
  const ae = document.activeElement, key = ae && bg.contains(ae) ? (ae.id || ae.dataset.act || ae.dataset.change || "") : "";
  box.innerHTML = window.MUSHAF_TOOLS;
  if (key){ const again = bg.querySelector("#" + key) ||
    [...bg.querySelectorAll("[data-act],[data-change]")].find(e => (e.dataset.act || e.dataset.change) === key);
    if (again) { try { again.focus({ preventScroll: true }); } catch (e){} } }
}
/* a look (css/looks.css) moves between pages: one arrival, one movement. The three pages of the bottom bar rise, a link
   comes in from one side and Back from the other; without the Navigation API every other page counts as a link. Today has its own
   rise (home-enter) and the Mushaf does not move. The browser's bar takes the colour css/looks.css gives the strip above the page. */
let lookAt = null;
AFTER_RENDER.push(main => {
  const on = lookOf(state.settings), at = state.visit || 0, ix = window.navigation && navigation.currentEntry ? navigation.currentEntry.index : 0, was = lookAt;
  lookAt = {at, ix};
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.dataset.own = m.dataset.own || m.content; m.content = on ? getComputedStyle(document.body, "::before").backgroundColor : m.dataset.own; });
  if (was && was.at === at) return;
  main.classList.remove("look-go", "look-back", "look-tab");
  if (!was || !on || state.view === "today" || state.view === "mushaf") return;
  void main.offsetWidth; main.classList.add(ix < was.ix ? "look-back" : ["explore", "prayers", "life"].includes(state.view) ? "look-tab" : "look-go");
});
AFTER_RENDER.push(main => { if (window.MNAV_CANCEL) window.MNAV_CANCEL(); if (state.view === "mushaf") syncMushafSheet(); });
/* #settings/prayer, #settings/hijri: the group heading takes the focus, and keeps it through the renders that follow a cold
   load (boot() draws again and replaces it), until the reader moves the focus elsewhere or the route changes */
AFTER_RENDER.push(main => {
  const k = state.view === "settings" && state.goGroup, ae = document.activeElement; if (!k || (ae && ae !== document.body)) return;
  const gh = main.querySelector("#life-s-" + k + " h2"); if (!gh) return;
  gh.tabIndex = -1; gh.focus({preventScroll: true});
  gh.addEventListener("blur", e => { if (e.relatedTarget) state.goGroup = null; }, {once: true});
});
window.MNAV_CANCEL = () => { try { MNav.cancel(); } catch (e) {} };
/* the reader owns the screen while it is open: no app header, no tabs, no day bar under it */
AFTER_RENDER.push(() => {
  const full = state.view === "mushaf" && state.mushafMode === "page";
  document.body.classList.toggle("m-full", full);
  if (full){
    if (typeof setMChrome === "function") setMChrome(state.mChrome !== false);
    if (typeof panelNeed === "function") panelNeed("boxes");  /* the word rectangles are what a tap reads */
    if (window.AYA_HIT_PAINT) window.AYA_HIT_PAINT();
    if (window.AYA_SHEET_SYNC) window.AYA_SHEET_SYNC();
  } else {
    /* leaving the page stage closes a panel that was opened from it; a panel opened from an ayah in the text mode
       belongs to that mode and stays open, otherwise its first data load would shut it again */
    const bg = document.getElementById("sheet-bg"), fromText = state.ayaPanel && state.ayaPanel.from === "text";
    if (!fromText && bg && bg.querySelector(".asheet")){ state.ayaPanel = null; closeSheet(); }
  }
});
/* a sheet another module fills: the panel keeps closeSheet's focus restore, Escape and the outside tap */
window.OPEN_SHEET_HTML = (html, sel) => { const bg = document.getElementById("sheet-bg"); if (!bg) return;
  sheetReturn = document.activeElement; sheetReturnAct = (sheetReturn && sheetReturn.dataset && sheetReturn.dataset.act) || null;
  bg.innerHTML = html; bg.classList.add("open"); document.body.classList.add("sheet-open");
  const f = sel ? bg.querySelector(sel) : null; if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } };
function closeSheet(){ const bg = document.getElementById("sheet-bg"); if (!bg.classList.contains("open")) return;
  const wasAya = !!bg.querySelector(".asheet");
  bg.classList.remove("open"); bg.innerHTML = ""; document.body.classList.remove("sheet-open"); /* a re-render replaces the trigger element, so fall back to the control that does the same thing */
  const back = (sheetReturn && document.contains(sheetReturn)) ? sheetReturn : (sheetReturnAct ? document.querySelector('[data-act="' + sheetReturnAct + '"]') : null);
  if (back) { try { back.focus({ preventScroll: true }); } catch (e) {} }
  else if (wasAya) { const bk = document.querySelector("#mpaper .book"); if (bk) { bk.setAttribute("tabindex", "-1"); try { bk.focus({ preventScroll: true }); } catch (e) {} } }
  sheetReturn = null; sheetReturnAct = null;
  if (wasAya){ state.ayaPanel = null; document.querySelectorAll("#mpaper .mhit").forEach(n => n.remove());
    const mp = document.getElementById("mpaper"), bk = mp && mp.querySelector(".book");
    if (mp) mp.style.setProperty("--msheet-h", "0px"); if (bk) bk.scrollTop = 0;
    if (typeof setMChrome === "function") setMChrome(true); } }
/* the mushaf keeps every secondary control here, so the page itself only carries reading chrome */
function openMushafTools(){ const bg = document.getElementById("sheet-bg"); if (!bg || !window.MUSHAF_TOOLS) return;
  sheetReturn = document.activeElement; sheetReturnAct = (sheetReturn && sheetReturn.dataset && sheetReturn.dataset.act) || "m-tools";
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">${sheetHead(L("أدوات الصفحة","Page tools"))}<div class="msheet">${window.MUSHAF_TOOLS}</div><button class="btn primary" data-act="sheet-close">${L("تم","Done")}</button></div>`;
  bg.classList.add("open"); const f = bg.querySelector("button,select,input"); if (f) f.focus(); }
document.getElementById("sheet-bg").addEventListener("click", e => { if (e.target.id === "sheet-bg") closeSheet(); });
/* Focus mode can be on with no sheet open, so its Escape has to run before the sheet guard.
   An open sheet still wins Escape and Tab, which keeps dialog keyboard priority. */
function setFocusMode(on){ state.mFocus = !!on; try { document.body.classList.toggle("m-focus", state.mFocus); } catch(err){} render();
  const b = document.querySelector('[data-act="m-focus"]'); if (b && !state.mFocus) b.focus({preventScroll:true}); }
document.addEventListener("keydown", e => { const bg = document.getElementById("sheet-bg"); const sheet = bg.classList.contains("open");
  if (e.key === "Escape" && !sheet && state.mFocus){ e.preventDefault(); setFocusMode(false); return; }
  /* the mushaf turns by keyboard too: left goes forward, because the pages run right to left */
  if (!sheet && state.view === "mushaf" && (e.key === "ArrowLeft" || e.key === "ArrowRight")
      && e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;   /* typing wins over turning */
  if (!sheet && state.view === "mushaf" && (e.key === "ArrowLeft" || e.key === "ArrowRight")){
    e.preventDefault(); MNav.go(e.key === MNav.nextKey() ? 1 : -1); return; }
  if (!sheet) return;
  if (e.key === "Escape"){ e.preventDefault(); closeSheet(); return; }
  if (e.key === "Tab"){ const f = [...bg.querySelectorAll("button,input,select,textarea")].filter(x => !x.disabled); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0){ e.preventDefault(); f[f.length-1].focus(); } else if (!e.shiftKey && i === f.length-1){ e.preventDefault(); f[0].focus(); } } });
/* ---------- one page navigation controller ----------
   The keyboard, the page jump and the finger all turn the page through this one place, so a single gesture can only
   ever turn one page. Content follows the finger: in Arabic the following page waits on the right edge (drag left to
   bring it in), in English on the left edge (drag right). A vertical drag, a pinch and a tap keep their own meaning. */
const MNav = (() => {
  const book = () => document.querySelector("#mpaper .book");
  const signOf = () => { const b = book(); return b && b.dataset.navdir === "ltr" ? -1 : 1; };
  const stepOf = () => { const b = book(); return b ? (+b.dataset.step || 1) : 1; };
  const reduce = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const openSheet = () => { const bg = document.getElementById("sheet-bg"); return !!bg && bg.classList.contains("open"); };
  const urls = () => (window.MUSHAF && window.MUSHAF.urls) || {};
  let gen = 0, landTimer = null, settling = false;
  /* The ghost layer is the neighbouring leaf painted under the finger while a turn is in flight, and it may exist only
     then. A ghost left in the document is two pages of Quran on one leaf: this was the owner's screenshot on page 6,
     where a tap built the layer, the tap answered through MUSHAF_TAP and returned, and the neighbours stayed painted
     over the page they were built for. So the layer is built offscreen, and dropped on every way a gesture can stop. */
  let ghostEl = null, ghostToken = 0;
  /* the live layer. A cleanup scheduled by a gesture carries that gesture's token, and a new gesture takes a new token,
     so a late cleanup from the gesture before can never take away the layer the current drag is using, even when the
     two gestures share the same layer element. */
  const dropGhost = () => { const g = ghostEl; ghostEl = null; if (g && g.parentNode) g.remove(); };
  const cancel = () => { gen++; settling = false; if (landTimer){ clearTimeout(landTimer); landTimer = null; } dropGhost(); };
  const go = dir => { if (!dir) return; cancel(); goMushaf((state.mushafPage || 1) + dir * stepOf()); };
  const nextKey = () => signOf() < 0 ? "ArrowRight" : "ArrowLeft";

  function ghostWrap(){
    const b = book(); if (!b || !window.MUSHAF_LEAF) return null;
    if (ghostEl && ghostEl.parentNode === b){ ghostToken++; return ghostEl; }   /* this gesture now owns the layer */
    dropGhost();                                                 /* one layer at a time, and no cleanup pending from an older one */
    const stray = b.querySelector(".mp-ghost-wrap"); if (stray) stray.remove();
    let g;
    const imgs = [...b.querySelectorAll(":scope > .mp .mp-frame img[data-pg]")];
    if (!imgs.length) return null;
    const st = +b.dataset.step || 1, first = +imgs[0].dataset.pg, last = +imgs[imgs.length - 1].dataset.pg;
    const side = (list, cls) => { const pages = list.filter(p => p >= 1 && p <= 604);
      return pages.length ? `<div class="mp-ghost" data-side="${cls}">${pages.map(p => window.MUSHAF_LEAF(p, "")).join("")}</div>` : ""; };
    const nx = [], pv = []; for (let i = 1; i <= st; i++){ nx.push(last + i); pv.push(first - i); }
    g = document.createElement("div"); g.className = "mp-ghost-wrap";
    g.innerHTML = side(nx, "next") + side(pv, "prev");
    /* parked outside the leaf before it is attached: a layer that is in the document with no transform paints on top of
       the page it was built for, for as long as it takes the finger to move or lift */
    const W = b.clientWidth || 0, gn = g.querySelector('[data-side="next"]'), gp = g.querySelector('[data-side="prev"]');
    if (gn) gn.style.transform = `translate3d(${-W}px,0,0)`;
    if (gp) gp.style.transform = `translate3d(${W}px,0,0)`;
    b.appendChild(g);
    g.querySelectorAll("img[data-pg]").forEach(img => { const p = +img.dataset.pg;
      if (urls()[p]) img.src = urls()[p];
      else if (window.MUSHAF_URL) window.MUSHAF_URL(p).then(u => { img.src = u; }).catch(() => {}); });
    ghostEl = g;
    return g;
  }
  function parts(){ const b = book(); if (!b) return null; const g = b.querySelector(".mp-ghost-wrap");
    return { b, W: b.clientWidth, s: signOf(), cur: [...b.querySelectorAll(":scope > .mp")],
      next: g ? g.querySelector('[data-side="next"]') : null, prev: g ? g.querySelector('[data-side="prev"]') : null }; }
  const setX = (el, x) => { if (el) el.style.transform = x ? `translate3d(${x}px,0,0)` : ""; };
  function paint(dx){ const p = parts(); if (!p) return;
    const x = ((dx > 0 && !p.next) || (dx < 0 && !p.prev)) ? dx * 0.32 : dx;
    p.cur.forEach(c => setX(c, x)); setX(p.next, -p.W + x); setX(p.prev, p.W + x); }
  function rest(animate){ const p = parts(); if (!p){ dropGhost(); return; }
    if (animate && !reduce()) p.b.classList.add("mp-anim");
    p.cur.forEach(c => setX(c, 0)); setX(p.next, -p.W); setX(p.prev, p.W);
    /* the cleanup belongs to this book and this gesture: a drag that starts inside these 240ms takes a new token, and
       this timer must not take that layer away */
    const bk = p.b, token = ++ghostToken;
    if (animate) setTimeout(() => { bk.classList.remove("mp-anim"); if (token === ghostToken) dropGhost(); }, 240);
    else dropGhost(); }
  /* one transition at a time: the generation says which one is still allowed to commit, and a second gesture, a jump,
     a route change or a re-render during the animation cancels the pending one instead of letting it land on new state */
  function land(dir){ const p = parts(); if (!p || settling) return; const ms = reduce() ? 0 : 190;
    const mine = ++gen; settling = true;
    if (ms) p.b.classList.add("mp-anim");
    p.cur.forEach(c => setX(c, dir * p.W));
    if (dir > 0){ setX(p.next, 0); setX(p.prev, 2 * p.W); } else { setX(p.prev, 0); setX(p.next, -2 * p.W); }
    landTimer = setTimeout(() => { landTimer = null;
      if (mine !== gen) return;                       /* something else moved the reader: drop this landing */
      const b = book(); if (!b){ settling = false; return; }
      b.classList.remove("mp-anim"); settling = false; go(dir); }, ms); }

  let g = null; const ptrs = new Set();
  const TAP_SLOP = 11;   /* how far a finger may drift and still be a tap: a real tap drifts a few px, a drag does not */
  document.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (state.view !== "mushaf" || openSheet() || settling || !e.target.closest("#mpaper .book")) return;
    if (e.target.closest("button,a,input,select,textarea")) return;
    const chromeWas = !!state.mChrome;                    /* read before the touch brings the bars back */
    /* the page pixel is measured now, in the layout the finger landed in: bringing the bars back moves the leaf by up to
       41px, and a held tap must answer for what was under the finger, not for what slid under it */
    const at = window.MUSHAF_POINT ? window.MUSHAF_POINT(e.clientX, e.clientY) : null;
    if (window.MUSHAF_TOUCH) window.MUSHAF_TOUCH();
    ptrs.add(e.pointerId);
    if (ptrs.size > 1){ g = null; rest(true); return; }   /* two fingers are a pinch, not a page turn */
    ghostWrap(); g = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), dx: 0, vx: 0, axis: 0, chromeWas, at };
  }, { passive: true });
  document.addEventListener("pointermove", e => {
    if (!g || !ptrs.has(e.pointerId)) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.axis){ if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 1 : -1;
      if (g.axis > 0 && window.MUSHAF_TAP_CANCEL) window.MUSHAF_TAP_CANCEL(); }   /* a page turn drops a tap still waiting */
    if (g.axis < 0) return;                     /* a vertical drag belongs to the scroller: leave the leaf alone */
    const now = performance.now(), dt = Math.max(1, now - g.lt);
    g.vx = (e.clientX - g.lx) / dt; g.lx = e.clientX; g.lt = now; g.dx = dx; paint(dx);
  }, { passive: true });
  document.addEventListener("pointerup", e => {
    if (!ptrs.delete(e.pointerId)) return;
    const d = g; g = null;
    if (!d || ptrs.size){ rest(true); return; }
    /* a tap that never moved is not a page turn: it brings the bars back, or opens the ayah under the finger */
    const travel = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (travel <= TAP_SLOP && window.MUSHAF_TAP){
      dropGhost();                                    /* a tap is not a turn: the neighbours go before the panel is asked for */
      /* a finger drifts: apply the drift in the leaf's own pixels, from the box measured when it landed */
      const at = d.at && travel ? { pg: d.at.pg, px: d.at.px + (e.clientX - d.x) * d.at.sx, py: d.at.py + (e.clientY - d.y) * d.at.sy } : d.at;
      if (window.MUSHAF_TAP(e.clientX, e.clientY, d.chromeWas, 0, null, null, at)) return;
    }
    const p = parts(); if (!p) return;
    const far = Math.abs(d.dx) > Math.min(90, Math.max(44, p.W * 0.18));
    const flick = Math.abs(d.vx) > 0.4 && Math.abs(d.dx) > 24;
    const dir = d.dx > 0 ? 1 : -1;                              /* left to right goes forward: the next leaf waits on the left */
    const can = dir > 0 ? !!p.next : !!p.prev;
    if ((far || flick) && can) land(dir); else rest(true);
  }, { passive: true });
  document.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); g = null; if (window.MUSHAF_TAP_CANCEL) window.MUSHAF_TAP_CANCEL(); rest(true); }, { passive: true });
  /* the app going to the background, or the page being put away, ends any gesture that was in flight: nothing of the
     neighbours may be left painted when it comes back */
  const abandon = () => { cancel(); g = null; ptrs.clear();      /* cancel() clears a settling turn and its timer */
    if (window.MUSHAF_TAP_CANCEL) window.MUSHAF_TAP_CANCEL(); rest(false); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) abandon(); });
  window.addEventListener("pagehide", abandon);
  /* iOS answers a long press with its own image menu and Android raises a context menu: either one takes the press
     away from the reader before the finger lifts, so the tap never opens the ayah. The leaf offers nothing to copy,
     save or share, so the menu is refused inside the book; the panel's own text keeps its menu, which is what
     selecting an ayah's words needs. */
  document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest("#mpaper .book")) e.preventDefault(); }, { passive: false });
  /* a mouse drag that starts on the leaf must stay a page turn: without this the browser begins its own drag of the page
     under the cursor, which cancels the pointer mid-turn and parks the neighbours under a finger that is still moving */
  document.addEventListener("dragstart", e => { if (e.target.closest && e.target.closest("#mpaper .book")) e.preventDefault(); }, { passive: false });
  return { go, nextKey, cancel, stop: () => { cancel(); g = null; ptrs.clear(); if (window.MUSHAF_TAP_CANCEL) window.MUSHAF_TAP_CANCEL(); rest(false); } };
})();
const ACT = {
  /* 3B: Track / Insights on Worship, Fitness and the course pages; the rest of the dashboards' actions are added by js/insights.js */
  "ins-mode": el => { const area = el.dataset.id, v = el.dataset.d; if (insMode(area) === v) return; setInsPref(area, {mode: v}); render();
    const live = document.getElementById("live"); if (live) live.textContent = v === "insights" ? L("الإحصائيات والتحليلات", "Insights") : L("التسجيل والمتابعة", "Track"); },
  "ins-retry": () => { INS_LOAD = 0; render(); },
  "bnav": el => { const id = el.dataset.id; if (id === "add") openSheet(id); else goHref(id === "worship" ? "#prayers" : id === "explore" ? "#explore" : id === "life" ? "#life" : "#today"); },
  "sheet-close": () => closeSheet(),
  "m-tools": () => openMushafTools(),
  "m-jump": () => { openMushafTools(); const i = document.getElementById("m-page"); if (i) { try { i.focus({ preventScroll: true }); } catch (e) {} } },
  "m-night": () => { const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; saveSettings({ theme: next }); render(); },
  "m-mark-go": () => goMushaf(S().readingPage),
  "m-search": () => { location.hash = "#quran"; setTimeout(() => { const i = document.getElementById("q-search"); if (i) { try { i.focus({ preventScroll: true }); } catch (e) {} } }, 160); },
  "aya-tab": el => ayaTab(el.dataset.t),
  "aya-close": () => closeSheet(),
  "aya-open": () => { const s = state.selAya; if (s) openAyaSheet(s[0], s[1], "tafsir", "text"); },
  "aya-prev": () => ayaStep(-1),
  "aya-next": () => ayaStep(1),
  "aya-play": () => ayaPlay(),
  "m-back": () => { location.hash = "#quran"; },
  "open-day": el => { const k = el.dataset.k; if (!k || k > todayKey()) return; state.day = k; state.openPrayer = null; location.hash = "#today"; window.scrollTo(0,0); },
  "pz-tap": () => { const pz = state.pz; if (!pz) return; pz.count++; if (pz.count >= 100) pz.step = "choose"; render(); },
  "pz-mode": el => { const pz = state.pz; if (!pz) return; pz.mode = el.dataset.m; pz.t0 = Date.now(); render(); },
  "pz-next": () => { if (state.pz){ state.pz.step = "choose"; render(); } },
  "pz-do": el => { const k = el.dataset.k;
    const trig = state.pz && state.pz.trig;
    if (k === "feed"){ state.feedFromPause = true; state.feedTrig = trig; state.feedDeck = null; state.pz = null; location.hash = "#feed"; return; }
    logUrge("ok", trig);
    if (k === "karb"){ state.pz = null; state.duaCatName = "دعاء الكرب"; state.duaCat = null; location.hash = "#adhkar"; return; }
    if (k === "quran"){ state.pz = null; goMushaf(S().readingPage); window.scrollTo(0,0); return; }
    if (k === "adhkar"){ state.pz = null; state.duaCatName = "أذكار الصباح والمساء"; state.duaCat = null; location.hash = "#adhkar"; return; }
    state.pz = {step:"done", did:k, id:el.dataset.id || null, t:el.dataset.t || ""}; render(); window.scrollTo(0,0); },
  "pz-gave": () => { if (state.pz){ state.pz.step = "why"; render(); window.scrollTo(0,0); } },
  "pz-gave2": () => { logUrge("gave", state.pz && state.pz.trig); state.pz = {step:"done", did:"gave"}; render(); window.scrollTo(0,0); },
  "pz-trig": el => { const pz = state.pz; if (!pz) return; pz.trig = pz.trig === el.dataset.t ? null : el.dataset.t; render(); },
  "why-del": el => { const id = el.dataset.id; if (!arm("why/" + id)) return; state.armed = null; saveSettings({why: whyList().filter(w => w.id !== id)}); },
  "feed-share": el => { const d = state.feedDeck, c = d && d.cards[+el.dataset.i]; if (c) shareText(cardShareText(c)); },
  "feed-fav": el => { const s = +el.dataset.s, a = +el.dataset.a, fav = (S().favAyahs||[]).slice(), i = fav.findIndex(f=>f[0]===s&&f[1]===a); if (i >= 0) fav.splice(i,1); else { fav.push([s,a]); toast(L("اتحفظت في آياتك المفضلة ⭐","Saved to your ayahs ⭐")); } saveSettings({favAyahs: fav.slice(-500)}); },
  "feed-tafsir": el => { const d = state.feedDeck, c = d && d.cards[+el.dataset.i]; if (c){ c.tf = true; need("tafsir"); render(); } },
  "feed-play": el => { const d = state.feedDeck, c = d && d.cards[+el.dataset.i]; if (!c) return; c.play = true; saveSettings({vSeen: (S().vSeen || []).filter(x => x !== c.v).concat(c.v).slice(-300)});
    if (typeof libTouch === "function") libTouch("vid-" + c.v, "started"); /* the shared history (3.2): played here counts everywhere */ },
  "vid-base": () => saveSettings({videosOff: !S().videosOff}),
  "vid-del": el => { const v = el.dataset.v; if (!arm("vid/" + v)) return; state.armed = null; saveSettings({videos: (S().videos || []).filter(x => x.v !== v)}); },
  "feed-reveal": el => { const d = state.feedDeck, c = d && d.cards[+el.dataset.i]; if (c){ c.shown = true; render(); } },
  "feed-more": () => { state.feedDeck = null; render(); const fe = document.getElementById("feed"); if (fe) fe.scrollTop = 0; },
  "retry": el => { DATA.err[el.dataset.k] = false; need(el.dataset.k); render(); },
  "open-mushaf": () => { state.mushafPage = S().readingPage || 1; state.selAya = null; state.hitAya = null; location.hash = "#mushaf"; },
  "open-adhkar": el => { state.duaCatName = el.dataset.n; state.duaCat = null; location.hash = "#adhkar"; },
  "mp": el => { goMushaf((state.mushafPage||1) + +el.dataset.d); },
  "hifz-rev": el => { const k = el.dataset.k || state.day, r = revisionFor(k), all = r ? r.units.map(u => u.n) : [], on = revisionDone(k).length !== all.length; setRevisionDone(k, on ? all : []); if (on && all.length && typeof HayatiQuranAtlas === "object") cheerRevision(() => revisionDone(k).length === all.length); },
  "hifz-rev-unit": el => { const k = el.dataset.k || state.day, n = +el.dataset.n, done = revisionDone(k), on = !done.includes(n); if (on && typeof HayatiQuranAtlas === "object") HayatiQuranAtlas.UI.pop = n; setRevisionDone(k, on ? done.concat(n) : done.filter(x => x !== n)); if (on && typeof HayatiQuranAtlas === "object") cheerRevision(() => revisionDone(k).includes(n)); },
  "khatma-target-clear": () => saveSettings({khatmaTarget: null}),
  "aya-fav": () => { if (!state.selAya) return; const [s,a] = state.selAya, fav = (S().favAyahs||[]).slice(), i = fav.findIndex(f=>f[0]===s&&f[1]===a); if (i >= 0) fav.splice(i,1); else fav.push([s,a]); saveSettings({favAyahs: fav.slice(-500)}); },
  "fav-ayah-del": el => { const s = +el.dataset.s, a = +el.dataset.a; saveSettings({favAyahs: (S().favAyahs||[]).filter(f=>!(f[0]===s&&f[1]===a))}); },
  "tz": el => { const k = todayKey(), day = getDay(k), id = el.dataset.id; day.tasbih = day.tasbih || {}; day.tasbih[id] = Math.max(0, (day.tasbih[id]||0) + +el.dataset.d); saveDay(k, day); },
  "tz-del": el => { const id = el.dataset.id; if (!arm("tz/"+id)) return; state.armed = null; saveSettings({tasbih: tasbihList().filter(x=>x.id!==id)}); },
  "dua-ans": el => { saveSettings({myDuas: (S().myDuas||[]).map(d => d.id===el.dataset.id ? Object.assign({}, d, {ans: d.ans ? null : todayKey()}) : d)}); },
  "dua-del": el => { const id = el.dataset.id; if (!arm("dua/"+id)) return; state.armed = null; saveSettings({myDuas: (S().myDuas||[]).filter(d=>d.id!==id)}); },
  "contact-done": el => { const c = clone(state.contacts[el.dataset.id]); if (!c) return; const k = todayKey(); c.last = k; c.log = (c.log||[]).concat(k).slice(-200); put("contacts/"+el.dataset.id, c); toast(L(`تمام، اتسجّل تواصلك مع ${c.name}`, `Logged: you talked to ${c.name}`)); },
  "m-retry": () => { document.querySelectorAll(".mp-frame.err img").forEach(i => i.removeAttribute("src")); hydrateMushaf(); },
  "m-dl-all": async () => { if (state.allDl && !state.allDl.err && state.allDl.done < state.allDl.total) return;
    const todo = Array.from({length:604}, (_,i)=>i).filter(b => !MUSHAF.ready[b]); state.allDl = {done: 604 - todo.length, total: 604, err:false}; render();
    let i = 0; const worker = async () => { while (i < todo.length && !state.allDl.err){ const b = todo[i++]; try { await mushafBundle(b); state.allDl.done++; } catch(e){ state.allDl.err = true; } if (state.allDl.done % 8 === 0) scheduleRender(); } };
    await Promise.all([worker(), worker(), worker(), worker()]); render(); },
  "course-open": el => { state.openCourse = state.openCourse === el.dataset.id ? null : el.dataset.id; render(); },
  "course-lesson": el => { const c = clone(state.courses[el.dataset.id]); if (!c) return; const k = todayKey();
    c.done = (+c.done||0) + 1; c.log = (c.log||[]).concat(k).slice(-1000); c.lastAt = k; if ((c.status||"active") === "plan") c.status = "active";
    if (+c.total && c.done >= +c.total){ c.done = +c.total; c.status = "done"; toast(L(`ما شاء الله، خلصت «${c.title}» كاملة!`, `Masha'Allah, you finished "${c.title}"!`)); }
    put("courses/"+el.dataset.id, c); },
  "course-undo": el => { const c = clone(state.courses[el.dataset.id]); if (!c || !(+c.done)) return; c.done = +c.done - 1; const log = c.log||[]; log.pop(); c.log = log; c.lastAt = log[log.length-1] || null;
    if (c.status === "done" && (!+c.total || c.done < +c.total)) c.status = "active"; put("courses/"+el.dataset.id, c); },
  "import-merge": () => { applyImport("merge"); },
  "import-replace": () => { applyImport("replace"); },
  "import-undo": () => { undoImport(); },
  "undo-dismiss": () => { state.undo = null; render(); },
  "dl-corrupt": () => { try { const k = Object.keys(localStorage).filter(x => x.startsWith(BAD_PREFIX)).sort().pop(); if (k) downloadText("hayati-unreadable-data.txt", localStorage.getItem(k), "text/plain"); } catch(e){} },
  "import-no": () => { state.importData = null; render(); },
  "install": async () => { if (!installPrompt) return; installPrompt.prompt(); try { await installPrompt.userChoice; } catch(e){} installPrompt = null; render(); },
  "m-dl-juz": async () => {
    const j = juzOf(state.mushafPage || 1), bs = juzBundles(j);
    if (state.juzDl && state.juzDl.j === j && !state.juzDl.err && state.juzDl.done < state.juzDl.total) return;
    state.juzDl = {j, done:bs.filter(b=>MUSHAF.ready[b]).length, total:bs.length, err:false}; render();
    for (const b of bs){ if (MUSHAF.ready[b]) continue; try { await mushafBundle(b); state.juzDl.done++; } catch(e){ state.juzDl.err = true; break; } render(); }
    render();
  },
  "aya": el => { const s = +el.dataset.s, a = +el.dataset.a; state.selAya = state.selAya && state.selAya[0]===s && state.selAya[1]===a ? null : [s,a]; state.hitAya = null;
    /* a tapped ayah is the ayah the address names, so a copied address shares that one. replace, not push: a tap is not a
       navigation, and Back still walks the links the person followed */
    try { history.replaceState(null, "", state.mushafReview ? state.selAya ? `#mushaf/review/${s}/${a}` : `#mushaf/review/page/${state.mushafPage}` : state.selAya ? `#mushaf/${s}/${a}` : "#mushaf"); } catch (e){}
    render(); },
  "aya-hifz": () => { if (!state.selAya) return; const [s,a] = state.selAya; setHifz(s, a); toast(L(`تم: حفظت ${a} آية من سورة ${SURAH_AR[s-1]}`, `Saved: ${a} ayahs of ${SURAH_TR[s-1]} memorized`)); },
  "aya-copy": () => { if (!state.selAya || !DATA.quran) return; const [s,a] = state.selAya, txt = `${DATA.quran.s[s-1].a[a-1]} ﴿${toArDigits(a)}﴾ [${SURAH_AR[s-1]}: ${a}]`;
    try { navigator.clipboard.writeText(txt).then(()=>toast(L("تم نسخ الآية","Ayah copied")), ()=>toast(L("لم يتم النسخ","Couldn't copy"))); } catch(e){ toast(L("لم يتم النسخ","Couldn't copy")); } },
  "qsize": el => { QSIZE = clamp(QSIZE + +el.dataset.d, 18, 40); try { localStorage.setItem("hayati-qsize", QSIZE); } catch(e){} render(); },
  "m-mark-go": () => { goMushaf(S().readingPage || 1); },
  "m-mark": () => { saveSettings({readingPage: clamp(state.mushafPage||1,1,604)}); toast(L("تم نقل علامة الختمة","Bookmark moved")); },
  "m-read": el => { markPagesRead(clamp(+el.dataset.p || state.mushafPage || 1, 1, 604), +el.dataset.n || 1); },
  /* finishing a surah from today's list ticks it, adds its pages to today's revision, and returns to the list with the tick in view */
  "m-revise-surah": () => {
    syncLocal();
    const k = todayKey(), n = state.reviewSurah, r = revisionFor(k), u = r && r.units.find(x => x.n === n), done = revisionDone(k);
    if (!u) return;
    if (!done.includes(n)){
      const P = DATA.quran.s[n-1].p, pages = new Set();
      (u.parts && u.parts.length ? u.parts : [[1, u.m]]).forEach(([a, b]) => { for (let i = a; i <= b; i++) pages.add(P[i-1]); });
      HayatiQuranAtlas.UI.pop = n;
      setRevisionDone(k, done.concat(n), day => { day.quran = Object.assign({read:0,rev:0,newA:0}, day.quran||{}); day.quran.rev += pages.size; });
      cheerRevision(() => revisionDone(k).includes(n));
    }
    if (!HayatiQuranAtlas.UI.fold.revision) atlasFold("revision");
    addEventListener("hashchange", () => requestAnimationFrame(() => { const t = document.querySelector(`.atlas-due-tick[data-n="${n}"]`); if (t){ t.scrollIntoView({block:"center"}); t.focus({preventScroll:true}); } }), {once:true});
    location.hash = "#quran";
  },
  "m-revise": el => { markPagesReviewed(clamp(+el.dataset.p || state.mushafPage || 1, 1, 604), +el.dataset.n || 1); },
  /* the hint is worth showing once, not on every visit: it covers the page strip while it is up */
  "m-focus": () => { const on = !state.mFocus; setFocusMode(on); if (!on) return;
    let seen = false; try { seen = sessionStorage.getItem("hayati-focus-hint") === "1"; } catch (e) {}
    if (seen) return;
    try { sessionStorage.setItem("hayati-focus-hint", "1"); } catch (e) {}
    toast(L("وضع التركيز: اضغط Esc للخروج", "Focus mode: press Esc to leave")); },
  "m-mode": el => { state.mushafMode = el.dataset.v; try { localStorage.setItem("hayati-mmode", state.mushafMode); } catch(e){} render(); },
  "q-search-clear": () => { state.qSearchRes = null; state.qSearchPending = false; state.qSearch = ""; render(); },
  "q-go": el => { const s = +el.dataset.s, a = +el.dataset.a; goMushaf(DATA.quran.s[s-1].p[a-1], [s,a]); window.scrollTo(0,0); },
  "dua-open": el => { state.duaCat = +el.dataset.i; render(); window.scrollTo(0,0); },
  "dua-back": () => { state.duaCat = null; render(); },
  "dua-fav": () => { const c = DATA.adhkar.cats[state.duaCat].c, fav = (S().favDuas||[]).slice(), i = fav.indexOf(c); if (i>=0) fav.splice(i,1); else fav.push(c); saveSettings({favDuas:fav}); },
  "dua-reset": () => { const counts = dhikrCounts(), pre = state.duaCat + "-"; Object.keys(counts).forEach(k=>{ if (k.startsWith(pre)) delete counts[k]; }); saveDhikr(); render(); },
  "off-save": el => offlineSave([+el.dataset.ci]),
  "off-remove": el => offlineRemove(+el.dataset.ci),
  "off-save-quick": () => offlineSave(ADHKAR_QUICK.map(n=>DATA.adhkar.cats.findIndex(c=>c.c===n)).filter(i=>i>=0)),
  "off-save-all": () => { if (confirm(L("التحميل حوالي 193 ميجا. تكمل؟","This downloads about 193 MB. Continue?"))) offlineSave(DATA.adhkar.cats.map((c,i)=>i)); },
  "qr-play": el => qrPlay(el.dataset.pgs.split(",").map(Number)),
  "qr-stop": () => qrStop(),
  "qr-dl": el => qrDownload(el.dataset.pgs.split(",").map(Number)),
  "daily-sec": el => { state.dailySec = el.dataset.v; render(); },
  "daily-show": el => { state.dailyShow = +el.dataset.i; render(); },
  "daily-replay": el => { const ds = Object.assign({}, S().dailySeen || {}); delete ds[el.dataset.v]; saveSettings({dailySeen: ds}); }, /* 3.2: replay only when asked */
  "daily-say": el => { try { const u = new SpeechSynthesisUtterance(el.dataset.w); u.lang = "en-US"; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch(e){} },
  "dhikr-play": el => adhkarPlay(+el.dataset.ci, el.dataset.j == null ? null : +el.dataset.j),
  "listen-adhkar": el => { const i = DATA.adhkar ? DATA.adhkar.cats.findIndex(c => c.c === el.dataset.n) : -1; state.duaCatName = el.dataset.n; state.duaCat = null; location.hash = "#adhkar"; if (i >= 0) adhkarPlay(i, null); },
  "dhikr": el => { const counts = dhikrCounts(), k = el.dataset.k, max = +el.dataset.max || 1; counts[k] = (counts[k]||0) >= max ? 0 : (counts[k]||0) + 1; saveDhikr(); render(); },
  "adhkar-today": el => { const k = todayKey(), day = getDay(k); day.adhkar = day.adhkar||{}; day.adhkar[el.dataset.k] = !day.adhkar[el.dataset.k]; saveDay(k, day); },
  "lang": () => { LANG = LANG === "ar" ? "en" : "ar"; try { localStorage.setItem("hayati-lang", LANG); } catch(e){} applyLang(); if (state.mode === "db" || state.mode === "local") saveSettings({lang:LANG}); else render(); },
  "day": el => { const n = addDays(state.day, +el.dataset.d); if (n <= todayKey()){ state.day = n; state.openPrayer = null; render(); } },
  "day-today": () => { state.day = todayKey(); render(); },
  "goto-day": el => { state.day = el.dataset.k; render(); window.scrollTo(0,0); },
  "prayer-open": el => { state.openPrayer = state.openPrayer===el.dataset.p ? null : el.dataset.p; render(); },
  "prayer-set": el => { const k = state.day, day = getDay(k), pk = el.dataset.p, st = el.dataset.s, had = (day.prayers||{})[pk]; day.prayers = day.prayers||{};
    /* #81: tapping the status that is already recorded clears it. That is the only undo there is, so no delete control is
       shown anywhere; the state on the tile changing back is what tells the person it happened. */
    const undo = !!st && had === st;
    if (st && !undo) day.prayers[pk] = st; else delete day.prayers[pk]; state.openPrayer = null; saveDay(k, day);
 },
  "adhkar": el => { const k = state.day, day = getDay(k); day.adhkar = day.adhkar||{}; day.adhkar[el.dataset.k] = !day.adhkar[el.dataset.k]; saveDay(k, day); },
  "sunnah": el => { const k = state.day, day = getDay(k); day.sunnah = day.sunnah||{}; day.sunnah[el.dataset.k] = !day.sunnah[el.dataset.k]; if (!day.sunnah[el.dataset.k]) delete day.sunnah[el.dataset.k]; saveDay(k, day); },
  "hijri-off": el => saveSettings({hijriOffset: +el.dataset.v}),
  "look-set": el => { saveSettings({look: el.dataset.v}); applyTheme(state.settings); },
  "app-look": el => { const v = el.dataset.v; saveSettings({theme: v === "dark" || v === "light" ? v : null}); applyTheme(state.settings); },
  "prayer-pos": el => saveSettings({prayerPos: el.dataset.v === "bottom" ? "bottom" : "top"}),
  "chal-start": el => saveSettings({challenge:{id:el.dataset.id, start:todayKey(), done:[]}}),
  "chal-done": () => { const s = S(); if (!s.challenge) return; const t = todayKey(), had = (s.challenge.done||[]).includes(t);
    saveSettings({challenge:Object.assign({}, s.challenge, {done: had ? (s.challenge.done||[]).filter(x=>x!==t) : (s.challenge.done||[]).concat(t)})}); },
  "chal-cancel": () => { if (!arm("chal")) return; state.armed = null; saveSettings({challenge:null}); },
  "chal-finish": () => { const s = S(); if (!s.challenge) return; saveSettings({challenge:null, challengeLog:(s.challengeLog||[]).concat({id:s.challenge.id, end:todayKey()}).slice(-50)}); toast(L("ما شاء الله ✓","Masha'Allah ✓")); },
  "focus-done": el => { const w = el.dataset.w, r = clone(state.reviews[w]) || {week:w}, v = +el.dataset.v; if (r.focusResult === v) delete r.focusResult; else r.focusResult = v; put("reviews/"+w, r); },
  "reflect-n": el => { const k = state.day, day = getDay(k), f = el.dataset.f, v = +el.dataset.v; day.reflect = day.reflect||{}; if (day.reflect[f] === v) delete day.reflect[f]; else day.reflect[f] = v; saveDay(k, day); },
  "rv-week": el => { const n = addDays(state.reviewWeek || weekStart(todayKey()), +el.dataset.d); if (n <= weekStart(todayKey())){ state.reviewWeek = n; render(); window.scrollTo(0,0); } },
  "rv-now": () => { state.reviewWeek = null; render(); },
  "rv-open": el => { state.reviewWeek = el.dataset.w; render(); window.scrollTo(0,0); },
  "rv-rate": el => { const ws = state.reviewWeek || weekStart(todayKey()), r = clone(state.reviews[ws]) || {week:ws}, v = +el.dataset.v; if (r.rating === v) delete r.rating; else r.rating = v; put("reviews/"+ws, r); },
  "q-read": el => setQuran("read", +el.dataset.d),
  "q-rev": el => setQuran("rev", +el.dataset.d),
  "q-new": el => setQuran("newA", +el.dataset.d),
  "water": el => { const k = state.day, day = getDay(k), n = +el.dataset.n; day.water = day.water===n ? n-1 : n; saveDay(k, day); },
  "num-step": el => { const i = el.parentNode.querySelector("input"), st = +i.step || 1, d = +el.dataset.d;
    const lo = i.min === "" ? -Infinity : +i.min, hi = i.max === "" ? Infinity : +i.max, ph = parseFloat(i.placeholder);
    /* an empty field starts at its example value when it has one, otherwise at one step (or its minimum) */
    const v = i.value === "" ? (isNaN(ph) ? Math.max(lo, d > 0 ? st : 0) : ph) : +i.value + st * d;
    i.value = +clamp(v, lo, hi).toFixed(2); i.dispatchEvent(new Event("change", {bubbles: true})); },
  "sleep": el => { const k = state.day, day = getDay(k); day.sleep = clamp((day.sleep||0)+0.5*el.dataset.d,0,16); saveDay(k, day); },
  "rest": () => { const k = state.day, day = getDay(k); day.rest = !day.rest; saveDay(k, day); },
  "surah-open": el => {
    const n = +el.dataset.n;
    const resume = !!el.closest(".atlas-hero");
    if (resume){
      const juz = +el.dataset.j;
      state.hifzSearch = "";
      if (juz) HayatiQuranAtlas.selectJuz(juz, juz, true);
      else HayatiQuranAtlas.setFilter("all");
    }
    state.openSurah = resume || state.openSurah !== n ? n : null;
    render();
    if (resume) document.querySelector(`.atlas-detail[data-n="${n}"]`)?.focus();
    else if (!state.openSurah && el.closest(".atlas-detail")) document.querySelector(`.atlas-cell[data-n="${n}"]`)?.focus();
  },
  "hifz": el => withLiveAtlas(() => quranStep(+el.dataset.n, +el.dataset.d)),
  "hifz-add": el => withLiveAtlas(() => quranStep(+el.dataset.n, +el.dataset.d)),
  "hifz-set": el => {
    if (el.getAttribute("aria-disabled") === "true") return;
    const n = +el.dataset.n, v = +el.dataset.v;
    const full = HayatiQuran.surah(n).length && v === (AYAHS[n - 1] || 0);
    if (!full) return withLiveAtlas(() => setHifz(n, v));
    if (!quranWrite(mem => HayatiQuran.union(mem, HayatiQuran.surah(n)))) return;
    HayatiQuranAtlas.UI.logUndo = null;
    HayatiQuranAtlas.UI.bulkUndo = {kind: "surah", n, mem: quranMem()};
    render();
    document.getElementById("live").textContent = L("اتسجّلت السورة كاملة. تقدر تتراجع.", "Whole surah recorded. You can undo.");
  },
  "hifz-current": el => withLiveAtlas(() => { const n = +el.dataset.n; saveSettings({hifzCurrent: S().hifzCurrent===n ? null : n}); }),
  "atlas-log-next": el => {
    const n = +el.dataset.n, a = +el.dataset.a;
    if (!a || quranNext(n) !== a || !withLiveAtlas(() => quranStep(n, 1)) || quranNext(n) === a) return;
    HayatiQuranAtlas.UI.logUndo = { n, a, mem: quranMem() };
    finishAtlasAyahEdit(el, ".atlas-log-undo", L(`الآية ${nf(a)} اتحسبت من المحفوظ`, `Ayah ${nf(a)} added to your memorisation count`));
  },
  "atlas-undo-log": el => {
    const { logUndo: undo } = HayatiQuranAtlas.UI;
    if (!undo || undo.n !== +el.dataset.n || undo.a !== +el.dataset.a || undo.mem !== quranMem()) return;
    HayatiQuranAtlas.UI.logUndo = null;
    if (!withLiveAtlas(quranUndo) || quranNext(undo.n) !== undo.a) return;
    finishAtlasAyahEdit(el, ".atlas-log-next", L(`الآية ${nf(undo.a)} اتشالت من المحفوظ`, `Ayah ${nf(undo.a)} removed from your memorisation count`));
  },
  "atlas-juz-full": el => {
    const j = +el.dataset.j, unit = HayatiQuran.juz(j);
    if (!unit.length) return;
    const full = HayatiQuran.contains(quranMem(), unit);
    if (el.dataset.mode !== (full ? "remove" : "add")) return;
    const changed = quranWrite(mem => full ? HayatiQuran.subtract(mem, unit) : HayatiQuran.union(mem, unit));
    if (!changed) return;
    HayatiQuranAtlas.UI.logUndo = null;
    HayatiQuranAtlas.UI.bulkUndo = {kind: "juz", n: j, mem: quranMem()};
    render();
    document.getElementById("live").textContent = full ? L(`اتشال تسجيل الجزء ${nf(j)}. تقدر تتراجع.`, `Juz ${nf(j)} removed. You can undo.`) : L(`اتسجّل الجزء ${nf(j)} كاملًا. تقدر تتراجع.`, `Juz ${nf(j)} recorded in full. You can undo.`);
  },
  "atlas-undo-bulk": () => {
    const undo = HayatiQuranAtlas.UI.bulkUndo;
    if (!undo || undo.mem !== quranMem() || !quranUndo()) return;
    HayatiQuranAtlas.UI.bulkUndo = null;
    render();
    document.getElementById("live").textContent = L("اترجع آخر تعديل للحفظ.", "The last memorisation change was undone.");
  },
  /* the atlas keeps its own in-memory UI state: no new saved field, and the open juz and filter survive a re-render */
  "atlas-filter": el => { HayatiQuranAtlas.setFilter(el.dataset.f); render(); },
  "atlas-juz": el => { const m = hifzModel(); HayatiQuranAtlas.toggleJuz(+el.dataset.j, m && m.continueAt ? m.continueAt.juz : 1); render(); },
  "atlas-rest": () => { HayatiQuranAtlas.toggleRest(); render(); },
  "atlas-view": el => {
    const v = el.dataset.v;
    if (el.closest(".atlas-journey-links")){ HayatiQuranAtlas.UI.jump = v; el.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("is-on", b === el)); }
    if ((v === "schedule" || v === "reading") && !HayatiQuranAtlas.UI[v]){ HayatiQuranAtlas.toggleSection(v); render(); }
    else if (HayatiQuranAtlas.UI.fold[v] === false){ atlasFold(v); render(); }
    const section = document.getElementById(`atlas-${v}`);
    const target = section?.querySelector(".atlas-disclosure-head") || section;
    if (!target) return;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start"});
  },
  "atlas-disclosure": el => { HayatiQuranAtlas.toggleSection(el.dataset.v); render(); },
  "atlas-fold": el => { atlasFold(el.dataset.v); render(); },
  "atlas-chooser": () => { HayatiQuranAtlas.setChooser(); render(); },
  "atlas-juz-go": el => {
    const j = +el.dataset.j, m = hifzModel(), hasQuery = !!state.hifzSearch.trim();
    state.hifzSearch = "";
    HayatiQuranAtlas.setChooser(false);
    const open = HayatiQuranAtlas.selectJuz(j, m?.continueAt?.juz, hasQuery);
    render();
    const target = open.includes(j) ? `[data-act="atlas-juz"][data-j="${j}"]` : '[data-act="atlas-chooser"]';
    document.querySelector(target)?.focus();
  },
  "atlas-read": el => { saveSettings({ readingPage: clamp(S().readingPage + (+el.dataset.d || 0), 1, 604) }); },
  "atlas-mushaf": el => { const review = el.dataset.review === "true"; state.mushafReview = review; setReviewSurah(review ? +el.dataset.n : null); location.hash = `#mushaf/${review ? "review/" : ""}${+el.dataset.n}/${+el.dataset.a || 1}`; },
  "qsetup-juz": el => { const j = +el.dataset.j, list = state.quranSetup.juz; if (!HayatiQuran.juz(j).length) return;
    state.quranSetup.juz = list.includes(j) ? list.filter(x => x !== j) : list.concat(j).sort((a,b) => a-b); render(); },
  "qsetup-surah": () => { const n = +document.getElementById("qsetup-surah")?.value;
    if (!HayatiQuran.surah(n).length || state.quranSetup.surahs.includes(n)) return;
    state.quranSetup.surahs.push(n); state.quranSetup.surahs.sort((a,b) => a-b); render(); },
  "qsetup-part": () => { const n = +document.getElementById("qsetup-part-surah")?.value, a = +document.getElementById("qsetup-ayah")?.value;
    if (!Number.isInteger(a) || !HayatiQuran.range(n, 1, n, a).length) { toast(L("اختار رقم آية صحيح للسورة.", "Choose a valid ayah number for the surah.")); return; }
    state.quranSetup.partial = state.quranSetup.partial.filter(x => x.n !== n).concat({n,a}).sort((x,y) => x.n-y.n); render(); },
  "qsetup-remove": el => { const [kind, raw] = (el.dataset.key || "").split("-"), n = +raw, setup = state.quranSetup;
    if (kind === "juz") setup.juz = setup.juz.filter(x => x !== n);
    if (kind === "surah") setup.surahs = setup.surahs.filter(x => x !== n);
    if (kind === "part") setup.partial = setup.partial.filter(x => x.n !== n);
    render(); },
  "qsetup-save": () => { const setup = state.quranSetup;
    const picked = HayatiQuran.union(...setup.juz.map(HayatiQuran.juz), ...setup.surahs.map(HayatiQuran.surah), ...setup.partial.map(x => HayatiQuran.range(x.n, 1, x.n, x.a)));
    if (!picked.length) { toast(L("اختار جزءًا أو سورة أو آيات حفظتها أولًا.", "Select a juz, surah, or memorised ayahs first.")); return; }
    if (!quranWrite(mem => HayatiQuran.union(mem, picked))) return;
    saveSettings({revDays: setup.days}); state.quranSetupDismissed = true; render();
    const revision = document.getElementById("atlas-revision"); revision?.focus({preventScroll:true}); revision?.scrollIntoView({block:"start"}); },
  "qsetup-skip": () => { state.quranSetupDismissed = true; render(); },
  "wk-start": el => editWorkout(w => { w.name = el.dataset.v; }),
  "wk-name": el => editWorkout(w => { w.name = el.dataset.v; }),
  "wk-del": () => { if (!arm("wk")) return; const k = state.day, day = getDay(k); delete day.workout; state.armed = null; saveDay(k, day); },
  "ex-del": el => { const i = +el.dataset.i; if (!arm(`ex/${i}`)) return; state.armed = null; editWorkout(w => { w.ex.splice(i,1); }); },
  "set-add": el => editWorkout(w => { const e = w.ex[+el.dataset.i]; e.s = e.s||[]; const last = e.s[e.s.length-1]; e.s.push(last ? last.slice() : [0,10]); }),
  "set-del": el => editWorkout(w => { w.ex[+el.dataset.i].s.splice(+el.dataset.j,1); }),
  "ct-pick": () => { state.ctPick = !state.ctPick; render(); },
  "ct-add": el => { const r = REL_PICK.find(x => x[0] === el.dataset.r); if (!r) return;
    const base = L(r[1], r[2]), names = new Set(contactsArr().map(c => c.name)); let n = 1; while (names.has(n === 1 ? base : `${base} ${n}`)) n++;
    const name = n === 1 ? base : `${base} ${n}`; state.ctPick = false;
    put("contacts/"+uid(), {name, rel: r[3] || "family", every: 14, last:null, log:[], bday:"", created:Date.now()}); toast(L(`اتضاف ${name}`, `Added ${name}`)); },
  "ct-every": el => { const c = clone(state.contacts[el.dataset.id]); if (!c) return; c.every = +el.dataset.v; put("contacts/"+el.dataset.id, c); },
  "del": el => { const p = el.dataset.path; if (!arm(p)) return; state.armed = null; put(p, null); },
  "backup": async () => { try { const o = await buildBackup(), data = JSON.stringify(o);
      if (APP_MODE || !downloads){ downloadText(`hayati-backup-${todayKey()}.json`, data); toast(L(`تم تنزيل النسخة (${Object.keys(o.photos).length} صورة)`, `Backup downloaded (${Object.keys(o.photos).length} photos)`)); return; }
      await downloads.save({filename:`hayati-backup-${todayKey()}.json`, data}); } catch(e){ if (e && e.code !== "dismissed" && e.code !== "declined") toast(L("النسخة الاحتياطية ما اتحفظتش.","The backup wasn't saved.")); } },
};
/* the weather switch is a tap, not a change: a native select fires nothing when the same option is chosen again, so the
   consent to show the chip lives on its own button (see js/weather.js) */
Object.assign(ACT, {
  "weather-pick": () => { const on = !!(state.settings && state.settings.weatherCityPicked); saveSettings({weatherCityPicked: !on}); if (!on && typeof HayatiWeather !== "undefined") HayatiWeather.refresh(); render(); }
});

const CHANGE = {
  "pick-day": el => { const v = el.value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v <= todayKey() && v !== state.day){ state.day = v; state.openPrayer = null; render(); } },
  "sleep-at": el => { if (/^\d{2}:\d{2}$/.test(el.value)) saveSettings({sleepAt: el.value}); },
  /* #40: the lead time is a Today preference, and the card has to appear or go at once */
  "mh-lead": el => { const v = +el.value; if ([0, 30, 60, 90].includes(v)){ saveSettings({muhasabahLeadMins: v}); render(); } },
  "screen-floor": el => { const v = parseInt(el.value, 10); if (v) saveSettings({screenFloor: clamp(v, 30, 600)}); },
  "weight": el => { const k = state.day, day = getDay(k), v = parseFloat(el.value); if (isNaN(v)) delete day.weight; else day.weight = round1(clamp(v,20,300)); saveDay(k, day); },
  "wk-custom": el => editWorkout(w => { const v = el.value.trim().slice(0,40); const key = Object.keys(WORKOUTS).find(n=>n===v || WORKOUTS[n]===v); w.name = key || v; }),
  "wk-min": el => editWorkout(w => { const v = parseInt(el.value,10); if (isNaN(v)) delete w.min; else w.min = clamp(v,0,600); }),
  "set": el => editWorkout(w => { const v = parseFloat(el.value); w.ex[+el.dataset.i].s[+el.dataset.j][+el.dataset.f] = isNaN(v) ? 0 : clamp(v,0,2000); }),
  "su-goal": el => { const v = parseInt(el.value,10); if (!isNaN(v)) setQuranGoal(clamp(v,1,604)); },
  /* choosing a city never turns the weather on by itself: the switch in the weather row is the consent (see js/weather.js).
     Changing city while it is on does fetch the new city's reading. */
  "p-city": el => { if (PRAYER_CITIES.some(x => x[0] === el.value)){ saveSettings({prayer:Object.assign({}, state.settings.prayer, {city:el.value})}); if (typeof HayatiWeather !== "undefined" && state.settings.weatherCityPicked) HayatiWeather.refresh(); } render(); },
  "weather-cold": el => { const v = parseInt(el.value,10); if (v >= -20 && v <= 40) saveSettings({weatherCold: v}); render(); },
  "p-method": el => { if (PRAYER_METHODS[el.value]) saveSettings({prayer:Object.assign({}, state.settings.prayer, {method:el.value})}); render(); },
  "p-adj": el => { const k = el.dataset.k, v = Math.max(-30, Math.min(30, Math.round(Number(el.value) || 0))); const adj = Object.assign({}, (state.settings.prayer || {}).adj, {[k]: v}); saveSettings({prayer:Object.assign({}, state.settings.prayer, {adj})}); render(); },
  "p-asr": el => { if (el.value === "standard" || el.value === "hanafi") saveSettings({prayer:Object.assign({}, state.settings.prayer, {asr:el.value})}); render(); },
  "q-page": el => { const v = parseInt(el.value,10); if (!isNaN(v)) saveSettings({readingPage: clamp(v,1,604)}); },
  "q-goal": el => { const v = parseInt(el.value,10); if (!isNaN(v)) setQuranGoal(clamp(v,1,604)); },
  "gym-goal": el => { const v = parseInt(el.value,10); if (!isNaN(v)) saveSettings({gymGoal: clamp(v,1,14)}); },
  "prog-ex": el => { state.progEx = el.value; render(); },
  "qr-reciter": el => { if (!QR_RECITERS.some(r => r[0] === el.value)) return; qrStop(); QR_ID = el.value; try { localStorage.setItem("hayati-reciter", QR_ID); } catch(e){} render(); },
  "m-surah": el => { const n = +el.value; if (SURAH_START[n]) goMushaf(SURAH_START[n]); },
  "m-juz": el => { const p = +el.value; if (p) goMushaf(p); },
  "m-page": el => { const p = parseInt(el.value,10); if (p >= 1 && p <= 604) goMushaf(p); },
  "m-range": el => { const p = parseInt(el.value, 10); if (p >= 1 && p <= 604 && p !== state.mushafPage) goMushaf(p); },
  "reflect": el => { const k = state.day, day = getDay(k), f = el.dataset.f, v = el.value.trim().slice(0,2000); day.reflect = day.reflect||{}; if (v) day.reflect[f] = v; else delete day.reflect[f]; saveDay(k, day); },
  "course-field": el => { const c = clone(state.courses[el.dataset.id]); if (!c) return; const f = el.dataset.f; let v = el.value;
    if (f === "total" || f === "done" || f === "weekly"){ v = parseInt(v,10); v = isNaN(v) ? 0 : clamp(v, 0, f==="weekly"?50:5000); }
    else if (f === "title"){ v = v.trim().slice(0,150); if (!v) return; }
    else if (f === "notes") v = v.slice(0,5000);
    else if (f === "status"){ if (!COURSE_STATUS[v]) return; }
    else v = v.trim().slice(0, f==="url"?600:100);
    c[f] = v; if (f === "done" && +c.total && c.done > +c.total) c.done = +c.total; put("courses/"+el.dataset.id, c); },
  "rev-days": el => { const v = parseInt(el.value,10); if (!isNaN(v)) saveSettings({revDays: clamp(v,2,30)}); },
  "qsetup-days": el => { const n = +el.value; if ([2,3,5,7,10,14,30].includes(n)) state.quranSetup.days = n; },
  "qsetup-part-surah": el => { const n = +el.value, input = document.getElementById("qsetup-ayah"); if (input && AYAHS[n-1]) { input.max = AYAHS[n-1]; input.value = Math.min(+input.value || 1, AYAHS[n-1]); } },
  "ct-bday": el => { const c = clone(state.contacts[el.dataset.id]), v = el.value; if (!c) return; c.bday = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.slice(5) : ""; put("contacts/"+el.dataset.id, c); },
  "khatma-target": el => { const v = el.value; saveSettings({khatmaTarget: /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null}); },
  "import-file": el => { const f = el.files && el.files[0]; if (!f) return;
    const bad = () => toast(L("الملف ده مش نسخة احتياطية صالحة من «حياتي». ما اتغيرش حاجة.","That isn't a valid Hayati backup. Nothing was changed."));
    if (f.size > MAX_IMPORT_BYTES){ el.value = ""; bad(); return; }
    const r = new FileReader();
    r.onload = () => { try { const v = validateBackup(JSON.parse(r.result));
        if (!v.ok){ if (v.errors.includes("newer-version")) toast(L("النسخة دي من تطبيق أحدث. حدّث التطبيق الأول.","This backup is from a newer app version. Update the app first.")); else bad(); return; }
        state.importData = v; render(); window.scrollTo(0,0); } catch(e){ bad(); } };
    r.onerror = bad; r.readAsText(f); el.value = ""; },
};
const FORMS = {
  "why-add": f => { const t = f.t.value.trim().slice(0,200); if (!t) return; saveSettings({why: whyList().concat({id: "w" + Date.now().toString(36), t}).slice(-20)}); f.reset(); },
  "screen-add": f => { const h = parseInt(f.h.value, 10) || 0, m = parseInt(f.m.value, 10) || 0, mins = clamp(h * 60 + m, 0, 24 * 60); if (!h && !m) return;
    const t = todayKey(), k = f.day.value === "t" ? t : addDays(t, -1), day = getDay(k); day.screen = mins; saveDay(k, day);
    const s = S(), start = s.screenStart || t;
    if (!s.screenStart || diffDays(start, t) < 7){ const vals = Object.values(state.days).map(d => d.screen).filter(v => v != null); saveSettings({screenStart: start, screenBase: Math.round(vals.reduce((a,b) => a+b, 0) / vals.length)}); }
    f.reset(); toast(L(`اتسجّل: ${fmtMins(mins)}`, `Logged: ${fmtMins(mins)}`)); },
  "vid-add": f => { const v = ytId(f.url.value), t = f.t.value.trim().slice(0,120); if (!v){ toast(L("ده مش لينك يوتيوب. انسخ لينك المقطع من زرار «مشاركة».","That isn't a YouTube link. Copy the clip's link from \"Share\".")); return; }
    const mine = (S().videos || []).filter(x => x.v !== v); saveSettings({videos: mine.concat({v, t, at: todayKey()}).slice(-300)}); f.reset(); toast(L("اتضاف للفيد ✓","Added to the feed ✓")); },
  "grat-add": f => { const t = f.t.value.trim().slice(0,300); if (!t) return; const k = todayKey(), day = getDay(k); day.grat = (day.grat||[]).concat(t).slice(-30); saveDay(k, day); f.reset(); toast(L("الحمد لله ✓","Alhamdulillah ✓")); },
  "q-search": f => { const raw = f.q.value.trim(); state.qSearch = raw; if (!normAr(raw)) return;
    if (!DATA.quran){ state.qSearchPending = true; state.qSearchRes = null; need("quran"); render(); return; }
    runQuranSearch(raw); render(); },
  "course-add": f => { const title = f.title.value.trim(); if (!title) return;
    const total = parseInt(f.total.value,10), weekly = parseInt(f.weekly.value,10), url = f.url.value.trim();
    if (url && !safeUrl(url)){ toast(L("الرابط لازم يبدأ بـ https://","The link must start with https://")); return; }
    put("courses/"+uid(), {cat: f.dataset.cat === "work" ? "work" : "deen", title:title.slice(0,150), by:f.by.value.trim().slice(0,100), url:url.slice(0,600),
      total: isNaN(total) ? 0 : clamp(total,0,5000), done:0, weekly: isNaN(weekly) ? 0 : clamp(weekly,0,50), status: f.status.value === "plan" ? "plan" : "active", log:[], notes:"", created:Date.now()});
    f.reset(); },
  "tz-add": f => { const t = f.t.value.trim().slice(0,200), goal = clamp(parseInt(f.goal.value,10)||100, 1, 10000); if (!t) return; saveSettings({tasbih: tasbihList().concat({id:uid(), t, goal})}); f.reset(); },
  "dua-add": f => { const t = f.t.value.trim().slice(0,2000); if (!t) return; saveSettings({myDuas: (S().myDuas||[]).concat({id:uid(), t, who:f.who.value.trim().slice(0,100), at:Date.now(), ans:null}).slice(-300)}); f.reset(); },
  "ex-add": f => { const n = f.ex.value.trim().slice(0,60); if (!n) return; editWorkout(w => { w.ex.push({n, s:[[0,10]]}); }); f.reset(); },
};
document.addEventListener("click", e => { const el = e.target.closest("[data-act]"); if (!el || el.disabled) return; const fn = ACT[el.dataset.act]; if (fn){ e.preventDefault(); fn(el, e); } });
document.addEventListener("keydown", e => {
  if ((e.key==="Enter"||e.key===" ") && e.target.matches("[role=button][data-act]")){ e.preventDefault(); ACT[e.target.dataset.act]?.(e.target, e); return; }
});
/* the one entry point the rest of the app uses for a page turn */
function turnPage(dir){ MNav.go(dir); }
let lastSpread = window.innerWidth >= 900;
window.addEventListener("resize", () => { const sp = window.innerWidth >= 900; if (sp !== lastSpread){ lastSpread = sp; if (state.view === "mushaf") render(); } });
document.addEventListener("change", e => { const el = e.target.closest("[data-change]"); if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el, e); });
const typeTimers = {};
document.addEventListener("input", e => {
  if (e.target.dataset.input === "hifz-search"){ state.hifzSearch = e.target.value; render(); return; }
  if (e.target.dataset.input === "dua-search"){ state.duaSearch = e.target.value; render(); return; }
  const el = e.target; if (el.tagName === "TEXTAREA" && CHANGE[el.dataset.change]){ clearTimeout(typeTimers[el.id]); const id = el.id; typeTimers[id] = setTimeout(()=>{ const cur = document.getElementById(id); if (cur && CHANGE[cur.dataset.change]) CHANGE[cur.dataset.change](cur); }, 1200); }
});
document.addEventListener("submit", e => { const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault(); FORMS[f.dataset.form]?.(f); });
document.addEventListener("toggle", e => { if (e.target.id === "adh-details") state.adhOpen = e.target.open; if (e.target.id === "meta-details") state.metaOpen = e.target.open; if (e.target.id === "sun-details") state.sunOpen = e.target.open; if (e.target.id === "sunnah-details") state.sunnahOpen = e.target.open; if (e.target.id === "hijri-all") state.hijriAllOpen = e.target.open; if (e.target.id === "ex-settings") state.exSettingsOpen = e.target.open; if (e.target.id === "ex-filters") state.exFiltOpen = e.target.open; }, true);
window.addEventListener("hashchange", route);
document.addEventListener("click", e => { const t = e.target; if (t && t.classList && t.classList.contains("dpick-in") && window.matchMedia("(pointer:fine)").matches){ try { t.showPicker(); } catch(_){} } });
document.addEventListener("scroll", e => { if (e.target && e.target.id === "feed") feedScrolled(e.target); }, true);
/* stop a playing clip once its card is scrolled away, so it never keeps playing or restarts on the next render */
let feedStopT = 0;
function feedEl0(){ return document.querySelector("#main #feed"); }
function feedStopHidden(f, all){
  const d = state.feedDeck, fr = f.getBoundingClientRect();
  f.querySelectorAll(".fc-vid[data-i]").forEach(w => {
    const r = w.getBoundingClientRect(), vis = Math.min(r.bottom, fr.bottom) - Math.max(r.top, fr.top);
    if (!all && vis > r.height * .3) return;
    const c = d && d.cards[+w.dataset.i]; if (!c) return;
    c.play = false;
    w.outerHTML = `<button class="fc-vid fc-poster" data-act="feed-play" data-i="${w.dataset.i}" aria-label="${L("شغّل المقطع","Play the clip")}"><img src="https://i.ytimg.com/vi/${c.v}/hqdefault.jpg" alt="" loading="lazy"><span class="fc-play">▶</span></button>`;
  });
}
document.addEventListener("scroll", e => { if (e.target && e.target.id === "feed"){ const f = e.target; clearTimeout(feedStopT); feedStopT = setTimeout(() => feedStopHidden(f), 50); } }, true);
window.addEventListener("resize", setHeaderVar);
setInterval(tick, 20000);
let lastToday = todayKey();
function rollDay(){ const t = todayKey(); if (t !== lastToday){ if (state.day === lastToday) state.day = t; lastToday = t; render(); } }
setInterval(rollDay, 60000);
document.addEventListener("visibilitychange", () => { if (document.hidden){ const fe = feedEl0(); if (fe) feedStopHidden(fe, true); if (state.feedDeck) state.feedDeck.cards.forEach(c => { c.play = false; }); } if (!document.hidden){ rollDay(); render(); } });
let installPrompt = null;
if (APP_MODE){
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; scheduleRender(); });
  if ("serviceWorker" in navigator){
    // when a newer version takes over, reload once so the new page shows right away (not on first install)
    const hadCtrl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadCtrl && !reloaded){ reloaded = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}).then(r => r.update()).catch(()=>{});
    /* the big data files and Explore content are saved after the worker is active, never during its installation (3.2) */
    const warmCache = () => navigator.serviceWorker.ready.then(reg => { const w = navigator.serviceWorker.controller || reg.active; if (w) w.postMessage({type: "hayati-warm"}); }).catch(()=>{});
    const later = () => (window.requestIdleCallback ? requestIdleCallback(warmCache, {timeout: 6000}) : setTimeout(warmCache, 3000));
    if (document.readyState === "complete") later(); else window.addEventListener("load", later, {once: true});
    navigator.serviceWorker.addEventListener("controllerchange", () => setTimeout(warmCache, 500));
  }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch(e){}
  if (window.caches) caches.open(MUSHAF_CACHE_NAME).then(c => c.keys()).then(keys => { keys.forEach(k => { const m = /page(\d{3})\.png/.exec(k.url); if (m) MUSHAF.ready[+m[1] - 1] = true; }); scheduleRender(); }).catch(()=>{});
                                }
