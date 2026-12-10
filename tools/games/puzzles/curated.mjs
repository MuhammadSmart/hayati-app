// The 20 hand-written logic puzzles that shipped in js/games.js, moved here unchanged so the whole bank has one home.
// Only the tier is new: it is the difficulty each puzzle was always played at (a one-step rule is easy, a two-step rule or
// a rate question is medium, a disguised rule or a trap is hard). solve.mjs re-solves every one of them from its rule or
// check, exactly as tools/games/verify.mjs did before, and the ids stay the same so a saved round still resolves.
export const CURATED = [
 {
  "id": "l01",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "24",
   "32",
   "30",
   "64"
  ],
  "answer": 1,
  "ex": [
   "كل رقم ضعف الذي قبله: 16 × 2 = 32.",
   "Each number doubles the one before: 16 × 2 = 32."
  ],
  "seq": [
   2,
   4,
   8,
   16
  ],
  "rule": {
   "t": "geom",
   "a": 2,
   "r": 2
  }
 },
 {
  "id": "l02",
  "t": 1,
  "d": 2,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "18",
   "19",
   "20",
   "21"
  ],
  "answer": 1,
  "ex": [
   "نضيف 4 في كل خطوة: 15 + 4 = 19.",
   "Add 4 each step: 15 + 4 = 19."
  ],
  "seq": [
   3,
   7,
   11,
   15
  ],
  "rule": {
   "t": "arith",
   "a": 3,
   "d": 4
  }
 },
 {
  "id": "l03",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "30",
   "35",
   "36",
   "49"
  ],
  "answer": 2,
  "ex": [
   "مربعات الأعداد: 1², 2², 3², 4², 5²، والتالي 6² = 36.",
   "Square numbers: 1², 2², 3², 4², 5², so next is 6² = 36."
  ],
  "seq": [
   1,
   4,
   9,
   16,
   25
  ],
  "rule": {
   "t": "squares",
   "from": 1
  }
 },
 {
  "id": "l04",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "11",
   "12",
   "13",
   "15"
  ],
  "answer": 2,
  "ex": [
   "كل رقم مجموع الرقمين قبله: 5 + 8 = 13 (متتالية فيبوناتشي).",
   "Each number is the sum of the two before it: 5 + 8 = 13 (the Fibonacci sequence)."
  ],
  "seq": [
   1,
   1,
   2,
   3,
   5,
   8
  ],
  "rule": {
   "t": "fib",
   "a": 1,
   "b": 1
  }
 },
 {
  "id": "l05",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "12",
   "13",
   "14",
   "15"
  ],
  "answer": 1,
  "ex": [
   "الأعداد الأولية بالترتيب، وبعد 11 يأتي 13.",
   "The prime numbers in order; after 11 comes 13."
  ],
  "seq": [
   2,
   3,
   5,
   7,
   11
  ],
  "rule": {
   "t": "primes"
  }
 },
 {
  "id": "l06",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "20",
   "21",
   "22",
   "25"
  ],
  "answer": 1,
  "ex": [
   "الفرق يزيد واحدًا كل مرة: +2، +3، +4، +5، ثم +6 فيكون 21.",
   "The gap grows by one each time: +2, +3, +4, +5, then +6 gives 21."
  ],
  "seq": [
   1,
   3,
   6,
   10,
   15
  ],
  "rule": {
   "t": "tri"
  }
 },
 {
  "id": "l07",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "64",
   "65",
   "66",
   "67"
  ],
  "answer": 2,
  "ex": [
   "نطرح 10 ثم 9 ثم 8، فالتالي نطرح 7: 73 − 7 = 66.",
   "Subtract 10, then 9, then 8, so next subtract 7: 73 − 7 = 66."
  ],
  "seq": [
   100,
   90,
   81,
   73
  ],
  "rule": {
   "t": "diff",
   "a": 100,
   "d": -10,
   "step": 1
  }
 },
 {
  "id": "l08",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "36",
   "40",
   "42",
   "44"
  ],
  "answer": 2,
  "ex": [
   "1×2، 2×3، 3×4، 4×5، 5×6، والتالي 6×7 = 42.",
   "1×2, 2×3, 3×4, 4×5, 5×6, so next is 6×7 = 42."
  ],
  "seq": [
   2,
   6,
   12,
   20,
   30
  ],
  "rule": {
   "t": "pronic"
  }
 },
 {
  "id": "l09",
  "t": 3,
  "d": 6,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "48",
   "96",
   "120",
   "144"
  ],
  "answer": 2,
  "ex": [
   "نضرب في 2 ثم 3 ثم 4، فالتالي نضرب في 5: 24 × 5 = 120.",
   "Multiply by 2, then 3, then 4, so next multiply by 5: 24 × 5 = 120."
  ],
  "seq": [
   1,
   2,
   6,
   24
  ],
  "rule": {
   "t": "fact"
  }
 },
 {
  "id": "l10",
  "t": 3,
  "d": 6,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "8",
   "16",
   "22",
   "33"
  ],
  "answer": 2,
  "ex": [
   "نضرب في 2 ثم نطرح 3 بالتناوب: 11 × 2 = 22.",
   "Alternately multiply by 2 and subtract 3: 11 × 2 = 22."
  ],
  "seq": [
   5,
   10,
   7,
   14,
   11
  ],
  "rule": {
   "t": "alt",
   "a": 5,
   "ops": [
    [
     "*",
     2
    ],
    [
     "-",
     3
    ]
   ]
  }
 },
 {
  "id": "l11",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الرقم التالي؟",
   "What comes next?"
  ],
  "options": [
   "100",
   "121",
   "125",
   "128"
  ],
  "answer": 2,
  "ex": [
   "مكعبات الأعداد: 1³, 2³, 3³, 4³، والتالي 5³ = 125.",
   "Cube numbers: 1³, 2³, 3³, 4³, so next is 5³ = 125."
  ],
  "seq": [
   1,
   8,
   27,
   64
  ],
  "rule": {
   "t": "cubes",
   "from": 1
  }
 },
 {
  "id": "l12",
  "t": 3,
  "d": 6,
  "kind": "seq",
  "q": [
   "ما الحد التالي؟ (اقرأ كل حد بصوت عالٍ)",
   "What comes next? (read each term aloud)"
  ],
  "options": [
   "1112221",
   "312211",
   "221112",
   "13112221"
  ],
  "answer": 1,
  "ex": [
   "كل حد يصف الذي قبله: 111221 فيه ثلاثة 1، واثنان 2، وواحد 1، فيصير 312211.",
   "Each term describes the one before: 111221 has three 1s, two 2s, one 1, giving 312211."
  ],
  "seq": [
   "1",
   "11",
   "21",
   "1211",
   "111221"
  ],
  "rule": {
   "t": "looksay",
   "a": "1"
  }
 },
 {
  "id": "l13",
  "t": 2,
  "d": 4,
  "kind": "seq",
  "q": [
   "ما الحد التالي؟",
   "What comes next?"
  ],
  "options": [
   "DV",
   "DW",
   "EW",
   "CW"
  ],
  "answer": 1,
  "ex": [
   "الحرف الأول يتقدّم في الأبجدية الإنجليزية، والثاني يرجع من آخرها: D ثم W.",
   "The first letter moves forward through the alphabet and the second moves back from the end: D and W."
  ],
  "seq": [
   "AZ",
   "BY",
   "CX"
  ],
  "rule": {
   "t": "letters"
  }
 },
 {
  "id": "l14",
  "t": 1,
  "d": 2,
  "kind": "seq",
  "q": [
   "ما الشكل التالي؟",
   "Which shape comes next?"
  ],
  "options": [
   "▲",
   "■",
   "●",
   "◆"
  ],
  "answer": 1,
  "ex": [
   "الأشكال الثلاثة تتكرّر بنفس الترتيب، وبعد المثلث يأتي المربع.",
   "The three shapes repeat in the same order; after the triangle comes the square."
  ],
  "seq": [
   "▲",
   "■",
   "●",
   "▲",
   "■",
   "●",
   "▲"
  ],
  "rule": {
   "t": "cycle",
   "items": [
    "▲",
    "■",
    "●"
   ]
  }
 },
 {
  "id": "l15",
  "t": 1,
  "d": 2,
  "kind": "deduce",
  "q": [
   "أحمد أطول من سامي، وسامي أطول من علي. من الأقصر؟",
   "Ahmad is taller than Sami, and Sami is taller than Ali. Who is the shortest?"
  ],
  "options": [
   [
    "أحمد",
    "Ahmad"
   ],
   [
    "سامي",
    "Sami"
   ],
   [
    "علي",
    "Ali"
   ],
   [
    "لا يمكن المعرفة",
    "Can't tell"
   ]
  ],
  "answer": 2,
  "ex": [
   "الترتيب من الأطول: أحمد ثم سامي ثم علي، فعلي الأقصر.",
   "From tallest: Ahmad, then Sami, then Ali, so Ali is the shortest."
  ],
  "check": {
   "t": "order",
   "names": [
    "أحمد",
    "سامي",
    "علي"
   ],
   "taller": [
    [
     0,
     1
    ],
    [
     1,
     2
    ]
   ],
   "ask": "min"
  }
 },
 {
  "id": "l16",
  "t": 2,
  "d": 4,
  "kind": "deduce",
  "q": [
   "إذا كان بعد غدٍ يوم الجمعة، فماذا كان أمس؟",
   "If the day after tomorrow is Friday, what day was yesterday?"
  ],
  "options": [
   [
    "الاثنين",
    "Monday"
   ],
   [
    "الثلاثاء",
    "Tuesday"
   ],
   [
    "الأربعاء",
    "Wednesday"
   ],
   [
    "الخميس",
    "Thursday"
   ]
  ],
  "answer": 1,
  "ex": [
   "بعد غد الجمعة يعني أن اليوم الأربعاء، فأمس كان الثلاثاء.",
   "If the day after tomorrow is Friday, today is Wednesday, so yesterday was Tuesday."
  ],
  "check": {
   "t": "day",
   "known": 5,
   "knownOffset": 2,
   "ask": -1
  }
 },
 {
  "id": "l17",
  "t": 1,
  "d": 2,
  "kind": "deduce",
  "q": [
   "في سباق، تجاوزتَ المتسابق الذي في المركز الثاني. في أي مركز أنت الآن؟",
   "In a race you overtake the runner in second place. What place are you in now?"
  ],
  "options": [
   [
    "الأول",
    "First"
   ],
   [
    "الثاني",
    "Second"
   ],
   [
    "الثالث",
    "Third"
   ],
   [
    "الأخير",
    "Last"
   ]
  ],
  "answer": 1,
  "ex": [
   "أخذت مكان من تجاوزته، وهو الثاني. الأول ما زال أمامك.",
   "You take the place of the runner you passed, which is second. The leader is still ahead."
  ],
  "check": {
   "t": "race",
   "passed": 2
  }
 },
 {
  "id": "l18",
  "t": 2,
  "d": 4,
  "kind": "deduce",
  "q": [
   "عمر الأب 40 سنة وعمر ابنه 10 سنوات. بعد كم سنة يصير عمر الأب ضعف عمر ابنه؟",
   "A father is 40 and his son is 10. In how many years will the father be twice the son's age?"
  ],
  "options": [
   "10",
   "15",
   "20",
   "30"
  ],
  "answer": 2,
  "ex": [
   "بعد 20 سنة: الأب 60 والابن 30، و60 ضعف 30.",
   "In 20 years the father is 60 and the son 30, and 60 is twice 30."
  ],
  "check": {
   "t": "age",
   "father": 40,
   "son": 10
  }
 },
 {
  "id": "l19",
  "t": 2,
  "d": 4,
  "kind": "deduce",
  "q": [
   "الساعة الآن 9:00. كم ستكون بعد 500 دقيقة؟",
   "It is 9:00 now. What time will it be in 500 minutes?"
  ],
  "options": [
   "4:20",
   "5:20",
   "5:40",
   "6:20"
  ],
  "answer": 1,
  "ex": [
   "500 دقيقة = 8 ساعات و20 دقيقة، و9:00 + 8:20 = 5:20.",
   "500 minutes is 8 hours 20 minutes, and 9:00 + 8:20 = 5:20."
  ],
  "check": {
   "t": "clock",
   "h": 9,
   "m": 0,
   "add": 500
  }
 },
 {
  "id": "l20",
  "t": 2,
  "d": 4,
  "kind": "deduce",
  "q": [
   "5 آلات تصنع 5 قطع في 5 دقائق. كم دقيقة تحتاج 100 آلة لتصنع 100 قطعة؟",
   "5 machines make 5 parts in 5 minutes. How many minutes do 100 machines need to make 100 parts?"
  ],
  "options": [
   "1",
   "5",
   "20",
   "100"
  ],
  "answer": 1,
  "ex": [
   "كل آلة تصنع قطعة في 5 دقائق، فـ100 آلة تصنع 100 قطعة في نفس الدقائق الخمس.",
   "Each machine makes one part in 5 minutes, so 100 machines make 100 parts in the same 5 minutes."
  ],
  "check": {
   "t": "rate",
   "machines": 5,
   "parts": 5,
   "minutes": 5,
   "machines2": 100,
   "parts2": 100
  }
 }
];
