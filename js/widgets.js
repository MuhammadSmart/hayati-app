/* Interactive knowledge widgets (type "interactive", item.widget = {kind, ...data}). Loaded on demand by needWidgets() in js/app.js when an interactive item is drawn (3.2); shares the global scope.
   widgetCard(item) is a pure function of (item, state.w[item.id], the item's saved progress): it only reads. Clicks go through
   ACT ("w-*"), which write state.w[id], keep the progress in the item's library record (wTrack, below) and call render().
   Kinds: pointer, stack, sort, binary, irab, timeline.
   Nothing starts by itself: the sort "play" runs only after a tap, stops at the last step and is slower under reduced motion. */

const WIDGET_KINDS = ["pointer", "stack", "sort", "binary", "irab", "timeline"];
const W_TIMER = {}, W_SCROLL = {}, W_SORT_MEMO = new Map(), W_ITEM = {};
const wT = o => o == null ? "" : typeof o === "string" ? o : L(o.ar || o.en || "", o.en || o.ar || "");
const wDir = it => it && it.language === "en" ? 'lang="en" dir="ltr"' : 'lang="ar" dir="rtl"';
const wClamp = (i, n) => Math.max(0, Math.min(Math.max(0, n - 1), Number.isInteger(i) ? i : 0));
const wReduced = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const wHow = {
  pointer: ["اضغط «التالي» وتابع السطر المظلل، والصناديق والأسهم في الذاكرة.", "Press Next and follow the highlighted line, the boxes and the arrows in memory."],
  stack: ["اضغط «التالي» لترى كل استدعاء يُضاف إلى المكدس ثم يُزال عند رجوعه.", "Press Next to watch each call pushed onto the stack and popped when it returns."],
  sort: ["اختر الخوارزمية، ثم تقدّم خطوة خطوة أو اضغط «تشغيل».", "Pick an algorithm, then step through or press Play."],
  binary: ["اضغط على أي بت لتقلبه بين 0 و1، وراقب القيم الثلاث.", "Tap any bit to flip it between 0 and 1 and watch the three values."],
  irab: ["اختر جملة، ثم اضغط على أي كلمة لترى إعرابها.", "Pick a sentence, then tap any word to see its grammatical analysis."],
  timeline: ["اسحب الخط الزمني جانبيًا واضغط على أي حدث لتقرأ تفاصيله.", "Scroll the timeline sideways and tap any event to read about it."],
};

/* ---------- shared pieces ---------- */
function wHead(it, w){
  const how = w.how ? wT(w.how) : L(...(wHow[w.kind] || ["", ""]));
  return `<h3 class="wg-t" ${wDir(it)}>${esc(it.title || "")}</h3>${how ? `<p class="wg-how small">${wInl(how)}</p>` : ""}`;
}
function wBtn(act, id, label, opts = {}){
  return `<button type="button" class="btn wg-btn${opts.primary ? " primary" : ""}" data-act="${act}" data-id="${esc(id)}"${opts.d != null ? ` data-d="${esc(opts.d)}"` : ""}${opts.off ? ' aria-disabled="true"' : ""}${opts.pressed != null ? ` aria-pressed="${!!opts.pressed}"` : ""}${opts.aria ? ` aria-label="${esc(opts.aria)}"` : ""}>${opts.html || esc(label)}</button>`;
}
function wSteps(id, i, n, extra = ""){
  return `<div class="wg-ctl" role="group" aria-label="${esc(L("التحكم في الخطوات", "Step controls"))}">
    ${wBtn("w-prev", id, L("السابق", "Back"), {off: i <= 0, html: `<span aria-hidden="true">${LANG === "en" ? "‹" : "›"}</span> ${esc(L("السابق", "Back"))}`})}
    <span class="wg-count" data-i="${i}">${esc(L(`خطوة ${i + 1} من ${n}`, `Step ${i + 1} of ${n}`))}</span>
    ${wBtn("w-next", id, L("التالي", "Next"), {off: i >= n - 1, primary: i < n - 1, html: `${esc(L("التالي", "Next"))} <span aria-hidden="true">${LANG === "en" ? "›" : "‹"}</span>`})}
    ${extra}${i > 0 ? wBtn("w-first", id, L("من البداية", "Restart")) : ""}</div>`;
}
/* plain text with `code` spans (as in the content packs); escaped first */
const wInl = t => esc(t).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
const wNote = (html, cls = "") => `<div class="wg-note ${cls}" role="status" aria-live="polite">${html}</div>`;
function wCode(lines, cur){
  return `<pre class="wg-code" dir="ltr" lang="en"><code>${(lines || []).map((l, k) => `<span class="wg-ln${k + 1 === cur ? " cur" : ""}"${k + 1 === cur ? ' aria-current="step"' : ""}><span class="wg-no" aria-hidden="true">${k + 1}</span>${esc(l)}</span>`).join("")}</code></pre>`;
}
const wRoot = id => document.getElementById("w-" + id);

/* ---------- 1. pointer: variables as boxes with addresses, pointers as arrows ---------- */
function wMem(vars, prevVars){
  const ROW = 60, GRP = 20, BX = 104, BW = 100, BH = 32, LANE = 14;
  const rows = []; let y = 6, scope;
  (vars || []).forEach(v => { if (v.scope && v.scope !== scope){ rows.push({grp: v.scope, y: y + 13}); y += GRP; } scope = v.scope; rows.push({v, y}); y += ROW; });
  const at = {}; rows.forEach(r => { if (r.v) at[r.v.name] = r.y; });
  const ptrs = (vars || []).filter(v => v.pointsTo != null && at[v.pointsTo] != null);
  const W = Math.max(250, BX + BW + 18 + ptrs.length * LANE + 6), H = Math.max(y, 40);
  const prev = {}; (prevVars || []).forEach(v => { prev[(v.scope || "") + "/" + v.name] = v; });
  const desc = (vars || []).map(v => `${v.name} = ${v.value} (${v.addr})${v.pointsTo ? " → " + v.pointsTo : ""}`).join("; ");
  let svg = "";
  rows.forEach(r => {
    if (r.grp){ svg += `<text class="wg-grp" x="4" y="${r.y}">${esc(r.grp)}</text>`; return; }
    const v = r.v, p = prev[(v.scope || "") + "/" + v.name], chg = prevVars && (!p || String(p.value) !== String(v.value));
    svg += `<text class="wg-nm" x="${BX - 10}" y="${r.y + 14}" text-anchor="end">${esc(v.name)}</text><text class="wg-ty" x="${BX - 10}" y="${r.y + 29}" text-anchor="end">${esc(v.type || "")}</text>
      <rect class="wg-box${chg ? " chg" : ""}${v.pointsTo ? " ptr" : ""}" x="${BX}" y="${r.y}" width="${BW}" height="${BH}" rx="6"/>
      <text class="wg-val" x="${BX + BW / 2}" y="${r.y + 21}" text-anchor="middle">${esc(v.value)}</text>
      <text class="wg-ad" x="${BX + BW / 2}" y="${r.y + 47}" text-anchor="middle">${esc(v.addr || "")}</text>`;
  });
  ptrs.forEach((v, k) => {
    const y1 = at[v.name] + BH / 2, y2 = at[v.pointsTo] + BH / 2, x0 = BX + BW, lx = x0 + 18 + k * LANE;
    svg += `<path class="wg-arr" d="M${x0} ${y1} H${lx} V${y2} H${x0 + 8}"/><path class="wg-ah" d="M${x0 + 1} ${y2} l9 -5 v10 z"/>`;
  });
  return `<div class="wg-scroll wg-mem" dir="ltr"><svg class="wg-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(L("الذاكرة: ", "Memory: ") + (desc || L("فارغة", "empty")))}">${svg}</svg></div>`;
}
function wPointer(it, w, s, id){
  const steps = Array.isArray(w.steps) ? w.steps : [], n = steps.length, i = wClamp(s.i, n), st = steps[i] || {}, prev = i > 0 ? steps[i - 1] : null;
  return `<div class="wg-split">${wCode(w.code, st.line)}<div class="wg-memwrap">${wMem(st.vars, prev && prev.vars)}<p class="wg-foot small">${esc(L("العناوين للتوضيح فقط، والعناوين الحقيقية تختلف من جهاز لآخر ومن تشغيل لآخر.", "Addresses are illustrative; real ones differ between machines and runs."))}</p></div></div>
    ${wNote(wInl(wT(st.note)))}${wSteps(id, i, n)}`;
}

/* ---------- 2. stack: call frames pushed and popped ---------- */
function wStack(it, w, s, id){
  const steps = Array.isArray(w.steps) ? w.steps : [], n = steps.length, i = wClamp(s.i, n), st = steps[i] || {}, prev = i > 0 ? steps[i - 1] : null;
  const fr = Array.isArray(st.frames) ? st.frames : [], pushed = prev && fr.length > (prev.frames || []).length;
  const frames = fr.map((f, k) => ({f, k})).reverse().map(({f, k}) => {
    const top = k === fr.length - 1, vars = (f.vars || []).map(v => `${esc(v.name)} = ${esc(v.value)}`).join("  ·  ");
    return `<li class="wg-frame${top ? " top" : ""}${f.ret != null ? " ret" : ""}"><div class="wg-fh"><b dir="ltr">${esc(f.fn)}</b>
      ${top && pushed ? `<span class="chip accent">${esc(L("أُضيف (push)", "pushed"))}</span>` : ""}${f.ret != null ? `<span class="chip gold" dir="ltr">return ${esc(f.ret)}</span>` : ""}</div>
      ${vars ? `<div class="wg-fv" dir="ltr">${vars}</div>` : ""}${f.wait ? `<div class="wg-wait small"><span>${esc(L("ينتظر:", "waiting for:"))}</span> <code dir="ltr">${esc(f.wait)}</code></div>` : ""}</li>`;
  }).join("");
  return `<div class="wg-split">${w.code ? wCode(w.code, st.line) : ""}<div class="wg-stackwrap"><div class="wg-cap small"><span>${esc(L("قمة المكدس", "Top of the stack"))}</span><span>${esc(L(`العمق: ${fr.length}`, `Depth: ${fr.length}`))}</span></div>
    <ol class="wg-stack" aria-label="${esc(L("مكدس الاستدعاءات، القمة أولًا", "Call stack, top first"))}">${frames}</ol><div class="wg-cap small"><span>${esc(L("قاع المكدس", "Bottom of the stack"))}</span></div></div></div>
    ${wNote(wInl(wT(st.note)))}${wSteps(id, i, n)}`;
}

/* ---------- 3. sort: bubble sort and insertion sort, step by step ---------- */
/* Bubble sort: passes over adjacent pairs, swap when left > right, stop early after a pass with no swap.
   Insertion sort: the next element moves left by adjacent swaps while its left neighbour is larger.
   One frame per comparison; c = comparisons so far, s = swaps so far. Both algorithms make exactly one swap per inversion. */
function wSortFrames(arr, algo){
  const key = algo + ":" + arr.join(","); if (W_SORT_MEMO.has(key)) return W_SORT_MEMO.get(key);
  const a = arr.slice(), n = a.length, F = [{a: a.slice(), kind: "start", c: 0, s: 0, fixed: 0, part: algo === "insertion" ? 1 : 0}];
  let c = 0, s = 0, early = false, passes = 0;
  if (algo === "insertion"){
    for (let i = 1; i < n; i++){
      for (let j = i; j > 0; j--){
        c++; const x = a[j - 1], y = a[j], sw = x > y; if (sw){ a[j - 1] = y; a[j] = x; s++; }
        F.push({a: a.slice(), kind: "cmp", hi: [j - 1, j], sw, x, y, c, s, part: i + 1, round: i});
        if (!sw) break;
      }
    }
  } else {
    for (let i = 0; i < n - 1; i++){
      let any = false; passes++;
      for (let j = 0; j < n - 1 - i; j++){
        c++; const x = a[j], y = a[j + 1], sw = x > y; if (sw){ a[j] = y; a[j + 1] = x; s++; any = true; }
        F.push({a: a.slice(), kind: "cmp", hi: [j, j + 1], sw, x, y, c, s, fixed: i, round: i + 1});
      }
      if (!any){ early = i < n - 2; break; }
    }
  }
  F.push({a: a.slice(), kind: "end", c, s, fixed: n, part: n, early, passes});
  if (W_SORT_MEMO.size > 50) W_SORT_MEMO.clear(); W_SORT_MEMO.set(key, F); return F;
}
function wSortNote(f, algo, n){
  if (f.kind === "start") return algo === "insertion"
    ? L("الترتيب بالإدراج: نأخذ العناصر واحدًا بعد الآخر، ونحرك كل عنصر يسارًا حتى يجد مكانه بين العناصر المرتبة قبله.", "Insertion sort: take the elements one by one and move each one left until it sits in place among the sorted ones before it.")
    : L("ترتيب الفقاعة: نقارن كل عنصرين متجاورين ونبدّلهما إذا كان الأيسر أكبر، فيصعد أكبر عنصر إلى آخر المصفوفة في كل جولة.", "Bubble sort: compare each pair of neighbours and swap them if the left one is larger, so the largest element rises to the end on every pass.");
  if (f.kind === "end"){
    const base = L(`انتهى الترتيب: ${f.c} مقارنة و${f.s} تبديل.`, `Sorted: ${f.c} comparisons and ${f.s} swaps.`);
    const tail = algo === "insertion" ? L(" عدد التبديلات يساوي عدد الأزواج المقلوبة في المصفوفة الأصلية.", " The number of swaps equals the number of out-of-order pairs in the original array.")
      : f.early ? L(` توقفنا بعد ${f.passes} جولات لأن آخر جولة مرت دون أي تبديل.`, ` We stopped after ${f.passes} passes because the last pass made no swap.`) : "";
    return base + tail;
  }
  if (algo === "insertion") return f.sw ? L(`${f.x} أكبر من ${f.y}، فنحرك ${f.y} خطوة إلى اليسار (تبديل).`, `${f.x} is larger than ${f.y}, so ${f.y} moves one place left (a swap).`)
    : L(`${f.x} ليس أكبر من ${f.y}، فالعنصر ${f.y} وصل إلى مكانه.`, `${f.x} is not larger than ${f.y}, so ${f.y} has reached its place.`);
  return f.sw ? L(`الجولة ${f.round}: ${f.x} أكبر من ${f.y}، فنبدّلهما.`, `Pass ${f.round}: ${f.x} is larger than ${f.y}, so we swap them.`)
    : L(`الجولة ${f.round}: ${f.x} ليس أكبر من ${f.y}، فلا تبديل.`, `Pass ${f.round}: ${f.x} is not larger than ${f.y}, so no swap.`);
}
function wSort(it, w, s, id){
  const arr = (Array.isArray(w.array) ? w.array : []).map(Number).filter(Number.isFinite).slice(0, 12);
  const algo = (s.algo || w.algo) === "insertion" ? "insertion" : "bubble", F = wSortFrames(arr, algo), n = F.length, i = wClamp(s.i, n), f = F[i], max = Math.max(1, ...arr.map(Math.abs));
  const bars = f.a.map((v, k) => {
    const hi = f.hi && f.hi.includes(k), cls = [hi ? (f.sw ? "sw" : "cmp") : "", algo === "bubble" && k >= f.a.length - f.fixed ? "fixed" : "", algo === "insertion" && k < f.part && f.kind !== "end" ? "part" : "", f.kind === "end" ? "fixed" : ""].filter(Boolean).join(" ");
    return `<div class="wg-bar ${cls}" style="height:${Math.round(22 + 78 * Math.abs(v) / max)}%"><span>${esc(v)}</span></div>`;
  }).join("");
  const seg = `<div class="wg-seg" role="group" aria-label="${esc(L("الخوارزمية", "Algorithm"))}">${wBtn("w-algo", id, L("الفقاعة", "Bubble"), {d: "bubble", pressed: algo === "bubble"})}${wBtn("w-algo", id, L("الإدراج", "Insertion"), {d: "insertion", pressed: algo === "insertion"})}</div>`;
  const play = wBtn("w-play", id, s.play ? L("إيقاف", "Pause") : L("تشغيل", "Play"), {pressed: !!s.play, html: s.play ? `<span aria-hidden="true">❚❚</span> ${esc(L("إيقاف", "Pause"))}` : `<span aria-hidden="true">▶</span> ${esc(L("تشغيل", "Play"))}`});
  const legend = algo === "bubble" ? `<span><i class="lg cmp"></i>${esc(L("مقارنة", "compared"))}</span><span><i class="lg sw"></i>${esc(L("تبديل", "swapped"))}</span><span><i class="lg fixed"></i>${esc(L("في مكانه النهائي", "in final place"))}</span>`
    : `<span><i class="lg cmp"></i>${esc(L("مقارنة", "compared"))}</span><span><i class="lg sw"></i>${esc(L("تبديل", "swapped"))}</span><span><i class="lg part"></i>${esc(L("الجزء المرتب", "sorted part"))}</span>`;
  return `${seg}<div class="wg-bars" dir="ltr" role="img" aria-label="${esc(f.a.join(", "))}">${bars}</div><div class="wg-legend small">${legend}</div>
    <div class="wg-counts" data-cmp="${f.c}" data-swp="${f.s}"><span>${esc(L("المقارنات", "Comparisons"))}: <b>${f.c}</b></span><span>${esc(L("التبديلات", "Swaps"))}: <b>${f.s}</b></span></div>
    ${wNote(esc(wSortNote(f, algo, arr.length)))}${wSteps(id, i, n, play)}`;
}

/* ---------- 4. binary: one byte, unsigned, hex and two's complement ---------- */
function wBinary(it, w, s, id){
  const v = (Number.isInteger(s.bits) ? s.bits : Number.isInteger(w.bits) ? w.bits : 0) & 255, signed = v >= 128 ? v - 256 : v, neg = String(signed).replace("-", "−");
  const hex = "0x" + v.toString(16).toUpperCase().padStart(2, "0"), on = [7, 6, 5, 4, 3, 2, 1, 0].filter(k => v >> k & 1);
  const cell = k => { const b = v >> k & 1; return `<button type="button" class="wg-bit" data-act="w-bit" data-id="${esc(id)}" data-d="${k}" aria-pressed="${!!b}" aria-label="${esc(L(`البت ${k}، قيمته ${2 ** k}`, `Bit ${k}, worth ${2 ** k}`) + (k === 7 ? L("، أو سالب 128 في الصيغة بإشارة", ", or −128 when signed") : ""))}: ${b}"><span>${b}</span><small>${2 ** k}</small>${k === 7 ? "<small>(−128)</small>" : ""}</button>`; };
  const nib = (ks, label) => `<div class="wg-nib"><div class="wg-nib-row">${ks.map(cell).join("")}</div><span class="small" dir="${LANG === "en" ? "ltr" : "rtl"}">${esc(label)} <b dir="ltr">${(v >> ks[ks.length - 1] & 15).toString(16).toUpperCase()}</b></span></div>`;
  const uExpr = on.length ? on.map(k => 2 ** k).join(" + ") + " = " + v : "0";
  const sExpr = v >= 128 ? ["−128"].concat(on.filter(k => k !== 7).map(k => 2 ** k)).join(" + ") + " = " + neg : uExpr;
  const kv = (lab, val, expr, key) => `<div class="wg-kv" data-k="${key}"><span class="small">${esc(lab)}</span><b dir="ltr">${esc(val)}</b>${expr ? `<code dir="ltr">${esc(expr)}</code>` : ""}</div>`;
  const eqn = "`" + v + " − 256 = " + neg + "`"; /* `...` renders as left-to-right code (wInl) */
  let note = v >= 128 ? L("البت الأعلى (128) قيمته 1، فالعدد سالب في صيغة المكمّل الثنائي: " + eqn + ".", "The top bit (128) is 1, so the number is negative in two's complement: " + eqn + ".")
    : L("البت الأعلى قيمته 0، فالقيمة بإشارة تساوي القيمة بلا إشارة.", "The top bit is 0, so the signed value equals the unsigned value.");
  if (s.last === "inc" && v === 0) note += L(" أضفنا 1 إلى 255 فالتفّ العدد إلى 0، لأن 8 بتات لا تتسع لـ 256.", " Adding 1 to 255 wrapped around to 0: 8 bits cannot hold 256.");
  else if (s.last === "inc" && v === 128) note += L(" 127 + 1 أعطت 128 بلا إشارة، لكنها `−128` بإشارة: هذا هو الفيضان.", " 127 + 1 gave 128 unsigned, but −128 signed: that is overflow.");
  else if (s.last === "inv") note += L(" قلب كل البتات ثم إضافة 1 يعطي سالب العدد (ما عدا `−128` التي ليس لها موجب في 8 بتات).", " Flipping every bit and then adding 1 gives the negative of the number (except −128, which has no positive partner in 8 bits).");
  return `<div class="wg-bits" dir="ltr" data-bits="${v}">${nib([7, 6, 5, 4], L("الخانة الست عشرية:", "hex digit:"))}${nib([3, 2, 1, 0], L("الخانة الست عشرية:", "hex digit:"))}</div>
    <div class="wg-read" data-u="${v}" data-h="${hex}" data-s="${signed}">${kv(L("بلا إشارة (unsigned)", "Unsigned"), String(v), uExpr, "u")}${kv(L("ست عشري (hex)", "Hex"), hex, "", "h")}${kv(L("بإشارة، مكمّل ثنائي (int8)", "Signed, two's complement (int8)"), neg, sExpr, "s")}</div>
    ${wNote(wInl(note))}<div class="wg-ctl">${wBtn("w-binv", id, L("اقلب كل البتات", "Flip all bits"))}${wBtn("w-binc", id, "+1", {aria: L("أضف 1", "Add 1")})}${wBtn("w-bset", id, L("صفّر", "Clear"), {d: 0})}</div>`;
}

/* ---------- 5. irab: tap a word to see its role and case ---------- */
const W_CASE = {raf: ["مرفوع", "nominative (marfūʿ)"], nasb: ["منصوب", "accusative (manṣūb)"], jarr: ["مجرور", "genitive (majrūr)"], jazm: ["مجزوم", "jussive (majzūm)"], mabni: ["مبني", "indeclinable (mabnī)"]};
function wIrab(it, w, s, id){
  const S = Array.isArray(w.sentences) ? w.sentences : [], si = wClamp(s.si, S.length), sen = S[si] || {words: []}, words = sen.words || [];
  const wi = Number.isInteger(s.wi) && s.wi >= 0 && s.wi < words.length ? s.wi : null, cur = wi == null ? null : words[wi];
  const chips = S.length > 1 ? `<div class="wg-chips" role="group" aria-label="${esc(L("الجمل", "Sentences"))}">${S.map((x, k) => wBtn("w-sent", id, wT(x.type) || String(k + 1), {d: k, pressed: k === si})).join("")}</div>` : "";
  const sent = `<p class="wg-sent" dir="rtl" lang="ar">${words.map((x, k) => `<button type="button" class="wg-word${k === wi ? " c-" + esc(x.c || "") : ""}" data-act="w-word" data-id="${esc(id)}" data-d="${k}" aria-pressed="${k === wi}">${esc(x.w)}</button>`).join("")}</p>`;
  const cs = cur && W_CASE[cur.c];
  const detail = cur ? `<div class="wg-role"><div class="wg-role-h"><b dir="rtl" lang="ar">${esc(cur.w)}</b>${cs ? `<span class="wg-case c-${esc(cur.c)}">${esc(L(cs[0], cs[1]))}</span>` : ""}</div>
      <p dir="rtl" lang="ar">${esc(cur.role && cur.role.ar || "")}</p>${LANG === "en" && cur.role && cur.role.en ? `<p dir="ltr" lang="en" class="small">${esc(cur.role.en)}</p>` : ""}</div>`
    : `<div class="wg-role muted">${esc(L("اضغط على كلمة من الجملة.", "Tap a word in the sentence."))}</div>`;
  return `${chips}${sent}${wNote(detail, "wg-irab-note")}${sen.note ? `<p class="wg-foot small" ${LANG === "en" ? 'dir="ltr"' : 'dir="rtl"'}>${esc(wT(sen.note))}</p>` : ""}`;
}

/* ---------- 6. timeline: dated events with a details panel ---------- */
function wTimeline(it, w, s, id){
  const ev = (Array.isArray(w.events) ? w.events : []).slice().sort((a, b) => a.year - b.year), n = ev.length, i = wClamp(s.i, n), e = ev[i] || {};
  const yr = x => `${x.approx ? L("نحو ", "c. ") : ""}${x.year}`;
  const list = ev.map((x, k) => `<li><button type="button" class="wg-ev${k === i ? " cur" : ""}" data-act="w-ev" data-id="${esc(id)}" data-d="${k}" aria-pressed="${k === i}"><span class="wg-dot" aria-hidden="true"></span><span class="wg-yr">${esc(yr(x))}</span><span class="wg-lb">${esc(wT(x.label))}</span></button></li>`).join("");
  return `<div class="wg-tl-scroll" data-id="${esc(id)}" tabindex="0" role="region" aria-label="${esc(L("الخط الزمني", "Timeline"))}"><ol class="wg-tl">${list}</ol></div>
    ${wNote(`<b class="wg-ev-h"><span class="wg-yr">${esc(yr(e))}</span> · ${esc(wT(e.label))}</b><div>${esc(wT(e.note))}</div>`)}${wSteps(id, i, n)}`;
}

const W_RENDER = {pointer: wPointer, stack: wStack, sort: wSort, binary: wBinary, irab: wIrab, timeline: wTimeline};
/* the step count each kind exposes to the step actions (data-n on the root) */
function wCount(w, s){
  if (w.kind === "sort"){ const arr = (Array.isArray(w.array) ? w.array : []).map(Number).filter(Number.isFinite).slice(0, 12); return wSortFrames(arr, (s.algo || w.algo) === "insertion" ? "insertion" : "bubble").length; }
  if (w.kind === "timeline") return (w.events || []).length;
  return Array.isArray(w.steps) ? w.steps.length : 0;
}
function widgetCard(item){
  const w = item && item.widget, id = String(item && item.id || "w"), s = (state.w && state.w[id]) || wSaved(id) || {};
  const fallback = msg => `<div class="wg wg-unknown" role="note">${item && item.title ? `<h3 class="wg-t" ${wDir(item)}>${esc(item.title)}</h3>` : ""}<p class="muted">${esc(msg)}</p></div>`;
  if (!w || !WIDGET_KINDS.includes(w.kind)) return fallback(L("هذا التمرين التفاعلي غير متاح في هذا الإصدار من التطبيق.", "This interactive exercise isn't available in this version of the app."));
  W_ITEM[id] = w; /* the data wTrack needs to tell when the widget is finished */
  try {
    return `<div class="wg wg-${w.kind}" id="w-${esc(id)}" data-kind="${w.kind}" data-n="${wCount(w, s)}">${wHead(item, w)}${W_RENDER[w.kind](item, w, s, id)}</div>`;
  } catch (e){ return fallback(L("تعذّر عرض هذا التمرين.", "Couldn't show this exercise.")); }
}

/* ---------- progress in the library history (Issue #19) ----------
   Progress is kept in the item's library record as wg, through libTouch, so it survives a reload and the item can be picked up
   again (HayatiExplore.isResumable). Reaching the end records "done", which libSet turns into consumption with the item's
   knowledge keys (c, cv 2, k). The end, per kind:
     pointer, stack: the last step was reached;  sort: the last frame of one algorithm, stepped through or played;
     timeline: every event was shown;  irab: every word of every sentence was tapped;
     binary: a negative value was made (top bit set), and "flip all bits" and "+1" were each used.
   Drawing, opening, saving or a single tap never finishes a widget. A finished item opens from the start and replaying it
   leaves its record as it is. Saved progress is read back field by field (it may come from an imported backup). */
const W_KEEP = ["i", "m", "si", "bits"];
function wSaved(id){
  const r = typeof libOf === "function" ? libOf(id) : null, g = r && r.st !== "done" && r.wg;
  if (!g || typeof g !== "object") return null;
  const o = {}; W_KEEP.forEach(k => { if (Number.isInteger(g[k]) && g[k] >= 0) o[k] = g[k]; });
  if (g.algo === "insertion" || g.algo === "bubble") o.algo = g.algo;
  if (Array.isArray(g.seen)) o.seen = g.seen.filter(x => typeof x === "string" && x.length <= 12).slice(0, 300);
  return o;
}
function wDone(w, s, n){
  const seen = new Set(s.seen || []);
  if (w.kind === "timeline"){ for (let k = 0; k < n; k++) if (!seen.has(String(k))) return false; return n > 1; }
  if (w.kind === "irab"){ const S = Array.isArray(w.sentences) ? w.sentences : []; return S.length > 0 && S.every((x, si) => (x.words || []).length > 0 && x.words.every((_, wi) => seen.has(si + "." + wi))); }
  if (w.kind === "binary") return ["neg", "inv", "inc"].every(k => seen.has(k));
  return n > 1 && (s.m || 0) >= n - 1;
}
/* after every change: note what was reached, then save the position (started) or the completion (done). from = the step shown before the change */
function wTrack(id, from){
  const s = state.w && state.w[id], w = W_ITEM[id]; if (!s || !w || typeof libTouch !== "function" || typeof libOf !== "function") return;
  const n = wCount(w, s), seen = new Set(s.seen || []);
  if (w.kind === "timeline"){ if (from != null) seen.add(String(wClamp(from, n))); seen.add(String(wClamp(s.i, n))); }
  else if (w.kind === "irab"){ if (Number.isInteger(s.wi)) seen.add((s.si || 0) + "." + s.wi); }
  else if (w.kind === "binary"){ if (((s.bits || 0) & 255) >= 128) seen.add("neg"); if (s.last === "inv" || s.last === "inc") seen.add(s.last); }
  else s.m = Math.max(s.m || 0, wClamp(s.i, n));
  s.seen = [...seen];
  const rec = libOf(id); if (rec && rec.st === "done") return;
  const wg = {}; W_KEEP.forEach(k => { if (Number.isInteger(s[k])) wg[k] = s[k]; }); if (s.algo) wg.algo = s.algo; if (s.seen.length) wg.seen = s.seen.slice(0, 300);
  libTouch(id, wDone(w, s, n) ? "done" : "started", {wg});
}

/* ---------- actions (write state.w, then render) ---------- */
function wSt(id){ state.w = state.w || {}; return state.w[id] || (state.w[id] = Object.assign({}, wSaved(id))); }
function wStop(id){ if (W_TIMER[id]){ clearInterval(W_TIMER[id]); delete W_TIMER[id]; } const s = state.w && state.w[id]; if (s) s.play = false; }
function wReveal(id){
  const r = wRoot(id), c = r && r.querySelector(".wg-ev.cur"), box = r && r.querySelector(".wg-tl-scroll"); if (!c || !box) return;
  if (W_SCROLL[id] != null) box.scrollLeft = W_SCROLL[id];
  const a = c.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (a.left < b.left || a.right > b.right) box.scrollLeft += (a.left + a.width / 2) - (b.left + b.width / 2);
  W_SCROLL[id] = box.scrollLeft;
}
function wGo(el, to){
  const id = el.dataset.id, r = wRoot(id); if (!id || !r) return;
  const n = +r.dataset.n || 0, s = wSt(id), was = !!s.play; wStop(id);
  const from = s.i || 0, i = wClamp(typeof to === "function" ? to(from) : to, n); if (i === from && !was) return;
  s.i = i; wTrack(id, from); render(); if (r.dataset.kind === "timeline") wReveal(id);
}
function wSetBits(el, f){ const id = el.dataset.id, r = wRoot(id), cur = +(r && r.querySelector(".wg-bits") || {dataset: {}}).dataset.bits || 0, s = wSt(id); const v = f(cur); s.bits = ((v % 256) + 256) % 256; return s; }
if (typeof ACT === "object") Object.assign(ACT, {
  "w-next": el => wGo(el, i => i + 1),
  "w-prev": el => wGo(el, i => i - 1),
  "w-first": el => wGo(el, 0),
  "w-ev": el => wGo(el, +el.dataset.d || 0),
  "w-play": el => {
    const id = el.dataset.id, r = wRoot(id), s = wSt(id); if (!r) return;
    if (s.play){ wStop(id); render(); return; }
    if ((s.i || 0) >= (+r.dataset.n || 1) - 1) s.i = 0;
    s.play = true;
    W_TIMER[id] = setInterval(() => {
      const st = state.w && state.w[id], root = wRoot(id);
      if (!st || !st.play || !root){ wStop(id); return; }
      if (document.hidden) return;
      const n = +root.dataset.n || 1, from = st.i || 0; st.i = Math.min(n - 1, from + 1); if (st.i >= n - 1) wStop(id); wTrack(id, from); render();
    }, wReduced() ? 1600 : 700);
    render();
  },
  "w-algo": el => { const id = el.dataset.id, s = wSt(id); wStop(id); s.algo = el.dataset.d === "insertion" ? "insertion" : "bubble"; s.i = 0; s.m = 0; wTrack(id); render(); }, /* each algorithm is followed to its own end */
  "w-bit": el => { const k = +el.dataset.d; if (!(k >= 0 && k <= 7)) return; const s = wSetBits(el, v => v ^ (1 << k)); s.last = "bit"; wTrack(el.dataset.id); render(); },
  "w-binv": el => { const s = wSetBits(el, v => ~v & 255); s.last = "inv"; wTrack(el.dataset.id); render(); },
  "w-binc": el => { const s = wSetBits(el, v => v + 1); s.last = "inc"; wTrack(el.dataset.id); render(); },
  "w-bset": el => { const s = wSetBits(el, () => +el.dataset.d || 0); s.last = "set"; wTrack(el.dataset.id); render(); },
  "w-sent": el => { const s = wSt(el.dataset.id); s.si = +el.dataset.d || 0; s.wi = null; wTrack(el.dataset.id); render(); },
  "w-word": el => { const s = wSt(el.dataset.id), k = +el.dataset.d || 0; s.wi = s.wi === k ? null : k; wTrack(el.dataset.id); render(); },
});
/* a re-render rebuilds the timeline strip; keep its sideways scroll position */
document.addEventListener("scroll", e => { const t = e.target; if (t && t.classList && t.classList.contains("wg-tl-scroll")) W_SCROLL[t.dataset.id] = t.scrollLeft; }, {capture: true, passive: true});
if (typeof MutationObserver === "function") new MutationObserver(() => {
  document.querySelectorAll(".wg-tl-scroll").forEach(b => { const v = W_SCROLL[b.dataset.id]; if (v != null && b.scrollLeft !== v) b.scrollLeft = v; });
}).observe(document.body, {childList: true, subtree: true});
