# Question-form items: the audit Issue #38 asks for

Every quiz, true/false, flashcard and riddle in the catalogues, classified. Issue #38 stopped discovery from handing people questions they cannot answer; this is the editorial half: what happens to the 170 items that are now practice only, and where a person still has nothing to *learn* before being asked.

Written 2026-12-09 against main `e022d4b`. Nothing here publishes anything, changes an id, flips a type or touches a progress record.

## Method

1. Every item of type `quiz`, `truefalse`, `flashcard` or `puzzle` in `content/packages/*.json` was listed: 170 items.
2. For each one, the knowledge keys it teaches (`knowledge`, or its own id when it has none) were matched against every non-question item in the catalogues. A question whose point is already explained by a fact, an article or an interactive explanation needs nothing new.
3. Three outcomes, the issue's own list:
   - **preserve**: the item is legitimate practice and the knowledge it tests is already explained in discovery. It stays exactly where it is: Learn, the review queue, and any list the person opens.
   - **adapt**: the item is legitimate practice but nothing in discovery explains its knowledge. It stays as practice, and a standalone explainer is drafted so the idea can be met before it is tested.
   - **archive**: unsuitable. **No item was archived.** Every one of the 170 is real practice with a named source, and deleting practice would delete progress. If he wants any of them gone, that is his call, item by item.
4. A drafted explainer is a draft in `content/drafts/` with `publicationStatus: "draft"`. Nothing ships from there, and no verification flag is claimed for it: `editorial-checked` is set by a human reader, never by an agent.

## The counts

| Outcome | Items |
|---|---:|
| Preserve: knowledge already explained in discovery | 43 |
| Adapt: no explainer yet | 127 |
| Archive | 0 |
| **Total** | **170** |

By type: 73 quizzes, 35 true/false, 39 flashcards, 23 riddles. By category: logic 26, arabic 24, programming 19, science 14, personal 13, general 12, language 12, finance 10, career 8, family 8, geography 8, health 6, history 6, tech 4.

## Where the gap is worst

| Category | Practice items | Already explained | Discovery items now |
|---|---:|---:|---:|
| language | 12 | 0 | **0** |
| logic | 26 | 0 | **0** |
| geography | 8 | 0 | 4 |
| career | 8 | 0 | 9 |
| tech | 4 | 1 | 5 |
| health | 6 | 2 | 6 |
| finance | 10 | 7 | 8 |
| general | 12 | 3 | 10 |
| history | 6 | 1 | 10 |
| science | 14 | 2 | 14 |
| family | 8 | 1 | 15 |
| personal | 13 | 2 | 15 |
| arabic | 24 | 16 | 16 |
| programming | 19 | 8 | 39 |

**Language and logic have no discovery content at all**, which is the rule working: language is six quizzes and six flashcards of English usage, and logic is twenty riddles plus six quizzes. A riddle is reasoning play, so it belongs in games and challenge, not in discovery; language needs explainers before it can be discovered. Both now show the honest empty state with the way into Learn and review, instead of widening his interests.

**Suggested order for the explainers**, by how empty the topic is: language, geography, career, tech, health. Arabic already explains 16 of its 24 practice items; the remaining eight come after language.

## The three drafts in this PR

Chosen from the uncovered items whose own note carries enough to write from, in the emptiest useful topics:

| Draft | Adapts | Source it keeps |
|---|---|---|
| `qf-affect-effect` | `lang-affect-effect` | Cambridge Dictionary: affect; effect |
| `qf-planning-fallacy` | `car-planning-fallacy` | Buehler, Griffin & Ross (1994); Kahneman & Tversky (1979) |
| `qf-impostor-phenomenon` | `car-impostor` | Clance & Imes (1978); Bravata et al. (2020) |

Each draft has a direct, non-question title, one main idea, a short explanation, one concrete example and one optional takeaway, with the practice item in `relatedItems` and a shared knowledge key so the pair never appears twice in one set. They are drafts: a human reader decides whether they publish.

## The full list

| id | Category | Type | Title | Outcome | Why |
|---|---|---|---|---|---|
| `ar-card-irab-muallimun` | arabic | flashcard | أعرب: «المعلمونَ حاضرونَ» | preserve | explained by fact:ar-nahw-mubtada-khabar |
| `ar-card-irab-talibani` | arabic | flashcard | أعرب: «نجحَ الطالبانِ» | adapt | no explainer yet; needs an author, the item only states the answer |
| `ar-card-jawn-addad` | arabic | flashcard | «الجَوْن»: كلمة تعني الشيء وضدّه | adapt | no explainer yet; its own note is enough to draft one |
| `ar-card-mujarrad-mazeed` | arabic | flashcard | الفعل المجرد والفعل المزيد | adapt | no explainer yet; needs an author, the item only states the answer |
| `ar-card-mukrim-mukram` | arabic | flashcard | مُكرِم ومُكرَم: حركة تغيّر المعنى | preserve | explained by fact:ar-sarf-active-passive-participle |
| `ar-card-safar-origin` | arabic | flashcard | لماذا سُمّي السفر سفرًا؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `ar-nahw-mafool-check` | arabic | quiz | ما إعراب «القصةَ» في جملة فعلية؟ | preserve | explained by fact:ar-nahw-fail-mafool |
| `ar-nahw-word-kinds-check` | arabic | quiz | أيّ هذه الكلمات حرف؟ | adapt | no explainer yet; its own note is enough to draft one |
| `ar-quiz-adad-khams` | arabic | quiz | كم طالبة في الصف؟ العدد من ثلاثة إلى عشرة | preserve | explained by article:ar-nahw-adad |
| `ar-quiz-alif-layyina` | arabic | quiz | الألف في آخر الفعل: قائمة أم مقصورة؟ | adapt | no explainer yet; its own note is enough to draft one |
| `ar-quiz-five-verbs` | arabic | quiz | جملة واحدة سليمة: اختبار الأفعال الخمسة | preserve | explained by fact:ar-nahw-five-verbs |
| `ar-quiz-hamza-wasl-word` | arabic | quiz | أيّ كلمة تبدأ بهمزة وصل؟ | preserve | explained by fact:ar-mistake-hamza-wasl |
| `ar-quiz-inna-ism` | arabic | quiz | اسم «لعلّ» وخبرها | preserve | explained by fact:ar-nahw-inna-sisters |
| `ar-quiz-kana-khabar` | arabic | quiz | إعراب ما بعد «كان» في جملة قصيرة | preserve | explained by fact:ar-nahw-kana-sisters |
| `ar-quiz-mamnu-word` | arabic | quiz | اكتشف الكلمة الممنوعة من الصرف | preserve | explained by fact:ar-nahw-mamnu-sarf |
| `ar-quiz-mizan-istikhraj` | arabic | quiz | ما وزن كلمة «استخراج»؟ | preserve | explained by fact:ar-sarf-mizan |
| `ar-quiz-mustakhdam` | arabic | quiz | «مُستخدَم» بفتح الدال: ما نوعها؟ | preserve | explained by fact:ar-sarf-active-passive-participle |
| `ar-quiz-zarf-sabahan` | arabic | quiz | إعراب «صباحًا» في «سافرَ أبي صباحًا» | adapt | no explainer yet; its own note is enough to draft one |
| `ar-nahw-khabar-check` | arabic | truefalse | صواب أم خطأ: أين الخبر في الجملة؟ | preserve | explained by fact:ar-nahw-mubtada-khabar |
| `ar-nahw-word-order-check` | arabic | truefalse | هل يتأخر الفاعل عن المفعول به؟ | preserve | explained by fact:ar-nahw-fail-mafool |
| `ar-tf-la-siyyama` | arabic | truefalse | «ولا سيّما» أم «سيّما» وحدها؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `ar-tf-laysa-family` | arabic | truefalse | «ليس» من أي عائلة؟ | preserve | explained by fact:ar-nahw-kana-sisters |
| `ar-tf-mamnu-al` | arabic | truefalse | الممنوع من الصرف حين تدخله «أل» | preserve | explained by fact:ar-nahw-mamnu-sarf |
| `ar-tf-ta-in-verbs` | arabic | truefalse | التاء في آخر الفعل الماضي | preserve | explained by fact:ar-mistake-ta-marbuta |
| `car-impostor` | career | flashcard | بطاقة: ما «ظاهرة المحتال»؟ | adapt | no explainer yet; its own note is enough to draft one |
| `car-pomodoro` | career | flashcard | بطاقة: ما تقنية «بومودورو»؟ | adapt | no explainer yet; its own note is enough to draft one |
| `car-batna` | career | quiz | ما «بديلك الأفضل» قبل أي تفاوض؟ | adapt | no explainer yet; its own note is enough to draft one |
| `car-peter-principle` | career | quiz | لماذا يتعثر أحيانًا أفضل الموظفين بعد الترقية؟ | adapt | no explainer yet; its own note is enough to draft one |
| `car-planning-fallacy` | career | quiz | كم ستستغرق فعلًا؟ | adapt | no explainer yet; its own note is enough to draft one |
| `car-10000-hours` | career | truefalse | قاعدة العشرة آلاف ساعة | adapt | no explainer yet; its own note is enough to draft one |
| `car-70-20-10` | career | truefalse | قاعدة 70-20-10 في التعلم | adapt | no explainer yet; its own note is enough to draft one |
| `car-burnout` | career | truefalse | هل الاحتراق الوظيفي مرض في تصنيف منظمة الصحة العالمية؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-child-sleep` | family | flashcard | بطاقة: كم ساعة نوم يحتاج طفلك؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-repair-attempts` | family | flashcard | بطاقة: ما «محاولة الإصلاح» في الخلاف؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-active-constructive` | family | quiz | كيف ترد على خبر سعيد؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-contempt-quiz` | family | quiz | أي نمط في الخلاف هو الأخطر على العلاقة؟ | preserve | explained by fact:fam-four-horsemen |
| `fam-gratitude-letter` | family | quiz | رسالة شكر لشخص لم تشكره كما يستحق | adapt | no explainer yet; its own note is enough to draft one |
| `fam-praise-effort` | family | quiz | «شاطر» أم «تعبت فيها»؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-screen-under-5` | family | quiz | كم ساعة شاشة لطفل في الثالثة؟ | adapt | no explainer yet; its own note is enough to draft one |
| `fam-five-to-one` | family | truefalse | هل الأزواج المستقرون لا يتجادلون؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `fin-diversification` | finance | flashcard | التنويع: لا تضع البيض كله في سلة واحدة | adapt | no explainer yet; needs an author, the item only states the answer |
| `fin-zero-based` | finance | flashcard | الميزانية الصفرية | preserve | explained by article:fin-budget-basics |
| `fin-unit-price` | finance | puzzle | أي العبوتين أرخص فعلًا؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `fin-budget-quiz` | finance | quiz | احسبها بقاعدة 50/30/20 | preserve | explained by article:fin-budget-basics |
| `fin-emergency-quiz` | finance | quiz | متى تستخدم صندوق الطوارئ؟ | preserve | explained by fact:fin-emergency-fund |
| `fin-inflation-quiz` | finance | quiz | متى تتضاعف الأسعار؟ قاعدة 70 | preserve | explained by article:fin-inflation |
| `fin-scam-quiz` | finance | quiz | رسالة تطلب رمز التحقق: ماذا تفعل؟ | preserve | explained by fact:fin-phishing |
| `fin-installment-tf` | finance | truefalse | القسط الصغير يعني شراء أرخص؟ | preserve | explained by fact:fin-debt-cost |
| `fin-needs-wants-tf` | finance | truefalse | هل كل ما نشتريه بانتظام حاجة؟ | preserve | explained by fact:fin-needs-wants |
| `fin-ponzi-tf` | finance | truefalse | عائد كبير مضمون بلا مخاطرة؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `gen-algorithm-name` | general | flashcard | من أين جاءت كلمة algorithm؟ | preserve | explained by article:ar-words-travelled |
| `gen-googol` | general | flashcard | الغوغول: رقم سمّاه طفل | adapt | no explainer yet; needs an author, the item only states the answer |
| `gen-pencil-lead` | general | flashcard | هل في قلم الرصاص رصاص؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `gen-leap-year` | general | puzzle | لغز السنوات الكبيسة | adapt | no explainer yet; needs an author, the item only states the answer |
| `gen-fastest-animal` | general | quiz | أسرع حيوان على الإطلاق | adapt | no explainer yet; its own note is enough to draft one |
| `gen-flamingo-pink` | general | quiz | من أين يأتي لون طائر الفلامنغو الوردي؟ | adapt | no explainer yet; its own note is enough to draft one |
| `gen-liber-abaci` | general | quiz | الكتاب الذي نشر الأرقام الهندية العربية في أوروبا | preserve | explained by fact:hist-zero-numerals |
| `gen-longitude-hour` | general | quiz | كم درجة طول تقابل الساعة الواحدة؟ | preserve | explained by article:gen-time-zones |
| `gen-microwave` | general | quiz | اختراع الميكروويف بالمصادفة | adapt | no explainer yet; its own note is enough to draft one |
| `gen-camel-hump` | general | truefalse | ماذا يخزن الجمل في سنامه؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `gen-most-time-zones` | general | truefalse | أي دولة تمتد على أكبر عدد من المناطق الزمنية؟ | adapt | no explainer yet; its own note is enough to draft one |
| `gen-octopus-hearts` | general | truefalse | كم قلبًا للأخطبوط؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `geo-card-egypt` | geography | flashcard | مصر في سطور جغرافية | adapt | no explainer yet; its own note is enough to draft one |
| `geo-card-gulf-stream` | geography | flashcard | تيار الخليج ودفء أوروبا | adapt | no explainer yet; its own note is enough to draft one |
| `geo-card-koppen` | geography | flashcard | مناطق المناخ الخمس الكبرى | adapt | no explainer yet; needs an author, the item only states the answer |
| `geo-quiz-australia-capital` | geography | quiz | عاصمة أستراليا: سؤال يخدع كثيرين | adapt | no explainer yet; its own note is enough to draft one |
| `geo-quiz-morocco-capital` | geography | quiz | عاصمة المملكة المغربية | adapt | no explainer yet; its own note is enough to draft one |
| `geo-quiz-pacific` | geography | quiz | أكبر محيطات الأرض | adapt | no explainer yet; its own note is enough to draft one |
| `geo-quiz-qattara` | geography | quiz | أخفض نقطة في مصر | adapt | no explainer yet; its own note is enough to draft one |
| `geo-tf-ocean-water` | geography | truefalse | كم من ماء الأرض في المحيطات؟ | adapt | no explainer yet; its own note is enough to draft one |
| `health-card-dehydration` | health | flashcard | علامات الجفاف الشائعة | adapt | no explainer yet; needs an author, the item only states the answer |
| `health-quiz-handwash-time` | health | quiz | كم ثانية تفرك يديك بالصابون؟ | preserve | explained by fact:health-handwashing |
| `health-quiz-vitamin-d` | health | quiz | من أين يأتي معظم فيتامين د؟ | adapt | no explainer yet; its own note is enough to draft one |
| `health-tf-cold-weather` | health | truefalse | هل البرد وحده يسبب الزكام؟ | adapt | no explainer yet; its own note is enough to draft one |
| `health-tf-dim-light` | health | truefalse | هل تتلف القراءة في الضوء الخافت عينيك؟ | adapt | no explainer yet; its own note is enough to draft one |
| `health-tf-short-walks` | health | truefalse | هل للمشي القصير فائدة؟ | preserve | explained by fact:health-activity-150 |
| `hist-card-algebra` | history | flashcard | الخوارزمي وكلمة «الجبر» | preserve | explained by article:ar-words-travelled, fact:gen-arabic-loanwords |
| `hist-quiz-ada-lovelace` | history | quiz | من كتبت أول برنامج حاسوبي منشور؟ | adapt | no explainer yet; its own note is enough to draft one |
| `hist-quiz-ibn-sina` | history | quiz | الكتاب الطبي الأشهر لابن سينا | adapt | no explainer yet; its own note is enough to draft one |
| `hist-quiz-rosetta` | history | quiz | حجر رشيد ومفتاح الهيروغليفية | adapt | no explainer yet; its own note is enough to draft one |
| `hist-tf-flat-earth` | history | truefalse | هل ظن علماء العصور الوسطى أن الأرض مسطحة؟ | adapt | no explainer yet; its own note is enough to draft one |
| `hist-tf-pyramid-builders` | history | truefalse | من بنى الأهرامات حقًا؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-carton-cartoon` | language | flashcard | cartoon ليست «الكرتونة» | adapt | no explainer yet; needs an author, the item only states the answer |
| `lang-fewer-less` | language | flashcard | fewer أم less؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-give-up` | language | flashcard | give up: يستسلم أو يُقلع عن عادة | adapt | no explainer yet; needs an author, the item only states the answer |
| `lang-put-off` | language | flashcard | put off: لا تؤجّل عمل اليوم | adapt | no explainer yet; needs an author, the item only states the answer |
| `lang-salon-living-room` | language | flashcard | «الصالون» في البيت بالإنجليزية | adapt | no explainer yet; its own note is enough to draft one |
| `lang-sympathetic` | language | flashcard | sympathetic لا تعني «سمباتيك» | adapt | no explainer yet; its own note is enough to draft one |
| `lang-affect-effect` | language | quiz | affect أم effect؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-borrow-lend` | language | quiz | borrow أم lend؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-look-after` | language | quiz | look after أم look for؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-lose-loose` | language | quiz | lose أم loose؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-morale-moral` | language | quiz | morale أم moral؟ | adapt | no explainer yet; its own note is enough to draft one |
| `lang-run-out-of` | language | quiz | حين ينفد الحليب: run out of | adapt | no explainer yet; its own note is enough to draft one |
| `logic-clock-quarter-past-three` | logic | puzzle | الزاوية بين العقربين عند الثالثة والربع | adapt | no explainer yet; its own note is enough to draft one |
| `logic-day-before-yesterday` | logic | puzzle | إذا كان بعد غدٍ الجمعة | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-father-son-ages` | logic | puzzle | عمر الأب ثلاثة أضعاف عمر ابنه | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-five-machines` | logic | puzzle | خمس آلات وخمس قطع وخمس دقائق | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-handshakes` | logic | puzzle | كم مصافحة بين عشرة أشخاص؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-mislabeled-boxes` | logic | puzzle | ثلاثة صناديق وبطاقات كلها خاطئة | adapt | no explainer yet; its own note is enough to draft one |
| `logic-nine-coins-scale` | logic | puzzle | القطعة الثقيلة بين تسع قطع | adapt | no explainer yet; its own note is enough to draft one |
| `logic-pen-eraser-price` | logic | puzzle | ثمن الممحاة: الجواب السريع خاطئ | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-remainder-301` | logic | puzzle | عدد يترك الباقي 1 ويقبل القسمة على 7 | adapt | no explainer yet; its own note is enough to draft one |
| `logic-riddle-comb` | logic | puzzle | له أسنان ولا يعضّ | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-riddle-hole` | logic | puzzle | شيء يكبر كلما أخذتَ منه | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-river-crossing` | logic | puzzle | المزارع والذئب والماعز والملفوف | adapt | no explainer yet; its own note is enough to draft one |
| `logic-seq-double-plus-two` | logic | puzzle | متتالية تتضاعف ثم تزيد: 2، 6، 14، 30 | adapt | no explainer yet; its own note is enough to draft one |
| `logic-seq-fibonacci` | logic | puzzle | ما العدد التالي بعد 13؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-seq-growing-gaps` | logic | puzzle | فجوات تكبر: 3، 5، 9، 15، 23 | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-three-switches` | logic | puzzle | ثلاثة مفاتيح ومصباح خلف الباب | adapt | no explainer yet; its own note is enough to draft one |
| `logic-truth-teller-liar` | logic | puzzle | جزيرة الصادقين والكاذبين | adapt | no explainer yet; its own note is enough to draft one |
| `logic-water-jugs` | logic | puzzle | أربعة لترات بإناءين من 5 و3 | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-word-palindrome-door` | logic | puzzle | كلمة تُقرأ من الجهتين وتفتحها كل يوم | adapt | no explainer yet; its own note is enough to draft one |
| `logic-word-sky-water` | logic | puzzle | احذف أول حرف فتشربها | adapt | no explainer yet; needs an author, the item only states the answer |
| `logic-odd-number-out` | logic | quiz | العدد الغريب بين خمسة أعداد فردية | adapt | no explainer yet; its own note is enough to draft one |
| `logic-pills-half-hour` | logic | quiz | ثلاث حبات كل نصف ساعة | adapt | no explainer yet; its own note is enough to draft one |
| `logic-race-second-place` | logic | quiz | تجاوزتَ صاحب المركز الثاني | adapt | no explainer yet; its own note is enough to draft one |
| `logic-sum-one-to-hundred` | logic | quiz | مجموع الأعداد من 1 إلى 100 | adapt | no explainer yet; its own note is enough to draft one |
| `logic-syllogism-cats` | logic | quiz | هل يلزم أن بعض القطط سريعة؟ | adapt | no explainer yet; its own note is enough to draft one |
| `logic-up-down-ten-percent` | logic | quiz | زيادة 10% ثم خصم 10% | adapt | no explainer yet; its own note is enough to draft one |
| `pers-feynman-technique` | personal | flashcard | تقنية فاينمان | adapt | no explainer yet; its own note is enough to draft one |
| `pers-implementation-intention` | personal | flashcard | النية التنفيذية: خطة «متى وأين» | adapt | no explainer yet; needs an author, the item only states the answer |
| `pers-stopping-cues` | personal | flashcard | إشارات التوقف | preserve | explained by article:pers-infinite-feed |
| `pers-eisenhower` | personal | puzzle | رتّب مهامك في مصفوفة أيزنهاور | adapt | no explainer yet; its own note is enough to draft one |
| `pers-attention-residue` | personal | quiz | ما «بقايا الانتباه»؟ | adapt | no explainer yet; its own note is enough to draft one |
| `pers-expressive-writing` | personal | quiz | ربع ساعة من الكتابة عن مشاعرك | adapt | no explainer yet; its own note is enough to draft one |
| `pers-interruption-stress` | personal | quiz | ماذا وجدت غلوريا مارك عن المقاطعات؟ | adapt | no explainer yet; its own note is enough to draft one |
| `pers-study-methods` | personal | quiz | أي طرق المذاكرة نالت أعلى تقييم؟ | adapt | no explainer yet; its own note is enough to draft one |
| `pers-two-minute-rule` | personal | quiz | قاعدة الدقيقتين عند ديفيد ألن | adapt | no explainer yet; its own note is enough to draft one |
| `pers-variable-rewards` | personal | quiz | أي نوع من المكافآت يجعل السلوك أكثر عنادًا؟ | preserve | explained by article:pers-infinite-feed |
| `pers-habit-21-days` | personal | truefalse | هل تحتاج العادة إلى 21 يومًا بالضبط؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `pers-retrieval-practice` | personal | truefalse | إعادة القراءة أم اختبار النفس؟ | adapt | no explainer yet; its own note is enough to draft one |
| `pers-walking-ideas` | personal | truefalse | المشي يولّد أفكارًا؟ | adapt | no explainer yet; its own note is enough to draft one |
| `prog-fc-big-o-classes` | programming | flashcard | بطاقة: رتب التعقيد مع أمثلة | adapt | no explainer yet; needs an author, the item only states the answer |
| `prog-fc-bit-shifts` | programming | flashcard | بطاقة: الإزاحة إلى اليسار واليمين | adapt | no explainer yet; its own note is enough to draft one |
| `prog-fc-code-review` | programming | flashcard | بطاقة: ماذا تفحص في مراجعة الشيفرة؟ | adapt | no explainer yet; its own note is enough to draft one |
| `prog-fc-git-terms` | programming | flashcard | بطاقة: commit وbranch وmerge | adapt | no explainer yet; needs an author, the item only states the answer |
| `prog-fc-mmio-register` | programming | flashcard | بطاقة: السجلات المعيّنة في الذاكرة | preserve | explained by article:prog-emb-volatile-isr |
| `prog-algo-binary-search-steps` | programming | quiz | كم خطوة يحتاج البحث الثنائي في مليون عنصر؟ | preserve | explained by article:prog-algo-big-o |
| `prog-algo-sort-idea` | programming | quiz | خوارزمية ترتيب لا تسوء في أسوأ الحالات | adapt | no explainer yet; its own note is enough to draft one |
| `prog-c-signed-overflow` | programming | quiz | INT_MAX + 1 حسب معيار C | preserve | explained by article:prog-c-ub |
| `prog-ds-array-vs-list` | programming | quiz | مصفوفة أم قائمة مترابطة للوصول بالفهرس؟ | preserve | explained by fact:prog-ds-array, fact:prog-ds-linked-list |
| `prog-ds-queue-pick` | programming | quiz | بنية بيانات لأوامر الطابعة | preserve | explained by fact:prog-ds-stack-queue |
| `prog-emb-volatile-quiz` | programming | quiz | حلقة انتظار لا تنتهي بعد تفعيل التحسين | preserve | explained by article:prog-emb-volatile-isr |
| `prog-ptr-local-return` | programming | quiz | إرجاع عنوان متغير محلي | adapt | no explainer yet; its own note is enough to draft one |
| `prog-se-naming` | programming | quiz | أي اسم متغير أوضح؟ | adapt | no explainer yet; its own note is enough to draft one |
| `prog-se-small-commits` | programming | quiz | لماذا الإيداعات الصغيرة أفضل؟ | adapt | no explainer yet; its own note is enough to draft one |
| `prog-c-array-assign-tf` | programming | truefalse | نسخ مصفوفة بعامل الإسناد | adapt | no explainer yet; needs an author, the item only states the answer |
| `prog-c-int-size-tf` | programming | truefalse | هل حجم int أربعة بايتات دائمًا؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `prog-ds-bst-worst-tf` | programming | truefalse | هل البحث في شجرة البحث الثنائية O(log n) دائمًا؟ | preserve | explained by fact:prog-ds-binary-tree |
| `prog-mem-free-null-tf` | programming | truefalse | تحرير مؤشر قيمته NULL | preserve | explained by article:prog-mem-stack-heap |
| `prog-se-testing-tf` | programming | truefalse | هل نجاح الاختبارات يعني غياب الأخطاء؟ | adapt | no explainer yet; needs an author, the item only states the answer |
| `sci-card-light-speed` | science | flashcard | سرعة الضوء بالأرقام | adapt | no explainer yet; its own note is enough to draft one |
| `sci-card-mitochondria` | science | flashcard | الميتوكوندريا: محطات الطاقة في الخلية | adapt | no explainer yet; its own note is enough to draft one |
| `sci-card-newton-third` | science | flashcard | قانون نيوتن الثالث | adapt | no explainer yet; its own note is enough to draft one |
| `sci-card-photosynthesis` | science | flashcard | معادلة البناء الضوئي | adapt | no explainer yet; its own note is enough to draft one |
| `sci-boiling-altitude` | science | quiz | درجة غليان الماء على قمة الجبل | adapt | no explainer yet; its own note is enough to draft one |
| `sci-ph-neutral` | science | quiz | ما الرقم الهيدروجيني للماء النقي؟ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-red-blood-cells` | science | quiz | من يحمل الأكسجين في الدم؟ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-solar-nearest-planet` | science | quiz | أي الكواكب أقرب إلى الشمس؟ | preserve | explained by article:sci-solar-system-tour |
| `sci-solar-sunlight-time` | science | quiz | كم يستغرق ضوء الشمس ليصلنا؟ | preserve | explained by article:sci-solar-system-tour |
| `sci-sound-space` | science | quiz | هل ينتقل الصوت في الفضاء؟ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-solar-hottest-planet-tf` | science | truefalse | هل عطارد أسخن الكواكب؟ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-tf-brain-10` | science | truefalse | خرافة العشرة بالمئة من الدماغ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-tf-great-wall` | science | truefalse | سور الصين من القمر؟ | adapt | no explainer yet; its own note is enough to draft one |
| `sci-tf-lightning-twice` | science | truefalse | هل يضرب البرق المكان نفسه مرتين؟ | adapt | no explainer yet; its own note is enough to draft one |
| `tech-fc-dns-records` | tech | flashcard | بطاقة: أنواع سجلات DNS | adapt | no explainer yet; needs an author, the item only states the answer |
| `tech-2fa` | tech | quiz | ما الذي يُعد عاملاً ثانيًا في التحقق بخطوتين؟ | adapt | no explainer yet; its own note is enough to draft one |
| `tech-https-visible` | tech | quiz | ماذا يرى مشغّل الشبكة رغم HTTPS؟ | preserve | explained by fact:tech-https |
| `tech-https-padlock-tf` | tech | truefalse | هل القفل في المتصفح يعني أن الموقع موثوق؟ | adapt | no explainer yet; its own note is enough to draft one |
