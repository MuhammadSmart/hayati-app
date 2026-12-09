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
  const PATTERNS = { beforeAfter, accumulate, annotate, flow, dialogue, causeEffect };
  /* which patterns can play a short sequence; everything else is static by design */
  const ANIMATED = { annotate: true, accumulate: true, beforeAfter: true };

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
  const api = { render, play, PATTERNS, ANIMATED };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HayatiLearnVisuals = api;
})(typeof window !== "undefined" ? window : globalThis);
