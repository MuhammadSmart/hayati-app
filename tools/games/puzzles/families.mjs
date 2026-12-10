// The puzzle families. Each family builds one instance from a seeded random source and returns it with the answer it
// computed itself: nothing in this file types an answer by hand. generate.mjs collects instances, drops duplicates and
// writes the pack; solve.mjs re-solves the written pack from the premises alone and fails the build on any disagreement.
import { NAMES, GROUPS, RELATIONS, PLURALS, ANTONYMS, LETTER_WORDS, HIJAI, ABJAD, DIRECTIONS } from "./lexicon.mjs";

/* ---------- small helpers ---------- */
export const tierOf = d => (d <= 3 ? 1 : d <= 5 ? 2 : 3);
const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const shuffle = (rng, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (rng, arr, n) => shuffle(rng, arr).slice(0, n);
const ar = s => [s[0], s[1]];
const isPair = o => Array.isArray(o);
const text = o => (isPair(o) ? o[1] : String(o));
/* the correct option plus distractors, placed at a random position; every option must be distinct text */
function options(rng, correct, distractors, count = 4){
  const seen = new Set([text(correct)]), pool = [];
  for (const d of distractors){ const t = text(d); if (!seen.has(t)){ seen.add(t); pool.push(d); } }
  if (pool.length < count - 1) throw new Error("not enough distinct distractors");
  const opts = shuffle(rng, [correct, ...pool.slice(0, count - 1)]);
  return { o: opts, a: opts.findIndex(x => text(x) === text(correct)) };
}
/* distinct numbers near the right answer: never the answer, never each other */
function numberDistractors(rng, answer, spread, count = 3){
  const out = [], seen = new Set([String(answer)]);
  for (let tries = 0; tries < 120 && out.length < count; tries++){
    const d = answer + pick(rng, [-1, 1]) * int(rng, 1, spread);
    if (d <= 0 && answer > 0) continue;
    if (seen.has(String(d))) continue;
    seen.add(String(d)); out.push(String(d));
  }
  return out;
}
export function permutations(n){ const out = []; const go = (cur, rest) => { if (!rest.length){ out.push(cur); return; } rest.forEach((x, i) => go(cur.concat([x]), rest.slice(0, i).concat(rest.slice(i + 1)))); }; go([], Array.from({ length: n }, (_, i) => i)); return out; }
function factorial(n){ let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; }
function isPrime(n){ if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }
/* Arabic agreement: a name decides the verb, and a count decides the noun. Both are part of writing Arabic that reads
   like Arabic, not a template with a hole in it. */
const FEMININE = new Set(["منى", "هدى", "نور", "ليلى", "سلمى", "مريم", "رنا", "فاطمة"]);
const isF = name => FEMININE.has(name);
const V = (name, m, f) => (isF(name) ? f : m);
function countAr(n, one, two, many, eleven){ if (n === 1) return one; if (n === 2) return two; if (n >= 11 && eleven) return `${n} ${eleven}`; return `${n} ${many}`; }
const arList = arr => (arr.length < 2 ? arr.join("") : arr.slice(0, -1).join("، ") + " و" + arr[arr.length - 1]);
const quoted = arr => arList(arr.map(x => `«${x}»`));
const withThe = w => w.split(" ").map(x => "ال" + x).join(" ");

/* =====================================================================================
   1. seq: numeric sequences. The rule is the premise; the next term is computed from it.
   ===================================================================================== */
const SEQ_RULES = {
  arith:  { d: 2, make: rng => { const a = int(rng, 1, 9), k = int(rng, 2, 9); return { rule: { t: "arith", a, k }, terms: n => Array.from({ length: n }, (_, i) => a + i * k) }; } },
  geom:   { d: 4, make: rng => { const a = int(rng, 1, 4), r = int(rng, 2, 3); return { rule: { t: "geom", a, r }, terms: n => Array.from({ length: n }, (_, i) => a * r ** i) }; } },
  squares:{ d: 4, make: rng => { const from = int(rng, 1, 4); return { rule: { t: "squares", from }, terms: n => Array.from({ length: n }, (_, i) => (from + i) ** 2) }; } },
  cubes:  { d: 4, make: rng => { const from = int(rng, 1, 3); return { rule: { t: "cubes", from }, terms: n => Array.from({ length: n }, (_, i) => (from + i) ** 3) }; } },
  fib:    { d: 4, make: rng => { const a = int(rng, 1, 4), b = int(rng, 2, 5); return { rule: { t: "fib", a, b }, terms: n => { let x = a, y = b, out = []; for (let i = 0; i < n; i++){ out.push(x); [x, y] = [y, x + y]; } return out; } }; } },
  tri:    { d: 4, make: rng => { const from = int(rng, 1, 3); return { rule: { t: "tri", from }, terms: n => Array.from({ length: n }, (_, i) => (from + i) * (from + i + 1) / 2) }; } },
  pronic: { d: 4, make: rng => { const from = int(rng, 1, 3); return { rule: { t: "pronic", from }, terms: n => Array.from({ length: n }, (_, i) => (from + i) * (from + i + 1)) }; } },
  primes: { d: 5, make: rng => { const skip = int(rng, 0, 2); return { rule: { t: "primes", skip }, terms: n => { const out = []; for (let x = 2; out.length < n + skip; x++) if (isPrime(x)) out.push(x); return out.slice(skip, skip + n); } }; } },
  diff:   { d: 5, make: rng => { const a = int(rng, 20, 60), k = int(rng, 1, 4), step = int(rng, 1, 3) * (rng() < 0.5 ? 1 : -1); return { rule: { t: "diff", a, k, step }, terms: n => { let x = a, d = k, out = []; for (let i = 0; i < n; i++){ out.push(x); x += d; d += step; } return out; } }; } },
  alt:    { d: 6, make: rng => { const a = int(rng, 1, 5), r = int(rng, 2, 3), k = int(rng, 1, 4); return { rule: { t: "alt", a, r, k }, terms: n => { let x = a, out = []; for (let i = 0; i < n; i++){ out.push(x); x = i % 2 ? x - k : x * r; } return out; } }; } },
  fact:   { d: 6, make: rng => { const from = int(rng, 1, 2); return { rule: { t: "fact", from }, terms: n => { const out = []; let f = 1; for (let i = 1; out.length < n + from - 1; i++){ f *= i; if (i >= from) out.push(f); } return out; } }; } },
  digitsq:{ d: 7, make: rng => { const a = int(rng, 11, 19); return { rule: { t: "digitsq", a }, terms: n => { let x = a, out = []; for (let i = 0; i < n; i++){ out.push(x); x = String(x).split("").reduce((acc, c) => acc + (+c) ** 2, 0); } return out; } }; } }
};
function seqTerms(rule, n){
  switch (rule.t){
    case "arith": return Array.from({ length: n }, (_, i) => rule.a + i * rule.k);
    case "geom": return Array.from({ length: n }, (_, i) => rule.a * rule.r ** i);
    case "squares": return Array.from({ length: n }, (_, i) => (rule.from + i) ** 2);
    case "cubes": return Array.from({ length: n }, (_, i) => (rule.from + i) ** 3);
    case "fib": { let x = rule.a, y = rule.b, out = []; for (let i = 0; i < n; i++){ out.push(x); [x, y] = [y, x + y]; } return out; }
    case "tri": return Array.from({ length: n }, (_, i) => (rule.from + i) * (rule.from + i + 1) / 2);
    case "pronic": return Array.from({ length: n }, (_, i) => (rule.from + i) * (rule.from + i + 1));
    case "primes": { const out = []; for (let x = 2; out.length < n + rule.skip; x++) if (isPrime(x)) out.push(x); return out.slice(rule.skip, rule.skip + n); }
    case "diff": { let x = rule.a, d = rule.k, out = []; for (let i = 0; i < n; i++){ out.push(x); x += d; d += rule.step; } return out; }
    case "alt": { let x = rule.a, out = []; for (let i = 0; i < n; i++){ out.push(x); x = i % 2 ? x - rule.k : x * rule.r; } return out; }
    case "fact": { const out = []; let f = 1; for (let i = 1; out.length < n + rule.from - 1; i++){ f *= i; if (i >= rule.from) out.push(f); } return out; }
    case "digitsq": { let x = rule.a, out = []; for (let i = 0; i < n; i++){ out.push(x); x = String(x).split("").reduce((acc, c) => acc + (+c) ** 2, 0); } return out; }
    default: return null;
  }
}
const SEQ_EXPLAIN = {
  arith: (r, next) => [`نزيد ${r.k} في كل خطوة، فيكون التالي ${next}.`, `Add ${r.k} each step, so the next term is ${next}.`],
  geom: (r, next) => [`كل حد ${r.r} أمثال الذي قبله، فيكون التالي ${next}.`, `Each term is ${r.r} times the one before, so the next is ${next}.`],
  squares: (r, next) => [`مربعات أعداد متتالية، فالتالي ${next}.`, `Consecutive square numbers, so the next is ${next}.`],
  cubes: (r, next) => [`مكعبات أعداد متتالية، فالتالي ${next}.`, `Consecutive cube numbers, so the next is ${next}.`],
  fib: (r, next) => [`كل حد مجموع الحدين قبله، فالتالي ${next}.`, `Each term is the sum of the two before it, so the next is ${next}.`],
  tri: (r, next) => [`الفرق بين كل حدين يزيد واحدًا كل مرة، فالتالي ${next}.`, `The gap grows by one each time, so the next is ${next}.`],
  pronic: (r, next) => [`كل حد حاصل ضرب عددين متتاليين، فالتالي ${next}.`, `Each term is the product of two consecutive numbers, so the next is ${next}.`],
  primes: (r, next) => [`أعداد أولية متتالية، فالتالي ${next}.`, `Consecutive prime numbers, so the next is ${next}.`],
  diff: (r, next) => [`مقدار الزيادة نفسه يتغير بـ${Math.abs(r.step)} في كل خطوة، فالتالي ${next}.`, `The step itself changes by ${Math.abs(r.step)} each time, so the next is ${next}.`],
  alt: (r, next) => [`نضرب في ${r.r} ثم نطرح ${r.k} بالتناوب، فالتالي ${next}.`, `Multiply by ${r.r}, then subtract ${r.k}, alternately: the next term is ${next}.`],
  fact: (r, next) => [`كل حد ناتج ضرب الأعداد من 1 إلى موضعه، فالتالي ${next}.`, `Each term multiplies the counting numbers up to its place, so the next is ${next}.`],
  digitsq: (r, next) => [`كل حد مجموع مربعات أرقام الحد الذي قبله، فالتالي ${next}.`, `Each term is the sum of the squares of the digits before it, so the next is ${next}.`]
};
const SEQ_NOTE = { arith: "متتالية حسابية", geom: "متتالية هندسية", squares: "مربعات", cubes: "مكعبات", fib: "كل حد مجموع اللذين قبله", tri: "أعداد مثلثة", pronic: "حاصل ضرب عددين متتاليين", primes: "أعداد أولية", diff: "فرق متغير", alt: "قاعدتان بالتناوب", fact: "مضروب", digitsq: "مربعات الأرقام" };

export const FAMILIES = {};
function family(id, def){ FAMILIES[id] = Object.assign({ id }, def); }

family("seq", {
  ar: "متتاليات عددية", en: "Number sequences",
  quota: { 1: 34, 2: 40, 3: 26 },
  build(rng, tier){
    const keys = Object.keys(SEQ_RULES).filter(k => tierOf(SEQ_RULES[k].d) === tier);
    const key = pick(rng, keys), spec = SEQ_RULES[key].make(rng), terms = spec.terms(5), next = terms[4];
    if (terms.slice(0, 4).some(x => x < 0) || next <= 0) return null;
    const { o, a } = options(rng, String(next), numberDistractors(rng, next, Math.max(2, Math.round(Math.abs(next) * 0.3) + 2)));
    const [e, ee] = SEQ_EXPLAIN[key](spec.rule, next);
    return { d: SEQ_RULES[key].d, q: "ما الرقم التالي؟", qe: "What comes next?", seq: terms.slice(0, 4).map(String), o, a, e, ee,
      s: { t: "seq", rule: spec.rule, n: 4 }, note: SEQ_NOTE[key] };
  }
});

/* =====================================================================================
   2. letters: sequences over an alphabet (standard Arabic order or abjad order).
   ===================================================================================== */
family("letters", {
  ar: "متتاليات حروف", en: "Letter sequences",
  quota: { 1: 14, 2: 18, 3: 12 },
  build(rng, tier){
    const alpha = tier === 3 && rng() < 0.5 ? "abjad" : "hijai";
    const list = alpha === "abjad" ? ABJAD : HIJAI;
    const maxStep = Math.floor((list.length - 1) / 5); /* five steps of the walk have to fit inside the alphabet */
    const step = tier === 1 ? 1 : tier === 2 ? int(rng, 2, 3) : int(rng, 4, Math.min(6, maxStep));
    const start = int(rng, 0, list.length - step * 5 - 1);
    const terms = [0, 1, 2, 3, 4].map(i => list[(start + i * step) % list.length]);
    const next = terms[4], shown = terms.slice(0, 4);
    const d = tier === 1 ? 2 : step <= 3 ? 4 : 6;
    const seen = new Set([next, ...shown]), distract = [];
    for (const k of shuffle(rng, list)){ if (!seen.has(k)){ seen.add(k); distract.push(k); } if (distract.length === 3) break; }
    const { o, a } = options(rng, next, distract);
    const ordAr = alpha === "abjad" ? "ترتيب أبجد" : "ترتيب الحروف الهجائية";
    return { d, q: "ما الحرف التالي؟", qe: "Which letter comes next?", seq: shown, o, a,
      e: [`نسير في ${ordAr} ${step === 1 ? "حرفًا واحدًا" : step + " حروف"} في كل خطوة، فيأتي «${next}».`, `We move through the ${alpha === "abjad" ? "abjad" : "standard Arabic"} alphabet ${step} letter${step === 1 ? "" : "s"} at a time, so the next letter is ${next}.`],
      ee: null, s: { t: "letters", alpha, start, step, n: 4 }, note: alpha === "abjad" ? "ترتيب أبجد" : "ترتيب هجائي" };
  }
});

/* =====================================================================================
   3. order: comparison chains. The clues are the premises; the answer is the unique extreme.
   ===================================================================================== */
const ORDER_REL = {
  height: { ar: "أطول من", en: "taller than", min: "الأقصر", max: "الأطول", minE: "shortest", maxE: "tallest" },
  age:    { ar: "أكبر سنًا من", en: "older than", min: "الأصغر سنًا", max: "الأكبر سنًا", minE: "youngest", maxE: "oldest" },
  speed:  { ar: "أسرع من", en: "faster than", min: "الأبطأ", max: "الأسرع", minE: "slowest", maxE: "fastest" },
  weight: { ar: "أثقل من", en: "heavier than", min: "الأخف", max: "الأثقل", minE: "lightest", maxE: "heaviest" }
};
family("order", {
  ar: "ترتيب ومقارنة", en: "Ordering",
  quota: { 1: 16, 2: 18, 3: 12 },
  build(rng, tier){
    const n = tier === 1 ? 3 : tier === 2 ? 4 : 5;
    const rel = pick(rng, Object.keys(ORDER_REL)), R = ORDER_REL[rel];
    const people = sample(rng, NAMES, n);
    const ask = tier === 3 && rng() < 0.5 ? "mid" : rng() < 0.5 ? "min" : "max";
    const pairs = [];
    for (let i = 0; i + 1 < n; i++) pairs.push([i, i + 1]);
    const clues = shuffle(rng, pairs);
    const answerIdx = ask === "min" ? n - 1 : ask === "max" ? 0 : (n - 1) / 2;
    const answer = ar(people[answerIdx]);
    const distract = shuffle(rng, people.filter((_, i) => i !== answerIdx)).slice(0, 3).map(ar);
    const { o, a } = options(rng, answer, distract, n === 3 ? 3 : 4);
    const d = n === 3 ? 3 : n === 4 ? 5 : 7;
    const clueAr = clues.map(([i, j]) => `${people[i][0]} ${R.ar} ${people[j][0]}`).join("، و");
    const clueEn = clues.map(([i, j]) => `${people[i][1]} is ${R.en} ${people[j][1]}`).join(", and ");
    const askAr = ask === "min" ? `من ${R.min} فيهم؟` : ask === "max" ? `من ${R.max} فيهم؟` : "من في الوسط بينهم؟";
    const askEn = ask === "min" ? `Who is the ${R.minE}?` : ask === "max" ? `Who is the ${R.maxE}?` : "Who is in the middle?";
    return { d, q: `${clueAr}. ${askAr}`, qe: `${clueEn}. ${askEn}`, o, a,
      e: [`الترتيب من ${R.max} إلى ${R.min}: ${people.map(p => p[0]).join("، ")}، فالإجابة ${answer[0]}.`, `From ${R.maxE} to ${R.minE}: ${people.map(p => p[1]).join(", ")}. The answer is ${answer[1]}.`],
      ee: null, s: { t: "order", n, rel, pairs: clues, ask, names: people.map(p => p[0]) }, note: "استنتاج بالترتيب" };
  }
});

/* =====================================================================================
   4. seat: who sits where in one row. Clues are relations; the row is found by enumeration.
   ===================================================================================== */
function seatSolutions(n, clues){
  return permutations(n).filter(p => clues.every(c => {
    const at = who => p.indexOf(who);
    if (c.k === "next") return Math.abs(at(c.x) - at(c.y)) === 1;
    if (c.k === "notEnd") return at(c.x) > 0 && at(c.x) < n - 1;
    if (c.k === "end") return at(c.x) === 0 || at(c.x) === n - 1;
    if (c.k === "before") return at(c.x) < at(c.y);
    if (c.k === "between") return (at(c.x) < at(c.y) && at(c.y) < at(c.z)) || (at(c.z) < at(c.y) && at(c.y) < at(c.x));
    if (c.k === "leftOf") return at(c.x) === at(c.y) - 1;
    return false;
  }));
}
family("seat", {
  ar: "ترتيب الجلوس", en: "Seating",
  quota: { 1: 14, 2: 18, 3: 12 },
  build(rng, tier){
    const n = tier === 1 ? 3 : 4;
    const people = sample(rng, NAMES, n);
    const truth = permutations(n)[int(rng, 0, factorial(n) - 1)];
    const kinds = tier === 1 ? ["next", "before"] : tier === 2 ? ["next", "before", "notEnd", "end"] : ["next", "before", "notEnd", "between", "leftOf"];
    const all = [];
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++){
      if (x === y) continue;
      all.push({ k: "next", x, y });
      if (truth.indexOf(x) < truth.indexOf(y)) all.push({ k: "before", x, y });
      if (truth.indexOf(x) === truth.indexOf(y) - 1) all.push({ k: "leftOf", x, y });
    }
    for (let x = 0; x < n; x++){
      if (truth.indexOf(x) > 0 && truth.indexOf(x) < n - 1) all.push({ k: "notEnd", x });
      if (truth.indexOf(x) === 0 || truth.indexOf(x) === n - 1) all.push({ k: "end", x });
    }
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++){
      if (new Set([x, y, z]).size !== 3) continue;
      const a1 = truth.indexOf(x), a2 = truth.indexOf(y), a3 = truth.indexOf(z);
      if ((a1 < a2 && a2 < a3) || (a3 < a2 && a2 < a1)) all.push({ k: "between", x, y, z });
    }
    const usable = all.filter(c => kinds.includes(c.k));
    const clues = [];
    const usedNext = new Set(), usedOrder = new Set();
    let usedBetween = 0;
    for (const c of shuffle(rng, usable)){
      /* "next to" is symmetric and "immediately before" implies "before": say each fact once, and at most one "between" */
      const pair = c.k === "next" || c.k === "before" || c.k === "leftOf" ? [c.x, c.y].sort((u, v) => u - v).join("-") : null;
      if (c.k === "next" && usedNext.has(pair)) continue;
      if ((c.k === "before" || c.k === "leftOf") && usedOrder.has(pair)) continue;
      if (c.k === "between" && usedBetween) continue;
      const trial = clues.concat([c]);
      if (seatSolutions(n, trial).length === 0) continue;
      clues.push(c);
      if (c.k === "next") usedNext.add(pair);
      if (c.k === "before" || c.k === "leftOf") usedOrder.add(pair);
      if (c.k === "between") usedBetween++;
      if (clues.length >= (tier === 1 ? 2 : 3) && seatSolutions(n, clues).length === 1) break;
    }
    const sols = seatSolutions(n, clues);
    if (sols.length !== 1) return null;
    const seat = int(rng, 0, n - 1), who = sols[0][seat];
    const answer = ar(people[who]);
    const distract = shuffle(rng, people.filter((_, i) => i !== who)).slice(0, 3).map(ar);
    const { o, a } = options(rng, answer, distract, n === 3 ? 3 : 4);
    const clueAr = clues.map(c => {
      const px = people[c.x][0], py = people[c.y][0];
      if (c.k === "next") return `${px} ${V(px, "يجلس", "تجلس")} بجوار ${py}`;
      if (c.k === "notEnd") return `${px} ${V(px, "ليس", "ليست")} في طرف الصف`;
      if (c.k === "end") return `${px} في طرف الصف`;
      if (c.k === "before") return `${px} ${V(px, "يجلس", "تجلس")} قبل ${py}`;
      if (c.k === "leftOf") return `${px} ${V(px, "يجلس", "تجلس")} مباشرة قبل ${py}`;
      return `${py} ${V(py, "يجلس", "تجلس")} بين ${px} و${people[c.z][0]}`;
    }).join("، و");
    const clueEn = clues.map(c => {
      if (c.k === "next") return `${people[c.x][1]} sits next to ${people[c.y][1]}`;
      if (c.k === "notEnd") return `${people[c.x][1]} is not at either end`;
      if (c.k === "end") return `${people[c.x][1]} sits at an end`;
      if (c.k === "before") return `${people[c.x][1]} sits before ${people[c.y][1]}`;
      if (c.k === "leftOf") return `${people[c.x][1]} sits immediately before ${people[c.y][1]}`;
      return `${people[c.y][1]} sits between ${people[c.x][1]} and ${people[c.z][1]}`;
    }).join(", and ");
    const row = sols[0].map(i => people[i][0]).join("، ");
    return { d: n === 3 ? 3 : tier === 2 ? 5 : 7, q: `${n} أشخاص في صف من ${n} مقاعد مرقّمة من 1 إلى ${n}: ${clueAr}. من يجلس في المقعد ${seat + 1}؟`,
      qe: `${n} people in a row of ${n} seats numbered 1 to ${n}: ${clueEn}. Who sits in seat ${seat + 1}?`, o, a,
      e: [`الصف من المقعد 1: ${row}، فالمقعد ${seat + 1} لـ${answer[0]}.`, `From seat 1 the row is: ${sols[0].map(i => people[i][1]).join(", ")}. Seat ${seat + 1} is ${answer[1]}.`],
      ee: null, s: { t: "seat", n, clues, seat, names: people.map(p => p[0]) }, note: "ترتيب بقيود" };
  }
});

/* =====================================================================================
   5. grid: three people, two attributes each. Every clue is a premise; the grid is enumerated.
   ===================================================================================== */
const GRID_ATTR = [
  { id: "drink", ar: "المشروب", words: ["الشاي", "القهوة", "الحليب"], verb: ["يشرب", "تشرب"], ask: ["يشربه", "تشربه"], who: "من يشرب", en: "drink", enWords: { "الشاي": "tea", "القهوة": "coffee", "الحليب": "milk" } },
  { id: "pet", ar: "الحيوان", words: ["القطة", "العصفور", "السمكة"], verb: ["يملك", "تملك"], ask: ["يملكه", "تملكه"], who: "من يملك", en: "keep", enWords: { "القطة": "cat", "العصفور": "bird", "السمكة": "fish" } }
];
function gridSolutions(people, truth, clues){
  const out = [];
  for (const pa of permutations(3)) for (const pb of permutations(3)){
    const world = { a: pa, b: pb }; /* world.a[person] = index of attribute A, same for b */
    const ok = clues.every(c => {
      if (c.k === "not") return world[c.attr][c.person] !== c.value;
      if (c.k === "is") return world[c.attr][c.person] === c.value;
      if (c.k === "link") return world.b.every((v, p) => v !== c.bValue || world.a[p] === c.aValue);
      if (c.k === "linkNot") return world.b.every((v, p) => v !== c.bValue || world.a[p] !== c.aValue);
      return false;
    });
    if (ok) out.push(world);
  }
  return out;
}
family("grid", {
  ar: "شبكة استنتاج", en: "Deduction grid",
  quota: { 1: 14, 2: 18, 3: 12 },
  build(rng, tier){
    const people = sample(rng, NAMES, 3);
    const truth = { a: permutations(3)[int(rng, 0, 5)], b: permutations(3)[int(rng, 0, 5)] };
    const A = GRID_ATTR[0], B = GRID_ATTR[1];
    const pool = [];
    for (let p = 0; p < 3; p++){
      for (let v = 0; v < 3; v++){
        if (truth.a[p] !== v) pool.push({ k: "not", attr: "a", person: p, value: v });
        if (truth.b[p] !== v) pool.push({ k: "not", attr: "b", person: p, value: v });
      }
      pool.push({ k: "is", attr: "a", person: p, value: truth.a[p] });
      pool.push({ k: "is", attr: "b", person: p, value: truth.b[p] });
    }
    for (let v = 0; v < 3; v++){
      const holder = truth.b.indexOf(v);
      pool.push({ k: "link", bValue: v, aValue: truth.a[holder] });
      for (let w = 0; w < 3; w++) if (w !== truth.a[holder]) pool.push({ k: "linkNot", bValue: v, aValue: w });
    }
    const want = tier === 1 ? 4 : tier === 2 ? 5 : 6;
    const clues = [];
    for (const c of shuffle(rng, pool)){
      const trial = clues.concat([c]);
      if (gridSolutions(people, truth, trial).length === 0) continue;
      clues.push(c);
      if (clues.length >= want && gridSolutions(people, truth, clues).length === 1) break;
    }
    if (gridSolutions(people, truth, clues).length !== 1) return null;
    /* ask for one person's second attribute, or for whoever holds one value of the first */
    const askPerson = rng() < 0.5;
    let answer, optionsList;
    if (askPerson){
      const p = int(rng, 0, 2), v = truth.b[p];
      answer = B.words[v];
      optionsList = shuffle(rng, B.words).map(x => x);
      return finishGrid({ d: tier === 1 ? 3 : tier === 2 ? 5 : 7,
        q: `${cluesAr(clues, people, A, B)} ما ${B.ar} الذي ${V(people[p][0], B.ask[0], B.ask[1])} ${people[p][0]}؟`,
        qe: `${cluesEn(clues, people, A, B)} Which does ${people[p][1]} keep?`,
        o: optionsList, a: optionsList.indexOf(answer), answer,
        e: [`الشبكة الكاملة: ${gridLine(truth, people, A, B)}. فـ${people[p][0]} ${V(people[p][0], B.verb[0], B.verb[1])} ${answer}.`,
            `The full grid: ${gridLineEn(truth, people, A, B)}. So ${people[p][1]} keeps the ${B.enWords[answer]}.`],
        ee: null, s: { t: "grid", people: people.map(x => x[1]), names: people.map(x => x[0]), bWords: B.words, clues, ask: { attr: "b", person: p } }, note: "شبكة استنتاج" });
    }
    const v = int(rng, 0, 2), p = truth.b.indexOf(v);
    answer = people[p][0];
    optionsList = shuffle(rng, people).map(x => ar(x));
    return finishGrid({ d: tier === 1 ? 3 : tier === 2 ? 5 : 7,
      q: `${cluesAr(clues, people, A, B)} ${B.who} ${B.words[v]}؟`,
      qe: `${cluesEn(clues, people, A, B)} Who keeps the ${B.enWords[B.words[v]]}?`,
      o: optionsList, a: optionsList.findIndex(x => text(x) === answer), answer,
      e: [`الشبكة الكاملة: ${gridLine(truth, people, A, B)}، فـ${B.words[v]} عند ${answer}.`,
          `The full grid: ${gridLineEn(truth, people, A, B)}. The ${B.enWords[B.words[v]]} belongs to ${people[p][1]}.`],
      ee: null, s: { t: "grid", people: people.map(x => x[1]), names: people.map(x => x[0]), bWords: B.words, clues, ask: { attr: "b", value: v } }, note: "شبكة استنتاج" });
  }
});
function finishGrid(it){ if (it.a < 0) return null; return it; }
function cluesAr(clues, people, A, B){
  return clues.map(c => {
    const who = people[c.person][0], drink = A.words[c.value], pet = B.words[c.value];
    if (c.k === "is" && c.attr === "a") return `${who} ${V(who, A.verb[0], A.verb[1])} ${drink}`;
    if (c.k === "is") return `${who} ${V(who, B.verb[0], B.verb[1])} ${pet}`;
    if (c.k === "not" && c.attr === "a") return `${who} لا ${V(who, A.verb[0], A.verb[1])} ${drink}`;
    if (c.k === "not") return `${who} لا ${V(who, B.verb[0], B.verb[1])} ${pet}`;
    if (c.k === "link") return `${B.who} ${B.words[c.bValue]} ${A.verb[0]} ${A.words[c.aValue]}`;
    return `${B.who} ${B.words[c.bValue]} لا ${A.verb[0]} ${A.words[c.aValue]}`;
  }).join("، و") + ".";
}
function cluesEn(clues, people, A, B){
  const aEn = w => A.enWords[w] || w, bEn = w => B.enWords[w] || w;
  return clues.map(c => {
    if (c.k === "is" && c.attr === "a") return `${people[c.person][1]} drinks ${aEn(A.words[c.value])}`;
    if (c.k === "is") return `${people[c.person][1]} keeps the ${bEn(B.words[c.value])}`;
    if (c.k === "not" && c.attr === "a") return `${people[c.person][1]} does not drink ${aEn(A.words[c.value])}`;
    if (c.k === "not") return `${people[c.person][1]} does not keep the ${bEn(B.words[c.value])}`;
    if (c.k === "link") return `whoever keeps the ${bEn(B.words[c.bValue])} drinks ${aEn(A.words[c.aValue])}`;
    return `whoever keeps the ${bEn(B.words[c.bValue])} does not drink ${aEn(A.words[c.aValue])}`;
  }).join(", and ") + ".";
}
function gridLine(truth, people, A, B){
  return people.map((p, i) => `${p[0]} ${V(p[0], A.verb[0], A.verb[1])} ${A.words[truth.a[i]]} و${V(p[0], B.verb[0], B.verb[1])} ${B.words[truth.b[i]]}`).join("، ");
}
function gridLineEn(truth, people, A, B){
  return people.map((p, i) => `${p[1]} drinks ${A.enWords[A.words[truth.a[i]]]} and keeps the ${B.enWords[B.words[truth.b[i]]]}`).join("; ");
}

/* =====================================================================================
   6. weigh: equalities between three kinds of thing. The answer is the product along the chain.
   ===================================================================================== */
const WEIGH_UNITS = ["كرة", "مكعب", "حصاة", "حبة"];
const WEIGH_FORMS = [["كرة واحدة", "كرتين", "كرات", "كرة"], ["مكعب واحد", "مكعبين", "مكعبات", "مكعبًا"], ["حصاة واحدة", "حصاتين", "حصيات", "حصاة"], ["حبة واحدة", "حبتين", "حبات", "حبة"]];
const WEIGH_VERB = ["تساوي", "يساوي", "تساوي", "تساوي"];
family("weigh", {
  ar: "موازين وتعادل", en: "Balance and equality",
  quota: { 1: 12, 2: 16, 3: 10 },
  build(rng, tier){
    const links = tier === 1 ? 2 : 3;
    const chain = [];
    for (let i = 0; i < links; i++) chain.push({ from: i, to: i + 1, mult: int(rng, 2, tier === 3 ? 5 : 3) });
    let total = 1;
    for (const l of chain) total *= l.mult;
    const answer = String(total);
    const { o, a } = options(rng, answer, numberDistractors(rng, total, Math.max(2, Math.round(total / 2))));
    const eqAr = chain.map(l => `${WEIGH_FORMS[l.from][0]} ${WEIGH_VERB[l.from]} ${countAr(l.mult, ...WEIGH_FORMS[l.to])}`).join("، و");
    return { d: links === 2 ? 3 : tier === 3 ? 6 : 5,
      q: `${eqAr}. كم ${WEIGH_UNITS[links]} تساوي كرة واحدة؟`,
      qe: `${chain.map(l => `one ${enUnit(l.from)} equals ${l.mult} ${enUnit(l.to)}${l.mult > 1 ? "s" : ""}`).join(", and ")}. How many ${enUnit(links)}s equal one ${enUnit(0)}?`,
      o, a, e: [`نضرب الروابط في بعضها: ${chain.map(l => l.mult).join(" × ")} = ${total}، فكرة واحدة تساوي ${countAr(total, ...WEIGH_FORMS[links])}.`,
        `Multiply the links: ${chain.map(l => l.mult).join(" × ")} = ${total}, so one ${enUnit(0)} equals ${total} ${enUnit(links)}${total > 1 ? "s" : ""}.`],
      ee: null, s: { t: "weigh", chain, ask: [0, links] }, note: "تعادل بين أوزان" };
  }
});
const EN_UNIT = { "كرة": "ball", "مكعب": "cube", "حصاة": "pebble", "حبة": "bead" };
const enUnit = i => EN_UNIT[WEIGH_UNITS[i]] || WEIGH_UNITS[i];
const APPLE = ["تفاحة واحدة", "تفاحتان", "تفاحات"], CUBE = ["مكعب واحد", "مكعبان", "مكعبات"];
const APPLE_ACC = ["تفاحة واحدة", "تفاحتين", "تفاحات", "تفاحة"], CUBE_ACC = ["مكعب واحد", "مكعبين", "مكعبات", "مكعبًا"];

/* =====================================================================================
   7. scale: two pans of a balance with apples and cubes. Which pan is heavier, or how much to add.
   ===================================================================================== */
family("scale", {
  ar: "ميزان بكفتين", en: "Two-pan balance",
  quota: { 1: 10, 2: 14, 3: 10 },
  build(rng, tier){
    const cubeEq = int(rng, 2, 3);
    const apples = int(rng, 1, 4), apples2 = int(rng, 1, 4), cubes = int(rng, 0, 2), cubes2 = int(rng, 0, 2);
    const left = apples + cubes * cubeEq, right = apples2 + cubes2 * cubeEq;
    if (left === right) return null;
    const panAr = (a, c) => [a ? countAr(a, ...APPLE) : "", c ? countAr(c, ...CUBE) : ""].filter(Boolean).join(" و");
    const panEn = (a, c) => [a ? `${a} apple${a > 1 ? "s" : ""}` : "", c ? `${c} cube${c > 1 ? "s" : ""}` : ""].filter(Boolean).join(" and ");
    const head = `في الكفة الأولى ${panAr(apples, cubes)}، وفي الثانية ${panAr(apples2, cubes2)}، والمكعب الواحد يساوي ${countAr(cubeEq, ...APPLE_ACC)}`;
    const headEn = `The first pan holds ${panEn(apples, cubes)}, the second holds ${panEn(apples2, cubes2)}, and one cube equals ${cubeEq} apple${cubeEq > 1 ? "s" : ""}`;
    if (tier === 1 || (tier === 2 && rng() < 0.5)){
      const first = ar(["الكفة الأولى", "The first pan"]), second = ar(["الكفة الثانية", "The second pan"]);
      const correct = left > right ? first : second;
      const opts = shuffle(rng, [first, second, ar(["متعادلتان", "They balance"])]);
      return { d: tier === 1 ? 3 : 5, q: `${head}. أي كفة أثقل؟`, qe: `${headEn}. Which pan is heavier?`, o: opts, a: opts.findIndex(x => text(x) === text(correct)),
        e: [`بوزن التفاحة الواحدة: الأولى ${left} والثانية ${right}، ف${correct[0]} أثقل.`, `Counting an apple as 1: ${left} against ${right}, so the ${left > right ? "first" : "second"} pan is heavier.`],
        ee: null, s: { t: "scale", apples, cubes, apples2, cubes2, cubeEq, ask: "which" }, note: "مقارنة أوزان" };
    }
    const diff = Math.abs(left - right);
    if (diff > 4) return null;
    const answer = String(diff);
    const { o, a } = options(rng, answer, numberDistractors(rng, diff, 3));
    return { d: tier === 2 ? 5 : 6, q: `${head}. كم تفاحة نضيف للكفة الأخف حتى يتعادل الميزان؟`,
      qe: `${headEn}. How many apples must be added to the lighter pan to balance it?`, o, a,
      e: [`بوزن التفاحة الواحدة: الأولى ${left} والثانية ${right}، والفرق ${diff}، فنضيف ${countAr(diff, ...APPLE_ACC)}.`, `Counting an apple as 1: ${left} against ${right}. The difference is ${diff}, so add ${diff} apple${diff > 1 ? "s" : ""}.`],
      ee: null, s: { t: "scale", apples, cubes, apples2, cubes2, cubeEq, ask: "add" }, note: "مقارنة أوزان" };
  }
});

/* =====================================================================================
   8. jugs: two jugs and a target, the fewest pours found by breadth-first search.
   ===================================================================================== */
export function jugSteps(a, b, target){
  const seen = new Map([[`0,0`, 0]]), q = [[0, 0]];
  while (q.length){
    const [x, y] = q.shift(), d = seen.get(`${x},${y}`);
    if (x === target || y === target) return d;
    const next = [[a, y], [x, b], [0, y], [x, 0], [Math.max(0, x - (b - y)), Math.min(b, x + y)], [Math.min(a, x + y), Math.max(0, y - (a - x))]];
    for (const [nx, ny] of next){ const k = `${nx},${ny}`; if (!seen.has(k)){ seen.set(k, d + 1); q.push([nx, ny]); } }
  }
  return null;
}
family("jugs", {
  ar: "أوعية الماء", en: "Water jugs",
  quota: { 1: 8, 2: 12, 3: 10 },
  build(rng, tier){
    const b = int(rng, 2, 4), a = b + int(rng, 1, 3);
    const target = int(rng, 1, a - 1);
    const steps = jugSteps(a, b, target);
    if (steps === null || steps < 2) return null;
    if (tier === 1 && steps > 4) return null;
    if (tier === 2 && (steps < 4 || steps > 6)) return null;
    if (tier === 3 && steps < 6) return null;
    const answer = String(steps);
    const { o, a: idx } = options(rng, answer, numberDistractors(rng, steps, 3));
    return { d: steps <= 4 ? 3 : steps <= 6 ? 5 : 7,
      q: `عندك إناءان بلا علامات: الأول يتسع ${a} لترًا والثاني ${b} لترًا، وماء لا ينقطع. كم عملية أقل شيء تحتاجها لتحصل على ${countAr(target, "لتر واحد", "لترين", "لترات", "لترًا")} بالضبط في أحد الإناءين؟ (الملء والإفراغ والسكب كلها عمليات)`,
      qe: `Two unmarked jugs hold ${a} and ${b} litres, with an endless tap. What is the fewest pours needed to measure exactly ${target} litre${target === 1 ? "" : "s"} in one jug? (filling, emptying and pouring each count)`,
      o, a: idx, e: [`أقصر طريق ${countAr(steps, "عملية واحدة", "عمليتان", "عمليات", "عملية")}.`, `The shortest route is ${steps} pours.`], ee: null,
      s: { t: "jugs", a, b, target }, note: "قياس بالماء" };
  }
});

/* =====================================================================================
   9. odd: the odd one out of four words. Three come from one group, one from another.
   ===================================================================================== */
const CLOSE_GROUPS = [["fruit", "vegetable"], ["mammal", "bird"], ["tool", "stationery"], ["kitchen", "stationery"], ["vehicle", "tool"], ["clothes", "furniture"], ["drink", "fruit"], ["body", "clothes"]];
family("odd", {
  ar: "الشيء المختلف", en: "Odd one out",
  quota: { 1: 14, 2: 16, 3: 8 },
  build(rng, tier){
    const ids = Object.keys(GROUPS);
    let g1, g2;
    if (tier === 1){
      const pair = sample(rng, ids, 2); g1 = pair[0]; g2 = pair[1];
      if (CLOSE_GROUPS.some(p => p.includes(g1) && p.includes(g2))) return null;
    } else {
      const close = pick(rng, CLOSE_GROUPS); g1 = close[0]; g2 = close[1];
      if (rng() < 0.5) [g1, g2] = [g2, g1];
    }
    const same = sample(rng, GROUPS[g1].words, 3), other = pick(rng, GROUPS[g2].words);
    if (new Set([...same, other]).size !== 4) return null;
    const opts = shuffle(rng, [...same, other]);
    const a = opts.indexOf(other);
    return { d: tier === 1 ? 2 : tier === 2 ? 4 : 6,
      q: "أي كلمة لا تنتمي إلى الباقي؟", qe: "Which word does not belong with the others?", o: opts, a,
      e: [`${quoted(same)} كلها من ${GROUPS[g1].ar}، أما «${other}» فمن ${GROUPS[g2].ar}.`, `${same.join(", ")} are all ${GROUPS[g1].en}, while ${other} is ${GROUPS[g2].en}.`],
      ee: null, s: { t: "odd", g: opts.map(w => (w === other ? g2 : g1)), odd: other }, note: "تصنيف" };
  }
});

/* =====================================================================================
   10. oddn: the odd one out of four numbers, by a property that can be recomputed.
   ===================================================================================== */
const NUM_PROP = {
  parity: { d: 2, ar: "زوجي أو فردي", en: "even or odd", hint: "الزوجي والفردي", test: (n, want) => (n % 2 === 0) === want,
    say: (want, same, diff) => `${quoted(same)} أعداد ${want ? "زوجية" : "فردية"}، أما «${diff}» فعدد ${want ? "فردي" : "زوجي"}.` },
  div3: { d: 4, ar: "يقبل القسمة على 3", en: "divisible by 3", hint: "ما يقبل القسمة على 3 وما لا يقبل", test: (n, want) => (n % 3 === 0) === want,
    say: (want, same, diff) => `${quoted(same)} ${want ? "تقبل القسمة على 3" : "لا تقبل القسمة على 3"}، أما «${diff}» ${want ? "فلا تقبل القسمة عليها" : "فتقبل القسمة عليها"}.` },
  prime: { d: 5, ar: "أولي", en: "prime", hint: "العدد الأولي وغيره", test: (n, want) => isPrime(n) === want,
    say: (want, same, diff) => `${quoted(same)} ${want ? "أعداد أولية" : "أعداد ليست أولية"}، أما «${diff}» ${want ? "فليس أوليًا" : "فعدد أولي"}.` },
  square: { d: 6, ar: "مربع كامل", en: "a perfect square", hint: "المربع الكامل وغيره", test: (n, want) => (Number.isInteger(Math.sqrt(n))) === want,
    say: (want, same, diff) => `${quoted(same)} ${want ? "مربعات كاملة" : "ليست مربعات كاملة"}، أما «${diff}» ${want ? "فليس مربعًا كاملًا" : "فمربع كامل"}.` }
};
family("oddn", {
  ar: "الرقم المختلف", en: "Odd number out",
  quota: { 1: 10, 2: 14, 3: 10 },
  build(rng, tier){
    const keys = Object.keys(NUM_PROP).filter(k => tierOf(NUM_PROP[k].d) === tier);
    const key = pick(rng, keys), P = NUM_PROP[key], want = pick(rng, P.vals);
    const pool = [], other = [];
    for (let n = 2; n <= 60; n++){ (P.test(n, want) ? pool : other).push(n); }
    if (pool.length < 3 || !other.length) return null;
    const same = sample(rng, pool, 3), diff = pick(rng, other);
    if (new Set([...same, diff]).size !== 4) return null;
    const opts = shuffle(rng, [...same, diff].map(String));
    const a = opts.indexOf(String(diff));
    return { d: P.d, q: `أي رقم لا يشبه الباقي؟ قارن بين ${P.hint}.`, qe: `Which number does not belong? Compare ${P.en}.`, o: opts, a,
      e: [P.say(want, same, diff), `${same.join(", ")} are all ${P.en}; ${diff} is not.`], ee: null,
      s: { t: "oddn", prop: key, want, odd: diff }, note: "تصنيف أعداد" };
  }
});

/* =====================================================================================
   11. analogy: "A is to B as C is to ...", both pairs from one relation, distractors from other relations.
   ===================================================================================== */
family("analogy", {
  ar: "تناظر لفظي", en: "Verbal analogy",
  quota: { 1: 0, 2: 16, 3: 10 },
  build(rng, tier){
    const rels = Object.keys(RELATIONS);
    const rel = pick(rng, rels), R = RELATIONS[rel];
    if (R.pairs.length < 2) return null;
    const [p1, p2] = sample(rng, R.pairs, 2);
    const targets = new Set(R.pairs.map(p => p[1]));
    const distract = [];
    for (const other of shuffle(rng, rels.filter(r => r !== rel))) for (const p of shuffle(rng, RELATIONS[other].pairs)){
      if (!targets.has(p[1]) && p[1] !== p1[0] && !distract.includes(p[1])) distract.push(p[1]);
      if (distract.length === 3) break;
    }
    if (distract.length < 3) return null;
    const { o, a } = options(rng, p2[1], distract);
    return { d: tier === 3 ? 6 : 5, q: `«${p1[0]}» مع «${p1[1]}» مثل «${p2[0]}» مع…؟`, qe: `"${p1[1]}" is to "${p1[0]}" as what is to "${p2[0]}"?`,
      o, a, e: [`العلاقة ${R.ar}، ومنها «${p2[0]}» و«${p2[1]}».`, `The relation is "${R.en}", and ${p2[1]} is what ${p2[0]} stands in that relation to.`], ee: null,
      s: { t: "analogy", rel, a: p1[0], b: p1[1], c: p2[0], d: p2[1] }, note: "تناظر لفظي" };
  }
});

/* =====================================================================================
   12. word: Arabic word and letter work, recomputed from the word tables.
   ===================================================================================== */
const letterCount = w => Array.from(w.replace(/[\u064B-\u0652]/g, "")).length;
family("word", {
  ar: "حروف وكلمات", en: "Words and letters",
  quota: { 1: 20, 2: 18, 3: 8 },
  build(rng, tier){
    const variant = tier === 1 ? pick(rng, ["contains", "first", "count"]) : tier === 2 ? pick(rng, ["plural", "antonym", "count"]) : pick(rng, ["plural", "antonym"]);
    if (variant === "count"){
      const w = pick(rng, LETTER_WORDS), n = letterCount(w);
      const { o, a } = options(rng, String(n), numberDistractors(rng, n, 3));
      return { d: tier === 1 ? 2 : 4, q: `كم حرفًا في كلمة «${w}»؟`, qe: `How many letters are in «${w}»?`, o, a,
        e: [`نعدّ الحروف المكتوبة: ${Array.from(w).join(" + ")} = ${n}.`, `Counting the written letters: ${Array.from(w).join(" + ")} = ${n}.`], ee: null,
        s: { t: "word", kind: "count", word: w }, note: "عدّ الحروف" };
    }
    if (variant === "first"){
      const w = pick(rng, LETTER_WORDS), letter = Array.from(w)[0];
      const seen = new Set([letter]), distract = [];
      for (const l of shuffle(rng, HIJAI)){ if (!seen.has(l) && !w.includes(l)){ seen.add(l); distract.push(l); } if (distract.length === 3) break; }
      const { o, a } = options(rng, letter, distract);
      return { d: 2, q: `بأي حرف تبدأ كلمة «${w}»؟`, qe: `Which letter does «${w}» begin with?`, o, a,
        e: [`«${w}» تبدأ بحرف «${letter}».`, `«${w}» begins with ${letter}.`], ee: null, s: { t: "word", kind: "first", word: w }, note: "حرف البداية" };
    }
    if (variant === "contains"){
      const letter = pick(rng, HIJAI.filter(l => l !== "ا"));
      const withIt = LETTER_WORDS.filter(w => w.includes(letter)), without = LETTER_WORDS.filter(w => !w.includes(letter));
      if (!withIt.length || without.length < 3) return null;
      const answer = pick(rng, withIt), others = sample(rng, without, 3);
      if (new Set([answer, ...others]).size !== 4) return null;
      const opts = shuffle(rng, [answer, ...others]);
      return { d: 2, q: `أي كلمة فيها حرف «${letter}»؟`, qe: `Which word contains the letter ${letter}?`, o: opts, a: opts.indexOf(answer),
        e: [`«${answer}» فيها «${letter}»، والباقي لا.`, `«${answer}» contains ${letter}; the others do not.`], ee: null,
        s: { t: "word", kind: "contains", letter, word: answer }, note: "حرف داخل كلمة" };
    }
    if (variant === "plural"){
      const [w, plural] = pick(rng, PLURALS);
      const distract = sample(rng, PLURALS.filter(p => p[1] !== plural).map(p => p[1]), 3);
      const { o, a } = options(rng, plural, distract);
      return { d: 5, q: `ما جمع كلمة «${w}»؟`, qe: `What is the plural of «${w}»?`, o, a,
        e: [`جمع «${w}» هو «${plural}».`, `The plural of «${w}» is «${plural}».`], ee: null, s: { t: "word", kind: "plural", word: w }, note: "جمع" };
    }
    const [w, opposite] = pick(rng, ANTONYMS);
    const distract = sample(rng, ANTONYMS.flat().filter(x => x !== opposite && x !== w), 3);
    const { o, a } = options(rng, opposite, distract);
    return { d: 5, q: `ما عكس كلمة «${w}»؟`, qe: `What is the opposite of «${w}»?`, o, a,
      e: [`عكس «${w}» هو «${opposite}».`, `The opposite of «${w}» is «${opposite}».`], ee: null, s: { t: "word", kind: "antonym", word: w }, note: "عكس" };
  }
});

/* =====================================================================================
   13. dir: direction and position. Every answer is a vector computed from the moves.
   ===================================================================================== */
const CLOCK = [["شمال", "north", 0, 1], ["شرق", "east", 1, 0], ["جنوب", "south", 0, -1], ["غرب", "west", -1, 0]];
const EIGHT = [
  ["الشمال", "north", 0, 1], ["الشمال الشرقي", "north-east", 1, 1], ["الشرق", "east", 1, 0], ["الجنوب الشرقي", "south-east", 1, -1],
  ["الجنوب", "south", 0, -1], ["الجنوب الغربي", "south-west", -1, -1], ["الغرب", "west", -1, 0], ["الشمال الغربي", "north-west", -1, 1]
];
family("dir", {
  ar: "اتجاهات ومواضع", en: "Directions",
  quota: { 1: 12, 2: 16, 3: 10 },
  build(rng, tier){
    if (tier === 1 || (tier === 2 && rng() < 0.4)){
      const face = int(rng, 0, 3), turns = tier === 1 ? 1 : 2;
      const dir = rng() < 0.5 ? 1 : -1; /* right turns go clockwise */
      const now = ((face + dir * turns) % 4 + 4) % 4;
      const answer = ar([withThe(CLOCK[now][0]), CLOCK[now][1]]);
      const distract = [0, 1, 2, 3].filter(i => i !== now).map(i => ar([withThe(CLOCK[i][0]), CLOCK[i][1]]));
      const { o, a } = options(rng, answer, distract);
      const turnAr = `${countAr(turns, "استدارة واحدة", "استدارتين", "استدارات", "استدارة")} ${dir === 1 ? "لليمين" : "لليسار"}`;
      return { d: turns === 1 ? 2 : 4, q: `أنت تواجه ${withThe(CLOCK[face][0])}، وتأخذ ${turnAr}. ماذا تواجه الآن؟`, qe: `You face ${CLOCK[face][1]} and turn ${dir === 1 ? "right" : "left"} ${turns === 1 ? "once" : turns + " times"}. What do you face now?`, o, a,
        e: [`${turnAr} من ${withThe(CLOCK[face][0])} تنتهي إلى ${withThe(CLOCK[now][0])}.`, `${turns} turn${turns > 1 ? "s" : ""} ${dir === 1 ? "right" : "left"} from ${CLOCK[face][1]} ends at ${CLOCK[now][1]}.`],
        ee: null, s: { t: "dir", kind: "turn", face, dir, turns }, note: "اتجاهات" };
    }
    const moves = [];
    for (let i = 0; i < int(rng, 2, 3); i++) moves.push({ d: int(rng, 0, 3), n: int(rng, 1, 5) });
    let dx = 0, dy = 0;
    for (const m of moves){ dx += CLOCK[m.d][2] * m.n; dy += CLOCK[m.d][3] * m.n; }
    const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
    const spot = EIGHT.find(e => e[2] === sign(dx) && e[3] === sign(dy));
    if (!spot || (dx === 0 && dy === 0)) return null;
    const answer = ar([spot[0], spot[1]]);
    const distract = EIGHT.filter(e => e !== spot).map(e => ar([e[0], e[1]]));
    const { o, a } = options(rng, answer, shuffle(rng, distract));
    const movesAr = moves.map(m => `${countAr(m.n, "خطوة واحدة", "خطوتين", "خطوات", "خطوة")} نحو ${withThe(CLOCK[m.d][0])}`).join(" ثم ");
    const movesEn = moves.map(m => `${m.n} step${m.n > 1 ? "s" : ""} ${CLOCK[m.d][1]}`).join(", then ");
    return { d: moves.length === 2 ? 4 : 6, q: `تمشي ${movesAr}. في أي اتجاه صرت من نقطة البداية؟`, qe: `You walk ${movesEn}. Which direction from where you started are you now?`, o, a,
      e: [`المحصلة ${Math.abs(dx)} ${dx ? (dx > 0 ? "شرقًا" : "غربًا") : ""}${dx && dy ? " و" : ""}${dy ? Math.abs(dy) + (dy > 0 ? " شمالًا" : " جنوبًا") : ""}، أي ${spot[0]}.`,
          `The net move is ${dx} east-west and ${dy} north-south, which is ${spot[1]}.`],
      ee: null, s: { t: "dir", kind: "walk", moves }, note: "اتجاهات" };
  }
});

/* =====================================================================================
   14. traps: questions whose obvious answer is wrong. The answer is the arithmetic one.
   ===================================================================================== */
family("traps", {
  ar: "مصائد التفكير", en: "Reasoning traps",
  quota: { 1: 6, 2: 18, 3: 18 },
  build(rng, tier){
    const variants = tier === 1 ? ["workers", "snail"] : tier === 2 ? ["workers", "lily", "count7", "snail", "machines"] : ["batball", "machines", "count7"];
    const v = pick(rng, variants);
    if (v === "batball"){
      const ball = int(rng, 2, 9), diff = int(rng, 6, 12) * 10, sum = 2 * ball + diff;
      const { o, a } = options(rng, String(ball), [String(Math.round(sum / 2)), String(diff), String(sum - diff)]);
      return { d: 6, q: `مضرب وكرة ثمنهما معًا ${sum} جنيهًا، والمضرب أغلى من الكرة بـ${diff} جنيهًا. كم ثمن الكرة؟`, qe: `A bat and a ball cost ${sum} together, and the bat costs ${diff} more than the ball. What does the ball cost?`, o, a,
        e: [`نصف ${sum} ليس ثمن الكرة. لو ثمنها ${ball} فالمضرب ${ball + diff}، والمجموع ${sum}. الجواب ${ball}.`,
            `Half of ${sum} is the trap. If the ball is ${ball}, the bat is ${ball + diff}, and the total is ${sum}. The answer is ${ball}.`],
        ee: null, s: { t: "traps", kind: "batball", sum, diff }, note: "مصيدة حسابية" };
    }
    if (v === "lily"){
      const days = int(rng, 20, 60);
      const { o, a } = options(rng, String(days - 1), [String(Math.round(days / 2)), String(days - 2), String(days)]);
      return { d: 5, q: `زهرة في بحيرة تتضاعف مساحتها كل يوم، وتغطي البحيرة كلها في ${days} يومًا. في أي يوم غطّت نصف البحيرة؟`, qe: `A lily doubles its area every day and covers the whole lake in ${days} days. On which day did it cover half the lake?`, o, a,
        e: [`قبل اليوم ${days} كانت تغطي نصف البحيرة، لأنها تتضاعف في اليوم التالي: ${days - 1}.`, `The day before the last one it covered half, because it doubles the next day: day ${days - 1}.`],
        ee: null, s: { t: "traps", kind: "lily", days }, note: "مصيدة تضاعف" };
    }
    if (v === "machines"){
      const m = int(rng, 3, 9), k = m * int(rng, 5, 12);
      const { o, a } = options(rng, String(m), [String(k), String(Math.round(m / 2)), String(m * 2)]);
      return { d: 5, q: `${m} آلات تصنع ${m} قطعة في ${m} دقائق. كم دقيقة تحتاج ${k} آلة لتصنع ${k} قطعة؟`, qe: `${m} machines make ${m} parts in ${m} minutes. How many minutes do ${k} machines need to make ${k} parts?`, o, a,
        e: [`كل آلة تصنع قطعة في ${m} دقائق، فـ${k} آلة تصنع ${k} قطعة في نفس المدة: ${m}.`, `Each machine makes one part in ${m} minutes, so ${k} machines make ${k} parts in the same ${m} minutes.`],
        ee: null, s: { t: "traps", kind: "machines", m, k }, note: "مصيدة معدل" };
    }
    if (v === "workers"){
      const w = int(rng, 2, 6), days = int(rng, 2, 6) * 2, mult = pick(rng, [2, 3]);
      const ans = days / mult;
      if (!Number.isInteger(ans)) return null;
      const { o, a } = options(rng, String(ans), [String(days * mult), String(days - mult), String(days)]);
      return { d: 4, q: `${w} عمال ينجزون عملًا في ${days} أيام. كم يومًا يحتاج ${w * mult} عاملًا بنفس السرعة؟`, qe: `${w} workers finish a job in ${days} days. How many days do ${w * mult} workers need at the same rate?`, o, a,
        e: [`العمل ثابت: ${w} × ${days} = ${w * mult} × ${ans}، فالجواب ${ans} أيام.`, `The work is fixed: ${w} × ${days} = ${w * mult} × ${ans}, so the answer is ${ans} days.`],
        ee: null, s: { t: "traps", kind: "workers", w, days, mult }, note: "مصيدة تناسب" };
    }
    if (v === "count7"){
      const digit = int(rng, 1, 9), upTo = pick(rng, [100, 200]);
      let count = 0;
      for (let n = 1; n <= upTo; n++) count += String(n).split("").filter(c => c === String(digit)).length;
      const { o, a } = options(rng, String(count), numberDistractors(rng, count, 6));
      return { d: 5, q: `كم مرة يظهر الرقم ${digit} في كتابة الأعداد من 1 إلى ${upTo}؟`, qe: `How many times does the digit ${digit} appear when writing the numbers from 1 to ${upTo}?`, o, a,
        e: [`بعدّ كل ظهور للرقم ${digit} من 1 إلى ${upTo} نجد ${count} مرة.`, `Counting every appearance of ${digit} from 1 to ${upTo} gives ${count}.`], ee: null,
        s: { t: "traps", kind: "count7", digit, upTo }, note: "عدّ دقيق" };
    }
    const depth = int(rng, 8, 14), up = int(rng, 2, 4), down = up - 1;
    let day = 0, at = 0;
    while (at < depth){ day++; at += up; if (at >= depth) break; at -= down; if (day > 200) return null; }
    const { o, a } = options(rng, String(day), numberDistractors(rng, day, 3));
    return { d: tier === 1 ? 3 : 5, q: `حلزون في بئر عمقه ${depth} أمتار. يصعد ${up} أمتار في النهار وينزلق ${down} متر في الليل. في أي يوم يخرج من البئر؟`, qe: `A snail in a well ${depth} metres deep climbs ${up} metres by day and slips ${down} metre at night. On which day does it get out?`, o, a,
      e: [`نحسب يومًا بيوم: يخرج في اليوم ${day} قبل أن ينزلق.`, `Day by day: it gets out on day ${day}, before it can slip back.`], ee: null,
      s: { t: "traps", kind: "snail", depth, up, down }, note: "مصيدة عدّ" };
  }
});

/* =====================================================================================
   15. count: counting arrangements, recomputed by formula.
   ===================================================================================== */
family("count", {
  ar: "عدّ واحتمالات", en: "Counting",
  quota: { 1: 14, 2: 14, 3: 12 },
  build(rng, tier){
    if (tier === 1 && rng() < 0.5){
      const per = int(rng, 2, 6), howMany = int(rng, 3, 9);
      const thing = pick(rng, [
        { forms: ["دراجة", "دراجتان", "دراجات"], one: "عجلة", en: "bicycle", itemEn: "wheel", item: ["عجلة واحدة", "عجلتان", "عجلات"] },
        { forms: ["غرفة", "غرفتان", "غرف"], one: "مصباح", en: "room", itemEn: "lamp", item: ["مصباح واحد", "مصباحان", "مصابيح"] },
        { forms: ["طاولة", "طاولتان", "طاولات"], one: "كرسي", en: "table", itemEn: "chair", item: ["كرسي واحد", "كرسيان", "كراسٍ"] }
      ]);
      const ans = per * howMany;
      const { o, a } = options(rng, String(ans), numberDistractors(rng, ans, 6));
      return { d: 2, q: `في ${countAr(howMany, ...thing.forms)}، في كل واحدة ${countAr(per, ...thing.item)}. كم ${thing.one} في المجموع؟`,
        qe: `${howMany} ${thing.en}s, each with ${per} ${thing.itemEn}s. How many ${thing.itemEn}s in total?`, o, a,
        e: [`${howMany} × ${per} = ${ans}.`, `${howMany} × ${per} = ${ans}.`], ee: null, s: { t: "count", kind: "multiply", per, howMany, thing: thing.en }, note: "ضرب بسيط" };
    }
    if (tier <= 2){
      const n = tier === 1 ? int(rng, 3, 6) : int(rng, 5, 9);
      const ans = n * (n - 1) / 2;
      const { o, a } = options(rng, String(ans), [String(n * (n - 1)), String(n), String(ans + n)]);
      return { d: tier === 1 ? 3 : 4, q: `في دوري لكرة القدم ${n} فرق، وكل فريق يلعب مع كل فريق آخر مرة واحدة. كم مباراة في الدوري؟`, qe: `A league has ${n} teams and every team plays every other team once. How many matches are played?`, o, a,
        e: [`كل مباراة تجمع فريقين: ${n} × ${n - 1} ÷ 2 = ${ans}.`, `Each match pairs two teams: ${n} × ${n - 1} ÷ 2 = ${ans}.`], ee: null,
        s: { t: "count", kind: "matches", n }, note: "عدّ أزواج" };
    }
    if (rng() < 0.5){
      const digits = int(rng, 4, 5), len = 3;
      let ans = 1; for (let i = 0; i < len; i++) ans *= digits - i;
      const { o, a } = options(rng, String(ans), numberDistractors(rng, ans, Math.max(4, Math.round(ans / 3))));
      return { d: 6, q: `كم عددًا من ${len} أرقام مختلفة يمكن تكوينه من ${digits} أرقام مختلفة، دون تكرار أي رقم؟`, qe: `How many ${len}-digit numbers with distinct digits can be made from ${digits} different digits?`, o, a,
        e: [`نختار رقمًا لكل موضع: ${Array.from({ length: len }, (_, i) => digits - i).join(" × ")} = ${ans}.`, `Choose a digit for each place: ${Array.from({ length: len }, (_, i) => digits - i).join(" × ")} = ${ans}.`], ee: null,
        s: { t: "count", kind: "perm", digits, len }, note: "عدّ تبديلات" };
    }
    const n = int(rng, 4, 5);
    let ans = 1; for (let i = 2; i <= n; i++) ans *= i;
    const { o, a } = options(rng, String(ans), numberDistractors(rng, ans, Math.max(4, Math.round(ans / 3))));
    return { d: 6, q: `بكم طريقة يمكن جلوس ${n} أشخاص على ${n} مقاعد في صف واحد؟`, qe: `In how many ways can ${n} people sit in a row of ${n} seats?`, o, a,
      e: [`الأول له ${n} اختيارات، ثم ${n - 1}، وهكذا: ${n}! = ${ans}.`, `The first has ${n} choices, then ${n - 1}, and so on: ${n}! = ${ans}.`], ee: null,
      s: { t: "count", kind: "seats", n }, note: "عدّ ترتيبات" };
  }
});

/* =====================================================================================
   16. sets: two overlapping groups, recomputed with inclusion and exclusion.
   ===================================================================================== */
family("sets", {
  ar: "مجموعات وتقاطع", en: "Sets",
  quota: { 1: 8, 2: 12, 3: 10 },
  build(rng, tier){
    const total = int(rng, 24, 40), both = int(rng, 4, 10), onlyA = int(rng, 6, 12), onlyB = int(rng, 6, 12);
    const a = onlyA + both, b = onlyB + both;
    if (a + b - both > total) return null;
    if (tier === 1){
      const neither = total - a;
      const { o, a: idx } = options(rng, String(neither), numberDistractors(rng, neither, 4));
      return { d: 2, q: `في فصل ${total} طالبًا، ${a} منهم يقرأون الإنجليزية. كم طالبًا لا يقرأ الإنجليزية؟`, qe: `In a class of ${total} students, ${a} read English. How many do not read English?`, o, a: idx,
        e: [`${total} − ${a} = ${neither}.`, `${total} − ${a} = ${neither}.`], ee: null, s: { t: "sets", kind: "single", total, a }, note: "طرح بسيط" };
    }
    if (tier === 2){
      const neither = total - (a + b - both);
      const { o, a: idx } = options(rng, String(neither), numberDistractors(rng, neither, 4));
      return { d: 5, q: `في فصل ${total} طالبًا، ${a} يقرأون الإنجليزية و${b} يقرأون الفرنسية، و${both} يقرأون اللغتين. كم طالبًا لا يقرأ أيًّا من اللغتين؟`,
        qe: `In a class of ${total} students, ${a} read English and ${b} read French, and ${both} read both. How many read neither?`, o, a: idx,
        e: [`${a} + ${b} − ${both} = ${a + b - both} يقرأون لغة واحدة على الأقل، والباقي ${neither}.`, `${a} + ${b} − ${both} = ${a + b - both} read at least one language, leaving ${neither}.`], ee: null,
        s: { t: "sets", kind: "neither", total, a, b, both }, note: "تقاطع مجموعتين" };
    }
    /* everyone prefers at least one, so the two groups have to overlap by exactly a + b - total */
    const ans = a + b - total;
    if (ans < 1) return null;
    const { o, a: idx } = options(rng, String(ans), numberDistractors(rng, ans, 4));
    return { d: 6, q: `في مجموعة ${total} شخصًا، ${a} يفضلون الشاي و${b} يفضلون القهوة، وكل واحد منهم يفضل واحدة على الأقل. كم شخصًا يفضل الاثنين؟`,
      qe: `Of ${total} people, ${a} prefer tea and ${b} prefer coffee, and everyone prefers at least one of the two. How many prefer both?`, o, a: idx,
      e: [`${a} + ${b} = ${a + b}، وهذا أكثر من ${total} بـ${ans}، وهم من يفضلون الاثنين.`, `${a} + ${b} = ${a + b}, which is ${ans} more than ${total}: those ${ans} are the ones who prefer both.`], ee: null,
      s: { t: "sets", kind: "both", total, a, b }, note: "تقاطع مجموعتين" };
  }
});

/* =====================================================================================
   17. liar: one culprit, exactly one truthful person. The culprit is found by enumeration,
   and every statement is required: dropping any one of them leaves more than one solution.
   ===================================================================================== */
function liarSolutions(statements, n){
  const out = [];
  for (let culprit = 0; culprit < n; culprit++) for (let honest = 0; honest < n; honest++){
    const truthOf = (s) => {
      if (!s) return null;
      if (s.k === "acc") return culprit === s.who;
      if (s.k === "deny") return culprit !== s.who;
      if (s.k === "liar") return honest !== s.who;
      if (s.k === "honest") return honest === s.who;
      return null;
    };
    const trues = statements.filter(s => truthOf(s) === true).length;
    if (trues === 1 && truthOf(statements[honest]) === true) out.push([culprit, honest]);
  }
  return out;
}
function liarSets(n){
  const pool = [];
  for (let p = 0; p < n; p++){
    const mine = [];
    for (let j = 0; j < n; j++) mine.push({ k: "acc", who: j });
    mine.push({ k: "deny", who: p });
    for (let j = 0; j < n; j++) if (j !== p){ mine.push({ k: "liar", who: j }); mine.push({ k: "honest", who: j }); }
    pool.push(mine);
  }
  const valid = [];
  const idx = new Array(n).fill(0);
  for (;;){
    const statements = idx.map((k, p) => pool[p][k]);
    const sols = liarSolutions(statements, n);
    if (sols.length === 1 && new Set(statements.map(s => s.k + ":" + s.who)).size === n) valid.push(statements);
    let carry = 1;
    for (let p = 0; p < n && carry; p++){
      idx[p]++;
      if (idx[p] < pool[p].length) carry = 0;
      else { idx[p] = 0; carry = 1; }
    }
    if (carry) break;
    if (valid.length > 400) break;
  }
  return valid;
}
function liarBuild(rng, n, d){
  const sets = liarSets(n);
  if (!sets.length) return null;
  const statements = pick(rng, sets);
  const people = sample(rng, NAMES, n);
  const [culprit, honest] = liarSolutions(statements, n)[0];
  const sayAr = (s, p) => {
    if (s.k === "acc") return s.who === p ? `أنا أخذت القلم` : `${people[s.who][0]} أخذ القلم`;
    if (s.k === "deny") return `أنا لم آخذ القلم`;
    if (s.k === "liar") return `${people[s.who][0]} كاذب`;
    return `${people[s.who][0]} صادق`;
  };
  const sayEn = (s, p) => {
    if (s.k === "acc") return s.who === p ? `I took the pen` : `${people[s.who][1]} took the pen`;
    if (s.k === "deny") return `I did not take the pen`;
    if (s.k === "liar") return `${people[s.who][1]} is lying`;
    return `${people[s.who][1]} is telling the truth`;
  };
  const qsAr = statements.map((s, i) => `«${sayAr(s, i)}» ${people[i][0]}`).join("، و");
  const qsEn = statements.map((s, i) => `"${sayEn(s, i)}" ${people[i][1]}`).join(", and ");
  const answer = ar(people[culprit]);
  const { o, a } = options(rng, answer, shuffle(rng, people.filter((_, i) => i !== culprit)).map(ar), n);
  return { d,
    q: `${n === 2 ? "صديقان" : n + " أصدقاء"}: ${people.map(p => p[0]).join(" و")}. أخذ أحدهم قلمًا من المكتب، وواحد فقط منهم صادق. قالوا: ${qsAr}. من أخذ القلم؟`,
    qe: `${n} friends: ${people.map(p => p[1]).join(", ")}. One of them took a pen from the desk, and exactly one of them is telling the truth. They said: ${qsEn}. Who took the pen?`, o, a,
    e: [`${people[honest][0]} هو الصادق الوحيد، ولو كان غيره صادقًا لما صحّت عبارة واحدة، ولو كان الآخذ غير ${people[culprit][0]} لصار الصادق أكثر من واحد.`,
      `${people[honest][1]} is the only truthful one: any other culprit would make more than one statement true, and any other truthful speaker would leave none true.`],
    ee: null, s: { t: "liar", people: people.map(p => p[1]), names: people.map(p => p[0]), statements, n, ask: statements.map(x => x.k + x.who).join(""), sig: n + ":" + statements.map(x => x.k + x.who).join(",") }, note: "استنتاج بالصدق والكذب" };
}
family("liar", {
  ar: "صادق وكاذب", en: "Truth and lies",
  quota: { 1: 0, 2: 14, 3: 12 },
  build(rng, tier){
    return liarBuild(rng, tier === 2 ? 3 : 4, tier === 2 ? 5 : 8);
  }
});

/* =====================================================================================
   18. clock: times and weekdays, recomputed with modular arithmetic.
   ===================================================================================== */
const WEEKDAYS = [["الأحد", "Sunday"], ["الاثنين", "Monday"], ["الثلاثاء", "Tuesday"], ["الأربعاء", "Wednesday"], ["الخميس", "Thursday"], ["الجمعة", "Friday"], ["السبت", "Saturday"]];
family("clock", {
  ar: "وقت وأيام", en: "Time and days",
  quota: { 1: 22, 2: 18, 3: 8 },
  build(rng, tier){
    if (tier === 1){
      const h = int(rng, 1, 11), m = pick(rng, [0, 15, 30, 45]), add = pick(rng, [15, 20, 25, 30, 40, 45, 50]);
      const total = h * 60 + m + add, hh = Math.floor(total / 60) % 12 || 12, mm = total % 60;
      const fmt = (H, M) => `${H}:${String(M).padStart(2, "0")}`;
      const answer = fmt(hh, mm);
      const { o, a } = options(rng, answer, [fmt(hh, (mm + 15) % 60), fmt((hh % 12) + 1, mm), fmt(hh, (mm + 30) % 60)]);
      return { d: 2, q: `الساعة الآن ${fmt(h, m)}. كم تصبح بعد ${add} دقيقة؟`, qe: `It is ${fmt(h, m)} now. What time is it in ${add} minutes?`, o, a,
        e: [`${add} دقيقة تعني ${Math.floor(add / 60)} ساعة و${add % 60} دقيقة، فتصبح ${answer}.`, `${add} minutes is ${Math.floor(add / 60)} hour and ${add % 60} minutes, so the time is ${answer}.`], ee: null,
        s: { t: "clock", kind: "add", h, m, add }, note: "حساب الوقت" };
    }
    if (tier === 2){
      const h1 = int(rng, 6, 11), m1 = pick(rng, [0, 10, 15, 20, 25, 30, 35, 40, 45, 50]), span = int(rng, 35, 175);
      const total = h1 * 60 + m1 + span, hh = Math.floor(total / 60), mm = total % 60;
      const { o, a } = options(rng, String(span), numberDistractors(rng, span, 25));
      return { d: 4, q: `من ${h1}:${String(m1).padStart(2, "0")} إلى ${hh}:${String(mm).padStart(2, "0")}، كم دقيقة مرّت؟`, qe: `From ${h1}:${String(m1).padStart(2, "0")} to ${hh}:${String(mm).padStart(2, "0")}, how many minutes passed?`, o, a,
        e: [`${hh} × 60 + ${mm} = ${total}، ونطرح ${h1 * 60 + m1} فيبقى ${span} دقيقة.`, `${hh} × 60 + ${mm} = ${total}; subtract ${h1 * 60 + m1}, leaving ${span} minutes.`], ee: null,
        s: { t: "clock", kind: "span", h: h1, m: m1, span }, note: "حساب الوقت" };
    }
    const day = int(rng, 0, 6), plus = int(rng, 8, 30);
    const target = WEEKDAYS[(day + plus) % 7];
    const { o, a } = options(rng, ar(target), WEEKDAYS.filter((_, i) => i !== (day + plus) % 7).map(ar));
    return { d: 6, q: `اليوم ${WEEKDAYS[day][0]}. ما اليوم بعد ${plus} يومًا؟`, qe: `Today is ${WEEKDAYS[day][1]}. What day is it in ${plus} days?`, o, a,
      e: [`${plus} ÷ 7 = ${Math.floor(plus / 7)} والباقي ${plus % 7}، فنتقدّم ${plus % 7} أيام من ${WEEKDAYS[day][0]}: ${target[0]}.`, `${plus} days is ${Math.floor(plus / 7)} weeks and ${plus % 7} days, so ${plus % 7} days after ${WEEKDAYS[day][1]} is ${target[1]}.`], ee: null,
      s: { t: "clock", kind: "weekday", day, plus }, note: "حساب الأيام" };
  }
});

/* =====================================================================================
   19. code: a letter carries a number; a word becomes a sum. Recomputable from the alphabet.
   ===================================================================================== */
family("code", {
  ar: "شِفرة الحروف", en: "Letter code",
  quota: { 1: 18, 2: 14, 3: 0 },
  build(rng, tier){
    const off = tier === 1 ? 0 : int(rng, 1, 3);
    const val = l => HIJAI.indexOf(l) + 1 + off;
    const w = pick(rng, LETTER_WORDS.filter(x => x.length <= 5 && !x.includes("ا")));
    const letters = Array.from(w);
    const total = letters.reduce((s, l) => s + val(l), 0);
    if (tier === 2){
      const w2 = pick(rng, LETTER_WORDS.filter(x => x.length <= 4 && !x.includes("ا") && x !== w));
      const total2 = Array.from(w2).reduce((s, l) => s + val(l), 0);
      const answer = String(total + total2);
      const { o, a } = options(rng, answer, numberDistractors(rng, total + total2, 8));
      return { d: 5, q: `في شِفرة، الحرف الأول في الأبجدية = ${1 + off}، والذي يليه = ${2 + off}، وهكذا. ما مجموع «${w}» و«${w2}»؟`,
        qe: `In a code, the first letter of the Arabic alphabet = ${1 + off}, the next = ${2 + off}, and so on. What is the total of «${w}» and «${w2}»?`, o, a,
        e: [`«${w}» = ${letters.map(l => val(l)).join(" + ")} = ${total}، و«${w2}» = ${total2}، والمجموع ${total + total2}.`, `«${w}» = ${total} and «${w2}» = ${total2}, so the total is ${total + total2}.`], ee: null,
        s: { t: "code", kind: "sum2", off, words: [w, w2] }, note: "شِفرة" };
    }
    const answer = String(total);
    const { o, a } = options(rng, answer, numberDistractors(rng, total, 7));
    return { d: 3, q: `في شِفرة، الحرف الأول في الأبجدية = 1، والذي يليه = 2، وهكذا. ما مجموع حروف «${w}»؟`, qe: `In a code, the first letter of the Arabic alphabet = 1, the next = 2, and so on. What is the total of «${w}»?`, o, a,
      e: [`«${w}» = ${letters.map(l => `${l} (${val(l)})`).join(" + ")} = ${total}.`, `«${w}» = ${letters.map(l => val(l)).join(" + ")} = ${total}.`], ee: null,
      s: { t: "code", kind: "sum", off, words: [w] }, note: "شِفرة" };
  }
});
