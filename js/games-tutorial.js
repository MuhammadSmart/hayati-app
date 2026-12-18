/* Tutorials for the Play & Discover mechanics (Issue #37). Each tutorial is the same shape: a short list of labelled steps,
   each one sentence and, where it helps, a small picture drawn from a fixed pattern. The text says why the step works, not
   just what to tap: the nonogram tutorial names the rule that makes a square certain, and the Hanoi one names the recursion
   that turns three discs into two plus one. This file is data and pure helpers: no DOM, no storage. */
(function (root) {
  const P = { filled: "#", empty: ".", marked: "x" };

  const NONOGRAM = {
    ar: "نونوجرام", en: "Nonogram",
    titleAr: "كيف تُلعب نونوجرام", titleEn: "How to play the nonogram",
    steps: [
      {
        ar: "كل صف وكل عمود يحمل أطوال المربّعات المصبوغة فيه، بالترتيب، وبين كل مجموعتين مربّع فارغ على الأقل. في هذا الصف: مجموعتان، واحدة من مربّعين وواحدة من مربّع.",
        en: "Every row and column lists the lengths of its filled runs, in order, with at least one empty square between runs. This row has two runs: one of two squares, one of one.",
        rows: ["##.#."], clueAr: "٢ ١", clueEn: "2 1"
      },
      {
        ar: "إذا كان الرقم أكبر من نصف طول السطر، فالمربّعات في الوسط مؤكّدة مهما كان موضعها. هنا ثلاثة في خمسة: الوسط مصبوغ دائمًا.",
        en: "When a number is more than half the line's length, the middle squares are certain wherever the run sits. Three in a line of five always covers the middle.",
        rows: ["###..", "..###", "..#.."], clueAr: "٣", clueEn: "3"
      },
      {
        ar: "بعد أن تضع مجموعة، اشطب المربّعات التي لا يمكن أن تُصبوغ: الشطب ليس تخمينًا، بل نتيجة أن الصف لا يتّسع لأكثر من ذلك.",
        en: "Once a run is placed, cross out the squares that cannot be filled. Crossing out is not a guess: it follows from the row having no room for more.",
        rows: ["##x.."], clueAr: "٢", clueEn: "2"
      },
      {
        ar: "الصفوف والأعمدة تتقاطع: مربّع واحد قد يكون مؤكّدًا من صفه ومؤكّدًا من عموده. ابدأ بما هو مؤكّد، ثم أعد القراءة، فكل مربّع تثبّته يفتح غيره.",
        en: "Rows and columns meet: a square can be certain from its row and certain from its column. Start with what is certain, then read the clues again, because every square you settle opens another.",
        rows: ["#.#", "#.#", ".#."], clueAr: "١ ١", clueEn: "1 1"
      }
    ]
  };

  /* three discs in seven moves, each step naming why that move is the one that keeps the whole plan on its shortest path */
  const HANOI = {
    ar: "أبراج هانوي", en: "Tower of Hanoi",
    titleAr: "كيف تُلعب أبراج هانوي", titleEn: "How to play Tower of Hanoi",
    steps: [
      { ar: "لنقل ثلاثة أقراص إلى العمود الثالث لا تحاول نقلها معًا: انقل القرصين الصغيرين إلى العمود المساعد أولًا، ثم الأكبر إلى هدفه، ثم الصغيرين فوقه، وكل خطوة أصغر من التي قبلها. الخطوة الأولى: أصغر قرص إلى العمود الثالث.", en: "To move three discs to the third peg, do not move them together: move the two smaller discs onto the spare peg first, then the largest to its home, then the two smaller ones on top, each step smaller than the last. Step one: the smallest disc to the third peg." },
      { ar: "٢. القرص الأوسط إلى العمود الثاني (المساعد).", en: "2. The middle disc to the second, spare peg." },
      { ar: "٣. أصغر قرص فوق الأوسط في العمود المساعد: صار القرصان معًا في مكان واحد.", en: "3. The smallest disc onto the middle one on the spare peg: now the two smaller discs sit together." },
      { ar: "٤. القرص الأكبر إلى العمود الثالث: هدفه، ولا يتحرّك بعدها أبدًا.", en: "4. The largest disc to the third peg, its home, and it never moves again." },
      { ar: "٥. أصغر قرص إلى العمود الأول: أفسحنا مكانًا للأوسط.", en: "5. The smallest disc to the first peg, clearing the way for the middle disc." },
      { ar: "٦. القرص الأوسط إلى العمود الثالث، فوق الأكبر.", en: "6. The middle disc to the third peg, on top of the largest." },
      { ar: "٧. أصغر قرص إلى العمود الثالث. انتهى، في سبع حركات، وهي أقصر طريق ممكن لثلاثة أقراص.", en: "7. The smallest disc to the third peg. Done, in seven moves, which is the shortest possible for three discs." }
    ]
  };

  /* one 4x4, with the cage arithmetic said out loud rather than left to be inferred */
  const KENKEN = {
    ar: "كين كين", en: "KenKen",
    titleAr: "كيف تُلعب كين كين", titleEn: "How to play KenKen",
    steps: [
      { ar: "المربّع لاتيني: كل صف وكل عمود يحمل ١ و٢ و٣ و٤ مرة واحدة، لا أكثر ولا أقل. هذا القيد وحده يحذف كثيرًا من الاحتمالات قبل أي حساب.", en: "The square is Latin: every row and every column holds 1, 2, 3 and 4 exactly once. That constraint alone removes most possibilities before any arithmetic." },
      { ar: "كل قفص يحمل رقمًا وعملية. «٦+» يعني أن مجموع مربّعات القفص ستة، و«٢٤×» يعني أن حاصل ضربها أربعة وعشرون، و«١−» يعني أن الفرق بين مربّعين واحد، و«٢÷» يعني أن أحدهما ضعف الآخر.", en: "Every cage carries a number and an operation. «6+» means its squares add up to six, «24×» means they multiply to twenty-four, «1−» means two squares differ by one, and «2÷» means one is twice the other." },
      { ar: "ابدأ بالقفص الذي لا يحتمل إلا احتمالًا واحدًا: قفص من مربّع واحد رقمه هو نفسه، وقفص «٦+» من ثلاث خانات في ٤×٤ لا يمكن إلا أن يكون ١ و٢ و٣ بترتيب ما.", en: "Start with the cage that admits only one reading: a single-square cage is that number, and a «6+» cage of three squares in a 4x4 can only be 1, 2 and 3 in some order." },
      { ar: "ثم استعمل التقاطع: إذا كان الرقم لا يمكن أن يكون في أي مربّع آخر من صفه أو عموده، فهو هناك. كل رقم تثبّته يقلّل احتمالات جيرانه، فعد إلى الأقفاص التي وقفت عندها.", en: "Then use the crossing: if a number cannot be anywhere else in its row or column, it belongs there. Every number you settle narrows its neighbours, so go back to the cages you had to leave." }
    ]
  };

  /* one worked clue on the first round's code 2 1 3, then the rule that makes every next guess a deduction */
  const MASTERMIND = {
    ar: "الكود السرّي", en: "Mastermind",
    titleAr: "كيف تُلعب الكود السرّي", titleEn: "How to play Mastermind",
    steps: [
      { ar: "الكود أرقام مخفية، وقد يتكرّر الرقم. بعد كل محاولة تأخذ رقمين فقط: كم رقمًا في مكانه الصحيح، وكم رقمًا آخر موجود في الكود في مكان مختلف. لا يُقال لك أيّ الأرقام هي.", en: "The code is hidden digits, and a digit may repeat. After each guess you get two numbers only: how many digits are in the right place, and how many more are in the code but elsewhere. You are not told which digits they are." },
      { ar: "مثال: الكود ٢١٣ والمحاولة ١١٢. الـ١ الثاني في مكانه، فهذا «١ في مكانه». والـ٢ موجود في الكود في مكان آخر، فهذا «١ في مكان آخر». الـ١ الأول لا يُحسب مرّتين، لأن الكود فيه ١ واحد فقط.", en: "Example: the code is 213 and the guess is 112. The second 1 is in place, so that is «1 in place». The 2 is in the code but elsewhere, so that is «1 elsewhere». The first 1 is not counted twice, because the code holds only one 1." },
      { ar: "الإجابة «٠ في مكانه · ٠ في مكان آخر» ليست خسارة: هي تحذف كل أرقام المحاولة من الكود دفعة واحدة، وقد تكون أنفع إجابة في الجولة.", en: "The answer «0 in place · 0 elsewhere» is not a loss: it removes every digit of that guess from the code at once, and can be the most useful answer of the round." },
      { ar: "القاعدة التي تكفي: اجعل كل محاولة جديدة كودًا كان سيعطي نفس الإجابات التي أخذتها. الكود الذي لا يوافقها لا يمكن أن يكون السرّ. «تلميح» يقترح كودًا يوافقها كلها وتقول كم كودًا ما زال ممكنًا.", en: "The rule that is enough: make every new guess a code that would have given the same answers you got. A code that does not fit them cannot be the secret. «A hint» offers a code that fits them all and says how many codes are still possible." }
    ]
  };

  /* the goal and the two moves to look at first, then what the opponent's reply and the two help buttons do */
  const CHESS = {
    ar: "ألغاز الشطرنج", en: "Chess puzzles",
    titleAr: "كيف تُحلّ ألغاز الشطرنج", titleEn: "How to solve the chess puzzles",
    steps: [
      { ar: "كل لغز وضعٌ حقيقي، والمطلوب مكتوب فوق الرقعة: كش مات في نقلة أو نقلتين، والطرف الذي عليه الدور. الكش مات أن يكون الملك مهدَّدًا ولا نقلة تنقذه.", en: "Every puzzle is a real position, and the goal is written above the board: mate in one or in two, and whose turn it is. Checkmate means the king is attacked and no move saves it." },
      { ar: "اضغط القطعة ثم المربّع الذي تريده. افحص أولًا النقلات التي تكشّ الملك، ثم التي تأسر: هي أقلّ عددًا من غيرها، فتنتهي منها بسرعة.", en: "Tap a piece, then its square. Look first at the moves that give check, then at the captures: there are fewer of them than the rest, so you get through them quickly." },
      { ar: "في لغز النقلتين يردّ الخصم بأفضل دفاع بعد نقلتك الأولى، ثم تكمل أنت. «تلميح» يضيء القطعة التي تتحرّك، وبعد الحل يظهر اسم النمط وشرحه.", en: "In a mate in two the opponent answers your first move with the best defence, then you finish. «Hint» lights up the piece to move, and once it is solved the pattern's name and explanation appear." }
    ]
  };

  /* the rule, the one way of looking that settles most cells, then what the buttons under the grid do */
  const SUDOKU = {
    ar: "سودوكو", en: "Sudoku",
    titleAr: "كيف تُلعب سودوكو", titleEn: "How to play Sudoku",
    steps: [
      { ar: "الشبكة ٩×٩ مقسومة إلى تسعة مربّعات ٣×٣. ضع الأرقام من ١ إلى ٩ بحيث لا يتكرّر رقم في صف ولا في عمود ولا في مربّع. الأرقام المعطاة ثابتة.", en: "The 9x9 grid is split into nine 3x3 boxes. Place the digits 1 to 9 so that no digit repeats in a row, a column or a box. The given digits stay as they are." },
      { ar: "ابحث عن خانة لا يناسبها إلا رقم واحد: انظر إلى الأرقام الموجودة في صفّها وعمودها ومربّعها، وما لم يظهر منها هو الممكن. أو خذ رقمًا وابحث عن المكان الوحيد الذي يقبله في مربّع.", en: "Look for a cell that only one digit fits: check the digits already in its row, column and box, and what is missing is what is possible. Or take one digit and find the only place a box can take it." },
      { ar: "اختر خانة ثم رقمًا. «ملاحظات» تكتب الاحتمالات صغيرة حين لا تكون متأكدًا، و«أظهر التعارض» يبيّن الأرقام المتكرّرة، و«تلميح» يملأ خانة واحدة بالرقم الصحيح.", en: "Pick a cell, then a digit. «Notes» pencils in the possibilities while you are unsure, «Show conflicts» marks repeated digits, and «Hint» fills one cell with the right digit." }
    ]
  };

  /* what a root is, how to find it by taking away the added letters, then the second mode */
  const WORDS = {
    ar: "كلمات", en: "Arabic words",
    titleAr: "كيف تُلعب كلمات", titleEn: "How to play Arabic words",
    steps: [
      { ar: "أغلب الكلمات العربية تُبنى من جذر من ثلاثة حروف أصلية، وتُضاف إليه حروف تصنع كلمات كثيرة: كتب وكاتب ومكتبة ومكتوب كلها من الجذر ك ت ب.", en: "Most Arabic words are built on a root of three original letters, with added letters that make many words: كتب, كاتب, مكتبة and مكتوب all come from the root ك ت ب." },
      { ar: "لتجد الجذر احذف الحروف الزائدة، وأكثرها م وت وا وة، وما بقي من حروف أصلية بترتيبها هو الجذر: «مدرسة» ← د ر س. الترتيب مهم، فـ«ر د س» ليس الجذر.", en: "To find the root, take away the added letters, most often م, ت, ا and ة, and the original letters left, in their order, are the root: «مدرسة» gives د ر س. The order matters: ر د س is not the root." },
      { ar: "في «الحرف الناقص» اختر الحرف الذي يكمل كلمة حقيقية، فالاختيارات الأخرى لا تصنع كلمة. وبعد كل إجابة تظهر الكلمة ومعناها.", en: "In «The missing letter», pick the letter that completes a real word; the other options make no word. After every answer the word and its meaning appear." }
    ]
  };

  /* the pairs, why there is no rush, and the one habit that wins: open a new card first */
  const MEMORY = {
    ar: "ذاكرة", en: "Memory",
    titleAr: "كيف تُلعب ذاكرة", titleEn: "How to play Memory",
    steps: [
      { ar: "اختر نوعًا وعدد البطاقات، ثم اقلب بطاقتين في كل محاولة. لكل بطاقة زوج واحد: كلمة ومعناها، أو رمز وعنصره، أو دولة وعاصمتها.", en: "Pick a theme and how many cards, then turn over two cards each try. Every card has one partner: a word and its meaning, a symbol and its element, or a country and its capital." },
      { ar: "إذا كانتا زوجًا بقيتا مكشوفتين. وإذا لم تكونا بقيتا ظاهرتين حتى تضغط بطاقة أخرى، فلا مؤقّت يسابقك.", en: "If they match, they stay face up. If not, they stay showing until you tap another card, so there is no timer to race." },
      { ar: "تذكّر مكان كل بطاقة رأيتها ولو لم تطابق. اقلب أولًا بطاقة لم ترها، فإن كنت قد رأيت زوجها من قبل فاقلبه هو.", en: "Remember where every card you have seen sits, even when it did not match. Turn over a card you have not seen first; if you have already seen its partner, turn that one next." }
    ]
  };

  /* levels and the explanation, two ways in for the two kinds of question, then skipping and stopping */
  const LOGIC = {
    ar: "تحدّي منطق", en: "Logic challenges",
    titleAr: "كيف تُلعب تحدّي منطق", titleEn: "How to play the logic challenges",
    steps: [
      { ar: "اختر المستوى: سهل أو متوسط أو صعب أو من الكل. يأتي سؤال بعد سؤال، تختار إجابته من الاختيارات، وبعدها يظهر الشرح صحّت إجابتك أم لا.", en: "Pick a level: easy, medium, hard or mixed. Questions come one after another; you pick the answer from the options, and the explanation appears whether you were right or not." },
      { ar: "في المتتاليات ابحث عن الفرق بين كل حدّين، فإن لم يثبت فابحث عن النسبة أو عن نمط يتكرّر. وفي أسئلة الاستنتاج رتّب المعطيات أولًا قبل أن تختار.", en: "In a sequence, look at the difference between each pair of terms; if it is not constant, look for a ratio or a repeating pattern. In a deduction question, put the facts in order before you pick." },
      { ar: "«مش عارف، عدّي» ينقلك إلى السؤال التالي، و«وقّف هنا» يحفظ مكانك، فتكمل لاحقًا من حيث وقفت.", en: "«Not sure, skip» takes you to the next question, and «Stop here» keeps your place, so you can pick up later where you stopped." }
    ]
  };

  const TUTORIALS = { nonogram: NONOGRAM, hanoi: HANOI, kenken: KENKEN, mastermind: MASTERMIND, chess: CHESS, sudoku: SUDOKU, words: WORDS, memory: MEMORY, logic: LOGIC };

  /* the small picture a step may carry: a pattern per row, '?' for "certain once you count" and 'x' for crossed out */
  const rowsOf = step => (step && step.rows) || [];
  const cellClass = ch => (ch === P.filled ? "on" : ch === P.marked ? "x" : ch === "?" ? "q" : "");

  root.HayatiTutorials = { TUTORIALS, rowsOf, cellClass };
  if (typeof module !== "undefined" && module.exports) module.exports = root.HayatiTutorials;
})(typeof window !== "undefined" ? window : globalThis);
