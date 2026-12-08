/* Shared helpers for the Batch C design prototypes. Prototype code, not production code.
   Scripture is rendered only from quran.json (window.QDATA); hadith only from hadith.json (window.HDATA). Nothing is typed. */
(function(root){
  "use strict";
  const Q = root.HayatiQuran, P = root.HayatiPlan;
  const K = {};
  K.lang = "ar";
  K.esc = s => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
  /* the app's own L(ar, en) */
  K.L = (ar, en) => (K.lang === "en" ? en : ar);
  /* Hayati shows Latin digits in both languages (js/app.js: ar-EG-u-nu-latn) */
  K.n = v => (typeof v === "number" ? v.toLocaleString("en-US", {maximumFractionDigits: 1}) : v);
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  K.arDigits = v => String(v).replace(/\d/g, d => AR_DIGITS[d]); /* only for ayah-end markers inside the Mushaf text */
  const utc = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), 12);
  K.day = (d, o) => new Date(utc(d)).toLocaleDateString(K.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", Object.assign({timeZone: "UTC"}, o || {weekday: "long", day: "numeric", month: "long"}));
  K.weekdayShort = d => new Date(utc(d)).toLocaleDateString(K.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", {timeZone: "UTC", weekday: "short"});
  K.hijri = d => new Date(utc(d)).toLocaleDateString(K.lang === "en" ? "en-GB-u-ca-islamic-umalqura" : "ar-EG-u-ca-islamic-umalqura-nu-latn", {timeZone: "UTC", day: "numeric", month: "long", year: "numeric"});
  K.range = set => QJ.label(set, K.lang);
  /* an exact passage label, isolated so Arabic names and numbers keep their order inside English text */
  K.passage = (set, cls) => `<bdi class="qj-passage ${cls || ""}" dir="${K.lang === "en" ? "ltr" : "rtl"}">${K.esc(K.range(set))}</bdi>`;
  K.sa = g => Q.sa(g);
  K.surah = s => QJ.NAMES[K.lang][s - 1];

  K.TRACKS = {
    sabaq: {ar: "الحفظ الجديد", en: "New memorization", sh: {ar: "حفظ", en: "New"}, kind: "new", tone: "new"},
    sabqi: {ar: "ربط المحفوظ الحديث", en: "Consolidating recent passages", sh: {ar: "ربط", en: "Link"}, kind: "consolidate", tone: "link"},
    manzil: {ar: "مراجعة المحفوظ القديم", en: "Revising older memorization", sh: {ar: "مراجعة", en: "Revise"}, kind: "revise", tone: "rev"},
    read: {ar: "ورد التلاوة", en: "Daily reading", sh: {ar: "تلاوة", en: "Read"}, kind: "read", tone: "read"}
  };
  K.track = (t, f) => { const x = K.TRACKS[t]; return x ? K.L(f === "sh" ? x.sh.ar : x.ar, f === "sh" ? x.sh.en : x.en) : t; };
  K.DEST = [
    {id: "wird", ar: "وردي", en: "My Daily Quran", route: "#quran"},
    {id: "hifz", ar: "محفوظي", en: "My Memorization", route: "#quran-hifz"},
    {id: "plans", ar: "خطتي", en: "My Plans", route: "#quran-plans"},
    {id: "mushaf", ar: "المصحف", en: "Mushaf", route: "#mushaf"},
    {id: "journey", ar: "رحلتي", en: "My Journey", route: "#quran-journey"}
  ];
  /* which destination a screen belongs to */
  K.destOf = s => ({wird: "wird", complete: "wird", heroes: "wird", confirm: "wird", hifz: "hifz", plans: "plans", builder: "plans", preview: "plans",
    mushaf: "mushaf", guided: "mushaf", recite: "mushaf", journey: "journey", notebook: "journey", zad: "journey"})[s] || "wird";
  K.FB = {solid: {ar: "متمكن من المقدار", en: "Solid"}, "firm-up": {ar: "يحتاج تثبيت", en: "Needs firming up"}, again: {ar: "أحتاج مراجعته مرة أخرى", en: "Review it again"}};
  K.MARK = {forgot: {ar: "نسيان", en: "Forgetting"}, similar: {ar: "تشابه آيات", en: "Similar verses"}, link: {ar: "ربط بين الآيات", en: "Linking verses"}, teacher: {ar: "ملاحظة من المحفظ", en: "Teacher's note"}};
  K.CAL = {done: {ar: "اكتمل", en: "Completed"}, partial: {ar: "اكتمل جزء", en: "Partly completed"}, planned: {ar: "مخطط", en: "Planned"}, rest: {ar: "يوم راحة", en: "Rest day"},
    none: {ar: "لم يُسجّل", en: "Not recorded"}, future: {ar: "قادم", en: "Future"}};

  /* line icons, 20px, stroke currentColor; decorative unless given a label */
  const I = {
    play: '<path d="M7 5l9 5-9 5z" fill="currentColor" stroke="none"/>',
    resume: '<path d="M5 4v12M9 5l8 5-8 5z"/>',
    check: '<path d="M4 10.5l4 4 8-9"/>',
    pause: '<path d="M7 4v12M13 4v12"/>',
    clock: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',
    book: '<path d="M3 4.5C5 3.5 7.5 3.5 10 5c2.5-1.5 5-1.5 7-.5V16c-2-1-4.5-1-7 .5C7.5 15 5 15 3 16z"/><path d="M10 5v11.5"/>',
    note: '<path d="M5 3h7l3 3v11H5z"/><path d="M8 9h4M8 12h4"/>',
    flag: '<path d="M5 17V3M5 4h9l-2 3 2 3H5"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    minus: '<path d="M4 10h12"/>',
    chev: '<path d="M8 4l6 6-6 6"/>',
    back: '<path d="M12 4l-6 6 6 6"/>',
    eye: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.5"/>',
    eyeoff: '<path d="M3 3l14 14M8.2 5a8 8 0 0 1 1.8-.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.4 3M5.4 6.6A14 14 0 0 0 2 10s3 5.5 8 5.5c1.3 0 2.4-.3 3.4-.8"/>',
    repeat: '<path d="M4 9V7a2 2 0 0 1 2-2h9l-2-2M16 11v2a2 2 0 0 1-2 2H5l2 2"/>',
    link: '<path d="M8.5 11.5l3-3M7 9l-2 2a2.8 2.8 0 0 0 4 4l2-2M13 11l2-2a2.8 2.8 0 0 0-4-4L9 7"/>',
    ear: '<path d="M6 8a4 4 0 1 1 8 0c0 2.5-2.5 3-2.5 5.5A2.5 2.5 0 0 1 9 16"/><path d="M8.5 8.5a1.5 1.5 0 1 1 3 0"/>',
    mic: '<rect x="7.5" y="3" width="5" height="9" rx="2.5"/><path d="M5 10a5 5 0 0 0 10 0M10 15v2.5"/>',
    focus: '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>',
    sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>',
    feather: '<path d="M16 4c-6 0-10 4-10 10v2M6 14l5-5M9 11h4"/>',
    bookmark: '<path d="M6 3h8v14l-4-3-4 3z"/>',
    save: '<path d="M6 3h8v14l-4-3-4 3z"/>',
    saved: '<path d="M6 3h8v14l-4-3-4 3z" fill="currentColor"/>',
    shuffle: '<path d="M3 6h3l8 8h3M3 14h3l2-2M12 8l2-2h3M15 4l2 2-2 2M15 12l2 2-2 2"/>',
    grid: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="3" width="6" height="6" rx="1"/><rect x="3" y="11" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>',
    list: '<path d="M7 5h10M7 10h10M7 15h10M3 5h1M3 10h1M3 15h1"/>',
    calendar: '<rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 3v3M13 3v3"/>',
    teacher: '<circle cx="10" cy="6.5" r="3"/><path d="M4 17c.6-3.4 3-5 6-5s5.4 1.6 6 5"/>',
    undo: '<path d="M7 5L3 9l4 4M3 9h9a5 5 0 0 1 0 10h-2"/>',
    close: '<path d="M5 5l10 10M15 5L5 15"/>',
    more: '<circle cx="5" cy="10" r="1.3" fill="currentColor"/><circle cx="10" cy="10" r="1.3" fill="currentColor"/><circle cx="15" cy="10" r="1.3" fill="currentColor"/>',
    edit: '<path d="M4 16l1-4 8-8 3 3-8 8z"/>',
    home: '<path d="M3 9l7-6 7 6v8h-5v-5H8v5H3z"/>',
    compass: '<circle cx="10" cy="10" r="7.5"/><path d="M13 7l-2 4-4 2 2-4z"/>',
    drop: '<path d="M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z"/>',
    user: '<circle cx="10" cy="7" r="3.2"/><path d="M4 17c.7-3.3 3.1-5 6-5s5.3 1.7 6 5"/>',
    star8: '<path d="M10 1.5l2.4 3.6 4.2-.9-.9 4.2 3.6 2.4-3.6 2.4.9 4.2-4.2-.9L10 18.5l-2.4-3.6-4.2.9.9-4.2L.7 10.8l3.6-2.4-.9-4.2 4.2.9z"/>'
  };
  K.icon = (name, label, size) => `<svg class="qj-i" width="${size || 20}" height="${size || 20}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${K.esc(label)}"` : 'aria-hidden="true"'}>${I[name] || ""}</svg>`;
  /* the existing 8-point star pattern from css/today.css (.card.hero::before), as a CSS background value */
  K.STAR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'%3E%3Cg fill='none' stroke='%23fff' stroke-width='1.2'%3E%3Cpath d='M36 6l9 15 15-9-9 15 15 9-15 9 9 15-15-9-9 15-9-15-15 9 9-15-15-9 15-9-9-15 15 9z'/%3E%3C/g%3E%3C/svg%3E\")";

  /* ---------- scripture ---------- */
  /* Verified text of ayahs a1..a2 of surah s from quran.json, one span per ayah, with the app's end-of-ayah marker.
     opt: {hl: [g1, g2] highlighted range, hide: true (self-recitation; revealed: Set of global ids), marks: [{r, tag}], tabbable: true, cur: g} */
  K.ayahs = (s, a1, a2, opt) => {
    const o = opt || {}, out = [];
    if (!root.QDATA) return `<p class="qj-wait">${K.L("النص بيتحمّل من quran.json…", "Loading the text from quran.json…")}</p>`;
    for (let a = a1; a <= a2; a++){
      const g = Q.gid(s, a), t = QJ.text(s, a); if (!t) continue;
      const inHl = o.hl && g >= o.hl[0] && g <= o.hl[1], hid = o.hide && !(o.revealed && o.revealed.has(g)), mk = (o.marks || []).find(m => Q.has(m.r, g));
      const cls = ["qj-aya", inHl ? "in" : "", o.hl && g === o.hl[0] ? "first" : "", o.hl && g === o.hl[1] ? "last" : "", hid ? "hid" : "", mk ? "mk mk-" + mk.tag : "", o.cur === g ? "cur" : ""].filter(Boolean).join(" ");
      out.push(`<span class="${cls}" data-g="${g}" data-s="${s}" data-a="${a}"${o.tabbable ? ` tabindex="${o.cur === g ? 0 : -1}"` : ""}${hid ? ` aria-label="${K.esc(K.L(`الآية ${a} مخفية`, `Ayah ${a} hidden`))}"` : ""}>` +
        `<span class="qj-aya-t"${hid ? ' aria-hidden="true"' : ""}>${K.esc(t)}</span> <span class="qj-aya-n" aria-label="${K.esc(K.L("آية " + a, "ayah " + a))}">۝${K.arDigits(a)}</span></span> `);
    }
    return out.join("");
  };
  K.basmala = () => (root.QDATA ? `<p class="qj-basmala">${K.esc(root.QDATA.basmala)}</p>` : "");
  K.surahTitle = s => (root.QDATA ? K.esc(root.QDATA.s[s - 1].n) : K.esc(K.surah(s)));
  /* a hadith from hadith.json by id, with the dataset's own grading line and source; never retyped */
  K.hadith = id => { const h = root.HDATA && root.HDATA.h.find(x => x[0] === id); return h ? {id, book: h[1], text: h[2], grade: h[3], src: root.HDATA.src} : null; };

  /* ---------- numbers that are facts, never scores ---------- */
  K.count = set => Q.count(set);
  K.pages = set => P.pages(set, root.QLEN);
  K.estimate = m => K.L(`حوالي ${m} دقيقة (تقديري)`, `about ${m} min (estimate)`);

  /* a tiny event bus so concepts can re-render without frameworks */
  K.on = (sel, ev, fn) => document.addEventListener(ev, e => { const t = e.target.closest(sel); if (t) fn(t, e); });
  root.K = K;
})(window);
