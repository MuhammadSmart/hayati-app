# Concept C: design passes

Every pass: real screenshots with `tools/shot.js`, looked at with the Read tool, problems named, fixed, re-shot.
Paths are relative to `docs/quran-journey/c-design/`.

## Pass 0: complete first version

All 14 screens render for all 11 fixtures. A sweep of 154 screen/fixture pairs at 390 px had no runtime errors and no
horizontal overflow. The shot tool flagged three small targets (a 43 px link in the facts, the 16 px «لا» on suggestions,
the 40 px «الكل» quick pick).

Shots: `shots/c/pass0/` (wird-multi, wird-multi-full, wird-first, wird-returning-full, wird-multi-1440, hifz-scattered-full,
plans-multi-full, builder-last5, preview-multi-full, mushaf-partial, mushaf-partial-1440, guided-multi, recite-multi,
journey-multi-full).

## Pass 1: information architecture

Problems seen in pass 0:

1. **Desktop وردي** (`pass0/wird-multi-1440.jpg`): the app's main column is only about 970 px beside the side nav, so the
   middle pane (session preview) was about 230 px wide. The opening ayahs wrapped every two or three words, and the
   range tint covered the whole preview, although all of it is the session.
2. **Returning** (`pass0/wird-returning-full.jpg`): the recovery choices sat below «بعدها» and the tight control, as an
   open list of five options. It was the main decision of the day, but it came after the routine items.
3. **Completed day** (scratch shot of `s=complete`): the same Zād completion sentence appeared twice, once in the
   top Zād line and once in the "recorded" line.
4. **محفوظي** (`pass0/hifz-scattered-full.jpg`): every cell said «غير م...» or «محف...» (truncated). On phones the
   live review («هتضيف … آية جديدة») was below the fold, far from the map where the selection is made.
5. **خطتي** (`pass0/plans-multi-full.jpg`): the phone rows began a line with «·», showed «تخلص: —» and «شغالة» inside
   the «شغالة» group, and the five starting modes were listed again under the plans, duplicating the header's «خطة جديدة».
6. **Builder** (`pass0/builder-last5.jpg`): on a phone, the five plan kinds filled the first screen, and the
   material tabs scrolled sideways («المصحف كله» was cut off).
7. **رحلتي** (`pass0/journey-multi-full.jpg`, 3149 px): the ledger (calendar, log) came after coverage and cycles. A
   «الأسبوع الجاي» list repeated وردي's 7-day load in a muddled inline form.
8. **Mushaf side panel** (`pass0/mushaf-partial-1440.jpg`): the previous/next row overflowed its 300 px column
   («المقطع» was clipped). «سجّل اللي خلصته» came after navigation and the timer. Prev/next only stepped pages, even in a
   linking session made of four passages.
9. **Zād library** (scratch shot, 4663 px): 30 items in one undifferentiated list. Verses and hadith were buried under 23
   drafts.

Fixes:

1. At app width ≥1100 the panes are sized for the real main column: 300–340 px agenda, a fluid preview, a 260 px
   inspector. The preview shows two opening ayahs with no tint.
2. Recovery is now a calm «مكانك محفوظ» card directly under the now strip. It states the default (continue from the last
   place) and keeps the five previewed choices behind one «طرق تانية للرجوع» disclosure. A non-default choice is named in the card.
3. The top Zād line is hidden while the completion line shows.
4. Cells carry short labels («كامل» / «جزئي»). An unrecorded cell shows only the empty ring; its name stays in the
   aria-label and the legend. Quick picks are at least 44 px. On phones, a sticky selection bar under the map shows the
   live counts and «راجع وطبّق», which jumps to the inspector.
5. Empty and redundant cells are dropped on phones, and the state line appears only when it says something (missed days,
   as a fact over 30 days). The duplicate mode list is gone.
6. The chosen plan kind collapses to one line with «غيّر» on phones. The material sources are a wrapping 3+2 grid.
7. The journey opens with the calendar and the log. Coverage, cycles, the consolidation queue, the notebook, reading
   and Zād sit beside them on desktop and after them on phones. The coming-week list was removed (it lives in وردي).
8. Panel order: passage → confirmed/open → «روح للآية الجاية» → **record** → navigation → timer → mode → view tools.
   Navigation is a 44 px icon stepper with a centred label. It steps by passage when the session has several («المقطع 1
   من 4 · الكهف 21–25»), and by page otherwise.
9. The library is grouped into four titled sections (آيات، أحاديث، نصايح، كلام حياتي), three of each, with «كل … (N)»
   links. 2266 px instead of 4663.

After: `shots/c/pass1/` (wird-multi-1440, wird-returning, complete-done, hifz-scattered-sel, plans-multi-full,
plans-multi, builder-last5, journey-multi-full, mushaf-partial-1440, mushaf-linking-1440, zad-multi-full).

## Pass 2: visual composition

Problems seen in pass 1 shots:

1. Every heading that the harness focuses on a new screen («وردي», «جلسة في المصحف», «خطة جديدة», «التسميع الذاتي») had a
   heavy focus box around it (`pass1/wird-returning.jpg`, `pass1/mushaf-linking-1440.jpg`).
2. A pressed segment was a solid black block. Zād, the journey and محفوظي showed two or three of them, so the screen had
   more than one dark surface (`pass1/zad-multi-full.jpg`, `pass1/hifz-scattered-sel.jpg`).
3. Each queue row ended with a bordered «ابدأ ▶» button, which made a column of identical pills under the strip's own
   filled button (`pass0/wird-multi.jpg`).
4. The desktop preview sample was still a tall block at 22 px (`pass1/wird-multi-1440.jpg`).
5. Notebook entries carried two full outlined buttons each. The filter row scrolled sideways and hid «ملاحظة من المحفظ».
6. In the Zād library, the advice and Hayati's own words looked identical; only verses and hadith had a marker.
7. On a desktop at 1440 (`pass2/plans-multi-1440.jpg`, first take), the plan table's minimum column widths were wider
   than the main column, and the page overflowed sideways (the shot tool reported OVERFLOW 1474).
8. The full preview screen said «معاينة الخطة» and then «المعاينة» again.
9. The facts link («الخطة», 43 px) and the suggestions' «لا» (16 px) were below 44 px.

Fixes:

1. Headings drop the ring on programmatic focus (they are not controls). Interactive focus rings are unchanged.
2. A pressed segment is now `--accent-soft` with an emerald underline. The hifz selection bar uses the hero's
   `--night` with `--paper-ink`, so each screen keeps exactly one dark surface.
3. Row actions are quiet emerald text with a small play icon; the strip keeps the one filled button.
4. The preview sample is 20 px with tighter padding.
5. Notebook actions are text links. The filter is a wrapping grid of chips, all five visible.
6. Each kind has its own edge: brass (verses), double ink (hadith), blue `--mosque` (advice), none (Hayati's drafts, in
   `--ink-2`). The group headings carry a matching square.
7. The plan table's columns shrink to fit (140/84/100/110/84/76/84/44 minimum, 10 px gaps). No overflow at 1440 or 1024.
8. The duplicate heading is hidden on the preview screen.
9. «خطتي» and «مش دلوقتي» are at least 44 px; the dismiss link names the passage in its aria-label.

After: `shots/c/pass2/` (wird-multi, wird-multi-full, wird-multi-1440, hifz-scattered-sel, hifz-hafiz-1440,
notebook-multi, zad-multi, journey-multi-1440, plans-multi-1440, plans-paused-1024, builder-multi-1440, preview-multi-full).

## Pass 3: interaction and emotional experience

Before: `shots/c/pass3/before-*.jpg` (lighter, tight-open, recovery-open, confirm, partial, paused, done, heroes, zmenu).

Problems:

1. **The strip ignored the day's state.** In the hero gallery (`before-heroes.jpg`), "next session", "half-done",
   "lighter day" and "revision only" all showed the same «الكهف 21–40 · ابدأ». A session already half confirmed
   (`before-partial.jpg`) sat third in the list behind a fresh start. A paused new-memorization plan was mentioned only
   far below the fold, and the lighter amount appeared only as a long gold line inside one row.
2. **«يوم أخف» could be a no-op.** For the linking plan, half of «5 صفحات» materialised to the same passages, so the
   preview read «الكهف 21–40 بدل الكهف 21–40». After applying, the option disappeared (so did its undo), and the row
   kept the full estimate (14 min for half the pages).
3. **The tight control said only «اتطبّق اختيار»**, not which choice.
4. **The Zād menu floated over the strip** (`before-zmenu.jpg`): a popover covering the one dark surface, which is the
   kind of overlay the brief rules out.
5. **The recovery plan picker scrolled sideways** and hid the third plan (`before-recovery-open.jpg`).
6. **Transitions:** after confirming, the strip still said «الآن» as if nothing had happened. Confirmed new
   memorization did not say it had been added to محفوظي.

Fixes:

1. A session in progress is the strip's session: «كمّل اللي بدأته · مراجعة المحفوظ القديم», «اتأكد البقرة 141–150 ·
   فاضل البقرة 151–160», and the primary «كمّل من الآية 151». The duplicate count was removed from its facts. A
   one-line **day note** under the strip says what is different today: «يوم أخف في «مراجعة البقرة»: 10 آيات بدل 20 آية.
   بكرة يرجع لمقداره.» or ««حفظ سورة الكهف» متوقف مؤقتًا؛ الربط والمراجعة مكملين.» with «استأنف». It appears in the
   gallery too. The row flag is shortened to «يوم أخف».
2. «يوم أخف» goes to the first open session whose half amount really is smaller (checked by materialising it). Once
   applied it stays listed with «رجّعها», «بدل» shows the model's own full portion, and the estimate comes from
   `HayatiPlan.load` with the lighter session included (7 min instead of 14).
3. The control reads «اتطبّق: يوم أخف» (or the choice that was made).
4. The menu opens in place under its line, as a row of quiet actions; nothing covers the strip.
5. The plan picker wraps, so every plan is visible.
6. After a confirmation, the strip's kicker becomes «اللي بعدها». The recorded line says «اتسجّلت واتضافت لمحفوظي»
   when new memorization was added.

After: `shots/c/pass3/after-*.jpg` (lighter, tight-applied, recovery-open, partial, paused, zmenu, heroes).

## Pass 4: Mushaf and Quran usability

Before: `shots/c/pass4/before-*.jpg` (mushaf-phone, mushaf-sheet, mushaf-focus, guided, recite, mushaf-free), plus
`pass1/mushaf-partial-1440.jpg`.

Problems:

1. **White notches in the session wash.** The tint was painted per ayah span, and the space after each ayah was left
   unpainted, so every ayah end showed a white gap in the green/gold band (most visible at 1440 and in recite).
2. **The current ayah was a box.** A 2 px outline around a multi-line ayah drew a large rectangle across the page
   (ayahs 150–151 at 1440; al-Fātiḥa 1 in free reading).
3. **No key for the two washes.** Nothing on the page said that green means confirmed and gold means still open.
4. **Focus mode kept the expanded sheet** over most of the text (`before-mushaf-focus.jpg`).
5. **Self-recitation** (`before-recite.jpg`): four buttons in two rows above the page. The hidden ayahs were tinted boxes
   with notches, so the page looked like a broken grid. «اكشف الآية الجاية» sat at the top of a long page, far from
   the thumb. The mark buttons sat in a side column that, on a phone, came after the whole page.
6. **Guided:** the single ayah carried the session tint, a band with a notch at its end on a card that is all session anyway.

Fixes:

1. Each run (open or confirmed) is wrapped in one span with `box-decoration-break: clone`. The wash covers the spaces,
   so the band is continuous line by line. Nothing outside the session is dimmed.
2. The current ayah is a light emerald wash with an emerald baseline on each line. Keyboard focus still gets a
   real outline.
3. When a page shows both, its header carries a tiny key: «▢ اتأكد ▢ فاضل».
4. Entering focus mode folds the sheet to its one-line bar (dark, the screen's one dark surface). Esc or «رجّع الأدوات»
   brings the app back.
5. Recitation: one status line («مكشوف 2 من 40 آية · للشاشة بس، مش تقييم»), then quiet links (page, passage, hide
   all). Hidden ayahs are paper with the dashed baseline and their number. A sticky thumb bar holds «اكشف الآية 3»
   (it names the ayah) and, when a revealed ayah is selected, «الآية 1 · نسيان / تشابه آيات». Page navigation uses
   the same 44 px icon stepper as the Mushaf panel.
6. Guided shows its ayah on plain paper. In «اربط», the previous ayah sits above it, smaller, under a dotted rule
   (`after-guided-link.jpg`). The «كرّر» counter stays on screen only (`after-guided-repeat.jpg`).

After: `shots/c/pass4/after-*.jpg` (mushaf-phone, mushaf-1440, mushaf-focus, guided, guided-repeat, guided-link,
recite, mushaf-free).

## Pass 5: final polish

Checks run:

- `shot.js --axe` on 20 screen states (light and dark, Arabic and English, 320 to 1440). All report «axe ok».
- A scripted sweep of all 14 screens × 11 fixtures at 320, 390, 768 and 1440 px, in Arabic and English (light), plus
  390 px dark. It checks render errors, console errors, horizontal overflow and targets under 44 px.

Before: `shots/c/pass5/` (wird-dark, wird-en, wird-320, wird-768, hifz-dark, mushaf-dark, builder-en, confirm-dark,
journey-en-dark-1440, recite-dark, wird-beginner, zad-dark). The first sweep had 78 issues.

Problems:

1. **English sub-navigation scrolled sideways** and hid «My Journey» (`wird-en.jpg`). At 320 px it also widened the page.
2. **The English builder** (`builder-en.jpg`): the stepper hid «Preview». «From my memorization» spilled out of its
   104 px grid cell.
3. **320 px English journey overflowed by 61 px.** The journey's grid column grew to the max-content of the
   five-option log filter (a grid item with `min-width: auto`).
4. **Tablet 768** (`wird-768.jpg`): the agenda used two lanes from 768. That is against DESIGN_SYSTEM.md (one column held
   to 720 px under 900, two lanes from 900), and the rows stretched.
5. **Targets under 44 px:** «All» in the journey and Zād filters in English (42 px), and the overlap-acknowledgement
   checkbox (20 px).
6. **The guided rail cut off «Link»** in English at 390 px.

Fixes:

1. Short English tab labels (Daily, Memorized, Plans, Mushaf, Journey). The h1 keeps the full name. Below 420 px the
   tabs space out evenly at 14 px with a 44 px minimum.
2. Below 440 px, steps that are not current show only their number (the label stays in the accessible name). Source
   chips size to their words in a wrapping row.
3. Every grid child (journey, agenda, hifz, recite, builder, Mushaf) has `min-width: 0`.
4. 700–899 px: one column held to 720 px; two lanes from 900; three panes from 1024.
5. Segments have a 44 px minimum. The checkbox is a 44 px hit area drawing a 22 px box (with a check mark when ticked).
6. Below 440 px the rail drops its arrows and spaces its four steps evenly.

Result: the final sweep has 0 overflow, 0 errors and 0 small controls. The one remaining flag is the tabbable first ayah
of al-Fātiḥa in free reading (a single-line inline text span, 42 px tall). Inline text targets are exempt, and it is
reachable by arrow keys.

After: `shots/c/pass5/after-*.jpg` (wird-en-320, builder-en, wird-768, journey-en-320, plans-dark-1440, guided-en-dark,
guided-320, preview-dark, notebook-en).
