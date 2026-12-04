/* Pause, quick moments, feed and anti-scrolling tools. Loaded after app.js; shares its global scope. */
/* ---------- instead of scrolling: a one-minute pause, then something better, and a short feed that ends ---------- */
/* day.urge = {ok, gave}: times the urge was turned into something else / times it won. day.feed = feed rounds finished. day.grat = gratitude lines. */
const FEED_AYAHS = [[2,152],[2,153],[2,186],[3,139],[3,173],[7,56],[11,115],[12,87],[13,28],[14,7],[15,97,99],[16,97],[16,128],[18,46],[20,25,28],[21,87],[25,63],[28,24],[29,69],[33,41,42],[39,53],[40,44],[40,60],[47,7],[51,56],[55,60],[59,18],[64,16],[67,2],[93,5],[94,5,8],[99,7,8],[103,1,3],[2,45,46],[3,133],[8,2],[17,80],[20,114],[57,16],[62,10],[73,8],[76,25,26],[87,14,15],[89,27,30],[2,201],[3,8],[7,23]];
const FEED_DHIKR_CATS = ["الاستغفار و التوبة","فضل التسبيح و التحميد، و التهليل، و التكبير","فضل الصلاة على النبي صلى الله عليه و سلم","دعاء الهم والحزن","دعاء الكرب","دعاء من استصعب عليه أمر","الدعاء بعد التشهد الأخير قبل السلام","دعاء السجود"];
const PZ_MOVES = [["قوم اتمشى 5 دقايق، حتى لو جوه البيت","Get up and walk for 5 minutes, even indoors"],["اشرب كوباية مية","Drink a glass of water"],["اتوضّا، الوضوء بيهدّي","Make wudu, it calms you down"],["رتّب حاجة واحدة حواليك 5 دقايق","Tidy one thing around you for 5 minutes"],["اطلع البلكونة أو الشباك وخد نفس هوا","Go to the balcony or a window and get some air"],["اعمل 10 ضغط أو 20 سكوات","Do 10 push-ups or 20 squats"],["اقرأ 5 صفحات من كتاب","Read 5 pages of a book"]];
const AMGAD_SHORTS = [["FB1cX7sbL_c","رفقا بالقوارير",1],["5drvmAbzn-k","الله يعلم وانتم لا تعلمون",1],["xwB2Fy-YwCQ","العليم القدير",1],["xmShcmjsXOg","اللطف مع الزوجة",1],["Pe40Ba6E2VY","اطمئن لقدره",1],["DQJycZEj7KY","ملك من ملوك الدنيا",1],["8_WIbsYYJmg","القارعة",1],["vILhQlju2Pw","ذكاء المرأة",1],["OhE7_4UH768","لا تقنطوا من رحمة الله",1],["4JqZMlDq9DE","أمرأة نجحت ان تروض فرعون",1],["TJhI11t1wfs","اللهم أصلح بيوتنا",1],["oUEdJk7wIdE","فى معية الله",1],["60BZIiq3EmM","كان من المسبحين",1],["itogd-SwsF8","تكليف الأبناء و البنات",1],["zZnYcvlm-9w","{رب ابن لي عندك بيتا في الجنة}",1],["fSjjXBKFQMU","التسليم لإختيار الله",1],["tGflhQNqVEk","يا لطيف",1],["fWoOBPHOpac","لا تمنعوا إماء الله مساجد الله",1],["5AKMdRDm9dE","أولادنا",1],["67jkYIQvMjI","{أنطقنا الله}",1],["vN80NPYS6v8","اصحى",1],["IpwdsSXu18Q","زلزال",1],["_22MfQBjpVY","س*ب الد*ين (ولا يُفهم التهاون في هذا الأمر بل هو خطير جدا)",1],["vWJDX_MlfUQ","نصيحة في قيام الليل",1],["XkJlxBFeQCc","أبي يمنعني من حضور دروس العلم (هذا بعض الجواب وللجواب كاملا يُرجع إلى الدرس)",1],["_ixIeW0v-qw","اسمع غيرك",1],["ejCnfE5OaFY","رضي الله عنهم جميعا",1],["J1blIfe7xqs","رحماك ربي",1],["iuQptIWlFBA","اعتبار المآلات",1],["7dR8H_ld0Ko","مركزية المسجد",1],["AJxZi0fxW20","lead by example القيادة بالقدوة",1],["F3oLoXx7xQo","الماتش عليك حجة",1],["VwOtje6bnoo","وهم يلعبون",1],["1kmFAcsb6JI","فناظر ٌكيف تعملون",1],["44KOra_U5bQ","وفديناه",1],["DlDab0o_xLQ","ماينفعش",1],["Lc2pwTqgQn0","عرفة",1],["qtasJV8iU08","ولا الجها*د",1],["oDXRx0USZLk","اقفل تليفونك",1],["-iFIi2PN0HQ","المبادرة المبادرة",1],["jobwW2babvc","اجتهد وانو الخير",1],["0EGN1nfSEn0","{ربنا تقبل منا}",1],["oV6DkqoHvTU","{وإذ يرفع إبراهيم القواعد من البيت}",1],["AhoxFtXy26I","(اجعل هذا بلدا آمنا) (وارزق أهله من الثمرات)(وابعث فيهم رسولا)",1],["kNNN189iq2g","علم ولدك الفاتحة",2],["z01vRjaiH_U","العلاج يختلف باختلاف حال المخاطب",2],["UHbxbX5dRsQ","ولكن أكثر الناس لا يعلمون",2],["2uxTLiMJYDM","والآخرة خير وأبقى",2],["v7rcfp6YRqE","انشغل بنفسك",2],["LZYfsCQvybM","اهدنا الصراط المستقيم",2],["DEZ2F7aliJo","جناح بعوضه",2],["xwAKBURaiN0","حسن الخلق",2],["t39SUb6mNYk","الصاحب ساحب",2],["2EMk2Thkp_I","البخل خطير",2],["nTZVEfPNjFY","من طيبته هيقول يولع",2],["xZ2LFmhTcyY","القلب كالريشة",2],["sPrznBvZY8w","أولادكم أمانة",2],["FPGs4VaY4G0","الطباع تتغير",2],["EK5iVQURFas","لا يزال لسانك رطباً من ذكر الله",2],["v8gljkK_5z4","لا تكن عوناً للشيطان على أخيك",2],["lBkTGz0EqZY","نصلي… ولكن أين القلب؟",2],["p7U6JdMRZ00","المراهنات.. البداية طمع والنهاية هلاك",2],["7ReVhC7bd5A","حب الدنيا",2],["ZJsmP9daHP4","أعمال عظيمة.. وقلبٌ فاسد",2],["BVow0x1F1Sc","سوء الظن بالمسلم",2],["lbZTPhhbbLQ","لا تنشغل عن هدفك",2],["vGIVPahBDwA","أهمية التغذية الرجعية",2],["mL7RwZiJUwI","حدد هدفك",2],["A1O0TB6A3TE","قل هذه سبيلي",2],["caS3v6jvZSI","لكل مدعوٍ حال",2],["67qyO4_RRP4","كيف تذكر الله ؟",2],["TjzFjJTtcDc","كيف يستغل الشيطان صفات بني آدم",2],["zeuh9x0m_Eo","قلبك ساحة معركة",2],["lOci1KNwiuY","الذكر أول علاج للقلب",2],["RuAM4wl9wFM","بتطهر قلبك ازاي",2],["dwUKyjKICzc","بذلك ساد عمر",2],["t9nRXYjBxX0","اجعل لك حالاً مع الله",2],["8BzQq1W7gDk","وَاستَعينوا بِالصَّبرِ وَالصَّلاةِ",2],["t3rLQcqrhoc","اضبط فرضك",2],["n3OoYrt32bI","كيف حال نيتي ؟",2],["W5kjPg3s8U8","دينك يصلح على الاتهام",2],["3h6y5mi2eGA","ابدأ بصغار العلم قبل كباره",2],["igEIsPYonOQ","وَقُل رَبِّ زِدني عِلمًا",2],["MytS-_mTgvM","إدارة الوقت بين البناء والعطاء",2],["eO2RuIAFX48","أهمية طلب العلم من كتب السلف",2],["c3v7SRB-gQA","أهمية الآداب",2],["TiRJLF7aWd0","القوتان العلمية والعملية",2],["qsAv6WFAQrU","البناء أولا",2],["jmu6aweHFuM","البناء قبل العطاء",2],["uL5Dbkzx8C8","اللهم صل على النبي الأمي",2]];
const VID_CH = {1:["أمجد سمير","Amgad Samir"], 2:["أمجد سمير | القناة العلمية","Amgad Samir | Scholarly channel"]};
const ytId = u => { u = String(u || "").trim(); const m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|watch\?(?:.*&)?v=|embed\/|live\/))([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(u) ? u : null; };
function videoPool(){ const s = S(); return {mine: (s.videos || []).map(x => ({v:x.v, t:x.t || "", ch:0})), base: s.videosOff ? [] : AMGAD_SHORTS.map(([v, t, ch]) => ({v, t, ch}))}; }
const FEED_MAX = 10, FEED_MIN = 3, FEED_SIZE = 10, PZ_SECONDS = 60;
const feedWeeks = () => { const st = S().feedStart; return st ? Math.floor(Math.max(0, diffDays(st, todayKey())) / 7) : 0; };
const feedRoundsToday = () => Math.max(FEED_MIN, FEED_MAX - feedWeeks());
function feedPlanText(){
  const n = feedRoundsToday(); if (n <= FEED_MIN) return L(`وصلت للهدف: ${FEED_MIN} جولات في اليوم.`, `You've reached the goal: ${FEED_MIN} rounds a day.`);
  const st = S().feedStart || todayKey(), left = 7 - (Math.max(0, diffDays(st, todayKey())) % 7);
  return L(`النهارده ${n} جولات. بعد ${daysWord(left)} يبقوا ${n-1}، وكل أسبوع بتقل جولة لحد ${FEED_MIN}.`, `${n} rounds today. In ${left} days it becomes ${n-1}, then one fewer each week down to ${FEED_MIN}.`);
}
const timesWord = n => L(n===1 ? "مرة واحدة" : n===2 ? "مرتين" : n<=10 ? `${n} مرات` : `${n} مرة`, n===1 ? "once" : `${n} times`);
const urgeOf = k => Object.assign({ok:0, gave:0}, (state.days[k]||{}).urge||{});
function logUrge(f, trig){ const k = todayKey(), day = getDay(k); day.urge = Object.assign({ok:0, gave:0}, day.urge||{}); day.urge[f]++;
  day.urge.log = (day.urge.log||[]).concat([[new Date().getHours(), trig||null, f]]).slice(-60); saveDay(k, day); }
function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickR = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffleR(r, arr){ const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const overdueContacts = () => contactsArr().map(c=>Object.assign({cd: contactDue(c)}, c)).filter(c=>c.cd.over).sort((a,b)=>(b.cd.days??9999)-(a.cd.days??9999));
const sinceText = c => c.cd.days==null ? L("لسه ما سجلتش تواصل","No contact logged yet") : L(`بقالك ${daysWord(c.cd.days)} من آخر تواصل`, `${c.cd.days} days since you last talked`);

/* Today: the way in */
function pauseCard(){
  const u = urgeOf(todayKey());
  return `<section class="card c12 pz-entry"><div class="row"><div style="flex:1 1 220px"><b>${L("عايز تمسك الموبايل وتسكرول؟","Feel like picking up your phone to scroll?")}</b>
    <div class="small muted">${u.ok ? L(`قاومت ${timesWord(u.ok)} النهارده`, `You turned it around ${timesWord(u.ok)} today`) : L("خد دقيقة هنا الأول، وبعدين قرّر","Take a minute here first, then decide")}</div></div>
    <a class="btn primary" href="#pause">${L("دقيقة هدوء","One calm minute")}</a><a class="btn" href="#quick">${L("عندي 5 دقايق","I have 5 minutes")}</a>${isNight() ? "" : `<a class="btn" href="#feed">${L("الفيد الصحي","Healthy feed")}</a>`}</div>
    ${cleanStreak() ? `<div class="small" style="margin-top:6px">${L(`اخترت تبعد عن السكرول ${daysWord(cleanStreak())} ورا بعض`, `You chose to step away from scrolling ${cleanStreak()} days in a row`)}</div>` : ""}</section>`;
}

/* the pause: breathe (or tasbih) for a minute, then pick one real thing */
function newPause(){ state.pz = {step:"breathe", t0:Date.now(), mode:"breath", count:0}; }
function viewPause(){
  if (!state.pz) newPause();
  const pz = state.pz;
  const head = `<div class="daybar"><div><h1>${L("لحظة قبل ما تسكرول","A moment before you scroll")}</h1><div class="sub">${L("الرغبة بتعدّي في حوالي دقيقة. خليك معاها لحد ما تهدى.","The urge passes in about a minute. Stay with it until it settles.")}</div></div></div>`;
  const stage = pz.step === "choose" ? pauseChoices() : pz.step === "why" ? pauseWhy() : pz.step === "done" ? pauseDone(pz) : breatheStage(pz);
  const x = badgeStats(), got = BADGES.filter(b => b[3](x)).length;
  const fold = `<details class="card pz-fold"><summary>${L("السلسلة والأوسمة","Streak and badges")} <span class="muted small">· ${L(`${got} من ${BADGES.length}`, `${got} of ${BADGES.length}`)}</span></summary><div class="pz-fold-b">${badgesBody(x)}</div></details>`;
  return head + `<div class="pz"><div class="pz-main">${stage}${pauseStats()}</div><div class="pz-side">${whyCard()}${screenCard()}${fold}</div></div>`;
}

/* the moment itself: one dial, one decision */
function breatheStage(pz){
  const tasbih = pz.mode === "tasbih";
  const seg = `<div class="seg" role="group" aria-label="${L("نوع الوقفة","Kind of pause")}">
      <button type="button" class="${tasbih ? "" : "on"}" data-act="pz-mode" data-m="breath" aria-pressed="${!tasbih}">${L("تنفّس","Breathe")}</button>
      <button type="button" class="${tasbih ? "on" : ""}" data-act="pz-mode" data-m="tasbih" aria-pressed="${tasbih}">${L("سبّح","Tasbih")}</button></div>`;
  let core;
  if (tasbih){
    const c = pz.count, ph = c < 33 ? ["سبحان الله", c, 33] : c < 66 ? ["الحمد لله", c-33, 33] : ["الله أكبر", c-66, 34];
    core = `<button class="pz-tap" data-act="pz-tap" aria-label="${L("سبّح","Count")}"><span class="pz-ph" dir="rtl">${ph[0]}</span><b>${ph[1]}</b><span class="pz-of">/ ${ph[2]}</span></button>
      <p class="pz-hint">${L(`${c} من 100 · اضغط على الدايرة مع كل تسبيحة`, `${c} of 100 · tap the circle with each one`)}</p>`;
  } else {
    const el = (Date.now() - pz.t0) / 1000, left = Math.max(0, Math.ceil(PZ_SECONDS - el)), pc = Math.min(100, Math.round(el / PZ_SECONDS * 100));
    core = `<div class="pz-dial" id="pz-dial" style="--p:${pc}"><div class="pz-circle" style="--d:-${(el % 10).toFixed(2)}s"><span id="pz-phase">${el % 10 < 4 ? L("شهيق","Breathe in") : L("زفير","Breathe out")}</span></div></div>
      <div class="pz-left" id="pz-left">${left}<span>${L("ثانية","s")}</span></div>
      <p class="pz-hint">${L("شهيق 4 ثواني من مناخيرك، وزفير 6 ثواني بالراحة","In through your nose for 4 seconds, out slowly for 6")}</p>`;
  }
  return `<section class="card pz-stage">${seg}${core}
    <div class="pz-act"><button class="btn primary" data-act="pz-next">${L("هديت، كمّل","I'm calmer, continue")}</button>${tasbih ? "" : `<button class="btn ghost sm" data-act="pz-next">${L("تخطّي","Skip")}</button>`}</div></section>`;
}

function pauseOptions(){
  const s = S(), k = todayKey(), u = urgeOf(k), r = rng(+k.replace(/-/g, "") * 7 + u.ok + u.gave), opts = [];
  opts.push({k:"quran", t:L("اقرأ صفحة من المصحف","Read one page of the mushaf"), d:L(`صفحة ${s.readingPage}، من عند علامة الختمة`, `Page ${s.readingPage}, from your khatma bookmark`)});
  const tr = state.pz && state.pz.trig, c = overdueContacts()[0];
  if (tr === "stress") opts.unshift({k:"karb", t:L("دعاء الكرب، واتوضّى","The dua for distress, then wudu"), d:L("«لا إله إلا الله العظيم الحليم…» والمية بتهدّي","Words of the Prophet ﷺ for hard moments, and the water calms you")});
  if (tr === "tired") opts.unshift({k:"move", t:L("ارتاح 20 دقيقة من غير موبايل","Rest 20 minutes without the phone"), d:L("التعب علاجه راحة، مش شاشة","Tiredness needs rest, not a screen")});
  if (tr === "lonely" && !c) opts.unshift({k:"move", t:L("كلّم حد من أهلك أو صاحب","Call a relative or a friend"), d:L("صوت حد بتحبه أحسن من أي فيد","A voice you love beats any feed")});
  if (tr === "lonely" && c) opts.unshift({k:"contact", id:c.id, t:L(`كلّم ${c.name}`, `Call ${c.name}`), d:sinceText(c)});
  opts.splice(tr === "bored" ? 0 : opts.length, 0, {k:"quick", t:L("عندي 5 دقايق","I have 5 minutes"), d:L("حاجة واحدة مفيدة على قد وقتك","One useful thing that fits your time")});
  if (!isNight()) opts.push({k:"feed", t:L("الفيد الصحي","The healthy feed"), d:L("10 كروت بتقلّبها زي الريلز، وبعدين بيخلص","10 cards you swipe like reels, and then it ends")});
  if (c && tr !== "lonely") opts.push({k:"contact", id:c.id, t:L(`كلّم ${c.name}`, `Call ${c.name}`), d:sinceText(c)});
  else { const morning = new Date().getHours() < 12; opts.push({k:"adhkar", t: morning ? L("أذكار الصباح","Morning adhkar") : L("أذكار المساء","Evening adhkar"), d:L("من حصن المسلم، 5 دقايق","From Hisn al-Muslim, about 5 minutes")}); }
  const m = pickR(r, PZ_MOVES); opts.push({k:"move", t:L(m[0], m[1]), d:L("حاجة بسيطة في الحقيقة، بعيد عن الشاشة","Something small and real, away from the screen")});
  return opts.slice(0, 5);
}
function pauseChoices(){
  const tr = state.pz && state.pz.trig;
  return `<section class="card c12"><div class="pz-trig"><span class="lbl">${L("إيه اللي جابك هنا دلوقتي؟","What brought you here right now?")}</span>${TRIGGERS.map(t => `<button class="${tr === t[0] ? "on" : ""}" data-act="pz-trig" data-t="${t[0]}" aria-pressed="${tr === t[0]}">${L(t[1], t[2])}</button>`).join("")}</div>
    ${tr ? `<p class="pz-tip muted">${L(TRIG_TIP[tr][0], TRIG_TIP[tr][1])}</p>` : ""}
    <h2>${L("اختار حاجة واحدة بدل السكرول","Pick one thing instead of scrolling")}</h2>
    <div class="pz-opts">${pauseOptions().map((o, i) => `<button class="pz-opt${i === 0 ? " first" : ""}" data-act="pz-do" data-k="${o.k}" ${o.id?`data-id="${esc(o.id)}"`:""} ${o.k==="move"?`data-t="${esc(o.t)}"`:""}><b>${esc(o.t)}</b><span>${esc(o.d)}</span></button>`).join("")}</div>
    <div style="margin-top:12px;text-align:center"><button class="btn sm ghost" data-act="pz-gave">${L("لأ، هفتح السوشيال برضه","No, I'll open social media anyway")}</button></div></section>`;
}
function pauseDone(pz){
  const u = urgeOf(todayKey());
  if (pz.did === "gave") return `<section class="card pz-card"><div class="pz-big">${L("ماشي، مفيش مشكلة","Okay, no problem")}</div>
    <p class="muted" style="margin:0;max-width:420px">${L("بس حط لنفسك حد: 10 دقايق بالظبط، وبعدها ارجع هنا. ولما تقاوم المرة الجاية هتتحسب.","Just set yourself a limit: 10 minutes exactly, then come back here. Next time you turn it around, it counts.")}</p>
    <div class="row" style="justify-content:center"><a class="btn" href="#today">${L("ارجع لليوم","Back to today")}</a></div></section>`;
  const c = pz.did === "contact" ? state.contacts[pz.id] : null, talked = c && c.last === todayKey();
  return `<section class="card pz-card"><div class="pz-big">${L("ما شاء الله، اخترت الأحسن ✓","Masha'Allah, you chose better ✓")}</div>
    ${pz.did === "move" ? `<div class="fc-big">${esc(pz.t)}</div><p class="muted" style="margin:0">${L("يلا دلوقتي، والموبايل يستنى.","Go now, the phone can wait.")}</p>` : ""}
    ${c ? `<p class="muted" style="margin:0">${L(`كلّم ${esc(c.name)} دلوقتي، ولما تخلّص سجّل إنكم اتكلمتوا.`, `Call ${esc(c.name)} now, and log it when you're done.`)}</p>${talked ? `<span class="chip good">${L("اتسجّل ✓","Logged ✓")}</span>` : `<button class="btn primary" data-act="contact-done" data-id="${esc(pz.id)}">${L("اتكلمنا ✓","We talked ✓")}</button>`}` : ""}
    <div class="muted small">${L(`قاومت ${timesWord(u.ok)} النهارده`, `You turned it around ${timesWord(u.ok)} today`)}</div>
    <div class="row" style="justify-content:center"><a class="btn" href="#today">${L("ارجع لليوم","Back to today")}</a></div></section>`;
}
function pauseStats(){
  const days = lastNDays(7), t = todayKey(), u = urgeOf(t), ok = days.map(k => urgeOf(k).ok), week = ok.reduce((a,b) => a+b, 0);
  const st = cleanStreak(), fr = (state.days[t] || {}).feed || 0, top = Math.max(1, ...ok), ins = urgeInsight();
  return `<section class="card pz-stat"><h2>${L("متابعتك","Your progress")}</h2>
    <div class="pz-nums">
      <div><b>${u.ok}</b><span>${L("قاومت النهارده","turned around")}</span></div>
      <div><b>${week}</b><span>${L("الأسبوع ده","this week")}</span></div>
      <div><b>${st}</b><span>${L("أيام ورا بعض","days in a row")}</span></div>
    </div>
    <div class="pz-week" aria-hidden="true">${days.map((k, i) => `<i class="${ok[i] ? "on" : ""}" style="--h:${Math.round(ok[i] / top * 100)}%"></i>`).join("")}</div>
    <p class="small muted" style="margin:8px 0 0">${L(`فتحت السوشيال ${u.gave} مرة النهارده · جولات الفيد ${fr} من ${feedRoundsToday()}`, `Opened social ${u.gave} time(s) today · feed rounds ${fr} of ${feedRoundsToday()}`)}</p>
    <p class="small muted" style="margin:6px 0 0">${feedPlanText()}</p>
    ${ins ? `<p class="small" style="margin:8px 0 0"><b>${L("ملاحظة:","Pattern:")}</b> ${esc(ins)}</p>` : ""}</section>`;
}

/* the feed: ten cards from your own deen and life, then it ends on purpose */
function buildDeck(){
  const k = todayKey(), id = Date.now(), r = rng(id), s = S(), used = new Set();
  const ayah = () => { const fav = s.favAyahs || [];
    for (let i = 0; i < 30; i++){ const ref = fav.length && r() < .3 ? pickR(r, fav) : pickR(r, FEED_AYAHS), key = ref[0]+":"+ref[1]; if (used.has(key)) continue; used.add(key); return {type:"ayah", s:ref[0], a:ref[1], b:ref[2] || ref[1]}; } return null; };
  const hifz = () => { const list = Object.entries(s.hifz || {}).filter(([n,v]) => +v > 0); if (!list.length) return null; const [n, v] = pickR(r, list); return {type:"hifz", s:+n, a:1 + Math.floor(r() * Math.min(+v, AYAHS[n-1]))}; };
  const pool = DATA.adhkar.cats.filter(c => FEED_DHIKR_CATS.includes(c.c)).flatMap(c => c.i.filter(it => it.t.length <= 300).map(it => ({c:c.c, t:it.t})));
  const hpool = DATA.hadith ? DATA.hadith.h.filter(x => x[2].length <= 300) : [];
  const hadith = () => { for (let i = 0; i < 30 && hpool.length; i++){ const x = pickR(r, hpool); if (used.has("h" + x[0])) continue; used.add("h" + x[0]); return {type:"hadith", n:x[0], c:x[1], t:x[2], ref:x[3]}; } return null; };
  const video = () => { if (!navigator.onLine) return null; const {mine, base} = videoPool(), seen = new Set(s.vSeen || []);
    const fm = mine.filter(x => !seen.has(x.v)), fb = base.filter(x => !seen.has(x.v)), all = mine.concat(base); if (!all.length) return null;
    const x = fm.length && (r() < .5 || !fb.length) ? pickR(r, fm) : fb.length ? pickR(r, fb) : pickR(r, all); return {type:"video", v:x.v, t:x.t, ch:x.ch}; };
  const dhikr = () => { for (let i = 0; i < 30; i++){ const d = pickR(r, pool); if (!d || used.has(d.t)) continue; used.add(d.t); return {type:"dhikr", c:d.c, t:d.t}; } return null; };
  const personal = shuffleR(r, [].concat(
    (s.myDuas || []).filter(d => !d.ans).map(d => ({type:"dua", t:d.t, who:d.who||""})),
    overdueContacts().slice(0, 2).map(c => ({type:"contact", id:c.id})),
    coursesArr().filter(c => (c.status || "active") === "active").map(c => ({type:"course", id:c.id})),
    ygoalsArr().filter(g => +g.year === +k.slice(0,4)).map(g => ({type:"goal", id:g.id}))));
  const plan = ["ayah","hadith","video","personal","dhikr","grat","ayah","hifz","personal","stat"];
  const cards = plan.map(p => p === "ayah" ? ayah() : p === "dhikr" ? dhikr() || ayah() : p === "hadith" ? hadith() || dhikr() || ayah() : p === "video" ? video() || dhikr() || ayah() : p === "hifz" ? hifz() || ayah() : p === "personal" ? personal.shift() || dhikr() || ayah() : {type:p}).filter(Boolean).slice(0, FEED_SIZE);
  if (!s.feedStart) saveSettings({feedStart: k});
  const fromPause = !!state.feedFromPause; state.feedFromPause = false;
  return {id, day:k, cards, logged:false, fromPause, trig: fromPause ? state.feedTrig || null : null};
}
function tafsirBlock(c, i){
  if (!c.tf) return `<button class="btn sm" data-act="feed-tafsir" data-i="${i}">${L("التفسير الميسر","Tafsir (al-Muyassar)")}</button>`;
  if (!DATA.tafsir) return `<div class="fc-tafsir muted">${DATA.err.tafsir ? L("تعذّر تحميل التفسير.","Couldn't load the tafsir.") : L("جارٍ تحميل التفسير…","Loading the tafsir…")}</div>`;
  const b = c.b || c.a, t = DATA.tafsir.t[c.s-1].slice(c.a-1, b).map((x, j) => (b > c.a ? `(${toArDigits(c.a + j)}) ` : "") + esc(x)).join(" ");
  return `<div class="fc-tafsir" dir="rtl"><b>${L("التفسير الميسر","Al-Muyassar")}:</b> ${t}</div>`;
}
const shareBtn = i => `<button class="btn sm" data-act="feed-share" data-i="${i}">${L("ابعتها ↗","Send it ↗")}</button>`;
function feedCard(c, i, n){
  const Q = DATA.quran.s, num = `<div class="fc-n">${L(`${toArDigits(i+1)} من ${toArDigits(n)}`, `${i+1} / ${n}`)}</div>`, swipe = i === 0 ? `<div class="fc-swipe">${L("اسحب لفوق ↑","Swipe up ↑")}</div>` : "";
  const kind = (ar, en) => `<div class="fc-kind">${L(ar, en)}</div>`;
  let cls = "", body = "";
  if (c.type === "ayah"){
    const t = Q[c.s-1].a.slice(c.a-1, c.b).map((x, j) => `${esc(x)} <span class="aya-n">﴿${toArDigits(c.a + j)}﴾</span>`).join(" ");
    const saved = (S().favAyahs || []).some(f => f[0] === c.s && f[1] === c.a);
    cls = "fc-paper"; body = kind("آية","Ayah") + `<div class="fc-ar" dir="rtl">${t}</div><div class="fc-ref">${L(`سورة ${SURAH_AR[c.s-1]} · ${toArDigits(c.a)}${c.b > c.a ? "–" + toArDigits(c.b) : ""}`, `${SURAH_TR[c.s-1]} ${c.s}:${c.a}${c.b > c.a ? "–" + c.b : ""}`)}</div>
      <div class="fc-acts"><button class="btn sm" data-act="q-go" data-s="${c.s}" data-a="${c.a}">${L("افتحها في المصحف","Open in the mushaf")}</button><button class="btn sm ${saved ? "primary" : ""}" data-act="feed-fav" data-s="${c.s}" data-a="${c.a}">${saved ? L("⭐ محفوظة","⭐ Saved") : L("⭐ احفظها","⭐ Save")}</button>${shareBtn(i)}${c.tf ? "" : tafsirBlock(c, i)}</div>${c.tf ? tafsirBlock(c, i) : ""}`;
  } else if (c.type === "hifz"){
    cls = "fc-paper"; body = kind("راجع من حفظك","Revise your hifz") + `<div class="fc-big">${L(`سورة ${SURAH_AR[c.s-1]}، الآية ${toArDigits(c.a)}`, `${SURAH_TR[c.s-1]}, ayah ${c.a}`)}</div><div class="muted small">${L("سمّعها من حفظك الأول، وبعدين اكشفها وشوف.","Recite it from memory first, then reveal it and check.")}</div>
      <div class="fc-ar ${c.shown ? "" : "fc-hide"}" dir="rtl">${esc(Q[c.s-1].a[c.a-1])} <span class="aya-n">﴿${toArDigits(c.a)}﴾</span></div>
      ${c.shown ? (c.tf ? tafsirBlock(c, i) : `<div class="fc-acts">${tafsirBlock(c, i)}</div>`) : `<div class="fc-acts"><button class="btn sm primary" data-act="feed-reveal" data-i="${i}">${L("اكشف الآية","Reveal the ayah")}</button></div>`}`;
  } else if (c.type === "hadith"){
    cls = "fc-calm"; body = kind("حديث","Hadith") + `<div class="fc-hadith" dir="rtl">${esc(c.t.replace(/^وعن /, "عن "))}</div><div class="fc-ref">${L(`رياض الصالحين (${toArDigits(c.n)}) · ${c.ref}`, `Riyad as-Salihin ${c.n} · ${c.ref}`)}</div><div class="fc-acts">${shareBtn(i)}</div>`;
  } else if (c.type === "video"){
    const ch = c.ch ? L(VID_CH[c.ch][0], VID_CH[c.ch][1]) : L("من مقاطعك","From your clips"), yt = `https://www.youtube.com/shorts/${c.v}`;
    const player = !APP_MODE ? `<a class="btn primary" href="${yt}" target="_blank" rel="noopener">${L("شغّل على يوتيوب","Play on YouTube")}</a>`
      : c.play ? `<div class="fc-vid" data-i="${i}"><iframe src="https://www.youtube-nocookie.com/embed/${c.v}?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="${esc(c.t || "YouTube")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`
      : `<button class="fc-vid fc-poster" data-act="feed-play" data-i="${i}" aria-label="${L("شغّل المقطع","Play the clip")}"><img src="https://i.ytimg.com/vi/${c.v}/hqdefault.jpg" alt="" loading="lazy"><span class="fc-play">▶</span></button>`;
    body = kind("مقطع","Clip") + player + `<div class="fc-big" style="font-size:18px">${esc(c.t || L("مقطع","Clip"))}</div><div class="fc-ref">${esc(ch)}</div><a class="small muted" href="#deen-courses">${L("إدارة المقاطع","Manage clips")}</a>`;
  } else if (c.type === "dhikr"){
    cls = "fc-calm"; body = kind("ذكر","Dhikr") + `<div class="fc-ar fc-dhikr" dir="rtl">${esc(c.t)}</div><div class="fc-ref">${L(`حصن المسلم · ${c.c}`, `Hisn al-Muslim · ${c.c}`)}</div><div class="fc-acts">${shareBtn(i)}</div>`;
  } else if (c.type === "dua"){
    cls = "fc-calm"; body = kind("من أدعيتك","From your duas") + `<div class="fc-ar" dir="rtl" style="white-space:pre-wrap">${esc(c.t)}</div>${c.who ? `<div class="fc-ref">${esc(c.who)}</div>` : ""}<div class="muted small" style="text-align:center">${L("ادعي بيها دلوقتي، الدعاء عبادة.","Make this dua now. Dua is worship.")}</div><div class="fc-acts">${shareBtn(i)}</div>`;
  } else if (c.type === "contact"){
    const p = state.contacts[c.id]; if (!p) return feedCard({type:"grat"}, i, n);
    const cd = contactDue(p), done = p.last === todayKey();
    body = kind("صلة","Keep in touch") + `<div class="fc-big">${done ? L(`اتكلمت مع ${esc(p.name)} النهارده ✓`, `You talked to ${esc(p.name)} today ✓`) : L(`${esc(p.name)}: ${esc(sinceText(Object.assign({cd}, p)))}`, `${esc(p.name)}: ${esc(sinceText(Object.assign({cd}, p)))}`)}</div>
      ${done ? "" : `<div class="muted small">${L("رسالة صغيرة أو مكالمة دقيقتين بتفرق.","A short message or a two-minute call makes a difference.")}</div><div class="fc-acts"><button class="btn sm primary" data-act="contact-done" data-id="${esc(c.id)}">${L("كلمته ✓","Talked ✓")}</button></div>`}`;
  } else if (c.type === "course"){
    const co = state.courses[c.id]; if (!co) return feedCard({type:"grat"}, i, n);
    const tot = +co.total || 0, done = +co.done || 0, url = safeUrl(co.url);
    body = kind("كمّل اللي بدأته","Keep going") + `<div class="fc-big">${esc(co.title)}</div><div class="muted">${tot ? L(`خلصت ${done} من ${tot} درس`, `${done} of ${tot} lessons done`) : L(`خلصت ${done} درس`, `${done} lessons done`)}</div>
      ${tot ? `<div class="bar" style="width:100%"><i style="width:${Math.min(100, pct(done, tot))}%"></i></div>` : ""}
      <div class="fc-acts">${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${L("افتح الدرس","Open the lesson")}</a>` : ""}<button class="btn sm primary" data-act="course-lesson" data-id="${esc(c.id)}">${L("خلصت درس ✓","Finished a lesson ✓")}</button></div>`;
  } else if (c.type === "goal"){
    const g = state.ygoals[c.id]; if (!g) return feedCard({type:"grat"}, i, n);
    const v = goalValue(g), tg = +g.target || 1;
    body = kind(`هدفك في ${g.year}`, `Your goal for ${g.year}`) + `<div class="fc-big">${esc(g.title)}</div><div class="bar gold" style="width:100%"><i style="width:${Math.min(100, pct(v, tg))}%"></i></div><div class="muted">${L(`${nf(v)} من ${nf(tg)}`, `${nf(v)} of ${nf(tg)}`)}</div>
      <div class="muted small">${L("خطوة صغيرة النهارده أحسن من ساعة سكرول.","One small step today beats an hour of scrolling.")}</div>`;
  } else if (c.type === "grat"){
    const list = (state.days[todayKey()] || {}).grat || [];
    body = kind("امتنان","Gratitude") + `<div class="fc-big">${L("اكتب حاجة واحدة حلوة في يومك، أو نعمة ممتن لها.","Write one good thing about your day, or a blessing you're grateful for.")}</div>
      <form class="inline" data-form="grat-add" style="width:100%"><input type="text" id="grat-in" name="t" maxlength="300" required placeholder="${L("الحمد لله على…","Alhamdulillah for…")}" aria-label="${L("نعمة ممتن لها","Something you're grateful for")}" style="flex:1 1 180px"><button class="btn primary">${L("سجّل","Save")}</button></form>
      ${list.length ? `<div class="list" style="width:100%">${list.map(x => `<div class="item"><div class="t">${esc(x)}</div></div>`).join("")}</div>` : ""}`;
  } else if (c.type === "stat"){
    const days = lastNDays(7), week = days.reduce((a,k) => a + urgeOf(k).ok, 0), pages = days.reduce((a,k) => a + quranOf(k).read, 0), ps = prayerStreak();
    body = kind("إنجازك","Your wins") + `<div class="fc-stats">
      <div><b>${week}</b><span>${L("مرة قاومت فيها السكرول الأسبوع ده","times you turned the urge around this week")}</span></div>
      <div><b>${pages}</b><span>${L("صفحة قريتها الأسبوع ده","pages of Quran read this week")}</span></div>
      ${ps ? `<div><b>${ps}</b><span>${L("يوم ورا بعض صليت فيهم الخمس","days in a row with all five prayers")}</span></div>` : ""}</div>`;
  }
  return `<section class="fcard ${cls}">${num}${body}${swipe}</section>`;
}
function feedEnd(){
  const fr = (state.days[todayKey()] || {}).feed || 0, more = fr < feedRoundsToday();
  return `<section class="fcard fc-end"><div class="pz-big">${L("كده كفاية","That's enough")}</div>
    <p style="margin:0;max-width:380px">${L("الفيد ده بيخلص عن قصد. قوم دلوقتي اعمل حاجة في حياتك الحقيقية.","This feed ends on purpose. Now get up and do something in your real life.")}</p>
    <div class="fc-acts"><a class="btn" href="#today">${L("ارجع لليوم","Back to today")}</a>${more && state.feedDeck && state.feedDeck.logged ? `<button class="btn ghost" data-act="feed-more">${L(`جولة كمان (${fr} من ${feedRoundsToday()})`, `One more round (${fr} of ${feedRoundsToday()})`)}</button>` : ""}</div>
    <div class="small" style="opacity:.9;max-width:400px">${feedPlanText()}</div>
    <div class="small" style="opacity:.75;max-width:400px">${L("المصادر: مصحف المدينة (tanzil.net)، التفسير الميسر (مجمع الملك فهد)، رياض الصالحين للنووي (sunnah.com)، حصن المسلم.","Sources: Madinah mushaf text (tanzil.net), al-Muyassar (King Fahd Complex), Riyad as-Salihin by al-Nawawi (sunnah.com), Hisn al-Muslim.")}</div>
    ${!more ? `<div class="small" style="opacity:.85">${L("خلصت جولات النهارده. الفيد يرجع بكرة إن شاء الله.","That's all of today's rounds. The feed is back tomorrow.")}</div>` : ""}</section>`;
}
function videosSection(){
  const s = S(), mine = s.videos || [], seen = new Set(s.vSeen || []);
  return `<section class="card c12"><h2>${L("مقاطع الفيد الصحي","Clips in the healthy feed")} <span class="right muted">${L("مقطع واحد في كل جولة، ومحتاج نت","one clip per round, needs internet")}</span></h2>
    <div class="item"><div class="t"><b>${L("مقاطع الشيخ أمجد سمير القصيرة","Sheikh Amgad Samir's short clips")}</b><div class="small muted">${L(`${AMGAD_SHORTS.length} مقطع من قناتيه على يوتيوب · شفت منهم ${AMGAD_SHORTS.filter(x => seen.has(x[0])).length}`, `${AMGAD_SHORTS.length} clips from his two YouTube channels · ${AMGAD_SHORTS.filter(x => seen.has(x[0])).length} watched`)}</div></div>
      <button class="btn sm ${s.videosOff ? "" : "primary"}" data-act="vid-base">${s.videosOff ? L("مقفولة، شغّلها","Off, turn on") : L("شغّالة ✓","On ✓")}</button></div>
    <form class="inline" data-form="vid-add" style="margin:10px 0"><input type="url" id="vid-url" name="url" required dir="ltr" placeholder="https://youtube.com/shorts/…" aria-label="${L("لينك المقطع","Clip link")}" style="flex:2 1 220px"><input type="text" id="vid-title" name="t" maxlength="120" placeholder="${L("العنوان (اختياري)","Title (optional)")}" aria-label="${L("عنوان المقطع","Clip title")}" style="flex:1 1 140px"><button class="btn primary">${L("أضف مقطع","Add clip")}</button></form>
    <div class="list">${mine.slice().reverse().map(x => { const armed = state.armed === "vid/" + x.v; return `<div class="item"><div class="t">${esc(x.t || L("مقطع","Clip"))} <a class="small muted" href="https://www.youtube.com/watch?v=${x.v}" target="_blank" rel="noopener" dir="ltr">${x.v}</a></div><button class="btn sm ${armed ? "danger" : "ghost"}" data-act="vid-del" data-v="${x.v}" aria-label="${L("حذف","Delete")}">${armed ? L("حذف؟","Delete?") : "×"}</button></div>`; }).join("") || `<div class="empty">${L("الصق لينك أي مقطع من يوتيوب عايز تشوفه في الفيد.","Paste a link to any YouTube clip you want in the feed.")}</div>`}</div></section>`;
}
function viewFeed(){
  need("quran"); need("adhkar"); need("hadith");
  if (!DATA.quran || !DATA.adhkar || (!DATA.hadith && !DATA.err.hadith)){ const bad = DATA.err.quran ? "quran" : DATA.err.adhkar ? "adhkar" : null; return bad ? loadingCard(bad) : `<div class="card"><div class="empty">${L("بنجهّز الكروت…","Getting the cards ready…")}</div></div>`; }
  const fr = (state.days[todayKey()] || {}).feed || 0;
  if (!state.feedDeck && isNight()) return `<div class="feed"><section class="fcard fc-end"><div class="pz-big">${L("الفيد نايم","The feed is asleep")}</div>
    <p style="margin:0;max-width:380px">${L("الفيد مقفول من وقت النوم لحد الفجر. اقرأ أذكار النوم وحط الموبايل بعيد.","The feed is closed from bedtime until Fajr. Read the adhkar before sleep and put the phone away.")}</p>
    <div class="fc-acts"><button class="btn" data-act="open-adhkar" data-n="أذكار النوم">${L("أذكار النوم","Adhkar before sleep")}</button><a class="btn ghost" href="#today">${L("ارجع لليوم","Back to today")}</a></div></section></div>`;
  if (!state.feedDeck && fr >= feedRoundsToday()) return `<div class="feed"><section class="fcard fc-end"><div class="pz-big">${L("خلصت جولات النهارده","Today's rounds are done")}</div>
    <p style="margin:0;max-width:380px">${L(`شفت ${feedRoundsToday()} جولات النهارده. الفيد يرجع بكرة إن شاء الله.`, `You've seen ${feedRoundsToday()} rounds today. The feed is back tomorrow.`)}</p>
    <div class="fc-acts"><a class="btn" href="#pause">${L("دقيقة هدوء","One calm minute")}</a><a class="btn" href="#today">${L("ارجع لليوم","Back to today")}</a></div></section></div>`;
  if (!state.feedDeck) state.feedDeck = buildDeck();
  const d = state.feedDeck;
  return `<div class="feed" id="feed" data-deck="${d.id}">${d.cards.map((c, i) => feedCard(c, i, d.cards.length)).join("")}${feedEnd()}</div>`;
}
function feedScrolled(f){
  const d = state.feedDeck; if (!d || d.logged || f.dataset.deck !== String(d.id)) return;
  if (f.scrollTop + f.clientHeight < f.scrollHeight - 40) return;
  d.logged = true;
  const k = todayKey(), day = getDay(k); day.feed = (day.feed || 0) + 1;
  if (d.fromPause){ day.urge = Object.assign({ok:0, gave:0}, day.urge || {}); day.urge.ok++; day.urge.log = (day.urge.log||[]).concat([[new Date().getHours(), d.trig||null, "ok"]]).slice(-60); }
  saveDay(k, day);
}
setInterval(() => {
  const pz = state.pz; if (state.view !== "pause" || !pz || pz.step !== "breathe" || pz.mode !== "breath") return;
  const el = (Date.now() - pz.t0) / 1000;
  if (el >= PZ_SECONDS){ pz.step = "choose"; render(); return; }
  const a = document.getElementById("pz-left"), b = document.getElementById("pz-phase"), d = document.getElementById("pz-dial");
  if (d) d.style.setProperty("--p", Math.min(100, Math.round(el / PZ_SECONDS * 100)));
  if (a) a.innerHTML = Math.max(0, Math.ceil(PZ_SECONDS - el)) + `<span>${L("ثانية","s")}</span>`;
  if (b) b.textContent = el % 10 < 4 ? L("شهيق","Breathe in") : L("زفير","Breathe out");
}, 250);

/* ---------- more against scrolling: triggers, reasons, screen time, morning/night, "I have 5 minutes", streak, badges, sharing ---------- */
const TRIGGERS = [["bored","ملل","Bored"],["stress","توتر أو ضيق","Stressed"],["tired","تعب","Tired"],["lonely","وحدة","Lonely"],["habit","عادة من غير سبب","Just habit"]];
const trigL = id => { const t = TRIGGERS.find(x => x[0] === id); return t ? L(t[1], t[2]) : ""; };
const TRIG_TIP = {bored:["جهّز «عندي 5 دقايق» للأوقات دي.","Keep \"I have 5 minutes\" ready for those times."], stress:["جرّب دعاء الكرب والوضوء قبل ما تمسك الموبايل.","Try the dua for distress and wudu before you pick up the phone."], tired:["التعب علاجه نوم أو راحة، مش شاشة.","Tiredness needs sleep or rest, not a screen."], lonely:["كلّم حد بدل ما تسكرول.","Call someone instead of scrolling."], habit:["حط الموبايل بعيد عنك في الوقت ده.","Put the phone out of reach at that time."]};
const BUCKETS = [[5,12,"الصبح","in the morning"],[12,15,"وقت الضهر","around midday"],[15,18,"بعد العصر","in the afternoon"],[18,22,"بليل","in the evening"],[22,29,"آخر الليل","late at night"]];
const bucketOf = h => { const x = h < 5 ? h + 24 : h; return BUCKETS.findIndex(b => x >= b[0] && x < b[1]); };
function urgeInsight(){
  const tc = {}, bc = {}; let n = 0;
  for (const k of lastNDays(14)) for (const [h, tr] of (urgeOf(k).log || [])){ n++; if (tr) tc[tr] = (tc[tr] || 0) + 1; const b = bucketOf(h); if (b >= 0) bc[b] = (bc[b] || 0) + 1; }
  if (n < 3) return null;
  const tt = Object.entries(tc).sort((a,b) => b[1]-a[1])[0], tb = Object.entries(bc).sort((a,b) => b[1]-a[1])[0], B = BUCKETS[+tb[0]];
  return L(`آخر أسبوعين: أغلب رغبتك في السكرول بتيجي ${B[2]}${tt ? `، وأكتر سبب «${trigL(tt[0])}» (${timesWord(tt[1])})` : ""}.${tt ? " " + TRIG_TIP[tt[0]][0] : ""}`,
    `Last two weeks: the urge to scroll comes mostly ${B[3]}${tt ? `, and the top reason is "${trigL(tt[0])}" (${timesWord(tt[1])})` : ""}.${tt ? " " + TRIG_TIP[tt[0]][1] : ""}`);
}

/* streak and badges */
const dayClean = k => { const d = state.days[k] || {}, u = urgeOf(k); return !u.gave && ((u.ok || 0) + (d.feed || 0) + (d.quick || 0)) > 0; };
function cleanStreak(){ let k = todayKey(); if (!dayClean(k)) k = addDays(k, -1); let n = 0; while (dayClean(k) && n < 3000){ n++; k = addDays(k, -1); } return n; }
function bestStreak(){ const ks = Object.keys(state.days).sort(); let best = 0, run = 0, prev = null; for (const k of ks){ if (dayClean(k)){ run = prev && diffDays(prev, k) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; } else { run = 0; prev = null; } } return Math.max(best, cleanStreak()); }
const totalOk = () => Object.keys(state.days).reduce((a, k) => a + urgeOf(k).ok, 0);
const BADGES = [
  ["s3","3 أيام ورا بعض","3 days in a row", x => x.best >= 3], ["s7","أسبوع كامل","A full week", x => x.best >= 7], ["s14","أسبوعين","Two weeks", x => x.best >= 14],
  ["s30","شهر كامل","A full month", x => x.best >= 30], ["s40","40 يوم: عادة جديدة","40 days: a new habit", x => x.best >= 40],
  ["r10","قاومت 10 مرات","Turned it around 10 times", x => x.ok >= 10], ["r50","قاومت 50 مرة","50 times", x => x.ok >= 50], ["r100","قاومت 100 مرة","100 times", x => x.ok >= 100],
  ["sc","يوم تحت هدف الشاشة","A day under your screen goal", x => x.under], ["kh","خلصت 7 جولات «عندي 5 دقايق»","7 \"5 minutes\" tasks done", x => x.quick >= 7]];
function badgeStats(){ const g = screenGoal(); return {best: bestStreak(), ok: totalOk(), under: !!g && Object.values(state.days).some(d => d.screen != null && d.screen <= g), quick: Object.values(state.days).reduce((a, d) => a + (d.quick || 0), 0)}; }
function badgesBody(x){
  const st = cleanStreak();
  return `
    <div class="metrics" style="margin-bottom:12px"><div class="metric"><span class="l">${L("أيام ابتعدت فيها عن السكرول ورا بعض","Days in a row you stepped away from scrolling")}</span><span class="num"><b style="font-size:26px">${st}</b></span></div>
      <div class="metric"><span class="l">${L("أطول سلسلة","Longest streak")}</span><span class="num"><b style="font-size:26px">${x.best}</b></span></div></div>
    <div class="badges">${BADGES.map(b => `<span class="badge ${b[3](x) ? "" : "off"}">${b[3](x) ? "★" : "☆"} ${L(b[1], b[2])}</span>`).join("")}</div>
    <p class="small muted" style="margin:10px 0 0">${L("اليوم بيتحسب لو قاومت أو خلصت جولة فيد أو «عندي 5 دقايق»، ومافتحتش السوشيال.","A day counts when you turned the urge around, finished a feed round or a \"5 minutes\" task, and didn't open social media.")}</p>`;
}

function badgesCard(){
  const x = badgeStats(), got = BADGES.filter(b => b[3](x)).length;
  return `<section class="card c12"><h2>${L("السلسلة والأوسمة","Streak and badges")} <span class="right muted">${L(`${got} من ${BADGES.length}`, `${got} of ${BADGES.length}`)}</span></h2>${badgesBody(x)}</section>`;
}

/* your reasons */
const whyList = () => S().why || [];
function whyCard(){
  const list = whyList();
  return `<section class="card c12"><h2>${L("ليه عايز أبطّل السكرول؟","Why I want to stop scrolling")} <span class="right muted">${L("هتظهرلك لما تيجي تستسلم","shown to you when you're about to give in")}</span></h2>
    <form class="inline" data-form="why-add" style="margin-bottom:10px"><input type="text" id="why-in" name="t" maxlength="200" required placeholder="${L("عايز أحفظ القرآن وأبقى حاضر مع أهلي","I want to memorize the Quran and be present with my family")}" aria-label="${L("سبب","A reason")}" style="flex:1 1 220px"><button class="btn primary">${L("أضف","Add")}</button></form>
    <div class="list">${list.map(w => { const armed = state.armed === "why/" + w.id; return `<div class="item"><div class="t" style="font-size:16px">${esc(w.t)}</div><button class="btn sm ${armed ? "danger" : "ghost"}" data-act="why-del" data-id="${w.id}" aria-label="${L("حذف","Delete")}">${armed ? L("حذف؟","Delete?") : "×"}</button></div>`; }).join("") || `<div class="empty">${L("اكتب أسبابك بكلامك انت. كلامك بيأثر فيك أكتر من أي كلام تاني.","Write your reasons in your own words. They work on you better than anyone else's.")}</div>`}</div></section>`;
}
function pauseWhy(){
  const list = whyList();
  return `<section class="card pz-card"><div class="pz-big">${L("استنى ثانية، افتكر ليه قررت تبطّل:","Wait a second. Remember why you decided to stop:")}</div>
    ${list.length ? `<div class="why-list">${list.map(w => `<div class="why-item">${esc(w.t)}</div>`).join("")}</div>`
      : `<p class="muted" style="margin:0">${L("لسه ما كتبتش أسبابك. اكتب سبب واحد دلوقتي:","You haven't written your reasons yet. Write one now:")}</p><form class="inline" data-form="why-add" style="width:100%;max-width:440px"><input type="text" id="why-in2" name="t" maxlength="200" required aria-label="${L("سبب","A reason")}" style="flex:1 1 200px"><button class="btn primary">${L("أضف","Add")}</button></form>`}
    <div class="row" style="justify-content:center"><button class="btn primary" data-act="pz-next">${L("عندك حق، هختار حاجة تانية","You're right, I'll pick something else")}</button><button class="btn sm ghost" data-act="pz-gave2">${L("برضه هفتح","Open it anyway")}</button></div></section>`;
}

/* screen time: you log yesterday's total; the goal drops 10% a week down to your final goal */
const SCREEN_FLOOR = 120;
const fmtMins = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? L(`${h} س${r ? ` ${r} د` : ""}`, `${h}h${r ? ` ${r}m` : ""}`) : L(`${r} د`, `${r}m`); };
function screenGoal(){ const s = S(); if (!s.screenBase) return null; const w = s.screenStart ? Math.floor(Math.max(0, diffDays(s.screenStart, todayKey())) / 7) : 0; return Math.max(s.screenFloor || SCREEN_FLOOR, Math.round(s.screenBase * Math.pow(0.9, w) / 5) * 5); }
function screenCard(){
  const s = S(), g = screenGoal(), days = lastNDays(14), vals = days.map(k => (state.days[k] || {}).screen || 0), wk = lastNDays(7).map(k => (state.days[k] || {}).screen).filter(v => v != null);
  const avg = wk.length ? wk.reduce((a,b) => a+b, 0) / wk.length : null, saved = s.screenBase ? wk.reduce((a, v) => a + Math.max(0, s.screenBase - v), 0) : 0;
  const y = addDays(todayKey(), -1), yv = (state.days[y] || {}).screen;
  const form = `<form class="inline" data-form="screen-add" style="margin-bottom:${wk.length ? 10 : 6}px"><select id="sc-day" name="day" aria-label="${L("اليوم","Day")}"><option value="y">${L("امبارح","Yesterday")}</option><option value="t">${L("النهارده لحد دلوقتي","Today so far")}</option></select>
      <input type="number" id="sc-h" name="h" min="0" max="24" placeholder="${L("ساعات","Hours")}" aria-label="${L("ساعات","Hours")}" style="width:84px"><input type="number" id="sc-m" name="m" min="0" max="59" placeholder="${L("دقايق","Minutes")}" aria-label="${L("دقايق","Minutes")}" style="width:84px"><button class="btn primary">${L("سجّل","Log")}</button></form>`;
  const help = `<details class="pz-help"><summary><span class="q" aria-hidden="true">${L("؟","?")}</span>${L("من فين أجيب الرقم؟","Where do I find the number?")}</summary><p class="small muted" style="margin:6px 0 0">${L("من إعدادات موبايلك: Digital Wellbeing على أندرويد، أو Screen Time على الآيفون. الهدف بيقل 10% كل أسبوع لحد هدفك النهائي.","From your phone settings: Digital Wellbeing on Android, or Screen Time on iPhone. The goal drops 10% a week until it reaches your final goal.")}</p></details>`;
  const goalRow = `<div class="row small" style="margin-top:6px"><label class="muted" for="sc-floor">${L("هدفك النهائي","Final goal")}</label><select id="sc-floor" data-change="screen-floor">${[60,90,120,150,180].map(v => `<option value="${v}" ${(s.screenFloor || SCREEN_FLOOR) === v ? "selected" : ""}>${fmtMins(v)}</option>`).join("")}</select><span class="muted">${g ? L(`الهدف الأسبوع ده ${fmtMins(g)} في اليوم`, `This week: ${fmtMins(g)} a day`) : ""}</span></div>`;
  if (!wk.length) return `<section class="card pz-screen"><h2>${L("وقت الشاشة","Screen time")}</h2>
    <p class="small muted" style="margin:0 0 10px">${L("سجّل أول يوم، وبعدها نحسب الهدف الأسبوعي من أول رقم.","Log a first day and we'll set a weekly goal from your first number.")}</p>${form}${goalRow}${help}</section>`;
  return `<section class="card pz-screen"><h2>${L("وقت الشاشة","Screen time")} <span class="right muted">${g ? L(`${fmtMins(g)} في اليوم`, `${fmtMins(g)} a day`) : ""}</span></h2>
    ${form}
    <div class="metrics"><div class="metric"><span class="l">${L("امبارح","Yesterday")}</span><span class="num"><b style="font-size:20px">${yv != null ? fmtMins(yv) : "—"}</b>${yv != null && g ? ` <span class="chip ${yv <= g ? "good" : "warn"}">${yv <= g ? L("تحت الهدف ✓","Under goal ✓") : L("فوق الهدف","Over goal")}</span>` : ""}</span></div>
      <div class="metric"><span class="l">${L("متوسط آخر 7 أيام","7-day average")}</span><span class="num"><b style="font-size:20px">${avg != null ? fmtMins(avg) : "—"}</b></span></div>
      <div class="metric"><span class="l">${L("وفّرت الأسبوع ده","Saved this week")}</span><span class="num"><b style="font-size:20px">${saved ? fmtMins(saved) : "—"}</b></span><span class="small muted">${s.screenBase ? L(`مقارنة بأول يوم (${fmtMins(s.screenBase)})`, `vs your first day (${fmtMins(s.screenBase)})`) : ""}</span></div></div>
    <div style="margin-top:12px">${barChart(vals, {h:70, goal: g, color:"var(--mosque)", labels: days.map((k, i) => i % 2 ? "" : fmtDay(k, {day:"numeric"}))})}</div>
    ${goalRow}${help}</section>`;
}

function sleepMins(){ const [h, m] = (S().sleepAt || "23:00").split(":").map(Number); return h * 60 + m; }
function isNight(now = new Date()){ const fajr = prayerTimes(todayKey()).fajr, mins = now.getHours() * 60 + now.getMinutes(), sl = sleepMins(); return sl < 12 * 60 ? (mins >= sl && now < fajr) : (mins >= sl || now < fajr); }
const nightKey = () => new Date() < prayerTimes(todayKey()).fajr ? addDays(todayKey(), -1) : todayKey();
const isMorning = (now = new Date()) => !isNight(now) && now >= prayerTimes(todayKey()).fajr && now.getHours() < 12;
function morningCard(){
  const k = todayKey(), d = state.days[k] || {}, t = (d.top3 || []).concat([{}, {}, {}]).slice(0, 3), plan = (state.days[addDays(k, -1)] || {}).tomorrow;
  return `<section class="card c12 mn-card"><h2>${L("صباح الخير","Good morning")} <span class="right muted">${L("قبل ما تفتح أي حاجة تانية","before you open anything else")}</span></h2>
    <div class="row" style="margin-bottom:10px"><button class="btn primary" data-act="open-adhkar" data-n="أذكار الصباح والمساء">${L("أذكار الصباح","Morning adhkar")}</button>${plan ? `<span class="small" style="flex:1 1 200px">${L("خطتك من امبارح بليل:","Your plan from last night:")} <b>${esc(plan)}</b></span>` : ""}</div>
    <label class="stack" style="gap:4px;margin-bottom:10px" for="mn-niyya"><span class="lbl">${L("نية اليوم","Today's intention")}</span><input type="text" id="mn-niyya" data-change="day-field" data-f="niyya" maxlength="200" value="${esc(d.niyya || "")}" placeholder="${L("أرضي ربنا في شغلي وأبر والديّ","Please Allah in my work and honour my parents")}"></label>
    <div class="lbl" style="margin-bottom:4px">${L("أهم 3 حاجات النهارده","Today's top 3")}</div>
    <div class="stack" style="gap:6px">${t.map((x, i) => `<div class="row" style="gap:8px;flex-wrap:nowrap"><button class="tick ${x.done ? "on" : ""}" data-act="top3-done" data-i="${i}" aria-pressed="${!!x.done}" aria-label="${L("تم","Done")}">${x.done ? "✓" : ""}</button><input type="text" id="mn-t${i}" data-change="top3" data-i="${i}" maxlength="150" value="${esc(x.t || "")}" placeholder="${[L("أهم حاجة","The most important thing"), L("التانية","The second"), L("التالتة","The third")][i]}" style="flex:1;${x.done ? "text-decoration:line-through;color:var(--ink-3)" : ""}"></div>`).join("")}</div></section>`;
}
function nightCard(){
  const k = nightKey(), d = state.days[k] || {}, fajr = prayerTimes(addDays(k, 1)).fajr, sl = S().sleepAt || "23:00";
  const t3 = ((state.days[addDays(k,1)]||{}).top3||[]).concat([{},{},{}]).slice(0,3);
  return `<section class="card c12 nt-card"><h2>${L("وضع النوم","Sleep mode")} <span class="right">${L("الفيد مقفول لحد الفجر","the feed is closed until Fajr")}</span></h2>
    <p style="margin:0 0 10px">${L("حط الموبايل بعيد عن السرير. السكرول قبل النوم بيسرق نومك والفجر.","Put the phone away from your bed. Scrolling before sleep steals your sleep and Fajr.")}</p>
    <div class="row" style="margin-bottom:10px"><button class="btn primary" data-act="open-adhkar" data-n="أذكار النوم">${L("أذكار النوم","Adhkar before sleep")}</button><span class="small">${L(`حط منبّه للفجر: ${fmtTime(fajr)}`, `Set an alarm for Fajr: ${fmtTime(fajr)}`)}</span></div>
    <label class="stack" style="gap:4px;margin-bottom:10px" for="nt-tom"><span class="lbl">${L("أهم حاجة هتعملها بكرة","The most important thing tomorrow")}</span><input type="text" id="nt-tom" data-change="day-field" data-k="${k}" data-f="tomorrow" maxlength="200" value="${esc(d.tomorrow || "")}" placeholder="${L("أصلي الفجر في المسجد وأخلص التقرير","Pray Fajr in the mosque and finish the report")}"></label>
    <div class="lbl" style="margin-bottom:4px">${L("أهم 3 حاجات بكرة","Tomorrow's top 3")}</div>
    <div class="stack" style="gap:6px;margin-bottom:10px">${t3.map((x,i)=>`<input type="text" id="nt-t${i}" data-change="top3-next" data-i="${i}" maxlength="150" value="${esc(x.t||"")}" placeholder="${[L("أهم حاجة بكرة","The most important thing tomorrow"),L("التانية","The second"),L("التالتة","The third")][i]}">`).join("")}</div>
    <div class="row small"><label for="nt-sleep">${L("وضع النوم بيبدأ الساعة","Sleep mode starts at")}</label><select id="nt-sleep" data-change="sleep-at">${["21:00","21:30","22:00","22:30","23:00","23:30","00:00","00:30","01:00"].map(v => `<option value="${v}" ${v === sl ? "selected" : ""}>${v}</option>`).join("")}</select></div></section>`;
}

/* "I have N minutes": one thing that fits the time you have */
function quickTasks(m){
  const s = S(), hz = Object.entries(s.hifz || {}).filter(([n, v]) => +v > 0), cur = s.hifzCurrent, c = overdueContacts()[0], co = coursesArr().find(x => (x.status || "active") === "active"), duas = (s.myDuas || []).filter(d => !d.ans);
  const canNew = cur && (+(s.hifz || {})[cur] || 0) < AYAHS[cur-1];
  const T = {
    2: [hz.length && "review", duas.length && "dua", "tasbih", "share", "duaGhaib"],
    5: [canNew && "hifzNew", "read2", c && "contact", "adhkar", hz.length && "review"],
    15: [co && "course", "read5", canNew && "hifzNew", "walk", c && "contact"]};
  return (T[m] || T[5]).filter(Boolean);
}
function startQuick(m){
  const s = S(), list = quickTasks(m), r = rng(Date.now());
  const hz = Object.entries(s.hifz || {}).filter(([n, v]) => +v > 0), rv = hz.length ? pickR(r, hz) : null;
  state.quick = {m, list: shuffleR(r, list), i: 0, lvl: 0, cnt: 0, shown: false,
    rev: rv ? {s: +rv[0], a: 1 + Math.floor(r() * Math.min(+rv[1], AYAHS[rv[0]-1]))} : null, dua: (s.myDuas || []).filter(d => !d.ans).length ? pickR(r, (s.myDuas || []).filter(d => !d.ans)) : null};
}
function quickBody(q){
  const s = S(), task = q.list[q.i % q.list.length], Q = DATA.quran && DATA.quran.s;
  const need_q = () => `<div class="empty">${L("جارٍ تحميل نص القرآن…","Loading the Quran text…")}</div>`;
  switch (task){
    case "review": { if (!Q) return need_q(); const {s: sn, a} = q.rev;
      return `<div class="fc-kind">${L("راجع آية من حفظك","Revise an ayah you know")}</div><div class="fc-big">${L(`سورة ${SURAH_AR[sn-1]}، الآية ${toArDigits(a)}`, `${SURAH_TR[sn-1]}, ayah ${a}`)}</div><div class="fc-ar ${q.shown ? "" : "fc-hide"}" dir="rtl">${esc(Q[sn-1].a[a-1])} <span class="aya-n">﴿${toArDigits(a)}﴾</span></div>${q.shown ? "" : `<button class="btn primary" data-act="quick-reveal">${L("اكشف","Reveal")}</button>`}`; }
    case "hifzNew": { if (!Q) return need_q(); const cur = s.hifzCurrent, a = (+(s.hifz || {})[cur] || 0) + 1, words = Q[cur-1].a[a-1].split(/\s+/);
      const shown = words.map((w, i) => q.lvl >= 3 || (q.lvl > 0 && (i % 3) < q.lvl) ? `<span class="qk-w h">${esc(w)}</span>` : `<span class="qk-w">${esc(w)}</span>`).join(" ");
      return `<div class="fc-kind">${L("احفظ آية جديدة","Memorize a new ayah")}</div><div class="fc-big">${L(`سورة ${SURAH_AR[cur-1]}، الآية ${toArDigits(a)} من ${toArDigits(AYAHS[cur-1])}`, `${SURAH_TR[cur-1]}, ayah ${a} of ${AYAHS[cur-1]}`)}</div>
        <div class="fc-ar" dir="rtl">${shown} <span class="aya-n">﴿${toArDigits(a)}﴾</span></div><div class="small muted">${L("اقراها كذا مرة، وبعدين اخفي كلمات وسمّع لحد ما تخفيها كلها.","Read it a few times, then hide words and recite until they're all hidden.")}</div>
        <div class="fc-acts"><button class="btn" data-act="quick-lvl" data-d="1" ${q.lvl >= 3 ? "disabled" : ""}>${L("اخفي أكتر","Hide more")}</button><button class="btn ghost" data-act="quick-lvl" data-d="-9" ${q.lvl ? "" : "disabled"}>${L("اظهر الكل","Show all")}</button><button class="btn primary" data-act="quick-hifz">${L("حفظتها ✓","Memorized ✓")}</button></div>`; }
    case "read2": case "read5": { const n = task === "read2" ? 2 : 5;
      return `<div class="fc-kind">${L("اقرأ من المصحف","Read the mushaf")}</div><div class="fc-big">${L(`${n === 2 ? "صفحتين" : "5 صفحات"} من عند علامة الختمة (صفحة ${s.readingPage})`, `${n} pages from your khatma bookmark (page ${s.readingPage})`)}</div><button class="btn primary" data-act="quick-mushaf">${L("افتح المصحف","Open the mushaf")}</button>`; }
    case "tasbih": { const c = q.cnt, ph = c < 33 ? "سبحان الله" : c < 66 ? "الحمد لله" : "الله أكبر";
      return `<div class="fc-kind">${L("تسبيح","Tasbih")}</div><button class="pz-tap" data-act="quick-tap"><span class="pz-ph" dir="rtl">${ph}</span><b>${c}</b><span class="pz-of">/ 100</span></button>`; }
    case "dua": return `<div class="fc-kind">${L("ادعي من أدعيتك","Make one of your duas")}</div><div class="fc-ar" dir="rtl" style="white-space:pre-wrap">${esc(q.dua ? q.dua.t : "")}</div><div class="small muted">${L("ادعي بيها 3 مرات وانت موقن بالإجابة.","Say it three times, certain of an answer.")}</div>`;
    case "duaGhaib": return `<div class="fc-kind">${L("دعوة بظهر الغيب","A dua for someone, in their absence")}</div><div class="fc-big">${L("اختار حد بتحبه وادعيله دلوقتي من غير ما يعرف. والملك بيقولك: ولك بمثل.","Pick someone you love and make dua for them now, without them knowing. The angel says: and for you the same.")}</div>`;
    case "share": return `<div class="fc-kind">${L("ابعت خير","Send something good")}</div><div class="fc-big">${L("ابعت آية أو حديث لحد من أهلك أو صحابك.","Send an ayah or a hadith to someone in your family or a friend.")}</div><a class="btn primary" href="#feed">${L("اختار من الفيد الصحي","Pick one from the healthy feed")}</a>`;
    case "contact": { const c = overdueContacts()[0]; if (!c) return `<div class="fc-big">${L("كل الناس متواصل معاهم ✓","You're in touch with everyone ✓")}</div>`;
      return `<div class="fc-kind">${L("صلة","Keep in touch")}</div><div class="fc-big">${L(`كلّم ${esc(c.name)}`, `Call ${esc(c.name)}`)}</div><div class="muted">${esc(sinceText(c))}</div><button class="btn primary" data-act="contact-done" data-id="${esc(c.id)}">${L("كلمته ✓","Talked ✓")}</button>`; }
    case "adhkar": { const m = new Date().getHours() < 12; return `<div class="fc-kind">${L("أذكار","Adhkar")}</div><div class="fc-big">${m ? L("أذكار الصباح","Morning adhkar") : L("أذكار المساء","Evening adhkar")}</div><button class="btn primary" data-act="open-adhkar" data-n="أذكار الصباح والمساء">${L("افتح الأذكار","Open the adhkar")}</button>`; }
    case "course": { const co = coursesArr().find(x => (x.status || "active") === "active"); if (!co) return ""; const url = safeUrl(co.url);
      return `<div class="fc-kind">${L("درس","A lesson")}</div><div class="fc-big">${esc(co.title)}</div><div class="fc-acts">${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${L("افتح الدرس","Open the lesson")}</a>` : ""}<button class="btn primary" data-act="course-lesson" data-id="${esc(co.id)}">${L("خلصت درس ✓","Finished a lesson ✓")}</button></div>`; }
    case "walk": return `<div class="fc-kind">${L("حركة","Move")}</div><div class="fc-big">${L("اتمشى ربع ساعة، وخلي الموبايل في جيبك. ولو تحب، سمّع حفظك وانت ماشي.","Walk for 15 minutes with the phone in your pocket. Recite what you've memorized while you walk, if you like.")}</div>`;
  }
  return "";
}
function viewQuick(){
  need("quran");
  const q = state.quick, head = `<div class="daybar"><div><h1>${L("عندي كام دقيقة؟","How many minutes do I have?")}</h1><div class="sub">${L("حاجة واحدة مفيدة على قد وقتك، بدل السكرول","One useful thing that fits your time, instead of scrolling")}</div></div></div>`;
  const pick = `<div class="row qk-pick">${[2, 5, 15].map(m => `<button class="btn ${q && q.m === m ? "primary" : ""}" data-act="quick-pick" data-m="${m}">${L(m === 2 ? "دقيقتين" : `${m} دقايق`, `${m} minutes`)}</button>`).join("")}</div>`;
  if (!q) return head + `<div class="grid"><section class="card pz-card">${pick}</section></div>`;
  const n = (state.days[todayKey()] || {}).quick || 0;
  return head + `<div class="grid"><section class="card pz-card">${pick}${quickBody(q)}
    <div class="row" style="justify-content:center;margin-top:6px">${q.list.length > 1 ? `<button class="btn ghost" data-act="quick-next">${L("غيّرها","Something else")}</button>` : ""}<button class="btn primary" data-act="quick-done">${L("خلصت ✓","Done ✓")}</button></div>
    <div class="small muted">${n ? L(`خلصت ${timesWord(n)} النهارده`, `Done ${timesWord(n)} today`) : ""}</div></section></div>`;
}

/* share a card from the feed */
function cardShareText(c){
  if (c.type === "ayah"){ const Q = DATA.quran.s[c.s-1]; return `﴿${Q.a.slice(c.a-1, c.b).join(" ")}﴾\n[${L("سورة","Surah")} ${SURAH_AR[c.s-1]}: ${c.a}${c.b > c.a ? "–" + c.b : ""}]`; }
  if (c.type === "hadith") return `${c.t.replace(/^وعن /, "عن ")}\n(${L("رياض الصالحين","Riyad as-Salihin")} ${c.n}، ${c.ref})`;
  if (c.type === "dhikr") return `${c.t}\n(${L("حصن المسلم","Hisn al-Muslim")})`;
  if (c.type === "dua") return c.t;
  return "";
}
async function shareText(t){
  try { if (navigator.share){ await navigator.share({text: t}); return; } } catch(e){ if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(t); toast(L("اتنسخت. الصقها في واتساب أو أي رسالة.","Copied. Paste it into WhatsApp or any message.")); }
  catch(e){ window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener"); }
}

/* this week's scrolling, for the weekly review */
function scrollWeekCard(ws){
  const days = Array.from({length: 7}, (_, i) => addDays(ws, i)).filter(k => k <= todayKey());
  const ok = days.reduce((a, k) => a + urgeOf(k).ok, 0), gave = days.reduce((a, k) => a + urgeOf(k).gave, 0), sc = days.map(k => (state.days[k] || {}).screen).filter(v => v != null);
  const ins = urgeInsight(), g = screenGoal();
  return `<section class="card c12"><h2>${L("السكرول الأسبوع ده","Scrolling this week")} <a class="right small" href="#pause">${L("التفاصيل","Details")}</a></h2>
    <div class="metrics"><div class="metric"><span class="l">${L("قاومت","Turned around")}</span><span class="num"><b style="font-size:22px">${ok}</b></span></div>
      <div class="metric"><span class="l">${L("فتحت السوشيال","Opened social")}</span><span class="num"><b style="font-size:22px">${gave}</b></span></div>
      <div class="metric"><span class="l">${L("متوسط الشاشة","Avg screen time")}</span><span class="num"><b style="font-size:20px">${sc.length ? fmtMins(sc.reduce((a,b) => a+b, 0) / sc.length) : "—"}</b>${g ? ` <span class="muted small">/ ${fmtMins(g)}</span>` : ""}</span></div>
      <div class="metric"><span class="l">${L("السلسلة","Streak")}</span><span class="num"><b style="font-size:22px">${cleanStreak()}</b></span></div></div>
    ${ins ? `<p class="small" style="margin:10px 0 0">${esc(ins)}</p>` : ""}</section>`;
}

function scheduleRender(){ if (renderQueued) return; renderQueued = true; setTimeout(()=>{ renderQueued = false; render(); }, 0); }
function syncLangFromSettings(){
  const sl = state.settings && state.settings.lang;
  if ((sl === "ar" || sl === "en") && sl !== LANG){ LANG = sl; try { localStorage.setItem("hayati-lang", LANG); } catch(e){} applyLang(); }
}
