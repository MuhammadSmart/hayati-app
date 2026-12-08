/* The prototype harness: state in the URL, a prototype-only control bar, the Hayati shell, and a small render loop.
   Concepts register with CONCEPTS.register(id, {name, render(screen, model, ui), act(name, el, ev, ui)}). */
(function(root){
  "use strict";
  const K = root.K, QJ = root.QJ;
  const SCREENS = [
    ["wird", "وردي: الرئيسية", "Daily home"], ["complete", "رسالة الإتمام", "Completion message"], ["heroes", "زاد: أشكال البطاقة (معرض)", "Zad hero variants (gallery)"],
    ["confirm", "تأكيد اللي اتعمل", "Confirm sheet"], ["hifz", "محفوظي", "Memorization"], ["plans", "خطتي", "Plans"], ["builder", "خطة جديدة", "Plan builder"],
    ["preview", "معاينة الخطة", "Plan preview"], ["mushaf", "المصحف: جلسة مركزة", "Mushaf: focused session"], ["guided", "الحفظ الموجّه", "Guided memorization"],
    ["recite", "التسميع الذاتي", "Self-recitation"], ["notebook", "دفتر المقاطع الصعبة", "Difficult passages"], ["journey", "رحلتي", "Journey"], ["zad", "مكتبة زاد الحافظ", "Zad library"]
  ];
  const WIDTHS = ["fluid", "320", "360", "390", "430", "768", "1024", "1440"];
  const DEF = {c: "A", s: "wird", f: "multi", t: "light", l: "ar", w: "fluid", bar: "1", m: "full"};
  const UI = {state: Object.assign({}, DEF), local: {}, models: {}, chromeOn: true};
  const CONCEPTS = {list: {}, register(id, def){ this.list[id] = def; }};

  function readURL(){ const q = new URLSearchParams(location.search); const s = Object.assign({}, DEF); Object.keys(DEF).forEach(k => { if (q.get(k)) s[k] = q.get(k); }); return s; }
  function writeURL(push){ const q = new URLSearchParams(); Object.keys(DEF).forEach(k => { if (UI.state[k] !== DEF[k]) q.set(k, UI.state[k]); });
    const u = location.pathname + (q.toString() ? "?" + q : ""); history[push ? "pushState" : "replaceState"]({s: UI.state, local: UI.local}, "", u); }

  UI.model = () => { const f = UI.state.f; return UI.models[f] || (UI.models[f] = QJ.model(f)); };
  UI.concept = () => CONCEPTS.list[UI.state.c] || CONCEPTS.list.A;
  /* navigation inside a concept: a new screen is a history entry, so the browser's Back works */
  UI.go = (screen, local) => { UI.state.s = screen; UI.local = Object.assign({}, local || {}); UI.chromeOn = true; writeURL(true); render(true); };
  UI.set = patch => { Object.assign(UI.local, patch); render(false); };
  UI.announce = msg => { const el = document.getElementById("live"); el.textContent = ""; setTimeout(() => { el.textContent = msg; }, 30); };
  UI.chrome = on => { UI.chromeOn = on; render(false); };

  /* ---------- the prototype bar: clearly not the app ---------- */
  function bar(){
    const s = UI.state, opt = (v, cur, label) => `<option value="${v}"${v === cur ? " selected" : ""}>${K.esc(label)}</option>`;
    const sel = (k, label, opts) => `<label class="pb-f"><span>${label}</span><select data-pb="${k}">${opts}</select></label>`;
    return `<div class="pb-in"><strong class="pb-tag">PROTOTYPE · ${K.L("نموذج تصميم، مش جزء من التطبيق", "design prototype, not part of the app")}</strong>` +
      sel("c", "Concept", Object.entries(CONCEPTS.list).map(([id, c]) => opt(id, s.c, id + " · " + c.name.en)).join("")) +
      sel("s", "Screen", SCREENS.map(([id, ar, en]) => opt(id, s.s, s.l === "en" ? en : ar)).join("")) +
      sel("f", "Fixture", Object.entries(QJ.SCENARIOS).map(([id, x]) => opt(id, s.f, s.l === "en" ? x.en : x.ar)).join("")) +
      sel("t", "Theme", opt("light", s.t, "Light") + opt("dark", s.t, "Dark")) +
      sel("l", "Lang", opt("ar", s.l, "العربية") + opt("en", s.l, "English")) +
      sel("w", "Width", WIDTHS.map(w => opt(w, s.w, w === "fluid" ? "Fluid" : w + " px")).join("")) +
      sel("m", "Motivation", opt("full", s.m, "Full") + opt("reduced", s.m, "Reduced") + opt("hidden", s.m, "Hidden")) +
      `<button class="pb-x" data-pb-hide type="button">Hide bar</button></div>`;
  }

  /* ---------- the Hayati shell (as in index.html: brand, bottom nav under 1100 px, side nav above) ---------- */
  function shell(inner){
    const nav = [["home", "اليوم", "Today"], ["compass", "استكشف", "Explore"], ["plus", "تسجيل", "Record"], ["drop", "العبادات", "Worship"], ["user", "حياتي", "My Life"]];
    const items = nav.map(([i, ar, en], k) => `<a href="#" class="qs-nav-i${k === 3 ? " on" : ""}${k === 2 ? " rec" : ""}"${k === 3 ? ' aria-current="page"' : ""} data-noop>${K.icon(i)}<span>${K.L(ar, en)}</span></a>`).join("");
    if (!UI.chromeOn) return `<div class="qs qs-bare"><main id="qmain" class="qs-main">${inner}</main></div>`;
    return `<div class="qs"><header class="qs-top"><span class="qs-brand">${K.L("حياتي", "Hayati")}</span><button class="langbtn" data-noop type="button">${K.L("English", "العربية")}</button></header>` +
      `<nav class="qs-side" aria-label="${K.L("التنقل الرئيسي", "Main navigation")}">${items}</nav>` +
      `<main id="qmain" class="qs-main">${inner}</main>` +
      `<nav class="qs-bnav" aria-label="${K.L("التنقل الرئيسي", "Main navigation")}">${items}</nav></div>`;
  }

  function focusKey(el){ if (!el || el === document.body) return null; const a = el.getAttribute && (el.getAttribute("data-act") || el.getAttribute("data-go")); return a ? [a, el.getAttribute("data-k") || ""] : el.id ? ["#", el.id] : null; }
  function render(newScreen){
    const s = UI.state, html = document.documentElement, fk = newScreen ? null : focusKey(document.activeElement);
    html.lang = s.l; html.dir = s.l === "en" ? "ltr" : "rtl"; html.dataset.theme = s.t; K.lang = s.l;
    document.getElementById("protobar").innerHTML = s.bar === "0" ? "" : bar();
    document.getElementById("protobar").hidden = s.bar === "0";
    const frame = document.getElementById("frame"); frame.style.width = s.w === "fluid" ? "" : s.w + "px"; frame.classList.toggle("fixed", s.w !== "fluid");
    const app = document.getElementById("app"), c = UI.concept();
    app.dataset.concept = s.c; app.dataset.screen = s.s; app.dataset.motiv = s.m;
    let inner;
    try { inner = c.render(s.s, UI.model(), UI); } catch (e){ console.error(e); inner = `<pre class="qj-err">${K.esc(e.stack || e)}</pre>`; }
    app.innerHTML = shell(inner);
    document.title = `${s.c} · ${s.s} · Quran Journey C prototype`;
    if (c.after) try { c.after(app, UI.model(), UI); } catch (e){ console.error(e); }
    if (fk){ const t = fk[0] === "#" ? document.getElementById(fk[1]) : app.querySelector(`[data-act="${fk[0]}"][data-k="${fk[1]}"], [data-go="${fk[0]}"][data-k="${fk[1]}"]`) || app.querySelector(`[data-act="${fk[0]}"], [data-go="${fk[0]}"]`); if (t) t.focus({preventScroll: true}); }
    else if (newScreen){ const h = app.querySelector("h1, [data-autofocus]"); if (h){ h.setAttribute("tabindex", "-1"); h.focus({preventScroll: true}); } window.scrollTo(0, 0); }
    document.body.dataset.ready = "1";
  }
  UI.render = () => render(false);

  UI.boot = async () => {
    UI.state = readURL();
    document.addEventListener("change", e => { const k = e.target.getAttribute("data-pb"); if (!k) return;
      UI.state[k] = e.target.value; if (k === "c" || k === "f" || k === "s") UI.local = {}; UI.chromeOn = true; writeURL(k === "s"); render(k === "s" || k === "c"); });
    document.addEventListener("click", e => {
      if (e.target.closest("[data-pb-hide]")){ UI.state.bar = "0"; writeURL(false); render(false); return; }
      if (e.target.closest("[data-noop]")){ e.preventDefault(); return; }
      const g = e.target.closest("[data-go]"); if (g){ e.preventDefault(); UI.go(g.getAttribute("data-go"), g.dataset.local ? JSON.parse(g.dataset.local) : null); return; }
      const a = e.target.closest("[data-act]"); if (a){ const c = UI.concept(); if (c.act){ e.preventDefault(); c.act(a.getAttribute("data-act"), a, e, UI); } }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !UI.chromeOn){ UI.chrome(true); UI.announce(K.L("رجعت أدوات التطبيق", "App controls are back")); return; }
      const c = UI.concept(); if (c.key) c.key(e, UI);
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === "p"){ UI.state.bar = UI.state.bar === "0" ? "1" : "0"; writeURL(false); render(false); }
    });
    window.addEventListener("popstate", e => { if (e.state && e.state.s){ UI.state = Object.assign({}, DEF, e.state.s); UI.local = e.state.local || {}; } else { UI.state = readURL(); UI.local = {}; } UI.chromeOn = true; render(true); });
    try {
      const [q, h] = await Promise.all([fetch("../../../quran.json").then(r => r.json()), fetch("../../../hadith.json").then(r => r.json()).catch(() => null)]);
      root.QDATA = q; root.HDATA = h; root.QLEN = q.s.flatMap(x => x.a.map(t => t.length));
    } catch (e){ console.warn("quran.json not loaded; scripture panels will say so", e); }
    writeURL(false); render(true);
  };
  root.UI = UI; root.CONCEPTS = CONCEPTS; root.SCREENS = SCREENS;
})(window);
