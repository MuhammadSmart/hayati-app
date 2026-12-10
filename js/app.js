"use strict";
/* the same file runs as the Claude page and as the offline app (the app sets window.HAYATI_APP first) */
const APP_MODE = !!window.HAYATI_APP;
/* One name for the mushaf cache, used by the app-mode download path (savePage), the offline read (cachedPageUrl) and the
   downloaded marks in shell.js. sw.js names the same cache in MUSHAF_CACHE and serves the pages from it; a literal that
   drifted from that name would put a downloaded page in a cache the worker never reads and wipes on the next activation. */
const MUSHAF_CACHE_NAME = "hayati-mushaf-1441";
const APP_VERSION = "2026-12-10.18";
window.__HAYATI_BUILD__ = APP_VERSION;

/* Tafsir al-Muyassar is QuranEnc's arabic_moyassar dataset. Their published conditions (quoted in NOTICE.md §4) ask
   for the publisher and QuranEnc.com to be named on the surface that shows the text, and for the version number to be
   given when it is republished, so there is one credit string built from one constant and every place that shows the
   tafsir uses it. TAFSIR_VERSION must equal "version" in tafsir.json; tools/quran/tafsir.test.mjs fails if they drift. */
const TAFSIR_VERSION = "1.0.1";
const TAFSIR_CREDIT = {
  ar: `التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف · عن QuranEnc.com · الإصدار ${TAFSIR_VERSION}`,
  en: `Tafsir al-Muyassar · King Fahd Complex for the Printing of the Holy Quran · via QuranEnc.com · version ${TAFSIR_VERSION}`
};
const tafsirCredit = () => L(TAFSIR_CREDIT.ar, TAFSIR_CREDIT.en);
try { sessionStorage.removeItem("hayati-recover"); } catch(e){}
/* ---------- language: Arabic (right-to-left) or English; remembered on this device and in your saved settings ---------- */
let LANG = "ar";
try { const l = localStorage.getItem("hayati-lang"); if (l === "en" || l === "ar") LANG = l; } catch(e){}
const L = (ar, en) => LANG === "en" ? en : ar;
const loc = () => LANG === "en" ? "en-GB" : "ar-EG-u-nu-latn";
/* two groups on wide screens: daily life, then discovery (a separator and a group label in the sidebar) */
const NAV = [["today","اليوم","Today"],["roles","أدواري","My roles"],["prayers","العبادات","Worship"],["quran","القرآن","Quran"],["gym","الجيم","Gym"],["work","الشغل","Work"],["people","الناس","People"],["money","الفلوس","Money"],["reflect","المراجعة","Reflect"],["life","حياتي","My Life"]];
const NAV_DISCOVER = [["explore","استكشف","Explore"],["learn","تعلّم","Learn"],["library","مكتبتي","Library"],["pause","وقفة","Pause"]];
function applyLang(){
  const r = document.documentElement; r.lang = LANG; r.dir = LANG === "ar" ? "rtl" : "ltr";
  document.getElementById("tabs").innerHTML = `<span class="tabgrp">${L("حياتك اليومية","Daily life")}</span>` + NAV.map(([h,a,e])=>`<a href="#${h}">${L(a,e)}</a>`).join("") + `<span class="tabgrp tabsep">${L("اكتشف","Discover")}</span>` + NAV_DISCOVER.map(([h,a,e])=>`<a href="#${h}">${L(a,e)}</a>`).join("");
  document.getElementById("brand").innerHTML = `<span class="ar">حياتي</span>${LANG==="en"?`<span class="en">Hayati</span>`:""}`;
  const b = document.getElementById("langbtn"); b.textContent = L("English","عربي"); b.setAttribute("aria-label", L("Switch to English","التبديل إلى العربية"));
}
const prevArrow = () => L("›","‹"), nextArrow = () => L("‹","›");

/* ---------- constants (stored keys stay in English so all saved entries keep working) ---------- */
const TZ = "Africa/Cairo";
/* Prayer settings. Cities are approximate city-centre coordinates, all in the Africa/Cairo time zone (the app's day keys are Cairo days). */
const PRAYER_CITIES = [["giza","الجيزة","Giza",30.0131,31.2089],["cairo","القاهرة","Cairo",30.0444,31.2357],["alex","الإسكندرية","Alexandria",31.2001,29.9187],["ismailia","الإسماعيلية","Ismailia",30.5965,32.2715],["suez","السويس","Suez",29.9668,32.5498],["portsaid","بورسعيد","Port Said",31.2653,32.3019],["tanta","طنطا","Tanta",30.7865,31.0004],["mansoura","المنصورة","Mansoura",31.0409,31.3785],["fayoum","الفيوم","Fayoum",29.3084,30.8428],["minya","المنيا","Minya",28.1099,30.7503],["asyut","أسيوط","Asyut",27.1783,31.1859],["sohag","سوهاج","Sohag",26.5591,31.6948],["luxor","الأقصر","Luxor",25.6872,32.6396],["aswan","أسوان","Aswan",24.0889,32.8998],["hurghada","الغردقة","Hurghada",27.2579,33.8116],["sharm","شرم الشيخ","Sharm El-Sheikh",27.9158,34.33]];
const PRAYER_METHODS = {egypt:{ar:"الهيئة المصرية العامة للمساحة",en:"Egyptian General Authority of Survey",fajr:19.5,isha:17.5}, mwl:{ar:"رابطة العالم الإسلامي",en:"Muslim World League",fajr:18,isha:17}, isna:{ar:"أمريكا الشمالية (ISNA)",en:"ISNA",fajr:15,isha:15}, karachi:{ar:"جامعة العلوم الإسلامية بكراتشي",en:"Karachi",fajr:18,isha:18}, ummalqura:{ar:"أم القرى",en:"Umm al-Qura",fajr:18.5,ishaMin:90}};
function prayerCfg(){
  const c = (state.settings && state.settings.prayer) || {};
  const city = PRAYER_CITIES.find(x => x[0] === c.city) || PRAYER_CITIES[0];
  const mk = PRAYER_METHODS[c.method] ? c.method : "egypt", hanafi = c.asr === "hanafi";
  const adj = {}; for (const k of ["fajr","dhuhr","asr","maghrib","isha"]){ const v = Number(c.adj && c.adj[k]); adj[k] = Number.isFinite(v) ? Math.max(-30, Math.min(30, Math.round(v))) : 0; }
  return {city, mk, m:PRAYER_METHODS[mk], hanafi, adj, lat:city[3], lng:city[4], key:[city[0], mk, hanafi?"h":"s", Object.values(adj).join(",")].join("|")};
}
const cityName = () => { const c = prayerCfg().city; return L(c[1], c[2]); };
const PRAYERS = [{k:"fajr", ar:"الفجر", en:"Fajr"}, {k:"dhuhr", ar:"الظهر", en:"Dhuhr"}, {k:"asr", ar:"العصر", en:"Asr"}, {k:"maghrib", ar:"المغرب", en:"Maghrib"}, {k:"isha", ar:"العشاء", en:"Isha"}];
const pName = x => L(x.ar, x.en);
const PSTATUS = {mosque:{ar:"في المسجد", en:"In mosque", pts:10}, ontime:{ar:"في وقتها", en:"On time", pts:10}, late:{ar:"متأخرة", en:"Late", pts:6}, missed:{ar:"فاتتني", en:"Missed", pts:0}};
const psL = s => L(PSTATUS[s].ar, PSTATUS[s].en);
const AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const SURAH_TR = "Al-Fatihah|Al-Baqarah|Aal-Imran|An-Nisa|Al-Ma'idah|Al-An'am|Al-A'raf|Al-Anfal|At-Tawbah|Yunus|Hud|Yusuf|Ar-Ra'd|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya|Al-Hajj|Al-Mu'minun|An-Nur|Al-Furqan|Ash-Shu'ara|An-Naml|Al-Qasas|Al-Ankabut|Ar-Rum|Luqman|As-Sajdah|Al-Ahzab|Saba|Fatir|Ya-Sin|As-Saffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiyah|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'ah|Al-Hadid|Al-Mujadilah|Al-Hashr|Al-Mumtahanah|As-Saff|Al-Jumu'ah|Al-Munafiqun|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqah|Al-Ma'arij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddaththir|Al-Qiyamah|Al-Insan|Al-Mursalat|An-Naba|An-Nazi'at|Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Ghashiyah|Al-Fajr|Al-Balad|Ash-Shams|Al-Layl|Ad-Duha|Ash-Sharh|At-Tin|Al-Alaq|Al-Qadr|Al-Bayyinah|Az-Zalzalah|Al-Adiyat|Al-Qari'ah|At-Takathur|Al-Asr|Al-Humazah|Al-Fil|Quraysh|Al-Ma'un|Al-Kawthar|Al-Kafirun|An-Nasr|Al-Masad|Al-Ikhlas|Al-Falaq|An-Nas".split("|");
const SURAH_AR = "الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس".split("|");
const TOTAL_AYAHS = AYAHS.reduce((a,b)=>a+b,0);
const JUZ_START = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
const EXERCISES_EN = ["Bench press","Incline dumbbell press","Chest fly","Overhead press","Lateral raise","Triceps pushdown","Pull-up","Lat pulldown","Barbell row","Seated cable row","Face pull","Biceps curl","Hammer curl","Squat","Deadlift","Romanian deadlift","Leg press","Leg curl","Leg extension","Calf raise","Hip thrust","Plank","Treadmill","Cycling"];
const EXERCISES_AR = ["بنش برس","بنش مائل دمبل","فلاي صدر","ضغط أكتاف","رفرفة جانبي","ترايسبس حبل","عقلة","سحب أمامي","تجديف بار","تجديف كابل","فيس بول","بايسبس بار","هامر","سكوات","ديدليفت","ديدليفت روماني","ليج برس","ليج كيرل","ليج إكستنشن","سمانة","هيب ثرست","بلانك","مشاية","عجلة"];
const WORKOUTS = {"Push":"دفع","Pull":"سحب","Legs":"رجل","Upper":"جزء علوي","Lower":"جزء سفلي","Full body":"جسم كامل","Cardio":"كارديو"};
const wkLabel = n => n ? (WORKOUTS[n] ? L(WORKOUTS[n], n) : n) : L("تمرين","Workout");
/* A quick-logged workout stores its type key ("Push") as the first exercise name; show it localised (display only) */
const exLabel = n => WORKOUTS[n] ? wkLabel(n) : n;
const WIN_TAGS = {Project:["مشروع","Project"], Client:["عميل","Client"], Skill:["مهارة","Skill"], Milestone:["إنجاز كبير","Milestone"], Other:["أخرى","Other"]};
const CAT_AR = {"Groceries":"بقالة وخضار","Eating out":"أكل بره","Transport":"مواصلات","Bills and rent":"فواتير وإيجار","Home":"البيت","Family":"العيلة","Health":"صحة","Gym":"جيم","Clothes":"لبس","Education":"تعليم","Work tools":"أدوات شغل","Charity":"صدقة","Gifts":"هدايا","Fun":"ترفيه","Other":"أخرى",
  "Salary":"مرتب","Clients":"عملاء","Business":"مشروع","Gift":"هدية","Other income":"دخل آخر"};
/* own keys only: a stored or imported category such as "constructor" must never pick up an Object.prototype member */
const catLabel = c => L(Object.prototype.hasOwnProperty.call(CAT_AR, c) ? CAT_AR[c] : c, c);
const EXP_CATS = ["Groceries","Eating out","Transport","Bills and rent","Home","Family","Health","Gym","Clothes","Education","Work tools","Charity","Gifts","Fun","Other"];
const INC_CATS = ["Salary","Clients","Business","Gift","Other income"];
const SUNNAH = [{k:"fajr",ar:"سنة الفجر",en:"Fajr 2"},{k:"dhuhrB",ar:"قبلية الظهر",en:"Dhuhr 4 before"},{k:"dhuhrA",ar:"بعدية الظهر",en:"Dhuhr 2 after"},{k:"maghrib",ar:"سنة المغرب",en:"Maghrib 2"},{k:"isha",ar:"سنة العشاء",en:"Isha 2"},{k:"witr",ar:"الوتر",en:"Witr"},{k:"duha",ar:"الضحى",en:"Duha"},{k:"qiyam",ar:"قيام الليل",en:"Qiyam"}];
const RAWATIB = ["fajr","dhuhrB","dhuhrA","maghrib","isha"];
const FASTS = {ramadan:["رمضان","Ramadan"], qada:["قضاء","Qada"], sunnah:["سنة","Sunnah"], nafl:["تطوع","Voluntary"]};
const fastL = f => L(FASTS[f][0], FASTS[f][1]);
const FRIDAY = [{k:"kahf",ar:"سورة الكهف",en:"Surat Al-Kahf",sa:"الكهف",se:"Kahf"},{k:"ghusl",ar:"الغُسل",en:"Ghusl",sa:"غسل",se:"Ghusl"},{k:"early",ar:"التبكير",en:"Went early",sa:"تبكير",se:"Early"},{k:"salawat",ar:"الصلاة على النبي ﷺ",en:"Salawat on the Prophet ﷺ",sa:"الصلاة على النبي",se:"Salawat"},{k:"dua",ar:"الدعاء في آخر ساعة",en:"Dua in the last hour",sa:"دعاء",se:"Dua"}];
const MOODS_AR = ["سيئ جدًا","سيئ","عادي","جيد","ممتاز"], MOODS_EN = ["Very low","Low","Okay","Good","Great"];
const moodL = i => L(MOODS_AR[i], MOODS_EN[i]);
/* Phase 3A, «وقفة النهارده»: the feelings, so the card and the journal can name one before reflection.json has loaded. A feeling
   is never a score: there is no order, average or chart over these. */
const WK_MOODS = {joy: ["😄", "جميل", "Lovely"], calm: ["😌", "هادي", "Calm"], ordinary: ["😐", "عادي", "Ordinary"], tired: ["😴", "مرهق", "Tired"], hard: ["😟", "صعب", "Hard"], excited: ["😊", "متحمس", "Excited"]};
const wkFeel = id => WK_MOODS[id] ? `${WK_MOODS[id][0]} ${L(WK_MOODS[id][1], WK_MOODS[id][2])}` : "";
const wkAnswered = r => !!(r && (WK_MOODS[r.feel] || (Array.isArray(r.moments) && r.moments.length) || r.next || r.note));
/* labels of moments and intentions come from reflection.json; until it arrives only the feeling is named */
function wkParts(r){
  const c = DATA.reflection, out = {feel: wkFeel(r.feel), moments: [], next: "", note: typeof r.note === "string" ? r.note : ""};
  if (!c){ if ((Array.isArray(r.moments) && r.moments.length) || r.next) need("reflection"); return out; }
  const lbl = o => o ? `${o.emoji ? o.emoji + " " : ""}${L(o.ar, o.en)}` : "";
  const mo = [...(c.moment.options || []), c.moment.other].filter(Boolean), no = [...(c.next.options || []), c.next.undecided].filter(Boolean);
  out.moments = (Array.isArray(r.moments) ? r.moments : []).filter(x => x !== "none").map(x => lbl(mo.find(o => o.id === x))).filter(Boolean);
  out.next = lbl(no.find(o => o.id === r.next));
  return out;
}
function wakfaDraftOn(k){ try { const o = JSON.parse(localStorage.getItem("hayati-wakfa-draft") || "null"), d = o && o.d && o.d[k]; return !!(d && d.a && Object.keys(d.a).length); } catch (e){ return false; } }
const HIJRI_AR = ["محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"];
const HIJRI_EN = ["Muharram","Safar","Rabi al-Awwal","Rabi al-Thani","Jumada al-Ula","Jumada al-Akhirah","Rajab","Sha'ban","Ramadan","Shawwal","Dhul Qadah","Dhul Hijjah"];
const hMonth = m => m ? L(HIJRI_AR[m-1], HIJRI_EN[m-1]) : "";
const EVENTS = [{m:9,d:1,ar:"بداية رمضان",en:"Ramadan begins"},{m:10,d:1,ar:"عيد الفطر",en:"Eid al-Fitr"},{m:12,d:1,ar:"العشر الأوائل من ذي الحجة",en:"First ten days of Dhul Hijjah"},{m:12,d:9,ar:"يوم عرفة",en:"Day of Arafah"},{m:12,d:10,ar:"عيد الأضحى",en:"Eid al-Adha"},{m:1,d:1,ar:"رأس السنة الهجرية",en:"Islamic New Year"},{m:1,d:10,ar:"عاشوراء",en:"Ashura"}];
const PAGE_META = [[1,[1]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[1,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[2,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[2]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[3,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[3]],[4,[4]],[4,[4]],[4,[4]],[4,[4]],[4,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[5,[4]],[6,[4]],[6,[4]],[6,[4]],[6,[4]],[6,[4,5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[6,[5]],[7,[5]],[7,[5]],[7,[5]],[7,[5]],[7,[5]],[7,[5]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[7,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[6]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[8,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[7]],[9,[8]],[9,[8]],[9,[8]],[9,[8]],[9,[8]],[10,[8]],[10,[8]],[10,[8]],[10,[8]],[10,[8]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[10,[9]],[11,[9]],[11,[9]],[11,[9]],[11,[9]],[11,[9]],[11,[9]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10]],[11,[10,11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11]],[12,[11,12]],[12,[12]],[12,[12]],[12,[12]],[12,[12]],[12,[12]],[12,[12]],[13,[12]],[13,[12]],[13,[12]],[13,[12]],[13,[12]],[13,[12]],[13,[12]],[13,[13]],[13,[13]],[13,[13]],[13,[13]],[13,[13]],[13,[13]],[13,[13,14]],[13,[14]],[13,[14]],[13,[14]],[13,[14]],[13,[14]],[13,[14]],[14,[15]],[14,[15]],[14,[15]],[14,[15]],[14,[15]],[14,[15,16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[14,[16]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17]],[15,[17,18]],[15,[18]],[15,[18]],[15,[18]],[15,[18]],[15,[18]],[15,[18]],[15,[18]],[15,[18]],[16,[18]],[16,[18]],[16,[18]],[16,[19]],[16,[19]],[16,[19]],[16,[19]],[16,[19]],[16,[19]],[16,[19]],[16,[19,20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[16,[20]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[21]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[17,[22]],[18,[23]],[18,[23]],[18,[23]],[18,[23]],[18,[23]],[18,[23]],[18,[23]],[18,[23]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24]],[18,[24,25]],[18,[25]],[18,[25]],[19,[25]],[19,[25]],[19,[25]],[19,[25]],[19,[25]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[26]],[19,[27]],[19,[27]],[19,[27]],[19,[27]],[19,[27]],[20,[27]],[20,[27]],[20,[27]],[20,[27,28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28]],[20,[28,29]],[20,[29]],[20,[29]],[20,[29]],[20,[29]],[20,[29]],[21,[29]],[21,[29]],[21,[29,30]],[21,[30]],[21,[30]],[21,[30]],[21,[30]],[21,[30]],[21,[30]],[21,[31]],[21,[31]],[21,[31]],[21,[31]],[21,[32]],[21,[32]],[21,[32]],[21,[33]],[21,[33]],[21,[33]],[21,[33]],[22,[33]],[22,[33]],[22,[33]],[22,[33]],[22,[33]],[22,[33]],[22,[34]],[22,[34]],[22,[34]],[22,[34]],[22,[34]],[22,[34]],[22,[34,35]],[22,[35]],[22,[35]],[22,[35]],[22,[35]],[22,[35]],[22,[35,36]],[22,[36]],[23,[36]],[23,[36]],[23,[36]],[23,[36]],[23,[37]],[23,[37]],[23,[37]],[23,[37]],[23,[37]],[23,[37]],[23,[37]],[23,[38]],[23,[38]],[23,[38]],[23,[38]],[23,[38]],[23,[38,39]],[23,[39]],[23,[39]],[23,[39]],[24,[39]],[24,[39]],[24,[39]],[24,[39]],[24,[39]],[24,[39,40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[40]],[24,[41]],[24,[41]],[24,[41]],[24,[41]],[24,[41]],[25,[41]],[25,[42]],[25,[42]],[25,[42]],[25,[42]],[25,[42]],[25,[42]],[25,[42,43]],[25,[43]],[25,[43]],[25,[43]],[25,[43]],[25,[43]],[25,[43]],[25,[44]],[25,[44]],[25,[44]],[25,[45]],[25,[45]],[25,[45]],[25,[45,46]],[26,[46]],[26,[46]],[26,[46]],[26,[46]],[26,[47]],[26,[47]],[26,[47]],[26,[47]],[26,[48]],[26,[48]],[26,[48]],[26,[48]],[26,[48,49]],[26,[49]],[26,[49]],[26,[50]],[26,[50]],[26,[50,51]],[26,[51]],[27,[51]],[27,[51,52]],[27,[52]],[27,[52]],[27,[53]],[27,[53]],[27,[53,54]],[27,[54]],[27,[54]],[27,[54,55]],[27,[55]],[27,[55]],[27,[55,56]],[27,[56]],[27,[56]],[27,[56,57]],[27,[57]],[27,[57]],[27,[57]],[27,[57]],[28,[58]],[28,[58]],[28,[58]],[28,[58,59]],[28,[59]],[28,[59]],[28,[59]],[28,[60]],[28,[60]],[28,[60,61]],[28,[61]],[28,[62]],[28,[62,63]],[28,[63]],[28,[64]],[28,[64]],[28,[65]],[28,[65]],[28,[66]],[28,[66]],[29,[67]],[29,[67]],[29,[67,68]],[29,[68]],[29,[68,69]],[29,[69]],[29,[69,70]],[29,[70]],[29,[70,71]],[29,[71]],[29,[72]],[29,[72]],[29,[73]],[29,[73,74]],[29,[74]],[29,[74,75]],[29,[75,76]],[29,[76]],[29,[76,77]],[29,[77]],[30,[78]],[30,[78,79]],[30,[79]],[30,[80]],[30,[81]],[30,[82,83]],[30,[83]],[30,[83,84]],[30,[85]],[30,[86,87]],[30,[87,88]],[30,[89]],[30,[89,90]],[30,[91,92]],[30,[92,93,94]],[30,[95,96]],[30,[97,98]],[30,[98,99,100]],[30,[100,101,102]],[30,[103,104,105]],[30,[106,107,108]],[30,[109,110,111]],[30,[112,113,114]]]; // [juz, [surahs on the page]] for pages 1..604
const SURAH_START = [0,1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604]; // first page of each surah (index = surah number)
const DEFAULTS = {hijriOffset:0, fastOwedAdded:0, quranGoal:4, readingPage:1, khatmas:0, hifz:{}, hifzCurrent:null, gymGoal:4, workCapacity:40, qadaMadeUp:0, budgets:{}, savings:[], favDuas:[]};

/* ---------- date helpers (all days are Cairo calendar days) ---------- */
const keyFmt = new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit",day:"2-digit"});
const todayKey = () => keyFmt.format(new Date());
const parseKey = k => { const [y,m,d] = k.split("-").map(Number); return {y,m,d}; };
const keyDate = k => { const {y,m,d} = parseKey(k); return new Date(Date.UTC(y,m-1,d,10)); };
const addDays = (k,n) => { const {y,m,d} = parseKey(k); return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10); };
const dow = k => keyDate(k).getUTCDay(); // 0 Sunday … 6 Saturday
const weekStart = k => addDays(k, -((dow(k)+1)%7)); // weeks start on Saturday
const monthKey = k => k.slice(0,7);
const diffDays = (a,b) => Math.round((keyDate(b)-keyDate(a))/86400000);
const fmtDay = (k,o) => keyDate(k).toLocaleDateString(loc(),Object.assign({timeZone:TZ},o));
/* The native date control prints in the device's locale, not the app's language: on a phone set to English it shows
   12/05/2026 in the middle of an Arabic screen, which reads as the wrong date (#84). The input keeps the picking, the form's
   own name and its validation; the text the person reads is ours, day then month then year in Arabic, and English keeps its
   own order. Same pattern as the day picker on Today: a transparent input laid over our own label. */
const dfLabel = v => v ? esc(fmtDay(v,{day:"numeric",month:"long",year:"numeric"})) : esc(L("اختار تاريخ","Pick a date"));
/* times are always shown on a 12-hour clock: 5:04 ص / 5:04 AM */
const fmtTime = d => LANG==="en" ? d.toLocaleTimeString("en-US",{timeZone:TZ,hour:"numeric",minute:"2-digit",hour12:true}) : d.toLocaleTimeString("ar-EG-u-nu-latn",{timeZone:TZ,hour:"numeric",minute:"2-digit",hour12:true});
/* a stored "HH:MM" (or a whole hour, 0-24) on the same 12-hour clock, for settings lists */
const fmtHM = v => { const [h, m] = typeof v === "number" ? [v % 24, 0] : String(v).split(":").map(Number), h12 = h % 12 || 12, mm = String(m || 0).padStart(2, "0");
  return LANG === "en" ? `${h12}:${mm} ${h < 12 ? "AM" : "PM"}` : `${h12}:${mm} ${h < 12 ? "ص" : "م"}`; };
const hijOff = () => +((state.settings||{}).hijriOffset||0);
let hijFmt = null; const hijCache = {};
function hijri(k){
  const kk = addDays(k, hijOff()); if (hijCache[kk]) return hijCache[kk];
  try { hijFmt = hijFmt || new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{timeZone:TZ,day:"numeric",month:"numeric",year:"numeric"});
    const p = {}; hijFmt.formatToParts(keyDate(kk)).forEach(x=>{ p[x.type] = x.value; });
    return hijCache[kk] = {d:parseInt(p.day,10), m:parseInt(p.month,10), y:parseInt(p.year,10)}; }
  catch(e){ return hijCache[kk] = {d:0,m:0,y:0}; }
}
const hijriText = k => { const h = hijri(k); return h.m ? `${h.d} ${HIJRI_AR[h.m-1]} ${h.y} هـ` : ""; };
const daysWord = n => n===1 ? "يوم واحد" : n===2 ? "يومين" : n<=10 ? `${n} أيام` : `${n} يومًا`;
const inDays = n => n===0 ? L("اليوم","today") : n===1 ? L("غدًا","tomorrow") : L(`بعد ${daysWord(n)}`, `in ${n} days`);
function fastInfo(k){
  const h = hijri(k), w = dow(k), notes = []; let no = false;
  if (h.m===10 && h.d===1){ notes.push(L("عيد الفطر: لا صيام اليوم","Eid al-Fitr: no fasting today")); no = true; }
  else if (h.m===12 && h.d>=10 && h.d<=13){ notes.push(h.d===10?L("عيد الأضحى: لا صيام اليوم","Eid al-Adha: no fasting today"):L("أيام التشريق: لا صيام اليوم","Days of Tashreeq: no fasting today")); no = true; }
  else {
    if (h.m===9) notes.push(L("رمضان","Ramadan"));
    if (h.m===12 && h.d===9) notes.push(L("يوم عرفة: من أفضل أيام الصيام","Day of Arafah: a highly recommended fast"));
    else if (h.m===12 && h.d<9) notes.push(L("العشر الأوائل من ذي الحجة","First ten days of Dhul Hijjah"));
    if (h.m===1 && (h.d===9||h.d===10)) notes.push(h.d===10?L("عاشوراء","Ashura"):L("تاسوعاء، اليوم السابق لعاشوراء","Tasu'a, the day before Ashura"));
    if (h.m!==9 && h.d>=13 && h.d<=15) notes.push(L(`من الأيام البيض (${h.d} ${HIJRI_AR[h.m-1]})`, `White day (${h.d} ${HIJRI_EN[h.m-1]})`));
    if (h.m!==9 && (w===1||w===4)) notes.push(w===1?L("الاثنين: يُسن صيامه","Monday: a sunnah fasting day"):L("الخميس: يُسن صيامه","Thursday: a sunnah fasting day"));
  }
  return {notes, no};
}
let evCache = {key:"", list:[]};
function upcomingEvents(){
  const t = todayKey(), ck = t+"|"+hijOff(); if (evCache.key === ck) return evCache.list;
  const found = {}, list = []; let white = null;
  for (let i=0;i<400;i++){ const k = addDays(t,i), h = hijri(k);
    for (const e of EVENTS) if (!found[e.en] && h.m===e.m && h.d===e.d){ found[e.en] = 1; list.push({e, k, days:i}); }
    if (!white && h.d===13 && h.m!==9) white = {e:{ar:"الأيام البيض (13–15)", en:"White days (13–15)"}, k, days:i};
    if (Object.keys(found).length===EVENTS.length && white) break; }
  if (white) list.push(white);
  list.sort((a,b)=>a.days-b.days);
  return (evCache = {key:ck, list}).list;
}

/* ---------- prayer times: Egyptian General Authority (Fajr 19.5°, Isha 17.5°), Asr Shafi'i ---------- */
const rad = d=>d*Math.PI/180, deg = r=>r*180/Math.PI;
const fixA = a=>{a-=360*Math.floor(a/360);return a<0?a+360:a}, fixH = a=>{a-=24*Math.floor(a/24);return a<0?a+24:a};
function julian(y,m,d){ if(m<=2){y--;m+=12} const A=Math.floor(y/100),B=2-A+Math.floor(A/4); return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5; }
function sunPos(jd){ const D=jd-2451545, g=fixA(357.529+0.98560028*D), q=fixA(280.459+0.98564736*D);
  const L2=fixA(q+1.915*Math.sin(rad(g))+0.02*Math.sin(rad(2*g))), e=23.439-0.00000036*D;
  const RA=fixH(deg(Math.atan2(Math.cos(rad(e))*Math.sin(rad(L2)),Math.cos(rad(L2))))/15);
  return {decl:deg(Math.asin(Math.sin(rad(e))*Math.sin(rad(L2)))), eqt:q/15-RA}; }
const ptCache = {};
function prayerTimes(k){
  const cfg = prayerCfg(), ck = k + "|" + cfg.key, LAT = cfg.lat, LNG = cfg.lng;
  if (ptCache[ck]) return ptCache[ck];
  const {y,m,d} = parseKey(k), jd = julian(y,m,d)-LNG/(15*24);
  const mid = t=>fixH(12-sunPos(jd+t).eqt);
  const ang = (a,t,ccw)=>{ const s=sunPos(jd+t), n=mid(t);
    const T=deg(Math.acos((-Math.sin(rad(a))-Math.sin(rad(s.decl))*Math.sin(rad(LAT)))/(Math.cos(rad(s.decl))*Math.cos(rad(LAT)))))/15; return n+(ccw?-T:T); };
  const asr = t=>{ const s=sunPos(jd+t); return ang(-deg(Math.atan(1/((cfg.hanafi?2:1)+Math.tan(rad(Math.abs(LAT-s.decl)))))),t); };
  const h = {fajr:ang(cfg.m.fajr,5/24,1), sunrise:ang(0.833,6/24,1), dhuhr:mid(.5)+1/60, asr:asr(13/24), maghrib:ang(0.833,18/24)+1/60};
  h.isha = cfg.m.ishaMin ? h.maghrib + cfg.m.ishaMin/60 : ang(cfg.m.isha,18/24);
  const base = Date.UTC(y,m-1,d), out = {};
  for (const p in h) out[p] = new Date(base+(h[p]-LNG/15)*3600000 + (cfg.adj[p]||0)*60000);
  return ptCache[ck] = out;
}
function nextPrayer(){
  const now = new Date(), k = todayKey(), t = prayerTimes(k);
  for (const p of PRAYERS) if (t[p.k] > now) return {p, at:t[p.k], day:k};
  const k2 = addDays(k,1); return {p:PRAYERS[0], at:prayerTimes(k2).fajr, day:k2};
}
const untilText = ms => { const m = Math.max(0,Math.round(ms/60000)), h = Math.floor(m/60); return h ? L(`${h} س ${m%60} د`, `${h}h ${m%60}m`) : L(`${m} د`, `${m}m`); };

/* ---------- small utils ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone = o => o ? JSON.parse(JSON.stringify(o)) : o;
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
const round1 = v => Math.round(v*10)/10;
const pct = (a,b) => b ? Math.round(a/b*100) : 0;
const nf = v => (Math.round(v*100)/100).toLocaleString("en-US",{maximumFractionDigits:2});

/* ---------- state + storage ---------- */
const state = {days:{}, tasks:{}, wins:{}, goals:{}, money:{}, reviews:{}, courses:{}, contacts:{}, events:{}, debts:{}, ygoals:{}, library:{}, games:{}, roles:{}, qsessions:{}, qplans:{}, settings:{}, goalYear:null, mode:"loading", reviewWeek:null,
  view:"today", day:todayKey(), openPrayer:null, openSurah:null, hifzFilter:"all", hifzSearch:"",
  progEx:null, armed:null, stale:false, moneyMonth:todayKey().slice(0,7), txType:"exp", budgetsOpen:false, adhOpen:false, sunOpen:false, metaOpen:false, fastOpen:false, albumMonth:null,
  juzDl:null, allDl:null, importData:null, mushafPage:null, mushafLink:null, ayaOpen:false, mFocus:false, mushafMode:(()=>{ try { return localStorage.getItem("hayati-mmode") === "text" ? "text" : "page"; } catch(e){ return "page"; } })(), selAya:null, hitAya:null, qSearch:"", qSearchRes:null, duaCat:null, duaCatName:null, duaSearch:""};
/* library (Hayati 3.0): saved, read and answered content. games (3.1): saved game progress and results.
   roles (3.2): life roles with vision, links to existing goals, commitments, tasks and courses, and reflections.
   qsessions (Quran Journey A): dated Quran sessions with their exact passages (docs/quran-journey/A-SPEC.md).
   qplans (Quran Journey B): memorization, consolidation and revision plans (docs/quran-journey/B-SPEC.md).
   All additive: older data and backups simply have none. qplans came with schema 4, so that an older build refuses the data
   instead of saving over it without the plans. */
const COLS = ["days","tasks","wins","goals","money","reviews","courses","contacts","events","debts","ygoals","library","games","roles","qsessions","qplans"];
const LS_KEY = "hayati-v1";
let db = null, downloads = null;
const pending = new Map();
let flushTimer = null, flushing = false;

/* budgets are keyed by stored category names: copied with spread (own keys kept as keys, "__proto__" included), never Object.assign */
/* hifz is the per-surah count of declared memorization, derived from settings.quran (Quran Journey A); settings.hifz is the frozen legacy record */
function S(){ return Object.assign({}, DEFAULTS, state.settings, {hifz:Object.assign({}, quranCounts()), budgets:{...(state.settings.budgets||{})}, savings:clone(state.settings.savings||[])}); }
function applyLocal(path, data){
  const [col,id] = path.split("/");
  if (col === "life") state.settings = data || {};
  else { if (data) state[col][id] = data; else delete state[col][id]; if (col === "library") state.libVer = (state.libVer || 0) + 1; }
}
function put(path, data){
  pending.set(path, data);
  applyLocal(path, data);
  scheduleRender();
  clearTimeout(flushTimer);
  /* A hidden page can be discarded at any moment: write now instead of in 500 ms (also covers changes made by other
     pagehide/visibilitychange handlers, which run after the listeners below) */
  /* Local mode is a synchronous localStorage write, so there is nothing to debounce: flush now and the record exists
     before the caller can tell the user it was saved. Without this, a record acknowledged at once was stored up to
     500 ms later, and a process killed inside that window lost it (Mobile 0, process death). Database mode still
     coalesces, because there the write is a network call and a burst of edits would be a burst of requests. */
  if (document.visibilityState === "hidden" && !flushing) flush();
  else if (!db) flush();
  else flushTimer = setTimeout(flush, 500);
}
/* A change made in the last half second before the tab was hidden or closed used to wait for the timer and be lost.
   In local mode flush() reaches saveLocal(), a synchronous localStorage write, before its first await, so this call
   completes before the page goes away. */
function flushOnHide(){ if (!pending.size || flushing) return; clearTimeout(flushTimer); flush(); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushOnHide(); });
window.addEventListener("pagehide", flushOnHide);
async function flush(){
  if (flushing){ clearTimeout(flushTimer); flushTimer = setTimeout(flush, 300); return; }
  flushing = true; let ok = true;
  const items = [...pending]; pending.clear();
  if (db){
    for (const [path,data] of items){
      try { data ? await db.doc(path).set(data) : await db.doc(path).delete(); }
      catch(e){
        if (e && e.code === "unavailable"){ try { await new Promise(r=>setTimeout(r,800+Math.random()*800)); data ? await db.doc(path).set(data) : await db.doc(path).delete(); continue; } catch(e2){} }
        ok = false; toast(e && e.code === "quota_exceeded" ? L("المساحة ممتلئة. احذف بعض البيانات القديمة.","Storage is full. Delete some old entries.") : L("لم يتم حفظ التغيير. تأكد من الاتصال بالإنترنت.","Couldn't save that change. Check your connection."));
      }
    }
  } else if (!saveLocal(items)){ ok = false; restoreFromStorage(); toast(L("ما اتحفظش التغيير على الجهاز ده واتلغى. ممكن المساحة تكون مليانة.","The change wasn't saved on this device and was undone. Storage may be full.")); render(); }
  else if (state.mergedExternal){ state.mergedExternal = false; toast(L("اتحدّثت بياناتك من نافذة تانية مفتوحة.","Your data was updated from another open window.")); render(); }
  flushing = false;
  return ok;
}
async function saveNow(){ clearTimeout(flushTimer); while (flushing) await new Promise(r => setTimeout(r, 50)); return flush(); }
/* ---------- Phase 1: data protection (schema version, backup with photos, safe import) ---------- */
const SCHEMA_VERSION = 4;
const SNAP_KEY = "hayati-v1.pre-import", PREV_KEY = "hayati-v1.pre-v2", BAD_PREFIX = "hayati-v1.corrupt-";
const PREF_KEYS = ["hayati-lang","hayati-mmode","hayati-qsize","hayati-reciter","hayati-insights"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, DHIKR_RE = /^hayati-dhikr-\d{4}-\d{2}-\d{2}$/;
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/, MAX_IMPORT_BYTES = 200*1024*1024, MAX_PHOTO_CHARS = 4*1024*1024;
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const BAD_KEYS = new Set(["__proto__","constructor","prototype"]);
const stripBad = v => Array.isArray(v) ? v.map(stripBad) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => !BAD_KEYS.has(k)).map(([k,x]) => [k, stripBad(x)])) : v;
const MIGRATIONS = { 1: o => o /* v1 -> v2: data shape is unchanged, the file only gains a schemaVersion field */,
  /* v2 -> v3 (Quran Journey A): settings.hifz {surah: N} becomes the canonical ayah ranges settings.quran.mem (N = ayahs 1..N).
     settings.hifz is kept as it was, so a save that never lands loses nothing and the next load converts it again to the same ranges. */
  2: o => { if (isObj(o.settings)) o.settings = HayatiQuran.migrateSettings(o.settings, new Date().toISOString()); return o; },
  /* v3 -> v4 (Quran Journey B): the new collection qplans. Nothing is converted: a store from schema 3 simply has no plans, and
     no plan or session is made from old records. The bump only stops an older build from saving over the plans. */
  3: o => o };
function migrateData(raw){
  let v = Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 1;
  if (v > SCHEMA_VERSION) return null;
  while (v < SCHEMA_VERSION){ raw = MIGRATIONS[v](raw); v++; }
  raw.schemaVersion = SCHEMA_VERSION; return raw;
}
let lastText = null; /* the exact text this tab last read or wrote; if storage differs, another tab wrote in between */
const adoptText = text => { const raw = JSON.parse(text); if (!isObj(raw) || !Number.isInteger(raw.schemaVersion) || raw.schemaVersion > SCHEMA_VERSION) return false;
  const m = migrateData(clone(raw)); if (!m) return false; COLS.forEach(c => { state[c] = isObj(m[c]) ? m[c] : {}; }); state.settings = isObj(m.settings) ? m.settings : {}; return true; };
/* A failed save puts memory back to what storage still holds, so the screen never shows a change that is not stored. */
function restoreFromStorage(){ try { const t = localStorage.getItem(LS_KEY); if (t !== null) adoptText(t); } catch(e){} }
/* Per-document merge, never a silent whole-store overwrite: if another tab saved first, start from its data and re-apply only the documents this tab changed (those documents are last-write-wins). */
function saveLocal(items){
  if (state.noSave) return false;
  try { if (items && items.length){ const cur = localStorage.getItem(LS_KEY);
      if (cur !== null && lastText !== null && cur !== lastText && adoptText(cur)){ items.forEach(([pa,d]) => applyLocal(pa, d)); state.mergedExternal = true; } }
    const o = {schemaVersion:SCHEMA_VERSION, settings:state.settings}; COLS.forEach(c => { o[c] = state[c]; });
    const s = JSON.stringify(o); localStorage.setItem(LS_KEY, s); const okw = localStorage.getItem(LS_KEY) === s; if (okw) lastText = s; return okw; } catch(e){ return false; }
}
/* another tab saved while this one is idle: take its data and redraw */
window.addEventListener("storage", e => { if (e.key !== LS_KEY || e.newValue === null || pending.size || flushing || state.noSave) return; try { if (adoptText(e.newValue)){ lastText = e.newValue; render(); } } catch(err){} });
function startLocal(){
  state.mode = "local";
  let text = null; try { text = localStorage.getItem(LS_KEY); } catch(e){}
  lastText = text;
  if (text){
    let raw = null;
    try { raw = JSON.parse(text); if (!isObj(raw)) throw 0; } catch(e){
      try { localStorage.setItem(BAD_PREFIX + Date.now(), text); } catch(e2){}
      state.recovery = "corrupt"; raw = null;
    }
    if (raw){
      const hadVersion = Number.isInteger(raw.schemaVersion);
      const m = migrateData(clone(raw));
      if (!m){ state.recovery = "newer"; state.noSave = true; }
      else {
        if (!hadVersion){ try { if (localStorage.getItem(PREV_KEY) === null) localStorage.setItem(PREV_KEY, text); } catch(e){} }
        for (const c of COLS) state[c] = isObj(m[c]) ? m[c] : {};
        state.settings = isObj(m.settings) ? m.settings : {};
      }
    }
  }
  render();
}
function idbAll(){
  return new Promise(res => { try { const rq = indexedDB.open("hayati-photos", 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore("photos"); };
    rq.onerror = () => res({});
    rq.onsuccess = () => { const out = {}; try { const cur = rq.result.transaction("photos").objectStore("photos").openCursor();
      cur.onsuccess = e => { const c = e.target.result; if (c){ out[c.key] = c.value; c.continue(); } else { rq.result.close(); res(out); } };
      cur.onerror = () => res(out); } catch(e){ res(out); } };
  } catch(e){ res({}); } });
}
function idbWrite(entries, removeKeys){
  return new Promise(res => { try { const rq = indexedDB.open("hayati-photos", 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore("photos"); };
    rq.onerror = () => res(false);
    rq.onsuccess = () => { try { const tx = rq.result.transaction("photos","readwrite"), st = tx.objectStore("photos");
      for (const [k,v] of Object.entries(entries||{})) st.put(v, k);
      for (const k of (removeKeys||[])) st.delete(k);
      tx.oncomplete = () => { rq.result.close(); res(true); }; tx.onerror = tx.onabort = () => res(false); } catch(e){ res(false); } };
  } catch(e){ res(false); } });
}
async function buildBackup(){
  const o = {format:"hayati-backup", schemaVersion:SCHEMA_VERSION, appVersion:APP_VERSION, exported:new Date().toISOString(), settings:state.settings};
  COLS.forEach(c => { o[c] = state[c]; });
  o.dhikr = {}; o.prefs = {};
  try { for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i);
    if (DHIKR_RE.test(k)){ try { o.dhikr[k] = JSON.parse(localStorage.getItem(k)); } catch(e){} } }
    for (const k of PREF_KEYS){ const v = localStorage.getItem(k); if (v !== null) o.prefs[k] = v; } } catch(e){}
  o.photos = await idbAll();
  return o;
}
function validateBackup(d){
  const errors = [], warnings = [];
  if (!isObj(d)) return {ok:false, errors:["not-an-object"]};
  if (d.format !== undefined && d.format !== "hayati-backup") errors.push("wrong-format");
  if (!("days" in d || "settings" in d)) errors.push("no-data");
  const v = d.schemaVersion === undefined ? 1 : d.schemaVersion;
  if (!Number.isInteger(v) || v < 1) errors.push("bad-version");
  else if (v > SCHEMA_VERSION) errors.push("newer-version");
  const clean = {schemaVersion:v, exported: typeof d.exported === "string" ? d.exported.slice(0,40) : ""};
  for (const c of COLS){ const x = d[c]; if (x === undefined || x === null) clean[c] = {}; else if (isObj(x)) clean[c] = stripBad(x); else errors.push("bad-"+c); }
  if (d.settings === undefined || d.settings === null) clean.settings = {}; else if (isObj(d.settings)) clean.settings = stripBad(d.settings); else errors.push("bad-settings");
  if (errors.length) return {ok:false, errors, warnings};
  for (const k of Object.keys(clean.days || {})) if (!DAY_RE.test(k)){ delete clean.days[k]; warnings.push("skipped-day"); }
  /* Quran Journey A: memorization ranges and session records are checked pair by pair, and an older backup's settings.hifz is
     converted on the way in (the same conversion as MIGRATIONS[2]) */
  if (clean.settings.quran === null) delete clean.settings.quran;
  else if (clean.settings.quran !== undefined){ const q = HayatiQuran.cleanQuran(clean.settings.quran);
    if (q){ clean.settings.quran = q.q; if (q.bad) warnings.push("skipped-ranges:"+q.bad); } else { delete clean.settings.quran; warnings.push("skipped-quran"); } }
  clean.settings = HayatiQuran.migrateSettings(clean.settings, new Date().toISOString());
  let badSess = 0; for (const [k, r] of Object.entries(clean.qsessions)){ const c = HayatiQuran.cleanSession(r, k); if (c) clean.qsessions[k] = c; else { delete clean.qsessions[k]; badSess++; } }
  if (badSess) warnings.push("skipped-sessions:"+badSess);
  /* Quran Journey B: plans are checked field by field (HayatiPlan.cleanPlan) */
  let badPlans = 0; for (const [k, r] of Object.entries(clean.qplans)){ const c = HayatiPlan.cleanPlan(r, k); if (c) clean.qplans[k] = c; else { delete clean.qplans[k]; badPlans++; } }
  if (badPlans) warnings.push("skipped-plans:"+badPlans);
  clean.photos = {}; let badPhotos = 0;
  if (isObj(d.photos)) for (const [k,val] of Object.entries(d.photos)){ if (DAY_RE.test(k) && typeof val === "string" && val.length <= MAX_PHOTO_CHARS && PHOTO_RE.test(val)) clean.photos[k] = val; else badPhotos++; }
  if (badPhotos) warnings.push("skipped-photos:"+badPhotos);
  clean.dhikr = {}; if (isObj(d.dhikr)) for (const [k,val] of Object.entries(d.dhikr)){ if (DHIKR_RE.test(k) && isObj(val) && Object.values(val).every(n => Number.isFinite(n))) clean.dhikr[k] = stripBad(val); }
  clean.prefs = {}; if (isObj(d.prefs)){ const p = d.prefs;
    if (p["hayati-lang"] === "ar" || p["hayati-lang"] === "en") clean.prefs["hayati-lang"] = p["hayati-lang"];
    if (p["hayati-mmode"] === "page" || p["hayati-mmode"] === "text") clean.prefs["hayati-mmode"] = p["hayati-mmode"];
    if (Number.isFinite(+p["hayati-qsize"])) clean.prefs["hayati-qsize"] = String(Math.min(40, Math.max(18, +p["hayati-qsize"])));
    if (typeof p["hayati-reciter"] === "string" && /^[\w.-]{1,60}$/.test(p["hayati-reciter"])) clean.prefs["hayati-reciter"] = p["hayati-reciter"];
    if (typeof p["hayati-insights"] === "string"){ const v = insCleanPrefs(p["hayati-insights"]); if (v) clean.prefs["hayati-insights"] = v; } }
  const summary = {}; for (const c of COLS) summary[c] = Object.keys(clean[c]).length;
  summary.photos = Object.keys(clean.photos).length; summary.dhikr = Object.keys(clean.dhikr).length;
  return {ok: !errors.length, errors, warnings, clean, summary};
}
function fillMissing(cur, imp){
  if (!isObj(cur)) return cur === undefined ? imp : cur;
  const out = Object.assign({}, cur);
  for (const [k,v] of Object.entries(imp || {})){ if (!(k in out)) out[k] = v; else if (isObj(out[k]) && isObj(v)) out[k] = fillMissing(out[k], v); }
  return out;
}
function downloadText(name, text, type){
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type:type||"application/json"})); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function applyImport(mode){
  const imp = state.importData; state.importData = null; if (!imp) return;
  const d = imp.clean;
  // 1. keep a recoverable copy of the current data, in the browser and as a downloaded file
  const snapshot = JSON.stringify({at:new Date().toISOString(), settings:state.settings, cols:Object.fromEntries(COLS.map(c => [c, state[c]]))});
  let snapOk = true; try { localStorage.setItem(SNAP_KEY, snapshot); snapOk = localStorage.getItem(SNAP_KEY) === snapshot; } catch(e){ snapOk = false; }
  if (!snapOk){ toast(L("ما قدرتش أحفظ نسخة أمان قبل الاستيراد، فالاستيراد اتلغى. بياناتك زي ما هي.","Couldn't save a safety copy first, so the import was cancelled. Your data is unchanged.")); render(); return; }
  try { const cur = await buildBackup(); downloadText(`hayati-before-import-${todayKey()}.json`, JSON.stringify(cur)); } catch(e){}
  // 2. apply in memory, then persist; roll back if persisting fails
  const before = {settings:state.settings, cols:Object.fromEntries(COLS.map(c => [c, state[c]]))};
  const oldPhotos = await idbAll();
  if (mode === "replace"){ COLS.forEach(c => { state[c] = d[c]; }); state.settings = d.settings; }
  else { COLS.forEach(c => { state[c] = c === "days" ? fillMissing(state[c], d[c]) : Object.assign({}, d[c], state[c]); }); state.settings = fillMissing(state.settings, d.settings);
    /* memorization merges per surah: a surah this device has keeps its passages, a surah it lacks comes from the backup */
    const q = HayatiQuran.mergeQuran(before.settings, d.settings, new Date().toISOString()); if (q) state.settings = Object.assign({}, state.settings, {quran: q}); }
  if (!saveLocal()){ COLS.forEach(c => { state[c] = before.cols[c]; }); state.settings = before.settings; saveLocal(); toast(L("الاستيراد فشل وبياناتك رجعت زي ما كانت.","Import failed and your data was restored to how it was.")); render(); return; }
  const toWrite = mode === "replace" ? d.photos : Object.fromEntries(Object.entries(d.photos).filter(([k]) => !(k in oldPhotos)));
  await idbWrite(toWrite);
  try { for (const [k,v] of Object.entries(d.dhikr)){ if (mode === "replace" || localStorage.getItem(k) === null) localStorage.setItem(k, JSON.stringify(v)); }
    if (mode === "replace") for (const [k,v] of Object.entries(d.prefs)) localStorage.setItem(k, v); } catch(e){}
  Object.entries(toWrite).forEach(([k,v]) => { IDB.cache[k] = v; });
  state.undo = {oldPhotos, newKeys:Object.keys(toWrite)};
  toast(L("تم استيراد بياناتك ✓","Your data was imported ✓")); render();
}
async function undoImport(){
  let snap = null; try { snap = JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); } catch(e){}
  if (!snap || !isObj(snap.cols)){ toast(L("مفيش نسخة أمان للرجوع ليها.","No safety copy to go back to.")); return; }
  COLS.forEach(c => { state[c] = isObj(snap.cols[c]) ? snap.cols[c] : {}; }); state.settings = isObj(snap.settings) ? snap.settings : {};
  const u = state.undo; state.undo = null;
  if (u){ const restore = {}, remove = []; for (const k of u.newKeys){ if (k in u.oldPhotos) restore[k] = u.oldPhotos[k]; else remove.push(k); } await idbWrite(restore, remove); remove.forEach(k => { delete IDB.cache[k]; }); Object.assign(IDB.cache, restore); }
  saveLocal(); toast(L("رجعت بياناتك لقبل الاستيراد.","Your data is back to before the import.")); render();
}
function importBanner(){
  const im = state.importData, s = im.summary;
  const n = L(`${s.days} يوم، ${s.tasks} مهمة، ${s.money} حركة مالية، ${s.photos} صورة`, `${s.days} days, ${s.tasks} tasks, ${s.money} money entries, ${s.photos} photos`);
  const w = im.warnings && im.warnings.length ? ` ${L("(في عناصر اتخطت لأنها مش صالحة)","(some invalid items were skipped)")}` : "";
  return `<div class="banner row" style="gap:8px;flex-wrap:wrap"><span style="flex:1 1 240px">${L("النسخة الاحتياطية فيها:","This backup has:")} ${esc(n)}${esc(w)}${im.clean.exported ? ` · ${esc(im.clean.exported.slice(0,10))}` : ""}. ${L("الدمج بيضيف الناقص ويسيب بياناتك الحالية. الاستبدال بيحط النسخة مكانها. في الحالتين بيتحفظ ملف بنسختك الحالية الأول.","Merge adds what's missing and keeps your current data. Replace puts the backup in its place. Either way your current data is saved to a file first.")}</span><button class="btn sm primary" data-act="import-merge">${L("دمج","Merge")}</button><button class="btn sm" data-act="import-replace">${L("استبدال","Replace")}</button><button class="btn sm" data-act="import-no">${L("إلغاء","Cancel")}</button></div>`;
}
function recoveryBanner(){
  if (state.undo) return `<div class="banner row" style="gap:8px"><span style="flex:1">${L("تم الاستيراد.","Import done.")}</span><button class="btn sm" data-act="import-undo">${L("تراجع","Undo")}</button><button class="btn sm" data-act="undo-dismiss">${L("تمام","OK")}</button></div>`;
  if (state.recovery === "corrupt") return `<div class="banner row" style="gap:8px"><span style="flex:1">${L("بياناتك المحفوظة ما اتقرتش. حفظت نسخة منها على الجهاز ولسه ما اتمسحتش.","Your saved data couldn't be read. A copy of it was kept on this device and has not been deleted.")}</span><button class="btn sm" data-act="dl-corrupt">${L("نزّل النسخة","Download copy")}</button></div>`;
  if (state.recovery === "newer") return `<div class="banner">${L("بياناتك محفوظة بنسخة أحدث من التطبيق. التطبيق مش هيكتب فوقها. حدّث التطبيق.","Your data was saved by a newer version of the app. This version will not write over it. Update the app.")}</div>`;
  return "";
}
function withPending(col, map){
  for (const [path,data] of pending){ const [c,id] = path.split("/"); if (c===col){ if (data) map[id]=data; else delete map[id]; } }
  return map;
}
function startDb(){
  state.mode = "db";
  let first = 0; const need = COLS.length+1;
  const timer = setTimeout(()=>{ state.stale = true; scheduleRender(); }, 10000);
  const got = snap => { if (!snap.metadata.fromCache && ++first >= need){ clearTimeout(timer); if (state.stale){ state.stale=false; } } };
  const fail = e => { clearTimeout(timer); if (e && e.code === "revoked"){ state.mode = "private"; } else toast(L("انقطع الاتصال ببياناتك. أعد تحميل الصفحة.","Lost connection to your data. Reload the page.")); scheduleRender(); };
  for (const col of COLS){
    const q = col === "days" ? db.collection("days").orderBy("date","desc").limit(1000) : db.collection(col);
    q.onSnapshot(snap => { const map = {}; snap.docs.forEach(d => { map[d.id] = clone(d.data()); }); state[col] = withPending(col, map); got(snap); scheduleRender(); }, fail);
  }
  db.doc("life/settings").onSnapshot(snap => {
    let s = snap.exists ? clone(snap.data()) : {};
    if (pending.has("life/settings")) s = pending.get("life/settings") || {};
    state.settings = s; got(snap); scheduleRender();
  }, fail);
  render();
}
async function boot(){
  idbOpen();
  const c = window.claude;
  /* local mode has its data in localStorage already: load it, then paint once */
  if (!c || typeof c.use !== "function"){ startLocal(); return; }
  render();
  const [d,u,dl] = await Promise.all([c.use("db").catch(()=>null), c.use("user").catch(()=>null), c.use("downloads").catch(()=>null)]);
  downloads = dl;
  if (u){ try { if ((await u.isOwner()) === false){ state.mode = "private"; render(); return; } } catch(e){} }
  if (!d){ startLocal(); return; }
  db = d; startDb();
}

/* ---------- domain helpers ---------- */
function getDay(k){ return clone(state.days[k]) || {date:k}; }
/* Qada (3.3 brief, section 5): recording a prayer as missed used to raise the "qada still owed" number at once, so the
   app created a debt the person never confirmed. Now the list of owed prayers is explicit: `settings.qadaMissed`
   ({"2026-12-05|fajr": 1}). Until the person confirms the first one, the list is derived from the history exactly as
   before, so the number on screen does not change on upgrade and no stored record is rewritten. */
function qadaSeed(){ const out = {}; for (const [dk, d] of Object.entries(state.days || {})){ const p = (d && d.prayers) || {};
    for (const x of PRAYERS) if (p[x.k] === "missed") out[dk + "|" + x.k] = 1; } return out; }
function qadaList(){ const q = S().qadaMissed; return q && typeof q === "object" ? q : qadaSeed(); }
function qadaOwed(){ return Math.max(0, Object.keys(qadaList()).length - (S().qadaMadeUp || 0)); }
function qadaAdd(k, p){ const q = Object.assign({}, qadaList()); q[k + "|" + p] = 1; saveSettings({qadaMissed: q}); }
function qadaSkip(k, p){ const q = Object.assign({}, qadaList()); delete q[k + "|" + p]; saveSettings({qadaMissed: q}); }
/* a prayer that is no longer missed cannot be owed any more (only the explicit list is touched) */
function qadaDrop(k, p){ const cur = S().qadaMissed; if (!cur || typeof cur !== "object" || !(k + "|" + p in cur)) return;
  const q = Object.assign({}, cur); delete q[k + "|" + p]; saveSettings({qadaMissed: q}); }
function saveDay(k, day){ day.date = k; put("days/"+k, day); }
/* [from, to] in whole hours, default 9 to 17; null when the person said they don't work */
function workHours(){ const w = state.settings.workHours; if (w === false) return null; return Array.isArray(w) && w.length === 2 && w.every(Number.isFinite) && w[0] < w[1] ? w : [9, 17]; }
function saveSettings(patch){ put("life/settings", Object.assign({}, state.settings, patch)); }
const quranOf = k => Object.assign({read:0,rev:0,newA:0}, (state.days[k]||{}).quran||{});
const tasksArr = () => Object.entries(state.tasks).map(([id,t])=>Object.assign({id},t));
const winsArr = () => Object.entries(state.wins).map(([id,t])=>Object.assign({id},t));
const goalsArr = () => Object.entries(state.goals).map(([id,t])=>Object.assign({id},t));
/* recurring commitments of non-family roles (3.2) use circle "self": they belong to the Roles page, not to "Family and friends" */
const peopleGoalsArr = () => goalsArr().filter(g => g.circle !== "self");
/* the juz is written out in words, the way the print names it: الجزء الأول ... الجزء الثلاثون */
const JUZ_WORDS_AR = ["الأول","الثاني","الثالث","الرابع","الخامس","السادس","السابع","الثامن","التاسع","العاشر",
  "الحادي عشر","الثاني عشر","الثالث عشر","الرابع عشر","الخامس عشر","السادس عشر","السابع عشر","الثامن عشر","التاسع عشر","العشرون",
  "الحادي والعشرون","الثاني والعشرون","الثالث والعشرون","الرابع والعشرون","الخامس والعشرون","السادس والعشرون","السابع والعشرون","الثامن والعشرون","التاسع والعشرون","الثلاثون"];
const juzWords = n => L("الجزء " + (JUZ_WORDS_AR[n-1] || n), "Juz " + n);
const juzOf = page => { let j = 1; for (let i=0;i<30;i++) if (JUZ_START[i] <= page) j = i+1; return j; };
const hifzTotal = h => Object.entries(h).reduce((a,[n,v])=>a+clamp(v,0,AYAHS[n-1]||0),0);
const e1rm = (kg,reps) => kg*(1+reps/30);

/* ---------- Quran Journey A: declared memorization and Quran sessions (docs/quran-journey/A-SPEC.md) ----------
   settings.quran.mem, canonical ayah ranges (js/quran-core.js), is the only source of truth for memorization, and quranWrite() is its only
   writer. Until it exists, the inventory is derived from the legacy settings.hifz, which nothing writes any more. Sessions are separate
   records: nothing here derives one from the other, or from the day totals. */
let quranMemo = {q: null, h: null, mem: [], counts: {}};
/* the current inventory (canonical set; never mutate it) */
function quranMem(){ const st = state.settings || {};
  if (quranMemo.q !== st.quran || quranMemo.h !== st.hifz){ const mem = HayatiQuran.inventory(st); quranMemo = {q: st.quran, h: st.hifz, mem, counts: HayatiQuran.perSurah(mem)}; }
  return quranMemo.mem; }
function quranCounts(){ quranMem(); return quranMemo.counts; }
/* fn(current set) -> next set. An unchanged set writes nothing; otherwise the previous set goes first on a list of 10 for quranUndo() */
function quranWrite(fn){
  const cur = quranMem(), next = HayatiQuran.normalize(fn(cur));
  if (HayatiQuran.equals(cur, next)) return false;
  const st = state.settings, at = new Date().toISOString(), c = HayatiQuran.cleanQuran(st.quran);
  const base = c ? c.q : HayatiQuran.migrateSettings(Object.assign({}, st, {quran: undefined}), at).quran || {v: 1, mem: [], at, undo: []};
  saveSettings({quran: Object.assign({}, base, {mem: next, at, undo: [{at, mem: cur}].concat(base.undo || []).slice(0, 10)})});
  return true;
}
function quranUndo(){ const c = HayatiQuran.cleanQuran(state.settings.quran); if (!c || !c.q.undo.length) return false;
  const [u, ...rest] = c.q.undo; saveSettings({quran: Object.assign({}, c.q, {mem: u.mem, at: new Date().toISOString(), undo: rest})}); return true; }
/* the surah-level controls: +d adds the first d ayahs of surah s not yet held, -d removes the last d held (for ayahs 1..N: N+d and N-d) */
const quranStep = (s, d) => quranWrite(m => d > 0 ? HayatiQuran.addNext(m, s, d) : HayatiQuran.removeLast(m, s, -d));
const quranAyahs = s => HayatiQuran.surahAyahs(quranMem(), s);
const quranNext = s => HayatiQuran.nextAyah(quranMem(), s);
/* qsessions/<id>: dated sessions with the exact passages (no screen writes them yet; Quran Journey B and C will) */
const quranSessionList = () => Object.entries(state.qsessions || {}).map(([k, r]) => HayatiQuran.cleanSession(r, k)).filter(Boolean).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at);
const quranSessionsOn = day => quranSessionList().filter(r => r.day === day);
/* The trusted write. Shorthand: status "done" with no done list means every passage was confirmed. Only here: stored and imported
   records are read by cleanSession, where the status follows the confirmed passages. */
function quranSessionSave(rec){
  if (!isObj(rec)) return null;
  const now = Date.now(), id = typeof rec.id === "string" && rec.id ? rec.id : `qs-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, prev = state.qsessions[id];
  const all = rec.status === "done" && rec.done === undefined ? {done: rec.ranges} : {};
  const r = HayatiQuran.cleanSession(Object.assign({}, rec, all, {at: prev && prev.at || rec.at || now, l: now}), id);
  if (r) put("qsessions/" + id, r); return r;
}
function quranSessionDelete(id){ if (state.qsessions[id]) put("qsessions/" + id, null); }

/* ---------- Quran Journey B: plans (qplans/<id>), docs/quran-journey/B-SPEC.md ----------
   The engine is js/quran-plan.js (pure). These functions are its only writers: a plan is written here, a plan session through
   quranSessionSave, and the inventory only through quranWrite. Progress is never stored; it is read from the confirmed sessions.
   No screen calls them yet (Quran Journey C). */
let quranLen = null; /* characters per ayah, for effort estimates by length; only once quran.json is loaded */
const quranPlanCtx = () => ({today: todayKey(), sessions: quranSessionList(), inv: quranMem(), now: Date.now(),
  len: quranLen || (DATA.quran ? (quranLen = DATA.quran.s.flatMap(s => s.a.map(t => t.length))) : null)});
const quranPlanList = () => Object.entries(state.qplans || {}).map(([k, r]) => HayatiPlan.cleanPlan(r, k)).filter(Boolean).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
const quranPlanGet = id => (typeof id === "string" && state.qplans[id] ? HayatiPlan.cleanPlan(state.qplans[id], id) : null);
/* a new plan (no id, or an unknown one) or a change to a stored one: the stored plan with rec over it, the revision counted */
function quranPlanDraft(rec){
  if (!isObj(rec)) return null;
  const cur = quranPlanGet(rec.id), now = Date.now();
  const id = cur ? cur.id : typeof rec.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(rec.id) ? rec.id : `qp-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {cur, next: HayatiPlan.cleanPlan(Object.assign({}, cur || {}, rec, {id, rev: cur ? cur.rev + 1 : 1, at: cur ? cur.at : now, l: now}), id)};
}
/* what saving rec would do, with nothing written: errors, warnings (overlaps, combined load, unrealistic amounts), the sessions
   kept and dropped, before and after */
function quranPlanPreview(rec){
  const d = quranPlanDraft(rec); if (!d || !d.next) return {errors: [{code: "invalid"}], warnings: [], keep: [], drop: [], plan: null};
  return Object.assign(HayatiPlan.preview(d.cur, d.next, quranPlanCtx(), quranPlanList()), {plan: d.next});
}
/* save after the preview. Refused while it has errors, or when it would run the same track twice over the same passages and
   opt.overlap does not accept that. Sessions with confirmed work are never touched; today's and later empty ones are replanned. */
function quranPlanSave(rec, opt){
  const pv = quranPlanPreview(rec);
  if (!pv.plan || pv.errors.length) return {ok: false, errors: pv.errors, preview: pv};
  if (pv.warnings.some(w => w.code === "overlap-same") && !(opt && opt.overlap)) return {ok: false, errors: [{code: "overlap-not-accepted"}], preview: pv};
  pv.drop.forEach(id => put("qsessions/" + id, null));
  put("qplans/" + pv.plan.id, pv.plan);
  return {ok: true, plan: pv.plan, preview: pv};
}
/* pause, resume or end; always allowed. Pausing or ending removes today's and later sessions that have nothing confirmed. */
function quranPlanState(id, st){
  const cur = quranPlanGet(id); if (!cur || !HayatiPlan.STATES.includes(st)) return null; if (cur.state === st) return cur;
  const next = Object.assign({}, cur, {state: st, rev: cur.rev + 1, l: Date.now()});
  if (st !== "active") HayatiPlan.preview(cur, next, quranPlanCtx(), []).drop.forEach(s => put("qsessions/" + s, null));
  put("qplans/" + id, next); return next;
}
/* pause new memorization while consolidation and revision go on: the ids it paused, so they can be resumed together */
const quranPlansPauseNew = () => quranPlanList().filter(p => p.track === "sabaq" && p.state === "active").map(p => { quranPlanState(p.id, "paused"); return p.id; });
/* a deleted plan's sessions with confirmed work stay: they are history. Today's and later ones with nothing confirmed go, as when
   a plan ends. */
function quranPlanDelete(id){
  const cur = quranPlanGet(id);
  if (cur) HayatiPlan.preview(cur, Object.assign({}, cur, {state: "ended"}), quranPlanCtx(), []).drop.forEach(s => put("qsessions/" + s, null));
  if (state.qplans[id]) put("qplans/" + id, null);
}
const quranPlanStatus = id => { const p = quranPlanGet(id); return p ? HayatiPlan.status(p, quranPlanCtx()) : null; };
const quranPlanDay = d => HayatiPlan.day(quranPlanList(), quranPlanCtx(), d);
const quranPlanLoad = days => HayatiPlan.load(quranPlanList(), quranPlanCtx(), {days});
/* the plan's empty sessions from today on that no longer hold what the plan gives their day (HayatiPlan.tidy). They hold nothing
   confirmed. A proposal is removed; the day's session is made again, under the same id, when it is started. A session started at
   an amount chosen on purpose is replanned at that amount under its id, never removed while the plan has something to give it. */
function quranPlanTidy(p){ const ctx = quranPlanCtx(), t = HayatiPlan.tidy(p, ctx, {any: true, now: ctx.now});
  t.drop.forEach(s => put("qsessions/" + s, null)); t.put.forEach(r => quranSessionSave(r)); }
/* the plan's session for a day (today by default): the open one, or a new record with the next portion. An empty session made
   earlier is replanned when the portion moved, and empty sessions on later days that would repeat it are removed.
   opt: {day, amount (a lighter or heavier day: kept on the session, so a later start without an amount resumes it; the plan's own
   amount clears it), extra (another session after the day's is done), force (a day off)} */
function quranPlanStart(id, opt){
  const p = quranPlanGet(id); if (!p) return null;
  const ctx = quranPlanCtx(), o = Object.assign({}, opt, {now: ctx.now}), rec = HayatiPlan.materialize(p, ctx, o.day || ctx.today, o);
  const cur = rec && state.qsessions[rec.id] ? HayatiQuran.cleanSession(state.qsessions[rec.id], rec.id) : null;
  const out = !rec ? null : cur && JSON.stringify(cur) === JSON.stringify(rec) ? cur : quranSessionSave(rec);
  quranPlanTidy(p);
  return out;
}
/* confirm what was actually done: an explicit list, cut to the session's passages and added to what was already confirmed.
   opt.replace sets it exactly: a correction. A correction that takes passages back from a session of a revision cycle already
   counted as complete reopens that cycle when no other session of it still confirms them (HayatiPlan.afterCorrect); a correction
   never changes the inventory (it has its own undo). opt: {fb, by, marks, note, min, replace,
   inventory: also add the confirmed passages of a new-memorization session to the inventory (through quranWrite)}.
   A manzil cycle advances here when its material is covered. Queueing for consolidation is a separate step: quranPlanQueue. */
function quranPlanConfirm(sessionId, done, opt){
  const s = state.qsessions[sessionId] ? HayatiQuran.cleanSession(state.qsessions[sessionId], sessionId) : null; if (!s) return null;
  const o = opt || {}, extra = {};
  ["fb", "by", "marks", "note", "min"].forEach(k => { if (o[k] !== undefined) extra[k] = o[k]; });
  const rec = quranSessionSave(Object.assign({}, s, extra, {done: HayatiQuran.intersect(o.replace ? done : HayatiQuran.union(s.done, done), s.ranges)}));
  if (!rec) return null;
  const p = rec.plan ? quranPlanGet(rec.plan) : null;
  let plan = p;
  if (p){
    const ctx = quranPlanCtx(), back = HayatiQuran.subtract(s.done, rec.done);
    const fixed = back.length ? HayatiPlan.afterCorrect(p, ctx, rec.cyc || 1, back, ctx.now) : null;
    const up = HayatiPlan.afterConfirm(fixed || p, ctx, ctx.now) || fixed;
    if (up){ put("qplans/" + p.id, up); plan = up; }
  }
  if (o.inventory && rec.kind === "new" && rec.done.length) quranWrite(m => HayatiQuran.union(m, rec.done));
  if (plan) quranPlanTidy(plan);
  return rec;
}
/* add passages to a consolidation plan's queue: [{r, since?, g?}]. Returns {ok, plan, added, waiting, full, pruned}: ok is false
   when some did not fit (the queue is full of unfinished items); nothing waiting is ever removed to make room. */
function quranPlanQueue(id, items){
  const q = quranPlanGet(id); if (!q || q.track !== "sabqi") return null;
  const res = HayatiPlan.enqueue(q, items, quranPlanCtx());
  if (res.plan !== q) put("qplans/" + id, Object.assign({}, res.plan, {l: Date.now()}));
  return Object.assign({ok: !res.full.length}, res);
}
/* suggestions from self-reported feedback (never applied by themselves) */
const quranPlanSuggest = () => HayatiPlan.suggest(quranPlanCtx(), quranPlanList().find(p => p.track === "sabqi" && p.state === "active") || null);
/* after missed days: the candidate plan and its preview; quranPlanSave(candidate) applies it */
function quranPlanRecover(id, mode, opt){
  const p = quranPlanGet(id); if (!p) return null;
  const ctx = quranPlanCtx(), cand = HayatiPlan.recover(p, ctx, mode, opt);
  return {plan: cand, preview: HayatiPlan.preview(p, cand, ctx, quranPlanList())};
}

/* The daily Quran goal that applied on day k. Changing the goal never rewrites past days: the old value is kept as the goal before the change date. */
function quranGoalOn(k){
  const h = (state.settings.quranGoalHistory || []).filter(e => e && typeof e.from === "string" && Number.isFinite(e.goal)).sort((a,b) => a.from < b.from ? -1 : 1);
  let g = null; for (const e of h) if (e.from <= k) g = e.goal;
  return g || S().quranGoal || 1;
}
function setQuranGoal(v){
  const old = S().quranGoal, h = (state.settings.quranGoalHistory || []).filter(e => e && e.from !== todayKey());
  if (v === old && h.length === (state.settings.quranGoalHistory || []).length) return;
  if (!h.length) h.push({from:"0000-01-01", goal:old});
  h.push({from:todayKey(), goal:v}); saveSettings({quranGoal:v, quranGoalHistory:h});
}
function dayScore(k){
  const d = state.days[k] || {}, p = d.prayers || {};
  const pr = PRAYERS.reduce((a,x)=>a+(PSTATUS[p[x.k]]?.pts||0),0);
  const q = quranOf(k), goal = quranGoalOn(k);
  const qu = Math.round(Math.min(q.read/goal,1)*15) + ((q.rev>0||q.newA>0||d.hifzRev)?5:0);
  const gy = (d.workout && (d.workout.ex||[]).length) || d.rest ? 15 : 0;
  const wk = d.off || tasksArr().some(t=>t.doneAt===k) || winsArr().some(w=>w.date===k) ? 10 : 0;
  const fa = peopleGoalsArr().some(g=>(g.checkins||[]).includes(k)) ? 5 : 0;
  return {total:pr+qu+gy+wk+fa, pr, qu, gy, wk, fa};
}
/* how many things were recorded that day (a tally, not a grade; a missing record is never a failure) */
function recordedCount(k){
  const d = state.days[k] || {}, p = d.prayers || {};
  let n = PRAYERS.filter(x => p[x.k] && p[x.k] !== "missed").length;
  if (quranOf(k).read > 0) n++;
  if ((d.workout && (d.workout.ex||[]).length) || d.rest) n++;
  if (d.off || tasksArr().some(t=>t.doneAt===k) || winsArr().some(w=>w.date===k)) n++;
  if (peopleGoalsArr().some(g=>(g.checkins||[]).includes(k))) n++;
  return n;
}
function allFive(k){ const p = (state.days[k]||{}).prayers||{}; return PRAYERS.every(x=>p[x.k] && p[x.k]!=="missed"); }
function prayerStreak(){
  let k = todayKey(); if (!allFive(k)) k = addDays(k,-1);
  let n = 0; while (allFive(k) && n < 5000){ n++; k = addDays(k,-1); } return n;
}
function workoutsInWeek(k){ const s = weekStart(k); let n = 0; for (let i=0;i<7;i++){ const w = (state.days[addDays(s,i)]||{}).workout; if (w && (w.ex||[]).length) n++; } return n; }
function goalPeriodKey(g, k){ return g.cadence==="daily" ? k : g.cadence==="weekly" ? weekStart(k) : g.cadence==="monthly" ? monthKey(k) : "once"; }
function goalDoneNow(g){ const k = todayKey(), pk = goalPeriodKey(g,k); return (g.checkins||[]).some(c=>goalPeriodKey(g,c)===pk); }
function goalStreak(g){
  if (g.cadence==="once") return 0;
  const set = new Set((g.checkins||[]).map(c=>goalPeriodKey(g,c)));
  let k = todayKey(), n = 0;
  const step = kk => g.cadence==="daily" ? addDays(kk,-1) : g.cadence==="weekly" ? addDays(weekStart(kk),-1) : addDays(monthKey(kk)+"-01",-1);
  if (!set.has(goalPeriodKey(g,k))) k = step(k);
  while (set.has(goalPeriodKey(g,k)) && n < 2000){ n++; k = step(k); }
  return n;
}

/* ---------- charts ---------- */
function barChart(vals, {h=90, goal=null, color="var(--accent)", labels=null}={}){
  const n = vals.length, max = Math.max(1, goal||0, ...vals), w = n*10;
  const bars = vals.map((v,i)=>{ const bh = v ? Math.max(2, v/max*(h-4)) : 0; return `<rect x="${i*10+1.5}" y="${h-bh}" width="7" height="${bh}" rx="1.5" fill="${color}"/>`; }).join("");
  const gl = goal ? `<line x1="0" x2="${w}" y1="${h-goal/max*(h-4)}" y2="${h-goal/max*(h-4)}" stroke="var(--gold)" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>` : "";
  const base = `<line x1="0" x2="${w}" y1="${h-.5}" y2="${h-.5}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>`;
  const ax = labels ? `<div class="axis">${labels.map(l=>`<span>${esc(l)}</span>`).join("")}</div>` : "";
  return `<div class="chart"><svg viewBox="0 0 ${w} ${h}" height="${h}" preserveAspectRatio="none" role="img" aria-label="${L("رسم بياني","Bar chart")}">${base}${bars}${gl}</svg>${ax}</div>`;
}
function lineChart(pts, {h=120, unit=""}={}){
  if (pts.length < 2) return `<div class="empty">${L("سجّل هذا مرتين على الأقل لترى التطور.","Log this at least twice to see a trend.")}</div>`;
  const ys = pts.map(p=>p.y), min = Math.min(...ys), max = Math.max(...ys), span = (max-min)||1, w = 300;
  const X = i => i/(pts.length-1)*w, Y = v => h-8-(v-min)/span*(h-24);
  const line = pts.map((p,i)=>`${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
  const area = `0,${h} ${line} ${w},${h}`;
  const grid = [0.25,0.5,0.75].map(f=>`<line x1="0" x2="${w}" y1="${(h*f).toFixed(1)}" y2="${(h*f).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 4" vector-effect="non-scaling-stroke"/>`).join("");
  const mid = L(`أقل ${round1(min)}${unit} · أعلى ${round1(max)}${unit} · آخر <b>${round1(ys[ys.length-1])}${unit}</b>`, `low ${round1(min)}${unit} · high ${round1(max)}${unit} · last <b>${round1(ys[ys.length-1])}${unit}</b>`);
  return `<div class="chart"><svg viewBox="0 0 ${w} ${h}" height="${h}" preserveAspectRatio="none" role="img" aria-label="${L("رسم التطور","Trend chart")}">${grid}
    <polygon points="${area}" fill="var(--accent-soft)"/><polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <div class="axis"><span>${esc(fmtDay(pts[0].k,{day:"numeric",month:"short"}))}</span><span dir="${LANG==="ar"?"rtl":"ltr"}">${mid}</span><span>${esc(fmtDay(pts[pts.length-1].k,{day:"numeric",month:"short"}))}</span></div></div>`;
}
/* noVal: the value is already shown large next to the stepper, so the buttons stand alone (H-26) */
const stepper = (act, val, extra="", noVal=false) => { const v = noVal ? "" : `<span class="v">${val}</span>`; return LANG==="ar"
  ? `<span class="stepper"><button data-act="${act}" data-d="1" ${extra} aria-label="زيادة">+</button>${v}<button data-act="${act}" data-d="-1" ${extra} aria-label="نقص">−</button></span>`
  : `<span class="stepper"><button data-act="${act}" data-d="-1" ${extra} aria-label="Decrease">−</button>${v}<button data-act="${act}" data-d="1" ${extra} aria-label="Increase">+</button></span>`; };
const lastNDays = (n, end=todayKey()) => Array.from({length:n},(_,i)=>addDays(end,i-n+1));
const disabledAttr = on => on ? `disabled style="opacity:.4"` : "";

/* ---------- views ---------- */
function dayBar(title, extra, noNav){
  const k = state.day, isToday = k === todayKey();
  return `<div class="daybar">
    <div><h1 class="dpick"><span>${esc(title || fmtDay(k,{weekday:"long",day:"numeric",month:"long"}))}</span><span class="dpick-ic" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span><input type="date" class="dpick-in" id="day-pick" data-change="pick-day" value="${k}" max="${todayKey()}" aria-label="${L("اختر التاريخ","Choose date")}" title="${L("اختر التاريخ","Choose date")}"></h1>
      <div class="row"><span class="hijri">${esc(hijriText(k))}</span><span class="sub">${isToday?L("اليوم · ","Today · ")+esc(cityName()):esc(fmtDay(k,{weekday:"short",day:"numeric",month:"short",year:"numeric"}))}</span></div></div>
    ${noNav ? (extra ? `<div class="nav">${extra}</div>` : "") : `<div class="nav"><button class="iconbtn" data-act="day" data-d="-1" aria-label="${L("اليوم السابق","Previous day")}">${prevArrow()}</button>
      ${isToday?"":`<button class="iconbtn" data-act="day-today">${L("اليوم","Today")}</button>`}
      <button class="iconbtn" data-act="day" data-d="1" aria-label="${L("اليوم التالي","Next day")}" ${disabledAttr(isToday)}>${nextArrow()}</button>${extra || ""}</div>`}</div>`;
}


function deenCard(){
  const k = state.day, d = state.days[k]||{}, fi = fastInfo(k), h = hijri(k), isFri = dow(k)===5, fr = d.friday||{};
  const ev = upcomingEvents().filter(e=>e.days>0)[0];
  return `<section class="card c4 md6"><h2>${L("الصيام","Fasting")}${isFri?L(" والجمعة"," and Jumu'ah"):""} <span class="right muted">${h.d} ${hMonth(h.m)}</span></h2>
    <details id="fast-details" ${state.fastOpen?"open":""}><summary>${d.fast?L(`صيام ${fastL(d.fast)} ✓`,`${fastL(d.fast)} fast ✓`):L("اضغط للفتح","Tap to open")}</summary>
    <div class="stack" style="margin-top:10px">
      ${fi.notes.map(n=>`<div class="hint ${fi.no?"no":""}">${esc(n)}</div>`).join("")}
      ${fi.no?"":`<div class="toggles">${Object.keys(FASTS).map(f=>`<button class="btn sm ${d.fast===f?"on":""}" data-act="fast" data-f="${f}" aria-pressed="${d.fast===f}">${L(`صيام ${fastL(f)}`, `${fastL(f)} fast`)}</button>`).join("")}</div>`}
      ${isFri?`<div><div class="muted small" style="margin-bottom:6px">${L("الجمعة","Friday")}</div><div class="toggles">${FRIDAY.map(x=>`<button class="btn sm ${fr[x.k]?"on":""}" data-act="friday" data-k="${x.k}" aria-pressed="${!!fr[x.k]}">${L(x.ar,x.en)}</button>`).join("")}</div></div>`:""}
      ${ev?`<div class="small muted">${L("القادم","Next")}: <b style="color:var(--ink)">${esc(L(ev.e.ar,ev.e.en))}</b> ${inDays(ev.days)}</div>`:""}
    </div></details></section>`;
}

/* ---------- Daily plan adherence: counts per area, no universal score ----------
   Item states: done, partial, missed (the user recorded "missed"), pending (not due yet), notrecorded (due, nothing logged), na (rest day / day off).
   Unrecorded is never treated as missed. Quran uses the goal that applied on that day (quranGoalOn). */
function planAdherence(k, now = new Date()){
  const today = todayKey(), isPast = k < today, isFuture = k > today, d = state.days[k] || {}, p = d.prayers || {};
  const area = (key, ar, en) => ({key, ar, en, done:0, partial:0, missed:0, pending:0, notrecorded:0, na:0, total:0});
  const pr = area("prayers","الصلوات","Prayers"), t = isFuture ? null : prayerTimes(k);
  for (const x of PRAYERS){
    const s = p[x.k]; pr.total++;
    if (s === "missed") pr.missed++;
    else if (PSTATUS[s]) pr.done++;
    else if (isFuture || (k === today && t[x.k] > now)) pr.pending++;
    else pr.notrecorded++;
  }
  const q = quranOf(k), goal = quranGoalOn(k), qu = area("quran","القرآن","Quran"); qu.total = 1; qu.goal = goal; qu.read = q.read;
  if (q.read >= goal) qu.done = 1; else if (q.read > 0) qu.partial = 1; else if (isPast) qu.notrecorded = 1; else qu.pending = 1;
  const rows = [pr, qu];
  // optional areas appear only when the user recorded something or marked the day: never as a failure
  const gy = area("gym","الجيم","Gym"); if (d.rest){ gy.total = 1; gy.na = 1; } else if (d.workout && (d.workout.ex||[]).length){ gy.total = 1; gy.done = 1; }
  const wk = area("work","الشغل","Work"); if (d.off){ wk.total = 1; wk.na = 1; } else if (tasksArr().some(x => x.doneAt === k) || winsArr().some(w => w.date === k)){ wk.total = 1; wk.done = 1; }
  const fa = area("people","الأهل والأصدقاء","Family and friends"); if (peopleGoalsArr().some(g => (g.checkins||[]).includes(k))){ fa.total = 1; fa.done = 1; }
  for (const r of [gy, wk, fa]) if (r.total) rows.push(r);
  return {rows, day:k};
}
function scoreCard(){
  const pa = planAdherence(state.day), days = lastNDays(7, state.day);
  const chips = r => [[r.done, "اتعمل","done"],[r.partial,"جزئي","partial"],[r.missed,"فاتت (سجّلتها)","missed"],[r.notrecorded,"مش مسجّل","not recorded"],[r.pending,"لسه","pending"],[r.na,"مش مطلوب النهارده","not needed"]]
    .filter(c => c[0]).map(c => `<span class="chip">${c[0]} ${L(c[1], c[2] === "done" ? "done" : c[2])}</span>`).join(" ");
  const rows = pa.rows.map(r => { const applicable = r.total - r.na; return `<div><div class="row small"><span>${L(r.ar, r.en)}</span><span class="spacer"></span><span class="num muted">${applicable ? `${r.done + r.partial*0.5 === Math.floor(r.done + r.partial*0.5) ? r.done + r.partial*0.5 : (r.done + r.partial*0.5).toFixed(1)}/${applicable}` : "-"}</span></div>
      <div class="bar" role="img" aria-label="${L(r.ar, r.en)}"><i style="width:${applicable ? pct(r.done + r.partial*0.5, applicable) : 0}%"></i></div><div class="row" style="gap:4px;flex-wrap:wrap;margin-top:4px">${chips(r)}</div></div>`; }).join("");
  const wkDone = days.map(x => { const a = planAdherence(x); return a.rows.reduce((n, r) => n + r.done, 0); });
  return `<section class="card c6"><h2>${L("الالتزام بخطة اليوم","Daily plan")}</h2>
    <div class="stack" style="margin:0 0 12px">${rows}</div>
    <p class="small muted" style="margin:0 0 10px">${L("اللي مش مسجّل مش بيتحسب فوات. أيام الراحة مش بتتحاسب. ده عدّاد مش حكم على عبادتك.","Unrecorded is not counted as missed. Rest days are not counted against you. This is a tally, not a judgment of your worship.")}</p>
    ${wkDone.some(v => v > 0) ? barChart(wkDone,{h:56,labels:[fmtDay(days[0],{weekday:"short"}),L("اللي اتعمل، آخر 7 أيام","done, last 7 days"),fmtDay(days[6],{weekday:"short"})]}) : `<div class="empty">${L("لسه مفيش بيانات. سجّل يومك وأيام الأسبوع هتظهر هنا.","No data yet. Log your day and the week will show here.")}</div>`}</section>`;
}

/* ---------- garden of the day: a tree that grows with what you log today ---------- */
function gardenSVG(stage){
  const stem = [8,20,36,52,60][stage], cr = [0,0,12,20,26][stage], cy = 90-stem;
  return `<svg viewBox="0 0 120 100" width="120" height="100" role="img" aria-label="${L("شجرة اليوم","today's tree")}">
    <rect x="16" y="90" width="88" height="4" rx="2" fill="var(--line)"/>
    ${stage===0?`<ellipse cx="60" cy="86" rx="5" ry="3.5" fill="var(--gold)"/>`:""}
    ${stage>0?`<rect x="58.5" y="${cy}" width="3" height="${stem}" rx="1.5" fill="var(--good)"/>`:""}
    ${stage>=1?`<ellipse cx="52" cy="${cy+4}" rx="7" ry="3.5" fill="var(--good)" opacity=".85" transform="rotate(-25 52 ${cy+4})"/><ellipse cx="68" cy="${cy+4}" rx="7" ry="3.5" fill="var(--good)" opacity=".85" transform="rotate(25 68 ${cy+4})"/>`:""}
    ${cr?`<circle cx="60" cy="${cy-cr+2}" r="${cr}" fill="var(--accent)" opacity=".85"/><circle cx="${60-cr*0.75}" cy="${cy-cr*0.45}" r="${cr*0.65}" fill="var(--accent)" opacity=".7"/><circle cx="${60+cr*0.75}" cy="${cy-cr*0.45}" r="${cr*0.65}" fill="var(--accent)" opacity=".7"/>`:""}
    ${stage>=4?`<circle cx="52" cy="30" r="3.2" fill="var(--gold)"/><circle cx="68" cy="26" r="3.2" fill="var(--gold)"/><circle cx="60" cy="18" r="3.2" fill="var(--gold)"/><circle cx="60" cy="44" r="3.2" fill="var(--gold)"/>`:""}
  </svg>`;
}
function gardenCard(){
  const k = state.day, sc = dayScore(k);
  const stage = sc.total>=85?4: sc.total>=55?3: sc.total>=25?2: sc.total>0?1:0;
  const parts = [[L("الصلاة","Prayers"),sc.pr],[L("القرآن","Quran"),sc.qu],[L("الجيم","Gym"),sc.gy],[L("الشغل","Work"),sc.wk],[L("الأهل والأصدقاء","Family"),sc.fa]];
  const words = [L("بذرة","a seed"),L("بادرة","a sprout"),L("شتلة","a sapling"),L("شجرة","a tree"),L("شجرة مثمرة","a fruiting tree")];
  return `<section class="card c4 md6"><h2>${L("حديقة اليوم","Garden of the day")}</h2>
    <div class="garden">${gardenSVG(stage)}<b>${words[stage]}</b>
      <span class="small muted">${stage>=4?L("يوم كامل، ما شاء الله","a full day, masha'Allah"):stage===0?L("لسه مزروعهاش. ابدأ بأي حاجة صغيرة.","not planted yet — start with anything small"):L("بتكبر كل ما تنجز من يومك","it grows as you get through your day")}</span></div>
    <div class="grow-list">${parts.map(([l,v])=>`<div class="g ${v>0?"on":""}"><i></i><span class="sp">${l}</span><span class="num muted">${v>0?"✓":"—"}</span></div>`).join("")}</div></section>`;
}

/* ---------- 7-day challenges ---------- */
const CHALLENGES = [
  {id:"fajr", ar:"الفجر في وقته", en:"Fajr on time", auto: k => { const s = ((state.days[k]||{}).prayers||{}).fajr; return s==="mosque"||s==="ontime"; }},
  {id:"quran", ar:"جزء قرآن كل يوم", en:"A juz a day", hintAr:"٢٠ صفحة", hintEn:"20 pages", auto: k => quranOf(k).read >= 20},
  {id:"qiyam", ar:"قيام الليل", en:"Qiyam every night", auto: k => !!((state.days[k]||{}).sunnah||{}).qiyam},
  {id:"duha", ar:"صلاة الضحى", en:"Duha every day", auto: k => !!((state.days[k]||{}).sunnah||{}).duha},
  {id:"adhkar2", ar:"أذكار الصباح والمساء", en:"Morning and evening adhkar", auto: k => { const a=(state.days[k]||{}).adhkar||{}; return !!(a.morning&&a.evening); }},
  {id:"sadaqa", ar:"صدقة كل يوم", en:"Daily sadaqah", manual: true}
];
function challengeCard(){
  const s = S(), ch = s.challenge, log = s.challengeLog || [];
  const def = ch && CHALLENGES.find(d=>d.id===ch.id);
  let body;
  if (def){
    const t = todayKey(), days7 = Array.from({length:7},(_,i)=>addDays(ch.start,i));
    const isDone = k => k>t ? false : def.manual ? (ch.done||[]).includes(k) : def.auto(k);
    const doneN = days7.filter(isDone).length, finished = doneN>=7;
    const boxes = days7.map((k,i)=>`<span class="chal-d ${isDone(k)?"on":""} ${k===t?"tod":""}" title="${esc(fmtDay(k,{weekday:"short",day:"numeric"}))}">${isDone(k)?"✓":i+1}</span>`).join("");
    body = `<div class="row"><b style="font-size:16px">${L(def.ar,def.en)}</b><span class="spacer"></span><span class="chip ${finished?"good":"accent"}">${Math.min(doneN,7)}/7</span></div>
      <div class="chal-days">${boxes}</div>
      ${finished ? `<div class="hint" style="background:var(--good-soft);color:var(--good)">${L("ما شاء الله، كملت التحدي ✓","Masha'Allah, you finished the challenge ✓")}</div>` : def.manual ? `<button class="btn sm ${(ch.done||[]).includes(t)?"primary":""}" data-act="chal-done">${(ch.done||[]).includes(t)?L("اتعملت النهارده ✓","Done today ✓"):L("عملتها النهارده","I did it today")}</button>` : `<div class="small muted">${L("بيتحسب لوحده من تسجيلك في صفحة اليوم.","it counts itself from what you log on Today.")}</div>`}
      <div class="row" style="margin-top:10px;gap:6px">${finished?`<button class="btn sm primary" data-act="chal-finish">${L("سجّله وابدأ غيره","Save it and pick another")}</button>`:""}<button class="btn sm ${state.armed==="chal"?"danger":"ghost"}" data-act="chal-cancel">${state.armed==="chal"?L("تأكيد الإلغاء؟","End it?"):L("إلغاء التحدي","End challenge")}</button></div>`;
  } else {
    body = `<div class="list">${CHALLENGES.map(d=>`<div class="item"><div class="t"><b>${L(d.ar,d.en)}</b><div class="small muted">${d.manual?L("تعلّمها بنفسك كل يوم","you check it off yourself"):L("بيتحسب لوحده من تسجيلك","counts itself from what you log")}${d.hintAr?` · ${L(d.hintAr,d.hintEn)}`:""}</div></div><button class="btn sm primary" data-act="chal-start" data-id="${d.id}">${L("ابدأ","Start")}</button></div>`).join("")}</div>`;
  }
  return `<section class="card c6 md6"><h2>${L("تحديات ٧ أيام","7-day challenges")} ${log.length?`<span class="right muted">${L(`كملت ${log.length} قبل كده`, `${log.length} finished`)}</span>`:""}</h2>${body}</section>`;
}

/* ---------- photo of the day: one photo a day, kept on this device in IndexedDB ---------- */
const IDB = {db:null, cache:{}, opening:false};
const IDBQ = [];   /* photo writes asked for before the database was open (they used to be dropped silently) */
function idbOpen(){
  if (IDB.db || IDB.opening) return; IDB.opening = true;
  try { const rq = indexedDB.open("hayati-photos", 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore("photos"); };
    rq.onsuccess = () => { IDB.db = rq.result; IDB.opening = false;
      try { IDB.db.transaction("photos").objectStore("photos").getAllKeys().onsuccess = e => { (e.target.result||[]).forEach(loadPhoto); }; } catch(e){}
      while (IDBQ.length){ const [k, url, done] = IDBQ.shift(); idbWriteOne(k, url).then(done); } };
    rq.onerror = () => { IDB.opening = false; while (IDBQ.length){ const [k, , done] = IDBQ.shift(); if (IDB.cache[k]){ delete IDB.cache[k]; scheduleRender(); } done(false); } };
  } catch(e){ IDB.opening = false; }
}
/* One photo, one transaction, and the promise settles on the transaction's own completion: a quota failure removes the
   photo from the screen again instead of showing a picture that was never stored (3.3, H-29). */
function idbWriteOne(k, url){
  return new Promise(res => {
    const db = IDB.db; if (!db) return res(false);
    try { const tx = db.transaction("photos","readwrite"); tx.objectStore("photos").put(url, k);
      tx.oncomplete = () => res(true);
      tx.onerror = tx.onabort = () => res(false);
    } catch(e){ res(false); }
  });
}
function loadPhoto(k){ if (!IDB.db) return; try { IDB.db.transaction("photos").objectStore("photos").get(k).onsuccess = e => { const v = e.target.result; if (v){ IDB.cache[k] = v; scheduleRender(); } }; } catch(e){} }
function idbPut(k, url){
  IDB.cache[k] = url; scheduleRender();
  return new Promise(res => {
    const fail = () => { if (IDB.cache[k] === url){ delete IDB.cache[k]; scheduleRender(); } res(false); };
    if (!IDB.db){ IDBQ.push([k, url, r => r ? res(true) : fail()]); idbOpen(); return; }
    idbWriteOne(k, url).then(ok => ok ? res(true) : fail());
  });
}
function idbDel(k){ delete IDB.cache[k]; if (IDB.db){ try { const tx = IDB.db.transaction("photos","readwrite"); tx.objectStore("photos").delete(k); } catch(e){} } scheduleRender(); }
function readPhoto(file, cb){
  let url; try { url = URL.createObjectURL(file); } catch(e){ return; }
  const img = new Image();
  img.onload = () => { try { const M = 1000, sc = Math.min(1, M/Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width*sc)); c.height = Math.max(1, Math.round(img.height*sc));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); cb(c.toDataURL("image/jpeg", 0.82));
  } catch(e){ URL.revokeObjectURL(url); } };
  img.onerror = () => { URL.revokeObjectURL(url); toast(L("الصورة دي مش بتتقري. جرّب صورة تانية.","Couldn't read that photo. Try another.")); };
  img.src = url;
}
function photoCard(){
  const k = state.day, url = IDB.cache[k], armed = state.armed === "photo/"+k;
  return `<section class="card c4 md6"><h2>${L("صورة اليوم","Photo of the day")} <span class="right"><a class="btn sm ghost" href="#album">${L("الألبوم","Album")}</a></span></h2>
    ${url ? `<button class="shot" data-act="photo-go" aria-label="${L("افتح الألبوم","Open the album")}"><img src="${url}" alt="${esc(fmtDay(k,{day:"numeric",month:"long"}))}"></button>` : `<label class="shot add" for="photo-in">＋ <span class="small">${L("صوّر لحظة من يومك","capture a moment of your day")}</span></label>`}
    <input type="file" id="photo-in" accept="image/*" data-change="photo-add" hidden>
    <div class="row small" style="margin-top:8px">${url?`<label class="btn sm ghost" for="photo-in" style="cursor:pointer">${L("غيّرها","Replace")}</label><button class="btn sm ${armed?"danger":"ghost"}" data-act="photo-del" data-k="${k}">${armed?L("تأكيد الحذف؟","Delete?"):L("حذف","Remove")}</button>`:""}<span class="muted">${L("الصور على جهازك بس","photos stay on this device")}</span></div></section>`;
}
function viewAlbum(){
  const m = state.albumMonth || monthKey(todayKey()), isCur = m === monthKey(todayKey());
  const [y,mo] = m.split("-").map(Number), n = monthLen(y,mo), t = todayKey();
  const cells = [];
  for (let d=1; d<=n; d++){ const k = ymd(y,mo,d), url = IDB.cache[k];
    cells.push(url ? `<button class="cell" data-act="open-day" data-k="${k}" aria-label="${esc(fmtDay(k,{day:"numeric",month:"long"}))}"><img src="${url}" alt="" loading="lazy"><span class="n">${d}</span></button>` : `<div class="cell empty"></div>`); }
  return `<div class="daybar"><div><h1>${L("ألبوم الإنجاز","Achievement album")}</h1><div class="sub">${L("صورة واحدة من كل يوم","one photo from each day")}</div></div>
    <div class="nav"><button class="iconbtn" data-act="alb-mon" data-d="-1" aria-label="${L("الشهر السابق","Previous month")}">${prevArrow()}</button>${isCur?"":`<button class="iconbtn" data-act="alb-now">${L("هذا الشهر","This month")}</button>`}
      <button class="iconbtn" data-act="alb-mon" data-d="1" aria-label="${L("الشهر التالي","Next month")}" ${disabledAttr(isCur)}>${nextArrow()}</button></div></div>
  <div class="grid"><section class="card c12"><h2>${esc(monthName(m))}</h2><div class="alb">${cells.join("")}</div>
    <p class="small muted" style="margin:12px 0 0">${L("الصور محفوظة على الجهاز ده بس ومش بتدخل في ملف النسخة الاحتياطية.","Photos stay on this device and aren't part of the backup file.")}</p></section></div>`;
}

/* ---------- days with Allah: the last 26 weeks, colored by the day score ---------- */
function yearHeatCard(){
  const t = todayKey(), ws = weekStart(t), start = addDays(ws, -7*25);
  /* #86: a 26-week grid with no recorded day is a zero-filled series, so it gives way to one honest line and returns
     with the first record. The words are the ones the worship dashboard uses for its first use. */
  const anyRec = Object.keys(state.days || {}).some(k => recordedCount(k) > 0);
  if (!anyRec) return `<section class="card c12"><h2>${L("أيام الله","Days with Allah")}</h2><div class="empty"><b>${L("لسه مفيش تسجيلات عبادة هنا","No worship records here yet")}</b><div class="small muted" style="margin-top:6px">${L("أول ما تسجّل صلاة أو قراءة قرآن أو أذكار، هتلاقي هنا صورة هادية لخطواتك. مفيش أرقام بتحكم عليك، بس اللي سجّلته.","Once you record a prayer, some Quran reading or your adhkar, a calm picture of your steps appears here. No numbers that judge you, only what you recorded.")}</div></div></section>`;
  let cols = "";
  for (let w=0; w<26; w++){ let cells = "";
    for (let d=0; d<7; d++){ const k = addDays(start, w*7+d), fut = k>t;
      const sc = fut ? 0 : recordedCount(k);
      const lvl = fut ? 0 : sc>=6?4: sc>=4?3: sc>=2?2: sc>0?1:0;
      cells += `<div class="c ${fut?"fut":lvl?"l"+lvl:""}" ${fut?"":`data-act="open-day" data-k="${k}"`} title="${esc(fmtDay(k,{weekday:"short",day:"numeric",month:"short"}))} · ${L(sc+" مسجّل", sc+" recorded")}"></div>`; }
    cols += `<div class="col">${cells}</div>`; }
  return `<section class="card c12"><h2>${L("أيام الله","Days with Allah")} <span class="right muted">${L("آخر ٦ شهور · ملوّنة بعدد اللي اتسجّل","last 6 months · colored by how much was recorded")}</span></h2>
    <div class="yheat"><div class="cols">${cols}</div></div>
    <div class="legend" style="margin-top:10px"><span><i style="background:var(--surface-2)"></i>${L("مفيش تسجيل","nothing recorded")}</span><span><i style="background:var(--accent-soft)"></i>${L("بداية","a start")}</span><span><i style="background:var(--accent)"></i>${L("كذا حاجة","a few things")}</span><span><i style="background:var(--good)"></i>${L("حاجات كتير","many things")}</span><span><i style="background:var(--gold)"></i>${L("تقريبًا كل حاجة","nearly everything")}</span></div></section>`;
}


function gymCard(){
  const k = state.day, d = state.days[k]||{}, w = d.workout, s = S(), n = workoutsInWeek(k);
  let body;
  if (w && (w.ex||[]).length){
    const sets = w.ex.reduce((a,e)=>a+(e.s||[]).length,0), vol = w.ex.reduce((a,e)=>a+(e.s||[]).reduce((b,x)=>b+(x[0]||0)*(x[1]||0),0),0);
    body = `<div class="row"><span class="chip accent">${esc(wkLabel(w.name))}</span><span class="muted small">${L(`تمارين: ${w.ex.length} · مجموعات: ${sets} · الحجم: ${nf(vol)} كجم${w.min?` · ${w.min} دقيقة`:""}`, `${w.ex.length} exercises · ${sets} sets · ${nf(vol)} kg volume${w.min?` · ${w.min} min`:""}`)}</span></div>
      <div class="small muted" style="margin-top:6px">${w.ex.map(e=>esc(exLabel(e.n))).join(L("، ",", "))}</div>`;
  } else if (d.rest) body = `<div class="row"><span class="chip">${L("يوم راحة","Rest day")}</span></div>`;
  else body = `<div class="empty">${L("لا يوجد تمرين مسجل في هذا اليوم.","No workout logged for this day.")}</div>`;
  return `<section class="card c4 md6"><h2>${L("الجيم","Gym")} <span class="right muted">${L(`${n} من ${s.gymGoal} هذا الأسبوع`, `${n} of ${s.gymGoal} this week`)}</span></h2>
    <div class="bar"><i style="width:${Math.min(100,pct(n,s.gymGoal))}%"></i></div>
    <div style="margin:12px 0">${body}</div>
    <div class="row"><a class="btn primary" href="#gym">${w?L("عدّل التمرين","Edit workout"):L("سجّل تمرين","Log workout")}</a><button class="btn ${d.rest?"primary":""}" data-act="rest">${d.rest?L("يوم راحة ✓","Rest day ✓"):L("يوم راحة","Mark rest day")}</button></div></section>`;
}

function taskRow(t, compact){
  const k = todayKey(), overdue = t.status!=="done" && t.due && t.due < k;
  const chips = [t.prio==="high"?`<span class="chip bad">${L("مهم","High")}</span>`:t.prio==="low"?`<span class="chip">${L("غير عاجل","Low")}</span>`:"",
    t.status==="doing"?`<span class="chip accent">${L("جارٍ","In progress")}</span>`:"",
    t.due?`<span class="chip ${overdue?"bad":t.due===k?"warn":""}">${overdue?L("متأخرة · ","Overdue · "):""}${esc(fmtDay(t.due,{day:"numeric",month:"short"}))}</span>`:"",
    t.est?`<span class="chip">${t.est}${L(" س","h")}</span>`:""].join("");
  const armed = state.armed === "tasks/"+t.id;
  return `<div class="item ${t.status==="done"?"done":""}"><button class="check ${t.status==="done"?"on":""}" data-act="task-toggle" data-id="${t.id}" aria-label="${L("إنهاء","Mark done")}: ${esc(t.title)}"></button>
    <div class="t">${esc(t.title)} <span class="row" style="display:inline-flex;gap:4px">${chips}</span>${t.why?`<div class="small muted" style="margin-top:2px">${L("النية:","Intention:")} ${esc(t.why)}</div>`:""}</div>
    ${compact?"":`${t.status==="todo"?`<button class="btn sm ghost" data-act="task-start" data-id="${t.id}">${L("ابدأ","Start")}</button>`:""}
    <button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="tasks/${t.id}">${armed?L("تأكيد الحذف؟","Delete?"):L("حذف","Remove")}</button>`}</div>`;
}
const prioRank = {high:0, normal:1, low:2};
const sortTasks = arr => arr.sort((a,b)=>(a.status==="doing"?0:1)-(b.status==="doing"?0:1) || prioRank[a.prio||"normal"]-prioRank[b.prio||"normal"] || (a.due||"9999").localeCompare(b.due||"9999") || (a.created||0)-(b.created||0));

function workload(){
  const open = tasksArr().filter(t=>t.status!=="done"), k = todayKey();
  const hours = open.reduce((a,t)=>a+(+t.est||0),0), cap = S().workCapacity || 40;
  const overdue = open.filter(t=>t.due && t.due<k).length;
  const ws = weekStart(k), doneWeek = tasksArr().filter(t=>t.doneAt && t.doneAt>=ws).length;
  return {open, hours, cap, overdue, doneWeek, load: pct(hours,cap)};
}
function workCard(){
  if ((state.days[state.day]||{}).off) return "";
  const wl = workload(), top = sortTasks(wl.open.slice()).slice(0,5);
  const lvl = wl.load>100?"bad":wl.load>75?"warn":"good";
  return `<section class="card c4 md6"><h2>${L("الشغل","Work")} <span class="right"><span class="chip ${lvl}">${L(`الضغط ${wl.load}%`, `${wl.load}% load`)}</span></span></h2>
    <div class="small muted" style="margin-bottom:8px">${L(`مفتوحة: ${wl.open.length} · المقدّر: ${wl.hours} س · خلصت هذا الأسبوع: ${wl.doneWeek}`, `${wl.open.length} open · ${wl.hours}h estimated · ${wl.doneWeek} done this week`)}${wl.overdue?` · <b style="color:var(--bad)">${L(`متأخرة: ${wl.overdue}`, `${wl.overdue} overdue`)}</b>`:""}</div>
    <div class="list">${top.length?top.map(t=>taskRow(t,true)).join(""):`<div class="empty">${L("لا توجد مهام مفتوحة. أضف مهمة بالأسفل.","Nothing open. Add a task below.")}</div>`}</div>
    <form class="inline" data-form="task-quick" style="margin-top:10px"><input type="text" id="quick-task" name="title" placeholder="${L("ابعت الفاتورة للعميل","Send invoice to the client")}" aria-label="${L("مهمة جديدة","New task")}" required><button class="btn">${L("إضافة","Add")}</button></form></section>`;
}

/* ---------- Daily corner: general, not personal. Content is bundled in the page, so it works offline. One item per category per day, rotating. ---------- */
const DAILY = {
info: [
 ["العسل لا يفسد بسهولة لقلة مائه وحموضته العالية، وقد عُثر في مقابر مصرية قديمة على أوانٍ من العسل عمرها آلاف السنين وما زال محفوظًا.","Honey resists spoiling because it has little water and is acidic. Pots of honey thousands of years old have been found preserved in ancient Egyptian tombs.","Smithsonian Magazine"],
 ["للأخطبوط ثلاثة قلوب: قلبان يضخان الدم إلى الخياشيم وقلب يضخه إلى باقي الجسم.","An octopus has three hearts: two pump blood to the gills and one pumps it to the rest of the body.","Smithsonian Ocean"],
 ["ضوء الشمس يحتاج نحو 8 دقائق و20 ثانية ليصل إلى الأرض.","Sunlight takes about 8 minutes and 20 seconds to reach Earth.","NASA"],
 ["على كوكب الزهرة اليوم (دورة واحدة حول نفسه) أطول من سنته (دورة واحدة حول الشمس).","On Venus, one day (a full spin) is longer than its year (one orbit of the Sun).","NASA"],
 ["جسم الإنسان البالغ فيه 206 عظمة.","An adult human body has 206 bones.","MedlinePlus (NIH)"],
 ["ظل الهرم الأكبر بالجيزة أطول مبنى صنعه الإنسان نحو 3800 سنة.","The Great Pyramid of Giza was the tallest human-made structure for about 3,800 years.","Egypt Ministry of Tourism and Antiquities"],
 ["ابن الهيثم (توفي نحو 1040م) ألّف «كتاب المناظر» وبيّن أن الرؤية تحدث حين يدخل الضوء إلى العين، وهو من أسس علم البصريات.","Ibn al-Haytham (died c. 1040) wrote the Book of Optics and showed that we see when light enters the eye. He is a founder of modern optics.","Encyclopaedia Britannica"],
 ["كلمة «الجبر» (Algebra) جاءت من كتاب الخوارزمي «الجبر والمقابلة» نحو سنة 820م.","The word \"algebra\" comes from al-Khwarizmi's book al-Jabr, written around 820.","Encyclopaedia Britannica"],
 ["جامعة القرويين في فاس أسستها فاطمة الفهرية سنة 859م، وتعدّها اليونسكو وموسوعة غينيس أقدم جامعة ما زالت تمنح الدرجات العلمية.","The University of al-Qarawiyyin in Fez was founded by Fatima al-Fihri in 859 and is recognised by Guinness World Records as the oldest continuously operating degree-granting university.","UNESCO / Guinness World Records"],
 ["الماء يغطي نحو 71% من سطح الأرض.","Water covers about 71% of Earth's surface.","USGS"],
 ["الحوت الأزرق أكبر حيوان عُرف على الأرض.","The blue whale is the largest animal known to have ever lived.","NOAA Fisheries"],
 ["الموز من الناحية النباتية يُعدّ من التوت (Berries).","Botanically, a banana is a berry.","Royal Botanic Gardens, Kew"],
 ["القارة القطبية الجنوبية أبرد وأجف قارات الأرض.","Antarctica is the coldest, driest continent on Earth.","NASA / NSIDC"],
 ["أعلى قمة في العالم، إيفرست، ارتفاعها 8848.86 مترًا حسب القياس المشترك بين نيبال والصين الذي أُعلن سنة 2020.","Mount Everest is 8,848.86 metres high according to the joint Nepal and China measurement announced in 2020.","Reuters / BBC"],
 ["اليوم على المريخ (سول) يساوي نحو 24 ساعة و39 دقيقة.","A day on Mars (a sol) lasts about 24 hours and 39 minutes.","NASA GISS"],
 ["الصحراء الكبرى أكبر صحراء حارة في العالم، ومساحتها نحو 8.6 مليون كم² في شمال أفريقيا.","The Sahara is the largest hot desert on Earth, covering about 8.6 million km² in northern Africa.","Britannica Kids"],
 ["قد تصل حرارة الصاعقة إلى نحو 30 ألف درجة مئوية، أي نحو خمسة أضعاف حرارة سطح الشمس.","Lightning can be as hot as about 30,000 °C, around five times hotter than the surface of the Sun.","NOAA"],
 ["قلب الإنسان ينبض نحو 100 ألف مرة في اليوم.","The human heart beats about 100,000 times a day.","American Heart Association"],
 ["بداية التقويم الهجري (1 هـ) توافق سنة 622م، سنة الهجرة النبوية.","Year 1 of the Hijri calendar corresponds to 622 CE, the year of the Hijra.","Encyclopaedia Britannica"],
 ["الزهراوي (نحو 936 - 1013م) ألّف موسوعة «التصريف» الطبية، وفيها رسوم لأدوات الجراحة.","Al-Zahrawi (c. 936-1013) wrote the medical encyclopedia al-Tasrif, which includes drawings of surgical instruments.","Britannica / Edward Worth Library"],
 ["الأزهر الشريف بدأ بناؤه في القاهرة سنة 970م تقريبًا وافتُتح للتدريس نحو 972م.","Al-Azhar in Cairo was founded around 970-972 CE.","Al-Azhar (azhar.eg)"],
 ["القمر يبتعد عن الأرض نحو 3.8 سم كل سنة.","The Moon moves away from Earth by about 3.8 cm every year.","NASA (Lunar Laser Ranging)"],
 ["الإنسان يحتاج عادة 7 ساعات نوم أو أكثر كل ليلة ليحافظ على صحته.","Adults need about 7 or more hours of sleep a night for good health.","CDC"],
 ["أي شخصين يتشابهان في نحو 99.9% من الحمض النووي.","Any two people share about 99.9% of their DNA.","National Human Genome Research Institute (NIH)"],
 ["ألّف الجزري «الجامع بين العلم والعمل النافع في صناعة الحيل» سنة 1206م ووصف فيه آلات ميكانيكية مبتكرة.","In 1206 al-Jazari wrote The Book of Knowledge of Ingenious Mechanical Devices, describing many inventive machines.","Science Museum Group"],
 ["قناة السويس افتُتحت للملاحة سنة 1869م.","The Suez Canal opened to shipping in 1869.","Suez Canal Authority / Britannica"],
 ["الشمس أقرب نجم إلى الأرض، وبعدها تأتي أقرب مجموعة نجوم هي ألفا قنطورس على بعد نحو 4.3 سنة ضوئية.","The Sun is the closest star to Earth. The next closest star system, Alpha Centauri, is about 4.3 light-years away.","NASA"],
 ["البحر الميت يقع في أخفض نقطة على سطح اليابسة، وحوضه أخفض من مستوى سطح البحر بنحو 400 متر.","The Dead Sea lies at the lowest point of Earth's land surface, its basin about 400 metres below sea level.","Britannica Kids"],
 ["القرآن الكريم فيه 114 سورة.","The Quran has 114 surahs.","القرآن الكريم / The Quran"],
 ["الحمض النووي مرتب على شكل لولب مزدوج، اكتُشف تركيبه سنة 1953م.","DNA has a double-helix shape, whose structure was described in 1953.","National Human Genome Research Institute (NIH)"]
],
qa: [
 ["ما أكبر كواكب المجموعة الشمسية؟","What is the largest planet in the Solar System?","المشتري","Jupiter","NASA"],
 ["ما الرمز الكيميائي للذهب؟","What is the chemical symbol for gold?","Au","Au","IUPAC periodic table"],
 ["كم عدد القارات؟","How many continents are there (in the common seven-continent model)?","سبع","Seven","National Geographic"],
 ["ما عاصمة أستراليا؟","What is the capital of Australia?","كانبرا","Canberra","Encyclopaedia Britannica"],
 ["من مؤلف كتاب «المقدمة»؟","Who wrote the Muqaddimah?","عبد الرحمن بن خلدون (سنة 1377م)","Ibn Khaldun (in 1377)","Encyclopaedia Britannica"],
 ["أي غاز تمتصه النباتات في عملية البناء الضوئي؟","Which gas do plants take in for photosynthesis?","ثاني أكسيد الكربون","Carbon dioxide","NASA"],
 ["ما أصغر عدد أولي؟","What is the smallest prime number?","2","2","Mathematics"],
 ["أي فيتامين يصنعه الجلد بتأثير ضوء الشمس؟","Which vitamin does the skin make with sunlight?","فيتامين د","Vitamin D","NIH Office of Dietary Supplements"],
 ["ما الجهاز الذي يقيس الزلازل؟","Which instrument measures earthquakes?","السيزموغراف (جهاز قياس الزلازل)","The seismograph","USGS"],
 ["ما أصلب مادة طبيعية؟","What is the hardest natural material?","الألماس","Diamond","Encyclopaedia Britannica"],
 ["ما أكبر محيطات العالم؟","What is the largest ocean?","المحيط الهادئ","The Pacific Ocean","NOAA"],
 ["كم عدد سور القرآن الكريم؟","How many surahs are in the Quran?","114 سورة","114","القرآن الكريم"],
 ["من أول الخلفاء الراشدين؟","Who was the first of the Rightly Guided Caliphs?","أبو بكر الصديق رضي الله عنه","Abu Bakr as-Siddiq","Encyclopaedia Britannica"],
 ["إلى أي مدينة هاجر النبي ﷺ؟","To which city did the Prophet ﷺ migrate?","المدينة المنورة (يثرب)","Medina (then called Yathrib)","Encyclopaedia Britannica"],
 ["ما أطول سور القرآن؟","What is the longest surah of the Quran?","سورة البقرة وآياتها 286","Al-Baqarah, with 286 verses","القرآن الكريم"],
 ["ما أقصر سور القرآن؟","What is the shortest surah of the Quran?","سورة الكوثر وآياتها 3","Al-Kawthar, with 3 verses","القرآن الكريم"],
 ["كم عدد أركان الإسلام؟","How many pillars does Islam have?","خمسة","Five","حديث ابن عمر، صحيح البخاري ومسلم / Bukhari and Muslim"],
 ["في أي شهر هجري كانت غزوة بدر؟","In which Hijri month did the Battle of Badr take place?","رمضان من السنة الثانية للهجرة","Ramadan, year 2 AH","Encyclopaedia Britannica"],
 ["أي مسجد بُني أولًا في الإسلام عند هجرة النبي ﷺ إلى المدينة؟","Which mosque was built first when the Prophet ﷺ reached Medina?","مسجد قباء","The Quba Mosque","Encyclopaedia Britannica"],
 ["عند أي درجة حرارة يغلي الماء النقي عند مستوى سطح البحر؟","At what temperature does pure water boil at sea level?","100 درجة مئوية","100 °C","NIST"],
 ["ما سرعة الضوء في الفراغ تقريبًا؟","What is the speed of light in a vacuum, roughly?","نحو 299,792 كم في الثانية","About 299,792 km per second","NIST"],
 ["كم عظمة في جسم الإنسان البالغ؟","How many bones does an adult have?","206","206","MedlinePlus (NIH)"],
 ["ما الكوكب الذي يسمى الكوكب الأحمر؟","Which planet is called the Red Planet?","المريخ","Mars","NASA"],
 ["من ألّف «الجامع بين العلم والعمل النافع في صناعة الحيل»؟","Who wrote The Book of Knowledge of Ingenious Mechanical Devices?","الجزري","Al-Jazari","Encyclopaedia Britannica"],
 ["في أي سنة افتُتحت قناة السويس؟","In which year did the Suez Canal open?","1869م","1869","Encyclopaedia Britannica"],
 ["كم ساعة في الأسبوع؟","How many hours are in a week?","168 ساعة","168","Arithmetic: 24 x 7"],
 ["ما أقرب نجم إلى الأرض؟","What is the closest star to Earth?","الشمس","The Sun","NASA"],
 ["ما اسم النهر الذي يمر بالقاهرة؟","Which river flows through Cairo?","نهر النيل","The Nile","Encyclopaedia Britannica"],
 ["ما ناتج جمع الزوايا الداخلية لأي مثلث؟","What do the interior angles of any triangle add up to?","180 درجة","180 degrees","Euclidean geometry"]
],
story: [
 ["يوسف عليه السلام: الصبر والعفو","Prophet Yusuf: patience and forgiveness","ألقاه إخوته في البئر وبيع في مصر وسُجن ظلمًا، فصبر وأحسن. ثم صار عزيز مصر، ولما جاءه إخوته قال لهم: «لا تثريب عليكم اليوم يغفر الله لكم».","His brothers threw him into a well, he was sold in Egypt and jailed unjustly. He stayed patient and did good. He later became a minister of Egypt, and when his brothers came to him he said: \"No blame upon you today. May Allah forgive you.\"","سورة يوسف (آية 92) / Surah Yusuf (12:92)"],
 ["إبراهيم عليه السلام والنار","Prophet Ibrahim and the fire","حطّم إبراهيم أصنام قومه، فألقوه في نار عظيمة. فقال الله: «يا نار كوني بردًا وسلامًا على إبراهيم»، فنجّاه الله. الدرس: من توكل على الله كفاه.","Ibrahim broke his people's idols and they threw him into a great fire. Allah said: \"O fire, be coolness and safety for Ibrahim.\" He was saved. Lesson: whoever relies on Allah, Allah is enough for him.","سورة الأنبياء (68-69) / Surah al-Anbiya (21:68-69)"],
 ["موسى عليه السلام والمرأتان عند البئر","Prophet Musa and the two women at the well","وصل موسى إلى مدين متعبًا وجائعًا، فسقى لامرأتين غنمهما دون أن يطلب شيئًا، ثم جلس في الظل ودعا: «رب إني لما أنزلت إليّ من خير فقير». فجاءه الفرج بعمل وبيت.","Musa reached Madyan tired and hungry. He watered the flock of two women without asking for anything, then sat in the shade and prayed: \"My Lord, I am in need of whatever good You send me.\" Relief came with work and a home.","سورة القصص (23-28) / Surah al-Qasas (28:23-28)"],
 ["أيوب عليه السلام والصبر على المرض","Prophet Ayyub and patience in illness","ابتلاه الله في جسده وماله وأهله سنوات، فلم يشتكِ لغير الله ودعا: «أني مسّني الضر وأنت أرحم الراحمين». فشفاه الله وعوّضه خيرًا.","Allah tested Ayyub in his health, wealth and family for years. He complained only to Allah: \"Harm has touched me and You are the Most Merciful of the merciful.\" Allah cured him and gave him back more.","سورة الأنبياء (83-84) وسورة ص (41-44) / Surah al-Anbiya (21:83-84), Surah Sad (38:41-44)"],
 ["يونس عليه السلام في بطن الحوت","Prophet Yunus in the belly of the whale","غادر يونس قومه قبل أن يأذن الله له، فابتلعه الحوت. في ظلمات البحر والليل والحوت نادى: «لا إله إلا أنت سبحانك إني كنت من الظالمين». فنجّاه الله.","Yunus left his people before Allah allowed him to, and a whale swallowed him. In the darkness of the sea, the night and the whale he called: \"There is no god but You, glory to You, I was among the wrongdoers.\" Allah saved him.","سورة الأنبياء (87-88) / Surah al-Anbiya (21:87-88)"],
 ["سليمان عليه السلام والنملة","Prophet Sulayman and the ant","مرّ سليمان بجنوده بوادي النمل، فحذّرت نملة قومها حتى لا يُحطَمن. فتبسّم سليمان ضاحكًا وشكر الله على نعمته. الدرس: القوة لا تمنع التواضع.","Sulayman passed with his army through a valley of ants. One ant warned the others so they would not be crushed. Sulayman smiled and thanked Allah for his blessings. Lesson: power does not cancel humility.","سورة النمل (17-19) / Surah an-Naml (27:17-19)"],
 ["نوح عليه السلام والسفينة","Prophet Nuh and the ark","دعا نوح قومه مدة طويلة فلم يؤمن معه إلا قليل. وأمره الله أن يصنع السفينة، فصنعها رغم سخرية قومه، ونجا بها هو ومن آمن معه.","Nuh called his people for a very long time and few believed. Allah told him to build an ark, and he built it while his people mocked him. He and the believers were saved in it.","سورة هود (36-48) / Surah Hud (11:36-48)"],
 ["أبو بكر الصديق في الغار","Abu Bakr in the cave","وهما في غار ثور أثناء الهجرة، وقف المشركون قرب الغار، فخاف أبو بكر على النبي ﷺ. فقال له النبي ﷺ: «لا تحزن إن الله معنا».","While they hid in the cave of Thawr during the Hijra, the Quraysh search party came close. Abu Bakr feared for the Prophet ﷺ, and the Prophet ﷺ told him: \"Do not grieve, Allah is with us.\"","سورة التوبة (40)، وصحيح البخاري / Surah at-Tawba (9:40), Sahih al-Bukhari"],
 ["خديجة رضي الله عنها وأول الوحي","Khadija and the first revelation","رجع النبي ﷺ من غار حراء خائفًا بعد أول وحي، فطمأنته خديجة بقولها: «والله لا يخزيك الله أبدًا، إنك لتصل الرحم وتحمل الكَلّ وتكسب المعدوم وتقري الضيف وتعين على نوائب الحق».","After the first revelation in the cave of Hira, the Prophet ﷺ came home frightened. Khadija reassured him: \"By Allah, Allah will never disgrace you. You keep family ties, help the weak, give to the needy, host guests and help in hardship.\"","صحيح البخاري، بدء الوحي / Sahih al-Bukhari, Beginning of Revelation"],
 ["الأعرابي الذي بال في المسجد","The Bedouin who urinated in the mosque","دخل أعرابي المسجد فبال فيه، فهمّ الصحابة به. فقال النبي ﷺ: «دعوه وأهريقوا على بوله ذنوبًا من ماء، فإنما بُعثتم ميسّرين ولم تبعثوا معسّرين».","A Bedouin entered the mosque and urinated in it. The Companions rushed at him, but the Prophet ﷺ said: \"Leave him, and pour a bucket of water over it. You were sent to make things easy, not hard.\"","صحيح البخاري، كتاب الوضوء / Sahih al-Bukhari, Book of Ablution"],
 ["عبد الرحمن بن عوف وسعد بن الربيع","Abd al-Rahman ibn Awf and Sa'd ibn al-Rabi'","لما هاجر عبد الرحمن إلى المدينة آخى النبي ﷺ بينه وبين الأنصاري سعد بن الربيع، فعرض سعد عليه نصف ماله. فقال عبد الرحمن: «بارك الله لك في أهلك ومالك، دلّوني على السوق». وبدأ يعمل بيده.","When Abd al-Rahman migrated to Medina, the Prophet ﷺ paired him with the Ansari Sa'd ibn al-Rabi', who offered him half his wealth. Abd al-Rahman answered: \"May Allah bless your family and wealth. Show me the market.\" He started working with his own hands.","صحيح البخاري / Sahih al-Bukhari"],
 ["أبو طلحة وضيف رسول الله ﷺ","Abu Talha and the Prophet's guest","جاء رجل جائع إلى النبي ﷺ، فاستضافه أبو طلحة وليس عنده إلا طعام الصغار. أطفأ السراج وأوهم الضيف أنهم يأكلون معه، وباتوا جياعًا. فنزل في أمثالهم: «ويؤثرون على أنفسهم ولو كان بهم خصاصة».","A hungry man came to the Prophet ﷺ, and Abu Talha hosted him though he had only the children's food. He put out the lamp so the guest could eat while they stayed hungry. The verse came down about people like them: \"They prefer others over themselves, even if they are in need.\"","سورة الحشر (9)، وصحيح البخاري / Surah al-Hashr (59:9), Sahih al-Bukhari"],
 ["كعب بن مالك والصدق","Ka'b ibn Malik and truthfulness","تخلّف كعب عن غزوة تبوك بلا عذر، ولما سأله النبي ﷺ لم يكذب. قاطعه الناس خمسين ليلة حتى ضاقت عليه الأرض، ثم نزلت توبته. قال: «إنما أنجاني الله بالصدق».","Ka'b stayed behind from the Tabuk expedition with no excuse, and when the Prophet ﷺ asked him he did not lie. People avoided him for fifty nights until the earth felt narrow for him, then his repentance was accepted. He said: \"Allah saved me through truthfulness.\"","سورة التوبة (118)، وصحيح البخاري ومسلم / Surah at-Tawba (9:118), Bukhari and Muslim"],
 ["إبراهيم وإسماعيل يرفعان الكعبة","Ibrahim and Ismail raise the Kaaba","رفع إبراهيم وإسماعيل قواعد البيت وهما يدعوان: «ربنا تقبّل منا إنك أنت السميع العليم». عملٌ كبير بدأ بدعاء بسيط.","Ibrahim and Ismail raised the foundations of the House, praying: \"Our Lord, accept this from us. You are the All-Hearing, All-Knowing.\" A great work that began with a simple prayer.","سورة البقرة (127) / Surah al-Baqarah (2:127)"],
 ["مصعب بن عمير: من النعيم إلى الدعوة","Mus'ab ibn Umayr: from comfort to the mission","كان مصعب من أنعم شباب مكة عيشًا، فترك ذلك لما أسلم. أرسله النبي ﷺ إلى المدينة ليعلّم أهلها، فأسلم على يديه كثيرون. واستُشهد يوم أحد ولم يجدوا له إلا شملة قصيرة يكفّنونه بها.","Mus'ab was among the best-off young men of Makkah and gave that up when he became Muslim. The Prophet ﷺ sent him to teach the people of Medina, and many accepted Islam through him. He was martyred at Uhud and they found only a short cloak to shroud him.","صحيح البخاري / Sahih al-Bukhari"]
],
word: [
 ["resilient","adj.","able to recover quickly after difficulty","مَرِن، قادر على التعافي بسرعة","She stayed resilient after losing her job and found a better one."],
 ["diligent","adj.","careful and hard-working","مجتهد ومثابر","A diligent student reviews the lesson every day."],
 ["meticulous","adj.","very careful about small details","دقيق جدًا في التفاصيل","He is meticulous about checking every number."],
 ["ambiguous","adj.","having more than one possible meaning","غامض، يحتمل أكثر من معنى","The instructions were ambiguous, so I asked for help."],
 ["candid","adj.","honest and direct","صريح","I appreciate your candid answer."],
 ["eloquent","adj.","able to speak clearly and convincingly","بليغ، فصيح","She gave an eloquent speech about kindness."],
 ["frugal","adj.","careful about spending money","مقتصد","They live a frugal life and save every month."],
 ["humble","adj.","not proud, not thinking you are better than others","متواضع","Despite his success he stayed humble."],
 ["integrity","n.","being honest and keeping strong moral principles","النزاهة والاستقامة","A person of integrity does the right thing when nobody is watching."],
 ["jargon","n.","special words used by a profession that others may not understand","مصطلحات متخصصة صعبة","The manual is full of technical jargon."],
 ["lucid","adj.","clear and easy to understand","واضح وسهل الفهم","He gave a lucid explanation of the problem."],
 ["mundane","adj.","ordinary and not exciting","عادي ومألوف","Even mundane chores can be done with a good intention."],
 ["novice","n.","a person who is new to an activity","مبتدئ","As a novice, she asked many questions."],
 ["persevere","v.","to keep trying despite difficulty","يثابر","If you persevere, you will improve."],
 ["reluctant","adj.","not willing, hesitating","متردد، غير راغب","He was reluctant to ask for help."],
 ["scrutinize","v.","to examine very carefully","يدقّق في الفحص","The engineer scrutinized the report for mistakes."],
 ["tangible","adj.","real and able to be seen or measured","ملموس","The new habit gave tangible results within a month."],
 ["ubiquitous","adj.","found everywhere","موجود في كل مكان","Smartphones are ubiquitous today."],
 ["vivid","adj.","very clear, bright or detailed","حيّ، واضح التفاصيل","I have vivid memories of that summer."],
 ["wary","adj.","careful because you think there may be danger","حَذِر","Be wary of messages that ask for your password."],
 ["zeal","n.","great energy and enthusiasm for something","حماس شديد","She studied with great zeal."],
 ["benevolent","adj.","kind and generous toward others","خيّر، كريم","A benevolent neighbour left food for the family."],
 ["concise","adj.","giving the needed information in few words","موجز","Please write a concise summary."],
 ["feasible","adj.","possible to do","ممكن التنفيذ","Is it feasible to finish this by Friday?"],
 ["hinder","v.","to make something harder to do or happen","يعيق","Noise can hinder your focus."],
 ["inevitable","adj.","certain to happen, impossible to avoid","حتمي","Mistakes are inevitable when you learn something new."],
 ["articulate","adj.","able to express ideas clearly","قادر على التعبير بوضوح","He is an articulate and calm speaker."],
 ["consistent","adj.","always behaving or happening in the same way","متّسق، منتظم","Consistent practice beats rare long sessions."],
 ["prioritize","v.","to decide what is most important and do it first","يضع الأولويات","Prioritize your tasks before you start the day."],
 ["gratify","v.","to give pleasure or satisfaction","يُرضي ويُسعد","It gratified him to see his students succeed."]
]
};
const dailyIdx = n => { const k = todayKey().split("-").map(Number), d = Date.UTC(k[0], k[1]-1, k[2]), y0 = Date.UTC(k[0], 0, 0); return Math.floor((d - y0) / 864e5) % n; };
/* 3.2: each section belongs to an interest (strict filter), and every built-in item is shown once. The day's item stays
   all day; when a section has shown everything the card says so instead of starting over, and only the person can replay it.
   settings.dailySeen = {section: [indexes]}, settings.dailyPick = {d: day, section: index}. */
const DAILY_TOPIC = {info:"general", qa:"general", story:"islam", word:"language"};
const dailySections = () => { const i = typeof exInterests === "function" ? exInterests() || [] : null;
  return [["info",L("معلومة اليوم","Fact of the day")],["qa",L("سؤال اليوم","Question of the day")],["story",L("قصة اليوم","Story of the day")],["word",L("كلمة إنجليزية","English word")]].filter(([k]) => !i || i.includes(DAILY_TOPIC[k])); };
function dailyPick(sec, n){
  const s = S(), day = todayKey(), pk = s.dailyPick && s.dailyPick.d === day ? s.dailyPick : {d: day};
  if (Number.isInteger(pk[sec]) && pk[sec] >= 0 && pk[sec] < n) return pk[sec];
  const seen = new Set(((s.dailySeen || {})[sec] || []).filter(Number.isInteger)), start = dailyIdx(n);
  for (let k = 0; k < n; k++){ const i = (start + k) % n; if (seen.has(i)) continue;
    const ds = Object.assign({}, s.dailySeen || {}); ds[sec] = [...seen, i];
    setTimeout(() => saveSettings({dailyPick: Object.assign({}, pk, {[sec]: i}), dailySeen: ds}), 0); return i; }
  return -1;
}
function dailyCard(){
  const secs = dailySections();
  if (!secs.length) return `<section class="card c12"><h2>${L("ركن اليوم","Daily corner")}</h2><p class="small muted" style="margin:0 0 8px">${L("ركن اليوم من «معلومات عامة» و«الإسلام» و«لغات». مفيش منهم في اهتماماتك.","The daily corner comes from General knowledge, Islam and Languages. None of them is in your interests.")}</p><a class="btn sm" href="#explore">${L("اختار اهتماماتك","Pick your interests")}</a></section>`;
  const sec = secs.some(x => x[0] === state.dailySec) ? state.dailySec : secs[0][0], d = DAILY[sec], i = dailyPick(sec, d.length), it = d[i];
  const seg = `<div class="seg" style="flex-wrap:wrap">${secs.map(([k,n]) => `<button data-act="daily-sec" data-v="${k}" aria-pressed="${sec===k}">${n}</button>`).join("")}</div>`;
  if (i < 0) return `<section class="card c12"><h2>${L("ركن اليوم","Daily corner")}</h2><div style="margin-bottom:10px">${seg}</div><p style="margin:0 0 8px">${L(`شفت كل الـ${toArDigits(d.length)} في القسم ده، ومش هنكررها عليك لوحدنا. فيه جديد في «استكشف».`, `You've seen all ${d.length} in this section, and they won't repeat by themselves. There's more in Explore.`)}</p><div class="row" style="gap:8px"><a class="btn sm" href="#explore">${L("استكشف","Explore")}</a><button class="btn sm ghost" data-act="daily-replay" data-v="${sec}">${L("اعرضها من الأول","Start again")}</button></div></section>`;
  let body = "";
  if (sec === "info") body = `<p style="font-size:17px;line-height:1.7;margin:0">${esc(L(it[0], it[1]))}</p><div class="small muted" style="margin-top:8px">${L("المصدر: ","Source: ")}${esc(it[2])}</div>`;
  else if (sec === "qa") body = `<p style="font-size:17px;line-height:1.7;margin:0 0 10px"><b>${esc(L(it[0], it[1]))}</b></p>${state.dailyShow === i ? `<div class="chip good" style="font-size:16px">${esc(L(it[2], it[3]))}</div><div class="small muted" style="margin-top:8px">${L("المصدر: ","Source: ")}${esc(it[4])}</div>` : `<button class="btn sm primary" data-act="daily-show" data-i="${i}">${L("أظهر الإجابة","Show the answer")}</button>`}`;
  else if (sec === "story") body = `<h3 style="margin:0 0 6px">${esc(L(it[0], it[1]))}</h3><p style="font-size:16px;line-height:1.8;margin:0">${esc(L(it[2], it[3]))}</p><div class="small muted" style="margin-top:8px">${L("المصدر: ","Source: ")}${esc(it[4])}</div>`;
  else body = `<div class="row" style="gap:10px"><span style="font-size:26px;font-weight:700" dir="ltr">${esc(it[0])}</span><span class="chip">${esc(it[1])}</span>${"speechSynthesis" in window ? `<button class="btn sm ghost" data-act="daily-say" data-w="${esc(it[0])}" aria-label="${L("نطق الكلمة","Pronounce")}">🔊</button>` : ""}</div>
    <p style="margin:8px 0 0;font-size:16px" dir="ltr">${esc(it[2])}</p><p style="margin:4px 0 0;font-size:16px">${esc(it[3])}</p><p class="muted" style="margin:6px 0 0" dir="ltr">“${esc(it[4])}”</p>`;
  return `<section class="card c12"><h2>${L("ركن اليوم","Daily corner")} <span class="right muted small">${L("جديد كل يوم، من غير تكرار","new each day, never repeated")}</span></h2><div style="margin-bottom:10px">${seg}</div>${body}</section>`;
}

const cadLabel = g => ({daily:L("كل يوم","Every day"), weekly:L("هذا الأسبوع","This week"), monthly:L("هذا الشهر","This month"), once:L("مرة واحدة","One time")}[g.cadence]||"");
function peopleCard(){
  const gs = peopleGoalsArr().sort((a,b)=>goalDoneNow(a)-goalDoneNow(b));
  const rows = gs.slice(0,5).map(g=>{ const done = goalDoneNow(g);
    return `<div class="item ${done?"done":""}"><button class="check ${done?"on":""}" data-act="goal-check" data-id="${g.id}" aria-label="${L("تم","Done")}: ${esc(g.title)}"></button>
      <div class="t">${esc(g.title)} <span class="chip ${g.circle==="family"?"gold":"accent"}">${g.circle==="family"?L("العيلة","Family"):L("الأصدقاء","Friends")}</span></div><span class="small muted">${cadLabel(g)}</span></div>`; }).join("");
  return `<section class="card c4 md6"><h2>${L("الأهل والأصدقاء","Family and friends")} <span class="right muted">${L(`تم ${gs.filter(goalDoneNow).length} من ${gs.length}`, `${gs.filter(goalDoneNow).length}/${gs.length} done`)}</span></h2>
    <div class="list">${rows || `<div class="empty">${L("أضف أهدافًا مثل «زيارة الوالدين كل جمعة» من صفحة الناس.","Add goals like \"Visit my parents every Friday\" in the People tab.")}</div>`}</div>
    <div style="margin-top:10px"><a class="btn" href="#people">${L("كل الأهداف","All goals")}</a></div></section>`;
}

function bodyCard(){
  const k = state.day, d = state.days[k]||{}, water = d.water||0, sleep = d.sleep||0;
  return `<section class="card c4 md6"><h2>${L("الجسم","Body")}</h2><div class="stack">
    <div><div class="row small"><span class="muted">${L("المياه","Water")}</span><span class="spacer"></span><span class="num">${L(`${water} من 8 أكواب`, `${water} of 8 glasses`)}</span></div>
      <div class="water" style="margin-top:6px">${Array.from({length:10},(_,i)=>`<button class="${i<water?"on":""}" data-act="water" data-n="${i+1}" aria-label="${i+1} ${L("أكواب","glasses")}"></button>`).join("")}</div></div>
    <div class="row"><span class="muted small">${L("النوم امبارح","Sleep last night")}</span><span class="spacer"></span>${stepper("sleep", sleep+L(" س","h"))}</div>
    <div class="row"><label class="muted small" for="weight-in">${L("الوزن (كجم)","Body weight (kg)")}</label><span class="spacer"></span><input id="weight-in" type="number" step="0.1" min="20" max="300" style="width:96px" data-change="weight" value="${d.weight??""}" placeholder="78.5"></div>
  </div></section>`;
}

function reflectCard(){
  const k = state.day, r = (state.days[k]||{}).reflect||{}, isFri = dow(todayKey())===5, ws = weekStart(todayKey()), reviewed = !!state.reviews[ws];
  const scale = (f, label) => `<div class="row small"><span class="muted" style="min-width:48px">${label}</span><div class="seg">${MOODS_EN.map((m,i)=>`<button data-act="reflect-n" data-f="${f}" data-v="${i+1}" aria-pressed="${r[f]===i+1}" title="${moodL(i)}" aria-label="${i+1} – ${label}: ${moodL(i)}">${i+1}</button>`).join("")}</div><span class="muted">${r[f]?moodL(r[f]-1):""}</span></div>`;
  const ta = (f, label, ph) => `<label class="c4 stack" style="gap:4px" for="rf-${f}"><span class="lbl">${label}</span><textarea id="rf-${f}" data-change="reflect" data-f="${f}" placeholder="${ph}">${esc(r[f]||"")}</textarea></label>`;
  const wk = wkAnswered(r) ? wkParts(r) : null, wkBits = wk ? [wk.feel, wk.moments.length ? wk.moments.join("، ") : "", wk.next ? L(`بكرة: ${wk.next}`, `Tomorrow: ${wk.next}`) : ""].filter(Boolean) : [];
  const entry = k > todayKey() ? "" : wk
    ? `<button type="button" class="wf-entry" data-act="wakfa-open" aria-label="${L("وقفة النهارده، اتسجلت. عدّلها", "Today's pause, saved. Edit it")}"><span><b>${L("وقفتك", "Your pause")}</b> · ${esc(wkBits.join(" · ") || L("فيها ملاحظة", "a note"))}</span><span class="go">${L("عدّل", "Edit")}</span></button>`
    : wakfaDraftOn(k)
    ? `<button type="button" class="wf-entry" data-act="wakfa-open"><span><b>${L("وقفتك لسه مكملتش", "Your pause isn't finished")}</b> · ${L("إجاباتك محفوظة على الجهاز", "your answers are kept on this device")}</span><span class="go">${L("كمّل", "Continue")}</span></button>`
    : `<button type="button" class="wf-entry" data-act="wakfa-open"><span><b>${L("وقفة النهارده", "Today's pause")}</b> · ${L("دقيقة تراجع فيها يومك", "a minute to look back on your day")}</span><span class="go">${L("ابدأ", "Start")}</span></button>`;
  return `<section class="card c8"><h2>${L("المحاسبة","Muhasabah")} <span class="right muted">${L("سطرين قبل النوم","a few lines before you sleep")}</span></h2>
    ${entry}<div class="stack">
      <div class="row" style="gap:16px">${scale("mood",L("المزاج","Mood"))}${scale("energy",L("الطاقة","Energy"))}</div>
      <div class="grid" style="gap:10px">
        ${ta("good", L("ما أحسنت فيه اليوم","What went well"), L("صليت الفجر في المسجد","Prayed Fajr in the mosque"))}
        ${ta("improve", L("ما سأحسّنه غدًا","What I'll do better tomorrow"), L("أنام قبل 11","Sleep before 11"))}
        ${ta("grateful", L("الحمد لله على","Alhamdulillah for"), L("الغداء مع الوالدين","Lunch with my parents"))}
      </div>
      ${isFri && !reviewed ? `<div class="row"><span class="hint" style="flex:1">${L("اليوم الجمعة. خذ خمس دقائق لمراجعة أسبوعك.","It's Friday. Take five minutes to review your week.")}</span><a class="btn primary" href="#reflect">${L("مراجعة الأسبوع","Weekly review")}</a></div>` : ""}
    </div></section>`;
}

const fmtMoney = v => L(`${nf(v)} ج.م`, `EGP ${nf(v)}`);
const addMonths = (m,n) => { const [y,mo] = m.split("-").map(Number); return new Date(Date.UTC(y,mo-1+n,1)).toISOString().slice(0,7); };
const monthTx = m => ((state.money[m]||{}).tx||[]);
const monthName = m => new Date(m+"-15T12:00:00Z").toLocaleDateString(loc(),{month:"long",year:"numeric",timeZone:"UTC"});
function monthStats(m){
  const tx = monthTx(m); let inc=0, exp=0; const byCat = Object.create(null); /* keyed by stored category names, so no prototype */
  for (const t of tx){ if (t.t==="inc") inc += t.amt; else { exp += t.amt; byCat[t.cat] = (byCat[t.cat]||0)+t.amt; } }
  return {tx, inc, exp, net:inc-exp, byCat};
}
function addTx(tx){ const m = monthKey(tx.date), doc = clone(state.money[m]) || {month:m, tx:[]}; doc.tx = doc.tx||[]; doc.tx.push(tx); put("money/"+m, doc); }
function delTx(m, id){ const doc = clone(state.money[m]); if (!doc) return; doc.tx = (doc.tx||[]).filter(t=>t.id!==id); put("money/"+m, doc.tx.length ? doc : null); }
const budgetTotal = b => Object.values(b).reduce((a,v)=>a+(+v||0),0);

function moneyCard(){
  const k = state.day, isT = k === todayKey(), m = monthKey(k), isCurM = m === monthKey(todayKey()), st = monthStats(m), b = S().budgets, bt = budgetTotal(b);
  const dShort = fmtDay(k, {day:"numeric", month:"short"});
  const today = st.tx.filter(t=>t.t!=="inc" && t.date===k).reduce((a,t)=>a+t.amt,0);
  const lvl = bt ? (st.exp>bt?"bad":st.exp>bt*0.85?"warn":"good") : "";
  return `<section class="card c4 md6"><h2>${L("الفلوس","Money")} <span class="right muted">${esc(monthName(m))}</span></h2>
    <div class="metrics"><div class="metric"><span class="l">${isT ? L("صرفت اليوم","Spent today") : L(`صرفت يوم ${dShort}`, `Spent on ${dShort}`)}</span><span class="num" style="font-size:18px;font-weight:700">${fmtMoney(today)}</span></div>
      <div class="metric"><span class="l">${isCurM ? L("صرفت هذا الشهر","Spent this month") : L(`صرفت في ${monthName(m)}`, `Spent in ${monthName(m)}`)}</span><span class="num" style="font-size:18px;font-weight:700">${fmtMoney(st.exp)}</span>${bt?`<span class="small muted">${L("من ميزانية","of")} ${fmtMoney(bt)}${L(""," budget")}</span>`:""}</div></div>
    ${bt?`<div class="bar" style="margin-top:10px"><i style="width:${Math.min(100,pct(st.exp,bt))}%;background:var(--${lvl})"></i></div>`:""}
    <form class="inline" data-form="tx-quick" data-date="${k}" style="margin-top:12px"><input type="number" id="quick-amt" name="amt" min="0.01" step="0.01" placeholder="150" aria-label="${L(`المبلغ بالجنيه ليوم ${dShort}`, `Amount in EGP for ${dShort}`)}" required style="width:100px"><span class="chip ${isT ? "" : "warn"} qdate">${L(`ليوم ${dShort}`, `for ${dShort}`)}</span>
      <select id="quick-cat" name="cat" aria-label="${L("الفئة","Category")}">${EXP_CATS.map(c=>`<option value="${c}">${catLabel(c)}</option>`).join("")}</select><button class="btn">${L("إضافة مصروف","Add expense")}</button></form></section>`;
}

function weekFocus(){ const prev = state.reviews[addDays(weekStart(todayKey()),-7)]; return prev && prev.focus ? prev.focus : ""; }

/* --- deen --- */
function viewPrayers(){
  const k = todayKey(), days = lastNDays(30), s = S();
  let logged=0, good=0, mosque=0, missedAll=0;
  const per = {}; PRAYERS.forEach(p=>per[p.k]={good:0,logged:0});
  for (const [dk,d] of Object.entries(state.days)){ const p = d.prayers||{};
    for (const x of PRAYERS){ const st = p[x.k]; if (!st) continue; if (st==="missed") missedAll++;
      if (diffDays(dk,k) < 30 && dk <= k){ logged++; per[x.k].logged++; if (st==="mosque"||st==="ontime"){ good++; per[x.k].good++; } if (st==="mosque") mosque++; } } }
  const owed = qadaOwed();
  /* #86: with nothing recorded the page drew four zero cards, a 30-day grid with no cell filled and five bars at 0%.
     A zero-filled series reads as a bad month rather than as no data, so the block gives way to the same words the
     worship dashboard uses for its own first use, and comes back on the first record because the page re-renders. */
  const hasRec = insHasData("worship");
  const firstUse = `<section class="card c12"><h2>${L("آخر 30 يومًا","Last 30 days")}</h2><div class="empty"><b>${L("لسه مفيش تسجيلات عبادة هنا","No worship records here yet")}</b><div class="small muted" style="margin-top:6px">${L("أول ما تسجّل صلاة أو قراءة قرآن أو أذكار، هتلاقي هنا صورة هادية لخطواتك. مفيش أرقام بتحكم عليك، بس اللي سجّلته.","Once you record a prayer, some Quran reading or your adhkar, a calm picture of your steps appears here. No numbers that judge you, only what you recorded.")}</div></div>
    <div class="row" style="gap:8px;margin-top:12px;align-items:center"><span class="small muted">${L("صلوات قضاء متبقية","Qada still owed")}</span><span class="num">${owed}</span><span class="spacer"></span><button class="btn sm" data-act="qada" data-d="1">${L("قضيت صلاة","I made one up")}</button><button class="btn sm ghost" data-act="qada" data-d="-1">${L("تراجع","Undo")}</button></div></section>`;
  const grid = `<div class="heat" tabindex="0" role="region" aria-label="${L("آخر 30 يومًا","Last 30 days")}"><table><thead><tr><th><span class="sr">${L("الصلاة","Prayer")}</span></th>${days.map((d,i)=>`<th class="num"><span class="${i%5===4||i===29?"":"sr"}">${parseKey(d).d}</span></th>`).join("")}</tr></thead><tbody>
    ${PRAYERS.map(x=>`<tr><th>${pName(x)}</th>${days.map(d=>{const st=((state.days[d]||{}).prayers||{})[x.k]; return `<td class="c ${st||""}" title="${esc(fmtDay(d,{day:"numeric",month:"short"}))} · ${pName(x)}: ${st?psL(st):L("لم تُسجَّل","not logged")}"></td>`;}).join("")}</tr>`).join("")}</tbody></table></div>`;
  const t = prayerTimes(k), tm = prayerTimes(addDays(k,1));
  return `<div class="daybar"><div><h1>${L("العبادات","Worship")}</h1><div class="sub">${L("الصلاة والسنن والصيام والجمعة · سجّلها من صفحة اليوم","Salah, sunnah, fasting and Jumu'ah · log them on Today")}</div></div></div>${insSwitch("worship")}${deenNav()}
  <div class="grid">
    ${hasRec ? `<section class="card c12"><div class="metrics">
      <div class="metric"><span class="l">${L("أيام سجّلت فيها الخمس","Days with all five recorded")}</span><span class="big num">${lastNDays(30).filter(allFive).length}</span><span class="small muted">${L("من آخر 30 يومًا","of the last 30 days")}</span></div>
      <div class="metric"><span class="l">${L("في وقتها أو في المسجد","On time or in mosque")}</span><span class="big num">${pct(good,logged)}%</span><span class="small muted">${L(`${good} من ${logged} مسجلة`, `${good} of ${logged} logged`)}</span></div>
      <div class="metric"><span class="l">${L("في المسجد","In the mosque")}</span><span class="big num">${mosque}</span><span class="small muted">${L("صلاة خلال 30 يومًا","prayers in 30 days")}</span></div>
      <div class="metric"><span class="l">${L("صلوات قضاء متبقية","Qada still owed")}</span><span class="big num">${owed}</span><div class="row" style="gap:6px;margin-top:4px"><button class="btn sm" data-act="qada" data-d="1">${L("قضيت صلاة","I made one up")}</button><button class="btn sm ghost" data-act="qada" data-d="-1">${L("تراجع","Undo")}</button></div></div>
    </div></section>
    <section class="card c8"><h2>${L("آخر 30 يومًا","Last 30 days")}</h2>${grid}
      <div class="legend" style="margin-top:10px"><span><i style="background:var(--mosque)"></i>${psL("mosque")}</span><span><i style="background:var(--good)"></i>${psL("ontime")}</span><span><i style="background:var(--warn)"></i>${psL("late")}</span><span><i style="background:var(--bad)"></i>${psL("missed")}</span><span><i style="background:var(--surface-2)"></i>${L("لم تُسجَّل","Not logged")}</span></div></section>
    <section class="card c4"><h2>${L("أي صلاة تحتاج اهتمامًا","Which prayer needs work")}</h2><div class="stack">
      ${PRAYERS.map(x=>{const r=per[x.k]; return `<div><div class="row small"><span style="font-family:var(--ar);font-size:18px">${x.ar}</span>${LANG==="en"?`<span>${x.en}</span>`:""}<span class="spacer"></span><span class="num muted">${r.logged?pct(r.good,r.logged)+L("% في وقتها","% on time"):L("لا بيانات","no data")}</span></div><div class="bar"><i style="width:${pct(r.good,r.logged)}%"></i></div></div>`;}).join("")}
    </div></section>` : firstUse}
    <section class="card c12"><h2>${L("مواقيت ","Times in ")}${esc(cityName())} <span class="right muted">${L("حساب فلكي، قد يختلف دقيقة أو اثنتين عن جدول مسجدك","calculated, may differ by a minute or two from your mosque's timetable")}</span></h2>
      ${prayerSettingsRow()}
      <div class="metrics">${["fajr","sunrise","dhuhr","asr","maghrib","isha"].map(p=>`<div class="metric"><span class="l">${p==="sunrise"?L("الشروق","Sunrise"):pName(PRAYERS.find(x=>x.k===p))}</span><span class="num" style="font-size:18px;font-weight:600">${fmtTime(t[p])}</span></div>`).join("")}
      <div class="metric"><span class="l">${L("فجر الغد","Tomorrow's Fajr")}</span><span class="num" style="font-size:18px;font-weight:600">${fmtTime(tm.fajr)}</span></div></div></section>
    ${deenExtras()}
  </div>`;
}

function prayerSettingsRow(){
  const c = prayerCfg(), sel = (id, opts, cur, lbl) => `<label class="stack" style="gap:2px;flex:1 1 140px"><span class="lbl">${lbl}</span><select id="${id}" data-change="${id}">${opts.map(([v,a,e]) => `<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(L(a,e))}</option>`).join("")}</select></label>`;
  return `<div class="row" style="gap:10px;flex-wrap:wrap;margin:0 0 12px">
    ${sel("p-city", PRAYER_CITIES.map(x => [x[0],x[1],x[2]]), c.city[0], L("المدينة","City"))}
    ${typeof HayatiWeather !== "undefined" ? HayatiWeather.settingsRow() : ""}
    ${sel("p-method", Object.entries(PRAYER_METHODS).map(([k,v]) => [k,v.ar,v.en]), c.mk, L("طريقة الحساب","Method"))}
    ${sel("p-asr", [["standard","جمهور (ظل المثل)","Standard (shadow = 1x)"],["hanafi","حنفي (ظل المثلين)","Hanafi (shadow = 2x)"]], c.hanafi?"hanafi":"standard", L("العصر","Asr"))}
  </div><div class="small muted" style="margin:-6px 0 10px">${L(`الفجر ${c.m.fajr}° · ${c.m.ishaMin ? "العشاء بعد المغرب بـ "+c.m.ishaMin+" دقيقة" : "العشاء "+c.m.isha+"°"} · إحداثيات تقريبية لوسط المدينة (توقيت القاهرة)`, `Fajr ${c.m.fajr}° · ${c.m.ishaMin ? "Isha "+c.m.ishaMin+" min after Maghrib" : "Isha "+c.m.isha+"°"} · approximate city-centre coordinates (Cairo time zone)`)}</div>  <div class="row" style="gap:8px;flex-wrap:wrap;margin:0 0 12px" role="group" aria-label="${L("تعديل المواقيت بالدقائق","Adjust times in minutes")}">${PRAYERS.map(x => `<label class="stack" style="gap:2px;flex:1 1 90px"><span class="lbl">${L(x.ar,x.en)} (${L("دقيقة","min")})</span><input type="number" min="-30" max="30" step="1" value="${c.adj[x.k]}" id="p-adj-${x.k}" data-change="p-adj" data-k="${x.k}" inputmode="numeric"></label>`).join("")}</div>
`;
}
function deenExtras(){
  const k = todayKey(), days = lastNDays(30), s = S();
  const cnt = key => days.filter(d=>((state.days[d]||{}).sunnah||{})[key]).length;
  const rawDone = days.reduce((a,d)=>a+RAWATIB.filter(r=>((state.days[d]||{}).sunnah||{})[r]).length,0);
  let witrStreak = 0, wk = ((state.days[k]||{}).sunnah||{}).witr ? k : addDays(k,-1);
  while (((state.days[wk]||{}).sunnah||{}).witr && witrStreak < 5000){ witrStreak++; wk = addDays(wk,-1); }
  const yr = k.slice(0,4), fasts = {}; let qadaDone = 0;
  for (const [dk,d] of Object.entries(state.days)){ if (d.fast){ if (dk.slice(0,4)===yr) fasts[d.fast] = (fasts[d.fast]||0)+1; if (d.fast==="qada") qadaDone++; } }
  const owed = Math.max(0, (s.fastOwedAdded||0) - qadaDone);
  const nextFast = []; for (let i=1;i<=21 && nextFast.length<4;i++){ const dk = addDays(k,i), fi = fastInfo(dk); if (!fi.no && fi.notes.length && hijri(dk).m!==9) nextFast.push({dk, n:fi.notes.join(" · ")}); }
  const fridays = []; let fk = addDays(k, -((dow(k)-5+7)%7)); for (let i=0;i<8;i++){ fridays.push(fk); fk = addDays(fk,-7); }
  const ev = upcomingEvents();
  return `
    ${yearHeatCard()}
    <section class="card c6"><h2>${L("السنن","Sunnah prayers")} <span class="right muted">${L("آخر 30 يومًا","last 30 days")}</span></h2>
      ${SUNNAH.some(x => cnt(x.k)) ? `<div class="metrics" style="margin-bottom:12px">
        <div class="metric"><span class="l">${L("السنن الرواتب (12 ركعة)","Regular sunnah (12 rak'ah)")}</span><span class="big num">${pct(rawDone,150)}%</span><span class="small muted">${L(`${rawDone} من 150`, `${rawDone} of 150`)}</span></div>
        <div class="metric"><span class="l">${L("الوتر","Witr")}</span><span class="big num">${cnt("witr")}</span><span class="small muted">${L("ليلة من آخر 30","nights of the last 30")}</span></div></div>
      <div class="stack">${SUNNAH.map(x=>{ const c = cnt(x.k); return `<div><div class="row small"><span>${L(x.ar,x.en)}</span><span class="spacer"></span><span class="num muted">${c}/30</span></div><div class="bar"><i style="width:${pct(c,30)}%"></i></div></div>`; }).join("")}</div>`
      /* #97: eight rows of 0/30 with eight empty bars is a row of empty shells, not information. Nothing recorded in the
         last thirty days is said once, in words. */
      : `<div class="empty">${L("لسه مفيش سنن مسجّلة في آخر 30 يوم. أول ما تسجّل واحدة هتظهر هنا.","No sunnah recorded in the last 30 days yet. The first one you log shows here.")}</div>`}</section>
    <section class="card c6"><h2>${L("الصيام","Fasting")} <span class="right muted">${yr}</span></h2>
      ${Object.keys(FASTS).some(f => fasts[f]) ? `<div class="metrics" style="margin-bottom:12px">${Object.keys(FASTS).map(f=>`<div class="metric"><span class="l">${fastL(f)}</span><span class="big num">${fasts[f]||0}</span></div>`).join("")}</div>`
      : `<div class="empty" style="margin-bottom:12px">${L("لسه مفيش صيام مسجّل في السنة دي.","No fasts recorded this year yet.")}</div>`}
      <div class="row" style="margin-bottom:12px"><div class="metric"><span class="l">${L("أيام قضاء متبقية","Qada fasts still owed")}</span><span class="big num">${owed}</span></div><span class="spacer"></span>
        <button class="btn sm" data-act="fast-owed" data-d="1">${L("فاتني يوم","I missed a day")}</button><button class="btn sm ghost" data-act="fast-owed" data-d="-1">${L("تراجع","Undo")}</button></div>
      <p class="small muted" style="margin:0 0 12px">${L("كل يوم قضاء تسجله في صفحة اليوم يُخصم من هذا العدد.","Logging a qada fast on Today takes one off this count.")}</p>
      <h3>${L("أيام الصيام القادمة","Coming fasting days")}</h3><div class="list">${nextFast.map(x=>`<div class="item"><span class="num small" style="min-width:96px">${esc(fmtDay(x.dk,{weekday:"short",day:"numeric",month:"short"}))}</span><div class="t small">${esc(x.n)}</div></div>`).join("") || `<div class="empty">${L("لا توجد أيام صيام سنة خلال الأسابيع الثلاثة القادمة.","No sunnah fasting days in the next three weeks.")}</div>`}</div></section>
    <section class="card c6"><h2>${L("أيام الجمعة","Fridays")} <span class="right muted">${L("آخر 8","last 8")}</span></h2><div class="list">
      ${fridays.map(fk=>{ const fr = (state.days[fk]||{}).friday||{}, n = FRIDAY.filter(x=>fr[x.k]).length;
        return `<div class="item"><span class="num small" style="min-width:64px">${esc(fmtDay(fk,{day:"numeric",month:"short"}))}</span><div class="t row" style="gap:4px">${FRIDAY.map(x=>`<span class="chip ${fr[x.k]?"good":""}" title="${L(x.ar,x.en)}">${fr[x.k]?"✓ ":""}${L(x.sa,x.se)}</span>`).join("")}</div><span class="num small muted">${n}/5</span></div>`; }).join("")}</div></section>
    <section class="card c6"><h2>${L("التقويم الهجري","Islamic calendar")}</h2><div class="list">
      ${ev.map(e=>`<div class="item"><div class="t"><b>${esc(L(e.e.ar,e.e.en))}</b><div class="small muted">${esc(fmtDay(e.k,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}</div></div><span class="chip ${e.days<=7?"gold":""}">${inDays(e.days)}</span></div>`).join("")}</div>
      <div class="row small" style="margin-top:12px"><span class="muted">${L("تعديل التاريخ الهجري","Hijri date adjustment")}</span><div class="seg">${(LANG==="ar"?[1,0,-1]:[-1,0,1]).map(v=>`<button data-act="hijri-off" data-v="${v}" aria-pressed="${(s.hijriOffset||0)===v}">${v>0?L("+ يوم","+1 day"):v<0?L("− يوم","−1 day"):L("بدون","None")}</button>`).join("")}</div></div>
      <p class="small muted" style="margin:8px 0 0">${L("التواريخ حسب تقويم أم القرى. لو اختلفت رؤية الهلال في مصر بيوم، عدّلها من هنا.","Dates use the Umm al-Qura calendar. If Egypt's moon sighting differs by a day, adjust it here.")}</p></section>`;
}

/* --- quran --- */
function viewQuran(){
  const s = S(), days = lastNDays(30), k = todayKey();
  const reads = days.map(d=>quranOf(d).read), revs = days.map(d=>quranOf(d).rev);
  const month = Object.keys(state.days).filter(d=>monthKey(d)===monthKey(k)).reduce((a,d)=>a+quranOf(d).read,0);
  const memA = hifzTotal(s.hifz), surDone = AYAHS.filter((n,i)=>(s.hifz[i+1]||0)>=n).length;
  const ammaA = AYAHS.slice(77).reduce((a,b)=>a+b,0), ammaM = AYAHS.slice(77).reduce((a,n,i)=>a+clamp(s.hifz[i+78]||0,0,n),0);
  const q = state.hifzSearch.trim().toLowerCase();
  const list = AYAHS.map((n,i)=>({no:i+1,n,m:clamp(s.hifz[i+1]||0,0,n)})).filter(x=>{
    if (state.hifzFilter==="progress" && !(x.m>0 && x.m<x.n)) return false;
    if (state.hifzFilter==="done" && x.m<x.n) return false;
    if (state.hifzFilter==="amma" && x.no<78) return false;
    if (q && !(SURAH_TR[x.no-1].toLowerCase().includes(q) || SURAH_AR[x.no-1].includes(q) || String(x.no)===q)) return false;
    return true; });
  const rows = list.map(x=>{ const open = state.openSurah===x.no, isCur = s.hifzCurrent===x.no;
    return `<div class="surah" data-act="surah-open" data-n="${x.no}" role="button" tabindex="0" aria-expanded="${open}"><span class="n">${x.no}</span>
      <div style="min-width:0"><div class="nm"><span class="ar">${SURAH_AR[x.no-1]}</span>${LANG==="en"?`<span class="tr">${SURAH_TR[x.no-1]}</span>`:""}${isCur?`<span class="chip gold">${L("الحالية","Current")}</span>`:""}</div><div class="bar gold"><i style="width:${pct(x.m,x.n)}%"></i></div></div>
      <span class="num small ${x.m>=x.n?"":"muted"}">${x.m>=x.n?"✓ ":""}${x.m}/${x.n}</span></div>
      ${open?`<div class="surah-open"><div class="row">${stepper("hifz",x.m,`data-n="${x.no}"`)}
        <button class="btn sm" data-act="hifz-add" data-n="${x.no}" data-d="5">+5</button>
        <button class="btn sm" data-act="hifz-set" data-n="${x.no}" data-v="${x.n}">${L("السورة كاملة","Whole surah")}</button>
        <button class="btn sm ghost" data-act="hifz-set" data-n="${x.no}" data-v="0">${L("تصفير","Reset")}</button><span class="spacer"></span>
        <button class="btn sm ${isCur?"primary":""}" data-act="hifz-current" data-n="${x.no}">${isCur?L("السورة الحالية ✓","Current surah ✓"):L("اجعلها الحالية","Set as current")}</button></div></div>`:""}`; }).join("");
  const filt = [["all",L("الكل","All")],["progress",L("قيد الحفظ","In progress")],["done",L("محفوظة","Memorized")],["amma",L("جزء عمّ","Juz Amma")]];
  return `<div class="daybar"><div><h1>${L("القرآن","Quran")}</h1><div class="sub">${L("القراءة والمراجعة والحفظ","Reading, revision and hifz")}</div></div></div>${quranNav()}${typeof quranCard === "function" ? quranCard() : ""}
  <div class="grid">
    <section class="card c5"><h2>${L("الختمة","Khatma")}</h2>
      <div class="row" style="align-items:baseline"><span class="big num">${s.readingPage}</span><span class="muted">${L("من 604","of 604")} · ${L("الجزء","Juz")} ${juzOf(s.readingPage)}</span><span class="spacer"></span><span class="chip gold">${L(`ختمات: ${s.khatmas}`, `${s.khatmas} khatma${s.khatmas===1?"":"s"} done`)}</span></div>
      <div class="bar gold" style="margin:10px 0"><i style="width:${pct(s.readingPage-1,604)}%"></i></div>
      <div class="row small"><label for="q-page" class="muted">${L("أنا في صفحة","I'm on page")}</label><input id="q-page" type="number" min="1" max="604" style="width:80px" data-change="q-page" value="${s.readingPage}">
        <label for="q-goal" class="muted">${L("الورد اليومي","Daily goal")}</label><input id="q-goal" type="number" min="1" max="604" style="width:70px" data-change="q-goal" value="${s.quranGoal}"><span class="muted">${L("صفحات","pages")}</span></div>
      <div class="row small" style="margin-top:8px"><label for="k-target" class="muted">${L("عايز أختم يوم","I want to finish by")}</label><span class="dpick dfield"><span class="dfield-v">${dfLabel(s.khatmaTarget||"")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input id="k-target" type="date" class="dpick-in" data-change="khatma-target" value="${s.khatmaTarget||""}" min="${todayKey()}"></span>${s.khatmaTarget?`<button class="btn sm ghost" data-act="khatma-target-clear">${L("إلغاء","Clear")}</button>`:""}</div>
      <div style="margin-top:6px">${khatmaLine()}</div>
      <p class="small muted" style="margin:10px 0 0">${L("الصفحات التي تسجلها في صفحة اليوم تحرّك العلامة. عند صفحة 604 تُحسب ختمة وتبدأ من جديد.","Pages you log on Today move this bookmark forward. At page 604 a khatma is counted and it starts again.")}</p></section>
    <section class="card c7"><h2>${L("الصفحات المقروءة، آخر 30 يومًا","Pages read, last 30 days")} <span class="right muted">${L(`هذا الشهر: ${month} · الورد ${s.quranGoal} يوميًا`, `${month} this month · goal ${s.quranGoal}/day`)}</span></h2>
      ${barChart(reads,{h:110,goal:s.quranGoal,color:"var(--gold)",labels:[fmtDay(days[0],{day:"numeric",month:"short"}),"",fmtDay(days[29],{day:"numeric",month:"short"})]})}
      <div class="small muted" style="margin-top:8px">${L(`المراجعة: ${revs.reduce((a,b)=>a+b,0)} صفحة خلال 30 يومًا`, `Revision: ${revs.reduce((a,b)=>a+b,0)} pages in 30 days`)}</div></section>
    ${revisionCard()}${favAyahsCard()}
    <section class="card c12"><h2>${L("الحفظ","Hifz")}</h2>
      <div class="metrics" style="margin-bottom:14px">
        <div class="metric"><span class="l">${L("آيات محفوظة","Ayahs memorized")}</span><span class="big num">${nf(memA)}</span><span class="small muted">${(memA/TOTAL_AYAHS*100).toFixed(1)}% ${L("من","of")} ${nf(TOTAL_AYAHS)}</span></div>
        <div class="metric"><span class="l">${L("سور مكتملة","Surahs complete")}</span><span class="big num">${surDone}</span><span class="small muted">${L("من 114","of 114")}</span></div>
        <div class="metric"><span class="l">${L("جزء عمّ","Juz Amma")}</span><span class="big num">${pct(ammaM,ammaA)}%</span><span class="small muted">${ammaM}/${ammaA} ${L("آية","ayahs")}</span></div>
        <div class="metric"><span class="l">${L("السورة الحالية","Current surah")}</span><span style="font-family:var(--ar);font-size:24px;line-height:1.3">${s.hifzCurrent?SURAH_AR[s.hifzCurrent-1]:"—"}</span><span class="small muted">${s.hifzCurrent?`${clamp(s.hifz[s.hifzCurrent]||0,0,AYAHS[s.hifzCurrent-1])}/${AYAHS[s.hifzCurrent-1]} ${L("آية","ayahs")}`:L("اضغط على سورة ثم «اجعلها الحالية»","tap a surah, then Set as current")}</span></div>
      </div>
      <div class="row" style="margin-bottom:8px"><input type="search" id="hifz-search" data-input="hifz-search" placeholder="${L("ابحث: الملك أو 67","Search Al-Mulk, الملك or 67")}" value="${esc(state.hifzSearch)}" aria-label="${L("ابحث عن سورة","Search surahs")}" style="flex:1 1 200px">
        <div class="seg">${filt.map(([f,l])=>`<button data-act="hifz-filter" data-f="${f}" aria-pressed="${state.hifzFilter===f}">${l}</button>`).join("")}</div></div>
      <div class="surahs">${rows || `<div class="empty">${L("لا توجد سور مطابقة.","No surahs match.")}</div>`}</div></section>
  </div>`;
}

/* --- gym --- */
function knownExercises(){
  const set = new Set(LANG==="en" ? EXERCISES_EN : EXERCISES_AR);
  Object.values(state.days).forEach(d=>(d.workout?.ex||[]).forEach(e=>e.n && set.add(e.n)));
  return [...set].sort((a,b)=>a.localeCompare(b,LANG));
}
function exerciseHistory(name){
  return Object.keys(state.days).sort().map(k=>{ const e = (state.days[k].workout?.ex||[]).find(x=>x.n===name); if (!e||!(e.s||[]).length) return null;
    const best = Math.max(...e.s.map(x=>e1rm(+x[0]||0,+x[1]||0))), top = Math.max(...e.s.map(x=>+x[0]||0)); return {k, y:round1(best), top}; }).filter(Boolean);
}
function viewGym(){
  const k = state.day, d = state.days[k]||{}, w = d.workout || null, s = S();
  const ex = knownExercises(), kg = L("كجم","kg");
  const presetBtns = cls => Object.keys(WORKOUTS).map(n=>`<button class="btn ${cls} ${w&&w.name===n?"primary":""}" data-act="${w?"wk-name":"wk-start"}" data-v="${n}">${L(WORKOUTS[n],n)}</button>`).join("");
  const editor = w ? `<div class="stack">
      <div class="row">${presetBtns("sm")}</div>
      <div class="row small"><label for="wk-custom" class="muted">${L("الاسم","Name")}</label><input id="wk-custom" type="text" data-change="wk-custom" value="${esc(w.name?wkLabel(w.name):"")}" placeholder="${L("دفع","Push")}" style="width:140px">
        <label for="wk-min" class="muted">${L("الدقائق","Minutes")}</label><input id="wk-min" type="number" min="0" max="600" data-change="wk-min" value="${w.min??""}" placeholder="60" style="width:80px"></div>
      ${(w.ex||[]).map((e,i)=>`<div class="ex"><div class="row"><b>${esc(exLabel(e.n))}</b><span class="spacer"></span><button class="btn sm ${state.armed===`ex/${i}`?"danger":"ghost"}" data-act="ex-del" data-i="${i}">${state.armed===`ex/${i}`?L("حذف؟","Remove?"):L("حذف","Remove")}</button></div>
        <div class="sets"><div class="set small muted"><span>${L("المجموعة","Set")}</span><span>${kg}</span><span>${L("العدات","Reps")}</span><span></span></div>
        ${(e.s||[]).map((x,j)=>`<div class="set"><span class="muted num">${j+1}</span><input type="number" step="0.5" min="0" id="kg-${i}-${j}" data-change="set" data-i="${i}" data-j="${j}" data-f="0" value="${x[0]??""}" aria-label="${L("الوزن، مجموعة","Weight, set")} ${j+1}"><input type="number" min="0" id="rp-${i}-${j}" data-change="set" data-i="${i}" data-j="${j}" data-f="1" value="${x[1]??""}" aria-label="${L("العدات، مجموعة","Reps, set")} ${j+1}"><button class="btn sm ghost" data-act="set-del" data-i="${i}" data-j="${j}" aria-label="${L("حذف المجموعة","Delete set")}">×</button></div>`).join("")}</div>
        <button class="btn sm" data-act="set-add" data-i="${i}">${L("إضافة مجموعة","Add set")}</button></div>`).join("")}
      <form class="inline" data-form="ex-add"><input type="text" id="ex-name" name="ex" list="ex-list" placeholder="${L("بنش برس","Bench press")}" aria-label="${L("اسم التمرين","Exercise name")}" required><button class="btn primary">${L("إضافة تمرين","Add exercise")}</button></form>
      <datalist id="ex-list">${ex.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
      <div><button class="btn sm ${state.armed==="wk"?"danger":"ghost"}" data-act="wk-del">${state.armed==="wk"?L("حذف تمرين هذا اليوم؟","Delete this workout?"):L("حذف التمرين","Delete workout")}</button></div></div>`
    : `<div class="empty" style="margin-bottom:10px">${L("لا يوجد تمرين في هذا اليوم بعد. اختر نوعه للبدء:","No workout on this day yet. Pick a type to start:")}</div><div class="row">${presetBtns("")}</div>`;
  const n = workoutsInWeek(todayKey()), monthN = Object.entries(state.days).filter(([dk,x])=>monthKey(dk)===monthKey(todayKey()) && (x.workout?.ex||[]).length).length;
  const weeks = Array.from({length:10},(_,i)=>addDays(weekStart(todayKey()),(i-9)*7));
  const wkCounts = weeks.map(ws=>workoutsInWeek(ws));
  const prog = state.progEx && ex.includes(state.progEx) ? state.progEx : (ex.find(e=>exerciseHistory(e).length) || ex[0]);
  const hist = exerciseHistory(prog);
  const prs = ex.map(e=>{ const h = exerciseHistory(e); if (!h.length) return null; return {e, top:Math.max(...h.map(x=>x.top)), best:Math.max(...h.map(x=>x.y)), n:h.length}; }).filter(Boolean).sort((a,b)=>b.n-a.n).slice(0,8);
  const bw = Object.keys(state.days).sort().filter(dk=>state.days[dk].weight).slice(-90).map(dk=>({k:dk,y:+state.days[dk].weight}));
  const recent = Object.keys(state.days).filter(dk=>(state.days[dk].workout?.ex||[]).length).sort().reverse().slice(0,8);
  return dayBar(`${L("الجيم","Gym")} · ${fmtDay(k,{weekday:"long",day:"numeric",month:"short"})}`) + insSwitch("fitness") + `<div class="grid">
    <section class="card c7"><h2>${L("التمرين","Workout")}</h2>${editor}</section>
    <div class="c5 stack" style="align-content:start">
      <section class="card"><h2>${L("الالتزام","Consistency")} <span class="right muted">${L("الأسبوع يبدأ السبت","weeks start Saturday")}</span></h2>
        <div class="metrics"><div class="metric"><span class="l">${L("هذا الأسبوع","This week")}</span><span class="big num">${n}<span class="muted" style="font-size:16px"> / ${s.gymGoal}</span></span></div><div class="metric"><span class="l">${L("هذا الشهر","This month")}</span><span class="big num">${monthN}</span></div></div>
        <div style="margin-top:12px">${barChart(wkCounts,{h:70,goal:s.gymGoal,labels:[L("قبل 10 أسابيع","10 weeks ago"),"",L("هذا الأسبوع","this week")]})}</div>
        <div class="row small" style="margin-top:8px"><label for="gym-goal" class="muted">${L("هدف الأسبوع","Weekly goal")}</label><input id="gym-goal" type="number" min="1" max="14" style="width:70px" data-change="gym-goal" value="${s.gymGoal}"><span class="muted">${L("تمارين","workouts")}</span></div></section>
      <section class="card"><h2>${L("آخر التمارين","Recent")}</h2><div class="list">${recent.length?recent.map(dk=>{const x=state.days[dk].workout;return `<div class="item"><div class="t"><b>${esc(wkLabel(x.name))}</b> <span class="muted small">${L(`تمارين: ${x.ex.length}`, `${x.ex.length} exercises`)}</span></div><button class="btn sm ghost" data-act="goto-day" data-k="${dk}">${esc(fmtDay(dk,{weekday:"short",day:"numeric",month:"short"}))}</button></div>`;}).join(""):`<div class="empty">${L("التمارين المسجلة ستظهر هنا.","Your logged workouts will show here.")}</div>`}</div></section>
    </div>
    <section class="card c7"><h2>${L("تطور القوة","Strength progress")} <span class="right"><select id="prog-ex" data-change="prog-ex" aria-label="${L("التمرين","Exercise")}">${ex.map(e=>`<option value="${esc(e)}" ${e===prog?"selected":""}>${esc(exLabel(e))}</option>`).join("")}</select></span></h2>
      ${lineChart(hist,{unit:" "+kg})}<p class="small muted" style="margin:8px 0 0">${L("أقصى وزن تقديري لتكرار واحد من أفضل مجموعة في كل حصة: الوزن × (1 + العدات ÷ 30).","Estimated one-rep max from your best set each session: weight × (1 + reps ÷ 30).")}</p></section>
    <section class="card c5"><h2>${L("الأرقام القياسية","Personal records")}</h2><div class="list">${prs.length?prs.map(p=>`<div class="item"><div class="t">${esc(p.e)}</div><span class="num small">${L(`أعلى وزن ${p.top} كجم · تقديري ${round1(p.best)} كجم`, `${p.top} kg top · ${round1(p.best)} kg e1RM`)}</span></div>`).join(""):`<div class="empty">${L("ستظهر الأرقام بعد تسجيل المجموعات.","Records appear once you log sets.")}</div>`}</div></section>
    <section class="card c12"><h2>${L("الوزن","Body weight")} <span class="right muted">${L("سجّله من صفحة اليوم","log it on Today")}</span></h2>${lineChart(bw,{unit:" "+kg,h:100})}</section>
  </div>`;
}

/* --- work --- */
function viewWork(){
  const wl = workload(), all = tasksArr(), k = todayKey();
  const doing = sortTasks(all.filter(t=>t.status==="doing")), todo = sortTasks(all.filter(t=>t.status==="todo"));
  const done = all.filter(t=>t.status==="done" && t.doneAt && diffDays(t.doneAt,k)<=7).sort((a,b)=>b.doneAt.localeCompare(a.doneAt));
  const weeks = Array.from({length:8},(_,i)=>addDays(weekStart(k),(i-7)*7));
  const perWeek = weeks.map(ws=>all.filter(t=>t.doneAt && t.doneAt>=ws && t.doneAt<addDays(ws,7)).length);
  const wins = winsArr().sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const winsMonth = wins.filter(w=>monthKey(w.date||"")===monthKey(k)).length, winsYear = wins.filter(w=>(w.date||"").slice(0,4)===k.slice(0,4)).length;
  const lvl = wl.load>100?"bad":wl.load>75?"warn":"good";
  return `<div class="daybar"><div><h1>${L("الشغل","Work")}</h1><div class="sub">${L("المهام وضغط الشغل والإنجازات","Tasks, workload and wins")}</div></div></div>${workNav()}${typeof prioritiesCard === "function" ? prioritiesCard() : ""}${typeof timelineCard === "function" ? timelineCard() : ""}
  <div class="grid">
    <section class="card c12"><div class="metrics">
      <div class="metric"><span class="l">${L("ضغط الشغل","Workload")}</span><span class="big num">${wl.load}%</span><div class="bar"><i style="width:${Math.min(100,wl.load)}%;background:var(--${lvl})"></i></div><span class="small muted">${L(`${wl.hours} س مفتوحة من ${wl.cap} س أسبوعيًا`, `${wl.hours}h open of ${wl.cap}h a week`)}</span></div>
      <div class="metric"><span class="l">${L("مهام مفتوحة","Open tasks")}</span><span class="big num">${wl.open.length}</span><span class="small muted">${L(`جارٍ العمل: ${doing.length}`, `${doing.length} in progress`)}</span></div>
      <div class="metric"><span class="l">${L("متأخرة","Overdue")}</span><span class="big num" style="color:${wl.overdue?"var(--bad)":"inherit"}">${wl.overdue}</span></div>
      <div class="metric"><span class="l">${L("خلصت هذا الأسبوع","Done this week")}</span><span class="big num">${wl.doneWeek}</span></div>
      <div class="metric"><span class="l">${L("إنجازات هذا الشهر","Wins this month")}</span><span class="big num">${winsMonth}</span><span class="small muted">${L(`هذه السنة: ${winsYear}`, `${winsYear} this year`)}</span></div>
    </div></section>
    <section class="card c8"><h2>${L("المهام","Tasks")}</h2>
      <form class="inline" data-form="task-add" style="margin-bottom:12px">
        <input type="text" id="task-title" name="title" placeholder="${L("مونتاج فيديو البرجر للعميل","Edit the burger reel for the client")}" aria-label="${L("المهمة","Task")}" required>
        <select id="task-prio" name="prio" aria-label="${L("الأولوية","Priority")}"><option value="normal">${L("عادية","Normal")}</option><option value="high">${L("مهمة","High")}</option><option value="low">${L("غير عاجلة","Low")}</option></select>
        <span class="dpick dfield"><span class="dfield-v">${dfLabel("")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="task-due" name="due" aria-label="${L("الموعد","Due date")}" value=""></span>
        <input type="number" id="task-est" name="est" min="0" step="0.5" placeholder="${L("ساعات","Hours")}" aria-label="${L("الساعات المقدرة","Estimated hours")}" style="width:90px">
        <input type="text" id="task-why" name="why" maxlength="150" placeholder="${L("ليه؟ النية (اختياري)","Why? the intention (optional)")}" aria-label="${L("النية","Intention")}">
        <button class="btn primary">${L("إضافة مهمة","Add task")}</button></form>
      <h3>${L("جارٍ العمل عليها","In progress")}</h3><div class="list" style="margin-bottom:12px">${doing.map(t=>taskRow(t)).join("") || `<div class="empty">${L("اضغط «ابدأ» على المهمة عندما تبدأ فيها.","Press Start on a task when you begin it.")}</div>`}</div>
      <h3>${L("للتنفيذ","To do")}</h3><div class="list" style="margin-bottom:12px">${todo.map(t=>taskRow(t)).join("") || `<div class="empty">${L("لا توجد مهام منتظرة.","No tasks waiting.")}</div>`}</div>
      <h3>${L("خلصت في آخر 7 أيام","Done in the last 7 days")}</h3><div class="list">${done.map(t=>taskRow(t)).join("") || `<div class="empty">${L("المهام المنتهية تظهر هنا لمدة أسبوع.","Finished tasks show here for a week.")}</div>`}</div></section>
    <div class="c4 stack" style="align-content:start">
      <section class="card"><h2>${L("المهام المنتهية أسبوعيًا","Tasks done per week")}</h2>${barChart(perWeek,{h:80,labels:[L("قبل 8 أسابيع","8 weeks ago"),"",L("هذا الأسبوع","this week")]})}
        <div class="row small" style="margin-top:10px"><label for="capacity" class="muted">${L("ساعات الشغل المتاحة أسبوعيًا","Hours I can work a week")}</label><input id="capacity" type="number" min="1" max="120" style="width:70px" data-change="capacity" value="${wl.cap}"></div>
        <div class="stack" style="gap:4px;margin-top:10px"><span class="small muted">${L("مواعيد الشغل (عشان «الآن» في صفحة اليوم)","Work hours (for Now on Today)")}</span>${workHoursRow("wk-hours")}</div></section>
      <section class="card"><h2>${L("الإنجازات","Achievements")}</h2>
        <form class="stack" data-form="win-add" style="margin-bottom:10px"><input type="text" id="win-text" name="text" placeholder="${L("العميل وافق على فيديو الكيكة","Client approved the cake video")}" aria-label="${L("الإنجاز","Achievement")}" required>
          <div class="row"><select id="win-tag" name="tag" aria-label="${L("النوع","Type")}">${Object.entries(WIN_TAGS).map(([v,l])=>`<option value="${v}">${L(l[0],l[1])}</option>`).join("")}</select><span class="dpick dfield"><span class="dfield-v">${dfLabel(k)}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="win-date" name="date" value="${k}" aria-label="${L("التاريخ","Date")}"></span><button class="btn primary">${L("إضافة","Add")}</button></div></form>
        <div class="list">${wins.slice(0,15).map(w=>{const armed=state.armed==="wins/"+w.id, tg = WIN_TAGS[w.tag]; return `<div class="item"><div class="t">${esc(w.text)}<div class="small muted">${esc(fmtDay(w.date,{day:"numeric",month:"short",year:"numeric"}))} · ${esc(tg?L(tg[0],tg[1]):(w.tag||""))}</div></div><button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="wins/${w.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`;}).join("") || `<div class="empty">${L("اكتب ما نجحت فيه، كبيرًا كان أو صغيرًا.","Write down what went well, big or small.")}</div>`}</div></section>
    </div>
  </div>`;
}

/* --- people --- */
function viewPeople(){
  const gs = goalsArr().sort((a,b)=>(a.created||0)-(b.created||0));
  const section = (circle, title) => { const list = gs.filter(g=>g.circle===circle);
    return `<section class="card c6"><h2>${title} <span class="right muted">${L(`تم ${list.filter(goalDoneNow).length} من ${list.length}`, `${list.filter(goalDoneNow).length}/${list.length} done`)}</span></h2><div class="list">
      ${list.map(g=>{ const done = goalDoneNow(g), st = goalStreak(g), last = (g.checkins||[]).slice().sort().pop(), armed = state.armed==="goals/"+g.id;
        return `<div class="item ${done?"done":""}"><button class="check ${done?"on":""}" data-act="goal-check" data-id="${g.id}" aria-label="${L("تم","Done")}: ${esc(g.title)}"></button>
          <div class="t">${esc(g.title)}${g.who?` <span class="muted small">· ${esc(g.who)}</span>`:""}
            <div class="row small" style="gap:6px;margin-top:3px"><span class="chip">${cadLabel(g)}</span>${done?`<span class="chip good">${L("تم","Done")}</span>`:`<span class="chip warn">${L("لم يتم بعد","To do")}</span>`}${st>1?`<span class="chip gold">${L(`${st} مرات متتالية`, `${st} in a row`)}</span>`:""}${last?`<span class="muted">${L("آخر مرة","last")} ${esc(fmtDay(last,{day:"numeric",month:"short"}))}</span>`:""}</div></div>
          <button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="goals/${g.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("") || `<div class="empty">${circle==="family"?L("زيارة الوالدين كل جمعة، مكالمة أخي كل أسبوع…","Visit my parents every Friday, call my brother weekly…"):L("مقابلة صديق كل شهر، السؤال عن صديق يمر بوقت صعب…","Meet a friend every month, check in on someone who's going through a hard time…")}</div>`}
    </div></section>`; };
  return `<div class="daybar"><div><h1>${L("الأهل والأصدقاء","Family and friends")}</h1><div class="sub">${L("أهداف تُنجزها كل يوم أو أسبوع أو شهر","Goals you check off each day, week or month")}</div></div></div>
  <div class="grid">
    <section class="card c12"><h2>${L("هدف جديد","New goal")}</h2>
      <form class="inline" data-form="goal-add"><input type="text" id="goal-title" name="title" placeholder="${L("زيارة الوالدين","Visit my parents")}" aria-label="${L("الهدف","Goal")}" required>
        <input type="text" id="goal-who" name="who" placeholder="${L("بابا وماما","Mum and Dad")}" aria-label="${L("مع مين (اختياري)","Who (optional)")}" style="flex:0 1 160px">
        <select id="goal-circle" name="circle" aria-label="${L("الدائرة","Circle")}"><option value="family">${L("العيلة","Family")}</option><option value="friends">${L("الأصدقاء","Friends")}</option></select>
        <select id="goal-cad" name="cadence" aria-label="${L("كل قد إيه","How often")}"><option value="weekly">${L("كل أسبوع","Every week")}</option><option value="daily">${L("كل يوم","Every day")}</option><option value="monthly">${L("كل شهر","Every month")}</option><option value="once">${L("مرة واحدة","One time")}</option></select>
        <button class="btn primary">${L("إضافة هدف","Add goal")}</button></form></section>
    ${section("family",L("العيلة","Family"))}${section("friends",L("الأصدقاء","Friends"))}
    ${contactsSection()}${occasionsSection()}
  </div>`;
}

/* --- money (one document per month: money/YYYY-MM holds that month's transactions) --- */
function viewMoney(){
  const m = state.moneyMonth, k = todayKey(), st = monthStats(m), s = S(), b = s.budgets, bt = budgetTotal(b), isCur = m === monthKey(k);
  const cats = [...new Set([...Object.keys(st.byCat), ...Object.keys(b).filter(c=>+b[c]>0)])].sort((x,y)=>(st.byCat[y]||0)-(st.byCat[x]||0));
  const catRows = cats.map(c=>{ const sp = st.byCat[c]||0, bu = +b[c]||0, p = bu ? pct(sp,bu) : null, lvl = p==null ? "accent" : p>100 ? "bad" : p>85 ? "warn" : "good";
    return `<div><div class="row small"><span>${esc(catLabel(c))}</span><span class="spacer"></span><span class="num">${fmtMoney(sp)}${bu?` <span class="muted">${L("من","of")} ${fmtMoney(bu)}</span>`:""}</span></div>
      <div class="bar"><i style="width:${bu?Math.min(100,p):pct(sp,st.exp)}%;background:var(--${lvl})"></i></div></div>`; }).join("");
  const [y,mo] = m.split("-").map(Number), nDays = new Date(Date.UTC(y,mo,0)).getUTCDate();
  const daily = Array.from({length:nDays},(_,i)=>{ const dk = `${m}-${String(i+1).padStart(2,"0")}`; return st.tx.filter(t=>t.t!=="inc"&&t.date===dk).reduce((a,t)=>a+t.amt,0); });
  const months = Array.from({length:6},(_,i)=>addMonths(m,i-5)), ms = months.map(monthStats);
  const mx = Math.max(1,...ms.map(x=>Math.max(x.inc,x.exp)));
  const six = `<div class="chart"><svg viewBox="0 0 120 90" height="100" preserveAspectRatio="none" role="img" aria-label="${L("الدخل والمصروف آخر 6 شهور","Income and spending, last 6 months")}">
      <line x1="0" x2="120" y1="89.5" y2="89.5" stroke="var(--line)" vector-effect="non-scaling-stroke"/>
      ${ms.map((x,i)=>{ const hi = x.inc/mx*86, he = x.exp/mx*86; return `<rect x="${i*20+3}" y="${90-hi}" width="6.5" height="${hi}" rx="1.5" fill="var(--good)"/><rect x="${i*20+10.5}" y="${90-he}" width="6.5" height="${he}" rx="1.5" fill="var(--gold)"/>`; }).join("")}</svg>
    <div class="axis">${months.map(x=>`<span>${new Date(x+"-15T12:00:00Z").toLocaleDateString(loc(),{month:LANG==="en"?"short":"long",timeZone:"UTC"})}</span>`).join("")}</div></div>
    <div class="legend" style="margin-top:6px"><span><i style="background:var(--good)"></i>${L("الدخل","Income")}</span><span><i style="background:var(--gold)"></i>${L("المصروف","Spent")}</span></div>`;
  const F = state.txF || (state.txF = {date:"", cat:""}); if (F.date && monthKey(F.date) !== m) F.date = "";
  const fOn = !!(F.date || F.cat), fCats = [...new Set(st.tx.map(t => t.cat).concat(F.cat ? [F.cat] : []))];
  const sorted = st.tx.filter(t => (!F.date || t.date === F.date) && (!F.cat || t.cat === F.cat)).sort((a,b2)=>b2.date.localeCompare(a.date) || (b2.created||0)-(a.created||0));
  const filterBar = st.tx.length ? `<div class="row tx-filter"><span class="dpick dfield"><span class="dfield-v">${dfLabel(F.date)}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="tf-date" data-change="tx-fdate" value="${F.date}" max="${k}" aria-label="${L("فلتر بالتاريخ","Filter by date")}" title="${L("فلتر بالتاريخ","Filter by date")}"></span>
      <select id="tf-cat" data-change="tx-fcat" aria-label="${L("فلتر بالفئة","Filter by category")}"><option value="">${L("كل الفئات","All categories")}</option>${fCats.map(c => `<option value="${esc(c)}" ${c === F.cat ? "selected" : ""}>${esc(catLabel(c))}</option>`).join("")}</select>
      ${fOn ? `<button class="btn sm ghost" data-act="tx-fclear">${L("مسح الفلتر ×","Clear filters ×")}</button><span class="small muted">${L(`${sorted.length} من ${st.tx.length}`, `${sorted.length} of ${st.tx.length}`)}</span>` : ""}</div>` : "";
  let lastD = "", txRows = "";
  for (const t of sorted){
    if (t.date !== lastD){ lastD = t.date; txRows += `<div class="dayhead">${esc(fmtDay(t.date,{weekday:"long",day:"numeric",month:"short"}))}</div>`; }
    const armed = state.armed === "tx/"+t.id;
    if (state.txEdit === t.id){ const cl = t.t === "inc" ? INC_CATS : EXP_CATS, opts = cl.includes(t.cat) ? cl : [t.cat].concat(cl);
      txRows += `<form class="item tx-edit" data-form="tx-edit" data-id="${t.id}" data-m="${m}">
        <input type="number" id="te-amt" name="amt" min="0.01" step="0.01" value="${t.amt}" required aria-label="${L("المبلغ بالجنيه","Amount in EGP")}" style="width:110px">
        <select id="te-cat" name="cat" aria-label="${L("الفئة","Category")}">${opts.map(c => `<option value="${esc(c)}" ${c === t.cat ? "selected" : ""}>${esc(catLabel(c))}</option>`).join("")}</select>
        <span class="dpick dfield"><span class="dfield-v">${dfLabel(t.date)}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="te-date" name="date" value="${t.date}" max="${k}" required aria-label="${L("التاريخ","Date")}"></span>
        <input type="text" id="te-note" name="note" value="${esc(t.note || "")}" maxlength="200" placeholder="${L("ملاحظة","Note")}" aria-label="${L("ملاحظة","Note")}" style="flex:1 1 180px">
        <div class="row" style="gap:6px"><button class="btn sm primary">${L("حفظ","Save")}</button><button type="button" class="btn sm ghost" data-act="tx-cancel">${L("إلغاء","Cancel")}</button></div></form>`;
      continue; }
    txRows += `<div class="item"><span class="chip ${t.t==="inc"?"good":""}">${esc(catLabel(t.cat))}</span><div class="t small">${esc(t.note||"")}</div>
      <span class="amt ${t.t==="inc"?"in":"out"}">${t.t==="inc"?"+":"−"}${fmtMoney(t.amt)}</span>
      <button class="btn sm ghost" data-act="tx-edit-open" data-id="${t.id}">${L("تعديل","Edit")}</button>
      <button class="btn sm ${armed?"danger":"ghost"}" data-act="tx-del" data-id="${t.id}" data-m="${m}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`;
  }
  const cats2 = state.txType==="inc" ? INC_CATS : EXP_CATS;
  const defDate = isCur ? k : `${m}-01`;
  const savings = s.savings.map(g=>{ const armed = state.armed==="sv/"+g.id;
    return `<div class="item" style="flex-wrap:wrap"><div class="t"><b>${esc(g.name)}</b><div class="small muted num">${fmtMoney(g.saved||0)} ${L("من","of")} ${fmtMoney(g.target)} · ${pct(g.saved||0,g.target)}%</div>
      <div class="bar gold" style="margin-top:4px"><i style="width:${Math.min(100,pct(g.saved||0,g.target))}%"></i></div></div>
      <form class="inline" data-form="sv-put" data-id="${g.id}"><input type="number" id="sv-amt-${g.id}" name="amt" step="0.01" placeholder="500" aria-label="${L("مبلغ تضيفه إلى","Amount to add to")} ${esc(g.name)}" style="width:90px" required><button class="btn sm">${L("إضافة","Add")}</button></form>
      <button class="btn sm ${armed?"danger":"ghost"}" data-act="sv-del" data-id="${g.id}" aria-label="${L("حذف الهدف","Delete goal")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("");
  return `<div class="daybar"><div><h1>${L("الفلوس","Money")}</h1><div class="sub">${esc(monthName(m))} · ${L("المبالغ بالجنيه المصري","amounts in Egyptian pounds")}</div></div>
    <div class="nav"><button class="iconbtn" data-act="mon" data-d="-1" aria-label="${L("الشهر السابق","Previous month")}">${prevArrow()}</button>${isCur?"":`<button class="iconbtn" data-act="mon-now">${L("هذا الشهر","This month")}</button>`}
      <button class="iconbtn" data-act="mon" data-d="1" aria-label="${L("الشهر التالي","Next month")}" ${disabledAttr(isCur)}>${nextArrow()}</button></div></div>${insSwitch("finance")}
  <div class="grid">
    <section class="card c12"><div class="metrics">
      <div class="metric"><span class="l">${L("الدخل","Income")}</span><span class="big num" style="font-size:24px">${fmtMoney(st.inc)}</span></div>
      <div class="metric"><span class="l">${L("المصروف","Spent")}</span><span class="big num" style="font-size:24px">${fmtMoney(st.exp)}</span>${bt?`<span class="small muted">${L(`${pct(st.exp,bt)}% من ميزانية ${fmtMoney(bt)}`, `${pct(st.exp,bt)}% of ${fmtMoney(bt)} budget`)}</span>`:""}</div>
      <div class="metric"><span class="l">${L("المتبقي","Left over")}</span><span class="big num" style="font-size:24px;color:${st.net<0?"var(--bad)":"var(--good)"}">${st.net<0?"−":""}${fmtMoney(Math.abs(st.net))}</span><span class="small muted">${st.inc?"":L("سجّل دخلك لترى هذا","log your income to see this")}</span></div>
      <div class="metric"><span class="l">${L("الصدقة هذا الشهر","Charity this month")}</span><span class="big num" style="font-size:24px">${fmtMoney(st.byCat["Charity"]||0)}</span></div>
    </div></section>
    <section class="card c7"><h2>${L("إضافة","Add")}</h2>
      <form class="stack" data-form="tx-add">
        <div class="row"><div class="seg"><button type="button" data-act="tx-type" data-v="exp" aria-pressed="${state.txType==="exp"}">${L("مصروف","Expense")}</button><button type="button" data-act="tx-type" data-v="inc" aria-pressed="${state.txType==="inc"}">${L("دخل","Income")}</button></div>
          <input type="number" id="tx-amt" name="amt" min="0.01" step="0.01" placeholder="250" aria-label="${L("المبلغ بالجنيه","Amount in EGP")}" required style="width:120px">
          <select id="tx-cat-${state.txType}" name="cat" aria-label="${L("الفئة","Category")}">${cats2.map(c=>`<option value="${c}">${catLabel(c)}</option>`).join("")}</select></div>
        <div class="row"><input type="text" id="tx-note" name="note" placeholder="${state.txType==="inc"?L("فلوس فيديو الكيكة","Payment for the cake video"):L("خضار من السوق","Vegetables from the market")}" aria-label="${L("ملاحظة","Note")}" style="flex:1 1 200px"><span class="dpick dfield"><span class="dfield-v">${dfLabel(defDate)}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="tx-date" name="date" value="${defDate}" aria-label="${L("التاريخ","Date")}"></span><button class="btn primary">${state.txType==="inc"?L("إضافة دخل","Add income"):L("إضافة مصروف","Add expense")}</button></div>
      </form>
      <h3 style="margin-top:16px">${esc(monthName(m))}</h3>
      ${filterBar}
      <div class="list">${txRows || (fOn ? `<div class="empty">${L("مفيش حاجة بالفلتر ده.","Nothing matches these filters.")} <button class="btn sm ghost" data-act="tx-fclear">${L("مسح الفلتر","Clear filters")}</button></div>` : "") || `<div class="empty">${L("لا شيء مسجل هذا الشهر. أضف ما تصرفه وما تكسبه بالأعلى.","Nothing logged this month. Add what you spend and earn above.")}</div>`}</div></section>
    <div class="c5 stack" style="align-content:start">
      <section class="card"><h2>${L("الفلوس راحت فين","Where it went")}</h2><div class="stack">${catRows || `<div class="empty">${L("المصروف حسب الفئة يظهر هنا.","Spending by category shows here.")}</div>`}</div>
        <details id="bud-details" style="margin-top:12px" ${state.budgetsOpen?"open":""}><summary>${L("تحديد ميزانية شهرية","Set monthly budgets")}</summary><div class="budgets">${EXP_CATS.map((c,i)=>`<label for="bud-${i}">${catLabel(c)}<input id="bud-${i}" type="number" min="0" step="50" data-change="budget" data-cat="${esc(c)}" value="${b[c]||""}" placeholder="0"></label>`).join("")}</div></details></section>
      <section class="card"><h2>${L("المصروف اليومي","Spending per day")}</h2>${barChart(daily,{h:80,color:"var(--gold)",labels:["1",String(Math.ceil(nDays/2)),String(nDays)]})}</section>
      <section class="card"><h2>${L("آخر 6 شهور","Last 6 months")}</h2>${six}</section>
      <section class="card"><h2>${L("أهداف الادخار","Savings goals")}</h2><div class="list">${savings || `<div class="empty">${L("ادّخر لشيء محدد: عمرة، كاميرا جديدة، صندوق طوارئ.","Save toward something: Umrah, a new camera, an emergency fund.")}</div>`}</div>
        <form class="inline" data-form="sv-add" style="margin-top:10px"><input type="text" id="sv-name" name="name" placeholder="${L("عمرة","Umrah")}" aria-label="${L("اسم الهدف","Goal name")}" required><input type="number" id="sv-target" name="target" min="1" step="1" placeholder="${L("المبلغ المستهدف","Target")}" aria-label="${L("المبلغ المستهدف بالجنيه","Target amount in EGP")}" required style="width:130px"><button class="btn">${L("إضافة هدف","Add goal")}</button></form></section>
    </div>
    ${billsSection()}${debtsSection()}
  </div>`;
}

/* --- reflect: nightly muhasabah lives in each day doc; weekly reviews in reviews/<Saturday> --- */
function weekSummary(ws){
  const t = todayKey(), keys = Array.from({length:7},(_,i)=>addDays(ws,i)).filter(k=>k<=t), we = addDays(ws,6);
  let logged=0, good=0, five=0, raw=0, witr=0, fasts=0, read=0, newA=0, rev=0, moodS=0, moodN=0, enS=0, enN=0, best=null;
  for (const k of keys){ const d = state.days[k]||{}, p = d.prayers||{}, sn = d.sunnah||{};
    for (const x of PRAYERS){ if (p[x.k]){ logged++; if (p[x.k]==="mosque"||p[x.k]==="ontime") good++; } }
    if (allFive(k)) five++; raw += RAWATIB.filter(r=>sn[r]).length; if (sn.witr) witr++; if (d.fast) fasts++;
    const q = quranOf(k); read += q.read; newA += q.newA; rev += q.rev;
    const r = d.reflect||{}; if (r.mood){ moodS += r.mood; moodN++; } if (r.energy){ enS += r.energy; enN++; }
    const sc = recordedCount(k); if (!best || sc > best.sc) best = {k, sc}; }
  let workouts = 0; for (const k of keys){ if (((state.days[k]||{}).workout?.ex||[]).length) workouts++; }
  const tasks = tasksArr().filter(x=>x.doneAt && x.doneAt>=ws && x.doneAt<=we).length, wins = winsArr().filter(w=>w.date>=ws && w.date<=we);
  let spent = 0, earned = 0; for (const m of new Set([monthKey(ws), monthKey(we)])) for (const x of monthTx(m)) if (x.date>=ws && x.date<=we){ if (x.t==="inc") earned += x.amt; else spent += x.amt; }
  const people = peopleGoalsArr().reduce((a,g)=>a+(g.checkins||[]).filter(c=>c>=ws && c<=we).length,0);
  const lessons = coursesArr().reduce((a,c)=>a+(c.log||[]).filter(d=>d>=ws && d<=we).length,0);
  return {lessons, n:keys.length, logged, good, five, raw, witr, fasts, read, newA, rev, workouts, tasks, wins, spent, earned, people,
    mood: moodN ? moodS/moodN : null, energy: enN ? enS/enN : null, best};
}
function daySummaryBits(k){
  const d = state.days[k] || {}, p = d.prayers || {}, bits = [];
  const np = PRAYERS.filter(x => p[x.k]).length; if (np) bits.push(L(`الصلاة ${np}/5`, `Prayers ${np}/5`));
  const q = quranOf(k); if (q.read) bits.push(L(`قرآن ${q.read} ص`, `Quran ${q.read} p`)); if (q.newA) bits.push(L(`حفظ ${q.newA} آية`, `${q.newA} new ayahs`));
  if ((d.workout?.ex || []).length) bits.push(L("جيم","Gym")); else if (d.rest) bits.push(L("يوم راحة","Rest day"));
  if (d.fast) bits.push(L("صيام","Fast"));
  const sp = monthTx(monthKey(k)).filter(t => t.date === k && t.t !== "inc").reduce((a, t) => a + t.amt, 0); if (sp) bits.push(L(`صرف ${fmtMoney(sp)}`, `Spent ${fmtMoney(sp)}`));
  const r = d.reflect || {}; if (r.good || r.improve || r.grateful || r.mood || r.energy) bits.push(L("محاسبة ✓","Muhasabah ✓"));
  if (wkAnswered(r)) bits.push(WK_MOODS[r.feel] ? wkFeel(r.feel) : L("وقفة ✓", "Pause ✓"));
  const u = urgeOf(k); if (u.ok) bits.push(L(`قاوم ${u.ok}`, `Resisted ${u.ok}`));
  if (!bits.length && Object.keys(d).some(x => x !== "date")) bits.push(L("تسجيلات تانية","Other entries"));
  return bits;
}
function weekDayRows(ws){
  const t = todayKey();
  return `<div class="wkdays">${Array.from({length: 7}, (_, i) => addDays(ws, i)).map(k => {
    const label = `<span class="d">${esc(fmtDay(k, {weekday:"short", day:"numeric", month:"short"}))}</span>`;
    if (k > t) return `<div class="wkday fut">${label}<span class="s">${L("لسه","Upcoming")}</span></div>`;
    const bits = daySummaryBits(k);
    return `<button class="wkday" data-act="open-day" data-k="${k}">${label}<span class="s">${bits.length ? esc(bits.join(" · ")) : `<span class="muted">${L("مفيش تسجيلات","Nothing logged")}</span>`}</span><span class="go" aria-hidden="true">›</span></button>`;
  }).join("")}</div>`;
}
function viewReflect(){
  const t = todayKey(), cur = weekStart(t), ws = state.reviewWeek || cur, we = addDays(ws,6), sm = weekSummary(ws), rv = state.reviews[ws]||{}, s = S();
  const m = (l,v,sub) => `<div class="metric"><span class="l">${l}</span><span class="num" style="font-size:20px;font-weight:700">${v}</span>${sub?`<span class="small muted">${sub}</span>`:""}</div>`;
  const ta = (f, label, ph) => `<label class="stack" style="gap:4px" for="rv-${f}"><span class="lbl">${label}</span><textarea id="rv-${f}" data-change="review" data-f="${f}" placeholder="${ph}">${esc(rv[f]||"")}</textarea></label>`;
  const days30 = lastNDays(30), moods = days30.map(k=>((state.days[k]||{}).reflect||{}).mood||0), energy = days30.map(k=>((state.days[k]||{}).reflect||{}).energy||0);
  const range30 = `${esc(fmtDay(days30[0],{day:"numeric",month:"short"}))} – ${esc(fmtDay(days30[29],{day:"numeric",month:"short"}))}`, rangeW = `${esc(fmtDay(ws,{day:"numeric",month:"short"}))} – ${esc(fmtDay(we,{day:"numeric",month:"short"}))}`;
  const entries = Array.from({length:7},(_,i)=>addDays(ws,i)).filter(k=>{ const r = (state.days[k]||{}).reflect||{}; return r.good||r.improve||r.grateful||wkAnswered(r); }).reverse();
  const past = Object.entries(state.reviews).filter(([w])=>w!==ws).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12);
  const avg = v => v==null ? "—" : `${v.toFixed(1)} <span class="muted" style="font-size:13px;font-weight:500">${moodL(Math.round(v)-1)}</span>`;
  const none = txt => `<span class="muted" style="font-size:15px;font-weight:600">${txt}</span>`;
  return `<div class="daybar"><div><h1>${L("مراجعة الأسبوع","Weekly review")}</h1><div class="sub">${esc(fmtDay(ws,{day:"numeric",month:"short"}))} – ${esc(fmtDay(we,{day:"numeric",month:"short",year:"numeric"}))} · ${L("من السبت إلى الجمعة","Saturday to Friday")}</div></div>
    <div class="nav"><button class="iconbtn" data-act="rv-week" data-d="-7" aria-label="${L("الأسبوع السابق","Previous week")}">${prevArrow()}</button>${ws===cur?"":`<button class="iconbtn" data-act="rv-now">${L("هذا الأسبوع","This week")}</button>`}
      <button class="iconbtn" data-act="rv-week" data-d="7" aria-label="${L("الأسبوع التالي","Next week")}" ${disabledAttr(ws===cur)}>${nextArrow()}</button></div></div>
  <div class="grid">
    <section class="card c12"><h2>${L("أسبوعك بالأرقام","Your week in numbers")} <span class="right muted">${ws===cur ? L(`${sm.n} من 7 أيام حتى الآن`, `${sm.n} of 7 days so far`) : rangeW}</span></h2>
      <div class="metrics">
        ${sm.logged ? m(L("الصلاة في وقتها","Prayers on time"), `${pct(sm.good,sm.logged)}%`, L(`أيام الخمس كاملة: ${sm.five}`, `${sm.five} days with all five`)) : m(L("الصلاة","Prayers"), none(L("مفيش صلوات متسجلة","No prayers logged")))}
        ${m(L("السنن الرواتب","Regular sunnah"), `${pct(sm.raw, sm.n*5)}%`, L(`ليالي الوتر: ${sm.witr}`, `witr ${sm.witr} nights`))}
        ${m(L("الصيام","Fasts"), sm.fasts)}
        ${m(L("صفحات القرآن","Quran pages"), sm.read, L(`مراجعة ${sm.rev} · آيات جديدة ${sm.newA}`, `${sm.rev} revised · ${sm.newA} new ayahs`))}
        ${m(L("التمارين","Workouts"), `${sm.workouts} / ${s.gymGoal}`)}
        ${m(L("المهام المنتهية","Tasks done"), sm.tasks, L(`إنجازات: ${sm.wins.length}`, `${sm.wins.length} wins`))}
        ${m(L("المصروف","Spent"), fmtMoney(sm.spent), sm.earned?L(`الدخل ${fmtMoney(sm.earned)}`, `earned ${fmtMoney(sm.earned)}`):"")}
        ${m(L("الأهل والأصدقاء","Family and friends"), sm.people, L("أهداف تمت","goals checked off"))}
        ${m(L("دروس سمعتها","Lessons listened"), sm.lessons, L("من الدورات","from your courses"))}
        ${m(L("المزاج","Mood"), avg(sm.mood))}
        ${m(L("الطاقة","Energy"), avg(sm.energy))}
        ${sm.best && sm.best.sc > 0 ? m(L("أكتر يوم تسجيلًا","Fullest day"), esc(fmtDay(sm.best.k,{weekday:"long"})), L(`${sm.best.sc} مسجّل`, `${sm.best.sc} recorded`)) : ""}
      </div>
      <h3 style="margin-top:16px">${L("أيام الأسبوع","Day by day")}</h3>
      ${weekDayRows(ws)}
      ${sm.wins.length?`<h3 style="margin-top:14px">${L("إنجازات هذا الأسبوع","Wins this week")}</h3><div class="list">${sm.wins.map(w=>`<div class="item small"><div class="t">${esc(w.text)}</div></div>`).join("")}</div>`:""}</section>
    ${goalsSection()}
    <section class="card c7"><h2>${L("دفتر المحاسبة","Muhasabah journal")} <span class="right muted">${rangeW}</span></h2>
      ${entries.length ? entries.map(k=>{ const r = state.days[k].reflect, wk = wkAnswered(r) ? wkParts(r) : null; return `<div class="entry"><div class="row small"><b>${esc(fmtDay(k,{weekday:"long",day:"numeric",month:"short"}))}</b>${wk && wk.feel?`<span class="chip">${esc(wk.feel)}</span>`:""}${r.mood?`<span class="chip accent">${L("المزاج","Mood")} ${r.mood}</span>`:""}${r.energy?`<span class="chip gold">${L("الطاقة","Energy")} ${r.energy}</span>`:""}</div>
        ${r.good?`<p><span class="lbl">${L("أحسنت","Went well")} · </span>${esc(r.good)}</p>`:""}${r.improve?`<p><span class="lbl">${L("سأحسّن","Do better")} · </span>${esc(r.improve)}</p>`:""}${r.grateful?`<p><span class="lbl">${L("الحمد لله","Alhamdulillah")} · </span>${esc(r.grateful)}</p>`:""}
        ${wk && wk.moments.length?`<p><span class="lbl">${L("لحظات حلوة","Good moments")} · </span>${esc(wk.moments.join("، "))}</p>`:""}${wk && wk.next?`<p><span class="lbl">${L("نية بكرة","Tomorrow's intention")} · </span>${esc(wk.next)}</p>`:""}${wk && wk.note?`<p><span class="lbl">${L("ملاحظة","Note")} · </span>${esc(wk.note)}</p>`:""}</div>`; }).join("") : `<div class="empty">${L("مفيش محاسبة مكتوبة في الأسبوع ده. اكتب كل ليلة سطر أو اتنين في كارت المحاسبة في صفحة اليوم.","No muhasabah written this week. Each night, write a line or two in the Muhasabah card on Today.")}</div>`}</section>
    <section class="card c5"><h2>${L("المراجعة","Review")}</h2><div class="stack">
      <div class="row small"><span class="muted">${L("كيف كان أسبوعك؟","How was this week?")}</span><div class="seg">${MOODS_EN.map((x,i)=>`<button data-act="rv-rate" data-v="${i+1}" aria-pressed="${rv.rating===i+1}" title="${moodL(i)}" aria-label="${i+1} – ${moodL(i)}">${i+1}</button>`).join("")}</div><span class="muted">${rv.rating?moodL(rv.rating-1):""}</span></div>
      ${ta("good", L("ما أحسنت فيه هذا الأسبوع","What went well this week"), L("صليت الفجر في وقته كل يوم","Prayed every Fajr on time"))}
      ${ta("bad", L("ما لم يمضِ جيدًا، ولماذا","What didn't go well, and why"), L("فوّت الجيم مرتين لأني سهرت","Skipped the gym twice because I slept late"))}
      ${(()=>{ const pw = addDays(ws,-7), pr = state.reviews[pw]||{}; if (!pr.focus) return "";
        return `<div class="row small" style="align-items:center"><span class="muted">${L("وصيتك للأسبوع اللي فات:","Last week's focus:")}</span><b>${esc(pr.focus)}</b></div>
        <div class="row small"><span class="muted">${L("خلصتها؟","Did you do it?")}</span><div class="seg">${[[1,L("تمام ✓","Fully ✓")],[2,L("جزء منها","Partly")],[3,L("لسه","Not yet")]].map(([v,l])=>`<button data-act="focus-done" data-w="${pw}" data-v="${v}" aria-pressed="${pr.focusResult===v}">${l}</button>`).join("")}</div></div>`; })()}
      ${ta("focus", L("هدفي الوحيد للأسبوع القادم","My one focus for next week"), L("النوم قبل 11 كل ليلة","Sleep by 11 every night"))}
      <p class="small muted" style="margin:0">${L("سيظهر هدفك أعلى صفحة اليوم طوال الأسبوع القادم.","Your focus shows at the top of Today all next week.")}</p></div></section>
    ${scrollWeekCard(ws)}
    <section class="card c6"><h2>${L("المزاج، آخر 30 يومًا","Mood, last 30 days")} <span class="right muted">${range30}</span></h2>${barChart(moods,{h:70,color:"var(--accent)",labels:[fmtDay(days30[0],{day:"numeric",month:"short"}),L("1 سيئ جدًا · 5 ممتاز","1 very low · 5 great"),fmtDay(days30[29],{day:"numeric",month:"short"})]})}</section>
    <section class="card c6"><h2>${L("الطاقة، آخر 30 يومًا","Energy, last 30 days")} <span class="right muted">${range30}</span></h2>${barChart(energy,{h:70,color:"var(--gold)",labels:[fmtDay(days30[0],{day:"numeric",month:"short"}),"",fmtDay(days30[29],{day:"numeric",month:"short"})]})}</section>
    <section class="card c12"><h2>${L("مراجعات سابقة","Past reviews")}</h2><div class="list">
      ${past.length ? past.map(([w,r])=>`<div class="item"><div class="t"><b>${L(`أسبوع ${esc(fmtDay(w,{day:"numeric",month:"short"}))}`, `Week of ${esc(fmtDay(w,{day:"numeric",month:"short"}))}`)}</b>${r.rating?` <span class="chip">${moodL(r.rating-1)}</span>`:""}${r.focus?`<div class="small muted">${L("الهدف","Focus")}: ${esc(r.focus)}${r.focusResult?` · ${r.focusResult===1?L("تمام ✓","done ✓"):r.focusResult===2?L("جزء منها","partly"):L("لسه","not yet")}`:""}</div>`:""}</div><button class="btn sm ghost" data-act="rv-open" data-w="${w}">${L("فتح","Open")}</button></div>`).join("") : `<div class="empty">${L("مراجعات الجمعة ستتجمع هنا.","Your Friday reviews will collect here.")}</div>`}</div></section>
    ${badgesCard()}
  </div>`;
}

/* ---------- Quran text and adhkar: published beside the page as quran.json and adhkar.json, loaded on first use ---------- */
const DATA = {quran:null, adhkar:null, err:{}, loading:{}};
let PAGES = null, SURAH_PAGE = null, QNORM = null, ANORM = null;
function need(kind){
  if (DATA[kind] || DATA.loading[kind] || DATA.err[kind]) return;
  DATA.loading[kind] = true;
  fetch(kind + ".json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { DATA[kind] = j; if (kind === "quran") buildQuranIndex();
      /* the ayah panel asks for its data when it opens, so the sheet can be on screen while the file is still arriving.
         Without this it keeps showing "loading the tafsir" after the text has landed: the panel is a sheet, and the
         page render that follows a load does not rebuild it. */
      if (state.ayaPanel && window.refreshAyaSheet) refreshAyaSheet(); })
    .catch(() => { DATA.err[kind] = true; })
    .finally(() => { DATA.loading[kind] = false; scheduleRender(); });
}
function buildQuranIndex(){
  PAGES = Array.from({length:605}, () => []); SURAH_PAGE = [0];
  DATA.quran.s.forEach((s, si) => { s.p.forEach((p, ai) => { PAGES[p].push([si+1, ai+1]); }); SURAH_PAGE.push(s.p[0]); });
}
const normAr = t => t.replace(/[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]/g, "").replace(/[ٱأإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/\s+/g, " ").trim();
const toArDigits = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
const loadingCard = (kind) => DATA.err[kind]
  ? `<div class="card"><div class="empty">${L("تعذّر تحميل البيانات.","Couldn't load the data.")} <button class="btn sm" data-act="retry" data-k="${kind}">${L("حاول مرة أخرى","Try again")}</button></div></div>`
  : `<div class="card"><div class="empty">${kind==="quran"?L("جارٍ تحميل المصحف…","Loading the mushaf…"):L("جارٍ تحميل الأذكار…","Loading the adhkar…")}</div></div>`;
const subnav = items => `<nav class="subnav">${items.map(([h,l])=>`<a href="#${h}" ${state.view===h?`aria-current="page"`:""}>${l}</a>`).join("")}</nav>`;
const quranNav = () => subnav([["quran",L("المتابعة والحفظ","Tracking and hifz")],["mushaf",L("المصحف","Mushaf")]]);
const deenNav = () => subnav([["prayers",L("الصلاة والصيام","Salah and fasting")],["adhkar",L("الأذكار والأدعية","Adhkar and duas")],["deen-courses",L("الدروس والدورات","Lessons and courses")]]);
const workNav = () => subnav([["work",L("المهام والإنجازات","Tasks and wins")],["work-courses",L("دورات المجال","Courses in my field")]]);
let QSIZE = 26; try { QSIZE = clamp(+localStorage.getItem("hayati-qsize") || 26, 18, 40); } catch(e){}

/* ---------- Quran recitation: one ayah file per verse from everyayah.com, saved on this device the first time it plays ---------- */
const QR_RECITERS = [["Husary_Mujawwad_64kbps","الحصري (مجوّد)","Al-Husary (Mujawwad)"],["Husary_128kbps","الحصري (مرتّل)","Al-Husary (Murattal)"],["Minshawy_Mujawwad_64kbps","المنشاوي (مجوّد)","Al-Minshawi (Mujawwad)"],["Abdul_Basit_Mujawwad_128kbps","عبد الباسط (مجوّد)","Abdul Basit (Mujawwad)"],["Alafasy_64kbps","مشاري العفاسي","Mishary Alafasy"]];
let QR_ID = QR_RECITERS[0][0]; try { const v = localStorage.getItem("hayati-reciter"); if (QR_RECITERS.some(r => r[0] === v)) QR_ID = v; } catch(e){}
const QR_CACHE = "hayati-quran-audio", QR_BASE = "https://everyayah.com/data/";
const QR = {have:new Set(), el:null, url:null, sig:null, list:[], i:0, playing:false, err:false, dl:null, wait:false};
const qrKey = (s, a) => QR_ID + "/" + String(s).padStart(3,"0") + String(a).padStart(3,"0");
(async () => { try { if (!window.caches) return; const c = await caches.open(QR_CACHE); (await c.keys()).forEach(r => QR.have.add(r.url.replace(QR_BASE,"").replace(/\.mp3$/,""))); scheduleRender(); } catch(e){} })();
async function qrEnsure(){
  need("quran");
  for (let i = 0; i < 80 && !(DATA.quran && PAGES); i++){ if (DATA.err.quran) break; await new Promise(r => setTimeout(r, 250)); }
  return !!(DATA.quran && PAGES);
}
const qrPagesOf = pgs => pgs.flatMap(p => PAGES && PAGES[p] ? PAGES[p] : []);
async function qrBlob(key){
  const url = QR_BASE + key + ".mp3";
  let c = null; try { c = window.caches ? await caches.open(QR_CACHE) : null; } catch(e){}
  if (c){ const hit = await c.match(url); if (hit) return URL.createObjectURL(await hit.blob()); }
  const r = await fetch(url); if (!r.ok) throw new Error("http " + r.status);
  if (c){ try { await c.put(url, r.clone()); QR.have.add(key); } catch(e){} }
  return URL.createObjectURL(await r.blob());
}
function qrStop(){ if (QR.el){ QR.el.pause(); QR.el.src = ""; } if (QR.url){ URL.revokeObjectURL(QR.url); QR.url = null; } QR.el = null; QR.sig = null; QR.playing = false; QR.wait = false; state.hitAya = null; scheduleRender(); }
async function qrPlayAt(sig, list, i){
  if (QR.sig !== sig) return;
  if (i >= list.length){ qrStop(); return; }
  const [s, a] = list[i]; QR.i = i; QR.err = false; QR.wait = true; scheduleRender();
  let u; try { u = await qrBlob(qrKey(s, a)); } catch(e){ if (QR.sig === sig){ QR.err = true; QR.wait = false; QR.playing = false; scheduleRender(); } return; }
  if (QR.sig !== sig){ URL.revokeObjectURL(u); return; }
  if (QR.el){ QR.el.pause(); } if (QR.url) URL.revokeObjectURL(QR.url);
  QR.url = u; const el = new Audio(u); QR.el = el; QR.wait = false; state.hitAya = [s, a];
  el.addEventListener("play", () => { QR.playing = true; scheduleRender(); });
  el.addEventListener("pause", () => { if (QR.el === el){ QR.playing = false; scheduleRender(); } });
  el.addEventListener("ended", () => qrPlayAt(sig, list, i + 1));
  el.addEventListener("error", () => { QR.err = true; QR.playing = false; scheduleRender(); });
  try { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({title: SURAH_AR[s-1] + " : " + a, artist: (QR_RECITERS.find(r => r[0] === QR_ID)||[])[1] || ""}); } catch(e){}
  el.play().catch(() => { QR.err = true; scheduleRender(); });
  if (list[i+1]) qrBlob(qrKey(list[i+1][0], list[i+1][1])).then(x => URL.revokeObjectURL(x)).catch(()=>{});
  scheduleRender();
}
async function qrPlay(pgs){
  const sig = QR_ID + ":" + pgs.join(",");
  if (QR.sig === sig && QR.el){ if (QR.el.paused) QR.el.play().catch(()=>{}); else QR.el.pause(); return; }
  qrStop(); QR.sig = sig; QR.wait = true; scheduleRender();
  if (!(await qrEnsure())){ QR.err = true; QR.wait = false; QR.sig = null; scheduleRender(); return; }
  if (QR.sig !== sig) return;
  QR.list = qrPagesOf(pgs); qrPlayAt(sig, QR.list, 0);
}
async function qrDownload(pgs){
  if (QR.dl && QR.dl.busy) return;
  QR.dl = {busy:true, done:0, total:0, err:false}; scheduleRender();
  if (!(await qrEnsure())){ QR.dl = {busy:false, err:true, done:0, total:0}; scheduleRender(); return; }
  const rid = QR_ID, todo = qrPagesOf(pgs).map(([s,a]) => qrKey(s,a)).filter(k => !QR.have.has(k));
  QR.dl.total = todo.length; scheduleRender();
  try {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); } catch(e){}
    const c = await caches.open(QR_CACHE); let n = 0;
    const worker = async () => { while (n < todo.length){ const k = todo[n++]; const r = await fetch(QR_BASE + k + ".mp3"); if (!r.ok) throw new Error("http " + r.status); await c.put(QR_BASE + k + ".mp3", r); QR.have.add(k); QR.dl.done++; scheduleRender(); } };
    await Promise.all([worker(), worker(), worker()]);
  } catch(e){ QR.dl.err = true; }
  QR.dl.busy = false; scheduleRender();
}
function qrecBar(pgs){
  const ready = PAGES ? qrPagesOf(pgs) : null, saved = ready && ready.length && ready.every(([s,a]) => QR.have.has(qrKey(s,a)));
  const j = juzOf(pgs[0]), on = QR.sig === QR_ID + ":" + pgs.join(","), dl = QR.dl;
  const juzPages = Array.from({length: (JUZ_START[j] || 605) - JUZ_START[j-1]}, (_, i) => JUZ_START[j-1] + i);
  const opts = QR_RECITERS.map(r => `<option value="${r[0]}" ${r[0]===QR_ID?"selected":""}>${LANG==="en"?r[2]:r[1]}</option>`).join("");
  const playLbl = QR.wait && on ? L("… جارٍ التحميل","… Loading") : on && QR.playing ? L("⏸ إيقاف مؤقت","⏸ Pause") : L("▶ استمع للصفحة","▶ Listen to this page");
  const dlLbl = dl && dl.busy ? L(`جارٍ التحميل ${dl.done}/${dl.total}`, `Saving ${dl.done}/${dl.total}`) : null;
  return `<div class="row qrec" style="margin:12px 0;gap:8px;flex-wrap:wrap"><b>${L("🎧 التلاوة","🎧 Recitation")}</b>
    <select data-change="qr-reciter" aria-label="${L("القارئ","Reciter")}">${opts}</select>
    <button class="btn sm primary" data-act="qr-play" data-pgs="${pgs.join(",")}">${playLbl}</button>
    ${QR.sig ? `<button class="btn sm ghost" data-act="qr-stop">${L("⏹ إنهاء","⏹ Stop")}</button>` : ""}
    ${dlLbl ? `<span class="chip">${dlLbl}</span>` : `<button class="btn sm ${saved?"ghost":""}" data-act="qr-dl" data-pgs="${pgs.join(",")}" ${saved?"disabled":""}>${saved?L("✓ صوت الصفحة محفوظ للأوفلاين","✓ Page audio saved offline"):L("⬇ حمّل صوت الصفحة للأوفلاين","⬇ Save page audio offline")}</button>
    <button class="btn sm ghost" data-act="qr-dl" data-pgs="${juzPages.join(",")}">${L(`⬇ حمّل الجزء ${j} (حوالي 50 ميجا)`, `⬇ Save juz ${j} (about 50 MB)`)}</button>`}
    ${QR.err ? `<span class="small" style="color:var(--bad,#b3261e)">${L("تعذّر تشغيل الصوت. اتأكد من النت أو حمّل الصفحة قبل كدة.","Couldn't play. Check your connection, or save the page first.")}</span>` : ""}
    ${dl && dl.err && !dl.busy ? `<span class="small" style="color:var(--bad,#b3261e)">${L("التحميل وقف. حاول تاني، اللي اتحمّل متحفظ.","Saving stopped. Try again; saved files are kept.")}</span>` : ""}</div>`;
}
/* the leaves the reader is showing for page p: the page itself, or the spread it sits in on a wide screen. One rule,
   used by the reader and by the confirmation, so the button can never name a page the reader is not showing */
function mushafSpan(p){
  if (state.mushafMode !== "page" || window.innerWidth < 900) return [p];
  const a = p % 2 ? p : p - 1;
  return [a, a + 1].filter(x => x <= 604);
}
function viewMushaf(){
  const head = `<div class="daybar"><div><h1>${L("المصحف","Mushaf")}</h1><div class="sub">${L("برواية حفص عن عاصم · الرسم العثماني","Hafs an Asim · Uthmani script")}</div></div></div>${quranNav()}`;
  const mode = state.mushafMode;
  // the printed pages need only the small PAGE_META index; the 1.4 MB text loads only for Text mode or a search
  if (mode === "text" || state.qSearchPending || state.mushafLink) need("quran");
  if ((mode === "text" || state.mushafLink) && !DATA.quran) return head + loadingCard("quran");
  /* #92: a link carries a surah and an ayah, not a page. The ayah-to-page map is in quran.json (s.p), so the page is
     taken from there the moment the text is here; the link's page wins over the remembered reading page, so a session
     left on another page cannot open that other page first. */
  if (state.mushafLink && DATA.quran){ const [ls, la] = state.mushafLink; state.mushafPage = DATA.quran.s[ls-1].p[la-1]; state.mushafLink = null; state.linkScroll = true; }
  if (state.qSearchPending && DATA.quran){ state.qSearchPending = false; runQuranSearch(state.qSearch); }
  const s = S(), Q = DATA.quran ? DATA.quran.s : null;
  if (!state.mushafPage) state.mushafPage = s.readingPage || 1;
  const p = clamp(state.mushafPage, 1, 604), meta = PAGE_META[p-1], fs = meta[1][0], juz = meta[0];
  const names = meta[1].map(n => SURAH_AR[n-1]).join(" · ");
  const list = mode === "text" ? PAGES[p] : [], hq = mode === "text" ? Q[list[0][0]-1].h[list[0][1]-1] : 0;
  let body = "";
  for (const [sn, an] of list){
    const su = Q[sn-1];
    if (an === 1){
      body += `<span class="sura-head">${esc(su.n)}<small>${L(su.m?"مكية":"مدنية", su.m?"Meccan":"Medinan")} · ${L(`آياتها ${su.a.length}`, `${su.a.length} ayahs`)}${LANG==="en"?` · ${esc(su.e)}`:""}</small></span>`;
      if (sn !== 1 && sn !== 9) body += `<span class="basmala">${esc(DATA.quran.basmala)}</span>`;
    }
    const sel = state.selAya && state.selAya[0]===sn && state.selAya[1]===an, hit = state.hitAya && state.hitAya[0]===sn && state.hitAya[1]===an;
    body += `<span class="aya ${sel?"sel":""} ${hit&&!sel?"hit":""}" data-act="aya" data-s="${sn}" data-a="${an}">${esc(su.a[an-1])}${su.sj.includes(an)?" ۩":""} <span class="aya-n">﴿${toArDigits(an)}﴾</span></span> `;
  }
  let bar = "";
  if (state.selAya && list.some(x => x[0]===state.selAya[0] && x[1]===state.selAya[1])){
    const [ss, aa] = state.selAya;
    bar = `<div class="mbar"><b>${L(`سورة ${SURAH_AR[ss-1]}، الآية ${aa}`, `${SURAH_TR[ss-1]} ${ss}:${aa}`)}</b><span class="spacer"></span>
      <button class="btn sm" data-act="aya-hifz">${L("حفظت حتى هذه الآية","Memorized up to here")}</button>
      <button class="btn sm" data-act="aya-copy">${L("نسخ","Copy")}</button>
      <button class="btn sm ${(S().favAyahs||[]).some(f=>f[0]===ss&&f[1]===aa)?"primary":""}" data-act="aya-fav">${(S().favAyahs||[]).some(f=>f[0]===ss&&f[1]===aa)?L("⭐ محفوظة","⭐ Saved"):L("⭐ احفظ الآية","⭐ Save ayah")}</button>
      <button class="btn sm" data-act="aya-open">${L("تفسير","Tafsir")}</button>
      <a class="btn sm" href="https://quran.com/${ss}/${aa}" target="_blank" rel="noopener">${L("استمع وتفسير ↗","Listen and tafsir ↗")}</a></div>`;
  }
  const pgs = mushafSpan(p), spread = pgs.length > 1;
  const step = spread ? 2 : 1;
  /* a spread can hold two surahs and two juz, so label it from both leaves, never from one */
  const spreadNames = [...new Set(pgs.flatMap(pg => PAGE_META[pg-1][1]))].map(n => SURAH_AR[n-1]).join(" · ");
  const spreadJuz = [...new Set(pgs.map(pg => PAGE_META[pg-1][0]))];
  const juzLabel = spreadJuz.length > 1 ? `${L("الجزءان","Juz")} ${spreadJuz[0]}-${spreadJuz[1]}` : juzWords(spreadJuz[0]);
  const isMark = pgs.includes(s.readingPage);
  const pageHead = pg => { const m = PAGE_META[pg-1]; return `<div class="mp-head"><span>${esc(m[1].map(n=>SURAH_AR[n-1]).join(" · "))}</span><span>${L("الجزء","Juz")} ${toArDigits(m[0])}</span></div>`; };
  if (mode === "page") setTimeout(() => { for (const n of [pgs[pgs.length-1]+1, pgs[pgs.length-1]+2, pgs[0]-1]) if (n >= 1 && n <= 604) mushafUrl(n).catch(()=>{}); }, 400);
  /* #92: a link lands on the ayah, not on the top of the page: text mode scrolls the highlighted ayah into view once */
  if (state.linkScroll){ state.linkScroll = false; setTimeout(() => { const el = document.querySelector(".aya.sel"); if (el) try { el.scrollIntoView({ block: "center" }); } catch (e){} }, 80); }
  /* focus mode is a page-mode state: in text mode there is no stage and no visible toggle, so it ends here */
  if (mode !== "page" && state.mFocus){ state.mFocus = false; try { document.body.classList.remove("m-focus"); } catch (e){} }
  const focus = !!state.mFocus;
  /* one leaf template, so the drag track can build the neighbouring page with exactly the same markup */
  window.MUSHAF_LEAF = (pg, extra) => { return `<figure class="mp ${extra||""}"><div class="mp-frame"><img data-pg="${pg}" ${MUSHAF.urls[pg]?`src="${MUSHAF.urls[pg]}"`:""} alt="${L("صفحة","Page")} ${pg}" width="1024" height="1656" decoding="async" draggable="false"><span class="mp-load">${L("جارٍ تحميل الصفحة…","Loading the page…")}</span><button class="mp-retry btn sm" data-act="m-retry">${L("تعذّر التحميل. اضغط للمحاولة مرة أخرى","Couldn't load. Tap to try again")}</button></div><figcaption>${toArDigits(pg)}</figcaption></figure>`; };
  window.MUSHAF_URL = mushafUrl;
  /* the reader is the screen now: a 44px bar at the top, a 48px bar at the bottom, and the leaf between them */
  const night = document.documentElement.dataset.theme === "dark";
  const playOn = QR.sig === QR_ID + ":" + pgs.join(",");
  const playLabel = QR.wait && playOn ? L("… جارٍ التحميل","… Loading") : playOn && QR.playing ? L("إيقاف مؤقت","Pause") : L("استمع للصفحة","Listen to the page");
  /* reading confirmation is the reader's primary action: it sits in the bottom bar, not in the settings sheet */
  const readBtn = `<button class="btn primary mpn-read" data-act="m-read" data-p="${pgs[0]}" data-n="${pgs.length}">${pgs.length>1?L("قرأت الصفحتين ✓","I read both pages ✓"):L("قرأت هذه الصفحة ✓","I read this page ✓")}</button>`;
  const book = `<div class="mpaper${state.mChrome?"":" mchrome-off"}" id="mpaper">
    <div class="mpaper-top" role="toolbar" aria-label="${L("شريط القارئ","Reader bar")}">
      <button class="mpaper-ibtn" data-act="m-back" aria-label="${L("إغلاق المصحف والرجوع للقرآن","Close the mushaf and go to the Quran")}" title="${L("إغلاق","Close")}">${MICO.close}</button>
      <span class="mpaper-names">${esc(spreadNames)}</span>${state.selAya ? `<span class="mpaper-aya" dir="rtl" lang="ar" aria-label="${L("الآية المطلوبة","The linked ayah")}">﴿${L(`سورة ${SURAH_AR[state.selAya[0]-1]} · ${toArDigits(state.selAya[1])}`, `${SURAH_TR[state.selAya[0]-1]} ${state.selAya[0]}:${state.selAya[1]}`)}﴾</span>` : ""}
      <span class="mpaper-juz">${juzLabel}<span class="mpaper-pg"> · <bdi dir="ltr">${pgs.length>1?`${pgs[0]}-${pgs[1]}`:p}</bdi></span></span>
      <button class="mpaper-ibtn" data-act="m-night" aria-pressed="${night}" aria-label="${L("الوضع الليلي","Night mode")}" title="${L("الوضع الليلي","Night mode")}">${MICO.moon}</button>
      <button class="mpaper-ibtn" data-act="m-mark-go" aria-label="${L(`علامتي: صفحة ${s.readingPage}`, `My bookmark: page ${s.readingPage}`)}" title="${L("علامتي","My bookmark")}">${MICO.mark}</button>
      <button class="mpaper-ibtn" data-act="m-tools" aria-haspopup="dialog" aria-label="${L("الإعدادات","Settings")}" title="${L("الإعدادات","Settings")}">${MICO.gear}</button>
    </div>
    <div class="book ${spread?"spread":""}" id="book" dir="rtl" data-navdir="${LANG==="en"?"ltr":"rtl"}" data-step="${step}">${pgs.map(pg=>window.MUSHAF_LEAF(pg, spread?(pg%2?"right":"left"):"")).join("")}
      </div>
    <div class="mpaper-nav" role="toolbar" aria-label="${L("شريط التنقل","Navigation bar")}">
      <div class="mpn-prog">
        <input class="mrange" type="range" min="1" max="604" step="1" value="${p}" data-change="m-range" aria-label="${L("التقدّم في المصحف","Mushaf progress")}">
        <button class="mpaper-ibtn pnav-jump" data-act="m-jump" aria-haspopup="dialog" aria-label="${L("اذهب لصفحة","Go to page")}" title="${L("اذهب لصفحة","Go to page")}"><bdi dir="ltr">${pgs.length>1?`${pgs[0]}-${pgs[1]}`:p}/604</bdi></button>
      </div>
      <div class="mpn-main">
        <button class="mpaper-ibtn" data-act="qr-play" data-pgs="${pgs.join(",")}" aria-label="${playLabel}" title="${playLabel}">${playOn && QR.playing ? MICO.pause : MICO.play}</button>
        ${readBtn}
        <button class="mpaper-ibtn" data-act="m-mark" aria-pressed="${isMark}" aria-label="${L("اجعل علامتي هنا","Move my bookmark here")}" title="${L("علامتي هنا","Bookmark here")}">${MICO.markHere}</button>
        <button class="mpaper-ibtn" data-act="m-search" aria-label="${L("بحث في القرآن","Search the Quran")}" title="${L("بحث","Search")}">${MICO.search}</button>
      </div>
    </div>
  </div>`;
  const juzOpts = JUZ_START.map((pg,i)=>`<option value="${pg}" ${juzOf(p)===i+1?"selected":""}>${L("الجزء","Juz")} ${i+1}</option>`).join("");
  const surOpts = SURAH_AR.map((n,i)=>`<option value="${i+1}" ${fs===i+1?"selected":""}>${i+1}. ${LANG==="en"?SURAH_TR[i]:n}</option>`).join("");
  /* every secondary control lives in one labelled sheet now, so the page keeps the screen */
  const dlJuz = mode === "page" ? (() => { const j = juzOf(p), bs = juzBundles(j), allReady = bs.every(b=>MUSHAF.ready[b]), d = state.juzDl && state.juzDl.j === j ? state.juzDl : null;
      const label = allReady ? L(`الجزء ${j} محمّل ✓`, `Juz ${j} downloaded ✓`) : d && d.err ? L("تعذّر التحميل، حاول تاني","Download failed, try again") : d ? L(`جارٍ تحميل الجزء ${j}… ${d.done}/${d.total}`, `Downloading juz ${j}… ${d.done}/${d.total}`) : L(`حمّل الجزء ${j} كله`, `Download all of juz ${j}`);
      const allDone = APP_MODE && Array.from({length:604},(_,i)=>i).every(b=>MUSHAF.ready[b]), ad = state.allDl;
      const allBtn = !APP_MODE ? "" : `<button class="btn sm" data-act="m-dl-all" ${allDone?"disabled":""}>${allDone?L("المصحف كله محمّل ✓","Whole mushaf downloaded ✓"):ad&&ad.err?L("تعذّر التحميل، حاول تاني","Download failed, try again"):ad&&ad.done<ad.total?L(`جارٍ تحميل المصحف… ${ad.done}/604`, `Downloading the mushaf… ${ad.done}/604`):L("حمّل المصحف كله (57 ميجا)","Download the whole mushaf (57 MB)")}</button>`;
      return `<div class="msheet-row"><span class="msheet-k">${L("التحميل للعمل بدون نت","Offline")}</span><div class="msheet-btns">${allBtn}<button class="btn sm ${allReady?"":"primary"}" data-act="m-dl-juz" ${allReady?"disabled":""}>${label}</button></div></div>`; })() : "";
  window.MUSHAF_TOOLS = `
    <div class="msheet-row"><span class="msheet-k">${L("العرض","View")}</span><div class="seg"><button data-act="m-mode" data-v="page" aria-pressed="${mode==="page"}">${L("صفحة المصحف","Mushaf page")}</button><button data-act="m-mode" data-v="text" aria-pressed="${mode==="text"}">${L("النص","Text")}</button></div></div>
    <div class="msheet-row"><span class="msheet-k">${L("السورة","Surah")}</span><select id="m-surah" data-change="m-surah" aria-label="${L("السورة","Surah")}">${surOpts}</select></div>
    <div class="msheet-row"><span class="msheet-k">${L("الجزء","Juz")}</span><select id="m-juz" data-change="m-juz" aria-label="${L("الجزء","Juz")}">${juzOpts}</select></div>
    <div class="msheet-row"><span class="msheet-k">${L("اذهب لصفحة","Go to page")}</span><input id="m-page" type="number" min="1" max="604" inputmode="numeric" placeholder="${L("صفحة","Page")}" data-change="m-page" aria-label="${L("اذهب لصفحة","Go to page")}"></div>
    ${dlJuz}
    ${mode==="text"?`<div class="msheet-row"><span class="msheet-k">${L("حجم الخط","Text size")}</span><div class="msheet-btns"><button class="btn sm" data-act="qsize" data-d="-2" aria-label="${L("تصغير الخط","Smaller text")}">A−</button><button class="btn sm" data-act="qsize" data-d="2" aria-label="${L("تكبير الخط","Larger text")}">A+</button></div></div>`:""}
    ${isMark?"":`<div class="msheet-row"><button class="btn sm" data-act="m-mark-go">${L(`علامتي: صفحة ${s.readingPage}`, `My bookmark: page ${s.readingPage}`)}</button></div>`}
    <p class="small muted" style="margin:6px 0 0">${L("الإعراب وأسباب النزول والوقفات التدبرية: Quranpedia.net · " + TAFSIR_CREDIT.ar, "I'rab, occasions of revelation and reflections: Quranpedia.net · " + TAFSIR_CREDIT.en)}</p>
  `;
  const res = state.qSearchRes;
  const results = state.qSearchPending ? `<div class="card" style="margin-top:14px"><div class="empty">${DATA.err.quran?L("تعذّر تحميل نص القرآن للبحث.","Couldn't load the Quran text for search.")+` <button class="btn sm" data-act="retry" data-k="quran">${L("حاول مرة أخرى","Try again")}</button>`:L("جارٍ تحميل نص القرآن للبحث…","Loading the Quran text for search…")}</div></div>` : res ? `<div class="card" style="margin-top:14px"><h2>${L("نتائج البحث","Search results")} <span class="right muted">${res.length>=50?L("أول 50 نتيجة","first 50 results"):res.length}</span>
      <button class="btn sm ghost" data-act="q-search-clear">${L("إغلاق","Close")}</button></h2>
      ${res.length ? res.map(([sn,an])=>`<div class="qres" data-act="q-go" data-s="${sn}" data-a="${an}" role="button" tabindex="0"><div class="small muted">${L(`سورة ${SURAH_AR[sn-1]}، الآية ${an}`, `${SURAH_TR[sn-1]} ${sn}:${an}`)} · ${L("صفحة","page")} ${Q[sn-1].p[an-1]}</div><div class="tx">${esc(Q[sn-1].a[an-1])}</div></div>`).join("") : `<div class="empty">${L("لا توجد نتائج. جرّب كلمة أقصر أو بدون همزات.","No results. Try a shorter word.")}</div>`}</div>` : "";
  return head + `<div class="card">
    ${mode==="page" ? "" : qrecBar(pgs)}
    ${mode==="page" ? book : `<div class="mhead" style="margin-top:12px"><span>${esc(names)}</span><span>${L("الجزء","Juz")} ${toArDigits(juz)} · ${L("الحزب","Hizb")} ${toArDigits(Math.ceil(hq/4))}</span></div>
    <div class="mpage" dir="rtl" lang="ar" style="--qsize:${QSIZE}px">${body}</div>
    ${bar}
    ${state.selAya ? "" : `<div class="mfoot"><span class="small muted">${isMark?L("هذه علامة الختمة.","This is your khatma bookmark."):`<button class="btn sm ghost" data-act="m-mark">${L("اجعل علامتي هنا","Move my bookmark here")}</button>`}</span>
      <button class="btn primary" data-act="m-read" data-p="${p}" data-n="1">${L("قرأت هذه الصفحة ✓","I read this page ✓")}</button></div>`}`}
  </div>
  <div class="card" style="margin-top:14px"><form class="inline" data-form="q-search"><input type="search" id="q-search" name="q" placeholder="${L("ابحث في القرآن: الصبر","Search the Quran in Arabic: الصبر")}" value="${esc(state.qSearch||"")}" aria-label="${L("ابحث في القرآن","Search the Quran")}" required><button class="btn">${L("بحث","Search")}</button></form>
    <p class="small muted" style="margin:8px 0 0">${mode==="page"
      ? L("قلّب الصفحات بالسحب يمينًا ويسارًا على الصفحة، أو بأسهم الكيبورد. «حمّل الجزء كله» يحمّل صفحات الجزء مرة واحدة فتكمّل القراءة لو النت ضعف. «قرأت» تضيف الصفحات لوردك اليوم وتحرّك علامة الختمة. لتحديد آية ونسخها أو تسجيل حفظك حتى آية معيّنة، افتح «النص».","Turn the pages by dragging the page right or left, or with the keyboard arrows. \"Download all of juz\" loads the whole juz at once so you can keep reading on a weak connection. \"I read\" adds the pages to today's reading and moves your khatma bookmark. To select an ayah, copy it or log your hifz up to it, switch to Text.")
      : L("اضغط على أي آية لتحديدها: سجّل حفظك حتى هنا، انسخها، أو استمع وافتح التفسير. «قرأت هذه الصفحة» تضيف صفحة لوردك اليوم وتحرّك علامة الختمة.","Tap any ayah to select it: log your hifz up to there, copy it, or listen and open the tafsir. \"I read this page\" adds a page to today's reading and moves your khatma bookmark.")}</p></div>
  ${results}
`;
}

const ADHKAR_QUICK = ["أذكار الصباح والمساء","الأذكار بعد السلام من الصلاة","أذكار النوم","أذكار الاستيقاظ من النوم","الذكر عند الخروج من المنزل","الذكر عند دخول المنزل","دعاء دخول المسجد","دعاء الهم والحزن","الاستغفار و التوبة","دعاء السفر","الدعاء قبل الطعام","دعاء قنوت الوتر"];
const dhikrKey = () => "hayati-dhikr-" + todayKey();
let DHIKR = {}; let DHIKR_DAY = "";
function dhikrCounts(){ const k = dhikrKey(); if (DHIKR_DAY !== k){ DHIKR_DAY = k; try { DHIKR = JSON.parse(localStorage.getItem(k) || "{}"); } catch(e){ DHIKR = {}; } } return DHIKR; }
function saveDhikr(){ try { localStorage.setItem(dhikrKey(), JSON.stringify(DHIKR)); } catch(e){} }
/* ---------- Adhkar audio: Hisn al-Muslim recitation, streamed from github.com/rn0x/Adhkar-json (needs internet) ---------- */
const ADHKAR_AUDIO_BASE = "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/";
const ADHKAR_AUDIO = [["ar_7esn_AlMoslem_by_Doors_028",["75","76","77","78","79","80","81","82","83","84","85","86","87","88","89","90","91","92","93","94","95","96","97","98"]],["ar_7esn_AlMoslem_by_Doors_029",["99","100","101","102","103","104","105","106","107","108","109","110","111"]],["ar_7esn_AlMoslem_by_Doors_002",["1","2","3","4"]],["ar_7esn_AlMoslem_by_Doors_007",["10"]],["ar_7esn_AlMoslem_by_Doors_008",["11"]],["ar_7esn_AlMoslem_by_Doors_009",["12"]],["ar_7esn_AlMoslem_by_Doors_010",["13","14","15"]],["ar_7esn_AlMoslem_by_Doors_011",["16","17"]],["ar_7esn_AlMoslem_by_Doors_012",["18"]],["ar_7esn_AlMoslem_by_Doors_013",["19"]],["ar_7esn_AlMoslem_by_Doors_014",["20"]],["ar_7esn_AlMoslem_by_Doors_015",["21"]],["ar_7esn_AlMoslem_by_Doors_016",["22","23","24","25","26"]],["ar_7esn_AlMoslem_by_Doors_003",["5"]],["ar_7esn_AlMoslem_by_Doors_004",["6"]],["ar_7esn_AlMoslem_by_Doors_005",["7","8"]],["ar_7esn_AlMoslem_by_Doors_006",["9"]],["ar_7esn_AlMoslem_by_Doors_017",["27","28","29","30","31","32"]],["ar_7esn_AlMoslem_by_Doors_018",["33","34","35","36","37"]],["ar_7esn_AlMoslem_by_Doors_019",["38","39","40"]],["ar_7esn_AlMoslem_by_Doors_020",["41","42","43","44","45","46","47"]],["ar_7esn_AlMoslem_by_Doors_021",["48","49"]],["ar_7esn_AlMoslem_by_Doors_022",["50","51"]],["ar_7esn_AlMoslem_by_Doors_023",["52"]],["ar_7esn_AlMoslem_by_Doors_024",["53","54"]],["ar_7esn_AlMoslem_by_Doors_025",["55","56","57","58","59","60","61","62","63","64","65"]],["ar_7esn_AlMoslem_by_Doors_026",["66","67","68","69","70","71","72","73"]],["ar_7esn_AlMoslem_by_Doors_027",["74"]],["ar_7esn_AlMoslem_by_Doors_030",["112"]],["ar_7esn_AlMoslem_by_Doors_031",["113"]],["ar_7esn_AlMoslem_by_Doors_032",["114","115"]],["ar_7esn_AlMoslem_by_Doors_033",["116","117","118"]],["ar_7esn_AlMoslem_by_Doors_034",["119"]],["ar_7esn_AlMoslem_by_Doors_035",["120","121"]],["ar_7esn_AlMoslem_by_Doors_036",["122","123","124","125"]],["ar_7esn_AlMoslem_by_Doors_037",["126","127","128"]],["ar_7esn_AlMoslem_by_Doors_038",["129","130"]],["ar_7esn_AlMoslem_by_Doors_039",["131"]],["ar_7esn_AlMoslem_by_Doors_040",["132"]],["ar_7esn_AlMoslem_by_Doors_041",["133","134","135"]],["ar_7esn_AlMoslem_by_Doors_042",["136","137"]],["ar_7esn_AlMoslem_by_Doors_043",["138"]],["ar_7esn_AlMoslem_by_Doors_044",["139"]],["ar_7esn_AlMoslem_by_Doors_045",["140"]],["ar_7esn_AlMoslem_by_Doors_046",["141","142","143"]],["ar_7esn_AlMoslem_by_Doors_047",["144"]],["ar_7esn_AlMoslem_by_Doors_048",["145"]],["ar_7esn_AlMoslem_by_Doors_049",["146"]],["ar_7esn_AlMoslem_by_Doors_050",["147","148"]],["ar_7esn_AlMoslem_by_Doors_051",["149"]],["ar_7esn_AlMoslem_by_Doors_052",["150","151","152"]],["ar_7esn_AlMoslem_by_Doors_053",["ar_7esn_AlMoslem_by_Doors_053"]],["ar_7esn_AlMoslem_by_Doors_054",["154"]],["ar_7esn_AlMoslem_by_Doors_055",["155"]],["ar_7esn_AlMoslem_by_Doors_056",["156","157","158","159"]],["ar_7esn_AlMoslem_by_Doors_057",["160","161"]],["ar_7esn_AlMoslem_by_Doors_058",["162"]],["ar_7esn_AlMoslem_by_Doors_059",["163"]],["ar_7esn_AlMoslem_by_Doors_060",["164"]],["ar_7esn_AlMoslem_by_Doors_061",["165"]],["ar_7esn_AlMoslem_by_Doors_062",["166","167"]],["ar_7esn_AlMoslem_by_Doors_063",["168"]],["ar_7esn_AlMoslem_by_Doors_064",["169","170","171"]],["ar_7esn_AlMoslem_by_Doors_065",["172"]],["ar_7esn_AlMoslem_by_Doors_066",["173"]],["ar_7esn_AlMoslem_by_Doors_067",["174"]],["ar_7esn_AlMoslem_by_Doors_068",["175"]],["ar_7esn_AlMoslem_by_Doors_069",["176","177"]],["ar_7esn_AlMoslem_by_Doors_070",["178","179"]],["ar_7esn_AlMoslem_by_Doors_071",["180","181"]],["ar_7esn_AlMoslem_by_Doors_072",["182"]],["ar_7esn_AlMoslem_by_Doors_073",["183"]],["ar_7esn_AlMoslem_by_Doors_074",["184"]],["ar_7esn_AlMoslem_by_Doors_075",["185"]],["ar_7esn_AlMoslem_by_Doors_076",["186"]],["ar_7esn_AlMoslem_by_Doors_077",["187"]],["ar_7esn_AlMoslem_by_Doors_078",["188"]],["ar_7esn_AlMoslem_by_Doors_079",["189"]],["ar_7esn_AlMoslem_by_Doors_080",["190"]],["ar_7esn_AlMoslem_by_Doors_081",["191"]],["ar_7esn_AlMoslem_by_Doors_082",["192"]],["ar_7esn_AlMoslem_by_Doors_083",["193"]],["ar_7esn_AlMoslem_by_Doors_084",["194"]],["ar_7esn_AlMoslem_by_Doors_085",["195"]],["ar_7esn_AlMoslem_by_Doors_086",["196"]],["ar_7esn_AlMoslem_by_Doors_087",["197"]],["ar_7esn_AlMoslem_by_Doors_088",["198"]],["ar_7esn_AlMoslem_by_Doors_089",["199"]],["ar_7esn_AlMoslem_by_Doors_090",["200"]],["ar_7esn_AlMoslem_by_Doors_091",["201"]],["ar_7esn_AlMoslem_by_Doors_091",["202"]],["ar_7esn_AlMoslem_by_Doors_092",["203"]],["ar_7esn_AlMoslem_by_Doors_094",["204"]],["ar_7esn_AlMoslem_by_Doors_095",["205"]],["ar_7esn_AlMoslem_by_Doors_096",["206"]],["ar_7esn_AlMoslem_by_Doors_097",["207"]],["ar_7esn_AlMoslem_by_Doors_098",["208"]],["ar_7esn_AlMoslem_by_Doors_099",["209"]],["ar_7esn_AlMoslem_by_Doors_100",["210"]],["ar_7esn_AlMoslem_by_Doors_101",["211"]],["ar_7esn_AlMoslem_by_Doors_102",["212","213"]],["ar_7esn_AlMoslem_by_Doors_103",["214"]],["ar_7esn_AlMoslem_by_Doors_104",["215"]],["ar_7esn_AlMoslem_by_Doors_105",["216"]],["ar_7esn_AlMoslem_by_Doors_106",["217"]],["ar_7esn_AlMoslem_by_Doors_107",["218"]],["ar_7esn_AlMoslem_by_Doors_108",["219","220","221","222","223"]],["ar_7esn_AlMoslem_by_Doors_109",["224","225","226"]],["ar_7esn_AlMoslem_by_Doors_110",["227"]],["ar_7esn_AlMoslem_by_Doors_111",["228"]],["ar_7esn_AlMoslem_by_Doors_112",["229"]],["ar_7esn_AlMoslem_by_Doors_113",["230"]],["ar_7esn_AlMoslem_by_Doors_114",["231"]],["ar_7esn_AlMoslem_by_Doors_115",["232"]],["ar_7esn_AlMoslem_by_Doors_116",["233"]],["ar_7esn_AlMoslem_by_Doors_117",["234"]],["ar_7esn_AlMoslem_by_Doors_118",["235"]],["ar_7esn_AlMoslem_by_Doors_119",["236"]],["ar_7esn_AlMoslem_by_Doors_120",["237"]],["ar_7esn_AlMoslem_by_Doors_121",["238"]],["ar_7esn_AlMoslem_by_Doors_122",["239"]],["ar_7esn_AlMoslem_by_Doors_123",["240","241"]],["ar_7esn_AlMoslem_by_Doors_124",["242"]],["ar_7esn_AlMoslem_by_Doors_125",["243"]],["ar_7esn_AlMoslem_by_Doors_126",["244"]],["ar_7esn_AlMoslem_by_Doors_127",["245"]],["ar_7esn_AlMoslem_by_Doors_128",["246"]],["ar_7esn_AlMoslem_by_Doors_129",["247"]],["ar_7esn_AlMoslem_by_Doors_130",["248","249","250","251","252","253"]],["ar_7esn_AlMoslem_by_Doors_131",["254","255","256","257","258","259","260","261","262","263","264","265"]],["ar_7esn_AlMoslem_by_Doors_132",["266"]],["ar_7esn_AlMoslem_by_Doors_133",["267"]]];
const AUD = {el:null, key:null, playing:false, err:false, url:null};
/* Offline copies: audio files are saved in the browser's Cache Storage on this device the first time you press "save for offline". */
const AUD_CACHE = "hayati-adhkar-audio";
const OFFL = {have:new Set(), busy:null, done:0, total:0, fail:false, ready:false};
const audFile = id => id + ".mp3", audUrl = id => ADHKAR_AUDIO_BASE + id + ".mp3";
const audIds = ci => { const e = ADHKAR_AUDIO[ci]; return e ? [...new Set([e[0], ...e[1]])] : []; };
async function offlineInit(){
  try { if (!window.caches) return; const c = await caches.open(AUD_CACHE), ks = await c.keys();
    ks.forEach(r => OFFL.have.add(r.url.split("/").pop().replace(/\.mp3$/, ""))); OFFL.ready = true; scheduleRender(); } catch(_){}
}
const offlineHas = ci => audIds(ci).every(id => OFFL.have.has(id));
async function offlineSave(cis){
  if (OFFL.busy || !window.caches) { if (!window.caches) { OFFL.fail = true; scheduleRender(); } return; }
  const ids = [...new Set(cis.flatMap(audIds))].filter(id => !OFFL.have.has(id));
  OFFL.busy = true; OFFL.fail = false; OFFL.done = 0; OFFL.total = ids.length; scheduleRender();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); } catch(_){}
  try {
    const c = await caches.open(AUD_CACHE);
    let next = 0;
    const worker = async () => { while (next < ids.length){ const id = ids[next++];
      const r = await fetch(audUrl(id)); if (!r.ok) throw new Error("http " + r.status);
      await c.put(audUrl(id), r); OFFL.have.add(id); OFFL.done++; scheduleRender(); } };
    await Promise.all([worker(), worker(), worker()]);
  } catch(_){ OFFL.fail = true; }
  OFFL.busy = false; scheduleRender();
}
async function offlineRemove(ci){
  try { const c = await caches.open(AUD_CACHE); for (const id of audIds(ci)){ await c.delete(audUrl(id)); OFFL.have.delete(id); } } catch(_){}
  scheduleRender();
}
async function audSrc(id){
  try { if (window.caches && OFFL.have.has(id)){ const c = await caches.open(AUD_CACHE), r = await c.match(audUrl(id)); if (r){ const b = await r.blob(); return URL.createObjectURL(b); } } } catch(_){}
  return audUrl(id);
}
async function adhkarPlay(ci, j){
  const e = ADHKAR_AUDIO[ci]; if (!e) return;
  const key = ci + ":" + (j == null ? "all" : j);
  if (AUD.el && AUD.key === key){ if (AUD.el.paused) AUD.el.play().catch(()=>{}); else AUD.el.pause(); return; }
  if (AUD.el){ AUD.el.pause(); AUD.el.src = ""; if (AUD.url){ URL.revokeObjectURL(AUD.url); AUD.url = null; } }
  const src = await audSrc(j == null ? e[0] : e[1][j]);
  if (src.startsWith("blob:")) AUD.url = src;
  const a = new Audio(src);
  a.preload = "auto"; AUD.el = a; AUD.key = key; AUD.err = false; AUD.playing = false;
  a.addEventListener("play", () => { AUD.playing = true; scheduleRender(); });
  a.addEventListener("pause", () => { AUD.playing = false; scheduleRender(); });
  a.addEventListener("ended", () => { AUD.playing = false; AUD.key = null; scheduleRender(); });
  a.addEventListener("error", () => { AUD.err = true; AUD.playing = false; scheduleRender(); });
  try { if ("mediaSession" in navigator){ const c = DATA.adhkar && DATA.adhkar.cats[ci]; navigator.mediaSession.metadata = new MediaMetadata({title: c ? c.c : "الأذكار", artist: "حصن المسلم"}); } } catch(_){}
  a.play().catch(() => { AUD.err = true; scheduleRender(); });
  scheduleRender();
}
offlineInit();
const audOn = (ci, j) => AUD.key === ci + ":" + (j == null ? "all" : j) && AUD.playing;
function offBtn(ci){
  if (OFFL.busy) return `<span class="chip">${L(`جاري التحميل ${OFFL.done}/${OFFL.total}`,`Saving ${OFFL.done}/${OFFL.total}`)}</span>`;
  if (offlineHas(ci)) return `<button class="btn sm ghost" data-act="off-remove" data-ci="${ci}">${L("✓ محفوظ للأوفلاين (إزالة)","✓ Saved offline (remove)")}</button>`;
  return `<button class="btn sm" data-act="off-save" data-ci="${ci}">${L("⬇ حمّل للأوفلاين","⬇ Save for offline")}</button>`;
}
function offlineCard(){
  const quick = ADHKAR_QUICK.map(n=>DATA.adhkar.cats.findIndex(c=>c.c===n)).filter(i=>i>=0);
  const allIdx = DATA.adhkar.cats.map((c,i)=>i), nHave = allIdx.filter(offlineHas).length;
  const st = OFFL.busy ? `<span class="chip">${L(`جاري التحميل ${OFFL.done}/${OFFL.total}`,`Saving ${OFFL.done}/${OFFL.total}`)}</span>` :
    `<button class="btn sm" data-act="off-save-quick">${L("⬇ حمّل الأكثر استخدامًا (حوالي 63 ميجا)","⬇ Save most used (about 63 MB)")}</button><button class="btn sm ghost" data-act="off-save-all">${L("⬇ حمّل كل الأبواب (حوالي 193 ميجا)","⬇ Save all chapters (about 193 MB)")}</button>`;
  return `<section class="card c12"><h2>${L("الصوت بدون إنترنت","Audio offline")} <span class="right muted">${nHave}/${allIdx.length}</span></h2>
    <p class="small muted" style="margin:0 0 10px">${L("حمّل التلاوة مرة واحدة وهتشتغل بعدها بدون نت. التحميل بيحتاج واي فاي، والملفات بتتحفظ على جهازك.","Save the recordings once and they play without internet. Use Wi-Fi to save; files stay on this device.")}</p>
    <div class="row">${st}</div>
    ${OFFL.fail?`<p class="small" style="color:var(--bad,#b3261e);margin:8px 0 0">${L("التحميل وقف. اتأكد من النت وحاول تاني، اللي اتحمّل قبل كدة متحفظ.","Saving stopped. Check your connection and try again. Files already saved are kept.")}</p>`:""}</section>`;
}
function viewAdhkar(){
  need("adhkar");
  const head = `<div class="daybar"><div><h1>${L("الأذكار والأدعية","Adhkar and duas")}</h1><div class="sub">${L("من كتاب حصن المسلم · اضغط على الذكر لتعدّه","From Hisn al-Muslim · tap a dhikr to count it")}</div></div></div>${deenNav()}`;
  if (!DATA.adhkar) return head + loadingCard("adhkar");
  const cats = DATA.adhkar.cats, fav = S().favDuas || [];
  if (state.duaCatName){ const i = cats.findIndex(c=>c.c===state.duaCatName); if (i >= 0) state.duaCat = i; state.duaCatName = null; }
  /* the chapter count belongs to the full index below; a shortcut list repeats the name so the count is not printed twice */
  const catBtn = (i, withCount = true) => { const c = cats[i]; return `<button data-act="dua-open" data-i="${i}"><span>${fav.includes(c.c)?"★ ":""}${esc(c.c)}</span>${withCount?`<span class="chip">${c.i.length}</span>`:""}</button>`; };
  if (state.duaCat != null && cats[state.duaCat]){
    const ci = state.duaCat, c = cats[ci], counts = dhikrCounts();
    const doneN = c.i.filter((it,j)=>(counts[ci+"-"+j]||0) >= it.n).length, isFav = fav.includes(c.c);
    const isMorningEvening = c.c === "أذكار الصباح والمساء", ad = (state.days[todayKey()]||{}).adhkar || {};
    return head + `<div class="card"><div class="row" style="margin-bottom:12px"><button class="btn sm" data-act="dua-back">${L("→ كل الأبواب","← All chapters")}</button>
        <h2 style="margin:0;flex:1 1 200px;font-family:var(--ar);font-size:22px;color:var(--ink)" dir="rtl">${esc(c.c)}</h2>
        <span class="chip ${doneN===c.i.length?"good":""}">${L(`${doneN} من ${c.i.length}`, `${doneN} of ${c.i.length}`)}</span>
        <button class="btn sm ${isFav?"primary":""}" data-act="dua-fav" aria-pressed="${isFav}">${isFav?L("★ في المفضلة","★ Favorite"):L("☆ أضف للمفضلة","☆ Add to favorites")}</button>
        <button class="btn sm ${audOn(ci)?"primary":""}" data-act="dhikr-play" data-ci="${ci}" aria-pressed="${audOn(ci)}">${audOn(ci)?L("⏸ إيقاف","⏸ Pause"):L("▶ استمع للباب كله","▶ Listen to the whole chapter")}</button>
        ${offBtn(ci)}
        <button class="btn sm ghost" data-act="dua-reset">${L("إعادة العدّ","Reset count")}</button></div>
      ${AUD.err?`<p class="small" style="color:var(--bad,#b3261e);margin:0 0 10px">${L("تعذّر تشغيل الصوت. تأكد من الاتصال بالإنترنت وحاول تاني.","Couldn't play the audio. Check your internet connection and try again.")}</p>`:""}
      <div class="stack">${c.i.map((it,j)=>{ const n = counts[ci+"-"+j]||0, done = n >= it.n;
        return `<button class="dhikr ${done?"done":""}" data-act="dhikr" data-k="${ci}-${j}" data-max="${it.n}"><span class="tx">${esc(it.t)}</span>
          <span class="cnt"><span role="button" tabindex="0" class="btn sm ${audOn(ci,j)?"primary":"ghost"}" data-act="dhikr-play" data-ci="${ci}" data-j="${j}" aria-label="${L("استمع","Listen")}">${audOn(ci,j)?"⏸":"▶"}</span>${done?`<span class="chip good">✓ ${L("تم","Done")}</span>`:`<b>${n}</b><span>/ ${it.n}</span>`}<span class="spacer"></span>${it.n>1?L(`التكرار: ${it.n} مرات`, `Repeat ${it.n} times`):""}</span></button>`; }).join("")}</div>
      ${isMorningEvening?`<div class="row" style="margin-top:14px"><span class="muted small">${L("سجّل في صفحة اليوم","Log on Today")}</span><button class="btn sm ${ad.morning?"primary":""}" data-act="adhkar-today" data-k="morning">${ad.morning?L("✓ أذكار الصباح","✓ Morning adhkar"):L("انتهيت من أذكار الصباح","Done with morning adhkar")}</button><button class="btn sm ${ad.evening?"primary":""}" data-act="adhkar-today" data-k="evening">${ad.evening?L("✓ أذكار المساء","✓ Evening adhkar"):L("انتهيت من أذكار المساء","Done with evening adhkar")}</button></div>`:""}
      <p class="small muted" style="margin:12px 0 0">${L("العدّ محفوظ على هذا الجهاز لليوم فقط، ويبدأ من جديد كل يوم.","Counts are kept on this device for today only and start fresh each day.")}</p></div>`;
  }
  const q = normAr(state.duaSearch || "");
  if (q && !ANORM) ANORM = cats.map(c => normAr(c.c + " " + c.i.map(i=>i.t).join(" ")));
  const shown = q ? cats.map((c,i)=>i).filter(i=>ANORM[i].includes(q)) : cats.map((c,i)=>i);
  const quick = ADHKAR_QUICK.map(n=>cats.findIndex(c=>c.c===n)).filter(i=>i>=0);
  const favIdx = fav.map(n=>cats.findIndex(c=>c.c===n)).filter(i=>i>=0);
  return head + `<div class="grid">
    ${tasbihCard(true, true)}${myDuasCard()}
    ${offlineCard()}
    ${favIdx.length?`<section class="card c12"><h2>${L("المفضلة","Favorites")}</h2><div class="catlist">${favIdx.map(i=>catBtn(i, false)).join("")}</div></section>`:""}
    <section class="card c12"><h2>${L("الأكثر استخدامًا","Most used")}</h2><div class="catlist">${quick.map(i=>catBtn(i, false)).join("")}</div></section>
    <section class="card c12"><h2>${L("كل الأبواب","All chapters")} <span class="right muted">${shown.length}</span></h2>
      <input type="search" id="dua-search" data-input="dua-search" placeholder="${L("ابحث: الكرب، السفر، المطر","Search in Arabic: الكرب، السفر، المطر")}" value="${esc(state.duaSearch||"")}" aria-label="${L("ابحث في الأذكار","Search adhkar")}" style="width:100%;margin-bottom:10px">
      <div class="catlist">${shown.map(i=>catBtn(i)).join("") || `<div class="empty">${L("لا توجد نتائج.","No results.")}</div>`}</div>
      ${LANG==="en"?`<p class="small muted" style="margin:10px 0 0">The duas are shown in their original Arabic.</p>`:""}</section>
  </div>
  <p class="small muted" style="margin:12px 0 0">${L("المصدر: حصن المسلم من أذكار الكتاب والسنة، لسعيد بن علي بن وهف القحطاني.","Source: Hisn al-Muslim by Sa'id ibn Ali ibn Wahf al-Qahtani.")}</p>`;
}
/* printed pages: each pair of facing pages is one file, mushaf/qNNN.json = {first, p:[base64 PNG, base64 PNG]} (about 250 KB) */
const MUSHAF = {per: APP_MODE ? 1 : 2, bundles:{}, ready:{}, urls:{}, failed:false};
const pageUrl = p => `mushaf/page${String(p).padStart(3,"0")}.png`;
function runQuranSearch(raw){
  const q = normAr(raw || ""); if (!q || !DATA.quran) return;
  if (!QNORM){ QNORM = []; DATA.quran.s.forEach((s,si)=>s.a.forEach((t,ai)=>QNORM.push([si+1, ai+1, normAr(t)]))); }
  const res = []; for (const [s,a,t] of QNORM){ if (t.includes(q)){ res.push([s,a]); if (res.length >= 50) break; } }
  state.qSearchRes = res;
}
async function fetchPack(b){
  if (APP_MODE) return savePage(b + 1);
  return fetchWithRetry(`mushaf/q${String(b).padStart(3,"0")}.json`, true);
}
async function savePage(p){
  // app mode: put the page straight into the device cache, so a download works even before the service worker controls the page
  if (!window.caches) return fetchWithRetry(pageUrl(p), false);
  const cache = await caches.open(MUSHAF_CACHE_NAME), key = new URL(pageUrl(p), location.href).href;
  if (await cache.match(key)) return true;
  let last;
  for (const wait of [0, 800, 2000, 4000]){
    if (wait) await new Promise(r => setTimeout(r, wait));
    try { const r = await fetch(key, {cache: wait ? "no-store" : "default"}); if (!r.ok) throw new Error(r.status); await cache.put(key, r); return true; }
    catch(e){ last = e; }
  }
  throw last;
}
async function fetchWithRetry(url, asJson){
  // up to 4 tries with growing pauses, so a slow or flaky connection does not leave a blank page
  let last;
  for (const wait of [0, 800, 2000, 4000]){
    if (wait) await new Promise(r => setTimeout(r, wait));
    // first try may use the browser cache; retries skip it, so a remembered failure is never served again
    try { const r = await fetch(url, wait ? {cache:"no-store"} : {}); if (!r.ok) throw new Error(r.status); return asJson ? await r.json() : true; }
    catch(e){ last = e; }
  }
  throw last;
}
function mushafBundle(b){ return MUSHAF.bundles[b] || (MUSHAF.bundles[b] = fetchPack(b).then(j => { MUSHAF.ready[b] = true; return j; }).catch(e => { delete MUSHAF.bundles[b]; throw e; })); }
function juzBundles(j){ const a = JUZ_START[j-1], z = (JUZ_START[j] || 605) - 1, set = new Set(); for (let p = a; p <= z; p++) set.add(Math.floor((p-1) / MUSHAF.per)); return [...set]; }
/* app mode: a downloaded page sits in the mushaf cache (MUSHAF_CACHE_NAME, the same name sw.js serves from). When no
   worker is in charge of the page (an in-app browser without service workers, a hard reload, a worker being replaced), the
   image would go to the network and fail offline although the page was downloaded, so it is read from the cache directly. */
async function cachedPageUrl(p){
  if (!window.caches) return null;
  try { const r = await (await caches.open(MUSHAF_CACHE_NAME)).match(new URL(pageUrl(p), location.href).href); return r ? MUSHAF.urls[p] = URL.createObjectURL(await r.blob()) : null; }
  catch(e){ return null; }
}
async function mushafUrl(p){
  if (APP_MODE) return MUSHAF.urls[p] || (!(navigator.serviceWorker && navigator.serviceWorker.controller) && await cachedPageUrl(p)) || pageUrl(p);
  if (MUSHAF.urls[p]) return MUSHAF.urls[p];
  const b = Math.floor((p-1) / MUSHAF.per), j = await mushafBundle(b), bin = atob(j.p[p - j.first]);
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return MUSHAF.urls[p] = URL.createObjectURL(new Blob([bytes], {type:"image/png"}));
}
/* the stage takes exactly the room left between its own top and the app tab bar, so the page
   position in the footer can never be pushed below the fold on a short or narrow phone */
function sizeMushafStage(){ const st = document.querySelector("#mpaper"); if (!st) return;
  const bn = document.querySelector(".bnav"), bh = bn ? bn.getBoundingClientRect().height : 0;
  const nav = st.querySelector(".mpaper-nav"), nh = nav ? nav.getBoundingClientRect().height : 0;
  const focus = document.body.classList.contains("m-focus");
  const top = focus ? 0 : st.getBoundingClientRect().top;
  const floor = window.innerHeight < 560 ? 180 : 260;
  /* in focus mode the stage owns the whole viewport, so its own page-position row has to come out of the sum */
  const h = focus ? window.innerHeight - nh - 6 : window.innerHeight - top - bh - 10;
  st.style.setProperty("--mstage-h", Math.max(floor, Math.round(h)) + "px"); }
window.addEventListener("resize", () => { if (state.view === "mushaf") sizeMushafStage(); });
function hydrateMushaf(){
  sizeMushafStage();
  document.querySelectorAll(".mp-frame img[data-pg]").forEach(img => {
    const frame = img.parentElement;
    if (img.getAttribute("src")){ if (img.complete && img.naturalWidth) frame.classList.add("ok"); else img.onload = () => frame.classList.add("ok"); return; }
    frame.classList.remove("err"); const pg = +img.dataset.pg, fail = () => { frame.classList.remove("ok"); frame.classList.add("err"); };
    /* a page that failed from the network is tried once from the device cache before the error shows (it may have been downloaded) */
    mushafUrl(pg).then(u => { if (!img.isConnected) return; img.onload = () => frame.classList.add("ok"); img.onerror = () => APP_MODE && !MUSHAF.urls[pg] ? cachedPageUrl(pg).then(c => { if (img.isConnected){ if (c) img.src = c; else fail(); } }) : fail(); img.src = u; })
      .catch(() => { if (img.isConnected) frame.classList.add("err"); });
  });
}
/* a confirmation is one deliberate act. A repeat activation inside the window is ignored even after the bar has
   re-rendered carrying the next page, so a double tap cannot record two pages; and the leaves the button names must
   be the leaves the reader is showing now, so a spread entered at an even page, or page 604, still records */
let readTapAt = -1e9;
function markPagesRead(p, n){
  n = Math.max(1, n || 1);
  /* a monotonic clock: the guard is about how long ago the last confirmation was, not what the date is */
  const now = performance.now();
  if (now - readTapAt < 700) return;
  const span = mushafSpan(state.mushafPage || 1);
  if (span[0] !== p || span.length !== n) return;
  readTapAt = now;
  const k = todayKey(), day = getDay(k), q = Object.assign({read:0,rev:0,newA:0}, day.quran||{}); q.read += n; day.quran = q; saveDay(k, day);
  const s = S(); let next = p + n, kh = s.khatmas; if (next > 604){ next = 1; kh++; toast(L("ما شاء الله، ختمة كاملة! تقبّل الله.","Masha'Allah, a full khatma! May Allah accept it.")); }
  saveSettings({readingPage:next, khatmas:kh});
  state.mushafPage = next; state.selAya = null; state.hitAya = null; window.scrollTo(0,0);
}

/* --- courses: religious lessons (cat "deen") and courses in your field (cat "work"); one doc per course in courses/<id> --- */
const coursesArr = () => Object.entries(state.courses).map(([id,c])=>Object.assign({id},c));
const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
const COURSE_STATUS = {active:["شغال فيها","In progress"], plan:["ناوي أبدأ","Planned"], done:["خلصتها","Finished"]};
function courseRow(c){
  const tot = +c.total || 0, done = +c.done || 0, open = state.openCourse === c.id, url = safeUrl(c.url), armed = state.armed === "courses/"+c.id;
  const next = tot ? Math.min(done + 1, tot) : done + 1;
  const prog = tot ? `${done}/${tot}` : L(`${done} درس`, `${done} lessons`);
  return `<div class="item" style="flex-wrap:wrap;align-items:flex-start">
    <div class="t" style="flex:1 1 220px">
      <div class="row" style="gap:6px"><b>${esc(c.title)}</b>${c.by?`<span class="chip">${esc(c.by)}</span>`:""}</div>
      ${tot?`<div class="bar" style="margin:6px 0 2px"><i style="width:${pct(done,tot)}%"></i></div>`:""}
      <div class="small muted">${prog}${c.status!=="done"&&done<tot||!tot&&c.status!=="done"?` · ${L("الدرس التالي","next lesson")} ${next}`:""}${c.lastAt?` · ${L("آخر درس","last lesson")} ${esc(fmtDay(c.lastAt,{day:"numeric",month:"short"}))}`:""}${c.weekly?` · ${L(`الهدف ${c.weekly} أسبوعيًا`, `goal ${c.weekly}/week`)}`:""}</div>
    </div>
    <div class="row" style="gap:6px">
      ${url?`<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${L("كمّل ↗","Continue ↗")}</a>`:""}
      ${c.status!=="done"?`<button class="btn sm primary" data-act="course-lesson" data-id="${c.id}">${L("خلصت درس ✓","Lesson done ✓")}</button>`:""}
      ${done>0?`<button class="btn sm ghost" data-act="course-undo" data-id="${c.id}" aria-label="${L("تراجع عن آخر درس","Undo last lesson")}">−</button>`:""}
      <button class="btn sm ghost" data-act="course-open" data-id="${c.id}" aria-expanded="${open}">${open?L("إغلاق","Close"):L("تعديل وملاحظات","Edit and notes")}</button>
    </div>
    ${open?`<div class="stack" style="flex:1 1 100%;padding:10px;border-radius:10px;background:var(--surface-2);margin-top:6px">
      <div class="row small">
        <label class="muted" for="c-title-${c.id}">${L("الاسم","Name")}</label><input type="text" id="c-title-${c.id}" data-change="course-field" data-id="${c.id}" data-f="title" value="${esc(c.title)}" style="flex:1 1 180px">
        <label class="muted" for="c-by-${c.id}">${L("الشيخ أو المدرّب","Teacher")}</label><input type="text" id="c-by-${c.id}" data-change="course-field" data-id="${c.id}" data-f="by" value="${esc(c.by||"")}" style="flex:1 1 140px"></div>
      <div class="row small">
        <label class="muted" for="c-url-${c.id}">${L("الرابط","Link")}</label><input type="text" id="c-url-${c.id}" data-change="course-field" data-id="${c.id}" data-f="url" value="${esc(c.url||"")}" placeholder="https://youtube.com/playlist?list=…" dir="ltr" style="flex:1 1 240px"></div>
      <div class="row small">
        <label class="muted" for="c-total-${c.id}">${L("عدد الدروس","Lessons")}</label><input type="number" min="0" id="c-total-${c.id}" data-change="course-field" data-id="${c.id}" data-f="total" value="${tot||""}" style="width:80px">
        <label class="muted" for="c-done-${c.id}">${L("خلصت منها","Done")}</label><input type="number" min="0" id="c-done-${c.id}" data-change="course-field" data-id="${c.id}" data-f="done" value="${done}" style="width:80px">
        <label class="muted" for="c-weekly-${c.id}">${L("هدف أسبوعي","Weekly goal")}</label><input type="number" min="0" max="50" id="c-weekly-${c.id}" data-change="course-field" data-id="${c.id}" data-f="weekly" value="${c.weekly||""}" style="width:70px">
        <select id="c-status-${c.id}" data-change="course-field" data-id="${c.id}" data-f="status" aria-label="${L("الحالة","Status")}">${Object.entries(COURSE_STATUS).map(([k,v])=>`<option value="${k}" ${c.status===k?"selected":""}>${L(v[0],v[1])}</option>`).join("")}</select></div>
      <label class="stack" style="gap:4px" for="c-notes-${c.id}"><span class="lbl">${L("الفوايد والملاحظات","Takeaways and notes")}</span><textarea id="c-notes-${c.id}" data-change="course-field" data-id="${c.id}" data-f="notes" placeholder="${c.cat==="deen"?L("فائدة من درس اليوم…","A takeaway from today's lesson…"):L("حاجة اتعلمتها وهطبقها في المونتاج…","Something I learned and will use in my edits…")}">${esc(c.notes||"")}</textarea></label>
      <div><button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="courses/${c.id}">${armed?L("تأكيد حذف الدورة؟","Delete this course?"):L("حذف الدورة","Delete course")}</button></div>
    </div>`:""}
  </div>`;
}
function viewCourses(cat){
  const isDeen = cat === "deen", k = todayKey(), ws = weekStart(k);
  const all = coursesArr().filter(c => c.cat === cat).sort((a,b)=>(b.lastAt||"").localeCompare(a.lastAt||"") || (b.created||0)-(a.created||0));
  const by = st => all.filter(c => (c.status||"active") === st);
  const weekN = all.reduce((a,c)=>a+(c.log||[]).filter(d=>d>=ws).length,0);
  const weekGoal = by("active").reduce((a,c)=>a+(+c.weekly||0),0);
  const head = isDeen
    ? `<div class="daybar"><div><h1>${L("الدروس والدورات","Lessons and courses")}</h1><div class="sub">${L("الدروس الدينية اللي بتسمعها: شروح، تفسير، سيرة…","The religious lessons you listen to: explanations, tafsir, seerah…")}</div></div></div>${insSwitch("learning")}${deenNav()}`
    : `<div class="daybar"><div><h1>${L("دورات المجال","Courses in my field")}</h1><div class="sub">${L("مونتاج، تصوير، صناعة محتوى، وأي حاجة تطوّر شغلك","Editing, filming, content creation, and anything that grows your work")}</div></div></div>${insSwitch("learning")}${workNav()}`;
  /* the four counts are the summary above; a section header repeats its own count only when that count is not in the
     summary (it always is), so the header carries the label and the empty state, not the number again */
  const section = (st, title, empty) => { const list = by(st); return `<section class="card c12"><h2>${title}</h2><div class="list">${list.map(courseRow).join("") || `<div class="empty">${empty}</div>`}</div></section>`; };
  return head + `<div class="grid">
    <section class="card c12"><div class="metrics">
      <div class="metric"><span class="l">${L("شغال فيها","In progress")}</span><span class="big num">${by("active").length}</span></div>
      <div class="metric"><span class="l">${L("دروس هذا الأسبوع","Lessons this week")}</span><span class="big num">${weekN}${weekGoal?`<span class="muted" style="font-size:16px"> / ${weekGoal}</span>`:""}</span>${weekGoal?`<div class="bar"><i style="width:${Math.min(100,pct(weekN,weekGoal))}%"></i></div>`:""}</div>
      <div class="metric"><span class="l">${L("خلصتها","Finished")}</span><span class="big num">${by("done").length}</span></div>
      <div class="metric"><span class="l">${L("ناوي أبدأ","Planned")}</span><span class="big num">${by("plan").length}</span></div>
    </div></section>
    <section class="card c12"><h2>${L("أضف دورة","Add a course")}</h2>
      <form class="stack" data-form="course-add" data-cat="${cat}">
        <div class="row"><input type="text" id="ca-title-${cat}" name="title" required placeholder="${isDeen?L("شرح الأربعين النووية","Explanation of the Forty Hadith"):L("كورس تلوين الفيديو","Color grading course")}" aria-label="${L("اسم الدورة","Course name")}" style="flex:2 1 220px">
          <input type="text" id="ca-by-${cat}" name="by" placeholder="${isDeen?L("اسم الشيخ","Teacher's name"):L("المدرّب أو المنصة","Teacher or platform")}" aria-label="${L("الشيخ أو المدرّب","Teacher")}" style="flex:1 1 160px"></div>
        <div class="row"><input type="text" id="ca-url-${cat}" name="url" dir="ltr" placeholder="https://youtube.com/playlist?list=…" aria-label="${L("الرابط (اختياري)","Link (optional)")}" style="flex:2 1 240px">
          <input type="number" id="ca-total-${cat}" name="total" min="0" placeholder="${L("عدد الدروس","Lessons")}" aria-label="${L("عدد الدروس","Number of lessons")}" style="width:110px">
          <input type="number" id="ca-weekly-${cat}" name="weekly" min="0" max="50" placeholder="${L("هدف أسبوعي","Weekly goal")}" aria-label="${L("هدف أسبوعي","Weekly goal")}" style="width:110px">
          <select id="ca-status-${cat}" name="status" aria-label="${L("الحالة","Status")}"><option value="active">${L("شغال فيها","In progress")}</option><option value="plan">${L("ناوي أبدأ","Planned")}</option></select>
          <button class="btn primary">${L("إضافة","Add")}</button></div>
      </form>
      <p class="small muted" style="margin:8px 0 0">${L("الدروس بتفتح في يوتيوب أو المتصفح، لأن الصفحة مش بتشغّل فيديو من مواقع تانية. بعد كل درس دوس «خلصت درس ✓».","Lessons open in YouTube or your browser, since the page can't play videos from other sites. After each lesson, press \"Lesson done ✓\".")}</p></section>
    ${section("active", L("شغال فيها","In progress"), isDeen?L("أضف أول درس بتسمعه، وزرار «كمّل» هيفتحه لك.","Add the first lesson series you're listening to, and \"Continue\" will open it."):L("أضف كورس شغال فيه دلوقتي.","Add a course you're taking now."))}
    ${section("plan", L("ناوي أبدأ","Planned"), L("دورات حابب تسمعها بعدين.","Courses you'd like to take later."))}
    ${section("done", L("خلصتها","Finished"), L("الدورات اللي هتخلصها هتتجمع هنا مع فوايدها.","Courses you finish collect here with your notes."))}
    ${isDeen ? videosSection() : ""}
  </div>`;
}
function coursesCard(){
  const act = coursesArr().filter(c => (c.status||"active") === "active").sort((a,b)=>(b.lastAt||"").localeCompare(a.lastAt||"") || (b.created||0)-(a.created||0)).slice(0,3);
  if (!act.length) return "";
  return `<section class="card c12"><h2>${L("كمّل السماع","Continue listening")} <span class="right"><a class="btn sm ghost" href="#deen-courses">${L("الدروس الدينية","Religious lessons")}</a> <a class="btn sm ghost" href="#work-courses">${L("دورات المجال","Field courses")}</a></span></h2>
    <div class="metrics">${act.map(c => { const tot = +c.total||0, done = +c.done||0, url = safeUrl(c.url);
      return `<div class="metric" style="gap:6px"><span class="l">${c.cat==="deen"?L("ديني","Religious"):L("المجال","Field")}${c.by?` · ${esc(c.by)}`:""}</span><b style="overflow-wrap:anywhere">${esc(c.title)}</b>
        <span class="small muted">${tot?L(`الدرس ${Math.min(done+1,tot)} من ${tot}`, `Lesson ${Math.min(done+1,tot)} of ${tot}`):L(`الدرس ${done+1}`, `Lesson ${done+1}`)}</span>
        ${tot?`<div class="bar"><i style="width:${pct(done,tot)}%"></i></div>`:""}
        <div class="row" style="gap:6px">${url?`<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${L("كمّل ↗","Continue ↗")}</a>`:""}<button class="btn sm primary" data-act="course-lesson" data-id="${c.id}">${L("خلصته ✓","Done ✓")}</button></div></div>`; }).join("")}</div></section>`;
}

/* ===== extras: hifz revision, khatma by date, favorite ayahs, tasbih, my duas, contacts, occasions and bills, debts, yearly goals, Claude insights ===== */
const contactsArr = () => Object.entries(state.contacts).map(([id,c])=>Object.assign({id},c));
const eventsArr = () => Object.entries(state.events).map(([id,c])=>Object.assign({id},c));
const debtsArr = () => Object.entries(state.debts).map(([id,c])=>Object.assign({id},c));
const ygoalsArr = () => Object.entries(state.ygoals).map(([id,c])=>Object.assign({id},c));
const epochDay = k => Math.round(keyDate(k).getTime() / 86400000);
const monthLen = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const ymd = (y, m, d) => `${y}-${String(m).padStart(2,"0")}-${String(Math.min(d, monthLen(y, m))).padStart(2,"0")}`;

/* --- hifz revision: memorized surahs split, in mushaf order, into N daily portions that repeat --- */
function revisionPlan(){
  const s = S(), units = [];
  for (let n = 1; n <= 114; n++){ const m = clamp(s.hifz[n]||0, 0, AYAHS[n-1]); if (m) units.push({n, m, full: m >= AYAHS[n-1], parts: HayatiQuran.surahParts(quranMem(), n)}); }
  const W = units.reduce((a,u)=>a+u.m, 0), N = Math.max(1, Math.min(clamp(+s.revDays || 7, 2, 30), units.length));
  const groups = Array.from({length:N}, () => []); let acc = 0;
  for (const u of units){ groups[Math.min(N-1, Math.floor(acc / W * N))].push(u); acc += u.m; }
  return {N, groups: groups.filter(g => g.length), W};
}
function revisionFor(k){ const p = revisionPlan(); if (!p.W) return null; const i = ((epochDay(k) % p.groups.length) + p.groups.length) % p.groups.length; return {i, units: p.groups[i], plan: p}; }
/* a partial surah is labelled by the ayahs actually held: "(1–20)" as before, or "(1–20، 255–257)" for passages that do not start at ayah 1 */
const unitLabel = u => { if (u.full) return LANG==="en" ? SURAH_TR[u.n-1] : SURAH_AR[u.n-1]; const p = (u.parts && u.parts.length ? u.parts : [[1, u.m]]).map(([a, b]) => `${a}–${b}`);
  return L(`${SURAH_AR[u.n-1]} (${p.join("، ")})`, `${SURAH_TR[u.n-1]} (${p.join(", ")})`); };
function khatmaPlan(){
  const s = S(); if (!s.khatmaTarget) return null;
  const left = 604 - s.readingPage + 1, days = diffDays(todayKey(), s.khatmaTarget) + 1;
  return days <= 0 ? {left, days, past:true} : {left, days, perDay: Math.ceil(left / days)};
}
function khatmaLine(){
  const kp = khatmaPlan(); if (!kp) return "";
  const s = S(), when = esc(fmtDay(s.khatmaTarget, {day:"numeric", month:"long"}));
  if (kp.past) return `<div class="small muted">${L(`تاريخ الختمة (${when}) عدّى. اختار تاريخ جديد من صفحة القرآن.`, `Your khatma date (${when}) has passed. Pick a new one in the Quran tab.`)}</div>`;
  const behind = kp.perDay > s.quranGoal;
  return `<div class="small ${behind?"":"muted"}" style="${behind?"color:var(--warn)":""}">${L(`عشان تختم يوم ${when}: ${kp.perDay} صفحة يوميًا${behind?` (أكتر من وردك ${s.quranGoal})`:" ✓"}`, `To finish by ${when}: ${kp.perDay} pages a day${behind?` (more than your goal of ${s.quranGoal})`:" ✓"}`)}</div>`;
}
function revisionTodayLine(){
  const k = state.day, r = revisionFor(k); if (!r) return "";
  const done = !!(state.days[k]||{}).hifzRev;
  return `<div class="row small" style="gap:6px"><span class="muted">${L("مراجعة الحفظ:","Hifz revision:")}</span><b>${esc(r.units.map(unitLabel).join("، "))}</b><button class="btn sm ${done?"primary":""}" data-act="hifz-rev">${done?L("راجعته ✓","Revised ✓"):L("راجعته","Mark revised")}</button></div>`;
}
function revisionCard(){
  const p = revisionPlan(), s = S(), k = todayKey();
  if (!p.W) return `<section class="card c6"><h2>${L("جدول مراجعة الحفظ","Hifz revision schedule")}</h2><div class="empty">${L("سجّل السور اللي حافظها في قسم الحفظ تحت، وهنا هتلاقي جدول يقسّمها على أيام عشان كل محفوظك يتراجع باستمرار.","Log the surahs you've memorized in the Hifz section below, and a schedule here splits them across days so everything you know gets revised regularly.")}</div></section>`;
  const G = p.groups.length, ti = ((epochDay(k) % G) + G) % G;
  const rows = p.groups.map((g, i) => { const off = (i - ti + G) % G, dk = addDays(k, off), done = !!(state.days[dk]||{}).hifzRev && off === 0;
    return `<div class="item"><span class="chip ${off===0?"accent":""}" style="min-width:74px;justify-content:center">${off===0?L("النهارده","Today"):esc(fmtDay(dk,{weekday:"short"}))}</span><div class="t small">${esc(g.map(unitLabel).join("، "))}</div>${off===0?`<button class="btn sm ${done?"primary":""}" data-act="hifz-rev" data-k="${k}">${done?L("راجعته ✓","Revised ✓"):L("راجعته","Mark revised")}</button>`:""}</div>`; }).join("");
  let streak = 0, d = (state.days[k]||{}).hifzRev ? k : addDays(k, -1); while ((state.days[d]||{}).hifzRev && streak < 3000){ streak++; d = addDays(d, -1); }
  return `<section class="card c6"><h2>${L("جدول مراجعة الحفظ","Hifz revision schedule")} <span class="right muted">${L(`كل محفوظك كل ${G} أيام`, `everything every ${G} days`)}</span></h2>
    <div class="list">${rows}</div>
    <div class="row small" style="margin-top:10px"><label for="rev-days" class="muted">${L("أراجع كل محفوظي خلال","Revise everything within")}</label><input id="rev-days" type="number" min="2" max="30" style="width:70px" data-change="rev-days" value="${clamp(+s.revDays||7,2,30)}"><span class="muted">${L("أيام","days")}</span><span class="spacer"></span><span class="chip gold">${L(`أيام متتالية: ${streak}`, `${streak} days in a row`)}</span></div></section>`;
}
function favAyahsCard(){
  const fav = S().favAyahs || [];
  if (fav.length) need("quran");
  const body = !fav.length ? `<div class="empty">${L("من المصحف في وضع «النص»، اضغط على أي آية ثم «⭐ احفظ الآية»، وهتتجمع هنا.","In the mushaf's Text mode, tap any ayah then \"⭐ Save ayah\", and it collects here.")}</div>`
    : !DATA.quran ? `<div class="empty">${L("جارٍ تحميل نص الآيات…","Loading the ayahs…")}</div>`
    : fav.slice().reverse().map(([sn, an]) => `<div class="qres" style="cursor:default"><div class="row small"><span class="muted">${L(`سورة ${SURAH_AR[sn-1]}، الآية ${an}`, `${SURAH_TR[sn-1]} ${sn}:${an}`)}</span><span class="spacer"></span><button class="btn sm ghost" data-act="q-go" data-s="${sn}" data-a="${an}">${L("افتح","Open")}</button><button class="btn sm ghost" data-act="fav-ayah-del" data-s="${sn}" data-a="${an}" aria-label="${L("إزالة","Remove")}">×</button></div><div class="tx">${esc(DATA.quran.s[sn-1].a[an-1])} <span class="aya-n">﴿${toArDigits(an)}﴾</span></div></div>`).join("");
  return `<section class="card c6"><h2>${L("آياتي المفضلة","My saved ayahs")} <span class="right muted">${fav.length}</span></h2><div style="max-height:420px;overflow-y:auto">${body}</div></section>`;
}

/* --- tasbih: daily dhikr goals; counts live in each day doc (day.tasbih = {id: count}) --- */
const DEFAULT_TASBIH = [{id:"istighfar", t:"أستغفر الله", goal:100}, {id:"salawat", t:"اللهم صلِّ وسلم على نبينا محمد", goal:100}, {id:"subhan", t:"سبحان الله وبحمده", goal:100}];
const tasbihList = () => Array.isArray(state.settings.tasbih) ? state.settings.tasbih : DEFAULT_TASBIH;
function tasbihStreak(){
  const list = tasbihList(); if (!list.length) return 0;
  const ok = k => { const t = (state.days[k]||{}).tasbih || {}; return list.every(x => (t[x.id]||0) >= x.goal); };
  let k = todayKey(); if (!ok(k)) k = addDays(k, -1); let n = 0; while (ok(k) && n < 3000){ n++; k = addDays(k, -1); } return n;
}
function tasbihCard(wide, manage){
  const list = tasbihList(), t = (state.days[todayKey()]||{}).tasbih || {};
  const items = list.map(x => { const n = t[x.id]||0, done = n >= x.goal, armed = state.armed === "tz/"+x.id;
    return `<div class="metric" style="gap:6px;${done?"background:var(--good-soft)":""}"><span style="font-family:var(--ar);font-size:19px;line-height:1.5" dir="rtl">${esc(x.t)}</span>
      <span class="num"><b style="font-size:22px">${n}</b> <span class="muted">/ ${x.goal}</span>${done?` <span class="chip good">✓</span>`:""}</span>
      <div class="bar"><i style="width:${Math.min(100,pct(n,x.goal))}%"></i></div>
      <div class="row" style="gap:6px"><button class="btn primary" data-act="tz" data-id="${esc(x.id)}" data-d="1" style="flex:1;justify-content:center;font-size:18px;padding:8px">+1</button><button class="btn sm" data-act="tz" data-id="${esc(x.id)}" data-d="10">+10</button><button class="btn sm ghost" data-act="tz" data-id="${esc(x.id)}" data-d="-1" aria-label="${L("نقص","Decrease")}">−</button>
      ${manage?`<button class="btn sm ${armed?"danger":"ghost"}" data-act="tz-del" data-id="${esc(x.id)}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button>`:""}</div></div>`; }).join("");
  const st = tasbihStreak();
  return `<section class="card ${wide?"c12":"c4 md6"}"><h2>${L("التسبيح اليومي","Daily dhikr")} <span class="right muted">${st?L(`كل الأهداف ${st} أيام متتالية`, `all goals ${st} days in a row`):""}</span></h2>
    <div class="metrics">${items || `<div class="empty">${L("أضف ذكر بهدف يومي.","Add a dhikr with a daily goal.")}</div>`}</div>
    ${manage?`<form class="inline" data-form="tz-add" style="margin-top:10px"><input type="text" id="tz-text" name="t" placeholder="${L("لا حول ولا قوة إلا بالله","La hawla wa la quwwata illa billah")}" aria-label="${L("الذكر","Dhikr")}" required><input type="number" id="tz-goal" name="goal" min="1" max="10000" value="100" aria-label="${L("الهدف اليومي","Daily goal")}" style="width:90px"><button class="btn">${L("إضافة ذكر","Add dhikr")}</button></form>`
      : `<div style="margin-top:8px"><a class="btn sm ghost" href="#adhkar">${L("تعديل الأذكار والأهداف","Edit dhikr and goals")}</a></div>`}</section>`;
}
function myDuasCard(){
  const list = (S().myDuas || []).slice().sort((a,b)=>(a.ans?1:0)-(b.ans?1:0) || (b.at||0)-(a.at||0));
  return `<section class="card c12"><h2>${L("أدعيتي","My duas")} <span class="right muted">${L("دعواتك الخاصة عشان تبقى قدامك في السجود ويوم عرفة","your own duas, ready for sujood and the Day of Arafah")}</span></h2>
    <form class="stack" data-form="dua-add" style="margin-bottom:10px"><textarea id="dua-text" name="t" placeholder="${L("اللهم اشفِ أمي وبارك في عمرها…","O Allah, heal my mother and bless her life…")}" aria-label="${L("الدعاء","Dua")}" required></textarea>
      <div class="row"><input type="text" id="dua-who" name="who" placeholder="${L("لمين؟ (اختياري): لنفسي، لأمي، لصاحبي…","For whom? (optional)")}" aria-label="${L("لمين","For whom")}" style="flex:1 1 200px"><button class="btn primary">${L("إضافة دعاء","Add dua")}</button></div></form>
    <div class="list">${list.map(d => { const armed = state.armed === "dua/"+d.id;
      return `<div class="item" style="align-items:flex-start"><div class="t"><div style="font-family:var(--ar);font-size:19px;line-height:1.8;white-space:pre-wrap;${d.ans?"color:var(--ink-3)":""}" dir="rtl">${esc(d.t)}</div>${d.who||d.ans?`<div class="small muted">${d.who?esc(d.who):""}${d.ans?` · ${L("استُجيب","answered")} ${esc(fmtDay(d.ans,{day:"numeric",month:"short",year:"numeric"}))}`:""}</div>`:""}</div>
        <button class="btn sm ${d.ans?"primary":"ghost"}" data-act="dua-ans" data-id="${d.id}">${d.ans?L("الحمد لله ✓","Alhamdulillah ✓"):L("استُجيب","Answered")}</button>
        <button class="btn sm ${armed?"danger":"ghost"}" data-act="dua-del" data-id="${d.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("") || `<div class="empty">${L("اكتب دعواتك اللي مش عايز تنساها.","Write the duas you don't want to forget.")}</div>`}</div></section>`;
}

/* --- contacts, birthdays, occasions, bills --- */
function nextYearly(mmdd, from){ const [m, d] = mmdd.split("-").map(Number); const y = +from.slice(0,4); let k = ymd(y, m, d); if (k < from) k = ymd(y+1, m, d); return k; }
function eventOcc(e, today){
  if (e.repeat === "once") return e.date ? {k: e.date, prev: false} : null;
  if (e.repeat === "yearly") return e.date ? {k: nextYearly(e.date, today), prev: false} : null;
  const d = clamp(+e.day || 1, 1, 31), y = +today.slice(0,4), m = +today.slice(5,7), cur = ymd(y, m, d);
  if (e.kind === "bill"){ // an unpaid bill from this month stays on screen as overdue
    if (cur < today && !(e.paid||[]).includes(cur)) return {k: cur, prev: true};
  }
  if (cur >= today) return {k: cur, prev: false};
  const nm = m === 12 ? [y+1, 1] : [y, m+1]; return {k: ymd(nm[0], nm[1], d), prev: false};
}
const contactDue = c => { const every = +c.every || 14; if (!c.last) return {days: null, over: true}; const ago = diffDays(c.last, todayKey()); return {days: ago, over: ago >= every}; };
function upcomingItems(){
  const t = todayKey(), lim = addDays(t, 7), out = [];
  for (const c of contactsArr()){
    if (c.bday){ const k = nextYearly(c.bday, t); if (k <= lim) out.push({k, type:"bday", title: L(`عيد ميلاد ${c.name}`, `${c.name}'s birthday`)}); }
  }
  for (const e of eventsArr()){
    const o = eventOcc(e, t); if (!o) continue;
    if (e.kind === "bill"){ if ((e.paid||[]).includes(o.k)) continue; if (o.k <= lim) out.push({k:o.k, type:"bill", id:e.id, occ:o.k, title:e.title, amt:+e.amount||0}); }
    else if (o.k <= lim && o.k >= t) out.push({k:o.k, type:"occ", title:e.title});
  }
  for (const d of debtsArr()){ if (d.closedAt || !d.due) continue; if (d.due <= lim) out.push({k:d.due, type:"debt", title: d.dir==="lent" ? L(`${d.who} يرجّعلك ${fmtMoney((+d.amount||0)-(+d.paid||0))}`, `${d.who} owes you ${fmtMoney((+d.amount||0)-(+d.paid||0))}`) : L(`ترجّع لـ${d.who} ${fmtMoney((+d.amount||0)-(+d.paid||0))}`, `Pay back ${d.who} ${fmtMoney((+d.amount||0)-(+d.paid||0))}`)}); }
  out.sort((a,b)=>a.k.localeCompare(b.k));
  const overdue = contactsArr().map(c=>Object.assign({cd: contactDue(c)}, c)).filter(c=>c.cd.over).sort((a,b)=>(b.cd.days??9999)-(a.cd.days??9999)).slice(0,3)
    .map(c=>({type:"contact", id:c.id, title: c.cd.days==null ? L(`تواصل مع ${c.name}`, `Get in touch with ${c.name}`) : L(`بقالك ${c.cd.days} يوم ما كلمتش ${c.name}`, `${c.cd.days} days since you talked to ${c.name}`)}));
  return out.concat(overdue);
}
const UP_ICON = {bday:["عيد ميلاد","Birthday","gold"], bill:["فاتورة","Bill","warn"], occ:["مناسبة","Occasion","accent"], debt:["دين","Debt","bad"], contact:["تواصل","Keep in touch","accent"]};
function upcomingCard(){
  const items = upcomingItems(); if (!items.length) return "";
  const t = todayKey();
  return `<section class="card c8"><h2>${L("قريبًا","Coming up")} <span class="right muted">${L("الأيام السبعة الجاية","next 7 days")}</span></h2><div class="list">
    ${items.map(x => { const ic = UP_ICON[x.type], when = x.k ? (x.k < t ? `<span class="chip bad">${L("متأخرة","Overdue")}</span>` : `<span class="small muted">${inDays(diffDays(t, x.k))}</span>`) : "";
      const act = x.type==="bill" ? `<button class="btn sm" data-act="bill-paid" data-id="${x.id}" data-occ="${x.occ}">${L("دفعت ✓","Paid ✓")}</button>` : x.type==="contact" ? `<button class="btn sm" data-act="contact-done" data-id="${x.id}">${L("اتواصلت ✓","Done ✓")}</button>` : "";
      return `<div class="item"><span class="chip ${ic[2]}">${L(ic[0],ic[1])}</span><div class="t">${esc(x.title)}${x.amt?` <span class="muted small">· ${fmtMoney(x.amt)}</span>`:""}</div>${when}${act}</div>`; }).join("")}</div></section>`;
}
function contactsSection(){
  const list = contactsArr().map(c=>Object.assign({cd: contactDue(c)}, c)).sort((a,b)=>(b.cd.over-a.cd.over) || ((b.cd.days??9999)-(a.cd.days??9999)));
  const t = todayKey();
  return `<section class="card c12"><h2>${L("ناس مهمين","People who matter")} <span class="right muted">${L("الصفحة تفكّرك لو طوّلت عليهم","Hayati reminds you when it's been too long")}</span></h2>
    <form class="inline" data-form="contact-add" style="margin-bottom:12px"><input type="text" id="ct-name" name="name" required placeholder="${L("ماما","Mum")}" aria-label="${L("الاسم","Name")}" style="flex:1 1 140px">
      <select id="ct-rel" name="rel" aria-label="${L("الدائرة","Circle")}"><option value="family">${L("العيلة","Family")}</option><option value="friends">${L("الأصدقاء","Friends")}</option></select>
      <select id="ct-every" name="every" aria-label="${L("أتواصل كل","Keep in touch every")}">${[[3,"كل 3 أيام","every 3 days"],[7,"كل أسبوع","every week"],[14,"كل أسبوعين","every 2 weeks"],[30,"كل شهر","every month"],[90,"كل 3 شهور","every 3 months"]].map(([v,a,e])=>`<option value="${v}" ${v===14?"selected":""}>${L(a,e)}</option>`).join("")}</select>
      <label class="small muted" for="ct-bday">${L("عيد الميلاد","Birthday")}</label><span class="dpick dfield"><span class="dfield-v">${dfLabel("")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="ct-bday" name="bday" aria-label="${L("عيد الميلاد (اختياري)","Birthday (optional)")}" value=""></span>
      <button class="btn primary">${L("إضافة","Add")}</button></form>
    <div class="list">${list.map(c => { const armed = state.armed === "contacts/"+c.id, bd = c.bday ? nextYearly(c.bday, t) : null;
      return `<div class="item"><div class="t"><b>${esc(c.name)}</b> <span class="chip ${c.rel==="family"?"gold":"accent"}">${c.rel==="family"?L("العيلة","Family"):L("الأصدقاء","Friends")}</span>
        <div class="small muted">${c.cd.days==null?L("لسه ما سجلتش تواصل","No contact logged yet"):L(`آخر تواصل من ${c.cd.days} يوم`, `last contact ${c.cd.days} days ago`)} · ${L(`كل ${+c.every||14} يوم`, `every ${+c.every||14} days`)}${bd?` · ${L("عيد الميلاد","birthday")} ${esc(fmtDay(bd,{day:"numeric",month:"long"}))}`:""}</div></div>
        ${c.cd.over?`<span class="chip warn">${L("وقت تتواصل","Time to reach out")}</span>`:`<span class="chip good">✓</span>`}
        <button class="btn sm" data-act="contact-done" data-id="${c.id}">${L("اتواصلت النهارده","Talked today")}</button>
        <button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="contacts/${c.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("") || `<div class="empty">${L("أضف الناس اللي مش عايز تبعد عنهم: الوالدين، الإخوات، صحابك المقربين… وأعياد ميلادهم هتظهر في صفحة اليوم.","Add the people you don't want to drift from: parents, siblings, close friends… Their birthdays show up on Today.")}</div>`}</div></section>`;
}
function occasionsSection(){
  const list = eventsArr().filter(e=>e.kind==="occasion"), t = todayKey();
  return `<section class="card c12"><h2>${L("مناسبات","Occasions")}</h2>
    <form class="inline" data-form="occ-add" style="margin-bottom:10px"><input type="text" id="oc-title" name="title" required placeholder="${L("عيد جوازنا","Our anniversary")}" aria-label="${L("المناسبة","Occasion")}" style="flex:1 1 180px"><span class="dpick dfield"><span class="dfield-v">${dfLabel("")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="oc-date" name="date" required aria-label="${L("التاريخ","Date")}" value=""></span>
      <select id="oc-rep" name="repeat" aria-label="${L("التكرار","Repeat")}"><option value="yearly">${L("كل سنة","Every year")}</option><option value="once">${L("مرة واحدة","Once")}</option></select><button class="btn">${L("إضافة","Add")}</button></form>
    <div class="list">${list.map(e => { const o = eventOcc(e, t), armed = state.armed === "events/"+e.id;
      return `<div class="item"><div class="t">${esc(e.title)}<div class="small muted">${o?esc(fmtDay(o.k,{weekday:"long",day:"numeric",month:"long"})):""}${o&&o.k>=t?` · ${inDays(diffDays(t,o.k))}`:""}</div></div><button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="events/${e.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("") || `<div class="empty">${L("أعياد جواز، ذكريات، مواعيد مهمة…","Anniversaries, memorable days, important dates…")}</div>`}</div></section>`;
}
function billsSection(){
  const list = eventsArr().filter(e=>e.kind==="bill"), t = todayKey();
  return `<section class="card c12"><h2>${L("الفواتير والاشتراكات","Bills and subscriptions")} <span class="right muted">${L("بتظهر في صفحة اليوم قبل ميعادها بأسبوع","they show on Today a week before they're due")}</span></h2>
    <form class="inline" data-form="bill-add" style="margin-bottom:10px"><input type="text" id="bl-title" name="title" required placeholder="${L("فاتورة الكهرباء","Electricity bill")}" aria-label="${L("الفاتورة","Bill")}" style="flex:1 1 180px">
      <input type="number" id="bl-amt" name="amount" min="0" step="0.01" placeholder="${L("المبلغ","Amount")}" aria-label="${L("المبلغ بالجنيه","Amount in EGP")}" style="width:110px">
      <label class="small muted" for="bl-day">${L("يوم","Day")}</label><input type="number" id="bl-day" name="day" min="1" max="31" required placeholder="1" aria-label="${L("يوم الاستحقاق في الشهر","Day of the month it's due")}" style="width:70px"><span class="small muted">${L("من كل شهر","of every month")}</span>
      <button class="btn">${L("إضافة","Add")}</button></form>
    <div class="list">${list.map(e => { const o = eventOcc(e, t), paid = o && (e.paid||[]).includes(o.k), armed = state.armed === "events/"+e.id;
      return `<div class="item"><div class="t">${esc(e.title)}${+e.amount?` <span class="muted small">· ${fmtMoney(+e.amount)}</span>`:""}<div class="small muted">${L(`يوم ${e.day} من كل شهر`, `day ${e.day} of every month`)}${o?` · ${L("الجاية","next")} ${esc(fmtDay(o.k,{day:"numeric",month:"short"}))}`:""}</div></div>
        ${o&&o.prev?`<span class="chip bad">${L("متأخرة","Overdue")}</span>`:""}
        ${o&&!paid?`<button class="btn sm" data-act="bill-paid" data-id="${e.id}" data-occ="${o.k}">${L("دفعت ✓","Paid ✓")}</button>`:`<span class="chip good">${L("مدفوعة","Paid")}</span>`}
        <button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="events/${e.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; }).join("") || `<div class="empty">${L("الكهرباء، النت، الإيجار، الاشتراكات… «دفعت ✓» بيسجّلها كمصروف لوحده.","Electricity, internet, rent, subscriptions… \"Paid ✓\" logs the expense for you.")}</div>`}</div></section>`;
}
function debtsSection(){
  const open = debtsArr().filter(d=>!d.closedAt).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999")), closed = debtsArr().filter(d=>d.closedAt).sort((a,b)=>b.closedAt.localeCompare(a.closedAt)).slice(0,5);
  const rem = d => Math.max(0, (+d.amount||0) - (+d.paid||0)), t = todayKey();
  const lent = open.filter(d=>d.dir==="lent").reduce((a,d)=>a+rem(d),0), borrowed = open.filter(d=>d.dir==="borrowed").reduce((a,d)=>a+rem(d),0);
  const row = d => { const armed = state.armed === "debts/"+d.id;
    return `<div class="item" style="flex-wrap:wrap"><div class="t"><b>${esc(d.who)}</b> <span class="chip ${d.dir==="lent"?"good":"warn"}">${d.dir==="lent"?L("ليك عنده","owes you"):L("عليك له","you owe")}</span>
      <div class="small muted">${L("الباقي","left")} ${fmtMoney(rem(d))}${+d.paid?` ${L("من","of")} ${fmtMoney(+d.amount)}`:""}${d.due?` · ${L("الميعاد","due")} ${esc(fmtDay(d.due,{day:"numeric",month:"short"}))}${d.due<t?` (${L("متأخر","overdue")})`:""}`:""}${d.note?` · ${esc(d.note)}`:""}</div></div>
      ${d.closedAt?`<span class="chip good">${L("اتسدد ✓","Settled ✓")}</span>`:`<form class="inline" data-form="debt-pay" data-id="${d.id}"><input type="number" id="dp-${d.id}" name="amt" min="0.01" step="0.01" placeholder="${L("سداد جزء","Part payment")}" aria-label="${L("مبلغ اتسدد","Amount paid")}" style="width:110px" required><button class="btn sm">${L("سجّل","Log")}</button></form><button class="btn sm" data-act="debt-close" data-id="${d.id}">${L("اتسدد بالكامل","Fully settled")}</button>`}
      <button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="debts/${d.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>`; };
  return `<section class="card c12"><h2>${L("الديون والسُّلف","Debts and loans")}</h2>
    <div class="metrics" style="margin-bottom:12px"><div class="metric"><span class="l">${L("ليك عند الناس","Others owe you")}</span><span class="big num" style="font-size:22px;color:var(--good)">${fmtMoney(lent)}</span></div><div class="metric"><span class="l">${L("عليك للناس","You owe")}</span><span class="big num" style="font-size:22px;color:${borrowed?"var(--warn)":"inherit"}">${fmtMoney(borrowed)}</span></div></div>
    <form class="inline" data-form="debt-add" style="margin-bottom:10px"><select id="db-dir" name="dir" aria-label="${L("النوع","Type")}"><option value="lent">${L("سلّفت حد","I lent")}</option><option value="borrowed">${L("اتسلّفت من حد","I borrowed")}</option></select>
      <input type="text" id="db-who" name="who" required placeholder="${L("الاسم","Name")}" aria-label="${L("الاسم","Name")}" style="flex:1 1 130px"><input type="number" id="db-amt" name="amount" min="0.01" step="0.01" required placeholder="${L("المبلغ","Amount")}" aria-label="${L("المبلغ بالجنيه","Amount in EGP")}" style="width:110px">
      <label class="small muted" for="db-due">${L("الميعاد","Due")}</label><span class="dpick dfield"><span class="dfield-v">${dfLabel("")}</span><span class="dpick-ic" aria-hidden="true">▾</span><input type="date" class="dpick-in" id="db-due" name="due" aria-label="${L("ميعاد السداد (اختياري)","Due date (optional)")}" value=""></span><input type="text" id="db-note" name="note" placeholder="${L("ملاحظة","Note")}" aria-label="${L("ملاحظة","Note")}" style="flex:1 1 120px"><button class="btn">${L("إضافة","Add")}</button></form>
    <div class="list">${open.map(row).join("") || `<div class="empty">${L("مفيش ديون مفتوحة. الحمد لله.","No open debts. Alhamdulillah.")}</div>`}</div>
    ${closed.length?`<details style="margin-top:10px"><summary>${L("اتسددت مؤخرًا","Recently settled")}</summary><div class="list">${closed.map(row).join("")}</div></details>`:""}</section>`;
}

/* --- yearly goals: some are measured automatically from the rest of Hayati --- */
const GOAL_METRICS = {manual:["أتابعه بنفسي","I'll track it myself"], hifz:["آيات محفوظة (الإجمالي)","Ayahs memorized (total)"], pages:["صفحات قرآن في السنة","Quran pages this year"], khatma:["ختمات في السنة","Khatmas this year"], lessons:["دروس من الدورات في السنة","Course lessons this year"], fasts:["أيام صيام في السنة","Fasting days this year"]};
function goalValue(g){
  const y = String(g.year), inY = k => k.slice(0,4) === y;
  if (g.metric === "hifz") return hifzTotal(S().hifz);
  if (g.metric === "pages" || g.metric === "khatma"){ const pages = Object.keys(state.days).filter(inY).reduce((a,k)=>a+quranOf(k).read,0); return g.metric === "pages" ? pages : Math.floor(pages / 604); }
  if (g.metric === "lessons") return coursesArr().reduce((a,c)=>a+(c.log||[]).filter(inY).length,0);
  if (g.metric === "fasts") return Object.entries(state.days).filter(([k,d])=>inY(k) && d.fast).length;
  return +g.val || 0;
}
function goalsSection(){
  const cy = +todayKey().slice(0,4), years = new Date().getUTCMonth() >= 10 ? [cy, cy+1] : [cy], yr = state.goalYear && years.includes(state.goalYear) ? state.goalYear : (years.length > 1 ? cy+1 : cy);
  const list = ygoalsArr().filter(g => +g.year === yr).sort((a,b)=>(a.created||0)-(b.created||0));
  return `<section class="card c12"><h2>${L(`أهداف ${yr}`, `Goals for ${yr}`)} <span class="right">${years.length>1?`<span class="seg">${years.map(y=>`<button data-act="goal-year" data-y="${y}" aria-pressed="${y===yr}">${y}</button>`).join("")}</span>`:""}</span></h2>
    <form class="inline" data-form="ygoal-add" data-y="${yr}" style="margin-bottom:12px"><input type="text" id="yg-title" name="title" required placeholder="${L("أحفظ جزء تبارك","Memorize Juz Tabarak")}" aria-label="${L("الهدف","Goal")}" style="flex:2 1 200px">
      <select id="yg-metric" name="metric" aria-label="${L("طريقة القياس","How it's measured")}">${Object.entries(GOAL_METRICS).map(([k,v])=>`<option value="${k}">${L(v[0],v[1])}</option>`).join("")}</select>
      <input type="number" id="yg-target" name="target" min="1" required placeholder="${L("الهدف بالأرقام","Target number")}" aria-label="${L("الرقم المستهدف","Target number")}" style="width:130px"><button class="btn primary">${L("إضافة هدف","Add goal")}</button></form>
    <div class="grid" style="gap:10px">${list.map(g => { const v = goalValue(g), tg = +g.target || 1, armed = state.armed === "ygoals/"+g.id, steps = g.steps || [];
      return `<div class="c6 card" style="background:var(--surface-2);border-color:transparent"><div class="row"><b style="flex:1">${esc(g.title)}</b><button class="btn sm ${armed?"danger":"ghost"}" data-act="del" data-path="ygoals/${g.id}" aria-label="${L("حذف","Delete")}">${armed?L("حذف؟","Delete?"):"×"}</button></div>
        <div class="row small" style="margin:6px 0"><span class="num"><b style="font-size:20px">${nf(v)}</b> <span class="muted">/ ${nf(tg)}</span></span><span class="chip">${L(GOAL_METRICS[g.metric]?.[0]||"",GOAL_METRICS[g.metric]?.[1]||"")}</span><span class="spacer"></span>${g.metric==="manual"?`<button class="btn sm" data-act="ygoal-val" data-id="${g.id}" data-d="1">+1</button><button class="btn sm ghost" data-act="ygoal-val" data-id="${g.id}" data-d="-1">−</button>`:""}</div>
        <div class="bar"><i style="width:${Math.min(100,pct(v,tg))}%;${v>=tg?"background:var(--good)":""}"></i></div>
        <div class="list" style="margin-top:8px">${steps.map((s,i)=>`<div class="item small ${s.done?"done":""}"><button class="check ${s.done?"on":""}" data-act="ygoal-step" data-id="${g.id}" data-i="${i}" aria-label="${L("تم","Done")}"></button><div class="t">${esc(s.t)}</div><button class="btn sm ghost" data-act="ygoal-step-del" data-id="${g.id}" data-i="${i}" aria-label="${L("حذف","Delete")}">×</button></div>`).join("")}</div>
        <form class="inline" data-form="ygoal-step-add" data-id="${g.id}" style="margin-top:6px"><input type="text" id="ys-${g.id}" name="t" required placeholder="${L("خطوة: سورة الملك في يناير","Step: Al-Mulk in January")}" aria-label="${L("خطوة جديدة","New step")}"><button class="btn sm">${L("إضافة خطوة","Add step")}</button></form></div>`; }).join("") || `<div class="c12 empty">${L("3 لـ 5 أهداف كبيرة للسنة. اختار «آيات محفوظة» أو «صفحات قرآن» أو «دروس» والتقدم هيتحسب لوحده من باقي الصفحة.","3 to 5 big goals for the year. Pick \"Ayahs memorized\", \"Quran pages\" or \"Lessons\" and progress is measured automatically from the rest of Hayati.")}</div>`}</div></section>`;
}

/* ---------- category dashboards (Phase 3B) ---------- */
/* Worship (#prayers), Fitness (#gym), Money (#money) and the two course pages (#deen-courses, #work-courses) each have two modes: «التسجيل والمتابعة» (track: the page as it always was, with its
   fast recording) and «الإحصائيات والتحليلات» (insights: js/insights.js, drawn from the records by js/insights-engine.js).
   Both course pages open one Learning dashboard (area "learning", one remembered mode): it covers religious lessons and
   courses in the field together, and links back to each page (Phase 3B.3, docs/phase-3b/finance-learning.md).
   The mode, the period kind and the chosen exercise are remembered on this device in "hayati-insights" (a pref, so it
   travels with backups); the period itself always starts at today. Deep links: #prayers/insights, #gym/track, #money/insights,
   #work-courses/track, … */
const INS_KEY = "hayati-insights", INS_ROUTES = {prayers: "worship", gym: "fitness", money: "finance", "deen-courses": "learning", "work-courses": "learning"};
const INS_AREAS = ["worship", "fitness", "finance", "learning"];
function insPrefs(){ try { const o = JSON.parse(localStorage.getItem(INS_KEY) || "{}"); return isObj(o) ? o : {}; } catch (e){ return {}; } }
const insPref = area => { const o = insPrefs()[area]; return isObj(o) ? o : {}; };
function setInsPref(area, patch){
  if (!INS_AREAS.includes(area)) return;
  const all = insPrefs(); all[area] = Object.assign({}, isObj(all[area]) ? all[area] : {}, patch);
  const v = insCleanPrefs(JSON.stringify(all)); try { if (v) localStorage.setItem(INS_KEY, v); } catch (e){}
}
/* only known fields and values are kept (a backup is untrusted input) */
function insCleanPrefs(text){
  let o = null; try { o = JSON.parse(text); } catch (e){ return null; }
  if (!isObj(o)) return null; const out = {};
  for (const a of INS_AREAS){ const x = o[a]; if (!isObj(x)) continue; const y = {};
    if (x.mode === "track" || x.mode === "insights") y.mode = x.mode;
    if (["week", "month", "year"].includes(x.kind)) y.kind = x.kind;
    if (a === "fitness"){ if (typeof x.ex === "string" && x.ex.trim() && x.ex.length <= 60) y.ex = x.ex; if (["top", "volume", "reps", "sets"].includes(x.metric)) y.metric = x.metric; if (x.dist === "count" || x.dist === "min") y.dist = x.dist; }
    if (Object.keys(y).length) out[a] = y; }
  return JSON.stringify(out);
}
const insMode = area => (insPref(area).mode === "insights" ? "insights" : "track");
/* #86: a dashboard with nothing recorded has nothing to analyse, so its tab is not offered yet. The dashboards themselves
   already say "nothing recorded yet" instead of drawing (js/insights.js, ixFirstUse), and their first record is exactly
   what makes them worth opening. This is a cheap scan of the same records the dashboards read (js/projections.js,
   dayEvents/events) because those files load on demand and must not be pulled in just to decide whether to draw a tab:
   a prayer status, sunnah, a fast, adhkar, Quran pages/ayahs, a workout or a rest day, a weight, a money transaction, or
   a recorded lesson. A stored zero counts as a record, exactly as it does there. */
function insHasData(area){
  const days = state.days || {}, vals = Object.values(days), obj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const anyDay = f => vals.some(d => obj(d) && f(d));
  if (area === "worship") return anyDay(d => {
    const p = obj(d.prayers) ? d.prayers : {}, sn = obj(d.sunnah) ? d.sunnah : {}, ad = obj(d.adhkar) ? d.adhkar : {};
    return PRAYERS.some(x => ["mosque", "ontime", "late", "missed"].includes(p[x.k])) ||
      Object.keys(sn).some(s => sn[s] === true) || (typeof d.fast === "string" && !!d.fast) ||
      Object.keys(ad).some(a => !!ad[a]) ||
      (obj(d.quran) && ["read", "rev", "newA"].some(f => Number.isFinite(+d.quran[f])));
  });
  if (area === "fitness") return anyDay(d => (obj(d.workout) && Array.isArray(d.workout.ex) && d.workout.ex.length > 0) || d.rest === true || +d.weight > 0);
  if (area === "finance") return Object.values(state.money || {}).some(m => obj(m) && Array.isArray(m.tx) && m.tx.some(t => obj(t) && +t.amt > 0 && typeof t.date === "string"));
  if (area === "learning") return Object.values(state.courses || {}).some(c => obj(c) && Array.isArray(c.log) && c.log.length > 0);
  return false;
}
/* the switch between the two modes, the same on both, right under the page title */
function insSwitch(area){
  const m = insMode(area), has = insHasData(area), b = (v, ic, ar, en) => `<button type="button" data-act="ins-mode" data-id="${area}" data-d="${v}" aria-pressed="${m === v}">${ic}<span>${L(ar, en)}</span></button>`;
  /* #86: one button until there is data, two after it (the dashboards' own first-use line is what the person sees instead) */
  return `<div class="ins-switch" role="group" aria-label="${L("طريقة العرض", "View")}">
    ${b("track", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/></svg>`, "التسجيل والمتابعة", "Track")}
    ${has ? b("insights", `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/></svg>`, "الإحصائيات والتحليلات", "Insights") : ""}</div>`;
}
/* the dashboards' files load on demand, all at once and in order (async = false), the first time Insights opens; they are in
   the shell cache (sw.js CRITICAL), so they open offline too. Until they are there, the page shows its frame. */
const INS_FILES = [["js/projections.js", () => typeof HayatiData === "object"], ["js/insights-engine.js", () => typeof HayatiInsights === "object"], ["js/charts.js", () => typeof HayatiCharts === "object"], ["js/insights.js", () => typeof insightsView === "function"]];
let INS_LOAD = 0; /* 0 not asked, 1 loading, 2 failed */
function needInsights(){
  const ready = () => INS_FILES.every(f => f[1]()) && !!document.querySelector('link[data-ins-css]:not([data-loading])');
  if (ready()) return true;
  if (INS_LOAD === 2) return false;
  if (!INS_LOAD){ INS_LOAD = 1;
    document.querySelectorAll("link[data-ins-css][data-loading]").forEach(l => l.remove()); /* a stylesheet that failed before */
    const fail = () => { if (INS_LOAD === 1){ INS_LOAD = 2; render(); } }, done = () => { if (ready()) render(); };
    if (!document.querySelector("link[data-ins-css]")){ const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/insights.css"; l.dataset.insCss = "1"; l.dataset.loading = "1";
      l.onload = () => { delete l.dataset.loading; done(); }; l.onerror = fail; document.body.appendChild(l); }
    INS_FILES.forEach(([src, ok]) => { if (ok()) return; const s = document.createElement("script"); s.src = src; s.async = false; s.onload = done; s.onerror = fail; document.head.appendChild(s); });
    setTimeout(() => { if (INS_LOAD === 1 && !ready()) fail(); }, 8000); }
  return false;
}
/* the dashboards' titles, also used while their files load */
const insTitle = area => ({worship: L("عباداتي", "My worship"), fitness: L("رياضتي", "My fitness"), finance: L("مالي", "My money"), learning: L("تعلّمي", "My learning")}[area] || "");
function insightsPage(area){
  if (needInsights()) return insightsView(area);
  const title = insTitle(area);
  const body = INS_LOAD === 2
    ? `<section class="card"><p style="margin:0 0 10px">${L("الإحصائيات ما اتحمّلتش دلوقتي. بياناتك محفوظة زي ما هي، والتسجيل شغال عادي.", "Insights didn't load right now. Your data is safe and recording works as usual.")}</p>
       <div class="row"><button type="button" class="btn" data-act="ins-retry">${L("جرّب تاني", "Try again")}</button><button type="button" class="btn ghost" data-act="ins-mode" data-id="${area}" data-d="track">${L("ارجع للتسجيل", "Back to tracking")}</button></div></section>`
    : `<section class="card ins-wait" aria-busy="true"><p class="muted" role="status" style="margin:0">${L("لحظة…", "One moment…")}</p></section>`;
  return `<div class="daybar"><div><h1>${title}</h1></div></div>${insSwitch(area)}${body}`;
}

/* ---------- render ---------- */
/* 3.2: scripts that most screens don't need load on demand, after boot, instead of with the shell scripts, so they add
   nothing to startup. They stay in the shell cache (sw.js CRITICAL), so they work offline. needScript returns true once the
   script is there (or failed to load), false while it is loading; render() runs again when it arrives.
   - js/roles.js: only when a role is stored or #roles is opened. With roles stored, render() waits for it, so Explore, Today
     and Now rank with the roles from the first screen. A first visit or a profile without roles never downloads it.
   - js/widgets.js (3.1 explainers): only when an interactive item is drawn; until then the card shows its title and summary. */
const LAZY = {}; /* src -> 1 loading, 2 failed */
function needScript(src, ready){
  if (ready() || LAZY[src] === 2) return true;
  if (!LAZY[src]){ LAZY[src] = 1; const s = document.createElement("script"); s.src = src;
    s.onload = () => render(); s.onerror = () => { LAZY[src] = 2; s.remove(); render(); }; document.head.appendChild(s);
    /* a request that hangs never keeps the screen waiting: draw without it after 8 s (it still applies if it arrives later) */
    setTimeout(() => { if (LAZY[src] === 1 && !ready()){ LAZY[src] = 2; render(); } }, 8000); }
  return false;
}
const hasRoles = () => isObj(state.roles) && Object.values(state.roles).some(isObj);
const needRoles = () => needScript("js/roles.js", () => typeof viewRoles === "function");
const needWidgets = () => needScript("js/widgets.js", () => typeof widgetCard === "function");
/* stored roles: start the download now, in parallel with the shell scripts (preload only; it runs from needRoles, after them) */
try { const t = localStorage.getItem(LS_KEY); if (t && t.includes('"roles":{"')){ const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = "js/roles.js"; document.head.appendChild(l); } } catch(e){}
const VIEWS = {roles:()=>`<div class="daybar"><div><h1>${L("أدواري","My roles")}</h1></div></div><section class="card"><p style="margin:0 0 10px">${L("صفحة الأدوار ما اتحمّلتش. بياناتك محفوظة زي ما هي.","The roles page didn't load. Your data is safe.")}</p><button type="button" class="btn" data-act="roles-retry">${L("جرّب تاني","Try again")}</button></section>`, today:()=>viewToday(), prayers:()=>insMode("worship")==="insights"?insightsPage("worship"):viewPrayers(), quran:viewQuran, gym:()=>insMode("fitness")==="insights"?insightsPage("fitness"):viewGym(), work:viewWork, people:viewPeople, money:()=>insMode("finance")==="insights"?insightsPage("finance"):viewMoney(), reflect:viewReflect, mushaf:viewMushaf, adhkar:viewAdhkar, "deen-courses":()=>insMode("learning")==="insights"?insightsPage("learning"):viewCourses("deen"), "work-courses":()=>insMode("learning")==="insights"?insightsPage("learning"):viewCourses("work"), pause:()=>viewPause(), feed:()=>viewFeed(), quick:()=>viewQuick(), album:viewAlbum};
const PARENT = {pause:"pause", feed:"explore", watch:"explore", games:"explore", quick:"today", mushaf:"quran", adhkar:"prayers", "deen-courses":"prayers", "work-courses":"work", album:"today"};
let renderQueued = false;


/* ================= full-screen reader: the two bars, the tap on a line, and the ayah panel ================= */
if (state.mChrome !== false) state.mChrome = true;
const MICO = {
  close: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4 7 7 0 1020 14.5z"/></svg>',
  mark: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/></svg>',
  markHere: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z"/><path d="M12 8v5M9.5 10.5h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.4"/><path d="M12 3.4v2.2M12 18.4v2.2M3.4 12h2.2M18.4 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  jump: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 9v6M9 12h6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/></svg>',
};
let mChromeTimer = null;
function setMChrome(on){
  state.mChrome = !!on;
  const st = document.getElementById("mpaper");
  if (st) st.classList.toggle("mchrome-off", !state.mChrome);
  try { document.body.classList.toggle("m-chrome-off", !state.mChrome); } catch (e){}
  clearTimeout(mChromeTimer);
  if (state.mChrome && state.view === "mushaf" && state.mushafMode === "page")
    mChromeTimer = setTimeout(() => {
      if (state.view !== "mushaf" || state.mushafMode !== "page") return;
      const bg = document.getElementById("sheet-bg");
      if (bg && bg.classList.contains("open")) return;
      setMChrome(false);
    }, 4500);
}
/* a touch, a key or a scroll brings the bars back and restarts their timer; the tap that does it does nothing else */
window.MUSHAF_TOUCH = () => { if (state.view === "mushaf" && state.mushafMode === "page") setMChrome(true); };
function applyTheme(t){ try { if (t === "dark" || t === "light") document.documentElement.dataset.theme = t; else document.documentElement.removeAttribute("data-theme"); } catch (e){} }
applyTheme((state.settings || {}).theme);

/* ---------- panel data: line maps, i'rab and reflections per juz, asbab as one file ---------- */
const PANEL_TABS = [["tafsir","تفسير","Tafsir"],["irab","إعراب","I'rab"],["asbab","سبب النزول","Occasion"],["tadabbur","تدبّر","Reflection"],["play","استماع","Listen"]];
const PANEL = {lines:null, irab:{}, tada:{}, asbab:null, err:{}, loading:{}};
const panelGet = url => fetch(url).then(r => { if (!r.ok) throw new Error("http " + r.status); return r.json(); });
function panelJuz(s, a){ return DATA.quran && DATA.quran.s[s-1] ? DATA.quran.s[s-1].j[a-1] : 0; }
function panelNeed(kind, juz){
  if (kind === "asbab"){
    if (PANEL.asbab || PANEL.loading.asbab) return;
    PANEL.loading.asbab = true;
    panelGet("quran/asbab.json").then(j => { PANEL.asbab = j; }).catch(() => { PANEL.err.asbab = true; })
      .finally(() => { PANEL.loading.asbab = false; refreshAyaSheet(); });
    return;
  }
  if (!juz) return;
  const box = kind === "irab" ? PANEL.irab : PANEL.tada, key = kind + juz;
  if (box[juz] || PANEL.loading[key]) return;
  PANEL.loading[key] = true;
  panelGet("quran/" + kind + "/" + String(juz).padStart(2, "0") + ".json")
    .then(j => { box[juz] = j; }).catch(() => { PANEL.err[key] = true; })
    .finally(() => { PANEL.loading[key] = false; refreshAyaSheet(); });
}
/* The tap rule, kept as a pure function over a coordinate map rather than over a shipped one: a point is scaled into
   the page's own pixels and every rectangle that contains it answers. Nothing in the app loads a map today, so nothing
   calls it, and the tests hold it to a small hand-written fixture. If a licensed geometry source is adopted, this is
   what it feeds. */
function ayaHitsAt(map, pg, px, py){
  const page = map && map.pages[pg-1], out = [];
  for (const entry of (page && page.ayat) || []){
    for (const b of entry[2]) if (px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3]){
      if (!out.some(e => e[0] === entry[0] && e[1] === entry[1])) out.push(entry);
      break; }
  }
  return out;
}
window.AYA_HITS = ayaHitsAt;
/* The rule for a tap, set by the owner: a point inside exactly one ayah's rectangles opens that ayah. A point inside
   more than one ayah's rectangles opens nothing at all, and the reader taps another part of the ayah. There is no
   chooser, no nearest match, no first match in file order and no smallest-area winner: each of those would answer
   with an ayah the reader did not point at. */
function ayaAtMap(map, pg, px, py){
  const hits = ayaHitsAt(map, pg, px, py);
  return hits.length === 1 ? { s: hits[0][0], a: hits[0][1], page: pg } : null;
}
window.AYA_AT = ayaAtMap;
function openAyaSheet(s, a, tab, from){
  state.ayaPanel = {s: s, a: a, tab: tab || "tafsir", from: from || "page"};
  need("quran"); need("tafsir");
  panelNeed("asbab");
  const j = panelJuz(s, a);
  panelNeed("irab", j); panelNeed("tadabbur", j);
  const bk = document.querySelector("#mpaper .book");
  if (bk){ bk.setAttribute("tabindex", "-1"); try { bk.focus({preventScroll: true}); } catch (e){} }
  if (window.OPEN_SHEET_HTML) window.OPEN_SHEET_HTML(ayaSheetHtml(), '.asheet-chip[aria-selected="true"]');
  revealHit();
}
const panelAya = (s, a) => (DATA.quran && DATA.quran.s[s-1]) ? DATA.quran.s[s-1].a[a-1] : "";
const panelPage = (s, a) => (DATA.quran && DATA.quran.s[s-1]) ? DATA.quran.s[s-1].p[a-1] : "";
function ayaSrc(kind, s, a){
  const j = panelJuz(s, a);
  if (kind === "tafsir") return DATA.tafsir ? tafsirCredit() : "";
  if (kind === "irab"){
    const f = PANEL.irab[j]; if (!f) return "";
    const b = f.book || {}, bits = [L("إعراب القرآن", "I'rab al-Quran"), b.author, b.nasher, b.edition, b.publish_year].filter(Boolean);
    return esc(bits.join(" · ")) + " · " + esc("Quranpedia.net " + (f.ver || ""));
  }
  if (kind === "asbab"){
    const f = PANEL.asbab; if (!f) return "";
    const b = f.book || {};
    return esc([b.name || L("أسباب النزول","Occasions of revelation"), b.author].filter(Boolean).join(" · ")) + " · " + esc("Quranpedia.net " + (f.ver || ""));
  }
  if (kind === "tadabbur"){
    const f = PANEL.tada[j]; if (!f) return "";
    return esc("Quranpedia.net " + (f.ver || ""));
  }
  return "";
}
function ayaBody(s, a, tab){
  const j = panelJuz(s, a);
  if (tab === "tafsir"){
    if (!DATA.quran || !DATA.tafsir) return `<div class="asheet-wait">${L("جارٍ تحميل التفسير…","Loading the tafsir…")}</div>`;
    const t = DATA.tafsir.t[s-1] ? DATA.tafsir.t[s-1][a-1] : "";
    return `<p>${esc(t || "")}</p><div class="asheet-src">${ayaSrc("tafsir", s, a)}</div>`;
  }
  if (tab === "irab"){
    const f = PANEL.irab[j];
    if (!f) return `<div class="asheet-wait">${L("جارٍ تحميل الإعراب…","Loading the i'rab…")}</div>`;
    const t = f.a[s + ":" + a];
    return t ? `<p>${esc(t).replace(/\n/g, "<br>")}</p><div class="asheet-src">${ayaSrc("irab", s, a)}</div>`
             : `<div class="asheet-empty">${L("الكتاب مش بيذكر إعراب للآية دي.","This book has no i'rab for this ayah.")}</div><div class="asheet-src">${ayaSrc("irab", s, a)}</div>`;
  }
  if (tab === "asbab"){
    if (!PANEL.asbab) return `<div class="asheet-wait">${L("جارٍ تحميل أسباب النزول…","Loading the occasions of revelation…")}</div>`;
    const t = PANEL.asbab.a[s + ":" + a];
    return t ? `<p>${esc(t).replace(/\n/g, "<br>")}</p><div class="asheet-src">${ayaSrc("asbab", s, a)}</div>`
             : `<div class="asheet-empty">${L("مفيش سبب نزول مرويّ للآية دي.","No reported occasion of revelation for this ayah.")}</div><div class="asheet-src">${ayaSrc("asbab", s, a)}</div>`;
  }
  if (tab === "tadabbur"){
    const f = PANEL.tada[j];
    if (!f) return `<div class="asheet-wait">${L("جارٍ تحميل الوقفات…","Loading the reflections…")}</div>`;
    const list = f.a[s + ":" + a];
    if (!list) return `<div class="asheet-empty">${L("مفيش وقفة تدبرية على الآية دي.","No reflection on this ayah.")}</div><div class="asheet-src">${ayaSrc("tadabbur", s, a)}</div>`;
    return list.map(n => `<p>${esc(n.t)}</p><div class="asheet-src">${esc(n.by ? L("بقلم " + n.by, "By " + n.by) : "")} · ${ayaSrc("tadabbur", s, a)}</div>`).join("");
  }
  const on = QR.sig === "aya-" + s + "-" + a;
  const saved = QR.have.has(qrKey(s, a));
  const lbl = QR.wait && on ? L("… جارٍ التحميل","… Loading") : on && QR.playing ? L("⏸ إيقاف مؤقت","⏸ Pause") : L("▶ استمع للآية","▶ Listen to this ayah");
  return `<div class="asheet-play"><button class="asheet-pbtn" data-act="aya-play" aria-label="${lbl}" title="${lbl}">${on && QR.playing ? MICO.pause : MICO.play}</button>
    <div><div class="asheet-pl">${lbl}</div><div class="asheet-pm">${esc(QR_RECITERS.find(r => r[0] === QR_ID) ? (LANG === "en" ? QR_RECITERS.find(r => r[0] === QR_ID)[2] : QR_RECITERS.find(r => r[0] === QR_ID)[1]) : "")} · ${saved ? L("محفوظة على الجهاز","Saved on this device") : L("تتحفظ أول مرة تسمعها","Saved the first time it plays")}</div></div></div>
    <div class="asheet-src">${L("ملف لكل آية من everyayah.com، ويتخزن على الجهاز فيشتغل أوفلاين","One file per ayah from everyayah.com, kept on the device so it plays offline")}</div>`;
}
function ayaSheetHtml(){
  const P = state.ayaPanel; if (!P) return "";
  const {s, a, tab} = P;
  const txt = panelAya(s, a), pg = panelPage(s, a);
  const chips = PANEL_TABS.map(([k, ar, en]) => `<button class="asheet-chip" role="tab" data-act="aya-tab" data-t="${k}" aria-selected="${k === tab}">${L(ar, en)}</button>`).join("");
  return `<div class="sheet asheet" role="dialog" aria-modal="true" aria-labelledby="asheet-t">
    <div class="asheet-h">
      <span class="asheet-title" id="asheet-t">${L("سورة " + SURAH_AR[s-1] + " · الآية " + a, SURAH_TR[s-1] + " " + s + ":" + a)}${pg ? `<span class="asheet-pg"> · ${L("صفحة", "page")} <bdi dir="ltr">${pg}</bdi></span>` : ""}</span>
      <button class="asheet-x" data-act="aya-prev" aria-label="${L("الآية السابقة","Previous ayah")}" title="${L("السابقة","Previous")}">‹</button>
      <button class="asheet-x" data-act="aya-next" aria-label="${L("الآية التالية","Next ayah")}" title="${L("التالية","Next")}">›</button>
      <button class="asheet-x" data-act="aya-close" aria-label="${L("إغلاق الشرح","Close the panel")}" title="${L("إغلاق","Close")}">${MICO.close}</button>
    </div>
    <div class="asheet-aya" dir="rtl" lang="ar">${txt ? esc(txt) : "…"}</div>
    <div class="asheet-tabs" role="tablist">${chips}</div>
    <div class="asheet-body">${ayaBody(s, a, tab)}</div>
  </div>`;
}
/* data that arrives after the panel opened rebuilds it without moving the keyboard off the tab */
function refreshAyaSheet(){
  const bg = document.getElementById("sheet-bg");
  if (!bg || !bg.classList.contains("open") || !state.ayaPanel) return;
  const box = bg.querySelector(".asheet"); if (!box) return;
  const P = state.ayaPanel, j = panelJuz(P.s, P.a);
  if (j){ panelNeed("irab", j); panelNeed("tadabbur", j); }   /* the quran index may have arrived after the first tap */
  const key = (document.activeElement && bg.contains(document.activeElement) && document.activeElement.dataset.act) || "";
  box.outerHTML = ayaSheetHtml();
  if (key){ const again = bg.querySelector('[data-act="' + key + '"]'); if (again) { try { again.focus({preventScroll: true}); } catch (e){} } }
  if (window.AYA_HIT_REVEAL) window.AYA_HIT_REVEAL();
}
window.AYA_SHEET_SYNC = refreshAyaSheet;
function ayaTab(t){ if (!state.ayaPanel) return; state.ayaPanel.tab = t; refreshAyaSheet();
  const chip = document.querySelector('.asheet-chip[data-t="' + t + '"]'); if (chip) { try { chip.focus({preventScroll: true}); } catch (e){} } }
function ayaStep(d){
  const P = state.ayaPanel; if (!P || !DATA.quran) return;
  let s = P.s, a = P.a + d;
  if (a < 1){ s = s - 1; if (s < 1) return; a = DATA.quran.s[s-1].a.length; }
  if (a > DATA.quran.s[s-1].a.length){ s = s + 1; if (s > 114) return; a = 1; }
  const pg = DATA.quran.s[s-1].p[a-1];
  if (pg !== state.mushafPage) goMushaf(pg);
  state.ayaPanel = {s: s, a: a, tab: P.tab};
  panelNeed("irab", panelJuz(s, a)); panelNeed("tadabbur", panelJuz(s, a));
  refreshAyaSheet(); revealHit();
}
async function ayaPlay(){
  const P = state.ayaPanel; if (!P) return;
  if (!await qrEnsure()) return;
  const sig = "aya-" + P.s + "-" + P.a;
  if (QR.sig === sig && QR.playing){ qrStop(); refreshAyaSheet(); return; }
  QR.sig = sig; QR.list = [[P.s, P.a]]; QR.i = 0;
  refreshAyaSheet();
  qrPlayAt(sig, [[P.s, P.a]], 0);
}
/* keep the tapped ayah on screen with its panel: the leaf scrolls up under the sheet instead of being covered by it */
function revealHit(){
  const mp = document.getElementById("mpaper"), bk = mp && mp.querySelector(".book");
  if (!bk || !state.ayaPanel) return;
  const sheet = document.querySelector("#sheet-bg.open .asheet");
  const sheetH = sheet ? Math.round(sheet.getBoundingClientRect().height) : 0;
  mp.style.setProperty("--msheet-h", sheetH + "px");      /* the book pads by the sheet, so it has room to scroll */
  /* the padding eases in, so the room to scroll only exists once it has landed: measure again after it does */
  const place = () => {
    const hit = bk.querySelector(".mhit"); if (!hit) return;
    let top = null, bottom = null;
    for (const c of hit.children){ const r = c.getBoundingClientRect();
      top = top === null ? r.top : Math.min(top, r.top); bottom = bottom === null ? r.bottom : Math.max(bottom, r.bottom); }
    if (top === null) return;
    const br = bk.getBoundingClientRect();
    const sheetTop = sheet ? sheet.getBoundingClientRect().top : br.bottom;
    const visTop = br.top + 4, visBottom = sheetTop - 6;
    if (bottom - top > visBottom - visTop) bk.scrollTop += Math.ceil(top - visTop);
    else if (bottom > visBottom) bk.scrollTop += Math.ceil(bottom - visBottom);
    else if (top < visTop) bk.scrollTop -= Math.ceil(visTop - top);
  };
  place();
  clearTimeout(revealHit.t); revealHit.t = setTimeout(place, 260);
}
window.AYA_HIT_REVEAL = revealHit;
