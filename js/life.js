/* Phase 2A — حياتي (My Life). The grouped home for everything that is not a daily action:
   Plan, Track, Reflect and the app itself. It replaces the flat 19-item More sheet with four
   groups of real destinations, and it is the app's one Settings destination.
   It adds no data: every row opens a screen or runs an action that already existed.
   #72 (owner's decision, 2026-12-11): the hub keeps only destinations with no duplicate entry
   point. Five rows left it (adhkar, deen-courses, work-courses, games, feed) because the worship
   tab, the Work screen or Today already own them. مقاطع مفيدة and التخصيص stay: a profile with no
   content has no other door to either, so removing the row would strand the screen. */
(function(){
  const rowLink = (href, ar, en) => `<a class="btn life-row" href="${href}">${L(ar,en)}</a>`;
  const rowAct  = (act, ar, en) => `<button type="button" class="btn life-row" data-act="${act}">${L(ar,en)}</button>`;
  const group = (id, ar, en, subAr, subEn, rows) => `<section class="card life-group" id="life-${id}">
      <div class="life-head"><h2>${L(ar,en)}</h2><p class="muted">${L(subAr,subEn)}</p></div>
      <div class="life-rows">${rows.join("")}</div>
    </section>`;

  function viewLife(){
    const v = (typeof APP_VERSION !== "undefined") ? APP_VERSION : "";
    return `<div class="daybar"><div><h1>${L("حياتي","My Life")}</h1><div class="sub">${L("حاجاتك أنت وإعدادات التطبيق في مكان واحد","Your own things and the app's settings in one place")}</div></div></div>${lookOn() ? lookMine(group, rowLink, rowAct) : ""}
    ${group("plan","خطط","Plan","ناسي","My people",[
      rowLink("#people","الناس","People")])}
    ${group("track","تابع","Track","جسمي وذكرياتي","Health and memories",[
      rowLink("#gym","الجيم والصحة","Gym and health"),
      rowLink("#watch","مقاطع مفيدة","Worthwhile clips")])}
    ${group("worship","العبادات","Worship","القرآن والمصحف والحديث","Quran, mushaf and hadith",[
      rowLink("#quran","القرآن","Quran"),
      rowLink("#mushaf","المصحف","Mushaf"),
      rowLink("#hadith","الحديث","Hadith")])}
    ${group("reflect","راجع","Reflect","أسبوعي","Weekly",[
      rowLink("#reflect","المراجعة والتقدم","Review and progress")])}
    ${group("app","التطبيق","App","الإعدادات والتخصيص والمساعدة","Settings, personalization and help",[
      rowLink("#settings","الإعدادات","Settings"),
      rowLink("#personalize","التخصيص","Personalization"),
      rowLink("#help","المساعدة","Help")])}
    <p class="muted life-ver" dir="ltr">v${v}</p>`;
  }

  /* #75: the footer carried the storage state on every screen. It is stated once, here, instead of vanishing with it. */
  function storageStateLine(){
    const m = typeof state !== "undefined" ? state.mode : "";
    if (typeof APP_MODE !== "undefined" && APP_MODE) return L("محفوظة على الجهاز ده · بتشتغل من غير نت", "Stored on this device · works offline");
    if (m === "db") return L("متزامنة مع حساب Claude · خاصة بك وحدك", "Synced to your Claude account · private to you");
    if (m === "loading") return L("بنحمّل…", "Loading…");
    return L("محفوظة في المتصفح ده", "Stored in this browser");
  }

  /* the app's look: the device's light or dark, or one of them fixed (applyTheme in js/app.js) */
  function lookSettings(){
    const s = S(), cur = (s.theme === "dark" || s.theme === "light") ? s.theme : "auto";
    const opts = [["auto","تلقائي","Auto"],["light","فاتح","Light"],["dark","غامق","Dark"]];
    const look = lookOf(s) || "off", seg = (name, act, list, on, st = "") => `<div class="seg" role="group" aria-label="${name}"${st}>${list.map(([v, a, e]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${on === v}" style="min-height:44px">${L(a, e)}</button>`).join("")}</div>`;
    return group("s-look","شكل التطبيق","Look","الألوان والخطوط","Colours and fonts",[
      seg(L("شكل التطبيق","Look"), "look-set", Object.entries(LOOKS).map(([k, x]) => [k, x.ar, x.en]).concat([["off", "الشكل القديم", "The old look"]]), look, ' style="display:grid;grid-template-columns:1fr 1fr"'),
      `${seg(L("فاتح أو غامق","Light or dark"), "app-look", opts, cur)}
      <p class="small muted" style="margin:8px 0 0">${look === "off" ? L("«تلقائي» بيمشي مع وضع جهازك.","Auto follows your device.") : L("«تلقائي» بيمشي مع وضع جهازك، وبيبقى ليل من العشا للفجر.","Auto follows your device, and is night from Isha to Fajr.")}</p>
      ${look !== "off" ? `<button type="button" class="btn life-row" data-act="lang" style="margin-top:8px">${L("اللغة: English", "Language: العربية")}</button>` : ""}`]); /* a look has no language button in the header */
  }

  /* the prayer settings and the Hijri adjustment, moved here from العبادات: both are set once. #settings/prayer and
     #settings/hijri (the shortcuts on العبادات) open the page at their group. */
  function prayerSettings(){
    const s = S();
    return group("s-prayer","الصلاة","Prayer","المدينة وطريقة الحساب والمواقيت","City, method and times",[prayerSettingsRow()])
      + group("s-hijri","التاريخ الهجري","Hijri date","التواريخ حسب تقويم أم القرى","Dates use the Umm al-Qura calendar",[
      `<div class="row small"><span class="muted">${L("تعديل التاريخ الهجري","Hijri date adjustment")}</span><div class="seg">${(LANG==="ar"?[1,0,-1]:[-1,0,1]).map(v=>`<button data-act="hijri-off" data-v="${v}" aria-pressed="${(s.hijriOffset||0)===v}">${v>0?L("+ يوم","+1 day"):v<0?L("− يوم","−1 day"):L("بدون","None")}</button>`).join("")}</div></div>
      <p class="small muted" style="margin:8px 0 0">${L("لو اختلفت رؤية الهلال في مصر بيوم، عدّلها من هنا.","If Egypt's moon sighting differs by a day, adjust it here.")}</p>`]);
  }

  /* the Khatma's one-time setup, moved here from the Today card so Today only shows where you are */
  function khatmaSettings(){
    const s = S();
    return group("s-khatma","الختمة","Khatma","وردك اليومي وتاريخ ختمتك وصفحتك","Your daily goal, target date and page",[
      `<div class="row small"><label for="q-goal" class="muted">${L("الورد اليومي","Daily goal")}</label>${numIn(`<input readonly id="q-goal" type="number" min="1" max="604" style="width:70px" data-change="q-goal" value="${s.quranGoal}">`)}<span class="muted">${L("صفحات","pages")}</span></div>
      <div class="row small"><label for="k-target" class="muted">${L("عايز أختم يوم","I want to finish by")}</label><span class="dpick dfield"><span class="dfield-v">${dfLabel(s.khatmaTarget||"")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input id="k-target" type="date" class="dpick-in" data-change="khatma-target" value="${s.khatmaTarget||""}" min="${todayKey()}"></span>${s.khatmaTarget?`<button class="btn sm ghost" data-act="khatma-target-clear">${L("إلغاء","Clear")}</button>`:""}</div>
      ${khatmaLine()}
      <div class="row small"><label for="q-page" class="muted">${L("أنا في صفحة","I'm on page")}</label>${numIn(`<input readonly id="q-page" type="number" min="1" max="604" style="width:80px" data-change="q-page" value="${s.readingPage}">`)}</div>
      <p class="small muted" style="margin:0">${L("الصفحات التي تسجلها في صفحة اليوم تحرّك العلامة. عند صفحة 604 تُحسب ختمة وتبدأ من جديد.","Pages you log on Today move this bookmark forward. At page 604 a khatma is counted and it starts again.")}</p>`]);
  }

  function viewSettings(){
    return `<div class="daybar"><div><h1>${L("الإعدادات","Settings")}</h1><div class="sub">${L("كل ما يخصّ التطبيق في مكان واحد","Everything about the app in one place")}</div></div></div>
    ${group("s-data","بياناتك","Your data","محفوظة على جهازك، وتقدر تنزّل نسخة","Stored on your device, and you can keep a copy",[
      rowAct("backup","تنزيل نسخة احتياطية","Download backup"),
      rowAct("import-open","استيراد نسخة احتياطية","Import a backup"),
      /* review 11: the install row only exists when the browser actually offered an install prompt */
      (typeof installPrompt !== "undefined" && installPrompt) ? rowAct("install","ثبّت التطبيق","Install the app") : ""])}
    <input type="file" id="life-import" accept="application/json,.json" data-change="import-file" hidden>
    ${lookSettings()}
    ${prayerSettings()}
    ${khatmaSettings()}
    ${group("s-about","عن التطبيق","About","","",[
      rowLink("#sources","المصادر والحقوق","Sources and rights"),
      `<p class="muted life-ver" dir="ltr">${L("إصدار","v")} ${typeof APP_VERSION !== "undefined" ? APP_VERSION : ""} · ${L("بيشتغل من غير نت","works offline")}</p>
      <p class="muted small" id="storage-state">${storageStateLine()}</p>`])}`;
  }

  function viewHelp(){
    const sec = (ar, en, bodyAr, bodyEn) => `<section class="card"><h2>${L(ar,en)}</h2><p>${L(bodyAr,bodyEn)}</p></section>`;
    return `<div class="daybar"><div><h1>${L("المساعدة","Help")}</h1></div></div>
    ${sec("بياناتك فين؟","Where is your data?","كل حاجة بتتحفظ على الجهاز ده، والتطبيق بيشتغل من غير نت. لو مسحت بيانات المتصفح تروح، عشان كده نزّل نسخة احتياطية من وقت للتاني.","Everything is stored on this device and the app works offline. Clearing your browser data removes it, so download a backup now and then.")}
    ${sec("نسخة احتياطية","A backup","من الإعدادات: تنزيل نسخة احتياطية، وللرجوع استورد نفس الملف. الاستيراد بيسأل قبل ما يغيّر أي حاجة.","In Settings: download a backup, and import the same file to restore. Importing asks before it changes anything.")}
    ${sec("اليوم واستكشف","Today and Explore","اليوم فيه اللي محتاج تعمله النهاردة، واستكشف فيه اللي تقدر تعمله في وقتك الفاضي. كل اللي بتحفظه في استكشف بيرجعلك في مكتبتك.","Today holds what needs doing today. Explore holds what you can do with free time, and anything you save comes back in your library.")}
    <section class="card"><h2>${L("المقدمة","The introduction")}</h2><p>${L("تقدر تشوف مقدمة التطبيق تاني في أي وقت.","You can watch the app's introduction again at any time.")}</p><button class="btn" type="button" data-act="intro-replay">${L("شوف المقدمة تاني","Show the introduction again")}</button></section>
    ${sec("مش لاقي حاجة؟","Can't find something?","اليوم واستكشف وتسجيل والعبادات في التابات اللي تحت. «تعلّم» و«مكتبتي» بتفتحهم من استكشف. وكل الباقي في «حياتي» تحت خمس مجموعات: خطط، تابع، العبادات، راجع، والتطبيق.","Today, Explore, Record and Worship are the tabs along the bottom. Learn and My library are reached from Explore. Everything else is in My Life under five groups: Plan, Track, Worship, Reflect and App.")}
    <p><a class="btn" href="#life">${L("رجوع لحياتي","Back to My Life")}</a></p>`;
  }

  /* Review of #69: the credits live on a screen a person can reach at any time, not only at the end of a round.
     Each card names one thing and whose rights it is, and no card claims a permission or a provenance the repository
     cannot show. The full record is NOTICE.md, which every card here agrees with. */
  function viewSources(){
    const ext = (href, text) => `<a class="src-a" href="${href}" target="_blank" rel="noopener">${text}</a>`;
    const card = (ar, en, bodyAr, bodyEn, after) => `<section class="card"><h2>${L(ar,en)}</h2><p style="margin:0">${L(bodyAr,bodyEn)}</p>${after ? `<p style="margin:8px 0 0">${after}</p>` : ""}</section>`;
    /* the font names stay left-to-right inside the Arabic sentence, or the bidi order reverses them */
    const fonts = `<span dir="ltr">Amiri · Amiri Quran · IBM Plex Sans Arabic · Playpen Sans Arabic</span>`;
    return `<div class="daybar"><div><h1>${L("المصادر والحقوق","Sources and rights")}</h1><div class="sub">${L("كل نص في التطبيق، ومين صاحبه","Every text in the app, and whose it is")}</div></div></div>
    ${card("نص القرآن","The Quran text","نص المصحف العثماني من مشروع تنزيل، منقول زي ما هو.","The Uthmani Quran text is the Tanzil Project's, copied verbatim.", ext("https://tanzil.net","tanzil.net"))}
    ${card("التفسير","The tafsir","التفسير الميسر اللي في التطبيق جاي من QuranEnc.com، نسخة " + TAFSIR_VERSION + "، والحقوق فيه لمجمع الملك فهد لطباعة المصحف الشريف. النص مكتوب زي ما هو من غير تعديل.","The tafsir in the app comes from QuranEnc.com, version " + TAFSIR_VERSION + "; the rights in it are the King Fahd Complex's. The text is reproduced as it is, without change.", ext("https://quranenc.com","QuranEnc.com"))}
    ${card("صور صفحات المصحف","The mushaf page images","الصور لطبعة مصحف المدينة النبوية اللي طبعها مجمع الملك فهد لطباعة المصحف الشريف، والحقوق في الصور للمجمع. النسخة الرقمية اللي في التطبيق متاخدة من نسخة المجمع الرقمية المنشورة لمصحف 1441، ومصدرها وبصمة الملف مسجّلين في ملف NOTICE في المستودع. والمجمع ما أكّدش إذن إعادة النشر، فمفيش هنا ادعاء بإنها مؤكّدة.","The page images are of the Madinah mushaf as printed by the King Fahd Complex for the Printing of the Holy Quran, and the rights in them are the Complex's. This digital copy is taken from the Complex's own published digital edition of the 1441 print, and its source and file hash are recorded in the repository's NOTICE file. The Complex has not confirmed redistribution, so nothing here claims that it is confirmed.")}
    ${card("الحديث والأذكار","Hadith and adhkar","رياض الصالحين للإمام النووي، عن sunnah.com. الأذكار من حصن المسلم.","Riyad as-Salihin by Imam al-Nawawi, from sunnah.com. The adhkar are from Hisn al-Muslim.")}
    ${card("إعراب القرآن وأسباب النزول والتدبر","I'rab, occasions of revelation and reflections","من Quranpedia، والكتاب وصاحبه مذكورين في الشاشة اللي بتعرضهم.","From Quranpedia, and the book and its author are named on the screen that shows them.", ext("https://quranpedia.net","quranpedia.net"))}
    ${card("الخطوط","The fonts",`خطوط التطبيق ${fonts}، وكلها تحت رخصة SIL OFL 1.1.`,`The app's fonts are ${fonts}, all under the SIL Open Font License 1.1.`)}
    ${card("الطقس","The weather","درجة الحرارة اللي في كارت الصلاة جاية من Open-Meteo، وبياناتهم تحت رخصة Creative Commons Attribution 4.0. إحداثيات المدينة اللي إنت مختارها هي اللي بتتبعت في الطلب، ومفيش أي حاجة عنك بتتبعت.","The temperature on the prayer card comes from Open-Meteo, whose data are under the Creative Commons Attribution 4.0 licence. The coordinates of the city you picked are what the request carries, and nothing about you is sent.", ext("https://open-meteo.com/en/license","Open-Meteo · CC BY 4.0"))}
    ${card("Quran Foundation","Quran Foundation","سألنا Quran Foundation عن استخدام صور المصحف والخطوط، وردّوا في 9 ديسمبر 2026. ملخّص الرد وشروطه مسجّل في ملف NOTICE في المستودع، ومفيش هنا ادعاء بموافقة أو ترخيص مش مسجّل. الرد نفسه مش منشور.","We asked Quran Foundation about using the mushaf images and the fonts, and they replied on 9 December 2026. A summary of the reply and its conditions is recorded in the repository's NOTICE file. Nothing here claims a permission or a licence that is not recorded there. The correspondence itself is not published.", ext("https://github.com/MuhammadSmart/hayati-app/blob/main/NOTICE.md","NOTICE.md"))}
    <p><a class="btn" href="#settings">${L("رجوع للإعدادات","Back to Settings")}</a></p>`;
  }

  /* 2B: the personalization centre. It only gathers controls that already exist, and it says so
     plainly when something is not chosen yet instead of guessing a subject from roles or formats. */
  function viewPersonalize(){
    /* review (minor 2): count the interests the app will actually use, not the raw preference list */
    const picked = (typeof exInterests === "function") ? exInterests() : null;
    const nInt = Array.isArray(picked) ? picked.length : 0;
    /* the customizer counts cards that are switched on; a card that draws nothing on a given day is still on */
    const cards = (typeof todayShown === "function") ? todayShown().length : 0;
    /* review (minor 3): both screens name the language you would switch to, so the row means one thing */
    const lang = (typeof LANG !== "undefined" && LANG === "en") ? "العربية" : "English";
    const arN = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? few.replace("%n", n) : many.replace("%n", n);
    return `<div class="daybar"><div><h1>${L("التخصيص", "Personalization")}</h1><div class="sub">${L("اختار بنفسك إيه اللي يظهر لك. مفيش حاجة بتتخمّن عنك.", "Choose what you see yourself. Nothing is guessed for you.")}</div></div></div>
    ${group("p-subjects", "المواضيع", "Subjects",
      nInt ? arN(nInt, "موضوع واحد مختار", "موضوعين مختارين", "%n مواضيع مختارة", "%n موضوع مختار") : "ما اخترتش مواضيع بعد، وبنعرض بس اللي إنت تختاره",
      nInt ? (nInt === 1 ? "1 subject chosen" : `${nInt} subjects chosen`) : "No subjects chosen yet, and only what you choose is shown", [
      rowLink("#explore", "اختار مواضيعك واهتماماتك", "Pick your subjects and interests")])}
    ${group("p-today", "كروت اليوم", "Today's cards",
      arN(cards, "كارت واحد مفعّل", "كارتين مفعّلين", "%n كروت مفعّلة", "%n كارت مفعّل"),
      (cards === 1 ? "1 card switched on" : `${cards} cards switched on`), [
      `<button type="button" class="btn life-row" data-act="cust-open">${L("اختار كروت اليوم ورتّبها", "Choose and reorder Today's cards")}</button>`])}
    ${group("p-lang", "اللغة والمظهر", "Language and look", "المظهر بيتبع إعداد الجهاز", "The look follows your device", [
      `<button type="button" class="btn life-row" data-act="lang">${L("اللغة", "Language")}: ${lang}</button>`])}
    ${typeof todayCustomizer === "function" ? todayCustomizer() : ""}
    <p class="muted life-ver">${L("التذكيرات لسه مش موجودة في التطبيق، فمفيش حاجة تتظبط هنا.", "Reminders are not in the app yet, so there is nothing to set here.")}</p>`;
  }

  /* 2B: the short introduction. It is a card on Today, not a separate screen, so the day is never
     replaced by it: it shows only for a profile with nothing in it, it is skippable, and Help can
     replay it. Every destination it names is a real screen. */
  /* review 5: the intro comes after the setup card, never on top of it, so a new profile is asked for a
     city and prayer times first and is not shown two welcome cards at once.
     review 12: while the app is still loading its data, settings are empty and anything saved now would be
     built on that emptiness, so the intro cannot appear until the data is in.
     review 6: Help's replay sets a flag that bypasses the "new profile" test; without it the button did
     nothing for anyone who had set the app up. */
  const introNew = () => state.introReplay === true || (state.mode !== "loading" && state.mode !== "private" &&
    !!state.settings.setupDone && !Object.keys(state.days || {}).length);
  function finishIntro(){ state.introFocusHero = 2; state.introStep = 0; state.introReplay = false; saveSettings({introSeen: true}); render(); }
  function welcomeCard(){
    if (!state.introReplay && state.settings.introSeen) return "";
    if (!introNew()) return "";
    const step = Math.min(state.introStep || 0, 2);
    const steps = [
      { t: ["حياتي", "Hayati"], b: ["يومك وعبادتك في مكان واحد. اللي محتاج تعمله النهاردة هنا في «اليوم»، واللي تقدر تعمله في وقتك الفاضي في «استكشف».", "Your day and your worship in one place. What needs doing today is here in Today, and what you can do with free time is in Explore."] },
      { t: ["اختار مواضيعك", "Pick your subjects"], b: ["إحنا بنعرض بس من المواضيع اللي إنت اختارتها، ومفيش حاجة بتتخمّن عنك. تقدر تختار دلوقتي أو تسيبها لوقت تاني.", "We only show what you choose, and nothing is guessed for you. Pick now, or leave it for later."], pick: true },
      { t: ["خمس تابات", "Five tabs"], b: ["اليوم · استكشف · تسجيل · العبادات · حياتي. «تسجيل» بيسجّل صلاة أو قرآن أو تمرين في لمسة، و«حياتي» فيها خططك وتابعك ومراجعتك وإعدادات التطبيق.", "Today · Explore · Record · Worship · My life. Record logs a prayer, Quran or a workout in one tap, and My Life holds your plans, tracking, review and the app's settings."] },
    ];
    const s = steps[step];
    return `<section class="card c12" id="welcome-card"><h2>${L("جولة سريعة في التطبيق", "A quick tour of the app")} <span class="muted small">${L(`${step + 1} من 3`, `${step + 1} of 3`)}</span></h2>
      <p><b>${L(s.t[0], s.t[1])}</b> · ${L(s.b[0], s.b[1])}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
        ${step > 0 ? `<button class="btn" type="button" data-act="intro-back">${L("رجوع", "Back")}</button>` : ""}
        ${s.pick ? `<button class="btn" type="button" data-act="intro-topics">${L("اختار مواضيعك", "Pick your subjects")}</button>` : ""}
        <button class="btn primary" type="button" data-act="intro-next">${step >= 2 ? L("خلّصت الجولة", "Finish the tour") : L("التالي", "Next")}</button>
        <button class="btn ghost" type="button" data-act="intro-skip">${L("تخطّي", "Skip")}</button>
      </div></section>`;
  }
  Object.assign(ACT, {
    "intro-next": () => { state.introStep = (state.introStep || 0) + 1; if (state.introStep > 2) finishIntro(); else { state.introFocus = true; render(); } },
    "intro-back": () => { state.introStep = Math.max(0, (state.introStep || 0) - 1); state.introFocus = true; render(); },
    "intro-skip": finishIntro,
    /* tour step 2 says "pick now": this opens the subject picker in Explore, and the tour waits on Today at the same step */
    "intro-topics": () => { state.exPickOpen = true; state.exPick = null; location.hash = "#explore"; },
    "intro-replay": () => { state.introFocus = true; state.introReplay = true; state.introStep = 0; saveSettings({introSeen: false});
      if (location.hash !== "#today") location.hash = "#today"; else render(); },
    "import-open": () => { const i = document.getElementById("life-import"); if (i) i.click(); },
  });
  /* the card is drawn by viewToday, right under the prayer and setup cards, so the next prayer is still the first
     thing on the screen and render() can keep focus on a button inside it across its own extra render.
     This hook only moves focus. */
  window.introCard = welcomeCard;
  AFTER_RENDER.push(main => {
    if (typeof state === "undefined" || !state.settings || state.view !== "today") return;
    const wantCard = state.introFocus === true, wantHero = state.introFocusHero > 0;
    state.introFocus = false; state.introFocusHero = wantHero ? state.introFocusHero - 1 : 0; /* saveSettings queues one more render, so the flag outlives the first */
    /* focus moves only after an intro action, never on load or when the app is revisited, and never scrolls the page */
    if (wantCard){
      /* after the setup card's button the page is scrolled down to where that button was: bring the tour into view */
      const card = main.querySelector("#welcome-card");
      if (card) card.scrollIntoView({block: "nearest"});
      const next = main.querySelector('#welcome-card [data-act="intro-next"]');
      if (next) next.focus({preventScroll: true});
    } else if (wantHero){
      const hero = [...main.querySelectorAll("#hero, .balcony-table, .verbs, .sit-top")].find(x => x.getClientRects().length); /* a look can fold the prayer card away */
      if (hero){ const target = hero.querySelector("h2, h1") || hero; if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1"); target.focus({preventScroll: true}); }
    }
  });

  Object.assign(VIEWS, { life: () => viewLife(), settings: () => viewSettings(), help: () => viewHelp(), sources: () => viewSources(), personalize: () => viewPersonalize() });
})();
