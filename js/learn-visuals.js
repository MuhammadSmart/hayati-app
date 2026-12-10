/* Learn visuals (Issue #39): declarative teaching graphics, not decoration.
   A lesson carries `visual: {pattern, ...data}` and this module renders it. Every pattern is complete and readable with no
   motion at all; the optional sequence is a short reveal the person starts, it never loops, and it stops when the lesson is
   left. No arbitrary HTML from content: every field is text, a number, or a list of those. */
(function (root) {
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const L = (o, k) => (o && o[k] != null ? esc(o[k]) : "");

  /* 1. before/after: the same object in two states, with the change labelled */
  function beforeAfter(d) {
    const a = d.before || {}, b = d.after || {};
    /* each column shows only its own state: the change lives in the caption, never in a row */
    const col = (side, cls, cap) => `<div class="lv-ba-col ${cls}"><h4>${esc(cap)}</h4>${(side.items || []).map(x =>
      `<div class="lv-ba-row"><span class="lv-lab">${esc(x.label)}</span><span class="lv-val">${esc(x.value)}</span></div>`).join("")}</div>`;
    return `<figure class="lv lv-ba" data-pattern="beforeAfter">
      <div class="lv-ba-cols">${col(a, "", a.caption || "")}${col(b, "lv-ba-after", b.caption || "")}</div>
      ${d.change ? `<figcaption class="lv-cap">${esc(d.change.text)}${d.change.value ? ` <b>${esc(d.change.value)}</b>` : ""}</figcaption>` : ""}
      ${d.note ? `<p class="lv-note">${esc(d.note)}</p>` : ""}</figure>`;
  }
  /* 2. quantity: labelled blocks that group into a total */
  function accumulate(d) {
    const n = Math.max(1, Math.min(60, Math.round(num(d.count))));
    const blocks = Array.from({ length: n }, (_, i) => `<i class="lv-blk" data-i="${i}" style="--i:${i}"></i>`).join("");
    return `<figure class="lv lv-acc" data-pattern="accumulate">
      <div class="lv-blks" role="img" aria-label="${esc(d.aria || `${n} × ${num(d.each)} ${d.unit || ""} = ${n * num(d.each)}`)}">${blocks}</div>
      <figcaption class="lv-cap">${esc(num(d.each))} ${esc(d.unit || "")} × ${n} = <b>${esc(num(d.each) * n)} ${esc(d.unit || "")}</b>${d.note ? ` · ${esc(d.note)}` : ""}</figcaption></figure>`;
  }
  /* 3. annotation: one sentence, one part lit at a time, with its label */
  function annotate(d) {
    const toks = d.tokens || [];
    /* a token is a word of the sentence, not a control: it carries no role and no tabindex, because nothing here
       answers a click or a key. The labels are in the legend under the figure, where a keyboard or screen-reader user
       reads them in one pass instead of tabbing through the sentence. */
    return `<figure class="lv lv-ann" data-pattern="annotate"><p class="lv-sent" dir="${d.dir === "ltr" ? "ltr" : "rtl"}">${toks.map((t, i) =>
      `<span class="lv-tok" data-i="${i}">${esc(t.text)}</span>`).join(" ")}</p>
      <figcaption class="lv-cap">${esc(d.caption || "")}</figcaption>
      <ul class="lv-keys">${toks.filter(t => t.label).map(t => `<li><b>${esc(t.text)}</b> ${esc(t.label)}</li>`).join("")}</ul></figure>`;
  }
  /* 4. flow: a short decision with its consequences */
  function flow(d) {
    const steps = d.steps || [];
    return `<figure class="lv lv-flow" data-pattern="flow"><ol class="lv-steps">${steps.map((s, i) =>
      `<li class="lv-step ${s.branch ? "lv-branch" : ""}"><span class="lv-n">${i + 1}</span><span><b>${esc(s.title)}</b>${s.text ? ` · ${esc(s.text)}` : ""}</span></li>`).join("")}</ol>
      ${d.note ? `<p class="lv-note">${esc(d.note)}</p>` : ""}</figure>`;
  }
  /* 5. dialogue: two responses to the same moment */
  function dialogue(d) {
    const side = (x, cls) => `<div class="lv-say ${cls}"><span class="lv-who">${esc(x.who)}</span><p>${esc(x.text)}</p>${x.why ? `<span class="lv-why">${esc(x.why)}</span>` : ""}</div>`;
    return `<figure class="lv lv-dlg" data-pattern="dialogue">${side(d.a || {}, "lv-a")}${side(d.b || {}, "lv-b")}
      ${d.note ? `<figcaption class="lv-cap">${esc(d.note)}</figcaption>` : ""}</figure>`;
  }
  /* 6. cause and effect: two or three labelled parts and the link */
  function causeEffect(d) {
    const parts = d.parts || [];
    return `<figure class="lv lv-ce" data-pattern="causeEffect"><div class="lv-chain">${parts.map((p, i) =>
      `${i ? `<span class="lv-link" aria-hidden="true">→</span>` : ""}<span class="lv-part"><b>${esc(p.title)}</b>${p.text ? `<span>${esc(p.text)}</span>` : ""}</span>`).join("")}</div>
      ${d.note ? `<figcaption class="lv-cap">${esc(d.note)}</figcaption>` : ""}</figure>`;
  }
  /* 7. scene: an illustrated scene that carries the teaching itself, with a short steppable sequence.
     The drawing is built here from a fixed glyph library and plain data: a lesson names a product, a quantity and a price,
     never markup. The figure is complete with no motion at all, because every step's caption is in the list under it and the
     last step is a still image; the player only moves between those captions. */
  /* Each good is its own silhouette with one colour cue, so a glance at 390 wide says "groceries" before any label is read:
     a slashed loaf, a gabled carton with a spout, eggs sitting in an open tray, a sack tied at the neck, a narrow-necked
     bottle, and a box with a leaf mark. Colours are tokens, so the same drawing works in both themes. */
  const GLYPHS = {
    bread: '<ellipse class="f-bread" cx="0" cy="0" rx="24" ry="13"/><path class="f-line" d="M-13 -4 L-7 4 M-2 -6 L4 2 M9 -4 L15 4"/><path class="f-line" d="M-20 6 Q0 11 20 6"/>',
    milk: '<path class="f-dairy" d="M-12 20 L-12 -8 L0 -20 L12 -8 L12 20 Z"/><path class="f-dairy-top" d="M-12 -8 L0 -20 L12 -8 Z"/><rect class="f-band" x="-12" y="2" width="24" height="7"/><path class="f-line" d="M-12 -8 L-18 -15 L-12 -15"/>',
    eggs: '<path class="f-tray" d="M-24 11 L-20 -1 L20 -1 L24 11 Z"/><path class="f-tray-back" d="M-22 -1 L-22 -9 L22 -9 L22 -1"/><ellipse class="f-egg" cx="-11" cy="-5" rx="7" ry="9"/><ellipse class="f-egg" cx="0" cy="-8" rx="7" ry="9"/><ellipse class="f-egg" cx="11" cy="-5" rx="7" ry="9"/>',
    rice: '<path class="f-rice" d="M-18 20 L-18 2 Q-18 -7 -9 -10 L-7 -15 L7 -15 L9 -10 Q18 -7 18 2 L18 20 Q0 26 -18 20 Z"/><path class="f-line" d="M-7 -15 L-11 -21 M7 -15 L11 -21 M-7 -13 L7 -13"/><rect class="f-band" x="-12" y="3" width="24" height="6"/>',
    oil: '<path class="f-oil" d="M-5 -16 L5 -16 L5 -12 L9 -7 L9 14 Q9 20 0 20 Q-9 20 -9 14 L-9 -7 L-5 -12 Z"/><rect class="f-cap" x="-6" y="-21" width="12" height="6" rx="2"/><rect class="f-band" x="-7" y="2" width="14" height="6"/>',
    tea: '<rect class="f-tea" x="-14" y="-18" width="28" height="36" rx="2"/><path class="f-line" d="M-14 -11 L14 -11"/><path class="f-leaf" d="M0 10 Q-11 1 0 -8 Q11 1 0 10 Z"/><path class="f-line" d="M0 -8 L0 10"/>'
  };
  const SLOTS = [[-96, -78], [0, -88], [96, -78], [-96, -22], [0, -32], [96, -22]];
  function scene(d) {
    const items = (d.items || []).slice(0, 6), steps = (d.steps || []).slice(0, 8);
    if (!steps.length) return "";
    const glyph = it => GLYPHS[it.glyph] ? GLYPHS[it.glyph] : GLYPHS.tea;
    const goods = items.map((it, i) => { const s = SLOTS[i] || [0, -10];
      return `<g class="sc-it" data-id="${esc(it.id || i)}" data-from="1"${it.until ? ` data-until="${num(it.until)}"` : ""} transform="translate(${s[0]} ${s[1]})">
        <g class="sc-glyph" transform="scale(1.3)">${glyph(it)}</g>${it.qty ? `<g class="sc-qb" transform="translate(22 16)"><circle r="9"/><text y="4">${num(it.qty)}</text></g>` : ""}</g>`; }).join("");
    /* the good that leaves keeps its place: the gap stays drawn, so the eye sees the same basket holding less */
    const gone = items.findIndex(it => it.until);
    const gap = gone >= 0 && steps.length >= 5 ? `<g class="sc-gap" data-from="5" transform="translate(${SLOTS[gone][0]} ${SLOTS[gone][1]})"><rect x="-16" y="-14" width="32" height="32" rx="8"/></g>` : "";
    const cap = steps[0].caption || "";
    return `<figure class="lv lv-scene" data-pattern="scene">
      <svg class="sc-svg" viewBox="0 0 360 246" role="img" aria-label="${esc(d.alt || cap)}" data-steps="${steps.length}" data-step="1">
        <g class="sc-basket" transform="translate(180 184) scale(0.86)"><rect class="sc-rim" x="-128" y="-7" width="256" height="14" rx="7"/><path class="sc-body" d="M-124 0 L124 0 L98 58 Q0 72 -98 58 Z"/><path class="g-l" d="M-112 18 L112 18 M-102 36 L102 36 M-88 52 L88 52"/></g>
        <g class="sc-goods" transform="translate(180 182)">${goods}${gap}</g>
        <g class="sc-total" data-from="1" transform="translate(300 28)"><rect x="-40" y="-16" width="80" height="32" rx="10"/><text x="0" y="6" data-v="1">${esc(d.total && d.total.from != null ? d.total.from : "")}</text><text x="0" y="6" data-v="2">${esc(d.total && d.total.to != null ? d.total.to : "")}</text></g>
        ${d.extra ? `<g class="sc-extra" data-from="3" data-until="4" transform="translate(300 78)"><g class="sc-extra-move"><rect x="-34" y="-15" width="68" height="30" rx="9"/><text x="0" y="6">${esc(d.extra)}</text></g></g>` : ""}
        ${d.percent ? `<g class="sc-pct" data-from="4" transform="translate(104 28)"><rect x="-58" y="-17" width="116" height="34" rx="9"/><text x="0" y="6">${esc(d.percent)}</text></g>` : ""}
        ${d.power ? `<g class="sc-power" data-from="5" transform="translate(104 28)"><rect x="-58" y="-17" width="116" height="34" rx="9"/><text x="0" y="6">${esc(d.power)}</text></g>` : ""}
      </svg>
      <p class="sc-legend">${esc((d.total && d.total.legend) || "")}</p>
      <p class="sc-cap" aria-live="polite">${esc(cap)}</p>
      <div class="sc-ctl"><button type="button" class="sc-prev" data-sc="prev" aria-label="الخطوة السابقة">‹</button><button type="button" class="sc-play" data-sc="play">شغّل الخطوات</button><button type="button" class="sc-next" data-sc="next" aria-label="الخطوة التالية">›</button><span class="sc-count" aria-hidden="true">1/${steps.length}</span></div>
      <ol class="sc-all">${steps.map((s, i) => `<li data-cap="${esc(s.caption || "")}">${esc(s.caption || "")}</li>`).join("")}</ol>
      ${d.note ? `<p class="lv-note">${esc(d.note)}</p>` : ""}</figure>`;
  }
  /* the player moves between the captions that are already on the page: it never invents a state the list does not describe */
  function mountScene(fig) {
    if (!fig || !fig.querySelector) return null;
    const svg = fig.querySelector(".sc-svg"); if (!svg) return null;
    const steps = Math.max(1, num(svg.dataset.steps)), caps = [...fig.querySelectorAll(".sc-all li")], cap = fig.querySelector(".sc-cap"), count = fig.querySelector(".sc-count");
    let k = 1, timer = null;
    const apply = n => { k = Math.max(1, Math.min(steps, n)); svg.setAttribute("data-step", String(k)); svg.classList.toggle("sc-raised", k >= 2);
      fig.querySelectorAll("[data-from]").forEach(el => { const f = num(el.dataset.from), u = el.dataset.until ? num(el.dataset.until) : Infinity; el.classList.toggle("on", k >= f && k <= u); });
      if (cap) cap.textContent = caps[k - 1] ? caps[k - 1].dataset.cap : "";
      if (count) count.textContent = k + "/" + steps;
      fig.querySelectorAll(".sc-ctl button").forEach(b => { const a = b.dataset.sc; if (a === "prev") b.disabled = k === 1; if (a === "next") b.disabled = k === steps; });
    };
    const stop = () => { if (timer) clearInterval(timer); timer = null; const p = fig.querySelector('[data-sc="play"]'); if (p) { p.textContent = "شغّل الخطوات"; p.setAttribute("aria-pressed", "false"); } };
    const play = () => { stop(); if (k === steps) apply(1); const p = fig.querySelector('[data-sc="play"]'); if (p) { p.textContent = "إيقاف"; p.setAttribute("aria-pressed", "true"); }
      timer = setInterval(() => { if (k >= steps) { stop(); return; } apply(k + 1); }, 2200); };
    fig.addEventListener("click", e => { const b = e.target.closest("[data-sc]"); if (!b) return; const a = b.dataset.sc;
      if (a === "next") { stop(); apply(k + 1); } else if (a === "prev") { stop(); apply(k - 1); } else if (a === "play") { timer ? stop() : play(); } });
    apply(1);
    return { go: apply, stop, get step(){ return k; } };
  }
  /* 8. choose: two spellings of the same word, and the test that decides between them. The learner taps a form; the right
     one answers with the test that settles it, the wrong one answers with why it is written that way. Nothing is marked
     before a tap, and «شوف الإجابة والتفسير» finishes it for a reader who does not want to guess. */
  function choose(d) {
    const items = (d.items || []).map((it, i) => {
      const opts = (it.forms || []).map((f, j) => `<button type="button" class="ch-o" data-i="${i}" data-j="${j}" aria-pressed="false">${esc(f.text || "")}</button>`).join("");
      return `<div class="ch-item" data-i="${i}"><p class="ch-q">${esc(it.q || "")}</p><p class="ch-opts">${opts}</p><p class="ch-say" aria-live="polite"></p></div>`;
    }).join("");
    return `<figure class="lv lv-choose" data-pattern="choose">
      ${d.prompt ? `<p class="ch-prompt">${esc(d.prompt)}</p>` : ""}
      ${items}
      <div class="ch-ctl"><button type="button" class="ch-all" data-ch="all">${esc(d.allLabel || "شوف الإجابة والتفسير")}</button></div>
      ${d.note ? `<p class="lv-note">${esc(d.note)}</p>` : ""}</figure>`;
  }
  function mountChoose(fig, data) {
    if (!fig || !data) return null;
    const items = data.items || [];
    fig.addEventListener("click", e => {
      if (e.target.closest("[data-ch='all']")) {
        fig.querySelectorAll(".ch-item").forEach((el, i) => {
          const it = items[i] || {}; (it.forms || []).forEach((f, j) => { const b = el.querySelector(`[data-j="${j}"]`); if (b) { b.classList.toggle("ch-ok", !!f.right); b.setAttribute("aria-pressed", "false"); } });
          const say = el.querySelector(".ch-say"), right = (it.forms || []).find(f => f.right); if (say && right) say.textContent = right.why || "";
        });
        return;
      }
      const b = e.target.closest(".ch-o"); if (!b) return;
      const item = b.closest(".ch-item"), i = +b.dataset.i, j = +b.dataset.j, it = items[i] || {}, form = (it.forms || [])[j];
      if (!form) return;
      item.querySelectorAll(".ch-o").forEach(o => { o.classList.remove("ch-ok", "ch-no"); o.setAttribute("aria-pressed", "false"); });
      b.classList.add(form.right ? "ch-ok" : "ch-no"); b.setAttribute("aria-pressed", "true");
      const say = item.querySelector(".ch-say"); if (say) say.textContent = form.right ? (form.why || "") : (form.whyWrong || "");
    });
    return {};
  }
  const PATTERNS = { beforeAfter, accumulate, annotate, flow, dialogue, causeEffect, scene, choose };
  /* which patterns can play a short sequence; everything else is static by design */
  const ANIMATED = { annotate: true, accumulate: true, beforeAfter: true, scene: true };

  function render(v) {
    if (!v || !PATTERNS[v.pattern]) return "";
    return PATTERNS[v.pattern](v);
  }
  function play(el) {
    if (!el || !ANIMATED[el.dataset.pattern]) return null;
    el.classList.add("lv-playing");
    const tok = el.querySelectorAll(".lv-tok, .lv-blk");
    tok.forEach((t, i) => { t.style.setProperty("--d", (i * 90) + "ms"); });
    const stop = () => { el.classList.remove("lv-playing"); tok.forEach(t => t.style.removeProperty("--d")); };
    const timer = setTimeout(stop, Math.min(4000, tok.length * 90 + 400));
    return () => { clearTimeout(timer); stop(); };
  }
  const api = { render, play, mountScene, mountChoose, PATTERNS, ANIMATED };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiLearnVisuals = api;
})(typeof window !== "undefined" ? window : globalThis);
