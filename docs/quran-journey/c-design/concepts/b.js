/* Concept B: Quran Journey Map | خريطة الرحلة. Prototype code for docs/quran-journey/c-design; the app never loads it.
   The organizing object is the person's place in the whole Quran. One map language (30 juz in reading order) carries declared
   memorization (the inventory), today's sessions pinned at their exact first unfinished ayah, the khatma bookmark, plan material,
   revision laps and difficult passages. Every number on screen comes from the model (proto/data.js) or from a direct engine call
   (HayatiQuran, HayatiPlan); the drawing code only places what those return. Scripture only through K.ayahs, hadith only
   through K.hadith. */
(function(root){
  "use strict";
  const Q = root.HayatiQuran, P = root.HayatiPlan;
  const L = (a, e) => K.L(a, e), esc = K.esc, N = v => K.n(v);

  /* ---------- words and numbers ---------- */
  const W = {
    ayah: {one: "آية واحدة", two: "آيتين", few: "آيات", many: "آية", en1: "ayah", enN: "ayahs"},
    page: {one: "صفحة واحدة", two: "صفحتين", few: "صفحات", many: "صفحة", en1: "page", enN: "pages"},
    juz: {one: "جزء واحد", two: "جزأين", few: "أجزاء", many: "جزء", en1: "juz", enN: "juz"},
    hizb: {one: "حزب واحد", two: "حزبين", few: "أحزاب", many: "حزب", en1: "hizb", enN: "hizb"},
    rub: {one: "ربع واحد", two: "ربعين", few: "أرباع", many: "ربع", en1: "quarter", enN: "quarters"},
    surah: {one: "سورة واحدة", two: "سورتين", few: "سور", many: "سورة", en1: "surah", enN: "surahs"},
    cut: {one: "حزب واحد من الأحزاب السبعة", two: "حزبين من السبعة", few: "أحزاب من السبعة", many: "حزب من السبعة", en1: "weekly portion", enN: "weekly portions"},
    day: {one: "يوم واحد", two: "يومين", few: "أيام", many: "يوم", en1: "day", enN: "days"},
    session: {one: "جلسة واحدة", two: "جلستين", few: "جلسات", many: "جلسة", en1: "session", enN: "sessions"},
    item: {one: "مقطع واحد", two: "مقطعين", few: "مقاطع", many: "مقطع", en1: "passage", enN: "passages"},
    cycle: {one: "دورة واحدة", two: "دورتين", few: "دورات", many: "دورة", en1: "cycle", enN: "cycles"}
  };
  /* Arabic number agreement (1, 2, 3 to 10, 11 and up); a non-integer takes the singular, as in «2.5 صفحة» */
  function pl(n, w){
    if (K.lang === "en") return `${N(n)} ${n === 1 ? w.en1 : w.enN}`;
    if (!Number.isInteger(n)) return `${N(n)} ${w.many}`;
    if (n === 1) return w.one; if (n === 2) return w.two;
    return `${N(n)} ${n >= 3 && n <= 10 ? w.few : w.many}`;
  }
  const pct = v => `${Math.round(Math.max(0, Math.min(1, v)) * 10000) / 100}%`;
  const SUNDAY = "2026-12-06"; /* any Sunday, to name weekdays through K.day */
  const dayName = (w, long) => K.day(P.addDays(SUNDAY, w), {weekday: long ? "long" : "short"});
  const dshort = d => K.day(d, {day: "numeric", month: "short"});
  const dlong = d => K.day(d, {weekday: "long", day: "numeric", month: "long"});
  function rel(d, m){ const k = P.between(m.TODAY, d);
    return k === 0 ? L("النهارده", "today") : k === 1 ? L("بكرة", "tomorrow") : k === -1 ? L("امبارح", "yesterday") : dlong(d); }
  const gStart = set => { const s = Q.normalize(set); return s.length ? s[0][0] : 0; };
  const gEnd = set => { const s = Q.normalize(set); return s.length ? s[s.length - 1][1] : 0; };
  const sur = s => K.surah(s);
  const at = g => { const x = Q.sa(g); return `${sur(x[0])} ${x[1]}`; };
  const psg = (set, cls) => K.passage(set, cls);
  const attr = (k, v) => (v === undefined || v === null || v === false ? "" : ` ${k}="${esc(v === true ? k : v)}"`);
  const act = (a, k) => ` data-act="${a}"${k !== undefined ? ` data-k="${esc(k)}"` : ""}`;
  const go = (s, local, k) => ` data-go="${s}"${local ? ` data-local="${esc(JSON.stringify(local))}"` : ""}${k !== undefined ? ` data-k="${esc(k)}"` : ""}`;
  const TONE = {sabaq: "new", sabqi: "link", manzil: "rev", read: "read"};
  const title = (m, p) => p ? (m.titles[p.id] ? L(m.titles[p.id].ar, m.titles[p.id].en) : p.title || K.track(p.track)) : "";
  const unitWord = u => ({ayah: W.ayah, page: W.page, rub: W.rub, hizb: W.hizb, juz: W.juz, surah: W.surah, cut: W.cut})[u] || W.ayah;
  const amountLabel = (unit, amount) => L(`${pl(amount, unitWord(unit))} يوميًا`, `${pl(amount, unitWord(unit))} a day`);
  function daysLabel(days){
    if (days.length === 7) return L("كل يوم", "every day");
    if (days.length === 6){ const off = [0, 1, 2, 3, 4, 5, 6].find(d => !days.includes(d)); return L(`كل يوم ما عدا ${dayName(off, true)}`, `every day except ${dayName(off, true)}`); }
    return days.map(d => dayName(d)).join(L("، ", ", "));
  }
  const motiv = ui => ui.local.motiv || ui.state.m || "full";
  /* an arrow that points forward or backward in the reading direction */
  const arw = (dir, size) => K.icon((dir === "f") === (K.lang === "en") ? "chev" : "back", null, size);
  /* options and switches are real buttons (role radio / switch / checkbox), so every target is at least 44 px */
  const opt = (a, v, cur, label, rove) => `<button type="button" class="qb-opt" role="radio" aria-checked="${cur === v}"${act(a, v)} data-rove="${rove || a}" tabindex="${cur === v ? 0 : -1}"><span class="qb-optm" aria-hidden="true"></span><span>${label}</span></button>`;
  const sw = (a, on, label) => `<button type="button" class="qb-sw2" role="switch" aria-checked="${!!on}"${act(a, on ? "0" : "1")}><span class="qb-swt" aria-hidden="true"></span><span>${label}</span></button>`;
  const chk = (a, k, on, label) => `<button type="button" class="qb-sw2 qb-chk" role="checkbox" aria-checked="${!!on}"${act(a, k)}><span class="qb-chkm" aria-hidden="true">${on ? K.icon("check", null, 14) : ""}</span><span>${label}</span></button>`;

  /* ---------- the geometry of the map: 30 juz, each from its own first to last ayah (HayatiQuran.juz) ---------- */
  const JZ = Array.from({length: 30}, (_, i) => { const r = Q.juz(i + 1)[0]; return {n: i + 1, a: r[0], b: r[1], t: r[1] - r[0] + 1}; });
  const juzOf = g => Q.unitOf(g).juz;
  /* x position (0..100) of ayah g in a row of juz r0..r1; end = the far edge of the ayah */
  function xIn(g, r0, r1, end){ if (!g) return null; const j = juzOf(g); if (j < r0 || j > r1) return null; const z = JZ[j - 1];
    return ((j - r0) + (g - z.a + (end ? 1 : 0)) / z.t) / (r1 - r0 + 1) * 100; }
  /* labels and pins never overlap: each keeps a minimum gap, clusters stay centred on their true positions */
  function spread(xs, min){
    let cl = xs.map((x, i) => ({sum: x, n: 1, first: i}));
    const start = c => Math.max(min / 2, Math.min(100 - min / 2 - (c.n - 1) * min, c.sum / c.n - (c.n - 1) * min / 2));
    for (let changed = true, guard = 0; changed && guard < 50; guard++){ changed = false;
      for (let i = 0; i + 1 < cl.length; i++){ const a = cl[i], b = cl[i + 1];
        if (start(a) + a.n * min > start(b) + 0.01){ cl.splice(i, 2, {sum: a.sum + b.sum, n: a.n + b.n, first: a.first}); changed = true; break; } } }
    const out = []; cl.forEach(c => { const s = start(c); for (let k = 0; k < c.n; k++) out.push(s + k * min); });
    return out;
  }
  /* the inventory a screen works with (محفوظي keeps its own edits in ui.local.inv) */
  function juzData(m, inv){
    const cov = inv === m.inv ? m.juz : Q.coverage(inv, "juz");
    return cov.map(c => { const z = JZ[c.n - 1], surahs = [];
      for (let s = Q.sa(z.a)[0]; s <= Q.sa(z.b)[0]; s++){ const part = Q.intersect([[z.a, z.b]], Q.surah(s)), have = Q.intersect(part, inv);
        surahs.push({s, part, total: Q.count(part), have: Q.count(have), set: have, whole: Q.count(part) === Q.AYAHS[s - 1]}); }
      return {n: c.n, total: c.total, have: c.have, state: c.state, surahs}; });
  }
  const STATE = {full: {ar: "محفوظ كامل", en: "Fully declared", i: "check"}, partial: {ar: "جزئي", en: "Partly declared", i: "half"}, none: {ar: "مش مسجّل", en: "Not recorded", i: "dot"}};
  const stLabel = s => L(STATE[s].ar, STATE[s].en);
  const glyph = s => s === "full" ? '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : s === "partial" ? '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 1.7a4.3 4.3 0 0 1 0 8.6z" fill="currentColor"/></svg>'
    : '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  /* the rub' al-hizb mark of the printed Mushaf is an 8-point star: the one place the star means something on a map */
  const star = (lbl) => K.icon("star8", lbl, 14);

  /* ---------- shell: the Quran area's own sub-navigation and heading ---------- */
  function nav(screen){
    const cur = K.destOf(screen);
    return `<nav class="qb-nav" aria-label="${esc(L("أقسام القرآن", "Quran sections"))}"><ul>` + K.DEST.map(d =>
      `<li><a href="${d.route}"${go(d.id, null, "nav-" + d.id)}${cur === d.id ? ' aria-current="page"' : ""}>${esc(L(d.ar, d.en))}</a></li>`).join("") + `</ul></nav>`;
  }
  function head(h, sub, extra){
    return `<header class="qb-head"><div class="qb-head-t"><h1>${h}</h1>${sub ? `<p class="qb-sub">${sub}</p>` : ""}</div>${extra || ""}</header>`;
  }
  const dateLine = m => `${esc(K.day(m.TODAY))} <span aria-hidden="true">·</span> ${esc(K.hijri(m.TODAY))}`;
  const frame = (screen, inner, cls) => `<div class="qb qb-s-${screen}${cls ? " " + cls : ""}">${nav(screen)}${inner}</div>`;
  const h2 = (id, text, extra) => `<h2 class="qb-h2" id="${id}">${text}${extra ? `<span class="qb-h2-x">${extra}</span>` : ""}</h2>`;

  /* ---------- the map: a strip of 30 juz on phones, a board of two rows of 15 from 768 px ---------- */
  /* items: [{id, g (pin position), ranges, done (set), tone, key, state: "sel"|"done"|"ghost"|"paused"|"mark", shape: "disc"|"ribbon"|"tag", label}] */
  function placeMap(inv, o){
    const opt = o || {}, items = opt.items || [], cov = Q.coverage(inv, "juz");
    const variant = (v, rows, gap) => `<div class="qb-mapv qb-mapv-${v}">${rows.map(r => mapRow(inv, cov, r, items, gap, v, opt)).join("")}</div>`;
    const cap = opt.cap ? `<div class="qb-mapcap"><span>${opt.cap}</span>${opt.capx ? `<span>${opt.capx}</span>` : ""}</div>` : "";
    return `<div class="qb-map${opt.cls ? " " + opt.cls : ""}">${cap}${variant("ph", [[1, 30]], 15.5)}${variant("wd", [[1, 30]], 6.2)}${opt.legend === false ? (opt.table === false ? "" : mapTable(inv, cov, items, opt)) : legend(opt, opt.table === false ? "" : mapTable(inv, cov, items, opt))}</div>`;
  }
  function mapRow(inv, cov, r, items, gap, v, opt){
    const [r0, r1] = r, n = r1 - r0 + 1, rtl = K.lang !== "en";
    const ps = items.filter(it => it.g && xIn(it.g, r0, r1) !== null).map(it => ({it, x: xIn(it.g, r0, r1)})).sort((a, b) => a.x - b.x);
    const xs = spread(ps.map(q => q.x), gap), phys = x => (rtl ? 100 - x : x);
    const lines = ps.map((q, i) => `<path d="M${phys(xs[i]).toFixed(2)} 0 L${phys(q.x).toFixed(2)} 22 L${phys(q.x).toFixed(2)} 52" class="qb-lead t-${q.it.tone}${q.it.state === "sel" ? " on" : ""}"/>`).join("");
    const pins = ps.map((q, i) => pinBtn(q.it, xs[i], v, opt)).join("");
    const cells = [];
    for (let j = r0; j <= r1; j++){ const z = JZ[j - 1], st = cov[j - 1].state, rec = opt.recency && opt.recency[j];
      const fills = opt.recencyOn ? "" : Q.intersect([[z.a, z.b]], inv).map(([a, b]) => `<i style="inset-inline-start:${pct((a - z.a) / z.t)};width:${pct((b - a + 1) / z.t)}"></i>`).join("");
      cells.push(`<span class="qb-c s-${st}${opt.recencyOn ? " rv-" + (rec || "none") : ""}">${fills}</span>`); }
    /* the selected item's extent, under the strip: what is confirmed, and what is open */
    const sel = items.find(it => it.state === "sel" && it.ranges) || (opt.mat ? {ranges: opt.mat, done: opt.mat, tone: opt.matTone || "rev"} : null);
    let spans = "";
    if (sel){ const lo = JZ[r0 - 1].a, hi = JZ[r1 - 1].b, part = Q.intersect(sel.ranges, [[lo, hi]]), dn = Q.intersect(sel.done || [], part);
      const bar = (set, cls) => Q.normalize(set).map(([a, b]) => { const x1 = xIn(a, r0, r1), x2 = xIn(b, r0, r1, true); return `<i class="${cls}" style="inset-inline-start:${pct(x1 / 100)};width:max(3px,${pct((x2 - x1) / 100)})"></i>`; }).join("");
      spans = `<span class="qb-span t-${sel.tone}">${bar(Q.subtract(part, dn), "o")}${bar(dn, "d")}</span>`; }
    const nums = (v === "ph" ? [1, 5, 10, 15, 20, 25, 30] : Array.from({length: n}, (_, k) => r0 + k)).filter(j => j >= r0 && j <= r1)
      .map(j => `<span style="inset-inline-start:${pct((j - r0 + 0.5) / n)}">${j}</span>`).join("");
    return `<div class="qb-row">` +
      `<div class="qb-pins"${pins ? ` role="group" aria-label="${esc(opt.pinsLabel || L("على الخريطة", "On the map"))}"` : ""}>${pins}</div>` +
      `<svg class="qb-leads" viewBox="0 0 100 52" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>` +
      `<div class="qb-cells" aria-hidden="true">${cells.join("")}</div>` +
      `<div class="qb-under" aria-hidden="true">${spans}<span class="qb-nums">${nums}</span></div></div>`;
  }
  function pinBtn(it, x, v, opt){
    const inner = it.shape === "ribbon" ? `<span class="qb-rib">${K.icon("bookmark")}</span>`
      : it.shape === "tag" ? `<span class="qb-disc qb-tagd">${tagGlyph(it.tag)}</span>`
      : `<span class="qb-disc">${it.state === "done" ? K.icon("check", null, 14) : it.state === "paused" ? K.icon("pause", null, 14) : esc(it.key === undefined || it.key === null ? "" : it.key)}</span>`;
    const pressed = opt.selectable === false ? "" : ` aria-pressed="${it.state === "sel" ? "true" : "false"}"`;
    return `<button type="button" class="qb-pin t-${it.tone} p-${it.state || "plain"} g-${it.type || "x"}" style="inset-inline-start:${pct(x / 100)}"${act(opt.pinAct || "pin", v + ":" + it.id)} data-rove="pins-${v}" tabindex="${it.state === "sel" || (!opt.anySel && it.first) ? 0 : -1}"${pressed} aria-label="${esc(it.label)}">${inner}</button>`;
  }
  function legend(opt, tbl){
    const sw = s => `<span class="qb-lg"><span class="qb-sw s-${s}" aria-hidden="true"><i></i></span>${esc(stLabel(s))}</span>`;
    const rec = opt.recencyOn ? ["d7", "d30", "old", "none"].map(k => `<span class="qb-lg"><span class="qb-sw rv-${k}" aria-hidden="true"></span>${esc(REC[k]())}</span>`).join("") : sw("full") + sw("partial") + sw("none");
    return `<div class="qb-legend">${rec}${opt.legendx || ""}${tbl || ""}</div>`;
  }
  /* the text equivalent of every map: a table any reader can open */
  function mapTable(inv, cov, items, opt){
    const rows = JZ.map(z => { const c = cov[z.n - 1], have = Q.intersect([[z.a, z.b]], inv), here = items.filter(it => it.g && juzOf(it.g) === z.n);
      const hv = c.state === "partial" ? ` (${psg(have)})` : "";
      return `<tr><th scope="row">${z.n}</th><td>${esc(stLabel(c.state))}${hv}${opt.recency ? ` · ${esc(L("آخر مراجعة", "last revision"))}: ${opt.recency[z.n] ? esc(dshort(opt.lastRev[z.n])) : esc(L("لم تُسجّل", "none recorded"))}` : ""}</td><td>${here.map(it => esc(it.label)).join("<br>") || "—"}</td></tr>`; }).join("");
    return `<details class="qb-tbl"><summary>${esc(opt.tableLabel || L("الخريطة كجدول", "The map as a table"))}</summary><div class="qb-tblw"><table><thead><tr><th scope="col">${esc(L("الجزء", "Juz"))}</th><th scope="col">${esc(L("المسجّل في محفوظي", "Declared memorization"))}</th><th scope="col">${esc(opt.tableCol || L("على الخريطة", "On the map"))}</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }
  const REC = {d7: () => L("آخر 7 أيام", "last 7 days"), d30: () => L("من 8 لـ30 يوم", "8 to 30 days"), old: () => L("أقدم من 30 يوم", "over 30 days"), none: () => L("لم تُسجّل مراجعة", "no revision recorded")};
  function recencyOf(m){ const out = {}; Object.keys(m.lastRev).forEach(j => { const k = P.between(m.lastRev[j], m.TODAY); out[j] = k <= 7 ? "d7" : k <= 30 ? "d30" : "old"; }); return out; }

  /* ---------- a passage path: a plan's material laid end to end, with what is covered and what comes next ---------- */
  function matPath(eff, layers, o){
    const opt = o || {}, pieces = Q.normalize(eff), total = Q.count(pieces); if (!total) return "";
    const ord = g => { let n = 0; for (const [a, b] of pieces){ if (g > b) n += b - a + 1; else return g >= a ? n + g - a : n; } return n; };
    const slices = (set, cls) => Q.intersect(set, pieces).map(([a, b]) => `<i class="${cls}" style="inset-inline-start:${pct(ord(a) / total)};width:max(2px,${pct((b - a + 1) / total)})"></i>`).join("");
    let acc = 0; const seps = pieces.slice(0, -1).map(([a, b]) => { acc += b - a + 1; return `<b style="inset-inline-start:${pct(acc / total)}"></b>`; }).join("");
    const marks = (opt.marks || []).filter(x => x.g).map(x => `<span class="qb-pm${x.cls ? " " + x.cls : ""}" style="inset-inline-start:${pct(ord(x.g) / total)}" aria-hidden="true"></span>`).join("");
    const a0 = Q.sa(pieces[0][0]), a1 = Q.sa(pieces[pieces.length - 1][1]);
    return `<div class="qb-path${opt.cls ? " " + opt.cls : ""}"><div class="qb-path-bar" ${opt.label ? `role="img" aria-label="${esc(opt.label)}"` : 'aria-hidden="true"'}>${layers.map(l => slices(l.set, l.cls)).join("")}${seps}${marks}</div>` +
      (opt.ends === false ? "" : `<div class="qb-path-ends" aria-hidden="true"><span>${esc(at(pieces[0][0]))}</span><span>${esc(at(pieces[pieces.length - 1][1]))}</span></div>`) + `</div>`;
  }

  /* ---------- the week ahead: one small column per day, one block per actual session (HayatiPlan.load) ---------- */
  function weekCols(m, week, ui, o){
    const opt = o || {}; if (!week || !week.length) return "";
    const sel = ui.local.wd || null, max = Math.max(1, ...week.map(d => d.plans.length));
    const cols = week.map(d => { const k = P.between(m.TODAY, d.day), lbl = `${dlong(d.day)}: ${d.plans.length ? d.plans.map(x => K.track(x.track, "sh")).join(L("، ", ", ")) + L(`، حوالي ${d.min} دقيقة (تقديري)`, `, about ${d.min} min (estimate)`) : L("مفيش جلسات", "no sessions")}`;
      const blocks = d.plans.map(x => `<i class="t-${TONE[x.track] || "tch"}${opt.hl && x.id === opt.hl ? " hl" : ""}"></i>`).join("");
      return `<li><button type="button" class="qb-wk${k === 0 ? " today" : ""}"${act("wday", d.day)} aria-pressed="${sel === d.day}" data-rove="week" tabindex="${(sel ? sel === d.day : k === 0) ? 0 : -1}">` +
        `<span class="qb-wk-b" style="--h:${max}">${blocks || `<em>${esc(L("راحة", "rest"))}</em>`}</span><span class="qb-wk-d">${esc(k === 0 ? L("النهارده", "Today") : K.weekdayShort(d.day))}</span><span class="qb-wk-m">${d.plans.length ? esc(L(`≈ ${d.min} د`, `≈ ${d.min} m`)) : "&nbsp;"}</span><span class="sr">${esc(lbl)}</span></button></li>`; }).join("");
    let det = "";
    if (sel){ const list = P.day(m.plans, m.ctx, sel);
      det = `<div class="qb-wkdet" aria-live="polite"><p class="qb-wkdet-h">${esc(dlong(sel))}</p>${list.length ? `<ul>${list.map(e => `<li class="t-${TONE[e.track]}"><span class="qb-dot" aria-hidden="true"></span><span class="qb-tk">${esc(K.track(e.track, "sh"))}</span> ${psg(e.ranges)}</li>`).join("")}</ul>` : `<p class="qb-quietp">${esc(L("مفيش جلسات مخططة اليوم ده.", "No sessions planned that day."))}</p>`}</div>`; }
    return `<ol class="qb-week" aria-label="${esc(L("الأسبوع الجاي", "The week ahead"))}">${cols}</ol><p class="qb-fine">${esc(L("كل مربع جلسة مخططة؛ الدقايق تقديرية. دوس على يوم تشوف المقاطع بالظبط.", "Each block is a planned session; minutes are estimates. Tap a day for the exact passages."))}</p>${det}`;
  }

  /* ---------- consolidation queue as items on a short timeline (HayatiPlan.forecast of the sabqi plan) ---------- */
  function queueLine(m){
    const sp = m.sabqi; if (!sp || sp.state !== "active") return "";
    const pr = m.prog[sp.id], open = pr.items.filter(i => !i.done), grad = pr.items.filter(i => i.done);
    if (!pr.items.length) return `<p class="qb-quietp">${esc(L("الربط فاضي دلوقتي. لما تأكّد حفظ جديد، هتقدر تضيفه هنا.", "Consolidation is empty for now. When you confirm new memorization you can add it here."))}</p>`;
    const days = Array.from({length: 7}, (_, k) => P.addDays(m.TODAY, k)), fc = P.forecast(sp, m.ctx, {days: 7});
    const on = (it, d) => { const s = fc.find(x => x.day === d); if (!s) return null; const hit = (s.items || []).find(x => Q.equals(x.r, it.r)); return hit || (s.rec && Q.overlaps(s.ranges, it.r) ? {n: it.n + 1, need: it.need} : null); };
    const head = `<div class="qb-q-h"><span></span>${days.map((d, k) => `<span>${esc(k === 0 ? L("النهارده", "Today") : K.weekdayShort(d))}</span>`).join("")}</div>`;
    const rows = open.map(it => `<div class="qb-q-r"><span class="qb-q-l">${psg(it.r)}</span>${days.map(d => { const h = on(it, d);
      return `<span class="qb-q-c">${h ? `<i title="${esc(L(`المراجعة ${h.n} من ${h.need}`, `review ${h.n} of ${h.need}`))}"></i><b class="sr">${esc(L(`${dshort(d)}: المراجعة ${h.n} من ${h.need}`, `${dshort(d)}: review ${h.n} of ${h.need}`))}</b>` : ""}</span>`; }).join("")}</div>`).join("");
    return `<div class="qb-queue" role="group" aria-label="${esc(L("مواعيد الربط في الأسبوع الجاي", "Consolidation reviews in the coming week"))}">${head}${rows}</div>` +
      (grad.length ? `<p class="qb-fine">${esc(L("خلص جدول ربطهم:", "Schedule finished:"))} ${grad.map(i => psg(i.r)).join(L("، ", ", "))}</p>` : "");
  }

  /* ---------- Zād al-Hāfiz: the hero line, the completion message, the library ---------- */
  function zadVars(m){ const t = m.tomorrow[0]; return {next: t ? K.range(t.ranges) : "…"}; }
  function zadHero(m, ui, o){
    const mv = motiv(ui); if (mv === "hidden") return "";
    const opt = o || {}, ctx = opt.ctx || ZAD.situation(m), msg = ZAD.pick(ctx, m.TODAY, ui.local.zs || 0); if (!msg) return "";
    const text = ZAD.fill(L(msg.ar, msg.en), Object.assign(zadVars(m), opt.vars || {})), saved = (ui.local.saved || []).includes(msg.id);
    if (mv === "reduced") return `<aside class="qb-zad qb-zad-r" aria-label="${esc(L("زاد الحافظ", "Zad al-Hafiz"))}"><p class="qb-zad-t">${esc(text)}</p></aside>`;
    const more = ui.local.zmore ? `<div class="qb-zad-more" id="qb-zad-more"><p class="qb-fine">${esc(L("المصدر: كلام حياتي، مش اقتباس. الرسالة ثابتة طول اليوم.", "Source: Hayati's own words, not a quotation. The message stays the same all day."))}</p>` +
      `<p class="qb-zad-mb"><button type="button" class="qb-link"${act("motiv", "reduced")}>${esc(L("قلّل التحفيز", "Reduce motivation"))}</button><button type="button" class="qb-link"${act("motiv", "hidden")}>${esc(L("اخفي التحفيز", "Hide motivation"))}</button><a href="#quran-journey" class="qb-link"${go("zad")}>${esc(L("مكتبة زاد", "Zad library"))}</a></p></div>` : "";
    return `<aside class="qb-zad${opt.cls ? " " + opt.cls : ""}" aria-label="${esc(L("زاد الحافظ", "Zad al-Hafiz"))}"><div class="qb-zad-h"><p class="qb-zad-k">${K.icon("feather", null, 16)}${esc(L("زاد الحافظ", "Zad al-Hafiz"))}</p><div class="qb-zad-c">` +
      `<button type="button" class="qb-ib"${act("zshift")} aria-label="${esc(L("رسالة تانية", "Another message"))}" title="${esc(L("رسالة تانية", "Another message"))}">${K.icon("shuffle")}</button>` +
      `<button type="button" class="qb-ib"${act("zsave", msg.id)} aria-pressed="${saved}" aria-label="${esc(saved ? L("محفوظة في زاد", "Saved to Zad") : L("احفظ في زاد", "Save to Zad"))}" title="${esc(L("احفظ", "Save"))}">${K.icon(saved ? "saved" : "save")}</button>` +
      `<button type="button" class="qb-ib"${act("zmore")} aria-expanded="${!!ui.local.zmore}" aria-controls="qb-zad-more" aria-label="${esc(L("المصدر والتحكم", "Source and controls"))}" title="${esc(L("المزيد", "More"))}">${K.icon("more")}</button></div></div><p class="qb-zad-t">${esc(text)}</p>${more}</aside>`;
  }

  /* ---------- وردي: the items on today's map ---------- */
  function sessionLabel(e, key){ const t = e.track ? K.track(e.track) : L("تسميع للمحفظ", "Recitation for the teacher");
    return `${key ? key + ": " : ""}${t}، ${K.range(e.ranges)}، ${e.status === "done" ? L("اتأكدت", "confirmed") : e.status === "partial" ? L(`كمّل من ${at(gStart(Q.subtract(e.ranges, e.done)))}`, `continue at ${at(gStart(Q.subtract(e.ranges, e.done)))}`) : L("جاهزة", "ready")}`; }
  function wirdItems(m, o){
    const opt = o || {}, done = new Set(opt.doneIds || []), out = []; let k = 0;
    m.today.forEach(e => { const fin = e.status === "done" || done.has(e.id), open = Q.subtract(e.ranges, e.done);
      const ee = fin && e.status !== "done" ? Object.assign({}, e, {status: "done", done: e.ranges}) : e;
      out.push({id: e.id, type: "s", e: ee, tone: TONE[e.track], key: ++k, done: fin, g: fin ? gStart(e.ranges) : gStart(open.length ? open : e.ranges), ranges: e.ranges, dn: ee.done}); });
    m.teacher.forEach(s => { const fin = s.status === "done" || done.has(s.id); out.push({id: s.id, type: "t", e: Object.assign({track: null, title: null}, s), tone: "tch", key: ++k, done: fin, g: gStart(s.ranges), ranges: s.ranges, dn: s.done}); });
    m.plans.filter(p => p.track === "sabaq" && p.state === "paused").forEach(p => { const rem = Q.normalize(m.prog[p.id].remaining);
      if (rem.length) out.push({id: "pz-" + p.id, type: "z", p, tone: "new", key: null, g: rem[0][0]}); });
    const allDone = out.filter(x => x.type === "s" || x.type === "t").length > 0 && out.filter(x => x.type === "s" || x.type === "t").every(x => x.done);
    if (allDone && m.tomorrow.length){ const t = m.tomorrow[0]; out.push({id: "tm", type: "m", e: t, tone: TONE[t.track], key: L("←", "→"), g: gStart(t.ranges), ranges: t.ranges}); }
    out.push({id: "rd", type: "r", tone: "read", lbl: L(`علامة الختمة: صفحة ${m.reading.page}`, `Khatma bookmark: page ${m.reading.page}`), g: Q.PAGE_START[Math.max(1, Math.min(604, m.reading.page)) - 1]});
    out.allDone = allDone;
    return out;
  }
  function defaultSel(items){
    const work = items.filter(x => (x.type === "s" || x.type === "t") && !x.done);
    return (work.find(x => x.e.status === "partial") || work[0] || items.find(x => x.type === "m") || null);
  }
  function decorate(items, sel){
    items.forEach(it => {
      it.state = sel && it.id === sel.id ? "sel" : it.type === "m" ? "ghost" : it.type === "z" ? "paused" : it.done ? "done" : it.type === "r" ? "plain" : "plain";
      if (it.type === "r") it.shape = "ribbon";
      it.label = it.type === "s" || it.type === "t" ? sessionLabel(it.e, it.key) : it.type === "z" ? L(`الحفظ الجديد متوقف مؤقتًا عند ${at(it.g)}`, `New memorization paused at ${at(it.g)}`)
        : it.type === "m" ? L(`بكرة: ${K.track(it.e.track)}، ${K.range(it.ranges)}`, `Tomorrow: ${K.track(it.e.track)}, ${K.range(it.ranges)}`)
        : it.type === "r" ? it.lbl : "";
    });
    return items;
  }
  /* "a lighter day" applied: the engine materializes today's portion at the smaller amount; the map, the detail and the list show it */
  function applyLite(m, ui, items){
    const it = items.find(x => x.type === "s" && x.id === ui.local.liteId); if (!it || !it.e.p) return;
    const p = it.e.p, n = ui.local.liteN || Math.max(1, Math.ceil(p.amount / 2)), rec = P.materialize(p, m.ctx, m.TODAY, {amount: n, now: m.NOW}); if (!rec) return;
    it.e = Object.assign({}, it.e, {ranges: rec.ranges, ayahs: Q.count(rec.ranges), pages: K.pages(rec.ranges), amt: {n, unit: p.unit}, min: null});
    it.ranges = rec.ranges; it.g = gStart(Q.subtract(rec.ranges, it.e.done).length ? Q.subtract(rec.ranges, it.e.done) : rec.ranges);
  }
  /* the hero's primary action for a session */
  function startBtn(e, extra){
    const open = Q.subtract(e.ranges, e.done), g = gStart(open.length ? open : e.ranges), part = e.status === "partial";
    const label = part ? L(`كمّل من ${at(g)}`, `Continue at ${at(g)}`) : L(`ابدأ من ${at(g)}`, `Start at ${at(g)}`);
    return `<button type="button" class="qb-primary"${go("mushaf", {sid: e.id}, "start")}${extra || ""}>${K.icon(part ? "resume" : "play")}<span>${esc(label)}</span></button>`;
  }
  function facts(list){ return `<dl class="qb-facts">${list.filter(Boolean).map(([dt, dd]) => `<div><dt>${esc(dt)}</dt><dd>${dd}</dd></div>`).join("")}</dl>`; }
  function sessionDetail(m, ui, it, o){
    const opt = o || {}, e = it.e, tone = it.tone, p = e.p;
    const eyebrowX = e.track === "manzil" ? L(`الدورة ${e.cyc || (m.st[e.plan] && m.st[e.plan].cycle) || 1}`, `cycle ${e.cyc || 1}`)
      : e.track === "sabqi" && e.items ? L(`${pl(e.items.length, W.item)} عليها الدور`, `${pl(e.items.length, W.item)} due`) : p ? title(m, p) : (e.note || "");
    const amount = `${esc(pl(e.ayahs || Q.count(e.ranges), W.ayah))}${e.pages ? `<small>≈ ${esc(pl(Math.round(e.pages * 10) / 10, W.page))}</small>` : ""}`;
    const conf = e.done && e.done.length ? `${psg(e.done)}<small>${esc(L(`فاضل ${pl(Q.count(Q.subtract(e.ranges, e.done)), W.ayah)}`, `${pl(Q.count(Q.subtract(e.ranges, e.done)), W.ayah)} left`))}</small>` : esc(L("لسه", "not yet"));
    const lite = e.amt && p ? `<p class="qb-note">${K.icon("feather", null, 16)}${esc(L(`يوم أخف اخترته: ${pl(e.amt.n, unitWord(e.amt.unit))} بدل ${pl(p.amount, unitWord(p.unit))}. بكرة الخطة ترجع لمقدارها.`, `A lighter day you chose: ${pl(e.amt.n, unitWord(e.amt.unit))} instead of ${pl(p.amount, unitWord(p.unit))}. Tomorrow the plan returns to its amount.`))}</p>` : "";
    const tch = it.type === "t" ? `<p class="qb-note">${K.icon("teacher", null, 16)}${esc(L("واجب من المحفظ، من غير خطة", "An assignment from your teacher, outside any plan"))}${e.note ? ` · <span lang="ar">${esc(e.note)}</span>` : ""}</p>` : "";
    return `<section class="qb-detail t-${tone}" aria-labelledby="qb-dt">` +
      `<p class="qb-eyebrow"><span class="qb-disc sm" aria-hidden="true">${esc(it.key)}</span><span class="qb-tk">${esc(e.track ? K.track(e.track) : L("تسميع للمحفظ", "Teacher's recitation"))}</span>${eyebrowX ? `<span class="qb-dim">· ${esc(eyebrowX)}</span>` : ""}</p>` +
      `<h2 class="qb-psg" id="qb-dt">${psg(e.ranges)}</h2>` +
      facts([[L("المقدار", "Amount"), amount], [L("اتأكد", "Confirmed"), conf], e.min ? [L("وقت تقديري", "Estimate"), esc(L(`حوالي ${e.min} دقيقة`, `about ${e.min} min`))] : null]) + lite + tch +
      `<div class="qb-actrow">${startBtn(e)}${opt.noShort ? "" : `<button type="button" class="qb-link qb-short-t"${act("short")} aria-expanded="${!!ui.local.short}" aria-controls="qb-short">${K.icon("clock", null, 16)}${esc(L("وقتي ضيق", "Short on time"))}</button>`}</div></section>`;
  }

  /* short on time: three choices, each says what it changes, from the engine, before anything happens */
  function shortPanel(m, ui, sel){
    if (!ui.local.short) return "";
    const out = [], ap = ui.local.applied;
    const e = sel && sel.type === "s" ? sel.e : m.today.find(x => x.status !== "done");
    if (e && e.p && e.status !== "done"){ const p = e.p, n = ui.local.liteN || Math.max(1, Math.ceil(p.amount / 2));
      const rec = P.materialize(p, m.ctx, m.TODAY, {amount: n, now: m.NOW}), least = P.materialize(p, m.ctx, m.TODAY, {amount: 1, now: m.NOW});
      if (!least || Q.count(least.ranges) >= Q.count(e.ranges)) out.push(`<li><h3>${esc(L("يوم أخف", "A lighter day"))}</h3><p>${esc(L(`جلسة «${title(m, p)}» النهارده (${K.range(e.ranges)}) أصغر من أقل مقدار للخطة، فمفيش حاجة تتخفف فيها.`, `Today's "${title(m, p)}" session (${K.range(e.ranges)}) is already below the plan's smallest amount, so there is nothing to lighten.`))}</p></li>`);
      else out.push(`<li><h3>${esc(L("يوم أخف", "A lighter day"))}</h3><p>${esc(L(`النهارده بس، ${title(m, p)} بمقدار أصغر:`, `Today only, ${title(m, p)} at a smaller amount:`))}</p>` +
        `<div class="qb-stepper" role="group" aria-label="${esc(L("المقدار", "Amount"))}"><button type="button" class="qb-ib"${act("liteN", "-")} aria-label="${esc(L("أقل", "Less"))}">${K.icon("minus")}</button><output aria-live="polite">${esc(pl(n, unitWord(p.unit)))}</output><button type="button" class="qb-ib"${act("liteN", "+")} aria-label="${esc(L("أكتر", "More"))}" ${n >= p.amount ? "disabled" : ""}>${K.icon("plus")}</button></div>` +
        `<p class="qb-prev">${rec ? `${esc(L("الجلسة هتبقى", "The session becomes"))} ${psg(rec.ranges)}. ${esc(L("بكرة الخطة ترجع لمقدارها، ومفيش حاجة بتتراكم.", "Tomorrow the plan returns to its amount; nothing piles up."))}` : esc(L("مفيش جلسة النهارده تتخفف.", "No session today to lighten."))}</p>` +
        `<button type="button" class="qb-btn"${act("apply", "lite:" + e.id)} ${ap === "lite" ? 'aria-pressed="true"' : ""}>${esc(ap === "lite" ? L("اتخففت؛ الجلسة اللي فوق اتغيّرت", "Lightened; the session above changed") : L("خفّف النهارده", "Lighten today"))}</button></li>`); }
    const sab = m.plans.find(p => p.track === "sabaq");
    if (sab) out.push(`<li><h3>${esc(sab.state === "paused" ? L("كمّل الحفظ الجديد", "Resume new memorization") : L("وقّف الحفظ الجديد مؤقتًا", "Pause new memorization"))}</h3><p>${esc(sab.state === "paused" ? L(`«${title(m, sab)}» يرجع من ${at(gStart(m.prog[sab.id].remaining))}.`, `"${title(m, sab)}" resumes at ${at(gStart(m.prog[sab.id].remaining))}.`) : L(`«${title(m, sab)}» يقف؛ الربط والمراجعة مكمّلين زي ما هم، ومكانك محفوظ.`, `"${title(m, sab)}" stops; consolidation and revision carry on, and your place is kept.`))}</p><button type="button" class="qb-btn"${act("apply", "pause")}>${esc(ap === "pause" ? L("اتعمل (في النموذج)", "Done (prototype)") : sab.state === "paused" ? L("كمّل", "Resume") : L("وقّف مؤقتًا", "Pause"))}</button></li>`);
    const man = m.today.find(x => x.track === "manzil" && x.status !== "done");
    if (man && man.p){ const small = Math.max(1, Math.ceil(man.p.amount / 4)), rec = P.materialize(man.p, m.ctx, m.TODAY, {amount: small, now: m.NOW});
      out.push(`<li><h3>${esc(L("مراجعة صغيرة", "A small revision"))}</h3><p>${esc(L("بدل الورد كله، جزء صغير من المراجعة:", "Instead of the whole portion, a small part of the revision:"))} ${rec ? psg(rec.ranges) : ""}</p><button type="button" class="qb-btn"${act("apply", "small")}>${esc(ap === "small" ? L("اتعمل (في النموذج)", "Done (prototype)") : L("راجع ده بس", "Revise just this"))}</button></li>`); }
    return `<div class="qb-panel" id="qb-short"><p class="qb-panel-h">${esc(L("كل اختيار بيقول هيغيّر إيه قبل ما يتعمل. ولا حاجة منهم بتسجّل إنك خلّصت.", "Each choice says what it changes before it happens. None of them records anything as done."))}</p><ul class="qb-choices">${out.join("")}</ul></div>`;
  }

  /* back after missed days: continue from the first unfinished passage; every other choice previewed by the engine */
  function recoverPanel(m, ui, plan){
    const p = plan || m.missed[0]; if (!p) return "";
    const others = m.plans.filter(x => x.id !== p.id && x.state === "active"), cur = P.preview(p, p, m.ctx, others);
    const nxt = m.st[p.id].next, open = ui.local.rec === p.id || ui.local.recAll;
    const modes = [["continue", L("كمّل من آخر موضع", "Continue from where you stopped"), null], ["redistribute", L("وزّع على الأيام الجاية", "Spread over the coming days"), null],
      ["lighten", L("خفّف أسبوع", "Lighten for a week"), {days: 7}], ["reschedule", L("ابدأ من بكرة", "Restart from tomorrow"), {start: P.addDays(m.TODAY, 1)}], ["pause", L("وقّف الخطة مؤقتًا", "Pause the plan"), null]];
    const rows = modes.map(([mode, lbl, o]) => { const q = P.recover(p, m.ctx, mode, o || {}), pv = P.preview(p, q, m.ctx, others), aft = pv.after || {};
      let what;
      if (mode === "pause") what = L("مفيش جلسات للخطة دي لحد ما ترجعها. اللي اتأكد بيفضل زي ما هو.", "No sessions for this plan until you resume it. What you confirmed stays.");
      else if (mode === "redistribute" && !p.end) what = L("الخطة دي مالهاش تاريخ نهاية، فالتوزيع مش هيغيّر حاجة.", "This plan has no end date, so spreading changes nothing.");
      else what = `${aft.first ? `${esc(L("أول جلسة", "First session"))}: ${psg(aft.first.ranges)}` : ""}${aft.end ? ` · ${esc(L("آخر جلسة متوقعة", "expected last session"))} ${esc(dshort(aft.end))}` : ""}${q.amount !== p.amount ? ` · ${esc(amountLabel(q.unit, q.amount))}` : q.lite ? ` · ${esc(L(`${pl(q.lite.amount, unitWord(q.unit))} لحد ${dshort(q.lite.to)}`, `${pl(q.lite.amount, unitWord(q.unit))} until ${dshort(q.lite.to)}`))}` : ""}`;
      const picked = (ui.local.recPick || "continue") === mode;
      return `<li${mode === "continue" ? ' class="def"' : ""}><span class="qb-ch-t">${esc(lbl)}${mode === "continue" ? `<small>${esc(L("الاختيار العادي", "the default"))}</small>` : ""}</span><span class="qb-ch-p">${mode === "pause" || (mode === "redistribute" && !p.end) ? esc(what) : what}</span>` +
        `<button type="button" class="qb-opt"${act("recPick", mode)} role="radio" aria-checked="${picked}" data-rove="recPick" tabindex="${picked ? 0 : -1}"><span class="qb-optm" aria-hidden="true"></span><span>${esc(picked ? L("ده اختيارك", "Your choice") : L("اختار ده", "Choose this"))}</span></button></li>`; }).join("");
    return `<div class="qb-rec"><p class="qb-rec-h">${K.icon("resume", null, 18)}<span>${esc(L("نكمل من آخر موضع وقفت عنده", "We continue from where you stopped"))}</span></p>` +
      `<p class="qb-rec-p">${esc(L(`«${title(m, p)}» مستنياك عند`, `"${title(m, p)}" is waiting at`))} ${nxt ? psg(nxt.ranges) : ""}. ${esc(L("مفيش حاجة اتراكمت، ومفيش مقطع ضاع.", "Nothing piled up and no passage was lost."))}${cur.before && cur.before.end ? ` ${esc(L(`آخر جلسة متوقعة ${dshort(cur.before.end)}.`, `Expected last session ${dshort(cur.before.end)}.`))}` : ""}</p>` +
      `<button type="button" class="qb-link"${act("rec", p.id)} aria-expanded="${!!open}" aria-controls="qb-rec-${p.id}">${esc(open ? L("اخفي الاختيارات", "Hide the choices") : L("اختيارات تانية، بمعاينة", "Other choices, with a preview"))}</button>` +
      (open ? `<ul class="qb-recl" id="qb-rec-${p.id}" role="radiogroup" aria-label="${esc(L("طريقة الرجوع", "How to return"))}">${rows}</ul><p class="qb-fine">${esc(L("المعاينة من محرك الخطة؛ مفيش حاجة بتتحفظ قبل ما تختار.", "Previews come from the planner; nothing is saved until you choose."))}</p>` : "") + `</div>`;
  }

  /* the keyed list: every pin of the day in words, with the khatma bookmark and the tracks with nothing today */
  function keyList(m, ui, items, sel){
    const rows = items.filter(it => it.type !== "m").map(it => {
      if (it.type === "r"){ const r = m.reading, nRead = ui.local.readN !== undefined ? ui.local.readN : r.readToday;
        return `<li class="qb-key t-read${sel && sel.id === "rd" ? " on" : ""}"><button type="button" class="qb-key-b"${act("pin", "row:rd")} aria-pressed="${!!(sel && sel.id === "rd")}"><span class="qb-rib sm" aria-hidden="true">${K.icon("bookmark", null, 16)}</span><span class="qb-key-m"><span class="qb-key-t">${esc(K.track("read"))}</span><span class="qb-key-p">${esc(L(`علامة الختمة: صفحة ${r.page}`, `Khatma bookmark: page ${r.page}`))}</span></span>` +
          `<span class="qb-key-s">${r.goal ? esc(L(`${N(nRead)} من ${N(r.goal)} صفحات`, `${N(nRead)} of ${N(r.goal)} pages`)) : esc(L("من غير هدف", "no goal set"))}</span></button></li>`; }
      if (it.type === "z") return `<li class="qb-key t-new is-paused${sel && sel.id === it.id ? " on" : ""}"><button type="button" class="qb-key-b"${act("pin", "row:" + it.id)} aria-pressed="${!!(sel && sel.id === it.id)}"><span class="qb-disc sm hollow" aria-hidden="true">${K.icon("pause", null, 12)}</span><span class="qb-key-m"><span class="qb-key-t">${esc(K.track("sabaq"))}</span><span class="qb-key-p">${esc(L(`متوقف مؤقتًا عند ${at(it.g)}`, `Paused at ${at(it.g)}`))}</span></span><span class="qb-key-s">${esc(L("المراجعة مستمرة", "revision continues"))}</span></button></li>`;
      const e = it.e, lite = e.amt ? L("يوم أخف · ", "lighter day · ") : "", st = lite + (it.done ? L("اتأكدت", "confirmed") : e.status === "partial" ? L(`فاضل ${pl(Q.count(Q.subtract(e.ranges, e.done)), W.ayah)}`, `${pl(Q.count(Q.subtract(e.ranges, e.done)), W.ayah)} left`) : pl(e.ayahs || Q.count(e.ranges), W.ayah));
      return `<li class="qb-key t-${it.tone}${it.done ? " is-done" : ""}${sel && sel.id === it.id ? " on" : ""}"><button type="button" class="qb-key-b"${act("pin", "row:" + it.id)} aria-pressed="${!!(sel && sel.id === it.id)}"><span class="qb-disc sm" aria-hidden="true">${it.done ? K.icon("check", null, 12) : esc(it.key)}</span>` +
        `<span class="qb-key-m"><span class="qb-key-t">${esc(e.track ? K.track(e.track) : L("تسميع للمحفظ", "Teacher's recitation"))}</span><span class="qb-key-p">${psg(e.ranges)}</span></span><span class="qb-key-s">${it.done ? K.icon("check", null, 14) : ""}${esc(st)}</span></button></li>`; }).join("");
    /* a track with nothing today: one quiet line, never a failure */
    const quiet = [];
    if (!m.plans.some(p => p.track === "sabaq") && m.totals.ayahs < Q.TOTAL) quiet.push(`<li class="qb-key-q">${esc(K.track("sabaq"))}: ${m.plans.length ? esc(L("مفيش خطة حفظ.", "no memorization plan.")) : ""} <a href="#quran-plans" class="qb-link"${go("builder", {mode: 1})}>${esc(L("ابدأ الحفظ", "Start memorizing"))}</a></li>`);
    if (!m.plans.some(p => p.track === "manzil") && m.plans.length) quiet.push(`<li class="qb-key-q">${esc(K.track("manzil"))}: ${esc(L("مفيش خطة مراجعة.", "no revision plan."))} <a href="#quran-plans" class="qb-link"${go("builder", {mode: 3})}>${esc(L("اعمل خطة مراجعة", "Make a revision plan"))}</a></li>`);
    const nDone = items.filter(x => (x.type === "s" || x.type === "t") && x.done).length, nAll = items.filter(x => x.type === "s" || x.type === "t").length;
    return `<section class="qb-keys" aria-labelledby="qb-kh">${h2("qb-kh", esc(L("النهارده على الخريطة", "Today on the map")), nAll ? esc(L(`اتأكد ${N(nDone)} من ${N(nAll)}`, `${N(nDone)} of ${N(nAll)} confirmed`)) : "")}<ol class="qb-keyl">${rows}${quiet.join("")}</ol></section>`;
  }
  function readDetail(m, ui){
    const r = m.reading, nRead = ui.local.readN !== undefined ? ui.local.readN : r.readToday;
    return `<section class="qb-detail t-read" aria-labelledby="qb-dt"><p class="qb-eyebrow"><span class="qb-rib sm" aria-hidden="true">${K.icon("bookmark", null, 16)}</span><span class="qb-tk">${esc(K.track("read"))}</span><span class="qb-dim">· ${esc(L("مستقل عن الحفظ والمراجعة", "independent of memorization and revision"))}</span></p>` +
      `<h2 class="qb-psg" id="qb-dt">${esc(L(`صفحة ${r.page} من 604`, `Page ${r.page} of 604`))}</h2>` +
      facts([[L("هدف اليوم", "Daily goal"), r.goal ? esc(pl(r.goal, W.page)) : esc(L("مش محدد", "not set"))], [L("قريت النهارده", "Read today"), esc(pl(nRead, W.page))], [L("الختمات", "Khatmas"), esc(N(r.khatmas))]]) +
      `<div class="qb-stepper wide" role="group" aria-label="${esc(L("الصفحات المقروءة النهارده", "Pages read today"))}"><button type="button" class="qb-ib"${act("readN", "-")} aria-label="${esc(L("صفحة أقل", "One page less"))}">${K.icon("minus")}</button><output aria-live="polite">${esc(L(`قريت ${pl(nRead, W.page)}`, `${pl(nRead, W.page)} read`))}</output><button type="button" class="qb-ib"${act("readN", "+")} aria-label="${esc(L("صفحة زيادة", "One more page"))}">${K.icon("plus")}</button></div>` +
      `<div class="qb-actrow"><button type="button" class="qb-primary"${go("mushaf", {read: 1}, "start")}>${K.icon("book")}<span>${esc(L(`افتح المصحف عند صفحة ${r.page}`, `Open the Mushaf at page ${r.page}`))}</span></button></div>` +
      `<p class="qb-fine">${esc(L("الجلسات المخططة ما بتحرّكش علامة الختمة، والقراءة ما بتتحسبش حفظ ولا مراجعة.", "Planned sessions never move the khatma bookmark, and reading never counts as memorization or revision."))}${r.target ? " " + esc(L(`ناوي تختم يوم ${dshort(r.target)}.`, `Planned khatma by ${dshort(r.target)}.`)) : ""}</p></section>`;
  }
  function pausedDetail(m, ui, it){
    const p = it.p;
    return `<section class="qb-detail t-new" aria-labelledby="qb-dt"><p class="qb-eyebrow"><span class="qb-disc sm hollow" aria-hidden="true">${K.icon("pause", null, 12)}</span><span class="qb-tk">${esc(K.track("sabaq"))}</span><span class="qb-dim">· ${esc(L("متوقف مؤقتًا", "paused"))}</span></p>` +
      `<h2 class="qb-psg" id="qb-dt">${esc(L(`مكانك محفوظ عند ${at(it.g)}`, `Your place is kept at ${at(it.g)}`))}</h2><p class="qb-par">${esc(L(`وقّفت «${title(m, p)}»؛ الربط والمراجعة شغالين. لما ترجعه يبدأ من نفس الآية.`, `You paused "${title(m, p)}"; consolidation and revision go on. When you resume it starts at the same ayah.`))}</p>` +
      `<div class="qb-actrow"><button type="button" class="qb-btn"${act("apply", "pause")}>${K.icon("play")}<span>${esc(L("كمّل الحفظ الجديد", "Resume new memorization"))}</span></button></div></section>`;
  }
  function dayDoneDetail(m, ui, items){
    const t = m.tomorrow[0], n = items.filter(x => x.type === "s" || x.type === "t").length;
    return `<section class="qb-detail qb-dd" aria-labelledby="qb-dt"><p class="qb-eyebrow ok">${K.icon("check", null, 16)}<span class="qb-tk">${esc(L("ورد النهارده اتأكد", "Today's portion is confirmed"))}</span></p>` +
      `<h2 class="qb-psg" id="qb-dt">${esc(L(`${pl(n, W.session)} اتسجّلوا`, `${pl(n, W.session)} recorded`))}</h2>` +
      (t ? `<p class="qb-par">${esc(L("بكرة بتبدأ من", "Tomorrow starts at"))} ${psg(t.ranges)} <span class="qb-dim">(${esc(K.track(t.track))})</span>. ${esc(L("علامتها على الخريطة متقطعة.", "Its pin on the map is dashed."))}</p>` : "") +
      `<div class="qb-actrow"><button type="button" class="qb-link"${act("extra")}>${K.icon("plus", null, 16)}${esc(L("جلسة زيادة", "An extra session"))}</button></div>${ui.local.extra ? extraNote(m) : ""}</section>`;
  }
  function extraNote(m){
    const p = m.plans.find(x => x.track === "manzil" && x.state === "active") || m.plans.find(x => x.state === "active"); if (!p) return "";
    const rec = P.materialize(p, m.ctx, m.TODAY, {extra: true, now: m.NOW});
    return `<p class="qb-prev">${rec ? `${esc(L(`جلسة زيادة من «${title(m, p)}»:`, `An extra session of "${title(m, p)}":`))} ${psg(rec.ranges)}. ${esc(L("بتتحسب لما تأكّدها بس.", "It counts only once you confirm it."))}` : esc(L("مفيش جزء تاني متاح النهارده.", "Nothing more is available today."))}</p>`;
  }
  function firstDetail(m){
    return `<section class="qb-detail qb-first" aria-labelledby="qb-dt"><h2 class="qb-psg" id="qb-dt">${esc(L("خريطتك لسه فاضية", "Your map is still empty"))}</h2>` +
      `<p class="qb-par">${esc(L("الخريطة اللي فوق هي القرآن كله، 30 جزء. سجّل اللي حافظه فتتلوّن مكانه، أو اعمل خطة فتظهر جلساتك عليها كل يوم من أنهي آية بالظبط.", "The map above is the whole Quran in 30 juz. Record what you know and its place fills in, or make a plan and your sessions appear on it each day, from the exact ayah."))}</p>` +
      `<div class="qb-actrow"><button type="button" class="qb-primary"${go("hifz", null, "start")}>${K.icon("grid")}<span>${esc(L("سجّل محفوظك", "Record what you know"))}</span></button><button type="button" class="qb-btn"${go("plans", null, "mk")}>${esc(L("اعمل خطة", "Make a plan"))}</button></div></section>`;
  }
  function invDetail(m){
    const t = m.totals;
    return `<section class="qb-detail qb-first" aria-labelledby="qb-dt"><p class="qb-eyebrow"><span class="qb-tk">${esc(L("محفوظك مسجّل، ومفيش خطة لسه", "Your memorization is recorded; no plan yet"))}</span></p><h2 class="qb-psg" id="qb-dt">${esc(L(`${pl(t.juzFull, W.juz)} كاملة · ${pl(t.ayahs, W.ayah)}`, `${pl(t.juzFull, W.juz)} complete · ${pl(t.ayahs, W.ayah)}`))}</h2>` +
      `<p class="qb-par">${esc(L("خطة مراجعة هتمشي على المسجّل ده بالترتيب، وكل يوم تظهر جلستها هنا على الخريطة.", "A revision plan walks through what you recorded, in order; each day its session appears here on the map."))}</p>` +
      `<div class="qb-actrow"><button type="button" class="qb-primary"${go("builder", {mode: 3}, "start")}>${K.icon("repeat")}<span>${esc(L("اعمل خطة مراجعة", "Make a revision plan"))}</span></button></div></section>`;
  }

  /* the revision cycle drawn over its own material, one path per revision plan */
  function cyclePaths(m, ui){
    const list = m.plans.filter(p => p.track === "manzil" && p.state === "active"); if (!list.length) return "";
    return `<section class="qb-sec" aria-labelledby="qb-cyc">${h2("qb-cyc", esc(L("المراجعة على مادتها", "Revision over its material")))}` + list.map(p => {
      const st = m.st[p.id], pr = m.prog[p.id], today = m.today.find(e => e.plan === p.id), nx = today ? today.ranges : st.next ? st.next.ranges : [];
      const label = L(`الدورة ${st.cycle}: ${N(st.covered)} من ${N(st.eff)} آية اتراجعت`, `Cycle ${st.cycle}: ${N(st.covered)} of ${N(st.eff)} ayahs revised`);
      return `<div class="qb-cy t-rev"><p class="qb-cy-h"><span class="qb-tk">${esc(title(m, p))}</span><span class="qb-dim">${esc(L(`الدورة ${st.cycle}`, `cycle ${st.cycle}`))}</span></p>` +
        matPath(pr.eff, [{set: pr.covered, cls: "cov"}, {set: nx, cls: "nx"}], {label: label + ". " + L("الجزء الجاي: ", "Next: ") + K.range(nx), marks: [{g: gStart(nx), cls: "here"}]}) +
        `<p class="qb-cy-f">${esc(label)} · ${esc(L(`فاضل ${pl(st.left, W.session)}`, `${pl(st.left, W.session)} left`))}${st.end ? ` · ${esc(L(`نهاية الدورة المتوقعة ${dshort(st.end)}`, `cycle expected to end ${dshort(st.end)}`))}` : ""}</p></div>`; }).join("") +
      `<p class="qb-legend"><span class="qb-lg"><span class="qb-sw cov" aria-hidden="true"></span>${esc(L("اتراجع في الدورة دي", "revised this cycle"))}</span><span class="qb-lg"><span class="qb-sw nx" aria-hidden="true"></span>${esc(L("الجزء الجاي", "next portion"))}</span><span class="qb-lg"><span class="qb-sw rem" aria-hidden="true"></span>${esc(L("فاضل", "remaining"))}</span></p></section>`;
  }
  function suggestions(m, ui){
    const list = m.suggestions.filter(s => !(ui.local.sugNo || []).includes(K.range(s.r))).slice(0, 2); if (!list.length || !m.sabqi) return "";
    const why = {again: L("قلت «أحتاج مراجعته مرة أخرى»", "you said \"review it again\""), "firm-up": L("قلت «يحتاج تثبيت»", "you said \"needs firming up\""), forgot: L("علّمت عليه نسيان", "you marked it as forgetting"), similar: L("علّمت عليه تشابه", "you marked similar verses")};
    return `<section class="qb-sec" aria-labelledby="qb-sug">${h2("qb-sug", esc(L("اقتراحات من تقييمك", "Suggestions from your own feedback")))}<ul class="qb-sugl">${list.map(s =>
      `<li>${psg(s.r)} <span class="qb-dim">· ${esc(why[s.reason] || "")} (${esc(dshort(s.day))})</span><span class="qb-sug-b"><button type="button" class="qb-link"${act("sugAdd", K.range(s.r))}>${esc(L("أضف للربط", "Add to consolidation"))}</button><button type="button" class="qb-link"${act("sugNo", K.range(s.r))}>${esc(L("لا", "No"))}</button></span></li>`).join("")}</ul><p class="qb-fine">${esc(L("اقتراح بس؛ مفيش حاجة بتتضاف لوحدها.", "Only a suggestion; nothing is added by itself."))}</p></section>`;
  }

  /* ---------- وردي and its completion state ---------- */
  function scrWird(m, ui, o){
    const opt = o || {};
    let doneIds = [], conf = null;
    if (opt.complete){ const base = decorate(wirdItems(m), null); conf = ui.local.sid ? base.find(x => x.id === ui.local.sid) : defaultSel(base); if (conf && (conf.type === "s" || conf.type === "t")) doneIds = [conf.id]; else conf = null; }
    const items = wirdItems(m, {doneIds});
    if (ui.local.applied === "lite") applyLite(m, ui, items);
    const want = ui.local.sel ? items.find(x => x.id === ui.local.sel) : null, sel = want || (opt.complete ? null : defaultSel(items));
    decorate(items, sel || (opt.complete ? defaultSel(items) : null));
    if (!sel) items.forEach(it => { it.first = it.type !== "r" || items.length === 1; });
    const f = m.flags, nAll = items.filter(x => x.type === "s" || x.type === "t").length, nDone = items.filter(x => (x.type === "s" || x.type === "t") && x.done).length;
    const map = placeMap(m.inv, {items, cap: esc(L("مكانك في القرآن", "Your place in the Quran")), capx: nAll ? esc(L(`اتأكد ${N(nDone)} من ${N(nAll)} النهارده`, `${N(nDone)} of ${N(nAll)} confirmed today`)) : "",
      anySel: !!sel, pinsLabel: L("جلسات النهارده وعلامة الختمة", "Today's sessions and the khatma bookmark"), tableCol: L("النهارده هنا", "Today here"),
      legendx: `<span class="qb-lg"><span class="qb-disc xs" aria-hidden="true">1</span>${esc(L("جلسات النهارده", "today's sessions"))}</span><span class="qb-lg"><span class="qb-rib xs" aria-hidden="true">${K.icon("bookmark", null, 12)}</span>${esc(L("الختمة", "khatma"))}</span>`});
    let detail, zctx = null, zvars = {};
    if (opt.complete) detail = completeDetail(m, ui, items, conf);
    else if (f.first) detail = firstDetail(m);
    else if (f.noPlan) detail = invDetail(m);
    else if (!sel) detail = dayDoneDetail(m, ui, items);
    else if (sel.type === "s" || sel.type === "t") detail = sessionDetail(m, ui, sel) + shortPanel(m, ui, sel) + (f.returning && m.missed.length ? recoverPanel(m, ui, sel.e.p && m.missed.includes(sel.e.p) ? sel.e.p : m.missed[0]) : "");
    else if (sel.type === "m") detail = dayDoneDetail(m, ui, items);
    else if (sel.type === "z") detail = pausedDetail(m, ui, sel);
    else detail = readDetail(m, ui);
    if (opt.complete) zctx = "none";
    const zad = zctx === "none" ? "" : zadHero(m, ui, {ctx: zctx, vars: zvars});
    const more = (f.first ? "" : cyclePaths(m, ui)) + (m.sabqi ? `<section class="qb-sec" aria-labelledby="qb-qh">${h2("qb-qh", esc(L("الربط: مواعيد المقاطع الحديثة", "Consolidation: when recent passages come back")))}${queueLine(m)}</section>` : "") +
      (m.week.length ? `<section class="qb-sec" aria-labelledby="qb-wh">${h2("qb-wh", esc(L("الأسبوع الجاي", "The week ahead")))}${weekCols(m, m.week, ui)}</section>` : "") + suggestions(m, ui);
    const sub = dateLine(m);
    return frame(opt.complete ? "complete" : "wird", head(esc(L("وردي", "My Daily Quran")), sub) + map +
      `<div class="qb-wgrid"><div class="qb-a-detail">${detail}</div>${zad ? `<div class="qb-a-zad">${zad}</div>` : ""}<div class="qb-a-keys">${keyList(m, ui, items, sel)}</div><div class="qb-a-more">${more}</div></div>`);
  }
  /* the completion message, in place, after confirming (Zād placement 2) */
  function completeDetail(m, ui, items, conf){
    const mv = motiv(ui), work = items.filter(x => x.type === "s" || x.type === "t"), next = defaultSel(items), dayDone = work.length > 0 && work.every(x => x.done);
    let ctx = null, vars = {};
    if (conf){ const e = conf.e, st = e.plan && m.st[e.plan];
      if (dayDone) ctx = "done"; else if (e.track === "manzil" && st && st.left === 1) { ctx = "cycle"; vars.material = title(m, e.p); }
      else ctx = {sabaq: "new", sabqi: "consolidate", manzil: "revise"}[e.track] || "patience"; }
    else if (dayDone) ctx = "done";
    if (conf && conf.e.track === "manzil" && m.st[conf.e.plan] && m.st[conf.e.plan].left === 1) { ctx = "cycle"; vars.material = title(m, conf.e.p); }
    const msg = ctx && mv !== "hidden" ? ZAD.pick(ctx, m.TODAY, ui.local.zs || 0) : null;
    const zline = msg ? `<p class="qb-zdone"><span class="qb-zad-k">${K.icon("feather", null, 16)}${esc(L("زاد الحافظ", "Zad al-Hafiz"))}</span>${esc(ZAD.fill(L(msg.ar, msg.en), Object.assign(zadVars(m), vars)))}</p>` : "";
    const e = conf ? conf.e : null;
    const what = e ? (e.track === "sabaq" ? L("اتضافت لمحفوظك، واتحطت في الربط للأيام الجاية.", "Added to your memorization and to consolidation for the coming days.")
      : e.track === "manzil" ? L("اتحسبت في دورة المراجعة. علامة الختمة ما اتحركتش.", "Counted in the revision cycle. The khatma bookmark did not move.") : L("اتحسبت في جدول الربط.", "Counted in the consolidation schedule.")) : "";
    const nextLine = next && !dayDone && next.type !== "m" ? `<div class="qb-nextup"><p class="qb-dim">${esc(L("اللي بعده على الخريطة", "Next on the map"))}</p><p class="qb-nx t-${next.tone}"><span class="qb-disc sm" aria-hidden="true">${esc(next.key)}</span>${psg(next.ranges)} <span class="qb-dim">· ${esc(next.e.track ? K.track(next.e.track) : "")}</span></p>${startBtn(next.e)}</div>`
      : m.tomorrow.length ? `<p class="qb-par">${esc(L("بكرة بتبدأ من", "Tomorrow starts at"))} ${psg(m.tomorrow[0].ranges)}.</p>` : "";
    return `<section class="qb-detail qb-complete" aria-labelledby="qb-dt" data-autofocus tabindex="-1"><p class="qb-eyebrow ok">${K.icon("check", null, 16)}<span class="qb-tk">${esc(e ? L("اتسجّل دلوقتي", "Recorded just now") : L("ورد النهارده اتأكد كله", "Today's portion is all confirmed"))}</span></p>` +
      `<h2 class="qb-psg" id="qb-dt">${e ? psg(e.ranges) : esc(L(`${pl(work.length, W.session)} اتسجّلوا`, `${pl(work.length, W.session)} recorded`))}</h2>${what ? `<p class="qb-par">${esc(what)}</p>` : ""}${zline}${nextLine}` +
      (e ? `<p class="qb-fine"><button type="button" class="qb-link"${go("confirm", {sid: e.id})}>${esc(L("عدّل اللي اتسجّل", "Correct what was recorded"))}</button></p>` : "") + `</section>`;
  }

  /* ---------- the hero gallery (prototype-only) ---------- */
  function scrHeroes(m, ui){
    const nx = m.today.find(e => e.status !== "done") || m.today[0];
    const ctxs = Object.keys(ZAD.CTX);
    const cells = ctxs.map(c => { const msg = ZAD.pick(c, m.TODAY, 0), vars = {next: zadVars(m).next, surah: sur(18), juz: 30, material: L("آخر خمسة أجزاء", "the last five juz")};
      const where = c === "done" || c === "surah" || c === "juz" || c === "cycle" ? L("بعد التأكيد، مكان تفاصيل الجلسة", "after confirming, in place of the session detail") : L("جنب الجلسة المختارة على الخريطة", "beside the selected session on the map");
      return `<li class="qb-hg"><p class="qb-hg-k">${esc(L(ZAD.CTX[c].ar, ZAD.CTX[c].en))} <span class="qb-dim">· ${esc(where)}</span></p>` +
        (nx && c !== "first" ? `<p class="qb-hg-s t-${TONE[nx.track]}"><span class="qb-disc xs" aria-hidden="true">1</span>${psg(nx.ranges)}</p>` : "") +
        (msg ? `<p class="qb-zad-t">${esc(ZAD.fill(L(msg.ar, msg.en), vars))}</p><p class="qb-fine">${esc(msg.id)}${msg.owner ? esc(L(" · من أمثلة صاحب التطبيق", " · one of the owner's examples")) : ""}</p>` : `<p class="qb-quietp">${esc(L("مفيش رسالة للحالة دي في المسودة.", "No draft message for this situation."))}</p>`) + `</li>`; }).join("");
    return frame("heroes", head(esc(L("زاد الحافظ: الرسالة في كل حالة", "Zad al-Hafiz: the line in each situation")), esc(L("معرض للنموذج بس، مش شاشة في التطبيق. الرسائل مسودات توضيحية؛ D بيكتب الكتالوج.", "A prototype-only gallery, not a screen in the app. Messages are illustrative drafts; D writes the catalogue.")), `<span class="qb-proto">${esc(L("نموذج", "Prototype"))}</span>`) +
      `<p class="qb-par">${esc(L(`الحالة اللي النموذج شايفها للتجربة دي: ${L(ZAD.CTX[ZAD.situation(m)].ar, ZAD.CTX[ZAD.situation(m)].en)}. الرسالة سطر هادي جنب العلامة المختارة، ثابت طول اليوم، من غير صورة ولا كارت.`, `The situation the prototype sees for this fixture: ${ZAD.CTX[ZAD.situation(m)].en}. The line sits quietly beside the selected pin, stable for the day, with no card or picture.`))}</p>` +
      `<section class="qb-sec" aria-labelledby="qb-hv">${h2("qb-hv", esc(L("التلات أشكال حسب تفضيلك", "The three forms, by preference")))}<div class="qb-hvar"><div><p class="qb-hg-k">${esc(L("كامل", "Full"))}</p>${zadHero(m, Object.assign({}, ui, {local: {}, state: Object.assign({}, ui.state, {m: "full"})}))}</div><div><p class="qb-hg-k">${esc(L("مختصر", "Reduced"))}</p>${zadHero(m, Object.assign({}, ui, {local: {}, state: Object.assign({}, ui.state, {m: "reduced"})}))}</div><div><p class="qb-hg-k">${esc(L("مخفي", "Hidden"))}</p><p class="qb-quietp">${esc(L("ولا سطر. الخريطة والجلسة بس.", "No line at all. Only the map and the session."))}</p></div></div></section>` +
      `<section class="qb-sec" aria-labelledby="qb-hl">${h2("qb-hl", esc(L("كل الحالات", "Every situation")))}<ul class="qb-hgl">${cells}</ul></section>`);
  }

  /* ---------- the reader: session resolution, the session bar, the position rail ---------- */
  function readerSession(m, ui){
    if (ui.local.read) return null;
    const all = m.today.concat(m.teacher.map(s => Object.assign({track: null}, s)));
    return (ui.local.sid && all.find(x => x.id === ui.local.sid)) || m.today.find(x => x.status === "partial") || m.today.find(x => x.status !== "done") || m.teacher.find(x => x.status !== "done") || null;
  }
  const pageRange = pg => [Q.PAGE_START[pg - 1], pg < 604 ? Q.PAGE_START[pg] - 1 : Q.TOTAL];
  function curOf(e, ui){ if (ui.local.cur) return ui.local.cur; const open = Q.subtract(e.ranges, e.done); return gStart(open.length ? open : e.ranges); }
  const MODES_R = {read: {ar: "التلاوة", en: "Reading"}, memo: {ar: "الحفظ", en: "Memorization"}, cons: {ar: "التثبيت", en: "Consolidation"}, rev: {ar: "المراجعة", en: "Revision"}, self: {ar: "التسميع الذاتي", en: "Self-recitation"}};
  const kindMode = e => !e ? "read" : e.track === "sabaq" ? "memo" : e.track === "sabqi" ? "cons" : e.track === "manzil" ? "rev" : "self";
  function sessBar(m, ui, e, screen){
    const focus = !ui.chromeOn, mode = screen === "guided" ? "memo" : screen === "recite" ? "self" : (ui.local.mode || kindMode(e));
    const modeSel = `<label class="qb-msel"><span class="sr">${esc(L("الوضع", "Mode"))}</span><select data-chg="mode" aria-label="${esc(L("الوضع", "Mode"))}">${Object.keys(MODES_R).map(k => `<option value="${k}"${k === mode ? " selected" : ""}>${esc(L(MODES_R[k].ar, MODES_R[k].en))}</option>`).join("")}</select></label>`;
    const focusBtn = `<button type="button" class="qb-ib"${act("focus")} aria-pressed="${focus}" aria-label="${esc(focus ? L("رجّع أدوات التطبيق (Esc)", "Bring back the app controls (Esc)") : L("وضع التركيز", "Focus mode"))}" title="${esc(L("وضع التركيز", "Focus mode"))}">${K.icon("focus")}</button>`;
    if (!e){ const r = m.reading;
      return `<div class="qb-sbar${focus ? " dark" : ""}" role="region" aria-label="${esc(L("القراءة", "Reading"))}"><div class="qb-sbar-r1"><button type="button" class="qb-ib"${go("wird", null, "exit")} aria-label="${esc(L("رجوع لوردي", "Back to My Daily Quran"))}">${K.icon("close")}</button><div class="qb-sbar-t"><p class="qb-sbar-k">${esc(K.track("read"))}</p><h1 class="qb-sbar-h">${esc(L(`علامة الختمة: صفحة ${r.page}`, `Khatma bookmark: page ${r.page}`))}</h1></div>${modeSel}${focusBtn}</div></div>`; }
    const open = Q.subtract(e.ranges, e.done), cur = curOf(e, ui), tone = e.track ? TONE[e.track] : "tch";
    const prog = e.done.length ? `${esc(L("اتأكد", "Confirmed"))} ${psg(e.done)} · ${esc(L("فاضل", "left"))} ${psg(open)}` : `${esc(L("لسه ما اتأكدش حاجة", "Nothing confirmed yet"))} · ${esc(pl(Q.count(e.ranges), W.ayah))}`;
    const list = m.today.filter(x => x.status !== "done"), i = list.findIndex(x => x.id === e.id);
    const prevS = i > 0 ? list[i - 1] : null, nextS = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
    return `<div class="qb-sbar t-${tone}${focus ? " dark" : ""}" role="region" aria-label="${esc(L("شريط الجلسة", "Session bar"))}"><div class="qb-sbar-r1">` +
      `<button type="button" class="qb-ib"${go("wird", null, "exit")} aria-label="${esc(L("خروج من الجلسة", "Leave the session"))}" title="${esc(L("خروج", "Leave"))}">${K.icon("close")}</button>` +
      `<div class="qb-sbar-t"><p class="qb-sbar-k"><span class="qb-dot" aria-hidden="true"></span>${esc(e.track ? K.track(e.track) : L("تسميع للمحفظ", "Teacher's recitation"))}</p><h1 class="qb-sbar-h">${psg(e.ranges)}</h1></div>${modeSel}${focusBtn}</div>` +
      `<div class="qb-sbar-r2"><p class="qb-sbar-p" aria-live="polite">${prog}</p>` +
      `<span class="qb-sbar-nav">${prevS ? `<button type="button" class="qb-ib"${go(screen, {sid: prevS.id}, "psg-prev")} aria-label="${esc(L("المقطع اللي قبله: ", "Previous passage: ") + K.range(prevS.ranges))}">${arw("b")}</button>` : ""}${nextS ? `<button type="button" class="qb-ib"${go(screen, {sid: nextS.id}, "psg-next")} aria-label="${esc(L("المقطع اللي بعده: ", "Next passage: ") + K.range(nextS.ranges))}">${arw("f")}</button>` : ""}</span>` +
      `<button type="button" class="qb-btn pri"${go("confirm", {sid: e.id, marks: ui.local.rm || ui.local.gm || []}, "rec")} aria-label="${esc(L("سجّل اللي خلصته", "Record what you did"))}">${K.icon("check", null, 18)}<span>${esc(L("سجّل", "Record"))}</span></button></div></div>`;
  }
  /* the slim position rail: where you are inside the session's range, what is confirmed; rub' marks as the Mushaf's star */
  function rail(m, e, cur, pg, o){
    const opt = o || {};
    if (!e){ const pos = (pg - 1) / 603, bm = (m.reading.page - 1) / 603;
      const ticks = JZ.map(z => `<b style="inset-block-start:${pct((Q.unitOf(z.a).page - 1) / 603)}"></b>`).join("");
      return `<div class="qb-rail" role="img" aria-label="${esc(L(`صفحة ${pg} من 604؛ علامة الختمة صفحة ${m.reading.page}`, `Page ${pg} of 604; khatma bookmark page ${m.reading.page}`))}"><span class="qb-rail-e">1</span><div class="qb-rail-b">${ticks}<span class="qb-rail-bm" style="inset-block-start:${pct(bm)}">${K.icon("bookmark", null, 12)}</span><span class="qb-rail-cur" style="inset-block-start:${pct(pos)}"></span></div><span class="qb-rail-e">604</span></div>`; }
    const rs = Q.normalize(e.ranges), total = Q.count(rs);
    const ord = g => { let n = 0; for (const [a, b] of rs){ if (g > b) n += b - a + 1; else return g >= a ? n + g - a : n; } return n; };
    const seg = (set, cls) => Q.intersect(set, rs).map(([a, b]) => `<i class="${cls}" style="inset-block-start:${pct(ord(a) / total)};height:max(2px,${pct((b - a + 1) / total)})"></i>`).join("");
    const [p0, p1] = pageRange(pg), win = Q.intersect([[p0, p1]], rs);
    const stars = Q.RUB_START.filter(g => g > rs[0][0] && g <= rs[rs.length - 1][1] && Q.has(rs, g)).map(g => `<span class="qb-rail-st" style="inset-block-start:${pct(ord(g) / total)}">${star()}</span>`).join("");
    const revealed = opt.revealed ? seg(Q.normalize([...opt.revealed].map(g => [g, g])), "rv") : "";
    const marks = (opt.marks || []).map(x => `<span class="qb-rail-mk" style="inset-block-start:${pct(ord(x.g) / total)}"></span>`).join("");
    const label = L(`المقطع ${K.range(rs)}: ${e.done.length ? "اتأكد " + K.range(e.done) : "لسه ما اتأكدش حاجة"}؛ انت عند ${at(cur)}`, `Passage ${K.range(rs)}: ${e.done.length ? "confirmed " + K.range(e.done) : "nothing confirmed yet"}; you are at ${at(cur)}`);
    return `<div class="qb-rail" role="img" aria-label="${esc(label)}"><span class="qb-rail-e">${esc(N(Q.sa(rs[0][0])[1]))}</span><div class="qb-rail-b">${seg(rs, "op")}${seg(e.done, "ok")}${revealed}${win.length ? `<span class="qb-rail-win" style="inset-block-start:${pct(ord(win[0][0]) / total)};height:${pct(Q.count(win) / total)}"></span>` : ""}${stars}${marks}<span class="qb-rail-cur" style="inset-block-start:${pct((ord(cur) + 0.5) / total)}"></span></div><span class="qb-rail-e">${esc(N(Q.sa(rs[rs.length - 1][1])[1]))}</span></div>`;
  }
  /* one Mushaf page in text mode, from quran.json through K.ayahs; nothing outside the range is dimmed */
  function pageText(m, pg, o){
    const opt = o || {}, [g0, g1] = pageRange(pg); let out = "", g = g0;
    while (g <= g1){ const [s, a] = Q.sa(g), last = Math.min(g1, Q.SURAH_START[s - 1] + Q.AYAHS[s - 1] - 1), a2 = Q.sa(last)[1];
      if (a === 1) out += `<p class="qb-sura" role="heading" aria-level="2">${K.surahTitle(s)}</p>${s !== 1 && s !== 9 ? K.basmala() : ""}`;
      let html = K.ayahs(s, a, a2, {marks: m.marks, tabbable: true, cur: opt.cur, hide: opt.hide && opt.hideAll, revealed: opt.revealed});
      if (opt.only) html = html.replace(/<span class="qj-aya[^"]*" data-g="(\d+)"[\s\S]*?<\/span><\/span> /g, (x, gg) => (Q.has(opt.only, +gg) ? x : ""));
      if (opt.actOn) html = html.replace(/<span class="qj-aya([^"]*)" data-g="(\d+)"/g, (x, c, gg) => `<span class="qj-aya${c}" data-act="${opt.actOn}" data-k="${gg}" data-g="${gg}"`);
      out += `<p class="qj-text qb-text">${html}</p>`; g = last + 1; }
    return out;
  }
  function pageNav(pg, screen, extra){
    const loc = Q.unitOf(Q.PAGE_START[pg - 1]);
    return `<nav class="qb-pnav" aria-label="${esc(L("الصفحات", "Pages"))}"><button type="button" class="qb-btn"${act("pg", pg - 1)} ${pg <= 1 ? "disabled" : ""} aria-label="${esc(L(`الصفحة اللي قبلها، صفحة ${pg - 1}`, `Previous page, page ${pg - 1}`))}">${arw("b")}<span>${esc(L(`صفحة ${Math.max(1, pg - 1)}`, `Page ${Math.max(1, pg - 1)}`))}</span></button>` +
      `<span class="qb-pnum" aria-current="page">${esc(L(`صفحة ${pg} · الجزء ${loc.juz}`, `Page ${pg} · Juz ${loc.juz}`))}</span><button type="button" class="qb-btn"${act("pg", pg + 1)} ${pg >= 604 ? "disabled" : ""} aria-label="${esc(L(`الصفحة اللي بعدها، صفحة ${pg + 1}`, `Next page, page ${pg + 1}`))}"><span>${esc(L(`صفحة ${Math.min(604, pg + 1)}`, `Page ${Math.min(604, pg + 1)}`))}</span>${arw("f")}</button></nav>${extra || ""}`;
  }
  function readerTools(m, ui, e){
    if (!ui.local.tools) return "";
    const fs = ui.local.fs || 25, pm = ui.local.pm || "text";
    return `<div class="qb-tools" id="qb-tools"><div class="qb-seg" role="group" aria-label="${esc(L("طريقة العرض", "View"))}"><button type="button"${act("pm", "text")} aria-pressed="${pm === "text"}">${esc(L("النص", "Text"))}</button><button type="button"${act("pm", "page")} aria-pressed="${pm === "page"}">${esc(L("صفحة المصحف", "Mushaf page"))}</button></div>` +
      `<div class="qb-stepper" role="group" aria-label="${esc(L("حجم الخط", "Font size"))}"><button type="button" class="qb-ib"${act("fs", "-")} aria-label="${esc(L("خط أصغر", "Smaller text"))}"><bdi dir="ltr">A−</bdi></button><output>${fs}</output><button type="button" class="qb-ib"${act("fs", "+")} aria-label="${esc(L("خط أكبر", "Larger text"))}"><bdi dir="ltr">A+</bdi></button></div>` +
      `<label class="qb-fld"><span>${esc(L("القارئ", "Reciter"))}</span><select aria-label="${esc(L("القارئ", "Reciter"))}"><option>${esc(L("الحصري (مجوّد)", "Al-Husary (mujawwad)"))}</option><option>${esc(L("المنشاوي", "Al-Minshawi"))}</option><option>${esc(L("عبد الباسط", "Abdul Basit"))}</option><option>${esc(L("العفاسي", "Alafasy"))}</option><option>${esc(L("الحذيفي", "Al-Hudhaify"))}</option></select></label>` +
      `<button type="button" class="qb-btn"${act("audio")}>${K.icon("ear")}<span>${esc(L("استمع للمقطع", "Listen to the passage"))}</span></button>` +
      `<p class="qb-fine">${esc(L("الصوت مش بيشتغل في النموذج (كان هيكلّم everyayah.com). في التطبيق: الصوت من نفس القرّاء الخمسة، وأوفلاين بس لو اتحمّل. التحميل للأوفلاين، البحث، المفضلة وشريط الآية زي ما هم.", "Audio does not play in the prototype (it would call everyayah.com). In the app: the same five reciters, offline only when downloaded. Offline download, search, favourites and the ayah bar stay as they are."))}</p></div>`;
  }

  /* ---------- المصحف: a focused session ---------- */
  function scrMushaf(m, ui, o){
    const opt = o || {}, e = readerSession(m, ui), cur = e ? curOf(e, ui) : 0;
    const pg = ui.local.pg || (e ? Q.unitOf(cur).page : Math.max(1, m.reading.page)), pm = ui.local.pm || "text";
    const fs = ui.local.fs || 25;
    const body = pm === "page" ? `<figure class="qb-pimg"><img src="../../../mushaf/page${String(pg).padStart(3, "0")}.png" alt="${esc(L(`صورة صفحة ${pg} من المصحف`, `Image of Mushaf page ${pg}`))}" width="456" height="654" loading="lazy"><figcaption>${esc(L("صورة الصفحة من غير أي علامات عليها: مفيش إحداثيات للآيات، فالتعليم والإخفاء في وضع النص بس.", "The page image carries no marks: there are no ayah coordinates, so marking and hiding happen in text mode only."))} <button type="button" class="qb-link"${act("pm", "text")}>${esc(L("اعرض النص", "Show the text"))}</button></figcaption></figure>`
      : `<div class="qb-page" style="--qb-q:${fs}px" data-sess="${e ? esc(JSON.stringify(e.ranges)) : ""}" data-done="${e ? esc(JSON.stringify(e.done)) : ""}">${pageText(m, pg, {cur})}</div>`;
    const start = e && e.track === "sabaq" ? `<button type="button" class="qb-btn"${go("guided", {sid: e.id})}>${K.icon("repeat")}<span>${esc(L("الحفظ الموجّه", "Guided memorization"))}</span></button>` : e ? `<button type="button" class="qb-btn"${go("recite", {sid: e.id})}>${K.icon("eyeoff")}<span>${esc(L("سمّع لنفسك", "Recite to yourself"))}</span></button>` : "";
    const note = e ? `<p class="qb-rnote">${esc(L(`الجلسة فتحت عند أول آية مفتوحة: ${at(cur)}. فتح الصفحات والاستماع والتقليب ما بيسجّلش حاجة. علامة الختمة (صفحة ${m.reading.page}) ما بتتحركش.`, `The session opened at its first open ayah: ${at(cur)}. Opening pages, listening and turning pages record nothing. The khatma bookmark (page ${m.reading.page}) does not move.`))}</p>`
      : `<p class="qb-rnote">${esc(m.flags.done ? L("ورد النهارده اتأكد كله؛ ده المصحف للقراءة عند علامة الختمة.", "Today's portion is all confirmed; this is the Mushaf for reading, at the khatma bookmark.") : L("مفيش جلسة مفتوحة؛ ده المصحف للقراءة عند علامة الختمة.", "No open session; this is the Mushaf for reading, at the khatma bookmark."))}</p>`;
    const toolsBtn = `<button type="button" class="qb-link"${act("tools")} aria-expanded="${!!ui.local.tools}" aria-controls="qb-tools">${K.icon("more", null, 16)}${esc(L("أدوات القراءة", "Reading tools"))}</button>`;
    const rlg = e && pm === "text" ? `<p class="qb-legend qb-rlg"><span class="qb-lg"><span class="qb-sw op" aria-hidden="true"></span>${esc(L("فاضل في الجلسة", "left in the session"))}</span>${e.done.length ? `<span class="qb-lg"><span class="qb-sw okl" aria-hidden="true"></span>${esc(L("اتأكد", "confirmed"))}</span>` : ""}<span class="qb-lg"><span class="qb-sw cur" aria-hidden="true"></span>${esc(L("انت هنا", "you are here"))}</span></p>` : "";
    const inner = sessBar(m, ui, e, "mushaf") + `<div class="qb-reader t-${e ? (e.track ? TONE[e.track] : "tch") : "read"}"><div class="qb-rmain">${note}${rlg}<div class="qb-rtools">${start}${toolsBtn}</div>${readerTools(m, ui, e)}${body}${pageNav(pg, "mushaf")}</div>${rail(m, e, cur, pg)}</div>`;
    if (opt.bg) return inner;
    return frame("mushaf", inner, !ui.chromeOn ? "qb-focus" : "");
  }

  /* ---------- guided memorization: استمع ← كرّر ← سمّع ← اربط, ayah by ayah, in text mode ---------- */
  const STEPS = [{ar: "استمع", en: "Listen", i: "ear"}, {ar: "كرّر", en: "Repeat", i: "repeat"}, {ar: "سمّع", en: "Recite", i: "eyeoff"}, {ar: "اربط", en: "Link", i: "link"}];
  function ayahList(set){ const out = []; Q.normalize(set).forEach(([a, b]) => { for (let g = a; g <= b; g++) out.push(g); }); return out; }
  function guidedSession(m, ui){
    if (ui.local.sid){ const e = m.today.find(x => x.id === ui.local.sid); if (e) return {e}; }
    const e = m.today.find(x => x.track === "sabaq" && x.status !== "done"); if (e) return {e};
    const d = m.today.find(x => x.track === "sabaq"); if (d) return {e: d, done: true};
    const sab = m.plans.find(p => p.track === "sabaq"); if (sab && sab.state === "paused") return {paused: sab};
    if (sab && m.st[sab.id].next) return {e: Object.assign({track: "sabaq", p: sab, plan: sab.id, done: [], status: "planned", ranges: m.st[sab.id].next.ranges, id: "next-" + sab.id}), later: true};
    return {};
  }
  function emptyReader(m, screen, h, p, links){
    return frame(screen, head(esc(h), esc(p)) + `<div class="qb-empty"><p class="qb-par">${esc(p)}</p><div class="qb-actrow">${links}</div></div>`);
  }
  function scrGuided(m, ui){
    const gs = guidedSession(m, ui);
    if (gs.paused) return emptyReader(m, "guided", L("الحفظ الموجّه", "Guided memorization"), L(`الحفظ الجديد متوقف مؤقتًا عند ${at(gStart(m.prog[gs.paused.id].remaining))}. المراجعة شغالة.`, `New memorization is paused at ${at(gStart(m.prog[gs.paused.id].remaining))}. Revision goes on.`), `<button type="button" class="qb-primary"${go("wird")}>${esc(L("رجوع لوردي", "Back to My Daily Quran"))}</button>`);
    if (!gs.e) return emptyReader(m, "guided", L("الحفظ الموجّه", "Guided memorization"), L("مفيش حفظ جديد في خطتك. الحفظ الموجّه بيشتغل على جلسة حفظ جديد.", "There is no new memorization in your plans. Guided memorization works on a new-memorization session."), `<button type="button" class="qb-primary"${go("builder", {mode: 1})}>${esc(L("ابدأ خطة حفظ", "Start a memorization plan"))}</button>`);
    const e = gs.e, list = ayahList(e.ranges), open = ayahList(Q.subtract(e.ranges, e.done));
    const gi = Math.max(0, Math.min(list.length - 1, ui.local.gi !== undefined ? ui.local.gi : Math.max(0, list.indexOf(open[0])))), g = list[gi], [s, a] = Q.sa(g);
    const step = ui.local.gst || 1, reps = (e.p && e.p.reps) || P.METHOD.sabaq.reps, linkN = 10, count = ui.local.gc || 0, done = new Set(ui.local.gdone || []);
    const strip = `<ol class="qb-steps" aria-label="${esc(L("خطوات الآية", "Steps for this ayah"))}">${STEPS.map((x, k) => `<li><button type="button"${act("gst", k + 1)} aria-current="${step === k + 1 ? "step" : "false"}" class="${done.has(gi + ":" + (k + 1)) ? "ok" : ""}"><span class="qb-stn">${N(k + 1)}</span>${K.icon(x.i, null, 16)}<span>${esc(L(x.ar, x.en))}</span></button></li>`).join("")}</ol>`;
    const hide = step === 3 && !ui.local.grev;
    const text = step === 4 && gi > 0 ? K.ayahs(...Q.sa(list[gi - 1]), Q.sa(list[gi - 1])[1], {}) + K.ayahs(s, a, a, {cur: g, tabbable: true}) : K.ayahs(s, a, a, {cur: g, tabbable: true, hide, revealed: new Set()});
    let panel;
    if (step === 1) panel = `<p class="qb-par">${esc(L("اسمع الآية من القارئ اللي اخترته، مرة أو أكتر.", "Listen to the ayah from your chosen reciter, once or more."))}</p><button type="button" class="qb-btn"${act("audio")}>${K.icon("ear")}<span>${esc(L("استمع للآية", "Listen to the ayah"))}</span></button><p class="qb-fine">${esc(L("الصوت مش بيشتغل في النموذج (كان هيكلّم everyayah.com). أوفلاين من غير ملف محفوظ: الخطوة دي تتخطّى.", "Audio does not play in the prototype (it would call everyayah.com). Offline without a saved file, this step can be skipped."))}</p>`;
    else if (step === 2 || step === 4){ const max = step === 2 ? reps : linkN;
      panel = `<div class="qb-counter"><button type="button" class="qb-cnt"${act("gc", "+")} aria-label="${esc(L(`عدّ تكرار، ${count} من ${max}`, `Count a repetition, ${count} of ${max}`))}"><span class="qb-cnt-n">${N(count)}</span><span class="qb-cnt-d">${esc(L(`من ${max}`, `of ${max}`))}</span></button><button type="button" class="qb-link"${act("gc", "0")}>${esc(L("صفّر", "Reset"))}</button></div>` +
        `<p class="qb-fine">${esc(step === 2 ? L(`${reps} مرة لكل آية من إعداد الخطة؛ تقدر تغيّره. العدّ على الشاشة بس ومش بيتسجّل.`, `${reps} times per ayah from the plan's setting; you can change it. The count stays on screen and is not recorded.`) : L("اقرا الآية دي مع اللي قبلها، 10 مرات. العدد يتغيّر.", "Recite this ayah with the one before it, 10 times. The count can be changed."))}</p>`; }
    else panel = `<p class="qb-par">${esc(L("سمّع الآية من حفظك، وبعدين اكشفها تتأكد.", "Recite the ayah from memory, then reveal it to check."))}</p><button type="button" class="qb-btn"${act("grev")} aria-pressed="${!!ui.local.grev}">${K.icon(ui.local.grev ? "eyeoff" : "eye")}<span>${esc(ui.local.grev ? L("اخفي الآية", "Hide the ayah") : L("اكشف الآية", "Reveal the ayah"))}</span></button>`;
    const marked = (ui.local.gm || []).some(x => x.g === g);
    const inner = sessBar(m, ui, e, "guided") + `<div class="qb-reader t-new"><div class="qb-rmain">` + (gs.later ? `<p class="qb-rnote">${esc(L("ده الجزء الجاي من خطتك؛ التمرين هنا ما بيسجّلش حاجة.", "This is your plan's next portion; practising here records nothing."))}</p>` : gs.done ? `<p class="qb-rnote">${esc(L("الجلسة دي اتأكدت النهارده؛ التمرين هنا ما بيسجّلش حاجة.", "This session was confirmed today; practising here records nothing."))}</p>` : "") +
      `<p class="qb-gpos">${esc(L(`الآية ${gi + 1} من ${list.length}`, `Ayah ${gi + 1} of ${list.length}`))} <span class="qb-dim">· ${esc(at(g))}</span></p>${strip}` +
      `<div class="qb-gtext qj-text" style="--qb-q:${ui.local.fs || 30}px">${text}</div><div class="qb-gpanel">${panel}</div>` +
      `<div class="qb-gnav"><button type="button" class="qb-btn"${act("gi", gi - 1)} ${gi <= 0 ? "disabled" : ""}>${arw("b")}<span>${esc(L("الآية اللي قبلها", "Previous ayah"))}</span></button><button type="button" class="qb-btn"${act("gnext")}><span>${esc(step < 4 ? L("الخطوة الجاية", "Next step") : gi < list.length - 1 ? L("الآية الجاية", "Next ayah") : L("خلصت المقطع", "Passage finished"))}</span>${arw("f")}</button></div>` +
      `<div class="qb-gside"><button type="button" class="qb-link"${act("gmark", g)} aria-pressed="${marked}">${K.icon("flag", null, 16)}${esc(marked ? L("متعلّمة صعبة", "Marked difficult") : L("علّم الآية صعبة", "Mark this ayah difficult"))}</button><button type="button" class="qb-link"${go("confirm", {sid: e.id, teacher: 1})}>${K.icon("teacher", null, 16)}${esc(L("سمّعت للمحفظ؟ سجّل على طول", "Recited to your teacher? Record directly"))}</button></div>` +
      `<p class="qb-fine">${esc(L("أي خطوة تتخطّى. التقدّم في الخطوات بيفضل لو قفلت، بس مش بيتسجّل حفظ غير لما تأكّد.", "Any step can be skipped. Your step is kept if you leave, but nothing counts as memorized until you confirm."))}</p></div>` +
      guideRail(list, gi, done, e) + `</div>`;
    return frame("guided", inner, !ui.chromeOn ? "qb-focus" : "");
  }
  function guideRail(list, gi, done, e){
    const doneSet = new Set(ayahList(e.done));
    return `<ol class="qb-grail" aria-label="${esc(L("آيات المقطع", "Ayahs of the passage"))}">${list.map((g, k) => { const n = [1, 2, 3, 4].filter(s => done.has(k + ":" + s)).length;
      return `<li class="${k === gi ? "cur" : ""}${doneSet.has(g) ? " ok" : ""}"><button type="button"${act("gi", k)} aria-current="${k === gi ? "true" : "false"}" aria-label="${esc(L(`الآية ${Q.sa(g)[1]}${doneSet.has(g) ? "، اتأكدت" : ""}${n ? `، ${n} من 4 خطوات` : ""}`, `Ayah ${Q.sa(g)[1]}${doneSet.has(g) ? ", confirmed" : ""}${n ? `, ${n} of 4 steps` : ""}`))}"><span>${N(Q.sa(g)[1])}</span><i style="--n:${n}"></i></button></li>`; }).join("")}</ol>`;
  }

  /* ---------- self-recitation: hide the verified text, reveal by ayah or by passage, mark difficult ---------- */
  function reciteSession(m, ui){
    if (ui.local.sid){ const all = m.today.concat(m.teacher.map(s => Object.assign({track: null}, s))); const e = all.find(x => x.id === ui.local.sid); if (e) return e; }
    return m.today.find(x => (x.track === "sabqi" || x.track === "manzil") && x.status !== "done") || m.today.find(x => x.status !== "done") || m.teacher.find(x => x.status !== "done") || m.today[0] || null;
  }
  function scrRecite(m, ui){
    let e = reciteSession(m, ui);
    if (!e && ui.local.rs){ const s = ui.local.rs; e = {id: "free-" + s, track: null, ranges: Q.surah(s), done: [], status: "planned", free: true}; }
    if (!e){ const full = m.surahs.filter(c => c.state === "full").slice(-12).reverse();
      return emptyReader(m, "recite", L("التسميع الذاتي", "Self-recitation"), full.length ? L("مفيش جلسة مراجعة النهارده. اختار سورة من محفوظك تسمّعها لنفسك؛ ده ما بيسجّلش حاجة.", "No revision session today. Pick a surah from your memorization to recite to yourself; this records nothing.") : L("سجّل محفوظك الأول، أو اعمل خطة مراجعة.", "Record your memorization first, or make a revision plan."),
        full.length ? full.map(c => `<button type="button" class="qb-btn"${act("rs", c.n)}>${esc(sur(c.n))}</button>`).join("") : `<button type="button" class="qb-primary"${go("hifz")}>${esc(L("سجّل محفوظك", "Record what you know"))}</button>`); }
    const revealed = new Set(ui.local.rv || []), cur = ui.local.rc || curOf(e, ui), pg = ui.local.pg || Q.unitOf(cur).page, marks = ui.local.rm || [];
    const inRange = Q.intersect([pageRange(pg)], e.ranges), all = ayahList(e.ranges);
    const text = inRange.length ? pageText(m, pg, {only: e.ranges, hide: true, hideAll: true, revealed, cur, actOn: "rv"}) : `<p class="qb-quietp">${esc(L("الصفحة دي برّه المقطع.", "This page is outside the passage."))}</p>`;
    const nRev = all.filter(g => revealed.has(g)).length, mk = marks.find(x => x.g === cur);
    const inner = sessBar(m, ui, e, "recite") + `<div class="qb-reader t-${e.track ? TONE[e.track] : "tch"}"><div class="qb-rmain">` +
      `<p class="qb-rnote">${esc(L("النص مخفي. سمّع من حفظك، ودوس على أي آية تكشفها، أو اكشف المقطع كله. الكشف مش تقييم ومش بيتسجّل.", "The text is hidden. Recite from memory and tap any ayah to reveal it, or reveal the whole passage. Revealing is not an evaluation and is not recorded."))}</p>` +
      `<div class="qb-rtools"><button type="button" class="qb-btn"${act("rvall")}>${K.icon("eye")}<span>${esc(L("اكشف المقطع كله", "Reveal the whole passage"))}</span></button><button type="button" class="qb-btn"${act("rvnone")} ${nRev ? "" : "disabled"}>${K.icon("eyeoff")}<span>${esc(L("اخفي تاني", "Hide again"))}</span></button>` +
      `<span class="qb-dim qb-rvc" aria-live="polite">${esc(L(`اتكشف ${N(nRev)} من ${N(all.length)}`, `${N(nRev)} of ${N(all.length)} revealed`))}</span></div>` +
      `<div class="qb-page qb-hidepage" style="--qb-q:${ui.local.fs || 25}px">${text}</div>` +
      `<div class="qb-mkbar" role="group" aria-label="${esc(L("علّم الآية الحالية", "Mark the current ayah"))}"><span class="qb-dim">${esc(L("الآية الحالية:", "Current ayah:"))} ${esc(at(cur))}</span>${["forgot", "similar"].map(t => `<button type="button" class="qb-btn"${act("rmark", t)} aria-pressed="${!!(mk && mk.tag === t)}">${tagGlyph(t)}<span>${esc(L(K.MARK[t].ar, K.MARK[t].en))}</span></button>`).join("")}</div>` +
      pageNav(pg, "recite") + `</div>${rail(m, e, cur, pg, {revealed, marks})}</div>`;
    return frame("recite", inner, !ui.chromeOn ? "qb-focus" : "");
  }

  /* ---------- the confirm sheet ---------- */
  function scrConfirm(m, ui){
    const e = readerSession(m, ui) || (ui.local.sid ? m.today.find(x => x.id === ui.local.sid) : null) || m.today[m.today.length - 1] || null;
    const bg = `<div class="qb-sheet-bg" inert>${frame("mushaf", scrMushaf(m, Object.assign({}, ui, {local: Object.assign({}, ui.local, {tools: 0})}), {bg: true}))}</div>`;
    if (!e) return bg + sheetWrap(L("مفيش حاجة تتسجّل", "Nothing to record"), `<p class="qb-par">${esc(L("مفيش جلسة مفتوحة النهارده. لما تعمل خطة أو يجيلك واجب من المحفظ، هتسجّله من هنا.", "No session is open today. Once you have a plan or a teacher's assignment, you record it here."))}</p><div class="qb-actrow"><button type="button" class="qb-primary"${go("plans")}>${esc(L("خطتي", "My Plans"))}</button></div>`);
    const correcting = e.status === "done", mode = ui.local.cm || (correcting ? "all" : "all"), rs = Q.normalize(e.ranges), open = Q.subtract(rs, e.done);
    const pieces = e.items && e.items.length > 1 ? e.items : null, chosen = new Set(ui.local.cpc || (pieces ? pieces.map((_, k) => k) : []));
    const toG = ui.local.cto || gStart(open.length ? open : rs), last = gEnd(rs);
    const doneSet = mode === "all" ? rs : pieces ? Q.intersect(Q.union(...pieces.filter((_, k) => chosen.has(k)).map(x => x.r)), rs) : Q.union(e.done, Q.intersect([[rs[0][0], toG]], rs));
    const isNew = e.track === "sabaq", linked = isNew && m.sabqi, inv = ui.local.cinv !== 0, q = ui.local.cq !== 0;
    const fb = ui.local.cfb || null, tch = ui.local.ct || ui.local.teacher, marks = ui.local.marks || [];
    const ayahRail = `<div class="qb-crail" role="img" aria-label="${esc(L(`هيتسجّل: ${K.range(doneSet) || "ولا آية"}`, `Will be recorded: ${K.range(doneSet) || "no ayah"}`))}">${matPath(rs, [{set: e.done, cls: "was"}, {set: Q.subtract(doneSet, e.done), cls: "now"}], {ends: true, label: ""})}<p class="qb-legend">${e.done.length ? `<span class="qb-lg"><span class="qb-sw was" aria-hidden="true"></span>${esc(L("اتأكد قبل كده", "confirmed before"))}</span>` : ""}<span class="qb-lg"><span class="qb-sw now" aria-hidden="true"></span>${esc(L("هيتسجّل دلوقتي", "recorded now"))}</span><span class="qb-lg"><span class="qb-sw rem" aria-hidden="true"></span>${esc(L("يفضل مفتوح", "stays open"))}</span></p></div>`;
    const partCtl = mode === "part" ? (pieces ? `<div class="qb-pcs" role="group" aria-labelledby="qb-pcsh"><p class="qb-lgd" id="qb-pcsh">${esc(L("المقاطع اللي خلصتها", "The passages you finished"))}</p>${pieces.map((x, k) => chk("cpc", k, chosen.has(k), psg(x.r))).join("")}</div>`
      : `<div class="qb-stepper wide" role="group" aria-label="${esc(L("آخر آية وصلتلها", "The last ayah you reached"))}"><button type="button" class="qb-ib"${act("cto", "-")} aria-label="${esc(L("آية قبلها", "One ayah back"))}">${K.icon("minus")}</button><output aria-live="polite">${esc(L(`لحد ${at(toG)}`, `up to ${at(toG)}`))}</output><button type="button" class="qb-ib"${act("cto", "+")} aria-label="${esc(L("آية بعدها", "One ayah on"))}" ${toG >= last ? "disabled" : ""}>${K.icon("plus")}</button></div>`) : "";
    const body = `<p class="qb-sh-sub t-${e.track ? TONE[e.track] : "tch"}"><span class="qb-dot" aria-hidden="true"></span>${esc(e.track ? K.track(e.track) : L("تسميع للمحفظ", "Teacher's recitation"))} · ${psg(rs)}</p>` +
      (correcting ? `<p class="qb-note">${K.icon("edit", null, 16)}${esc(L("بتعدّل جلسة اتسجّلت. التعديل ما بيغيّرش محفوظك؛ للمحفوظ فيه «تراجع» في محفوظي.", "You are correcting a recorded session. A correction never changes your memorization; that has its own undo in My Memorization."))}</p>` : "") +
      `<div class="qb-radio" role="radiogroup" aria-label="${esc(L("خلصت قد إيه", "How much you finished"))}">${opt("cm", "all", mode, esc(L("خلّصت كله", "I finished all of it")))}${opt("cm", "part", mode, esc(L("خلّصت جزء", "I finished part of it")))}</div>${partCtl}${ayahRail}` +
      `<p class="qb-prev">${esc(L("هيتسجّل:", "Will be recorded:"))} ${doneSet.length ? psg(doneSet) : esc(L("ولا آية", "no ayah"))}${Q.subtract(rs, doneSet).length ? ` · ${esc(L("يفضل مفتوح:", "stays open:"))} ${psg(Q.subtract(rs, doneSet))}` : ""}</p>` +
      (isNew ? sw("cinv", inv, esc(L("ضيفها لمحفوظي", "Add to my memorization"))) + (linked ? sw("cq", q, esc(L("أضفها للربط (التثبيت) الأيام الجاية", "Add to consolidation for the coming days"))) : "") : "") +
      `<div class="qb-radio col" role="radiogroup" aria-labelledby="qb-fbh"><p class="qb-lgd" id="qb-fbh">${esc(L("إحساسك بالمقدار (اختياري)", "How it felt (optional)"))}</p>${Object.keys(K.FB).map((k, i) => opt("cfb", k, fb, esc(L(K.FB[k].ar, K.FB[k].en)))).join("")}</div>` +
      `<p class="qb-fine">${esc(L("التقييم بيقترح ربط زيادة بس؛ مش درجة ومش بيتحسب.", "Feedback only suggests extra consolidation; it is not a score."))}</p>` +
      sw("ct", tch, esc(L("مع المحفظ", "With my teacher"))) +
      `<label class="qb-fld"><span>${esc(L("الوقت بالدقايق (من مؤقت الجلسة، تقدر تغيّره)", "Minutes (from the session timer, editable)"))}</span><input type="number" min="0" max="600" value="${esc(ui.local.cmin || e.min || 10)}" data-chg="cmin" inputmode="numeric"></label>` +
      (marks.length ? `<p class="qb-par">${esc(L("علامات من الجلسة:", "Marks from the session:"))} ${marks.map(x => `${tagGlyph(x.tag)} ${esc(at(x.g))} (${esc(L(K.MARK[x.tag].ar, K.MARK[x.tag].en))})`).join(L("، ", ", "))}</p>` : "") +
      `<details class="qb-fold"${ui.local.cmo ? " open" : ""}><summary>${esc(L("علّم آية أو اكتب ملاحظة", "Mark an ayah or write a note"))}</summary><div class="qb-fold-b"><label class="qb-fld"><span>${esc(L("نوع العلامة", "Kind of mark"))}</span><select data-chg="cmk">${Object.keys(K.MARK).map(t => `<option value="${t}">${esc(L(K.MARK[t].ar, K.MARK[t].en))}</option>`).join("")}</select></label><label class="qb-fld"><span>${esc(L("ملاحظة على الجلسة", "A note on the session"))}</span><textarea rows="2" data-chg="cnote">${esc(ui.local.cnote || "")}</textarea></label></div></details>` +
      `<div class="qb-sh-act"><button type="button" class="qb-primary"${go("complete", {sid: e.id}, "save")} ${doneSet.length ? "" : "disabled"}>${K.icon("check")}<span>${esc(correcting ? L("احفظ التعديل", "Save the correction") : L("سجّل", "Record"))}</span></button><button type="button" class="qb-btn"${act("close")}>${esc(L("مش دلوقتي", "Not now"))}</button></div>` +
      `<p class="qb-fine">${esc(L("مفيش حاجة بتتسجّل قبل «سجّل».", "Nothing is recorded before \"Record\"."))}</p>`;
    return bg + sheetWrap(correcting ? L("عدّل اللي اتسجّل", "Correct what was recorded") : L("سجّل اللي خلصته", "Record what you did"), body);
  }
  const sheetWrap = (h, body) => `<div class="qb-scrim" aria-hidden="true"></div><div class="qb-sheet" role="dialog" aria-modal="true" aria-labelledby="qb-shh"><div class="qb-sh-grab" aria-hidden="true"></div><h1 id="qb-shh" class="qb-sh-h" data-autofocus tabindex="-1">${esc(h)}</h1>${body}</div>`;

  /* ---------- محفوظي: the 30-juz board, the true shape of every juz, multi-select, review, inspector ---------- */
  function hifzInv(m, ui){ return ui.local.inv || m.inv; }
  function bandHTML(jd, z, inv, cls){
    return jd.surahs.map(su => { const p0 = su.part[0][0], fills = Q.intersect(su.part, inv).map(([a, b]) => `<b style="inset-inline-start:${pct((a - p0) / su.total)};width:${pct((b - a + 1) / su.total)}"></b>`).join("");
      return `<i class="${su.total / z.t < 0.04 ? "thin" : ""}" style="width:${pct(su.total / z.t)}">${fills}</i>`; }).join("");
  }
  function scrHifz(m, ui){
    const inv = hifzInv(m, ui), jd = juzData(m, inv), sel = new Set(ui.local.hsel || []), layer = ui.local.layer === "rev", rec = recencyOf(m);
    const ins = ui.local.ins || (sel.size ? [...sel].pop() : (jd.find(c => c.state === "partial") || jd.find(c => c.state === "full") || jd[29]).n);
    const totals = inv === m.inv ? m.totals : {juzFull: jd.filter(c => c.state === "full").length, juzPartial: jd.filter(c => c.state === "partial").length, surahFull: Q.coverage(inv, "surah").filter(c => c.state === "full").length, ayahs: Q.count(inv)};
    const cells = jd.map(c => { const z = JZ[c.n - 1], on = sel.has(c.n), r = rec[c.n];
      const lbl = `${L("الجزء", "Juz")} ${c.n}: ${layer ? (m.lastRev[c.n] ? L(`آخر مراجعة ${dshort(m.lastRev[c.n])}`, `last revised ${dshort(m.lastRev[c.n])}`) : L("لم تُسجّل مراجعة", "no revision recorded")) : stLabel(c.state) + (c.state === "partial" ? L(`، ${c.have} من ${c.total} آية`, `, ${c.have} of ${c.total} ayahs`) : "")}${on ? L("، مختار", ", selected") : ""}`;
      return `<li><button type="button" class="qb-cell s-${c.state}${layer ? " rv-" + (r || "none") : ""}${c.n === ins ? " ins" : ""}"${act("juz", c.n)} data-rove="board" tabindex="${c.n === ins ? 0 : -1}" aria-pressed="${on}" aria-label="${esc(lbl)}">` +
        `<span class="qb-cell-n">${c.n}</span><span class="qb-cell-g">${layer ? "" : glyph(c.state)}</span>` +
        (layer ? `<span class="qb-cell-d" aria-hidden="true">${m.lastRev[c.n] ? esc(dshort(m.lastRev[c.n])) : "—"}</span>` : `<span class="qb-cell-bar" aria-hidden="true">${bandHTML(c, z, inv)}</span>`) + `${on ? `<span class="qb-cell-on" aria-hidden="true">${K.icon("check", null, 12)}</span>` : ""}</button></li>`; }).join("");
    const quick = [["l5", L("آخر 5", "Last 5")], ["l10", L("آخر 10", "Last 10")], ["amma", L("جزء عمّ", "Juz Amma")], ["tab", L("جزء تبارك", "Juz Tabarak")], ["all", L("الكل", "All 30")]];
    const qp = `<div class="qb-quick" role="group" aria-label="${esc(L("اختيار سريع", "Quick picks"))}"><span class="qb-dim">${esc(L("اختيار سريع:", "Quick picks:"))}</span>${quick.map(([k, l]) => `<button type="button" class="qb-qp"${act("qp", k)}>${esc(l)}</button>`).join("")}${sel.size ? `<button type="button" class="qb-qp x"${act("qp", "none")}>${esc(L("امسح الاختيار", "Clear"))}</button>` : ""}</div>`;
    const layerT = `<div class="qb-seg" role="group" aria-label="${esc(L("طبقة الخريطة", "Map layer"))}"><button type="button"${act("layer", "cov")} aria-pressed="${!layer}">${esc(L("المسجّل في محفوظي", "Declared"))}</button><button type="button"${act("layer", "rev")} aria-pressed="${layer}">${esc(L("آخر مراجعة", "Last revision"))}</button></div>`;
    const tot = `<p class="qb-totals"><span><b>${N(totals.juzFull)}</b> ${esc(L("جزء كامل", "complete juz"))}</span><span><b>${N(totals.juzPartial)}</b> ${esc(L("جزئي", "partial"))}</span><span><b>${N(totals.surahFull)}</b> ${esc(L("سورة كاملة", "complete surahs"))}</span><span><b>${N(totals.ayahs)}</b> ${esc(L("آية من 6,236", "ayahs of 6,236"))}</span></p>`;
    /* the review bar: what the selection will do, from set operations, before anything is applied */
    let review = "";
    if (sel.size){ const set = Q.select([...sel].map(n => ({t: "juz", n}))), add = Q.count(Q.subtract(set, inv)), held = Q.count(Q.intersect(set, inv));
      review = `<div class="qb-review" role="region" aria-label="${esc(L("مراجعة الاختيار", "Review the selection"))}" aria-live="polite"><p><b>${esc(L(`اخترت ${pl(sel.size, W.juz)}`, `${pl(sel.size, W.juz)} selected`))}</b> <span class="qb-dim">(${esc(selLabel([...sel]))})</span></p><p>${esc(L(`هتضيف ${pl(add, W.ayah)} جديدة؛ ${pl(held, W.ayah)} محفوظة أصلًا ومش هتتحسب مرتين.`, `Adds ${pl(add, W.ayah)}; ${pl(held, W.ayah)} already declared and never counted twice.`))}</p>` +
        `<div class="qb-actrow"><button type="button" class="qb-primary sm"${act("invAdd")} ${add ? "" : "disabled"}>${esc(L("أضف لمحفوظي", "Add to my memorization"))}</button><button type="button" class="qb-btn"${act("invRm")} ${held ? "" : "disabled"}>${esc(L("شيل من محفوظي", "Remove from my memorization"))}</button></div></div>`; }
    const undo = (ui.local.undo || []).length ? `<p class="qb-undo" role="status">${esc(ui.local.msg || "")} <button type="button" class="qb-link"${act("undo")}>${K.icon("undo", null, 16)}${esc(L("تراجع", "Undo"))}</button></p>` : "";
    const board = `<div class="qb-board-w"><ol class="qb-board${layer ? " rv" : ""}" aria-label="${esc(L("الأجزاء الثلاثين", "The 30 juz"))}">${cells}</ol>${layerT}` +
      `<p class="qb-legend">${layer ? ["d7", "d30", "old", "none"].map(k => `<span class="qb-lg"><span class="qb-sw rv-${k}" aria-hidden="true"></span>${esc(REC[k]())}</span>`).join("") + `<span class="qb-lg">${esc(L("التاريخ من الجلسات المؤكدة بس، ومش معناه ضعف.", "Dates come from confirmed sessions only and never mean weak."))}</span>`
        : ["full", "partial", "none"].map(s => `<span class="qb-lg"><span class="qb-sw s-${s}" aria-hidden="true"><i></i></span>${glyph(s)}${esc(stLabel(s))}</span>`).join("") + `<span class="qb-lg">${esc(L("الشريط في كل خانة: سور الجزء بعرض آياتها، والمسجّل مكانه بالظبط.", "The bar in each cell: the juz's surahs by their ayahs, with what is declared at its exact place."))}</span>`}</p></div>`;
    const tbl = mapTable(inv, Q.coverage(inv, "juz"), [], {recency: layer ? rec : null, lastRev: m.lastRev, tableCol: L("مقاطع صعبة", "Difficult passages"), tableLabel: L("الأجزاء كجدول", "The juz as a table")}).replace(/<td>—<\/td><\/tr>/g, "<td>—</td></tr>");
    const inner = head(esc(L("محفوظي", "My Memorization")), esc(L("اللي انت مسجّله إنك حافظه، على خريطة القرآن. مش تقييم ولا مستوى.", "What you have declared as memorized, on the map of the Quran. Not a rating or a level."))) + tot + qp +
      `<div class="qb-hgrid"><div class="qb-h-board">${board}${review}${undo}${tbl}</div><div class="qb-h-ins">${inspector(m, ui, jd[ins - 1], inv, layer)}</div></div>` + bySurah(m, ui, inv);
    return frame("hifz", inner);
  }
  function selLabel(ns){ const s = ns.slice().sort((a, b) => a - b), out = []; let a = s[0], b = s[0];
    for (let i = 1; i <= s.length; i++){ if (s[i] === b + 1){ b = s[i]; continue; } out.push(a === b ? `${a}` : `${a}–${b}`); a = b = s[i]; }
    return L(`الأجزاء ${out.join("، ")}`, `juz ${out.join(", ")}`); }
  function inspector(m, ui, c, inv, layer){
    const z = JZ[c.n - 1], ed = ui.local.edit;
    const rows = c.surahs.map(su => { const [a0, a1] = [Q.sa(su.part[0][0])[1], Q.sa(su.part[0][1])[1]], have = Q.intersect(su.part, inv);
      const st = !su.have ? L("مش مسجّل", "not recorded") : su.have === su.total ? L("كله مسجّل", "all declared") : `${L("المسجّل:", "declared:")} ${K.range(have)}`;
      const edOpen = ed && ed.s === su.s;
      return `<li class="${su.have === su.total ? "f" : su.have ? "p" : "n"}"><div class="qb-ins-r"><span class="qb-ins-s">${glyph(su.have === su.total ? "full" : su.have ? "partial" : "none")}<b>${esc(sur(su.s))}</b> <span class="qb-dim">${esc(su.whole ? L("السورة كلها", "whole surah") : L(`${a0}–${a1} في الجزء ده`, `${a0}–${a1} in this juz`))}</span></span><span class="qb-ins-h">${esc(st)}</span>` +
        `<button type="button" class="qb-link"${act("edit", su.s)} aria-expanded="${!!edOpen}">${esc(L("عدّل", "Edit"))}</button></div>${edOpen ? editor(m, ui, su, inv) : ""}</li>`; }).join("");
    const lr = m.lastRev[c.n];
    const mk = m.marks.filter(x => juzOf(x.r[0][0]) === c.n).length;
    return `<section class="qb-ins" aria-labelledby="qb-insh"><h2 class="qb-h2" id="qb-insh">${esc(L(`الجزء ${c.n}`, `Juz ${c.n}`))} <span class="qb-dim">${psg([[z.a, z.b]])}</span></h2>` +
      `<p class="qb-ins-st">${glyph(c.state)}${esc(stLabel(c.state))}${c.state === "partial" ? esc(L(`: ${c.have} من ${c.total} آية`, `: ${c.have} of ${c.total} ayahs`)) : ""}</p>` +
      `<div class="qb-ins-shape s-${c.state}" aria-hidden="true">${bandHTML(c, z, inv)}</div><div class="qb-ins-names" aria-hidden="true">${c.surahs.filter(su => su.total / z.t >= 0.12).map(su => `<span style="width:${pct(su.total / z.t)}">${esc(sur(su.s))}</span>`).join("")}</div>` +
      (c.surahs.length > 8 ? `<details class="qb-fold qb-insd"${ui.local.edit ? " open" : ""}><summary>${esc(L(`سور الجزء (${c.surahs.length}): ${c.surahs.filter(su => su.have === su.total).length} كاملة، ${c.surahs.filter(su => su.have && su.have < su.total).length} جزئية، ${c.surahs.filter(su => !su.have).length} مش مسجّلة`, `Surahs of this juz (${c.surahs.length}): ${c.surahs.filter(su => su.have === su.total).length} complete, ${c.surahs.filter(su => su.have && su.have < su.total).length} partial, ${c.surahs.filter(su => !su.have).length} not recorded`))}</summary><ul class="qb-insl">${rows}</ul></details>` : `<ul class="qb-insl">${rows}</ul>`) +
      `<p class="qb-ins-x">${K.icon("calendar", null, 16)}<span>${esc(L("آخر مراجعة مؤكدة هنا:", "Last confirmed revision here:"))} ${esc(lr ? dlong(lr) : L("لم تُسجّل مراجعة (ومش معناه ضعف)", "none recorded (which never means weak)"))}</span></p>` +
      (mk ? `<p class="qb-ins-x">${K.icon("flag", null, 16)}<a href="#quran-journey" class="qb-link"${go("notebook")}>${esc(L(`${pl(mk, W.item)} متعلّمة في دفتر المقاطع الصعبة`, `${pl(mk, W.item)} in the difficult-passages notebook`))}</a></p>` : "") + `</section>`;
  }
  function editor(m, ui, su, inv){
    const ed = ui.local.edit, total = Q.AYAHS[su.s - 1], a1 = Math.max(1, Math.min(total, ed.a1 || 1)), a2 = Math.max(a1, Math.min(total, ed.a2 || total));
    const set = Q.range(su.s, a1, su.s, a2), add = Q.count(Q.subtract(set, inv)), held = Q.count(Q.intersect(set, inv));
    return `<div class="qb-editor"><p class="qb-fine">${esc(L("المقطع ممكن يبدأ من أي آية، مش لازم من الأول.", "A passage can start at any ayah, not only the first."))}</p><div class="qb-ed-f"><label class="qb-fld"><span>${esc(L("من آية", "From ayah"))}</span><input type="number" min="1" max="${total}" value="${a1}" data-chg="ea1" inputmode="numeric"></label><label class="qb-fld"><span>${esc(L("لآية", "To ayah"))}</span><input type="number" min="1" max="${total}" value="${a2}" data-chg="ea2" inputmode="numeric"></label></div>` +
      `<p class="qb-prev">${psg(set)}: ${esc(L(`${pl(add, W.ayah)} جديدة، ${pl(held, W.ayah)} مسجّلة أصلًا`, `${pl(add, W.ayah)} new, ${pl(held, W.ayah)} already declared`))}</p><div class="qb-actrow"><button type="button" class="qb-btn pri"${act("edAdd")} ${add ? "" : "disabled"}>${esc(L("أضف المقطع", "Add the passage"))}</button><button type="button" class="qb-btn"${act("edRm")} ${held ? "" : "disabled"}>${esc(L("شيل المقطع", "Remove the passage"))}</button></div></div>`;
  }
  function bySurah(m, ui, inv){
    const open = !!ui.local.bys, cov = Q.coverage(inv, "surah");
    return `<details class="qb-fold qb-bys"${open ? " open" : ""}><summary${act("bys")}>${esc(L("بالسور (القائمة القديمة بالـ114 سورة)", "By surah (the old list of 114)"))}</summary>${open ? `<div class="qb-fold-b"><label class="qb-fld"><span>${esc(L("ابحث عن سورة", "Find a surah"))}</span><input type="search" id="qb-sq" data-filter=".qb-sl li" autocomplete="off"></label><ol class="qb-sl">${cov.map(c => `<li data-name="${esc(QJ.NAMES.ar[c.n - 1] + " " + QJ.NAMES.en[c.n - 1].toLowerCase())}"><span class="qb-sl-n">${c.n}</span><b>${esc(sur(c.n))}</b><span class="qb-dim">${glyph(c.state)}${c.state === "partial" ? esc(K.range(Q.intersect(Q.surah(c.n), inv))) : esc(stLabel(c.state))}</span><span class="qb-dim">${N(c.have)}/${N(c.total)}</span></li>`).join("")}</ol></div>` : ""}</details>`;
  }

  /* ---------- خطتي: each plan as its material on the map, covered, remaining and next ---------- */
  function planLanes(m, plans){
    const lane = (p, v, rows) => rows.map(([r0, r1]) => { const pr = m.prog[p.id], st = m.st[p.id], tone = TONE[p.track], lo = JZ[r0 - 1].a, hi = JZ[r1 - 1].b;
      const eff = p.track === "sabqi" ? Q.union(...p.queue.map(x => x.r)) : p.track === "sabaq" ? p.mem : pr.eff;
      const bar = (set, cls) => Q.normalize(Q.intersect(set, [[lo, hi]])).map(([a, b]) => { const x1 = xIn(a, r0, r1), x2 = xIn(b, r0, r1, true); return `<i class="${cls}" style="inset-inline-start:${pct(x1 / 100)};width:max(3px,${pct((x2 - x1) / 100)})"></i>`; }).join("");
      const cov = p.track === "manzil" ? pr.covered : p.track === "sabaq" ? Q.intersect(p.mem, m.inv) : Q.union(...pr.items.filter(i => i.done).map(i => i.r));
      const nx = st.next ? st.next.ranges : [];
      return `<span class="qb-lane t-${tone}${p.state !== "active" ? " off" : ""}">${bar(eff, "m")}${bar(cov, "c")}${bar(nx, "n")}</span>`; }).join("");
    const variant = (v, rows) => `<div class="qb-mapv qb-mapv-${v}">${rows.map(([r0, r1]) => { const n = r1 - r0 + 1;
      const cells = Array.from({length: n}, (_, k) => { const j = r0 + k, st = m.juz[j - 1].state, z = JZ[j - 1]; return `<span class="qb-c s-${st}">${Q.intersect([[z.a, z.b]], m.inv).map(([a, b]) => `<i style="inset-inline-start:${pct((a - z.a) / z.t)};width:${pct((b - a + 1) / z.t)}"></i>`).join("")}</span>`; }).join("");
      const nums = (v === "ph" ? [1, 5, 10, 15, 20, 25, 30] : Array.from({length: n}, (_, k) => r0 + k)).filter(j => j >= r0 && j <= r1).map(j => `<span style="inset-inline-start:${pct((j - r0 + 0.5) / n)}">${j}</span>`).join("");
      return `<div class="qb-row qb-lrow"><div class="qb-cells thin" aria-hidden="true">${cells}</div><div class="qb-lanes" aria-hidden="true">${plans.map(p => (r0 === 1 ? `<span class="qb-lane-l t-${TONE[p.track]}">${esc(title(m, p))}</span>` : "") + lane(p, v, [[r0, r1]])).join("")}</div><div class="qb-under" aria-hidden="true"><span class="qb-nums">${nums}</span></div></div>`; }).join("")}</div>`;
    const text = plans.map(p => `<li class="t-${TONE[p.track]}"><span class="qb-dot" aria-hidden="true"></span><b>${esc(title(m, p))}</b>: ${p.track === "sabqi" ? esc(L(`${pl(p.queue.length, W.item)} في الربط`, `${pl(p.queue.length, W.item)} in consolidation`)) : psg(p.track === "sabaq" ? p.mem : m.prog[p.id].eff)}</li>`).join("");
    return `<div class="qb-map qb-lanemap">${variant("ph", [[1, 30]])}${variant("wd", [[1, 30]])}<ul class="qb-lanekey sr" aria-label="${esc(L("الخطط على الخريطة", "Plans on the map"))}">${text}</ul>` +
      `<p class="qb-legend"><span class="qb-lg"><span class="qb-sw ln-m" aria-hidden="true"></span>${esc(L("مادة الخطة", "plan material"))}</span><span class="qb-lg"><span class="qb-sw ln-c" aria-hidden="true"></span>${esc(L("اتعمل (الدورة دي / محفوظ)", "done (this cycle / held)"))}</span><span class="qb-lg"><span class="qb-sw ln-n" aria-hidden="true"></span>${esc(L("الجلسة الجاية", "next session"))}</span></p></div>`;
  }
  function planRow(m, ui, p){
    const st = m.st[p.id], pr = m.prog[p.id], tone = TONE[p.track], stateL = (ui.local.pst || {})[p.id] || p.state;
    const state = stateL === "active" ? L("ماشية", "running") : stateL === "paused" ? L("متوقفة مؤقتًا", "paused") : L("خلصت", "ended");
    let path = "", fx = [];
    if (p.track === "manzil"){ path = matPath(pr.eff, [{set: pr.covered, cls: "cov"}, {set: st.next ? st.next.ranges : [], cls: "nx"}], {label: L(`اتراجع ${st.covered} من ${st.eff} آية في الدورة ${st.cycle}`, `${st.covered} of ${st.eff} ayahs revised in cycle ${st.cycle}`), marks: [{g: st.next && gStart(st.next.ranges), cls: "here"}]});
      fx = [[L("الدورة", "Cycle"), `${N(st.cycle)}${p.repeat === false ? esc(L(" (مرة واحدة)", " (single pass)")) : ""}`], [L("فاضل في الدورة", "Left this cycle"), esc(`${pl(st.remaining, W.ayah)} · ${pl(st.left, W.session)}`)], [L("آخر جلسة متوقعة", "Expected last session"), esc(st.end ? dshort(st.end) : "—")]]; }
    else if (p.track === "sabaq"){ path = matPath(p.mem, [{set: Q.intersect(p.mem, m.inv), cls: "held"}, {set: st.next ? st.next.ranges : [], cls: "nx"}], {label: L(`محفوظ ${st.held} من ${Q.count(p.mem)} آية`, `${st.held} of ${Q.count(p.mem)} ayahs held`), marks: [{g: st.next && gStart(st.next.ranges), cls: "here"}]});
      fx = [[L("محفوظ من المادة", "Held of the material"), esc(`${N(st.held)} / ${N(Q.count(p.mem))}`)], [L("فاضل", "Left"), esc(`${pl(st.remaining, W.ayah)} · ${pl(st.left, W.session)}`)], [L("آخر جلسة متوقعة", "Expected last session"), esc(st.end ? dshort(st.end) : "—")]]; }
    else { fx = [[L("في الربط", "In consolidation"), esc(pl(st.open, W.item))], [L("خلص جدولها", "Schedule finished"), esc(pl(st.items - st.open, W.item))], [L("الجدول", "Schedule"), esc(L(`${p.gaps.length} مراجعات`, `${p.gaps.length} reviews`))]]; }
    const missed = m.missed.includes(p) && stateL === "active";
    const delOpen = ui.local.del === p.id;
    return `<li class="qb-plan t-${tone}${stateL !== "active" ? " off" : ""}"><div class="qb-plan-h"><span class="qb-dot lg" aria-hidden="true"></span><h3>${esc(title(m, p))}</h3><span class="qb-state">${stateL === "paused" ? K.icon("pause", null, 14) : ""}${esc(state)}</span></div>` +
      `<p class="qb-plan-s">${esc(K.track(p.track))} · ${esc(amountLabel(p.unit, p.amount))} · ${esc(daysLabel(p.days))}</p>` +
      (st.next && stateL === "active" ? `<p class="qb-plan-n">${esc(L("الجلسة الجاية", "Next session"))} (${esc(rel(st.next.day, m))}): ${psg(st.next.ranges)}</p>` : stateL === "paused" ? `<p class="qb-plan-n">${esc(L("مكانك محفوظ؛ ترجع من نفس الموضع.", "Your place is kept; it resumes at the same spot."))}</p>` : "") +
      path + (p.track === "sabqi" ? queueLine(m) : "") + facts(fx) + (p.end && st.late ? `<p class="qb-note">${esc(L("الخطة هتخلص بعد التاريخ اللي حددته.", "The plan will finish after the date you set."))}</p>` : "") +
      (missed && !ui.local.recPlan ? `<p class="qb-note">${K.icon("resume", null, 16)}${esc(L("نكمل من آخر موضع:", "We continue from the last place:"))} ${st.next ? psg(st.next.ranges) : ""}</p>` : "") + (ui.local.recPlan === p.id ? recoverPanel(m, Object.assign({}, ui, {local: Object.assign({}, ui.local, {rec: p.id})}), p) : "") +
      `<div class="qb-plan-a"><button type="button" class="qb-link"${act("pst", p.id)}>${esc(stateL === "paused" ? L("كمّل", "Resume") : L("وقّف مؤقتًا", "Pause"))}</button><button type="button" class="qb-link"${go("builder", {edit: p.id})}>${esc(L("عدّل", "Edit"))}</button>${missed ? `<button type="button" class="qb-link"${act("recPlan", p.id)} aria-expanded="${ui.local.recPlan === p.id}">${esc(L("خيارات الرجوع", "Return options"))}</button>` : ""}<button type="button" class="qb-link danger"${act("del", p.id)} aria-expanded="${delOpen}">${esc(L("احذف", "Delete"))}</button></div>` +
      (delOpen ? `<div class="qb-confirm" role="alert"><p>${esc(L("تحذف الخطة دي؟ الجلسات اللي اتأكدت بتفضل في سجلك زي ما هي.", "Delete this plan? Confirmed sessions stay in your history as they are."))}</p><div class="qb-actrow"><button type="button" class="qb-btn danger"${act("delYes", p.id)}>${esc(L("احذف الخطة", "Delete the plan"))}</button><button type="button" class="qb-btn"${act("del", "")}>${esc(L("لا", "No"))}</button></div></div>` : "") + `</li>`;
  }
  const MODES = [
    {k: 1, ar: "أبدأ الحفظ", en: "Start memorizing", d: {ar: "حفظ جديد، من سورة الناس وطالع، صفحة في اليوم كبداية.", en: "New memorization from an-Nas upward, a page a day to begin."}},
    {k: 2, ar: "أحفظ وأراجع", en: "Memorize and revise", d: {ar: "حفظ جديد، وربط للحديث، ومراجعة للقديم بمقدار مقترح.", en: "New memorization, consolidation of the recent, and revision at a suggested rate."}},
    {k: 3, ar: "أثبّت محفوظي", en: "Consolidate what I know", d: {ar: "مراجعة على اللي مسجّله بس، من غير حفظ جديد.", en: "Revision over what you have recorded, no new memorization."}},
    {k: 4, ar: "أراجع القرآن كاملًا", en: "Revise the whole Quran", d: {ar: "دورة متكررة على القرآن كله، مثلًا الأحزاب السبعة في الأسبوع.", en: "A repeating cycle over the whole Quran, for example the seven weekly portions."}},
    {k: 5, ar: "أتابع مع محفظ", en: "Follow a teacher", d: {ar: "من غير جدول؛ تسجّل كل واجب: المقطع ونوعه ويومه.", en: "No generated schedule; you enter each assignment: passage, kind and day."}}];
  function scrPlans(m, ui){
    const plans = m.plans.filter(p => !(ui.local.gone || []).includes(p.id));
    const ov = m.overlaps.map(o => { const a = plans.find(p => p.id === o.a), b = plans.find(p => p.id === o.b); if (!a || !b) return "";
      const t = o.kind === "intended" ? L(`«${title(m, a)}» و«${title(m, b)}» فيهم نفس ${pl(o.ayahs, W.ayah)}: الربط والمراجعة على نفس المقطع مقصودين.`, `"${title(m, a)}" and "${title(m, b)}" share ${pl(o.ayahs, W.ayah)}: consolidation and revision of the same passage are intended.`)
        : L(`«${title(m, a)}» و«${title(m, b)}» فيهم نفس ${pl(o.ayahs, W.ayah)}${o.kind === "same" ? " من نفس النوع" : "؛ حفظ جديد لمقطع بيتراجع"}.`, `"${title(m, a)}" and "${title(m, b)}" share ${pl(o.ayahs, W.ayah)}${o.kind === "same" ? " on the same track" : "; new memorization of a passage under revision"}.`);
      return `<li>${esc(t)}</li>`; }).join("");
    const saved = ui.local.saved_plan ? `<p class="qb-undo" role="status">${K.icon("check", null, 16)}${esc(L(`اتحفظت «${ui.local.saved_plan}» (في النموذج بس؛ مفيش حاجة اتكتبت).`, `"${ui.local.saved_plan}" saved (prototype only; nothing was written).`))}</p>` : "";
    const modes = `<section class="qb-sec" aria-labelledby="qb-mh">${h2("qb-mh", esc(L("خطة جديدة: تبدأ منين؟", "A new plan: where do you start?")))}<ol class="qb-modes">${MODES.map(x => `<li><button type="button" class="qb-mode"${go("builder", {mode: x.k}, "mode-" + x.k)}><span class="qb-mode-n">${N(x.k)}</span><span><b>${esc(L(x.ar, x.en))}</b><small>${esc(L(x.d.ar, x.d.en))}</small></span>${arw("f", 16)}</button></li>`).join("")}</ol><p class="qb-fine">${esc(L("كل طريقة بتملا الخطوات بقيم مقترحة، وكل قيمة تتغيّر.", "Each way fills the steps with suggested values; every value can be changed."))}</p></section>`;
    const teacher = m.teacher.length ? `<section class="qb-sec" aria-labelledby="qb-th">${h2("qb-th", esc(L("واجبات المحفظ", "Teacher's assignments")))}<ul class="qb-sugl">${m.teacher.map(s => `<li>${K.icon("teacher", null, 16)} ${psg(s.ranges)} <span class="qb-dim">· ${esc(rel(s.day, m))}${s.note ? " · " : ""}</span>${s.note ? `<span class="qb-dim" lang="ar">${esc(s.note)}</span>` : ""}</li>`).join("")}</ul></section>` : "";
    const inner = head(esc(L("خطتي", "My Plans")), plans.length ? esc(L(`${pl(plans.length, {one: "خطة واحدة", two: "خطتين", few: "خطط", many: "خطة", en1: "plan", enN: "plans"})} على خريطة القرآن`, `${plans.length} plans on the map of the Quran`)) : esc(L("مفيش خطة لسه.", "No plan yet.")), `<button type="button" class="qb-btn pri"${go("builder", null, "new")}>${K.icon("plus", null, 18)}<span>${esc(L("خطة جديدة", "New plan"))}</span></button>`) + saved +
      (plans.length ? planLanes(m, plans) + (ov ? `<ul class="qb-ovl" aria-label="${esc(L("تداخل بين الخطط", "Overlaps between plans"))}">${ov}</ul>` : "") + `<ol class="qb-plans">${plans.map(p => planRow(m, ui, p)).join("")}</ol>` + teacher + modes
        : `<p class="qb-par">${esc(m.totals.ayahs ? L(`محفوظك المسجّل (${pl(m.totals.ayahs, W.ayah)}) باين على الخريطة. خطة مراجعة هتمشي عليه بالترتيب.`, `Your recorded memorization (${pl(m.totals.ayahs, W.ayah)}) is on the map. A revision plan will walk through it in order.`) : L("ابدأ بطريقة من دول؛ الخطة هتترسم على الخريطة قبل ما تحفظها.", "Start with one of these; the plan is drawn on the map before you save it."))}</p>` + (m.totals.ayahs ? placeMap(m.inv, {legend: true, table: false}) : "") + modes + teacher);
    return frame("plans", inner);
  }

  /* ---------- the builder: material picked on the map, workload, schedule; the preview draws the sessions ---------- */
  function draftFor(m, ui){
    if (ui.local.d) return ui.local.d;
    const base = {track: "manzil", items: [], inv: false, unit: "page", amount: 2, method: "amount", days: [0, 1, 2, 3, 4, 5, 6], start: m.TODAY, order: "forward", repeat: true, reps: P.METHOD.sabaq.reps, pick: "juz", minutes: 20, end: P.addDays(m.TODAY, 60)};
    if (ui.local.edit){ const p = m.plans.find(x => x.id === ui.local.edit); if (p) return Object.assign(base, {edit: p.id, track: p.track, items: [], mem: p.mem, inv: !!p.inv, unit: p.unit, amount: p.amount, days: p.days.slice(), start: p.start, order: p.order, repeat: p.repeat !== false, title: title(m, p)}); }
    const mode = ui.local.mode || (m.flags.first ? 1 : m.flags.noPlan ? 3 : m.key === "hafiz" ? 4 : 0);
    if (mode === 1 || mode === 2) return Object.assign(base, {mode, track: "sabaq", items: [{t: "juz", n: 30}], unit: P.METHOD.sabaq.unit, amount: P.METHOD.sabaq.amount, order: P.METHOD.sabaq.order});
    if (mode === 3){ const q = P.qasimManzil(m.inv); return Object.assign(base, {mode, track: "manzil", inv: true, items: [], unit: q ? q.unit : "page", amount: q ? q.amount : 2, src: q ? "qasim" : null}); }
    if (mode === 4) return Object.assign(base, {mode, track: "manzil", items: [{t: "all"}], unit: "cut", amount: 1});
    if (mode === 5) return Object.assign(base, {mode, track: "teacher"});
    /* the default draft shows journey 5: a 20-ayah daily al-Baqarah revision */
    return Object.assign(base, {mode: 0, track: "manzil", items: [{t: "surah", n: 2}], unit: "ayah", amount: 20});
  }
  function draftMem(m, d){ return d.mem && !d.items.length ? d.mem : d.inv ? (d.items.length ? Q.intersect(Q.select(d.items), m.inv) : m.inv) : Q.select(d.items); }
  function draftPlan(m, d){
    if (d.track === "teacher") return null;
    const mem = d.inv && !d.items.length ? Q.all() : draftMem(m, d); let unit = d.unit, amount = d.amount, info = null;
    if (d.method === "end" && d.track !== "sabqi"){ info = P.byDuration(d.inv ? Q.intersect(mem, m.inv) : mem, {unit: d.unit === "cut" ? "page" : d.unit, start: d.start, end: d.end, days: d.days, order: d.order}); if (!info.error || info.error === "does-not-fit"){ if (info.amount){ amount = info.amount; unit = info.unit; } } }
    if (d.method === "time" && d.track !== "sabqi"){ info = P.byTime(d.minutes, d.track, m.ctx, mem); if (!info.error){ amount = info.amount; unit = info.unit; } }
    const rec = {v: 1, id: "draft", track: d.track, mem, unit, amount, days: d.days, start: d.start, state: "active", order: d.order, at: 1};
    if (d.track === "manzil"){ if (d.inv) rec.inv = true; rec.cycle = 1; if (!d.repeat) rec.repeat = false; }
    if (d.track === "sabaq"){ rec.reps = d.reps; if (m.sabqi) rec.link = m.sabqi.id; }
    if (d.track === "sabqi"){ rec.gaps = P.gaps({days: d.win || 5, every: d.every || 1}); rec.queue = []; }
    if (unit === "cut") rec.cuts = P.weeklyCuts();
    if (d.edit){ const p = m.plans.find(x => x.id === d.edit); if (p){ rec.id = p.id; if (p.track === "manzil") rec.cycle = p.cycle; if (p.link) rec.link = p.link; if (p.queue) rec.queue = p.queue; } }
    return {plan: P.cleanPlan(rec, rec.id), info};
  }
  const draftTitle = (m, d) => d.title || (d.track === "teacher" ? L("واجبات المحفظ", "Teacher's assignments") : `${K.track(d.track, "sh")}: ${K.range(draftMem(m, d)).split(L("؛ ", "; ")).slice(0, 2).join(L("؛ ", "; ")) || L("من محفوظي", "from my memorization")}`);
  function stepsNav(step, d){
    const S = [L("المادة", "Material"), L("المقدار", "Workload"), L("المواعيد", "Schedule"), L("المعاينة", "Preview")];
    return `<ol class="qb-bsteps" aria-label="${esc(L("خطوات الخطة", "Plan steps"))}">${S.map((s, k) => `<li><button type="button"${k + 1 === 4 ? go("preview", {d}, "bs4") : act("bstep", k + 1)} aria-current="${step === k + 1 ? "step" : "false"}"${k + 1 < step ? ' class="ok"' : ""}><span class="qb-stn">${N(k + 1)}</span><span>${esc(s)}</span></button></li>`).join("")}</ol>`;
  }
  function scrBuilder(m, ui){
    const d = draftFor(m, ui), step = ui.local.step || 1;
    if (d.track === "teacher") return frame("builder", head(esc(L("أتابع مع محفظ", "Follow a teacher")), esc(L("من غير جدول متولّد: كل واجب بتسجّله بنفسك، ويظهر على وردي في يومه.", "No generated schedule: you enter each assignment and it appears on My Daily Quran on its day."))) + teacherForm(m, ui, d));
    const modeL = d.edit ? L(`تعديل «${d.title}»`, `Editing "${d.title}"`) : d.mode ? L(`طريقة البداية: ${MODES[d.mode - 1].ar}`, `Starting mode: ${MODES[d.mode - 1].en}`) : L("خطة جديدة", "A new plan");
    const trackSeg = `<div class="qb-seg" role="group" aria-label="${esc(L("نوع الخطة", "Kind of plan"))}">${["sabaq", "sabqi", "manzil"].map(t => `<button type="button"${act("btrack", t)} aria-pressed="${d.track === t}">${esc(K.track(t, "sh"))}</button>`).join("")}</div>`;
    let body = "";
    if (step === 1) body = builderMaterial(m, ui, d);
    else if (step === 2) body = builderWork(m, ui, d);
    else body = builderSched(m, ui, d);
    const navb = `<div class="qb-bnav">${step > 1 ? `<button type="button" class="qb-btn"${act("bstep", step - 1)}>${arw("b")}<span>${esc(L("رجوع", "Back"))}</span></button>` : `<button type="button" class="qb-btn"${go("plans")}>${esc(L("إلغاء", "Cancel"))}</button>`}` +
      (step < 3 ? `<button type="button" class="qb-primary sm"${act("bstep", step + 1)}><span>${esc(L("التالي", "Next"))}</span>${arw("f")}</button>` : `<button type="button" class="qb-primary sm"${go("preview", {d}, "bprev")}><span>${esc(L("عاين الخطة", "Preview the plan"))}</span>${arw("f")}</button>`) + `</div>`;
    return frame("builder", head(esc(d.edit ? L("عدّل الخطة", "Edit the plan") : L("خطة جديدة", "A new plan")), esc(modeL), d.edit ? "" : trackSeg) + stepsNav(step, d) + `<section class="qb-bstep" aria-labelledby="qb-bsh">${body}</section>` + navb);
  }
  function builderMaterial(m, ui, d){
    const mem = draftMem(m, d), pick = d.pick || "juz", tone = TONE[d.track] || "rev";
    const picked = new Set(d.items.filter(x => x.t === "juz").map(x => x.n)), all = d.items.some(x => x.t === "all");
    const cells = JZ.map(z => { const st = m.juz[z.n - 1].state, on = picked.has(z.n) || all, part = !on && Q.overlaps(mem, [[z.a, z.b]]);
      const fill = Q.intersect([[z.a, z.b]], mem).map(([a, b]) => `<b style="inset-inline-start:${pct((a - z.a) / z.t)};width:${pct((b - a + 1) / z.t)}"></b>`).join("");
      return `<li><button type="button" class="qb-bcell s-${st}${on ? " on" : part ? " part" : ""}${ui.local.zoom === z.n ? " zoom" : ""}"${act(pick === "juz" ? "bjuz" : "bzoom", z.n)} data-rove="bboard" tabindex="${z.n === (ui.local.zoom || 1) ? 0 : -1}" aria-pressed="${pick === "juz" ? on : ui.local.zoom === z.n}" aria-label="${esc(`${L("الجزء", "Juz")} ${z.n}: ${stLabel(st)}${on ? L("، في المادة", ", in the material") : part ? L("، جزء منه في المادة", ", part of it in the material") : ""}`)}"><span class="qb-cell-n">${z.n}</span>${glyph(st)}<span class="qb-bfill t-${tone}" aria-hidden="true">${fill}</span></button></li>`; }).join("");
    const pickSeg = `<div class="qb-seg" role="group" aria-label="${esc(L("اختار بـ", "Pick by"))}">${[["juz", L("جزء", "Juz")], ["rub", L("حزب وربع", "Hizb and quarter")], ["surah", L("سورة", "Surah")], ["pages", L("صفحات", "Pages")], ["ayahs", L("آيات", "Ayahs")]].map(([k, l]) => `<button type="button"${act("bpick", k)} aria-pressed="${pick === k}">${esc(l)}</button>`).join("")}</div>`;
    let extra = "";
    if (pick === "rub"){ const j = ui.local.zoom || 1, z = JZ[j - 1], rubs = Array.from({length: 8}, (_, k) => (j - 1) * 8 + k + 1), sel = new Set(d.items.filter(x => x.t === "rub").map(x => x.n)), hz = new Set(d.items.filter(x => x.t === "hizb").map(x => x.n));
      extra = `<div class="qb-zoom"><p class="qb-par">${esc(L(`الجزء ${j} مكبّر: دوس على حزب أو ربع. اختار جزء تاني من الخريطة.`, `Juz ${j}, enlarged: tap a hizb or a quarter. Pick another juz on the map.`))}</p><div class="qb-hz">${[2 * j - 1, 2 * j].map(h => `<button type="button" class="qb-btn"${act("bhizb", h)} aria-pressed="${hz.has(h)}">${esc(L(`الحزب ${h}`, `Hizb ${h}`))}</button>`).join("")}</div>` +
        `<ol class="qb-rubs">${rubs.map(r => { const g = Q.RUB_START[r - 1]; return `<li><button type="button"${act("brub", r)} aria-pressed="${sel.has(r)}" aria-label="${esc(L(`الربع ${r}، من ${at(g)}`, `Quarter ${r}, from ${at(g)}`))}">${star()}<span>${esc(at(g))}</span></button></li>`; }).join("")}</ol><p class="qb-fine">${esc(L("علامة ۞ هي علامة الربع في المصحف.", "۞ is the quarter mark of the printed Mushaf."))}</p></div>`; }
    else if (pick === "surah") extra = `<div class="qb-addf"><label class="qb-fld"><span>${esc(L("السورة", "Surah"))}</span><select data-chg="bs">${QJ.NAMES[K.lang].map((n, i) => `<option value="${i + 1}"${(ui.local.bs || 2) === i + 1 ? " selected" : ""}>${i + 1}. ${esc(n)}</option>`).join("")}</select></label><button type="button" class="qb-btn pri"${act("badd", "surah")}>${esc(L("أضف", "Add"))}</button></div>`;
    else if (pick === "pages") extra = `<div class="qb-addf"><label class="qb-fld"><span>${esc(L("من صفحة", "From page"))}</span><input type="number" min="1" max="604" value="${ui.local.bp1 || 582}" data-chg="bp1"></label><label class="qb-fld"><span>${esc(L("لصفحة", "To page"))}</span><input type="number" min="1" max="604" value="${ui.local.bp2 || 604}" data-chg="bp2"></label><button type="button" class="qb-btn pri"${act("badd", "pages")}>${esc(L("أضف", "Add"))}</button></div>`;
    else if (pick === "ayahs") extra = `<div class="qb-addf"><label class="qb-fld"><span>${esc(L("السورة", "Surah"))}</span><select data-chg="bs">${QJ.NAMES[K.lang].map((n, i) => `<option value="${i + 1}"${(ui.local.bs || 2) === i + 1 ? " selected" : ""}>${i + 1}. ${esc(n)}</option>`).join("")}</select></label><label class="qb-fld"><span>${esc(L("من آية", "From ayah"))}</span><input type="number" min="1" value="${ui.local.ba1 || 1}" data-chg="ba1"></label><label class="qb-fld"><span>${esc(L("لآية", "To ayah"))}</span><input type="number" min="1" value="${ui.local.ba2 || 20}" data-chg="ba2"></label><button type="button" class="qb-btn pri"${act("badd", "ayahs")}>${esc(L("أضف", "Add"))}</button></div>`;
    const list = d.items.length ? `<ul class="qb-mat">${d.items.map((x, k) => `<li>${x.t === "all" ? esc(L("القرآن كله", "The whole Quran")) : psg(Q.select([x]))}<button type="button" class="qb-ib"${act("brm", k)} aria-label="${esc(L("شيل", "Remove"))}">${K.icon("close", null, 16)}</button></li>`).join("")}</ul>` : "";
    const sum = Q.count(mem) ? `<p class="qb-prev">${esc(L("المادة:", "Material:"))} ${esc(pl(Q.count(mem), W.ayah))} · ≈ ${esc(pl(Math.round(K.pages(mem) * 10) / 10, W.page))}${d.items.length > 1 ? ` · ${esc(L("المتكرر بيتحسب مرة واحدة", "overlaps count once"))}` : ""}</p>` : `<p class="qb-prev">${esc(L("لسه ما اخترتش مادة.", "No material chosen yet."))}</p>`;
    const invT = d.track === "manzil" ? sw("binv", d.inv, esc(L("من محفوظي بس (المراجعة على المسجّل)", "Only from my memorization (revise what is declared)"))) : d.track === "sabqi" ? `<p class="qb-note">${esc(L("الربط مالوش مادة ثابتة: بياخد المقاطع الحديثة من الطابور، لما تأكّد حفظ جديد.", "Consolidation has no fixed material: it takes recent passages from the queue as you confirm new memorization."))}</p>` : `<p class="qb-fine">${esc(L("الحفظ الجديد بيتخطى المسجّل في محفوظك تلقائيًا.", "New memorization skips what is already declared."))}</p>`;
    return `<h2 class="qb-h2" id="qb-bsh" data-step>${esc(L("1. اختار المادة على الخريطة", "1. Pick the material on the map"))}</h2>${pickSeg}${invT}<ol class="qb-bboard" aria-label="${esc(L("الأجزاء الثلاثين", "The 30 juz"))}">${cells}</ol>` +
      `<p class="qb-legend"><span class="qb-lg"><span class="qb-sw bm t-${tone}" aria-hidden="true"></span>${esc(L("في المادة", "in the material"))}</span><span class="qb-lg">${glyph("full")}${esc(L("محفوظ كامل", "fully declared"))}</span><span class="qb-lg">${glyph("partial")}${esc(L("جزئي", "partly"))}</span></p>${extra}${list}${sum}`;
  }
  function builderWork(m, ui, d){
    const res = draftPlan(m, d), plan = res && res.plan, mem = draftMem(m, d), units = ["ayah", "page", "rub", "hizb", "juz", "surah"].concat(d.unit === "cut" ? ["cut"] : []);
    const meth = `<div class="qb-seg" role="group" aria-label="${esc(L("الطريقة", "Method"))}">${[["amount", L("مقدار يومي", "Daily amount")], ["end", L("تاريخ نهاية", "End date")], ["time", L("وقت يومي", "Daily time")]].map(([k, l]) => `<button type="button"${act("bmeth", k)} aria-pressed="${d.method === k}">${esc(l)}</button>`).join("")}</div>`;
    let body = "";
    if (d.track === "sabqi") body = `<label class="qb-fld"><span>${esc(L("المقدار في اليوم", "Daily amount"))}</span><select data-chg="bunit">${units.map(u => `<option value="${u}"${d.unit === u ? " selected" : ""}>${esc(unitWord(u).enN && K.lang === "en" ? unitWord(u).enN : unitWord(u).many)}</option>`).join("")}</select></label>${stepper("bamt", d.amount, unitWord(d.unit))}<p class="qb-fine">${esc(L("الربط: كل مقطع حديث يرجع 5 أيام ورا بعض (اقتراح من كتاب الشيخ عبد المحسن القاسم). تقدر تغيّر.", "Consolidation: each recent passage comes back on 5 consecutive days (suggested by Sheikh Abdul Muhsin al-Qasim's book). You can change it."))}</p>`;
    else if (d.method === "amount") body = `<div class="qb-ed-f"><label class="qb-fld"><span>${esc(L("الوحدة", "Unit"))}</span><select data-chg="bunit">${units.map(u => `<option value="${u}"${d.unit === u ? " selected" : ""}>${esc(K.lang === "en" ? unitWord(u).enN : unitWord(u).many)}</option>`).join("")}</select></label>${stepper("bamt", d.amount, unitWord(d.unit))}</div>` +
      (plan ? `<p class="qb-prev">${esc(L(`المادة هتاخد ${pl(P.sessionsFor(plan.track === "sabaq" ? P.material(plan, m.inv) : P.material(plan, m.inv), plan.unit, plan.amount, plan), W.session)}.`, `The material takes ${pl(P.sessionsFor(P.material(plan, m.inv), plan.unit, plan.amount, plan), W.session)}.`))}</p>` : "");
    else if (d.method === "end"){ const r = res && res.info;
      body = `<label class="qb-fld"><span>${esc(L("عايز تخلص يوم", "Finish by"))}</span><input type="date" value="${d.end}" min="${m.TODAY}" data-chg="bend"></label>` +
        (r ? r.error === "does-not-fit" ? `<p class="qb-note warn">${esc(L(`مش هتلحق: أقل عدد جلسات ${r.sessions} وعندك ${r.planned} يوم مخطط. أقرب نهاية ممكنة ${dshort(r.end)} بمقدار ${pl(r.amount, unitWord(r.unit))}.`, `It will not fit: at least ${r.sessions} sessions and you have ${r.planned} planned days. The earliest end is ${dshort(r.end)} at ${pl(r.amount, unitWord(r.unit))}.`))}</p>`
          : r.error ? `<p class="qb-note warn">${esc(ERR[r.error] ? ERR[r.error]() : r.error)}</p>` : `<p class="qb-prev">${esc(L(`عشان تخلص يوم ${dshort(d.end)}: ${pl(r.amount, unitWord(r.unit))} في اليوم، ${pl(r.sessions, W.session)}، آخرها ${dshort(r.end)}.`, `To finish by ${dshort(d.end)}: ${pl(r.amount, unitWord(r.unit))} a day, ${pl(r.sessions, W.session)}, the last on ${dshort(r.end)}.`))}</p>` : ""); }
    else { const r = res && res.info;
      body = stepper("bmin", d.minutes, W.min || {one: "دقيقة", two: "دقيقتين", few: "دقايق", many: "دقيقة", en1: "minute", enN: "minutes"}) +
        (r && !r.error ? `<p class="qb-prev">${esc(L(`في ${d.minutes} دقيقة تقريبًا: ${pl(r.amount, unitWord(r.unit))} في اليوم (تقديري).`, `In about ${d.minutes} minutes: ${pl(r.amount, unitWord(r.unit))} a day (estimate).`))}</p><p class="qb-fine">${esc(r.rate.basis === "personal" ? L(`التقدير من متوسط جلساتك المتوقّتة (${r.rate.n} جلسة)، وكل آية مش بنفس المجهود.`, `The estimate uses the median of your timed sessions (${r.rate.n}); not every ayah takes the same effort.`) : L(`تقدير عام (${r.rate.min} دقيقة للصفحة) لحد ما يبقى عندك 5 جلسات متوقّتة؛ وكل آية مش بنفس المجهود.`, `A general estimate (${r.rate.min} min a page) until you have 5 timed sessions; not every ayah takes the same effort.`))}</p>` : ""); }
    const reps = d.track === "sabaq" ? `<div class="qb-sub2"><p class="qb-par">${esc(L("التكرار لكل آية في الحفظ الموجّه", "Repetitions per ayah in guided memorization"))}</p>${stepper("breps", d.reps, {one: "مرة", two: "مرتين", few: "مرات", many: "مرة", en1: "time", enN: "times"})}<p class="qb-fine">${esc(L("20 مرة اقتراح من كتاب الشيخ عبد المحسن القاسم، مش شرط.", "20 is a suggestion from Sheikh Abdul Muhsin al-Qasim's book, not a requirement."))}</p></div>` : "";
    const src = d.src === "qasim" ? `<p class="qb-fine">${esc(L("المقدار المقترح حسب امتداد محفوظك من سورة الناس، من كتاب الشيخ عبد المحسن القاسم.", "The suggested amount follows how far your memorization reaches from an-Nas, from Sheikh Abdul Muhsin al-Qasim's book."))}</p>` : "";
    return `<h2 class="qb-h2" id="qb-bsh" data-step>${esc(L("2. المقدار", "2. The workload"))}</h2><p class="qb-prev">${esc(L("المادة:", "Material:"))} ${psg(mem) || esc(L("لسه ما اخترتش", "not chosen yet"))}</p>${d.track === "sabqi" ? "" : meth}${body}${src}${reps}`;
  }
  const stepper = (a, v, w) => `<div class="qb-stepper wide" role="group" aria-label="${esc(L("المقدار", "Amount"))}"><button type="button" class="qb-ib"${act(a, "-")} aria-label="${esc(L("أقل", "Less"))}">${K.icon("minus")}</button><output aria-live="polite">${esc(pl(v, w))}</output><button type="button" class="qb-ib"${act(a, "+")} aria-label="${esc(L("أكتر", "More"))}">${K.icon("plus")}</button></div>`;
  function builderSched(m, ui, d){
    const days = `<fieldset class="qb-days"><legend>${esc(L("أيام الخطة", "Plan days"))}</legend><div>${[6, 0, 1, 2, 3, 4, 5].map(w => `<button type="button"${act("bday", w)} aria-pressed="${d.days.includes(w)}">${esc(dayName(w))}</button>`).join("")}</div><p class="qb-fine">${esc(L("الأيام اللي مش متعلّمة أيام راحة؛ مفيش حاجة بتتراكم عليها.", "Unmarked days are rest days; nothing piles up on them."))}</p></fieldset>`;
    const start = `<label class="qb-fld"><span>${esc(L("تبدأ يوم", "Start on"))}</span><input type="date" value="${d.start}" min="${m.TODAY}" data-chg="bstart"></label>`;
    const order = d.track === "sabaq" ? `<div class="qb-seg" role="group" aria-label="${esc(L("الترتيب", "Order"))}"><button type="button"${act("border", "reverse")} aria-pressed="${d.order === "reverse"}">${esc(L("من سورة الناس وطالع", "From an-Nas upward"))}</button><button type="button"${act("border", "forward")} aria-pressed="${d.order !== "reverse"}">${esc(L("بترتيب المصحف", "In Mushaf order"))}</button></div>` : "";
    const rep = d.track === "manzil" ? `<div class="qb-seg" role="group" aria-label="${esc(L("الدورات", "Cycles"))}"><button type="button"${act("brep", 1)} aria-pressed="${d.repeat}">${esc(L("دورات متكررة", "Repeating cycles"))}</button><button type="button"${act("brep", 0)} aria-pressed="${!d.repeat}">${esc(L("مرة واحدة", "A single pass"))}</button></div>` : "";
    return `<h2 class="qb-h2" id="qb-bsh" data-step>${esc(L("3. المواعيد", "3. The schedule"))}</h2>${days}${start}${order}${rep}<p class="qb-fine">${esc(L("لكل نوع جدوله: الحفظ والربط والمراجعة كل واحدة خطة لوحدها بأيامها.", "Each track has its own schedule: memorization, consolidation and revision are separate plans with their own days."))}</p>`;
  }
  function teacherForm(m, ui, d){
    return `<section class="qb-bstep"><h2 class="qb-h2" id="qb-bsh" data-step>${esc(L("واجب جديد", "A new assignment"))}</h2><div class="qb-addf"><label class="qb-fld"><span>${esc(L("السورة", "Surah"))}</span><select data-chg="bs">${QJ.NAMES[K.lang].map((n, i) => `<option value="${i + 1}"${(ui.local.bs || 78) === i + 1 ? " selected" : ""}>${i + 1}. ${esc(n)}</option>`).join("")}</select></label><label class="qb-fld"><span>${esc(L("من آية", "From ayah"))}</span><input type="number" min="1" value="${ui.local.ba1 || 1}" data-chg="ba1"></label><label class="qb-fld"><span>${esc(L("لآية", "To ayah"))}</span><input type="number" min="1" value="${ui.local.ba2 || 40}" data-chg="ba2"></label></div>` +
      `<div class="qb-seg" role="group" aria-label="${esc(L("نوع الواجب", "Kind"))}">${[["new", L("حفظ", "Memorize")], ["revise", L("مراجعة", "Revise")], ["recite", L("تسميع", "Recite")]].map(([k, l]) => `<button type="button"${act("tkind", k)} aria-pressed="${(ui.local.tk || "recite") === k}">${esc(l)}</button>`).join("")}</div>` +
      `<label class="qb-fld"><span>${esc(L("اليوم", "Day"))}</span><input type="date" value="${P.addDays(m.TODAY, 2)}" min="${m.TODAY}"></label>` +
      `<p class="qb-prev">${esc(L("هيظهر على وردي في يومه كعلامة على الخريطة:", "It appears on My Daily Quran on its day, as a pin on the map:"))} ${psg(Q.range(ui.local.bs || 78, ui.local.ba1 || 1, ui.local.bs || 78, Math.min(Q.AYAHS[(ui.local.bs || 78) - 1], ui.local.ba2 || 40)))}</p>` +
      `<div class="qb-bnav"><button type="button" class="qb-btn"${go("plans")}>${esc(L("إلغاء", "Cancel"))}</button><button type="button" class="qb-primary sm"${act("tsave")}>${esc(L("احفظ الواجب", "Save the assignment"))}</button></div></section>`;
  }
  const ERR = {"all-held": () => L("كل المادة دي محفوظة أصلًا؛ مفيش حاجة جديدة تتحفظ.", "All of this material is already declared; there is nothing new to memorize."), "none-held": () => L("مفيش حاجة من المادة دي في محفوظك، والمراجعة على المسجّل بس.", "None of this material is declared, and this revision covers declared passages only."),
    "end-passed": () => L("تاريخ النهاية عدّى.", "The end date has passed."), "no-planned-days": () => L("مفيش أيام مخططة بين البداية والنهاية.", "There are no planned days between start and end."), invalid: () => L("اختار المادة الأول.", "Choose the material first."),
    "no-material": () => L("اختار المادة الأول.", "Choose the material first."), "bad-dates": () => L("التاريخ مش مظبوط.", "The date is not valid."), "end-before-start": () => L("النهاية قبل البداية.", "The end is before the start.")};
  function warnText(m, w){
    const other = w.with ? title(m, m.plans.find(p => p.id === w.with)) : "";
    const T = {"held-excluded": L(`${pl(w.n, W.ayah)} من المادة محفوظة أصلًا، فمش هتدخل الحفظ الجديد.`, `${pl(w.n, W.ayah)} of the material are already declared, so they are left out of new memorization.`),
      "not-held": L(`${pl(w.n, W.ayah)} من المادة مش مسجّلة في محفوظك؛ المراجعة هتشملها برضه.`, `${pl(w.n, W.ayah)} of the material are not declared; the revision includes them anyway.`),
      "sabaq-over-max": L(`في جلسة فيها ≈ ${N(w.n)} صفحة حفظ جديد، أكتر من صفحتين المقترحين.`, `A session holds ≈ ${N(w.n)} pages of new memorization, more than the suggested two.`),
      "manzil-over-max": L(`في جلسة مراجعة فيها ≈ ${N(w.n)} صفحة، أكتر من 5 أجزاء.`, `A revision session holds ≈ ${N(w.n)} pages, more than 5 juz.`),
      "end-not-met": L(`الخطة مش هتخلص قبل التاريخ اللي حددته (${pl(w.n, W.session)} فاضلة).`, `The plan will not finish before the date you set (${pl(w.n, W.session)} left).`),
      "very-long": L("الخطة بالمقدار ده أطول من 10 سنين.", "At this amount the plan runs longer than 10 years."),
      "overlap-same": L(`نفس ${pl(w.n, W.ayah)} موجودة في «${other}» من نفس النوع. لو ده مقصود، أكّد تحت.`, `The same ${pl(w.n, W.ayah)} are in "${other}", on the same track. If that is intended, confirm below.`),
      "overlap-intended": L(`${pl(w.n, W.ayah)} مشتركة مع «${other}»: ربط ومراجعة لنفس المقطع، وده مقصود.`, `${pl(w.n, W.ayah)} shared with "${other}": consolidation and revision of the same passage, which is intended.`),
      "overlap-mixed": L(`${pl(w.n, W.ayah)} مشتركة مع «${other}»: حفظ جديد لمقطع بيتراجع. غالبًا مش مقصود.`, `${pl(w.n, W.ayah)} shared with "${other}": new memorization of a passage under revision. Probably not intended.`),
      "heavy-day": L(`${pl(w.n, W.day)} في الأسبوعين الجايين الحمل فيهم تقيل (أكتر من 5 أجزاء مراجعة وصفحتين حفظ).`, `${pl(w.n, W.day)} in the next two weeks carry a heavy load (above 5 juz of revision and 2 new pages).`),
      "empty-queue": L("طابور الربط فاضي لحد ما تأكّد حفظ جديد.", "The consolidation queue stays empty until you confirm new memorization.")};
    return T[w.code] || w.code;
  }
  function scrPreview(m, ui){
    const d = draftFor(m, ui);
    if (d.track === "teacher") return scrBuilder(m, ui);
    const res = draftPlan(m, d), plan = res && res.plan, others = m.plans.filter(p => p.state === "active" && p.id !== (d.edit || "")), cur = d.edit ? m.plans.find(p => p.id === d.edit) : null;
    const back = `<div class="qb-bnav"><button type="button" class="qb-btn"${go("builder", {d, step: 3}, "back")}>${arw("b")}<span>${esc(L("رجوع للمواعيد", "Back to the schedule"))}</span></button></div>`;
    if (!plan) return frame("preview", head(esc(L("معاينة الخطة", "Plan preview")), esc(L("محتاج مادة الأول.", "Material is needed first."))) + stepsNav(4, d) + `<p class="qb-note warn">${esc(ERR.invalid())}</p>` + back);
    const pv = P.preview(cur, plan, m.ctx, others), aft = pv.after || {};
    const fc = pv.errors.length ? [] : P.forecast(plan, m.ctx, {days: 3700, limit: 5000}).filter(s => !s.rec || s.open.length);
    const pass = plan.track === "manzil" ? fc.filter(s => (s.cyc || 1) === ((fc[0] && fc[0].cyc) || 1)) : fc, lastS = pass[pass.length - 1];
    const eff = P.material(plan, m.inv), alt = pass.map((s, k) => ({set: s.ranges, cls: k % 2 ? "s2" : "s1"}));
    const sessionsMap = pass.length ? matPath(plan.track === "sabqi" ? Q.union(...pass.map(s => s.ranges)) : eff, alt.concat(lastS ? [{set: lastS.ranges, cls: "last"}] : []), {label: L(`${pass.length} جلسة على المادة`, `${pass.length} sessions along the material`), cls: "sess"}) : "";
    const list = pass.slice(0, ui.local.allS ? 2000 : 5), isPartialLast = lastS && pass.length > 1 && Q.count(lastS.ranges) < Q.count(pass[0].ranges);
    const rows = list.map((s, k) => `<li><span class="qb-sn">${N(k + 1)}</span><span>${psg(s.ranges)}</span><span class="qb-dim">${esc(dshort(s.day))}</span></li>`).join("") + (!ui.local.allS && pass.length > 6 ? `<li class="gap"><span></span><span class="qb-dim">…</span><span></span></li>` : "") +
      (lastS && !ui.local.allS && pass.length > 5 ? `<li class="last"><span class="qb-sn">${N(pass.length)}</span><span>${psg(lastS.ranges)}${isPartialLast ? `<small>${esc(L(` الجزء الأخير: ${pl(Q.count(lastS.ranges), W.ayah)}`, ` the final portion: ${pl(Q.count(lastS.ranges), W.ayah)}`))}</small>` : ""}</span><span class="qb-dim">${esc(dshort(lastS.day))}</span></li>` : "");
    const ld = P.load([plan].concat(others), m.ctx, {days: 7});
    const errs = pv.errors.map(e => `<li class="err">${esc(ERR[e.code] ? ERR[e.code]() : e.code)}</li>`).join(""), warns = pv.warnings.map(w => `<li class="${w.code === "overlap-intended" ? "info" : "warn"}">${esc(warnText(m, w))}</li>`).join("");
    const needAck = pv.warnings.some(w => w.code === "overlap-same"), ack = !!ui.local.ack;
    const edit = cur ? `<section class="qb-sec" aria-labelledby="qb-pe">${h2("qb-pe", esc(L("اللي هيتغيّر في الخطة", "What changes in the plan")))}<ul class="qb-sugl"><li>${esc(L(`قبل: ${pv.before && pv.before.sessions} جلسة، آخرها ${pv.before && pv.before.end ? dshort(pv.before.end) : "—"} · بعد: ${aft.sessions} جلسة، آخرها ${aft.end ? dshort(aft.end) : "—"}`, `Before: ${pv.before && pv.before.sessions} sessions, last ${pv.before && pv.before.end ? dshort(pv.before.end) : "—"} · After: ${aft.sessions} sessions, last ${aft.end ? dshort(aft.end) : "—"}`))}</li><li>${esc(L(`${pv.keep.length} جلسة بتفضل زي ما هي (اللي اتأكد مش بيتغيّر)، ${pv.drop.length} جلسة مخططة بتتشال.`, `${pv.keep.length} sessions stay as they are (confirmed work never changes), ${pv.drop.length} planned sessions are dropped.`))}</li>${pv.outside ? `<li>${esc(L(`${pl(pv.outside, W.ayah)} اتأكدت قبل كده برّه المادة الجديدة: بتفضل في سجلك.`, `${pl(pv.outside, W.ayah)} confirmed earlier fall outside the new material: they stay in your history.`))}</li>` : ""}</ul></section>` : "";
    const inner = head(esc(L("معاينة الخطة", "Plan preview")), esc(draftTitle(m, d))) + stepsNav(4, d) +
      `<section class="qb-pv-sum" aria-labelledby="qb-bsh"><h2 class="qb-h2" id="qb-bsh" data-step>${esc(L("4. المعاينة: الجلسات على المادة", "4. Preview: the sessions along the material"))}</h2>` +
      (pv.errors.length ? "" : `<p class="qb-pv-big">${esc(L(`${pl(aft.sessions || pass.length, W.session)}، آخرها ${aft.end ? dlong(aft.end) : "—"}`, `${pl(aft.sessions || pass.length, W.session)}, the last on ${aft.end ? dlong(aft.end) : "—"}`))}</p><p class="qb-prev">${esc(K.track(plan.track))} · ${esc(amountLabel(plan.unit, plan.amount))} · ${esc(daysLabel(plan.days))} · ${esc(L(`من ${dshort(plan.start)}`, `from ${dshort(plan.start)}`))}</p>`) +
      placeMap(m.inv, {items: [], legend: false, table: false, cls: "qb-mini", mat: eff, matTone: TONE[plan.track]}) + sessionsMap +
      (errs || warns ? `<ul class="qb-warn" aria-label="${esc(L("ملاحظات قبل الحفظ", "Notes before saving"))}">${errs}${warns}</ul>` : "") +
      (pass.length ? `<ol class="qb-sessl" aria-label="${esc(L("حدود الجلسات بالظبط", "Exact session boundaries"))}">${rows}</ol>${pass.length > 5 ? `<button type="button" class="qb-link"${act("allS")} aria-expanded="${!!ui.local.allS}">${esc(ui.local.allS ? L("اختصر", "Show fewer") : L(`كل الجلسات (${pass.length})`, `All sessions (${pass.length})`))}</button>` : ""}` : "") + `</section>` +
      `<section class="qb-sec" aria-labelledby="qb-pl">${h2("qb-pl", esc(L("الحمل اليومي مع خططك التانية", "Daily load with your other plans")))}${weekCols(m, ld, ui, {hl: plan.id})}</section>` + edit +
      (needAck ? chk("ack", ack ? "0" : "1", ack, esc(L("أيوه، عارف إن فيه تداخل، وده مقصود", "Yes, I know there is an overlap, and it is intended"))) : "") +
      `<div class="qb-bnav"><button type="button" class="qb-btn"${go("builder", {d, step: 3}, "back")}>${arw("b")}<span>${esc(L("رجوع", "Back"))}</span></button><button type="button" class="qb-primary sm"${act("bsave")} ${pv.errors.length || (needAck && !ack) ? "disabled" : ""}>${K.icon("check")}<span>${esc(cur ? L("احفظ التعديل", "Save the change") : L("احفظ الخطة", "Save the plan"))}</span></button></div><p class="qb-fine">${esc(L("مفيش حاجة بتتكتب قبل «احفظ».", "Nothing is written before \"Save\"."))}</p>`;
    return frame("preview", inner);
  }

  /* ---------- the notebook of difficult passages, located on the map ---------- */
  const TAGTONE = {forgot: "fg", similar: "link", link: "rev", teacher: "tch"};
  function tagGlyph(t){ const p = {forgot: '<path d="M4 4l8 8M12 4l-8 8"/>', similar: '<path d="M3 6h10M3 10h10"/>', link: '<path d="M5.5 10.5l5-5M4.5 7.5l-1 1a2.1 2.1 0 0 0 3 3l1-1M11.5 8.5l1-1a2.1 2.1 0 0 0-3-3l-1 1"/>', teacher: '<circle cx="8" cy="5.5" r="2.3"/><path d="M3.5 13c.5-2.6 2.3-3.8 4.5-3.8s4 1.2 4.5 3.8"/>'}[t] || "";
    return `<svg class="qb-tg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${p}</svg>`; }
  function scrNotebook(m, ui){
    const f = ui.local.tag || "all", marks = m.marks.filter(x => f === "all" || x.tag === f);
    const items = marks.map((x, k) => ({id: "mk" + k, g: x.r[0][0], tone: TAGTONE[x.tag], shape: "tag", tag: x.tag, state: ui.local.mk === "mk" + k ? "sel" : "mark", ranges: x.r, label: `${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}: ${K.range(x.r)}`, first: k === 0}));
    const seg = `<label class="qb-fld qb-filt"><span>${esc(L("اعرض", "Show"))}</span><select data-chg="tagSel">${[["all", L("كل العلامات", "All marks")]].concat(Object.keys(K.MARK).map(t => [t, L(K.MARK[t].ar, K.MARK[t].en)])).map(([k, l]) => `<option value="${k}"${f === k ? " selected" : ""}>${esc(l)} (${N(k === "all" ? m.marks.length : m.marks.filter(x => x.tag === k).length)})</option>`).join("")}</select></label>`;
    const rows = marks.map((x, k) => { const [s, a1] = Q.sa(x.r[0][0]), a2 = Q.sa(gEnd(x.r))[1], show = (ui.local.show || []).includes(k), short = Q.count(x.r) <= 6;
      return `<li class="qb-nb t-${TAGTONE[x.tag]}${ui.local.mk === "mk" + k ? " on" : ""}" id="qb-mk${k}"><p class="qb-nb-h"><span class="qb-nb-t">${tagGlyph(x.tag)}${esc(L(K.MARK[x.tag].ar, K.MARK[x.tag].en))}</span>${psg(x.r)}<span class="qb-dim">· ${esc(dshort(x.day))} · ${esc(L({new: "حفظ جديد", consolidate: "ربط", revise: "مراجعة", recite: "تسميع", read: "تلاوة"}[x.kind] || "", x.kind))}</span></p>` +
        (x.t ? `<p class="qb-nb-n" lang="ar">${esc(x.t)}</p>` : "") +
        (show && short ? `<div class="qj-text qb-nb-q">${K.ayahs(s, a1, a2, {})}</div>` : "") +
        `<p class="qb-nb-a">${short ? `<button type="button" class="qb-link"${act("show", k)} aria-expanded="${show}">${esc(show ? L("اخفي الآية", "Hide the ayah") : L("اعرض الآية", "Show the ayah"))}</button>` : ""}<button type="button" class="qb-link"${go("mushaf", {read: 1, pg: Q.unitOf(x.r[0][0]).page}, "open-" + k)}>${esc(L("افتح في المصحف", "Open in the Mushaf"))}</button>${m.sabqi ? `<button type="button" class="qb-link"${act("nbq", k)}>${esc((ui.local.nbq || []).includes(k) ? L("اتضافت للربط (في النموذج)", "Added to consolidation (prototype)") : L("راجعها في الربط", "Review it in consolidation"))}</button>` : ""}</p></li>`; }).join("");
    const inner = head(esc(L("دفتر المقاطع الصعبة", "Difficult passages")), esc(L("العلامات اللي حطيتها وانت بتسجّل جلساتك، على خريطة القرآن. مش تقييم.", "The marks you made while recording sessions, on the map of the Quran. Not an evaluation.")), `<a href="#quran-journey" class="qb-link"${go("journey")}>${esc(L("رحلتي", "My Journey"))}</a>`) +
      (m.marks.length ? placeMap(m.inv, {items, anySel: !!ui.local.mk, pinAct: "mkpin", cap: esc(L("مكان كل علامة", "Where each mark is")), pinsLabel: L("العلامات على الخريطة", "Marks on the map"), tableCol: L("علامات هنا", "Marks here"), legendx: Object.keys(K.MARK).map(t => `<span class="qb-lg t-${TAGTONE[t]}"><span class="qb-disc xs qb-tagd" aria-hidden="true">${tagGlyph(t)}</span>${esc(L(K.MARK[t].ar, K.MARK[t].en))}</span>`).join("")}) + seg + (rows ? `<ol class="qb-nbl">${rows}</ol>` : `<p class="qb-quietp">${esc(L("مفيش علامات من النوع ده.", "No marks of this kind."))}</p>`)
        : `<div class="qb-empty"><p class="qb-par">${esc(L("مفيش مقاطع متعلّمة لسه. وانت بتسجّل جلسة، تقدر تعلّم على آية: نسيان، تشابه آيات، ربط بين الآيات، أو ملاحظة من المحفظ؛ وهتلاقيها هنا في مكانها على الخريطة.", "No marked passages yet. When you record a session you can mark an ayah: forgetting, similar verses, linking verses, or a teacher's note; you will find it here, in its place on the map."))}</p></div>`);
    return frame("notebook", inner);
  }

  /* ---------- رحلتي: recorded days, coverage over time from dated sessions only, laps, the queue ---------- */
  function weeklyStrips(m){
    const sess = m.sessions.filter(s => s.done.length); if (!sess.length) return "";
    const weeks = []; for (let k = 0; k < 8; k++){ const end = P.addDays(m.TODAY, -7 * k), start = P.addDays(end, -6); weeks.push({start, end, list: sess.filter(s => s.day >= start && s.day <= end)}); }
    const lane = (set, cls) => Q.normalize(set).map(([a, b]) => { const x1 = xIn(a, 1, 30), x2 = xIn(b, 1, 30, true); return `<i style="inset-inline-start:${pct(x1 / 100)};width:max(2px,${pct((x2 - x1) / 100)})"></i>`; }).join("");
    const rows = weeks.map(w => { const by = k => Q.union(...w.list.filter(s => s.kind === k).map(s => s.done));
      const nw = by("new"), cs = by("consolidate"), rv = by("revise");
      return `<li><span class="qb-ws-d">${esc(dshort(w.start))}</span><span class="qb-ws-b" aria-hidden="true"><span class="ln t-new">${lane(nw)}</span><span class="ln t-link">${lane(cs)}</span><span class="ln t-rev">${lane(rv)}</span></span>` +
        `<span class="sr">${esc(L(`أسبوع ${dshort(w.start)}: `, `Week of ${dshort(w.start)}: `))}${nw.length ? esc(L("حفظ ", "new ")) + psg(nw) + "؛ " : ""}${cs.length ? esc(L("ربط ", "consolidation ")) + psg(cs) + "؛ " : ""}${rv.length ? esc(L("مراجعة ", "revision ")) + psg(rv) : ""}${!w.list.length ? esc(L("مفيش جلسات مؤكدة", "no confirmed sessions")) : ""}</span></li>`; }).join("");
    const nums = [1, 5, 10, 15, 20, 25, 30].map(j => `<span style="inset-inline-start:${pct((j - 0.5) / 30)}">${j}</span>`).join("");
    return `<ol class="qb-wstrips" aria-label="${esc(L("اللي اتأكد كل أسبوع على خريطة القرآن", "What was confirmed each week, on the map of the Quran"))}">${rows}</ol><div class="qb-ws-nums" aria-hidden="true"><span></span><span class="qb-nums">${nums}</span></div>` +
      `<p class="qb-legend"><span class="qb-lg"><span class="qb-sw ln-new" aria-hidden="true"></span>${esc(K.track("sabaq", "sh"))}</span><span class="qb-lg"><span class="qb-sw ln-link" aria-hidden="true"></span>${esc(K.track("sabqi", "sh"))}</span><span class="qb-lg"><span class="qb-sw ln-rev" aria-hidden="true"></span>${esc(K.track("manzil", "sh"))}</span><span class="qb-lg">${esc(L("من الجلسات المؤرخة بس، الأحدث فوق.", "From dated sessions only, newest on top."))}</span></p>`;
  }
  function calendar(m, ui){
    if (!m.plans.length && !m.sessions.length) return "";
    const view = ui.local.cv || "month", months = [...new Set(m.cal.map(c => c.d.slice(0, 7)))], mo = ui.local.mo || m.TODAY.slice(0, 7), mi = months.indexOf(mo);
    const byDay = Object.fromEntries(m.cal.map(c => [c.d, c]));
    const CAL_I = {done: "check", partial: "half", planned: "ring", rest: "dash", none: "dot", future: "fut"};
    const icon = s => ({check: glyph("full"), half: glyph("partial"), ring: '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>', dash: '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>', dot: '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="1.4" fill="currentColor"/></svg>', fut: '<svg class="qb-g" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 1.6"/></svg>'})[CAL_I[s]];
    const sel = ui.local.cd || m.TODAY;
    const cell = d => { const c = byDay[d]; if (!c) return `<span class="qb-cal-x" aria-hidden="true"></span>`;
      return `<button type="button" class="qb-cal-d st-${c.state}${d === m.TODAY ? " today" : ""}"${act("cday", d)} data-rove="cal" tabindex="${d === sel ? 0 : -1}" aria-pressed="${d === sel}" aria-label="${esc(`${dlong(d)}: ${L(K.CAL[c.state].ar, K.CAL[c.state].en)}${c.n ? L(`، ${c.n} آية اتأكدت`, `, ${c.n} ayahs confirmed`) : ""}`)}"><span>${+d.slice(8)}</span>${icon(c.state)}</button>`; };
    let grid = "";
    const heads = [6, 0, 1, 2, 3, 4, 5].map(w => `<span class="qb-cal-h" aria-hidden="true">${esc(dayName(w))}</span>`).join("");
    if (view === "month"){ const first = mo + "-01", lead = (P.weekday(first) + 1) % 7, dim = new Date(Date.UTC(+mo.slice(0, 4), +mo.slice(5, 7), 0)).getUTCDate();
      const cells = []; for (let k = 0; k < lead; k++) cells.push(`<span class="qb-cal-x" aria-hidden="true"></span>`); for (let k = 1; k <= dim; k++) cells.push(cell(`${mo}-${String(k).padStart(2, "0")}`));
      grid = `<div class="qb-cal" role="group" aria-label="${esc(K.day(first, {month: "long", year: "numeric"}))}">${heads}${cells.join("")}</div>`; }
    else { const lead = (P.weekday(m.TODAY) + 1) % 7, start = P.addDays(m.TODAY, -lead); grid = `<div class="qb-cal" role="group" aria-label="${esc(L("الأسبوع ده", "This week"))}">${heads}${Array.from({length: 7}, (_, k) => cell(P.addDays(start, k))).join("")}</div>`; }
    const dayS = m.sessions.filter(s => s.day === sel);
    const det = `<div class="qb-cal-det" aria-live="polite"><p class="qb-wkdet-h">${esc(dlong(sel))}: ${esc(byDay[sel] ? L(K.CAL[byDay[sel].state].ar, K.CAL[byDay[sel].state].en) : "")}</p>${dayS.length ? `<ul>${dayS.map(s => `<li class="t-${{new: "new", consolidate: "link", revise: "rev"}[s.kind] || "tch"}"><span class="qb-dot" aria-hidden="true"></span>${esc(L({new: "حفظ", consolidate: "ربط", revise: "مراجعة", recite: "تسميع"}[s.kind] || "", s.kind))}: ${s.done.length ? psg(s.done) : psg(s.ranges)} <span class="qb-dim">${esc(s.status === "done" ? L("اتأكدت", "confirmed") : s.status === "partial" ? L("جزء منها", "partly") : L("مخططة", "planned"))}${s.by === "teacher" ? esc(L(" · مع المحفظ", " · with the teacher")) : ""}</span></li>`).join("")}</ul>` : `<p class="qb-quietp">${esc(byDay[sel] && byDay[sel].state === "none" ? L("مفيش حاجة مسجّلة اليوم ده؛ ده مش معناه تقصير.", "Nothing recorded that day; that does not mean a failure.") : L("مفيش جلسات.", "No sessions."))}</p>`}</div>`;
    const ctl = `<div class="qb-cal-ctl"><div class="qb-seg" role="group" aria-label="${esc(L("العرض", "View"))}"><button type="button"${act("cv", "week")} aria-pressed="${view === "week"}">${esc(L("أسبوع", "Week"))}</button><button type="button"${act("cv", "month")} aria-pressed="${view === "month"}">${esc(L("شهر", "Month"))}</button></div>${view === "month" ? `<span class="qb-cal-m"><button type="button" class="qb-ib"${act("mo", months[mi - 1] || "")} ${mi > 0 ? "" : "disabled"} aria-label="${esc(L("الشهر اللي قبله", "Previous month"))}">${arw("b")}</button><b>${esc(K.day(mo + "-01", {month: "long", year: "numeric"}))}</b><button type="button" class="qb-ib"${act("mo", months[mi + 1] || "")} ${mi < months.length - 1 ? "" : "disabled"} aria-label="${esc(L("الشهر اللي بعده", "Next month"))}">${arw("f")}</button></span>` : ""}</div>`;
    const lg = `<p class="qb-legend">${Object.keys(K.CAL).map(s => `<span class="qb-lg st-${s}">${icon(s)}${esc(L(K.CAL[s].ar, K.CAL[s].en))}</span>`).join("")}</p>`;
    return ctl + grid + lg + `<p class="qb-fine">${esc(L("السنة هتبان لما يبقى السجل أطول من شهرين.", "The year view appears once the record is longer than two months."))}</p>` + det;
  }
  function laps(m){
    const list = m.plans.filter(p => p.track === "manzil"); if (!list.length) return "";
    return list.map(p => { const st = m.st[p.id], pr = m.prog[p.id], mine = m.sessions.filter(s => s.plan === p.id && s.done.length);
      const done = []; for (let c = 1; c < st.cycle; c++){ const ss = mine.filter(s => (s.cyc || 1) === c); if (ss.length) done.push({c, from: ss[0].day, to: ss[ss.length - 1].day}); }
      const shown = done.slice(-4), hidden = done.length - shown.length;
      return `<div class="qb-lap t-rev"><p class="qb-cy-h"><span class="qb-tk">${esc(title(m, p))}</span><span class="qb-dim">${esc(L(`${pl(done.length, W.cycle)} كاملة مسجّلة`, `${pl(done.length, W.cycle)} completed on record`))}</span></p>` +
        (hidden > 0 ? `<p class="qb-fine">${esc(L(`و${pl(hidden, W.cycle)} قبلهم`, `and ${pl(hidden, W.cycle)} before them`))}</p>` : "") +
        shown.map(x => `<div class="qb-lap-r"><span class="qb-lap-l">${esc(L(`الدورة ${x.c}`, `Cycle ${x.c}`))}<small>${esc(`${dshort(x.from)} – ${dshort(x.to)}`)}</small></span>${matPath(pr.eff, [{set: pr.eff, cls: "cov"}], {ends: false, label: L(`الدورة ${x.c} كاملة`, `Cycle ${x.c} complete`), cls: "lap"})}</div>`).join("") +
        `<div class="qb-lap-r cur"><span class="qb-lap-l">${esc(L(`الدورة ${st.cycle}`, `Cycle ${st.cycle}`))}<small>${esc(L("دلوقتي", "now"))}</small></span>${matPath(pr.eff, [{set: pr.covered, cls: "cov"}], {ends: false, label: L(`الدورة ${st.cycle}: ${st.covered} من ${st.eff} آية`, `Cycle ${st.cycle}: ${st.covered} of ${st.eff} ayahs`), cls: "lap"})}</div>` +
        (done.length === 0 && st.cycle > 1 ? `<p class="qb-fine">${esc(L(`الدورات قبل الدورة ${st.cycle} اتحسبت قبل سجل الجلسات.`, `Cycles before ${st.cycle} were counted before the session record.`))}</p>` : "") + `</div>`; }).join("");
  }
  function scrJourney(m, ui){
    if (m.flags.first) return frame("journey", head(esc(L("رحلتي", "My Journey")), esc(L("هنا هتلاقي اللي اتسجّل بالتاريخ: الأيام، الدورات، والمقاطع.", "Here you will find what was recorded, by date: days, cycles and passages.")) ) + `<div class="qb-empty"><p class="qb-par">${esc(L("لسه مفيش جلسات مسجّلة. أول ما تأكّد جلسة، هتظهر هنا في يومها وعلى الخريطة.", "No sessions recorded yet. As soon as you confirm one, it appears here on its day and on the map."))}</p><div class="qb-actrow"><button type="button" class="qb-primary"${go("hifz")}>${esc(L("سجّل محفوظك", "Record what you know"))}</button></div></div>`);
    const newS = m.sessions.filter(s => s.kind === "new" && s.done.length), dated = Q.union(...newS.map(s => s.done)), undated = Q.count(Q.subtract(m.inv, dated));
    const revS = m.sessions.filter(s => (s.kind === "revise" || s.kind === "consolidate") && s.done.length).slice(-5).reverse();
    const mem = `<section class="qb-sec" aria-labelledby="qb-jm">${h2("qb-jm", esc(L("اللي اتحفظ بتاريخ", "Memorized, with dates")))}${newS.length ? `<ul class="qb-dl">${newS.slice(-6).reverse().map(s => `<li><span class="qb-dim">${esc(dshort(s.day))}</span>${psg(s.done)}${s.by === "teacher" ? `<span class="qb-dim">${esc(L(" · مع المحفظ", " · with the teacher"))}</span>` : ""}</li>`).join("")}</ul>` : `<p class="qb-quietp">${esc(L("مفيش جلسات حفظ جديد مؤكدة.", "No confirmed new-memorization sessions."))}</p>`}${undated ? `<p class="qb-fine">${esc(L(`${pl(undated, W.ayah)} مسجّلة في محفوظك من غير تاريخ؛ مش بنخترعلها تاريخ.`, `${pl(undated, W.ayah)} are declared without a date; we never invent one.`))}</p>` : ""}</section>`;
    const rev = revS.length ? `<section class="qb-sec" aria-labelledby="qb-jr">${h2("qb-jr", esc(L("آخر مراجعات اتأكدت", "Recently confirmed revision")))}<ul class="qb-dl">${revS.map(s => `<li class="t-${s.kind === "revise" ? "rev" : "link"}"><span class="qb-dim">${esc(dshort(s.day))}</span>${psg(s.done)}<span class="qb-dim">· ${esc(s.kind === "revise" ? L("مراجعة", "revision") : L("ربط", "consolidation"))}${s.fb ? ` · ${esc(L(K.FB[s.fb].ar, K.FB[s.fb].en))}` : ""}</span></li>`).join("")}</ul></section>` : "";
    const nb = `<section class="qb-sec" aria-labelledby="qb-jn">${h2("qb-jn", esc(L("دفتر المقاطع الصعبة", "Difficult passages")))}${m.marks.length ? placeMap(m.inv, {items: m.marks.map((x, k) => ({id: "j" + k, g: x.r[0][0], tone: TAGTONE[x.tag], shape: "tag", tag: x.tag, state: "mark", label: `${L(K.MARK[x.tag].ar, K.MARK[x.tag].en)}: ${K.range(x.r)}`})), selectable: false, pinAct: "nbgo", legend: false, table: false, cls: "qb-mini qb-nmap"}) : ""}<p class="qb-par">${esc(m.marks.length ? L(`${pl(m.marks.length, W.item)} متعلّمة.`, `${pl(m.marks.length, W.item)} marked.`) : L("مفيش علامات لسه.", "No marks yet."))} <a href="#quran-journey" class="qb-link"${go("notebook")}>${esc(L("افتح الدفتر", "Open the notebook"))}</a></p></section>`;
    const r = m.reading;
    const reading = `<section class="qb-sec" aria-labelledby="qb-jt">${h2("qb-jt", esc(K.track("read")))}<p class="qb-par">${esc(L(`علامة الختمة صفحة ${r.page} من 604 · ${pl(r.khatmas, {one: "ختمة واحدة", two: "ختمتين", few: "ختمات", many: "ختمة", en1: "khatma", enN: "khatmas"})} مسجّلة.`, `Khatma bookmark at page ${r.page} of 604 · ${r.khatmas} khatmas recorded.`))}</p><p class="qb-fine">${esc(L("صفحات القراءة اليومية (من سجل الأيام) بتتعرض هنا لوحدها، بعيد عن الحفظ والمراجعة.", "Daily pages read (from the day records) show here on their own, apart from memorization and revision."))}</p></section>`;
    const inner = head(esc(L("رحلتي", "My Journey")), esc(L("اللي اتسجّل فعلًا، بالتاريخ. مفيش درجات ولا سلاسل أيام.", "What was actually recorded, by date. No scores and no streaks."))) +
      `<div class="qb-jgrid"><div class="qb-j1"><section class="qb-sec" aria-labelledby="qb-jw">${h2("qb-jw", esc(L("القرآن أسبوع بأسبوع", "The Quran, week by week")))}${weeklyStrips(m) || `<p class="qb-quietp">${esc(L("مفيش جلسات مؤكدة لسه.", "No confirmed sessions yet."))}</p>`}</section>` +
      (m.plans.some(p => p.track === "manzil") ? `<section class="qb-sec" aria-labelledby="qb-jl">${h2("qb-jl", esc(L("دورات المراجعة", "Revision cycles")))}${laps(m)}</section>` : "") + mem + rev + `</div>` +
      `<div class="qb-j2"><section class="qb-sec" aria-labelledby="qb-jc">${h2("qb-jc", esc(L("الأيام المسجّلة", "Recorded days")))}${calendar(m, ui) || `<p class="qb-quietp">${esc(L("مفيش خطة، فمفيش أيام مخططة.", "No plan, so no planned days."))}</p>`}</section>` +
      (m.sabqi ? `<section class="qb-sec" aria-labelledby="qb-jq">${h2("qb-jq", esc(L("طابور الربط", "Consolidation queue")))}${queueLine(m)}</section>` : "") +
      (m.week.length ? `<section class="qb-sec" aria-labelledby="qb-jk">${h2("qb-jk", esc(L("الأسبوع الجاي", "The week ahead")))}${weekCols(m, m.week, ui)}</section>` : "") + nb + reading + `</div></div>`;
    return frame("journey", inner);
  }

  /* ---------- the Zād library: four categories kept visibly apart ---------- */
  function scrZad(m, ui){
    const cat = ui.local.zc || "all", saved = ui.local.saved || [], mv = motiv(ui);
    const sv = id => `<button type="button" class="qb-ib"${act("zsave", id)} aria-pressed="${saved.includes(id)}" aria-label="${esc(saved.includes(id) ? L("محفوظة", "Saved") : L("احفظ", "Save"))}" title="${esc(L("احفظ", "Save"))}">${K.icon(saved.includes(id) ? "saved" : "save")}</button>`;
    const lv = Object.assign(zadVars(m), {surah: L("‹اسم السورة›", "‹surah name›"), juz: L("‹رقم الجزء›", "‹juz number›"), material: L("‹اسم الخطة›", "‹plan name›")});
    const orig = ZAD.M.filter(x => cat !== "saved" || saved.includes(x.id)).map(x => `<li class="qb-zl qb-zl-o"><p class="qb-zl-t">${esc(ZAD.fill(L(x.ar, x.en), lv))}</p><p class="qb-zl-m"><span>${esc(L(ZAD.CTX[x.ctx].ar, ZAD.CTX[x.ctx].en))}</span><span>${esc(x.id)}</span>${x.owner ? `<span>${esc(L("من أمثلة صاحب التطبيق", "owner's example"))}</span>` : ""}</p>${sv(x.id)}</li>`).join("");
    const rel = ZAD.R.filter(x => cat !== "saved" || saved.includes(x.id));
    const quran = rel.filter(x => x.kind === "quran").map(x => `<li class="qb-zl qb-zl-q"><div class="qj-text qb-zl-ayah">${K.ayahs(x.s, x.a, x.a, {})}</div><p class="qb-zl-m"><span>${esc(L(`سورة ${QJ.NAMES.ar[x.s - 1]}، الآية ${x.a}`, `Surah ${QJ.NAMES.en[x.s - 1]}, ayah ${x.a}`))}</span><span>${esc(L("النص من quran.json", "Text from quran.json"))}</span></p>${sv(x.id)}</li>`).join("");
    const hadith = rel.filter(x => x.kind === "hadith").map(x => { const h = K.hadith(x.hid); return h ? `<li class="qb-zl qb-zl-h"><p class="qb-zl-ht" lang="ar">${esc(h.text)}</p><p class="qb-zl-m"><span>${esc(h.grade)}</span><span lang="ar">${esc(h.book)}</span><span lang="ar">${esc(h.src)}</span><span class="qb-await">${esc(L("في انتظار مراجعة D", "Awaiting D's review"))}</span></p>${sv(x.id)}</li>` : ""; }).join("");
    const advice = rel.filter(x => x.kind === "advice").map(x => `<li class="qb-zl qb-zl-a"><p class="qb-zl-t">${esc(L(x.ar, x.en))}</p><p class="qb-zl-m"><span>${esc(L(x.src.ar, x.src.en))}</span><span class="qb-await">${esc(L(x.check.ar, x.check.en))}</span></p>${sv(x.id)}</li>`).join("");
    const sec = (k, h, d, body) => (cat === "all" || cat === k || cat === "saved") && body ? `<section class="qb-sec qb-zsec qb-zsec-${k}" aria-labelledby="qb-z${k}"><h2 class="qb-h2" id="qb-z${k}">${esc(h)}</h2><p class="qb-fine">${esc(d)}</p><ul class="qb-zlist">${body}</ul></section>` : "";
    const segC = `<label class="qb-fld qb-filt"><span>${esc(L("اعرض", "Show"))}</span><select data-chg="zcSel">${[["all", L("الأنواع الأربعة", "All four kinds")], ["o", L("كلام حياتي", "Hayati's words")], ["q", L("آيات", "Verses")], ["h", L("أحاديث", "Hadith")], ["a", L("نصائح", "Advice")], ["saved", L(`المحفوظ (${saved.length})`, `Saved (${saved.length})`)]].map(([k, l]) => `<option value="${k}"${cat === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
    const pref = `<div class="qb-zpref"><p class="qb-par">${esc(L("التحفيز في وردي:", "Motivation on My Daily Quran:"))}</p><div class="qb-seg" role="group" aria-label="${esc(L("التحفيز", "Motivation"))}">${[["full", L("كامل", "Full")], ["reduced", L("مختصر", "Reduced")], ["hidden", L("مخفي", "Hidden")]].map(([k, l]) => `<button type="button"${act("motiv", k)} aria-pressed="${mv === k}">${esc(l)}</button>`).join("")}</div><p class="qb-fine">${esc(L("زاد بيظهر في تلات أماكن بس: سطر جنب جلستك، رسالة قصيرة بعد التأكيد، والمكتبة دي. مفيش إشعارات ولا نوافذ وانت بتقرا.", "Zad appears in three places only: a line beside your session, a short message after confirming, and this library. No notifications or pop-ups while you read."))}</p></div>`;
    const inner = head(esc(L("مكتبة زاد الحافظ", "Zad al-Hafiz library")), esc(L("كلام حياتي، وآيات وأحاديث ونصائح بمصادرها، كل نوع لوحده.", "Hayati's words, and verses, hadith and advice with their sources, each kind apart."))) + pref + segC +
      sec("o", L("كلام حياتي", "Hayati's words"), L("تشجيع من كلام التطبيق، مش اقتباس. مسودات توضيحية للنموذج؛ D بيكتب الكتالوج (300+ رسالة) ويراجعه.", "Encouragement in the app's own words, not a quotation. Illustrative drafts for the prototype; D writes and reviews the catalogue (300+ messages)."), orig) +
      sec("q", L("آيات من القرآن", "Verses of the Quran"), L("النص من ملف القرآن في التطبيق (quran.json) بمرجعه بالظبط.", "Text from the app's Quran file (quran.json) with its exact reference."), quran) +
      sec("h", L("أحاديث", "Hadith"), L("من hadith.json (رياض الصالحين عن sunnah.com) بدرجته ومصدره.", "From hadith.json (Riyad as-Salihin via sunnah.com) with its grading and source."), hadith) +
      sec("a", L("نصائح عملية بمصدرها", "Practical advice with its source"), L("نصيحة مستفادة من كتاب، والمصدر مكتوب.", "Advice drawn from a book, with the source named."), advice) +
      (cat === "saved" && !saved.length ? `<p class="qb-quietp">${esc(L("لسه ما حفظتش حاجة. زرار الحفظ جنب كل رسالة.", "Nothing saved yet. The save button sits beside each message."))}</p>` : "");
    return frame("zad", inner);
  }

  /* ---------- actions ---------- */
  function toggleIn(arr, v){ const a = (arr || []).slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); return a; }
  const QUICK = {l5: [26, 27, 28, 29, 30], l10: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30], amma: [30], tab: [29], all: Array.from({length: 30}, (_, k) => k + 1), none: []};
  function patchDraft(ui, m, patch){ const d = Object.assign({}, draftFor(m, ui), patch); ui.set({d}); }
  function onAct(name, el, ev, ui){
    const m = ui.model(), k = el.getAttribute("data-k"), L0 = ui.local;
    switch (name){
      case "pin": { const id = k.split(":").slice(1).join(":"); ui.set({sel: id, short: false}); const it = el.getAttribute("aria-label") || el.textContent; ui.announce(L("اخترت: ", "Selected: ") + it.trim()); break; }
      case "mkpin": { const id = k.split(":").slice(1).join(":"); ui.set({mk: id}); const row = document.getElementById("qb-" + id); if (row) row.scrollIntoView({block: "nearest"}); break; }
      case "nbgo": ui.go("notebook"); break;
      case "short": ui.set({short: !L0.short}); break;
      case "liteN": { const e = m.today.find(x => x.id === L0.sel) || m.today.find(x => x.status !== "done"), max = e && e.p ? e.p.amount : 1, cur = L0.liteN || Math.max(1, Math.ceil(max / 2)); ui.set({liteN: Math.max(1, Math.min(max, cur + (k === "+" ? 1 : -1)))}); break; }
      case "apply": { const [a, id] = k.split(":"); if (a === "lite"){ ui.set({applied: L0.applied === "lite" ? null : "lite", liteId: id}); ui.announce(L0.applied === "lite" ? L("رجعت الجلسة لمقدارها", "The session is back to its amount") : L("الجلسة بقت أخف النهارده بس", "The session is lighter, today only")); break; }
        ui.set({applied: a}); ui.announce(L("اتعمل في النموذج بس؛ في التطبيق هيتسجّل على الجلسة أو الخطة.", "Applied in the prototype only; the app records it on the session or plan.")); break; }
      case "rec": ui.set({rec: L0.rec === k ? null : k}); break;
      case "recPick": ui.set({recPick: k}); ui.announce(L("اتختار في النموذج بس؛ مفيش حاجة اتحفظت.", "Chosen in the prototype only; nothing was saved.")); break;
      case "recPlan": ui.set({recPlan: L0.recPlan === k ? null : k}); break;
      case "extra": ui.set({extra: !L0.extra}); break;
      case "zshift": ui.set({zs: (L0.zs || 0) + 1}); ui.announce(L("رسالة تانية", "Another message")); break;
      case "zsave": { const s = toggleIn(L0.saved, k); ui.set({saved: s}); ui.announce(s.includes(k) ? L("اتحفظت في زاد", "Saved to Zad") : L("اتشالت من المحفوظ", "Removed from saved")); break; }
      case "zmore": ui.set({zmore: !L0.zmore}); break;
      case "motiv": ui.set({motiv: k, zmore: false}); ui.announce(k === "hidden" ? L("التحفيز مخفي. ترجّعه من مكتبة زاد.", "Motivation hidden. Bring it back from the Zad library.") : k === "reduced" ? L("التحفيز مختصر", "Motivation reduced") : L("التحفيز كامل", "Motivation full")); break;
      case "zc": ui.set({zc: k}); break;
      case "readN": { const cur = L0.readN !== undefined ? L0.readN : m.reading.readToday; ui.set({readN: Math.max(0, cur + (k === "+" ? 1 : -1))}); break; }
      case "wday": ui.set({wd: L0.wd === k ? null : k}); break;
      case "sugAdd": ui.set({sugNo: toggleIn(L0.sugNo, k)}); ui.announce(L("اتضافت للربط (في النموذج)", "Added to consolidation (prototype)")); break;
      case "sugNo": ui.set({sugNo: toggleIn(L0.sugNo, k)}); break;
      /* محفوظي */
      case "juz": { const n = +k; ui.set({hsel: toggleIn(L0.hsel, n), ins: n, edit: null}); break; }
      case "qp": ui.set({hsel: QUICK[k].slice(), ins: QUICK[k].length ? QUICK[k][QUICK[k].length - 1] : L0.ins}); ui.announce(k === "none" ? L("الاختيار اتمسح", "Selection cleared") : L(`اخترت ${pl(QUICK[k].length, W.juz)}`, `${pl(QUICK[k].length, W.juz)} selected`)); break;
      case "layer": ui.set({layer: k}); break;
      case "invAdd": case "invRm": { const inv = hifzInv(m, ui), set = Q.select((L0.hsel || []).map(n => ({t: "juz", n}))), next = name === "invAdd" ? Q.union(inv, set) : Q.subtract(inv, set);
        const msg = name === "invAdd" ? L(`اتضاف ${pl(Q.count(Q.subtract(set, inv)), W.ayah)} لمحفوظك.`, `${pl(Q.count(Q.subtract(set, inv)), W.ayah)} added to your memorization.`) : L(`اتشال ${pl(Q.count(Q.intersect(set, inv)), W.ayah)} من محفوظك.`, `${pl(Q.count(Q.intersect(set, inv)), W.ayah)} removed from your memorization.`);
        ui.set({inv: next, undo: (L0.undo || []).concat([inv]).slice(-10), hsel: [], msg}); ui.announce(msg); break; }
      case "undo": { const u = (L0.undo || []).slice(), prev = u.pop(); ui.set({inv: prev === m.inv ? undefined : prev, undo: u, msg: L("رجعنا خطوة.", "Stepped back.")}); ui.announce(L("اتراجعنا خطوة", "Undone")); break; }
      case "edit": { const s = +k; if (L0.edit && L0.edit.s === s){ ui.set({edit: null}); break; } const z = JZ[(L0.ins || 30) - 1], part = Q.intersect([[z.a, z.b]], Q.surah(s)); ui.set({edit: {s, a1: Q.sa(part[0][0])[1], a2: Q.sa(part[0][1])[1]}}); break; }
      case "edAdd": case "edRm": { const inv = hifzInv(m, ui), e = L0.edit, set = Q.range(e.s, e.a1, e.s, e.a2), next = name === "edAdd" ? Q.union(inv, set) : Q.subtract(inv, set), msg = `${K.range(set)}: ${name === "edAdd" ? L("اتضاف", "added") : L("اتشال", "removed")}.`;
        ui.set({inv: next, undo: (L0.undo || []).concat([inv]).slice(-10), msg, edit: null}); ui.announce(msg); break; }
      case "bys": ev.preventDefault(); ui.set({bys: !L0.bys}); break;
      /* خطتي */
      case "pst": { const p = m.plans.find(x => x.id === k), cur = (L0.pst || {})[k] || p.state; ui.set({pst: Object.assign({}, L0.pst, {[k]: cur === "paused" ? "active" : "paused"})}); ui.announce(cur === "paused" ? L("الخطة رجعت (في النموذج)", "Plan resumed (prototype)") : L("الخطة متوقفة مؤقتًا (في النموذج)", "Plan paused (prototype)")); break; }
      case "del": ui.set({del: k || null}); break;
      case "delYes": ui.set({gone: (L0.gone || []).concat([k]), del: null}); ui.announce(L("الخطة اتشالت (في النموذج). الجلسات المؤكدة في سجلك.", "Plan removed (prototype). Confirmed sessions stay in your history.")); break;
      /* the builder */
      case "bstep": ui.set({step: +k, d: draftFor(m, ui), _focusStep: 1}); break;
      case "btrack": patchDraft(ui, m, {track: k, inv: k === "manzil" ? draftFor(m, ui).inv : false, order: k === "sabaq" ? "reverse" : "forward"}); break;
      case "bpick": ui.set({d: Object.assign({}, draftFor(m, ui), {pick: k}), zoom: L0.zoom || 30}); break;
      case "bjuz": { const d = draftFor(m, ui), n = +k, items = d.items.filter(x => x.t !== "all"), i = items.findIndex(x => x.t === "juz" && x.n === n); if (i >= 0) items.splice(i, 1); else items.push({t: "juz", n}); patchDraft(ui, m, {items, mem: null}); break; }
      case "bzoom": ui.set({zoom: +k, d: draftFor(m, ui)}); break;
      case "brub": case "bhizb": { const d = draftFor(m, ui), t = name === "brub" ? "rub" : "hizb", n = +k, items = d.items.filter(x => x.t !== "all"), i = items.findIndex(x => x.t === t && x.n === n); if (i >= 0) items.splice(i, 1); else items.push({t, n}); patchDraft(ui, m, {items, mem: null}); break; }
      case "badd": { const d = draftFor(m, ui), items = d.items.filter(x => x.t !== "all"), s = +(L0.bs || 2);
        if (k === "surah") items.push({t: "surah", n: s}); else if (k === "pages") items.push({t: "pages", from: Math.min(+(L0.bp1 || 582), +(L0.bp2 || 604)), to: Math.max(+(L0.bp1 || 582), +(L0.bp2 || 604))});
        else { const a1 = Math.max(1, +(L0.ba1 || 1)), a2 = Math.min(Q.AYAHS[s - 1], Math.max(a1, +(L0.ba2 || 20))); items.push({t: "ayahs", s, a: a1, a2}); }
        patchDraft(ui, m, {items, mem: null}); ui.announce(L("اتضافت للمادة", "Added to the material")); break; }
      case "brm": { const d = draftFor(m, ui), items = d.items.slice(); items.splice(+k, 1); patchDraft(ui, m, {items, mem: null}); break; }
      case "bmeth": patchDraft(ui, m, {method: k}); break;
      case "bamt": { const d = draftFor(m, ui); patchDraft(ui, m, {amount: Math.max(1, d.amount + (k === "+" ? 1 : -1)), method: "amount", src: null}); break; }
      case "bmin": { const d = draftFor(m, ui); patchDraft(ui, m, {minutes: Math.max(5, d.minutes + (k === "+" ? 5 : -5))}); break; }
      case "breps": { const d = draftFor(m, ui); patchDraft(ui, m, {reps: Math.max(1, Math.min(100, d.reps + (k === "+" ? 1 : -1)))}); break; }
      case "bday": { const d = draftFor(m, ui), days = toggleIn(d.days, +k).sort(); if (days.length) patchDraft(ui, m, {days}); break; }
      case "border": patchDraft(ui, m, {order: k}); break;
      case "brep": patchDraft(ui, m, {repeat: k === "1"}); break;
      case "allS": ui.set({allS: !L0.allS}); break;
      case "bsave": { const d = draftFor(m, ui); ui.go("plans", {saved_plan: draftTitle(m, d)}); break; }
      case "tkind": ui.set({tk: k}); break;
      case "tsave": ui.go("plans", {saved_plan: L("واجب المحفظ", "Teacher's assignment")}); break;
      /* the reader */
      case "focus": { const on = !ui.chromeOn; ui.chrome(on); ui.announce(on ? L("رجعت أدوات التطبيق", "App controls are back") : L("وضع التركيز: Esc يرجّع الأدوات", "Focus mode: Esc brings the controls back")); break; }
      case "tools": ui.set({tools: !L0.tools}); break;
      case "pm": ui.set({pm: k}); break;
      case "fs": ui.set({fs: Math.max(18, Math.min(40, (L0.fs || 25) + (k === "+" ? 2 : -2)))}); break;
      case "audio": ui.announce(L("الصوت مش بيشتغل في النموذج.", "Audio does not play in the prototype.")); break;
      case "pg": ui.set({pg: Math.max(1, Math.min(604, +k))}); break;
      case "gst": ui.set({gst: +k, gc: 0, grev: false}); break;
      case "gc": { const gs = guidedSession(m, ui), max = (L0.gst || 1) === 2 ? ((gs.e && gs.e.p && gs.e.p.reps) || P.METHOD.sabaq.reps) : 10, n = k === "0" ? 0 : Math.min(max, (L0.gc || 0) + 1); ui.set({gc: n}); if (n === max) ui.announce(L("وصلت للعدد", "Count reached")); break; }
      case "grev": ui.set({grev: !L0.grev}); break;
      case "gi": ui.set({gi: +k, gst: 1, gc: 0, grev: false}); break;
      case "gnext": { const gs = guidedSession(m, ui), list = gs.e ? ayahList(gs.e.ranges) : [], gi = L0.gi !== undefined ? L0.gi : Math.max(0, list.indexOf(ayahList(Q.subtract(gs.e.ranges, gs.e.done))[0])), st = L0.gst || 1, dn = toggleIn((L0.gdone || []).filter(x => x !== gi + ":" + st), gi + ":" + st);
        if (st < 4) ui.set({gst: st + 1, gc: 0, grev: false, gdone: dn, gi}); else if (gi < list.length - 1) ui.set({gi: gi + 1, gst: 1, gc: 0, grev: false, gdone: dn}); else { ui.set({gdone: dn}); ui.go("confirm", {sid: gs.e.id, marks: L0.gm || []}); } break; }
      case "gmark": { const g = +k, list = (L0.gm || []).filter(x => x.g !== g); if (!(L0.gm || []).some(x => x.g === g)) list.push({g, tag: "forgot"}); ui.set({gm: list}); break; }
      case "rv": { const g = +k; ui.set({rv: toggleIn(L0.rv, g), rc: g}); break; }
      case "rvall": { const e = reciteSession(m, ui); ui.set({rv: e ? ayahList(e.ranges) : []}); ui.announce(L("المقطع كله ظاهر", "The whole passage is shown")); break; }
      case "rvnone": ui.set({rv: []}); break;
      case "rmark": { const e = reciteSession(m, ui), cur = L0.rc || (e ? curOf(e, ui) : 0), list = (L0.rm || []).filter(x => x.g !== cur); if (!(L0.rm || []).some(x => x.g === cur && x.tag === k)) list.push({g: cur, tag: k}); ui.set({rm: list}); ui.announce(L("العلامة هتظهر في شاشة التأكيد", "The mark will appear on the confirm sheet")); break; }
      case "rs": ui.set({rs: +k}); break;
      /* the confirm sheet */
      case "cto": { const e = readerSession(m, ui) || m.today.find(x => x.id === L0.sid); if (!e) break; const rs = Q.normalize(e.ranges), open = Q.subtract(rs, e.done), cur = L0.cto || gStart(open.length ? open : rs), list = ayahList(rs), i = list.indexOf(cur); ui.set({cto: list[Math.max(0, Math.min(list.length - 1, i + (k === "+" ? 1 : -1)))]}); break; }
      case "close": history.back(); break;
      case "cm": ui.set({cm: k}); break;
      case "cfb": ui.set({cfb: L0.cfb === k ? null : k}); break;
      case "cinv": ui.set({cinv: +k}); break;
      case "cq": ui.set({cq: +k}); break;
      case "ct": ui.set({ct: +k, teacher: 0}); break;
      case "cpc": { const e = readerSession(m, ui) || m.today.find(x => x.id === L0.sid), all = e && e.items ? e.items.map((_, i) => i) : []; ui.set({cpc: toggleIn(L0.cpc || all, +k)}); break; }
      case "ack": ui.set({ack: k === "1"}); break;
      case "binv": patchDraft(ui, m, {inv: k === "1", items: [], mem: null}); break;
      /* the notebook and the journey */
      case "tag": ui.set({tag: k, mk: null}); break;
      case "show": ui.set({show: toggleIn(L0.show, +k)}); break;
      case "nbq": ui.set({nbq: toggleIn(L0.nbq, +k)}); ui.announce(L("في التطبيق: بتتضاف لطابور الربط بجدول قصير", "In the app: added to the consolidation queue on a short schedule")); break;
      case "cv": ui.set({cv: k}); break;
      case "mo": if (k) ui.set({mo: k}); break;
      case "cday": ui.set({cd: k}); break;
    }
  }
  function onChange(name, el, ui){
    const m = ui.model(), L0 = ui.local, v = el.type === "checkbox" ? el.checked : el.value;
    switch (name){
      case "mode": { const e = readerSession(m, ui) || guidedSession(m, ui).e; if (v === "memo") ui.go("guided", e ? {sid: e.id} : null); else if (v === "self") ui.go("recite", e ? {sid: e.id} : null); else if (ui.state.s !== "mushaf") ui.go("mushaf", Object.assign(e ? {sid: e.id} : {read: 1}, {mode: v})); else ui.set({mode: v}); break; }
      case "cm": ui.set({cm: v}); break;
      case "cpc": { const all = [...document.querySelectorAll('[data-chg="cpc"]')].filter(x => x.checked).map(x => +x.value); ui.set({cpc: all}); break; }
      case "cinv": ui.set({cinv: v ? 1 : 0}); break;
      case "cq": ui.set({cq: v ? 1 : 0}); break;
      case "cfb": ui.set({cfb: v}); break;
      case "ct": ui.set({ct: v ? 1 : 0, teacher: 0}); break;
      case "cmin": ui.set({cmin: +v}); break;
      case "cmk": ui.set({cmo: 1}); break;
      case "cnote": L0.cnote = v; break;
      case "ea1": case "ea2": { const e = Object.assign({}, L0.edit, {[name === "ea1" ? "a1" : "a2"]: Math.max(1, +v || 1)}); ui.set({edit: e}); break; }
      case "ack": ui.set({ack: v}); break;
      case "tagSel": ui.set({tag: v, mk: null}); break;
      case "zcSel": ui.set({zc: v}); break;
      case "binv": patchDraft(ui, m, {inv: !!v, items: [], mem: null}); break;
      case "bunit": patchDraft(ui, m, {unit: v, src: null}); break;
      case "bend": patchDraft(ui, m, {end: v}); break;
      case "bstart": patchDraft(ui, m, {start: v}); break;
      case "bs": ui.set({bs: +v}); break;
      case "bp1": case "bp2": case "ba1": case "ba2": ui.set({[name]: +v}); break;
    }
  }

  /* ---------- keyboard: roving focus on maps, boards, calendars; ayahs; the sheet ---------- */
  function rove(t, grp, ev){
    const els = [...document.querySelectorAll(`[data-rove="${grp}"]`)].filter(e => e.offsetParent !== null), i = els.indexOf(t); if (i < 0) return false;
    const rtl = document.documentElement.dir === "rtl"; let j = i;
    if (ev.key === "Home") j = 0; else if (ev.key === "End") j = els.length - 1;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight"){ const fwd = (ev.key === "ArrowRight") !== rtl; j = Math.max(0, Math.min(els.length - 1, i + (fwd ? 1 : -1))); }
    else { const r = t.getBoundingClientRect(), cx = r.left + r.width / 2, down = ev.key === "ArrowDown"; let best = -1, bdy = Infinity, bdx = Infinity;
      els.forEach((e, k) => { const q = e.getBoundingClientRect(); const dy = down ? q.top - r.top : r.top - q.top; if (dy < 4) return; const dx = Math.abs(q.left + q.width / 2 - cx);
        if (dy < bdy - 4 || (Math.abs(dy - bdy) <= 4 && dx < bdx)){ best = k; bdy = dy; bdx = dx; } });
      if (best < 0) return false; j = best; }
    ev.preventDefault(); els.forEach((e, k) => e.setAttribute("tabindex", k === j ? "0" : "-1")); els[j].focus(); return true;
  }
  function onKey(ev, ui){
    const t = ev.target, sheet = document.querySelector(".qj-app .qb-sheet");
    if (sheet){
      if (ev.key === "Escape"){ ev.preventDefault(); history.back(); return; }
      if (ev.key === "Tab"){ const f = [...sheet.querySelectorAll('button:not([disabled]), input, select, textarea, summary, [tabindex="0"]')].filter(e => e.offsetParent !== null); if (!f.length) return;
        if (!sheet.contains(t)){ ev.preventDefault(); f[0].focus(); return; }
        if (ev.shiftKey && t === f[0]){ ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && t === f[f.length - 1]){ ev.preventDefault(); f[0].focus(); } }
    }
    const grp = t && t.getAttribute && t.getAttribute("data-rove");
    if (grp && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(ev.key)){ rove(t, grp, ev); return; }
    if (t && t.classList && t.classList.contains("qj-aya")){
      if (ev.key === "Enter" || ev.key === " "){ if (t.getAttribute("data-act")){ ev.preventDefault(); t.click(); } return; }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)){ const all = [...document.querySelectorAll(".qj-app .qb-page .qj-aya, .qj-app .qb-gtext .qj-aya")]; const i = all.indexOf(t), rtl = document.documentElement.dir === "rtl";
        const fwd = ev.key === "ArrowDown" || (ev.key === "ArrowLeft") === rtl && ev.key !== "ArrowUp"; const j = Math.max(0, Math.min(all.length - 1, i + (fwd ? 1 : -1)));
        if (j !== i){ ev.preventDefault(); all.forEach((e, k) => e.setAttribute("tabindex", k === j ? "0" : "-1")); all[j].focus(); } return; }
    }
    const s = ui.state.s;
    if ((s === "mushaf" || s === "recite") && (ev.key === "PageDown" || ev.key === "PageUp") && !/INPUT|SELECT|TEXTAREA/.test(t.tagName)){
      const b = document.querySelector(`.qj-app .qb-pnav button:${ev.key === "PageDown" ? "last-of-type" : "first-of-type"}`); if (b && !b.disabled){ ev.preventDefault(); b.click(); } }
  }

  /* ---------- after each render: inputs, ayah classes inside the session, step focus ---------- */
  function after(rootEl, m, ui){
    rootEl.querySelectorAll("[data-chg]").forEach(el => el.addEventListener("change", () => onChange(el.getAttribute("data-chg"), el, ui)));
    rootEl.querySelectorAll("[data-filter]").forEach(el => el.addEventListener("input", () => { const q = el.value.trim().toLowerCase(); rootEl.querySelectorAll(el.getAttribute("data-filter")).forEach(li => { li.hidden = q && !(li.getAttribute("data-name") || "").toLowerCase().includes(q); }); }));
    rootEl.querySelectorAll(".qb-page[data-sess]").forEach(pg => { const rs = pg.getAttribute("data-sess"); if (!rs) return; const R = JSON.parse(rs), D = JSON.parse(pg.getAttribute("data-done") || "[]"), lo = gStart(R), hi = gEnd(R);
      pg.querySelectorAll(".qj-aya").forEach(sp => { const g = +sp.getAttribute("data-g"); if (Q.has(R, g)){ sp.classList.add("in", "qb-in"); if (g === lo) sp.classList.add("first"); if (g === hi) sp.classList.add("last"); if (Q.has(D, g)) sp.classList.add("qb-ok"); } }); });
    rootEl.querySelectorAll(".qb-page, .qb-gtext").forEach(pg => { if (!pg.querySelector('.qj-aya[tabindex="0"]')){ const f = pg.querySelector(".qj-aya[tabindex]"); if (f) f.setAttribute("tabindex", "0"); } });
    if (ui.local._focusStep){ delete ui.local._focusStep; const h = rootEl.querySelector("[data-step]"); if (h){ h.setAttribute("tabindex", "-1"); h.focus({preventScroll: true}); } }
  }

  /* ---------- registration ---------- */
  CONCEPTS.register("B", {
    name: {ar: "خريطة الرحلة", en: "Quran Journey Map"},
    render(screen, m, ui){
      switch (screen){
        case "wird": return scrWird(m, ui);
        case "complete": return scrWird(m, ui, {complete: true});
        case "heroes": return scrHeroes(m, ui);
        case "confirm": return scrConfirm(m, ui);
        case "hifz": return scrHifz(m, ui);
        case "plans": return scrPlans(m, ui);
        case "builder": return scrBuilder(m, ui);
        case "preview": return scrPreview(m, ui);
        case "mushaf": return scrMushaf(m, ui);
        case "guided": return scrGuided(m, ui);
        case "recite": return scrRecite(m, ui);
        case "notebook": return scrNotebook(m, ui);
        case "journey": return scrJourney(m, ui);
        case "zad": return scrZad(m, ui);
        default: return scrWird(m, ui);
      }
    },
    act: onAct, after, key: onKey
  });
})(window);
