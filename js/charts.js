/* Hayati chart primitives (Phase 3B). Small, dependency-free builders that return HTML strings (SVG where a shape needs it),
   shared by every dashboard instead of one chart engine per screen. They draw only what they are given: no data is
   computed or invented here (that is js/insights-engine.js), and every label arrives already translated.

   Each chart is a group of real buttons (data-act="ins-sel", data-id = chart id, data-d = point key) with an accessible
   name, so a point can be chosen by touch, mouse or keyboard (arrow keys move inside a chart: js/insights.js). A chart's
   detail panel (detail()) says what the chosen point holds, and table() gives the same numbers as a table.
   Point states, drawn differently everywhere: rec, zero, none (no record: unknown), future, before (no history yet).
   Version 3 (Phase 3B.3) adds pairs(), two amounts per point for income beside expenses (with a one-series view), and
   milestone ticks on progress().
   Loaded on demand with the dashboards; loadable in node for tests. */
(function(root){
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const clampPct = (v, max) => (max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 1000) / 10)) : 0);
  /* the fill of a ring or a bar toward a target: never drawn full before the target is reached (9,999 of 10,000 is 99.9%) */
  const fillPct = (v, max) => (+v < +max ? Math.min(99.9, clampPct(v, max)) : clampPct(v, max));
  /* a round top for an axis: 1, 2, 2.5, 5 × 10^n */
  function niceMax(v){ if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function niceStep(v){ if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  /* roving focus: the chosen point (or the first) is the one tab stop of its chart */
  const tab = (sel, key, i) => ((sel == null ? i === 0 : sel === key) ? 0 : -1);
  const pressed = (sel, key) => (sel === key ? "true" : "false");

  /* one number with its unit and a label: {value, unit, label, sub, icon, tone} */
  function metric(o){
    return `<div class="ix-metric${o.tone ? " is-" + o.tone : ""}">${o.icon ? `<span class="ix-mi" aria-hidden="true">${o.icon}</span>` : ""}
      <span class="ix-mv"><b class="num">${esc(o.value)}</b>${o.unit ? `<span class="ix-mu">${esc(o.unit)}</span>` : ""}</span>
      <span class="ix-ml">${esc(o.label)}</span>${o.sub ? `<span class="ix-ms">${esc(o.sub)}</span>` : ""}</div>`;
  }

  /* bars over time: {id, label, items: [{key, x, value|null, state, aria, text, goal}], goal: {value, label}, goalTicks, sel, every}
     x is the axis label (every `every`-th one shown), text the value written above the bar (on a long chart only the chosen
     bar's). One goal for the whole chart is a line; goals that changed inside the period (goalTicks) are a tick on each bar,
     at the goal of that bar's own day. States: rec, zero, rest, none, future, before. */
  function bars(o){
    const items = o.items || [], vals = items.map(i => (typeof i.value === "number" ? i.value : 0)), goals = items.map(i => (o.goalTicks && typeof i.goal === "number" ? i.goal : 0));
    const max = niceMax(Math.max(o.goal ? o.goal.value : 0, ...goals, ...vals, 0)), every = o.every || 1, n = items.length;
    const goal = o.goal && o.goal.value > 0 ? `<div class="ix-goal" style="bottom:${clampPct(o.goal.value, max)}%" aria-hidden="true"><span>${esc(o.goal.label)}</span></div>` : "";
    const cols = items.map((it, i) => {
      const v = typeof it.value === "number" ? clampPct(it.value, max) : 0, g = goals[i] > 0 ? `<span class="ix-gt" style="bottom:${clampPct(goals[i], max)}%" aria-hidden="true"></span>` : "";
      return `<button type="button" class="ix-bar is-${esc(it.state)}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(it.key)}" aria-pressed="${pressed(o.sel, it.key)}" tabindex="${tab(o.sel, it.key, i)}" aria-label="${esc(it.aria)}" style="--v:${v}%">
        ${it.text ? `<span class="ix-bv num" aria-hidden="true">${esc(it.text)}</span>` : ""}<span class="ix-bf"></span>${g}</button>`;
    }).join("");
    const axis = items.map((it, i) => `<span${i % every ? ` class="sr"` : ""}>${esc(it.x)}</span>`).join("");
    return `<div class="ix-chart ix-barchart${n > 12 ? " is-dense" : ""}" style="--n:${n}"><div class="ix-plot"><div class="ix-grid" aria-hidden="true"><i></i><i></i><i></i></div>${goal}
      <div class="ix-bars" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}">${cols}</div></div>
      <div class="ix-bx" aria-hidden="true">${axis}</div></div>`;
  }

  /* two amounts side by side over time (income and expenses): {id, label, items: [{key, x, a: n|null, b: n|null, state, aria}], sel, every, scale: v => text}
     Both share one axis. null is "not recorded" and has no fill, which is not a recorded zero; a point that is not "rec" draws
     its state once (none, future, before), like bars(). scale writes the axis top, so the heights can be read. */
  function pairs(o){
    /* show: "a" or "b" draws one series on its own scale (still from zero, so still truthful), e.g. expenses beside one large income */
    const items = o.items || [], show = o.show === "a" || o.show === "b" ? o.show : "", ks = show ? [show] : ["a", "b"];
    const vals = items.flatMap(i => ks.map(k => i[k])).filter(v => typeof v === "number");
    const max = niceMax(Math.max(0, ...vals)), every = o.every || 1, n = items.length;
    const fill = (v, cls) => `<span class="ix-bf ${cls}${typeof v === "number" ? "" : " is-nil"}" style="--v:${typeof v === "number" ? clampPct(v, max) : 0}%"></span>`;
    const cols = items.map((it, i) => `<button type="button" class="ix-bar ix-pair is-${esc(it.state)}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(it.key)}" aria-pressed="${pressed(o.sel, it.key)}" tabindex="${tab(o.sel, it.key, i)}" aria-label="${esc(it.aria)}">
        ${it.state === "rec" ? ks.map(k => fill(it[k], "is-" + k)).join("") : `<span class="ix-bf"></span>`}</button>`).join("");
    const axis = items.map((it, i) => `<span${i % every ? ` class="sr"` : ""}>${esc(it.x)}</span>`).join("");
    const top = o.scale && vals.length ? `<span class="ix-ys" aria-hidden="true">${esc(o.scale(max))}</span>` : "";
    return `<div class="ix-chart ix-barchart ix-pairs${show ? " is-one" : ""}${n > 12 ? " is-dense" : ""}" style="--n:${n}"><div class="ix-plot"><div class="ix-grid" aria-hidden="true"><i></i><i></i><i></i></div>${top}
      <div class="ix-bars" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}">${cols}</div></div>
      <div class="ix-bx" aria-hidden="true">${axis}</div></div>`;
  }

  /* recorded values over time, each point where it really is in time (no point is made up for a day without a record):
     {id, label, points: [{key, t: 0..1 along the period, y, aria, mark: "pb"}], ticks: [{t, text}], unit, sel} */
  function line(o){
    const pts = o.points || [], ys = pts.map(p => p.y);
    if (!pts.length) return "";
    /* one session: no line to draw, so no made-up trend; the point, what it holds, and where the next one will go */
    if (pts.length === 1){ const p = pts[0], s = o.single || {};
      return `<div class="ix-chart ix-single"><div class="ix-single-plot"><span class="ix-single-next" aria-hidden="true"></span>
        <div class="ix-pts" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}"><button type="button" class="ix-pt is-one${p.mark ? " is-" + esc(p.mark) : ""}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(p.key)}" aria-pressed="true" tabindex="0" aria-label="${esc(p.aria)}"><span></span></button></div></div>
        <div class="ix-single-t">${s.value ? `<b class="num">${esc(s.value)}</b>` : ""}${s.date ? `<span>${esc(s.date)}</span>` : ""}${s.note ? `<p>${esc(s.note)}</p>` : ""}</div></div>`; }
    /* a round scale: three labels (bottom, middle, top) on multiples of 1, 2, 2.5 or 5 × 10^n, with the points inside */
    const min = Math.min(...ys), max = Math.max(...ys);
    let step = niceStep(max === min ? Math.max(1, max * 0.1) : (max - min) / 2), lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    if (hi === lo){ lo -= step; hi += step; }
    if (((hi - lo) / step) % 2) hi += step;
    if (lo < 0){ hi -= lo; lo = 0; }
    const X = t => 6 + t * 288, Y = y => 8 + (1 - (y - lo) / (hi - lo)) * 96;
    const path = pts.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
    const area = pts.length > 1 ? `${path} L${X(pts[pts.length - 1].t).toFixed(1)},112 L${X(pts[0].t).toFixed(1)},112 Z` : "";
    const mid = (lo + hi) / 2, fmt = v => (Math.round(v * 100) / 100).toLocaleString("en-US");
    const dots = pts.map((p, i) => `<button type="button" class="ix-pt${p.mark ? " is-" + esc(p.mark) : ""}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(p.key)}" aria-pressed="${pressed(o.sel, p.key)}" tabindex="${tab(o.sel, p.key, i)}" aria-label="${esc(p.aria)}"
      style="left:${(X(p.t) / 300 * 100).toFixed(2)}%;top:${(Y(p.y) / 112 * 100).toFixed(2)}%"><span></span>${p.text ? `<em class="ix-pv num" aria-hidden="true">${esc(p.text)}</em>` : ""}${p.markLabel ? `<em class="ix-pm" aria-hidden="true">${esc(p.markLabel)}</em>` : ""}</button>`).join("");
    return `<div class="ix-chart ix-linechart"><div class="ix-lplot">
      <div class="ix-yl num" aria-hidden="true"><span>${fmt(hi)}</span><span>${fmt(mid)}</span><span>${fmt(lo)}</span></div>
      <div class="ix-lwrap"><svg viewBox="0 0 300 112" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <line x1="0" x2="300" y1="8" y2="8" class="ix-gl"/><line x1="0" x2="300" y1="56" y2="56" class="ix-gl"/><line x1="0" x2="300" y1="104" y2="104" class="ix-gl"/>
        ${area ? `<path d="${area}" class="ix-area"/>` : ""}${pts.length > 1 ? `<path d="${path}" class="ix-line" pathLength="1"/>` : ""}</svg>
        <div class="ix-pts" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}">${dots}</div></div></div>
      <div class="ix-lx" aria-hidden="true">${(o.ticks || []).map(t => `<span style="left:${(X(t.t) / 300 * 100).toFixed(2)}%">${esc(t.text)}</span>`).join("")}</div></div>`;
  }

  /* parts of a whole: {id, label, parts: [{key, label, value, text}], center: {value, label, cls}, sel} — a ring with a legend of buttons; cls sizes a long centre value */
  function donut(o){
    const parts = (o.parts || []).filter(p => p.value > 0), total = parts.reduce((a, p) => a + p.value, 0), C = 2 * Math.PI * 42;
    let at = 0;
    const segs = parts.map((p, i) => { const len = total ? p.value / total * C : 0, gap = parts.length > 1 ? Math.min(3, len / 3) : 0;
      const s = `<circle r="42" cx="50" cy="50" data-k="${esc(p.key)}" class="ix-seg pc${i % 6 + 1}${o.sel === p.key ? " is-sel" : ""}" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(C - Math.max(0, len - gap)).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`; at += len; return s; }).join("");
    const legend = parts.map((p, i) => `<button type="button" class="ix-leg" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(p.key)}" aria-pressed="${pressed(o.sel, p.key)}" tabindex="${tab(o.sel, p.key, i)}">
      <i class="pc${i % 6 + 1}" aria-hidden="true"></i><span class="ix-legl">${esc(p.label)}</span><span class="ix-legv num">${esc(p.text)}</span></button>`).join("");
    return `<div class="ix-chart ix-donut"><div class="ix-ring-w"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle r="42" cx="50" cy="50" class="ix-track"/><g transform="rotate(-90 50 50)">${segs}</g></svg>
      <div class="ix-dc${o.center.cls ? " " + esc(o.center.cls) : ""}"><b class="num">${esc(o.center.value)}</b><span>${esc(o.center.label)}</span></div></div>
      <div class="ix-legend" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}">${legend}</div></div>`;
  }

  /* progress toward a goal the person chose: {value, max, text, label, size} */
  function ring(o){
    const C = 2 * Math.PI * 40, p = fillPct(o.value, o.max);
    return `<div class="ix-goalring" role="img" aria-label="${esc(o.label)}"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle r="40" cx="50" cy="50" class="ix-track"/>
      <circle r="40" cx="50" cy="50" class="ix-arc" transform="rotate(-90 50 50)" stroke-dasharray="${C.toFixed(2)}" style="--off:${(C * (1 - p / 100)).toFixed(2)};--c:${C.toFixed(2)}"/></svg>
      <div class="ix-gr-t"><b class="num">${esc(o.text)}</b>${o.sub ? `<span>${esc(o.sub)}</span>` : ""}</div></div>`;
  }
  /* a labelled bar: {label, value, max, text, ticks: [percent]} — ticks mark milestones along the bar (decorative; the text says it) */
  function progress(o){
    /* a tick is reached on the exact quantities (149 of 200 has not reached 75%), never on a rounded percentage */
    const v = fillPct(o.value, o.max), tk = (o.ticks || []).map(t => `<span class="ix-tk${+o.max > 0 && +o.value * 100 >= +o.max * t ? " is-on" : ""}" style="--at:${t}%"></span>`).join("");
    return `<div class="ix-prog"><div class="ix-prog-h"><span>${esc(o.label)}</span><span class="num">${esc(o.text)}</span></div>
      <div class="ix-pbar${tk ? " has-tk" : ""}" role="progressbar" aria-label="${esc(o.label)}" aria-valuemin="0" aria-valuemax="${esc(o.max)}" aria-valuenow="${esc(Math.min(o.value, o.max))}" aria-valuetext="${esc(o.text)}"><i style="--v:${v}%"></i>${tk ? `<span class="ix-tks" aria-hidden="true">${tk}</span>` : ""}</div></div>`;
  }

  /* rows × columns of cells (a prayer per row, a day per column): {id, label, cols: [{key, label, sub}], rows: [{key, label, cells: [{key, state, aria}]}], sel} */
  function heat(o){
    const cols = o.cols || [];
    let i = 0;
    const end = !!o.endHead;
    const head = `<div class="ix-hh" aria-hidden="true"></div>${cols.map(c => `<div class="ix-hh${c.now ? " is-now" : ""}" aria-hidden="true"><span>${esc(c.label)}</span>${c.sub ? `<b class="num">${esc(c.sub)}</b>` : ""}</div>`).join("")}${end ? `<div class="ix-hh is-end" aria-hidden="true"><span>${esc(o.endHead)}</span></div>` : ""}`;
    const rows = (o.rows || []).map(r => `<div class="ix-hr" aria-hidden="true">${esc(r.label)}</div>${r.cells.map(c => `<button type="button" class="ix-cell is-${esc(c.state)}${c.cls ? " " + esc(c.cls) : ""}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(c.key)}" aria-pressed="${pressed(o.sel, c.key)}" tabindex="${tab(o.sel, c.key, i++)}" aria-label="${esc(c.aria)}"><span></span></button>`).join("")}${end ? `<div class="ix-he"><b class="num" aria-hidden="true">${esc(r.end)}</b><span class="sr">${esc(r.endSay)}</span></div>` : ""}`).join("");
    return `<div class="ix-chart ix-heat${end ? " has-end" : ""}" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}" data-cols="${cols.length}" style="--cols:${cols.length}">${head}${rows}</div>`;
  }
  /* a month as a calendar: {id, label, weekdays: [7 labels], cells: [{key, day, state, aria, marks: [class…]} | null], sel} */
  function calendar(o){
    let i = 0;
    const cells = (o.cells || []).map(c => !c ? `<span class="ix-cal-pad" aria-hidden="true"></span>`
      : `<button type="button" class="ix-day is-${esc(c.state)}${c.now ? " is-now" : ""}" data-act="ins-sel" data-id="${esc(o.id)}" data-d="${esc(c.key)}" aria-pressed="${pressed(o.sel, c.key)}" tabindex="${tab(o.sel, c.key, i++)}" aria-label="${esc(c.aria)}">
        <span class="ix-dn num">${esc(c.day)}</span>${c.marks && c.marks.length ? `<span class="ix-marks">${c.marks.map(m => `<i class="${esc(m)}"></i>`).join("")}</span>` : ""}</button>`).join("");
    return `<div class="ix-chart ix-cal"><div class="ix-cal-w" aria-hidden="true">${(o.weekdays || []).map(w => `<span>${esc(w)}</span>`).join("")}</div>
      <div class="ix-cal-g" role="group" aria-label="${esc(o.label)}" data-chart="${esc(o.id)}" data-cols="7">${cells}</div></div>`;
  }
  /* dated entries, newest first: {items: [{date, title, meta, icon}]} */
  function timeline(o){
    return `<ol class="ix-tl">${(o.items || []).map(it => `<li><span class="ix-tl-d">${esc(it.date)}</span><span class="ix-tl-dot" aria-hidden="true">${it.icon || ""}</span>
      <span class="ix-tl-b"><b>${esc(it.title)}</b>${it.meta ? `<span>${esc(it.meta)}</span>` : ""}</span></li>`).join("")}</ol>`;
  }
  /* week / month / year and the previous / next period: {area, kind, kinds: [{k, label}], label, sub, canPrev, canNext, prev, next, prevLabel, nextLabel, groupLabel} */
  function periodBar(o){
    return `<div class="ix-period"><div class="ix-kinds" role="group" aria-label="${esc(o.groupLabel)}">${o.kinds.map(k => `<button type="button" data-act="ins-kind" data-id="${esc(o.area)}" data-d="${esc(k.k)}" aria-pressed="${k.k === o.kind}">${esc(k.label)}</button>`).join("")}</div>
      <div class="ix-step"><button type="button" class="iconbtn" data-act="ins-step" data-id="${esc(o.area)}" data-d="-1" aria-label="${esc(o.prevLabel)}" ${o.canPrev ? "" : "disabled"}>${o.prev}</button>
        <div class="ix-range"><b>${esc(o.label)}</b>${o.sub ? `<span>${esc(o.sub)}</span>` : ""}</div>
        <button type="button" class="iconbtn" data-act="ins-step" data-id="${esc(o.area)}" data-d="1" aria-label="${esc(o.nextLabel)}" ${o.canNext ? "" : "disabled"}>${o.next}</button></div></div>`;
  }
  /* facts first, then one line of encouragement, visibly apart: {facts: [text], encourage: text, icon} */
  function insight(o){
    const f = (o.facts || []).filter(Boolean);
    if (!f.length && !o.encourage) return "";
    return `<div class="ix-insight${o.compact ? " is-compact" : ""}">${o.icon ? `<span class="ix-ii" aria-hidden="true">${o.icon}</span>` : ""}<div>${f.map(t => `<p class="ix-fact">${esc(t)}</p>`).join("")}${o.encourage ? `<p class="ix-enc">${esc(o.encourage)}</p>` : ""}</div></div>`;
  }
  /* an empty state that is a design of its own: {art, title, body, action: html} */
  function empty(o){
    return `<div class="ix-empty">${o.art ? `<div class="ix-empty-art" aria-hidden="true">${o.art}</div>` : ""}<div><p class="ix-empty-t">${esc(o.title)}</p>${o.body ? `<p class="ix-empty-b">${esc(o.body)}</p>` : ""}${o.action || ""}</div></div>`;
  }
  /* what the chosen point holds; polite, so a screen reader hears it after the choice */
  function detail(id, html){ return `<div class="ix-detail" id="ixd-${esc(id)}" role="status" aria-live="polite" aria-atomic="true">${html}</div>`; }
  /* the same numbers as a table: {summary, caption, head: [..], rows: [[row header, cells…]]} */
  function table(o){
    return `<details class="ix-table"><summary>${esc(o.summary)}</summary><div class="ix-tw" tabindex="0" role="region" aria-label="${esc(o.caption)}"><table><caption class="sr">${esc(o.caption)}</caption>
      <thead><tr>${o.head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${o.rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }
  /* ---- the hero's spotlight and its small pictures. The pictures repeat what the spotlight's words already say, from the
     same records, so they are hidden from screen readers. ---- */
  /* {kicker, value, unit, label, sub, viz: html} */
  function spotlight(o){
    return `<div class="ix-spot"><p class="ix-spot-k">${esc(o.kicker)}</p><p class="ix-spot-n"><b class="num">${esc(o.value)}</b>${o.unit ? `<span class="ix-spot-u">${esc(o.unit)}</span>` : ""}</p>
      <p class="ix-spot-l">${esc(o.label)}</p>${o.sub ? `<p class="ix-spot-s">${esc(o.sub)}</p>` : ""}${o.viz ? `<div class="ix-spot-viz">${o.viz}</div>` : ""}</div>`;
  }
  /* one dot per day: {items: [state], big} — on, part, rest, rec, none, future, before */
  function dots(o){ return `<div class="ix-dots${o.big ? " is-big" : ""}" aria-hidden="true">${(o.items || []).map(s => `<i class="is-${esc(s)}"></i>`).join("")}</div>`; }
  /* small bars without axis: {items: [{v, state}]} */
  function minibars(o){
    const it = o.items || [], max = Math.max(1, ...it.map(i => (typeof i.v === "number" ? i.v : 0)));
    return `<div class="ix-mbars" aria-hidden="true" style="--n:${it.length}">${it.map(i => `<i class="is-${esc(i.state)}" style="--v:${clampPct(typeof i.v === "number" ? i.v : 0, max)}%"></i>`).join("")}</div>`;
  }
  /* the sessions that led to a value, the last one marked: {values: [n]} */
  function spark(o){
    const v = (o.values || []).filter(x => typeof x === "number"); if (!v.length) return "";
    const lo = Math.min(...v), hi = Math.max(...v), n = v.length, X = i => (n === 1 ? 50 : 4 + i * 92 / (n - 1)), Y = y => (hi === lo ? 50 : 88 - (y - lo) / (hi - lo) * 76);
    const d = v.map((y, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");
    return `<div class="ix-spark" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">${n > 1 ? `<path class="ix-spark-a" d="${d} L${X(n - 1).toFixed(1)},100 L${X(0).toFixed(1)},100 Z"/><path class="ix-spark-l" d="${d}"/>` : ""}</svg>
      ${v.map((y, i) => `<i class="${i === n - 1 ? "is-last" : "is-prev"}" style="left:${X(i).toFixed(1)}%;top:${Y(y).toFixed(1)}%"></i>`).join("")}</div>`;
  }
  /* parts of a whole as one bar: {parts: [{cls, value}]} */
  function stack(o){ const parts = (o.parts || []).filter(p => p.value > 0); return parts.length ? `<div class="ix-stack" aria-hidden="true">${parts.map(p => `<i class="${esc(p.cls)}" style="flex:${p.value} 1 0"></i>`).join("")}</div>` : ""; }

  const api = {version: 3, esc, niceMax, metric, bars, pairs, line, donut, ring, progress, heat, calendar, timeline, periodBar, insight, empty, detail, table, spotlight, dots, minibars, spark, stack};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiCharts = api;
})(typeof window !== "undefined" ? window : globalThis);
