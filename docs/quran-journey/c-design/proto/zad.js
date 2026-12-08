/* Zād al-Hāfiz | زاد الحافظ: ILLUSTRATIVE FIXTURE for the Batch C design prototypes.
   - The original messages below are DRAFTS written to test layouts (short, long, with a fact filled in). They are not the
     approved catalogue: Batch D writes and reviews the 300+ messages (ROADMAP.md). Six of them are the owner's own examples.
   - Religious items are references only. The verse text is rendered from quran.json and the hadith from hadith.json (the app's
     own datasets), never typed here. Their review for the catalogue (exact reference, grading per AGENTS.md rule 8) is D's.
   - pick() is a stand-in for D's selection engine: deterministic per day and situation, so the hero never changes on re-render.
     It has no persistence and no rotation history (both are D's). */
(function(root){
  "use strict";
  const CTX = {
    first: {ar: "أول استخدام", en: "First use"}, start: {ar: "بداية جلسة", en: "Starting a session"}, new: {ar: "حفظ جديد", en: "New memorization"},
    revise: {ar: "مراجعة", en: "Revision"}, partial: {ar: "جلسة نصها خلص", en: "Partly done"}, difficult: {ar: "مقطع صعب", en: "Difficult passage"},
    consolidate: {ar: "محتاج تثبيت", en: "Needs consolidation"}, return: {ar: "رجوع بعد انقطاع", en: "Returning after a break"},
    lighter: {ar: "يوم أخف", en: "Lighter day"}, done: {ar: "خلّصت ورد اليوم", en: "Day complete"}, surah: {ar: "ختمت سورة", en: "Surah complete"},
    juz: {ar: "ختمت جزء", en: "Juz complete"}, cycle: {ar: "ختمت دورة مراجعة", en: "Revision cycle complete"}, patience: {ar: "صبر واستمرار", en: "Patience and consistency"}
  };
  /* kind: "original" (Hayati's own words; D's catalogue), "quran" (ref to the corpus), "hadith" (ref to hadith.json), "advice" (sourced practice) */
  const M = [
    {id: "zx-first-1", ctx: "first", ar: "أول خطوة ممكن تكون صغيرة جدًا: سجّل اللي حافظه، أو اختار سورة قصيرة تبدأ بيها.", en: "Your first step can be very small: record what you already know, or pick a short surah to begin with."},
    {id: "zx-first-2", ctx: "first", ar: "هنا هتلاقي وردك كل يوم: تحفظ إيه، تراجع إيه، وتبدأ من أنهي آية بالظبط.", en: "Each day you will find your portion here: what to memorize, what to revise, and the exact ayah to start from."},
    {id: "zx-start-1", ctx: "start", ar: "خد نفس، وابدأ بأول آية. الباقي هييجي واحدة واحدة.", en: "Take a breath and begin with the first ayah. The rest comes one at a time."},
    {id: "zx-new-1", ctx: "new", ar: "الحفظ الجديد بيثبت بالتكرار الهادي، مش بالسرعة. خلّي كل آية تاخد حقها.", en: "New memorization settles through calm repetition, not speed. Give each ayah its due."},
    {id: "zx-new-2", ctx: "new", ar: "شوية آيات بتركيز النهارده بيسهّلوا عليك مراجعة بكرة.", en: "A few ayahs with focus today make tomorrow's revision easier."},
    {id: "zx-rev-1", ctx: "revise", owner: true, ar: "مراجعة المحفوظ جزء مهم من رحلة الحفظ، مش مجرد مهمة إضافية.", en: "Revising what you know is an essential part of memorizing, not an extra task."},
    {id: "zx-rev-2", ctx: "revise", ar: "كل مرة بتراجع فيها، المحفوظ بيرجع أقرب. ابدأ من أول المقطع وخد وقتك.", en: "Each revision brings what you know a little closer. Start at the top of the passage and take your time."},
    {id: "zx-part-1", ctx: "partial", ar: "اللي خلّصته اتسجّل. لما ترجع هتكمّل من الآية اللي وقفت عندها بالظبط.", en: "What you finished is saved. When you come back you will continue from the exact ayah you reached."},
    {id: "zx-diff-1", ctx: "difficult", owner: true, ar: "لو آية محتاجة منك تكرار أكتر، خد وقتك معاها. التثبيت جزء من الرحلة.", en: "If an ayah needs more repetition, take your time with it. Firming up is part of the journey."},
    {id: "zx-diff-2", ctx: "difficult", ar: "الآيات المتشابهة محتاجة تركيز في الفرق بينها. علّم الفرق وارجعله في المراجعة.", en: "Similar verses need attention to what differs. Mark the difference and return to it in revision."},
    {id: "zx-cons-1", ctx: "consolidate", ar: "الربط النهارده هو اللي بيخلّي حفظ الأسبوع ده يفضل معاك.", en: "Today's linking is what keeps this week's memorization with you."},
    {id: "zx-cons-2", ctx: "consolidate", ar: "قلت إن المقطع ده محتاج تثبيت، فحطيناه في الربط الأيام الجاية. تقدر تغيّر ده في أي وقت.", en: "You said this passage needs firming up, so it is in consolidation for the next days. You can change that any time."},
    {id: "zx-ret-1", ctx: "return", owner: true, ar: "نرجع من المكان اللي وقفنا عنده، خطوة صغيرة كفاية للبداية.", en: "We pick up where we stopped; a small step is enough to begin."},
    {id: "zx-ret-2", ctx: "return", ar: "مكانك محفوظ زي ما سبته. ابدأ بمقدار يريحك، والخطة هتمشي معاك.", en: "Your place is kept just as you left it. Start with an amount that feels right; the plan will follow you."},
    {id: "zx-lite-1", ctx: "lighter", owner: true, ar: "لو وقتك ضيق النهارده، اختار مقدار يناسب وقتك بدل ما تضغط على نفسك.", en: "If your time is short today, choose an amount that fits it rather than pushing yourself."},
    {id: "zx-lite-2", ctx: "lighter", ar: "يوم أخف لسه يوم مع القرآن. بكرة الخطة هترجع لمقدارها العادي.", en: "A lighter day is still a day with the Quran. Tomorrow the plan returns to its usual amount."},
    {id: "zx-done-1", ctx: "done", owner: true, ar: "أنهيت مقدار النهارده. ربنا يبارك لك في وقتك وحفظك.", en: "You finished today's portion. May Allah bless your time and your memorization."},
    {id: "zx-done-2", ctx: "done", ar: "خلّصت ورد النهارده. بكرة هتبدأ من {next}.", en: "Today's portion is done. Tomorrow begins at {next}."},
    {id: "zx-surah-1", ctx: "surah", ar: "خلّصت سورة {surah}. لو حابب، اقراها مرة كاملة من أولها لآخرها.", en: "You finished {surah}. If you like, read it once from beginning to end."},
    {id: "zx-juz-1", ctx: "juz", ar: "الجزء {juz} بقى كامل في محفوظك، وهيدخل المراجعة على مهله.", en: "Juz {juz} is now complete in your memorization, and it will join your revision gently."},
    {id: "zx-cyc-1", ctx: "cycle", ar: "خلّصت دورة مراجعة كاملة على {material}. الدورة الجاية بتبدأ من الأول.", en: "You completed a full revision cycle of {material}. The next cycle starts again from the beginning."},
    {id: "zx-pat-1", ctx: "patience", owner: true, ar: "مش لازم تحفظ مقدار كبير النهارده، المهم إنك تفضل قريب من القرآن.", en: "You don't need to memorize a lot today; what matters is staying close to the Quran."},
    {id: "zx-pat-2", ctx: "patience", ar: "الثبات بييجي من الاستمرار الهادي أكتر من الأيام الطويلة.", en: "Steadiness comes from calm continuity more than from long days."}
  ].map(m => Object.assign({kind: "original", draft: true}, m));
  /* religious references: text is resolved at render time from the bundled datasets */
  const R = [
    {id: "zq-54-17", kind: "quran", s: 54, a: 17, ctx: "patience"},
    {id: "zq-73-4", kind: "quran", s: 73, a: 4, ctx: "start"},
    {id: "zh-314", kind: "hadith", hid: 314, ctx: "new", review: true},
    {id: "zh-312", kind: "hadith", hid: 312, ctx: "patience", review: true},
    {id: "za-qasim-37", kind: "advice", ctx: "lighter", ar: "لما يكون وقتك ضيق، ابدأ بالمراجعة قبل الحفظ الجديد.", en: "When time is short, revise before you memorize anything new.",
      src: {ar: "مستفاد من: عبد المحسن القاسم، «الطريقة الميسرة لحفظ القرآن الكريم»", en: "From: Abdul Muhsin al-Qasim, The Easiest Way to Memorize the Noble Qur'an"}, check: {ar: "رقم الصفحة بعد مراجعة النسخة المطبوعة (D5)", en: "page number after checking the printed book (D5)"}}
  ];
  const all = M.concat(R);
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  /* the hero's situation from observable state only (ROADMAP.md, Selection): never feelings, faith or intentions */
  function situation(m){
    const f = m.flags, next = m.today.find(e => e.status !== "done");
    if (f.first || f.noPlan && !m.sessions.length) return "first";
    if (f.returning) return "return";
    if (f.done) return "done";
    if (f.partial) return "partial";
    if (f.lighter) return "lighter";
    if (!next) return "patience";
    return {sabaq: "new", sabqi: "consolidate", manzil: "revise"}[next.track] || "start";
  }
  /* deterministic for a day and a situation; `shift` is the prototype's "another message" (D persists it) */
  function pick(ctx, day, shift){
    const list = M.filter(x => x.ctx === ctx); if (!list.length) return null;
    return list[(hash(day + ctx) + (shift || 0)) % list.length];
  }
  const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? vars[k] : "…"));
  root.ZAD = {CTX, M, R, all, situation, pick, fill, byId: id => all.find(x => x.id === id)};
})(window);
