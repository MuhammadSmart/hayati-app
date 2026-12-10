// Editorial data for the generated logic puzzles: the words, names and groups the families draw on.
// Nothing here is a puzzle: a puzzle is one instance a family builds from this data, and the answer is computed
// from the instance, never read out of this file. Every table is checked for shape by generate.mjs.

/* people: [arabic, english]. Used by the deduction families, so a name is never half-translated. */
export const NAMES = [
  ["أحمد", "Ahmad"], ["سامي", "Sami"], ["علي", "Ali"], ["منى", "Mona"], ["هدى", "Huda"], ["خالد", "Khaled"],
  ["نور", "Nour"], ["يوسف", "Yousef"], ["ليلى", "Layla"], ["عمر", "Omar"], ["سلمى", "Salma"], ["كريم", "Karim"],
  ["مريم", "Maryam"], ["طارق", "Tarek"], ["هاني", "Hany"], ["رنا", "Rana"], ["فاطمة", "Fatma"], ["زياد", "Ziad"]
];

/* groups for the odd-one-out family: every word in one group belongs to the same kind of thing, and the groups are
   far enough apart that a person names the odd one without hesitating. */
export const GROUPS = {
  fruit:      { ar: "الفاكهة", en: "fruit", words: ["تفاح", "موز", "برتقال", "عنب", "مانجو", "فراولة", "بطيخ", "خوخ"] },
  vegetable:  { ar: "الخضار", en: "vegetable", words: ["جزر", "بطاطس", "طماطم", "خيار", "بصل", "باذنجان", "فلفل", "كرنب"] },
  mammal:     { ar: "الحيوانات الثديية", en: "mammal", words: ["قطة", "كلب", "حصان", "بقرة", "أرنب", "خروف", "جمل", "فيل"] },
  bird:       { ar: "الطيور", en: "bird", words: ["عصفور", "حمامة", "دجاجة", "بطة", "نسر", "بومة", "غراب", "ببغاء"] },
  tool:       { ar: "أدوات العمل", en: "tool", words: ["مطرقة", "منشار", "مفك", "كماشة", "مثقاب", "مفتاح ربط"] },
  stationery: { ar: "أدوات الكتابة", en: "stationery", words: ["قلم", "ممحاة", "مسطرة", "دفتر", "مقص", "قلم رصاص"] },
  vehicle:    { ar: "وسائل النقل", en: "vehicle", words: ["سيارة", "حافلة", "قطار", "دراجة", "طائرة", "شاحنة"] },
  kitchen:    { ar: "أدوات المطبخ", en: "kitchenware", words: ["ملعقة", "شوكة", "سكين", "طبق", "كوب", "قدر"] },
  clothes:    { ar: "الملابس", en: "clothing", words: ["قميص", "بنطال", "جاكيت", "جورب", "قبعة", "حذاء"] },
  furniture:  { ar: "الأثاث", en: "furniture", words: ["كرسي", "طاولة", "سرير", "خزانة", "أريكة"] },
  drink:      { ar: "المشروبات", en: "drink", words: ["شاي", "قهوة", "عصير", "حليب", "ماء"] },
  body:       { ar: "أعضاء الجسم", en: "body part", words: ["يد", "قدم", "عين", "أنف", "أذن", "رأس"] }
};

/* relations for the verbal-analogy family: [first, second] pairs that share one relation, so a stem drawn from one
   pair has exactly one partner in the same relation. Distractors come from other relations only. */
export const RELATIONS = {
  wornOn: { ar: "يُلبَس على", en: "is worn on", pairs: [["قفاز", "يد"], ["حذاء", "قدم"], ["قبعة", "رأس"], ["نظارة", "عين"], ["خاتم", "إصبع"]] },
  toolFor: { ar: "يُستخدَم في", en: "is used for", pairs: [["مقص", "قص"], ["قلم", "كتابة"], ["منشار", "نشر"], ["مطرقة", "طرق"], ["فرشاة", "رسم"]] },
  youngOf: { ar: "صغير", en: "is the young of", pairs: [["جرو", "كلب"], ["عجل", "بقرة"], ["حمل", "خروف"], ["مهر", "حصان"], ["جحش", "حمار"]] },
  placeOf: { ar: "يعمل في", en: "works in", pairs: [["طبيب", "مستشفى"], ["معلم", "مدرسة"], ["طاهٍ", "مطبخ"], ["طيار", "طائرة"], ["مزارع", "حقل"]] },
  holds:   { ar: "يُحفَظ فيه", en: "holds", pairs: [["ماء", "زجاجة"], ["شاي", "إبريق"], ["سكر", "علبة"], ["زيت", "قارورة"]] },
  partOf:  { ar: "جزء من", en: "is part of", pairs: [["إصبع", "يد"], ["صفحة", "كتاب"], ["غصن", "شجرة"], ["عجلة", "سيارة"], ["حرف", "كلمة"]] },
  femaleOf: { ar: "ذكر وأنثى", en: "male and female", pairs: [["ديك", "دجاجة"], ["ثور", "بقرة"], ["حصان", "فرس"], ["أسد", "لبؤة"]] }
};

/* Arabic words with the facts the word families ask about. Every plural and antonym here is standard فصحى. */
export const PLURALS = [
  ["كتاب", "كتب"], ["قلم", "أقلام"], ["بيت", "بيوت"], ["ولد", "أولاد"], ["مدينة", "مدن"], ["طالب", "طلاب"],
  ["باب", "أبواب"], ["شجرة", "أشجار"], ["كلمة", "كلمات"], ["رجل", "رجال"], ["طريق", "طرق"], ["نافذة", "نوافذ"],
  ["مفتاح", "مفاتيح"], ["سوق", "أسواق"], ["بحر", "بحار"], ["جبل", "جبال"], ["نهر", "أنهار"], ["يوم", "أيام"],
  ["شهر", "شهور"], ["صديق", "أصدقاء"], ["سفينة", "سفن"], ["فكرة", "أفكار"], ["سؤال", "أسئلة"], ["جواب", "أجوبة"]
];
/* a plural's distractors are other words' plurals: each is a real plural, just not of this word */
export const ANTONYMS = [
  ["كبير", "صغير"], ["طويل", "قصير"], ["سريع", "بطيء"], ["حار", "بارد"], ["نهار", "ليل"], ["قوي", "ضعيف"],
  ["جديد", "قديم"], ["قريب", "بعيد"], ["سهل", "صعب"], ["فرح", "حزن"], ["نظيف", "متسخ"], ["ثقيل", "خفيف"],
  ["غني", "فقير"], ["أول", "آخر"], ["أعلى", "أسفل"], ["واسع", "ضيق"]
];
/* words used for letter work: no hamza, no shadda, no taa marbuta, so counting the written letters has one answer */
export const LETTER_WORDS = ["كتاب", "قلم", "بيت", "طريق", "مفتاح", "بحر", "جبل", "نهر", "يوم", "شهر", "صديق", "سوق", "باب", "سلم", "قمر", "شمس", "نجم", "غيم", "ريش", "حبل", "زهر", "عسل", "قش"];

/* Arabic alphabet in the standard order (alif without hamza) and the abjad order, for the letter sequences */
export const HIJAI = ["ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي"];
export const ABJAD = ["ا", "ب", "ج", "د", "ه", "و", "ز", "ح", "ط", "ي", "ك", "ل", "م", "ن", "س", "ع", "ف", "ص", "ق", "ر", "ش", "ت", "ث", "خ", "ذ", "ض", "ظ", "غ"];

/* the four compass points, for the direction family: [arabic, english, dx, dy] with north = +y */
export const DIRECTIONS = [
  ["شمال", "north", 0, 1], ["جنوب", "south", 0, -1], ["شرق", "east", 1, 0], ["غرب", "west", -1, 0]
];
